<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';
$authUser = auth_require_page(['staff', 'secretary', 'admin']);
$authRole = auth_user_role($authUser);
$brandBarangay = trim(auth_env(['BARANGAY_NAME'], 'Barangay'));
$brandCity = trim(auth_env(['BARANGAY_CITY', 'CITY_NAME', 'MUNICIPALITY_NAME'], ''));
try {
  $profilePdo = auth_db();
  $profileStmt = $profilePdo->query('SELECT `barangay_name`, `city_name` FROM `barangay_profile` WHERE `id` = 1 LIMIT 1');
  $profileRow = $profileStmt instanceof PDOStatement ? $profileStmt->fetch(PDO::FETCH_ASSOC) : null;
  if (is_array($profileRow)) {
    $profileBarangay = trim((string) ($profileRow['barangay_name'] ?? ''));
    $profileCity = trim((string) ($profileRow['city_name'] ?? ''));
    if ($profileBarangay !== '') {
      $brandBarangay = $profileBarangay;
    }
    if ($profileCity !== '') {
      $brandCity = $profileCity;
    }
  }
} catch (Throwable $exception) {
  // Fall back to environment defaults when profile data is unavailable.
}
$brandLabel = $brandBarangay !== '' ? $brandBarangay : 'Barangay';
$brandSidebarLabel = $brandLabel;
if ($brandCity !== '' && stripos($brandLabel, $brandCity) === false) {
  $brandSidebarLabel = trim($brandLabel . ' ' . $brandCity);
}
$systemLabel = trim($brandSidebarLabel . ' Online Household Information Management System');
$footerBarangayLabel = $brandLabel;
if (stripos($footerBarangayLabel, 'barangay') !== 0) {
  $footerBarangayLabel = trim('Barangay ' . $footerBarangayLabel);
}
$footerLocationLabel = $footerBarangayLabel;
if ($brandCity !== '' && stripos($footerLocationLabel, $brandCity) === false) {
  $footerLocationLabel = trim($footerLocationLabel . ', ' . $brandCity);
}
$footerSystemLabel = trim($footerLocationLabel . ' Online Household Information Management System');
$editHouseholdId = trim((string) ($_GET['edit'] ?? ''));
$isRegistrationEditMode = $editHouseholdId !== '';
$registrationReturnSource = strtolower(trim((string) ($_GET['from'] ?? '')));
$isHouseholdEditReturn = $isRegistrationEditMode && $registrationReturnSource === 'household-view';
$canNavigateBackToHouseholds = in_array($authRole, [AUTH_ROLE_ADMIN, AUTH_ROLE_CAPTAIN], true);
$registrationSelectedYear = trim((string) ($_GET['year'] ?? ''));
$returnHouseholdId = trim((string) ($_GET['return_id'] ?? $editHouseholdId));
if ($isHouseholdEditReturn && $returnHouseholdId !== '') {
  $backToHouseholdsUrl = 'household-view.php?id=' . urlencode($returnHouseholdId) . ($registrationSelectedYear !== '' ? '&year=' . urlencode($registrationSelectedYear) : '');
  $backToHouseholdsLabel = 'Back to Household';
} else {
  $backToHouseholdsUrl = 'households.php' . ($registrationSelectedYear !== '' ? '?year=' . urlencode($registrationSelectedYear) : '');
  $backToHouseholdsLabel = 'Back to Households';
}
$regPdo = auth_db();
$staffCanDissolveSetting = auth_get_setting($regPdo, 'staff_can_dissolve_household', '1') === '1';
$staffCanReplaceHeadSetting = auth_get_setting($regPdo, 'staff_can_replace_head', '1') === '1';
$isPrivilegedUser = in_array($authRole, [AUTH_ROLE_ADMIN, AUTH_ROLE_CAPTAIN, AUTH_ROLE_SECRETARY], true);
$currentUserCanDissolve = $isPrivilegedUser || $staffCanDissolveSetting;
$currentUserCanReplaceHead = $isPrivilegedUser || $staffCanReplaceHeadSetting;

$registrationRequiresCredentialUpdate = $authRole === AUTH_ROLE_STAFF && !empty($authUser['requires_credential_update']);
$showStaffAccountSettings = $authRole === AUTH_ROLE_STAFF;
$staffCredentialsTitle = 'Change Credentials';
$staffCredentialsDescription = $registrationRequiresCredentialUpdate
  ? 'Update your username or password to continue.'
  : 'Update your username or password.';
$staffCredentialsBadge = $registrationRequiresCredentialUpdate ? 'Required' : '';
$registrationCurrentUsername = (string) ($authUser['username'] ?? '');
$registrationCurrentUserId = (int) ($authUser['id'] ?? 0);
$registrationCurrentFullName = trim((string) ($authUser['full_name'] ?? ''));
$registrationCurrentContact = trim((string) ($authUser['contact_number'] ?? ''));
$registrationCurrentCreatedAt = trim((string) ($authUser['created_at'] ?? ''));
$registrationRoleLabel = match ($authRole) {
  AUTH_ROLE_ADMIN => 'Administrator',
  AUTH_ROLE_CAPTAIN => 'Barangay Captain',
  AUTH_ROLE_SECRETARY => 'Barangay Secretary',
  default => 'Registration Staff',
};
$staffDisplayInitials = '';
if ($registrationCurrentFullName !== '') {
  $parts = preg_split('/\s+/', $registrationCurrentFullName);
  if (!empty($parts)) {
    $staffDisplayInitials = mb_strtoupper(mb_substr($parts[0], 0, 1));
    if (count($parts) > 1) {
      $staffDisplayInitials .= mb_strtoupper(mb_substr(end($parts), 0, 1));
    }
  }
}
if ($staffDisplayInitials === '') {
  $staffDisplayInitials = mb_strtoupper(mb_substr($registrationCurrentUsername, 0, 2));
}

$staffRegisteredCount = 0;
if ($registrationCurrentUserId > 0) {
  try {
    $countPdo = auth_db();
    $countStmt = $countPdo->prepare('SELECT COUNT(*) FROM `households` WHERE `created_by_user_id` = :uid');
    $countStmt->execute(['uid' => $registrationCurrentUserId]);
    $staffRegisteredCount = (int) $countStmt->fetchColumn();
  } catch (Throwable $e) {
    $staffRegisteredCount = 0;
  }
}
$registrationCsrfToken = auth_csrf_token();
$registrationStyleVersion = (string) (@filemtime(__DIR__ . '/assets/css/registration-style.css') ?: time());
$indexedDbStorageVersion = (string) (@filemtime(__DIR__ . '/assets/js/indexeddb-storage-scripts.js') ?: time());
$registrationOfflineInitVersion = (string) (@filemtime(__DIR__ . '/assets/js/registration-offline-init.js') ?: time());
$registrationScriptVersion = (string) (@filemtime(__DIR__ . '/assets/js/registration-scripts.js') ?: time());
$passwordToggleVersion = (string) (@filemtime(__DIR__ . '/assets/js/password-toggle.js') ?: time());
$registrationPhotoStorageVersion = (string) (@filemtime(__DIR__ . '/assets/js/registration-photo-storage.js') ?: time());
$photoCaptureVersion = (string) (@filemtime(__DIR__ . '/assets/js/photo-capture.js') ?: time());
$pickerBottomSheetVersion = (string) (@filemtime(__DIR__ . '/assets/js/picker-bottom-sheet.js') ?: time());
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="csrf-token" content="<?= htmlspecialchars($registrationCsrfToken, ENT_QUOTES, 'UTF-8') ?>">
  <meta name="theme-color" content="#0d6efd">
  <link rel="manifest" href="manifest.webmanifest">
  <title>Household Registration</title>
  <link rel="icon" type="image/png" href="assets/img/registration-app-icon-192.png">

  <!-- Bootstrap CSS -->
  <link href="bootstrap/bootstrap-5.3.8-dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="assets/vendor/bootstrap-icons/bootstrap-icons.css" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/registration-style.css?v=<?= htmlspecialchars($registrationStyleVersion, ENT_QUOTES, 'UTF-8') ?>">
  <link rel="stylesheet" href="assets/css/password-toggle.css?v=<?= htmlspecialchars($passwordToggleVersion, ENT_QUOTES, 'UTF-8') ?>">
  <style>
    html.is-offline-mode #openStaffAccountSettingsBtn {
      display: none !important;
    }
  </style>
  <script>
    (function () {
      var isOffline = !navigator.onLine || (function () {
        try {
          return sessionStorage.getItem('cabarian_offline_session_active') === 'true';
        } catch (e) {
          return false;
        }
      })();

      if (navigator.onLine) {
        try {
          sessionStorage.setItem('cabarian_session_authenticated', 'true');
        } catch (e) {}
      } else {
        var isSessionActive = false;
        try {
          isSessionActive = sessionStorage.getItem('cabarian_session_authenticated') === 'true'
            || sessionStorage.getItem('cabarian_offline_session_active') === 'true';
        } catch (e) {}

        if (!isSessionActive) {
          window.location.replace('login.php');
        }
      }

      if (isOffline) {
        document.documentElement.classList.add('is-offline-mode');
      }
    })();
  </script>
