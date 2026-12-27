<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';
$authUser = auth_require_page(['captain', 'admin']);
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
$brandCoreCandidate = preg_replace('/^\s*barangay\b[\s,]*/i', '', $brandLabel);
$brandCore = trim((string) ($brandCoreCandidate ?? $brandLabel));
if ($brandCore === '') {
  $brandCore = trim($brandLabel);
}
$brandFooterLabel = $brandCore !== '' ? 'Barangay ' . $brandCore : 'Barangay';
if ($brandCity !== '' && stripos($brandFooterLabel, $brandCity) === false) {
  $brandFooterLabel = trim($brandFooterLabel . ', ' . $brandCity);
}
$brandSidebarLabel = $brandCore;
if ($brandCity !== '' && stripos($brandSidebarLabel, $brandCity) === false) {
  $brandSidebarLabel = trim($brandSidebarLabel . ' ' . $brandCity);
}
if ($brandSidebarLabel === '') {
  $brandSidebarLabel = $brandFooterLabel;
}
$systemLabel = trim($brandFooterLabel . ' Online Household Information Management System');
$settingsCsrfToken = auth_csrf_token();
$requiresCredentialUpdate = !empty($authUser['requires_credential_update']);
$adminCredentialLock = $authRole === AUTH_ROLE_ADMIN && $requiresCredentialUpdate;
$isCaptainRole = ($authRole === AUTH_ROLE_CAPTAIN);
$isAdminRole = ($authRole === AUTH_ROLE_ADMIN || $authRole === AUTH_ROLE_SECRETARY);
$dashboardLabel = $isAdminRole ? 'Secretary Dashboard' : 'Barangay Captain Dashboard';
$siteStyleVersion = (string) (@filemtime(__DIR__ . '/assets/css/site-style.css') ?: time());
$settingsScriptVersion = (string) (@filemtime(__DIR__ . '/assets/js/settings-scripts.js') ?: time());
$passwordToggleVersion = (string) (@filemtime(__DIR__ . '/assets/js/password-toggle.js') ?: time());
$settingsPdo = auth_db();
$staffCanDissolve = auth_get_setting($settingsPdo, 'staff_can_dissolve_household', '1') === '1';
$staffCanReplaceHead = auth_get_setting($settingsPdo, 'staff_can_replace_head', '1') === '1';
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Settings | <?= htmlspecialchars($dashboardLabel, ENT_QUOTES, 'UTF-8') ?></title>
<link rel="icon" type="image/png" href="assets/img/barangay-cabarian-logo.png">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="csrf-token" content="<?= htmlspecialchars($settingsCsrfToken, ENT_QUOTES, 'UTF-8') ?>">

<!-- Bootstrap CSS -->
<link href="bootstrap/bootstrap-5.3.8-dist/css/bootstrap.min.css" rel="stylesheet">
<link href="assets/vendor/bootstrap-icons/bootstrap-icons.css" rel="stylesheet">
<link rel="stylesheet" href="assets/css/site-style.css?v=<?= htmlspecialchars($siteStyleVersion, ENT_QUOTES, 'UTF-8') ?>">
<link rel="stylesheet" href="assets/css/password-toggle.css?v=<?= htmlspecialchars($passwordToggleVersion, ENT_QUOTES, 'UTF-8') ?>">

</head>
<body
  data-role="<?= htmlspecialchars($authRole, ENT_QUOTES, 'UTF-8') ?>"
  data-requires-credential-update="<?= $requiresCredentialUpdate ? 'true' : 'false' ?>"
>
<?php echo auth_client_role_script($authRole); ?>

