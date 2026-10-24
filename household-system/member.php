<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';
$authUser = auth_require_page(['staff', 'secretary', 'admin']);
$authRole = auth_user_role($authUser);
$memberCsrfToken = auth_csrf_token();
$memberCurrentUserId = (int) ($authUser['id'] ?? 0);
$memberCurrentUsername = (string) ($authUser['username'] ?? '');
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
if (stripos($brandLabel, 'barangay') !== 0) {
  $brandLabel = trim('Barangay ' . $brandLabel);
}
$memberMode = strtolower(trim((string) ($_GET['mode'] ?? '')));
$isHouseholdViewMode = $memberMode === 'household-view';
$systemLabel = trim($brandLabel . ($brandCity !== '' ? ' ' . $brandCity : '') . ' Online Household Information Management System');
$memberStyleVersion = (string) (@filemtime(__DIR__ . '/assets/css/registration-style.css') ?: time());
$memberIndexedDbVersion = (string) (@filemtime(__DIR__ . '/assets/js/indexeddb-storage-scripts.js') ?: time());
$memberOfflineInitVersion = (string) (@filemtime(__DIR__ . '/assets/js/registration-offline-init.js') ?: time());
$memberPhotoStorageVersion = (string) (@filemtime(__DIR__ . '/assets/js/registration-photo-storage.js') ?: time());
$memberPhotoCaptureVersion = (string) (@filemtime(__DIR__ . '/assets/js/photo-capture.js') ?: time());
$memberScriptVersion = (string) (@filemtime(__DIR__ . '/assets/js/member-scripts.js') ?: time());
$memberPickerVersion = (string) (@filemtime(__DIR__ . '/assets/js/picker-bottom-sheet.js') ?: time());
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#0d6efd">
  <meta name="csrf-token" content="<?= htmlspecialchars($memberCsrfToken, ENT_QUOTES, 'UTF-8') ?>">
  <link rel="manifest" href="manifest.webmanifest">
  <title>Add Household Member</title>
  <link rel="icon" type="image/png" href="assets/img/registration-app-icon-192.png">

  <!-- Bootstrap CSS -->
  <link href="bootstrap/bootstrap-5.3.8-dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="assets/vendor/bootstrap-icons/bootstrap-icons.css" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/registration-style.css?v=<?= htmlspecialchars($memberStyleVersion, ENT_QUOTES, 'UTF-8') ?>">
  <script>
    if (navigator.onLine) {
      try {
        sessionStorage.setItem('cabarian_session_authenticated', 'true');
        sessionStorage.setItem('cabarian_offline_session_active', 'true');
      } catch {}
    } else {
      var isWarmup = window.location.hash === '#registration-member-cache-warmup';
      var isSessionActive = false;
      try {
        isSessionActive = sessionStorage.getItem('cabarian_session_authenticated') === 'true'
          || sessionStorage.getItem('cabarian_offline_session_active') === 'true';
      } catch {}

      if (!isWarmup && !isSessionActive) {
        window.location.replace('login.php');
      }
    }
  </script>
</head>

<body
  data-role="<?= htmlspecialchars($authRole, ENT_QUOTES, 'UTF-8') ?>"
  data-current-username="<?= htmlspecialchars($memberCurrentUsername, ENT_QUOTES, 'UTF-8') ?>"
  data-current-user-id="<?= $memberCurrentUserId ?>"
  data-offline-reauth-token="<?= htmlspecialchars((string) ($authUser['offline_reauth_token'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"
  data-offline-enrollment="verified"