</head>

<body
  data-role="<?= htmlspecialchars($authRole, ENT_QUOTES, 'UTF-8') ?>"
  data-requires-credential-update="<?= $registrationRequiresCredentialUpdate ? 'true' : 'false' ?>"
  data-current-username="<?= htmlspecialchars($registrationCurrentUsername, ENT_QUOTES, 'UTF-8') ?>"
  data-current-user-id="<?= $registrationCurrentUserId ?>"
  data-current-full-name="<?= htmlspecialchars($registrationCurrentFullName, ENT_QUOTES, 'UTF-8') ?>"
  data-current-contact="<?= htmlspecialchars($registrationCurrentContact, ENT_QUOTES, 'UTF-8') ?>"
  data-current-created-at="<?= htmlspecialchars($registrationCurrentCreatedAt, ENT_QUOTES, 'UTF-8') ?>"
  data-registered-count="<?= $staffRegisteredCount ?>"
  data-offline-reauth-token="<?= htmlspecialchars((string) ($authUser['offline_reauth_token'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"
  data-can-dissolve="<?= $currentUserCanDissolve ? '1' : '0' ?>"
  data-can-replace-head="<?= $currentUserCanReplaceHead ? '1' : '0' ?>"
>
<?php echo auth_client_role_script($authRole); ?>
<div class="layout">
  <aside class="sidebar" id="sidebar">
    <div class="sidebar-brand">
      <img src="assets/img/barangay-cabarian-logo.png" alt="Cabarian Ligao City Logo" class="brand-logo">
      <div>
        <div class="brand-title">Cabarian Ligao City</div>
        <div class="brand-subtitle">Online Household Information Management System</div>
      </div>
    </div>

    <div class="sidebar-section sidebar-nav-section">
      <nav class="sidebar-nav">
        <a class="active" href="registration.php"><i class="bi bi-ui-checks-grid"></i> Registration</a>
      </nav>
    </div>

    <div class="sidebar-section sidebar-members">
      <div class="sidebar-panel-header">
        <div class="sidebar-panel-title-row">
          <span class="sidebar-panel-title">Members</span>
          <span class="badge rounded-pill" id="sidebarMemberCount">0</span>
        </div>
      </div>
      <a href="member.php" class="btn btn-light btn-sm sidebar-add-btn" id="addMemberBtn" aria-disabled="true">
        <i class="bi bi-person-plus"></i> Add Member
      </a>
      <div class="sidebar-member-list" id="sidebarMembersList"></div>
    </div>

    <div class="sidebar-footer">
      <div class="sidebar-quick">
        <div class="quick-card" id="syncCenterCard">
          <div class="quick-title">Connection &amp; Sync</div>
          <div class="sync-status sync-status-sidebar" id="syncStatusWrap" aria-live="polite">
            <div class="sync-status-main">
              <span class="sync-badge sync-badge-neutral" id="syncStatusBadge">Checking</span>
              <span class="sync-status-text" id="syncStatusText">Preparing sync status...</span>
            </div>
          </div>
          <div class="offline-pending-line sidebar-pending d-none" id="offlinePendingLine" aria-live="polite">
            <i class="bi bi-cloud-slash"></i>
            <span>Offline pending households: <strong id="offlinePendingCount">0</strong></span>
          </div>
        </div>
      </div>
      <div class="sidebar-actions">
        <?php if ($showStaffAccountSettings): ?>
          <button type="button" class="btn sidebar-staff-profile-btn" id="openStaffAccountSettingsBtn" title="View Staff Profile & Settings">
            <div class="staff-profile-avatar">
              <?= htmlspecialchars($staffDisplayInitials, ENT_QUOTES, 'UTF-8') ?>
            </div>
            <div class="staff-profile-info">
              <span class="staff-profile-name"><?= htmlspecialchars($registrationCurrentFullName !== '' ? $registrationCurrentFullName : $registrationCurrentUsername, ENT_QUOTES, 'UTF-8') ?></span>
              <span class="staff-profile-role"><?= htmlspecialchars($registrationRoleLabel, ENT_QUOTES, 'UTF-8') ?></span>
            </div>
            <i class="bi bi-chevron-right staff-profile-arrow"></i>
          </button>
        <?php endif; ?>
        <a href="logout.php" class="btn btn-light btn-sm sidebar-logout-btn">
          <i class="bi bi-box-arrow-right"></i> Log out
        </a>
      </div>
    </div>

  </aside>

  <div class="sidebar-overlay" id="sidebarOverlay" aria-hidden="true"></div>

  <main class="content">
    <div class="content-header mb-4">
      <div class="content-heading">
        <button class="sidebar-toggle btn btn-light btn-sm" type="button" id="sidebarToggle" aria-controls="sidebar" aria-expanded="false" aria-label="Open menu">
          <span class="menu-bars" aria-hidden="true"></span>
        </button>
        <div>
          <div class="content-title">Household Registration</div>
          <div class="content-subtitle"><?= htmlspecialchars($systemLabel, ENT_QUOTES, 'UTF-8') ?></div>
          <div class="content-subtitle content-subtitle-mobile"><?= htmlspecialchars($brandSidebarLabel, ENT_QUOTES, 'UTF-8') ?></div>
        </div>
      </div>
      <div class="content-meta">
        <div class="content-meta-actions">
          <?php if ($canNavigateBackToHouseholds): ?>
          <a href="<?= htmlspecialchars($backToHouseholdsUrl, ENT_QUOTES, 'UTF-8') ?>" class="btn btn-outline-secondary btn-sm back-to-households-btn" id="backToHouseholdsBtn" title="<?= htmlspecialchars($backToHouseholdsLabel, ENT_QUOTES, 'UTF-8') ?>">
            <i class="bi bi-arrow-left"></i> <span class="back-btn-label-desktop"><?= htmlspecialchars($backToHouseholdsLabel, ENT_QUOTES, 'UTF-8') ?></span><span class="back-btn-label-mobile">Back</span>
          </a>
          <?php endif; ?>
          <?php if (!$isRegistrationEditMode): ?>
          <button type="button" class="btn btn-outline-primary btn-sm" id="loadExistingBtn">
            <i class="bi bi-folder2-open"></i> Load Existing Household
          </button>
          <?php endif; ?>
        </div>
      </div>
    </div>

    <form id="censusForm" autocomplete="off">

    <!-- A. Household Head Information -->
    <div class="card section-card mb-4">
      <div class="card-header section-header head-section-header d-flex justify-content-between align-items-center gap-2">
        <div class="d-flex align-items-center gap-2 head-section-title-wrap min-w-0">
          <span class="head-section-title">A. Household Head Information</span>
          <span class="badge rounded-pill d-none d-md-inline-block">Required fields are marked *</span>
        </div>
      </div>
      <div class="card-body">
        <section class="registration-photo-panel registration-photo-panel-single" aria-labelledby="registrationPhotosHeading">
          <div class="registration-photo-panel-header">
            <div class="registration-photo-panel-title" id="registrationPhotosHeading">
              <i class="bi bi-camera-fill" aria-hidden="true"></i>
              Household Head Photo
            </div>
            <span class="badge rounded-pill">Optional</span>
          </div>
          <div class="registration-photo-grid">
            <section class="registration-photo-card" aria-labelledby="headProfilePhotoHeading">
              <div class="registration-photo-preview registration-photo-preview-profile">
                <img id="headProfilePhotoPreview" alt="Selected household head profile photo" hidden>
                <div class="registration-photo-placeholder" id="headProfilePhotoPlaceholder">
                  <i class="bi bi-person-fill" aria-hidden="true"></i>
                  <span class="visually-hidden">No photo</span>
                </div>
              </div>
              <div class="registration-photo-copy">
                <div class="registration-photo-heading" id="headProfilePhotoHeading">
                  Household Head
                </div>
                <div class="registration-photo-status text-muted" id="headProfilePhotoStatus" role="status" aria-live="polite">
                  No photo yet
                </div>
                <input
                  type="file"
                  class="visually-hidden registration-photo-input"
                  id="headProfilePhotoInput"
                  accept="image/*"
                  capture="environment"
                >
                <div class="registration-photo-actions">
                  <button type="button" class="btn btn-primary btn-sm registration-photo-capture-btn" id="headProfilePhotoCaptureBtn">
                    <i class="bi bi-camera-fill" aria-hidden="true"></i>
                    <span id="headProfilePhotoTriggerText">Open Camera</span>
                  </button>
                  <button type="button" class="btn btn-outline-danger btn-sm registration-photo-remove-btn" id="headProfilePhotoRemoveBtn" aria-label="Remove household head photo" title="Remove photo" hidden>
                    <i class="bi bi-trash3" aria-hidden="true"></i>
                    <span class="visually-hidden">Remove photo</span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        </section>

        <div class="row g-3">
          <div class="col-md-3"><label class="form-label required">First Name</label><input type="text" class="form-control" name="first_name" required></div>
          <div class="col-md-3"><label class="form-label">Middle Name</label><input type="text" class="form-control" name="middle_name"></div>
          <div class="col-md-3"><label class="form-label required">Last Name</label><input type="text" class="form-control" name="last_name" required></div>
          <div class="col-md-3">
            <label class="form-label" for="extension_name">Extension Name</label>
            <input type="text" class="form-control" name="extension_name" id="extension_name" list="extension_name_options" placeholder="None">
            <datalist id="extension_name_options">
              <option value="None"></option>
              <option value="Jr."></option>
              <option value="Sr."></option>
              <option value="II"></option>
              <option value="III"></option>
              <option value="IV"></option>
              <option value="V"></option>
            </datalist>
          </div>
          <div class="col-md-3"><label class="form-label required">Birthday</label><input type="date" class="form-control" name="birthday" id="birthday" required></div>
          <div class="col-md-3">
            <label class="form-label required" for="sex">Sex/Gender</label>
            <input type="text" class="form-control" name="sex" id="sex" list="sex_options" placeholder="Select" required>
            <datalist id="sex_options">
              <option value="Male"></option>
              <option value="Female"></option>
            </datalist>
          </div>
          <div class="col-md-3">
            <label class="form-label required" for="civil_status">Civil Status</label>
            <input type="text" class="form-control" name="civil_status" id="civil_status" list="civil_status_options" placeholder="Select" required>
            <datalist id="civil_status_options">
              <option value="Single"></option>
              <option value="Married"></option>
              <option value="Widowed"></option>
              <option value="Separated"></option>
            </datalist>
          </div>
          <div class="col-md-3">
            <label class="form-label" for="head_citizenship">Nationality/Citizenship</label>
            <input type="text" class="form-control" name="citizenship" id="head_citizenship" value="Filipino" data-picker="none">
          </div>
          <div class="col-md-3">
            <label class="form-label" for="religion">Religion</label>
            <input type="text" class="form-control" name="religion" id="religion" list="religion_options" placeholder="Select">
            <datalist id="religion_options">
              <option value="Roman Catholic"></option>
              <option value="Iglesia ni Cristo"></option>
              <option value="Islam"></option>
              <option value="Born Again Christian"></option>
              <option value="Protestant"></option>
              <option value="Seventh-day Adventist"></option>
              <option value="Jehovah's Witness"></option>
              <option value="Philippine Independent Church"></option>
              <option value="Buddhism"></option>
              <option value="Hinduism"></option>
              <option value="None"></option>
              <option value="Other"></option>
            </datalist>
          </div>
          <div class="col-md-3">
            <label class="form-label" for="blood_type">Blood Type</label>
            <input type="text" class="form-control" name="blood_type" id="blood_type" list="blood_type_options" placeholder="Select">
            <datalist id="blood_type_options">
              <option value="Unknown"></option>
              <option value="A+"></option>
              <option value="A-"></option>
              <option value="B+"></option>
              <option value="B-"></option>
              <option value="AB+"></option>
              <option value="AB-"></option>
              <option value="O+"></option>
              <option value="O-"></option>
            </datalist>
          </div>
          <div class="col-md-2"><label class="form-label">Height (cm)</label><input type="number" class="form-control positive-num" name="height" min="0" step="any" placeholder="cm"></div>
          <div class="col-md-2"><label class="form-label">Weight (kg)</label><input type="number" class="form-control positive-num" name="weight" min="0" step="any" placeholder="kg"></div>
          <div class="col-md-2"><label class="form-label">Age</label><input type="number" class="form-control" name="age" id="age" readonly></div>

          <div class="col-md-2" id="pregnantWrap" style="display:none;">
            <label class="form-label">Pregnant?</label>
            <div class="d-flex gap-3" style="min-height:42px; align-items:center;">
              <div class="form-check form-check-inline">
                <input class="form-check-input" type="radio" name="pregnant" id="pregnant_yes" value="Yes">
                <label class="form-check-label" for="pregnant_yes">Yes</label>
              </div>
              <div class="form-check form-check-inline">
                <input class="form-check-input" type="radio" name="pregnant" id="pregnant_no" value="No">
                <label class="form-check-label" for="pregnant_no">No</label>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- B. Contact & Location -->
    <div class="card section-card mb-4">
      <div class="card-header section-header">B. Contact & Location</div>
      <div class="card-body">
        <div class="row g-3">
          <div class="col-md-4">
            <label class="form-label required">Contact Number</label>
            <div class="input-group">
              <span class="input-group-text" style="border-radius:12px 0 0 12px;background:#eef2f7;font-weight:600;font-size:0.85rem;">+63</span>
              <input type="tel" class="form-control" name="contact" id="contactNumber" data-mask="999-999-9999" placeholder="9XX-XXX-XXXX" inputmode="numeric" maxlength="12" required style="border-radius:0 12px 12px 0;">
            </div>
          </div>
          <div class="col-md-4"><label class="form-label required">Complete Address</label><input type="text" class="form-control" name="address" required></div>
          <div class="col-md-4">
            <label class="form-label required" for="zone">Zone</label>
            <input type="text" class="form-control" name="zone" id="zone" list="zone_options" placeholder="Select" required>
            <datalist id="zone_options">
              <option value="Zone 1"></option>
              <option value="Zone 2"></option>
              <option value="Zone 3"></option>
              <option value="Zone 4"></option>
              <option value="Zone 5"></option>
              <option value="Zone 6"></option>
              <option value="Zone 7"></option>
            </datalist>
          </div>
          <div class="col-md-4"><label class="form-label">Barangay</label><input type="text" class="form-control" name="barangay"></div>
          <div class="col-md-4"><label class="form-label">City/Municipality</label><input type="text" class="form-control" name="city"></div>
          <div class="col-md-4"><label class="form-label">Province</label><input type="text" class="form-control" name="province"></div>
        </div>
      </div>
    </div>

    <!-- C. Education -->
    <div class="card section-card mb-4">
      <div class="card-header section-header">C. Education</div>
      <div class="card-body">
        <div class="row g-3">
          <div class="col-md-4">
            <label class="form-label required" for="head_education">Educational Attainment</label>
            <input type="text" class="form-control" name="education" id="head_education" list="education_options" placeholder="Select" required>
            <datalist id="education_options">
              <option value="No Formal Education"></option>
              <option value="Elementary"></option>
              <option value="Junior High School"></option>
              <option value="Senior High School"></option>
              <option value="Vocational/Technical"></option>
              <option value="College"></option>
              <option value="Postgraduate"></option>
            </datalist>
          </div>
          <div class="col-md-4 head-education-subfield"><label class="form-label">Degree/Course</label><input type="text" class="form-control" name="degree"></div>
          <div class="col-md-4 head-education-subfield"><label class="form-label">School Name</label><input type="text" class="form-control" name="school_name"></div>
          <div class="col-md-3 head-education-subfield">
            <label class="form-label">School Type</label>
            <input type="text" class="form-control" name="school_type" id="school_type" list="head_school_type_options" value="" placeholder="N/A">
            <datalist id="head_school_type_options">
              <option value="Public"></option>
              <option value="Private"></option>
              <option value="N/A"></option>
            </datalist>
          </div>
          <div class="col-md-3 head-education-subfield">
            <label class="form-label">Drop Out?</label>
            <input type="text" class="form-control" name="dropout" id="dropout" list="head_dropout_options" value="No" placeholder="Select">
            <datalist id="head_dropout_options">
              <option value="No"></option>
              <option value="Yes"></option>
              <option value="N/A"></option>
            </datalist>
          </div>
          <div class="col-md-3 head-education-subfield">
            <label class="form-label">Out of School Youth?</label>
            <input type="text" class="form-control" name="osy" id="osy" list="head_osy_options" value="No" placeholder="Select">
            <datalist id="head_osy_options">
              <option value="No"></option>
              <option value="Yes"></option>
              <option value="N/A"></option>
            </datalist>
          </div>
          <div class="col-md-3 head-education-subfield">
            <label class="form-label">Currently Studying?</label>
            <input type="text" class="form-control" name="currently_studying" id="currently_studying" list="head_studying_options" value="No" placeholder="Select">
            <datalist id="head_studying_options">
              <option value="No"></option>
              <option value="Yes"></option>
              <option value="N/A"></option>
            </datalist>
          </div>
        </div>
      </div>
    </div>

    <!-- D. Employment -->
    <div class="card section-card mb-4">
      <div class="card-header section-header">D. Employment</div>
      <div class="card-body">
        <div class="row g-3">
          <div class="col-md-3">
            <label class="form-label required">Occupation</label>
            <input type="text" class="form-control" name="occupation" list="occupation_options" placeholder="Select or type" required>
            <datalist id="occupation_options">
              <option value="Farmer"></option>
              <option value="Fisherfolk"></option>
              <option value="Teacher"></option>
              <option value="Government Employee"></option>
              <option value="Private Employee"></option>
              <option value="Business Owner"></option>
              <option value="Vendor"></option>
              <option value="Driver"></option>
              <option value="Construction Worker"></option>
              <option value="Skilled Worker"></option>
              <option value="Healthcare Worker"></option>
              <option value="Overseas Filipino Worker (OFW)"></option>
              <option value="Homemaker"></option>
              <option value="Student"></option>
              <option value="Retired"></option>
              <option value="Unemployed"></option>
              <option value="Not Applicable"></option>
              <option value="Other"></option>
            </datalist>
          </div>
          <div class="col-md-3">
            <label class="form-label required">Employment Status</label>
            <input type="text" class="form-control" name="employment_status" list="employment_status_options" placeholder="Select" required>
            <datalist id="employment_status_options">
              <option value="Employed"></option>
              <option value="Unemployed"></option>
              <option value="Self-employed"></option>
              <option value="Student"></option>
              <option value="Homemaker"></option>
              <option value="Retired"></option>
              <option value="Seasonal Worker"></option>
              <option value="Unable to Work"></option>
              <option value="Not Applicable"></option>
              <option value="Other"></option>
            </datalist>
          </div>
          <div class="col-md-3">
            <label class="form-label required">Type of Work</label>
            <input type="text" class="form-control" name="work_type" list="work_type_options" placeholder="Select" required>
            <datalist id="work_type_options">
              <option value="Government"></option>
              <option value="Private"></option>
              <option value="Self-employed"></option>
              <option value="Freelance"></option>
              <option value="Contractual"></option>
              <option value="Seasonal"></option>
              <option value="Agricultural"></option>
              <option value="Informal Sector"></option>
              <option value="Overseas Filipino Worker (OFW)"></option>
              <option value="Not Applicable"></option>
              <option value="Other"></option>
            </datalist>
          </div>
          <div class="col-md-3"><label class="form-label">Monthly Income</label><input type="text" class="form-control" name="monthly_income" placeholder="optional"></div>
        </div>
      </div>
    </div>

    <!-- E. Social Welfare -->
    <div class="card section-card mb-4">
      <div class="card-header section-header d-flex justify-content-between align-items-center">E. Social Welfare <span class="badge rounded-pill bg-light text-muted fw-normal">Optional</span></div>
      <div class="card-body">
        <div class="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-5 g-3">
          <div class="col">
            <label class="form-label">4Ps Member?</label>
            <input type="text" class="form-control" name="4ps" id="4ps" list="head_social_yes_no_options" value="No" placeholder="Select">
          </div>
          <div class="col">
            <label class="form-label">Senior Citizen?</label>
            <input type="text" class="form-control" name="senior" id="senior" list="head_social_yes_no_options" value="No" placeholder="Select">
          </div>
          <div class="col">
            <label class="form-label">Solo Parent?</label>
            <input type="text" class="form-control" name="solo_parent" id="solo_parent" list="head_social_yes_no_options" value="No" placeholder="Select">
          </div>
          <div class="col">
            <label class="form-label">PWD?</label>
            <input type="text" class="form-control" name="pwd" id="pwd" list="head_social_yes_no_options" value="No" placeholder="Select">
          </div>
          <div class="col">
            <label class="form-label">Indigenous People (IP)?</label>
            <input type="text" class="form-control" name="ip" id="ip" list="head_social_yes_no_options" value="No" placeholder="Select">
          </div>
        </div>
        <datalist id="head_social_yes_no_options">
          <option value="No"></option>
          <option value="Yes"></option>
        </datalist>
      </div>
    </div>

    <!-- F. Voter Info -->
    <div class="card section-card mb-4">
      <div class="card-header section-header d-flex justify-content-between align-items-center">F. Voter Information <span class="badge rounded-pill bg-light text-muted fw-normal">Optional</span></div>
      <div class="card-body">
        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label">Registered Voter?</label>
            <input type="text" class="form-control" name="voter" id="voter" list="head_social_yes_no_options" value="No" placeholder="Select">
          </div>
          <div class="col-md-6"><label class="form-label">Precinct Number</label><input type="text" class="form-control" name="precinct"></div>
        </div>
      </div>
    </div>

    <!-- G. Government IDs -->
    <div class="card section-card mb-4">
      <div class="card-header section-header d-flex justify-content-between align-items-center">G. Government IDs <span class="badge rounded-pill bg-light text-muted fw-normal">Optional</span></div>
      <div class="card-body">
        <div class="row g-3">
          <div class="col-md-4"><label class="form-label">SSS Number</label><input type="text" class="form-control gov-id-mask" name="sss" data-mask="99-9999999-9" placeholder="00-0000000-0" maxlength="12" inputmode="numeric"></div>
          <div class="col-md-4"><label class="form-label">PhilHealth Number</label><input type="text" class="form-control gov-id-mask" name="philhealth" data-mask="99-999999999-9" placeholder="00-000000000-0" maxlength="14" inputmode="numeric"></div>
          <div class="col-md-4"><label class="form-label">GSIS Number</label><input type="text" class="form-control gov-id-mask" name="gsis" data-mask="99999999999" placeholder="00000000000" maxlength="11" inputmode="numeric"></div>
          <div class="col-md-3"><label class="form-label">TIN Number</label><input type="text" class="form-control gov-id-mask" name="tin" data-mask="999-999-999-999" placeholder="000-000-000-000" maxlength="15" inputmode="numeric"></div>
          <div class="col-md-3"><label class="form-label">PhilSys National ID</label><input type="text" class="form-control gov-id-mask" name="philid" data-mask="9999-9999-9999-9999" placeholder="0000-0000-0000-0000" maxlength="19" inputmode="numeric"></div>
          <div class="col-md-3"><label class="form-label">Driver's License</label><input type="text" class="form-control" name="driver_license" placeholder="XXX-XX-XXXXXX" maxlength="14"></div>
          <div class="col-md-3"><label class="form-label">Passport Number</label><input type="text" class="form-control" name="passport" placeholder="P1234567A" maxlength="10" style="text-transform:uppercase;"></div>
        </div>
      </div>
    </div>

    <div class="card section-card mb-4">
      <div class="card-header section-header">H. Household Data</div>
      <div class="card-body">
        <div class="row g-3 household-data-primary-row">
          <div class="col-md-3">
            <label class="form-label required">No. of Household Members</label>
            <input type="number" class="form-control" name="num_members" required readonly>
            <div class="form-check align-items-start mt-2 pt-1" style="cursor: pointer;">
              <input class="form-check-input mt-1 flex-shrink-0" type="checkbox" id="soloHouseholdCheck" name="is_solo_household" value="1">
              <label class="form-check-label user-select-none" for="soloHouseholdCheck" style="cursor: pointer; line-height: 1.25;">
                <span class="d-block fw-semibold text-dark small"><i class="bi bi-person-fill text-primary me-1"></i>Single-Person Household</span>
                <span class="d-block text-muted" style="font-size: 0.75rem;">(Living alone)</span>
              </label>
            </div>
          </div>
          <div class="col-md-3">
            <label class="form-label required" for="relation_to_head">Relationship to Head</label>
            <input type="text" class="form-control" name="relation_to_head" id="relation_to_head" list="relation_to_head_options" placeholder="Select" value="Head" required>
            <datalist id="relation_to_head_options">
              <option value="Head"></option>
              <option value="Spouse"></option>
              <option value="Father"></option>
              <option value="Mother"></option>
              <option value="Son"></option>
              <option value="Daughter"></option>
              <option value="Brother"></option>
              <option value="Sister"></option>
              <option value="Grandfather"></option>
              <option value="Grandmother"></option>
              <option value="Grandson"></option>
              <option value="Granddaughter"></option>
              <option value="In-law"></option>
              <option value="Other Relative"></option>
              <option value="Non-relative"></option>
              <option value="Other"></option>
            </datalist>
          </div>
          <div class="col-md-3"><label class="form-label">No. of Children</label><input type="number" class="form-control" name="num_children" readonly></div>
          <div class="col-md-3"><label class="form-label">Marital Partner Name</label><input type="text" class="form-control" name="partner_name" placeholder="optional"></div>
        </div>
      </div>
    </div>

    <!-- I. Housing & Utilities -->
    <div class="card section-card mb-4">
      <div class="card-header section-header d-flex justify-content-between align-items-center">I. Housing &amp; Utilities <span class="badge rounded-pill bg-light text-muted fw-normal">Optional</span></div>
      <div class="card-body">
        <div class="row g-3">
          <div class="col-md-4">
            <label class="form-label" for="ownership">House Ownership</label>
            <input type="text" class="form-control" name="ownership" id="ownership" list="ownership_options" placeholder="Select or type" value="Owned">
            <datalist id="ownership_options">
              <option value="Owned"></option>
              <option value="Rented"></option>
              <option value="Rent-free"></option>
              <option value="Shared/Co-owned"></option>
              <option value="Government-provided"></option>
              <option value="Employer-provided"></option>
              <option value="Informal Settler"></option>
              <option value="Other"></option>
            </datalist>
          </div>
          <div class="col-md-4">
            <label class="form-label" for="house_type">House Type</label>
            <input type="text" class="form-control" name="house_type" id="house_type" list="house_type_options" placeholder="Select or type">
            <datalist id="house_type_options">
              <option value="Concrete"></option>
              <option value="Semi-concrete"></option>
              <option value="Wood"></option>
              <option value="Mixed"></option>
              <option value="Makeshift/Light Materials"></option>
              <option value="Apartment/Condominium"></option>
              <option value="Duplex"></option>
              <option value="Other"></option>
            </datalist>
          </div>
          <div class="col-md-4">
            <label class="form-label" for="toilet">Toilet Type</label>
            <input type="text" class="form-control" list="toilet_options" name="toilet" id="toilet" placeholder="Select or type">
            <datalist id="toilet_options">
              <option value="Water-sealed (Flush toilet)"></option>
              <option value="Pour-flush"></option>
              <option value="Pit latrine"></option>
              <option value="Composting toilet / Eco-toilet"></option>
              <option value="Shared toilet"></option>
              <option value="Public toilet"></option>
              <option value="No toilet facility"></option>
              <option value="Other"></option>
            </datalist>
          </div>
          <div class="col-md-3"><label class="form-label">Number of Rooms</label><input type="number" class="form-control" name="num_rooms"></div>
          <div class="col-md-3">
            <label class="form-label">Electricity?</label>
            <input type="text" class="form-control" name="electricity" id="electricity" list="head_social_yes_no_options" value="No" placeholder="Select">
          </div>
          <div class="col-md-3">
            <label class="form-label" for="water_source">Water Source</label>
            <input type="text" class="form-control" list="water_source_options" name="water" id="water_source" placeholder="Select or type">
            <datalist id="water_source_options">
              <option value="Piped water (Direktang linya ng tubig sa bahay)"></option>
              <option value="Deep well (Malalim na balon na may pump)"></option>
              <option value="Shallow well (Mababaw na balon)"></option>
              <option value="Hand pump / Poso"></option>
              <option value="Spring / Bukal"></option>
              <option value="Rainwater collection (Imbakan ng tubig-ulan)"></option>
              <option value="River / (Ilog)"></option>
              <option value="Water refilling station (Binibiling inumin)"></option>
              <option value="Delivered by truck / (Dinadala ng water truck)"></option>
              <option value="Other (Specify)"></option>
            </datalist>
          </div>
          <div class="col-md-3">
            <label class="form-label">Internet Access?</label>
            <input type="text" class="form-control" name="internet" id="internet" list="head_social_yes_no_options" value="No" placeholder="Select">
          </div>
        </div>
      </div>
    </div>

    <!-- Actions -->
    <div class="action-bar">
      <div class="action-buttons">
        <button type="button" class="btn btn-outline-primary" id="previewBtn"><i class="bi bi-eye"></i> Preview</button>
        <button type="button" class="btn btn-outline-primary <?= $isRegistrationEditMode ? '' : 'd-none' ?>" id="cancelEditBtn"><i class="bi bi-arrow-left"></i> <span class="cancel-edit-text-desktop d-none d-sm-inline"><?= $isHouseholdEditReturn ? 'Back to Household' : 'Back to Registration' ?></span><span class="cancel-edit-text-mobile d-inline d-sm-none">Back</span></button>
        <button type="button" class="btn btn-secondary <?= $isRegistrationEditMode ? 'd-none' : '' ?>" id="clearBtn"><i class="bi bi-x-circle"></i> Clear</button>
        <button type="button" class="btn btn-outline-danger <?= ($isRegistrationEditMode && $currentUserCanDissolve) ? '' : 'd-none' ?>" id="dissolveHouseholdBtn"><i class="bi bi-house-slash"></i> Dissolve Household</button>
        <button type="button" class="btn btn-primary" id="saveBtn"><i class="bi bi-save"></i> <?= $isRegistrationEditMode ? 'Update Household' : 'Save Registration' ?></button>
        <button type="button" class="btn btn-outline-secondary action-more-btn" id="actionMoreBtn" aria-label="More options" title="More Options"><i class="bi bi-three-dots-vertical"></i><span class="d-none d-md-inline ms-1">More</span></button>
      </div>
    </div>

    </form>

    <footer class="footer page-footer py-3 text-center">
      <div class="footer-inner">
        <p class="mb-1 fw-semibold"><?= htmlspecialchars(auth_footer_system_name(), ENT_QUOTES, 'UTF-8') ?></p>
        <p class="mb-0 small">&copy; <span id="year"></span> <?= htmlspecialchars($brandSidebarLabel, ENT_QUOTES, 'UTF-8') ?></p>
      </div>
    </footer>
  </main>
