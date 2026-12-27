<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';
$authUser = auth_require_page(['captain', 'admin', 'secretary']);
$authRole = auth_user_role($authUser);
$csrfToken = auth_csrf_token();
$householdViewCurrentUserId = (int) ($authUser['id'] ?? 0);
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
$siteStyleVersion = (string) (@filemtime(__DIR__ . '/assets/css/site-style.css') ?: time());
$householdViewStyleVersion = (string) (@filemtime(__DIR__ . '/assets/css/household-view.css') ?: time());
$householdViewScriptVersion = (string) (@filemtime(__DIR__ . '/assets/js/household-view.js') ?: time());
$indexedDbStorageVersion = (string) (@filemtime(__DIR__ . '/assets/js/indexeddb-storage-scripts.js') ?: time());
$registrationOfflineInitVersion = (string) (@filemtime(__DIR__ . '/assets/js/registration-offline-init.js') ?: time());
$pickerBottomSheetVersion = (string) (@filemtime(__DIR__ . '/assets/js/picker-bottom-sheet.js') ?: time());
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#0d6efd">
  <meta name="csrf-token" content="<?= htmlspecialchars($csrfToken, ENT_QUOTES, 'UTF-8') ?>">
  <link rel="manifest" href="manifest.webmanifest">
  <title>Household Details | Admin</title>
  <link rel="icon" type="image/png" href="assets/img/registration-app-icon-192.png">
  <link href="bootstrap/bootstrap-5.3.8-dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="assets/vendor/bootstrap-icons/bootstrap-icons.css" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/site-style.css?v=<?= htmlspecialchars($siteStyleVersion, ENT_QUOTES, 'UTF-8') ?>">
  <link rel="stylesheet" href="assets/css/household-view.css?v=<?= htmlspecialchars($householdViewStyleVersion, ENT_QUOTES, 'UTF-8') ?>">
</head>
<body
  data-role="<?= htmlspecialchars($authRole, ENT_QUOTES, 'UTF-8') ?>"
  data-current-user-id="<?= $householdViewCurrentUserId ?>"
>
<?php echo auth_client_role_script($authRole); ?>