<div id="wrapper">

  <div id="content-area">
    <!-- SIDEBAR -->
    <aside id="sidebar">
      <div class="brand d-flex align-items-center gap-2 mb-3">
        <img src="assets/img/barangay-cabarian-logo.png" alt="Cabarian Ligao City Logo" style="width:40px; height:auto;">
        <div class="brand-copy">
          <span class="brand-title fw-bold text-primary">Cabarian Ligao City</span>
          <span class="brand-subtitle">Online Household Information Management System</span>
        </div>
      </div>
      <div class="menu">
        <a href="index.php"><i class="bi bi-speedometer2"></i>Dashboard</a>
        <a href="households.php"><i class="bi bi-house"></i>Households</a>
        <a href="residents.php"><i class="bi bi-people"></i>Residents</a>
        <a href="reports.php"><i class="bi bi-file-earmark-text"></i>Reports</a>
        <a href="settings.php" class="active"><i class="bi bi-gear"></i>Settings</a>
        <a href="#" class="text-danger"><i class="bi bi-box-arrow-right"></i>Log out</a>
      </div>
    </aside>
    <div class="sidebar-backdrop" id="sidebarBackdrop" onclick="toggleSidebar()"></div>

    <!-- MAIN -->
    <main id="main">
      <div class="topbar settings-topbar">
        <div class="topbar-title-row d-flex align-items-center gap-3">
          <i class="bi bi-list toggle-btn" onclick="toggleSidebar()"></i>
          <div>
            <h4 class="mb-0 text-primary">Settings</h4>
          </div>
        </div>
      </div>

      <?php if ($adminCredentialLock): ?>
      <div class="alert alert-warning d-flex align-items-start gap-2 mb-3" role="alert">
        <i class="bi bi-shield-lock"></i>
        <div>Update your temporary secretary username and password before using other tools.</div>
      </div>
      <?php endif; ?>

      <div class="settings-shell">
        <aside class="settings-nav">
          <div class="settings-nav-group">
            <div class="settings-nav-title">Account</div>
            <a class="<?= $isCaptainRole ? 'active' : '' ?>" href="#change-password" data-role="captain-only"><i class="bi bi-shield-lock"></i>Captain Credentials</a>
            <a class="<?= $isAdminRole ? 'active' : '' ?>" href="#admin-credentials" data-role="admin-only"><i class="bi bi-shield-lock"></i>Secretary Credentials</a>
          </div>
          <div class="settings-nav-group">
            <div class="settings-nav-title">Administration</div>
            <a href="#admin-account" data-role="captain-only"><i class="bi bi-person-badge"></i>Secretary Account</a>
            <a href="#create-staff-account" data-role="admin-only"><i class="bi bi-people"></i>Manage Staff</a>
            <a href="#staff-permissions" data-role="admin-only"><i class="bi bi-shield-check"></i>Staff Permissions</a>
          </div>
          <div class="settings-nav-group" data-role="admin-only">
            <div class="settings-nav-title">Data</div>
            <a href="#rollover-years"><i class="bi bi-copy"></i>Roll Over Years</a>
          </div>
          <div class="settings-nav-group" data-role="captain-only">
            <div class="settings-nav-title">Users</div>
            <a href="#active-users"><i class="bi bi-people"></i>Active Users</a>
          </div>
          <div class="settings-nav-group" data-role="captain-only">
            <div class="settings-nav-title">Governance</div>
            <a href="#barangay-profile"><i class="bi bi-building"></i>Barangay Profile</a>
          </div>
          <div class="settings-nav-group" data-role="captain-only">
            <div class="settings-nav-title">Compliance</div>
              <a href="#audit-trail"><i class="bi bi-clock-history"></i>Logs</a>
          </div>
          <div class="settings-nav-group" data-role="captain-only">
            <div class="settings-nav-title">Data</div>
            <a href="#backup-restore"><i class="bi bi-cloud-arrow-up"></i>Backup & Restore</a>
          </div>
        </aside>

        <div class="settings-content">
          <section class="settings-section settings-panel <?= $isCaptainRole ? 'is-active' : '' ?>" style="--delay:0s" id="change-password" data-role="captain-only">
            <div class="settings-section-head">
              <div>
                <h5 class="mb-1">Captain Credentials</h5>
              </div>
              <div class="d-flex align-items-center gap-2">
                <span class="badge bg-primary-subtle text-primary">Security</span>
                <button type="button" class="btn btn-cta" id="captainCredentialsStartBtn">
                  <i class="bi bi-key"></i> Change Credentials
                </button>
              </div>
            </div>
            <div class="collapse" id="captainCredentialsForm">
              <div class="settings-form-grid">
                <div>
                  <label class="form-label small">Current Username</label>
                  <input type="text" class="form-control" id="captainCredentialsCurrentUsername" placeholder="Enter current username" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">
                </div>
                <div>
                  <label class="form-label small">Current Password</label>
                  <input type="password" class="form-control" id="captainCredentialsCurrentPassword" placeholder="Enter current password" minlength="8" title="Minimum 8 characters.">
                </div>
                <div>
                  <label class="form-label small">New Username</label>
                  <input type="text" class="form-control" id="captainCredentialsNewUsername" placeholder="Enter new username" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">
                </div>
                <div>
                  <label class="form-label small">New Password</label>
                  <input type="password" class="form-control" id="captainCredentialsNewPassword" placeholder="8+ chars, 1 special" minlength="8" pattern="(?=.*[^A-Za-z0-9]).{8,}" title="Minimum 8 characters and must include at least 1 special character.">
                </div>
                <div>
                  <label class="form-label small">Confirm Password</label>
                  <input type="password" class="form-control" id="captainCredentialsConfirmPassword" placeholder="Re-type password" minlength="8" pattern="(?=.*[^A-Za-z0-9]).{8,}" title="Minimum 8 characters and must include at least 1 special character.">
                </div>
                <div class="settings-form-full d-flex justify-content-end gap-2">
                  <button type="button" class="btn btn-secondary" id="captainCredentialsCancelBtn">Cancel</button>
                  <button type="button" class="btn btn-cta" id="captainCredentialsSaveBtn">
                    <i class="bi bi-check2-circle"></i> Save Changes
                  </button>
                </div>
              </div>
            </div>
            <div class="small text-muted mt-3" id="captainCredentialsNotice">Credentials updated. Click Change Credentials to update again.</div>

            <hr class="my-4">
            <div class="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3 p-3 rounded-3 border" style="background: #fffdf5; border-color: #fef08a !important;">
              <div>
                <div class="fw-semibold text-dark d-flex align-items-center gap-2 mb-1">
                  <i class="bi bi-person-badge-fill text-warning"></i> Leadership Turnover
                </div>
                <div class="small text-muted">
                  Official turnover to an incoming Barangay Captain. This will update the official name, set new credentials, revoke the old recovery key, and generate a new Master Recovery Key.
                </div>
              </div>
              <div class="flex-shrink-0">
                <button type="button" class="btn btn-warning btn-sm fw-semibold" id="captainTurnoverStartBtn" data-bs-toggle="modal" data-bs-target="#captainTurnoverModal">
                  <i class="bi bi-arrow-repeat me-1"></i> Turnover to New Captain
                </button>
              </div>
            </div>
          </section>

          <section class="settings-section settings-panel <?= $isAdminRole ? 'is-active' : '' ?>" style="--delay:0.02s" id="admin-credentials" data-role="admin-only">
            <div class="settings-section-head">
              <div>
                <h5 class="mb-1">Secretary Credentials</h5>
                <p class="small text-muted mb-0 d-none" id="adminCredentialsTemporaryHint">Use your temporary credentials first, then set your own username and password.</p>
              </div>
              <div class="d-flex align-items-center gap-2">
                <span class="badge bg-primary-subtle text-primary">Security</span>
                <button type="button" class="btn btn-cta" id="adminCredentialsStartBtn">
                  <i class="bi bi-key"></i> Change Credentials
                </button>
              </div>
            </div>
            <div class="collapse" id="adminCredentialsForm">
              <div class="settings-form-grid">
              <div>
                <label class="form-label small">Current Username</label>
                <input type="text" class="form-control" id="adminCredentialsCurrentUsername" placeholder="Enter current username" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">
              </div>
              <div>
                <label class="form-label small">Current Password</label>
                <input type="password" class="form-control" id="adminCredentialsCurrentPassword" placeholder="Enter current password" minlength="8" title="Minimum 8 characters.">
              </div>
              <div>
                <label class="form-label small">New Username</label>
                <input type="text" class="form-control" id="adminCredentialsNewUsername" placeholder="Enter new username" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">
              </div>
              <div>
                <label class="form-label small">New Password</label>
                <input type="password" class="form-control" id="adminCredentialsNewPassword" placeholder="8+ chars, 1 special" minlength="8" pattern="(?=.*[^A-Za-z0-9]).{8,}" title="Minimum 8 characters and must include at least 1 special character.">
              </div>
              <div>
                <label class="form-label small">Confirm Password</label>
                <input type="password" class="form-control" id="adminCredentialsConfirmPassword" placeholder="Re-type password" minlength="8" pattern="(?=.*[^A-Za-z0-9]).{8,}" title="Minimum 8 characters and must include at least 1 special character.">
              </div>
              <div class="settings-form-full d-flex justify-content-end gap-2">
                <button type="button" class="btn btn-secondary" id="adminCredentialsCancelBtn">Cancel</button>
                <button type="button" class="btn btn-cta" id="adminCredentialsSaveBtn">
                  <i class="bi bi-check2-circle"></i> Save Changes
                </button>
              </div>
              </div>
            </div>
            <div class="small text-muted mt-3" id="adminCredentialsNotice">Credentials updated. Click Change Credentials to update again.</div>
          </section>

          <div class="settings-panel settings-panel-stack admin-account" style="--delay:0.05s" id="admin-account" data-role="captain-only">
            <section class="settings-section">
              <div class="settings-section-head">
                <div>
                  <h5 class="mb-1">Create Secretary Account</h5>
                  <p class="small text-muted mb-0">Set temporary username and password for secretary access.</p>
                </div>
                <div class="d-flex align-items-center gap-2">
                  <span class="badge bg-warning-subtle text-warning">One-Time</span>
                  <span class="badge bg-secondary-subtle text-secondary">1 Secretary Only</span>
                </div>
              </div>
              <div class="settings-form-grid admin-create-fields">
                <div>
                  <label class="form-label small">Full Name</label>
                  <input type="text" class="form-control" id="adminAccountCreateFullName" placeholder="Enter full name">
                </div>
                <div>
                  <label class="form-label small">Role</label>
                  <select class="form-select" id="adminAccountCreateRole" disabled>
                    <option>Secretary</option>
                  </select>
                </div>
                <div>
                  <label class="form-label small">Temporary Username</label>
                  <input type="text" class="form-control" id="adminAccountCreateUsername" placeholder="Enter username">
                </div>
                <div>
                  <label class="form-label small">Temporary Password</label>
                  <input type="password" class="form-control" id="adminAccountCreatePassword" placeholder="Minimum 8 characters" minlength="8" title="Minimum 8 characters.">
                </div>
                <div>
                  <label class="form-label small">Confirm Temporary Password</label>
                  <input type="password" class="form-control" id="adminAccountCreatePasswordConfirm" placeholder="Re-type temporary password" minlength="8" title="Minimum 8 characters.">
                </div>
                <div class="settings-form-full d-flex justify-content-end">
                  <button class="btn btn-cta" id="adminAccountCreateBtn">
                    <i class="bi bi-person-plus"></i> Create Secretary Account
                  </button>
                </div>
              </div>
              <div class="admin-created-state">
                <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
                  <div class="d-flex align-items-center gap-2">
                    <i class="bi bi-check-circle text-success"></i>
                    <div class="fw-semibold">Secretary Status</div>
                    <span class="badge bg-success-subtle text-success" id="adminAccountStatusBadge">Active</span>
                  </div>
                  <button type="button" class="btn btn-cta" id="adminAccountResetStartBtn">
                    <i class="bi bi-key"></i> Reset Credentials
                  </button>
                </div>
                <div class="small text-muted mt-2">
                  <span class="fw-semibold" id="adminAccountSummaryName">Secretary Account</span>
                  <span> | Username: </span>
                  <span id="adminAccountSummaryUsername">-</span>
                </div>
                <div class="collapse mt-3" id="adminAccountCredentials">
                  <div class="settings-form-grid">
                    <div>
                      <label class="form-label small">New Username</label>
                      <input type="text" class="form-control" id="adminAccountResetUsername" placeholder="Enter new username">
                    </div>
                    <div>
                      <label class="form-label small">New Temporary Password</label>
                      <input type="password" class="form-control" id="adminAccountResetPassword" placeholder="Minimum 8 characters" minlength="8" title="Minimum 8 characters.">
                    </div>
                    <div>
                      <label class="form-label small">Confirm Password</label>
                      <input type="password" class="form-control" id="adminAccountResetPasswordConfirm" placeholder="Re-type new password" minlength="8" title="Minimum 8 characters.">
                    </div>
                    <div class="settings-form-full d-flex justify-content-end gap-2">
                      <button type="button" class="btn btn-secondary" id="adminAccountResetCancelBtn">Cancel</button>
                      <button type="button" class="btn btn-cta" id="adminAccountResetBtn">
                        <i class="bi bi-check2-circle"></i> Save New Credentials
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              <div class="small text-muted mt-3" id="adminAccountActionNotice">No secretary account created yet.</div>
            </section>

            <section class="settings-section" id="remove-admin-account">
              <div class="settings-list">
                <div class="settings-list-item">
                  <div class="item-info">
                    <div class="fw-semibold">Secretary Account Actions</div>
                  </div>
                  <div class="dropdown ms-auto">
                    <button class="btn btn-outline-primary" type="button" id="adminAccountActionsBtn" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Secretary actions">
                      <i class="bi bi-three-dots-vertical"></i>
                    </button>
                    <div class="dropdown-menu dropdown-menu-end p-2" aria-labelledby="adminAccountActionsBtn">
                      <button type="button" class="dropdown-item rounded-2 text-warning" id="adminAccountDeactivateBtn">
                        <i class="bi bi-pause-circle"></i> Deactivate Secretary
                      </button>
                      <button type="button" class="dropdown-item rounded-2 text-danger" id="adminAccountRemoveBtn">
                        <i class="bi bi-trash3"></i> Remove Secretary
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <section class="settings-section settings-panel" style="--delay:0.12s" id="create-staff-account" data-role="admin-only">
            <div class="settings-section-head">
              <div>
                <h5 class="mb-1">Create Staff Account</h5>
                <p class="small text-muted mb-0">Secretary creates staff accounts, then staff must replace temporary credentials on first login.</p>
              </div>
              <span class="badge bg-success-subtle text-success">Create Staff Account</span>
            </div>
            <div class="settings-form-grid" id="staffCreateForm">
              <div>
                <label class="form-label small">Full Name</label>
                <input type="text" class="form-control" id="staffCreateFullName" placeholder="Enter full name">
              </div>
              <div>
                <label class="form-label small">Role</label>
                <select class="form-select" id="staffCreateRole" disabled>
                  <option>Registration Staff</option>
                </select>
              </div>
              <div>
                <label class="form-label small">Username</label>
                <input type="text" class="form-control" id="staffCreateUsername" placeholder="Enter username">
              </div>
              <div>
                <label class="form-label small">Password</label>
                <input type="password" class="form-control" id="staffCreatePassword" placeholder="8+ chars, 1 special" minlength="8" pattern="(?=.*[^A-Za-z0-9]).{8,}" title="Minimum 8 characters and must include at least 1 special character.">
              </div>
              <div>
                <label class="form-label small">Contact Number</label>
                <input type="tel" class="form-control" id="staffCreateContactNumber" inputmode="numeric" minlength="11" maxlength="11" pattern="[0-9]{11}" title="Mobile number must contain exactly 11 digits." placeholder="09XXXXXXXXX">
              </div>
              <div>
                <label class="form-label small">Requested Module</label>
                <select class="form-select" id="staffCreateModule" disabled>
                  <option>Registration Module</option>
                </select>
              </div>
              <div class="settings-form-full">
                <div class="small text-muted settings-inline-notice d-none" id="staffAccountNotice"></div>
              </div>
              <div class="settings-form-full settings-inline-actions">
                <button type="button" class="btn btn-cta" id="staffCreateBtn">
                  <i class="bi bi-person-check"></i> Create Staff Account
                </button>
              </div>
            </div>
            <div class="settings-divider"></div>
            <div class="settings-list" id="staffAccountsList"></div>
          </section>

          <section class="settings-section settings-panel" style="--delay:0.13s" id="staff-permissions" data-role="admin-only">
            <div class="settings-section-head">
              <div>
                <h5 class="mb-1">Field Staff Action Permissions</h5>
                <p class="small text-muted mb-0">Control whether field staff can dissolve households or replace household heads during mobile house-to-house census visits.</p>
              </div>
              <span class="badge bg-primary-subtle text-primary">Secretary Control</span>
            </div>

            <div class="list-group list-group-flush border rounded-3 mt-3">
              <div class="list-group-item d-flex align-items-center justify-content-between py-3 px-3">
                <div class="me-3">
                  <div class="fw-semibold text-dark">Allow Field Staff to Replace Household Head</div>
                  <small class="text-muted d-block">When enabled, staff can replace a deceased or relocated household head with an existing family member.</small>
                </div>
                <div class="form-check form-switch fs-4 mb-0">
                  <input class="form-check-input" type="checkbox" role="switch" id="toggleStaffReplaceHead" <?= $staffCanReplaceHead ? 'checked' : '' ?>>
                </div>
              </div>

              <div class="list-group-item d-flex align-items-center justify-content-between py-3 px-3">
                <div class="me-3">
                  <div class="fw-semibold text-danger">Allow Field Staff to Dissolve Households</div>
                  <small class="text-muted d-block">When enabled, staff can remove entire household records if the family has relocated, deceased, or the house was abandoned/demolished.</small>
                </div>
                <div class="form-check form-switch fs-4 mb-0">
                  <input class="form-check-input" type="checkbox" role="switch" id="toggleStaffDissolveHousehold" <?= $staffCanDissolve ? 'checked' : '' ?>>
                </div>
              </div>
            </div>

            <div class="mt-3">
              <div class="small text-muted" id="staffPermissionsNotice"><i class="bi bi-info-circle me-1"></i> Changes are saved automatically when toggled.</div>
            </div>
          </section>

          <section class="settings-section settings-panel" style="--delay:0.14s" id="rollover-years" data-role="admin-only">
            <div class="settings-section-head">
              <div>
                <h5 class="mb-1">Roll Over Years</h5>
                <p class="small text-muted mb-0">Copy household records from the latest completed year into a new target year.</p>
              </div>
              <span class="badge bg-primary-subtle text-primary" id="settingsRolloverStatusBadge">Checking</span>
            </div>
            <div class="settings-callout">
              <i class="bi bi-info-circle"></i>
              <div>
                <div class="fw-semibold">Household Records Only</div>
                <div class="small text-muted">This action copies household and member records only. Existing target-year households stay as-is, and missing households are added.</div>
              </div>
            </div>
            <div class="settings-form-grid">
              <div>
                <label class="form-label small">Target Year</label>
                <select class="form-select" id="settingsRolloverYearSelect" aria-label="Select rollover target year"></select>
              </div>
              <div>
                <label class="form-label small">Source Year</label>
                <input type="text" class="form-control" id="settingsRolloverSourceYear" value="Checking..." readonly>
              </div>
              <div>
                <label class="form-label small">Source Households</label>
                <input type="text" class="form-control" id="settingsRolloverSourceCount" value="0" readonly>
              </div>
              <div>
                <label class="form-label small">Existing Target Households</label>
                <input type="text" class="form-control" id="settingsRolloverTargetCount" value="0" readonly>
              </div>
              <div class="settings-form-full d-flex align-items-center justify-content-between flex-wrap gap-2 settings-rollover-actions-row">
                <div class="small text-muted settings-rollover-notice" id="settingsRolloverNotice">Loading rollover status...</div>
                <div class="d-flex gap-2 flex-wrap justify-content-end settings-rollover-actions">
                  <button type="button" class="btn btn-outline-danger d-none" id="settingsRolloverResetBtn">
                    <i class="bi bi-arrow-counterclockwise"></i> Reset Rollover
                  </button>
                  <button type="button" class="btn btn-cta" id="settingsRolloverActionBtn">
                    <i class="bi bi-copy"></i> Roll Over Selected Year
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section class="settings-section settings-panel" style="--delay:0.2s" id="active-users" data-role="captain-only">
            <div class="settings-section-head">
              <div>
                <h5 class="mb-1">Active Users</h5>
                <p class="small text-muted mb-0">User account presence and currently used modules.</p>
              </div>
              <span class="badge bg-success-subtle text-success" id="activeUsersBadge">0 Online</span>
            </div>
            <div class="settings-list" id="activeUsersList">
              <div class="settings-list-item">
                <div class="item-info">
                  <div class="fw-semibold">Loading users...</div>
                  <div class="small text-muted">Fetching active account list.</div>
                </div>
                <span class="badge bg-secondary-subtle text-secondary">Syncing</span>
              </div>
            </div>
          </section>

          <section class="settings-section settings-panel" style="--delay:0.25s" id="barangay-profile" data-role="captain-only">
            <div class="settings-section-head">
              <div>
                <h5 class="mb-1">Barangay Profile</h5>
                <p class="small text-muted mb-0">Official location and signatory details used in reports.</p>
              </div>
              <span class="badge bg-secondary-subtle text-secondary">Official</span>
            </div>
            <div class="settings-form-grid">
              <div>
                <label class="form-label small">Region</label>
                <input type="text" class="form-control" id="barangayProfileRegion" autocomplete="off">
              </div>
              <div>
                <label class="form-label small">Province</label>
                <input type="text" class="form-control" id="barangayProfileProvince" autocomplete="off">
              </div>
              <div>
                <label class="form-label small">City/Municipality</label>
                <input type="text" class="form-control" id="barangayProfileCity" autocomplete="off">
              </div>
              <div>
                <label class="form-label small">Barangay</label>
                <input type="text" class="form-control" id="barangayProfileName" autocomplete="off">
              </div>
              <div>
                <label class="form-label small">Barangay Captain Name</label>
                <input type="text" class="form-control" id="barangayProfileCaptainName" autocomplete="off">
              </div>
              <div>
                <label class="form-label small">Barangay Secretary Name</label>
                <input type="text" class="form-control" id="barangayProfileSecretaryName" autocomplete="off">
              </div>
              <div class="settings-form-full d-flex align-items-center justify-content-between flex-wrap gap-2">
                <div class="small text-muted" id="barangayProfileNotice">These location details will appear on official reports.</div>
                <button type="button" class="btn btn-cta" id="barangayProfileSaveBtn">
                  <i class="bi bi-check2-circle"></i> Save Profile
                </button>
              </div>
            </div>
          </section>

          <section class="settings-section settings-panel" style="--delay:0.3s" id="audit-trail" data-role="captain-only">
            <div class="module audit-module">
              <div class="module-header">
                <div class="audit-title-wrap">
                  <h5 class="mb-1 fw-bold">Activity Logs</h5>
                  <p class="mb-0 text-muted small">System actions and approvals recorded for accountability</p>
                </div>
                <div class="audit-header-actions">
                  <select class="form-select form-select-sm audit-pill-filter audit-year-filter" id="settingsAuditYearFilter">
                    <option value="all">All Years</option>
                  </select>
                </div>
              </div>
              <div class="audit-toolbar" role="search" aria-label="Activity log filters">
                <div class="audit-search-pill">
                  <input type="text" class="form-control" id="settingsAuditSearchInput" placeholder="Search action, user, record, or device">
                  <span class="audit-search-icon" aria-hidden="true"><i class="bi bi-search"></i></span>
                </div>
                <div class="audit-quick-row">
                  <div class="audit-quick-group">
                    <span class="audit-quick-label">Quick Filter</span>
                    <div class="audit-quick-pills" role="group" aria-label="Settings action filters">
                      <button type="button" class="audit-quick-pill is-active" data-settings-audit-action="all" aria-pressed="true">All</button>
                      <button type="button" class="audit-quick-pill" data-settings-audit-action="created" aria-pressed="false">Created</button>
                      <button type="button" class="audit-quick-pill" data-settings-audit-action="updated" aria-pressed="false">Updated</button>
                      <button type="button" class="audit-quick-pill" data-settings-audit-action="deleted" aria-pressed="false">Deleted</button>
                      <button type="button" class="audit-quick-pill" data-settings-audit-action="security" aria-pressed="false">Security</button>
                      <button type="button" class="audit-quick-pill" data-settings-audit-action="access" aria-pressed="false">Access</button>
                    </div>
                  </div>
                  <div class="audit-record-inline text-muted small" id="settingsAuditRecordCount" aria-live="polite">0 records found</div>
                </div>
              </div>

              <div class="module-table table-responsive">
                <table class="table table-hover align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Date &amp; Time</th>
                      <th>User</th>
                      <th>Action</th>
                      <th>Result</th>
                      <th>Record ID</th>
                      <th>Details</th>
                      <th>Public IP Address</th>
                      <th>Device / Browser</th>
                    </tr>
                  </thead>
                  <tbody id="settingsAuditTableBody">
                    <tr id="settingsAuditLoadingRow">
                      <td colspan="8" class="text-center text-muted">Loading activity logs...</td>
                    </tr>
                    <tr id="settingsAuditEmptyRow" class="d-none">
                      <td colspan="8" class="text-center text-muted">No activity logs found.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section class="settings-section settings-panel" style="--delay:0.4s" id="backup-restore" data-role="captain-only">
            <div class="settings-section-head">
              <div>
                <h5 class="mb-1">Backup & Restore</h5>
                <p class="small text-muted mb-0">Back up or restore household records and photos.</p>
              </div>
              <span class="badge bg-success-subtle text-success" id="backupHealthBadge">Healthy</span>
            </div>
            <div class="settings-callout d-none" id="backupDatabaseCompatCard">
              <i class="bi bi-hdd-stack"></i>
              <div class="w-100">
                <div class="d-flex align-items-center gap-2 flex-wrap mb-1">
                  <div class="fw-semibold">Database Setup</div>
                  <span class="badge bg-secondary-subtle text-secondary" id="backupDatabaseCompatBadge">Checking</span>
                </div>
                <div class="small text-muted" id="backupDatabaseCompatText">Checking database migrations, tables, and legacy trigger setup...</div>
                <ul class="small text-muted mb-0 ps-3 d-none" id="backupDatabaseCompatList"></ul>
                <div class="mt-3 d-none" id="backupDatabaseCompatActions">
                  <button type="button" class="btn btn-outline-danger btn-sm" id="backupDatabaseCompatFixBtn">
                    <i class="bi bi-wrench-adjustable-circle"></i> Remove Legacy Triggers
                  </button>
                </div>
              </div>
            </div>
            <div class="settings-callout d-none" id="backupEnvironmentCard">
              <i class="bi bi-cpu"></i>
              <div class="w-100">
                <div class="d-flex align-items-center gap-2 flex-wrap mb-1">
                  <div class="fw-semibold">PHP Environment</div>
                  <span class="badge bg-secondary-subtle text-secondary" id="backupEnvironmentBadge">Checking</span>
                </div>
                <div class="small text-muted" id="backupEnvironmentText">Checking PHP version, Composer files, and required extensions...</div>
                <ul class="small text-muted mb-0 ps-3 d-none" id="backupEnvironmentList"></ul>
              </div>
            </div>
            <div class="backup-status-strip" aria-label="Latest backup summary">
              <div class="backup-status-item">
                <span class="backup-status-label">Last Backup</span>
                <span class="backup-status-value" id="backupLastBackup">Not available</span>
              </div>
              <div class="backup-status-item">
                <span class="backup-status-label">Backup Size</span>
                <span class="backup-status-value" id="backupSizeDisplay">N/A</span>
              </div>
              <div class="backup-status-item">
                <span class="backup-status-label">Schedule</span>
                <span class="backup-status-value" id="backupScheduleSelect">Manual Only</span>
              </div>
              <div class="backup-status-item">
                <span class="backup-status-label">Storage</span>
                <span class="backup-status-value" id="backupStorageLocationSelect">Local Server</span>
              </div>
            </div>

            <div class="backup-block">
              <div class="backup-block-head">
                <h6 class="backup-block-title">Create Backup</h6>
                <span class="backup-format-tag">.zip</span>
              </div>
              <div class="settings-form-grid">
                <div>
                  <label class="form-label small" for="backupCoverageSelect">Backup Coverage</label>
                  <select class="form-select" id="backupCoverageSelect">
                    <option value="all">All Years</option>
                    <option value="year">Selected Year Only</option>
                  </select>
                </div>
                <div>
                  <label class="form-label small" for="backupYearSelect">Backup Year</label>
                  <select class="form-select" id="backupYearSelect">
                    <option value="">No years available</option>
                  </select>
                </div>
              </div>
              <div class="backup-block-actions backup-restore-actions">
                <button type="button" class="btn btn-cta" id="backupRunBtn">
                  <i class="bi bi-cloud-arrow-up"></i> Run Backup
                </button>
                <button type="button" class="btn btn-outline-primary" id="backupDownloadBtn">
                  <i class="bi bi-download"></i> Download Backup
                </button>
              </div>
            </div>

            <div class="backup-block backup-block--restore">
              <div class="backup-block-head">
                <h6 class="backup-block-title">Restore from File</h6>
                <span class="backup-format-tag">.zip / .json</span>
              </div>
              <div class="backup-restore-inline">
                <div class="backup-restore-file-row">
                  <input type="file" class="visually-hidden" id="backupRestoreFile" accept=".zip,.json,application/zip,application/x-zip-compressed,application/json,text/json">
                  <button type="button" class="backup-restore-file-choose" id="backupRestoreFileChooseBtn">
                    <i class="bi bi-folder2-open"></i> Choose File
                  </button>
                  <div class="backup-restore-file-name" id="backupRestoreFileName">No file chosen</div>
                  <button type="button" class="btn btn-outline-primary btn-sm backup-restore-file-view-btn d-none" id="backupPreviewOpenBtn">
                    <i class="bi bi-eye"></i> Details
                  </button>
                </div>
                <button type="button" class="btn btn-danger backup-restore-submit-btn" id="backupRestoreBtn">
                  <i class="bi bi-arrow-repeat"></i> Restore Now
                </button>
              </div>
            </div>

            <div class="small text-muted mt-3" id="backupRestoreNotice">Run a backup first before restoring.</div>
          </section>

        </div>
      </div>
      <!-- FOOTER -->
      <footer class="footer text-muted">
        &copy; <span id="year"></span> <?= htmlspecialchars(auth_footer_system_name(), ENT_QUOTES, 'UTF-8') ?>. All rights reserved.
      </footer>
    </main>
  </div>

  <!-- MODERN LOGOUT MODAL -->
  <div class="modal fade" id="logoutModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-warning">
          <i class="bi bi-exclamation-triangle-fill fs-1"></i>
        </div>
        <h5 class="modal-title mb-2">Logout Confirmation</h5>
        <p class="mb-3">Are you sure you want to log out?</p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <a href="logout.php" class="btn btn-danger btn-modern">Logout</a>
        </div>
      </div>
    </div>
  </div>

  <!-- CREATE STAFF ACCOUNT CONFIRM MODAL -->
  <div class="modal fade" id="staffCreateConfirmModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-success">
          <i class="bi bi-person-check-fill fs-1"></i>
        </div>
        <h5 class="modal-title mb-2">Create Staff Account?</h5>
        <p class="mb-2" id="staffCreateConfirmText">Confirm creation of this registration staff account.</p>
        <p class="text-muted small mb-3">The staff member must replace the temporary credentials on first login.</p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-primary btn-modern" id="staffCreateConfirmBtn">Create Account</button>
        </div>
      </div>
    </div>
  </div>

  <!-- BARANGAY PROFILE SAVE CONFIRM MODAL -->
  <div class="modal fade" id="barangayProfileConfirmModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-primary">
          <i class="bi bi-building-check fs-1"></i>
        </div>
        <h5 class="modal-title mb-2">Save Barangay Profile?</h5>
        <p class="mb-2" id="barangayProfileConfirmText">These details will appear on official reports and generated documents.</p>
        <p class="text-muted small mb-3">Please review the information before saving.</p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-primary btn-modern" id="barangayProfileConfirmBtn">Save Profile</button>
        </div>
      </div>
    </div>
  </div>

  <!-- RESET CREDENTIALS CONFIRM MODAL -->
  <div class="modal fade" id="adminAccountResetConfirmModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-warning">
          <i class="bi bi-shield-exclamation fs-1"></i>
        </div>
        <h5 class="modal-title mb-2">Confirm Credential Reset</h5>
        <p class="mb-3">You are about to reset the secretary credentials. Continue to open the reset form.</p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-danger btn-modern" id="adminAccountResetConfirmBtn">Continue</button>
        </div>
      </div>
    </div>
  </div>

  <!-- REMOVE ADMIN ACCOUNT MODAL -->
  <div class="modal fade" id="adminAccountRemoveConfirmModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-danger">
          <i class="bi bi-trash3-fill fs-1"></i>
        </div>
        <h5 class="modal-title mb-2">Remove Secretary Account</h5>
        <p class="mb-3" id="adminAccountRemoveConfirmText">Remove the current secretary account? This cannot be undone, but audit trail records will remain.</p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-danger btn-modern" id="adminAccountRemoveConfirmBtn">Remove Account</button>
        </div>
      </div>
    </div>
  </div>

  <!-- ADMIN ACCESS CONFIRM MODAL -->
  <div class="modal fade" id="adminAccountStatusConfirmModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-warning" id="adminAccountStatusConfirmIcon">
          <i class="bi bi-pause-circle-fill fs-1"></i>
        </div>
        <h5 class="modal-title mb-2" id="adminAccountStatusConfirmTitle">Confirm Secretary Access Change</h5>
        <p class="mb-3" id="adminAccountStatusConfirmText">Confirm secretary account access change?</p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-warning btn-modern" id="adminAccountStatusConfirmBtn">Continue</button>
        </div>
      </div>
    </div>
  </div>

  <div class="modal fade" id="staffResetConfirmModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-warning">
          <i class="bi bi-shield-exclamation fs-1"></i>
        </div>
        <h5 class="modal-title mb-2">Confirm Staff Credential Reset</h5>
        <p class="mb-3" id="staffResetConfirmText">You are about to reset staff credentials. Continue to open the reset form.</p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-danger btn-modern" id="staffResetConfirmBtn">Continue</button>
        </div>
      </div>
    </div>
  </div>

  <div class="modal fade" id="settingsRolloverConfirmModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-primary">
          <i class="bi bi-copy fs-1"></i>
        </div>
        <h5 class="modal-title mb-2">Confirm Year Rollover</h5>
        <p class="mb-2" id="settingsRolloverConfirmMessage">Copy household records into the selected target year?</p>
        <p class="text-muted small mb-3" id="settingsRolloverConfirmDetails"></p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-primary btn-modern" id="settingsRolloverConfirmBtn">Confirm Rollover</button>
        </div>
      </div>
    </div>
  </div>

  <div class="modal fade" id="settingsRolloverResetConfirmModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-danger">
          <i class="bi bi-arrow-counterclockwise fs-1"></i>
        </div>
        <h5 class="modal-title mb-2">Confirm Rollover Reset</h5>
        <p class="mb-2" id="settingsRolloverResetConfirmMessage">Reset rollover for the selected target year?</p>
        <p class="text-muted small mb-3" id="settingsRolloverResetConfirmDetails"></p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-danger btn-modern" id="settingsRolloverResetConfirmBtn">Reset Rollover</button>
        </div>
      </div>
    </div>
  </div>

  <!-- RESET STAFF CREDENTIALS MODAL -->
  <div class="modal fade" id="staffResetCredentialsModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-primary">
          <i class="bi bi-key-fill fs-1"></i>
        </div>
        <h5 class="modal-title mb-2">Reset Staff Credentials</h5>
        <p class="mb-3 text-muted">Set a new temporary username and password. Staff must change them after the next login.</p>
        <div class="settings-form-grid text-start">
          <div class="settings-form-full">
            <label class="form-label small">Staff Account</label>
            <input type="text" class="form-control" id="staffResetFullName" readonly>
          </div>
          <div>
            <label class="form-label small">Temporary Username</label>
            <input type="text" class="form-control" id="staffResetUsername" placeholder="Enter username">
          </div>
          <div>
            <label class="form-label small">Temporary Password</label>
            <input type="password" class="form-control" id="staffResetPassword" placeholder="8+ chars, 1 special" minlength="8" pattern="(?=.*[^A-Za-z0-9]).{8,}" title="Minimum 8 characters and must include at least 1 special character.">
          </div>
          <div class="settings-form-full">
            <label class="form-label small">Confirm Temporary Password</label>
            <input type="password" class="form-control" id="staffResetPasswordConfirm" placeholder="Re-type temporary password" minlength="8" pattern="(?=.*[^A-Za-z0-9]).{8,}" title="Minimum 8 characters and must include at least 1 special character.">
          </div>
        </div>
        <div class="small text-muted mt-3" id="staffResetNotice">Temporary credentials are never shown again after this reset.</div>
        <div class="d-flex justify-content-center gap-2 mt-4">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-primary btn-modern" id="staffResetBtn">Save New Credentials</button>
        </div>
      </div>
    </div>
  </div>

  <!-- DELETE STAFF ACCOUNT MODAL -->
  <div class="modal fade" id="staffDeleteConfirmModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-danger">
          <i class="bi bi-trash3-fill fs-1"></i>
        </div>
        <h5 class="modal-title mb-2">Delete Staff Account</h5>
        <p class="mb-3" id="staffDeleteConfirmText">This action cannot be undone.</p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-danger btn-modern" id="staffDeleteConfirmBtn">Delete Account</button>
        </div>
      </div>
    </div>
  </div>

  <!-- BACKUP RESTORE CONFIRM MODAL -->
  <div class="modal fade" id="backupRestoreConfirmModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-warning">
          <i class="bi bi-exclamation-triangle-fill fs-1"></i>
        </div>
        <h5 class="modal-title mb-2">Confirm Restore</h5>
        <p class="mb-3" id="backupRestoreConfirmText">Restore from this backup file? This will overwrite current household, resident, and photo records.</p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-danger btn-modern" id="backupRestoreConfirmBtn">Restore</button>
        </div>
      </div>
    </div>
  </div>

  <div class="modal fade" id="backupPreviewModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable backup-preview-dialog">
      <div class="modal-content modern-modal backup-preview-modal-content">
        <div class="modal-header backup-preview-modal-header">
          <div class="backup-preview-modal-copy">
            <h5 class="modal-title mb-1">Backup Preview</h5>
            <p class="small text-muted mb-0" id="backupPreviewMessage">Select a backup file to preview the years and contents before restore.</p>
          </div>
          <div class="backup-preview-modal-actions">
            <span class="badge bg-secondary-subtle text-secondary" id="backupPreviewBadge">Waiting</span>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
        </div>
        <div class="modal-body backup-preview-modal-body">
          <div class="backup-preview-file-panel">
            <span class="backup-preview-file-icon" aria-hidden="true"><i class="bi bi-file-earmark-zip"></i></span>
            <div class="backup-preview-file-meta">
              <span class="backup-preview-panel-label">Selected Backup File</span>
              <div class="backup-preview-file-name" id="backupPreviewFileName">No file selected</div>
            </div>
          </div>

          <div class="backup-preview-grid backup-preview-grid-summary">
            <div class="backup-preview-item backup-preview-item-created">
              <span class="k">Backup Created</span>
              <span class="v" id="backupPreviewCreatedAt">-</span>
            </div>
            <div class="backup-preview-item">
              <span class="k">Years in Data</span>
              <span class="v" id="backupPreviewYears">-</span>
            </div>
            <div class="backup-preview-item">
              <span class="k">Household Rows</span>
              <span class="v" id="backupPreviewHouseholds">-</span>
            </div>
            <div class="backup-preview-item">
              <span class="k">Household Photos</span>
              <span class="v" id="backupPreviewPhotos">-</span>
            </div>
            <div class="backup-preview-item">
              <span class="k">Tables</span>
              <span class="v" id="backupPreviewTables">-</span>
            </div>
            <div class="backup-preview-item">
              <span class="k">Rows in Scope</span>
              <span class="v" id="backupPreviewRows">-</span>
            </div>
          </div>

          <div class="backup-preview-detail-stack">
            <div class="backup-preview-detail-card">
              <span class="k">Included Tables</span>
              <div class="backup-preview-pill-list backup-preview-pill-list-tables" id="backupPreviewIncludedTables">-</div>
            </div>
            <div class="backup-preview-detail-card">
              <span class="k">Rollover History</span>
              <div class="backup-preview-pill-list" id="backupPreviewRollovers">-</div>
            </div>
          </div>
        </div>
        <div class="modal-footer backup-preview-modal-footer">
          <button type="button" class="btn btn-light border px-4" data-bs-dismiss="modal">Close</button>
        </div>
      </div>
    </div>
  </div>

  <!-- LEADERSHIP TURNOVER MODAL -->
  <div class="modal fade" id="captainTurnoverModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-centered">
      <div class="modal-content modern-modal p-4" style="border-radius: 16px;">
        <div class="modal-header border-0 pb-2">
          <div>
            <div class="d-inline-flex align-items-center gap-1 badge bg-warning-subtle text-warning-emphasis fw-semibold px-2 py-1 mb-2 rounded-pill">
              <i class="bi bi-arrow-repeat"></i> Leadership Turnover
            </div>
            <h5 class="modal-title fw-bold text-dark mb-1">Turnover to Incoming Captain</h5>
            <p class="small text-muted mb-0">Officially transfer the Barangay Captain account to the newly elected or appointed Captain.</p>
          </div>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
        </div>
        <div class="modal-body pt-2">
          <div class="alert alert-warning-subtle border border-warning-subtle d-flex align-items-center gap-2 small py-2 px-3 mb-3 rounded-3">
            <i class="bi bi-shield-exclamation text-warning fs-5 flex-shrink-0"></i>
            <div class="text-dark">
              <strong>Security Handover Notice:</strong> This updates the official Captain name, sets new credentials, and <strong>revokes the current recovery key</strong> to issue a new one.
            </div>
          </div>

          <div class="p-3 mb-3 rounded-3 border" style="background: #f8fafc;">
            <label class="form-label small fw-semibold text-dark mb-1">Current Captain Password <span class="text-danger">*</span></label>
            <input type="password" class="form-control" id="turnoverCurrentPassword" placeholder="Enter your current password to authorize this transfer" required>
            <div class="form-text mt-1 text-muted" style="font-size: 0.76rem;">Required to authorize the official leadership turnover.</div>
          </div>

          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label small fw-semibold">Incoming Captain Full Name <span class="text-danger">*</span></label>
              <input type="text" class="form-control" id="turnoverNewFullName" placeholder="Enter full name" required>
            </div>

            <div class="col-md-6">
              <label class="form-label small fw-semibold">Incoming Captain Username <span class="text-danger">*</span></label>
              <input type="text" class="form-control" id="turnoverNewUsername" placeholder="Enter username" autocomplete="off" autocapitalize="none" required>
            </div>

            <div class="col-md-6">
              <label class="form-label small fw-semibold">New Password <span class="text-danger">*</span></label>
              <input type="password" class="form-control" id="turnoverNewPassword" placeholder="8+ chars, 1 special character" minlength="8" required>
            </div>

            <div class="col-md-6">
              <label class="form-label small fw-semibold">Confirm New Password <span class="text-danger">*</span></label>
              <input type="password" class="form-control" id="turnoverNewPasswordConfirm" placeholder="Re-type new password" minlength="8" required>
            </div>
          </div>

          <div id="turnoverNotice" class="alert alert-danger d-none small py-2 my-3"></div>

          <div class="d-flex justify-content-end gap-2 pt-3 border-top mt-3">
            <button type="button" class="btn btn-secondary btn-sm px-3" data-bs-dismiss="modal">Cancel</button>
            <button type="button" class="btn btn-warning btn-sm px-3 fw-semibold text-dark" id="turnoverSubmitBtn">
              <i class="bi bi-check2-circle me-1"></i> Confirm Official Turnover
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- LEADERSHIP TURNOVER CONFIRM MODAL -->
  <div class="modal fade" id="turnoverConfirmModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered" style="max-width: 480px;">
      <div class="modal-content modern-modal text-center p-4" style="border-radius: 16px;">
        <div class="mb-3 d-inline-flex align-items-center justify-content-center rounded-circle bg-warning-subtle text-warning mx-auto" style="width: 60px; height: 60px;">
          <i class="bi bi-shield-exclamation fs-2"></i>
        </div>
        <h5 class="modal-title fw-bold text-dark mb-2">Confirm Leadership Turnover?</h5>
        <p class="text-secondary small mb-3" style="line-height: 1.55;">
          Confirm official leadership turnover to <strong class="text-dark" id="turnoverConfirmTargetName">Incoming Captain</strong>?
        </p>
        <div class="alert alert-danger small text-start py-2 px-3 mb-4 rounded-3 d-flex align-items-center gap-2">
          <i class="bi bi-exclamation-triangle-fill text-danger flex-shrink-0 fs-5"></i>
          <div>This action will <strong>immediately revoke your access</strong> and all previous recovery keys. A new Master Recovery Key will be issued.</div>
        </div>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-sm px-3" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-warning btn-sm px-3 fw-semibold text-dark" id="turnoverFinalConfirmBtn">
            <i class="bi bi-check2-circle me-1"></i> Yes, Proceed Turnover
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- MASTER RECOVERY KEY MODAL -->
  <div class="modal fade" id="recoveryKeyModal" tabindex="-1" data-bs-backdrop="static" data-bs-keyboard="false" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content text-center p-4" style="border-radius: 16px; border: none; box-shadow: 0 20px 45px rgba(0,0,0,0.18);">
        <div class="mb-3 d-inline-flex align-items-center justify-content-center rounded-circle bg-primary-subtle text-primary mx-auto" style="width: 60px; height: 60px;">
          <i class="bi bi-shield-lock-fill" style="font-size: 1.75rem;"></i>
        </div>
        <h4 class="fw-bold text-dark mb-2">Master Recovery Key</h4>
        <p class="text-secondary small mb-3" style="line-height: 1.55;">
          This is your emergency backup key. <strong>Store it in a safe and secure place.</strong> You will need this key to reset your password if you ever forget your credentials.
        </p>

        <div class="p-3 mb-3 rounded-3 border" style="background: #f8fafc;">
          <div class="text-uppercase text-muted fw-bold mb-2" style="font-size: 0.7rem; letter-spacing: 0.08em;">Barangay Captain Recovery Key</div>
          <div class="d-flex align-items-center justify-content-center mb-3">
            <code id="recoveryKeyDisplay" class="fs-4 fw-bold text-primary font-monospace" style="letter-spacing: 2px;">CAB-XXXX-XXXX-XXXX</code>
          </div>
          <div class="d-flex justify-content-center gap-2">
            <button type="button" class="btn btn-outline-secondary btn-sm px-3" id="copyRecoveryKeyBtn" title="Copy to clipboard">
              <i class="bi bi-clipboard me-1"></i> <span id="copyKeyText">Copy Key</span>
            </button>
            <button type="button" class="btn btn-outline-primary btn-sm px-3" id="downloadRecoveryKeyBtn" title="Download backup slip">
              <i class="bi bi-download me-1"></i> Download Key (.txt)
            </button>
          </div>
        </div>

        <div class="form-check text-start mb-4" style="max-width: 380px; margin: 0 auto;">
          <input class="form-check-input" type="checkbox" id="confirmSavedKey" style="cursor: pointer;">
          <label class="form-check-label small text-secondary" for="confirmSavedKey" style="cursor: pointer; user-select: none;">
            I have saved this recovery key in a safe and secure place.
          </label>
        </div>

        <button type="button" class="btn btn-primary w-100 py-2 fw-semibold" id="closeRecoveryModalBtn" disabled data-bs-dismiss="modal" style="border-radius: 8px;">
          Done / Close <i class="bi bi-check2 ms-1"></i>
        </button>
      </div>
    </div>
  </div>

  <!-- Bootstrap JS bundle -->
  <script src="bootstrap/bootstrap-5.3.8-dist/js/bootstrap.bundle.min.js"></script>
  <script src="assets/js/responsive-table-scripts.js"></script>
  <script src="assets/js/password-toggle.js?v=<?= htmlspecialchars($passwordToggleVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
  <script src="assets/js/settings-scripts.js?v=<?= htmlspecialchars($settingsScriptVersion, ENT_QUOTES, 'UTF-8') ?>"></script>

</body>
</html>