</div>

<!-- Mobile More Actions Bottom Sheet Modal -->
<div class="modal fade picker-modal-sheet" id="moreActionsModal" tabindex="-1" aria-labelledby="moreActionsModalTitle" aria-hidden="true">
  <div class="modal-dialog modal-dialog-bottom">
    <div class="modal-content p-3 pb-4">
      <div class="picker-drag-handle" aria-hidden="true"></div>
      <div class="d-flex align-items-center justify-content-between mb-3 px-1 pt-1">
        <h6 class="modal-title fw-bold mb-0 text-dark" id="moreActionsModalTitle">More Actions</h6>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="list-group list-group-flush border-0">
        <button type="button" class="list-group-item list-group-item-action d-flex align-items-center gap-3 py-3 px-3 border-0 rounded-3 mb-2 bg-light <?= ($isRegistrationEditMode && $currentUserCanReplaceHead) ? '' : 'd-none' ?>" id="sheetReplaceHeadBtn">
          <div class="more-action-icon bg-warning-subtle text-warning-emphasis rounded-circle d-flex align-items-center justify-content-center">
            <i class="bi bi-arrow-repeat fs-5"></i>
          </div>
          <div class="text-start">
            <div class="fw-semibold text-dark fs-6">Change / Replace Head</div>
            <div class="small text-muted">Select a new household head from family members</div>
          </div>
        </button>

        <button type="button" class="list-group-item list-group-item-action d-flex align-items-center gap-3 py-3 px-3 border-0 rounded-3 mb-2 bg-light" id="sheetPreviewBtn">
          <div class="more-action-icon bg-primary-subtle text-primary rounded-circle d-flex align-items-center justify-content-center">
            <i class="bi bi-eye fs-5"></i>
          </div>
          <div class="text-start">
            <div class="fw-semibold text-dark fs-6">Preview Registration</div>
            <div class="small text-muted">Review filled details before saving</div>
          </div>
        </button>

        <button type="button" class="list-group-item list-group-item-action d-flex align-items-center gap-3 py-3 px-3 border-0 rounded-3 text-danger bg-danger-subtle bg-opacity-25 <?= ($isRegistrationEditMode && $currentUserCanDissolve) ? '' : 'd-none' ?>" id="sheetDissolveBtn">
          <div class="more-action-icon bg-danger-subtle text-danger rounded-circle d-flex align-items-center justify-content-center">
            <i class="bi bi-house-slash fs-5"></i>
          </div>
          <div class="text-start">
            <div class="fw-semibold text-danger fs-6">Dissolve / Remove Household</div>
            <div class="small text-muted">Family relocated, deceased, or house demolished</div>
          </div>
        </button>
      </div>
    </div>
  </div>
