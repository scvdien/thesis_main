<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/registration-photo-storage.php';

/**
 * @param array<string, mixed> $payload
 */
function users_api_respond(int $statusCode, array $payload): never
{
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function users_api_error(int $statusCode, string $message): never
{
    users_api_respond($statusCode, [
        'success' => false,
        'error' => $message,
    ]);
}

function users_api_text(mixed $value, int $maxLength = 255): string
{
    $text = trim((string) $value);
    $text = preg_replace('/[\x00-\x1F\x7F]/', '', $text);
    if ($text === null) {
        $text = trim((string) $value);
    }
    if (strlen($text) > $maxLength) {
        $text = substr($text, 0, $maxLength);
    }
    return $text;
}

function users_api_uppercase_name(mixed $value, int $maxLength = 160): string
{
    $text = users_api_text($value, $maxLength);
    if ($text === '') {
        return '';
    }

    if (function_exists('mb_strtoupper')) {
        return users_api_text(mb_strtoupper($text, 'UTF-8'), $maxLength);
    }

    return users_api_text(strtoupper($text), $maxLength);
}

function users_api_normalized_username(mixed $value): string
{
    $username = users_api_text($value, 80);
    if ($username === '') {
        return '';
    }
    if (preg_match('/^[A-Za-z0-9._-]{3,80}$/', $username) !== 1) {
        return '';
    }
    return $username;
}

function users_api_valid_username(string $username): bool
{
    return preg_match('/^[A-Za-z0-9._-]{3,80}$/', $username) === 1;
}

function users_api_password_min(string $password): bool
{
    return strlen($password) >= 8;
}

function users_api_password_strong(string $password): bool
{
    return strlen($password) >= 8 && preg_match('/[^A-Za-z0-9]/', $password) === 1;
}

const USERS_API_BACKUP_MAX_UPLOAD_BYTES = 128 * 1024 * 1024;
const USERS_API_BACKUP_RECOMMENDED_MIN_UPLOAD_BYTES = 25 * 1024 * 1024;
const USERS_API_BACKUP_MAX_DOWNLOAD_BYTES = 256 * 1024 * 1024;
const USERS_API_BACKUP_MAX_BASE64_DOWNLOAD_BYTES = 25 * 1024 * 1024;
const USERS_API_BACKUP_MAX_JSON_BYTES = 64 * 1024 * 1024;
const USERS_API_BACKUP_MAX_ARCHIVE_ENTRIES = 10000;
const USERS_API_BACKUP_MAX_ARCHIVE_UNCOMPRESSED_BYTES = 512 * 1024 * 1024;
const USERS_API_BACKUP_ARCHIVE_DATA_ENTRY = 'backup.json';
const USERS_API_BACKUP_ARCHIVE_PHOTOS_PREFIX = 'photos/';
const USERS_API_BACKUP_ZIP_BATCH_SIZE = 150;

function users_api_ini_size_to_bytes(mixed $value): int
{
    $raw = trim((string) $value);
    if ($raw === '' || $raw === '-1') {
        return 0;
    }

    if (preg_match('/^\d+$/', $raw) === 1) {
        return (int) $raw;
    }

    if (preg_match('/^(\d+)([KMGTP])B?$/i', $raw, $matches) !== 1) {
        return 0;
    }

    $amount = (int) ($matches[1] ?? 0);
    $unit = strtoupper((string) ($matches[2] ?? ''));
    $multipliers = [
        'K' => 1024,
        'M' => 1024 * 1024,
        'G' => 1024 * 1024 * 1024,
        'T' => 1024 * 1024 * 1024 * 1024,
        'P' => 1024 * 1024 * 1024 * 1024 * 1024,
    ];

    return isset($multipliers[$unit]) ? $amount * $multipliers[$unit] : 0;
}

function users_api_php_upload_max_filesize_bytes(): int
{
    return users_api_ini_size_to_bytes(ini_get('upload_max_filesize'));
}

function users_api_php_post_max_size_bytes(): int
{
    return users_api_ini_size_to_bytes(ini_get('post_max_size'));
}

function users_api_backup_effective_upload_limit_bytes(): int
{
    $limits = [USERS_API_BACKUP_MAX_UPLOAD_BYTES];
    $phpUploadLimit = users_api_php_upload_max_filesize_bytes();
    $phpPostLimit = users_api_php_post_max_size_bytes();

    if ($phpUploadLimit > 0) {
        $limits[] = $phpUploadLimit;
    }
    if ($phpPostLimit > 0) {
        $limits[] = $phpPostLimit;
    }

    return max(1, min($limits));
}

function users_api_backup_upload_limit_message(): string
{
    return 'Backup file must be ' . users_api_backup_human_size(users_api_backup_effective_upload_limit_bytes()) . ' or less on this server.';
}

function users_api_is_multipart_request(): bool
{
    $contentType = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));
    return strpos($contentType, 'multipart/form-data') !== false;
}

function users_api_request_content_length_bytes(): int
{
    $contentLength = (string) ($_SERVER['CONTENT_LENGTH'] ?? '');
    return ctype_digit($contentLength) ? (int) $contentLength : 0;
}

function users_api_upload_request_exceeds_server_limit(): bool
{
    if (!users_api_is_multipart_request()) {
        return false;
    }

    $postLimitBytes = users_api_php_post_max_size_bytes();
    if ($postLimitBytes <= 0) {
        return false;
    }

    $contentLength = users_api_request_content_length_bytes();
    return $contentLength > 0 && $contentLength > $postLimitBytes;
}

function users_api_upload_request_limit_message(): string
{
    $postLimitBytes = users_api_php_post_max_size_bytes();
    if ($postLimitBytes > 0) {
        return 'Upload exceeds this server\'s request size limit of ' . users_api_backup_human_size($postLimitBytes) . '.';
    }

    return 'Upload exceeds this server\'s request size limit.';
}

function users_api_upload_error_message(int $error, string $tooLargeMessage): string
{
    return match ($error) {
        UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => $tooLargeMessage,
        UPLOAD_ERR_PARTIAL => 'Upload was interrupted before it finished. Please try again.',
        UPLOAD_ERR_NO_TMP_DIR => 'Server upload temp directory is missing.',
        UPLOAD_ERR_CANT_WRITE => 'Server could not write the uploaded file.',
        UPLOAD_ERR_EXTENSION => 'A server extension stopped the file upload.',
        default => 'Failed to upload file.',
    };
}

/**
 * @return array<string, mixed>
 */
function users_api_read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }

    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        users_api_error(400, 'Invalid JSON payload.');
    }
    return $decoded;
}

/**
 * @return array<string, mixed>
 */
function users_api_read_request_payload(): array
{
    $contentType = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));
    if (
        strpos($contentType, 'multipart/form-data') !== false
        || strpos($contentType, 'application/x-www-form-urlencoded') !== false
    ) {
        return is_array($_POST) ? $_POST : [];
    }
    return users_api_read_json_body();
}

/**
 * @param array<string, mixed>|null $row
 * @return array<string, mixed>|null
 */
function users_api_build_user_payload(?array $row): ?array
{
    if (!is_array($row)) {
        return null;
    }

    $role = auth_normalize_role((string) ($row['role'] ?? ''));
    $isActive = (int) ($row['is_active'] ?? 0) === 1;
    $requiresCredentialUpdate = (int) ($row['must_change_password'] ?? 0) === 1;

    return [
        'id' => (int) ($row['id'] ?? 0),
        'fullName' => (string) ($row['full_name'] ?? ''),
        'username' => (string) ($row['username'] ?? ''),
        'role' => $role,
        'roleLabel' => auth_role_label($role),
        'contactNumber' => (string) ($row['contact_number'] ?? ''),
        'isActive' => $isActive,
        'status' => $isActive ? 'active' : 'deactivated',
        'requiresCredentialUpdate' => $requiresCredentialUpdate,
        'createdAt' => (string) ($row['created_at'] ?? ''),
        'updatedAt' => (string) ($row['updated_at'] ?? ''),
    ];
}

/**
 * @return array<string, mixed>|null
 */
function users_api_find_by_role(PDO $pdo, string $role): ?array
{
    $stmt = $pdo->prepare(
        'SELECT `id`, `full_name`, `username`, `role`, `contact_number`, `is_active`, `must_change_password`, `created_at`, `updated_at`
         FROM `users`
         WHERE `role` = :role
         ORDER BY `id` ASC
         LIMIT 1'
    );
    $stmt->execute(['role' => $role]);
    $row = $stmt->fetch();
    return is_array($row) ? $row : null;
}

/**
 * @return array<string, mixed>|null
 */
function users_api_find_user(PDO $pdo, int $userId): ?array
{
    $stmt = $pdo->prepare(
        'SELECT `id`, `full_name`, `username`, `password_hash`, `role`, `contact_number`, `is_active`, `must_change_password`, `created_at`, `updated_at`
         FROM `users`
         WHERE `id` = :id
         LIMIT 1'
    );
    $stmt->execute(['id' => $userId]);
    $row = $stmt->fetch();
    return is_array($row) ? $row : null;
}

/**
 * @return array<int, array<string, mixed>>
 */
function users_api_staff_accounts(PDO $pdo): array
{
    $stmt = $pdo->prepare(
        'SELECT `id`, `full_name`, `username`, `role`, `contact_number`, `is_active`, `must_change_password`, `created_at`, `updated_at`
         FROM `users`
         WHERE `role` = :role
         ORDER BY `id` DESC'
    );
    $stmt->execute(['role' => AUTH_ROLE_STAFF]);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

    $accounts = [];
    foreach ($rows as $row) {
        $payload = users_api_build_user_payload($row);
        if (!is_array($payload)) {
            continue;
        }
        $payload['role'] = AUTH_ROLE_STAFF;
        $payload['roleLabel'] = 'Registration Staff';
        $payload['module'] = 'Registration Module';
        $accounts[] = $payload;
    }
    return $accounts;
}

function users_api_module_name(string $role): string
{
    return match (auth_normalize_role($role)) {
        AUTH_ROLE_CAPTAIN => 'Barangay Captain Dashboard',
        AUTH_ROLE_ADMIN => 'Secretary Dashboard',
        AUTH_ROLE_STAFF => 'Registration Module',
        default => 'General Module',
    };
}

/**
 * @return array<int, array<string, mixed>>
 */
function users_api_active_accounts(PDO $pdo): array
{
    $stmt = $pdo->prepare(
        'SELECT `id`, `full_name`, `username`, `role`, `contact_number`, `is_active`, `must_change_password`, `created_at`, `updated_at`, `last_seen_at`
         FROM `users`
         WHERE `is_active` = 1
         ORDER BY `role` ASC, `full_name` ASC, `id` ASC'
    );
    $stmt->execute();
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

    $accounts = [];
    foreach ($rows as $row) {
        $payload = users_api_build_user_payload($row);
        if (!is_array($payload)) {
            continue;
        }
        $role = auth_normalize_role((string) ($payload['role'] ?? ''));
        $payload['module'] = users_api_module_name($role);
        $lastSeenAt = (string) ($row['last_seen_at'] ?? '');
        $payload['lastSeenAt'] = $lastSeenAt;
        $payload['presence'] = auth_presence_is_online($lastSeenAt) ? 'online' : 'offline';
        $accounts[] = $payload;
    }

    usort($accounts, static function (array $a, array $b): int {
        $aOnline = (($a['presence'] ?? '') === 'online') ? 1 : 0;
        $bOnline = (($b['presence'] ?? '') === 'online') ? 1 : 0;
        if ($aOnline !== $bOnline) {
            return $bOnline <=> $aOnline;
        }
        return strcmp(
            strtolower((string) ($a['fullName'] ?? '')),
            strtolower((string) ($b['fullName'] ?? ''))
        );
    });

    return $accounts;
}

function users_api_column_exists(PDO $pdo, string $tableName, string $columnName): bool
{
    $stmt = $pdo->prepare(
        'SELECT COUNT(*)
         FROM `information_schema`.`COLUMNS`
         WHERE `TABLE_SCHEMA` = DATABASE()
           AND `TABLE_NAME` = :table_name
           AND `COLUMN_NAME` = :column_name
         LIMIT 1'
    );
    $stmt->execute([
        'table_name' => $tableName,
        'column_name' => $columnName,
    ]);
    return (int) $stmt->fetchColumn() > 0;
}

function users_api_ensure_barangay_profile_table(PDO $pdo): void
{
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS `barangay_profile` (
            `id` TINYINT UNSIGNED NOT NULL,
            `region_name` VARCHAR(120) NULL,
            `province_name` VARCHAR(120) NULL,
            `city_name` VARCHAR(120) NULL,
            `barangay_name` VARCHAR(160) NULL,
            `barangay_code` VARCHAR(80) NULL,
            `captain_name` VARCHAR(160) NULL,
            `secretary_name` VARCHAR(160) NULL,
            `official_seal_path` VARCHAR(255) NULL,
            `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (`id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $requiredColumns = [
        'region_name' => 'VARCHAR(120) NULL',
        'province_name' => 'VARCHAR(120) NULL',
        'city_name' => 'VARCHAR(120) NULL',
        'barangay_name' => 'VARCHAR(160) NULL',
        'barangay_code' => 'VARCHAR(80) NULL',
        'captain_name' => 'VARCHAR(160) NULL',
        'secretary_name' => 'VARCHAR(160) NULL',
        'official_seal_path' => 'VARCHAR(255) NULL',
        'updated_at' => 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
    ];

    foreach ($requiredColumns as $columnName => $definition) {
        if (users_api_column_exists($pdo, 'barangay_profile', $columnName)) {
            continue;
        }
        $pdo->exec('ALTER TABLE `barangay_profile` ADD COLUMN `' . $columnName . '` ' . $definition);
    }

    foreach (['email', 'contact_number', 'hall_address'] as $legacyColumn) {
        if (!users_api_column_exists($pdo, 'barangay_profile', $legacyColumn)) {
            continue;
        }
        $pdo->exec('ALTER TABLE `barangay_profile` DROP COLUMN `' . $legacyColumn . '`');
    }
}

/**
 * @return array<string, string>
 */
function users_api_barangay_profile_defaults(): array
{
    return [
        'region_name' => '',
        'province_name' => '',
        'city_name' => '',
        'barangay_name' => '',
        'barangay_code' => '',
        'captain_name' => '',
        'secretary_name' => '',
        'official_seal_path' => '',
    ];
}

/**
 * @return string
 */
function users_api_official_seal_extension_from_mime(string $mime): string
{
    return match (strtolower(trim($mime))) {
        'image/png', 'image/x-png' => 'png',
        'image/jpeg', 'image/jpg', 'image/pjpeg' => 'jpg',
        'image/webp', 'image/x-webp' => 'webp',
        default => '',
    };
}

/**
 * @return array{mime:string,extension:string,binary:string}|null
 */
function users_api_decode_official_seal_data(mixed $value): ?array
{
    if (!is_string($value)) {
        return null;
    }

    $raw = trim($value);
    if ($raw === '') {
        return null;
    }
    if (strlen($raw) > 8 * 1024 * 1024) {
        users_api_error(413, 'Official seal payload is too large.');
    }

    if (preg_match('/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+\/=\r\n]+)$/', $raw, $matches) !== 1) {
        users_api_error(422, 'Official seal must be a PNG, JPG, or WEBP image.');
    }

    $mime = strtolower((string) ($matches[1] ?? ''));
    $encoded = preg_replace('/\s+/', '', (string) ($matches[2] ?? ''));
    if ($encoded === null || $encoded === '') {
        users_api_error(422, 'Official seal image data is invalid.');
    }

    $binary = base64_decode($encoded, true);
    if (!is_string($binary) || $binary === '') {
        users_api_error(422, 'Official seal image data is invalid.');
    }
    if (strlen($binary) > 2 * 1024 * 1024) {
        users_api_error(413, 'Official seal image must be 2MB or less.');
    }

    $extension = users_api_official_seal_extension_from_mime($mime);
    if ($extension === '') {
        users_api_error(422, 'Official seal must be a PNG, JPG, or WEBP image.');
    }

    return [
        'mime' => $mime,
        'extension' => $extension,
        'binary' => $binary,
    ];
}

function users_api_official_seal_storage_prefix(): string
{
    return 'storage/official-seals/';
}

function users_api_official_seal_legacy_public_prefix(): string
{
    return 'assets/img/official-seals/';
}

/**
 * @param array<int, string> $envKeys
 * @return array<int, string>
 */
function users_api_storage_candidate_directories(array $envKeys, string $relativePath): array
{
    $candidates = [];

    $configuredDirectory = auth_env($envKeys, '');
    if ($configuredDirectory !== '') {
        $candidates[] = users_api_backup_normalize_directory($configuredDirectory);
    }

    $documentRoot = trim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''));
    if ($documentRoot !== '') {
        $candidates[] = users_api_backup_normalize_directory(
            dirname($documentRoot) . DIRECTORY_SEPARATOR . 'hims-private' . DIRECTORY_SEPARATOR . $relativePath
        );
    }

    $candidates[] = users_api_backup_normalize_directory(
        dirname(__DIR__) . DIRECTORY_SEPARATOR . 'private-storage' . DIRECTORY_SEPARATOR . $relativePath
    );

    $resolved = [];
    foreach ($candidates as $candidate) {
        if ($candidate !== '') {
            $resolved[] = $candidate;
        }
    }

    return array_values(array_unique($resolved));
}

/**
 * @return array<int, string>
 */
function users_api_official_seal_directory_candidates(): array
{
    return users_api_storage_candidate_directories(
        ['HIMS_OFFICIAL_SEAL_STORAGE_DIR', 'OFFICIAL_SEAL_STORAGE_DIR'],
        'uploads' . DIRECTORY_SEPARATOR . 'official-seals'
    );
}

function users_api_official_seal_absolute_directory(): string
{
    foreach (users_api_official_seal_directory_candidates() as $directory) {
        if (!users_api_backup_try_prepare_directory($directory)) {
            continue;
        }
        if (is_writable($directory)) {
            return $directory;
        }
    }

    users_api_error(500, 'Unable to create official seal storage directory.');
}

function users_api_official_seal_resolve_absolute_path(string $storedPath): string
{
    $normalized = ltrim(trim(str_replace('\\', '/', $storedPath)), '/');
    if ($normalized === '') {
        return '';
    }

    $fileName = basename($normalized);
    if ($fileName === '' || $fileName === '.' || $fileName === '..') {
        return '';
    }

    if (strpos($normalized, users_api_official_seal_storage_prefix()) === 0) {
        foreach (users_api_official_seal_directory_candidates() as $directory) {
            $absolutePath = $directory . DIRECTORY_SEPARATOR . $fileName;
            if (is_file($absolutePath)) {
                return $absolutePath;
            }
        }
        return '';
    }

    if (strpos($normalized, users_api_official_seal_legacy_public_prefix()) === 0) {
        $absolutePath = __DIR__ . '/assets/img/official-seals/' . $fileName;
        return is_file($absolutePath) ? $absolutePath : '';
    }

    return '';
}

function users_api_delete_official_seal_file(string $relativePath): void
{
    $absolutePath = users_api_official_seal_resolve_absolute_path($relativePath);
    if (is_file($absolutePath)) {
        @unlink($absolutePath);
    }
}

/**
 * @return array{mime:string,extension:string,binary:string}|null
 */
function users_api_uploaded_official_seal(): ?array
{
    $file = $_FILES['official_seal_file'] ?? null;
    if (!is_array($file)) {
        return null;
    }

    $error = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($error === UPLOAD_ERR_NO_FILE) {
        return null;
    }
    if ($error !== UPLOAD_ERR_OK) {
        users_api_error(422, 'Failed to upload official seal image.');
    }

    $tmpPath = (string) ($file['tmp_name'] ?? '');
    if ($tmpPath === '' || !is_file($tmpPath)) {
        users_api_error(422, 'Uploaded official seal file is invalid.');
    }

    $size = (int) ($file['size'] ?? 0);
    if ($size <= 0) {
        users_api_error(422, 'Uploaded official seal file is empty.');
    }
    if ($size > 2 * 1024 * 1024) {
        users_api_error(413, 'Official seal image must be 2MB or less.');
    }

    $mime = '';
    if (function_exists('finfo_open')) {
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        if ($finfo !== false) {
            $detected = finfo_file($finfo, $tmpPath);
            finfo_close($finfo);
            if (is_string($detected)) {
                $mime = strtolower(trim($detected));
            }
        }
    }
    if ($mime === '') {
        $mime = strtolower((string) ($file['type'] ?? ''));
    }

    $clientMime = strtolower((string) ($file['type'] ?? ''));
    $extension = users_api_official_seal_extension_from_mime($mime);
    if ($extension === '' && $clientMime !== '') {
        $extension = users_api_official_seal_extension_from_mime($clientMime);
        if ($extension !== '') {
            $mime = $clientMime;
        }
    }
    if ($extension === '') {
        users_api_error(422, 'Official seal must be a PNG, JPG, or WEBP image.');
    }

    $binary = file_get_contents($tmpPath);
    if (!is_string($binary) || $binary === '') {
        users_api_error(422, 'Uploaded official seal file is invalid.');
    }

    return [
        'mime' => $mime,
        'extension' => $extension,
        'binary' => $binary,
    ];
}

/**
 * @return array<string, string>
 */
function users_api_barangay_profile(PDO $pdo): array
{
    $profile = users_api_barangay_profile_defaults();

    try {
        users_api_ensure_barangay_profile_table($pdo);
        $stmt = $pdo->prepare(
            'SELECT
                `region_name`,
                `province_name`,
                `city_name`,
                `barangay_name`,
                `barangay_code`,
                `captain_name`,
                `secretary_name`,
                `official_seal_path`
             FROM `barangay_profile`
             WHERE `id` = 1
             LIMIT 1'
        );
        $stmt->execute();
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (is_array($row)) {
            foreach ($profile as $key => $defaultValue) {
                $value = users_api_text($row[$key] ?? '', 255);
                if ($key === 'captain_name' || $key === 'secretary_name') {
                    $value = users_api_uppercase_name($value, 255);
                }
                $profile[$key] = $value;
            }
        }
    } catch (Throwable $exception) {
        // Keep defaults when table read fails.
    }

    return $profile;
}

