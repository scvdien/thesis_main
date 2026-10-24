document.getElementById("year").textContent = String(new Date().getFullYear());

document.addEventListener("DOMContentLoaded", async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const LOAD_EDIT_CONTEXT_KEY = "registration_load_edit_context";
  const LOAD_EDIT_CONTEXT_TTL_MS = 2 * 60 * 1000;
  let editHouseholdId = (urlParams.get("edit") || "").trim();

  try {
    const rawContext = window.sessionStorage.getItem(LOAD_EDIT_CONTEXT_KEY);
    window.sessionStorage.removeItem(LOAD_EDIT_CONTEXT_KEY);
    if (!editHouseholdId && rawContext) {
      const context = JSON.parse(rawContext);
      const contextHouseholdId = String(context?.householdId || "").trim();
      const contextYear = Number.parseInt(String(context?.recordYear || ""), 10);
      const contextCreatedAt = Number(context?.createdAt || 0);
      const contextIsFresh = contextCreatedAt > 0 && (Date.now() - contextCreatedAt) <= LOAD_EDIT_CONTEXT_TTL_MS;

      if (contextHouseholdId && contextIsFresh) {
        editHouseholdId = contextHouseholdId;
        urlParams.set("edit", contextHouseholdId);
        urlParams.set("from", "registration");
        if (Number.isInteger(contextYear) && contextYear >= 2000 && contextYear <= 2100) {
          urlParams.set("year", String(contextYear));
        }

        const recoveredUrl = new URL(window.location.href);
        recoveredUrl.search = urlParams.toString();
        window.history.replaceState(null, "", recoveredUrl.toString());
      }
    }
  } catch {
    // Continue with URL-based edit mode when session storage is unavailable.
  }

  const isEditMode = editHouseholdId.length > 0;
  const editReturnSource = (urlParams.get("from") || "").trim().toLowerCase();
  const editReturnId = (urlParams.get("return_id") || editHouseholdId).trim();
  const isValidRecordYear = (year) => Number.isInteger(year) && year >= 2000 && year <= 2100;
  const requestedRecordYear = Number.parseInt((urlParams.get("year") || "").trim(), 10);
  const editYearMatch = editHouseholdId.match(/^HH-(\d{4})-/i);
  const editRecordYear = editYearMatch ? Number.parseInt(editYearMatch[1] || "", 10) : 0;
  const targetRecordYear = isValidRecordYear(editRecordYear)
    ? editRecordYear
    : (isValidRecordYear(requestedRecordYear) ? requestedRecordYear : new Date().getFullYear());
  const MEMBERS_KEY = "household_members";
  const REMOVED_MEMBERS_KEY = "household_removed_members";
  const EDIT_KEY = "household_member_edit_index";
  const HEAD_KEY = "household_head_data";
  const HOUSEHOLD_PHOTO_ID_KEY = "household_registration_photo_id";
  const HEAD_PROFILE_PHOTO_ID_KEY = "household_head_profile_photo_id";
  const MEMBER_FORM_DRAFT_KEY = "household_member_form_draft";
  const PRESERVE_DRAFT_FLAG_KEY = "registration_preserve_draft";
  const DRAFT_OWNER_KEY = "household_registration_draft_owner";
  const LOCAL_OWNER_FIELD = "local_owner_user_id";
  const REGISTRATION_RECORDS_KEY = "household_registration_records";
  const SYNC_QUEUE_KEY = "household_registration_sync_queue";
  const DUPLICATE_INDEX_CACHE_KEY = "household_registration_duplicate_index";
  const HOUSEHOLD_YEARS_CACHE_KEY = "household_registration_years_cache";
  const LAST_SYNC_KEY = "household_registration_last_sync_at";
  const LAST_SYNC_ERROR_KEY = "household_registration_last_sync_error";
  const PRESENCE_ENDPOINT = "auth-presence.php";
  const CONNECTIVITY_PROBE_TTL_MS = 15000;
  const CONNECTIVITY_PROBE_TIMEOUT_MS = 5000;
  const LOCALHOST_NAMES = new Set(["localhost", "127.0.0.1", "::1"]);
  const isLocalhostOrigin = LOCALHOST_NAMES.has(window.location.hostname);
  const CONNECTIVITY_REFRESH_INTERVAL_MS = isLocalhostOrigin ? 3000 : 8000;
  const localStorage = window.createIndexedStorageProxy
    ? window.createIndexedStorageProxy([
        MEMBERS_KEY,
        REMOVED_MEMBERS_KEY,
        EDIT_KEY,
        HEAD_KEY,
        HOUSEHOLD_PHOTO_ID_KEY,
        HEAD_PROFILE_PHOTO_ID_KEY,
        MEMBER_FORM_DRAFT_KEY,
        REGISTRATION_RECORDS_KEY,
        SYNC_QUEUE_KEY,
        DUPLICATE_INDEX_CACHE_KEY,
        HOUSEHOLD_YEARS_CACHE_KEY,
        LAST_SYNC_KEY,
        LAST_SYNC_ERROR_KEY
      ])
    : window.localStorage;
  const SYNC_ENDPOINT = "registration-sync.php";
  const DUPLICATE_INDEX_PAGE_SIZE = 250;
  const DUPLICATE_INDEX_CACHE_TTL_MS = 5 * 60 * 1000;
  const HOUSEHOLD_OFFLINE_PAGE_SIZE = 100;
  const HOUSEHOLD_OFFLINE_CACHE_TTL_MS = 5 * 60 * 1000;
  const USERS_API_ENDPOINT = "users-api.php";
  const USERNAME_RULE = /^[A-Za-z0-9._-]{3,80}$/;
  const CREDENTIAL_PASSWORD_RULE = /^(?=.*[^A-Za-z0-9]).{8,}$/;
  let csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute("content") || "";
  let requiresCredentialUpdate = String(document.body.dataset.requiresCredentialUpdate || "").toLowerCase() === "true";
  let currentSessionUsername = String(document.body.dataset.currentUsername || "").trim();
  let currentSessionFullName = String(document.body.dataset.currentFullName || "").trim();
  let serverReachable = window.navigator.onLine === false ? false : null;

  const isOfflineSessionActive = () => {
    try {
      return window.sessionStorage.getItem("cabarian_offline_session_active") === "true";
    } catch {
      return false;
    }
  };

  const isAppOnline = () => {
    if (window.navigator.onLine === false) return false;
    if (isOfflineSessionActive()) return false;
    if (serverReachable === false) return false;
    if (isLocalhostOrigin) {
      return true;
    }
    return true;
  };

  const isEffectivelyOffline = () => {
    if (window.navigator.onLine === false) return true;
    if (isOfflineSessionActive()) return true;
    if (!isAppOnline()) return true;
    return false;
  };

  const updateOfflineUIState = () => {
    const credentialsBtn = document.getElementById("openStaffAccountSettingsBtn");
    const offline = isEffectivelyOffline();
    if (credentialsBtn) {
      credentialsBtn.classList.toggle("d-none", offline);
      if (offline) {
        credentialsBtn.setAttribute("hidden", "hidden");
        credentialsBtn.style.display = "none";
      } else {
        credentialsBtn.removeAttribute("hidden");
        credentialsBtn.style.removeProperty("display");
      }
    }
    document.documentElement.classList.toggle("is-offline-mode", offline);
  };
  const getEffectiveUserId = () => {
    const pageUserId = String(document.body.dataset.currentUserId || "").trim();
    if (pageUserId && pageUserId !== "0") return pageUserId;
    const access = window.CabarianOfflineAccess?.read?.();
    return String(access?.userId || "").trim();
  };

  const getOfflineStaffAuth = () => {
    const access = window.CabarianOfflineAccess?.read?.();
    return access && access.username && access.reauthToken ? access : null;
  };

  const AUTO_REAUTH_ENDPOINT = "auto-reauth-api.php";
  let reauthInProgress = false;

  const autoReauthenticateOnline = async () => {
    if (reauthInProgress) return false;
    const offlineAuth = getOfflineStaffAuth();
    const pendingPass = sessionStorage.getItem("cabarian_offline_reauth_pass") || "";
    const pendingUser = sessionStorage.getItem("cabarian_offline_reauth_user") || "";
    const username = String(offlineAuth?.username || pendingUser || "").trim();
    const reauthToken = String(offlineAuth?.reauthToken || "").trim();

    if (!username || (!reauthToken && !pendingPass)) return false;

    reauthInProgress = true;
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 10000);
      try {
        let response = null;
        let payload = null;

        if (reauthToken) {
          try {
            response = await fetch(AUTO_REAUTH_ENDPOINT, {
              method: "POST",
              credentials: "same-origin",
              cache: "no-store",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                username,
                reauth_token: reauthToken
              }),
              signal: controller.signal
            });
            payload = await response.json();
          } catch {
            response = null;
            payload = null;
          }
        }

        if ((!response || !response.ok) && pendingPass) {
          try {
            response = await fetch(AUTO_REAUTH_ENDPOINT, {
              method: "POST",
              credentials: "same-origin",
              cache: "no-store",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                username,
                password: pendingPass
              }),
              signal: controller.signal
            });
            payload = await response.json();
          } catch {
            response = null;
            payload = null;
          }
        }

        if (response && response.ok && payload && payload.success === true) {
          if (payload.csrf_token) {
            csrfToken = String(payload.csrf_token).trim();
          }
          if (payload.reauth_token) {
            try {
              const raw = localStorage.getItem("cabarian_offline_staff_auth");
              const data = raw ? JSON.parse(raw) : {};
              data.username = username.toLowerCase();
              data.reauthToken = payload.reauth_token;
              data.savedAt = Date.now();
              localStorage.setItem("cabarian_offline_staff_auth", JSON.stringify(data));
              localStorage.setItem("cabarian_authenticated_staff", JSON.stringify({
                username: username.toLowerCase(),
                role: payload.user?.role || "staff",
                userId: payload.user?.id || "",
                reauthToken: payload.reauth_token,
                savedAt: Date.now()
              }));
            } catch {}
          }
          try {
            sessionStorage.removeItem("cabarian_offline_reauth_pass");
            sessionStorage.removeItem("cabarian_offline_session_active");
          } catch {}
          return true;
        }

        if (response && (response.status === 401 || response.status === 403) && !pendingPass) {
          window.CabarianOfflineAccess?.clear?.();
        }
        return false;
      } finally {
        window.clearTimeout(timeoutId);
      }
    } catch {
      return false;
    } finally {
      reauthInProgress = false;
    }
  };

  updateOfflineUIState();

  const currentDraftOwner = getEffectiveUserId();
  const contentTitle = document.querySelector(".content-title");
  const contentSubtitle = document.querySelector(".content-subtitle:not(.content-subtitle-mobile)");
  const contentSubtitleMobile = document.querySelector(".content-subtitle-mobile");
  const syncCenterCard = document.getElementById("syncCenterCard");
  const saveBtn = document.getElementById("saveBtn");
  const addMemberBtn = document.getElementById("addMemberBtn");
  const membersContainer = document.getElementById("membersContainer");
  const memberCount = document.getElementById("memberCount");
  const sidebarMembersList = document.getElementById("sidebarMembersList");
  const sidebarMemberCount = document.getElementById("sidebarMemberCount");
  const memberModalEl = document.getElementById("memberModal");
  const memberModalBody = document.getElementById("memberModalBody");
  const previewModalEl = document.getElementById("previewModal");
  const previewBody = document.getElementById("previewBody");
  const censusForm = document.getElementById("censusForm");
  const previewBtn = document.getElementById("previewBtn");
  const clearBtn = document.getElementById("clearBtn");
  const birthdayInput = document.getElementById("birthday");
  const ageInput = document.getElementById("age");
  const sexInput = document.getElementById("sex");
  const pregnantWrap = document.getElementById("pregnantWrap");
  const pregnantRadios = Array.from(document.querySelectorAll('input[name="pregnant"]'));
  const headEducationSelect = document.getElementById("head_education") || (censusForm ? censusForm.querySelector('[name="education"]') : null);
  const headEducationSubfields = Array.from(document.querySelectorAll(".head-education-subfield"));
  const householdPhotoInput = document.getElementById("householdPhotoInput");
  const householdPhotoCaptureBtn = document.getElementById("householdPhotoCaptureBtn");
  const householdPhotoPreview = document.getElementById("householdPhotoPreview");
  const householdPhotoPlaceholder = document.getElementById("householdPhotoPlaceholder");
  const householdPhotoRemoveBtn = document.getElementById("householdPhotoRemoveBtn");
  const householdPhotoTriggerText = document.getElementById("householdPhotoTriggerText");
  const householdPhotoStatus = document.getElementById("householdPhotoStatus");
  const headProfilePhotoInput = document.getElementById("headProfilePhotoInput");
  const headProfilePhotoCaptureBtn = document.getElementById("headProfilePhotoCaptureBtn");
  const headProfilePhotoPreview = document.getElementById("headProfilePhotoPreview");
  const headProfilePhotoPlaceholder = document.getElementById("headProfilePhotoPlaceholder");
  const headProfilePhotoRemoveBtn = document.getElementById("headProfilePhotoRemoveBtn");
  const headProfilePhotoTriggerText = document.getElementById("headProfilePhotoTriggerText");
  const headProfilePhotoStatus = document.getElementById("headProfilePhotoStatus");
  const numMembersInput = document.querySelector('input[name="num_members"]');
  const numChildrenInput = document.querySelector('input[name="num_children"]');
  const memberModal = memberModalEl ? new bootstrap.Modal(memberModalEl) : null;
  const addMemberBlockedEl = document.getElementById("addMemberBlockedModal");
  const addMemberBlockedModal = addMemberBlockedEl ? new bootstrap.Modal(addMemberBlockedEl) : null;
  const memberRequiredModalEl = document.getElementById("memberRequiredModal");
  const memberRequiredModal = memberRequiredModalEl ? new bootstrap.Modal(memberRequiredModalEl) : null;
  const logoutLinks = document.querySelectorAll('a[href="logout.php"]');
  const sidebarToggle = document.getElementById("sidebarToggle");
  const sidebarOverlay = document.getElementById("sidebarOverlay");
  const sidebar = document.getElementById("sidebar");
  const sidebarDrawerMedia = window.matchMedia("(max-width: 991.98px)");
  let sidebarReturnFocus = null;
  const logoutModalEl = document.getElementById("logoutModal");
  const logoutModal = logoutModalEl ? new bootstrap.Modal(logoutModalEl) : null;
  const logoutConfirm = document.getElementById("logoutConfirm");
  const openStaffAccountSettingsBtn = document.getElementById("openStaffAccountSettingsBtn");
  updateOfflineUIState();
  const staffCredentialsModalEl = document.getElementById("staffCredentialsModal");
  const staffCredentialsModal = staffCredentialsModalEl
    ? new bootstrap.Modal(staffCredentialsModalEl, { backdrop: "static", keyboard: false })
    : null;
  const staffCredentialsModeBadge = document.getElementById("staffCredentialsModeBadge");
  const staffCredentialsModalTitle = document.getElementById("staffCredentialsModalTitle");
  const staffCredentialsModalDescription = document.getElementById("staffCredentialsModalDescription");
  const staffCredentialsCurrentUsername = document.getElementById("staffCredentialsCurrentUsername");
  const staffCredentialsCurrentPassword = document.getElementById("staffCredentialsCurrentPassword");
  const staffCredentialsNewUsername = document.getElementById("staffCredentialsNewUsername");
  const staffCredentialsNewPassword = document.getElementById("staffCredentialsNewPassword");
  const staffCredentialsConfirmPassword = document.getElementById("staffCredentialsConfirmPassword");
  const staffCredentialsNotice = document.getElementById("staffCredentialsNotice");
  const staffCredentialsCancelBtn = document.getElementById("staffCredentialsCancelBtn");
  const staffCredentialsLogoutBtn = document.getElementById("staffCredentialsLogoutBtn");
  const staffCredentialsSaveBtn = document.getElementById("staffCredentialsSaveBtn");
  const staffTabProfileBtn = document.getElementById("staffTabProfileBtn");
  const staffTabSecurityBtn = document.getElementById("staffTabSecurityBtn");
  const staffProfileInfoPane = document.getElementById("staffProfileInfoPane");
  const staffProfileSecurityPane = document.getElementById("staffProfileSecurityPane");
  const clearModalEl = document.getElementById("clearModal");
  const clearModal = clearModalEl ? new bootstrap.Modal(clearModalEl) : null;
  const clearConfirm = document.getElementById("clearConfirm");
  const saveModalEl = document.getElementById("saveModal");
  const saveModal = saveModalEl ? new bootstrap.Modal(saveModalEl) : null;
  const saveModalTitle = saveModalEl ? saveModalEl.querySelector(".modal-title") : null;
  const saveModalDescription = saveModalEl ? saveModalEl.querySelector("p") : null;
  const saveConfirm = document.getElementById("saveConfirm");
  const savingHouseholdModalEl = document.getElementById("savingHouseholdModal");
  const savingHouseholdModalTitle = document.getElementById("savingHouseholdModalTitle");
  const savingHouseholdModalMessage = document.getElementById("savingHouseholdModalMessage");
  const duplicateHouseholdModalEl = document.getElementById("duplicateHouseholdModal");
  const duplicateHouseholdModal = duplicateHouseholdModalEl ? new bootstrap.Modal(duplicateHouseholdModalEl) : null;
  const duplicateHouseholdModalTitle = document.getElementById("duplicateHouseholdModalTitle");
  const duplicateHouseholdModalMessage = document.getElementById("duplicateHouseholdModalMessage");
  const loadExistingBtn = document.getElementById("loadExistingBtn");
  const cancelEditBtn = document.getElementById("cancelEditBtn");
  const changeHeadBtn = document.getElementById("changeHeadBtn");
  const replaceHeadModalEl = document.getElementById("replaceHeadModal");
  const replaceHeadModal = replaceHeadModalEl ? new bootstrap.Modal(replaceHeadModalEl) : null;
  const replaceHeadCurrentName = document.getElementById("replaceHeadCurrentName");
  const replaceHeadNoMembersAlert = document.getElementById("replaceHeadNoMembersAlert");
  const replaceHeadFormFields = document.getElementById("replaceHeadFormFields");
  const replaceHeadMemberSelect = document.getElementById("replaceHeadMemberSelect");
  const replaceHeadReasonSelect = document.getElementById("replaceHeadReasonSelect");
  const replaceHeadOtherReasonWrap = document.getElementById("replaceHeadOtherReasonWrap");
  const replaceHeadReasonNotes = document.getElementById("replaceHeadReasonNotes");
  const confirmReplaceHeadBtn = document.getElementById("confirmReplaceHeadBtn");
  const dissolveHouseholdBtn = document.getElementById("dissolveHouseholdBtn");
  const replaceHeadToDissolveBtn = document.getElementById("replaceHeadToDissolveBtn");
  const dissolveHouseholdModalEl = document.getElementById("dissolveHouseholdModal");
  const dissolveHouseholdModal = dissolveHouseholdModalEl ? new bootstrap.Modal(dissolveHouseholdModalEl) : null;
  const dissolveHouseholdIdLabel = document.getElementById("dissolveHouseholdIdLabel");
  const dissolveHouseholdHeadLabel = document.getElementById("dissolveHouseholdHeadLabel");
  const dissolveReasonSelect = document.getElementById("dissolveReasonSelect");
  const dissolveOtherReasonWrap = document.getElementById("dissolveOtherReasonWrap");
  const dissolveReasonNotes = document.getElementById("dissolveReasonNotes");
  const dissolveErrorAlert = document.getElementById("dissolveErrorAlert");
  const confirmDissolveHouseholdBtn = document.getElementById("confirmDissolveHouseholdBtn");
  const actionMoreBtn = document.getElementById("actionMoreBtn");
  const moreActionsModalEl = document.getElementById("moreActionsModal");
  const moreActionsModal = moreActionsModalEl ? new bootstrap.Modal(moreActionsModalEl) : null;
  const sheetReplaceHeadBtn = document.getElementById("sheetReplaceHeadBtn");
  const userCanDissolve = document.body.dataset.canDissolve !== '0';
  const userCanReplaceHead = document.body.dataset.canReplaceHead !== '0';
  const sheetPreviewBtn = document.getElementById("sheetPreviewBtn");
  const sheetDissolveBtn = document.getElementById("sheetDissolveBtn");
  const sheetDissolveDivider = document.getElementById("sheetDissolveDivider");
  const backToHouseholdsBtn = document.getElementById("backToHouseholdsBtn");
  const loadHouseholdModalEl = document.getElementById("loadHouseholdModal");
  const loadHouseholdModal = loadHouseholdModalEl ? new bootstrap.Modal(loadHouseholdModalEl) : null;
  const loadHouseholdYear = document.getElementById("loadHouseholdYear");
  const loadHouseholdSearch = document.getElementById("loadHouseholdSearch");
  const loadHouseholdSearchBtn = document.getElementById("loadHouseholdSearchBtn");
  const loadHouseholdStatus = document.getElementById("loadHouseholdStatus");
  const loadHouseholdResults = document.getElementById("loadHouseholdResults");
  const loadHouseholdEmpty = document.getElementById("loadHouseholdEmpty");
  const loadHouseholdEmptyTitle = document.getElementById("loadHouseholdEmptyTitle");
  const loadHouseholdEmptyText = document.getElementById("loadHouseholdEmptyText");
  const pendingSyncModalEl = document.getElementById("pendingSyncModal");
  const pendingSyncModal = pendingSyncModalEl ? new bootstrap.Modal(pendingSyncModalEl) : null;
  const pendingSyncList = document.getElementById("pendingSyncList");
  const pendingSyncEmpty = document.getElementById("pendingSyncEmpty");
  const pendingSyncTitleCount = document.getElementById("pendingSyncTitleCount");
  const pendingActionModalEl = document.getElementById("pendingActionModal");
  const pendingActionModal = pendingActionModalEl ? new bootstrap.Modal(pendingActionModalEl) : null;
  const pendingActionModalTitle = document.getElementById("pendingActionModalTitle");
  const pendingActionModalMessage = document.getElementById("pendingActionModalMessage");
  const pendingActionConfirm = document.getElementById("pendingActionConfirm");
  const syncToastEl = document.getElementById("syncToast");
  const syncToastTitle = document.getElementById("syncToastTitle");
  const syncToastBody = document.getElementById("syncToastBody");
  const syncToastIcon = document.getElementById("syncToastIcon");
  const currentRole = String(document.body.dataset.role || "").trim().toLowerCase();
  const syncToast = syncToastEl
    ? bootstrap.Toast.getOrCreateInstance(syncToastEl, { autohide: false })
    : null;
  const syncStatusWrap = document.getElementById("syncStatusWrap");
  const syncStatusBadge = document.getElementById("syncStatusBadge");
  const syncStatusText = document.getElementById("syncStatusText");
  const offlinePendingLine = document.getElementById("offlinePendingLine");
  const offlinePendingCount = document.getElementById("offlinePendingCount");
  const editMemberBtn = document.getElementById("editMemberBtn");
  const deleteMemberBtn = document.getElementById("deleteMemberBtn");
  const deleteMemberModalEl = document.getElementById("deleteMemberModal");
  const deleteMemberModal = deleteMemberModalEl ? new bootstrap.Modal(deleteMemberModalEl) : null;
  const deleteMemberModalMessage = document.getElementById("deleteMemberModalMessage");
  const deleteMemberReasonWrap = document.getElementById("deleteMemberReasonWrap");
  const deleteMemberReasonSelect = document.getElementById("deleteMemberReasonSelect");
  const deleteMemberOtherReasonWrap = document.getElementById("deleteMemberOtherReasonWrap");
  const deleteMemberReasonNotes = document.getElementById("deleteMemberReasonNotes");
  const deleteMemberReasonError = document.getElementById("deleteMemberReasonError");
  const deleteMemberConfirm = document.getElementById("deleteMemberConfirm");
  let currentMemberIndex = null;
  let syncInProgress = false;
  let syncSuccessMessage = "";
  let syncSuccessExpiresAt = 0;
  let syncSuccessTimerId = null;
  let syncToastHideTimerId = null;
  let savingHouseholdHideTimerId = null;
  let pendingActionBusy = false;
  let loadHouseholdRequestToken = 0;
  let staffCredentialSaveBusy = false;
  let suppressHeadDraftSave = false;
  const duplicateIndexRefreshPromises = new Map();
  const LOAD_HOUSEHOLD_MIN_QUERY_LENGTH = 2;
  const PHOTO_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const PHOTO_DATA_URL_PATTERN = /^data:image\/(?:jpeg|png|webp);base64,/i;
  const photoStorage = window.registrationPhotoStorage || null;
  const photoCaptureApi = window.HouseholdPhotoCapture || null;
  const householdPhotoPreviewState = { objectUrl: "", token: 0 };
  const headPhotoPreviewState = { objectUrl: "", token: 0 };
  const previewModalPhotoObjectUrls = new Set();
  const sidebarPhotoObjectUrls = new Set();
  const memberModalPhotoObjectUrls = new Set();
  let photoStorageReadyPromise = null;
  let householdPhotoController = null;
  let headProfilePhotoController = null;
  let registrationPhotoCaptureUnavailable = false;

  const normalizePhotoId = (value) => {
    const normalized = String(value || "").trim().toLowerCase();
    return PHOTO_ID_PATTERN.test(normalized) ? normalized : "";
  };

  const createClientRecordId = () => {
    if (typeof window.crypto?.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `record-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
  };

  const readPhotoDraftId = (key) => {
    try {
      const rawValue = String(localStorage.getItem(key) || "").trim();
      const photoId = normalizePhotoId(rawValue);
      if (rawValue && !photoId) {
        const cleanup = localStorage.removeItem(key);
        if (cleanup && typeof cleanup.catch === "function") cleanup.catch(() => {});
      }
      return photoId;
    } catch {
      return "";
    }
  };

  const writePhotoDraftId = async (key, photoId) => {
    const normalizedPhotoId = normalizePhotoId(photoId);
    if (normalizedPhotoId) {
      await localStorage.setItem(key, normalizedPhotoId);
      return normalizedPhotoId;
    }
    await localStorage.removeItem(key);
    return "";
  };

  const ensurePhotoStorageReady = () => {
    if (!photoStorage || typeof photoStorage.ready !== "function") {
      return Promise.reject(new Error("Photo storage is unavailable. Please reload the page."));
    }
    if (!photoStorageReadyPromise) {
      photoStorageReadyPromise = Promise.resolve(photoStorage.ready()).catch((error) => {
        photoStorageReadyPromise = null;
        throw error;
      });
    }
    return photoStorageReadyPromise;
  };

  const revokePhotoObjectUrl = (value) => {
    const objectUrl = String(value || "").trim();
    if (!objectUrl || typeof window.URL?.revokeObjectURL !== "function") return;
    window.URL.revokeObjectURL(objectUrl);
  };

  const revokePhotoObjectUrlSet = (objectUrls) => {
    objectUrls.forEach((objectUrl) => revokePhotoObjectUrl(objectUrl));
    objectUrls.clear();
  };

  const readPhotoBlobDimensions = (blob) => new Promise((resolve) => {
    if (typeof Blob === "undefined" || !(blob instanceof Blob) || typeof window.URL?.createObjectURL !== "function") {
      resolve({ width: null, height: null });
      return;
    }
    const objectUrl = window.URL.createObjectURL(blob);
    const image = new Image();
    const finish = (dimensions) => {
      revokePhotoObjectUrl(objectUrl);
      resolve(dimensions);
    };
    image.addEventListener("load", () => finish({
      width: Number(image.naturalWidth || 0) || null,
      height: Number(image.naturalHeight || 0) || null
    }), { once: true });
    image.addEventListener("error", () => finish({ width: null, height: null }), { once: true });
    image.src = objectUrl;
  });

  const replaceControllerPhotoPreview = async (controller, previewState, source = null) => {
    const nextSource = String(source?.src || "").trim();
    const nextObjectUrl = source?.isObjectUrl ? nextSource : "";
    const previousObjectUrl = previewState.objectUrl;
    await controller?.setValue(nextSource);
    previewState.objectUrl = nextObjectUrl;
    if (previousObjectUrl && previousObjectUrl !== nextObjectUrl) {
      revokePhotoObjectUrl(previousObjectUrl);
    }
  };

  const getRecordPhotoReferences = (record) => {
    if (!record || typeof record !== "object") return [];
    const references = [];
    const addReference = (value, subjectType) => {
      const photoId = normalizePhotoId(value);
      if (photoId) references.push({ photoId, subjectType });
    };
    addReference(record.household_photo_id, "household");
    addReference(record.head?.profile_photo_id, "head");
    if (Array.isArray(record.members)) {
      record.members.forEach((member) => addReference(member?.profile_photo_id, "member"));
    }
    return references.filter((reference, index, list) => (
      list.findIndex((candidate) => candidate.photoId === reference.photoId) === index
    ));
  };

  const getCurrentDraftPhotoIds = () => {
    const photoIds = new Set([
      readPhotoDraftId(HOUSEHOLD_PHOTO_ID_KEY),
      readPhotoDraftId(HEAD_PROFILE_PHOTO_ID_KEY)
    ].filter(Boolean));
    try {
      const headDraft = JSON.parse(localStorage.getItem(HEAD_KEY) || "{}");
      const headPhotoId = normalizePhotoId(headDraft?.profile_photo_id);
      if (headPhotoId) photoIds.add(headPhotoId);
    } catch {
      // Ignore malformed legacy draft data.
    }
    try {
      const members = JSON.parse(localStorage.getItem(MEMBERS_KEY) || "[]");
      if (Array.isArray(members)) {
        members.forEach((member) => {
          const memberPhotoId = normalizePhotoId(member?.profile_photo_id);
          if (memberPhotoId) photoIds.add(memberPhotoId);
        });
      }
    } catch {
      // Ignore malformed member draft data.
    }
    try {
      const memberFormDraft = JSON.parse(localStorage.getItem(MEMBER_FORM_DRAFT_KEY) || "null");
      const memberDraftPhotoId = normalizePhotoId(memberFormDraft?.data?.profile_photo_id);
      if (memberDraftPhotoId) photoIds.add(memberDraftPhotoId);
    } catch {
      // Ignore malformed member form draft data.
    }
    return photoIds;
  };

  const getPersistedRecordPhotoIds = () => {
    const photoIds = new Set();
    const records = [...getRegistrationRecords(), ...getSyncQueue()];
    records.forEach((record) => {
      getRecordPhotoReferences(record).forEach(({ photoId }) => photoIds.add(photoId));
    });
    return photoIds;
  };

  const removeLocalPhotoIfUnreferenced = async (photoId) => {
    const normalizedPhotoId = normalizePhotoId(photoId);
    if (!normalizedPhotoId || typeof photoStorage?.remove !== "function") return;
    if (getCurrentDraftPhotoIds().has(normalizedPhotoId)) return;
    if (getPersistedRecordPhotoIds().has(normalizedPhotoId)) return;
    try {
      await ensurePhotoStorageReady();
      await photoStorage.remove(normalizedPhotoId, {
        expectedOwnerUserId: currentDraftOwner
      });
    } catch {
      // Leaving an unreferenced local Blob is safer than interrupting registration.
    }
  };

  const renderStoredPhoto = async ({ photoId, controller, previewState, status, emptyStatus }) => {
    const normalizedPhotoId = normalizePhotoId(photoId);
    const token = ++previewState.token;
    if (!normalizedPhotoId) {
      await replaceControllerPhotoPreview(controller, previewState);
      if (status) {
        status.textContent = emptyStatus;
        status.classList.remove("text-success", "text-danger");
        status.classList.add("text-muted");
      }
      return;
    }

    let source = null;
    try {
      await ensurePhotoStorageReady();
      source = await photoStorage.getPreviewSource(normalizedPhotoId, {
        expectedOwnerUserId: currentDraftOwner
      });
    } catch {
      source = {
        src: `registration-photo.php?id=${encodeURIComponent(normalizedPhotoId)}`,
        isObjectUrl: false
      };
    }

    if (token !== previewState.token) {
      if (source?.isObjectUrl) revokePhotoObjectUrl(source.src);
      return;
    }
    await replaceControllerPhotoPreview(controller, previewState, source);
  };

  const handleCapturedPhotoChange = async ({
    value,
    key,
    subjectType,
    controller,
    previewState
  }) => {
    const nextValue = String(value || "").trim();
    const previousPhotoId = readPhotoDraftId(key);

    if (!nextValue) {
      previewState.token += 1;
      await writePhotoDraftId(key, "");
      await replaceControllerPhotoPreview(controller, previewState);
      await removeLocalPhotoIfUnreferenced(previousPhotoId);
      return;
    }

    if (!PHOTO_DATA_URL_PATTERN.test(nextValue)
      || typeof photoCaptureApi?.dataUrlToBlob !== "function"
      || typeof photoStorage?.createPhotoId !== "function"
      || typeof photoStorage?.put !== "function") {
      throw new Error("Photo storage is unavailable. Please reload the page.");
    }

    await ensurePhotoStorageReady();
    const blob = photoCaptureApi.dataUrlToBlob(nextValue);
    const dimensions = await readPhotoBlobDimensions(blob);
    const photoId = normalizePhotoId(photoStorage.createPhotoId());
    if (!photoId) {
      throw new Error("Unable to create a secure photo reference.");
    }

    await photoStorage.put({
      photoId,
      blob,
      subjectType,
      ownerUserId: currentDraftOwner,
      width: dimensions.width,
      height: dimensions.height,
      mimeType: blob.type
    });

    let source = null;
    try {
      source = await photoStorage.getPreviewSource(photoId, {
        expectedOwnerUserId: currentDraftOwner
      });
      await writePhotoDraftId(key, photoId);
      previewState.token += 1;
      await replaceControllerPhotoPreview(controller, previewState, source);
      await removeLocalPhotoIfUnreferenced(previousPhotoId);
    } catch (error) {
      if (source?.isObjectUrl) revokePhotoObjectUrl(source.src);
      await writePhotoDraftId(key, previousPhotoId);
      try {
        await photoStorage.remove(photoId, {
          expectedOwnerUserId: currentDraftOwner
        });
      } catch {
        // The unreferenced staged Blob can be cleaned up on a later visit.
      }
      throw error;
    }
  };

  const photoCaptureFactory = photoCaptureApi?.create;
  if (typeof photoCaptureFactory === "function") {
    householdPhotoController = photoCaptureFactory({
      fileInput: householdPhotoInput,
      triggerButton: householdPhotoCaptureBtn,
      previewImage: householdPhotoPreview,
      placeholder: householdPhotoPlaceholder,
      removeButton: householdPhotoRemoveBtn,
      triggerText: householdPhotoTriggerText,
      status: householdPhotoStatus,
      initialValue: "",
      maxWidth: 1024,
      maxHeight: 768,
      maxOutputBytes: 350 * 1024,
      quality: 0.8,
      emptyLabel: "Open Camera",
      filledLabel: "Retake",
      onChange: (value) => handleCapturedPhotoChange({
        value,
        key: HOUSEHOLD_PHOTO_ID_KEY,
        subjectType: "household",
        controller: householdPhotoController,
        previewState: householdPhotoPreviewState
      })
    });
    headProfilePhotoController = photoCaptureFactory({
      fileInput: headProfilePhotoInput,
      triggerButton: headProfilePhotoCaptureBtn,
      previewImage: headProfilePhotoPreview,
      placeholder: headProfilePhotoPlaceholder,
      removeButton: headProfilePhotoRemoveBtn,
      triggerText: headProfilePhotoTriggerText,
      status: headProfilePhotoStatus,
      initialValue: "",
      maxWidth: 640,
      maxHeight: 640,
      maxOutputBytes: 180 * 1024,
      quality: 0.8,
      emptyLabel: "Open Camera",
      filledLabel: "Retake",
      onChange: (value) => handleCapturedPhotoChange({
        value,
        key: HEAD_PROFILE_PHOTO_ID_KEY,
        subjectType: "head",
        controller: headProfilePhotoController,
        previewState: headPhotoPreviewState
      })
    });
  }

  const registrationPhotosAreProcessing = () => Boolean(
    householdPhotoController?.isProcessing()
    || headProfilePhotoController?.isProcessing()
  );

  const requireRegistrationPhotosIdle = () => {
    if (!registrationPhotosAreProcessing()) return true;
    showSyncToast("Please wait until the photo finishes processing.", "warning", "Photo Processing");
    return false;
  };

  const markRegistrationPhotoCaptureUnavailable = () => {
    registrationPhotoCaptureUnavailable = true;
    [
      householdPhotoInput,
      householdPhotoCaptureBtn,
      headProfilePhotoInput,
      headProfilePhotoCaptureBtn
    ].forEach((control) => {
      if (control) control.disabled = true;
    });
    [householdPhotoStatus, headProfilePhotoStatus].forEach((status) => {
      if (!status) return;
      status.textContent = "Photo storage is unavailable. Reload the page before adding a photo.";
      status.classList.remove("text-muted", "text-success");
      status.classList.add("text-danger");
    });
  };

  const syncPhotoControllersFromDraft = async () => {
    await Promise.all([
      renderStoredPhoto({
        photoId: readPhotoDraftId(HOUSEHOLD_PHOTO_ID_KEY),
        controller: householdPhotoController,
        previewState: householdPhotoPreviewState,
        status: householdPhotoStatus,
        emptyStatus: "No photo yet"
      }),
      renderStoredPhoto({
        photoId: readPhotoDraftId(HEAD_PROFILE_PHOTO_ID_KEY),
        controller: headProfilePhotoController,
        previewState: headPhotoPreviewState,
        status: headProfilePhotoStatus,
        emptyStatus: "No photo yet"
      })
    ]);
  };

  const resetRegistrationPhotoControllers = async () => {
    householdPhotoPreviewState.token += 1;
    headPhotoPreviewState.token += 1;
    await Promise.all([
      replaceControllerPhotoPreview(householdPhotoController, householdPhotoPreviewState),
      replaceControllerPhotoPreview(headProfilePhotoController, headPhotoPreviewState)
    ]);
    if (registrationPhotoCaptureUnavailable) {
      markRegistrationPhotoCaptureUnavailable();
      return;
    }
    if (householdPhotoStatus) {
      householdPhotoStatus.textContent = "No photo yet";
      householdPhotoStatus.classList.remove("text-success", "text-danger");
      householdPhotoStatus.classList.add("text-muted");
    }
    if (headProfilePhotoStatus) {
      headProfilePhotoStatus.textContent = "No photo yet";
      headProfilePhotoStatus.classList.remove("text-success", "text-danger");
      headProfilePhotoStatus.classList.add("text-muted");
    }
  };

  const buildPhotoAvatarMarkup = ({
    photoId = "",
    className = "",
    alt = "",
    iconClass = "bi-person-fill",
    placeholderClass = ""
  } = {}) => `
    <span class="${escapeHtml(className)}" data-photo-avatar data-photo-id="${escapeHtml(normalizePhotoId(photoId))}">
      <img class="registration-photo-display-image" alt="${escapeHtml(alt)}" hidden>
      <span class="registration-photo-display-placeholder ${escapeHtml(placeholderClass)}" data-photo-placeholder aria-hidden="true">
        <i class="bi ${escapeHtml(iconClass)}"></i>
      </span>
    </span>
  `;

  const hydratePhotoAvatars = async (container, objectUrls) => {
    if (!container) return;
    const avatars = Array.from(container.querySelectorAll("[data-photo-avatar]"));
    await Promise.all(avatars.map(async (avatar) => {
      const photoId = normalizePhotoId(avatar.dataset.photoId);
      const image = avatar.querySelector(".registration-photo-display-image");
      const placeholder = avatar.querySelector("[data-photo-placeholder]");
      if (!photoId || !image) return;

      let source = null;
      try {
        await ensurePhotoStorageReady();
        source = await photoStorage.getPreviewSource(photoId, {
          expectedOwnerUserId: currentDraftOwner
        });
      } catch {
        source = {
          src: `registration-photo.php?id=${encodeURIComponent(photoId)}`,
          isObjectUrl: false
        };
      }

      if (!source?.src || !container.contains(avatar)) {
        if (source?.isObjectUrl) revokePhotoObjectUrl(source.src);
        return;
      }

      if (source.isObjectUrl) objectUrls.add(source.src);
      image.addEventListener("load", () => {
        if (!container.contains(avatar)) return;
        image.hidden = false;
        if (placeholder) placeholder.hidden = true;
      }, { once: true });
      image.addEventListener("error", () => {
        image.hidden = true;
        if (placeholder) placeholder.hidden = false;
        if (source.isObjectUrl) {
          objectUrls.delete(source.src);
          revokePhotoObjectUrl(source.src);
        }
      }, { once: true });
      image.src = source.src;
    }));
  };

  const buildEditModeReturnUrl = () => {
    if (editReturnSource === "household-view") {
      const nextUrl = new URL("household-view.php", window.location.href);
      if (editReturnId) {
        nextUrl.searchParams.set("id", editReturnId);
      }
      if (targetRecordYear) {
        nextUrl.searchParams.set("year", String(targetRecordYear));
      }
      if (currentRole) {
        nextUrl.searchParams.set("role", currentRole);
      }
      return nextUrl.toString();
    }

    const nextUrl = new URL("registration.php", window.location.href);
    nextUrl.searchParams.set("year", String(targetRecordYear));
    return nextUrl.toString();
  };

  const buildMemberFormUrl = () => {
    const nextUrl = new URL("member.php", window.location.href);
    nextUrl.search = "";
    nextUrl.hash = "";
    nextUrl.searchParams.set("year", String(targetRecordYear));

    if (isEditMode && editHouseholdId) {
      nextUrl.searchParams.set("edit", editHouseholdId);
    }
    if (editReturnSource) {
      nextUrl.searchParams.set("from", editReturnSource);
    }
    if (editReturnId) {
      nextUrl.searchParams.set("return_id", editReturnId);
    }
    if (currentRole) {
      nextUrl.searchParams.set("role", currentRole);
    }

    return nextUrl;
  };

  const canDeleteMembersInCurrentFlow = () => true;

  const syncMemberActionButtons = (members = getMembers()) => {
    const canDeleteMembers = canDeleteMembersInCurrentFlow();

    if (editMemberBtn) {
      editMemberBtn.disabled = members.length === 0;
    }

    if (deleteMemberBtn) {
      deleteMemberBtn.classList.toggle("d-none", !canDeleteMembers);
      deleteMemberBtn.disabled = !canDeleteMembers || members.length === 0;
    }
  };

  if (isEditMode) {
    document.title = "Update Household";
    if (contentTitle) contentTitle.textContent = "Update Household";
    if (contentSubtitle) {
      contentSubtitle.textContent = editHouseholdId
        ? `Editing household record: ${editHouseholdId}`
        : "Editing household record";
    }
    if (contentSubtitleMobile) contentSubtitleMobile.textContent = "Edit Mode";
    if (saveBtn) saveBtn.innerHTML = '<i class="bi bi-save"></i> Update Household';
    if (saveModalTitle) saveModalTitle.textContent = "Update Household";
    if (saveModalDescription) saveModalDescription.textContent = "Ready to update this household record?";
    if (saveConfirm) saveConfirm.textContent = "Update";
    if (loadExistingBtn) {
      loadExistingBtn.classList.add("d-none");
    }
    if (cancelEditBtn) {
      cancelEditBtn.classList.remove("d-none");
      const desktopLabel = editReturnSource === "household-view" ? "Back to Household" : "Back to Registration";
      cancelEditBtn.innerHTML = `<i class="bi bi-arrow-left"></i> <span class="cancel-edit-text-desktop d-none d-sm-inline">${desktopLabel}</span><span class="cancel-edit-text-mobile d-inline d-sm-none">Back</span>`;
    }
    if (clearBtn) {
      clearBtn.classList.add("d-none");
    }
    if (changeHeadBtn) {
      changeHeadBtn.classList.toggle("d-none", !userCanReplaceHead);
    }
    if (dissolveHouseholdBtn) {
      dissolveHouseholdBtn.classList.toggle("d-none", !userCanDissolve);
    }
    if (sheetReplaceHeadBtn) {
      sheetReplaceHeadBtn.classList.toggle("d-none", !userCanReplaceHead);
    }
    if (sheetDissolveBtn) {
      sheetDissolveBtn.classList.toggle("d-none", !userCanDissolve);
    }
    if (sheetDissolveDivider) {
      sheetDissolveDivider.classList.remove("d-none");
    }
  } else {
    if (changeHeadBtn) {
      changeHeadBtn.classList.add("d-none");
    }
    if (dissolveHouseholdBtn) {
      dissolveHouseholdBtn.classList.add("d-none");
    }
    if (sheetReplaceHeadBtn) {
      sheetReplaceHeadBtn.classList.add("d-none");
    }
    if (sheetDissolveBtn) {
      sheetDissolveBtn.classList.add("d-none");
    }
    if (sheetDissolveDivider) {
      sheetDissolveDivider.classList.add("d-none");
    }
    if (targetRecordYear !== new Date().getFullYear()) {
      if (contentSubtitle) {
        contentSubtitle.textContent = `Registration year: ${targetRecordYear}`;
      }
      if (contentSubtitleMobile) {
        contentSubtitleMobile.textContent = `Year ${targetRecordYear}`;
      }
    }
  }

  let connectivityProbePromise = null;
  let connectivityProbeController = null;
  let connectivityProbeSequence = 0;
  let lastConnectivityProbeAt = 0;
  let householdOfflineWarmActiveCount = 0;

  const cancelConnectivityProbe = () => {
    connectivityProbeSequence += 1;
    if (connectivityProbeController) {
      try {
        connectivityProbeController.abort();
      } catch {
        // The connectivity probe may already be complete.
      }
    }
    connectivityProbeController = null;
    connectivityProbePromise = null;
  };

  const syncConnectivityState = async ({ force = false } = {}) => {
    const now = Date.now();
    if (window.navigator.onLine === false) {
      cancelConnectivityProbe();
      serverReachable = false;
      lastConnectivityProbeAt = now;
      return false;
    }

    if (isLocalhostOrigin) {
      serverReachable = null;
      lastConnectivityProbeAt = now;
      return isAppOnline();
    }

    if (!force && lastConnectivityProbeAt > 0 && (now - lastConnectivityProbeAt) < CONNECTIVITY_PROBE_TTL_MS) {
      return isAppOnline();
    }
    if (connectivityProbePromise) {
      return connectivityProbePromise;
    }

    const probeSequence = ++connectivityProbeSequence;
    const probeController = typeof AbortController === "function" ? new AbortController() : null;
    connectivityProbeController = probeController;
    const timeoutId = probeController
      ? window.setTimeout(() => probeController.abort(), CONNECTIVITY_PROBE_TIMEOUT_MS)
      : 0;
    const probePromise = (async () => {
      let reachable = false;
      try {
        let response = await fetch(`${PRESENCE_ENDPOINT}?_=${now}`, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          ...(probeController ? { signal: probeController.signal } : {}),
          headers: {
            "X-Requested-With": "XMLHttpRequest"
          }
        });
        let payload = null;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }
        if ([401, 403].includes(response.status) || (payload && payload.authenticated === false)) {
          const restored = await autoReauthenticateOnline();
          if (restored) {
            response = await fetch(`${PRESENCE_ENDPOINT}?_=${Date.now()}`, {
              method: "GET",
              credentials: "same-origin",
              cache: "no-store",
              ...(probeController ? { signal: probeController.signal } : {}),
              headers: {
                "X-Requested-With": "XMLHttpRequest"
              }
            });
            try {
              payload = await response.json();
            } catch {
              payload = null;
            }
          }
        }
        if (payload && payload.csrf_token) {
          csrfToken = String(payload.csrf_token).trim();
        }
        reachable = Boolean(
          response.ok
          && payload
          && payload.success === true
          && String(payload.status || "").trim().toLowerCase() === "online"
        );
      } catch {
        reachable = false;
      } finally {
        if (timeoutId) window.clearTimeout(timeoutId);
      }

      if (probeSequence === connectivityProbeSequence) {
        serverReachable = reachable;
        lastConnectivityProbeAt = Date.now();
        connectivityProbeController = null;
        connectivityProbePromise = null;
      }
      return isAppOnline();
    })();

    connectivityProbePromise = probePromise;
    return probePromise;
  };

  const updateLoadExistingButtonVisibility = () => {
    if (!loadExistingBtn) return;

    loadExistingBtn.classList.remove("d-none");
    loadExistingBtn.setAttribute("aria-hidden", "false");
  };

  const getSidebarFocusableElements = () => {
    if (!sidebar) return [];
    return Array.from(sidebar.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter((element) => element instanceof HTMLElement && element.offsetParent !== null);
  };

  const syncSidebarAccessibility = (open) => {
    if (!sidebar) return;
    if (!sidebarDrawerMedia.matches) {
      sidebar.removeAttribute("inert");
      sidebar.removeAttribute("aria-hidden");
      return;
    }

    sidebar.toggleAttribute("inert", !open);
    sidebar.setAttribute("aria-hidden", String(!open));
  };

  const setSidebarOpen = (open, { restoreFocus = true } = {}) => {
    const shouldOpen = Boolean(open && sidebarDrawerMedia.matches);
    const wasOpen = document.body.classList.contains("sidebar-open");

    if (shouldOpen && !wasOpen) {
      sidebarReturnFocus = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : sidebarToggle;
    }

    if (!shouldOpen && wasOpen && restoreFocus && sidebarDrawerMedia.matches) {
      const focusTarget = sidebarReturnFocus instanceof HTMLElement
        ? sidebarReturnFocus
        : sidebarToggle;
      focusTarget?.focus();
    }

    document.body.classList.toggle("sidebar-open", shouldOpen);
    if (sidebarToggle) {
      sidebarToggle.setAttribute("aria-expanded", String(shouldOpen));
      sidebarToggle.setAttribute("aria-label", shouldOpen ? "Close menu" : "Open menu");
    }
    if (sidebarOverlay) sidebarOverlay.setAttribute("aria-hidden", "true");
    syncSidebarAccessibility(shouldOpen);

    if (shouldOpen) {
      window.requestAnimationFrame(() => {
        const focusTarget = getSidebarFocusableElements()[0];
        focusTarget?.focus();
      });
    } else {
      sidebarReturnFocus = null;
      return;
    }

    void syncConnectivityState({ force: true }).then(() => {
      updateSyncStatus();
      updateLoadExistingButtonVisibility();
      if (isAppOnline()) {
        warmDuplicateIndexForYear(targetRecordYear);
        void warmHouseholdOfflineCache().catch(() => {});
        flushSyncQueue({ showSuccessState: true });
      }
    });
  };

  if (editMemberBtn) {
    editMemberBtn.disabled = true;
  }
  if (deleteMemberBtn) {
    deleteMemberBtn.disabled = true;
  }

  const escapeHtml = (value) => {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  const normalizeZoneLabel = (value) => {
    const raw = String(value || "").trim();
    if (!raw) return "";
    const compact = raw.replace(/\s+/g, " ");
    const namedMatch = compact.match(/^(?:zone|purok)\s*([a-z0-9-]+)$/i);
    if (namedMatch) {
      const suffix = String(namedMatch[1] || "").trim();
      if (!suffix) return "Zone";
      if (/^\d+$/.test(suffix)) {
        return `Zone ${Number.parseInt(suffix, 10)}`;
      }
      return `Zone ${suffix.toUpperCase()}`;
    }
    if (/^\d+$/.test(compact)) {
      return `Zone ${Number.parseInt(compact, 10)}`;
    }
    return compact;
  };

  const parseSyncErrorMessage = (message) => {
    const text = String(message || "").trim();
    if (!text) {
      return { householdId: "", message: "" };
    }
    const match = text.match(/^(HH-\d{4}-\d+)\s*:\s*(.+)$/i);
    if (match) {
      return {
        householdId: String(match[1] || "").trim(),
        message: String(match[2] || "").trim()
      };
    }
    return { householdId: "", message: text };
  };

  const normalizeDuplicateMeta = (value) => {
    if (!value || typeof value !== "object") return null;
    const householdId = String(value.household_id || "").trim();
    if (!householdId) return null;
    const yearValue = String(value.year || value.record_year || "").trim();
    const source = String(value.source || "").trim().toLowerCase();
    return {
      household_id: householdId,
      head_name: String(value.head_name || "").trim(),
      zone: String(value.zone || "").trim(),
      year: yearValue,
      source,
      created_at: String(value.created_at || "").trim(),
      updated_at: String(value.updated_at || "").trim()
    };
  };

  const buildSyncIssue = (issue = null) => {
    if (!issue || typeof issue !== "object") return null;
    const message = String(issue.message || "").trim();
    const code = String(issue.code || "").trim();
    const status = Number(issue.status || 0);
    const duplicate = normalizeDuplicateMeta(issue.duplicate);
    if (!message && !code && !status && !duplicate) {
      return null;
    }
    return {
      message: message || "Unable to sync right now.",
      code,
      status: Number.isFinite(status) ? status : 0,
      duplicate,
      at: new Date().toISOString()
    };
  };

  const setStaffCredentialsNotice = (message, tone = "muted") => {
    if (!staffCredentialsNotice) return;
    const text = String(message || "").trim();
    staffCredentialsNotice.textContent = text;
    staffCredentialsNotice.classList.remove("text-muted", "text-success", "text-danger");
    if (!text) {
      staffCredentialsNotice.hidden = true;
      staffCredentialsNotice.classList.add("text-muted");
      return;
    }
    staffCredentialsNotice.hidden = false;
    if (tone === "success") {
      staffCredentialsNotice.classList.add("text-success");
      return;
    }
    if (tone === "danger") {
      staffCredentialsNotice.classList.add("text-danger");
      return;
    }
    staffCredentialsNotice.classList.add("text-muted");
  };

  const switchStaffProfileTab = (tab = "profile") => {
    const isProfile = tab === "profile";
    if (staffTabProfileBtn) {
      staffTabProfileBtn.classList.toggle("active", isProfile);
    }
    if (staffTabSecurityBtn) {
      staffTabSecurityBtn.classList.toggle("active", !isProfile);
    }
    if (staffProfileInfoPane) {
      staffProfileInfoPane.classList.toggle("d-none", !isProfile);
    }
    if (staffProfileSecurityPane) {
      staffProfileSecurityPane.classList.toggle("d-none", isProfile);
    }
  };

  const setStaffCredentialsMode = (mode = "optional") => {
    const isRequiredMode = mode === "required";

    if (staffCredentialsModeBadge) {
      staffCredentialsModeBadge.textContent = isRequiredMode ? "Required" : "";
      staffCredentialsModeBadge.hidden = !isRequiredMode;
    }
    if (staffCredentialsModalDescription) {
      staffCredentialsModalDescription.textContent = isRequiredMode
        ? "Update your username or password to continue."
        : "Update your username or password.";
    }
    if (staffCredentialsSaveBtn) {
      staffCredentialsSaveBtn.textContent = "Save Changes";
    }

    if (isRequiredMode) {
      switchStaffProfileTab("security");
      if (staffTabProfileBtn) {
        staffTabProfileBtn.classList.add("d-none");
      }
      staffCredentialsCancelBtn?.classList.add("d-none");
      staffCredentialsLogoutBtn?.classList.remove("d-none");
    } else {
      switchStaffProfileTab("profile");
      if (staffTabProfileBtn) {
        staffTabProfileBtn.classList.remove("d-none");
      }
      staffCredentialsCancelBtn?.classList.remove("d-none");
      staffCredentialsLogoutBtn?.classList.add("d-none");
    }
  };

  const resetStaffCredentialFields = () => {
    if (staffCredentialsCurrentUsername) {
      staffCredentialsCurrentUsername.value = currentSessionUsername;
    }
    if (staffCredentialsCurrentPassword) {
      staffCredentialsCurrentPassword.value = "";
    }
    if (staffCredentialsNewUsername) {
      staffCredentialsNewUsername.value = currentSessionUsername;
    }
    if (staffCredentialsNewPassword) {
      staffCredentialsNewPassword.value = "";
    }
    if (staffCredentialsConfirmPassword) {
      staffCredentialsConfirmPassword.value = "";
    }
    setStaffCredentialsNotice("");
  };

  const openStaffCredentialsModal = (mode = "optional") => {
    if (isEffectivelyOffline()) {
      updateOfflineUIState();
      return;
    }
    setStaffCredentialsMode(mode);
    resetStaffCredentialFields();
    staffCredentialsModal?.show();
  };

  const submitStaffCredentialUpdate = async () => {
    const currentUsername = String(staffCredentialsCurrentUsername?.value || "").trim();
    const currentPassword = String(staffCredentialsCurrentPassword?.value || "");
    const newUsername = String(staffCredentialsNewUsername?.value || "").trim();
    const newPassword = String(staffCredentialsNewPassword?.value || "");
    const confirmPassword = String(staffCredentialsConfirmPassword?.value || "");

    if (!currentUsername || !currentPassword || !newUsername || !newPassword || !confirmPassword) {
      throw new Error("Complete all credential fields before saving.");
    }
    if (!USERNAME_RULE.test(newUsername)) {
      throw new Error("New username must be 3-80 characters and use only letters, numbers, dot, underscore, or dash.");
    }
    if (!CREDENTIAL_PASSWORD_RULE.test(newPassword)) {
      throw new Error("New password must be at least 8 characters and include 1 special character.");
    }
    if (newPassword !== confirmPassword) {
      throw new Error("New password and confirmation do not match.");
    }
    if (!csrfToken) {
      throw new Error("Missing CSRF token. Reload the page and sign in again.");
    }

    const response = await fetch(USERS_API_ENDPOINT, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-CSRF-Token": csrfToken
      },
      body: JSON.stringify({
        action: "update_own_credentials",
        current_username: currentUsername,
        current_password: currentPassword,
        new_username: newUsername,
        new_password: newPassword
      })
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch (error) {
      payload = null;
    }

    if (!response.ok || !payload || payload.success !== true) {
      const message = payload && payload.error
        ? String(payload.error)
        : `Unable to update credentials (${response.status}).`;
      throw new Error(message);
    }

    return {
      payload,
      newUsername
    };
  };

  const withSyncIssue = (record, issue = null) => {
    const source = record && typeof record === "object" ? record : {};
    return {
      ...source,
      sync_issue: buildSyncIssue(issue)
    };
  };

  const getSyncIssueFromRecord = (record) => {
    if (!record || typeof record !== "object") return null;
    if (typeof record.sync_issue === "string") {
      const issueFromString = buildSyncIssue({ message: record.sync_issue });
      if (issueFromString) return issueFromString;
    }
    const directIssue = buildSyncIssue(record.sync_issue);
    if (directIssue) return directIssue;
    const legacyMessage = String(record._sync_error || "").trim();
    if (!legacyMessage) return null;
    return buildSyncIssue({
      message: legacyMessage,
      code: String(record._sync_error_code || "").trim(),
      status: Number(record._sync_error_status || 0),
      duplicate: record._sync_duplicate
    });
  };

  const stripClientSyncMeta = (record) => {
    if (!record || typeof record !== "object") return {};
    const cleaned = { ...record };
    delete cleaned.sync_issue;
    delete cleaned._sync_error;
    delete cleaned._sync_error_code;
    delete cleaned._sync_error_status;
    delete cleaned._sync_error_at;
    delete cleaned._sync_duplicate;
    delete cleaned.offline_snapshot;
    delete cleaned[LOCAL_OWNER_FIELD];
    return cleaned;
  };

  const getRecordDisplayName = (record) =>
    String(record?.head_name || "").trim() || "Unnamed household head";

  const clearResolvedLastSyncError = () => {
    const parsed = parseSyncErrorMessage(getLastSyncError());
    if (!parsed.message) return;
    if (!parsed.householdId) {
      if (getSyncQueue().length === 0) {
        setLastSyncError("");
      }
      return;
    }
    const stillQueued = getSyncQueue().some(
      (item) => String(item?.household_id || "").trim() === parsed.householdId
    );
    if (!stillQueued) {
      setLastSyncError("");
    }
  };

  const buildSyncIssueFromError = (error, fallbackMessage = "") => {
    const code = String(error?.code || error?.payload?.code || "").trim().toLowerCase();
    const duplicate = error?.payload?.duplicate && typeof error.payload.duplicate === "object"
      ? error.payload.duplicate
      : null;
    let message = error instanceof Error
      ? String(error.message || "").trim()
      : String(fallbackMessage || "").trim();
    if (code === "duplicate_household") {
      message = "Household already exists in database. Duplicate entries are not allowed.";
    } else if (code === "household_edit_conflict") {
      message = "The server record changed or no longer exists. Delete this pending copy, then load the latest household list online before editing again.";
    }
    return buildSyncIssue({
      message: message || "Unable to sync right now.",
      code,
      status: Number(error?.status || 0),
      duplicate
    });
  };

  const getAgeFromBirthday = (value) => {
    if (!value) return "";
    const birthDate = new Date(value);
    if (Number.isNaN(birthDate.getTime())) return "";
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age -= 1;
    }
    return age >= 0 ? age : "";
  };

  const updateAgeField = () => {
    if (!ageInput) return;
    const age = getAgeFromBirthday(birthdayInput ? birthdayInput.value : "");
    ageInput.value = age === "" ? "" : String(age);
  };

  const serializeHeadData = () => {
    if (!censusForm) return {};
    const data = {};
    const radioNames = new Set();
    const elements = Array.from(censusForm.elements);
    elements.forEach((el) => {
      if (!el.name) return;
      if (el.type === "checkbox") {
        if (!data[el.name]) data[el.name] = [];
        if (el.checked) data[el.name].push(el.value);
        return;
      }
      if (el.type === "radio") {
        radioNames.add(el.name);
        if (el.checked) data[el.name] = el.value;
        return;
      }
      data[el.name] = el.value;
    });
    radioNames.forEach((name) => {
      if (data[name] === undefined) data[name] = "";
    });
    if (Object.prototype.hasOwnProperty.call(data, "zone")) {
      data.zone = normalizeZoneLabel(data.zone);
    }
    if (data.sex !== "Female" && Object.prototype.hasOwnProperty.call(data, "pregnant")) {
      data.pregnant = "";
    }
    if (String(data.education || "").trim().toLowerCase() === "no formal education") {
      data.degree = "";
      data.school_name = "";
      data.school_type = "";
      data.dropout = "No";
      data.osy = "No";
      data.currently_studying = "No";
    }
    return data;
  };

  const updatePregnantVisibility = () => {
    if (!pregnantWrap || !sexInput) return;
    const show = sexInput.value === "Female";
    pregnantWrap.style.display = show ? "" : "none";
    if (!show) {
      pregnantRadios.forEach((radio) => {
        radio.checked = false;
      });
    }
  };

  const updateHeadEducationVisibility = () => {
    const educationSelectEl = headEducationSelect || (censusForm ? censusForm.querySelector('[name="education"]') : null);
    if (!educationSelectEl) return;
    const isNoFormal = String(educationSelectEl.value || "").trim().toLowerCase() === "no formal education";
    const subfields = headEducationSubfields.length > 0 ? headEducationSubfields : Array.from(document.querySelectorAll(".head-education-subfield"));
    subfields.forEach((field) => {
      field.style.display = isNoFormal ? "none" : "";
    });
    if (isNoFormal && censusForm) {
      const degreeInput = censusForm.querySelector('input[name="degree"]');
      const schoolNameInput = censusForm.querySelector('input[name="school_name"]');
      const schoolTypeSelect = censusForm.querySelector('[name="school_type"]');
      const dropoutSelect = censusForm.querySelector('[name="dropout"]');
      const osySelect = censusForm.querySelector('[name="osy"]');
      const studyingSelect = censusForm.querySelector('[name="currently_studying"]');

      if (degreeInput) degreeInput.value = "";
      if (schoolNameInput) schoolNameInput.value = "";
      if (schoolTypeSelect) schoolTypeSelect.value = "";
      if (dropoutSelect) dropoutSelect.value = "No";
      if (osySelect) osySelect.value = "No";
      if (studyingSelect) studyingSelect.value = "No";
    }
  };

  const saveHeadData = () => {
    if (!censusForm) return;
    if (suppressHeadDraftSave) return;
    try {
      localStorage.setItem(HEAD_KEY, JSON.stringify(serializeHeadData()));
    } catch {
      // ignore storage errors
    }
  };

  const loadHeadData = () => {
    if (!censusForm) return;
    let stored = {};
    try {
      stored = JSON.parse(localStorage.getItem(HEAD_KEY) || "{}");
    } catch {
      stored = {};
    }
    const elements = Array.from(censusForm.elements);
    elements.forEach((el) => {
      if (!el.name || stored[el.name] === undefined) return;
      const value = stored[el.name];
      if (!isEditMode && !String(stored.first_name || "").trim() && !String(stored.last_name || "").trim()) {
        if (el.name === "employment_status" && (value === "Employed" || !value)) {
          el.value = "";
          return;
        }
        if (el.name === "work_type" && (value === "Government" || !value)) {
          el.value = "";
          return;
        }
      }
      if (el.type === "checkbox") {
        const list = Array.isArray(value) ? value : [];
        el.checked = list.includes(el.value);
        return;
      }
      if (el.type === "radio") {
        el.checked = value !== "" && el.value === value;
        return;
      }
      if (el.name === "zone") {
        el.value = normalizeZoneLabel(value);
        return;
      }
      if (el.name === "contact") {
        let rawContact = String(value || "").replace(/\D/g, "");
        if (rawContact.startsWith("0")) rawContact = rawContact.substring(1);
        if (rawContact.startsWith("639")) rawContact = rawContact.substring(2);
        if (rawContact.length > 10) rawContact = rawContact.substring(0, 10);
        if (rawContact.length > 0) {
          let formatted = rawContact.substring(0, 3);
          if (rawContact.length > 3) formatted += "-" + rawContact.substring(3, 6);
          if (rawContact.length > 6) formatted += "-" + rawContact.substring(6, 10);
          el.value = formatted;
        } else {
          el.value = "";
        }
        return;
      }
      if (el.classList.contains("gov-id-mask") && el.dataset.mask) {
        const mask = el.dataset.mask;
        const rawDigits = String(value || "").replace(/\D/g, "");
        if (!rawDigits) {
          el.value = "";
          return;
        }
        let out = "", ri = 0;
        for (let i = 0; i < mask.length && ri < rawDigits.length; i++) {
          if (mask[i] === "-") {
            out += "-";
          } else {
            out += rawDigits[ri];
            ri++;
          }
        }
        el.value = out;
        return;
      }
      if (el.tagName === "SELECT" && value !== "" && !Array.from(el.options).some((option) => option.value === String(value))) {
        const legacyOption = document.createElement("option");
        legacyOption.value = String(value);
        legacyOption.textContent = `${String(value)} (Existing)`;
        legacyOption.dataset.legacyValue = "true";
        el.appendChild(legacyOption);
      }
      el.value = value;
    });
    updatePregnantVisibility();
    updateHeadEducationVisibility();
  };

  const consumePreserveDraftFlag = () => {
    try {
      const shouldPreserve = sessionStorage.getItem(PRESERVE_DRAFT_FLAG_KEY) === "1";
      sessionStorage.removeItem(PRESERVE_DRAFT_FLAG_KEY);
      return shouldPreserve;
    } catch {
      return false;
    }
  };

  const readArrayFromStorage = (key) => {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const writeArrayToStorage = (key, value) => {
    try {
      const serializedValue = JSON.stringify(Array.isArray(value) ? value : []);
      localStorage.setItem(key, serializedValue);
      return serializedValue;
    } catch {
      // ignore storage errors
      return "";
    }
  };

  const readObjectFromStorage = (key) => {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "{}");
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  };

  const writeObjectToStorage = (key, value) => {
    try {
      const normalized = value && typeof value === "object" && !Array.isArray(value) ? value : {};
      localStorage.setItem(key, JSON.stringify(normalized));
    } catch {
      // ignore storage errors
    }
  };

  const isCurrentUserLocalRecord = (record) => (
    Boolean(currentDraftOwner)
    && String(record?.[LOCAL_OWNER_FIELD] || "").trim() === currentDraftOwner
  );

  const readCurrentUserArray = (key) => readArrayFromStorage(key).filter(isCurrentUserLocalRecord);

  const writeCurrentUserArray = (key, records) => {
    if (!currentDraftOwner) return "";
    const preservedRecords = readArrayFromStorage(key).filter((record) => !isCurrentUserLocalRecord(record));
    const ownedRecords = (Array.isArray(records) ? records : [])
      .filter((record) => record && typeof record === "object")
      .map((record) => ({
        ...record,
        [LOCAL_OWNER_FIELD]: currentDraftOwner
      }));
    return writeArrayToStorage(key, [...preservedRecords, ...ownedRecords]);
  };

  const getRegistrationRecords = () => readArrayFromStorage(REGISTRATION_RECORDS_KEY);
  const setRegistrationRecords = (records) => {
    const normalized = (Array.isArray(records) ? records : []).filter((record) => record && typeof record === "object");
    return writeArrayToStorage(REGISTRATION_RECORDS_KEY, normalized);
  };
  const getSyncQueue = () => readCurrentUserArray(SYNC_QUEUE_KEY);
  const setSyncQueue = (queue) => writeCurrentUserArray(SYNC_QUEUE_KEY, queue);
  const getCachedHouseholdYears = () => Array.from(new Set(
    readArrayFromStorage(HOUSEHOLD_YEARS_CACHE_KEY)
      .map((item) => Number.parseInt(String(item?.year || ""), 10))
      .filter((year) => isValidRecordYear(year))
  )).sort((left, right) => right - left);
  const setCachedHouseholdYears = (years = []) => {
    const normalizedYears = Array.from(new Set(
      (Array.isArray(years) ? years : [])
        .map((year) => Number.parseInt(String(year || ""), 10))
        .filter((year) => isValidRecordYear(year))
    )).sort((left, right) => right - left);
    writeArrayToStorage(
      HOUSEHOLD_YEARS_CACHE_KEY,
      normalizedYears.map((year) => ({ year }))
    );
  };
  const getQuarantinedLegacyQueueCount = () => readArrayFromStorage(SYNC_QUEUE_KEY).filter(
    (record) => !String(record?.[LOCAL_OWNER_FIELD] || "").trim()
  ).length;

  const getLastSyncedAt = () => {
    try {
      return String(localStorage.getItem(LAST_SYNC_KEY) || "").trim();
    } catch {
      return "";
    }
  };

  const getLastSyncError = () => {
    try {
      return String(localStorage.getItem(LAST_SYNC_ERROR_KEY) || "").trim();
    } catch {
      return "";
    }
  };

  const setLastSyncedAt = (value) => {
    try {
      if (value) {
        localStorage.setItem(LAST_SYNC_KEY, String(value));
        return;
      }
      localStorage.removeItem(LAST_SYNC_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const setLastSyncError = (value) => {
    try {
      if (value) {
        localStorage.setItem(LAST_SYNC_ERROR_KEY, String(value));
        return;
      }
      localStorage.removeItem(LAST_SYNC_ERROR_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const formatSyncDate = (value) => {
    const parsedDate = new Date(value);
    if (Number.isNaN(parsedDate.getTime())) return "";
    return parsedDate.toLocaleString([], {
      month: "short",
      day: "2-digit",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  };

  const getNextHouseholdId = () => {
    const prefix = `HH-${targetRecordYear}-`;
    const allIds = [
      ...getRegistrationRecords().map((item) => String(item?.household_id || "")),
      ...getSyncQueue().map((item) => String(item?.household_id || "")),
      editHouseholdId
    ];
    let maxSequence = 0;
    allIds.forEach((id) => {
      if (!id.startsWith(prefix)) return;
      const numberPart = Number(id.slice(prefix.length));
      if (Number.isFinite(numberPart) && numberPart > maxSequence) {
        maxSequence = numberPart;
      }
    });
    return `${prefix}${String(maxSequence + 1).padStart(3, "0")}`;
  };

  const buildRegistrationRecord = () => {
    const headDraft = serializeHeadData();
    const normalizedZone = normalizeZoneLabel(headDraft.zone);
    const head = {
      ...headDraft,
      zone: normalizedZone,
      profile_photo_id: readPhotoDraftId(HEAD_PROFILE_PHOTO_ID_KEY)
    };
    const members = getMembers().map((member) => {
      const normalizedMember = member && typeof member === "object" ? { ...member } : {};
      [
        "photo",
        "photo_url",
        "photo_data",
        "profile_photo",
        "profile_photo_url",
        "profile_photo_data"
      ].forEach((field) => delete normalizedMember[field]);
      return {
        ...normalizedMember,
        zone: normalizeZoneLabel(normalizedMember.zone || normalizedZone),
        profile_photo_id: normalizePhotoId(normalizedMember.profile_photo_id)
      };
    });
    const records = getRegistrationRecords();
    const existingRecord = isEditMode
      ? records.find((item) => String(item?.household_id || "") === editHouseholdId)
      : null;
    const now = new Date().toISOString();
    const householdId = (isEditMode && editHouseholdId) || existingRecord?.household_id || getNextHouseholdId();
    const headName = [
      head.first_name,
      head.middle_name,
      head.last_name,
      head.extension_name
    ]
      .map((part) => String(part || "").trim())
      .filter(Boolean)
      .join(" ");

    const removedMembers = isEditMode
      ? getRemovedMembers().filter((item) => item && typeof item === "object")
      : [];

    return {
      household_id: householdId,
      client_record_id: String(existingRecord?.client_record_id || "").trim() || createClientRecordId(),
      mode: isEditMode ? "update" : "create",
      source: "registration-module",
      record_year: targetRecordYear,
      photo_schema_version: 1,
      household_photo_id: readPhotoDraftId(HOUSEHOLD_PHOTO_ID_KEY),
      head,
      members,
      removed_members: removedMembers,
      head_name: headName || "Unnamed household head",
      zone: normalizedZone,
      member_count: members.length + 1,
      is_solo_household: isSoloHousehold(),
      created_at: existingRecord?.created_at || now,
      base_version: Number(existingRecord?.base_version || existingRecord?.row_version || 0),
      base_updated_at: String(existingRecord?.base_updated_at || "").trim(),
      updated_at: now
    };
  };

  const normalizeIdentityPart = (value) => String(value || "").trim().toLowerCase().replace(/\s+/g, " ");

  const normalizeIdentityBirthdayPart = (value) => {
    const raw = String(value || "").trim();
    if (!raw) return "";

    const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoMatch) {
      return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    }

    const monthFirstMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
    if (monthFirstMatch) {
      const month = Number.parseInt(monthFirstMatch[1] || "", 10);
      const day = Number.parseInt(monthFirstMatch[2] || "", 10);
      let year = Number.parseInt(monthFirstMatch[3] || "", 10);
      if (Number.isFinite(year) && year >= 0 && year < 100) {
        year += year >= 70 ? 1900 : 2000;
      }
      if (
        Number.isInteger(month)
        && Number.isInteger(day)
        && Number.isInteger(year)
        && month >= 1
        && month <= 12
        && day >= 1
        && day <= 31
        && year >= 1900
        && year <= 2100
      ) {
        return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      }
    }

    const parsedTimestamp = Date.parse(raw);
    if (Number.isFinite(parsedTimestamp)) {
      return new Date(parsedTimestamp).toISOString().slice(0, 10);
    }

    return normalizeIdentityPart(raw);
  };

  const getHouseholdYearFromId = (householdId) => {
    const match = String(householdId || "").trim().match(/^HH-(\d{4})-\d+$/i);
    return match ? String(match[1] || "") : "";
  };

  const getRecordTimestamp = (record) => {
    const parsed = Date.parse(String(record?.updated_at || record?.created_at || ""));
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const buildHeadNameFromRecord = (record) => {
    if (!record || typeof record !== "object") return "";
    const directName = String(record.head_name || "").trim();
    if (directName) return directName;
    const head = record.head && typeof record.head === "object" ? record.head : {};
    return [
      head.first_name,
      head.middle_name,
      head.last_name,
      head.extension_name
    ]
      .map((part) => String(part || "").trim())
      .filter(Boolean)
      .join(" ");
  };

  const buildCachedHouseholdRecord = (source = {}, sourceRecord = null) => {
    const record = sourceRecord && typeof sourceRecord === "object"
      ? sourceRecord
      : (source?.record && typeof source.record === "object" ? source.record : null);
    if (!record || typeof record !== "object") {
      return null;
    }

    return normalizeLookupHouseholdRecord({
      ...record,
      household_id: String(source?.household_id || record.household_id || "").trim(),
      record_year: Number.parseInt(String(source?.record_year || record.record_year || ""), 10),
      rollover_source_household_id: String(source?.rollover_source_household_id || record.rollover_source_household_id || "").trim(),
      head_name: String(source?.head_name || record.head_name || "").trim(),
      zone: String(source?.zone || record.zone || "").trim(),
      member_count: Number.parseInt(String(source?.member_count || record.member_count || ""), 10) || 0,
      source: String(source?.source || record.source || "registration-module").trim() || "registration-module",
      row_version: Number(source?.row_version || record.row_version || 0),
      base_version: Number(source?.row_version || record.base_version || record.row_version || 0),
      created_at: String(source?.created_at || record.created_at || "").trim(),
      updated_at: String(source?.updated_at || record.updated_at || "").trim(),
      base_updated_at: String(source?.updated_at || record.base_updated_at || "").trim()
    });
  };

  const normalizeLookupHouseholdRecord = (record) => {
    if (!record || typeof record !== "object") return null;
    const cleanedRecord = stripClientSyncMeta(record);
    const householdId = String(cleanedRecord.household_id || "").trim();
    if (!householdId) return null;

    const head = cleanedRecord.head && typeof cleanedRecord.head === "object"
      ? { ...cleanedRecord.head }
      : {};
    const recordYearRaw = Number.parseInt(
      String(cleanedRecord.record_year || getHouseholdYearFromId(householdId)),
      10
    );
    const recordYear = isValidRecordYear(recordYearRaw) ? recordYearRaw : 0;
    const zone = normalizeZoneLabel(cleanedRecord.zone || head.zone);
    const members = Array.isArray(cleanedRecord.members)
      ? cleanedRecord.members
        .filter((member) => member && typeof member === "object")
        .map((member) => ({
          ...member,
          zone: normalizeZoneLabel(member.zone || zone)
        }))
      : [];
    const removedMembers = Array.isArray(cleanedRecord.removed_members)
      ? cleanedRecord.removed_members.filter((entry) => entry && typeof entry === "object")
      : [];
    const headName = buildHeadNameFromRecord(cleanedRecord) || "Unnamed household head";
    const memberCount = Math.max(
      Number.parseInt(String(cleanedRecord.member_count || ""), 10) || 0,
      members.length + 1
    );

    return {
      ...cleanedRecord,
      household_id: householdId,
      record_year: recordYear,
      rollover_source_household_id: String(cleanedRecord.rollover_source_household_id || "").trim(),
      source: String(cleanedRecord.source || "registration-module").trim() || "registration-module",
      head_name: headName,
      zone,
      head: {
        ...head,
        zone
      },
      members,
      removed_members: removedMembers,
      member_count: memberCount,
      created_at: String(cleanedRecord.created_at || "").trim(),
      updated_at: String(cleanedRecord.updated_at || cleanedRecord.created_at || "").trim()
    };
  };

  const sortHouseholdLookupRecords = (records = []) => {
    return [...records].sort((left, right) => {
      const timestampDiff = getRecordTimestamp(right) - getRecordTimestamp(left);
      if (timestampDiff !== 0) return timestampDiff;
      return String(right?.household_id || "").localeCompare(String(left?.household_id || ""));
    });
  };

  const getStoredHouseholdRecord = (householdId) => {
    const targetId = String(householdId || "").trim();
    if (!targetId) return null;

    const allRecords = [
      ...readArrayFromStorage(REGISTRATION_RECORDS_KEY),
      ...readArrayFromStorage(SYNC_QUEUE_KEY)
    ];
    const candidates = allRecords
      .filter((item) => String(item?.household_id || "").trim() === targetId)
      .map((item) => normalizeLookupHouseholdRecord(item))
      .filter(Boolean);

    if (!candidates.length) {
      return null;
    }

    return candidates.sort((left, right) => getRecordTimestamp(right) - getRecordTimestamp(left))[0] || null;
  };

  const getOfflineLookupRecords = () => {
    const recordsById = new Map();
    const allRecords = [
      ...readArrayFromStorage(REGISTRATION_RECORDS_KEY),
      ...readArrayFromStorage(SYNC_QUEUE_KEY)
    ];
    allRecords.forEach((item) => {
      const normalized = normalizeLookupHouseholdRecord(item);
      if (normalized && normalized.household_id) {
        recordsById.set(normalized.household_id, {
          ...normalized,
          offline_cached: true,
          pending_sync: Boolean(item?.pending_sync || item?.sync_pending)
        });
      }
    });
    return sortHouseholdLookupRecords(Array.from(recordsById.values()));
  };

  const getOfflineLookupYears = () => Array.from(new Set(
    getOfflineLookupRecords()
      .map((record) => Number(record.record_year || getHouseholdYearFromId(record.household_id)))
      .filter((year) => isValidRecordYear(year))
  )).sort((left, right) => right - left);

  const searchOfflineHouseholds = ({ year, query } = {}) => {
    const safeYear = Number.parseInt(String(year || ''), 10);
    const term = String(query || '').trim().toLowerCase();
    return getOfflineLookupRecords().filter((record) => {
      const recordYear = Number(record.record_year || getHouseholdYearFromId(record.household_id) || 0);
      if (isValidRecordYear(safeYear) && recordYear > 0 && recordYear !== safeYear) return false;
      const head = record.head && typeof record.head === 'object' ? record.head : {};
      const searchable = [
        record.household_id,
        record.head_name,
        record.zone,
        head.address,
        head.first_name,
        head.last_name,
        head.contact_number
      ]
        .map((value) => String(value || '').toLowerCase())
        .join(' ');
      return !term || searchable.includes(term);
    }).slice(0, 15);
  };

  const getHouseholdIdentityCore = (head = {}) => {
    const firstName = normalizeIdentityPart(head.first_name);
    const lastName = normalizeIdentityPart(head.last_name);
    const birthday = normalizeIdentityBirthdayPart(head.birthday);
    if (!firstName || !lastName || !birthday) {
      return "";
    }
    return [firstName, lastName, birthday].join("|");
  };

  const getHouseholdIdentityFull = (head = {}) => {
    const firstName = normalizeIdentityPart(head.first_name);
    const lastName = normalizeIdentityPart(head.last_name);
    const birthday = normalizeIdentityBirthdayPart(head.birthday);
    if (!firstName || !lastName || !birthday) {
      return "";
    }
    const middleName = normalizeIdentityPart(head.middle_name);
    const extensionName = normalizeIdentityPart(head.extension_name);
    return [firstName, middleName, lastName, extensionName, birthday].join("|");
  };

  const uniqueNonEmptyStrings = (values = []) => {
    const seen = new Set();
    return values.filter((value) => {
      const text = String(value || "").trim();
      if (!text || seen.has(text)) {
        return false;
      }
      seen.add(text);
      return true;
    });
  };

  const getHouseholdDuplicateKeys = (record = {}) => {
    if (!record || typeof record !== "object") return [];
    const head = record.head && typeof record.head === "object" ? record.head : {};
    const identityCore = getHouseholdIdentityCore(head);
    const identityFull = getHouseholdIdentityFull(head);
    const headName = normalizeIdentityPart(buildHeadNameFromRecord(record));
    const zone = normalizeIdentityPart(normalizeZoneLabel(record.zone || head.zone));
    const address = normalizeIdentityPart(record.address || head.address);
    const firstName = normalizeIdentityPart(head.first_name);
    const lastName = normalizeIdentityPart(head.last_name);
    const keys = [];

    if (identityCore) {
      keys.push(`identity_core|${identityCore}`);
      if (identityFull && identityFull !== identityCore) {
        keys.push(`identity_full|${identityFull}`);
      }
      if (address) {
        keys.push(`identity_address|${identityCore}|${address}|${zone}`);
      } else if (zone) {
        keys.push(`identity_zone|${identityCore}|${zone}`);
      }
    }

    if (firstName && lastName) {
      if (address) {
        keys.push(`name_address|${firstName}|${lastName}|${address}|${zone}`);
      }
      if (zone) {
        keys.push(`name_zone|${firstName}|${lastName}|${zone}`);
      }
    }

    if (headName && address) {
      keys.push(`head_address|${headName}|${address}|${zone}`);
    }

    if (headName && zone) {
      keys.push(`head_zone|${headName}|${zone}`);
    }

    return uniqueNonEmptyStrings(keys);
  };

  const getHouseholdDuplicateKey = (record = {}) => {
    const keys = getHouseholdDuplicateKeys(record);
    return keys[0] || "";
  };

  const recordsShareDuplicateKey = (leftRecord, rightRecord) => {
    const leftKeys = getHouseholdDuplicateKeys(leftRecord);
    const rightKeys = getHouseholdDuplicateKeys(rightRecord);
    if (leftKeys.length === 0 || rightKeys.length === 0) {
      return false;
    }
    const rightLookup = new Set(rightKeys);
    return leftKeys.some((key) => rightLookup.has(key));
  };

  const findDuplicateHouseholdRecord = (record) => {
    const duplicateKeys = getHouseholdDuplicateKeys(record);
    if (duplicateKeys.length === 0) {
      return null;
    }
    const currentId = String(record?.household_id || "").trim();
    const currentYear = getHouseholdYearFromId(currentId);
    if (!currentYear) {
      return null;
    }
    const records = getRegistrationRecords();
    return records.find((item) => {
      if (!item || typeof item !== "object") return false;
      const itemId = String(item.household_id || "").trim();
      if (itemId && currentId && itemId === currentId) return false;
      const itemYear = getHouseholdYearFromId(itemId);
      if (!itemYear || itemYear !== currentYear) return false;
      return recordsShareDuplicateKey(item, record);
    }) || null;
  };

  const findDuplicatePendingSyncRecord = (record) => {
    const duplicateKeys = getHouseholdDuplicateKeys(record);
    if (duplicateKeys.length === 0) {
      return null;
    }
    const currentId = String(record?.household_id || "").trim();
    const currentYear = getHouseholdYearFromId(currentId);
    if (!currentYear) {
      return null;
    }
    const queue = getSyncQueue();
    return queue.find((item) => {
      if (!item || typeof item !== "object") return false;
      const itemId = String(item.household_id || "").trim();
      if (itemId && currentId && itemId === currentId) return false;
      const itemYear = getHouseholdYearFromId(itemId);
      if (!itemYear || itemYear !== currentYear) return false;
      return recordsShareDuplicateKey(item, record);
    }) || null;
  };

  const normalizeDuplicateIndexItem = (item = {}) => {
    if (!item || typeof item !== "object") return null;
    const householdId = String(item.household_id || "").trim();
    if (!householdId) return null;
    const recordYearRaw = Number.parseInt(String(item.record_year || getHouseholdYearFromId(householdId)), 10);
    const recordYear = isValidRecordYear(recordYearRaw) ? recordYearRaw : 0;
    const duplicateKeys = uniqueNonEmptyStrings(Array.isArray(item.duplicate_keys) ? item.duplicate_keys : []);
    if (duplicateKeys.length === 0) {
      return null;
    }
    return {
      household_id: householdId,
      record_year: recordYear,
      head_name: String(item.head_name || "").trim(),
      zone: normalizeZoneLabel(item.zone || ""),
      created_at: String(item.created_at || "").trim(),
      updated_at: String(item.updated_at || "").trim(),
      duplicate_keys: duplicateKeys
    };
  };

  const normalizeDuplicateIndexCache = (value = {}) => {
    const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    const sourceYears = source.years && typeof source.years === "object" && !Array.isArray(source.years)
      ? source.years
      : {};
    const years = {};

    Object.entries(sourceYears).forEach(([yearKey, entry]) => {
      const normalizedYear = Number.parseInt(String(yearKey || "").trim(), 10);
      if (!isValidRecordYear(normalizedYear)) {
        return;
      }
      const sourceEntry = entry && typeof entry === "object" && !Array.isArray(entry) ? entry : {};
      const items = Array.isArray(sourceEntry.items)
        ? sourceEntry.items.map((item) => normalizeDuplicateIndexItem(item)).filter(Boolean)
        : [];
      years[String(normalizedYear)] = {
        synced_at: String(sourceEntry.synced_at || "").trim(),
        items
      };
    });

    return { years };
  };

  const getDuplicateIndexCache = () => normalizeDuplicateIndexCache(readObjectFromStorage(DUPLICATE_INDEX_CACHE_KEY));
  const setDuplicateIndexCache = (value) => writeObjectToStorage(DUPLICATE_INDEX_CACHE_KEY, normalizeDuplicateIndexCache(value));

  const getDuplicateIndexCacheEntry = (year) => {
    const safeYear = Number.parseInt(String(year || ""), 10);
    if (!isValidRecordYear(safeYear)) {
      return { synced_at: "", items: [] };
    }
    const cache = getDuplicateIndexCache();
    const entry = cache.years[String(safeYear)];
    if (!entry || typeof entry !== "object") {
      return { synced_at: "", items: [] };
    }
    return {
      synced_at: String(entry.synced_at || "").trim(),
      items: Array.isArray(entry.items) ? entry.items : []
    };
  };

  const setDuplicateIndexCacheEntry = (year, items = []) => {
    const safeYear = Number.parseInt(String(year || ""), 10);
    if (!isValidRecordYear(safeYear)) {
      return;
    }
    const cache = getDuplicateIndexCache();
    cache.years[String(safeYear)] = {
      synced_at: new Date().toISOString(),
      items: Array.isArray(items)
        ? items.map((item) => normalizeDuplicateIndexItem(item)).filter(Boolean)
        : []
    };
    setDuplicateIndexCache(cache);
  };

  const upsertDuplicateIndexCacheRecord = (record = {}) => {
    const normalizedRecord = normalizeDuplicateIndexItem(record);
    if (!normalizedRecord) {
      return;
    }
    const existingEntry = getDuplicateIndexCacheEntry(normalizedRecord.record_year);
    const items = Array.isArray(existingEntry.items) ? [...existingEntry.items] : [];
    const index = items.findIndex((item) => String(item?.household_id || "").trim() === normalizedRecord.household_id);
    if (index >= 0) {
      items[index] = normalizedRecord;
    } else {
      items.unshift(normalizedRecord);
    }
    setDuplicateIndexCacheEntry(normalizedRecord.record_year, items);
  };

  const removeDuplicateIndexCacheRecord = (householdId) => {
    const targetId = String(householdId || "").trim();
    if (!targetId) return;
    const cache = getDuplicateIndexCache();
    let changed = false;
    for (const [yearKey, entry] of Object.entries(cache.years || {})) {
      if (Array.isArray(entry?.items)) {
        const nextItems = entry.items.filter(
          (item) => String(item?.household_id || "").trim() !== targetId
        );
        if (nextItems.length !== entry.items.length) {
          entry.items = nextItems;
          changed = true;
        }
      }
    }
    if (changed) {
      setDuplicateIndexCache(cache);
    }
  };

  const getDuplicateIndexKeysFromRecord = (record = {}) => {
    if (record && typeof record === "object" && Array.isArray(record.duplicate_keys)) {
      return uniqueNonEmptyStrings(record.duplicate_keys);
    }
    return getHouseholdDuplicateKeys(record);
  };

  const duplicateIndexItemsShareKey = (leftRecord, rightRecord) => {
    const leftKeys = getDuplicateIndexKeysFromRecord(leftRecord);
    const rightKeys = getDuplicateIndexKeysFromRecord(rightRecord);
    if (leftKeys.length === 0 || rightKeys.length === 0) {
      return false;
    }
    const rightLookup = new Set(rightKeys);
    return leftKeys.some((key) => rightLookup.has(key));
  };

  const findDuplicateCachedHouseholdRecord = (record) => {
    const currentId = String(record?.household_id || "").trim();
    const recordYear = Number.parseInt(String(record?.record_year || getHouseholdYearFromId(currentId)), 10);
    if (!isValidRecordYear(recordYear)) {
      return null;
    }
    const cacheEntry = getDuplicateIndexCacheEntry(recordYear);
    return cacheEntry.items.find((item) => {
      const itemId = String(item?.household_id || "").trim();
      if (itemId && currentId && itemId === currentId) return false;
      return duplicateIndexItemsShareKey(item, record);
    }) || null;
  };

  const fetchDuplicateIndexPage = async ({ year, limit = DUPLICATE_INDEX_PAGE_SIZE, offset = 0 } = {}) => {
    const safeYear = Number.parseInt(String(year || ""), 10);
    if (!isValidRecordYear(safeYear)) {
      return { items: [], count: 0, limit, offset, has_more: false };
    }

    const params = new URLSearchParams({
      action: "list_household_duplicate_index",
      year: String(safeYear),
      limit: String(limit),
      offset: String(offset)
    });

    const response = await fetch(`${SYNC_ENDPOINT}?${params.toString()}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store"
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok || !payload || payload.success !== true) {
      const message = payload && payload.error
        ? String(payload.error)
        : `Unable to load household duplicate index (${response.status}).`;
      throw new Error(message);
    }

    return payload.data && typeof payload.data === "object"
      ? payload.data
      : { items: [], count: 0, limit, offset, has_more: false };
  };

  const refreshDuplicateIndexForYear = async (year, { force = false } = {}) => {
    const safeYear = Number.parseInt(String(year || ""), 10);
    if (!isValidRecordYear(safeYear) || !isAppOnline()) {
      return getDuplicateIndexCacheEntry(safeYear).items;
    }

    const cacheEntry = getDuplicateIndexCacheEntry(safeYear);
    const cachedAt = Date.parse(String(cacheEntry.synced_at || ""));
    if (!force && cacheEntry.synced_at && Number.isFinite(cachedAt) && (Date.now() - cachedAt) < DUPLICATE_INDEX_CACHE_TTL_MS) {
      return cacheEntry.items;
    }

    const cacheKey = String(safeYear);
    if (duplicateIndexRefreshPromises.has(cacheKey)) {
      return duplicateIndexRefreshPromises.get(cacheKey);
    }

    const refreshPromise = (async () => {
      let offset = 0;
      let keepLoading = true;
      const collected = [];

      while (keepLoading) {
        const data = await fetchDuplicateIndexPage({
          year: safeYear,
          limit: DUPLICATE_INDEX_PAGE_SIZE,
          offset
        });
        const pageItems = Array.isArray(data?.items)
          ? data.items.map((item) => normalizeDuplicateIndexItem(item)).filter(Boolean)
          : [];
        collected.push(...pageItems);

        const count = Number.parseInt(String(data?.count || pageItems.length), 10) || pageItems.length;
        keepLoading = Boolean(data?.has_more) && count > 0;
        offset += count;
      }

      setDuplicateIndexCacheEntry(safeYear, collected);
      return getDuplicateIndexCacheEntry(safeYear).items;
    })().finally(() => {
      duplicateIndexRefreshPromises.delete(cacheKey);
    });

    duplicateIndexRefreshPromises.set(cacheKey, refreshPromise);
    return refreshPromise;
  };

  const warmDuplicateIndexForYear = (year, options = {}) => {
    void refreshDuplicateIndexForYear(year, options).catch(() => {});
  };

  const upsertRegistrationRecord = (record) => {
    const normalizedRecord = stripClientSyncMeta(record);
    const records = getRegistrationRecords();
    const targetId = String(normalizedRecord?.household_id || "");
    const index = records.findIndex((item) => String(item?.household_id || "") === targetId);
    if (index >= 0) {
      const mergedRecord = {
        ...records[index],
        ...normalizedRecord
      };
      delete mergedRecord.offline_snapshot;
      records[index] = mergedRecord;
    } else {
      records.unshift(normalizedRecord);
    }
    setRegistrationRecords(records);
  };

  const removeRegistrationRecord = (householdId) => {
    const targetId = String(householdId || "").trim();
    if (!targetId) return;
    const nextRecords = getRegistrationRecords().filter(
      (item) => String(item?.household_id || "").trim() !== targetId
    );
    setRegistrationRecords(nextRecords);
  };

  const upsertSyncRecord = (record) => {
    const queue = getSyncQueue();
    const sourceRecord = record && typeof record === "object" ? record : {};
    const targetId = String(sourceRecord?.household_id || "");
    const normalizedRecord = {
      ...sourceRecord,
      sync_issue: buildSyncIssue(sourceRecord.sync_issue)
    };
    const index = queue.findIndex((item) => String(item?.household_id || "") === targetId);
    if (index >= 0) {
      queue[index] = normalizedRecord;
    } else {
      queue.push(normalizedRecord);
    }
    setSyncQueue(queue);
    return queue.length;
  };

  const removeSyncRecord = (householdId) => {
    const targetId = String(householdId || "").trim();
    if (!targetId) return getSyncQueue().length;
    const nextQueue = getSyncQueue().filter((item) => String(item?.household_id || "") !== targetId);
    setSyncQueue(nextQueue);
    if (nextQueue.length === 0) {
      setLastSyncError("");
    } else {
      clearResolvedLastSyncError();
    }
    return nextQueue.length;
  };

  const cacheSuccessfulSync = (record, payload = {}) => {
    const sourceRecord = record && typeof record === "object" ? record : {};
    const serverRecord = payload?.record && typeof payload.record === "object" ? payload.record : {};
    const serverUpdatedAt = String(payload?.updated_at || "").trim();
    const sourceHouseholdId = String(sourceRecord.household_id || "").trim();
    const syncedHouseholdId = String(payload?.household_id || serverRecord.household_id || sourceHouseholdId).trim();
    const serverRowVersion = Number(payload?.row_version || serverRecord.row_version || 0);
    const syncedRecord = {
      ...sourceRecord,
      ...serverRecord,
      household_id: syncedHouseholdId,
      row_version: serverRowVersion,
      base_version: serverRowVersion,
      updated_at: serverUpdatedAt || String(serverRecord.updated_at || sourceRecord.updated_at || "").trim(),
      base_updated_at: serverUpdatedAt || String(sourceRecord.base_updated_at || "").trim()
    };
    if (sourceHouseholdId && syncedHouseholdId && sourceHouseholdId !== syncedHouseholdId) {
      removeRegistrationRecord(sourceHouseholdId);
    }
    upsertRegistrationRecord(syncedRecord);
    return syncedRecord;
  };

  const clearSyncSuccessState = () => {
    syncSuccessMessage = "";
    syncSuccessExpiresAt = 0;
    if (syncSuccessTimerId) {
      window.clearTimeout(syncSuccessTimerId);
      syncSuccessTimerId = null;
    }
  };

  const showSyncToast = (message, tone = "info", title = "") => {
    if (!syncToastEl || !syncToast) return;

    const safeTone = ["success", "warning", "danger", "info"].includes(tone) ? tone : "info";
    const toneMeta = {
      info: { title: "Sync Update", icon: "bi-info-circle-fill" },
      success: { title: "Sync Complete", icon: "bi-check-circle-fill" },
      warning: { title: "Saved Offline", icon: "bi-cloud-slash-fill" },
      danger: { title: "Sync Issue", icon: "bi-exclamation-octagon-fill" }
    };
    const meta = toneMeta[safeTone];

    syncToastEl.classList.remove("toast-tone-info", "toast-tone-success", "toast-tone-warning", "toast-tone-danger");
    syncToastEl.classList.add(`toast-tone-${safeTone}`);

    if (syncToastTitle) {
      syncToastTitle.textContent = title || meta.title;
    }
    if (syncToastBody) {
      syncToastBody.textContent = String(message || "");
    }
    if (syncToastIcon) {
      syncToastIcon.className = `bi ${meta.icon} me-2`;
    }

    if (syncToastHideTimerId) {
      window.clearTimeout(syncToastHideTimerId);
      syncToastHideTimerId = null;
    }
    syncToast.show();
    syncToastHideTimerId = window.setTimeout(() => {
      syncToast.hide();
      syncToastHideTimerId = null;
    }, 2000);
  };

  const showSavingHouseholdModal = ({ updating = false } = {}) => {
    if (!savingHouseholdModalEl) return;
    if (savingHouseholdHideTimerId) {
      window.clearTimeout(savingHouseholdHideTimerId);
      savingHouseholdHideTimerId = null;
    }
    if (savingHouseholdModalTitle) {
      savingHouseholdModalTitle.textContent = updating ? "Updating Household" : "Saving Household";
    }
    if (savingHouseholdModalMessage) {
      savingHouseholdModalMessage.textContent = updating
        ? "Please wait while we update this household record."
        : "Please wait while we save this household record.";
    }
    savingHouseholdModalEl.hidden = false;
    savingHouseholdModalEl.setAttribute("aria-hidden", "false");
    savingHouseholdModalEl.classList.add("is-visible");
    document.body.classList.add("saving-household-open");
  };

  const hideSavingHouseholdModal = async () => {
    if (!savingHouseholdModalEl) {
      return;
    }
    if (savingHouseholdHideTimerId) {
      window.clearTimeout(savingHouseholdHideTimerId);
      savingHouseholdHideTimerId = null;
    }
    const isVisible = savingHouseholdModalEl.classList.contains("is-visible") || !savingHouseholdModalEl.hidden;
    savingHouseholdModalEl.classList.remove("is-visible");
    savingHouseholdModalEl.setAttribute("aria-hidden", "true");
    document.body.classList.remove("saving-household-open");
    if (!isVisible) {
      savingHouseholdModalEl.hidden = true;
      return;
    }
    await new Promise((resolve) => {
      savingHouseholdHideTimerId = window.setTimeout(() => {
        savingHouseholdModalEl.hidden = true;
        savingHouseholdHideTimerId = null;
        resolve();
      }, 180);
    });
  };

  const showDuplicateHouseholdModal = (duplicate = {}) => {
    const duplicateId = String(duplicate?.household_id || "").trim();
    const duplicateHeadName = String(duplicate?.head_name || "").trim() || "this household";
    const duplicateYear = String(duplicate?.year || "").trim();
    const duplicateSource = String(duplicate?.source || "").trim().toLowerCase();
    const yearText = duplicateYear ? ` for ${duplicateYear}` : "";
    const idText = duplicateId ? ` (${duplicateId})` : "";
    const isPendingDuplicate = duplicateSource === "pending_queue";
    const isMemberDuplicate = duplicateSource === "member_duplicate";
    const titleText = duplicate?.custom_title
      || (isMemberDuplicate ? "Duplicate Member Detected" : (isPendingDuplicate ? "Household Already Pending" : "Household Already Exists"));
    const messageText = duplicate?.custom_message
      || (isPendingDuplicate
        ? (duplicateId
          ? `Household record for ${duplicateHeadName}${idText}${yearText} is already in the pending sync queue. Review the pending item instead of saving a duplicate.`
          : `Household record for ${duplicateHeadName}${yearText} is already in the pending sync queue. Review the pending item instead of saving a duplicate.`)
        : (duplicateId
          ? `Household record for ${duplicateHeadName}${idText}${yearText} already exists. Please check the existing household instead of saving a duplicate.`
          : `Household record for ${duplicateHeadName}${yearText} already exists. Please check the existing household instead of saving a duplicate.`));

    if (!duplicateHouseholdModal || !duplicateHouseholdModalEl) {
      showSyncToast(messageText, "warning", titleText);
      return;
    }

    if (duplicateHouseholdModalTitle) {
      duplicateHouseholdModalTitle.textContent = titleText;
    }
    if (duplicateHouseholdModalMessage) {
      duplicateHouseholdModalMessage.textContent = messageText;
    }
    duplicateHouseholdModal.show();
  };

  const cleanupModalArtifactsIfIdle = () => {
    if (document.querySelector(".modal.show")) {
      return;
    }
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => backdrop.remove());
    document.body.classList.remove("modal-open");
    if (!savingHouseholdModalEl || savingHouseholdModalEl.hidden || !savingHouseholdModalEl.classList.contains("is-visible")) {
      document.body.classList.remove("saving-household-open");
    }
    document.body.style.removeProperty("padding-right");
  };

  duplicateHouseholdModalEl?.addEventListener("hidden.bs.modal", cleanupModalArtifactsIfIdle);

  const isSoloHousehold = (record = null) => {
    if (record && Boolean(record.is_solo_household)) return true;
    const soloCheck = document.getElementById("soloHouseholdCheck");
    return Boolean(soloCheck && soloCheck.checked);
  };

  const ensureMemberRequirementForSave = (memberCount, { closeSaveModal = false, record = null } = {}) => {
    if (Number(memberCount) > 0 || isSoloHousehold(record)) {
      return true;
    }
    if (closeSaveModal) {
      saveModal?.hide();
    }
    if (memberRequiredModal) {
      memberRequiredModal.show();
      return false;
    }
    showSyncToast("Please add at least one household member or check 'Single-Person Household (Living Alone)' before saving.", "warning", "Member Required");
    return false;
  };

  const buildPersonFullName = (member, fallbackIndex = 0) => {
    if (!member || typeof member !== "object") {
      return `Member ${fallbackIndex + 1}`;
    }
    const ext = String(member.extension_name || "").trim();
    const cleanExt = (ext.toLowerCase() === "none") ? "" : ext;
    const fullName = [
      member.first_name,
      member.middle_name,
      member.last_name,
      cleanExt
    ]
      .map((part) => String(part || "").trim())
      .filter(Boolean)
      .join(" ");
    return fullName || `Member ${fallbackIndex + 1}`;
  };

  const normalizeMemberNameToken = (val) => String(val || "").trim().toLowerCase().replace(/\s+/g, " ");

  const isDuplicatePersonName = (a, b) => {
    if (!a || !b) return false;
    const firstA = normalizeMemberNameToken(a.first_name);
    const firstB = normalizeMemberNameToken(b.first_name);
    const lastA = normalizeMemberNameToken(a.last_name);
    const lastB = normalizeMemberNameToken(b.last_name);
    const middleA = normalizeMemberNameToken(a.middle_name);
    const middleB = normalizeMemberNameToken(b.middle_name);
    const extA = normalizeMemberNameToken(a.extension_name);
    const extB = normalizeMemberNameToken(b.extension_name);

    if (!firstA || !lastA || !firstB || !lastB) return false;
    if (firstA !== firstB || lastA !== lastB) return false;
    if (middleA && middleB && middleA !== middleB) return false;

    const cleanExtA = (extA === "none") ? "" : extA;
    const cleanExtB = (extB === "none") ? "" : extB;
    if (cleanExtA !== cleanExtB) return false;

    return true;
  };

  const findDuplicateMemberInRecord = (rec) => {
    const mems = Array.isArray(rec?.members) ? rec.members : [];
    const head = rec?.head && typeof rec.head === "object" ? rec.head : null;

    for (let i = 0; i < mems.length; i++) {
      for (let j = i + 1; j < mems.length; j++) {
        if (isDuplicatePersonName(mems[i], mems[j])) {
          return {
            type: "member",
            name: buildPersonFullName(mems[i], i)
          };
        }
      }
      if (head && isDuplicatePersonName(head, mems[i])) {
        return {
          type: "head",
          name: buildPersonFullName(mems[i], i)
        };
      }
    }
    return null;
  };

  const showSyncSuccessState = (message) => {
    syncSuccessMessage = String(message || "Sync successful.");
    syncSuccessExpiresAt = Date.now() + 4200;
    if (syncSuccessTimerId) {
      window.clearTimeout(syncSuccessTimerId);
    }
    syncSuccessTimerId = window.setTimeout(() => {
      syncSuccessMessage = "";
      syncSuccessExpiresAt = 0;
      syncSuccessTimerId = null;
      updateSyncStatus();
    }, 4300);
    updateSyncStatus();
  };

  const updateSyncStatus = () => {
    const pendingCount = getSyncQueue().length;
    const isOffline = !isAppOnline();
    const isCheckingConnection = !isOffline
      && !isLocalhostOrigin
      && serverReachable === null;
    const lastSyncedAt = getLastSyncedAt();
    const lastSyncError = getLastSyncError();
    const suffix = pendingCount === 1 ? "" : "s";
    const successActive = !isOffline
      && !syncInProgress
      && pendingCount === 0
      && Boolean(syncSuccessMessage)
      && Date.now() < syncSuccessExpiresAt;
    const pendingClickable = pendingCount > 0 && Boolean(pendingSyncModal);

    let badgeText = "Online";
    let badgeTone = "online";
    let description = "Connected. All household records are synced.";

    if (isOffline) {
      badgeText = "Offline";
      badgeTone = "offline";
      description = pendingCount > 0
        ? `${pendingCount} household${suffix} queued. Auto-sync starts when internet returns.`
        : "Offline mode. New saves stay local until internet returns.";
    } else if (isCheckingConnection) {
      badgeText = "Checking";
      badgeTone = "neutral";
      description = "Checking internet connection...";
    } else if (successActive) {
      badgeText = "Synced";
      badgeTone = "synced";
      description = syncSuccessMessage;
    } else if (syncInProgress) {
      badgeText = "Syncing";
      badgeTone = "syncing";
      description = pendingCount > 0
        ? `Syncing data (${pendingCount} household${suffix})...`
        : "Syncing data...";
    } else if (householdOfflineWarmActiveCount > 0) {
      badgeText = "Caching";
      badgeTone = "pending";
      description = "Preparing household records for offline use...";
    } else if (pendingCount > 0) {
      badgeText = "Pending";
      badgeTone = "pending";
      description = lastSyncError
        ? `Pending sync (${pendingCount} household${suffix}). Last error: ${lastSyncError}`
        : `Pending sync (${pendingCount} household${suffix}).`;
    } else if (lastSyncedAt) {
      const formatted = formatSyncDate(lastSyncedAt);
      description = formatted ? `Last synced ${formatted}.` : description;
    }

    if (syncStatusBadge) {
      syncStatusBadge.className = `sync-badge sync-badge-${badgeTone}`;
      syncStatusBadge.textContent = badgeText;
      syncStatusBadge.classList.toggle("sync-badge-clickable", pendingClickable);
      if (pendingClickable) {
        syncStatusBadge.setAttribute("role", "button");
        syncStatusBadge.setAttribute("tabindex", "0");
        syncStatusBadge.setAttribute("aria-haspopup", "dialog");
        syncStatusBadge.setAttribute("aria-controls", "pendingSyncModal");
        syncStatusBadge.setAttribute("aria-label", `Open pending sync list (${pendingCount})`);
      } else {
        syncStatusBadge.removeAttribute("role");
        syncStatusBadge.removeAttribute("tabindex");
        syncStatusBadge.removeAttribute("aria-haspopup");
        syncStatusBadge.removeAttribute("aria-controls");
        syncStatusBadge.removeAttribute("aria-label");
      }
    }
    if (syncStatusWrap) {
      syncStatusWrap.classList.toggle("sync-status-clickable", pendingClickable);
      if (pendingClickable) {
        syncStatusWrap.setAttribute("role", "button");
        syncStatusWrap.setAttribute("tabindex", "0");
        syncStatusWrap.setAttribute("aria-haspopup", "dialog");
        syncStatusWrap.setAttribute("aria-controls", "pendingSyncModal");
        syncStatusWrap.setAttribute("aria-label", `Open pending sync list (${pendingCount})`);
      } else {
        syncStatusWrap.removeAttribute("role");
        syncStatusWrap.removeAttribute("tabindex");
        syncStatusWrap.removeAttribute("aria-haspopup");
        syncStatusWrap.removeAttribute("aria-controls");
        syncStatusWrap.removeAttribute("aria-label");
      }
    }
    if (syncStatusText) {
      syncStatusText.textContent = description;
    }
    if (syncCenterCard) {
      syncCenterCard.classList.remove("d-none");
    }
    if (offlinePendingCount) {
      offlinePendingCount.textContent = String(pendingCount);
    }
    if (offlinePendingLine) {
      offlinePendingLine.classList.toggle("d-none", !isOffline || pendingCount === 0);
    }
    updateLoadExistingButtonVisibility();
    if (pendingSyncModalEl && pendingSyncModalEl.classList.contains("show")) {
      renderPendingSyncModal();
    }
  };

  const uploadRegistrationRecordPhotos = async (record) => {
    const references = getRecordPhotoReferences(record);
    if (!references.length || typeof photoStorage?.upload !== "function") return;

    try {
      await ensurePhotoStorageReady();
    } catch {
      // Existing server-side references remain valid even when local IndexedDB
      // is unavailable. The household endpoint performs the final validation.
      return;
    }

    for (const reference of references) {
      try {
        await photoStorage.upload(reference.photoId, {
          csrfToken,
          subjectType: reference.subjectType,
          expectedOwnerUserId: currentDraftOwner
        });
      } catch (error) {
        if (String(error?.code || "") === "photo_owner_mismatch") {
          // Never read/upload another user's local Blob. The registration API
          // remains authoritative and will accept an already-attached UUID or
          // reject a foreign staged UUID during the household upsert.
          continue;
        }
        throw error;
      }
    }
  };

  const removeSyncedRegistrationPhotoBlobs = async (record) => {
    const photoIds = getRecordPhotoReferences(record).map(({ photoId }) => photoId);
    if (!photoIds.length || typeof photoStorage?.removeMany !== "function") return;
    try {
      await ensurePhotoStorageReady();
      await photoStorage.removeMany(photoIds, {
        expectedOwnerUserId: currentDraftOwner
      });
    } catch {
      // Keep registration successful even if local cache cleanup must retry later.
    }
  };

  const syncRecordToServer = async (record) => {
    const cleanRecord = stripClientSyncMeta(record);
    await uploadRegistrationRecordPhotos(cleanRecord);

    if (!csrfToken || csrfToken === "offline-token") {
      try {
        const presResp = await fetch("auth-presence.php", { cache: "no-store", credentials: "same-origin" });
        const presData = await presResp.json();
        if (presData && presData.csrf_token) {
          csrfToken = String(presData.csrf_token).trim();
        } else {
          await autoReauthenticateOnline();
        }
      } catch {
        await autoReauthenticateOnline();
      }
    }

    const executeUpsert = async () => {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 12000);
      try {
        const headers = {
          "Content-Type": "application/json"
        };
        if (csrfToken) {
          headers["X-CSRF-Token"] = csrfToken;
        }
        const response = await fetch(SYNC_ENDPOINT, {
          method: "POST",
          credentials: "same-origin",
          headers,
          body: JSON.stringify({
            action: "upsert",
            record: cleanRecord
          }),
          signal: controller.signal
        });
        let payload = {};
        try {
          payload = await response.json();
        } catch {
          payload = {};
        }
        return { response, payload };
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    let { response, payload } = await executeUpsert();

    // If server session expired or unauthorized, attempt background re-auth and retry once
    if (!response.ok && (response.status === 401 || response.status === 403)) {
      const reauthenticated = await autoReauthenticateOnline();
      if (reauthenticated) {
        const retryResult = await executeUpsert();
        response = retryResult.response;
        payload = retryResult.payload;
      }
    }

    if (!response.ok || payload.success !== true) {
      const message = payload?.error ? String(payload.error) : `Sync failed (HTTP ${response.status})`;
      const error = new Error(message);
      error.status = response.status;
      error.code = String(payload?.code || "");
      error.payload = payload;
      throw error;
    }
    await removeSyncedRegistrationPhotoBlobs(cleanRecord);
    return payload;
  };

  const flushSyncQueue = async ({ showFeedback = false, showSuccessState = false } = {}) => {
    if (syncInProgress) return;

    if (!isAppOnline()) {
      await syncConnectivityState({ force: true });
    }

    if (!isAppOnline()) {
      updateSyncStatus();
      if (showFeedback) {
        showSyncToast("You are offline. Pending households will sync automatically once online.", "warning", "Offline");
      }
      return;
    }

    let queue = getSyncQueue();
    if (!queue.length) {
      setLastSyncError("");
      updateSyncStatus();
      if (showFeedback) {
        showSyncToast("No pending households to sync.", "info", "Sync Update");
      }
      return;
    }

    clearSyncSuccessState();
    syncInProgress = true;
    updateSyncStatus();

    let syncedCount = 0;
    let syncError = "";

    for (let index = 0; index < queue.length;) {
      const nextRecord = withSyncIssue(queue[index], null);
      queue[index] = nextRecord;
      setSyncQueue(queue);
      try {
        const syncPayload = await syncRecordToServer(nextRecord);
        cacheSuccessfulSync(nextRecord, syncPayload);
        queue.splice(index, 1);
        setSyncQueue(queue);
        syncedCount += 1;
        continue;
      } catch (error) {
        const statusCode = Number(error?.status || 0);
        const errorCode = String(error?.code || error?.payload?.code || "").toLowerCase();
        const duplicate = error?.payload?.duplicate && typeof error.payload.duplicate === "object"
          ? error.payload.duplicate
          : null;
        const duplicateHouseholdId = String(duplicate?.household_id || "").trim();

        if (statusCode === 409 && errorCode === "duplicate_household" && duplicateHouseholdId) {
          const duplicateIssue = buildSyncIssueFromError(error, "Household already exists in database.");
          const duplicateErrorMessage = String(
            duplicateIssue?.message || "Household already exists in database."
          ).trim();
          const pendingId = String(nextRecord?.household_id || "").trim();
          const duplicateSyncError = pendingId
            ? `${pendingId}: ${duplicateErrorMessage}`
            : duplicateErrorMessage;
          if (!syncError) {
            syncError = duplicateSyncError;
          }
          queue[index] = withSyncIssue(nextRecord, duplicateIssue || {
            message: duplicateErrorMessage,
            code: "duplicate_household",
            status: 409,
            duplicate
          });
          setSyncQueue(queue);
          index += 1;
          continue;
        }

        const errorMessage = error instanceof Error ? error.message : "Unable to sync right now.";
        const failedId = String(nextRecord?.household_id || "").trim();
        const genericSyncError = failedId ? `${failedId}: ${errorMessage}` : errorMessage;
        if (!syncError) {
          syncError = genericSyncError;
        }
        queue[index] = withSyncIssue(
          nextRecord,
          buildSyncIssueFromError(error, errorMessage)
        );
        setSyncQueue(queue);
        index += 1;
      }
    }

    syncInProgress = false;

    if (syncedCount > 0) {
      setLastSyncedAt(new Date().toISOString());
    }
    if (queue.length === 0) {
      setLastSyncError("");
    } else if (syncError) {
      setLastSyncError(syncError);
    }

    if (!syncError && syncedCount > 0 && queue.length === 0 && showSuccessState) {
      const suffix = syncedCount === 1 ? "" : "s";
      showSyncSuccessState(`Sync successfully. ${syncedCount} household${suffix} uploaded.`);
    } else {
      updateSyncStatus();
    }

    if (showFeedback) {
      if (queue.length > 0) {
        if (syncedCount > 0) {
          const syncedSuffix = syncedCount === 1 ? "" : "s";
          const pendingSuffix = queue.length === 1 ? "" : "s";
          const details = syncError ? ` Last issue: ${syncError}` : "";
          showSyncToast(
            `Partial sync complete. ${syncedCount} household${syncedSuffix} uploaded, ${queue.length} household${pendingSuffix} still pending.${details}`,
            "warning",
            "Sync Partial"
          );
          return;
        }
        showSyncToast(`Sync pending: ${syncError || "Unable to sync pending households right now."}`, "danger", "Sync Failed");
        return;
      }
      showSyncToast(`Sync complete. ${syncedCount} household${syncedCount === 1 ? "" : "s"} uploaded.`, "success", "Sync Complete");
      return;
    }

    if (queue.length > 0 && syncError) {
      const tone = syncedCount > 0 ? "warning" : "danger";
      const title = syncedCount > 0 ? "Sync Partial" : "Sync Failed";
      if (syncedCount > 0) {
        const suffix = syncedCount === 1 ? "" : "s";
        showSyncToast(`Synced ${syncedCount} household${suffix}. Remaining pending: ${queue.length}. Last issue: ${syncError}`, tone, title);
        return;
      }
      showSyncToast(`Sync pending: ${syncError}`, tone, title);
    }
  };

  const getQueueIssue = (record, index, parsedLastSyncError = parseSyncErrorMessage(getLastSyncError())) => {
    const recordIssue = getSyncIssueFromRecord(record);
    if (recordIssue) {
      return recordIssue;
    }
    if (!parsedLastSyncError.message) {
      return null;
    }
    const householdId = String(record?.household_id || "").trim();
    if (parsedLastSyncError.householdId) {
      if (parsedLastSyncError.householdId === householdId) {
        return buildSyncIssue({ message: parsedLastSyncError.message });
      }
      return null;
    }
    if (index === 0) {
      return buildSyncIssue({ message: parsedLastSyncError.message });
    }
    return null;
  };

  const renderPendingSyncModal = () => {
    if (!pendingSyncList) return;
    const queue = getSyncQueue();
    const pendingSyncNowBtn = document.getElementById("pendingSyncNowBtn");
    if (pendingSyncTitleCount) {
      pendingSyncTitleCount.textContent = `(${queue.length})`;
    }
    if (pendingSyncNowBtn) {
      pendingSyncNowBtn.disabled = !queue.length || pendingActionBusy;
    }
    if (!queue.length) {
      pendingSyncList.innerHTML = "";
      pendingSyncEmpty?.classList.remove("d-none");
      return;
    }
    pendingSyncEmpty?.classList.add("d-none");

    const parsedLastSyncError = parseSyncErrorMessage(getLastSyncError());
    pendingSyncList.innerHTML = queue.map((record, index) => {
      const householdId = String(record?.household_id || "").trim() || "No Household ID";
      const issue = getQueueIssue(record, index, parsedLastSyncError);
      const issueMessage = String(issue?.message || "").trim();
      const issueCode = String(issue?.code || "").trim().toLowerCase();
      const duplicateHouseholdId = String(issue?.duplicate?.household_id || "").trim();
      const duplicateHint = duplicateHouseholdId
        ? `Existing record: ${duplicateHouseholdId}`
        : "";
      const duplicateMessage = isAppOnline()
        ? (duplicateHouseholdId
          ? `Duplicate found: ${duplicateHouseholdId}. Use Load Existing Household to re-encode changes or delete this pending record.`
          : "Duplicate found. Use Load Existing Household to re-encode changes or delete this pending record.")
        : (duplicateHouseholdId
          ? `Duplicate found: ${duplicateHouseholdId}. Go online, then use Load Existing Household to re-encode changes or delete this pending record.`
          : "Duplicate found. Go online, then use Load Existing Household to re-encode changes or delete this pending record.");
      const errorText = issueCode === "duplicate_household"
        ? duplicateMessage
        : issueCode === "household_edit_conflict"
          ? "Server data changed or was deleted. Delete this pending copy, then use Load Existing Household online to review the latest list."
          : (issueMessage || "Waiting to sync once internet/server is available.");
      const errorClass = issueMessage ? "" : " is-waiting";

      return `
        <div class="pending-sync-item">
          <div class="pending-sync-item-head">
            <div>
              <div class="pending-sync-item-id">${escapeHtml(householdId)}</div>
              <div class="pending-sync-item-name">${escapeHtml(getRecordDisplayName(record))}</div>
              <div class="pending-sync-item-zone">${escapeHtml(String(record?.zone || "").trim())}</div>
            </div>
            ${duplicateHint ? `<span class="pending-sync-duplicate-chip">${escapeHtml(duplicateHint)}</span>` : ""}
          </div>
          <div class="pending-sync-item-error${errorClass}">
            ${escapeHtml(errorText)}
          </div>
          <div class="pending-sync-item-actions">
            <button type="button" class="btn btn-sm btn-outline-danger" data-pending-action="delete" data-household-id="${escapeHtml(householdId)}">
              Delete
            </button>
          </div>
        </div>
      `;
    }).join("");

    if (pendingActionBusy) {
      pendingSyncList.querySelectorAll("button[data-pending-action]").forEach((button) => {
        button.disabled = true;
      });
    }
  };

  const openPendingSyncModal = () => {
    if (!pendingSyncModal) return;
    if (getSyncQueue().length === 0) return;
    renderPendingSyncModal();
    pendingSyncModal.show();
  };

  const askPendingActionConfirm = ({
    title = "Confirm Action",
    message = "Are you sure you want to continue?",
    confirmLabel = "Confirm",
    confirmTone = "primary"
  } = {}) => {
    const promptMessage = String(message || "").trim() || "Are you sure you want to continue?";
    if (!pendingActionModal || !pendingActionModalEl || !pendingActionConfirm) {
      return Promise.resolve(window.confirm(promptMessage));
    }

    if (pendingActionModalTitle) {
      pendingActionModalTitle.textContent = String(title || "Confirm Action");
    }
    if (pendingActionModalMessage) {
      pendingActionModalMessage.textContent = promptMessage;
    }
    pendingActionConfirm.textContent = String(confirmLabel || "Confirm");

    const tone = ["primary", "danger", "warning", "success", "secondary"].includes(confirmTone)
      ? confirmTone
      : "primary";
    pendingActionConfirm.classList.remove(
      "btn-primary",
      "btn-danger",
      "btn-warning",
      "btn-success",
      "btn-secondary"
    );
    pendingActionConfirm.classList.add(`btn-${tone}`);

    return new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(Boolean(value));
      };

      const onConfirm = () => {
        finish(true);
        pendingActionModal.hide();
      };

      const onHidden = () => {
        pendingActionConfirm.removeEventListener("click", onConfirm);
        finish(false);
      };

      pendingActionConfirm.addEventListener("click", onConfirm, { once: true });
      pendingActionModalEl.addEventListener("hidden.bs.modal", onHidden, { once: true });
      pendingActionModal.show();
    });
  };

  const deletePendingRecord = async (householdId) => {
    const targetId = String(householdId || "").trim();
    if (!targetId) return;
    const pendingRecord = getSyncQueue().find(
      (item) => String(item?.household_id || "").trim() === targetId
    );
    if (!pendingRecord) {
      renderPendingSyncModal();
      return;
    }
    const pendingPhotoIds = getRecordPhotoReferences(pendingRecord).map(({ photoId }) => photoId);
    const shouldDelete = await askPendingActionConfirm({
      title: "Delete Pending Household?",
      message: `Delete pending household ${targetId}?`,
      confirmLabel: "Delete",
      confirmTone: "danger"
    });
    if (!shouldDelete) {
      return;
    }
    removeSyncRecord(targetId);
    removeRegistrationRecord(targetId);
    for (const photoId of pendingPhotoIds) {
      await removeLocalPhotoIfUnreferenced(photoId);
    }
    clearResolvedLastSyncError();
    updateSyncStatus();
    renderPendingSyncModal();
    if (getSyncQueue().length === 0) {
      pendingSyncModal?.hide();
    }
    showSyncToast(`Pending household ${targetId} deleted.`, "info", "Pending Updated");
  };

  const saveRegistration = async () => {
    if (!requireRegistrationPhotosIdle()) {
      return false;
    }
    let record = buildRegistrationRecord();
    const priorPhotoIds = new Set(
      [...getRegistrationRecords(), ...getSyncQueue()]
        .filter((item) => String(item?.household_id || "").trim() === String(record.household_id || "").trim())
        .flatMap((item) => getRecordPhotoReferences(item).map(({ photoId }) => photoId))
    );
    const currentPhotoIds = new Set(getRecordPhotoReferences(record).map(({ photoId }) => photoId));
    let duplicateNotice = null;
    clearSyncSuccessState();
    if (!ensureMemberRequirementForSave(Array.isArray(record.members) ? record.members.length : 0, { closeSaveModal: true, record })) {
      return false;
    }

    const duplicateMember = findDuplicateMemberInRecord(record);
    if (duplicateMember) {
      saveModal?.hide();
      const duplicateMsg = duplicateMember.type === "head"
        ? `Ang miyembrong si "${duplicateMember.name}" ay kapareho ng pangalan ng Household Head. Hindi maaaring magkaroon ng kaparehong buong pangalan ang miyembro at pinuno ng sambahayan.`
        : `May magkaparehong miyembro ("${duplicateMember.name}") na nakatala sa sambahayan. Hindi pinahihintulutan ang higit sa isang miyembro na magkapareho ang buong pangalan.`;
      showDuplicateHouseholdModal({
        head_name: duplicateMember.name,
        source: "member_duplicate",
        custom_message: duplicateMsg,
        custom_title: duplicateMember.type === "head" ? "Kapareho ng Household Head" : "Duplicate Member Detected"
      });
      return false;
    }

    showSavingHouseholdModal({ updating: isEditMode });
    try {
      await syncConnectivityState({ force: true });

      if (!isEditMode) {
        if (isAppOnline()) {
          warmDuplicateIndexForYear(record.record_year);
        }

        const pendingDuplicate = findDuplicatePendingSyncRecord(record);
        if (pendingDuplicate) {
          duplicateNotice = normalizeDuplicateMeta({
            ...pendingDuplicate,
            source: "pending_queue"
          }) || {
            household_id: String(pendingDuplicate?.household_id || "").trim(),
            head_name: String(pendingDuplicate?.head_name || "").trim(),
            year: String(pendingDuplicate?.year || "").trim(),
            source: "pending_queue"
          };
          return false;
        }
      }

      upsertRegistrationRecord(record);
      let queuedByOffline = false;
      let queuedByError = false;
      let syncErrorMessage = "";

      if (isAppOnline()) {
        syncInProgress = true;
        updateSyncStatus();
        try {
          let syncPayload = null;
          try {
            syncPayload = await syncRecordToServer(record);
          } catch (error) {
            const statusCode = Number(error?.status || 0);
            const errorCode = String(error?.code || error?.payload?.code || "").toLowerCase();
            const duplicate = error?.payload?.duplicate && typeof error.payload.duplicate === "object"
              ? error.payload.duplicate
              : null;

            if (statusCode === 409 && errorCode === "duplicate_household") {
              if (!isEditMode) {
                removeRegistrationRecord(record.household_id);
                removeSyncRecord(record.household_id);
              }
              duplicateNotice = normalizeDuplicateMeta({
                ...(duplicate && typeof duplicate === "object" ? duplicate : {}),
                source: "database"
              }) || {
                household_id: String(duplicate?.household_id || "").trim(),
                head_name: String(duplicate?.head_name || "").trim(),
                year: String(duplicate?.year || "").trim(),
                source: "database"
              };
              return false;
            } else {
              throw error;
            }
          }

          const syncedHouseholdId = String(syncPayload?.household_id || "").trim();
          if (syncedHouseholdId && syncedHouseholdId !== String(record.household_id || "").trim()) {
            const previousHouseholdId = String(record.household_id || "").trim();
            record = {
              ...record,
              household_id: syncedHouseholdId
            };
            removeRegistrationRecord(previousHouseholdId);
            removeSyncRecord(previousHouseholdId);
            upsertRegistrationRecord(record);
          }

          record = cacheSuccessfulSync(record, syncPayload);

          removeSyncRecord(record.household_id);
          setLastSyncedAt(new Date().toISOString());
          setLastSyncError("");
          upsertDuplicateIndexCacheRecord({
            household_id: String(record.household_id || "").trim(),
            record_year: Number.parseInt(String(record.record_year || ""), 10) || targetRecordYear,
            head_name: String(record.head_name || buildHeadNameFromRecord(record) || "").trim(),
            zone: normalizeZoneLabel(record.zone || record?.head?.zone || ""),
            created_at: String(record.created_at || "").trim(),
            updated_at: String(record.updated_at || new Date().toISOString()).trim(),
            duplicate_keys: getHouseholdDuplicateKeys(record)
          });
        } catch (error) {
          queuedByError = true;
          const syncIssue = buildSyncIssueFromError(error, "Unable to sync right now.");
          syncErrorMessage = String(syncIssue?.message || "Unable to sync right now.").trim();
          const failedId = String(record?.household_id || "").trim();
          setLastSyncError(failedId ? `${failedId}: ${syncErrorMessage}` : syncErrorMessage);
          upsertSyncRecord(
            withSyncIssue(
              record,
              syncIssue
            )
          );
        } finally {
          syncInProgress = false;
          updateSyncStatus();
        }
      } else {
        queuedByOffline = true;
        upsertSyncRecord(withSyncIssue(record, null));
        updateSyncStatus();
      }

      for (const priorPhotoId of priorPhotoIds) {
        if (!currentPhotoIds.has(priorPhotoId)) {
          await removeLocalPhotoIfUnreferenced(priorPhotoId);
        }
      }

      if (!isEditMode) {
        await clearRegistration();
      } else {
        await clearRegistrationDraftState();
        window.sessionStorage.removeItem(LOAD_EDIT_CONTEXT_KEY);
      }

      if (isAppOnline() && !queuedByError) {
        await flushSyncQueue({ showSuccessState: true });
      }

      const pendingCount = getSyncQueue().length;
      if (!queuedByOffline && !queuedByError && pendingCount === 0 && !syncSuccessMessage) {
        showSyncSuccessState("Sync successfully.");
      }

      let toastMessage = "";
      let toastTone = "info";
      let toastTitle = "Saved";

      if (queuedByOffline) {
        toastMessage = `Saved locally as ${record.household_id}. Offline mode is active; data will sync when online.`;
        toastTone = "warning";
        toastTitle = "Saved Offline";
      } else if (queuedByError) {
        toastMessage = `Saved locally as ${record.household_id}. Sync failed (${syncErrorMessage}) so this household was queued.`;
        toastTone = "danger";
        toastTitle = "Sync Failed";
      } else if (pendingCount > 0) {
        toastMessage = `${isEditMode ? "Household updated" : "Registration saved"} and synced. ${pendingCount} other pending household${pendingCount === 1 ? "" : "s"} remain in queue.`;
        toastTone = "info";
        toastTitle = isEditMode ? "Updated" : "Saved";
      } else {
        toastMessage = `${isEditMode ? "Household updated" : "Registration saved"} and synced. Household ID: ${record.household_id}.`;
        toastTone = "success";
        toastTitle = isEditMode ? "Updated" : "Saved";
      }

      showSyncToast(toastMessage, toastTone, toastTitle);

      if (isEditMode) {
        try {
          window.sessionStorage.setItem("cabarian_registration_post_redirect_toast", JSON.stringify({
            message: toastMessage,
            tone: toastTone,
            title: toastTitle
          }));
        } catch {
          // Ignore session storage write error.
        }
        window.setTimeout(() => {
          window.location.assign(buildEditModeReturnUrl());
        }, 600);
      }

      return true;
    } finally {
      await hideSavingHouseholdModal();
      if (duplicateNotice) {
        showDuplicateHouseholdModal(duplicateNotice);
      }
    }
  };

  const renderPreview = async () => {
    if (!censusForm || !previewBody) return;
    revokePhotoObjectUrlSet(previewModalPhotoObjectUrls);
    const formData = new FormData(censusForm);
    const valueOf = (name) => String(formData.get(name) ?? "").trim();
    const listOf = (name) =>
      formData
        .getAll(name)
        .map((value) => String(value ?? "").trim())
        .filter(Boolean)
        .join(", ");
    const withUnit = (value, unit) => (value ? `${value} ${unit}` : "");

    const buildRows = (rows) =>
      rows
        .filter((row) => row.value)
        .map(
          (row) => `
            <div class="member-detail-row">
              <span class="member-detail-label">${escapeHtml(row.label)}</span>
              <span class="member-detail-value">${escapeHtml(row.value)}</span>
            </div>
          `
        )
        .join("");

    const buildSection = (title, rows, alwaysShow = false) => {
      const content = buildRows(rows);
      if (!content && !alwaysShow) return "";
      return `
        <div class="member-section-title">${escapeHtml(title)}</div>
        ${content || '<p class="text-muted text-center">No details provided.</p>'}
      `;
    };

    const sections = [
      buildSection(
        "Encoder Information",
        [
          { label: "Encoder / Registered By", value: currentSessionFullName || currentSessionUsername || "Current Active Staff" }
        ],
        true
      ),
      buildSection("A. Household Head Information", [
        { label: "First Name", value: valueOf("first_name") },
        { label: "Middle Name", value: valueOf("middle_name") },
        { label: "Last Name", value: valueOf("last_name") },
        { label: "Extension Name", value: valueOf("extension_name") },
        { label: "Birthday", value: valueOf("birthday") },
        { label: "Sex/Gender", value: valueOf("sex") },
        { label: "Civil Status", value: valueOf("civil_status") },
        { label: "Nationality/Citizenship", value: valueOf("citizenship") },
        { label: "Religion", value: valueOf("religion") },
        { label: "Height", value: withUnit(valueOf("height"), "cm") },
        { label: "Weight", value: withUnit(valueOf("weight"), "kg") },
        { label: "Blood Type", value: valueOf("blood_type") },
        { label: "Age", value: valueOf("age") },
        { label: "Pregnant", value: valueOf("pregnant") }
      ]),
      buildSection("B. Contact & Location", [
        { label: "Contact Number", value: valueOf("contact") },
        { label: "Complete Address", value: valueOf("address") },
        { label: "Zone", value: valueOf("zone") },
        { label: "Barangay", value: valueOf("barangay") },
        { label: "City/Municipality", value: valueOf("city") },
        { label: "Province", value: valueOf("province") }
      ]),
      buildSection("C. Education", String(valueOf("education")).trim().toLowerCase() === "no formal education" ? [
        { label: "Educational Attainment", value: valueOf("education") }
      ] : [
        { label: "Educational Attainment", value: valueOf("education") },
        { label: "Degree/Course", value: valueOf("degree") },
        { label: "School Name", value: valueOf("school_name") },
        { label: "School Type", value: valueOf("school_type") },
        { label: "Drop Out?", value: valueOf("dropout") },
        { label: "Out of School Youth?", value: valueOf("osy") },
        { label: "Currently Studying?", value: valueOf("currently_studying") }
      ]),
      buildSection("D. Employment", [
        { label: "Occupation", value: valueOf("occupation") },
        { label: "Employment Status", value: valueOf("employment_status") },
        { label: "Type of Work", value: valueOf("work_type") },
        { label: "Monthly Income", value: valueOf("monthly_income") }
      ]),
      buildSection("E. Social Welfare", [
        { label: "4Ps Member?", value: valueOf("4ps") },
        { label: "Senior Citizen?", value: valueOf("senior") },
        { label: "Solo Parent?", value: valueOf("solo_parent") },
        { label: "PWD?", value: valueOf("pwd") },
        { label: "Indigenous People (IP)?", value: valueOf("ip") }
      ]),
      buildSection("F. Voter Information", [
        { label: "Registered Voter?", value: valueOf("voter") },
        { label: "Precinct Number", value: valueOf("precinct") }
      ]),
      buildSection("G. Government IDs", [
        { label: "SSS Number", value: valueOf("sss") },
        { label: "PhilHealth Number", value: valueOf("philhealth") },
        { label: "GSIS Number", value: valueOf("gsis") },
        { label: "TIN Number", value: valueOf("tin") },
        { label: "PhilSys National ID", value: valueOf("philid") },
        { label: "Driver's License", value: valueOf("driver_license") },
        { label: "Passport Number", value: valueOf("passport") }
      ]),
      buildSection("H. Household Data", [
        { label: "Number of Household Members", value: valueOf("num_members") },
        { label: "Relationship to Head", value: valueOf("relation_to_head") },
        { label: "Number of Children", value: valueOf("num_children") },
        { label: "Marital Partner Name", value: valueOf("partner_name") }
      ]),
      buildSection("I. Housing & Utilities", [
        { label: "House Ownership", value: valueOf("ownership") },
        { label: "House Type", value: valueOf("house_type") },
        { label: "Toilet Type", value: valueOf("toilet") },
        { label: "Number of Rooms", value: valueOf("num_rooms") },
        { label: "Electricity?", value: valueOf("electricity") },
        { label: "Water Source", value: valueOf("water") },
        { label: "Internet Access?", value: valueOf("internet") }
      ])
    ]
      .filter(Boolean)
      .join("");

    const headPreviewName = [
      valueOf("first_name"),
      valueOf("middle_name"),
      valueOf("last_name"),
      valueOf("extension_name")
    ].filter(Boolean).join(" ") || "Household head";
    const photoSection = `
      <div class="registration-preview-photos registration-preview-photos-single">
        <div class="registration-preview-photo">
          ${buildPhotoAvatarMarkup({
            photoId: readPhotoDraftId(HEAD_PROFILE_PHOTO_ID_KEY),
            className: "registration-preview-photo-frame registration-preview-photo-frame-profile",
            alt: `${headPreviewName} profile photo`,
            iconClass: "bi-person-fill",
            placeholderClass: "registration-preview-photo-placeholder"
          })}
          <span>Household Head</span>
        </div>
      </div>
    `;

    previewBody.innerHTML = `${photoSection}${sections || '<p class="text-muted text-center">No details provided.</p>'}`;
    await hydratePhotoAvatars(previewBody, previewModalPhotoObjectUrls);
  };

  const getMembers = () => {
    try {
      return JSON.parse(localStorage.getItem(MEMBERS_KEY) || "[]");
    } catch {
      return [];
    }
  };

  const setMembers = (members) => {
    localStorage.setItem(MEMBERS_KEY, JSON.stringify(members));
  };

  const getRemovedMembers = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(REMOVED_MEMBERS_KEY) || "[]");
      return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item === "object") : [];
    } catch {
      return [];
    }
  };

  const setRemovedMembers = (removedMembers) => {
    const normalized = Array.isArray(removedMembers)
      ? removedMembers.filter((item) => item && typeof item === "object")
      : [];
    localStorage.setItem(REMOVED_MEMBERS_KEY, JSON.stringify(normalized));
  };

  const countChildrenFromMembers = (members) => members.filter((member) => {
    const relation = String(member?.relation_to_head || "").trim().toLowerCase();
    return relation === "son" || relation === "daughter";
  }).length;

  const syncHouseholdCounts = (members) => {
    let changed = false;

    if (numMembersInput) {
      const nextValue = String(members.length + 1);
      if (numMembersInput.value !== nextValue) {
        numMembersInput.value = nextValue;
        changed = true;
      }
    }

    if (numChildrenInput) {
      const nextValue = String(countChildrenFromMembers(members));
      if (numChildrenInput.value !== nextValue) {
        numChildrenInput.value = nextValue;
        changed = true;
      }
    }

    if (changed) {
      saveHeadData();
    }
  };

  const readHeadDraft = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(HEAD_KEY) || "{}");
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  };

  const hasHeadDraft = () => {
    const draft = readHeadDraft();
    return Object.values(draft).some((value) => {
      if (Array.isArray(value)) return value.length > 0;
      if (value && typeof value === "object") return Object.keys(value).length > 0;
      return String(value || "").trim() !== "";
    });
  };

  const hasMemberFormDraft = () => {
    try {
      const draft = JSON.parse(localStorage.getItem(MEMBER_FORM_DRAFT_KEY) || "null");
      const data = draft && typeof draft === "object" && draft.data && typeof draft.data === "object"
        ? draft.data
        : null;
      if (!data) return false;
      return Object.values(data).some((value) => String(value || "").trim() !== "");
    } catch {
      return false;
    }
  };

  const hasLocalDraftState = () => {
    return hasHeadDraft()
      || getMembers().length > 0
      || hasMemberFormDraft()
      || Boolean(readPhotoDraftId(HOUSEHOLD_PHOTO_ID_KEY))
      || Boolean(readPhotoDraftId(HEAD_PROFILE_PHOTO_ID_KEY));
  };

  const clearRegistrationDraftState = async () => {
    const draftPhotoIds = getCurrentDraftPhotoIds();
    await localStorage.removeItem(HEAD_KEY);
    await localStorage.removeItem(MEMBERS_KEY);
    await localStorage.removeItem(REMOVED_MEMBERS_KEY);
    await localStorage.removeItem(EDIT_KEY);
    await localStorage.removeItem(MEMBER_FORM_DRAFT_KEY);
    await localStorage.removeItem(HOUSEHOLD_PHOTO_ID_KEY);
    await localStorage.removeItem(HEAD_PROFILE_PHOTO_ID_KEY);
    try {
      sessionStorage.removeItem(PRESERVE_DRAFT_FLAG_KEY);
    } catch {
      // Ignore session storage errors.
    }
    if (typeof localStorage.flush === "function") {
      await localStorage.flush();
    }
    for (const photoId of draftPhotoIds) {
      await removeLocalPhotoIfUnreferenced(photoId);
    }
  };

  const claimRegistrationDraftForCurrentUser = async () => {
    if (!currentDraftOwner) return;

    let previousOwner = "";
    try {
      previousOwner = String(window.localStorage.getItem(DRAFT_OWNER_KEY) || "").trim();
    } catch {
      // Continue without a persisted owner when browser storage is unavailable.
      return;
    }

    // Draft form values are device-local and must never carry over to another
    // staff account. An unowned draft is legacy data, so it is also unsafe to
    // restore automatically.
    if (previousOwner !== currentDraftOwner && hasLocalDraftState()) {
      await clearRegistrationDraftState();
    }

    try {
      window.localStorage.setItem(DRAFT_OWNER_KEY, currentDraftOwner);
    } catch {
      // Ignore storage errors; the registration form can still be used.
    }
  };

  const setLoadHouseholdLookupEnabled = (enabled) => {
    if (loadHouseholdYear) {
      loadHouseholdYear.disabled = !enabled;
    }
    if (loadHouseholdSearch) {
      loadHouseholdSearch.disabled = !enabled;
    }
    if (loadHouseholdSearchBtn) {
      loadHouseholdSearchBtn.disabled = !enabled;
    }
  };

  const applyLoadHouseholdYearOptions = (years = [], selectedYear = targetRecordYear) => {
    if (!loadHouseholdYear) return 0;
    const options = Array.isArray(years)
      ? years
        .map((value) => Number.parseInt(String(value || ""), 10))
        .filter((year) => isValidRecordYear(year))
      : [];

    if (options.length === 0) {
      loadHouseholdYear.innerHTML = '<option value="">No registered years</option>';
      loadHouseholdYear.value = "";
      return 0;
    }

    const preferredYear = isValidRecordYear(Number(selectedYear)) ? Number(selectedYear) : options[0];
    loadHouseholdYear.innerHTML = options
      .map((year) => `<option value="${year}">${year}</option>`)
      .join("");
    loadHouseholdYear.value = String(options.includes(preferredYear) ? preferredYear : options[0]);
    return Number.parseInt(String(loadHouseholdYear.value || ""), 10) || 0;
  };

  const fetchLoadHouseholdYears = async () => {
    const cachedYears = Array.from(new Set([
      ...getCachedHouseholdYears(),
      ...getOfflineLookupYears()
    ])).sort((left, right) => right - left);
    if (!isAppOnline()) {
      if (cachedYears.length === 0 && isValidRecordYear(targetRecordYear)) {
        return [targetRecordYear];
      }
      return cachedYears;
    }

    let response = null;
    try {
      response = await fetch(`${SYNC_ENDPOINT}?action=list_household_years`, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
      });
    } catch (error) {
      if (cachedYears.length > 0) return cachedYears;
      if (isValidRecordYear(targetRecordYear)) return [targetRecordYear];
      throw error;
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok || !payload || payload.success !== true) {
      const authoritativeFailure = [401, 403, 404].includes(Number(response.status || 0));
      if (cachedYears.length > 0 && !authoritativeFailure) return cachedYears;
      if (isValidRecordYear(targetRecordYear) && !authoritativeFailure) return [targetRecordYear];
      const message = payload && payload.error
        ? String(payload.error)
        : `Unable to load household years (${response.status}).`;
      const error = new Error(message);
      error.status = Number(response.status || 0);
      throw error;
    }

    const serverYears = Array.isArray(payload?.data?.years)
      ? payload.data.years
        .map((year) => Number.parseInt(String(year || ""), 10))
        .filter((year) => isValidRecordYear(year))
      : [];
    setCachedHouseholdYears(serverYears);
    if (typeof localStorage.flush === "function") {
      await localStorage.flush();
    }
    return serverYears.length ? serverYears : (isValidRecordYear(targetRecordYear) ? [targetRecordYear] : []);
  };

  const syncLoadHouseholdYearOptions = async (selectedYear = targetRecordYear) => {
    if (!loadHouseholdYear) return [];

    setLoadHouseholdLookupEnabled(false);
    loadHouseholdYear.innerHTML = '<option value="">Loading years...</option>';
    clearLoadHouseholdResults({ hideEmpty: false });
    setLoadHouseholdEmptyState(
      "Loading years",
      "Checking which household record years are available in the database."
    );
    setLoadHouseholdStatus("");

    try {
      const years = await fetchLoadHouseholdYears();
      let activeYear = applyLoadHouseholdYearOptions(years, selectedYear);

      if (!activeYear && isValidRecordYear(targetRecordYear)) {
        activeYear = applyLoadHouseholdYearOptions([targetRecordYear], targetRecordYear);
      }

      if (!activeYear) {
        setLoadHouseholdLookupEnabled(false);
        clearLoadHouseholdResults({ hideEmpty: false });
        setLoadHouseholdEmptyState("No registered years", "No household record years are available in the database yet.");
        return [];
      }

      setLoadHouseholdLookupEnabled(true);
      const offlineSuffix = !isAppOnline() ? " (offline search)" : "";
      setLoadHouseholdPrompt(`Select year ${activeYear}, enter at least ${LOAD_HOUSEHOLD_MIN_QUERY_LENGTH} characters, then click Search.${offlineSuffix}`);
      return years.length ? years : [activeYear];
    } catch (error) {
      if (isValidRecordYear(targetRecordYear)) {
        const activeYear = applyLoadHouseholdYearOptions([targetRecordYear], targetRecordYear);
        setLoadHouseholdLookupEnabled(true);
        setLoadHouseholdPrompt(`Select year ${activeYear}, enter at least ${LOAD_HOUSEHOLD_MIN_QUERY_LENGTH} characters, then click Search (offline search).`);
        return [activeYear];
      }
      loadHouseholdYear.innerHTML = '<option value="">Unavailable</option>';
      loadHouseholdYear.value = "";
      setLoadHouseholdLookupEnabled(false);
      clearLoadHouseholdResults({ hideEmpty: false });
      setLoadHouseholdEmptyState("Year lookup unavailable", "The system could not load registered household years right now. Try again in a moment.");
      const message = error instanceof Error ? error.message : "Unable to load household years right now.";
      setLoadHouseholdStatus(message, "danger");
      return [];
    }
  };

  const setLoadHouseholdStatus = (message, tone = "muted") => {
    if (!loadHouseholdStatus) return;
    const text = String(message || "").trim();
    loadHouseholdStatus.textContent = text;
    loadHouseholdStatus.classList.remove("status-danger", "status-success");
    loadHouseholdStatus.classList.toggle("d-none", text.length === 0);
    if (text.length === 0) {
      return;
    }
    if (tone === "danger") {
      loadHouseholdStatus.classList.add("status-danger");
    } else if (tone === "success") {
      loadHouseholdStatus.classList.add("status-success");
    }
  };

  const clearLoadHouseholdResults = ({ hideEmpty = true } = {}) => {
    if (loadHouseholdResults) {
      loadHouseholdResults.innerHTML = "";
    }
    if (loadHouseholdEmpty) {
      loadHouseholdEmpty.classList.toggle("d-none", hideEmpty);
    }
  };

  const setLoadHouseholdEmptyState = (title, message) => {
    if (loadHouseholdEmptyTitle) {
      loadHouseholdEmptyTitle.textContent = String(title || "").trim() || "Ready to search";
    }
    if (loadHouseholdEmptyText) {
      loadHouseholdEmptyText.textContent = String(message || "").trim() || "Select a year, enter a search term, then click Search.";
    }
    if (loadHouseholdEmpty) {
      loadHouseholdEmpty.classList.remove("d-none");
    }
  };

  const setLoadHouseholdPrompt = (message = "") => {
    const year = Number.parseInt(String(loadHouseholdYear?.value || ""), 10);
    const safeYear = isValidRecordYear(year) ? year : targetRecordYear;
    const promptMessage = String(message || "").trim()
      || `Select year ${safeYear}, enter at least ${LOAD_HOUSEHOLD_MIN_QUERY_LENGTH} characters, then click Search.`;
    clearLoadHouseholdResults({ hideEmpty: true });
    setLoadHouseholdEmptyState("Ready to search", promptMessage);
    setLoadHouseholdStatus("");
  };

  const renderLoadHouseholdResults = (items = []) => {
    if (!loadHouseholdResults || !loadHouseholdEmpty) return;
    const rows = Array.isArray(items) ? items : [];
    if (rows.length === 0) {
      loadHouseholdResults.innerHTML = "";
      setLoadHouseholdEmptyState(
        "No households found",
        "Try a different household ID, head name, or year to find a matching record."
      );
      return;
    }

    loadHouseholdEmpty.classList.add("d-none");
    loadHouseholdResults.innerHTML = rows.map((item) => {
      const householdId = String(item?.household_id || "").trim();
      const recordYear = Number(item?.record_year || 0);
      const memberCount = Number(item?.member_count || 0);
      const updatedAt = formatSyncDate(item?.updated_at || item?.created_at || "");
      const rolloverSourceId = String(item?.rollover_source_household_id || "").trim();
      const isCurrentRecord = isEditMode && householdId === editHouseholdId;
      const metaParts = [
        String(item?.zone || "").trim(),
        `${memberCount} member${memberCount === 1 ? "" : "s"}`,
        updatedAt ? `Updated ${updatedAt}` : ""
      ].filter(Boolean);
      const note = item?.pending_sync
        ? "Pending sync on this device"
        : item?.offline_cached
          ? "Cached and available offline"
          : rolloverSourceId
            ? `Rolled over from ${rolloverSourceId}`
            : `Source: ${String(item?.source || "registration-module").replace(/-/g, " ")}`;
      const currentTag = isCurrentRecord
        ? '<span class="load-household-result-tag is-current"><i class="bi bi-pencil-square"></i> Current Edit</span>'
        : '<span class="load-household-result-action">Load record <i class="bi bi-chevron-right"></i></span>';

      return `
        <button type="button" class="load-household-result" data-household-id="${escapeHtml(householdId)}" data-record-year="${recordYear}" ${isCurrentRecord ? "disabled" : ""}>
          <div class="load-household-result-head">
            <div class="load-household-result-id">
              <span class="load-household-year-pill">${escapeHtml(recordYear)}</span>
              <span class="load-household-result-code">${escapeHtml(householdId)}</span>
            </div>
            ${currentTag}
          </div>
          <div class="load-household-result-name">${escapeHtml(String(item?.head_name || "Unnamed household head").trim() || "Unnamed household head")}</div>
          <div class="load-household-result-meta">${metaParts.map((part) => `<span>${escapeHtml(part)}</span>`).join("")}</div>
          <div class="load-household-result-note">${escapeHtml(note)}</div>
        </button>
      `;
    }).join("");
  };

  const fetchHouseholdsForLookup = async ({ year, query } = {}) => {
    const safeYear = isValidRecordYear(Number(year)) ? Number(year) : targetRecordYear;
    const trimmedQuery = String(query || "").trim();

    const params = new URLSearchParams({
      action: "list_households",
      limit: "15",
      offset: "0",
      year: String(safeYear)
    });
    if (trimmedQuery) {
      params.set("q", trimmedQuery);
    }

    if (!isAppOnline()) {
      return searchOfflineHouseholds({ year: safeYear, query: trimmedQuery });
    }

    try {
      const response = await fetch(`${SYNC_ENDPOINT}?${params.toString()}`, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
      });

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok || !payload || payload.success !== true) {
        const message = payload && payload.error
          ? String(payload.error)
          : `Unable to load households (${response.status}).`;
        const responseError = new Error(message);
        responseError.status = Number(response.status || 0);
        throw responseError;
      }

      return Array.isArray(payload?.data?.items) ? payload.data.items : [];
    } catch (error) {
      const authoritativeFailure = [401, 403, 404].includes(Number(error?.status || 0));
      const cachedRows = authoritativeFailure
        ? []
        : searchOfflineHouseholds({ year: safeYear, query: trimmedQuery });
      if (cachedRows.length > 0) return cachedRows;
      throw error instanceof Error ? error : new Error("Unable to load households right now.");
    }
  };

  const runLoadHouseholdSearch = async ({ preserveSearch = true } = {}) => {
    if (!loadHouseholdResults || !loadHouseholdYear) return;
    const year = Number.parseInt(String(loadHouseholdYear.value || ""), 10);
    if (!isValidRecordYear(year)) {
      clearLoadHouseholdResults({ hideEmpty: false });
      setLoadHouseholdEmptyState(
        "Select a registered year",
        "Choose a year with household records in the database before searching."
      );
      setLoadHouseholdStatus("Select a registered year first.", "danger");
      return;
    }
    const query = preserveSearch && loadHouseholdSearch
      ? String(loadHouseholdSearch.value || "").trim()
      : "";
    const safeYear = year;
    if (query.length < LOAD_HOUSEHOLD_MIN_QUERY_LENGTH) {
      setLoadHouseholdPrompt(`Enter at least ${LOAD_HOUSEHOLD_MIN_QUERY_LENGTH} characters to search households in ${safeYear}.`);
      return;
    }
    const token = ++loadHouseholdRequestToken;

    clearLoadHouseholdResults({ hideEmpty: true });
    setLoadHouseholdStatus(`Searching ${safeYear} households for "${query}"...`);

    try {
      const items = await fetchHouseholdsForLookup({ year: safeYear, query });
      if (token !== loadHouseholdRequestToken) return;
      renderLoadHouseholdResults(items);
      if (items.length === 0) {
        setLoadHouseholdStatus(`No households matched "${query}" in ${safeYear}.`);
        return;
      }

      setLoadHouseholdStatus(
        `Found ${items.length} household record${items.length === 1 ? "" : "s"} in ${safeYear}.`,
        "success"
      );
    } catch (error) {
      if (token !== loadHouseholdRequestToken) return;
      clearLoadHouseholdResults({ hideEmpty: true });
      const message = error instanceof Error ? error.message : "Unable to load households right now.";
      setLoadHouseholdEmptyState("Search unavailable", "The household lookup could not complete right now. Try again in a moment.");
      setLoadHouseholdStatus(message, "danger");
    }
  };

  const openExistingHouseholdForEdit = async (householdId, recordYear) => {
    if (!requireRegistrationPhotosIdle()) return;
    const targetHouseholdId = String(householdId || "").trim();
    const safeYear = Number.parseInt(String(recordYear || ""), 10);
    if (!targetHouseholdId) return;

    if (isEditMode && targetHouseholdId === editHouseholdId) {
      loadHouseholdModal?.hide();
      showSyncToast(`You are already editing ${targetHouseholdId}.`, "info", "Load Household");
      return;
    }

    if (hasLocalDraftState()) {
      const shouldLoad = await askPendingActionConfirm({
        title: "Discard Current Draft?",
        message: `Loading ${targetHouseholdId} will replace the household currently in the registration form.`,
        confirmLabel: "Load Household",
        confirmTone: "warning"
      });
      if (!shouldLoad) {
        return;
      }
    }

    await clearRegistrationDraftState();
    loadHouseholdModal?.hide();

    try {
      window.sessionStorage.setItem(LOAD_EDIT_CONTEXT_KEY, JSON.stringify({
        householdId: targetHouseholdId,
        recordYear: isValidRecordYear(safeYear) ? safeYear : targetRecordYear,
        createdAt: Date.now()
      }));
    } catch {
      // The edit query string remains the primary source when storage is unavailable.
    }

    const nextUrl = new URL("registration.php", window.location.href);
    nextUrl.searchParams.set("edit", targetHouseholdId);
    nextUrl.searchParams.set("from", "registration");
    if (isValidRecordYear(safeYear)) {
      nextUrl.searchParams.set("year", String(safeYear));
    }
    window.location.assign(nextUrl.toString());
  };

  const fetchHouseholdRecordFromServer = async (householdId) => {
    const params = new URLSearchParams({
      action: "get_household",
      household_id: String(householdId || "")
    });
    const response = await fetch(`${SYNC_ENDPOINT}?${params.toString()}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store"
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok || !payload || payload.success !== true) {
      const message = payload && payload.error ? String(payload.error) : `Failed to load household (${response.status}).`;
      const error = new Error(message);
      error.status = Number(response.status || 0);
      throw error;
    }
    return payload;
  };

  const buildCachedHouseholdRecordFromPayload = (payload) => {
    const data = payload?.data;
    return buildCachedHouseholdRecord(data, data?.record);
  };

  const householdOfflineWarmPromises = new Map();
  const householdOfflineWarmTimestamps = new Map();
  let householdOfflineWarmAllPromise = null;
  let householdOfflineWarmAllAt = 0;

  const buildOfflineCacheSafeHouseholdRecord = (payloadItem) => {
    const record = buildCachedHouseholdRecord(payloadItem, payloadItem?.record);
    if (!record) return null;

    const cacheSafeRecord = { ...record };
    [
      "photo",
      "photo_url",
      "photo_data",
      "household_photo",
      "household_photo_url",
      "household_photo_data"
    ].forEach((field) => delete cacheSafeRecord[field]);

    const head = record.head && typeof record.head === "object" ? { ...record.head } : {};
    [
      "photo",
      "photo_url",
      "photo_data",
      "profile_photo",
      "profile_photo_url",
      "profile_photo_data"
    ].forEach((field) => delete head[field]);

    const members = Array.isArray(record.members)
      ? record.members.map((sourceMember) => {
        const member = sourceMember && typeof sourceMember === "object" ? { ...sourceMember } : {};
        [
          "photo",
          "photo_url",
          "photo_data",
          "profile_photo",
          "profile_photo_url",
          "profile_photo_data"
        ].forEach((field) => delete member[field]);
        return member;
      })
      : [];

    const normalizedRecord = normalizeLookupHouseholdRecord({
      ...cacheSafeRecord,
      head,
      members
    });
    return normalizedRecord ? { ...normalizedRecord, offline_snapshot: true } : null;
  };

  const mergeHouseholdOfflineRecords = (payloadItems = [], protectedIds = new Set()) => {
    const pendingIds = new Set([
      ...protectedIds,
      ...getSyncQueue().map((item) => String(item?.household_id || "").trim()).filter(Boolean)
    ]);
    const recordsById = new Map();
    getRegistrationRecords().forEach((item) => {
      const householdId = String(item?.household_id || "").trim();
      if (householdId) recordsById.set(householdId, item);
    });

    let mergedCount = 0;
    const requiredRecords = [];
    (Array.isArray(payloadItems) ? payloadItems : []).forEach((item) => {
      const record = buildOfflineCacheSafeHouseholdRecord(item);
      if (!record || pendingIds.has(record.household_id)) return;
      const existingRecord = recordsById.get(record.household_id);
      const incomingVersion = Number(record.row_version || record.base_version || 0);
      const existingVersion = Number(existingRecord?.row_version || existingRecord?.base_version || 0);
      if (existingRecord && incomingVersion > 0 && existingVersion > incomingVersion) return;
      if (
        existingRecord
        && incomingVersion === existingVersion
        && getRecordTimestamp(existingRecord) > getRecordTimestamp(record)
      ) return;
      recordsById.set(record.household_id, record);
      requiredRecords.push(record);
      mergedCount += 1;
    });

    if (mergedCount > 0) {
      setRegistrationRecords(sortHouseholdLookupRecords(Array.from(recordsById.values())));
      updateLoadExistingButtonVisibility();
    }
    return { mergedCount, requiredRecords };
  };

  const reconcileHouseholdOfflineYear = (year, serverIds = new Set(), protectedIds = new Set()) => {
    const safeYear = Number.parseInt(String(year || ""), 10);
    if (!isValidRecordYear(safeYear)) return { removedCount: 0, removedSnapshotIds: [] };
    const pendingIds = new Set([
      ...protectedIds,
      ...getSyncQueue().map((item) => String(item?.household_id || "").trim()).filter(Boolean)
    ]);
    const records = getRegistrationRecords();
    const removedSnapshotIds = [];
    const nextRecords = records.filter((record) => {
      const householdId = String(record?.household_id || "").trim();
      const recordYear = Number(record?.record_year || getHouseholdYearFromId(householdId));
      if (recordYear !== safeYear || record?.offline_snapshot !== true) return true;
      const shouldKeep = serverIds.has(householdId) || pendingIds.has(householdId);
      if (!shouldKeep && householdId) removedSnapshotIds.push(householdId);
      return shouldKeep;
    });
    const removedCount = records.length - nextRecords.length;
    if (removedCount > 0) {
      setRegistrationRecords(nextRecords);
    }
    return { removedCount, removedSnapshotIds };
  };

  const ensureOfflineRegistrationRecordsPersisted = async ({
    requiredRecords = [],
    removedSnapshotIds = []
  } = {}) => {
    if (typeof localStorage.flush === "function") {
      await localStorage.flush();
    }
    if (typeof localStorage.getPersistedValue !== "function") return;
    const persistedValue = await localStorage.getPersistedValue(REGISTRATION_RECORDS_KEY);
    if (persistedValue === null) {
      throw new Error("Offline household storage is unavailable.");
    }
    let persistedRecords = [];
    try {
      const parsed = JSON.parse(persistedValue);
      persistedRecords = Array.isArray(parsed) ? parsed : [];
    } catch {
      throw new Error("Household records could not be saved for offline use.");
    }
    const persistedById = new Map(
      persistedRecords.map((record) => [String(record?.household_id || "").trim(), record])
    );
    const requiredRecordsPersisted = requiredRecords.every((requiredRecord) => {
      const householdId = String(requiredRecord?.household_id || "").trim();
      const persistedRecord = persistedById.get(householdId);
      if (!householdId || !persistedRecord) return false;
      const requiredVersion = Number(requiredRecord?.row_version || requiredRecord?.base_version || 0);
      const persistedVersion = Number(persistedRecord?.row_version || persistedRecord?.base_version || 0);
      if (requiredVersion > 0 && persistedVersion < requiredVersion) return false;
      if (persistedVersion === requiredVersion) {
        return getRecordTimestamp(persistedRecord) >= getRecordTimestamp(requiredRecord);
      }
      return true;
    });
    const removedSnapshotsPersisted = removedSnapshotIds.every((householdId) => {
      const persistedRecord = persistedById.get(String(householdId || "").trim());
      return !persistedRecord || persistedRecord.offline_snapshot !== true;
    });
    if (!requiredRecordsPersisted || !removedSnapshotsPersisted) {
      throw new Error("Household records could not be saved for offline use.");
    }
  };

  const fetchHouseholdOfflinePage = async ({ year, afterId = 0 } = {}) => {
    const safeYear = Number.parseInt(String(year || ""), 10);
    if (!isValidRecordYear(safeYear)) {
      return { items: [], count: 0, limit: HOUSEHOLD_OFFLINE_PAGE_SIZE, after_id: afterId, next_after_id: afterId, has_more: false };
    }

    const params = new URLSearchParams({
      action: "list_household_offline_records",
      year: String(safeYear),
      limit: String(HOUSEHOLD_OFFLINE_PAGE_SIZE),
      after_id: String(Math.max(0, Number.parseInt(String(afterId || 0), 10) || 0))
    });
    const response = await fetch(`${SYNC_ENDPOINT}?${params.toString()}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store"
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok || !payload || payload.success !== true) {
      const message = payload && payload.error
        ? String(payload.error)
        : `Unable to prepare offline household records (${response.status}).`;
      const error = new Error(message);
      error.status = Number(response.status || 0);
      throw error;
    }
    return payload.data && typeof payload.data === "object"
      ? payload.data
      : { items: [], count: 0, limit: HOUSEHOLD_OFFLINE_PAGE_SIZE, after_id: afterId, next_after_id: afterId, has_more: false };
  };

  const refreshHouseholdOfflineYear = (year, { force = false, protectedIds = new Set() } = {}) => {
    const safeYear = Number.parseInt(String(year || ""), 10);
    if (!isValidRecordYear(safeYear) || !isAppOnline()) {
      return Promise.resolve(0);
    }

    const cacheKey = String(safeYear);
    const lastWarmAt = Number(householdOfflineWarmTimestamps.get(cacheKey) || 0);
    if (!force && lastWarmAt > 0 && (Date.now() - lastWarmAt) < HOUSEHOLD_OFFLINE_CACHE_TTL_MS) {
      return Promise.resolve(0);
    }
    if (householdOfflineWarmPromises.has(cacheKey)) {
      return householdOfflineWarmPromises.get(cacheKey);
    }

    const refreshPromise = (async () => {
      let afterId = 0;
      let cachedCount = 0;
      let keepLoading = true;
      const serverIds = new Set();

      while (keepLoading && isAppOnline()) {
        const data = await fetchHouseholdOfflinePage({ year: safeYear, afterId });
        const items = Array.isArray(data?.items) ? data.items : [];
        items.forEach((item) => {
          const householdId = String(item?.household_id || item?.record?.household_id || "").trim();
          if (householdId) serverIds.add(householdId);
        });
        const mergeResult = mergeHouseholdOfflineRecords(items, protectedIds);
        cachedCount += mergeResult.mergedCount;
        if (mergeResult.mergedCount > 0) {
          await ensureOfflineRegistrationRecordsPersisted({
            requiredRecords: mergeResult.requiredRecords
          });
        }

        const count = Number.parseInt(String(data?.count ?? items.length), 10) || 0;
        keepLoading = Boolean(data?.has_more) && count > 0;
        const nextAfterId = Math.max(0, Number.parseInt(String(data?.next_after_id || 0), 10) || 0);
        if (keepLoading && nextAfterId <= afterId) {
          throw new Error("Offline household pagination did not advance.");
        }
        afterId = nextAfterId;
      }

      if (!keepLoading) {
        const reconcileResult = reconcileHouseholdOfflineYear(safeYear, serverIds, protectedIds);
        if (reconcileResult.removedCount > 0) {
          await ensureOfflineRegistrationRecordsPersisted({
            removedSnapshotIds: reconcileResult.removedSnapshotIds
          });
        }
        householdOfflineWarmTimestamps.set(cacheKey, Date.now());
      }
      return cachedCount;
    })().finally(() => {
      householdOfflineWarmPromises.delete(cacheKey);
    });

    householdOfflineWarmPromises.set(cacheKey, refreshPromise);
    return refreshPromise;
  };

  const warmHouseholdOfflineCache = ({ force = false, years = null } = {}) => {
    if (!isAppOnline()) return Promise.resolve(0);
    const protectedIds = new Set(
      getSyncQueue().map((item) => String(item?.household_id || "").trim()).filter(Boolean)
    );
    const isAllYearsWarm = !Array.isArray(years);
    const previouslyCachedYears = isAllYearsWarm
      ? Array.from(new Set([...getCachedHouseholdYears(), ...getOfflineLookupYears()]))
      : [];
    if (
      isAllYearsWarm
      && !force
      && householdOfflineWarmAllAt > 0
      && (Date.now() - householdOfflineWarmAllAt) < HOUSEHOLD_OFFLINE_CACHE_TTL_MS
    ) {
      return Promise.resolve(0);
    }
    if (isAllYearsWarm && householdOfflineWarmAllPromise) {
      return householdOfflineWarmAllPromise;
    }

    householdOfflineWarmActiveCount += 1;
    updateSyncStatus();
    const warmPromise = (async () => {
      const serverYears = isAllYearsWarm ? await fetchLoadHouseholdYears() : [];
      const availableYears = isAllYearsWarm
        ? [...previouslyCachedYears, ...serverYears]
        : years;
      const normalizedYears = Array.from(new Set(
        (Array.isArray(availableYears) ? availableYears : [])
          .map((year) => Number.parseInt(String(year || ""), 10))
          .filter((year) => isValidRecordYear(year))
      ));
      normalizedYears.sort((left, right) => {
        if (left === targetRecordYear) return -1;
        if (right === targetRecordYear) return 1;
        return right - left;
      });

      let cachedCount = 0;
      let completed = true;
      for (const year of normalizedYears) {
        if (!isAppOnline()) {
          completed = false;
          break;
        }
        cachedCount += await refreshHouseholdOfflineYear(year, { force, protectedIds });
      }
      if (isAllYearsWarm && completed) {
        householdOfflineWarmAllAt = Date.now();
      }
      return cachedCount;
    })().finally(() => {
      householdOfflineWarmActiveCount = Math.max(0, householdOfflineWarmActiveCount - 1);
      updateSyncStatus();
    });

    if (!isAllYearsWarm) return warmPromise;
    householdOfflineWarmAllPromise = warmPromise.finally(() => {
      householdOfflineWarmAllPromise = null;
    });
    return householdOfflineWarmAllPromise;
  };

  const hydrateDraftFromHouseholdRecord = async (sourceRecord, { cacheRecord = false } = {}) => {
    const record = normalizeLookupHouseholdRecord(sourceRecord);
    if (!record) {
      return false;
    }
    const cacheSafeRecord = { ...record };
    [
      "photo",
      "photo_url",
      "photo_data",
      "household_photo",
      "household_photo_url",
      "household_photo_data"
    ].forEach((field) => delete cacheSafeRecord[field]);

    const headRaw = record.head && typeof record.head === "object" ? { ...record.head } : {};
    const householdZone = normalizeZoneLabel(record.zone || headRaw.zone);
    const householdPhotoId = normalizePhotoId(record.household_photo_id);
    const headProfilePhotoId = normalizePhotoId(headRaw.profile_photo_id);
    [
      "photo",
      "photo_url",
      "photo_data",
      "profile_photo",
      "profile_photo_url",
      "profile_photo_data",
      "profile_photo_id"
    ].forEach((field) => delete headRaw[field]);
    const head = {
      ...headRaw,
      zone: householdZone
    };
    const members = Array.isArray(record.members)
      ? record.members
        .filter((row) => row && typeof row === "object")
        .map((row) => {
          const member = { ...row };
          [
            "photo",
            "photo_url",
            "photo_data",
            "profile_photo",
            "profile_photo_url",
            "profile_photo_data"
          ].forEach((field) => delete member[field]);
          return {
            ...member,
            zone: normalizeZoneLabel(member.zone || householdZone),
            profile_photo_id: normalizePhotoId(member.profile_photo_id)
          };
        })
      : [];

    const removedMembers = Array.isArray(record.removed_members)
      ? record.removed_members.filter((row) => row && typeof row === "object")
      : [];

    await localStorage.setItem(HEAD_KEY, JSON.stringify(head));
    await writePhotoDraftId(HOUSEHOLD_PHOTO_ID_KEY, householdPhotoId);
    await writePhotoDraftId(HEAD_PROFILE_PHOTO_ID_KEY, headProfilePhotoId);
    setMembers(members);
    setRemovedMembers(removedMembers);

    if (cacheRecord) {
      upsertRegistrationRecord({
        ...cacheSafeRecord,
        photo_schema_version: 1,
        household_photo_id: householdPhotoId,
        head: {
          ...head,
          profile_photo_id: headProfilePhotoId
        },
        members,
        removed_members: removedMembers,
        zone: householdZone,
        head_name: buildHeadNameFromRecord({ ...record, head }) || "Unnamed household head",
        member_count: Math.max(Number(record.member_count || 0), members.length + 1)
      });
    }

    if (typeof localStorage.flush === "function") {
      await localStorage.flush();
    }

    return true;
  };

  const hydrateEditModeFromServerIfNeeded = async () => {
    if (!isEditMode || !editHouseholdId) return;
    if (getMembers().length > 0 || hasHeadDraft()) return;

    const storedRecord = getStoredHouseholdRecord(editHouseholdId);
    const hasPendingRecord = getSyncQueue().some(
      (item) => String(item?.household_id || "").trim() === editHouseholdId
    );
    if (storedRecord && (hasPendingRecord || !isAppOnline())) {
      await hydrateDraftFromHouseholdRecord(storedRecord);
      return;
    }

    try {
      const payload = await fetchHouseholdRecordFromServer(editHouseholdId);
      const serverRecord = buildCachedHouseholdRecordFromPayload(payload);
      if (serverRecord) {
        await hydrateDraftFromHouseholdRecord(serverRecord, { cacheRecord: true });
        return;
      }
    } catch (error) {
      const authoritativeFailure = [401, 403, 404].includes(Number(error?.status || 0));
      if (storedRecord && !authoritativeFailure) {
        await hydrateDraftFromHouseholdRecord(storedRecord);
        showSyncToast("Loaded the cached household because the server is unavailable.", "warning", "Offline Copy");
        return;
      }
      const message = error instanceof Error ? error.message : "Unable to load edit record from server.";
      showSyncToast(message, "warning", "Load Warning");
    }
  };

  const clearRegistration = async () => {
    suppressHeadDraftSave = true;
    try {
      document.getElementById("censusForm").reset();
      await clearRegistrationDraftState();
      await resetRegistrationPhotoControllers();
      renderMembers();
      updateAddMemberState();
      updateAgeField();
      updatePregnantVisibility();
      updateHeadEducationVisibility();
    } finally {
      suppressHeadDraftSave = false;
    }
  };

  const zoneInput = document.querySelector('[name="zone"]');
  const headFields = [
    document.querySelector('input[name="first_name"]'),
    document.querySelector('input[name="last_name"]'),
    document.getElementById("sex"),
    document.getElementById("birthday"),
    document.querySelector('select[name="civil_status"]'),
    document.querySelector('input[name="contact"]'),
    document.querySelector('input[name="address"]'),
    zoneInput
  ].filter(Boolean);

  const isHeadComplete = () => {
    return headFields.every((field) => String(field.value || "").trim() !== "");
  };

  const updateAddMemberState = () => {
    if (!addMemberBtn) return;
    const enabled = isHeadComplete();
    addMemberBtn.setAttribute("aria-disabled", String(!enabled));
    addMemberBtn.classList.toggle("is-disabled", !enabled);
  };

  headFields.forEach((field) => {
    field.addEventListener("input", updateAddMemberState);
    field.addEventListener("change", updateAddMemberState);
  });

  if (zoneInput) {
    const normalizeZoneInputValue = () => {
      const normalized = normalizeZoneLabel(zoneInput.value);
      if (zoneInput.value !== normalized) {
        zoneInput.value = normalized;
      }
    };
    zoneInput.addEventListener("change", () => {
      normalizeZoneInputValue();
      saveHeadData();
    });
    zoneInput.addEventListener("blur", () => {
      normalizeZoneInputValue();
      saveHeadData();
    });
  }

  if (birthdayInput) {
    birthdayInput.addEventListener("input", updateAgeField);
    birthdayInput.addEventListener("change", updateAgeField);
  }

  if (sexInput) {
    sexInput.addEventListener("input", updatePregnantVisibility);
    sexInput.addEventListener("change", updatePregnantVisibility);
  }

  const headEduEl = headEducationSelect || (censusForm ? censusForm.querySelector('[name="education"]') : null);
  if (headEduEl) {
    headEduEl.addEventListener("input", () => {
      updateHeadEducationVisibility();
      saveHeadData();
    });
    headEduEl.addEventListener("change", () => {
      updateHeadEducationVisibility();
      saveHeadData();
    });
  }

  if (censusForm) {
    censusForm.addEventListener("input", saveHeadData);
    censusForm.addEventListener("change", saveHeadData);
  }

  if (addMemberBtn) {
    addMemberBtn.addEventListener("click", async (event) => {
      event.preventDefault();
      if (!requireRegistrationPhotosIdle()) {
        return;
      }
      if (!isHeadComplete()) {
        addMemberBlockedModal?.show();
        return;
      }

      saveHeadData();
      if (typeof localStorage.flush === "function") {
        await localStorage.flush();
      }
      const nextUrl = buildMemberFormUrl();
      window.location.href = nextUrl.toString();
    });
  }

  const renderMemberModal = (member) => {
    revokePhotoObjectUrlSet(memberModalPhotoObjectUrls);
    const listValue = (value) => {
      if (Array.isArray(value)) return value.join(", ");
      return value || "";
    };

    const rows = [
      { label: "Name", value: `${member.first_name || ""} ${member.middle_name || ""} ${member.last_name || ""} ${member.extension_name || ""}` },
      { label: "Birthday", value: member.birthday },
      { label: "Age", value: member.age },
      { label: "Sex/Gender", value: member.sex },
      { label: "Civil Status", value: member.civil_status },
      { label: "Citizenship", value: member.citizenship },
      { label: "Religion", value: member.religion },
      { label: "Height", value: member.height ? `${member.height} cm` : "" },
      { label: "Weight", value: member.weight ? `${member.weight} kg` : "" },
      { label: "Blood Type", value: member.blood_type },
      { label: "Pregnant", value: member.pregnant },
      { label: "Contact", value: member.contact },
      { label: "Address", value: member.address },
      { label: "Zone", value: member.zone },
      { label: "Barangay", value: member.barangay },
      { label: "City", value: member.city },
      { label: "Province", value: member.province },
      { label: "Education", value: member.education },
      ...(String(member.education || "").trim().toLowerCase() === "no formal education" ? [] : [
        { label: "Degree/Course", value: member.degree },
        { label: "School Name", value: member.school_name },
        { label: "School Type", value: member.school_type },
        { label: "Drop Out", value: member.dropout },
        { label: "Out of School Youth", value: member.osy },
        { label: "Currently Studying", value: member.currently_studying },
      ]),
      { label: "Occupation", value: member.occupation },
      { label: "Employment Status", value: member.employment_status },
      { label: "Work Type", value: member.work_type },
      { label: "Monthly Income", value: member.monthly_income },
      { label: "4Ps", value: member.four_ps },
      { label: "Senior Citizen", value: member.senior },
      { label: "Solo Parent", value: member.solo_parent },
      { label: "PWD", value: member.pwd },
      { label: "IP", value: member.ip },
      { label: "Registered Voter", value: member.voter },
      { label: "Precinct", value: member.precinct },
      { label: "SSS", value: member.sss },
      { label: "PhilHealth", value: member.philhealth },
      { label: "GSIS", value: member.gsis },
      { label: "TIN", value: member.tin },
      { label: "PhilSys ID", value: member.philid },
      { label: "Driver's License", value: member.driver_license },
      { label: "Passport", value: member.passport },
      { label: "Relationship to Head", value: member.relation_to_head }
    ];

    const list = rows
      .filter(row => row.value)
      .map(row => `
        <div class="member-detail-row">
          <span class="member-detail-label">${escapeHtml(row.label)}</span>
          <span class="member-detail-value">${escapeHtml(row.value)}</span>
        </div>
      `)
      .join("");

    const memberName = [
      member.first_name,
      member.middle_name,
      member.last_name,
      member.extension_name
    ].map((part) => String(part || "").trim()).filter(Boolean).join(" ") || "Household member";
    const memberMeta = [
      member.relation_to_head,
      member.sex,
      member.age ? `${member.age} yrs` : ""
    ].filter(Boolean).join(" | ") || "Member details";
    const profile = `
      <div class="member-modal-profile">
        ${buildPhotoAvatarMarkup({
          photoId: member.profile_photo_id,
          className: "member-modal-profile-avatar",
          alt: `${memberName} profile photo`,
          iconClass: "bi-person-fill"
        })}
        <div class="member-modal-profile-copy">
          <div class="member-modal-profile-name">${escapeHtml(memberName)}</div>
          <div class="member-modal-profile-meta">${escapeHtml(memberMeta)}</div>
        </div>
      </div>
    `;

    memberModalBody.innerHTML = `${profile}${list || "<p class=\"text-muted\">No details provided.</p>"}`;
    void hydratePhotoAvatars(memberModalBody, memberModalPhotoObjectUrls);
  };

  const renderMembers = () => {
    revokePhotoObjectUrlSet(sidebarPhotoObjectUrls);
    const members = getMembers();
    if (memberCount) memberCount.textContent = members.length;
    if (sidebarMemberCount) sidebarMemberCount.textContent = members.length;
    syncHouseholdCounts(members);

    if (membersContainer) {
      if (!members.length) {
        membersContainer.innerHTML = '<p class="text-muted member-empty">No members added yet.</p>';
      }
    }

    if (sidebarMembersList) {
      if (!members.length) {
        sidebarMembersList.innerHTML = '<p class="sidebar-member-empty">No members yet.</p>';
      } else {
        sidebarMembersList.innerHTML = members.map((member, index) => {
          const name = `${member.first_name || ""} ${member.last_name || ""}`.trim();
          const metaParts = [
            member.sex,
            member.age ? `${member.age} yrs` : "",
            member.relation_to_head
          ].filter(Boolean);
          const label = `Member ${index + 1}`;
          const displayName = name ? `${label} - ${name}` : label;
          return `
            <button type="button" class="sidebar-member-item" data-index="${index}">
              ${buildPhotoAvatarMarkup({
                photoId: member.profile_photo_id,
                className: "sidebar-member-avatar",
                alt: `${displayName} profile photo`,
                iconClass: "bi-person-fill"
              })}
              <span class="sidebar-member-copy">
                <span class="sidebar-member-name">${escapeHtml(displayName)}</span>
                <span class="sidebar-member-meta">${escapeHtml(metaParts.join(" | ") || "Details saved")}</span>
              </span>
            </button>
          `;
        }).join("");
      }
      void hydratePhotoAvatars(sidebarMembersList, sidebarPhotoObjectUrls);
    }

    syncMemberActionButtons(members);

    if (!members.length) {
      return;
    }

    if (membersContainer) {
      membersContainer.innerHTML = members.map((member, index) => {
      const canDeleteMembers = canDeleteMembersInCurrentFlow();
      const name = `${member.first_name || ""} ${member.last_name || ""}`.trim() || `Member ${index + 1}`;
      const metaParts = [
        member.sex,
        member.age ? `${member.age} yrs` : "",
        member.relation_to_head
      ].filter(Boolean);
      return `
        <div class="member-summary">
          <div>
            <div class="member-name">${escapeHtml(name)}</div>
            <div class="member-meta">${escapeHtml(metaParts.join(" • ") || "Details saved")}</div>
          </div>
          <div class="member-summary-actions">
            <button type="button" class="btn btn-sm btn-outline-primary view-member" data-index="${index}">
              <i class="bi bi-eye"></i> View
            </button>
            ${isEditMode ? `
            <button type="button" class="btn btn-sm btn-outline-warning promote-member" data-index="${index}" title="Make this member the new Household Head">
              <i class="bi bi-arrow-repeat"></i> Make Head
            </button>
            ` : ""}
            ${canDeleteMembers ? `
            <button type="button" class="btn btn-sm btn-danger remove-member" data-index="${index}">
              <i class="bi bi-trash"></i> Delete
            </button>
            ` : ""}
          </div>
        </div>
      `;
      }).join("");
    }
  };

  const buildMemberDisplayName = (member, fallbackIndex = 0) => buildPersonFullName(member, fallbackIndex);

  const openDeleteMemberModal = (memberIndex) => {
    if (!canDeleteMembersInCurrentFlow()) return;
    const members = getMembers();
    const index = Number(memberIndex);
    if (!Number.isInteger(index) || index < 0 || !members[index]) return;

    currentMemberIndex = index;
    const member = members[index];
    const memberName = buildMemberDisplayName(member, index);

    if (deleteMemberModalMessage) {
      deleteMemberModalMessage.textContent = isEditMode
        ? `Select the reason for removing ${memberName} from this household. This will be recorded for Admin/Secretary review.`
        : `Are you sure you want to remove ${memberName} from this household?`;
    }
    if (deleteMemberReasonWrap) {
      deleteMemberReasonWrap.classList.toggle("d-none", !isEditMode);
    }
    if (deleteMemberReasonSelect) {
      deleteMemberReasonSelect.value = "";
      deleteMemberReasonSelect.classList.remove("is-invalid");
    }
    if (deleteMemberOtherReasonWrap) {
      deleteMemberOtherReasonWrap.classList.add("d-none");
    }
    if (deleteMemberReasonNotes) {
      deleteMemberReasonNotes.value = "";
      deleteMemberReasonNotes.classList.remove("is-invalid");
    }
    if (deleteMemberReasonError) {
      deleteMemberReasonError.classList.add("d-none");
    }

    deleteMemberModal?.show();
  };

  if (membersContainer) {
    membersContainer.addEventListener("click", (event) => {
      const viewBtn = event.target.closest(".view-member");
      const removeBtn = event.target.closest(".remove-member");
      if (!viewBtn && !removeBtn) return;

      const members = getMembers();
      const index = Number((viewBtn || removeBtn).dataset.index);
      const member = members[index];
      if (!member) return;

      if (viewBtn) {
        currentMemberIndex = index;
        syncMemberActionButtons(members);
        renderMemberModal(member);
        memberModal?.show();
        return;
      }

      if (!canDeleteMembersInCurrentFlow()) {
        return;
      }

      openDeleteMemberModal(index);
    });
  }

  if (sidebarMembersList) {
    sidebarMembersList.addEventListener("click", (event) => {
      const item = event.target.closest(".sidebar-member-item");
      if (!item) return;

      const members = getMembers();
      const index = Number(item.dataset.index);
      const member = members[index];
      if (!member) return;

      currentMemberIndex = index;
      syncMemberActionButtons(members);
      renderMemberModal(member);
      if (sidebarDrawerMedia.matches) {
        setSidebarOpen(false);
      }
      memberModal?.show();
    });
  }

  memberModalEl?.addEventListener("hidden.bs.modal", () => {
    revokePhotoObjectUrlSet(memberModalPhotoObjectUrls);
  });

  previewModalEl?.addEventListener("hidden.bs.modal", () => {
    revokePhotoObjectUrlSet(previewModalPhotoObjectUrls);
  });

  window.addEventListener("pagehide", () => {
    revokePhotoObjectUrlSet(previewModalPhotoObjectUrls);
    revokePhotoObjectUrlSet(sidebarPhotoObjectUrls);
    revokePhotoObjectUrlSet(memberModalPhotoObjectUrls);
    revokePhotoObjectUrl(householdPhotoPreviewState.objectUrl);
    revokePhotoObjectUrl(headPhotoPreviewState.objectUrl);
    householdPhotoPreviewState.objectUrl = "";
    headPhotoPreviewState.objectUrl = "";
  });

  if (sidebarToggle) {
    sidebarToggle.addEventListener("click", () => {
      const isOpen = document.body.classList.contains("sidebar-open");
      setSidebarOpen(!isOpen);
    });
  }

  if (sidebarOverlay) {
    sidebarOverlay.addEventListener("click", () => {
      setSidebarOpen(false);
    });
  }

  if (sidebar) {
    sidebar.addEventListener("click", (event) => {
      const link = event.target.closest("a");
      if (!link) return;
      if (sidebarDrawerMedia.matches) {
        setSidebarOpen(false);
      }
    });
  }

  document.addEventListener("show.bs.modal", () => {
    if (document.body.classList.contains("sidebar-open")) {
      setSidebarOpen(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setSidebarOpen(false);
      return;
    }

    if (event.key === "Tab"
      && sidebarDrawerMedia.matches
      && document.body.classList.contains("sidebar-open")) {
      const focusable = getSidebarFocusableElements();
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const focusOutsideSidebar = !sidebar?.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || focusOutsideSidebar)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || focusOutsideSidebar)) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  window.addEventListener("resize", () => {
    if (!sidebarDrawerMedia.matches) {
      setSidebarOpen(false, { restoreFocus: false });
    } else {
      syncSidebarAccessibility(document.body.classList.contains("sidebar-open"));
    }
  });

  setSidebarOpen(false, { restoreFocus: false });

  let autoSyncTriggerTimer = null;
  const triggerAutoSyncWhenOnline = async ({ delayMs = 0, forceProbe = true } = {}) => {
    if (autoSyncTriggerTimer) {
      window.clearTimeout(autoSyncTriggerTimer);
      autoSyncTriggerTimer = null;
    }
    const run = async () => {
      clearSyncSuccessState();
      serverReachable = null;
      lastConnectivityProbeAt = 0;
      updateSyncStatus();
      updateLoadExistingButtonVisibility();
      updateOfflineUIState();
      await autoReauthenticateOnline();
      await syncConnectivityState({ force: forceProbe });
      updateSyncStatus();
      updateLoadExistingButtonVisibility();
      updateOfflineUIState();
      if (isAppOnline()) {
        warmDuplicateIndexForYear(targetRecordYear, { force: true });
        void warmHouseholdOfflineCache({ force: true }).catch(() => {});
        flushSyncQueue({ showSuccessState: true });
      }
    };
    if (delayMs > 0) {
      autoSyncTriggerTimer = window.setTimeout(run, delayMs);
    } else {
      await run();
    }
  };

  window.addEventListener("online", async () => {
    updateOfflineUIState();
    await triggerAutoSyncWhenOnline({ delayMs: 250, forceProbe: true });
    window.setTimeout(() => {
      if (getSyncQueue().length > 0) {
        flushSyncQueue({ showSuccessState: true });
      } else if (!isAppOnline()) {
        void triggerAutoSyncWhenOnline({ delayMs: 0, forceProbe: true });
      }
    }, 2000);
    window.setTimeout(() => {
      if (getSyncQueue().length > 0) {
        flushSyncQueue({ showSuccessState: true });
      }
    }, 4500);
  });

  window.addEventListener("offline", () => {
    if (autoSyncTriggerTimer) {
      window.clearTimeout(autoSyncTriggerTimer);
      autoSyncTriggerTimer = null;
    }
    clearSyncSuccessState();
    cancelConnectivityProbe();
    serverReachable = false;
    lastConnectivityProbeAt = Date.now();
    updateSyncStatus();
    updateLoadExistingButtonVisibility();
    updateOfflineUIState();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    void triggerAutoSyncWhenOnline({ delayMs: 250, forceProbe: true });
  });

  window.addEventListener("focus", () => {
    void triggerAutoSyncWhenOnline({ delayMs: 250, forceProbe: true });
  });

  window.setInterval(() => {
    if (document.hidden) {
      return;
    }

    void syncConnectivityState({ force: true }).then(() => {
      updateSyncStatus();
      updateLoadExistingButtonVisibility();
      updateOfflineUIState();
      if (isAppOnline() && getSyncQueue().length > 0) {
        flushSyncQueue({ showSuccessState: true });
      }
    });
  }, CONNECTIVITY_REFRESH_INTERVAL_MS);

  if (syncStatusBadge) {
    syncStatusBadge.addEventListener("click", () => {
      if (!syncStatusBadge.classList.contains("sync-badge-clickable")) return;
      openPendingSyncModal();
    });
    syncStatusBadge.addEventListener("keydown", (event) => {
      if (!syncStatusBadge.classList.contains("sync-badge-clickable")) return;
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openPendingSyncModal();
    });
  }

  if (syncStatusWrap) {
    syncStatusWrap.addEventListener("click", (event) => {
      const actionButton = event.target.closest("button[data-pending-action]");
      if (actionButton) return;
      if (!syncStatusWrap.classList.contains("sync-status-clickable")) return;
      openPendingSyncModal();
    });
    syncStatusWrap.addEventListener("keydown", (event) => {
      if (!syncStatusWrap.classList.contains("sync-status-clickable")) return;
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openPendingSyncModal();
    });
  }

  if (pendingSyncModalEl) {
    pendingSyncModalEl.addEventListener("show.bs.modal", () => {
      renderPendingSyncModal();
    });
  }

  const pendingSyncNowBtn = document.getElementById("pendingSyncNowBtn");
  if (pendingSyncNowBtn) {
    pendingSyncNowBtn.addEventListener("click", async () => {
      pendingSyncNowBtn.disabled = true;
      try {
        await autoReauthenticateOnline();
        await syncConnectivityState({ force: true });
        updateSyncStatus();
        updateLoadExistingButtonVisibility();
        updateOfflineUIState();
        await flushSyncQueue({ showFeedback: true, showSuccessState: true });
        renderPendingSyncModal();
      } finally {
        pendingSyncNowBtn.disabled = false;
      }
    });
  }

  if (pendingSyncList) {
    pendingSyncList.addEventListener("click", async (event) => {
      const actionButton = event.target.closest("button[data-pending-action]");
      if (!actionButton) return;
      if (actionButton.disabled || pendingActionBusy) return;
      const action = String(actionButton.dataset.pendingAction || "").trim();
      const householdId = String(actionButton.dataset.householdId || "").trim();
      if (!action || !householdId) return;

      pendingActionBusy = true;
      renderPendingSyncModal();
      try {
        if (action === "delete") {
          await deletePendingRecord(householdId);
          return;
        }
      } finally {
        pendingActionBusy = false;
        renderPendingSyncModal();
      }
    });
  }

  const handleCancelEdit = async () => {
    if (!requireRegistrationPhotosIdle()) {
      return;
    }
    const returnUrl = buildEditModeReturnUrl();
    if (cancelEditBtn) cancelEditBtn.disabled = true;
    if (loadExistingBtn) loadExistingBtn.disabled = true;
    try {
      await clearRegistrationDraftState();
      window.sessionStorage.removeItem(LOAD_EDIT_CONTEXT_KEY);
      window.location.assign(returnUrl);
    } catch (error) {
      if (cancelEditBtn) cancelEditBtn.disabled = false;
      if (loadExistingBtn) loadExistingBtn.disabled = false;
      const message = error instanceof Error ? error.message : "Unable to clear the current household draft.";
      showSyncToast(message, "danger", "Back to Registration");
    }
  };

  if (cancelEditBtn) {
    cancelEditBtn.addEventListener("click", handleCancelEdit);
  }

  const openReplaceHeadModal = (preselectedMemberIndex = null) => {
    if (!isEditMode || !userCanReplaceHead) return;
    const currentHead = serializeHeadData();
    const currentHeadName = [
      currentHead.first_name,
      currentHead.middle_name,
      currentHead.last_name,
      currentHead.extension_name || currentHead.suffix
    ].filter(Boolean).join(" ").trim() || "Current Household Head";

    if (replaceHeadCurrentName) {
      replaceHeadCurrentName.textContent = currentHeadName;
    }

    const members = getMembers();
    if (replaceHeadMemberSelect) {
      replaceHeadMemberSelect.innerHTML = '<option value="" disabled selected>Select a family member...</option>';
      members.forEach((m, idx) => {
        const mName = [m.first_name, m.last_name].filter(Boolean).join(" ") || `Member ${idx + 1}`;
        const meta = [m.relation_to_head, m.age ? `${m.age} yrs` : "", m.sex].filter(Boolean).join(", ");
        const opt = document.createElement("option");
        opt.value = String(idx);
        opt.textContent = meta ? `${mName} (${meta})` : mName;
        replaceHeadMemberSelect.appendChild(opt);
      });

      if (preselectedMemberIndex !== null && members[preselectedMemberIndex]) {
        replaceHeadMemberSelect.value = String(preselectedMemberIndex);
      }
    }

    const hasMembers = members.length > 0;
    if (replaceHeadNoMembersAlert) {
      replaceHeadNoMembersAlert.classList.toggle("d-none", hasMembers);
    }
    if (replaceHeadFormFields) {
      replaceHeadFormFields.classList.toggle("d-none", !hasMembers);
    }
    if (confirmReplaceHeadBtn) {
      confirmReplaceHeadBtn.disabled = !hasMembers;
    }

    if (replaceHeadReasonSelect) {
      replaceHeadReasonSelect.value = "Deceased";
    }
    if (replaceHeadOtherReasonWrap) {
      replaceHeadOtherReasonWrap.classList.add("d-none");
    }
    if (replaceHeadReasonNotes) {
      replaceHeadReasonNotes.value = "";
      replaceHeadReasonNotes.classList.remove("is-invalid");
    }

    replaceHeadModal?.show();
  };

  if (changeHeadBtn) {
    changeHeadBtn.addEventListener("click", () => {
      openReplaceHeadModal();
    });
  }

  replaceHeadReasonSelect?.addEventListener("change", () => {
    const isOther = replaceHeadReasonSelect.value === "Other";
    if (replaceHeadOtherReasonWrap) {
      replaceHeadOtherReasonWrap.classList.toggle("d-none", !isOther);
      if (isOther) {
        replaceHeadReasonNotes?.focus();
      }
    }
  });

  if (confirmReplaceHeadBtn) {
    confirmReplaceHeadBtn.addEventListener("click", async () => {
      const selectedIndexStr = replaceHeadMemberSelect ? replaceHeadMemberSelect.value : "";
      if (selectedIndexStr === "") {
        window.alert("Please select a family member to replace the Household Head.");
        return;
      }
      const memberIdx = Number.parseInt(selectedIndexStr, 10);
      const members = getMembers();
      if (!Number.isInteger(memberIdx) || memberIdx < 0 || !members[memberIdx]) {
        window.alert("Invalid member selected.");
        return;
      }

      const reasonVal = replaceHeadReasonSelect ? replaceHeadReasonSelect.value : "Deceased";
      const notesVal = replaceHeadReasonNotes ? replaceHeadReasonNotes.value.trim() : "";

      if (reasonVal === "Other" && !notesVal) {
        if (replaceHeadReasonNotes) {
          replaceHeadReasonNotes.classList.add("is-invalid");
          replaceHeadReasonNotes.focus();
        }
        return;
      }
      if (replaceHeadReasonNotes) {
        replaceHeadReasonNotes.classList.remove("is-invalid");
      }

      const chosenMember = members[memberIdx];
      const currentHead = serializeHeadData();

      // 1. Move old head to removed_members
      const oldHeadFullName = [
        currentHead.first_name,
        currentHead.middle_name,
        currentHead.last_name,
        currentHead.extension_name || currentHead.suffix
      ].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();

      const removedList = getRemovedMembers();
      removedList.push({
        client_member_id: `rm_${Date.now()}_head`,
        resident_code: currentHead.resident_code || "",
        full_name: oldHeadFullName || "Previous Household Head",
        first_name: currentHead.first_name || "",
        middle_name: currentHead.middle_name || "",
        last_name: currentHead.last_name || "",
        suffix: currentHead.extension_name || currentHead.suffix || "",
        relation_to_head: "Previous Head",
        sex: currentHead.sex || "",
        age: currentHead.age || "",
        reason: reasonVal,
        notes: notesVal,
        removed_at: new Date().toISOString()
      });
      setRemovedMembers(removedList);

      // 2. Remove chosen member from members list
      members.splice(memberIdx, 1);
      setMembers(members);

      // 3. Populate censusForm with chosenMember's personal data
      const headFieldsToTransfer = [
        "first_name", "middle_name", "last_name", "extension_name",
        "birthday", "age", "sex", "civil_status", "contact",
        "citizenship", "religion", "blood_type", "height", "weight",
        "occupation", "employment_status", "work_type", "monthly_income",
        "education", "degree", "school_name", "school_type", "dropout",
        "osy", "currently_studying", "4ps", "pwd", "senior", "solo_parent",
        "ip", "voter", "precinct", "sss", "philhealth", "gsis", "tin",
        "philid", "driver_license", "passport", "resident_code"
      ];

      headFieldsToTransfer.forEach((fieldName) => {
        const val = chosenMember[fieldName];
        if (fieldName === "contact") {
          const contactInput = censusForm.elements.contact || document.getElementById("contactNumber");
          if (contactInput && val !== undefined) {
            contactInput.value = val;
            contactInput.dispatchEvent(new Event("input", { bubbles: true }));
          }
          return;
        }
        const el = censusForm.elements[fieldName];
        if (el) {
          if (el.type === "radio") {
            const radios = censusForm.elements[fieldName];
            if (radios && radios.length) {
              Array.from(radios).forEach((r) => { r.checked = (r.value === val); });
            }
          } else {
            el.value = (val !== undefined && val !== null) ? val : "";
          }
        }
      });

      if (censusForm.elements.pregnant) {
        const pregVal = chosenMember.pregnant || "No";
        const pregRadios = censusForm.elements.pregnant;
        if (pregRadios.length) {
          Array.from(pregRadios).forEach((r) => { r.checked = (r.value === pregVal); });
        }
      }

      if (censusForm.elements.relation_to_head) {
        censusForm.elements.relation_to_head.value = "Head";
      }

      // Transfer profile photo
      try {
        await writePhotoDraftId(HEAD_PROFILE_PHOTO_ID_KEY, chosenMember.profile_photo_id || "");
        await syncPhotoControllersFromDraft();
      } catch {
        // Ignore photo sync errors
      }

      // 4. Save head draft and update UI
      saveHeadData();
      renderMembers();
      updateAgeField();
      updatePregnantVisibility();
      updateHeadEducationVisibility();

      replaceHeadModal?.hide();

      const newHeadName = [chosenMember.first_name, chosenMember.last_name].filter(Boolean).join(" ");
      showSyncToast(
        `${newHeadName} is now the new Household Head. Click "Update Household" to save the changes.`,
        "success",
        "Household Head Replaced"
      );
    });
  }

  // Handle click on promote-member button inside member list
  document.addEventListener("click", (event) => {
    const promoteBtn = event.target.closest(".promote-member");
    if (promoteBtn) {
      const idx = Number.parseInt(promoteBtn.dataset.index, 10);
      if (Number.isInteger(idx)) {
        openReplaceHeadModal(idx);
      }
    }
  });

  const openDissolveHouseholdModal = () => {
    if (!isEditMode || !editHouseholdId || !userCanDissolve) return;
    const currentHead = serializeHeadData();
    const currentHeadName = [
      currentHead.first_name,
      currentHead.middle_name,
      currentHead.last_name,
      currentHead.extension_name || currentHead.suffix
    ].filter(Boolean).join(" ").trim() || "Current Household Head";

    if (dissolveHouseholdIdLabel) {
      dissolveHouseholdIdLabel.textContent = editHouseholdId;
    }
    if (dissolveHouseholdHeadLabel) {
      dissolveHouseholdHeadLabel.textContent = currentHeadName;
    }
    if (dissolveReasonSelect) {
      dissolveReasonSelect.value = "Head Deceased (No Remaining Members)";
    }
    if (dissolveOtherReasonWrap) {
      dissolveOtherReasonWrap.classList.add("d-none");
    }
    if (dissolveReasonNotes) {
      dissolveReasonNotes.value = "";
      dissolveReasonNotes.classList.remove("is-invalid");
    }
    if (dissolveErrorAlert) {
      dissolveErrorAlert.classList.add("d-none");
      dissolveErrorAlert.textContent = "";
    }
    if (confirmDissolveHouseholdBtn) {
      confirmDissolveHouseholdBtn.disabled = false;
      confirmDissolveHouseholdBtn.innerHTML = '<i class="bi bi-trash"></i> Confirm Dissolve';
    }

    dissolveHouseholdModal?.show();
  };

  if (dissolveHouseholdBtn) {
    dissolveHouseholdBtn.addEventListener("click", () => {
      openDissolveHouseholdModal();
    });
  }

  if (replaceHeadToDissolveBtn) {
    replaceHeadToDissolveBtn.addEventListener("click", () => {
      replaceHeadModal?.hide();
      window.setTimeout(() => {
        openDissolveHouseholdModal();
      }, 250);
    });
  }

  dissolveReasonSelect?.addEventListener("change", () => {
    const isOther = String(dissolveReasonSelect.value || "").startsWith("Other");
    if (dissolveOtherReasonWrap) {
      dissolveOtherReasonWrap.classList.toggle("d-none", !isOther);
      if (isOther) {
        dissolveReasonNotes?.focus();
      }
    }
  });

  if (confirmDissolveHouseholdBtn) {
    confirmDissolveHouseholdBtn.addEventListener("click", async () => {
      if (!isEditMode || !editHouseholdId || !userCanDissolve) return;

      if (!isAppOnline()) {
        if (dissolveErrorAlert) {
          dissolveErrorAlert.textContent = "Dissolving a household requires an internet connection. Please check your network and try again.";
          dissolveErrorAlert.classList.remove("d-none");
        }
        return;
      }

      const reasonVal = dissolveReasonSelect ? dissolveReasonSelect.value.trim() : "";
      const notesVal = dissolveReasonNotes ? dissolveReasonNotes.value.trim() : "";

      if (reasonVal.startsWith("Other") && !notesVal) {
        if (dissolveReasonNotes) {
          dissolveReasonNotes.classList.add("is-invalid");
          dissolveReasonNotes.focus();
        }
        if (dissolveErrorAlert) {
          dissolveErrorAlert.textContent = "Please specify the reason for dissolving this household.";
          dissolveErrorAlert.classList.remove("d-none");
        }
        return;
      }

      if (dissolveReasonNotes) {
        dissolveReasonNotes.classList.remove("is-invalid");
      }
      if (dissolveErrorAlert) {
        dissolveErrorAlert.classList.add("d-none");
      }

      confirmDissolveHouseholdBtn.disabled = true;
      confirmDissolveHouseholdBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span> Dissolving...';

      try {
        const headers = {
          "Content-Type": "application/json"
        };
        if (csrfToken) {
          headers["X-CSRF-Token"] = csrfToken;
        }

        const response = await fetch(SYNC_ENDPOINT, {
          method: "POST",
          credentials: "same-origin",
          headers,
          body: JSON.stringify({
            action: "delete_household",
            household_id: editHouseholdId,
            reason: reasonVal,
            notes: notesVal
          })
        });

        let payload = {};
        try {
          payload = await response.json();
        } catch {
          payload = {};
        }

        if (!response.ok || payload.success !== true) {
          const errorMsg = payload?.error || ("Failed to dissolve household (HTTP " + response.status + ")");
          throw new Error(errorMsg);
        }

        // Clean up client-side records and draft state
        removeRegistrationRecord(editHouseholdId);
        removeSyncRecord(editHouseholdId);
        try {
          window.sessionStorage.removeItem(LOAD_EDIT_CONTEXT_KEY);
        } catch {}
        await clearRegistrationDraftState();

        dissolveHouseholdModal?.hide();

        showSyncToast(
          "Household " + editHouseholdId + " has been dissolved and removed from the active registry.",
          "success",
          "Household Dissolved"
        );

        const returnUrl = (currentRole && currentRole !== "staff" && editReturnSource === "household-view")
          ? "households.php"
          : ("registration.php?year=" + (targetRecordYear || new Date().getFullYear()));

        window.setTimeout(() => {
          window.location.assign(returnUrl);
        }, 900);
      } catch (err) {
        if (dissolveErrorAlert) {
          dissolveErrorAlert.textContent = err.message || "An error occurred while dissolving the household.";
          dissolveErrorAlert.classList.remove("d-none");
        }
        confirmDissolveHouseholdBtn.disabled = false;
        confirmDissolveHouseholdBtn.innerHTML = '<i class="bi bi-trash"></i> Confirm Dissolve';
      }
    });
  }

  if (actionMoreBtn) {
    actionMoreBtn.addEventListener("click", () => {
      if (sheetReplaceHeadBtn) {
        sheetReplaceHeadBtn.classList.toggle("d-none", !isEditMode || !userCanReplaceHead);
      }
      if (sheetDissolveBtn) {
        sheetDissolveBtn.classList.toggle("d-none", !isEditMode || !userCanDissolve);
      }
      if (sheetDissolveDivider) {
        sheetDissolveDivider.classList.toggle("d-none", !isEditMode || !userCanDissolve);
      }
      moreActionsModal?.show();
    });
  }

  if (sheetReplaceHeadBtn) {
    sheetReplaceHeadBtn.addEventListener("click", () => {
      moreActionsModal?.hide();
      window.setTimeout(() => {
        openReplaceHeadModal();
      }, 250);
    });
  }

  if (sheetPreviewBtn) {
    sheetPreviewBtn.addEventListener("click", () => {
      moreActionsModal?.hide();
      previewBtn?.click();
    });
  }

  if (sheetDissolveBtn) {
    sheetDissolveBtn.addEventListener("click", () => {
      moreActionsModal?.hide();
      window.setTimeout(() => {
        openDissolveHouseholdModal();
      }, 250);
    });
  }

  if (backToHouseholdsBtn) {
    backToHouseholdsBtn.addEventListener("click", async (event) => {
      event.preventDefault();
      if (!requireRegistrationPhotosIdle()) {
        return;
      }
      backToHouseholdsBtn.classList.add("disabled");
      try {
        await clearRegistrationDraftState();
        window.sessionStorage.removeItem(LOAD_EDIT_CONTEXT_KEY);
      } catch {}
      window.location.assign(backToHouseholdsBtn.href);
    });
  }

  if (loadExistingBtn) {
    loadExistingBtn.addEventListener("click", async () => {
      if (!requireRegistrationPhotosIdle()) {
        return;
      }
      if (isEditMode) {
        await handleCancelEdit();
        return;
      }
      await syncConnectivityState({ force: true });
      if (loadHouseholdSearch) {
        loadHouseholdSearch.value = "";
      }
      loadHouseholdModal?.show();
    });
  }

  if (loadHouseholdModalEl) {
    loadHouseholdModalEl.addEventListener("show.bs.modal", () => {
      if (loadHouseholdSearch) {
        loadHouseholdSearch.value = "";
      }
      void syncLoadHouseholdYearOptions(targetRecordYear);
      if (isAppOnline()) {
        void warmHouseholdOfflineCache({ years: [targetRecordYear] }).catch(() => {});
      }
    });

    loadHouseholdModalEl.addEventListener("shown.bs.modal", () => {
      loadHouseholdSearch?.focus();
    });

    loadHouseholdModalEl.addEventListener("hidden.bs.modal", () => {
      loadHouseholdRequestToken += 1;
    });
  }

  if (loadHouseholdYear) {
    loadHouseholdYear.addEventListener("change", () => {
      setLoadHouseholdPrompt();
      const selectedYear = Number.parseInt(String(loadHouseholdYear.value || ""), 10);
      if (isAppOnline() && isValidRecordYear(selectedYear)) {
        void warmHouseholdOfflineCache({ years: [selectedYear] }).catch(() => {});
      }
    });
  }

  if (loadHouseholdSearchBtn) {
    loadHouseholdSearchBtn.addEventListener("click", () => {
      runLoadHouseholdSearch();
    });
  }

  if (loadHouseholdSearch) {
    loadHouseholdSearch.addEventListener("input", () => {
      const query = String(loadHouseholdSearch.value || "").trim();
      if (query.length === 0) {
        setLoadHouseholdPrompt();
        return;
      }
      clearLoadHouseholdResults({ hideEmpty: true });
      setLoadHouseholdEmptyState(
        "Search ready",
        `Press Search to find matching households in ${loadHouseholdYear?.value || targetRecordYear}.`
      );
      setLoadHouseholdStatus("");
    });

    loadHouseholdSearch.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      runLoadHouseholdSearch();
    });
  }

  if (loadHouseholdResults) {
    loadHouseholdResults.addEventListener("click", async (event) => {
      const resultButton = event.target.closest(".load-household-result");
      if (!resultButton || resultButton.disabled) return;
      const householdId = String(resultButton.dataset.householdId || "").trim();
      const recordYear = Number.parseInt(String(resultButton.dataset.recordYear || ""), 10);
      await openExistingHouseholdForEdit(householdId, recordYear);
    });
  }

  if (typeof localStorage.ready === "function") {
    await localStorage.ready();
  }

  try {
    if (!householdPhotoController || !headProfilePhotoController) {
      throw new Error("Photo capture helper is unavailable.");
    }
    await ensurePhotoStorageReady();
  } catch {
    markRegistrationPhotoCaptureUnavailable();
  }

  await claimRegistrationDraftForCurrentUser();

  if (!isEditMode) {
    consumePreserveDraftFlag();
  }

  await hydrateEditModeFromServerIfNeeded();
  loadHeadData();
  await syncPhotoControllersFromDraft();
  if (registrationPhotoCaptureUnavailable) {
    markRegistrationPhotoCaptureUnavailable();
  }
  updateAgeField();
  renderMembers();
  updateAddMemberState();
  await syncConnectivityState({ force: true });
  updateSyncStatus();
  updateOfflineUIState();
  const quarantinedLegacyQueueCount = getQuarantinedLegacyQueueCount();
  if (quarantinedLegacyQueueCount > 0) {
    showSyncToast(
      `${quarantinedLegacyQueueCount} older pending registration${quarantinedLegacyQueueCount === 1 ? " is" : "s are"} hidden because its account owner cannot be verified.`,
      "warning",
      "Protected Pending Data"
    );
  }
  if (isAppOnline()) {
    warmDuplicateIndexForYear(targetRecordYear, { force: true });
    void warmHouseholdOfflineCache({ force: true }).catch(() => {});
    flushSyncQueue({ showSuccessState: true });
  }

  if (editMemberBtn) {
    editMemberBtn.addEventListener("click", async () => {
      if (!requireRegistrationPhotosIdle()) return;
      if (currentMemberIndex === null) return;
      await localStorage.setItem(EDIT_KEY, String(currentMemberIndex));
      if (typeof localStorage.flush === "function") {
        await localStorage.flush();
      }
      window.location.href = buildMemberFormUrl().toString();
    });
  }

  if (deleteMemberReasonSelect) {
    deleteMemberReasonSelect.addEventListener("change", () => {
      const selectedValue = String(deleteMemberReasonSelect.value || "").trim();
      deleteMemberReasonSelect.classList.remove("is-invalid");
      if (deleteMemberOtherReasonWrap) {
        const isOther = selectedValue === "Other";
        deleteMemberOtherReasonWrap.classList.toggle("d-none", !isOther);
        if (isOther) {
          deleteMemberReasonNotes?.focus();
        } else if (deleteMemberReasonNotes) {
          deleteMemberReasonNotes.value = "";
          deleteMemberReasonNotes.classList.remove("is-invalid");
        }
      }
      if (deleteMemberReasonError && selectedValue) {
        deleteMemberReasonError.classList.add("d-none");
      }
    });
  }

  if (deleteMemberReasonNotes) {
    deleteMemberReasonNotes.addEventListener("input", () => {
      if (String(deleteMemberReasonNotes.value || "").trim()) {
        deleteMemberReasonNotes.classList.remove("is-invalid");
        deleteMemberReasonError?.classList.add("d-none");
      }
    });
  }

  if (deleteMemberBtn) {
    deleteMemberBtn.addEventListener("click", () => {
      if (!canDeleteMembersInCurrentFlow()) return;
      if (currentMemberIndex === null) return;
      openDeleteMemberModal(currentMemberIndex);
    });
  }

  if (deleteMemberConfirm) {
    deleteMemberConfirm.addEventListener("click", () => {
      if (!canDeleteMembersInCurrentFlow()) return;
      if (currentMemberIndex === null) return;
      const members = getMembers();
      const targetMember = members[currentMemberIndex];
      if (!targetMember) return;

      if (isEditMode) {
        const selectedReason = String(deleteMemberReasonSelect?.value || "").trim();
        const reasonNotes = String(deleteMemberReasonNotes?.value || "").trim();
        if (!selectedReason) {
          deleteMemberReasonSelect?.classList.add("is-invalid");
          if (deleteMemberReasonError) {
            deleteMemberReasonError.textContent = "Please select a reason for removing this member.";
            deleteMemberReasonError.classList.remove("d-none");
          }
          deleteMemberReasonSelect?.focus();
          return;
        }
        if (selectedReason === "Other" && !reasonNotes) {
          deleteMemberReasonNotes?.classList.add("is-invalid");
          if (deleteMemberReasonError) {
            deleteMemberReasonError.textContent = "Please specify the reason for removing this member.";
            deleteMemberReasonError.classList.remove("d-none");
          }
          deleteMemberReasonNotes?.focus();
          return;
        }
        deleteMemberReasonSelect?.classList.remove("is-invalid");
        deleteMemberReasonNotes?.classList.remove("is-invalid");
        if (deleteMemberReasonError) {
          deleteMemberReasonError.classList.add("d-none");
        }

        const resolvedReason = selectedReason === "Other" ? `Other: ${reasonNotes}` : selectedReason;
        const memberFullName = buildMemberDisplayName(targetMember, currentMemberIndex);
        const removedEntries = getRemovedMembers();
        removedEntries.unshift({
          removal_id: createClientRecordId(),
          resident_code: String(targetMember.resident_code || targetMember.resident_id || "").trim(),
          client_member_id: String(targetMember.client_member_id || "").trim(),
          full_name: memberFullName,
          relation_to_head: String(targetMember.relation_to_head || "").trim(),
          sex: String(targetMember.sex || "").trim(),
          age: String(targetMember.age || "").trim(),
          reason: resolvedReason,
          notes: "",
          removed_at: new Date().toISOString(),
          removed_by_username: currentSessionUsername || "",
          removed_by_name: currentSessionFullName || currentSessionUsername || "Registration Staff",
          removed_by_role: currentRole || "staff"
        });
        setRemovedMembers(removedEntries);
      }

      const removedPhotoId = normalizePhotoId(targetMember.profile_photo_id);
      members.splice(currentMemberIndex, 1);
      setMembers(members);
      renderMembers();
      void removeLocalPhotoIfUnreferenced(removedPhotoId);
      currentMemberIndex = null;
      syncMemberActionButtons(members);
      deleteMemberModal?.hide();
      memberModal?.hide();
    });
  }

  if (previewBtn) {
    previewBtn.addEventListener("click", async () => {
      if (!requireRegistrationPhotosIdle()) return;
      previewBtn.disabled = true;
      try {
        await renderPreview();
        bootstrap.Modal.getOrCreateInstance(previewModalEl).show();
      } finally {
        previewBtn.disabled = false;
      }
    });
  }
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      if (!requireRegistrationPhotosIdle()) return;
      clearModal?.show();
    });
  }
  if (saveBtn) {
    saveBtn.addEventListener("click", () => {
      if (!requireRegistrationPhotosIdle()) return;
      if (censusForm && !censusForm.reportValidity()) {
        return;
      }
      if (!ensureMemberRequirementForSave(getMembers().length, { closeSaveModal: true })) {
        return;
      }
      saveModal?.show();
    });
  }

  const soloHouseholdCheckEl = document.getElementById("soloHouseholdCheck");
  const confirmSoloHouseholdBtnEl = document.getElementById("confirmSoloHouseholdBtn");
  const memberRequiredAddMemberBtnEl = document.getElementById("memberRequiredAddMemberBtn");

  if (soloHouseholdCheckEl) {
    soloHouseholdCheckEl.addEventListener("change", () => {
      const members = getMembers();
      if (soloHouseholdCheckEl.checked && members.length > 0) {
        showSyncToast("Notice: Household members are already listed. If the Head lives alone, please remove other members from the Members tab.", "info", "Single-Person Household");
      }
      syncHouseholdCounts(members);
      saveHeadData();
    });
  }

  if (memberRequiredAddMemberBtnEl) {
    memberRequiredAddMemberBtnEl.addEventListener("click", async (event) => {
      event.preventDefault();
      if (!requireRegistrationPhotosIdle()) {
        return;
      }
      if (!isHeadComplete()) {
        memberRequiredModal?.hide();
        addMemberBlockedModal?.show();
        return;
      }

      saveHeadData();
      if (typeof localStorage.flush === "function") {
        await localStorage.flush();
      }
      memberRequiredModal?.hide();
      const nextUrl = buildMemberFormUrl();
      window.location.href = nextUrl.toString();
    });
  }

  if (confirmSoloHouseholdBtnEl) {
    confirmSoloHouseholdBtnEl.addEventListener("click", async () => {
      if (!requireRegistrationPhotosIdle()) return;
      if (censusForm && !censusForm.reportValidity()) {
        memberRequiredModal?.hide();
        return;
      }
      if (soloHouseholdCheckEl) {
        soloHouseholdCheckEl.checked = true;
        syncHouseholdCounts(getMembers());
        saveHeadData();
      }
      memberRequiredModal?.hide();
      await saveRegistration();
    });
  }

  if (logoutLinks.length) {
    logoutLinks.forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        logoutModal?.show();
      });
    });
  }
  if (logoutConfirm) {
    logoutConfirm.addEventListener("click", async () => {
      try {
        window.sessionStorage.removeItem("cabarian_session_authenticated");
        window.sessionStorage.removeItem("cabarian_offline_session_active");
      } catch (error) {
        // Storage access may be restricted.
      }

      try {
        if ("caches" in window) {
          const authStateCache = await caches.open("registration-module-auth-state");
          const loggedOutUrl = new URL(".registration-logged-out", window.location.href).toString();
          await authStateCache.put(loggedOutUrl, new Response("logged-out", {
            headers: { "Content-Type": "text/plain; charset=utf-8" }
          }));
        }
      } catch (error) {
        // Cache API may be unavailable.
      }

      try {
        if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
          navigator.serviceWorker.controller.postMessage({ type: "PREPARE_LOGOUT" });
        }
      } catch (error) {
        // Worker messaging may fail.
      }

      if (!navigator.onLine) {
        window.location.replace("login.php");
        return;
      }

      window.location.href = "logout.php";
    });
  }
  if (staffCredentialsModalEl) {
    staffCredentialsModalEl.addEventListener("shown.bs.modal", () => {
      staffCredentialsCurrentPassword?.focus();
    });
    staffCredentialsModalEl.addEventListener("hidden.bs.modal", () => {
      if (!requiresCredentialUpdate) {
        resetStaffCredentialFields();
        setStaffCredentialsMode("optional");
      }
    });
  }
  if (openStaffAccountSettingsBtn) {
    openStaffAccountSettingsBtn.addEventListener("click", () => {
      if (isEffectivelyOffline()) {
        updateOfflineUIState();
        return;
      }
      openStaffCredentialsModal("optional");
    });
  }
  if (staffTabProfileBtn) {
    staffTabProfileBtn.addEventListener("click", () => switchStaffProfileTab("profile"));
  }
  if (staffTabSecurityBtn) {
    staffTabSecurityBtn.addEventListener("click", () => {
      switchStaffProfileTab("security");
      staffCredentialsCurrentPassword?.focus();
    });
  }
  if (staffCredentialsSaveBtn) {
    staffCredentialsSaveBtn.addEventListener("click", async () => {
      if (staffCredentialSaveBusy) {
        return;
      }

      const originalText = staffCredentialsSaveBtn.textContent;
      staffCredentialSaveBusy = true;
      staffCredentialsSaveBtn.disabled = true;
      staffCredentialsSaveBtn.textContent = "Saving...";
      try {
        const result = await submitStaffCredentialUpdate();
        requiresCredentialUpdate = false;
        currentSessionUsername = result.newUsername;
        document.body.dataset.requiresCredentialUpdate = "false";
        document.body.dataset.currentUsername = result.newUsername;
        setStaffCredentialsNotice(
          result.payload?.message || "Credentials updated successfully. Reloading registration...",
          "success"
        );
        window.setTimeout(() => {
          window.location.reload();
        }, 500);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unable to update credentials right now.";
        setStaffCredentialsNotice(message, "danger");
      } finally {
        staffCredentialSaveBusy = false;
        staffCredentialsSaveBtn.disabled = false;
        staffCredentialsSaveBtn.textContent = originalText || "Save Changes";
      }
    });
  }
  if (clearConfirm) {
    clearConfirm.addEventListener("click", async () => {
      if (!requireRegistrationPhotosIdle()) return;
      await clearRegistration();
      clearModal?.hide();
    });
  }
  if (saveConfirm) {
    saveConfirm.addEventListener("click", async () => {
      if (!requireRegistrationPhotosIdle()) return;
      if (censusForm && !censusForm.reportValidity()) {
        return;
      }
      if (!ensureMemberRequirementForSave(getMembers().length, { closeSaveModal: true })) {
        return;
      }
      const duplicateMemberInDraft = findDuplicateMemberInRecord({ head: serializeHeadData(), members: getMembers() });
      if (duplicateMemberInDraft) {
        saveModal?.hide();
        const duplicateMsg = duplicateMemberInDraft.type === "head"
          ? `Ang miyembrong si "${duplicateMemberInDraft.name}" ay kapareho ng pangalan ng Household Head. Hindi maaaring maging miyembro ang pinuno ng sambahayan o magkaroon ng kaparehong buong pangalan.`
          : `May magkaparehong miyembro ("${duplicateMemberInDraft.name}") na nakatala sa sambahayan. Hindi pinahihintulutan ang higit sa isang miyembro na magkapareho ang buong pangalan.`;
        showDuplicateHouseholdModal({
          head_name: duplicateMemberInDraft.name,
          source: "member_duplicate",
          custom_message: duplicateMsg,
          custom_title: duplicateMemberInDraft.type === "head" ? "Kapareho ng Household Head" : "Duplicate Member Detected"
        });
        return;
      }
      if (saveConfirm.disabled) {
        return;
      }
      const originalText = saveConfirm.textContent;
      saveConfirm.disabled = true;
      saveConfirm.textContent = isEditMode ? "Updating..." : "Saving...";
      let saved = false;
      let reopenSaveModal = false;
      try {
        saveModal?.hide();
        saved = await saveRegistration();
      } catch (error) {
        reopenSaveModal = true;
        throw error;
      } finally {
        saveConfirm.disabled = false;
        saveConfirm.textContent = originalText || (isEditMode ? "Update" : "Save");
        if (!saved && reopenSaveModal) {
          saveModal?.show();
        }
      }
    });
  }

  if (requiresCredentialUpdate && !isEffectivelyOffline()) {
    window.setTimeout(() => {
      openStaffCredentialsModal("required");
    }, 0);
  }

  try {
    const postToastRaw = window.sessionStorage.getItem("cabarian_registration_post_redirect_toast");
    if (postToastRaw) {
      window.sessionStorage.removeItem("cabarian_registration_post_redirect_toast");
      const postToast = JSON.parse(postToastRaw);
      if (postToast && postToast.message) {
        window.setTimeout(() => {
          showSyncToast(postToast.message, postToast.tone || "success", postToast.title || "Updated");
        }, 400);
      }
    }
  } catch {
    // Ignore storage parse errors.
  }

  let touchScrollStartY = 0;
  window.addEventListener("touchstart", (e) => {
    if (e.touches && e.touches[0]) {
      touchScrollStartY = e.touches[0].clientY;
    }
  }, { passive: true });

  window.addEventListener("touchmove", (e) => {
    if (e.touches && e.touches[0]) {
      const deltaY = Math.abs(e.touches[0].clientY - touchScrollStartY);
      if (deltaY > 12) {
        if (document.activeElement && document.activeElement.tagName === "INPUT" && document.activeElement.hasAttribute("list")) {
          document.activeElement.blur();
        }
      }
    }
  }, { passive: true });
});