</div>

<!-- Preview Modal -->
<div class="modal fade" id="previewModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-xl modal-dialog-scrollable">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Preview Registration</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="modal-body" id="previewBody">
        <p class="text-muted text-center mb-0">No details provided.</p>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
      </div>
    </div>
  </div>
</div>

<!-- Member Details Modal -->
<div class="modal fade" id="memberModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-lg modal-dialog-scrollable">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Member Details</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body" id="memberModalBody"></div>
      <div class="modal-footer">
        <button class="btn btn-primary" type="button" id="editMemberBtn">
          <i class="bi bi-pencil"></i> Edit
        </button>
        <button class="btn btn-danger" type="button" id="deleteMemberBtn">
          <i class="bi bi-trash"></i> Delete
        </button>
        <button class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
      </div>
    </div>
  </div>
</div>

<!-- Staff Profile & Security Modal -->
<div class="modal fade" id="staffCredentialsModal" tabindex="-1" aria-hidden="true" data-bs-backdrop="static" data-bs-keyboard="false">
  <div class="modal-dialog modal-dialog-centered staff-profile-dialog">
    <div class="modal-content modern-modal staff-profile-modal">
      <div class="staff-profile-shell">
        <!-- Hero Header -->
        <div class="staff-profile-hero">
          <div class="staff-profile-avatar-large">
            <?= htmlspecialchars($staffDisplayInitials, ENT_QUOTES, 'UTF-8') ?>
          </div>
          <div class="staff-profile-hero-copy">
            <div class="staff-profile-badges">
              <span class="staff-role-badge"><i class="bi bi-patch-check-fill"></i> <?= htmlspecialchars($registrationRoleLabel, ENT_QUOTES, 'UTF-8') ?></span>
              <span class="staff-credentials-badge" id="staffCredentialsModeBadge"<?= $staffCredentialsBadge === '' ? ' hidden' : '' ?>><?= htmlspecialchars($staffCredentialsBadge, ENT_QUOTES, 'UTF-8') ?></span>
            </div>
            <h5 class="modal-title" id="staffCredentialsModalTitle"><?= htmlspecialchars($registrationCurrentFullName !== '' ? $registrationCurrentFullName : $registrationCurrentUsername, ENT_QUOTES, 'UTF-8') ?></h5>
          </div>
        </div>

        <!-- Navigation Tabs -->
        <ul class="nav nav-tabs staff-profile-tabs" id="staffProfileTabs" role="tablist">
          <li class="nav-item" role="presentation">
            <button class="nav-link active" id="staffTabProfileBtn" type="button" role="tab" data-tab="profile">
              <i class="bi bi-person-lines-fill"></i> My Profile
            </button>
          </li>
          <li class="nav-item" role="presentation">
            <button class="nav-link" id="staffTabSecurityBtn" type="button" role="tab" data-tab="security">
              <i class="bi bi-shield-lock"></i> Change Password
            </button>
          </li>
        </ul>

        <!-- Pane 1: Profile Information -->
        <div class="staff-tab-pane" id="staffProfileInfoPane">
          <div class="staff-info-grid">
            <div class="staff-info-card">
              <span class="staff-info-label"><i class="bi bi-person"></i> Full Name</span>
              <span class="staff-info-value" id="staffInfoFullName"><?= htmlspecialchars($registrationCurrentFullName !== '' ? $registrationCurrentFullName : 'Not specified', ENT_QUOTES, 'UTF-8') ?></span>
            </div>
            <div class="staff-info-card">
              <span class="staff-info-label"><i class="bi bi-at"></i> Username</span>
              <span class="staff-info-value" id="staffInfoUsername"><?= htmlspecialchars($registrationCurrentUsername, ENT_QUOTES, 'UTF-8') ?></span>
            </div>
            <div class="staff-info-card">
              <span class="staff-info-label"><i class="bi bi-telephone"></i> Contact Number</span>
              <span class="staff-info-value" id="staffInfoContact"><?= htmlspecialchars($registrationCurrentContact !== '' ? $registrationCurrentContact : 'None provided', ENT_QUOTES, 'UTF-8') ?></span>
            </div>
            <div class="staff-info-card">
              <span class="staff-info-label"><i class="bi bi-calendar-check"></i> Account Created</span>
              <span class="staff-info-value" id="staffInfoCreated"><?= htmlspecialchars($registrationCurrentCreatedAt !== '' ? date('M d, Y', strtotime($registrationCurrentCreatedAt)) : 'Active', ENT_QUOTES, 'UTF-8') ?></span>
            </div>
          </div>

          <div class="staff-credentials-actions mt-3">
            <button type="button" class="btn btn-secondary btn-modern w-100" id="staffProfileCloseBtn" data-bs-dismiss="modal">Close</button>
          </div>
        </div>

        <!-- Pane 2: Security & Password Update -->
        <div class="staff-tab-pane d-none" id="staffProfileSecurityPane">
          <p id="staffCredentialsModalDescription" class="text-muted small mb-3"><?= htmlspecialchars($staffCredentialsDescription, ENT_QUOTES, 'UTF-8') ?></p>

          <div class="staff-credentials-grid">
            <div class="staff-credentials-field">
              <label class="form-label small" for="staffCredentialsCurrentUsername">Current Username</label>
              <input type="text" class="form-control" id="staffCredentialsCurrentUsername" readonly>
            </div>
            <div class="staff-credentials-field">
              <label class="form-label small" for="staffCredentialsCurrentPassword">Current Password</label>
              <input type="password" class="form-control" id="staffCredentialsCurrentPassword" placeholder="Enter current password" autocomplete="current-password">
            </div>
            <div class="staff-credentials-field">
              <label class="form-label small" for="staffCredentialsNewUsername">New Username</label>
              <input type="text" class="form-control" id="staffCredentialsNewUsername" placeholder="Enter new username" autocomplete="username">
            </div>
            <div class="staff-credentials-field">
              <label class="form-label small" for="staffCredentialsNewPassword">New Password</label>
              <input type="password" class="form-control" id="staffCredentialsNewPassword" placeholder="8+ chars, 1 special" minlength="8" pattern="(?=.*[^A-Za-z0-9]).{8,}" autocomplete="new-password">
            </div>
            <div class="staff-credentials-field staff-credentials-field-full">
              <label class="form-label small" for="staffCredentialsConfirmPassword">Confirm New Password</label>
              <input type="password" class="form-control" id="staffCredentialsConfirmPassword" placeholder="Re-type new password" minlength="8" pattern="(?=.*[^A-Za-z0-9]).{8,}" autocomplete="new-password">
            </div>
          </div>

          <div class="staff-credentials-notice text-muted" id="staffCredentialsNotice" hidden></div>

          <div class="staff-credentials-actions mt-3">
            <button type="button" class="btn btn-secondary btn-modern d-none" id="staffCredentialsCancelBtn" data-bs-dismiss="modal">Close</button>
            <a href="logout.php" class="btn btn-secondary btn-modern" id="staffCredentialsLogoutBtn">Logout</a>
            <button type="button" class="btn btn-primary btn-modern" id="staffCredentialsSaveBtn">Save Changes</button>
          </div>
        </div>

      </div>
    </div>
  </div>