function users_api_quote_identifier(string $value): string
{
    return '`' . str_replace('`', '``', $value) . '`';
}

function users_api_backup_legacy_public_directory(): string
{
    return __DIR__ . '/database/backups';
}

function users_api_backup_normalize_directory(string $path): string
{
    $normalized = str_replace(['/', '\\'], DIRECTORY_SEPARATOR, trim($path));
    if ($normalized === '') {
        return '';
    }

    $trimmed = rtrim($normalized, "\\/");
    if ($trimmed === '') {
        return DIRECTORY_SEPARATOR;
    }
    if (preg_match('/^[A-Za-z]:$/', $trimmed) === 1) {
        return $trimmed . DIRECTORY_SEPARATOR;
    }
    return $trimmed;
}

function users_api_backup_absolute_directory(): string
{
    $candidates = users_api_storage_candidate_directories(
        ['HIMS_BACKUP_STORAGE_DIR', 'BACKUP_STORAGE_DIR'],
        'backups'
    );

    return $candidates[0] ?? '';
}

/**
 * @return array{directory:string,writable:bool}
 */
function users_api_backup_storage_status(): array
{
    $firstPreparedDirectory = '';

    foreach (users_api_storage_candidate_directories(['HIMS_BACKUP_STORAGE_DIR', 'BACKUP_STORAGE_DIR'], 'backups') as $candidate) {
        if (!users_api_backup_try_prepare_directory($candidate)) {
            continue;
        }
        if ($firstPreparedDirectory === '') {
            $firstPreparedDirectory = $candidate;
        }
        if (is_writable($candidate)) {
            return [
                'directory' => $candidate,
                'writable' => true,
            ];
        }
    }

    return [
        'directory' => $firstPreparedDirectory,
        'writable' => false,
    ];
}

function users_api_backup_try_prepare_directory(string $directory): bool
{
    if ($directory === '') {
        return false;
    }
    if (is_dir($directory)) {
        return true;
    }

    $created = @mkdir($directory, 0775, true);
    return $created === true || is_dir($directory);
}

function users_api_backup_migrate_legacy_files(string $targetDirectory): void
{
    $legacyDirectory = users_api_backup_legacy_public_directory();
    if (!is_dir($legacyDirectory) || !users_api_backup_try_prepare_directory($targetDirectory)) {
        return;
    }

    $legacyRealPath = realpath($legacyDirectory);
    $targetRealPath = realpath($targetDirectory);
    if (is_string($legacyRealPath) && is_string($targetRealPath) && strtolower($legacyRealPath) === strtolower($targetRealPath)) {
        return;
    }

    $entries = @scandir($legacyDirectory);
    if (!is_array($entries)) {
        return;
    }

    foreach ($entries as $entry) {
        $fileName = users_api_backup_normalized_file_name($entry);
        if ($fileName === '') {
            continue;
        }

        $legacyPath = $legacyDirectory . '/' . $fileName;
        $targetPath = $targetDirectory . '/' . $fileName;
        if (!is_file($legacyPath) || is_file($targetPath)) {
            continue;
        }

        $moved = @rename($legacyPath, $targetPath);
        if ($moved === true) {
            continue;
        }

        $copied = @copy($legacyPath, $targetPath);
        if ($copied === true) {
            @unlink($legacyPath);
        }
    }
}

function users_api_backup_human_size(int $bytes): string
{
    if ($bytes <= 0) {
        return 'N/A';
    }

    $units = ['B', 'KB', 'MB', 'GB', 'TB'];
    $value = (float) $bytes;
    $unitIndex = 0;
    $maxUnitIndex = count($units) - 1;
    while ($value >= 1024 && $unitIndex < $maxUnitIndex) {
        $value /= 1024;
        $unitIndex++;
    }

    $precision = $unitIndex === 0 ? 0 : 2;
    $formatted = number_format($value, $precision, '.', '');
    $formatted = rtrim(rtrim($formatted, '0'), '.');
    return $formatted . ' ' . $units[$unitIndex];
}

function users_api_backup_zip_supported(): bool
{
    return extension_loaded('zip') && class_exists('ZipArchive');
}

function users_api_backup_file_extension(string $fileName): string
{
    $normalized = strtolower(trim($fileName));
    if (str_ends_with($normalized, '.zip')) {
        return 'zip';
    }
    if (str_ends_with($normalized, '.json')) {
        return 'json';
    }
    return '';
}

function users_api_backup_mime_type_for_file(string $fileName): string
{
    return users_api_backup_file_extension($fileName) === 'zip'
        ? 'application/zip'
        : 'application/json';
}

function users_api_backup_is_valid_storage_key(string $storageKey): bool
{
    return preg_match('/^[0-9a-f]{48}\.jpg$/D', trim($storageKey)) === 1;
}

function users_api_backup_normalized_file_name(mixed $value, bool $strictPattern = true): string
{
    $raw = trim((string) $value);
    if ($raw === '') {
        return '';
    }

    $raw = str_replace('\\', '/', $raw);
    $fileName = basename($raw);
    if ($fileName === '' || $fileName === '.' || $fileName === '..') {
        return '';
    }
    if (preg_match('/\.(?:zip|json)$/i', $fileName) !== 1) {
        return '';
    }
    if ($strictPattern && preg_match('/^[A-Za-z0-9._-]+\.(?:zip|json)$/i', $fileName) !== 1) {
        return '';
    }
    return $fileName;
}

function users_api_backup_normalize_zip_entry_name(string $entryName): string
{
    if ($entryName === '' || strpos($entryName, "\0") !== false) {
        return '';
    }
    if (preg_match('/[\x00-\x1F\x7F]/', $entryName) === 1) {
        return '';
    }

    $normalized = str_replace('\\', '/', $entryName);
    if (str_starts_with($normalized, '/') || preg_match('/^[A-Za-z]:/', $normalized) === 1) {
        return '';
    }

    $trimmed = rtrim($normalized, '/');
    if ($trimmed === '') {
        return '';
    }

    $segments = explode('/', $trimmed);
    foreach ($segments as $segment) {
        if ($segment === '' || $segment === '.' || $segment === '..') {
            return '';
        }
    }

    return str_ends_with($normalized, '/') ? ($trimmed . '/') : $trimmed;
}

function users_api_backup_read_json_from_zip_file(string $zipPath): string
{
    if ($zipPath === '' || !is_file($zipPath) || !users_api_backup_zip_supported()) {
        return '';
    }

    $zip = new ZipArchive();
    if ($zip->open($zipPath) !== true) {
        return '';
    }

    try {
        $stat = $zip->statName(USERS_API_BACKUP_ARCHIVE_DATA_ENTRY);
        if (!is_array($stat)) {
            return '';
        }
        $uncompressedSize = (int) ($stat['size'] ?? 0);
        if ($uncompressedSize <= 0 || $uncompressedSize > USERS_API_BACKUP_MAX_JSON_BYTES) {
            return '';
        }
        $raw = $zip->getFromName(USERS_API_BACKUP_ARCHIVE_DATA_ENTRY);
        return is_string($raw) ? $raw : '';
    } finally {
        @$zip->close();
    }
}

/**
 * @return array{scope:string,included_tables:array<int,string>,is_household_scope:bool,archive_format:string,photo_count:int}
 */
function users_api_backup_file_scope_metadata(string $absolutePath): array
{
    $extension = users_api_backup_file_extension($absolutePath);
    $archiveFormat = $extension === 'zip' ? 'zip' : 'json';
    $metadata = [
        'scope' => '',
        'included_tables' => [],
        'is_household_scope' => false,
        'archive_format' => $archiveFormat,
        'photo_count' => 0,
    ];

    if ($absolutePath === '' || !is_file($absolutePath)) {
        return $metadata;
    }

    if ($archiveFormat === 'zip') {
        $raw = users_api_backup_read_json_from_zip_file($absolutePath);
    } else {
        $fileSize = @filesize($absolutePath);
        if (!is_int($fileSize) || $fileSize <= 0 || $fileSize > USERS_API_BACKUP_MAX_JSON_BYTES) {
            return $metadata;
        }
        $raw = @file_get_contents($absolutePath);
    }

    if (!is_string($raw) || trim($raw) === '') {
        return $metadata;
    }

    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        return $metadata;
    }

    $scope = users_api_text($decoded['scope'] ?? '', 80);
    $rawIncludedTables = $decoded['included_tables'] ?? null;
    if (!is_array($rawIncludedTables)) {
        $tablesNode = $decoded['tables'] ?? null;
        $rawIncludedTables = is_array($tablesNode) ? array_keys($tablesNode) : [];
    }

    $includedTables = [];
    foreach ($rawIncludedTables as $value) {
        $tableName = trim((string) $value);
        if ($tableName === '' || preg_match('/^[A-Za-z0-9_]+$/', $tableName) !== 1) {
            continue;
        }
        if (!in_array($tableName, $includedTables, true)) {
            $includedTables[] = $tableName;
        }
    }

    $allowedLookup = [];
    foreach (users_api_backup_household_table_allowlist() as $tableName) {
        $allowedLookup[strtolower($tableName)] = true;
    }

    $isHouseholdScope = $includedTables !== [];
    foreach ($includedTables as $tableName) {
        if (!isset($allowedLookup[strtolower($tableName)])) {
            $isHouseholdScope = false;
            break;
        }
    }

    $photoCount = 0;
    if (is_array($decoded['photos'] ?? null)) {
        $photoCount = max(0, (int) ($decoded['photos']['count'] ?? 0));
        if ($photoCount === 0 && is_array($decoded['photos']['files'] ?? null)) {
            $photoCount = count($decoded['photos']['files']);
        }
    } elseif (is_array($decoded['tables']['registration_photos']['rows'] ?? null)) {
        $photoCount = count($decoded['tables']['registration_photos']['rows']);
    }

    return [
        'scope' => $scope,
        'included_tables' => $includedTables,
        'is_household_scope' => $isHouseholdScope,
        'archive_format' => $archiveFormat,
        'photo_count' => $photoCount,
    ];
}

/**
 * @return array<int, array<string, mixed>>
 */
function users_api_backup_list_files(): array
{
    $directory = (string) (users_api_backup_storage_status()['directory'] ?? '');
    if ($directory === '') {
        return [];
    }
    users_api_backup_migrate_legacy_files($directory);
    if (!is_dir($directory)) {
        return [];
    }

    $entries = @scandir($directory);
    if (!is_array($entries)) {
        return [];
    }

    $files = [];
    foreach ($entries as $entry) {
        $fileName = users_api_backup_normalized_file_name($entry);
        if ($fileName === '') {
            continue;
        }

        $absolutePath = $directory . '/' . $fileName;
        if (!is_file($absolutePath)) {
            continue;
        }

        $scopeMetadata = users_api_backup_file_scope_metadata($absolutePath);
        if (($scopeMetadata['is_household_scope'] ?? false) !== true) {
            continue;
        }

        $sizeValue = @filesize($absolutePath);
        $sizeBytes = is_int($sizeValue) && $sizeValue > 0 ? $sizeValue : 0;
        $modifiedValue = @filemtime($absolutePath);
        $modifiedAt = is_int($modifiedValue) && $modifiedValue > 0 ? $modifiedValue : 0;

        $files[] = [
            'file_name' => $fileName,
            'absolute_path' => $absolutePath,
            'size_bytes' => $sizeBytes,
            'size_label' => users_api_backup_human_size($sizeBytes),
            'created_at' => $modifiedAt > 0 ? gmdate('c', $modifiedAt) : '',
            'modified_at_unix' => $modifiedAt,
            'scope' => (string) ($scopeMetadata['scope'] ?? ''),
            'included_tables' => is_array($scopeMetadata['included_tables'] ?? null) ? $scopeMetadata['included_tables'] : [],
            'archive_format' => (string) ($scopeMetadata['archive_format'] ?? 'json'),
            'photo_count' => (int) ($scopeMetadata['photo_count'] ?? 0),
        ];
    }

    usort($files, static function (array $a, array $b): int {
        return (int) ($b['modified_at_unix'] ?? 0) <=> (int) ($a['modified_at_unix'] ?? 0);
    });

    return $files;
}

/**
 * @return array<string, mixed>|null
 */
function users_api_backup_latest_file(): ?array
{
    $files = users_api_backup_list_files();
    if ($files === []) {
        return null;
    }
    $first = $files[0] ?? null;
    return is_array($first) ? $first : null;
}

/**
 * @return array<string, mixed>|null
 */
function users_api_backup_find_file_by_name(string $fileName): ?array
{
    if ($fileName === '') {
        return null;
    }

    $normalized = users_api_backup_normalized_file_name($fileName);
    if ($normalized === '') {
        return null;
    }

    foreach (users_api_backup_list_files() as $file) {
        if ((string) ($file['file_name'] ?? '') === $normalized) {
            return $file;
        }
    }

    return null;
}

function users_api_backup_ensure_directory(): string
{
    $status = users_api_backup_storage_status();
    $directory = (string) ($status['directory'] ?? '');
    if ($directory === '') {
        users_api_error(500, 'Unable to create backup storage directory.');
    }
    users_api_backup_migrate_legacy_files($directory);

    if (($status['writable'] ?? false) !== true || !is_writable($directory)) {
        users_api_error(500, 'Backup storage directory is not writable.');
    }

    return $directory;
}

/**
 * @return array<string, mixed>
 */
function users_api_backup_status_payload(): array
{
    $storageStatus = users_api_backup_storage_status();
    $storageReady = ($storageStatus['writable'] ?? false) === true;
    $zipSupported = users_api_backup_zip_supported();
    $restoreUploadLimitBytes = users_api_backup_effective_upload_limit_bytes();
    $restoreUploadLimitLabel = users_api_backup_human_size($restoreUploadLimitBytes);
    $downloadLimitLabel = users_api_backup_human_size(USERS_API_BACKUP_MAX_DOWNLOAD_BYTES);
    $latest = users_api_backup_latest_file();
    $warningMessage = '';
    if (!$storageReady) {
        $warningMessage = 'Backup storage is not writable on this server right now.';
    } elseif (!$zipSupported) {
        $warningMessage = 'PHP ZIP extension (ZipArchive) is not enabled on this server. Enable it to create or restore .zip household backups.';
    } elseif (is_array($latest) && (int) ($latest['size_bytes'] ?? 0) > $restoreUploadLimitBytes) {
        $warningMessage = 'Latest backup (' . (string) ($latest['size_label'] ?? '') . ') exceeds this server\'s restore upload limit of ' . $restoreUploadLimitLabel . '.';
    } elseif ($restoreUploadLimitBytes < USERS_API_BACKUP_RECOMMENDED_MIN_UPLOAD_BYTES) {
        $warningMessage = 'Restore uploads are limited to ' . $restoreUploadLimitLabel . ' by this server.';
    }

    if (!is_array($latest)) {
        return [
            'available' => false,
            'schedule' => 'Manual Only',
            'storage_location' => 'Private Server Storage',
            'storage_ready' => $storageReady,
            'zip_supported' => $zipSupported,
            'last_backup_at' => '',
            'last_backup_size_bytes' => 0,
            'last_backup_size_label' => 'N/A',
            'last_backup_file_name' => '',
            'last_backup_format' => '',
            'last_backup_photo_count' => 0,
            'restore_upload_limit_bytes' => $restoreUploadLimitBytes,
            'restore_upload_limit_label' => $restoreUploadLimitLabel,
            'download_limit_bytes' => USERS_API_BACKUP_MAX_DOWNLOAD_BYTES,
            'download_limit_label' => $downloadLimitLabel,
            'warning_message' => $warningMessage,
        ];
    }

    return [
        'available' => true,
        'schedule' => 'Manual Only',
        'storage_location' => 'Private Server Storage',
        'storage_ready' => $storageReady,
        'zip_supported' => $zipSupported,
        'last_backup_at' => (string) ($latest['created_at'] ?? ''),
        'last_backup_size_bytes' => (int) ($latest['size_bytes'] ?? 0),
        'last_backup_size_label' => (string) ($latest['size_label'] ?? 'N/A'),
        'last_backup_file_name' => (string) ($latest['file_name'] ?? ''),
        'last_backup_format' => (string) ($latest['archive_format'] ?? 'json'),
        'last_backup_photo_count' => (int) ($latest['photo_count'] ?? 0),
        'restore_upload_limit_bytes' => $restoreUploadLimitBytes,
        'restore_upload_limit_label' => $restoreUploadLimitLabel,
        'download_limit_bytes' => USERS_API_BACKUP_MAX_DOWNLOAD_BYTES,
        'download_limit_label' => $downloadLimitLabel,
        'warning_message' => $warningMessage,
    ];
}

function users_api_backup_normalize_scope(mixed $value): string
{
    $normalized = strtolower(trim((string) $value));
    return $normalized === 'selected_year' ? 'selected_year' : 'all_years';
}

function users_api_backup_normalize_year(mixed $value): ?int
{
    $year = (int) $value;
    if ($year < 2000 || $year > 2100) {
        return null;
    }
    return $year;
}

function users_api_backup_extract_household_code_year(mixed $value): int
{
    $text = trim((string) $value);
    if ($text === '') {
        return 0;
    }

    if (preg_match('/^HH-(\d{4})-/i', $text, $matches) !== 1) {
        return 0;
    }

    $year = (int) ($matches[1] ?? 0);
    return ($year >= 2000 && $year <= 2100) ? $year : 0;
}

/**
 * @param array<string, mixed> $row
 * @param array<int, string> $yearColumns
 * @param array<int, string> $codeColumns
 */
function users_api_backup_row_matches_year(array $row, int $targetYear, array $yearColumns = [], array $codeColumns = []): bool
{
    foreach ($yearColumns as $columnName) {
        $year = users_api_backup_normalize_year($row[$columnName] ?? null);
        if ($year === $targetYear) {
            return true;
        }
    }

    foreach ($codeColumns as $columnName) {
        $year = users_api_backup_extract_household_code_year($row[$columnName] ?? null);
        if ($year === $targetYear) {
            return true;
        }
    }

    return false;
}

/**
 * @return array<int, int>
 */
function users_api_backup_available_years(PDO $pdo): array
{
    $existingTables = users_api_backup_existing_scope_table_map($pdo);
    $yearLookup = [];
    $appendYear = static function (mixed $value) use (&$yearLookup): void {
        $year = users_api_backup_normalize_year($value);
        if ($year !== null) {
            $yearLookup[$year] = true;
        }
    };

    if (isset($existingTables['households'])) {
        $stmt = $pdo->query(
            'SELECT DISTINCT `household_code`
             FROM ' . users_api_quote_identifier($existingTables['households']) . '
             WHERE `household_code` REGEXP "^HH-[0-9]{4}-"'
        );
        $rows = $stmt ? ($stmt->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }
            $appendYear(users_api_backup_extract_household_code_year($row['household_code'] ?? null));
        }
    }

    if (isset($existingTables['registration_households'])) {
        $stmt = $pdo->query(
            'SELECT DISTINCT `record_year`, `household_code`
             FROM ' . users_api_quote_identifier($existingTables['registration_households'])
        );
        $rows = $stmt ? ($stmt->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }
            $appendYear($row['record_year'] ?? null);
            $appendYear(users_api_backup_extract_household_code_year($row['household_code'] ?? null));
        }
    }

    foreach (['registration_members', 'registration_residents'] as $tableKey) {
        if (!isset($existingTables[$tableKey])) {
            continue;
        }

        $stmt = $pdo->query(
            'SELECT DISTINCT `record_year`
             FROM ' . users_api_quote_identifier($existingTables[$tableKey]) . '
             WHERE `record_year` IS NOT NULL'
        );
        $rows = $stmt ? ($stmt->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }
            $appendYear($row['record_year'] ?? null);
        }
    }

    $years = array_map('intval', array_keys($yearLookup));
    rsort($years, SORT_NUMERIC);
    return $years;
}

/**
 * @return array<int, string>
 */