<div id="wrapper">
  <div id="content-area">
    <!-- SIDEBAR (reuse) -->
    <aside id="sidebar">
      <div class="brand d-flex align-items-center gap-2 mb-3">
        <img src="assets/img/barangay-cabarian-logo.png" alt="Cabarian Ligao City Logo" style="width:40px; height:auto;">
        <div class="brand-copy">
          <span class="brand-title fw-bold text-primary">Cabarian Ligao City</span>
          <span class="brand-subtitle">Online Household Information Management System</span>
        </div>
      </div>
      <div class="menu">
        <a href="admin.php"><i class="bi bi-speedometer2"></i>Dashboard</a>
        <a href="households.php" class="active"><i class="bi bi-house"></i>Households</a>
        <a href="residents.php"><i class="bi bi-people"></i>Residents</a>
        <a href="reports.php"><i class="bi bi-file-earmark-text"></i>Reports</a>
        <a href="settings.php"><i class="bi bi-gear"></i>Settings</a>
        <a href="#" class="text-danger" id="logoutBtn"><i class="bi bi-box-arrow-right"></i>Log out</a>
      </div>
    </aside>
    <div class="sidebar-backdrop" id="sidebarBackdrop" onclick="toggleSidebar()"></div>

    <!-- MAIN -->
    <main id="main">
      <div class="topbar hv-topbar">
        <div class="hv-toolbar-row">
          <div class="hv-toolbar-left">
            <button class="hv-menu-btn" type="button" onclick="toggleSidebar()" aria-label="Toggle sidebar">
              <i class="bi bi-list" aria-hidden="true"></i>
            </button>
            <a href="households.php" class="btn btn-light border hv-back-btn">
              <i class="bi bi-arrow-left-short" aria-hidden="true"></i>
              <span class="hv-back-label">Back to Households</span>
            </a>
          </div>
          <div class="dropdown role-secretary-only hv-actions-dropdown">
            <button class="btn btn-primary btn-modern dropdown-toggle hv-actions-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Household actions">
              <i class="bi bi-sliders2 hv-actions-icon-wide" aria-hidden="true"></i>
              <span class="hv-actions-label">Actions</span>
              <i class="bi bi-three-dots-vertical hv-actions-icon-mobile" aria-hidden="true"></i>
            </button>
            <ul class="dropdown-menu dropdown-menu-end hv-actions-menu">
              <li>
                <button id="viewEditBtn" class="dropdown-item" type="button">
                  <i class="bi bi-pencil"></i> Edit household
                </button>
              </li>
              <li><hr class="dropdown-divider"></li>
              <li>
                <button id="viewDeleteBtn" class="dropdown-item text-danger" type="button">
                  <i class="bi bi-trash"></i> Delete household
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <section class="hv-grid hv-workspace-stack">
        <!-- UNIFIED HERO PROFILE + RECORD METADATA -->
        <section class="hv-card hv-hero-card" id="hv-card-head" aria-label="Household head and record summary">
          <div class="hv-hero-main">
            <div class="hv-head-photo-frame">
              <img id="hvHeadPhoto" class="hv-photo-image" alt="Household head" hidden>
              <span id="hvHeadPhotoFallback" class="hv-photo-fallback" role="img" aria-label="No profile photo">
                <i class="bi bi-person-fill" aria-hidden="true"></i>
              </span>
            </div>

            <div class="hv-hero-identity">
              <div class="hv-hero-eyebrow-row">
                <span class="hv-hero-role-pill" id="hvHeadRelationship">-</span>
                <span class="hv-hero-subtitle">Primary household representative</span>
              </div>
              <h5 class="hv-hero-name" id="hvHeadName">-</h5>
              <div class="hv-profile-inline-meta" aria-label="Head quick profile">
                <span class="hv-inline-fact">
                  <i class="bi bi-calendar3" aria-hidden="true"></i>
                  <span class="k">Age</span>
                  <strong class="v" id="hvHeadAge">-</strong>
                </span>
                <span class="hv-inline-sep" aria-hidden="true">&middot;</span>
                <span class="hv-inline-fact">
                  <i class="bi bi-person" aria-hidden="true"></i>
                  <strong class="v" id="hvHeadSex">-</strong>
                </span>
                <span class="hv-inline-sep" aria-hidden="true">&middot;</span>
                <span class="hv-inline-fact">
                  <i class="bi bi-heart" aria-hidden="true"></i>
                  <strong class="v" id="hvHeadCivil">-</strong>
                </span>
              </div>
            </div>

            <div class="hv-hero-meta" aria-label="Household record summary">
              <div class="hv-hero-stat">
                <span class="k"><i class="bi bi-upc-scan" aria-hidden="true"></i> Record ID</span>
                <span class="v" id="hvId">-</span>
              </div>
              <div class="hv-hero-stat">
                <span class="k"><i class="bi bi-patch-check" aria-hidden="true"></i> Status</span>
                <span class="badge status" id="hvStatus">-</span>
              </div>
              <div class="hv-hero-stat">
                <span class="k"><i class="bi bi-people" aria-hidden="true"></i> Members</span>
                <span class="v" id="hvMembersCount">-</span>
              </div>
              <div class="hv-hero-stat">
                <span class="k"><i class="bi bi-clock-history" aria-hidden="true"></i> Updated</span>
                <span class="v" id="hvUpdated">-</span>
              </div>
            </div>
          </div>
        </section>

        <!-- SINGLE TABBED WORKSPACE CARD -->
        <section class="hv-card hv-workspace-card" id="hv-card-details" aria-label="Household record workspace">
          <div class="hv-workspace-tabs-wrap">
            <ul class="nav hv-workspace-tabs" id="hvWorkspaceTabs" role="tablist">
              <li class="nav-item" role="presentation">
                <button class="nav-link active" id="hvTabOverview" data-bs-toggle="tab" data-bs-target="#hvPaneOverview" type="button" role="tab" aria-controls="hvPaneOverview" aria-selected="true">
                  <i class="bi bi-grid-1x2"></i><span>Overview</span>
                </button>
              </li>
              <li class="nav-item" role="presentation">
                <button class="nav-link" id="hvTabPersonal" data-bs-toggle="tab" data-bs-target="#hvPanePersonal" type="button" role="tab" aria-controls="hvPanePersonal" aria-selected="false">
                  <i class="bi bi-person"></i><span>Personal</span>
                </button>
              </li>
              <li class="nav-item" role="presentation">
                <button class="nav-link" id="hvTabEducation" data-bs-toggle="tab" data-bs-target="#hvPaneEducation" type="button" role="tab" aria-controls="hvPaneEducation" aria-selected="false">
                  <i class="bi bi-mortarboard"></i><span>Education &amp; Welfare</span>
                </button>
              </li>
              <li class="nav-item" role="presentation">
                <button class="nav-link" id="hvTabGov" data-bs-toggle="tab" data-bs-target="#hvPaneGov" type="button" role="tab" aria-controls="hvPaneGov" aria-selected="false">
                  <i class="bi bi-card-checklist"></i><span>Gov IDs</span>
                </button>
              </li>
              <li class="nav-item" role="presentation">
                <button class="nav-link" id="hvTabHousing" data-bs-toggle="tab" data-bs-target="#hvPaneHousing" type="button" role="tab" aria-controls="hvPaneHousing" aria-selected="false">
                  <i class="bi bi-house-door"></i><span>Housing</span>
                </button>
              </li>
              <li class="nav-item" role="presentation">
                <button class="nav-link" id="hvTabMembers" data-bs-toggle="tab" data-bs-target="#hvPaneMembers" type="button" role="tab" aria-controls="hvPaneMembers" aria-selected="false">
                  <i class="bi bi-people"></i><span>Members</span><span class="hv-tab-count" id="hvMembersTabBadge">0</span>
                </button>
              </li>
            </ul>
          </div>

          <div class="hv-workspace-body tab-content" id="hvWorkspaceTabContent">
            <!-- TAB 1: OVERVIEW -->
            <div class="tab-pane fade show active" id="hvPaneOverview" role="tabpanel" aria-labelledby="hvTabOverview" tabindex="0">
              <div class="hv-primary-panels">
                <section class="hv-primary-identity" aria-label="Contact and location">
                  <div class="hv-contact-block">
                    <p class="hv-primary-group-title"><i class="bi bi-geo-alt" aria-hidden="true"></i> Contact &amp; Location</p>
                    <div class="kv-grid hv-contact-grid">
                      <div class="kv"><span class="k">Contact</span><span class="v" id="hvHeadContact">-</span></div>
                      <div class="kv"><span class="k">Zone / Purok</span><span class="v" id="hvHeadZone">-</span></div>
                      <div class="kv hv-address-kv"><span class="k">Full Address</span><span class="v" id="hvHeadAddress">-</span></div>
                    </div>
                  </div>
                </section>

                <section class="hv-primary-group hv-primary-group-snapshot" aria-label="Household snapshot">
                  <p class="hv-primary-group-title"><i class="bi bi-house-door" aria-hidden="true"></i> Household Snapshot</p>
                  <div class="kv-grid hv-snapshot-grid">
                    <div class="kv"><span class="k">Occupation</span><span class="v" id="hvPrimaryOccupation">-</span></div>
                    <div class="kv"><span class="k">Children</span><span class="v" id="hvPrimaryChildren">-</span></div>
                    <div class="kv"><span class="k">Ownership</span><span class="v" id="hvPrimaryOwnership">-</span></div>
                    <div class="kv"><span class="k">House Type</span><span class="v" id="hvPrimaryHouseType">-</span></div>
                  </div>
                </section>
              </div>
            </div>

            <!-- TAB 2: PERSONAL -->
            <div class="tab-pane fade" id="hvPanePersonal" role="tabpanel" aria-labelledby="hvTabPersonal" tabindex="0">
              <div class="hv-section-label">Personal Background</div>
              <div class="kv-grid hv-personal-grid">
                <div class="kv"><span class="k">Birthday</span><span class="v" id="hvHeadBirthday">-</span></div>
                <div class="kv"><span class="k">Age</span><span class="v" id="hvHeadAgeInPersonal">-</span></div>
                <div class="kv"><span class="k">Citizenship</span><span class="v" id="hvHeadCitizenship">-</span></div>
                <div class="kv"><span class="k">Religion</span><span class="v" id="hvHeadReligion">-</span></div>
                <div class="kv"><span class="k">Blood Type</span><span class="v" id="hvHeadBlood">-</span></div>
                <div class="kv"><span class="k">Height</span><span class="v" id="hvHeadHeight">-</span></div>
                <div class="kv"><span class="k">Weight</span><span class="v" id="hvHeadWeight">-</span></div>
                <div class="kv"><span class="k">Pregnant</span><span class="v" id="hvHeadPregnant">-</span></div>
              </div>
            </div>

            <!-- TAB 3: EDUCATION, EMPLOYMENT & SOCIAL WELFARE -->
            <div class="tab-pane fade" id="hvPaneEducation" role="tabpanel" aria-labelledby="hvTabEducation" tabindex="0">
              <div class="hv-section-label">Education</div>
              <div class="kv-grid hv-grid-12">
                <div class="kv span-6"><span class="k">Education Attainment</span><span class="v" id="hvHeadEducation">-</span></div>
                <div class="kv span-6"><span class="k">Degree / Course</span><span class="v" id="hvHeadDegree">-</span></div>
                <div class="kv span-8"><span class="k">School</span><span class="v" id="hvHeadSchool">-</span></div>
                <div class="kv span-4"><span class="k">School Type</span><span class="v" id="hvHeadSchoolType">-</span></div>
                <div class="kv span-4"><span class="k">Studying</span><span class="v" id="hvHeadCurrentlyStudying">-</span></div>
                <div class="kv span-4"><span class="k">Drop Out</span><span class="v" id="hvHeadDropout">-</span></div>
                <div class="kv span-4"><span class="k">OSY</span><span class="v" id="hvHeadOSY">-</span></div>
              </div>

              <div class="hv-section-label hv-section-label-spaced">Employment</div>
              <div class="kv-grid hv-grid-12">
                <div class="kv span-3"><span class="k">Occupation</span><span class="v" id="hvHeadOccupation">-</span></div>
                <div class="kv span-3"><span class="k">Employment Status</span><span class="v" id="hvHeadEmploymentStatus">-</span></div>
                <div class="kv span-3"><span class="k">Work Type</span><span class="v" id="hvHeadWorkType">-</span></div>
                <div class="kv span-3"><span class="k">Monthly Income</span><span class="v" id="hvHeadIncome">-</span></div>
              </div>

              <div class="hv-section-label hv-section-label-spaced">Social Welfare</div>
              <div class="kv-grid hv-welfare-grid">
                <div class="kv"><span class="k">4Ps</span><span class="v" id="hvHead4ps">-</span></div>
                <div class="kv"><span class="k">Senior</span><span class="v" id="hvHeadSenior">-</span></div>
                <div class="kv"><span class="k">PWD</span><span class="v" id="hvHeadPWD">-</span></div>
                <div class="kv"><span class="k">Indigenous People</span><span class="v" id="hvHeadIP">-</span></div>
                <div class="kv"><span class="k">Solo Parent</span><span class="v" id="hvHeadSoloParent">-</span></div>
              </div>
            </div>

            <!-- TAB 4: VOTER & GOVERNMENT IDS -->
            <div class="tab-pane fade" id="hvPaneGov" role="tabpanel" aria-labelledby="hvTabGov" tabindex="0">
              <div class="hv-section-label">Voter Registration</div>
              <div class="kv-grid hv-grid-12">
                <div class="kv span-6"><span class="k">Registered Voter</span><span class="v" id="hvHeadVoter">-</span></div>
                <div class="kv span-6"><span class="k">Precinct</span><span class="v" id="hvHeadPrecinct">-</span></div>
              </div>

              <div class="hv-section-label hv-section-label-spaced">Government IDs</div>
              <div class="kv-grid hv-gov-ids-grid">
                <div class="kv"><span class="k">PhilSys ID</span><span class="v" id="hvHeadPhilID">-</span></div>
                <div class="kv"><span class="k">PhilHealth</span><span class="v" id="hvHeadPhilhealth">-</span></div>
                <div class="kv"><span class="k">SSS</span><span class="v" id="hvHeadSSS">-</span></div>
                <div class="kv"><span class="k">GSIS</span><span class="v" id="hvHeadGSIS">-</span></div>
                <div class="kv"><span class="k">TIN</span><span class="v" id="hvHeadTIN">-</span></div>
                <div class="kv"><span class="k">Driver's License</span><span class="v" id="hvHeadDriver">-</span></div>
                <div class="kv"><span class="k">Passport</span><span class="v" id="hvHeadPassport">-</span></div>
              </div>
            </div>

            <!-- TAB 5: HOUSING -->
            <div class="tab-pane fade" id="hvPaneHousing" role="tabpanel" aria-labelledby="hvTabHousing" tabindex="0">
              <div class="hv-section-label">Household &amp; Housing Details</div>
              <div class="kv-grid hv-house-grid">
                <div class="kv"><span class="k">Members</span><span class="v" id="hvHouseNumMembers">-</span></div>
                <div class="kv"><span class="k">Relation to Head</span><span class="v" id="hvHouseRelationToHead">-</span></div>
                <div class="kv"><span class="k">Children</span><span class="v" id="hvHouseNumChildren">-</span></div>
                <div class="kv"><span class="k">Marital Partner</span><span class="v" id="hvHousePartnerName">-</span></div>
                <div class="kv"><span class="k">Ownership</span><span class="v" id="hvHouseOwnership">-</span></div>
                <div class="kv"><span class="k">House Type</span><span class="v" id="hvHouseType">-</span></div>
                <div class="kv"><span class="k">Rooms</span><span class="v" id="hvHouseRooms">-</span></div>
                <div class="kv"><span class="k">Toilet</span><span class="v" id="hvHouseToilet">-</span></div>
              </div>

              <div class="hv-section-label hv-section-label-spaced">Utilities</div>
              <div class="kv-grid hv-house-grid-bottom">
                <div class="kv"><span class="k">Electricity</span><span class="v" id="hvHouseElectricity">-</span></div>
                <div class="kv"><span class="k">Internet</span><span class="v" id="hvHouseInternet">-</span></div>
                <div class="kv"><span class="k">Water Source</span><span class="v" id="hvHouseWater">-</span></div>
              </div>
            </div>

            <!-- TAB 6: MEMBERS -->
            <div class="tab-pane fade" id="hvPaneMembers" role="tabpanel" aria-labelledby="hvTabMembers" tabindex="0">
              <div class="hv-members-pane-section" id="hv-card-members">
                <div class="hv-pane-head">
                  <span class="hv-pane-title"><i class="bi bi-people-fill"></i> Household Members</span>
                  <span class="hv-members-count-pill" id="hvMembersLabel">0 members</span>
                </div>
                <div class="table-responsive">
                  <table class="table align-middle mb-0">
                    <thead>
                      <tr>
                        <th>#</th><th>Name</th><th>Relation</th><th>Age</th><th>Sex</th><th class="text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody id="hvMembersTable">
                      <tr><td colspan="6" class="text-muted text-center">No members listed.</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div class="hv-removed-pane-section" id="hv-card-removed-members" hidden>
                <div class="hv-pane-head hv-pane-head-spaced">
                  <span class="hv-pane-title"><i class="bi bi-person-dash-fill text-danger"></i> Removed / Former Members</span>
                  <span class="hv-members-count-pill hv-members-count-pill-muted" id="hvRemovedMembersLabel">0 removed</span>
                </div>
                <div class="table-responsive">
                  <table class="table align-middle mb-0">
                    <thead>
                      <tr>
                        <th>#</th><th>Name</th><th>Relation</th><th>Age / Sex</th><th>Reason for Removal</th><th>Removed By</th><th>Date Removed</th>
                      </tr>
                    </thead>
                    <tbody id="hvRemovedMembersTable">
                      <tr><td colspan="7" class="text-muted text-center">No removed members recorded for this year.</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>
      </section>
    </main>
  </div>

  <!-- DELETE CONFIRM MODAL -->
  <div class="modal fade" id="viewDeleteModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-danger"><i class="bi bi-trash fs-1"></i></div>
        <h5 class="modal-title mb-2">Delete Household</h5>
        <p class="mb-3">This will delete <strong id="viewDeleteId">HH-</strong>. This action cannot be undone.</p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-danger btn-modern" id="viewDeleteConfirmBtn">Confirm Delete</button>
        </div>
      </div>
    </div>
  </div>

  <!-- DELETE MEMBER MODAL -->
  <div class="modal fade" id="hvDeleteMemberModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3 text-danger"><i class="bi bi-person-dash-fill fs-1"></i></div>
        <h5 class="modal-title mb-2">Remove Household Member</h5>
        <p class="mb-3" id="hvDeleteMemberMessage">Are you sure you want to remove this member from the household?</p>
        <div class="text-start mb-3">
          <label for="hvDeleteMemberReasonSelect" class="form-label fw-semibold small mb-1">Reason for Removal <span class="text-danger">*</span></label>
          <div class="picker-input-wrap">
            <input
              type="text"
              id="hvDeleteMemberReasonSelect"
              class="form-control mb-2"
              list="hvDeleteMemberReasonOptions"
              placeholder="Select reason..."
              readonly
              data-picker="bottom-sheet"
              data-picker-title="Reason for Removal"
              data-picker-search="false"
              data-picker-custom="false"
            >
          </div>
          <datalist id="hvDeleteMemberReasonOptions">
            <option value="Deceased"></option>
            <option value="Married / New Household"></option>
            <option value="Moved Out / Relocated"></option>
            <option value="Other"></option>
          </datalist>
          <div id="hvDeleteMemberOtherReasonWrap" class="mt-2 d-none">
            <label for="hvDeleteMemberReasonNotes" class="form-label fw-semibold small mb-1">Specify Reason <span class="text-danger">*</span></label>
            <input type="text" id="hvDeleteMemberReasonNotes" class="form-control" maxlength="160" placeholder="Enter specific reason for removal...">
          </div>
          <div id="hvDeleteMemberReasonError" class="text-danger small mt-1 d-none">Please select a reason for removing this member.</div>
        </div>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-secondary btn-modern" data-bs-dismiss="modal">Cancel</button>
          <button type="button" class="btn btn-danger btn-modern" id="hvDeleteMemberConfirmBtn">Remove Member</button>
        </div>
      </div>
    </div>
  </div>

  <!-- MEMBER DETAILS MODAL -->
  <div class="modal fade" id="memberDetailsModal" tabindex="-1" aria-labelledby="mdHeaderName" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered member-details-dialog">
      <div class="modal-content modern-modal member-details-content">
        <div class="modal-header member-details-header">
          <div class="hv-member-modal-identity">
            <div class="hv-member-modal-avatar">
              <img id="mdProfilePhoto" class="hv-photo-image" alt="Household member" hidden>
              <span id="mdProfilePhotoFallback" class="hv-photo-fallback" role="img" aria-label="No profile photo">
                <i class="bi bi-person-fill" aria-hidden="true"></i>
              </span>
            </div>
            <div class="hv-member-modal-copy">
              <h5 class="modal-title member-modal-name" id="mdHeaderName">Member Details</h5>
              <div class="member-modal-badges">
                <span class="member-meta-pill member-meta-pill-accent" id="mdBadgeRelation">-</span>
                <span class="member-meta-pill" id="mdBadgeResidentId">-</span>
                <span class="member-meta-pill" id="mdBadgeHouseholdId">-</span>
              </div>
              <span class="visually-hidden" id="mdRelation">-</span>
            </div>
          </div>
          <button type="button" class="btn-close member-details-close" data-bs-dismiss="modal" aria-label="Close"></button>
        </div>

        <div class="member-details-tabs-wrap">
          <ul class="nav member-details-tabs" id="memberDetailsTabs" role="tablist">
            <li class="nav-item" role="presentation">
              <button class="nav-link active" id="memberDetailsBasicTab" data-bs-toggle="tab" data-bs-target="#memberDetailsBasic" type="button" role="tab" aria-controls="memberDetailsBasic" aria-selected="true">
                <i class="bi bi-person"></i><span>Basic Info</span>
              </button>
            </li>
            <li class="nav-item" role="presentation">
              <button class="nav-link" id="memberDetailsContactTab" data-bs-toggle="tab" data-bs-target="#memberDetailsContact" type="button" role="tab" aria-controls="memberDetailsContact" aria-selected="false">
                <i class="bi bi-geo-alt"></i><span>Contact &amp; Address</span>
              </button>
            </li>
            <li class="nav-item" role="presentation">
              <button class="nav-link" id="memberDetailsProfileTab" data-bs-toggle="tab" data-bs-target="#memberDetailsProfile" type="button" role="tab" aria-controls="memberDetailsProfile" aria-selected="false">
                <i class="bi bi-mortarboard"></i><span>Education &amp; Work</span>
              </button>
            </li>
            <li class="nav-item" role="presentation">
              <button class="nav-link" id="memberDetailsGovTab" data-bs-toggle="tab" data-bs-target="#memberDetailsGov" type="button" role="tab" aria-controls="memberDetailsGov" aria-selected="false">
                <i class="bi bi-card-checklist"></i><span>Gov IDs &amp; Welfare</span>
              </button>
            </li>
          </ul>
        </div>

        <div class="modal-body member-details-body">
          <div class="tab-content" id="memberDetailsTabContent">
            <div class="tab-pane fade show active" id="memberDetailsBasic" role="tabpanel" aria-labelledby="memberDetailsBasicTab" tabindex="0">
              <div class="member-detail-grid member-grid-12">
                <div class="member-detail-item span-6"><span class="k">Full Name</span><span class="v" id="mdName">-</span></div>
                <div class="member-detail-item span-3"><span class="k">Relation</span><span class="v" id="mdRelationToHeadValue">-</span></div>
                <div class="member-detail-item span-3"><span class="k">Birthday</span><span class="v" id="mdBirthday">-</span></div>
                <div class="member-detail-item span-2"><span class="k">Age</span><span class="v" id="mdAge">-</span></div>
                <div class="member-detail-item span-2"><span class="k">Sex</span><span class="v" id="mdSex">-</span></div>
                <div class="member-detail-item span-4"><span class="k">Civil Status</span><span class="v" id="mdCivilStatus">-</span></div>
                <div class="member-detail-item span-4"><span class="k">Citizenship</span><span class="v" id="mdCitizenship">-</span></div>
                <div class="member-detail-item span-4"><span class="k">Religion</span><span class="v" id="mdReligion">-</span></div>
                <div class="member-detail-item span-2"><span class="k">Blood Type</span><span class="v" id="mdBloodType">-</span></div>
                <div class="member-detail-item span-2"><span class="k">Pregnant</span><span class="v" id="mdPregnant">-</span></div>
                <div class="member-detail-item span-2"><span class="k">Height</span><span class="v" id="mdHeight">-</span></div>
                <div class="member-detail-item span-2"><span class="k">Weight</span><span class="v" id="mdWeight">-</span></div>
              </div>
            </div>

            <div class="tab-pane fade" id="memberDetailsContact" role="tabpanel" aria-labelledby="memberDetailsContactTab" tabindex="0">
              <div class="member-detail-grid member-grid-12">
                <div class="member-detail-item span-6"><span class="k">Contact</span><span class="v" id="mdContact">-</span></div>
                <div class="member-detail-item span-6"><span class="k">Zone</span><span class="v" id="mdZone">-</span></div>
                <div class="member-detail-item span-4"><span class="k">Barangay</span><span class="v" id="mdBarangay">-</span></div>
                <div class="member-detail-item span-4"><span class="k">City / Municipality</span><span class="v" id="mdCity">-</span></div>
                <div class="member-detail-item span-4"><span class="k">Province</span><span class="v" id="mdProvince">-</span></div>
                <div class="member-detail-item span-12"><span class="k">Address</span><span class="v" id="mdAddress">-</span></div>
              </div>
            </div>

            <div class="tab-pane fade" id="memberDetailsProfile" role="tabpanel" aria-labelledby="memberDetailsProfileTab" tabindex="0">
              <div class="member-detail-section-label">Education</div>
              <div class="member-detail-grid member-grid-12">
                <div class="member-detail-item span-6"><span class="k">Education</span><span class="v" id="mdEducation">-</span></div>
                <div class="member-detail-item span-6"><span class="k">Degree / Course</span><span class="v" id="mdDegree">-</span></div>
                <div class="member-detail-item span-8"><span class="k">School Name</span><span class="v" id="mdSchoolName">-</span></div>
                <div class="member-detail-item span-4"><span class="k">School Type</span><span class="v" id="mdSchoolType">-</span></div>
                <div class="member-detail-item span-4"><span class="k">Currently Studying</span><span class="v" id="mdCurrentlyStudying">-</span></div>
                <div class="member-detail-item span-4"><span class="k">Dropout</span><span class="v" id="mdDropout">-</span></div>
                <div class="member-detail-item span-4"><span class="k">Out of School Youth</span><span class="v" id="mdOSY">-</span></div>
              </div>

              <div class="member-detail-section-label member-detail-section-label-spaced">Employment</div>
              <div class="member-detail-grid member-grid-12">
                <div class="member-detail-item span-6"><span class="k">Occupation</span><span class="v" id="mdOccupation">-</span></div>
                <div class="member-detail-item span-6"><span class="k">Employment Status</span><span class="v" id="mdEmploymentStatus">-</span></div>
                <div class="member-detail-item span-6"><span class="k">Work Type</span><span class="v" id="mdWorkType">-</span></div>
                <div class="member-detail-item span-6"><span class="k">Monthly Income</span><span class="v" id="mdMonthlyIncome">-</span></div>
              </div>
            </div>

            <div class="tab-pane fade" id="memberDetailsGov" role="tabpanel" aria-labelledby="memberDetailsGovTab" tabindex="0">
              <div class="member-detail-section-label">Social Welfare &amp; Voter Status</div>
              <div class="member-detail-grid member-grid-12">
                <div class="member-detail-item span-4"><span class="k">4Ps Beneficiary</span><span class="v" id="md4ps">-</span></div>
                <div class="member-detail-item span-4"><span class="k">PWD</span><span class="v" id="mdPWD">-</span></div>
                <div class="member-detail-item span-4"><span class="k">Senior Citizen</span><span class="v" id="mdSenior">-</span></div>
                <div class="member-detail-item span-4"><span class="k">Solo Parent</span><span class="v" id="mdSoloParent">-</span></div>
                <div class="member-detail-item span-4"><span class="k">Indigenous People</span><span class="v" id="mdIP">-</span></div>
                <div class="member-detail-item span-4"><span class="k">Registered Voter</span><span class="v" id="mdVoter">-</span></div>
              </div>

              <div class="member-detail-section-label member-detail-section-label-spaced">Government IDs &amp; Precinct</div>
              <div class="member-detail-grid member-grid-12">
                <div class="member-detail-item span-3"><span class="k">Precinct</span><span class="v" id="mdPrecinct">-</span></div>
                <div class="member-detail-item span-3"><span class="k">PhilSys ID</span><span class="v" id="mdPhilID">-</span></div>
                <div class="member-detail-item span-3"><span class="k">PhilHealth</span><span class="v" id="mdPhilhealth">-</span></div>
                <div class="member-detail-item span-3"><span class="k">SSS</span><span class="v" id="mdSSS">-</span></div>
                <div class="member-detail-item span-3"><span class="k">GSIS</span><span class="v" id="mdGSIS">-</span></div>
                <div class="member-detail-item span-3"><span class="k">TIN</span><span class="v" id="mdTIN">-</span></div>
                <div class="member-detail-item span-3"><span class="k">Driver's License</span><span class="v" id="mdDriverLicense">-</span></div>
                <div class="member-detail-item span-3"><span class="k">Passport</span><span class="v" id="mdPassport">-</span></div>
              </div>
            </div>
          </div>
        </div>

        <div class="modal-footer member-modal-footer">
          <button type="button" class="btn btn-outline-primary btn-modern btn-sm role-secretary-only" id="memberDetailsEditBtn">
            <i class="bi bi-pencil"></i> Edit Member
          </button>
          <button type="button" class="btn btn-outline-danger btn-modern btn-sm role-secretary-only" id="memberDetailsDeleteBtn">
            <i class="bi bi-trash"></i> Delete Member
          </button>
          <button type="button" class="btn btn-secondary btn-modern btn-sm" data-bs-dismiss="modal">Close</button>
        </div>
      </div>
    </div>
  </div>

  <!-- PROFILE PHOTO PREVIEW MODAL -->
  <div class="modal fade" id="profilePhotoModal" tabindex="-1" aria-labelledby="profilePhotoModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-centered modal-fullscreen-sm-down hv-photo-preview-dialog">
      <div class="modal-content modern-modal hv-photo-preview-content">
        <div class="modal-header hv-photo-preview-header">
          <div class="hv-photo-preview-heading">
            <h5 class="modal-title" id="profilePhotoModalLabel">Profile Photo</h5>
            <p class="hv-photo-preview-meta" id="profilePhotoModalMeta">Photo preview</p>
          </div>
          <button type="button" class="btn-close hv-photo-preview-close" data-bs-dismiss="modal" aria-label="Close photo preview"></button>
        </div>
        <div class="modal-body hv-photo-preview-body">
          <img id="profilePhotoPreview" class="hv-photo-preview-image" alt="">
        </div>
      </div>
    </div>
  </div>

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

</div>

<script src="bootstrap/bootstrap-5.3.8-dist/js/bootstrap.bundle.min.js"></script>
<script src="assets/js/indexeddb-storage-scripts.js?v=<?= htmlspecialchars($indexedDbStorageVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
<script src="assets/js/registration-offline-init.js?v=<?= htmlspecialchars($registrationOfflineInitVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
<script src="assets/js/responsive-table-scripts.js"></script>
<script src="assets/js/household-view.js?v=<?= htmlspecialchars($householdViewScriptVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
<script src="assets/js/picker-bottom-sheet.js?v=<?= htmlspecialchars($pickerBottomSheetVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
</body>
</html>