</div>

<!-- Delete Member Modal -->
<div class="modal fade" id="deleteMemberModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content modern-modal text-center">
      <div class="modal-icon mb-3 text-danger">
        <i class="bi bi-trash-fill fs-1"></i>
      </div>
      <h5 class="modal-title mb-2">Remove Household Member</h5>
      <p class="mb-3" id="deleteMemberModalMessage">Are you sure you want to remove this member?</p>
      <div id="deleteMemberReasonWrap" class="text-start mb-3 d-none">
        <label for="deleteMemberReasonSelect" class="form-label fw-semibold small mb-1">Reason for Removal <span class="text-danger">*</span></label>
        <div class="picker-input-wrap">
          <input
            type="text"
            class="form-control mb-2"
            id="deleteMemberReasonSelect"
            list="deleteMemberReasonOptions"
            placeholder="Select reason..."
            readonly
            data-picker="bottom-sheet"
            data-picker-title="Reason for Removal"
            data-picker-search="false"
            data-picker-custom="false"
          >
        </div>
        <datalist id="deleteMemberReasonOptions">
          <option value="Deceased"></option>
          <option value="Married / New Household"></option>
          <option value="Moved Out / Relocated"></option>
          <option value="Other"></option>
        </datalist>
        <div id="deleteMemberOtherReasonWrap" class="mt-2 d-none">
          <label for="deleteMemberReasonNotes" class="form-label fw-semibold small mb-1">Specify Reason <span class="text-danger">*</span></label>
          <input type="text" class="form-control" id="deleteMemberReasonNotes" maxlength="160" placeholder="Enter specific reason for removal...">
        </div>
        <div id="deleteMemberReasonError" class="text-danger small mt-1 d-none">Please select a reason for removing this member.</div>
      </div>
      <div class="d-flex justify-content-center gap-2 flex-wrap">
        <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
        <button type="button" class="btn btn-danger btn-modern" id="deleteMemberConfirm">Remove Member</button>
      </div>
    </div>
  </div>