function users_api_backup_table_names(PDO $pdo): array
{
    $stmt = $pdo->query(
        'SELECT `TABLE_NAME`
         FROM `information_schema`.`TABLES`
         WHERE `TABLE_SCHEMA` = DATABASE()
           AND `TABLE_TYPE` = "BASE TABLE"
         ORDER BY `TABLE_NAME` ASC'
    );
    $rows = $stmt ? ($stmt->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
    $tables = [];
    foreach ($rows as $row) {
        if (!is_array($row)) {
            continue;
        }
        $tableName = trim((string) ($row['TABLE_NAME'] ?? ''));
        if ($tableName === '' || preg_match('/^[A-Za-z0-9_]+$/', $tableName) !== 1) {
            continue;
        }
        $tables[] = $tableName;
    }
    return $tables;
}

/**
 * @return array<int, array<string, string>>
 */
function users_api_database_setup_trigger_rows(PDO $pdo): array
{
    $stmt = $pdo->query(
        'SELECT `TRIGGER_NAME`, `EVENT_OBJECT_TABLE`, `ACTION_TIMING`, `EVENT_MANIPULATION`, `ACTION_STATEMENT`
         FROM `information_schema`.`TRIGGERS`
         WHERE `TRIGGER_SCHEMA` = DATABASE()
         ORDER BY `EVENT_OBJECT_TABLE` ASC, `TRIGGER_NAME` ASC'
    );
    $rows = $stmt ? ($stmt->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
    $items = [];
    foreach ($rows as $row) {
        if (!is_array($row)) {
            continue;
        }

        $triggerName = trim((string) ($row['TRIGGER_NAME'] ?? ''));
        if ($triggerName === '') {
            continue;
        }

        $items[] = [
            'trigger_name' => $triggerName,
            'table_name' => trim((string) ($row['EVENT_OBJECT_TABLE'] ?? '')),
            'action_timing' => strtoupper(trim((string) ($row['ACTION_TIMING'] ?? ''))),
            'event_manipulation' => strtoupper(trim((string) ($row['EVENT_MANIPULATION'] ?? ''))),
            'action_statement' => trim((string) ($row['ACTION_STATEMENT'] ?? '')),
        ];
    }

    return $items;
}

/**
 * @return array<int, string>
 */
function users_api_backup_household_table_allowlist(): array
{
    return [
        'households',
        'household_members',
        'registration_households',
        'registration_members',
        'registration_residents',
        'registration_year_rollovers',
        'registration_photos',
    ];
}

/**
 * @return array<int, string>
 */
function users_api_backup_scope_table_names(PDO $pdo): array
{
    $allowedLookup = [];
    foreach (users_api_backup_household_table_allowlist() as $tableName) {
        $normalized = strtolower(trim($tableName));
        if ($normalized !== '') {
            $allowedLookup[$normalized] = true;
        }
    }

    $tables = [];
    foreach (users_api_backup_table_names($pdo) as $tableName) {
        if (isset($allowedLookup[strtolower($tableName)])) {
            $tables[] = $tableName;
        }
    }

    return $tables;
}

/**
 * @return array<int, string>
 */
function users_api_backup_table_columns(PDO $pdo, string $tableName): array
{
    if ($tableName === '' || preg_match('/^[A-Za-z0-9_]+$/', $tableName) !== 1) {
        return [];
    }

    $stmt = $pdo->query('SHOW COLUMNS FROM ' . users_api_quote_identifier($tableName));
    $rows = $stmt ? ($stmt->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
    $columns = [];
    foreach ($rows as $row) {
        if (!is_array($row)) {
            continue;
        }
        $columnName = trim((string) ($row['Field'] ?? ''));
        if ($columnName === '' || preg_match('/^[A-Za-z0-9_]+$/', $columnName) !== 1) {
            continue;
        }
        $columns[] = $columnName;
    }
    return $columns;
}

/**
 * @return array<string, string>
 */
function users_api_backup_required_sync_procedures(): array
{
    return [
        'sp_sync_registration_household' => '2026-02-25_create_sp_sync_registration_household.sql',
        'sp_sync_registration_member' => '2026-02-25_create_sp_sync_registration_member.sql',
    ];
}

/**
 * @param array<string, mixed> $triggerRow
 */
function users_api_backup_legacy_trigger_label(array $triggerRow): string
{
    return trim(
        (string) ($triggerRow['trigger_name'] ?? '')
        . ' on '
        . (string) ($triggerRow['table_name'] ?? '')
        . ' ('
        . trim((string) ($triggerRow['action_timing'] ?? ''))
        . ' '
        . trim((string) ($triggerRow['event_manipulation'] ?? ''))
        . ')'
    );
}

/**
 * @return array<int, array<string, mixed>>
 */
function users_api_backup_legacy_trigger_rows(PDO $pdo): array
{
    $items = [];
    foreach (users_api_database_setup_trigger_rows($pdo) as $triggerRow) {
        $actionStatement = strtolower((string) ($triggerRow['action_statement'] ?? ''));
        $matchedProcedures = [];
        foreach (array_keys(users_api_backup_required_sync_procedures()) as $procedureName) {
            if (strpos($actionStatement, strtolower($procedureName)) !== false) {
                $matchedProcedures[] = $procedureName;
            }
        }

        $triggerName = trim((string) ($triggerRow['trigger_name'] ?? ''));
        if ($matchedProcedures === [] || $triggerName === '' || preg_match('/^[A-Za-z0-9_]+$/', $triggerName) !== 1) {
            continue;
        }

        $triggerRow['matched_procedures'] = $matchedProcedures;
        $triggerRow['trigger_label'] = users_api_backup_legacy_trigger_label($triggerRow);
        $items[] = $triggerRow;
    }

    return $items;
}

/**
 * @return array{removed:array<int, string>,removed_count:int}
 */
function users_api_backup_remove_legacy_sync_triggers(PDO $pdo): array
{
    $removed = [];

    foreach (users_api_backup_legacy_trigger_rows($pdo) as $triggerRow) {
        $triggerName = trim((string) ($triggerRow['trigger_name'] ?? ''));
        if ($triggerName === '') {
            continue;
        }

        try {
            $pdo->exec('DROP TRIGGER IF EXISTS ' . users_api_quote_identifier($triggerName));
        } catch (Throwable $exception) {
            throw new RuntimeException(
                'Unable to remove legacy sync trigger ' . $triggerName . '. ' . $exception->getMessage(),
                0,
                $exception
            );
        }

        $removedLabel = trim((string) ($triggerRow['trigger_label'] ?? ''));
        $removed[] = $removedLabel !== '' ? $removedLabel : $triggerName;
    }

    $removed = array_values(array_unique(array_filter(array_map('trim', $removed))));

    return [
        'removed' => $removed,
        'removed_count' => count($removed),
    ];
}

function users_api_backup_procedure_exists(PDO $pdo, string $procedureName): bool
{
    if ($procedureName === '' || preg_match('/^[A-Za-z0-9_]+$/', $procedureName) !== 1) {
        return false;
    }

    $stmt = $pdo->prepare(
        'SELECT 1
         FROM `information_schema`.`ROUTINES`
         WHERE `ROUTINE_SCHEMA` = DATABASE()
           AND `ROUTINE_TYPE` = "PROCEDURE"
           AND `ROUTINE_NAME` = :routine_name
         LIMIT 1'
    );
    $stmt->execute([
        'routine_name' => $procedureName,
    ]);

    return (bool) $stmt->fetchColumn();
}

function users_api_backup_migration_path(string $fileName): string
{
    return __DIR__ . '/database/migrations/' . $fileName;
}

function users_api_backup_execute_migration_sql(PDO $pdo, string $migrationFileName): void
{
    $path = users_api_backup_migration_path($migrationFileName);
    if (!is_file($path)) {
        throw new RuntimeException('Missing migration file: ' . $migrationFileName);
    }

    $raw = file_get_contents($path);
    if (!is_string($raw) || trim($raw) === '') {
        throw new RuntimeException('Migration file is empty: ' . $migrationFileName);
    }

    $lines = preg_split('/\r\n|\r|\n/', $raw);
    if (!is_array($lines)) {
        throw new RuntimeException('Unable to parse migration file: ' . $migrationFileName);
    }

    $delimiter = ';';
    $buffer = '';
    foreach ($lines as $line) {
        $lineText = (string) $line;
        $trimmed = trim($lineText);
        if ($trimmed === '' || preg_match('/^--/', $trimmed) === 1) {
            continue;
        }

        if (preg_match('/^DELIMITER\s+(.+)$/i', $trimmed, $matches) === 1) {
            $nextDelimiter = trim((string) ($matches[1] ?? ''));
            if ($nextDelimiter !== '') {
                $delimiter = $nextDelimiter;
            }
            continue;
        }

        $buffer .= $lineText . "\n";
        $lineForCheck = rtrim($lineText);
        if (
            $delimiter !== ''
            && strlen($lineForCheck) >= strlen($delimiter)
            && substr($lineForCheck, -strlen($delimiter)) === $delimiter
        ) {
            $statement = trim($buffer);
            $position = strrpos($statement, $delimiter);
            if ($position !== false) {
                $statement = rtrim(substr($statement, 0, $position));
            }
            if ($statement !== '') {
                $pdo->exec($statement);
            }
            $buffer = '';
        }
    }

    $remaining = trim($buffer);
    if ($remaining !== '') {
        $pdo->exec($remaining);
    }
}

function users_api_backup_ensure_sync_procedures(PDO $pdo): void
{
    if (!auth_sync_routines_enabled()) {
        users_api_backup_remove_legacy_sync_triggers($pdo);
        return;
    }

    foreach (users_api_backup_required_sync_procedures() as $procedureName => $migrationFileName) {
        if (users_api_backup_procedure_exists($pdo, $procedureName)) {
            continue;
        }

        try {
            users_api_backup_execute_migration_sql($pdo, $migrationFileName);
        } catch (Throwable $exception) {
            throw new RuntimeException(
                'Unable to install required database routine: ' . $procedureName . '. ' . $exception->getMessage(),
                0,
                $exception
            );
        }

        if (!users_api_backup_procedure_exists($pdo, $procedureName)) {
            throw new RuntimeException('Failed to install required database routine: ' . $procedureName . '.');
        }
    }
}

/**
 * @return array<string, mixed>
 */
function users_api_database_setup_status(PDO $pdo): array
{
    $status = 'healthy';
    $summary = 'Shared-hosting safe mode is active. No legacy sync triggers were detected.';
    $details = [];
    $actionItems = [];
    $missingTables = [];
    $missingMigrationFiles = [];
    $missingProcedures = [];
    $legacyTriggers = [];
    $existingTablesLookup = [];
    $routinesEnabled = auth_sync_routines_enabled();
    $requiredProcedures = users_api_backup_required_sync_procedures();
    $statusRanks = [
        'healthy' => 0,
        'warning' => 1,
        'action_required' => 2,
    ];
    $escalateStatus = static function (string $nextStatus) use (&$status, $statusRanks): void {
        $currentRank = $statusRanks[$status] ?? 0;
        $nextRank = $statusRanks[$nextStatus] ?? $currentRank;
        if ($nextRank > $currentRank) {
            $status = $nextStatus;
        }
    };

    try {
        foreach (users_api_backup_scope_table_names($pdo) as $tableName) {
            $normalizedTableName = strtolower(trim($tableName));
            if ($normalizedTableName !== '') {
                $existingTablesLookup[$normalizedTableName] = true;
            }
        }
    } catch (Throwable $exception) {
        $escalateStatus('warning');
        $details[] = 'Unable to inspect registration tables with the current database user.';
    }

    $coreTables = [
        'registration_households',
        'registration_members',
        'registration_residents',
    ];
    $presentCoreTableCount = 0;
    foreach ($coreTables as $tableName) {
        if (isset($existingTablesLookup[$tableName])) {
            $presentCoreTableCount++;
            continue;
        }
        $missingTables[] = $tableName;
    }

    if ($presentCoreTableCount > 0 && $presentCoreTableCount < count($coreTables)) {
        $escalateStatus('action_required');
        $details[] = 'Registration sync tables are incomplete. Missing: ' . implode(', ', $missingTables) . '.';
        $actionItems[] = 'Repair or recreate the missing registration_* tables before using restore, rollover, or sync.';
    } elseif ($presentCoreTableCount === 0) {
        $escalateStatus('warning');
        $details[] = 'Registration sync tables have not been created yet. This is normal on a fresh deployment, but restore and rollover should wait until the schema exists.';
    } elseif (!isset($existingTablesLookup['registration_year_rollovers'])) {
        $escalateStatus('warning');
        $details[] = 'Rollover tracking table registration_year_rollovers is missing. The rollover feature may recreate it when database permissions allow.';
    }

    if ($routinesEnabled) {
        try {
            foreach ($requiredProcedures as $procedureName => $migrationFileName) {
                if (!is_file(users_api_backup_migration_path($migrationFileName))) {
                    $missingMigrationFiles[] = $migrationFileName;
                }
                if (!users_api_backup_procedure_exists($pdo, $procedureName)) {
                    $missingProcedures[] = $procedureName;
                }
            }
        } catch (Throwable $exception) {
            $escalateStatus('warning');
            $details[] = 'Unable to inspect stored procedures with the current database user.';
        }

        if ($missingMigrationFiles !== []) {
            $escalateStatus('action_required');
            $details[] = 'Required routine migration files are missing from the app files.';
            $actionItems[] = 'Upload these SQL files to household-system/database/migrations: ' . implode(', ', array_values(array_unique($missingMigrationFiles))) . '.';
        }

        if ($missingProcedures !== []) {
            $escalateStatus('action_required');
            $details[] = 'Required sync procedures are missing from the database: ' . implode(', ', array_values(array_unique($missingProcedures))) . '.';
            $actionItems[] = 'Import the create-procedure SQL files in Hostinger phpMyAdmin, or disable routine mode before going live on shared hosting.';
        }
    }

    try {
        foreach (users_api_backup_legacy_trigger_rows($pdo) as $triggerRow) {
            $triggerLabel = trim((string) ($triggerRow['trigger_label'] ?? ''));
            if ($triggerLabel !== '') {
                $legacyTriggers[] = $triggerLabel;
            }
        }
    } catch (Throwable $exception) {
        $escalateStatus('warning');
        $details[] = 'Unable to inspect database triggers with the current database user.';
    }

    if (!$routinesEnabled && $legacyTriggers !== []) {
        $escalateStatus('action_required');
        $details[] = 'Legacy sync triggers are still installed and will call old stored procedures on save or restore.';
        $actionItems[] = 'Remove the old triggers that call sp_sync_registration_household or sp_sync_registration_member with the button below or in phpMyAdmin before using shared-hosting safe mode.';
    } elseif ($routinesEnabled && $legacyTriggers === [] && $missingProcedures === []) {
        $details[] = 'Routine mode is enabled and no legacy trigger mismatch was detected.';
    } elseif (!$routinesEnabled && $legacyTriggers === []) {
        $details[] = 'Routine mode is disabled, which is the recommended setup for shared hosting when no legacy triggers remain.';
    }

    if ($status === 'action_required') {
        if (!$routinesEnabled && $legacyTriggers !== []) {
            $summary = 'Action required: legacy sync triggers are still calling procedures that are disabled in shared-hosting mode.';
        } elseif ($missingProcedures !== []) {
            $summary = 'Action required: required database procedures are missing for the current routine-enabled setup.';
        } elseif ($missingMigrationFiles !== []) {
            $summary = 'Action required: required migration SQL files are missing from this deployment.';
        } else {
            $summary = 'Action required: the registration database schema is incomplete for live use.';
        }
    } elseif ($status === 'warning') {
        if ($presentCoreTableCount === 0) {
            $summary = 'Review needed: the registration tables have not been created yet on this database.';
        } else {
            $summary = 'Review needed: some database setup checks could not be fully verified for hosting.';
        }
    } elseif ($routinesEnabled) {
        $summary = 'Database routines are enabled and the required setup looks ready.';
    }

    $uniqueLegacyTriggers = array_values(array_unique($legacyTriggers));

    return [
        'status' => $status,
        'label' => $status === 'action_required'
            ? 'Action Required'
            : ($status === 'warning' ? 'Review Needed' : 'Ready'),
        'summary' => $summary,
        'details' => array_values(array_unique(array_filter(array_map('trim', $details)))),
        'action_items' => array_values(array_unique(array_filter(array_map('trim', $actionItems)))),
        'routines_enabled' => $routinesEnabled,
        'missing_tables' => array_values(array_unique($missingTables)),
        'missing_migration_files' => array_values(array_unique($missingMigrationFiles)),
        'missing_procedures' => array_values(array_unique($missingProcedures)),
        'legacy_triggers' => $uniqueLegacyTriggers,
        'legacy_trigger_count' => count($uniqueLegacyTriggers),
        'can_remove_legacy_triggers' => !$routinesEnabled && $uniqueLegacyTriggers !== [],
    ];
}

/**
 * @return array<string, mixed>
 */
function users_api_environment_status(): array
{
    $requiredPhpVersion = '8.3.0';
    $recommendedMaxPhpVersion = '8.4.x';
    $phpVersion = PHP_VERSION;
    $phpArchitecture = PHP_INT_SIZE === 8 ? '64-bit' : '32-bit';
    $vendorAutoloadPath = __DIR__ . '/vendor/autoload.php';
    $vendorAutoloadPresent = is_file($vendorAutoloadPath);
    $pdoMysqlDriverReady = false;
    if (class_exists('PDO')) {
        try {
            $pdoMysqlDriverReady = in_array('mysql', PDO::getAvailableDrivers(), true);
        } catch (Throwable $exception) {
            $pdoMysqlDriverReady = false;
        }
    }

    $checks = [
        [
            'key' => 'php_version',
            'label' => 'PHP 8.3 or newer',
            'required' => true,
            'ok' => PHP_VERSION_ID >= 80300,
            'detail' => 'Detected PHP ' . $phpVersion . '.',
        ],
        [
            'key' => 'php_supported_max',
            'label' => 'PHP below 8.5',
            'required' => true,
            'ok' => PHP_VERSION_ID < 80500,
            'detail' => 'The bundled PhpSpreadsheet version is intended for PHP versions below 8.5.',
        ],
        [
            'key' => 'php_64bit',
            'label' => '64-bit PHP build',
            'required' => true,
            'ok' => PHP_INT_SIZE === 8,
            'detail' => 'Detected ' . $phpArchitecture . ' PHP.',
        ],
        [
            'key' => 'vendor_autoload',
            'label' => 'Composer vendor files',
            'required' => true,
            'ok' => $vendorAutoloadPresent,
            'detail' => $vendorAutoloadPresent
                ? 'vendor/autoload.php is present.'
                : 'vendor/autoload.php is missing.',
        ],
        [
            'key' => 'pdo_mysql',
            'label' => 'PDO MySQL driver',
            'required' => true,
            'ok' => extension_loaded('pdo') && extension_loaded('pdo_mysql') && $pdoMysqlDriverReady,
            'detail' => 'Required for the database connection.',
        ],
        [
            'key' => 'ctype',
            'label' => 'ctype',
            'required' => true,
            'ok' => extension_loaded('ctype') || function_exists('ctype_alpha'),
            'detail' => 'Required by PhpSpreadsheet.',
        ],
        [
            'key' => 'dom',
            'label' => 'DOM',
            'required' => true,
            'ok' => extension_loaded('dom') && class_exists('DOMDocument'),
            'detail' => 'Required by PhpSpreadsheet.',
        ],
        [
            'key' => 'fileinfo',
            'label' => 'fileinfo',
            'required' => true,
            'ok' => extension_loaded('fileinfo') && function_exists('finfo_open'),
            'detail' => 'Required for upload MIME validation.',
        ],
        [
            'key' => 'gd',
            'label' => 'GD image library',
            'required' => true,
            'ok' => extension_loaded('gd') && function_exists('imagepng') && function_exists('imagecreatefrompng') && function_exists('imagecreatefromjpeg'),
            'detail' => 'Required for official seal processing and export watermark rendering.',
        ],
        [
            'key' => 'iconv',
            'label' => 'iconv',
            'required' => true,
            'ok' => extension_loaded('iconv') || function_exists('iconv'),
            'detail' => 'Used for export text conversion.',
        ],
        [
            'key' => 'libxml',
            'label' => 'libxml',
            'required' => true,
            'ok' => extension_loaded('libxml'),
            'detail' => 'Required by XML-based spreadsheet readers and writers.',
        ],
        [
            'key' => 'mbstring',
            'label' => 'mbstring',
            'required' => true,
            'ok' => extension_loaded('mbstring') && function_exists('mb_strlen'),
            'detail' => 'Required by ZipStream and PhpSpreadsheet.',
        ],
        [
            'key' => 'simplexml',
            'label' => 'SimpleXML',
            'required' => true,
            'ok' => extension_loaded('simplexml') && function_exists('simplexml_load_string'),
            'detail' => 'Required by PhpSpreadsheet.',
        ],
        [
            'key' => 'xml',
            'label' => 'XML',
            'required' => true,
            'ok' => extension_loaded('xml'),
            'detail' => 'Required by PhpSpreadsheet.',
        ],
        [
            'key' => 'xmlreader',
            'label' => 'XMLReader',
            'required' => true,
            'ok' => extension_loaded('xmlreader') && class_exists('XMLReader'),
            'detail' => 'Required by PhpSpreadsheet.',
        ],
        [
            'key' => 'xmlwriter',
            'label' => 'XMLWriter',
            'required' => true,
            'ok' => extension_loaded('xmlwriter') && class_exists('XMLWriter'),
            'detail' => 'Required by PhpSpreadsheet.',
        ],
        [
            'key' => 'zip',
            'label' => 'ZIP',
            'required' => true,
            'ok' => extension_loaded('zip') && class_exists('ZipArchive'),
            'detail' => 'Required by PhpSpreadsheet Excel export and ZIP household backups.',
        ],
        [
            'key' => 'zlib',
            'label' => 'zlib',
            'required' => true,
            'ok' => extension_loaded('zlib') && function_exists('gzencode'),
            'detail' => 'Required by FPDF and ZipStream.',
        ],
        [
            'key' => 'intl',
            'label' => 'intl',
            'required' => false,
            'ok' => extension_loaded('intl'),
            'detail' => 'Optional for richer locale-aware formatting.',
        ],
    ];

    $failedRequired = [];
    $failedOptional = [];
    foreach ($checks as $check) {
        if (($check['ok'] ?? false) === true) {
            continue;
        }
        if (($check['required'] ?? false) === true) {
            $failedRequired[] = $check;
        } else {
            $failedOptional[] = $check;
        }
    }

    $details = [];
    $actionItems = [];
    if ($failedRequired !== []) {
        foreach ($failedRequired as $check) {
            $details[] = $check['label'] . ' is missing or not ready. ' . $check['detail'];
            switch ((string) ($check['key'] ?? '')) {
                case 'php_version':
                    $actionItems[] = 'Switch the hosting PHP version to 8.3 or newer in Hostinger hPanel.';
                    break;
                case 'php_64bit':
                    $actionItems[] = 'Use a 64-bit PHP environment because the installed Composer packages require it.';
                    break;
                case 'php_supported_max':
                    $actionItems[] = 'Use PHP 8.3 or 8.4 on hosting, because the bundled spreadsheet package is not declared for PHP 8.5+.';
                    break;
                case 'vendor_autoload':
                    $actionItems[] = 'Run composer install locally, then upload the full vendor/ directory with the app files.';
                    break;
                case 'pdo_mysql':
                    $actionItems[] = 'Enable PDO MySQL on the hosting account, or move the app to a PHP environment that includes it.';
                    break;
                case 'gd':
                    $actionItems[] = 'Enable the GD extension so official seal uploads and report watermarking can work.';
                    break;
                case 'zip':
                    $actionItems[] = 'Enable the ZIP extension so Excel exports and ZIP household backups can work.';
                    break;
                default:
                    $actionItems[] = 'Enable the PHP extension or platform requirement for ' . $check['label'] . '.';
                    break;
            }
        }
    }

    if ($failedOptional !== []) {
        foreach ($failedOptional as $check) {
            $details[] = $check['label'] . ' is optional and currently unavailable. ' . $check['detail'];
        }
    }

    $status = 'healthy';
    if ($failedRequired !== []) {
        $status = 'action_required';
    } elseif ($failedOptional !== []) {
        $status = 'warning';
    }

    $summary = 'Detected PHP ' . $phpVersion . ' (' . $phpArchitecture . '). Required environment checks and Composer vendor files look ready.';
    if ($status === 'action_required') {
        $failedLabels = array_map(static fn (array $check): string => (string) ($check['label'] ?? ''), $failedRequired);
        $summary = 'Action required: PHP environment is not ready for this app. Detected PHP ' . $phpVersion . ' (' . $phpArchitecture . '). Missing or incompatible items: ' . implode(', ', array_filter($failedLabels)) . '.';
    } elseif ($status === 'warning') {
        $optionalLabels = array_map(static fn (array $check): string => (string) ($check['label'] ?? ''), $failedOptional);
        $summary = 'Review needed: PHP ' . $phpVersion . ' (' . $phpArchitecture . ') is usable, but some optional environment features are unavailable: ' . implode(', ', array_filter($optionalLabels)) . '.';
    }

    return [
        'status' => $status,
        'label' => $status === 'action_required'
            ? 'Action Required'
            : ($status === 'warning' ? 'Review Needed' : 'Ready'),
        'summary' => $summary,
        'details' => array_values(array_unique(array_filter(array_map('trim', $details)))),
        'action_items' => array_values(array_unique(array_filter(array_map('trim', $actionItems)))),
        'php_version' => $phpVersion,
        'required_php_version' => $requiredPhpVersion,
        'recommended_max_php_version' => $recommendedMaxPhpVersion,
        'php_architecture' => $phpArchitecture,
        'vendor_autoload_present' => $vendorAutoloadPresent,
        'checks' => $checks,
    ];
}

function users_api_backup_database_name(PDO $pdo): string
{
    try {
        $stmt = $pdo->query('SELECT DATABASE()');
        if ($stmt instanceof PDOStatement) {
            $value = $stmt->fetchColumn();
            if (is_string($value)) {
                return trim($value);
            }
        }
    } catch (Throwable $exception) {
        // Fallback to empty database name.
    }

    return '';
}

/**
 * @return array<string, array{columns:array<int, string>,rows:array<int, array<string, mixed>>,row_count:int}>
 */
function users_api_backup_table_payload(PDO $pdo): array
{
    $tables = users_api_backup_scope_table_names($pdo);
    if ($tables === []) {
        users_api_error(500, 'No household record tables are available for backup.');
    }

    $tablePayload = [];
    foreach ($tables as $tableName) {
        $columns = users_api_backup_table_columns($pdo, $tableName);
        if (strcasecmp($tableName, 'registration_photos') === 0) {
            $stmt = $pdo->query(
                'SELECT * FROM ' . users_api_quote_identifier($tableName)
                . " WHERE `state` = 'attached' AND `deleted_at` IS NULL AND `storage_key` <> ''"
                . ' ORDER BY `created_at` ASC, `photo_id` ASC'
            );
        } else {
            $stmt = $pdo->query('SELECT * FROM ' . users_api_quote_identifier($tableName));
        }
        $rows = $stmt ? ($stmt->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
        $tablePayload[$tableName] = [
            'columns' => $columns,
            'rows' => is_array($rows) ? $rows : [],
            'row_count' => is_array($rows) ? count($rows) : 0,
        ];
    }

    return $tablePayload;
}

/**
 * @param array<string, bool> $foundLookup
 * @return array<int, string>
 */
function users_api_backup_collect_photo_references(mixed $value, string $parentKey = '', array &$foundLookup = []): array
{
    $photoReferenceKeys = [
        'household_photo_id' => true,
        'head_photo_id' => true,
        'profile_photo_id' => true,
    ];
    $uuidPattern = '/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i';

    if (is_array($value)) {
        foreach ($value as $key => $childValue) {
            $normalizedKey = strtolower(trim((string) $key));
            if (
                isset($photoReferenceKeys[$normalizedKey])
                && is_scalar($childValue)
                && preg_match($uuidPattern, trim((string) $childValue)) === 1
            ) {
                $foundLookup[strtolower(trim((string) $childValue))] = true;
                continue;
            }
            users_api_backup_collect_photo_references($childValue, $normalizedKey, $foundLookup);
        }
    } elseif (is_string($value) && $value !== '') {
        if (
            isset($photoReferenceKeys[strtolower($parentKey)])
            && preg_match($uuidPattern, trim($value)) === 1
        ) {
            $foundLookup[strtolower(trim($value))] = true;
        } elseif (
            preg_match_all(
                '/"(?:household_photo_id|head_photo_id|profile_photo_id)"\s*:\s*"([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})"/i',
                $value,
                $matches
            ) > 0
        ) {
            foreach ((array) ($matches[1] ?? []) as $matchedId) {
                $normalizedId = strtolower(trim((string) $matchedId));
                if ($normalizedId !== '') {
                    $foundLookup[$normalizedId] = true;
                }
            }
        }
    }

    $ids = array_keys($foundLookup);
    sort($ids, SORT_STRING);
    return $ids;
}

/**
 * @param array<string, mixed> $tablesNode
 * @return array<int, string>
 */
function users_api_backup_collect_table_photo_references(array $tablesNode): array
{
    $foundLookup = [];
    foreach ($tablesNode as $tableName => $tableData) {
        if (strcasecmp((string) $tableName, 'registration_photos') === 0) {
            continue;
        }
        users_api_backup_collect_photo_references($tableData, '', $foundLookup);
    }

    $ids = array_keys($foundLookup);
    sort($ids, SORT_STRING);
    return $ids;
}

function users_api_backup_payload_contains_photo_references(mixed $value, string $parentKey = ''): bool
{
    if (is_array($value) && isset($value['tables']) && is_array($value['tables'])) {
        return users_api_backup_collect_table_photo_references($value['tables']) !== [];
    }

    return users_api_backup_collect_photo_references($value, $parentKey) !== [];
}

/**
 * @param array<string, array{columns:array<int, string>,rows:array<int, array<string, mixed>>,row_count:int}> $tablePayload
 * @return array<string, array{columns:array<int, string>,rows:array<int, array<string, mixed>>,row_count:int}>
 */
function users_api_backup_filter_table_payload_by_year(array $tablePayload, int $scopeYear): array
{
    $filteredRowsByTable = [];

    $householdRows = array_values(array_filter(
        is_array($tablePayload['households']['rows'] ?? null) ? $tablePayload['households']['rows'] : [],
        static fn (array $row): bool => users_api_backup_row_matches_year($row, $scopeYear, [], ['household_code'])
    ));
    $filteredRowsByTable['households'] = $householdRows;

    $householdIdLookup = [];
    $householdCodeLookup = [];
    foreach ($householdRows as $row) {
        $householdId = (int) ($row['id'] ?? 0);
        $householdCode = trim((string) ($row['household_code'] ?? ''));
        if ($householdId > 0) {
            $householdIdLookup[$householdId] = true;
        }
        if ($householdCode !== '') {
            $householdCodeLookup[$householdCode] = true;
        }
    }

    $filteredRowsByTable['household_members'] = array_values(array_filter(
        is_array($tablePayload['household_members']['rows'] ?? null) ? $tablePayload['household_members']['rows'] : [],
        static function (array $row) use ($scopeYear, $householdIdLookup, $householdCodeLookup): bool {
            $householdId = (int) ($row['household_id'] ?? 0);
            $householdCode = trim((string) ($row['household_code'] ?? ''));
            return isset($householdIdLookup[$householdId])
                || ($householdCode !== '' && isset($householdCodeLookup[$householdCode]))
                || users_api_backup_row_matches_year($row, $scopeYear, [], ['household_code']);
        }
    ));

    $registrationHouseholdRows = array_values(array_filter(
        is_array($tablePayload['registration_households']['rows'] ?? null) ? $tablePayload['registration_households']['rows'] : [],
        static fn (array $row): bool => users_api_backup_row_matches_year($row, $scopeYear, ['record_year'], ['household_code'])
    ));
    $filteredRowsByTable['registration_households'] = $registrationHouseholdRows;

    $registrationHouseholdIdLookup = [];
    $registrationHouseholdCodeLookup = [];
    foreach ($registrationHouseholdRows as $row) {
        $householdId = (int) ($row['id'] ?? 0);
        $householdCode = trim((string) ($row['household_code'] ?? ''));
        if ($householdId > 0) {
            $registrationHouseholdIdLookup[$householdId] = true;
        }
        if ($householdCode !== '') {
            $registrationHouseholdCodeLookup[$householdCode] = true;
        }
    }

    $filteredRowsByTable['registration_members'] = array_values(array_filter(
        is_array($tablePayload['registration_members']['rows'] ?? null) ? $tablePayload['registration_members']['rows'] : [],
        static function (array $row) use ($scopeYear, $registrationHouseholdIdLookup, $registrationHouseholdCodeLookup): bool {
            $householdId = (int) ($row['household_id'] ?? 0);
            $householdCode = trim((string) ($row['household_code'] ?? ''));
            return isset($registrationHouseholdIdLookup[$householdId])
                || ($householdCode !== '' && isset($registrationHouseholdCodeLookup[$householdCode]))
                || users_api_backup_row_matches_year($row, $scopeYear, ['record_year'], ['household_code']);
        }
    ));

    $filteredRowsByTable['registration_residents'] = array_values(array_filter(
        is_array($tablePayload['registration_residents']['rows'] ?? null) ? $tablePayload['registration_residents']['rows'] : [],
        static function (array $row) use ($scopeYear, $registrationHouseholdIdLookup, $registrationHouseholdCodeLookup): bool {
            $householdId = (int) ($row['household_id'] ?? 0);
            $householdCode = trim((string) ($row['household_code'] ?? ''));
            return isset($registrationHouseholdIdLookup[$householdId])
                || ($householdCode !== '' && isset($registrationHouseholdCodeLookup[$householdCode]))
                || users_api_backup_row_matches_year($row, $scopeYear, ['record_year'], ['household_code']);
        }
    ));

    $filteredRowsByTable['registration_year_rollovers'] = array_values(array_filter(
        is_array($tablePayload['registration_year_rollovers']['rows'] ?? null) ? $tablePayload['registration_year_rollovers']['rows'] : [],
        static fn (array $row): bool => users_api_backup_row_matches_year($row, $scopeYear, ['source_year', 'target_year'])
    ));

    $referencedPhotoIdLookup = [];
    foreach (users_api_backup_collect_table_photo_references($filteredRowsByTable) as $photoId) {
        $referencedPhotoIdLookup[$photoId] = true;
    }

    $filteredRowsByTable['registration_photos'] = array_values(array_filter(
        is_array($tablePayload['registration_photos']['rows'] ?? null) ? $tablePayload['registration_photos']['rows'] : [],
        static function (array $row) use ($scopeYear, $referencedPhotoIdLookup, $householdCodeLookup, $registrationHouseholdCodeLookup): bool {
            $state = strtolower(trim((string) ($row['state'] ?? '')));
            $deletedAt = trim((string) ($row['deleted_at'] ?? ''));
            $storageKey = trim((string) ($row['storage_key'] ?? ''));
            if ($state !== 'attached' || $deletedAt !== '' || $storageKey === '') {
                return false;
            }
            $photoId = strtolower(trim((string) ($row['photo_id'] ?? '')));
            $householdCode = trim((string) ($row['household_code'] ?? ''));
            return ($photoId !== '' && isset($referencedPhotoIdLookup[$photoId]))
                || ($householdCode !== '' && isset($householdCodeLookup[$householdCode]))
                || ($householdCode !== '' && isset($registrationHouseholdCodeLookup[$householdCode]))
                || users_api_backup_row_matches_year($row, $scopeYear, [], ['household_code']);
        }
    ));

    foreach ($tablePayload as $tableName => $tableData) {
        $rows = is_array($filteredRowsByTable[$tableName] ?? null) ? $filteredRowsByTable[$tableName] : [];
        $tablePayload[$tableName] = [
            'columns' => is_array($tableData['columns'] ?? null) ? $tableData['columns'] : [],
            'rows' => $rows,
            'row_count' => count($rows),
        ];
    }

    return $tablePayload;
}

/**
 * @param array<string, array{columns:array<int, string>,rows:array<int, array<string, mixed>>,row_count:int}> $tablePayload
 * @return array<int, int>
 */
function users_api_backup_payload_years(array $tablePayload): array
{
    $yearLookup = [];
    $appendYear = static function (mixed $value) use (&$yearLookup): void {
        $year = users_api_backup_normalize_year($value);
        if ($year !== null) {
            $yearLookup[$year] = true;
        }
    };

    foreach (is_array($tablePayload['households']['rows'] ?? null) ? $tablePayload['households']['rows'] : [] as $row) {
        if (!is_array($row)) {
            continue;
        }
        $appendYear(users_api_backup_extract_household_code_year($row['household_code'] ?? null));
    }

    foreach (is_array($tablePayload['registration_households']['rows'] ?? null) ? $tablePayload['registration_households']['rows'] : [] as $row) {
        if (!is_array($row)) {
            continue;
        }
        $appendYear($row['record_year'] ?? null);
        $appendYear(users_api_backup_extract_household_code_year($row['household_code'] ?? null));
    }

    $years = array_map('intval', array_keys($yearLookup));
    sort($years, SORT_NUMERIC);
    return $years;
}

function users_api_backup_has_attached_registration_photos(PDO $pdo): bool
{
    $photoTable = '';
    foreach (users_api_backup_table_names($pdo) as $tableName) {
        if (strcasecmp($tableName, 'registration_photos') === 0) {
            $photoTable = $tableName;
            break;
        }
    }
    if ($photoTable === '') {
        return false;
    }

    $stmt = $pdo->query(
        'SELECT 1 FROM ' . users_api_quote_identifier($photoTable)
        . " WHERE `state` = 'attached' AND `deleted_at` IS NULL LIMIT 1"
    );
    return $stmt instanceof PDOStatement && $stmt->fetchColumn() !== false;
}

/**
 * @return array<int, string>
 */
function users_api_backup_existing_photo_storage_keys(PDO $pdo): array
{
    $photoTable = '';
    foreach (users_api_backup_table_names($pdo) as $tableName) {
        if (strcasecmp($tableName, 'registration_photos') === 0) {
            $photoTable = $tableName;
            break;
        }
    }
    if ($photoTable === '') {
        return [];
    }

    $stmt = $pdo->query(
        'SELECT DISTINCT `storage_key` FROM ' . users_api_quote_identifier($photoTable)
        . " WHERE `storage_key` <> ''"
    );
    $rawKeys = $stmt ? ($stmt->fetchAll(PDO::FETCH_COLUMN) ?: []) : [];
    $keys = [];
    foreach ($rawKeys as $value) {
        $storageKey = trim((string) $value);
        if (users_api_backup_is_valid_storage_key($storageKey)) {
            $keys[] = $storageKey;
        }
    }
    return array_values(array_unique($keys));
}

/**
 * @param array<string, array{columns:array<int, string>,rows:array<int, array<string, mixed>>,row_count:int}> $tablePayload
 * @return array{count:int,total_bytes:int,files:array<int, array<string, mixed>>,source_map:array<string, string>}
 */
function users_api_backup_prepare_photo_bundle(array $tablePayload): array
{
    $referencedPhotoIds = users_api_backup_collect_table_photo_references($tablePayload);
    $photoRows = is_array($tablePayload['registration_photos']['rows'] ?? null)
        ? $tablePayload['registration_photos']['rows']
        : [];

    $photoRowsById = [];
    foreach ($photoRows as $row) {
        if (!is_array($row)) {
            continue;
        }
        $rawPhotoId = trim((string) ($row['photo_id'] ?? ''));
        try {
            $photoId = reg_photo_normalize_id($rawPhotoId, false);
        } catch (Throwable $exception) {
            users_api_error(422, 'Backup cannot be completed because a registration_photos row has an invalid photo ID.');
        }
        $photoRowsById[$photoId] = $row;
    }

    foreach ($referencedPhotoIds as $referencedPhotoId) {
        if (!isset($photoRowsById[$referencedPhotoId])) {
            users_api_error(
                422,
                'Backup cannot be completed because a household record references a photo (' . $referencedPhotoId . ') that is missing from registration_photos.'
            );
        }
    }

    if ($photoRowsById === []) {
        return [
            'count' => 0,
            'total_bytes' => 0,
            'files' => [],
            'source_map' => [],
        ];
    }

    try {
        reg_photo_storage_directory();
    } catch (Throwable $exception) {
        users_api_error(500, 'Private household photo storage is unavailable on this server.');
    }

    $manifestFiles = [];
    $sourceMap = [];
    $seenArchiveHashes = [];
    $totalBytes = 0;

    foreach ($photoRowsById as $photoId => $row) {
        $storageKey = trim((string) ($row['storage_key'] ?? ''));
        $householdCode = trim((string) ($row['household_code'] ?? ''));
        $householdLabel = $householdCode !== '' ? $householdCode : 'household';
        if (!users_api_backup_is_valid_storage_key($storageKey)) {
            users_api_error(
                422,
                'Backup cannot be completed because photo ' . $photoId . ' (' . $householdLabel . ') has an invalid storage key.'
            );
        }

        try {
            $sourcePath = reg_photo_storage_path($storageKey);
        } catch (Throwable $exception) {
            users_api_error(500, 'Unable to resolve private storage path for photo ' . $photoId . '.');
        }

        if (!is_file($sourcePath) || !is_readable($sourcePath)) {
            users_api_error(
                422,
                'Backup cannot be completed because private household photo file for ' . $householdLabel . ' (' . $photoId . ') is missing from server storage.'
            );
        }

        $fileSizeValue = @filesize($sourcePath);
        $fileSize = is_int($fileSizeValue) ? $fileSizeValue : 0;
        if ($fileSize <= 0 || $fileSize > REG_PHOTO_MAX_STORED_BYTES) {
            users_api_error(
                422,
                'Backup cannot be completed because private household photo file for ' . $householdLabel . ' (' . $photoId . ') is empty or exceeds the maximum photo size.'
            );
        }

        $actualSha256 = strtolower((string) (@hash_file('sha256', $sourcePath) ?: ''));
        if (preg_match('/^[0-9a-f]{64}$/', $actualSha256) !== 1) {
            users_api_error(500, 'Unable to verify checksum for household photo ' . $photoId . '.');
        }

        $expectedSha256 = strtolower(trim((string) ($row['sha256'] ?? '')));
        if ($expectedSha256 !== '' && !hash_equals($expectedSha256, $actualSha256)) {
            users_api_error(
                422,
                'Backup cannot be completed because private household photo file for ' . $householdLabel . ' (' . $photoId . ') failed integrity verification.'
            );
        }

        $archivePath = USERS_API_BACKUP_ARCHIVE_PHOTOS_PREFIX . $storageKey;
        if (isset($seenArchiveHashes[$archivePath]) && !hash_equals($seenArchiveHashes[$archivePath], $actualSha256)) {
            users_api_error(422, 'Backup cannot be completed because duplicate photo storage keys have conflicting contents.');
        }

        if (!isset($sourceMap[$archivePath])) {
            $sourceMap[$archivePath] = $sourcePath;
            $seenArchiveHashes[$archivePath] = $actualSha256;
            $totalBytes += $fileSize;
        }

        $manifestFiles[] = [
            'photo_id' => $photoId,
            'subject_type' => trim((string) ($row['subject_type'] ?? '')),
            'household_code' => $householdCode,
            'storage_key' => $storageKey,
            'archive_path' => $archivePath,
            'mime_type' => trim((string) ($row['mime_type'] ?? 'image/jpeg')) ?: 'image/jpeg',
            'size_bytes' => $fileSize,
            'sha256' => $actualSha256,
        ];
    }

    return [
        'count' => count($manifestFiles),
        'total_bytes' => $totalBytes,
        'files' => $manifestFiles,
        'source_map' => $sourceMap,
    ];
}

/**
 * @return array{payload:array<string, mixed>,photo_bundle:array{count:int,total_bytes:int,files:array<int, array<string, mixed>>,source_map:array<string, string>}}
 */
function users_api_backup_export_bundle(PDO $pdo, ?int $scopeYear = null): array
{
    $tablePayload = users_api_backup_table_payload($pdo);
    if ($scopeYear !== null) {
        $tablePayload = users_api_backup_filter_table_payload_by_year($tablePayload, $scopeYear);
    }

    $totalRows = 0;
    foreach ($tablePayload as $tableData) {
        $totalRows += (int) ($tableData['row_count'] ?? 0);
    }

    if ($scopeYear !== null && $totalRows <= 0) {
        users_api_error(422, 'No household records were found for backup year ' . $scopeYear . '.');
    }

    $photoBundle = users_api_backup_prepare_photo_bundle($tablePayload);
    $yearsIncluded = users_api_backup_payload_years($tablePayload);
    $scope = $scopeYear !== null ? 'household_records_selected_year' : 'household_records';

    $payload = [
        'backup_version' => 2,
        'archive_format' => 'zip',
        'created_at' => gmdate('c'),
        'database' => users_api_backup_database_name($pdo),
        'scope' => $scope,
        'selected_year' => $scopeYear,
        'years_included' => $yearsIncluded,
        'included_tables' => array_keys($tablePayload),
        'photos' => [
            'count' => (int) ($photoBundle['count'] ?? 0),
            'total_bytes' => (int) ($photoBundle['total_bytes'] ?? 0),
            'files' => is_array($photoBundle['files'] ?? null) ? $photoBundle['files'] : [],
        ],
        'tables' => $tablePayload,
    ];

    return [
        'payload' => $payload,
        'photo_bundle' => $photoBundle,
    ];
}

/**
 * @return array<string, mixed>
 */
function users_api_backup_export_payload(PDO $pdo, ?int $scopeYear = null): array
{
    return users_api_backup_export_bundle($pdo, $scopeYear)['payload'];
}

/**
 * @return array<string, mixed>
 */
function users_api_backup_generate_file_name(string $directory, ?int $scopeYear = null): string
{
    try {
        $now = new DateTimeImmutable('now', new DateTimeZone('Asia/Manila'));
        $timestamp = $now->format('Y-m-d_H-i');
    } catch (Throwable $exception) {
        $timestamp = gmdate('Y-m-d_H-i', time() + (8 * 3600));
    }

    $scopeSegment = $scopeYear !== null ? (string) $scopeYear : 'All-Years';
    $baseName = 'Household-Backup_' . $scopeSegment . '_' . $timestamp;
    $candidate = $baseName . '.zip';
    $suffix = 2;

    while (is_file($directory . DIRECTORY_SEPARATOR . $candidate)) {
        $candidate = $baseName . '-' . $suffix . '.zip';
        $suffix++;
        if ($suffix > 999) {
            $fallbackToken = str_replace('.', '', uniqid('', true));
            $candidate = $baseName . '-' . $fallbackToken . '.zip';
            break;
        }
    }

    return $candidate;
}

function users_api_backup_create(PDO $pdo, ?int $scopeYear = null): array
{
    if (!users_api_backup_zip_supported()) {
        users_api_error(
            500,
            'PHP ZIP extension (ZipArchive) is not enabled on this server. Enable the zip extension in PHP Configuration to create household backups.'
        );
    }

    if (function_exists('set_time_limit')) {
        @set_time_limit(180);
    }

    $directory = users_api_backup_ensure_directory();
    $bundle = users_api_backup_export_bundle($pdo, $scopeYear);
    $backupPayload = $bundle['payload'];
    $photoBundle = $bundle['photo_bundle'];
    $photoSourceMap = is_array($photoBundle['source_map'] ?? null) ? $photoBundle['source_map'] : [];
    $photoCount = (int) ($photoBundle['count'] ?? 0);
    $photoBytes = (int) ($photoBundle['total_bytes'] ?? 0);

    $encoded = json_encode(
        $backupPayload,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE
    );
    if (!is_string($encoded) || $encoded === '') {
        users_api_error(500, 'Unable to encode backup file.');
    }

    $fileName = users_api_backup_generate_file_name($directory, $scopeYear);
    $absolutePath = $directory . DIRECTORY_SEPARATOR . $fileName;
    try {
        $tmpSuffix = bin2hex(random_bytes(4));
    } catch (Throwable $exception) {
        $tmpSuffix = str_replace('.', '', uniqid('', true));
    }
    $tmpZipPath = $directory . DIRECTORY_SEPARATOR . '.' . $fileName . '.' . $tmpSuffix . '.tmp';

    $zip = new ZipArchive();
    $openResult = $zip->open($tmpZipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);
    if ($openResult !== true) {
        @unlink($tmpZipPath);
        users_api_error(500, 'Unable to create ZIP backup archive on this server.');
    }

    $zipOpen = true;
    try {
        if (!$zip->addFromString(USERS_API_BACKUP_ARCHIVE_DATA_ENTRY, $encoded)) {
            throw new RuntimeException('Unable to write backup.json into ZIP archive.');
        }

        $queuedInBatch = 0;
        foreach ($photoSourceMap as $archivePath => $sourcePath) {
            if (!$zip->addFile((string) $sourcePath, (string) $archivePath)) {
                throw new RuntimeException('Unable to add household photo file into ZIP archive.');
            }
            if (method_exists($zip, 'setCompressionName')) {
                @$zip->setCompressionName((string) $archivePath, ZipArchive::CM_STORE);
            }
            $queuedInBatch++;
            if ($queuedInBatch >= USERS_API_BACKUP_ZIP_BATCH_SIZE) {
                if (!$zip->close()) {
                    $zipOpen = false;
                    throw new RuntimeException('Unable to flush household photos to ZIP archive.');
                }
                $zipOpen = false;
                if ($zip->open($tmpZipPath) !== true) {
                    throw new RuntimeException('Unable to reopen ZIP archive during photo batching.');
                }
                $zipOpen = true;
                $queuedInBatch = 0;
            }
        }

        if (!$zip->close()) {
            $zipOpen = false;
            throw new RuntimeException('Unable to finalize ZIP backup archive.');
        }
        $zipOpen = false;

        if (!is_file($tmpZipPath)) {
            throw new RuntimeException('Finalized ZIP backup archive was not found.');
        }
        $writtenBytesValue = @filesize($tmpZipPath);
        $writtenBytes = is_int($writtenBytesValue) ? $writtenBytesValue : 0;
        if ($writtenBytes <= 0) {
            throw new RuntimeException('Finalized ZIP backup archive is empty.');
        }
        if (!@rename($tmpZipPath, $absolutePath)) {
            throw new RuntimeException('Unable to move finalized ZIP backup archive into backup storage.');
        }
    } catch (Throwable $exception) {
        if ($zipOpen) {
            @$zip->close();
        }
        @unlink($tmpZipPath);
        error_log('[users-api][run_backup] ' . $exception->getMessage());
        users_api_error(500, 'Unable to write ZIP backup file.');
    }

    $modifiedValue = @filemtime($absolutePath);
    $createdAt = is_int($modifiedValue) && $modifiedValue > 0
        ? gmdate('c', $modifiedValue)
        : gmdate('c');

    return [
        'file_name' => $fileName,
        'archive_format' => 'zip',
        'size_bytes' => $writtenBytes,
        'size_label' => users_api_backup_human_size($writtenBytes),
        'created_at' => $createdAt,
        'scope' => (string) ($backupPayload['scope'] ?? 'household_records'),
        'scope_label' => $scopeYear !== null ? 'Selected Year' : 'All Years',
        'selected_year' => $scopeYear,
        'years_included' => is_array($backupPayload['years_included'] ?? null) ? $backupPayload['years_included'] : [],
        'included_tables' => is_array($backupPayload['included_tables'] ?? null) ? $backupPayload['included_tables'] : [],
        'photo_count' => $photoCount,
        'photo_bytes' => $photoBytes,
    ];
}

/**
 * @return array<string, mixed>
 */
function users_api_backup_decode_payload(string $raw): array
{
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        users_api_error(422, 'Backup file is not a valid JSON document.');
    }

    if (!isset($decoded['tables']) || !is_array($decoded['tables'])) {
        users_api_error(422, 'Backup file has invalid table data.');
    }

    return $decoded;
}

/**
 * @return array{size_bytes:int,sha256:string}
 */
function users_api_backup_validate_jpeg_bytes(string $bytes, string $expectedSha256, string $label): array
{
    $size = strlen($bytes);
    if ($size <= 0 || $size > REG_PHOTO_MAX_STORED_BYTES) {
        users_api_error(422, 'Bundled household photo (' . $label . ') is empty or exceeds the 1 MB stored photo limit.');
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $detectedMime = strtolower((string) $finfo->buffer($bytes));
    if ($detectedMime !== 'image/jpeg') {
        users_api_error(422, 'Bundled household photo (' . $label . ') is not a valid JPEG image.');
    }

    $dimensions = @getimagesizefromstring($bytes);
    $width = is_array($dimensions) ? (int) ($dimensions[0] ?? 0) : 0;
    $height = is_array($dimensions) ? (int) ($dimensions[1] ?? 0) : 0;
    if ($width <= 0 || $height <= 0) {
        users_api_error(422, 'Bundled household photo (' . $label . ') is corrupted or unreadable.');
    }

    $actualSha256 = strtolower(hash('sha256', $bytes));
    $normalizedExpected = strtolower(trim($expectedSha256));
    if ($normalizedExpected !== '' && !hash_equals($normalizedExpected, $actualSha256)) {
        users_api_error(422, 'Bundled household photo (' . $label . ') failed integrity verification (SHA-256 mismatch).');
    }

    return [
        'size_bytes' => $size,
        'sha256' => $actualSha256,
    ];
}

/**
 * @return array{payload:array<string, mixed>,photo_entries:array<string, array{storage_key:string,archive_path:string,sha256:string,size_bytes:int,photo_ids:array<int, string>}>}
 */
function users_api_backup_inspect_zip_upload(string $zipPath, bool $validatePhotoBytes = true): array
{
    if (!users_api_backup_zip_supported()) {
        users_api_error(
            500,
            'PHP ZIP extension (ZipArchive) is not enabled on this server. Enable the zip extension to inspect or restore .zip backups.'
        );
    }

    $zip = new ZipArchive();
    if ($zip->open($zipPath) !== true) {
        users_api_error(422, 'Uploaded .zip file is not a valid ZIP archive.');
    }

    try {
        $entryCount = (int) $zip->numFiles;
        if ($entryCount <= 0) {
            users_api_error(422, 'Uploaded ZIP backup archive is empty.');
        }
        if ($entryCount > USERS_API_BACKUP_MAX_ARCHIVE_ENTRIES) {
            users_api_error(422, 'Uploaded ZIP backup archive contains too many files.');
        }

        $dataEntryIndex = -1;
        $zipPhotoEntries = [];
        $totalUncompressedBytes = 0;

        for ($index = 0; $index < $entryCount; $index++) {
            $stat = $zip->statIndex($index);
            if (!is_array($stat)) {
                users_api_error(422, 'Uploaded ZIP backup archive contains an unreadable entry.');
            }
            $rawName = (string) ($stat['name'] ?? '');
            $normalizedName = users_api_backup_normalize_zip_entry_name($rawName);
            if ($normalizedName === '') {
                users_api_error(422, 'Uploaded ZIP backup archive contains an unsafe file path.');
            }

            $entrySize = max(0, (int) ($stat['size'] ?? 0));
            $totalUncompressedBytes += $entrySize;
            if ($totalUncompressedBytes > USERS_API_BACKUP_MAX_ARCHIVE_UNCOMPRESSED_BYTES) {
                users_api_error(422, 'Uploaded ZIP backup archive exceeds the maximum uncompressed size limit.');
            }

            if ($normalizedName === USERS_API_BACKUP_ARCHIVE_DATA_ENTRY) {
                if ($dataEntryIndex !== -1) {
                    users_api_error(422, 'Uploaded ZIP backup archive contains duplicate backup.json files.');
                }
                if ($entrySize <= 0 || $entrySize > USERS_API_BACKUP_MAX_JSON_BYTES) {
                    users_api_error(422, 'backup.json inside the ZIP archive is empty or too large.');
                }
                $dataEntryIndex = $index;
                continue;
            }

            if ($normalizedName === USERS_API_BACKUP_ARCHIVE_PHOTOS_PREFIX) {
                if ($entrySize !== 0) {
                    users_api_error(422, 'Uploaded ZIP backup archive contains an invalid photos directory entry.');
                }
                continue;
            }

            if (str_starts_with($normalizedName, USERS_API_BACKUP_ARCHIVE_PHOTOS_PREFIX)) {
                $storageKey = substr($normalizedName, strlen(USERS_API_BACKUP_ARCHIVE_PHOTOS_PREFIX));
                if (!users_api_backup_is_valid_storage_key($storageKey)) {
                    users_api_error(422, 'Uploaded ZIP backup archive contains an unsupported file in photos/: ' . basename($normalizedName));
                }
                if (isset($zipPhotoEntries[$storageKey])) {
                    users_api_error(422, 'Uploaded ZIP backup archive contains a duplicate photo file: ' . $storageKey);
                }
                if ($entrySize <= 0 || $entrySize > REG_PHOTO_MAX_STORED_BYTES) {
                    users_api_error(422, 'Bundled household photo (' . $storageKey . ') is empty or exceeds the 1 MB photo size limit.');
                }
                $zipPhotoEntries[$storageKey] = [
                    'index' => $index,
                    'archive_path' => $normalizedName,
                    'size_bytes' => $entrySize,
                ];
                continue;
            }

            users_api_error(422, 'Uploaded ZIP backup archive contains unexpected files: ' . basename($normalizedName));
        }

        if ($dataEntryIndex < 0) {
            users_api_error(422, 'Uploaded ZIP backup archive is missing backup.json.');
        }

        $rawJson = $zip->getFromIndex($dataEntryIndex);
        if (!is_string($rawJson) || trim($rawJson) === '') {
            users_api_error(422, 'Unable to read backup.json from the uploaded ZIP archive.');
        }
        $payload = users_api_backup_decode_payload($rawJson);

        $tablesNode = is_array($payload['tables'] ?? null) ? $payload['tables'] : [];
        $referencedPhotoIds = users_api_backup_collect_table_photo_references($tablesNode);
        $photoRows = is_array($tablesNode['registration_photos']['rows'] ?? null)
            ? $tablesNode['registration_photos']['rows']
            : [];

        $manifestShaByKey = [];
        if (is_array($payload['photos']['files'] ?? null)) {
            foreach ($payload['photos']['files'] as $manifestItem) {
                if (!is_array($manifestItem)) {
                    continue;
                }
                $mKey = trim((string) ($manifestItem['storage_key'] ?? ''));
                $mSha = strtolower(trim((string) ($manifestItem['sha256'] ?? '')));
                if (users_api_backup_is_valid_storage_key($mKey) && preg_match('/^[0-9a-f]{64}$/', $mSha) === 1) {
                    $manifestShaByKey[$mKey] = $mSha;
                }
            }
        }

        $photoRowById = [];
        $validatedPhotoEntries = [];
        foreach ($photoRows as $row) {
            if (!is_array($row)) {
                continue;
            }
            try {
                $photoId = reg_photo_normalize_id($row['photo_id'] ?? '', false);
            } catch (Throwable $exception) {
                users_api_error(422, 'Backup archive contains an invalid photo_id in registration_photos.');
            }
            $state = strtolower(trim((string) ($row['state'] ?? '')));
            $deletedAt = trim((string) ($row['deleted_at'] ?? ''));
            $storageKey = trim((string) ($row['storage_key'] ?? ''));
            if ($state !== 'attached' || $deletedAt !== '') {
                users_api_error(422, 'Backup archive contains non-attached or deleted photo rows that cannot be restored.');
            }
            if (!users_api_backup_is_valid_storage_key($storageKey)) {
                users_api_error(422, 'Backup archive contains an invalid storage_key in registration_photos.');
            }
            if (!isset($zipPhotoEntries[$storageKey])) {
                users_api_error(422, 'Backup archive is incomplete: missing bundled image file for photo ' . $photoId . '.');
            }

            $rowSha = strtolower(trim((string) ($row['sha256'] ?? '')));
            if ($rowSha !== '' && preg_match('/^[0-9a-f]{64}$/', $rowSha) !== 1) {
                users_api_error(422, 'Backup archive contains an invalid SHA-256 checksum for photo ' . $photoId . '.');
            }
            if ($rowSha !== '' && isset($manifestShaByKey[$storageKey]) && !hash_equals($rowSha, $manifestShaByKey[$storageKey])) {
                users_api_error(422, 'Backup archive photo checksum mismatch between table data and manifest for photo ' . $photoId . '.');
            }
            $expectedSha = $rowSha !== '' ? $rowSha : ($manifestShaByKey[$storageKey] ?? '');

            $photoRowById[$photoId] = $row;
            if (!isset($validatedPhotoEntries[$storageKey])) {
                $validatedPhotoEntries[$storageKey] = [
                    'storage_key' => $storageKey,
                    'archive_path' => (string) $zipPhotoEntries[$storageKey]['archive_path'],
                    'sha256' => $expectedSha,
                    'size_bytes' => (int) $zipPhotoEntries[$storageKey]['size_bytes'],
                    'photo_ids' => [$photoId],
                ];
            } else {
                if (
                    $expectedSha !== ''
                    && $validatedPhotoEntries[$storageKey]['sha256'] !== ''
                    && !hash_equals($validatedPhotoEntries[$storageKey]['sha256'], $expectedSha)
                ) {
                    users_api_error(422, 'Backup archive contains conflicting checksums for photo file ' . $storageKey . '.');
                }
                if ($validatedPhotoEntries[$storageKey]['sha256'] === '' && $expectedSha !== '') {
                    $validatedPhotoEntries[$storageKey]['sha256'] = $expectedSha;
                }
                $validatedPhotoEntries[$storageKey]['photo_ids'][] = $photoId;
            }
        }

        foreach ($referencedPhotoIds as $referencedPhotoId) {
            if (!isset($photoRowById[$referencedPhotoId])) {
                users_api_error(
                    422,
                    'Backup archive is incomplete: a household record references photo ' . $referencedPhotoId . ' that is not included in registration_photos.'
                );
            }
        }

        foreach (array_keys($zipPhotoEntries) as $archiveStorageKey) {
            if (!isset($validatedPhotoEntries[$archiveStorageKey])) {
                users_api_error(
                    422,
                    'Backup archive contains an unreferenced image file in photos/: ' . $archiveStorageKey
                );
            }
        }

        if ($validatePhotoBytes) {
            foreach ($validatedPhotoEntries as $storageKey => $photoEntry) {
                $zipEntry = $zipPhotoEntries[$storageKey];
                $photoBytes = $zip->getFromIndex((int) $zipEntry['index']);
                if (!is_string($photoBytes) || $photoBytes === '') {
                    users_api_error(422, 'Unable to read bundled household photo (' . $storageKey . ') from the ZIP archive.');
                }
                $verified = users_api_backup_validate_jpeg_bytes(
                    $photoBytes,
                    (string) ($photoEntry['sha256'] ?? ''),
                    $storageKey
                );
                $validatedPhotoEntries[$storageKey]['sha256'] = $verified['sha256'];
                $validatedPhotoEntries[$storageKey]['size_bytes'] = $verified['size_bytes'];
                unset($photoBytes);
            }
        }

        return [
            'payload' => $payload,
            'photo_entries' => $validatedPhotoEntries,
        ];
    } finally {
        @$zip->close();
    }
}

/**
 * @return array{file_name:string,archive_format:string,size_bytes:int,tmp_path:string,payload:array<string,mixed>,photo_entries:array<string, array{storage_key:string,archive_path:string,sha256:string,size_bytes:int,photo_ids:array<int, string>}>}
 */
function users_api_uploaded_backup_file(bool $previewOnly = false): array
{
    $file = $_FILES['backup_file'] ?? null;
    if (!is_array($file)) {
        users_api_error(422, 'Backup file is required.');
    }

    $error = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($error === UPLOAD_ERR_NO_FILE) {
        users_api_error(422, 'Backup file is required.');
    }
    if ($error !== UPLOAD_ERR_OK) {
        $message = users_api_upload_error_message($error, users_api_backup_upload_limit_message());
        $statusCode = in_array($error, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) ? 413 : 422;
        users_api_error($statusCode, $message);
    }

    $tmpPath = (string) ($file['tmp_name'] ?? '');
    if ($tmpPath === '' || !is_file($tmpPath)) {
        users_api_error(422, 'Uploaded backup file is invalid.');
    }

    $size = (int) ($file['size'] ?? 0);
    if ($size <= 0) {
        users_api_error(422, 'Uploaded backup file is empty.');
    }
    if ($size > users_api_backup_effective_upload_limit_bytes()) {
        users_api_error(413, users_api_backup_upload_limit_message());
    }

    $fileName = users_api_backup_normalized_file_name($file['name'] ?? '', false);
    if ($fileName === '') {
        users_api_error(422, 'Backup file must be a .zip or .json file.');
    }

    $extension = users_api_backup_file_extension($fileName);
    $handle = @fopen($tmpPath, 'rb');
    $magic = $handle ? (string) fread($handle, 4) : '';
    if (is_resource($handle)) {
        fclose($handle);
    }
    $isZipMagic = in_array($magic, ["PK\x03\x04", "PK\x05\x06", "PK\x07\x08"], true);

    if ($extension === 'zip') {
        if (!$isZipMagic) {
            users_api_error(422, 'Selected .zip file is not a valid ZIP archive.');
        }
        $inspected = users_api_backup_inspect_zip_upload($tmpPath, !$previewOnly);
        return [
            'file_name' => $fileName,
            'archive_format' => 'zip',
            'size_bytes' => $size,
            'tmp_path' => $tmpPath,
            'payload' => $inspected['payload'],
            'photo_entries' => $inspected['photo_entries'],
        ];
    }

    if ($isZipMagic) {
        users_api_error(422, 'Selected file is a ZIP archive, not a JSON file. Rename it to .zip and try again.');
    }
    if ($size > USERS_API_BACKUP_MAX_JSON_BYTES) {
        users_api_error(413, 'JSON backup file exceeds the maximum supported size.');
    }

    $raw = file_get_contents($tmpPath);
    if (!is_string($raw) || $raw === '') {
        users_api_error(422, 'Uploaded backup file is invalid.');
    }

    return [
        'file_name' => $fileName,
        'archive_format' => 'json',
        'size_bytes' => strlen($raw),
        'tmp_path' => '',
        'payload' => users_api_backup_decode_payload($raw),
        'photo_entries' => [],
    ];
}

/**
 * @param array<string, mixed> $uploadedBackup
 * @return array<string, mixed>
 */
function users_api_backup_preview_summary(array $uploadedBackup): array
{
    $payload = is_array($uploadedBackup['payload'] ?? null) ? $uploadedBackup['payload'] : [];
    $tablesNode = is_array($payload['tables'] ?? null) ? $payload['tables'] : [];
    $allowlist = [];
    foreach (users_api_backup_household_table_allowlist() as $tableName) {
        $allowlist[strtolower($tableName)] = true;
    }

    $includedTables = [];
    $totalRows = 0;
    foreach ($tablesNode as $tableName => $tableData) {
        $normalizedName = trim((string) $tableName);
        if ($normalizedName === '' || !isset($allowlist[strtolower($normalizedName)]) || !is_array($tableData)) {
            continue;
        }
        $includedTables[] = $normalizedName;
        $rows = is_array($tableData['rows'] ?? null) ? $tableData['rows'] : [];
        $count = count($rows);
        if ($count === 0) {
            $count = max(0, (int) ($tableData['row_count'] ?? 0));
        }
        $totalRows += $count;
    }

    if ($includedTables === []) {
        users_api_error(422, 'Selected file does not contain restorable household tables.');
    }

    $householdRows = 0;
    foreach (['households', 'registration_households'] as $tableName) {
        $rows = is_array($tablesNode[$tableName]['rows'] ?? null) ? $tablesNode[$tableName]['rows'] : [];
        $count = count($rows);
        if ($count === 0) {
            $count = max(0, (int) ($tablesNode[$tableName]['row_count'] ?? 0));
        }
        $householdRows += $count;
    }

    $rollovers = [];
    $rolloverRows = is_array($tablesNode['registration_year_rollovers']['rows'] ?? null)
        ? $tablesNode['registration_year_rollovers']['rows']
        : [];
    foreach ($rolloverRows as $row) {
        if (!is_array($row)) {
            continue;
        }
        $sourceYear = users_api_backup_normalize_year($row['source_year'] ?? null);
        $targetYear = users_api_backup_normalize_year($row['target_year'] ?? null);
        if ($sourceYear !== null && $targetYear !== null) {
            $label = $sourceYear . '->' . $targetYear;
            if (!in_array($label, $rollovers, true)) {
                $rollovers[] = $label;
            }
        }
    }
    sort($rollovers, SORT_STRING);

    $photoEntries = is_array($uploadedBackup['photo_entries'] ?? null) ? $uploadedBackup['photo_entries'] : [];
    $photoRows = is_array($tablesNode['registration_photos']['rows'] ?? null)
        ? $tablesNode['registration_photos']['rows']
        : [];
    $photoCount = $photoRows !== [] ? count($photoRows) : count($photoEntries);

    return [
        'file_name' => (string) ($uploadedBackup['file_name'] ?? ''),
        'archive_format' => (string) ($uploadedBackup['archive_format'] ?? 'json'),
        'created_at' => (string) ($payload['created_at'] ?? ''),
        'years' => users_api_backup_payload_years($tablesNode),
        'included_tables' => $includedTables,
        'total_rows' => $totalRows,
        'household_rows' => $householdRows,
        'photo_count' => $photoCount,
        'rollovers' => $rollovers,
    ];
}

/**
 * @return array<string, string>
 */
function users_api_backup_existing_scope_table_map(PDO $pdo): array
{
    $map = [];
    foreach (users_api_backup_scope_table_names($pdo) as $tableName) {
        $map[strtolower($tableName)] = $tableName;
    }
    return $map;
}

/**
 * @param array<int, mixed> $columns
 * @return array<int, string>
 */
function users_api_backup_normalize_columns(array $columns): array
{
    $normalized = [];
    foreach ($columns as $value) {
        $column = trim((string) $value);
        if ($column === '' || preg_match('/^[A-Za-z0-9_]+$/', $column) !== 1) {
            continue;
        }
        if (!in_array($column, $normalized, true)) {
            $normalized[] = $column;
        }
    }
    return $normalized;
}

/**
 * @param array<string, array{storage_key:string,archive_path:string,sha256:string,size_bytes:int,photo_ids:array<int, string>}> $photoEntries
 * @return array{created_paths:array<int, string>,replaced_backups:array<int, array{dest:string,backup:string}>,staged_tmps:array<int, string>,written_count:int}
 */
function users_api_backup_stage_and_place_photos(string $zipPath, array $photoEntries): array
{
    $plan = [
        'created_paths' => [],
        'replaced_backups' => [],
        'staged_tmps' => [],
        'written_count' => 0,
    ];

    if ($photoEntries === []) {
        return $plan;
    }

    if ($zipPath === '' || !is_file($zipPath)) {
        throw new RuntimeException('Uploaded ZIP archive is no longer available for photo restore.');
    }

    $storageDir = reg_photo_storage_directory();
    $zip = new ZipArchive();
    if ($zip->open($zipPath) !== true) {
        throw new RuntimeException('Unable to reopen uploaded ZIP archive for photo restore.');
    }

    $stagedItems = [];
    try {
        foreach ($photoEntries as $storageKey => $photoEntry) {
            $safeKey = (string) $storageKey;
            $archivePath = (string) ($photoEntry['archive_path'] ?? '');
            $expectedSha = strtolower(trim((string) ($photoEntry['sha256'] ?? '')));
            $destPath = reg_photo_storage_path($safeKey);

            if (is_file($destPath) && is_readable($destPath) && $expectedSha !== '') {
                $existingSha = strtolower((string) (@hash_file('sha256', $destPath) ?: ''));
                if ($existingSha !== '' && hash_equals($expectedSha, $existingSha)) {
                    continue;
                }
            }

            $bytes = $zip->getFromName($archivePath);
            if (!is_string($bytes) || $bytes === '') {
                throw new RuntimeException('Unable to extract household photo from ZIP archive: ' . $safeKey);
            }

            users_api_backup_validate_jpeg_bytes($bytes, $expectedSha, $safeKey);

            $tmpPath = $storageDir . DIRECTORY_SEPARATOR . '.restore-' . bin2hex(random_bytes(12)) . '.tmp';
            $written = @file_put_contents($tmpPath, $bytes, LOCK_EX);
            unset($bytes);
            if (!is_int($written) || $written <= 0 || !is_file($tmpPath)) {
                @unlink($tmpPath);
                throw new RuntimeException('Unable to write temporary private photo file during restore.');
            }
            @chmod($tmpPath, 0640);
            $plan['staged_tmps'][] = $tmpPath;
            $stagedItems[] = [
                'tmp' => $tmpPath,
                'dest' => $destPath,
            ];
        }
    } catch (Throwable $exception) {
        @$zip->close();
        users_api_backup_rollback_placed_photos($plan);
        throw $exception;
    }
    @$zip->close();

    try {
        foreach ($stagedItems as $item) {
            $tmpPath = (string) $item['tmp'];
            $destPath = (string) $item['dest'];

            if (is_file($destPath)) {
                $backupPath = $storageDir . DIRECTORY_SEPARATOR . '.restore-bak-' . bin2hex(random_bytes(12)) . '.tmp';
                if (!@rename($destPath, $backupPath)) {
                    throw new RuntimeException('Unable to back up existing private photo before replacement.');
                }
                $plan['replaced_backups'][] = [
                    'dest' => $destPath,
                    'backup' => $backupPath,
                ];
            } else {
                $plan['created_paths'][] = $destPath;
            }

            if (!@rename($tmpPath, $destPath)) {
                throw new RuntimeException('Unable to move restored private photo into place.');
            }
            $plan['written_count']++;
        }
        $plan['staged_tmps'] = [];
    } catch (Throwable $exception) {
        users_api_backup_rollback_placed_photos($plan);
        throw $exception;
    }

    return $plan;
}

/**
 * @param array{created_paths:array<int, string>,replaced_backups:array<int, array{dest:string,backup:string}>,staged_tmps:array<int, string>,written_count:int} $plan
 */
function users_api_backup_rollback_placed_photos(array $plan): void
{
    foreach ($plan['staged_tmps'] ?? [] as $tmpPath) {
        if (is_string($tmpPath) && $tmpPath !== '' && is_file($tmpPath)) {
            @unlink($tmpPath);
        }
    }
    foreach ($plan['created_paths'] ?? [] as $createdPath) {
        if (is_string($createdPath) && $createdPath !== '' && is_file($createdPath)) {
            @unlink($createdPath);
        }
    }
    foreach (array_reverse($plan['replaced_backups'] ?? []) as $entry) {
        $destPath = (string) ($entry['dest'] ?? '');
        $backupPath = (string) ($entry['backup'] ?? '');
        if ($destPath !== '' && is_file($destPath)) {
            @unlink($destPath);
        }
        if ($backupPath !== '' && is_file($backupPath) && $destPath !== '') {
            @rename($backupPath, $destPath);
        }
    }
}

/**
 * @param array{created_paths:array<int, string>,replaced_backups:array<int, array{dest:string,backup:string}>,staged_tmps:array<int, string>,written_count:int} $plan
 * @param array<int, string> $existingStorageKeys
 * @param array<int, string> $restoredStorageKeys
 */
function users_api_backup_commit_placed_photos(array $plan, array $existingStorageKeys, array $restoredStorageKeys): void
{
    foreach ($plan['replaced_backups'] ?? [] as $entry) {
        $backupPath = (string) ($entry['backup'] ?? '');
        if ($backupPath !== '' && is_file($backupPath)) {
            @unlink($backupPath);
        }
    }

    $restoredLookup = array_fill_keys($restoredStorageKeys, true);
    $obsoleteKeys = [];
    foreach ($existingStorageKeys as $existingKey) {
        if (!isset($restoredLookup[$existingKey])) {
            $obsoleteKeys[] = $existingKey;
        }
    }

    if ($obsoleteKeys !== []) {
        reg_photo_delete_storage_keys($obsoleteKeys);
    }
}

/**
 * @param array<string, mixed> $uploadedBackup
 * @return array{tables_restored:int,rows_restored:int,photos_restored:int,archive_format:string}
 */
function users_api_backup_restore(PDO $pdo, array $uploadedBackup): array
{
    if (function_exists('set_time_limit')) {
        @set_time_limit(180);
    }

    $isEnvelope = array_key_exists('payload', $uploadedBackup) && is_array($uploadedBackup['payload']);
    $backupPayload = $isEnvelope ? $uploadedBackup['payload'] : $uploadedBackup;
    $archiveFormat = $isEnvelope
        ? strtolower(trim((string) ($uploadedBackup['archive_format'] ?? 'json')))
        : 'json';
    $zipTmpPath = $isEnvelope ? (string) ($uploadedBackup['tmp_path'] ?? '') : '';
    $photoEntries = ($isEnvelope && is_array($uploadedBackup['photo_entries'] ?? null))
        ? $uploadedBackup['photo_entries']
        : [];

    if ($archiveFormat !== 'zip') {
        $hasPhotoRows = is_array($backupPayload['tables']['registration_photos']['rows'] ?? null)
            && $backupPayload['tables']['registration_photos']['rows'] !== [];
        if ($hasPhotoRows || users_api_backup_payload_contains_photo_references($backupPayload)) {
            users_api_error(
                422,
                'Restore is blocked because this JSON-only backup references household photos without bundled image files. Please restore from a .zip backup archive instead.'
            );
        }
    }

    $tablesNode = $backupPayload['tables'] ?? null;
    if (!is_array($tablesNode) || $tablesNode === []) {
        users_api_error(422, 'Backup file does not contain restorable table data.');
    }

    $existingTables = users_api_backup_existing_scope_table_map($pdo);
    $backupHasPhotoTableRows = is_array($tablesNode['registration_photos']['rows'] ?? null)
        && $tablesNode['registration_photos']['rows'] !== [];
    if (($photoEntries !== [] || $backupHasPhotoTableRows) && !isset($existingTables['registration_photos'])) {
        reg_photo_bootstrap_table($pdo);
        $existingTables = users_api_backup_existing_scope_table_map($pdo);
    }

    if ($existingTables === []) {
        users_api_error(422, 'Current database has no household record tables that can be restored.');
    }

    users_api_backup_ensure_sync_procedures($pdo);

    $existingStorageKeys = users_api_backup_existing_photo_storage_keys($pdo);
    $preparedTables = [];
    foreach ($tablesNode as $rawTableName => $tableData) {
        $tableName = trim((string) $rawTableName);
        if ($tableName === '' || preg_match('/^[A-Za-z0-9_]+$/', $tableName) !== 1) {
            continue;
        }

        $existingName = $existingTables[strtolower($tableName)] ?? '';
        if ($existingName === '' || !is_array($tableData)) {
            continue;
        }

        $rows = [];
        $rawRows = $tableData['rows'] ?? [];
        if (is_array($rawRows)) {
            foreach ($rawRows as $row) {
                if (is_array($row)) {
                    $rows[] = $row;
                }
            }
        }

        $columns = users_api_backup_normalize_columns(is_array($tableData['columns'] ?? null) ? $tableData['columns'] : []);
        if ($columns === [] && $rows !== []) {
            $firstRow = $rows[0] ?? [];
            if (is_array($firstRow)) {
                $columns = users_api_backup_normalize_columns(array_keys($firstRow));
            }
        }

        $existingColumns = users_api_backup_table_columns($pdo, $existingName);
        $columns = array_values(array_intersect($columns, $existingColumns));
        if ($rows !== [] && $columns === []) {
            users_api_error(422, 'Backup file is incompatible with table schema: ' . $existingName . '.');
        }

        $preparedTables[$existingName] = [
            'columns' => $columns,
            'rows' => $rows,
        ];
    }

    if (isset($existingTables['registration_photos'])) {
        $photoTableName = $existingTables['registration_photos'];
        if (!isset($preparedTables[$photoTableName])) {
            // Clear existing registration_photos rows when restoring a legacy JSON backup
            // that predates photos so no orphaned photo metadata or files remain.
            $preparedTables[$photoTableName] = [
                'columns' => [],
                'rows' => [],
            ];
        }
    }

    if ($preparedTables === []) {
        users_api_error(422, 'Backup file does not contain household record tables that can be restored.');
    }

    $restoredStorageKeys = array_keys($photoEntries);
    $photoPlan = users_api_backup_stage_and_place_photos($zipTmpPath, $photoEntries);

    $tablesRestored = 0;
    $rowsRestored = 0;
    $foreignKeysDisabled = false;

    $pdo->beginTransaction();
    try {
        $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
        $foreignKeysDisabled = true;

        foreach ($preparedTables as $tableName => $tableData) {
            if (!is_string($tableName) || $tableName === '' || !is_array($tableData)) {
                continue;
            }

            $pdo->exec('DELETE FROM ' . users_api_quote_identifier($tableName));

            $columns = is_array($tableData['columns'] ?? null) ? $tableData['columns'] : [];
            $rows = is_array($tableData['rows'] ?? null) ? $tableData['rows'] : [];
            if ($columns !== [] && $rows !== []) {
                $columnSql = [];
                $placeholderSql = [];
                foreach ($columns as $index => $columnName) {
                    $columnSql[] = users_api_quote_identifier((string) $columnName);
                    $placeholderSql[] = ':c' . $index;
                }

                $insertSql = 'INSERT INTO ' . users_api_quote_identifier($tableName)
                    . ' (' . implode(', ', $columnSql) . ')'
                    . ' VALUES (' . implode(', ', $placeholderSql) . ')';
                $insertStmt = $pdo->prepare($insertSql);

                foreach ($rows as $row) {
                    if (!is_array($row)) {
                        continue;
                    }
                    $params = [];
                    foreach ($columns as $index => $columnName) {
                        $columnKey = (string) $columnName;
                        $params['c' . $index] = array_key_exists($columnKey, $row) ? $row[$columnKey] : null;
                    }
                    $insertStmt->execute($params);
                    $rowsRestored++;
                }
            }

            $tablesRestored++;
        }

        if ($foreignKeysDisabled) {
            $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
            $foreignKeysDisabled = false;
        }
        $pdo->commit();
    } catch (Throwable $exception) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        if ($foreignKeysDisabled) {
            try {
                $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
            } catch (Throwable $ignored) {
                // Best effort only.
            }
        }
        users_api_backup_rollback_placed_photos($photoPlan);
        throw $exception;
    }

    users_api_backup_commit_placed_photos($photoPlan, $existingStorageKeys, $restoredStorageKeys);

    $photosRestoredCount = isset($existingTables['registration_photos'])
        ? count((array) ($preparedTables[$existingTables['registration_photos']]['rows'] ?? []))
        : count($photoEntries);

    return [
        'tables_restored' => $tablesRestored,
        'rows_restored' => $rowsRestored,
        'photos_restored' => $photosRestoredCount,
        'archive_format' => $archiveFormat,
    ];
}

/**
 * @param array<string, mixed> $fileMeta
 * @return array<string, mixed>
 */
function users_api_backup_download_payload(array $fileMeta): array
{
    $absolutePath = (string) ($fileMeta['absolute_path'] ?? '');
    $fileName = users_api_backup_normalized_file_name($fileMeta['file_name'] ?? '');
    if ($absolutePath === '' || $fileName === '' || !is_file($absolutePath)) {
        users_api_error(404, 'Backup file not found.');
    }

    $sizeValue = @filesize($absolutePath);
    $sizeBytes = is_int($sizeValue) && $sizeValue > 0 ? $sizeValue : 0;
    if ($sizeBytes <= 0) {
        users_api_error(500, 'Backup file is empty.');
    }
    if ($sizeBytes > USERS_API_BACKUP_MAX_BASE64_DOWNLOAD_BYTES) {
        users_api_error(413, 'Backup file is too large for JSON download mode. Refresh the page to use direct binary download.');
    }

    $raw = file_get_contents($absolutePath);
    if (!is_string($raw) || $raw === '') {
        users_api_error(500, 'Unable to read backup file.');
    }

    return [
        'file_name' => $fileName,
        'mime_type' => users_api_backup_mime_type_for_file($fileName),
        'size_bytes' => $sizeBytes,
        'content_base64' => base64_encode($raw),
    ];
}

/**
 * @param array<string, mixed> $fileMeta
 */
function users_api_backup_stream_download(array $fileMeta): never
{
    $absolutePath = (string) ($fileMeta['absolute_path'] ?? '');
    $fileName = users_api_backup_normalized_file_name($fileMeta['file_name'] ?? '');
    if ($absolutePath === '' || $fileName === '' || !is_file($absolutePath) || !is_readable($absolutePath)) {
        users_api_error(404, 'Backup file not found.');
    }

    $sizeValue = @filesize($absolutePath);
    $sizeBytes = is_int($sizeValue) && $sizeValue > 0 ? $sizeValue : 0;
    if ($sizeBytes <= 0) {
        users_api_error(500, 'Backup file is empty.');
    }
    if ($sizeBytes > USERS_API_BACKUP_MAX_DOWNLOAD_BYTES) {
        users_api_error(413, 'Backup file is too large to download via API. Maximum supported size is ' . users_api_backup_human_size(USERS_API_BACKUP_MAX_DOWNLOAD_BYTES) . '.');
    }

    if (function_exists('ini_set')) {
        @ini_set('zlib.output_compression', 'Off');
    }
    while (ob_get_level() > 0) {
        ob_end_clean();
    }

    http_response_code(200);
    header('Content-Type: ' . users_api_backup_mime_type_for_file($fileName));
    header('Content-Disposition: attachment; filename="' . $fileName . '"');
    header('Content-Length: ' . $sizeBytes);
    header('X-Backup-File-Name: ' . $fileName);
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-store, max-age=0');
    header('Pragma: no-cache');

    $streamed = @readfile($absolutePath);
    if ($streamed === false) {
        error_log('[users-api][download_backup] Failed streaming backup file: ' . $fileName);
    }
    exit;
}

function users_api_backup_restore_friendly_error(Throwable $exception): string
{
    $message = strtolower(trim($exception->getMessage()));
    if ($message === '') {
        return 'Restore failed: backup file may be incompatible with current database schema.';
    }

    if (
        strpos($message, 'private photo storage') !== false
        || strpos($message, 'private photo') !== false
    ) {
        return 'Restore failed: private household photo storage directory is unavailable or not writable on this server.';
    }

    if (
        strpos($message, 'zip archive') !== false
        || strpos($message, 'ziparchive') !== false
        || strpos($message, 'extract household photo') !== false
    ) {
        return 'Restore failed: unable to read or extract the uploaded .zip backup archive.';
    }

    if (
        strpos($message, 'unable to install required database routine') !== false
        || strpos($message, 'failed to install required database routine') !== false
        || strpos($message, 'missing migration file') !== false
    ) {
        return auth_sync_routines_enabled()
            ? 'Restore failed: required database sync routines are missing. Please run migrations and try again.'
            : 'Restore failed: legacy database triggers are calling missing sync routines. Remove the old triggers from the database, or enable AUTH_ENABLE_SYNC_ROUTINES=1 on a server that allows routines.';
    }

    if (
        (strpos($message, 'procedure') !== false && strpos($message, 'does not exist') !== false)
        || strpos($message, 'create routine command denied') !== false
    ) {
        return auth_sync_routines_enabled()
            ? 'Restore failed: database sync routines are missing or not allowed for this database user.'
            : 'Restore failed: legacy database triggers are calling missing sync routines. Remove the old triggers from the database, or enable AUTH_ENABLE_SYNC_ROUTINES=1 on a server that allows routines.';
    }

    if (
        strpos($message, 'unable to remove legacy sync trigger') !== false
        || strpos($message, 'trigger command denied') !== false
        || strpos($message, 'drop trigger command denied') !== false
    ) {
        return 'Restore failed: legacy database triggers could not be removed with the current database user. Remove them in phpMyAdmin, or use a database user that can drop triggers.';
    }

    if (
        strpos($message, 'doesn\'t have a default value') !== false
        || strpos($message, 'cannot be null') !== false
        || strpos($message, 'unknown column') !== false
        || strpos($message, 'column count doesn\'t match') !== false
    ) {
        return 'Restore failed: backup file structure does not match the current database schema.';
    }

    if (strpos($message, 'foreign key') !== false) {
        return 'Restore failed: backup data has relationship conflicts.';
    }

    if (strpos($message, 'duplicate entry') !== false) {
        return 'Restore failed: duplicate values were found in backup data.';
    }

    return 'Restore failed: backup file may be incompatible with current database schema.';
}

/**
 * @param array<string, mixed> $authUser
 * @return array<string, mixed>
 */
function users_api_current_user_payload(PDO $pdo, array $authUser): array
{
    $current = users_api_find_user($pdo, (int) ($authUser['id'] ?? 0));
    $currentPayload = users_api_build_user_payload($current);

    // Fallback to session snapshot when DB lookup fails unexpectedly.
    if (!is_array($currentPayload)) {
        $currentPayload = [
            'id' => (int) ($authUser['id'] ?? 0),
            'fullName' => (string) ($authUser['full_name'] ?? ''),
            'username' => (string) ($authUser['username'] ?? ''),
            'role' => auth_normalize_role((string) ($authUser['role'] ?? '')),
            'roleLabel' => auth_role_label((string) ($authUser['role'] ?? '')),
            'contactNumber' => '',
            'isActive' => true,
            'status' => 'active',
            'requiresCredentialUpdate' => (bool) ($authUser['requires_credential_update'] ?? false),
            'createdAt' => '',
            'updatedAt' => '',
        ];
    }

    return $currentPayload;
}

/**
 * @param array<string, mixed> $authUser
 * @return array<string, mixed>
 */
function users_api_settings_payload(PDO $pdo, array $authUser): array
{
    $requesterRole = auth_user_role($authUser);
    $currentPayload = users_api_current_user_payload($pdo, $authUser);

    return [
        'current_user' => $currentPayload,
        'admin_account' => users_api_build_user_payload(users_api_find_by_role($pdo, AUTH_ROLE_SECRETARY)),
        'staff_accounts' => users_api_staff_accounts($pdo),
        'active_users' => users_api_active_accounts($pdo),
        'barangay_profile' => users_api_barangay_profile($pdo),
        'backup_status' => users_api_backup_status_payload(),
        'database_setup_status' => users_api_database_setup_status($pdo),
        'environment_status' => users_api_environment_status(),
        'backup_year_options' => users_api_backup_available_years($pdo),
        'staff_permissions' => [
            'staff_can_dissolve_household' => auth_get_setting($pdo, 'staff_can_dissolve_household', '1') === '1',
            'staff_can_replace_head' => auth_get_setting($pdo, 'staff_can_replace_head', '1') === '1',
        ],
    ];
}

/**
 * @param array<string, mixed> $user
 */
function users_api_refresh_session_user(array $user): void
{
    auth_start_session();
    $_SESSION[AUTH_SESSION_USER_KEY] = [
        'id' => (int) ($user['id'] ?? 0),
        'full_name' => (string) ($user['full_name'] ?? ''),
        'username' => (string) ($user['username'] ?? ''),
        'role' => auth_normalize_role((string) ($user['role'] ?? '')),
        'requires_credential_update' => (int) ($user['must_change_password'] ?? 0) === 1,
    ];
    $_SESSION[AUTH_SESSION_LAST_ACTIVITY_KEY] = time();
}

function users_api_username_exists(PDO $pdo, string $username, int $exceptUserId = 0): bool
{
    $sql = 'SELECT 1 FROM `users` WHERE `username` = :username';
    $params = ['username' => $username];
    if ($exceptUserId > 0) {
        $sql .= ' AND `id` <> :except_id';
        $params['except_id'] = $exceptUserId;
    }
    $sql .= ' LIMIT 1';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return (bool) $stmt->fetchColumn();
}

/**
 * @param array<int, string> $allowed
 */
function users_api_require_role(string $requesterRole, array $allowed): void
{
    if (!in_array($requesterRole, $allowed, true)) {
        users_api_error(403, 'You are not allowed to perform this action.');
    }
}

/**
 * @param array<string, mixed> $authUser
 * @param array<string, mixed> $metadata
 */
function users_api_audit_log(
    array $authUser,
    string $actionKey,
    string $actionType,
    string $details,
    string $recordType = '',
    string $recordId = '',
    array $metadata = []
): void {
    auth_audit_log([
        'user' => $authUser,
        'action_key' => users_api_text($actionKey, 100),
        'action_type' => users_api_text($actionType, 40),
        'module_name' => 'Settings',
        'record_type' => users_api_text($recordType, 80),
        'record_id' => users_api_text($recordId, 120),
        'details' => users_api_text($details, 255),
        'metadata' => $metadata,
    ]);
}

auth_bootstrap_store();
$authUser = auth_require_api([AUTH_ROLE_CAPTAIN, AUTH_ROLE_ADMIN, AUTH_ROLE_STAFF], true);
$pdo = auth_db();
auth_ensure_users_columns($pdo);

$requesterRole = auth_user_role($authUser);
$requesterRequiresCredentialUpdate = auth_admin_requires_credential_update($authUser);
$requestMethod = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));

if ($requestMethod === 'GET') {
    users_api_require_role($requesterRole, [AUTH_ROLE_CAPTAIN, AUTH_ROLE_ADMIN]);
    users_api_respond(200, [
        'success' => true,
        'data' => users_api_settings_payload($pdo, $authUser),
    ]);
}

if ($requestMethod !== 'POST') {
    users_api_error(405, 'Method not allowed.');
}

if (users_api_upload_request_exceeds_server_limit()) {
    users_api_error(413, users_api_upload_request_limit_message());
}

$csrfToken = (string) ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
if (!auth_csrf_valid($csrfToken)) {
    users_api_error(419, 'Invalid CSRF token.');
}

$payload = users_api_read_request_payload();
$action = strtolower(users_api_text($payload['action'] ?? '', 80));

if ($action === '') {
    users_api_error(400, 'Action is required.');
}

if ($requesterRequiresCredentialUpdate && $action !== 'update_own_credentials') {
    users_api_error(403, 'Update your temporary credentials before using other settings actions.');
}

try {
    if ($action === 'create_admin_account') {
        users_api_require_role($requesterRole, [AUTH_ROLE_CAPTAIN]);

        $fullName = users_api_text($payload['full_name'] ?? '', 120);
        $username = users_api_normalized_username($payload['username'] ?? '');
        $password = (string) ($payload['password'] ?? '');

        if ($fullName === '' || $username === '' || $password === '') {
            users_api_error(422, 'Full name, username, and password are required.');
        }
        if (!users_api_password_min($password)) {
            users_api_error(422, 'Password must be at least 8 characters.');
        }
        if (users_api_find_by_role($pdo, AUTH_ROLE_SECRETARY)) {
            users_api_error(409, 'Secretary account already exists. Use reset credentials instead.');
        }
        if (users_api_username_exists($pdo, $username)) {
            users_api_error(409, 'Username already exists.');
        }

        $stmt = $pdo->prepare(
            'INSERT INTO `users` (`full_name`, `username`, `password_hash`, `role`, `contact_number`, `is_active`, `must_change_password`)
             VALUES (:full_name, :username, :password_hash, :role, :contact_number, 1, 1)'
        );
        $stmt->execute([
            'full_name' => $fullName,
            'username' => $username,
            'password_hash' => password_hash($password, PASSWORD_DEFAULT),
            'role' => AUTH_ROLE_SECRETARY,
            'contact_number' => null,
        ]);

        users_api_audit_log(
            $authUser,
            'settings_admin_account_created',
            'created',
            'Created secretary account.',
            'user',
            $username,
            [
                'target_role' => AUTH_ROLE_SECRETARY,
                'target_full_name' => $fullName,
            ]
        );

        users_api_respond(200, [
            'success' => true,
            'message' => 'Secretary account created.',
            'data' => users_api_settings_payload($pdo, $authUser),
        ]);
    }

    if ($action === 'reset_admin_credentials') {
        users_api_require_role($requesterRole, [AUTH_ROLE_CAPTAIN]);

        $adminAccount = users_api_find_by_role($pdo, AUTH_ROLE_SECRETARY);
        if (!is_array($adminAccount)) {
            users_api_error(404, 'Secretary account not found.');
        }

        $username = users_api_normalized_username($payload['username'] ?? '');
        $password = (string) ($payload['password'] ?? '');
        if ($username === '' || $password === '') {
            users_api_error(422, 'Username and password are required.');
        }
        if (!users_api_password_min($password)) {
            users_api_error(422, 'Password must be at least 8 characters.');
        }
        $adminAccountId = (int) $adminAccount['id'];
        if (users_api_username_exists($pdo, $username, $adminAccountId)) {
            users_api_error(409, 'Username already exists.');
        }

        $stmt = $pdo->prepare(
            'UPDATE `users`
             SET `username` = :username,
                 `password_hash` = :password_hash,
                 `must_change_password` = 1,
                 `offline_reauth_token` = NULL,
                 `updated_at` = CURRENT_TIMESTAMP
             WHERE `id` = :id AND `role` = :role
             LIMIT 1'
        );
        $stmt->execute([
            'username' => $username,
            'password_hash' => password_hash($password, PASSWORD_DEFAULT),
            'id' => $adminAccountId,
            'role' => AUTH_ROLE_SECRETARY,
        ]);

        users_api_audit_log(
            $authUser,
            'settings_admin_credentials_reset',
            'updated',
            'Reset secretary credentials.',
            'user',
            $username,
            [
                'target_role' => AUTH_ROLE_SECRETARY,
                'target_user_id' => $adminAccountId,
            ]
        );

        users_api_respond(200, [
            'success' => true,
            'message' => 'Secretary credentials reset successfully.',
            'data' => users_api_settings_payload($pdo, $authUser),
        ]);
    }

    if ($action === 'remove_admin_account') {
        users_api_require_role($requesterRole, [AUTH_ROLE_CAPTAIN]);

        $adminAccount = users_api_find_by_role($pdo, AUTH_ROLE_SECRETARY);
        if (!is_array($adminAccount)) {
            users_api_error(404, 'Secretary account not found.');
        }

        $adminAccountId = (int) ($adminAccount['id'] ?? 0);
        $adminUsername = (string) ($adminAccount['username'] ?? '');
        $adminFullName = (string) ($adminAccount['full_name'] ?? '');

        $stmt = $pdo->prepare('DELETE FROM `users` WHERE `id` = :id AND `role` = :role LIMIT 1');
        $stmt->execute([
            'id' => $adminAccountId,
            'role' => AUTH_ROLE_SECRETARY,
        ]);

        if ($stmt->rowCount() === 0) {
            users_api_error(404, 'Secretary account not found.');
        }

        users_api_audit_log(
            $authUser,
            'settings_admin_account_removed',
            'deleted',
            'Removed secretary account.',
            'user',
            $adminUsername !== '' ? $adminUsername : (string) $adminAccountId,
            [
                'target_role' => AUTH_ROLE_SECRETARY,
                'target_user_id' => $adminAccountId,
                'target_full_name' => $adminFullName,
            ]
        );

        users_api_respond(200, [
            'success' => true,
            'message' => 'Secretary account removed. You can create a new secretary account.',
            'data' => users_api_settings_payload($pdo, $authUser),
        ]);
    }

    if ($action === 'set_admin_status') {
        users_api_require_role($requesterRole, [AUTH_ROLE_CAPTAIN]);

        $adminAccount = users_api_find_by_role($pdo, AUTH_ROLE_SECRETARY);
        if (!is_array($adminAccount)) {
            users_api_error(404, 'Secretary account not found.');
        }

        $status = strtolower(users_api_text($payload['status'] ?? '', 20));
        if ($status !== 'active' && $status !== 'deactivated') {
            users_api_error(422, 'Invalid status value.');
        }

        $adminUserId = (int) ($adminAccount['id'] ?? 0);
        $affectedStaffCount = 0;
        $nextStatusFlag = $status === 'active' ? 1 : 0;
        $oppositeStatusFlag = $status === 'active' ? 0 : 1;

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'UPDATE `users`
                 SET `is_active` = :is_active, `offline_reauth_token` = NULL, `updated_at` = CURRENT_TIMESTAMP
                 WHERE `id` = :id AND `role` = :role
                 LIMIT 1'
            );
            $stmt->execute([
                'is_active' => $nextStatusFlag,
                'id' => $adminUserId,
                'role' => AUTH_ROLE_SECRETARY,
            ]);

            $staffStmt = $pdo->prepare(
                'UPDATE `users`
                 SET `is_active` = :is_active, `offline_reauth_token` = NULL, `updated_at` = CURRENT_TIMESTAMP
                 WHERE `role` = :role AND `is_active` = :from_is_active'
            );
            $staffStmt->execute([
                'is_active' => $nextStatusFlag,
                'role' => AUTH_ROLE_STAFF,
                'from_is_active' => $oppositeStatusFlag,
            ]);
            $affectedStaffCount = (int) $staffStmt->rowCount();

            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }

        users_api_audit_log(
            $authUser,
            'settings_admin_status_updated',
            'updated',
            $status === 'active'
                ? 'Activated admin account and staff accounts.'
                : 'Deactivated admin account and staff accounts.',
            'user',
            (string) ($adminAccount['username'] ?? ''),
            [
                'target_role' => AUTH_ROLE_SECRETARY,
                'target_user_id' => $adminUserId,
                'status' => $status,
                'affected_staff_count' => $affectedStaffCount,
            ]
        );

        $message = $status === 'active'
            ? (
                $affectedStaffCount > 0
                    ? 'Secretary account activated. Staff accounts under secretary were also activated.'
                    : 'Secretary account activated.'
            )
            : (
                $affectedStaffCount > 0
                    ? 'Secretary account deactivated. Staff accounts under secretary were also deactivated.'
                    : 'Secretary account deactivated.'
            );

        users_api_respond(200, [
            'success' => true,
            'message' => $message,
            'data' => users_api_settings_payload($pdo, $authUser),
        ]);
    }

    if ($action === 'save_barangay_profile') {
        users_api_require_role($requesterRole, [AUTH_ROLE_CAPTAIN]);

        users_api_ensure_barangay_profile_table($pdo);

        $regionName = users_api_text($payload['region_name'] ?? '', 120);
        $provinceName = users_api_text($payload['province_name'] ?? '', 120);
        $cityName = users_api_text($payload['city_name'] ?? '', 120);
        $barangayName = users_api_text($payload['barangay_name'] ?? '', 160);
        $captainName = users_api_uppercase_name($payload['captain_name'] ?? '', 160);
        $secretaryName = users_api_uppercase_name($payload['secretary_name'] ?? '', 160);
        $stmt = $pdo->prepare(
            'INSERT INTO `barangay_profile` (
                `id`,
                `region_name`,
                `province_name`,
                `city_name`,
                `barangay_name`,
                `captain_name`,
                `secretary_name`,
                `updated_at`
             ) VALUES (
                1,
                :region_name,
                :province_name,
                :city_name,
                :barangay_name,
                :captain_name,
                :secretary_name,
                CURRENT_TIMESTAMP
             )
             ON DUPLICATE KEY UPDATE
                `region_name` = VALUES(`region_name`),
                `province_name` = VALUES(`province_name`),
                `city_name` = VALUES(`city_name`),
                `barangay_name` = VALUES(`barangay_name`),
                `captain_name` = VALUES(`captain_name`),
                `secretary_name` = VALUES(`secretary_name`),
                `updated_at` = CURRENT_TIMESTAMP'
        );
        $stmt->execute([
            'region_name' => $regionName,
            'province_name' => $provinceName,
            'city_name' => $cityName,
            'barangay_name' => $barangayName,
            'captain_name' => $captainName,
            'secretary_name' => $secretaryName,
        ]);

        users_api_audit_log(
            $authUser,
            'settings_barangay_profile_updated',
            'updated',
            'Updated barangay profile details.',
            'barangay_profile',
            '1',
            [
                'region_name' => $regionName,
                'province_name' => $provinceName,
                'city_name' => $cityName,
                'barangay_name' => $barangayName,
                'captain_name' => $captainName,
                'secretary_name' => $secretaryName,
            ]
        );

        users_api_respond(200, [
            'success' => true,
            'message' => 'Barangay profile saved successfully.',
            'data' => users_api_settings_payload($pdo, $authUser),
        ]);
    }

    if ($action === 'remove_legacy_sync_triggers') {
        users_api_require_role($requesterRole, [AUTH_ROLE_CAPTAIN]);

        if (auth_sync_routines_enabled()) {
            users_api_error(409, 'Disable routine mode before removing legacy sync triggers.');
        }

        try {
            $cleanup = users_api_backup_remove_legacy_sync_triggers($pdo);
        } catch (Throwable $exception) {
            $message = strtolower(trim($exception->getMessage()));
            if (
                strpos($message, 'unable to inspect database triggers') !== false
                || strpos($message, 'access denied') !== false
                || strpos($message, 'trigger command denied') !== false
            ) {
                users_api_error(422, 'Unable to remove legacy sync triggers with the current database user. Drop them in phpMyAdmin, then refresh this page.');
            }
            throw $exception;
        }

        $removed = is_array($cleanup['removed'] ?? null)
            ? array_values(array_unique(array_filter(array_map('strval', $cleanup['removed']))))
            : [];
        $removedCount = (int) ($cleanup['removed_count'] ?? count($removed));

        users_api_audit_log(
            $authUser,
            'settings_legacy_sync_triggers_removed',
            'deleted',
            $removedCount > 0
                ? 'Removed legacy registration sync triggers.'
                : 'Checked for legacy registration sync triggers.',
            'database_trigger',
            'legacy_sync_cleanup',
            [
                'removed_count' => $removedCount,
                'removed_triggers' => $removed,
            ]
        );

        users_api_respond(200, [
            'success' => true,
            'message' => $removedCount > 0
                ? 'Legacy registration sync triggers removed. Shared-hosting safe mode is ready.'
                : 'No legacy registration sync triggers were found.',
            'data' => users_api_settings_payload($pdo, $authUser),
            'cleanup' => $cleanup,
        ]);
    }

    if ($action === 'run_backup') {
        users_api_require_role($requesterRole, [AUTH_ROLE_CAPTAIN]);

        $backupScope = users_api_backup_normalize_scope($payload['backup_scope'] ?? '');
        $backupYear = $backupScope === 'selected_year'
            ? users_api_backup_normalize_year($payload['backup_year'] ?? null)
            : null;
        if ($backupScope === 'selected_year' && $backupYear === null) {
            users_api_error(422, 'Select a valid backup year first.');
        }

        $backupMeta = users_api_backup_create($pdo, $backupYear);
        $fileName = (string) ($backupMeta['file_name'] ?? '');
        $photoCount = (int) ($backupMeta['photo_count'] ?? 0);
        $scopeLabel = $backupYear !== null ? 'selected_year' : 'all_years';
        $photoSummary = $photoCount > 0
            ? ' (' . $photoCount . ' ' . ($photoCount === 1 ? 'photo' : 'photos') . ' included)'
            : '';
        $responseMessage = $backupYear !== null
            ? 'Household ZIP backup for year ' . $backupYear . ' completed successfully' . $photoSummary . '.'
            : 'Household ZIP backup for all years completed successfully' . $photoSummary . '.';

        users_api_audit_log(
            $authUser,
            'settings_backup_created',
            'created',
            'Created household records ZIP backup archive.',
            'backup',
            $fileName,
            [
                'file_name' => $fileName,
                'archive_format' => (string) ($backupMeta['archive_format'] ?? 'zip'),
                'scope' => 'household_records',
                'scope_mode' => $scopeLabel,
                'selected_year' => $backupYear,
                'years_included' => is_array($backupMeta['years_included'] ?? null) ? $backupMeta['years_included'] : [],
                'size_bytes' => (int) ($backupMeta['size_bytes'] ?? 0),
                'photo_count' => $photoCount,
                'photo_bytes' => (int) ($backupMeta['photo_bytes'] ?? 0),
                'created_at' => (string) ($backupMeta['created_at'] ?? ''),
                'included_tables' => is_array($backupMeta['included_tables'] ?? null) ? $backupMeta['included_tables'] : [],
            ]
        );

        users_api_respond(200, [
            'success' => true,
            'message' => $responseMessage,
            'data' => users_api_settings_payload($pdo, $authUser),
            'backup' => $backupMeta,
        ]);
    }

    if ($action === 'download_backup') {
        users_api_require_role($requesterRole, [AUTH_ROLE_CAPTAIN]);

        $requestedFileName = users_api_backup_normalized_file_name($payload['file_name'] ?? '');
        $selectedBackup = $requestedFileName !== ''
            ? users_api_backup_find_file_by_name($requestedFileName)
            : users_api_backup_latest_file();

        if (!is_array($selectedBackup)) {
            users_api_error(404, 'No backup file available for download.');
        }

        $streamRaw = $payload['stream'] ?? false;
        $shouldStream = $streamRaw === true
            || $streamRaw === 1
            || strtolower(trim((string) $streamRaw)) === 'true'
            || strtolower(trim((string) $streamRaw)) === '1';

        if ($shouldStream) {
            $fileName = users_api_backup_normalized_file_name($selectedBackup['file_name'] ?? '');
            $sizeBytes = (int) ($selectedBackup['size_bytes'] ?? 0);
            if ($fileName === '' || !is_file((string) ($selectedBackup['absolute_path'] ?? ''))) {
                users_api_error(404, 'Backup file not found.');
            }
            if ($sizeBytes > USERS_API_BACKUP_MAX_DOWNLOAD_BYTES) {
                users_api_error(
                    413,
                    'Backup file is too large to download via API. Maximum supported size is '
                    . users_api_backup_human_size(USERS_API_BACKUP_MAX_DOWNLOAD_BYTES) . '.'
                );
            }

            users_api_audit_log(
                $authUser,
                'settings_backup_downloaded',
                'access',
                'Downloaded household records backup file.',
                'backup',
                $fileName,
                [
                    'file_name' => $fileName,
                    'archive_format' => (string) ($selectedBackup['archive_format'] ?? users_api_backup_file_extension($fileName)),
                    'scope' => 'household_records',
                    'size_bytes' => $sizeBytes,
                ]
            );

            users_api_backup_stream_download($selectedBackup);
        }

        $downloadPayload = users_api_backup_download_payload($selectedBackup);
        $fileName = (string) ($downloadPayload['file_name'] ?? '');

        users_api_audit_log(
            $authUser,
            'settings_backup_downloaded',
            'access',
            'Downloaded household records backup file.',
            'backup',
            $fileName,
            [
                'file_name' => $fileName,
                'archive_format' => (string) ($selectedBackup['archive_format'] ?? users_api_backup_file_extension($fileName)),
                'scope' => 'household_records',
                'size_bytes' => (int) ($downloadPayload['size_bytes'] ?? 0),
            ]
        );

        users_api_respond(200, [
            'success' => true,
            'message' => 'Household backup file is ready for download.',
            'data' => users_api_settings_payload($pdo, $authUser),
            'download' => $downloadPayload,
        ]);
    }

    if ($action === 'preview_backup') {
        users_api_require_role($requesterRole, [AUTH_ROLE_CAPTAIN]);

        $uploadedBackup = users_api_uploaded_backup_file(true);
        users_api_respond(200, [
            'success' => true,
            'preview' => users_api_backup_preview_summary($uploadedBackup),
        ]);
    }

    if ($action === 'restore_backup') {
        users_api_require_role($requesterRole, [AUTH_ROLE_CAPTAIN]);

        try {
            $uploadedBackup = users_api_uploaded_backup_file(false);
            $restoreResult = users_api_backup_restore($pdo, $uploadedBackup);
            $fileName = (string) ($uploadedBackup['file_name'] ?? '');
            $photosRestored = (int) ($restoreResult['photos_restored'] ?? 0);

            $currentUserId = (int) ($authUser['id'] ?? 0);
            if ($currentUserId > 0) {
                $refreshedUser = users_api_find_user($pdo, $currentUserId);
                if (is_array($refreshedUser)) {
                    users_api_refresh_session_user($refreshedUser);
                    if (isset($_SESSION[AUTH_SESSION_USER_KEY]) && is_array($_SESSION[AUTH_SESSION_USER_KEY])) {
                        $authUser = $_SESSION[AUTH_SESSION_USER_KEY];
                    }
                }
            }

            users_api_audit_log(
                is_array($authUser) ? $authUser : [],
                'settings_backup_restored',
                'updated',
                'Restored household, resident, and photo data from backup file.',
                'backup',
                $fileName,
                [
                    'file_name' => $fileName,
                    'archive_format' => (string) ($restoreResult['archive_format'] ?? ($uploadedBackup['archive_format'] ?? 'json')),
                    'scope' => 'household_records',
                    'size_bytes' => (int) ($uploadedBackup['size_bytes'] ?? 0),
                    'tables_restored' => (int) ($restoreResult['tables_restored'] ?? 0),
                    'rows_restored' => (int) ($restoreResult['rows_restored'] ?? 0),
                    'photos_restored' => $photosRestored,
                ]
            );

            $photoRestoreSummary = $photosRestored > 0
                ? ' (' . $photosRestored . ' ' . ($photosRestored === 1 ? 'photo' : 'photos') . ' restored)'
                : '';

            users_api_respond(200, [
                'success' => true,
                'message' => 'Household backup restore completed successfully' . $photoRestoreSummary . '.',
                'data' => users_api_settings_payload($pdo, is_array($authUser) ? $authUser : []),
                'restore' => $restoreResult,
            ]);
        } catch (Throwable $exception) {
            $restoreFileName = users_api_backup_normalized_file_name($_FILES['backup_file']['name'] ?? '', false);
            $actorId = (int) ($authUser['id'] ?? 0);
            error_log(
                '[users-api][restore_backup] actor_id=' . $actorId
                . ' file=' . $restoreFileName
                . ' error=' . $exception->getMessage()
            );
            users_api_error(422, users_api_backup_restore_friendly_error($exception));
        }
    }

    if ($action === 'generate_captain_recovery_key') {
        users_api_require_role($requesterRole, [AUTH_ROLE_CAPTAIN]);
        $captainId = (int) ($authUser['id'] ?? 0);
        if ($captainId <= 0) {
            users_api_error(401, 'Invalid session.');
        }

        $newKey = auth_generate_recovery_key();
        $newKeyHash = auth_hash_recovery_key($newKey);

        $stmt = $pdo->prepare('UPDATE `users` SET `recovery_key_hash` = :hash, `updated_at` = CURRENT_TIMESTAMP WHERE `id` = :id AND `role` = :role LIMIT 1');
        $stmt->execute([
            'hash' => $newKeyHash,
            'id' => $captainId,
            'role' => AUTH_ROLE_CAPTAIN,
        ]);

        users_api_audit_log(
            $authUser,
            'captain_recovery_key_regenerated',
            'updated',
            'Generated new master recovery key.',
            'user',
            (string) ($authUser['username'] ?? ''),
            ['user_id' => $captainId]
        );

        users_api_respond(200, [
            'success' => true,
            'recovery_key' => $newKey,
            'message' => 'New master recovery key generated successfully.',
        ]);
    }

    if ($action === 'turnover_captain') {
        users_api_require_role($requesterRole, [AUTH_ROLE_CAPTAIN]);
        $captainId = (int) ($authUser['id'] ?? 0);
        if ($captainId <= 0) {
            users_api_error(401, 'Invalid session.');
        }

        $captainRow = users_api_find_user($pdo, $captainId);
        if (!is_array($captainRow)) {
            users_api_error(404, 'Captain account not found.');
        }

        $currentPassword = (string) ($payload['current_password'] ?? '');
        $newFullName = users_api_text($payload['new_full_name'] ?? '', 160);
        $newUsername = users_api_normalized_username($payload['new_username'] ?? '');
        $newPassword = (string) ($payload['new_password'] ?? '');
        $newPasswordConfirm = (string) ($payload['new_password_confirm'] ?? '');

        $storedPasswordHash = (string) ($captainRow['password_hash'] ?? '');
        $isAuthorized = false;
        if ($currentPassword !== '' && password_verify($currentPassword, $storedPasswordHash)) {
            $isAuthorized = true;
        } elseif ($newPassword !== '' && password_verify($newPassword, $storedPasswordHash)) {
            $isAuthorized = true;
        }

        if (!$isAuthorized) {
            users_api_error(400, 'Invalid current password. Please enter your correct password to authorize the turnover.');
        }

        if ($newFullName === '' || strlen($newFullName) < 3) {
            users_api_error(400, 'Please provide the incoming Captain full name (at least 3 characters).');
        }

        if ($newUsername === '' || !users_api_valid_username($newUsername)) {
            users_api_error(400, 'Incoming username must be 3-80 characters and contain only letters, numbers, dots, hyphens, or underscores.');
        }

        if (users_api_username_exists($pdo, $newUsername, $captainId)) {
            users_api_error(409, 'Username is already taken by another account.');
        }

        if ($newPassword === '' || $newPasswordConfirm === '') {
            users_api_error(400, 'Please enter and confirm the new password.');
        }

        if ($newPassword !== $newPasswordConfirm) {
            users_api_error(400, 'New password and confirmation do not match.');
        }

        if (strlen($newPassword) < 8 || !preg_match('/[^A-Za-z0-9]/', $newPassword)) {
            users_api_error(400, 'New password must be at least 8 characters and include at least 1 special character.');
        }

        $oldCaptainName = (string) ($captainRow['full_name'] ?? 'Barangay Captain');
        $oldUsername = (string) ($captainRow['username'] ?? '');

        // Ensure table exists BEFORE beginning transaction (DDL causes implicit commits in MySQL)
        users_api_ensure_barangay_profile_table($pdo);

        // Generate brand new Master Recovery Key
        $newRecoveryKey = auth_generate_recovery_key();
        $newRecoveryKeyHash = auth_hash_recovery_key($newRecoveryKey);

        try {
            $pdo->beginTransaction();

            $updateUserStmt = $pdo->prepare(
                'UPDATE `users`
                 SET `full_name` = :full_name,
                     `username` = :username,
                     `password_hash` = :password_hash,
                     `recovery_key_hash` = :recovery_key_hash,
                     `offline_reauth_token` = NULL,
                     `must_change_password` = 0,
                     `updated_at` = CURRENT_TIMESTAMP
                 WHERE `id` = :id AND `role` = :role
                 LIMIT 1'
            );
            $updateUserStmt->execute([
                'full_name' => $newFullName,
                'username' => $newUsername,
                'password_hash' => password_hash($newPassword, PASSWORD_DEFAULT),
                'recovery_key_hash' => $newRecoveryKeyHash,
                'id' => $captainId,
                'role' => AUTH_ROLE_CAPTAIN,
            ]);

            $updateProfileStmt = $pdo->prepare(
                'UPDATE `barangay_profile`
                 SET `captain_name` = :captain_name,
                     `updated_at` = CURRENT_TIMESTAMP
                 WHERE `id` = 1
                 LIMIT 1'
            );
            $updateProfileStmt->execute([
                'captain_name' => $newFullName,
            ]);

            if ($pdo->inTransaction()) {
                $pdo->commit();
            }
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            users_api_error(500, 'Unable to complete turnover: ' . $exception->getMessage());
        }

        try {
            users_api_audit_log(
                $authUser,
                'captain_turnover_completed',
                'updated',
                "Official leadership turnover completed from {$oldCaptainName} ({$oldUsername}) to {$newFullName} ({$newUsername}). Old recovery key revoked and new master recovery key issued.",
                'user',
                $newUsername,
                [
                    'old_captain_name' => $oldCaptainName,
                    'new_captain_name' => $newFullName,
                    'old_username' => $oldUsername,
                    'new_username' => $newUsername,
                ]
            );
        } catch (Throwable) {
            // Audit log failure shouldn't interrupt successful turnover flow
        }

        auth_logout();

        users_api_respond(200, [
            'success' => true,
            'message' => 'Official leadership turnover completed successfully.',
            'recovery_key' => $newRecoveryKey,
            'new_captain_name' => $newFullName,
            'new_username' => $newUsername,
        ]);
    }

    if ($action === 'update_own_credentials') {
        users_api_require_role($requesterRole, [AUTH_ROLE_ADMIN, AUTH_ROLE_CAPTAIN, AUTH_ROLE_STAFF]);

        $userId = (int) ($authUser['id'] ?? 0);
        if ($userId <= 0) {
            users_api_error(401, 'Invalid session.');
        }

        $currentRow = users_api_find_user($pdo, $userId);
        if (!is_array($currentRow)) {
            users_api_error(404, 'Account not found.');
        }
        if ((int) ($currentRow['is_active'] ?? 0) !== 1) {
            users_api_error(403, 'Your account is deactivated.');
        }

        $currentUsername = users_api_normalized_username($payload['current_username'] ?? '');
        $currentPassword = (string) ($payload['current_password'] ?? '');
        $newUsername = users_api_normalized_username($payload['new_username'] ?? '');
        $newPassword = (string) ($payload['new_password'] ?? '');

        if ($currentUsername === '' || $currentPassword === '' || $newUsername === '' || $newPassword === '') {
            users_api_error(422, 'All credential fields are required.');
        }
        if (!users_api_password_strong($newPassword)) {
            users_api_error(422, 'New password must be at least 8 characters and include 1 special character.');
        }

        $storedUsername = (string) ($currentRow['username'] ?? '');
        $passwordHash = (string) ($currentRow['password_hash'] ?? '');
        if ($currentUsername !== $storedUsername || !password_verify($currentPassword, $passwordHash)) {
            users_api_error(422, 'Current username or password is incorrect.');
        }

        if (users_api_username_exists($pdo, $newUsername, $userId)) {
            users_api_error(409, 'Username already exists.');
        }

        $samePassword = password_verify($newPassword, $passwordHash);
        if ($newUsername === $storedUsername && $samePassword) {
            users_api_error(422, 'New credentials must be different from current credentials.');
        }

        $stmt = $pdo->prepare(
            'UPDATE `users`
             SET `username` = :username,
                 `password_hash` = :password_hash,
                 `must_change_password` = 0,
                 `offline_reauth_token` = NULL,
                 `updated_at` = CURRENT_TIMESTAMP
             WHERE `id` = :id
             LIMIT 1'
        );
        $stmt->execute([
            'username' => $newUsername,
            'password_hash' => password_hash($newPassword, PASSWORD_DEFAULT),
            'id' => $userId,
        ]);

        $newOfflineReauthToken = auth_issue_offline_reauth_token($pdo, $userId);
        $updatedRow = users_api_find_user($pdo, $userId);
        if (is_array($updatedRow)) {
            users_api_refresh_session_user($updatedRow);
            $_SESSION[AUTH_SESSION_USER_KEY]['offline_reauth_token'] = $newOfflineReauthToken;
            $authUser = $_SESSION[AUTH_SESSION_USER_KEY];
        }

        users_api_audit_log(
            is_array($authUser) ? $authUser : [],
            'settings_own_credentials_updated',
            'security',
            'Updated own credentials.',
            'user',
            $newUsername,
            [
                'user_id' => $userId,
                'old_username' => $storedUsername,
                'new_username' => $newUsername,
            ]
        );

        users_api_respond(200, [
            'success' => true,
            'message' => $requesterRole === AUTH_ROLE_STAFF
                ? 'Credentials updated successfully. You can now continue to registration.'
                : 'Credentials updated successfully.',
            'data' => $requesterRole === AUTH_ROLE_STAFF
                ? ['current_user' => users_api_current_user_payload($pdo, is_array($authUser) ? $authUser : [])]
                : users_api_settings_payload($pdo, is_array($authUser) ? $authUser : []),
        ]);
    }

    if ($action === 'create_staff') {
        users_api_require_role($requesterRole, [AUTH_ROLE_ADMIN]);

        $fullName = users_api_text($payload['full_name'] ?? '', 120);
        $username = users_api_normalized_username($payload['username'] ?? '');
        $password = (string) ($payload['password'] ?? '');
        $contactNumber = users_api_text($payload['contact_number'] ?? '', 40);

        if ($fullName === '' || $username === '' || $password === '' || $contactNumber === '') {
            users_api_error(422, 'Full name, username, password, and contact number are required.');
        }
        if (!preg_match('/^\d{11}$/', $contactNumber)) {
            users_api_error(422, 'Mobile number must contain exactly 11 digits.');
        }
        if (!users_api_password_strong($password)) {
            users_api_error(422, 'Password must be at least 8 characters and include 1 special character.');
        }
        if (users_api_username_exists($pdo, $username)) {
            users_api_error(409, 'Username already exists.');
        }

        $countStmt = $pdo->prepare('SELECT COUNT(*) FROM `users` WHERE `role` = :role');
        $countStmt->execute(['role' => AUTH_ROLE_STAFF]);
        $staffCount = (int) $countStmt->fetchColumn();
        if ($staffCount >= 7) {
            users_api_error(422, 'Cannot create more than 7 staff accounts.');
        }

        $stmt = $pdo->prepare(
            'INSERT INTO `users` (`full_name`, `username`, `password_hash`, `role`, `contact_number`, `is_active`, `must_change_password`)
             VALUES (:full_name, :username, :password_hash, :role, :contact_number, 1, 1)'
        );
        $stmt->execute([
            'full_name' => $fullName,
            'username' => $username,
            'password_hash' => password_hash($password, PASSWORD_DEFAULT),
            'role' => AUTH_ROLE_STAFF,
            'contact_number' => $contactNumber,
        ]);

        users_api_audit_log(
            $authUser,
            'settings_staff_created',
            'created',
            'Created staff account.',
            'user',
            $username,
            [
                'target_role' => AUTH_ROLE_STAFF,
                'target_full_name' => $fullName,
                'contact_number' => $contactNumber,
                'requires_credential_update' => true,
            ]
        );

        users_api_respond(200, [
            'success' => true,
            'message' => 'Staff account created successfully. Staff must change the temporary credentials on first login.',
            'data' => users_api_settings_payload($pdo, $authUser),
        ]);
    }

    if ($action === 'reset_staff_credentials') {
        users_api_require_role($requesterRole, [AUTH_ROLE_ADMIN]);

        $staffId = (int) ($payload['staff_id'] ?? 0);
        $username = users_api_normalized_username($payload['username'] ?? '');
        $password = (string) ($payload['password'] ?? '');
        if ($staffId <= 0 || $username === '' || $password === '') {
            users_api_error(422, 'Staff account, username, and password are required.');
        }
        if (!users_api_password_strong($password)) {
            users_api_error(422, 'Temporary password must be at least 8 characters and include 1 special character.');
        }

        $staffAccount = users_api_find_user($pdo, $staffId);
        if (!is_array($staffAccount) || auth_normalize_role((string) ($staffAccount['role'] ?? '')) !== AUTH_ROLE_STAFF) {
            users_api_error(404, 'Staff account not found.');
        }

        $existingUsername = (string) ($staffAccount['username'] ?? '');
        if (users_api_username_exists($pdo, $username, $staffId)) {
            users_api_error(409, 'Username already exists.');
        }

        $stmt = $pdo->prepare(
            'UPDATE `users`
             SET `username` = :username,
                 `password_hash` = :password_hash,
                 `must_change_password` = 1,
                 `offline_reauth_token` = NULL,
                 `updated_at` = CURRENT_TIMESTAMP
             WHERE `id` = :id AND `role` = :role
             LIMIT 1'
        );
        $stmt->execute([
            'username' => $username,
            'password_hash' => password_hash($password, PASSWORD_DEFAULT),
            'id' => $staffId,
            'role' => AUTH_ROLE_STAFF,
        ]);

        users_api_audit_log(
            $authUser,
            'settings_staff_credentials_reset',
            'security',
            'Reset staff credentials.',
            'user',
            $username,
            [
                'target_role' => AUTH_ROLE_STAFF,
                'target_user_id' => $staffId,
                'old_username' => $existingUsername,
                'new_username' => $username,
                'requires_credential_update' => true,
            ]
        );

        users_api_respond(200, [
            'success' => true,
            'message' => 'Staff credentials reset successfully. Staff must change them on the next login.',
            'data' => users_api_settings_payload($pdo, $authUser),
        ]);
    }

    if ($action === 'set_staff_status') {
        users_api_require_role($requesterRole, [AUTH_ROLE_ADMIN]);

        $staffId = (int) ($payload['staff_id'] ?? 0);
        $status = strtolower(users_api_text($payload['status'] ?? '', 20));
        if ($staffId <= 0 || ($status !== 'active' && $status !== 'deactivated')) {
            users_api_error(422, 'Invalid staff status payload.');
        }

        $stmt = $pdo->prepare(
            'UPDATE `users`
             SET `is_active` = :is_active, `offline_reauth_token` = NULL, `updated_at` = CURRENT_TIMESTAMP
             WHERE `id` = :id AND `role` = :role
             LIMIT 1'
        );
        $stmt->execute([
            'is_active' => $status === 'active' ? 1 : 0,
            'id' => $staffId,
            'role' => AUTH_ROLE_STAFF,
        ]);

        if ($stmt->rowCount() === 0) {
            users_api_error(404, 'Staff account not found.');
        }

        users_api_audit_log(
            $authUser,
            'settings_staff_status_updated',
            'updated',
            $status === 'active' ? 'Activated staff account.' : 'Deactivated staff account.',
            'user',
            (string) $staffId,
            [
                'target_role' => AUTH_ROLE_STAFF,
                'target_user_id' => $staffId,
                'status' => $status,
            ]
        );

        users_api_respond(200, [
            'success' => true,
            'message' => $status === 'active' ? 'Staff account activated.' : 'Staff account deactivated.',
            'data' => users_api_settings_payload($pdo, $authUser),
        ]);
    }

    if ($action === 'delete_staff') {
        users_api_require_role($requesterRole, [AUTH_ROLE_ADMIN]);

        $staffId = (int) ($payload['staff_id'] ?? 0);
        if ($staffId <= 0) {
            users_api_error(422, 'Invalid staff account id.');
        }

        $stmt = $pdo->prepare('DELETE FROM `users` WHERE `id` = :id AND `role` = :role LIMIT 1');
        $stmt->execute([
            'id' => $staffId,
            'role' => AUTH_ROLE_STAFF,
        ]);
        if ($stmt->rowCount() === 0) {
            users_api_error(404, 'Staff account not found.');
        }

        users_api_audit_log(
            $authUser,
            'settings_staff_deleted',
            'deleted',
            'Deleted staff account.',
            'user',
            (string) $staffId,
            [
                'target_role' => AUTH_ROLE_STAFF,
                'target_user_id' => $staffId,
            ]
        );

        users_api_respond(200, [
            'success' => true,
            'message' => 'Staff account deleted.',
            'data' => users_api_settings_payload($pdo, $authUser),
        ]);
    }

    if ($action === 'get_staff_permissions') {
        users_api_require_role($requesterRole, [AUTH_ROLE_ADMIN, AUTH_ROLE_CAPTAIN]);
        $canDissolve = auth_get_setting($pdo, 'staff_can_dissolve_household', '1') === '1';
        $canReplace = auth_get_setting($pdo, 'staff_can_replace_head', '1') === '1';
        users_api_respond(200, [
            'success' => true,
            'staff_can_dissolve_household' => $canDissolve,
            'staff_can_replace_head' => $canReplace,
        ]);
    }

    if ($action === 'update_staff_permissions') {
        users_api_require_role($requesterRole, [AUTH_ROLE_ADMIN, AUTH_ROLE_CAPTAIN]);
        $canDissolve = !empty($payload['staff_can_dissolve_household']) ? '1' : '0';
        $canReplace = !empty($payload['staff_can_replace_head']) ? '1' : '0';
        $currentUsername = (string) ($authUser['username'] ?? 'system');

        auth_set_setting($pdo, 'staff_can_dissolve_household', $canDissolve, $currentUsername);
        auth_set_setting($pdo, 'staff_can_replace_head', $canReplace, $currentUsername);

        users_api_audit_log(
            $authUser,
            'update_staff_permissions',
            'updated',
            sprintf(
                'Updated staff census permissions — Dissolve Household: %s, Replace Head: %s',
                $canDissolve === '1' ? 'Enabled' : 'Disabled',
                $canReplace === '1' ? 'Enabled' : 'Disabled'
            ),
            'system_setting',
            'staff_permissions'
        );

        users_api_respond(200, [
            'success' => true,
            'message' => 'Staff permissions updated successfully.',
            'staff_can_dissolve_household' => $canDissolve === '1',
            'staff_can_replace_head' => $canReplace === '1',
        ]);
    }

    users_api_error(400, 'Unsupported action.');
} catch (Throwable $exception) {
    error_log(
        '[users-api] action=' . $action
        . ' actor_id=' . (int) ($authUser['id'] ?? 0)
        . ' error=' . $exception->getMessage()
    );
    users_api_error(500, 'Unable to process request right now.');
}