>
<?php echo auth_client_role_script($authRole); ?>
  <div class="py-4 page-wrap">
    <div class="page-header mb-4">
      <div class="d-flex align-items-center justify-content-between flex-wrap gap-3 header-row">
        <div class="d-flex align-items-center gap-3 header-main">
          <img src="assets/img/barangay-cabarian-logo.png" alt="<?= htmlspecialchars($brandLabel, ENT_QUOTES, 'UTF-8') ?> Logo" class="brand-logo">
          <div class="header-text">
            <div class="title">
              Add Household Member
            </div>
            <div class="subtitle"><?= htmlspecialchars($systemLabel, ENT_QUOTES, 'UTF-8') ?></div>
          </div>
        </div>
      </div>
    </div>

    <form id="memberForm">
      <!-- A. Member Information -->
      <div class="card section-card mb-4">
        <div class="card-header section-header d-flex justify-content-between align-items-center">
          <span>A. Member Information</span>
          <span class="badge rounded-pill">Required</span>
        </div>
        <div class="card-body member-info-body">
          <section class="registration-photo-panel registration-photo-panel-single mb-4" aria-labelledby="memberProfilePhotoHeading">
            <div class="registration-photo-panel-header">
              <div class="registration-photo-panel-title" id="memberProfilePhotoHeading">
                <i class="bi bi-person-bounding-box" aria-hidden="true"></i>
                Profile Photo
              </div>
              <span class="badge rounded-pill">Optional</span>
            </div>
            <div class="registration-photo-grid">
              <div class="registration-photo-card registration-photo-card-member">
                <div class="registration-photo-preview registration-photo-preview-profile">
                  <img
                    id="memberProfilePhotoPreview"
                    alt="Selected household member profile photo"
                    hidden
                  >
                  <div class="registration-photo-placeholder" id="memberProfilePhotoPlaceholder">
                    <i class="bi bi-person-fill" aria-hidden="true"></i>
                    <span class="visually-hidden">No photo</span>
                  </div>
                </div>
                <div class="registration-photo-copy">
                  <div class="registration-photo-heading">
                    Household Member
                  </div>
                  <div class="registration-photo-status text-muted" id="memberProfilePhotoStatus" role="status" aria-live="polite">
                    No photo yet
                  </div>
                  <input
                    type="file"
                    class="visually-hidden registration-photo-input"
                    id="memberProfilePhotoInput"
                    accept="image/*"
                    capture="environment"
                  >
                  <div class="registration-photo-actions">
                    <button type="button" class="btn btn-primary btn-sm registration-photo-capture-btn" id="memberProfilePhotoCaptureBtn">
                      <i class="bi bi-camera-fill" aria-hidden="true"></i>
                      <span id="memberProfilePhotoTriggerText">Open Camera</span>
                    </button>
                    <button type="button" class="btn btn-outline-danger btn-sm registration-photo-remove-btn" id="memberProfilePhotoRemoveBtn" aria-label="Remove member profile photo" title="Remove photo" hidden>
                      <i class="bi bi-trash3" aria-hidden="true"></i>
                      <span class="visually-hidden">Remove photo</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <div class="member-info-group">
            <div class="member-info-group-title">Identity</div>
            <div class="row g-3">
              <div class="col-xl-3 col-md-6"><label class="form-label required" for="first_name">First Name</label><input type="text" class="form-control" id="first_name" required></div>
              <div class="col-xl-3 col-md-6"><label class="form-label" for="middle_name">Middle Name</label><input type="text" class="form-control" id="middle_name"></div>
              <div class="col-xl-3 col-md-6"><label class="form-label required" for="last_name">Last Name</label><input type="text" class="form-control" id="last_name" required></div>
              <div class="col-xl-3 col-md-6">
                <label class="form-label" for="extension_name">Extension Name</label>
                <input type="text" class="form-control" id="extension_name" name="extension_name" list="member_extension_name_options" placeholder="None">
                <datalist id="member_extension_name_options">
                  <option value="None"></option>
                  <option value="Jr."></option>
                  <option value="Sr."></option>
                  <option value="II"></option>
                  <option value="III"></option>
                  <option value="IV"></option>
                  <option value="V"></option>
                </datalist>
              </div>
            </div>
          </div>

          <div class="member-info-group">
            <div class="member-info-group-title">Profile Details</div>
            <div class="row g-3">
              <div class="col-lg-3 col-md-6"><label class="form-label required" for="birthday">Birthday</label><input type="date" class="form-control" id="birthday" required></div>
              <div class="col-lg-2 col-md-4"><label class="form-label" for="age">Age</label><input type="number" class="form-control" id="age" readonly></div>
              <div class="col-lg-2 col-md-4">
                <label class="form-label required" for="sex">Sex/Gender</label>
                <input type="text" class="form-control" id="sex" name="sex" list="member_sex_options" placeholder="Select" required>
                <datalist id="member_sex_options">
                  <option value="Male"></option>
                  <option value="Female"></option>
                  <option value="Other"></option>
                </datalist>
              </div>
              <div class="col-lg-2 col-md-4">
                <label class="form-label required" for="civil_status">Civil Status</label>
                <input type="text" class="form-control" id="civil_status" name="civil_status" list="member_civil_status_options" placeholder="Select" required>
                <datalist id="member_civil_status_options">
                  <option value="Single"></option>
                  <option value="Married"></option>
                  <option value="Widowed"></option>
                  <option value="Separated"></option>
                </datalist>
              </div>
              <div class="col-lg-3 col-md-12">
                <label class="form-label required" for="relation_to_head">Relationship to Head</label>
                <input type="text" class="form-control" id="relation_to_head" name="relation_to_head" list="member_relation_to_head_options" placeholder="Select" required>
                <datalist id="member_relation_to_head_options">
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
              <div class="col-lg-3 col-md-6">
                <label class="form-label" for="citizenship">Nationality/Citizenship</label>
                <input type="text" class="form-control" id="citizenship" name="citizenship" value="Filipino" data-picker="none">
              </div>
              <div class="col-lg-3 col-md-6">
                <label class="form-label" for="religion">Religion</label>
                <input type="text" class="form-control" id="religion" name="religion" list="member_religion_options" placeholder="Select">
                <datalist id="member_religion_options">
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
              <div class="col-lg-2 col-md-4">
                <label class="form-label" for="blood_type">Blood Type</label>
                <input type="text" class="form-control" id="blood_type" name="blood_type" list="member_blood_type_options" placeholder="Select">
                <datalist id="member_blood_type_options">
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
              <div class="col-lg-2 col-md-4"><label class="form-label" for="height">Height (cm)</label><input type="number" class="form-control positive-num" id="height" min="0" step="any" placeholder="cm"></div>
              <div class="col-lg-2 col-md-4"><label class="form-label" for="weight">Weight (kg)</label><input type="number" class="form-control positive-num" id="weight" min="0" step="any" placeholder="kg"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- B. Contact & Location -->
      <div class="card section-card mb-4">
        <div class="card-header section-header">B. Contact &amp; Location</div>
        <div class="card-body">
          <div class="row g-3">
            <div class="col-md-4">
              <label class="form-label required" for="contact">Contact Number</label>
              <div class="input-group">
                <span class="input-group-text" style="border-radius:12px 0 0 12px;background:#eef2f7;font-weight:600;font-size:0.85rem;">+63</span>
                <input type="tel" class="form-control" id="contact" data-mask="999-999-9999" placeholder="9XX-XXX-XXXX" inputmode="numeric" maxlength="12" required style="border-radius:0 12px 12px 0;">
              </div>
            </div>
            <div class="col-md-4"><label class="form-label required" for="address">Complete Address</label><input type="text" class="form-control" id="address" required></div>
            <div class="col-md-4">
              <label class="form-label required" for="zone">Zone</label>
              <input type="text" class="form-control" id="zone" name="zone" list="member_zone_options" placeholder="Select" required>
              <datalist id="member_zone_options">
                <option value="Zone 1"></option>
                <option value="Zone 2"></option>
                <option value="Zone 3"></option>
                <option value="Zone 4"></option>
                <option value="Zone 5"></option>
                <option value="Zone 6"></option>
                <option value="Zone 7"></option>
              </datalist>
            </div>
            <div class="col-md-4"><label class="form-label" for="barangay">Barangay</label><input type="text" class="form-control" id="barangay"></div>
            <div class="col-md-4"><label class="form-label" for="city">City/Municipality</label><input type="text" class="form-control" id="city"></div>
            <div class="col-md-4"><label class="form-label" for="province">Province</label><input type="text" class="form-control" id="province"></div>
          </div>
        </div>
      </div>

      <!-- C. Education -->
      <div class="card section-card mb-4">
        <div class="card-header section-header">C. Education</div>
        <div class="card-body">
          <div class="row g-3">
            <div class="col-md-4">
              <label class="form-label required" for="education">Educational Attainment</label>
              <input type="text" class="form-control" name="education" id="education" list="member_education_options" placeholder="Select" required>
              <datalist id="member_education_options">
                <option value="No Formal Education"></option>
                <option value="Elementary"></option>
                <option value="Junior High School"></option>
                <option value="Senior High School"></option>
                <option value="Vocational/Technical"></option>
                <option value="College"></option>
                <option value="Postgraduate"></option>
              </datalist>
            </div>
            <div class="col-md-4 member-education-subfield"><label class="form-label" for="degree">Degree/Course</label><input type="text" class="form-control" id="degree"></div>
            <div class="col-md-4 member-education-subfield"><label class="form-label" for="school_name">School Name</label><input type="text" class="form-control" id="school_name"></div>
            <div class="col-md-3 member-education-subfield">
              <label class="form-label" for="school_type">School Type</label>
              <input type="text" class="form-control" id="school_type" name="school_type" list="member_school_type_options" value="Public" placeholder="Select">
              <datalist id="member_school_type_options">
                <option value="Public"></option>
                <option value="Private"></option>
                <option value="N/A"></option>
              </datalist>
            </div>
            <div class="col-md-3 member-education-subfield">
              <label class="form-label" for="dropout">Drop Out?</label>
              <input type="text" class="form-control" id="dropout" name="dropout" list="member_dropout_options" value="No" placeholder="Select">
              <datalist id="member_dropout_options">
                <option value="No"></option>
                <option value="Yes"></option>
                <option value="N/A"></option>
              </datalist>
            </div>
            <div class="col-md-3 member-education-subfield">
              <label class="form-label" for="osy">Out of School Youth?</label>
              <input type="text" class="form-control" id="osy" name="osy" list="member_osy_options" value="No" placeholder="Select">
              <datalist id="member_osy_options">
                <option value="No"></option>
                <option value="Yes"></option>
                <option value="N/A"></option>
              </datalist>
            </div>
            <div class="col-md-3 member-education-subfield">
              <label class="form-label" for="currently_studying">Currently Studying?</label>
              <input type="text" class="form-control" id="currently_studying" name="currently_studying" list="member_studying_options" value="No" placeholder="Select">
              <datalist id="member_studying_options">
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
              <label class="form-label required" for="occupation">Occupation</label>
              <input type="text" class="form-control" id="occupation" list="memberOccupationOptions" placeholder="Select or type" required>
              <datalist id="memberOccupationOptions">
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
              <label class="form-label required" for="employment_status">Employment Status</label>
              <input type="text" class="form-control" id="employment_status" list="memberEmploymentStatusOptions" placeholder="Select" required>
              <datalist id="memberEmploymentStatusOptions">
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
              <label class="form-label required" for="work_type">Type of Work</label>
              <input type="text" class="form-control" id="work_type" list="memberWorkTypeOptions" placeholder="Select" required>
              <datalist id="memberWorkTypeOptions">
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
            <div class="col-md-3"><label class="form-label" for="monthly_income">Monthly Income</label><input type="text" class="form-control" id="monthly_income" placeholder="optional"></div>
          </div>
        </div>
      </div>

      <!-- E. Social Welfare -->
      <div class="card section-card mb-4">
        <div class="card-header section-header d-flex justify-content-between align-items-center">E. Social Welfare <span class="badge rounded-pill bg-light text-muted fw-normal">Optional</span></div>
        <div class="card-body">
          <div class="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-5 g-3">
            <div class="col">
              <label class="form-label" for="four_ps">4Ps Member?</label>
              <input type="text" class="form-control" id="four_ps" name="four_ps" list="member_social_yes_no_options" value="No" placeholder="Select">
            </div>
            <div class="col">
              <label class="form-label" for="senior">Senior Citizen?</label>
              <input type="text" class="form-control" id="senior" name="senior" list="member_social_yes_no_options" value="No" placeholder="Select">
            </div>
            <div class="col">
              <label class="form-label" for="solo_parent">Solo Parent?</label>
              <input type="text" class="form-control" id="solo_parent" name="solo_parent" list="member_social_yes_no_options" value="No" placeholder="Select">
            </div>
            <div class="col">
              <label class="form-label" for="pwd">PWD?</label>
              <input type="text" class="form-control" id="pwd" name="pwd" list="member_social_yes_no_options" value="No" placeholder="Select">
            </div>
            <div class="col">
              <label class="form-label" for="ip">Indigenous People (IP)?</label>
              <input type="text" class="form-control" id="ip" name="ip" list="member_social_yes_no_options" value="No" placeholder="Select">
            </div>
          </div>
          <datalist id="member_social_yes_no_options">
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
              <label class="form-label" for="voter">Registered Voter?</label>
              <input type="text" class="form-control" id="voter" name="voter" list="member_social_yes_no_options" value="No" placeholder="Select">
            </div>
            <div class="col-md-6"><label class="form-label" for="precinct">Precinct Number</label><input type="text" class="form-control" id="precinct"></div>
          </div>
        </div>
      </div>

      <!-- G. Government IDs -->
      <div class="card section-card mb-4">
        <div class="card-header section-header d-flex justify-content-between align-items-center">G. Government IDs <span class="badge rounded-pill bg-light text-muted fw-normal">Optional</span></div>
        <div class="card-body">
          <div class="row g-3">
            <div class="col-md-4"><label class="form-label" for="sss">SSS Number</label><input type="text" class="form-control gov-id-mask" id="sss" data-mask="99-9999999-9" placeholder="00-0000000-0" maxlength="12" inputmode="numeric"></div>
            <div class="col-md-4"><label class="form-label" for="philhealth">PhilHealth Number</label><input type="text" class="form-control gov-id-mask" id="philhealth" data-mask="99-999999999-9" placeholder="00-000000000-0" maxlength="14" inputmode="numeric"></div>
            <div class="col-md-4"><label class="form-label" for="gsis">GSIS Number</label><input type="text" class="form-control gov-id-mask" id="gsis" data-mask="99999999999" placeholder="00000000000" maxlength="11" inputmode="numeric"></div>
            <div class="col-md-3"><label class="form-label" for="tin">TIN Number</label><input type="text" class="form-control gov-id-mask" id="tin" data-mask="999-999-999-999" placeholder="000-000-000-000" maxlength="15" inputmode="numeric"></div>
            <div class="col-md-3"><label class="form-label" for="philid">PhilSys National ID</label><input type="text" class="form-control gov-id-mask" id="philid" data-mask="9999-9999-9999-9999" placeholder="0000-0000-0000-0000" maxlength="19" inputmode="numeric"></div>
            <div class="col-md-3"><label class="form-label" for="driver_license">Driver's License</label><input type="text" class="form-control" id="driver_license" placeholder="XXX-XX-XXXXXX" maxlength="14"></div>
            <div class="col-md-3"><label class="form-label" for="passport">Passport Number</label><input type="text" class="form-control" id="passport" placeholder="P1234567A" maxlength="10" style="text-transform:uppercase;"></div>
          </div>
        </div>
      </div>

      <div class="action-bar">
        <div class="d-flex justify-content-end gap-2">
          <button type="button" class="btn btn-outline-primary" id="cancelBtn"><i class="bi bi-arrow-left"></i> <?= $isHouseholdViewMode ? 'Back to Household' : 'Back' ?></button>
          <button type="reset" class="btn btn-secondary" id="clearBtn"><i class="bi bi-x-circle"></i> Clear</button>
          <button type="submit" class="btn btn-primary"><i class="bi bi-save"></i> Save Member</button>
        </div>
      </div>
    </form>
  </div>

  <!-- Duplicate Member Warning Modal -->
  <div class="modal fade" id="duplicateMemberModal" tabindex="-1" aria-labelledby="duplicateMemberModalTitle" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modern-modal text-center p-4">
        <div class="modal-icon mb-3">
          <i class="bi bi-exclamation-circle-fill fs-1 text-warning"></i>
        </div>
        <h5 class="modal-title mb-2 fw-bold" id="duplicateMemberModalTitle">Duplicate Member Detected</h5>
        <p class="text-muted mb-4" id="duplicateMemberModalMessage">A household member with this name already exists in this household.</p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-primary px-4 btn-modern" data-bs-dismiss="modal">OK</button>
        </div>
      </div>
    </div>
  </div>

  <footer class="footer page-footer py-3 text-center mt-4">
    <div class="page-wrap">
      <p class="mb-1 fw-semibold"><?= htmlspecialchars(auth_footer_system_name(), ENT_QUOTES, 'UTF-8') ?></p>
      <p class="mb-0 small">&copy; <span id="year"></span> <?= htmlspecialchars(trim($brandLabel . ($brandCity !== '' ? ', ' . $brandCity : '')), ENT_QUOTES, 'UTF-8') ?></p>
    </div>
  </footer>

  <script src="bootstrap/bootstrap-5.3.8-dist/js/bootstrap.bundle.min.js"></script>
  <script src="assets/js/indexeddb-storage-scripts.js?v=<?= htmlspecialchars($memberIndexedDbVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
  <script src="assets/js/registration-offline-init.js?v=<?= htmlspecialchars($memberOfflineInitVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
  <script src="assets/js/registration-photo-storage.js?v=<?= htmlspecialchars($memberPhotoStorageVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
  <script src="assets/js/photo-capture.js?v=<?= htmlspecialchars($memberPhotoCaptureVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
  <script src="assets/js/member-scripts.js?v=<?= htmlspecialchars($memberScriptVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
  <script src="assets/js/picker-bottom-sheet.js?v=<?= htmlspecialchars($memberPickerVersion, ENT_QUOTES, 'UTF-8') ?>"></script>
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
  var contact=document.getElementById('contact');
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