</div>

<!-- Replace Household Head Modal -->
<div class="modal fade" id="replaceHeadModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content modern-modal p-4">
      <div class="text-center mb-3">
        <div class="modal-icon mb-2 text-warning">
          <i class="bi bi-arrow-repeat fs-1"></i>
        </div>
        <h5 class="modal-title mb-1">Change / Replace Household Head</h5>
        <p class="text-muted small mb-0">Select a family member to replace the current Household Head and specify the reason for replacement.</p>
      </div>

      <div class="mb-3 p-2 bg-light rounded border text-start">
        <span class="text-muted small d-block">Current Household Head:</span>
        <strong id="replaceHeadCurrentName" class="fs-6 text-dark">-</strong>
      </div>

      <div id="replaceHeadNoMembersAlert" class="alert alert-warning small d-none" role="alert">
        <div class="d-flex align-items-start gap-2 mb-2">
          <i class="bi bi-exclamation-triangle-fill text-warning flex-shrink-0 mt-1"></i>
          <div>There are no other household members available to replace the head.</div>
        </div>
        <p class="text-muted small mb-2">If this household has no remaining residents (e.g. head is deceased, family relocated, or house abandoned), you can dissolve and remove this household record.</p>
        <button type="button" class="btn btn-outline-danger btn-sm w-100" id="replaceHeadToDissolveBtn">
          <i class="bi bi-house-slash"></i> Dissolve / Remove Household
        </button>
      </div>

      <div id="replaceHeadFormFields">
        <div class="mb-3 text-start">
          <label for="replaceHeadMemberSelect" class="form-label fw-semibold small mb-1">New Household Head <span class="text-danger">*</span></label>
          <select class="form-select" id="replaceHeadMemberSelect" data-picker="bottom-sheet" data-picker-title="New Household Head" data-picker-custom="false">
            <option value="" disabled selected>Select a family member...</option>
          </select>
        </div>

        <div class="mb-3 text-start">
          <label for="replaceHeadReasonSelect" class="form-label fw-semibold small mb-1">Reason for Replacement <span class="text-danger">*</span></label>
          <select class="form-select" id="replaceHeadReasonSelect" data-picker="bottom-sheet" data-picker-title="Reason for Replacement" data-picker-search="false" data-picker-custom="false">
            <option value="Deceased">Deceased</option>
            <option value="Moved Out / Relocated">Moved Out / Relocated</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div id="replaceHeadOtherReasonWrap" class="mb-3 text-start d-none">
          <label for="replaceHeadReasonNotes" class="form-label fw-semibold small mb-1">Specify Reason <span class="text-danger">*</span></label>
          <input type="text" class="form-control" id="replaceHeadReasonNotes" maxlength="160" placeholder="Enter specific reason for replacement...">
        </div>
      </div>

      <div class="d-flex justify-content-center gap-2 flex-wrap mt-2">
        <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
        <button type="button" class="btn btn-primary btn-modern" id="confirmReplaceHeadBtn">
          <i class="bi bi-check2-circle"></i> Confirm New Head
        </button>
      </div>
    </div>
  </div>
</div>

<!-- Dissolve / Remove Household Modal -->
<div class="modal fade" id="dissolveHouseholdModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content modern-modal p-4 text-center">
      <div class="modal-icon mb-2 text-danger">
        <i class="bi bi-house-slash fs-1"></i>
      </div>
      <h5 class="modal-title mb-1">Dissolve / Remove Household</h5>
      <p class="text-muted small mb-3">This action will remove the household record from the active census registry because there are no longer active residents living in this household.</p>

      <div class="p-2 bg-light rounded border text-start mb-3">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="text-muted small">Household ID:</span>
          <strong id="dissolveHouseholdIdLabel" class="small text-dark">-</strong>
        </div>
        <div class="d-flex justify-content-between align-items-center">
          <span class="text-muted small">Household Head:</span>
          <strong id="dissolveHouseholdHeadLabel" class="small text-dark">-</strong>
        </div>
      </div>

      <div class="text-start mb-3">
        <label for="dissolveReasonSelect" class="form-label fw-semibold small mb-1">Reason for Dissolution / Removal <span class="text-danger">*</span></label>
        <select class="form-select" id="dissolveReasonSelect" data-picker="bottom-sheet" data-picker-title="Reason for Dissolution" data-picker-search="false" data-picker-custom="false">
          <option value="Head Deceased (No Remaining Members)">Head Deceased (No Remaining Members)</option>
          <option value="Entire Family Relocated / Moved Out of Barangay">Entire Family Relocated / Moved Out of Barangay</option>
          <option value="Abandoned / Demolished House">Abandoned / Demolished House</option>
          <option value="Other">Other (Specify)</option>
        </select>
      </div>

      <div id="dissolveOtherReasonWrap" class="text-start mb-3 d-none">
        <label for="dissolveReasonNotes" class="form-label fw-semibold small mb-1">Specify Reason / Notes <span class="text-danger">*</span></label>
        <input type="text" class="form-control" id="dissolveReasonNotes" maxlength="160" placeholder="Enter specific reason for dissolution...">
      </div>

      <div id="dissolveErrorAlert" class="alert alert-danger small d-none text-start mb-3" role="alert"></div>

      <div class="d-flex justify-content-center gap-2 flex-wrap">
        <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
        <button type="button" class="btn btn-danger btn-modern" id="confirmDissolveHouseholdBtn">
          <i class="bi bi-trash"></i> Confirm Dissolve
        </button>
      </div>
    </div>
  </div>
</div>

<!-- Logout Modal -->
<div class="modal fade" id="logoutModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content modern-modal text-center">
      <div class="modal-icon mb-3 text-warning">
        <i class="bi bi-exclamation-triangle-fill fs-1"></i>
      </div>
      <h5 class="modal-title mb-2">Logout Confirmation</h5>
      <p class="mb-3">Are you sure you want to log out?</p>
      <div class="d-flex justify-content-center gap-2 flex-wrap">
        <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
        <button type="button" class="btn btn-danger btn-modern" id="logoutConfirm">Logout</button>
      </div>
    </div>
  </div>
</div>

<!-- Clear Modal -->
<div class="modal fade" id="clearModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content modern-modal text-center">
      <div class="modal-icon mb-3 text-warning">
        <i class="bi bi-trash3-fill fs-1"></i>
      </div>
      <h5 class="modal-title mb-2">Clear Form</h5>
      <p class="mb-3">This will clear all fields and remove all members.</p>
      <div class="d-flex justify-content-center gap-2 flex-wrap">
        <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
        <button type="button" class="btn btn-danger btn-modern" id="clearConfirm">Clear</button>
      </div>
    </div>
  </div>
</div>

<!-- Save Modal -->
<div class="modal fade" id="saveModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content modern-modal text-center">
      <div class="modal-icon mb-3">
        <i class="bi bi-check-circle-fill fs-1 text-success"></i>
      </div>
      <h5 class="modal-title mb-2">Save Registration</h5>
      <p class="mb-3">Ready to save this registration?</p>
      <div class="d-flex justify-content-center gap-2 flex-wrap">
        <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
        <button type="button" class="btn btn-primary btn-modern" id="saveConfirm">Save</button>
      </div>
    </div>
  </div>
</div>

<!-- Saving Household Overlay -->
<div id="savingHouseholdModal" class="saving-household-overlay" hidden aria-hidden="true" aria-modal="true" role="dialog">
  <div class="saving-household-dialog">
    <div class="modern-modal text-center saving-household-modal">
      <div class="modal-icon saving-household-icon mb-3" aria-hidden="true">
        <div class="spinner-border saving-household-spinner" role="status"></div>
      </div>
      <h5 class="modal-title mb-2" id="savingHouseholdModalTitle">Saving Household</h5>
      <p class="mb-0" id="savingHouseholdModalMessage">Please wait while we save this household record.</p>
    </div>
  </div>
</div>

<!-- Duplicate Household Modal -->
<div class="modal fade" id="duplicateHouseholdModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content modern-modal text-center duplicate-household-modal">
      <div class="modal-icon duplicate-household-icon mb-3 text-warning">
        <i class="bi bi-exclamation-circle-fill fs-1"></i>
      </div>
      <h5 class="modal-title mb-2" id="duplicateHouseholdModalTitle">Household Already Exists</h5>
      <p class="mb-3" id="duplicateHouseholdModalMessage">This household record already exists.</p>
      <div class="d-flex justify-content-center gap-2 flex-wrap">
        <button type="button" class="btn btn-primary btn-modern" data-bs-dismiss="modal">OK</button>
      </div>
    </div>
  </div>
</div>

<!-- Load Existing Household Modal -->
<div class="modal fade" id="loadHouseholdModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered modal-lg load-household-dialog">
    <div class="modal-content modern-modal load-household-modal">
      <div class="modal-header border-0">
        <div>
          <h5 class="modal-title mb-1">Load Existing Household</h5>
          <p class="text-muted small mb-0">Find a household record by year, household ID, head name, or zone to continue editing.</p>
        </div>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="modal-body">
        <div class="load-household-toolbar">
          <div class="load-household-field">
            <label for="loadHouseholdYear" class="form-label">Year</label>
            <select class="form-select" id="loadHouseholdYear"></select>
          </div>
          <div class="load-household-field load-household-search-field">
            <label for="loadHouseholdSearch" class="form-label visually-hidden">Search</label>
            <div class="load-household-search-wrap">
              <input
                type="search"
                class="form-control"
                id="loadHouseholdSearch"
                placeholder="Search head, household ID, or zone"
                autocomplete="off"
              >
              <button type="button" class="btn load-household-inline-btn" id="loadHouseholdSearchBtn" aria-label="Search households">
                <i class="bi bi-search"></i>
              </button>
            </div>
          </div>
        </div>
        <p class="load-household-status text-muted mb-0 d-none" id="loadHouseholdStatus"></p>
        <div class="load-household-content">
          <div class="load-household-empty" id="loadHouseholdEmpty">
            <div class="load-household-empty-icon">
              <i class="bi bi-search"></i>
            </div>
            <div class="load-household-empty-copy">
              <div class="load-household-empty-title" id="loadHouseholdEmptyTitle">Ready to search</div>
              <p class="mb-0" id="loadHouseholdEmptyText">Select a year, enter a search term, then click Search.</p>
            </div>
          </div>
          <div class="load-household-results" id="loadHouseholdResults"></div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- Pending Sync Queue Modal -->
<div class="modal fade" id="pendingSyncModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered modal-lg">
    <div class="modal-content modern-modal pending-sync-modal">
      <div class="modal-header border-0 pb-2">
        <h5 class="modal-title mb-0">Pending Sync Households <span class="pending-sync-title-count" id="pendingSyncTitleCount">(0)</span></h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="modal-body pt-0">
        <p class="text-muted mb-3">Review pending households and resolve sync issues.</p>
        <div class="pending-sync-list" id="pendingSyncList"></div>
        <p class="text-muted mb-0 d-none" id="pendingSyncEmpty">No pending households.</p>
      </div>
      <div class="modal-footer border-0 pt-0">
        <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Close</button>
        <button type="button" class="btn btn-primary btn-modern" id="pendingSyncNowBtn"><i class="bi bi-arrow-repeat me-1"></i> Sync Now</button>
      </div>
    </div>
  </div>
</div>

<!-- Pending Action Confirm Modal -->
<div class="modal fade" id="pendingActionModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content modern-modal text-center">
      <div class="modal-icon mb-3 text-warning">
        <i class="bi bi-exclamation-circle-fill fs-1"></i>
      </div>
      <h5 class="modal-title mb-2" id="pendingActionModalTitle">Confirm Action</h5>
      <p class="mb-3" id="pendingActionModalMessage">Are you sure you want to continue?</p>
      <div class="d-flex justify-content-center gap-2 flex-wrap">
        <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
        <button type="button" class="btn btn-primary btn-modern" id="pendingActionConfirm">Confirm</button>
      </div>
    </div>
  </div>
</div>

<!-- Add Member Blocked Modal -->
<div class="modal fade" id="addMemberBlockedModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content modern-modal text-center">
      <div class="modal-icon mb-3 text-warning">
        <i class="bi bi-info-circle-fill fs-1"></i>
      </div>
      <h5 class="modal-title mb-2">Complete Household Head</h5>
      <p class="mb-3">Please fill in the Household Head details first before adding members.</p>
      <div class="d-flex justify-content-center gap-2 flex-wrap">
        <button type="button" class="btn btn-primary btn-modern" data-bs-dismiss="modal">OK</button>
      </div>
    </div>
  </div>
</div>

<!-- Save Blocked: Member Required Modal -->
<div class="modal fade" id="memberRequiredModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content modern-modal text-center">
      <div class="modal-icon mb-3 text-warning">
        <i class="bi bi-people-fill fs-1"></i>
      </div>
      <h5 class="modal-title mb-2">No Household Members Added</h5>
      <p class="mb-3 text-muted">At least one household member is required. If this resident lives alone, you may proceed by saving this record as a Single-Person Household.</p>
      <div class="d-flex justify-content-center gap-2 flex-wrap">
        <button type="button" class="btn btn-outline-secondary btn-modern" id="memberRequiredAddMemberBtn"><i class="bi bi-person-plus"></i> Add Member</button>
        <button type="button" class="btn btn-primary btn-modern" id="confirmSoloHouseholdBtn"><i class="bi bi-person-fill"></i> Save as Single-Person Household</button>
      </div>
    </div>
  </div>
</div>

<div class="app-toast-container">
  <div id="syncToast" class="toast app-toast toast-tone-info" role="status" aria-live="polite" aria-atomic="true">
    <div class="toast-header">
      <i class="bi bi-info-circle-fill me-2" id="syncToastIcon"></i>
      <strong class="me-auto" id="syncToastTitle">Notice</strong>
    </div>
    <div class="toast-body" id="syncToastBody">Status update</div>
  </div>
</div>

<script src="bootstrap/bootstrap-5.3.8-dist/js/bootstrap.bundle.min.js"></script>
<script src="assets/js/indexeddb-storage-scripts.js?v=<?= htmlspecialchars($indexedDbStorageVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
<script src="assets/js/registration-offline-init.js?v=<?= htmlspecialchars($registrationOfflineInitVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
<script src="assets/js/password-toggle.js?v=<?= htmlspecialchars($passwordToggleVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
<script src="assets/js/registration-photo-storage.js?v=<?= htmlspecialchars($registrationPhotoStorageVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
<script src="assets/js/photo-capture.js?v=<?= htmlspecialchars($photoCaptureVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
<script src="assets/js/registration-scripts.js?v=<?= htmlspecialchars($registrationScriptVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
<script src="assets/js/picker-bottom-sheet.js?v=<?= htmlspecialchars($pickerBottomSheetVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
<script>
(function(){
  document.querySelectorAll('.gov-id-mask').forEach(function(el){
    var mask=el.getAttribute('data-mask')||'';
    if(!mask)return;
    el.addEventListener('input',function(){
      var raw=el.value.replace(/\D/g,'');
      if(!raw){el.value='';return;}
      var out='',ri=0;
      for(var i=0;i<mask.length&&ri<raw.length;i++){
        if(mask[i]==='-'){out+='-';}
        else{out+=raw[ri];ri++;}
      }
      el.value=out;
    });
  });
  var contact=document.getElementById('contactNumber');
  if(contact){
    contact.addEventListener('keydown',function(e){
      var allowed=['Backspace','Delete','Tab','ArrowLeft','ArrowRight','Home','End'];
      if(allowed.indexOf(e.key)!==-1)return;
      if(e.ctrlKey||e.metaKey)return;
      if(!/^\d$/.test(e.key)){e.preventDefault();return;}
      var raw=contact.value.replace(/\D/g,'');
      if(raw.length===0&&e.key!=='9'){e.preventDefault();return;}
      if(raw.length>=10){e.preventDefault();return;}
    });
    contact.addEventListener('input',function(){
      var raw=contact.value.replace(/\D/g,'');
      if(raw.length>0&&raw[0]!=='9')raw='';
      if(raw.length>10)raw=raw.substring(0,10);
      if(!raw){contact.value='';return;}
      var out=raw.substring(0,3);
      if(raw.length>3)out+='-'+raw.substring(3,6);
      if(raw.length>6)out+='-'+raw.substring(6,10);
      contact.value=out;
    });
    contact.addEventListener('paste',function(e){
      e.preventDefault();
      var text=(e.clipboardData||window.clipboardData).getData('text');
      var raw=text.replace(/\D/g,'');
      if(raw.length>0&&raw[0]==='0')raw=raw.substring(1);
      if(raw.length>0&&raw[0]!=='9')return;
      if(raw.length>10)raw=raw.substring(0,10);
      if(!raw)return;
      var out=raw.substring(0,3);
      if(raw.length>3)out+='-'+raw.substring(3,6);
      if(raw.length>6)out+='-'+raw.substring(6,10);
      contact.value=out;
      contact.dispatchEvent(new Event('input',{bubbles:true}));
    });
  }
  document.querySelectorAll('.positive-num').forEach(function(el){
    el.addEventListener('keydown',function(e){
      if(e.key==='-'||e.key==='e'||e.key==='E'){e.preventDefault();}
    });
    el.addEventListener('input',function(){
      if(this.value!==''&&parseFloat(this.value)<0){this.value='';}
    });
  });
})();
</script>

</body>
</html>



