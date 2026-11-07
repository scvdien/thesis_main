(() => {
  const currentAuthUser = typeof window.MSS_AUTH_USER === "object" && window.MSS_AUTH_USER
    ? window.MSS_AUTH_USER
    : null;
  const NOTIFICATION_RUNTIME_STORAGE_PREFIX = "mss_notification_runtime_state_v1";
  const STATE_ENDPOINT = "state-api.php";
  const AUTH_ENDPOINT = "auth-api.php";
  const STORAGE = {
    inventory: "mss_inventory_records_v1",
    inventoryBatches: "mss_inventory_batches_v1",
    movements: "mss_inventory_movements_v1",
    residents: "mss_resident_accounts_v1"
  };
  const ACTIVITY_LOG_STORAGE = "mss_activity_logs_v1";
  const USERS_STORAGE = "mss_users_v1";
  const SESSIONS_STORAGE = "mss_active_sessions_v1";
  const NOTIFICATION_STORAGE = "mss_notifications_v2";
  const STAFF_NOTIFICATION_HIDDEN_STORAGE_PREFIX = "mss_staff_hidden_notifications_v1";

  const HOUSEHOLD_RESIDENT_API = "household-residents-api.php";

  const byId = (id) => document.getElementById(id);
  const refs = {
    year: byId("year"),
    sidebar: byId("sidebar"),
    sidebarBackdrop: byId("sidebarBackdrop"),
    sidebarToggle: byId("sidebarToggle"),
    logoutLink: byId("logoutLink"),
    moduleAlert: byId("moduleAlert"),
    staffSidebarNotifications: byId("staffSidebarNotifications"),
    staffSidebarNotificationBadge: byId("staffSidebarNotificationBadge"),
    staffAccountToggle: byId("staffAccountToggle"),
    staffAccountName: byId("staffAccountName"),
    staffAccountMeta: byId("staffAccountMeta"),
    staffAccountStatus: byId("staffAccountStatus"),
    dispenseSuccessModal: byId("dispenseSuccessModal"),
    dispenseSuccessTitle: byId("dispenseSuccessTitle"),
    dispenseSuccessBody: byId("dispenseSuccessBody"),
    removeDispenseMedicineModal: byId("removeDispenseMedicineModal"),
    removeDispenseMedicineModalMessage: byId("removeDispenseMedicineModalMessage"),
    cancelRemoveDispenseMedicineBtn: byId("cancelRemoveDispenseMedicineBtn"),
    confirmRemoveDispenseMedicineBtn: byId("confirmRemoveDispenseMedicineBtn"),
    dashboardLowCount: byId("dashboardLowCount"),
    dashboardExpiredCount: byId("dashboardExpiredCount"),
    dashboardExpiringCount: byId("dashboardExpiringCount"),
    dashboardReleasedToday: byId("dashboardReleasedToday"),
    dashboardResidentCount: byId("dashboardResidentCount"),
    dashboardDispenseBtn: byId("dashboardDispenseBtn"),
    staffNotificationCount: byId("staffNotificationCount"),
    staffNotificationFeed: byId("staffNotificationFeed"),
    staffNotificationModalPriority: byId("staffNotificationModalPriority"),
    staffNotificationModalCategory: byId("staffNotificationModalCategory"),
    staffNotificationModalTitle: byId("staffNotificationModalTitle"),
    staffNotificationModalBody: byId("staffNotificationModalBody"),
    staffNotificationModalTime: byId("staffNotificationModalTime"),
    staffNotificationRemoveMessage: byId("staffNotificationRemoveMessage"),
    confirmStaffNotificationRemoveBtn: byId("confirmStaffNotificationRemoveBtn"),
    residentSearchInput: byId("residentSearchInput"),
    residentBarangayFilter: byId("residentBarangayFilter"),
    residentSortFilter: byId("residentSortFilter"),
    residentLookupCount: byId("residentLookupCount"),
    residentLookupResults: byId("residentLookupResults"),
    patientProfileSearchInput: byId("patientProfileSearchInput"),
    patientProfileSearchBtn: byId("patientProfileSearchBtn"),
    patientProfileCount: byId("patientProfileCount"),
    patientProfileList: byId("patientProfileList"),
    dispenseResidentSearchBox: byId("dispenseResidentSearchBox"),
    dispenseResidentSearch: byId("dispenseResidentSearch"),
    dispenseResidentSearchBtn: byId("dispenseResidentSearchBtn"),
    dispenseResidentPreview: byId("dispenseResidentPreview"),
    dispenseResidentResults: byId("dispenseResidentResults"),
    dispensePatientCard: byId("dispensePatientCard"),
    changeDispensePatientBtn: byId("changeDispensePatientBtn"),
    dispenseMedicineCard: byId("dispenseMedicineCard"),
    dispenseCaseCard: byId("dispenseCaseCard"),
    dispenseFormActions: byId("dispenseFormActions"),
    residentFormModal: byId("residentFormModal"),
    residentHouseholdPanel: byId("residentHouseholdPanel"),
    residentModeCabarianBtn: byId("residentModeCabarianBtn"),
    residentModeManualBtn: byId("residentModeManualBtn"),
    residentCabarianSearch: byId("residentCabarianSearch"),
    residentCabarianSearchBtn: byId("residentCabarianSearchBtn"),
    residentCabarianCount: byId("residentCabarianCount"),
    residentCabarianResults: byId("residentCabarianResults"),
    residentSummaryModal: byId("residentSummaryModal"),
    residentRecordExistsModal: byId("residentRecordExistsModal"),
    residentRecordExistsModalMessage: byId("residentRecordExistsModalMessage"),
    closeResidentRecordExistsModalBtn: byId("closeResidentRecordExistsModalBtn"),
    selectedResidentCard: byId("selectedResidentCard"),
    selectedResidentName: byId("selectedResidentName"),
    selectedResidentMeta: byId("selectedResidentMeta"),
    selectedResidentReleaseCount: byId("selectedResidentReleaseCount"),
    selectedResidentLastMedicineValue: byId("selectedResidentLastMedicineValue"),
    selectedResidentLastReleaseValue: byId("selectedResidentLastReleaseValue"),
    selectedResidentUseBtn: byId("selectedResidentUseBtn"),
    toggleResidentFormBtn: byId("toggleResidentFormBtn"),
    closeResidentFormBtn: byId("closeResidentFormBtn"),
    residentFormPanel: byId("residentFormPanel"),
    residentForm: byId("residentForm"),
    quickResidentName: byId("quickResidentName"),
    quickResidentBarangay: byId("quickResidentBarangay"),
    quickResidentZone: byId("quickResidentZone"),
    quickResidentCity: byId("quickResidentCity"),
    dispenseForm: byId("dispenseForm"),
    dispenseMedicineSearch: byId("dispenseMedicineSearch"),
    dispenseMedicineCategoryPills: byId("dispenseMedicineCategoryPills"),
    dispenseMedicine: byId("dispenseMedicine"),
    dispenseMedicineResults: byId("dispenseMedicineResults"),
    dispenseStockPreview: byId("dispenseStockPreview"),
    dispenseSelectedItems: byId("dispenseSelectedItems"),
    selectedMedicinesCard: byId("selectedMedicinesCard"),
    continueDispenseBtn: byId("continueDispenseBtn"),
    backToMedicinesBtn: byId("backToMedicinesBtn"),
    dispenseDiseaseCategory: byId("dispenseDiseaseCategory"),
    dispenseDiseaseCategoryBtn: byId("dispenseDiseaseCategoryBtn"),
    dispenseDiseaseCategoryLabel: byId("dispenseDiseaseCategoryLabel"),
    dispenseDiseaseCategoryMenu: byId("dispenseDiseaseCategoryMenu"),
    dispenseDiseaseCategoryDropdownWrap: byId("dispenseDiseaseCategoryDropdownWrap"),
    dispenseDiseaseCategorySelectWrap: byId("dispenseDiseaseCategorySelectWrap"),
    dispenseDiseaseCategoryCustomWrap: byId("dispenseDiseaseCategoryCustomWrap"),
    dispenseDiseaseCategoryCustom: byId("dispenseDiseaseCategoryCustom"),
    dispenseDiseaseCategoryRevertBtn: byId("dispenseDiseaseCategoryRevertBtn"),
    dispenseIllness: byId("dispenseIllness"),
    dispenseIllnessBtn: byId("dispenseIllnessBtn"),
    dispenseIllnessLabel: byId("dispenseIllnessLabel"),
    dispenseIllnessMenu: byId("dispenseIllnessMenu"),
    dispenseIllnessDropdownWrap: byId("dispenseIllnessDropdownWrap"),
    dispenseIllnessSelectWrap: byId("dispenseIllnessSelectWrap"),
    dispenseIllnessCustomWrap: byId("dispenseIllnessCustomWrap"),
    dispenseIllnessCustom: byId("dispenseIllnessCustom"),
    dispenseIllnessRevertBtn: byId("dispenseIllnessRevertBtn"),
    dispenseCancelBtn: byId("dispenseCancelBtn"),
    dispenseSubmitBtn: byId("dispenseSubmitBtn"),
    historyTitle: byId("historyTitle"),
    historySubtitle: byId("historySubtitle"),
    historyCount: byId("historyCount"),
    historyList: byId("historyList"),
    settingsSummaryView: byId("settingsSummaryView"),
    settingsCredentialsPanel: byId("settingsCredentialsPanel"),
    settingsForm: byId("settingsForm"),
    settingsStatusChip: byId("settingsStatusChip"),
    settingsEditorStatusChip: byId("settingsEditorStatusChip"),
    settingsEditorTitle: byId("settingsEditorTitle"),
    settingsChangeBtn: byId("settingsChangeBtn"),
    settingsCancelBtn: byId("settingsCancelBtn"),
    settingsFullName: byId("settingsFullName"),
    settingsUsername: byId("settingsUsername"),
    settingsCurrentPasswordLabel: byId("settingsCurrentPasswordLabel"),
    settingsCurrentPassword: byId("settingsCurrentPassword"),
    settingsPassword: byId("settingsPassword"),
    settingsConfirmPassword: byId("settingsConfirmPassword"),
    settingsSubmitBtn: byId("settingsSubmitBtn"),
    settingsNotice: byId("settingsNotice"),
    settingsContact: byId("settingsContact"),
    settingsRole: byId("settingsRole"),
    staffDispensingRecordsLink: byId("staffDispensingRecordsLink"),
    highQuantityDispenseModal: byId("highQuantityDispenseModal"),
    highQuantityDispenseModalTitle: byId("highQuantityDispenseModalTitle"),
    highQuantityDispenseModalMessage: byId("highQuantityDispenseModalMessage"),
    confirmHighQuantityDispenseBtn: byId("confirmHighQuantityDispenseBtn")
  };
  const staffNavLinks = Array.from(document.querySelectorAll("#sidebar .menu a[href^='#']"));
  const staffSections = Array.from(document.querySelectorAll("[data-staff-section]"));
  const ensureStaffNotificationTypeButtons = () => {
    const quickFilters = document.querySelector('[aria-label="BHW notification types"]');
    if (quickFilters && !quickFilters.querySelector('[data-staff-notification-type="resolved"]')) {
      const resolvedButton = document.createElement("button");
      resolvedButton.type = "button";
      resolvedButton.className = "notification-filter-pill";
      resolvedButton.dataset.staffNotificationType = "resolved";
      resolvedButton.setAttribute("aria-pressed", "false");
      resolvedButton.textContent = "Resolved";
      quickFilters.appendChild(resolvedButton);
    }

    return Array.from(document.querySelectorAll("[data-staff-notification-type]"));
  };
  const staffNotificationTypeButtons = ensureStaffNotificationTypeButtons();

  const logoutModal = byId("logoutModal") && window.bootstrap ? new window.bootstrap.Modal(byId("logoutModal")) : null;
  const dispenseSuccessModal = refs.dispenseSuccessModal && window.bootstrap
    ? new window.bootstrap.Modal(refs.dispenseSuccessModal, { backdrop: false, keyboard: false })
    : null;
  const removeDispenseMedicineModal = refs.removeDispenseMedicineModal && window.bootstrap
    ? new window.bootstrap.Modal(refs.removeDispenseMedicineModal)
    : null;
  const highQuantityDispenseModal = refs.highQuantityDispenseModal && window.bootstrap
    ? new window.bootstrap.Modal(refs.highQuantityDispenseModal)
    : null;
  let pendingHighQuantityConfirmed = false;
  const staffNotificationMessageModal = byId("staffNotificationMessageModal") && window.bootstrap ? new window.bootstrap.Modal(byId("staffNotificationMessageModal")) : null;
  const staffNotificationRemoveModalElement = byId("staffNotificationRemoveModal");
  const staffNotificationRemoveModal = staffNotificationRemoveModalElement && window.bootstrap
    ? new window.bootstrap.Modal(staffNotificationRemoveModalElement)
    : null;
  const residentFormModal = refs.residentFormModal && window.bootstrap ? new window.bootstrap.Modal(refs.residentFormModal) : null;
  const residentRecordExistsModal = refs.residentRecordExistsModal && window.bootstrap ? new window.bootstrap.Modal(refs.residentRecordExistsModal) : null;
  const residentSummaryModal = refs.residentSummaryModal && window.bootstrap ? new window.bootstrap.Modal(refs.residentSummaryModal) : null;
  let suppressResidentModalDashboardRedirect = false;

  if (refs.year) refs.year.textContent = String(new Date().getFullYear());

  const state = {
    inventory: [],
    inventoryBatches: [],
    movements: [],
    residentAccounts: [],
    householdResidents: [],
    users: [],
    sessions: [],
    activityLogs: [],
    notifications: [],
    notificationReadState: {},
    notificationResolvedState: {},
    residentSearch: "",
    patientProfileSearch: "",
    dispenseResidentSearch: "",
    dispenseMedicineCategoryFilter: "all",
    residentBarangayFilter: "all",
    residentSort: "recent",
    selectedResidentId: "",
    dispenseItems: [],
    dispenseStage: "patient",
    currentUserId: "",
    residentFormOpen: false,
    residentFormMode: "cabarian",
    residentCabarianSearch: "",
    householdResidentsLoaded: false,
    householdResidentsSyncing: false,
    householdResidentsError: ""
  };
  const staffNotificationUiState = {
    typeFilter: "all"
  };

  let alertTimer = 0;
  let dispenseSuccessTimer = 0;
  let staffStateHydrationPromise = null;
  let inventoryExpectedVersions = {};
  let staffPersistQueue = Promise.resolve();
  let lastQueuedStaffPersistId = 0;
  let staffNotificationHiddenState = {};
  let staffNotificationHiddenStorageKey = "";
  let pendingStaffNotificationRemoveId = "";
  let pendingStaffReadNotificationId = "";
  let pendingDispenseMedicineRemoveId = "";
  let pendingDispenseMedicineRemoveTrigger = null;
  const NOTIFICATION_OCCURRENCE_SEPARATOR = "::";
  const DEFAULT_NOTIFICATION_MESSAGE = "Review the medicine notification.";

  const nowIso = () => new Date().toISOString();
  const uid = () => `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const text = (value) => String(value ?? "").trim();
  const keyOf = (value) => text(value).toLowerCase();
  let requiresCredentialUpdate = !!(
    currentAuthUser
    && keyOf(currentAuthUser.normalizedRole || currentAuthUser.role) === "staff"
    && (
      currentAuthUser.requiresCredentialUpdate === true
      || text(currentAuthUser.credentialsUpdatedAt) === ""
    )
  );
  const parseNotificationOccurrenceId = (value) => {
    const notificationId = text(value);
    if (!notificationId) return { alertKey: "", occurrenceIndex: 0 };

    const separatorIndex = notificationId.lastIndexOf(NOTIFICATION_OCCURRENCE_SEPARATOR);
    if (separatorIndex <= 0) {
      return {
        alertKey: notificationId,
        occurrenceIndex: 0
      };
    }

    const alertKey = text(notificationId.slice(0, separatorIndex));
    const occurrenceIndex = Number.parseInt(notificationId.slice(separatorIndex + NOTIFICATION_OCCURRENCE_SEPARATOR.length), 10);
    if (!alertKey || !Number.isInteger(occurrenceIndex) || occurrenceIndex < 1) {
      return {
        alertKey: notificationId,
        occurrenceIndex: 0
      };
    }

    return {
      alertKey,
      occurrenceIndex
    };
  };
  const numeric = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const formatNumber = (value) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(numeric(value)));
  const formatDate = (value) => {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "-";
    return new Intl.DateTimeFormat("en-PH", {
      month: "short",
      day: "2-digit",
      year: "numeric"
    }).format(parsed);
  };
  const formatDateTime = (value) => {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "-";
    return new Intl.DateTimeFormat("en-PH", {
      month: "short",
      day: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(parsed);
  };
  const esc = (value) => String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
  const isMobile = () => window.matchMedia("(max-width: 992px)").matches;
  const todayInputValue = () => {
    const current = new Date();
    const offset = current.getTimezoneOffset() * 60000;
    return new Date(current.getTime() - offset).toISOString().slice(0, 10);
  };


  const daysUntil = (value) => {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return Number.POSITIVE_INFINITY;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    parsed.setHours(0, 0, 0, 0);
    return Math.round((parsed.getTime() - today.getTime()) / 86400000);
  };

  const cloneEntry = (entry) => (entry && typeof entry === "object" && !Array.isArray(entry) ? { ...entry } : entry);
  const cloneEntries = (entries = []) => Array.isArray(entries) ? entries.map(cloneEntry) : [];
  const stateBucketForKey = (key) => {
    if (key === STORAGE.inventory) return "inventory";
    if (key === STORAGE.movements) return "movements";
    if (key === STORAGE.residents) return "residentAccounts";
    if (key === USERS_STORAGE) return "users";
    if (key === SESSIONS_STORAGE) return "sessions";
    if (key === ACTIVITY_LOG_STORAGE) return "activityLogs";
    if (key === NOTIFICATION_STORAGE) return "notifications";
    return "";
  };

  const readList = (key) => {
    const bucket = stateBucketForKey(key);
    return bucket ? cloneEntries(state[bucket]) : [];
  };

  const requestJson = async (url, options = {}) => {
    const response = await fetch(url, {
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        ...(options.headers || {})
      },
      ...options
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.success === false) {
      throw new Error(String(payload.message || "Unable to sync dispensing data right now."));
    }
    return payload;
  };

  const refreshCurrentSession = async ({ rotate = false, locationLabel = "" } = {}) => requestJson(AUTH_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      action: "refresh_current_session",
      rotate,
      locationLabel
    })
  });

  const relativeTime = (value) => {
    const timestamp = new Date(value).getTime();
    if (Number.isNaN(timestamp)) return "Just now";
    const diffMinutes = Math.max(0, Math.round((Date.now() - timestamp) / 60000));
    if (diffMinutes < 1) return "Just now";
    if (diffMinutes < 60) return `${diffMinutes} min ago`;
    const diffHours = Math.round(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} hr ago`;
    const diffDays = Math.round(diffHours / 24);
    return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
  };

  const notificationPriorityWeight = {
    critical: 4,
    high: 3,
    medium: 2,
    low: 1
  };

  const badgeClass = (priority) => `notification-badge notification-badge--${
    priority === "critical" ? "critical" : priority === "high" ? "high" : priority === "medium" ? "medium" : "low"
  }`;
  const resolvedTimestamp = (notification) => text(notification?.resolvedAt) || text(notification?.updatedAt) || text(notification?.createdAt) || nowIso();
  const notificationTimelineText = (notification) => (
    notification?.resolved
      ? `${formatDateTime(notification.createdAt)} - Resolved ${formatDateTime(resolvedTimestamp(notification))}`
      : formatDateTime(notification?.createdAt)
  );
  const notificationMessageText = (notification) => {
    const baseBody = text(notification?.body) || DEFAULT_NOTIFICATION_MESSAGE;
    if (!notification?.resolved) return baseBody;
    return `${baseBody} Status update: Resolved automatically on ${formatDateTime(resolvedTimestamp(notification))} after the alert condition cleared.`;
  };

  const normalizeNotification = (entry = {}) => {
    const category = text(entry.category) || "Medicine Status";
    const priority = ["critical", "high", "medium", "low"].includes(keyOf(entry.priority)) ? keyOf(entry.priority) : "medium";
    const notificationId = text(entry.id) || uid();
    const parsedOccurrence = parseNotificationOccurrenceId(notificationId);
    const occurrenceCandidate = Number.parseInt(text(entry.occurrenceIndex || entry.occurrence_index), 10);
    const occurrenceIndex = Number.isInteger(occurrenceCandidate) && occurrenceCandidate > 0
      ? occurrenceCandidate
      : parsedOccurrence.occurrenceIndex;
    const alertKey = text(entry.alertKey || entry.alert_key) || parsedOccurrence.alertKey || notificationId;
    const targetRoles = Array.isArray(entry.targetRoles || entry.target_roles)
      ? (entry.targetRoles || entry.target_roles).map((r) => keyOf(r)).filter(Boolean)
      : (entry.role ? [keyOf(entry.role)] : (
        category === "Disease Signal" || category === "Supply Chain" || notificationId.startsWith("illness-signal-") || notificationId.startsWith("trend-") || notificationId.startsWith("cho-")
          ? ["admin"]
          : ["admin", "staff"]
      ));
    return {
      id: notificationId,
      alertKey,
      occurrenceIndex,
      category,
      priority,
      title: text(entry.title) || "Medicine alert",
      body: text(entry.body) || DEFAULT_NOTIFICATION_MESSAGE,
      targetRoles: targetRoles.length ? targetRoles : ["admin", "staff"],
      createdAt: text(entry.createdAt) || nowIso(),
      updatedAt: text(entry.updatedAt) || text(entry.createdAt) || nowIso(),
      read: Boolean(entry.read),
      signature: text(entry.signature) || [category, priority, text(entry.title) || "Medicine alert"].join("|"),
      resolved: Boolean(entry.resolved),
      resolvedAt: text(entry.resolvedAt || entry.resolved_at)
    };
  };

  const matchesNotificationSignature = (notification, signature) => {
    const normalized = normalizeNotification(notification);
    const candidate = text(signature);
    if (!candidate) return false;

    const legacySignature = [normalized.category, normalized.priority, normalized.title, normalized.body].join("|");
    return candidate === normalized.signature || candidate === legacySignature;
  };

  const matchesNotificationReadState = (notification, value) => {
    const normalized = normalizeNotification(notification);
    const candidate = text(value);
    if (!candidate) return false;

    return candidate === normalized.id || matchesNotificationSignature(normalized, candidate);
  };

  const normalizeStaffNotificationHiddenState = (entry = {}) => {
    const hiddenState = {};
    Object.entries(entry && typeof entry === "object" && !Array.isArray(entry) ? entry : {}).forEach(([key, value]) => {
      const notificationId = text(key);
      const token = text(value);
      if (!notificationId || !token) return;
      hiddenState[notificationId] = token;
    });
    return hiddenState;
  };

  const staffNotificationHiddenToken = (notification) => {
    const normalized = normalizeNotification(notification);
    return [normalized.signature, text(normalized.resolvedAt) || text(normalized.updatedAt) || text(normalized.createdAt)].join("|");
  };

  const normalizeResolvedState = (entry = {}) => {
    const resolvedState = {};
    Object.entries(entry && typeof entry === "object" && !Array.isArray(entry) ? entry : {}).forEach(([key, value]) => {
      const notificationId = text(key);
      const resolvedEntry = value && typeof value === "object" && !Array.isArray(value) ? value : {};
      const signature = text(resolvedEntry.signature ?? value);
      if (!notificationId || !signature) return;
      resolvedState[notificationId] = {
        signature,
        resolvedAt: text(resolvedEntry.resolvedAt ?? resolvedEntry.resolved_at) || nowIso(),
        read: resolvedEntry.read === true || resolvedEntry.isRead === true || resolvedEntry.is_read === true
      };
    });
    return resolvedState;
  };

  const normalizeReadState = (entry = {}) => {
    const readState = {};
    Object.entries(entry && typeof entry === "object" && !Array.isArray(entry) ? entry : {}).forEach(([key, value]) => {
      const notificationId = text(key);
      const signature = text(value);
      if (!notificationId || !signature) return;
      readState[notificationId] = signature;
    });
    return readState;
  };

  const mergeReadStates = (...entries) => {
    const nextReadState = {};
    entries.forEach((entry) => {
      Object.entries(normalizeReadState(entry)).forEach(([notificationId, value]) => {
        nextReadState[notificationId] = value;
      });
    });
    return nextReadState;
  };

  const resolvedStateTimestamp = (value) => {
    const timestamp = new Date(value).getTime();
    return Number.isFinite(timestamp) ? timestamp : 0;
  };

  const mergeResolvedStateEntry = (currentEntry = {}, incomingEntry = {}) => {
    const current = currentEntry && typeof currentEntry === "object" && !Array.isArray(currentEntry) ? currentEntry : {};
    const incoming = incomingEntry && typeof incomingEntry === "object" && !Array.isArray(incomingEntry) ? incomingEntry : {};
    const currentResolvedAt = text(current.resolvedAt ?? current.resolved_at);
    const incomingResolvedAt = text(incoming.resolvedAt ?? incoming.resolved_at);
    const useIncoming = resolvedStateTimestamp(incomingResolvedAt) >= resolvedStateTimestamp(currentResolvedAt);
    const preferredEntry = useIncoming ? incoming : current;
    const fallbackEntry = useIncoming ? current : incoming;

    return {
      signature: text(preferredEntry.signature) || text(fallbackEntry.signature),
      resolvedAt: text(preferredEntry.resolvedAt ?? preferredEntry.resolved_at)
        || text(fallbackEntry.resolvedAt ?? fallbackEntry.resolved_at)
        || nowIso(),
      read: Boolean(
        current.read === true
        || current.isRead === true
        || current.is_read === true
        || incoming.read === true
        || incoming.isRead === true
        || incoming.is_read === true
      )
    };
  };

  const mergeResolvedStates = (...entries) => {
    const nextResolvedState = {};
    entries.forEach((entry) => {
      Object.entries(normalizeResolvedState(entry)).forEach(([notificationId, resolvedEntry]) => {
        nextResolvedState[notificationId] = mergeResolvedStateEntry(nextResolvedState[notificationId], resolvedEntry);
      });
    });
    return nextResolvedState;
  };

  const notificationRuntimeStorageKey = () => {
    const identity = keyOf(
      currentAuthUser?.id
      || currentAuthUser?.userId
      || currentAuthUser?.username
      || currentAuthUser?.role
      || "shared"
    ) || "shared";
    return `${NOTIFICATION_RUNTIME_STORAGE_PREFIX}:${identity}`;
  };

  const readNotificationRuntimeCache = () => {
    try {
      const raw = window.localStorage.getItem(notificationRuntimeStorageKey());
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (error) {
      return {};
    }
  };

  const syncNotificationRuntimeCache = (nextState = {}) => {
    const cached = readNotificationRuntimeCache();
    const payload = {
      ...cached
    };

    if (nextState.notificationReadState && typeof nextState.notificationReadState === "object" && !Array.isArray(nextState.notificationReadState)) {
      payload.notificationReadState = normalizeReadState(nextState.notificationReadState);
    }
    if (nextState.notificationResolvedState && typeof nextState.notificationResolvedState === "object" && !Array.isArray(nextState.notificationResolvedState)) {
      payload.notificationResolvedState = normalizeResolvedState(nextState.notificationResolvedState);
    }

    try {
      window.localStorage.setItem(notificationRuntimeStorageKey(), JSON.stringify(payload));
    } catch (error) {
      // Ignore storage write failures and continue with in-memory state.
    }
  };

  const hydrateNotificationRuntimeCache = () => {
    const cached = readNotificationRuntimeCache();

    if (cached.notificationReadState && typeof cached.notificationReadState === "object" && !Array.isArray(cached.notificationReadState)) {
      state.notificationReadState = normalizeReadState(cached.notificationReadState);
    }
    if (cached.notificationResolvedState && typeof cached.notificationResolvedState === "object" && !Array.isArray(cached.notificationResolvedState)) {
      state.notificationResolvedState = normalizeResolvedState(cached.notificationResolvedState);
    }
  };

  const createStaffPersistSnapshot = () => ({
    inventory: cloneEntries(state.inventory),
    inventoryBatches: cloneEntries(state.inventoryBatches),
    inventoryExpectedVersions: { ...inventoryExpectedVersions },
    movements: cloneEntries(state.movements),
    residentAccounts: cloneEntries(state.residentAccounts),
    users: cloneEntries(state.users),
    logs: cloneEntries(state.activityLogs),
    notifications: state.notifications.map((entry) => normalizeNotification(entry)),
    notificationReadState: normalizeReadState(state.notificationReadState),
    notificationResolvedState: normalizeResolvedState(state.notificationResolvedState)
  });

  const mergeReadStateWithNotifications = (currentReadState = {}, notifications = []) => {
    const nextReadState = { ...normalizeReadState(currentReadState) };
    notifications.forEach((notification) => {
      const normalized = normalizeNotification(notification);
      if (!normalized.resolved && normalized.id && normalized.signature && (
        normalized.read || matchesNotificationReadState(normalized, nextReadState[normalized.id])
      )) {
        nextReadState[normalized.id] = normalized.id;
      }
    });
    return nextReadState;
  };

  const mergeResolvedStateWithNotifications = (currentResolvedState = {}, notifications = []) => {
    const nextResolvedState = normalizeResolvedState(currentResolvedState);
    notifications.forEach((notification) => {
      const normalized = normalizeNotification(notification);
      if (!normalized.resolved || !normalized.id || !normalized.signature) return;
      nextResolvedState[normalized.id] = mergeResolvedStateEntry(nextResolvedState[normalized.id], {
        signature: normalized.signature,
        resolvedAt: text(normalized.resolvedAt) || normalized.updatedAt || normalized.createdAt || nowIso(),
        read: Boolean(normalized.read)
      });
    });
    return nextResolvedState;
  };

  const applyResolvedStateToNotifications = (notifications = [], resolvedState = {}) => (
    notifications.map((notification) => {
      const normalized = normalizeNotification(notification);
      const resolvedEntry = resolvedState[normalized.id];
      if (resolvedEntry && matchesNotificationSignature(normalized, resolvedEntry.signature)) {
        normalized.resolved = true;
        normalized.resolvedAt = text(resolvedEntry.resolvedAt) || normalized.updatedAt || normalized.createdAt || nowIso();
        normalized.read = Boolean(resolvedEntry.read) || normalized.read;
      } else if (!normalized.resolved) {
        normalized.resolvedAt = "";
      }
      return normalized;
    })
  );

  const applyReadStateToNotifications = (notifications = [], readState = {}) => (
    notifications.map((notification) => {
      const normalized = normalizeNotification(notification);
      normalized.read = normalized.resolved
        ? Boolean(normalized.read) || matchesNotificationReadState(normalized, readState[normalized.id])
        : matchesNotificationReadState(normalized, readState[normalized.id]);
      return normalized;
    })
  );

  const getStoredNotifications = () => readList(NOTIFICATION_STORAGE)
    .map(normalizeNotification)
    .sort((left, right) => {
      if (left.resolved !== right.resolved) return left.resolved ? 1 : -1;
      const priorityDelta = (notificationPriorityWeight[right.priority] || 0) - (notificationPriorityWeight[left.priority] || 0);
      if (priorityDelta) return priorityDelta;
      return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
    });

  const getStaffNotificationHiddenStorageKey = () => {
    const authScope = text(currentAuthUser?.id) || keyOf(currentAuthUser?.username);
    if (authScope) return `${STAFF_NOTIFICATION_HIDDEN_STORAGE_PREFIX}_${authScope}`;

    const user = getCurrentBhwUser();
    const userScope = text(state.currentUserId)
      || text(user?.id)
      || keyOf(user?.username)
      || "default";
    return `${STAFF_NOTIFICATION_HIDDEN_STORAGE_PREFIX}_${userScope}`;
  };

  const loadStaffNotificationHiddenState = () => {
    const nextStorageKey = getStaffNotificationHiddenStorageKey();
    if (nextStorageKey === staffNotificationHiddenStorageKey) return staffNotificationHiddenState;

    staffNotificationHiddenStorageKey = nextStorageKey;
    try {
      const raw = window.localStorage.getItem(nextStorageKey);
      const parsed = raw ? JSON.parse(raw) : {};
      staffNotificationHiddenState = normalizeStaffNotificationHiddenState(parsed);
    } catch (error) {
      console.error("Unable to load staff notification hidden state.", error);
      staffNotificationHiddenState = {};
    }
    return staffNotificationHiddenState;
  };

  const saveStaffNotificationHiddenState = () => {
    const nextStorageKey = getStaffNotificationHiddenStorageKey();
    if (nextStorageKey !== staffNotificationHiddenStorageKey) {
      staffNotificationHiddenStorageKey = nextStorageKey;
    }

    try {
      if (Object.keys(staffNotificationHiddenState).length) {
        window.localStorage.setItem(staffNotificationHiddenStorageKey, JSON.stringify(staffNotificationHiddenState));
      } else {
        window.localStorage.removeItem(staffNotificationHiddenStorageKey);
      }
    } catch (error) {
      console.error("Unable to save staff notification hidden state.", error);
    }
  };

  const pruneStaffNotificationHiddenState = (notifications = []) => {
    const hiddenState = loadStaffNotificationHiddenState();
    const resolvedNotificationsById = new Map();
    notifications.forEach((notification) => {
      const normalized = normalizeNotification(notification);
      if (normalized.resolved) {
        resolvedNotificationsById.set(normalized.id, normalized);
      }
    });
    const nextHiddenState = {};

    Object.entries(hiddenState).forEach(([notificationId, token]) => {
      const resolvedNotification = resolvedNotificationsById.get(notificationId);
      if (!resolvedNotification) {
        nextHiddenState[notificationId] = text(token);
        return;
      }

      const hiddenToken = staffNotificationHiddenToken(resolvedNotification);
      if (text(token) === hiddenToken) {
        nextHiddenState[notificationId] = hiddenToken;
      }
    });

    if (JSON.stringify(nextHiddenState) !== JSON.stringify(staffNotificationHiddenState)) {
      staffNotificationHiddenState = nextHiddenState;
      saveStaffNotificationHiddenState();
    }

    return staffNotificationHiddenState;
  };

  const isStaffNotificationRemoved = (notification) => {
    const hiddenState = loadStaffNotificationHiddenState();
    const normalized = normalizeNotification(notification);
    return normalized.resolved && text(hiddenState[normalized.id]) === staffNotificationHiddenToken(normalized);
  };

  const canRemoveStaffNotification = (notification) => Boolean(notification?.resolved);

  const isNotificationVisibleForStaff = (notification) => {
    const normalized = normalizeNotification(notification);
    if (Array.isArray(normalized.targetRoles) && normalized.targetRoles.length) {
      return normalized.targetRoles.map(keyOf).includes("staff");
    }
    const category = text(normalized.category);
    const id = text(normalized.id);
    if (category === "Disease Signal" || category === "Supply Chain" || id.startsWith("illness-signal-") || id.startsWith("trend-") || id.startsWith("cho-")) {
      return false;
    }
    return true;
  };

  const getVisibleStaffNotifications = () => {
    const notifications = getStoredNotifications();
    pruneStaffNotificationHiddenState(notifications);
    return notifications
      .filter((notification) => isNotificationVisibleForStaff(notification) && !isStaffNotificationRemoved(notification));
  };

  const matchesStaffNotificationType = (notification) => {
    const title = keyOf(notification.title);
    if (staffNotificationUiState.typeFilter === "low-stock") {
      return notification.category === "Medicine Status" && title.includes("low in stock");
    }
    if (staffNotificationUiState.typeFilter === "out-of-stock") {
      return notification.category === "Medicine Status" && title.includes("out of stock");
    }
    if (staffNotificationUiState.typeFilter === "expiring-soon") return notification.category === "Expiring Soon";
    if (staffNotificationUiState.typeFilter === "critical") return notification.priority === "critical";
    if (staffNotificationUiState.typeFilter === "resolved") return Boolean(notification.resolved);
    return true;
  };

  const getFilteredStaffNotifications = () => getVisibleStaffNotifications().filter(matchesStaffNotificationType);

  const dispatchStaffNotificationStateUpdate = () => {
    window.dispatchEvent(new CustomEvent("mss:notifications-state-updated", {
      detail: {
        notifications: state.notifications.map(normalizeNotification),
        notificationReadState: { ...state.notificationReadState },
        notificationResolvedState: { ...state.notificationResolvedState }
      }
    }));
  };

  const syncStaffNotificationFilterButtons = (buttons, dataKey, activeValue) => {
    buttons.forEach((button) => {
      const isActive = text(button.dataset[dataKey]) === activeValue;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
  };

  const updateStoredNotification = (id, updater, { persist = true } = {}) => {
    const nextItems = state.notifications.map((entry) => normalizeNotification(entry));
    const targetIndex = nextItems.findIndex((entry) => text(entry.id) === text(id));
    if (targetIndex < 0) return null;

    const draft = { ...nextItems[targetIndex] };
    updater(draft);
    draft.updatedAt = nowIso();
    nextItems[targetIndex] = normalizeNotification(draft);
    state.notifications = nextItems;
    if (persist) {
      void persistStaffState({ showSyncError: false, collections: ["notifications", "notificationReadState", "notificationResolvedState"] });
    }
    return nextItems[targetIndex];
  };

  const markStaffNotificationRead = (notification) => {
    if (!notification || notification.read) return notification;

    const updated = updateStoredNotification(notification.id, (entry) => {
      entry.read = true;
    }, { persist: false });
    if (!updated) return null;

    if (!updated.resolved) {
      state.notificationReadState = {
        ...state.notificationReadState,
        [updated.id]: updated.id
      };
    } else {
      state.notificationResolvedState = mergeResolvedStates(state.notificationResolvedState, {
        [updated.id]: {
          signature: updated.signature,
          resolvedAt: text(updated.resolvedAt) || updated.updatedAt || updated.createdAt || nowIso(),
          read: true
        }
      });
    }
    state.notifications = applyReadStateToNotifications(state.notifications, state.notificationReadState);
    syncNotificationRuntimeCache({
      notificationReadState: state.notificationReadState,
      notificationResolvedState: state.notificationResolvedState
    });
    dispatchStaffNotificationStateUpdate();
    void persistStaffState({ showSyncError: false, collections: ["notificationReadState", "notificationResolvedState"] });
    return state.notifications.find((entry) => text(entry.id) === text(updated.id)) || updated;
  };

  const openStaffNotificationCenter = () => {
    renderStaffNotifications();
    openSection("notifications");
  };

  const openStaffNotificationDetail = (notification) => {
    if (!notification) return;
    if (refs.staffNotificationModalPriority) {
      refs.staffNotificationModalPriority.className = badgeClass(notification.priority);
      refs.staffNotificationModalPriority.textContent = notification.priority;
    }
    if (refs.staffNotificationModalCategory) {
      refs.staffNotificationModalCategory.textContent = notification.resolved
        ? `${notification.category} - Resolved`
        : notification.category;
    }
    if (refs.staffNotificationModalTitle) refs.staffNotificationModalTitle.textContent = notification.title;
    if (refs.staffNotificationModalBody) refs.staffNotificationModalBody.textContent = notificationMessageText(notification);
    if (refs.staffNotificationModalTime) refs.staffNotificationModalTime.textContent = notificationTimelineText(notification);
    staffNotificationMessageModal?.show();
  };

  const removeStaffNotificationFromView = (notification) => {
    if (!notification) return;
    if (!canRemoveStaffNotification(notification)) {
      showNotice("Only resolved notifications can be removed from your view.", "warning");
      return;
    }

    loadStaffNotificationHiddenState();
    staffNotificationHiddenState = {
      ...staffNotificationHiddenState,
      [notification.id]: staffNotificationHiddenToken(notification)
    };
    saveStaffNotificationHiddenState();
    renderStaffNotifications();
    staffNotificationRemoveModal?.hide();
    staffNotificationMessageModal?.hide();
  };

  const openStaffNotificationRemoveModal = (notification) => {
    if (!notification) return;
    if (!canRemoveStaffNotification(notification)) {
      showNotice("Only resolved notifications can be removed from your view.", "warning");
      return;
    }

    pendingStaffNotificationRemoveId = notification.id;
    if (refs.staffNotificationRemoveMessage) {
      refs.staffNotificationRemoveMessage.textContent = `Remove "${notification.title}" from your view only? This will not affect admin or other BHW accounts.`;
    }

    if (!staffNotificationRemoveModal) {
      removeStaffNotificationFromView(notification);
      return;
    }

    staffNotificationRemoveModal.show();
  };

  const confirmStaffNotificationRemove = () => {
    const notificationId = text(pendingStaffNotificationRemoveId);
    if (!notificationId) {
      staffNotificationRemoveModal?.hide();
      return;
    }

    const notification = getVisibleStaffNotifications().find((entry) => text(entry.id) === notificationId)
      || getStoredNotifications().find((entry) => text(entry.id) === notificationId)
      || null;
    if (!notification) {
      staffNotificationRemoveModal?.hide();
      return;
    }

    if (!canRemoveStaffNotification(notification)) {
      staffNotificationRemoveModal?.hide();
      showNotice("Only resolved notifications can be removed from your view.", "warning");
      return;
    }

    removeStaffNotificationFromView(notification);
  };

  const renderStaffNotifications = () => {
    const allNotifications = getVisibleStaffNotifications();
    const notifications = allNotifications.filter(matchesStaffNotificationType);
    const unreadCount = allNotifications.filter((entry) => !entry.read && !entry.resolved).length;

    [refs.staffSidebarNotificationBadge].forEach((badge) => {
      if (!badge) return;
      badge.textContent = formatNumber(unreadCount);
      badge.classList.toggle("d-none", unreadCount <= 0);
    });

    syncStaffNotificationFilterButtons(staffNotificationTypeButtons, "staffNotificationType", staffNotificationUiState.typeFilter);

    if (refs.staffNotificationCount) {
      refs.staffNotificationCount.textContent = `${formatNumber(notifications.length)} ${notifications.length === 1 ? "notification" : "notifications"}`;
    }

    if (!refs.staffNotificationFeed) return;

    if (!notifications.length) {
      refs.staffNotificationFeed.innerHTML = '<div class="notification-empty">No notifications found.</div>';
      return;
    }

    refs.staffNotificationFeed.innerHTML = notifications.map((notification) => {
      const displayBody = notificationMessageText(notification);
      const unreadDot = !notification.read
        ? '<span class="notification-unread-dot" aria-hidden="true"></span>'
        : "";
      const unreadClass = notification.read ? "" : " is-unread";
      const resolvedClass = notification.resolved ? " is-resolved" : "";
      const resolvedBadge = notification.resolved
        ? '<span class="notification-state-pill notification-state-pill--resolved">Resolved</span>'
        : "";
      const resolvedMeta = notification.resolved
        ? `
            <span class="notification-meta-separator" aria-hidden="true">|</span>
            <span class="notification-meta-label notification-meta-label--resolved">Resolved</span>
            <span>${esc(formatDateTime(resolvedTimestamp(notification)))}</span>
          `
        : "";
      const removeButton = canRemoveStaffNotification(notification)
        ? `
            <button
              type="button"
              class="notification-delete-btn notification-delete-btn--local"
              data-staff-notification-action="remove"
              data-staff-notification-id="${esc(notification.id)}"
              aria-label="Remove notification from your view"
              title="Remove from your view"
            >
              <i class="bi bi-eye-slash"></i>
            </button>
          `
        : "";

      return `
        <article class="notification-card${unreadClass}${resolvedClass}" data-staff-notification-id="${esc(notification.id)}">
          <div class="notification-card__head">
            <div class="notification-card__head-main">
              <div class="notification-card__title">${unreadDot}${esc(notification.title)}</div>
              <p class="notification-card__body">${esc(displayBody)}</p>
            </div>
            <div class="notification-card__head-actions">
              ${resolvedBadge}
              <span class="${esc(badgeClass(notification.priority))}">${esc(notification.priority)}</span>
              ${removeButton}
            </div>
          </div>
          <div class="notification-card__meta">
            <span class="notification-meta-label">${esc(notification.category)}</span>
            <span class="notification-meta-separator" aria-hidden="true">|</span>
            <span>${esc(formatDateTime(notification.createdAt))}</span>
            <span class="notification-meta-separator" aria-hidden="true">|</span>
            <span>${esc(relativeTime(notification.createdAt))}</span>
            ${resolvedMeta}
          </div>
        </article>
      `;
    }).join("");
  };

  const accountRoleLabel = (value) => keyOf(value) === "staff" ? "Staff" : "Barangay Health Worker";
  const accountPresenceLabel = (value) => {
    const normalized = text(value);
    if (!normalized) return "Offline";
    if (keyOf(normalized) === "active") return "Active";
    return normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase();
  };
  const renderTopbarAccount = () => {
    const user = getCurrentBhwUser();
    const session = user ? getCurrentBhwSession(user.id) : null;
    const resolvedPresence = text(session?.presence) || (text(user?.status) === "Active" ? "Online" : text(user?.status));

    if (!user) {
      if (refs.staffAccountName) refs.staffAccountName.textContent = "Staff Account";
      if (refs.staffAccountMeta) refs.staffAccountMeta.textContent = "Barangay Health Worker";
      if (refs.staffAccountStatus) {
        refs.staffAccountStatus.textContent = "Not linked";
        refs.staffAccountStatus.dataset.state = "not-linked";
      }
      return;
    }

    if (refs.staffAccountName) refs.staffAccountName.textContent = user.fullName || "Assigned Staff";
    if (refs.staffAccountMeta) refs.staffAccountMeta.textContent = accountRoleLabel(user.role);
    if (refs.staffAccountStatus) {
      refs.staffAccountStatus.textContent = accountPresenceLabel(resolvedPresence || "Online");
      refs.staffAccountStatus.dataset.state = keyOf(resolvedPresence || "online") || "online";
    }
  };

  const USER_ROLE_ADMIN = "Admin";
  const USER_ROLE_BHW = "BHW";
  const parseTimestamp = (value) => {
    const timestamp = new Date(value).getTime();
    return Number.isFinite(timestamp) ? timestamp : 0;
  };
  const normalizeUserRole = (value) => text(value) === USER_ROLE_ADMIN ? USER_ROLE_ADMIN : USER_ROLE_BHW;
  const normalizeModuleUser = (entry = {}) => {
    const role = normalizeUserRole(text(entry.role) || text(entry.accountType));
    return {
      ...entry,
      id: text(entry.id) || uid(),
      fullName: text(entry.fullName),
      username: text(entry.username),
      contact: text(entry.contact),
      role,
      accountType: role === USER_ROLE_ADMIN ? USER_ROLE_ADMIN : USER_ROLE_BHW,
      status: text(entry.status) || "Active",
      password: String(entry.password || ""),
      credentialsUpdatedAt: text(entry.credentialsUpdatedAt),
      createdAt: text(entry.createdAt) || nowIso(),
      updatedAt: text(entry.updatedAt) || text(entry.createdAt) || nowIso(),
      updatedBy: text(entry.updatedBy) || "System Seed"
    };
  };
  const getStoredUsers = () => readList(USERS_STORAGE).map(normalizeModuleUser);
  const getStoredSessions = () => readList(SESSIONS_STORAGE)
    .sort((left, right) => parseTimestamp(right.lastSeenAt) - parseTimestamp(left.lastSeenAt));
  const writeStoredUsers = (users) => {
    state.users = Array.isArray(users) ? users.map(normalizeModuleUser) : [];
    return state.users;
  };
  const writeStoredSessions = (sessions) => {
    state.sessions = Array.isArray(sessions)
      ? [...sessions].sort((left, right) => parseTimestamp(right.lastSeenAt) - parseTimestamp(left.lastSeenAt))
      : [];
    return state.sessions;
  };
  const syncSupportStateFromServer = (serverState = {}) => {
    const incomingNotifications = Array.isArray(serverState.notifications)
      ? serverState.notifications.map(normalizeNotification)
      : null;
    const nextReadState = mergeReadStateWithNotifications(
      {
        ...(serverState.notificationReadState && typeof serverState.notificationReadState === "object"
          ? normalizeReadState(serverState.notificationReadState)
          : {}),
        ...state.notificationReadState
      },
      incomingNotifications || state.notifications
    );
    const nextResolvedState = mergeResolvedStateWithNotifications(
      {
        ...(serverState.notificationResolvedState && typeof serverState.notificationResolvedState === "object"
          ? normalizeResolvedState(serverState.notificationResolvedState)
          : {}),
        ...state.notificationResolvedState
      },
      incomingNotifications || state.notifications
    );
    if (Array.isArray(serverState.users)) {
      writeStoredUsers(serverState.users.map(normalizeModuleUser));
    }
    if (Array.isArray(serverState.sessions)) {
      writeStoredSessions(
          [...serverState.sessions].sort((left, right) => parseTimestamp(right.lastSeenAt) - parseTimestamp(left.lastSeenAt))
      );
    }
    if (Array.isArray(serverState.logs)) {
      state.activityLogs = serverState.logs
        .sort((left, right) => parseTimestamp(right.createdAt) - parseTimestamp(left.createdAt))
        .slice(0, 60);
    }
    if (incomingNotifications) {
      state.notificationReadState = nextReadState;
      state.notificationResolvedState = nextResolvedState;
      state.notifications = applyReadStateToNotifications(
        applyResolvedStateToNotifications(
          incomingNotifications,
          state.notificationResolvedState
        ),
        state.notificationReadState
      );
    } else if (nextResolvedState && typeof nextResolvedState === "object") {
      state.notificationReadState = nextReadState;
      state.notificationResolvedState = nextResolvedState;
      state.notifications = applyReadStateToNotifications(
        applyResolvedStateToNotifications(state.notifications, state.notificationResolvedState),
        state.notificationReadState
      );
    }
    syncNotificationRuntimeCache({
      notificationReadState: state.notificationReadState,
      notificationResolvedState: state.notificationResolvedState
    });
  };
  const roleName = (value) => keyOf(value) === "staff" ? "Staff" : "BHW";
  const defaultUsernameForRole = (role) => keyOf(role) === "staff" ? "staff.user" : "bhw.user";
  const defaultIpForRole = (role) => keyOf(role) === "staff" ? "192.168.10.24" : "192.168.10.31";

  const makeUsername = (value, fallback = "bhw.user") => {
    const slug = keyOf(value)
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.+|\.+$/g, "");
    return slug || fallback;
  };

  const findStoredUser = ({ fullName = "", accountType = "" } = {}) => {
    const users = readList(USERS_STORAGE);
    if (!fullName) return null;

    return users.find((user) => {
      const sameName = keyOf(user.fullName) === keyOf(fullName);
      if (!sameName) return false;
      if (!accountType) return true;
      return keyOf(user.accountType) === keyOf(accountType) || keyOf(user.role) === keyOf(accountType);
    }) || null;
  };

  const resolveSessionIp = (userId, fallbackIp) => {
    if (!userId) return fallbackIp;
    const sessions = readList(SESSIONS_STORAGE);
    const activeSession = sessions.find((session) => text(session.userId) === text(userId));
    return text(activeSession?.ipAddress) || fallbackIp;
  };

  const getCurrentBhwUser = () => {
    const users = getStoredUsers();
    const authUser = currentAuthUser && keyOf(currentAuthUser.normalizedRole || currentAuthUser.role) === "staff"
      ? normalizeModuleUser(currentAuthUser)
      : null;

    if (authUser) {
      const authMatch = users.find((user) =>
        text(user.id) === text(authUser.id)
        || keyOf(user.username) === keyOf(authUser.username)
      );
      const resolvedUser = authMatch || authUser;
      state.currentUserId = resolvedUser.id || "";
      return resolvedUser;
    }

    const selected = users.find((user) => text(user.id) === text(state.currentUserId) && text(user.role) !== USER_ROLE_ADMIN);
    if (selected) return selected;

    const sessions = getStoredSessions();
    const fromSession = sessions
      .map((session) => users.find((user) => text(user.id) === text(session.userId)))
      .find((user) => user && text(user.role) !== USER_ROLE_ADMIN && text(user.status) === "Active");

    const fallback = fromSession
      || users.find((user) => text(user.role) !== USER_ROLE_ADMIN && text(user.status) === "Active")
      || users.find((user) => text(user.role) !== USER_ROLE_ADMIN)
      || null;

    state.currentUserId = fallback?.id || "";
    return fallback;
  };

  const getCurrentBhwSession = (userId) => getStoredSessions().find((session) => text(session.userId) === text(userId)) || null;

  const hasPendingCredentialUpdate = (user = null) => {
    const source = user && typeof user === "object" ? user : getCurrentBhwUser();
    if (!source) {
      return requiresCredentialUpdate;
    }
    return text(source.role) !== USER_ROLE_ADMIN && text(source.credentialsUpdatedAt) === "";
  };

  const setCredentialStatusChipState = (chip, required = false) => {
    if (!chip) return;
    chip.textContent = required ? "Required" : "Security";
    chip.classList.toggle("bg-success-subtle", !required);
    chip.classList.toggle("text-success", !required);
    chip.classList.toggle("bg-warning-subtle", required);
    chip.classList.toggle("text-warning", required);
  };

  const syncSettingsUiMode = (user = null) => {
    const isRequiredMode = hasPendingCredentialUpdate(user);
    setCredentialStatusChipState(refs.settingsStatusChip, isRequiredMode);
    setCredentialStatusChipState(refs.settingsEditorStatusChip, isRequiredMode);
    if (refs.settingsEditorTitle) {
      refs.settingsEditorTitle.textContent = isRequiredMode
        ? "Update Temporary Password"
        : "Change Staff Credentials";
    }
    if (refs.settingsSubmitBtn) {
      refs.settingsSubmitBtn.innerHTML = isRequiredMode
        ? '<i class="bi bi-shield-check"></i>Update & Continue'
        : '<i class="bi bi-shield-check"></i>Save Credentials';
    }
    if (refs.settingsCurrentPasswordLabel) {
      refs.settingsCurrentPasswordLabel.textContent = isRequiredMode
        ? "Current Temporary Password"
        : "Current Password";
    }
    if (refs.settingsCurrentPassword) {
      refs.settingsCurrentPassword.placeholder = isRequiredMode
        ? "Enter current temporary password"
        : "Enter current password";
      refs.settingsCurrentPassword.required = false;
    }
    refs.settingsCancelBtn?.classList.toggle("d-none", isRequiredMode);
    refs.settingsChangeBtn?.classList.toggle("d-none", isRequiredMode);
  };

  const setSettingsEditorOpen = (open) => {
    refs.settingsSummaryView?.classList.toggle("d-none", open);
    refs.settingsCredentialsPanel?.classList.toggle("d-none", !open);
  };

  const setSettingsDisabled = (disabled) => {
    refs.settingsForm?.querySelectorAll("input, button").forEach((field) => {
      field.disabled = disabled;
    });
    if (refs.settingsChangeBtn) refs.settingsChangeBtn.disabled = disabled;
    if (!disabled) {
      if (refs.settingsRole) refs.settingsRole.disabled = false;
    }
  };

  const appendActivityLog = ({
    actor = "BHW",
    username = "bhw.user",
    action = "Updated medicine release",
    actionType = "updated",
    target = "",
    details = "",
    category = "Dispensing",
    resultLabel = "Success",
    resultTone = "success",
    createdAt = nowIso(),
    ipAddress = "192.168.10.31"
  }) => {
    const logs = readList(ACTIVITY_LOG_STORAGE);
    logs.unshift({
      id: uid(),
      actor,
      username,
      action,
      actionType,
      target,
      details,
      category,
      resultLabel,
      resultTone,
      ipAddress,
      createdAt
    });
    state.activityLogs = logs
      .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
      .slice(0, 60);
  };

  const saveState = () => {};
  const emitInventoryNotificationRefresh = () => {
    window.dispatchEvent(new CustomEvent("mss:inventory-updated"));
  };

  const showNotice = (message, type = "success") => {
    if (!refs.moduleAlert) return;
    refs.moduleAlert.className = `alert alert-${type}`;
    refs.moduleAlert.textContent = message;
    refs.moduleAlert.classList.remove("d-none");
    window.clearTimeout(alertTimer);
    alertTimer = window.setTimeout(() => refs.moduleAlert?.classList.add("d-none"), 3200);
  };

  const clearNotice = () => {
    window.clearTimeout(alertTimer);
    refs.moduleAlert?.classList.add("d-none");
  };

  const setSettingsNotice = (message, tone = "muted") => {
    if (!refs.settingsNotice) return;
    refs.settingsNotice.textContent = message;
    refs.settingsNotice.classList.remove("is-muted", "is-danger", "is-success");
    refs.settingsNotice.classList.add(
      tone === "danger" ? "is-danger" : tone === "success" ? "is-success" : "is-muted"
    );
  };

  const showTransientSuccess = ({ title = "Success", body = "Action completed successfully.", fallback = "Saved successfully." } = {}) => {
    if (!dispenseSuccessModal) {
      showNotice(fallback);
      return;
    }

    window.clearTimeout(alertTimer);
    refs.moduleAlert?.classList.add("d-none");

    if (refs.dispenseSuccessTitle) refs.dispenseSuccessTitle.textContent = title;
    if (refs.dispenseSuccessBody) refs.dispenseSuccessBody.textContent = body;

    window.clearTimeout(dispenseSuccessTimer);
    dispenseSuccessModal.show();
    dispenseSuccessTimer = window.setTimeout(() => dispenseSuccessModal.hide(), 1500);
  };

  const showDispenseSuccess = ({ medicineName = "Medicine", residentName = "Resident", quantity = 0, unit = "units" } = {}) => {
    showTransientSuccess({
      title: "Successfully Dispensed",
      body: `${medicineName} was dispensed to ${residentName} (${formatNumber(quantity)} ${unit}).`,
      fallback: `${medicineName} dispensed to ${residentName}.`
    });
  };

  const showResidentSelectedSuccess = ({ residentName = "Resident" } = {}) => {
    showTransientSuccess({
      title: "Resident Selected",
      body: `${residentName} is ready for dispensing.`,
      fallback: `${residentName} is ready for dispensing.`
    });
  };

  const closeMobileSidebar = () => {
    refs.sidebar?.classList.remove("open");
    refs.sidebarBackdrop?.classList.remove("show");
    document.body.classList.remove("sidebar-open");
  };

  const focusCredentialUpdateField = () => {
    window.setTimeout(() => {
      if (refs.settingsCurrentPassword) {
        refs.settingsCurrentPassword.focus();
        return;
      }
      if (refs.settingsPassword) {
        refs.settingsPassword.focus();
        return;
      }
      refs.settingsUsername?.focus();
    }, 120);
  };

  const forceCredentialUpdateFlow = ({ focus = true } = {}) => {
    setActiveSection("my-settings");
    if (history.replaceState) {
      history.replaceState(null, "", `${window.location.pathname}${window.location.search}#my-settings`);
    }
    renderSettings();
    setSettingsEditorOpen(true);
    setSettingsNotice("Enter your current temporary password, then set a new password to continue.", "danger");
    closeMobileSidebar();
    if (focus) {
      focusCredentialUpdateField();
    }
  };

  const blockPendingCredentialAccess = (target = "") => {
    if (!requiresCredentialUpdate) return false;
    if (target === "my-settings") return false;
    forceCredentialUpdateFlow();
    return true;
  };

  const releaseInitialStaffSectionBootState = () => {
    document.documentElement.classList.remove("staff-section-booting");
    document.documentElement.removeAttribute("data-staff-initial-section");
  };

  const setActiveSection = (sectionId) => {
    const fallbackId = staffSections[0]?.id || "";
    const nextId = staffSections.some((section) => section.id === sectionId) ? sectionId : fallbackId;
    if (!nextId) return;

    if (nextId !== "my-settings") {
      setSettingsEditorOpen(false);
    }

    if (nextId === "notifications") {
      renderStaffNotifications();
    }

    staffSections.forEach((section) => {
      section.classList.toggle("is-active", section.id === nextId);
    });

    staffNavLinks.forEach((link) => {
      link.classList.toggle("active", text(link.getAttribute("href")).replace(/^#/, "") === nextId);
    });

    releaseInitialStaffSectionBootState();
  };

  const openSection = (sectionId) => {
    if (!sectionId) return;
    if (blockPendingCredentialAccess(sectionId)) return;
    setActiveSection(sectionId);
    if (history.replaceState) {
      history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${sectionId}`);
    }
    closeMobileSidebar();
  };

  const toggleSidebar = () => {
    if (!refs.sidebar || !refs.sidebarBackdrop) return;
    if (isMobile()) {
      refs.sidebar.classList.toggle("open");
      refs.sidebarBackdrop.classList.toggle("show");
      document.body.classList.toggle("sidebar-open");
      return;
    }

    refs.sidebar.classList.toggle("collapsed");
  };

  const normalizeMedicine = (entry = {}) => {
    const parsedExpiry = new Date(text(entry.expiryDate));
    const safeExpiry = Number.isNaN(parsedExpiry.getTime())
      ? new Date(Date.now() + (180 * 86400000)).toISOString().slice(0, 10)
      : parsedExpiry.toISOString().slice(0, 10);
    const recordStatus = text(entry.recordStatus || entry.record_status).toLowerCase() === "archived" ? "archived" : "active";

    return {
      id: text(entry.id) || uid(),
      name: text(entry.name),
      genericName: text(entry.genericName),
      category: text(entry.category) || "General",
      form: text(entry.form) || "Tablet",
      strength: text(entry.strength),
      stockOnHand: Math.max(0, Math.round(numeric(entry.stockOnHand))),
      reorderLevel: Math.max(1, Math.round(numeric(entry.reorderLevel) || 1)),
      unit: text(entry.unit) || "units",
      batchNumber: text(entry.batchNumber) || "-",
      expiryDate: safeExpiry,
      supplier: text(entry.supplier) || "Ligao City Coastal RHU Supply",
      location: text(entry.location) || "Main Cabinet",
      unitCost: Number(numeric(entry.unitCost).toFixed(2)),
      recordStatus,
      updatedBy: text(entry.updatedBy) || "Nurse-in-Charge",
      lastUpdatedAt: text(entry.lastUpdatedAt) || nowIso(),
      batches: Array.isArray(entry.batches) ? entry.batches.map(normalizeBatch) : [],
      activeBatchesCount: typeof entry.activeBatchesCount === "number" ? entry.activeBatchesCount : 0
    };
  };

  const normalizeBatch = (entry = {}) => ({
    id: text(entry.id) || `batch_${uid()}`,
    medicineId: text(entry.medicineId || entry.medicine_id),
    batchNumber: text(entry.batchNumber || entry.batch_number).toUpperCase() || "-",
    expiryDate: text(entry.expiryDate || entry.expiry_date),
    quantityReceived: Math.max(0, Math.round(numeric(entry.quantityReceived || entry.quantity_received))),
    quantityRemaining: Math.max(0, Math.round(numeric(entry.quantityRemaining || entry.quantity_remaining))),
    receivedDate: text(entry.receivedDate || entry.received_date),
    sourceType: text(entry.sourceType || entry.source_type) || "initial",
    sourceReference: text(entry.sourceReference || entry.source_reference),
    status: text(entry.status) || "active",
    createdAt: text(entry.createdAt || entry.created_at) || nowIso(),
    updatedAt: text(entry.updatedAt || entry.updated_at) || nowIso()
  });

  const normalizeMovement = (entry = {}) => ({
    id: text(entry.id) || uid(),
    medicineId: text(entry.medicineId || entry.medicine_id),
    medicineName: text(entry.medicineName || entry.medicine_name),
    batchId: text(entry.batchId || entry.batch_id),
    batchNumber: text(entry.batchNumber || entry.batch_number),
    batchExpiry: text(entry.batchExpiry || entry.batch_expiry),
    actionType: text(entry.actionType || entry.action_type) || "adjusted",
    quantity: Math.max(0, Math.round(numeric(entry.quantity))),
    diseaseCategory: text(entry.diseaseCategory || entry.disease_category),
    illness: text(entry.illness),
    note: text(entry.note) || "Inventory movement recorded.",
    stockBefore: Math.max(0, Math.round(numeric(entry.stockBefore || entry.stock_before))),
    stockAfter: Math.max(0, Math.round(numeric(entry.stockAfter || entry.stock_after))),
    createdAt: text(entry.createdAt || entry.created_at) || nowIso(),
    user: text(entry.user || entry.user_name) || "Nurse-in-Charge",
    recipientId: text(entry.recipientId || entry.recipient_id),
    recipientName: text(entry.recipientName || entry.recipient_name),
    recipientBarangay: text(entry.recipientBarangay || entry.recipient_barangay),
    releasedByRole: text(entry.releasedByRole || entry.released_by_role),
    releasedByName: text(entry.releasedByName || entry.released_by_name),
    releasedByUserId: text(entry.releasedByUserId || entry.released_by_user_id),
    linkedRequestId: text(entry.linkedRequestId || entry.linked_request_id),
    linkedRequestItemId: text(entry.linkedRequestItemId || entry.linked_request_item_id),
    linkedRequestGroupId: text(entry.linkedRequestGroupId || entry.linked_request_group_id),
    linkedRequestCode: text(entry.linkedRequestCode || entry.linked_request_code)
  });

  const normalizeResidentAccount = (entry = {}) => ({
    id: text(entry.id) || text(entry.residentId) || text(entry.resident_id) || uid(),
    residentId: text(entry.residentId) || text(entry.resident_id) || `MSR-${new Date().getFullYear()}-${uid().slice(-4).toUpperCase()}`,
    householdId: text(entry.householdId) || text(entry.household_id),
    fullName: text(entry.fullName) || text(entry.full_name) || "Resident Account",
    barangay: text(entry.barangay) || "Cabarian",
    zone: text(entry.zone),
    city: text(entry.city) || "Ligao City",
    province: text(entry.province) || "Albay",
    address: text(entry.address),
    source: text(entry.source) || "medicine-system",
    lastDispensedAt: text(entry.lastDispensedAt || entry.last_dispensed_at),
    lastDispensedMedicine: text(entry.lastDispensedMedicine || entry.last_dispensed_medicine)
  });

  const loadCachedState = () => ({
    inventory: readList(STORAGE.inventory).map(normalizeMedicine),
    inventoryBatches: readList(STORAGE.inventoryBatches).map(normalizeBatch),
    movements: readList(STORAGE.movements).map(normalizeMovement),
    residentAccounts: readList(STORAGE.residents).map(normalizeResidentAccount),
    users: getStoredUsers(),
    sessions: getStoredSessions(),
    activityLogs: readList(ACTIVITY_LOG_STORAGE),
    notifications: getStoredNotifications(),
    notificationReadState: { ...state.notificationReadState }
  });

  const syncStateFromServer = (serverState = {}) => {
    if (Array.isArray(serverState.inventoryBatches)) {
      state.inventoryBatches = serverState.inventoryBatches.map(normalizeBatch);
    }
    if (Array.isArray(serverState.inventory)) {
      inventoryExpectedVersions = Object.fromEntries(serverState.inventory
        .map((entry) => [text(entry.id), text(entry.lastUpdatedAt || entry.last_updated_at)])
        .filter(([id, version]) => id && version));
      state.inventory = serverState.inventory.map((entry) => {
        const med = normalizeMedicine(entry);
        const medBatches = (med.batches && med.batches.length)
          ? med.batches
          : (state.inventoryBatches || []).filter((b) => b.medicineId === med.id);
        med.batches = medBatches;
        const activeBatches = medBatches.filter((b) => b.status === "active" && numeric(b.quantityRemaining) > 0);
        if (activeBatches.length > 0) {
          const validActiveBatches = activeBatches
            .filter((b) => daysUntil(b.expiryDate) >= 0)
            .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
          const primaryBatch = validActiveBatches.length > 0
            ? validActiveBatches[0]
            : [...activeBatches].sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime())[0];
          med.batchNumber = primaryBatch.batchNumber;
          med.expiryDate = primaryBatch.expiryDate;
        }
        return med;
      });
    }
    if (Array.isArray(serverState.movements)) {
      state.movements = serverState.movements.map(normalizeMovement);
    }
    if (Array.isArray(serverState.residentAccounts)) {
      state.residentAccounts = serverState.residentAccounts.map(normalizeResidentAccount);
    }
    saveState();
  };

  const createStaffStateSnapshot = () => ({
    inventory: cloneEntries(state.inventory),
    inventoryBatches: cloneEntries(state.inventoryBatches),
    movements: cloneEntries(state.movements),
    residentAccounts: cloneEntries(state.residentAccounts),
    users: cloneEntries(state.users),
    sessions: cloneEntries(state.sessions),
    activityLogs: cloneEntries(state.activityLogs),
    notifications: cloneEntries(state.notifications),
    notificationReadState: { ...state.notificationReadState },
    notificationResolvedState: { ...state.notificationResolvedState }
  });

  const restoreStaffStateSnapshot = (snapshot) => {
    if (!snapshot) return;
    state.inventoryBatches = Array.isArray(snapshot.inventoryBatches) ? snapshot.inventoryBatches.map(normalizeBatch) : [];
    state.inventory = snapshot.inventory.map(normalizeMedicine);
    state.movements = snapshot.movements.map(normalizeMovement);
    state.residentAccounts = snapshot.residentAccounts.map(normalizeResidentAccount);
    state.users = snapshot.users.map(normalizeModuleUser);
    state.sessions = [...snapshot.sessions].sort((left, right) => parseTimestamp(right.lastSeenAt) - parseTimestamp(left.lastSeenAt));
    state.activityLogs = cloneEntries(snapshot.activityLogs);
    state.notificationReadState = mergeReadStateWithNotifications(
      snapshot.notificationReadState,
      snapshot.notifications
    );
    state.notificationResolvedState = mergeResolvedStateWithNotifications(
      snapshot.notificationResolvedState,
      snapshot.notifications
    );
    state.notifications = applyReadStateToNotifications(
      applyResolvedStateToNotifications(
        snapshot.notifications.map(normalizeNotification),
        state.notificationResolvedState
      ),
      state.notificationReadState
    );
    saveState();
  };

  const persistStaffState = async ({ showSyncError = true, collections = null } = {}) => {
    saveState();
    syncNotificationRuntimeCache({
      notificationReadState: state.notificationReadState,
      notificationResolvedState: state.notificationResolvedState
    });
    const requestId = ++lastQueuedStaffPersistId;
    const fullSnapshot = createStaffPersistSnapshot();
    let snapshot = fullSnapshot;

    if (Array.isArray(collections) && collections.length > 0) {
      snapshot = {};
      collections.forEach((key) => {
        if (key in fullSnapshot) {
          snapshot[key] = fullSnapshot[key];
        }
      });
      if (snapshot.inventory && fullSnapshot.inventoryExpectedVersions) {
        snapshot.inventoryExpectedVersions = fullSnapshot.inventoryExpectedVersions;
      }
    }

    staffPersistQueue = staffPersistQueue
      .catch(() => null)
      .then(async () => {
        try {
          const payload = await requestJson(STATE_ENDPOINT, {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              state: snapshot
            })
          });
          if (requestId === lastQueuedStaffPersistId) {
            syncSupportStateFromServer(payload.state || {});
            syncStateFromServer(payload.state || {});
          }
          return payload;
        } catch (error) {
          saveState();
          if (showSyncError) throw error;
          console.error("Unable to persist staff dispensing state.", error);
          return null;
        }
      });

    return staffPersistQueue;
  };

  const hydrateStaffState = async () => {
    if (staffStateHydrationPromise) {
      await staffStateHydrationPromise;
      return;
    }

    staffStateHydrationPromise = (async () => {
      const cachedState = loadCachedState();

      try {
        const payload = await requestJson(`${STATE_ENDPOINT}?t=${Date.now()}`);
        const serverState = payload?.state || {};
        syncSupportStateFromServer(serverState);
        syncStateFromServer(serverState);
      } catch (error) {
        const hasCachedData = cachedState.inventory.length > 0
          || cachedState.movements.length > 0
          || cachedState.residentAccounts.length > 0
          || cachedState.users.length > 0
          || cachedState.sessions.length > 0
          || cachedState.notifications.length > 0;
        if (hasCachedData) {
          state.inventoryBatches = cachedState.inventoryBatches || [];
          state.inventory = cachedState.inventory;
          state.movements = cachedState.movements;
          state.residentAccounts = cachedState.residentAccounts;
          state.users = cachedState.users;
          state.sessions = cachedState.sessions;
          state.activityLogs = cachedState.activityLogs;
          state.notifications = cachedState.notifications;
          state.notificationReadState = cachedState.notificationReadState || {};
          saveState();
          showNotice("Unable to refresh backend staff data right now. Showing the last synced records on this page.", "warning");
          return;
        }

        console.error("Unable to load backend dispensing data right now.", error);
      }
    })();

    try {
      await staffStateHydrationPromise;
    } finally {
      staffStateHydrationPromise = null;
    }
  };

  const residentAddressLabel = (resident) => [
    text(resident.zone),
    text(resident.barangay),
    text(resident.city)
  ].filter(Boolean).join(", ");

  const medicineLabel = (medicine) => `${text(medicine.name)}${text(medicine.strength) ? ` ${text(medicine.strength)}` : ""}`;
  const medicinePickerMeta = (medicine) => [
    text(medicine.genericName),
    text(medicine.form),
    text(medicine.batchNumber) ? `Batch ${text(medicine.batchNumber)}` : ""
  ].filter(Boolean).join(" | ");
  const medicineSearchText = (medicine) => [
    medicineLabel(medicine),
    text(medicine.genericName),
    text(medicine.category),
    text(medicine.form),
    text(medicine.strength),
    text(medicine.batchNumber),
    text(medicine.unit)
  ].join(" ").toLowerCase();
  const isActiveMedicine = (medicine) => text(medicine?.recordStatus).toLowerCase() !== "archived";

  const getDispensableBatches = (medicine) => {
    if (!medicine) return [];
    const medBatches = (medicine.batches && medicine.batches.length)
      ? medicine.batches
      : (state.inventoryBatches || []).filter((b) => b.medicineId === medicine.id);
    return medBatches
      .filter((b) => b.status === "active" && numeric(b.quantityRemaining) > 0 && daysUntil(b.expiryDate) >= 0)
      .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
  };

  const getDispensableStock = (medicine) => {
    if (!medicine) return 0;
    const medBatches = (medicine.batches && medicine.batches.length)
      ? medicine.batches
      : (state.inventoryBatches || []).filter((b) => b.medicineId === medicine.id);
    const activeBatches = medBatches.filter((b) => b.status === "active" && numeric(b.quantityRemaining) > 0);
    if (activeBatches.length > 0) {
      return activeBatches
        .filter((b) => daysUntil(b.expiryDate) >= 0)
        .reduce((sum, b) => sum + numeric(b.quantityRemaining), 0);
    }
    return daysUntil(medicine.expiryDate) >= 0 ? Math.max(0, numeric(medicine.stockOnHand)) : 0;
  };

  const isExpiredMedicine = (medicine) => {
    if (!medicine) return true;
    const medBatches = (medicine.batches && medicine.batches.length)
      ? medicine.batches
      : (state.inventoryBatches || []).filter((b) => b.medicineId === medicine.id);
    const activeBatches = medBatches.filter((b) => b.status === "active" && numeric(b.quantityRemaining) > 0);
    if (activeBatches.length > 0) {
      return !activeBatches.some((b) => daysUntil(b.expiryDate) >= 0);
    }
    return daysUntil(medicine.expiryDate) < 0;
  };

  const getActiveMedicines = () => state.inventory.filter(isActiveMedicine);
  const getSortedMedicines = ({ includeExpired = true } = {}) => [...getActiveMedicines()]
    .filter((medicine) => includeExpired || !isExpiredMedicine(medicine))
    .sort((left, right) => medicineLabel(left).localeCompare(medicineLabel(right)));
  const movementConditionLabel = (movement) => {
    const diseaseCategory = text(movement?.diseaseCategory);
    const illness = text(movement?.illness);
    if (diseaseCategory && illness) return `${diseaseCategory} | ${illness}`;
    return diseaseCategory || illness || "";
  };
  const getDispenseMovements = () => state.movements
    .filter((movement) => keyOf(movement.actionType) === "dispense")
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
  const movementMatchesResident = (movement, resident) => (
    text(movement.recipientId).toLowerCase() === text(resident.residentId).toLowerCase()
    || (
      !text(movement.recipientId)
      && text(movement.recipientName).toLowerCase() === text(resident.fullName).toLowerCase()
    )
  );
  const getResidentDispenseHistory = (resident) => {
    if (!resident) return [];
    return getDispenseMovements().filter((movement) => movementMatchesResident(movement, resident));
  };
  const getResidentStatusMeta = ({ totalReleases = 0, lastMovement = null } = {}) => {
    if (!lastMovement || totalReleases <= 0) {
      return { label: "New", tone: "neutral", helper: "No recorded dispense yet." };
    }

    const daysSinceLastRelease = Math.max(0, Math.round((Date.now() - new Date(lastMovement.createdAt).getTime()) / 86400000));
    if (daysSinceLastRelease <= 7) {
      return { label: "Recent", tone: "success", helper: "Dispensed within the last 7 days." };
    }
    if (totalReleases >= 5) {
      return { label: "Frequent", tone: "success", helper: "Multiple dispensing records on file." };
    }
    if (daysSinceLastRelease <= 30) {
      return { label: "Active", tone: "success", helper: "Dispensed within the last 30 days." };
    }
    return { label: "Follow-up", tone: "warning", helper: "No recent medicine dispensing recorded." };
  };
  const getResidentStats = (resident) => {
    const history = getResidentDispenseHistory(resident);
    const lastMovement = history[0] || null;
    return {
      history,
      totalReleases: history.length,
      totalUnits: history.reduce((total, movement) => total + Math.max(0, numeric(movement.quantity)), 0),
      lastMovement,
      lastMedicine: text(lastMovement?.medicineName) || "-",
      lastReleaseAt: text(lastMovement?.createdAt),
      status: getResidentStatusMeta({ totalReleases: history.length, lastMovement })
    };
  };
  const isVisiblePatientAccount = (resident, stats = getResidentStats(resident)) => (
    text(resident?.source).toLowerCase() !== "household-system" || stats.totalReleases > 0
  );
  const residentSourceLabel = (resident) => text(resident?.source).toLowerCase().startsWith("household")
    ? "Household"
    : "Manual";
  const migrateLegacyHouseholdPatientAccounts = () => {
    let changed = false;

    state.residentAccounts = state.residentAccounts.reduce((carry, resident) => {
      const source = text(resident?.source).toLowerCase();
      if (source !== "household-system") {
        carry.push(resident);
        return carry;
      }

      const stats = getResidentStats(resident);
      const shouldKeep = stats.totalReleases > 0 || Boolean(text(resident.lastDispensedAt) || text(resident.lastDispensedMedicine));
      if (!shouldKeep) {
        changed = true;
        return carry;
      }

      carry.push({
        ...resident,
        source: "household-linked"
      });
      if (source !== "household-linked") {
        changed = true;
      }
      return carry;
    }, []);

    if (changed) {
      state.residentAccounts.sort((left, right) => text(left.fullName).localeCompare(text(right.fullName)));
    }

    return changed;
  };
  const residentStatusChipClass = (tone) => {
    if (tone === "warning") return "staff-chip staff-chip--warning";
    if (tone === "neutral") return "staff-chip staff-chip--neutral";
    return "staff-chip";
  };
  const stockStatusChipClass = (tone) => {
    if (tone === "warning") return "staff-chip staff-chip--warning";
    if (tone === "danger") return "staff-chip staff-chip--danger";
    return "staff-chip";
  };

  const seedInventory = () => ([
    {
      name: "Paracetamol",
      genericName: "Acetaminophen",
      category: "Analgesic",
      form: "Tablet",
      strength: "500mg",
      stockOnHand: 540,
      reorderLevel: 220,
      unit: "tablets",
      batchNumber: "PCM-2026-041",
      expiryDate: "2026-09-14",
      supplier: "Ligao City Coastal RHU Supply",
      location: "Main Cabinet A",
      unitCost: 2.15
    },
    {
      name: "Amoxicillin",
      genericName: "Amoxicillin Trihydrate",
      category: "Antibiotic",
      form: "Capsule",
      strength: "500mg",
      stockOnHand: 95,
      reorderLevel: 160,
      unit: "capsules",
      batchNumber: "AMX-2026-013",
      expiryDate: "2026-05-22",
      supplier: "DOH Provincial Supply",
      location: "Antibiotic Shelf",
      unitCost: 5.4
    },
    {
      name: "Cetirizine",
      genericName: "Cetirizine Hydrochloride",
      category: "Antihistamine",
      form: "Tablet",
      strength: "10mg",
      stockOnHand: 132,
      reorderLevel: 120,
      unit: "tablets",
      batchNumber: "CTZ-2026-020",
      expiryDate: "2026-08-09",
      supplier: "Ligao City Coastal RHU Supply",
      location: "Allergy Drawer",
      unitCost: 3.8
    },
    {
      name: "ORS",
      genericName: "Oral Rehydration Salts",
      category: "Hydration",
      form: "Sachet",
      strength: "20.5g",
      stockOnHand: 62,
      reorderLevel: 120,
      unit: "sachets",
      batchNumber: "ORS-2026-115",
      expiryDate: "2026-04-30",
      supplier: "DOH Provincial Supply",
      location: "Emergency Rack",
      unitCost: 7.25
    },
    {
      name: "Lagundi",
      genericName: "Vitex negundo",
      category: "Herbal",
      form: "Syrup",
      strength: "60mL",
      stockOnHand: 28,
      reorderLevel: 40,
      unit: "bottles",
      batchNumber: "LGD-2026-018",
      expiryDate: "2026-04-16",
      supplier: "LGU Herbal Procurement",
      location: "Liquid Cabinet",
      unitCost: 68
    },
    {
      name: "Zinc Sulfate",
      genericName: "Zinc Sulfate",
      category: "Supplement",
      form: "Tablet",
      strength: "20mg",
      stockOnHand: 0,
      reorderLevel: 90,
      unit: "tablets",
      batchNumber: "ZNC-2026-006",
      expiryDate: "2026-07-20",
      supplier: "Ligao City Coastal RHU Supply",
      location: "Supplement Shelf",
      unitCost: 1.9
    },
    {
      name: "Metformin",
      genericName: "Metformin Hydrochloride",
      category: "Maintenance",
      form: "Tablet",
      strength: "500mg",
      stockOnHand: 186,
      reorderLevel: 140,
      unit: "tablets",
      batchNumber: "MTF-2026-044",
      expiryDate: "2026-11-03",
      supplier: "City Medical Depot",
      location: "Maintenance Cabinet",
      unitCost: 4.3
    },
    {
      name: "Salbutamol",
      genericName: "Salbutamol Sulfate",
      category: "Respiratory",
      form: "Tablet",
      strength: "2mg",
      stockOnHand: 74,
      reorderLevel: 110,
      unit: "tablets",
      batchNumber: "SLB-2026-017",
      expiryDate: "2026-06-18",
      supplier: "City Medical Depot",
      location: "Respiratory Tray",
      unitCost: 3.15
    },
    {
      name: "Amlodipine",
      genericName: "Amlodipine Besylate",
      category: "Maintenance",
      form: "Tablet",
      strength: "5mg",
      stockOnHand: 154,
      reorderLevel: 100,
      unit: "tablets",
      batchNumber: "AML-2026-008",
      expiryDate: "2026-10-01",
      supplier: "Ligao City Coastal RHU Supply",
      location: "Maintenance Cabinet",
      unitCost: 6.1
    }
  ]).map((entry, index) => normalizeMedicine({
    ...entry,
    lastUpdatedAt: new Date(Date.now() - ((index + 1) * 3600000)).toISOString()
  }));

  const seedResidentAccounts = () => ([
    {
      residentId: "RS-2026-0012",
      householdId: "HH-2026-004",
      fullName: "Maria Santos",
      barangay: "Cabarian",
      zone: "Zone 2",
      city: "Ligao City",
      province: "Albay",
      source: "household-system"
    },
    {
      residentId: "RS-2026-0048",
      householdId: "HH-2026-011",
      fullName: "Juan Dela Cruz",
      barangay: "Cabarian",
      zone: "Zone 4",
      city: "Ligao City",
      province: "Albay",
      source: "household-system"
    },
    {
      residentId: "MSR-2026-0001",
      fullName: "Lorna Reyes",
      barangay: "Bonga",
      city: "Ligao City",
      province: "Albay",
      source: "medicine-system"
    },
    {
      residentId: "MSR-2026-0002",
      fullName: "Kevin Ramos",
      barangay: "Tinago",
      city: "Ligao City",
      province: "Albay",
      source: "medicine-system"
    },
    {
      residentId: "MSR-2026-0003",
      fullName: "Ana Lopez",
      barangay: "Busac",
      city: "Oas",
      province: "Albay",
      source: "medicine-system"
    }
  ]).map(normalizeResidentAccount);

  const seedMovements = (inventory) => {
    const findByName = (name) => inventory.find((medicine) => medicine.name === name);
    return [
      {
        medicineName: "Paracetamol",
        actionType: "restock",
        quantity: 180,
        stockBefore: 360,
        stockAfter: 540,
        createdAt: new Date(Date.now() - (2 * 3600000)).toISOString(),
        note: "Monthly replenishment from RHU supply."
      },
      {
        medicineName: "ORS",
        actionType: "dispense",
        quantity: 18,
        diseaseCategory: "Diarrhea",
        illness: "Acute diarrhea",
        stockBefore: 80,
        stockAfter: 62,
        createdAt: new Date(Date.now() - (5 * 3600000)).toISOString(),
        note: "Distributed for diarrhea support cases.",
        recipientId: "RS-2026-0012",
        recipientName: "Maria Santos",
        recipientBarangay: "Cabarian",
        releasedByRole: "BHW",
        releasedByName: "Assigned BHW"
      },
      {
        medicineName: "Lagundi",
        actionType: "dispense",
        quantity: 6,
        diseaseCategory: "Cough / Cold",
        illness: "Cough and colds",
        stockBefore: 34,
        stockAfter: 28,
        createdAt: new Date(Date.now() - (9 * 3600000)).toISOString(),
        note: "Dispensed for cough and colds consultations.",
        recipientId: "MSR-2026-0001",
        recipientName: "Lorna Reyes",
        recipientBarangay: "Bonga",
        releasedByRole: "BHW",
        releasedByName: "Field BHW"
      },
      {
        medicineName: "Zinc Sulfate",
        actionType: "dispose",
        quantity: 20,
        stockBefore: 20,
        stockAfter: 0,
        createdAt: new Date(Date.now() - (26 * 3600000)).toISOString(),
        note: "Expired batch removed from shelf."
      },
      {
        medicineName: "Salbutamol",
        actionType: "restock",
        quantity: 40,
        stockBefore: 34,
        stockAfter: 74,
        createdAt: new Date(Date.now() - (34 * 3600000)).toISOString(),
        note: "Supplemental request delivered by city medical depot."
      }
    ].map((entry) => {
      const medicine = findByName(entry.medicineName);
      return normalizeMovement({
        ...entry,
        medicineId: medicine?.id || "",
        user: entry.releasedByName || "Nurse-in-Charge"
      });
    });
  };

  const nextResidentAccountCode = () => {
    const year = new Date().getFullYear();
    const count = state.residentAccounts.filter((resident) => text(resident.residentId).startsWith(`MSR-${year}-`)).length + 1;
    return `MSR-${year}-${String(count).padStart(4, "0")}`;
  };

  const mergeResidentAccounts = (entries = []) => {
    let changed = false;

    entries.forEach((entry) => {
      const incoming = normalizeResidentAccount(entry);
      const existing = state.residentAccounts.find((resident) =>
        text(resident.residentId).toLowerCase() === text(incoming.residentId).toLowerCase()
        || (
          text(resident.fullName).toLowerCase() === text(incoming.fullName).toLowerCase()
          && text(resident.barangay).toLowerCase() === text(incoming.barangay).toLowerCase()
        )
      );

      if (!existing) {
        state.residentAccounts.push(incoming);
        changed = true;
        return;
      }

      const snapshot = JSON.stringify(existing);
      existing.householdId = existing.householdId || incoming.householdId;
      existing.barangay = existing.barangay || incoming.barangay;
      existing.zone = existing.zone || incoming.zone;
      existing.city = existing.city || incoming.city;
      existing.province = existing.province || incoming.province;
      existing.address = existing.address || incoming.address;
      existing.source = existing.source === "medicine-system" ? existing.source : incoming.source;
      existing.lastDispensedAt = existing.lastDispensedAt || incoming.lastDispensedAt;
      existing.lastDispensedMedicine = existing.lastDispensedMedicine || incoming.lastDispensedMedicine;

      if (JSON.stringify(existing) !== snapshot) {
        changed = true;
      }
    });

    state.residentAccounts.sort((left, right) => text(left.fullName).localeCompare(text(right.fullName)));
    return changed;
  };

  const ensureSeedData = () => {
    state.inventory = readList(STORAGE.inventory).map(normalizeMedicine);
    state.movements = readList(STORAGE.movements).map(normalizeMovement);
    state.residentAccounts = readList(STORAGE.residents).map(normalizeResidentAccount);

    if (!state.inventory.length) {
      state.inventory = seedInventory();
    }

    if (!state.residentAccounts.length) {
      state.residentAccounts = seedResidentAccounts();
    }

    if (!state.movements.length) {
      state.movements = seedMovements(state.inventory);
    }
  };

  const syncHouseholdResidents = async () => {
    if (state.householdResidentsLoaded || state.householdResidentsSyncing) return;
    state.householdResidentsSyncing = true;
    state.householdResidentsError = "";
    renderCabarianResidentResults();

    try {
      const items = [];
      let offset = 0;
      let pageCount = 0;

      while (pageCount < 20) {
        const params = new URLSearchParams({
          limit: "250",
          offset: String(offset)
        });

        const response = await fetch(`${HOUSEHOLD_RESIDENT_API}?${params.toString()}`, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store"
        });

        let payload = null;
        try {
          payload = await response.json();
        } catch (error) {
          payload = null;
        }

        if (!response.ok || !payload || payload.success !== true) {
          throw new Error(
            String(payload?.message || payload?.error || "Unable to load Cabarian residents from the household system.")
          );
        }

        const pageItems = Array.isArray(payload?.data?.items) ? payload.data.items : [];
        items.push(...pageItems);
        pageCount += 1;

        if (pageItems.length < 250) break;
        offset += 250;
      }

      state.householdResidentsLoaded = true;
      state.householdResidents = items.map((entry) => normalizeResidentAccount({
        resident_id: entry?.resident_id,
        household_id: entry?.household_id,
        full_name: entry?.full_name,
        zone: entry?.zone,
        barangay: entry?.barangay,
        city: entry?.city,
        province: entry?.province,
        address: entry?.address,
        source: "household-system"
      })).sort((left, right) => text(left.fullName).localeCompare(text(right.fullName)));
    } catch (error) {
      state.householdResidentsLoaded = false;
      state.householdResidents = [];
      state.householdResidentsError = "Unable to load Cabarian residents from the household system right now.";
    } finally {
      state.householdResidentsSyncing = false;
      renderCabarianResidentResults();
    }
  };

  const getStatus = (medicine) => {
    if (!medicine) {
      return { key: "out-of-stock", label: "Out of Stock", tone: "danger", note: "No medicine record" };
    }

    const medBatches = (medicine.batches && medicine.batches.length)
      ? medicine.batches
      : (state.inventoryBatches || []).filter((b) => b.medicineId === medicine.id);
    const activeBatches = medBatches.filter((b) => b.status === "active" && numeric(b.quantityRemaining) > 0);

    let effectiveExpiryDate = medicine.expiryDate;
    let effectiveStock = numeric(medicine.stockOnHand);
    let safeReserveStock = 0;

    if (activeBatches.length > 0) {
      const validBatches = activeBatches
        .filter((b) => daysUntil(b.expiryDate) >= 0)
        .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
      if (validBatches.length > 0) {
        effectiveExpiryDate = validBatches[0].expiryDate;
        effectiveStock = validBatches.reduce((sum, b) => sum + numeric(b.quantityRemaining), 0);
        safeReserveStock = validBatches
          .filter((b) => daysUntil(b.expiryDate) > 90)
          .reduce((sum, b) => sum + numeric(b.quantityRemaining), 0);
      } else {
        const sortedActive = [...activeBatches].sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
        effectiveExpiryDate = sortedActive[0].expiryDate;
        effectiveStock = 0;
      }
    } else {
      if (daysUntil(medicine.expiryDate) > 90) {
        safeReserveStock = effectiveStock;
      }
    }

    const reorderLevel = Math.max(1, numeric(medicine.reorderLevel));
    const expiryDays = daysUntil(effectiveExpiryDate);

    if (effectiveStock <= 0 && expiryDays < 0) {
      return { key: "expired", label: "Expired", tone: "danger", note: `${Math.abs(expiryDays)} days overdue` };
    }

    if (effectiveStock <= 0) {
      return { key: "out-of-stock", label: "Out of Stock", tone: "danger", note: "No units on hand" };
    }

    if (expiryDays < 0) {
      return { key: "expired", label: "Expired", tone: "danger", note: `${Math.abs(expiryDays)} days overdue` };
    }

    // Option A: If safe reserve stock is at or below reorder level and earliest batch expires in <= 90 days,
    // the medicine will soon drop below alert level upon expiry -> Expiring Soon.
    // If safe reserve stock is well above reorder level (> reorderLevel), overall status remains Healthy!
    if (expiryDays <= 90 && safeReserveStock <= reorderLevel) {
      return { key: "expiring-soon", label: "Expiring Soon", tone: "warning", note: `${expiryDays} days remaining` };
    }

    if (effectiveStock <= Math.max(5, Math.round(reorderLevel * 0.5))) {
      return { key: "critical", label: "Critical", tone: "danger", note: "Below half of reorder level" };
    }

    if (effectiveStock <= reorderLevel) {
      return { key: "low-stock", label: "Low Stock", tone: "warning", note: "At or below reorder level" };
    }

    return { key: "healthy", label: "Healthy", tone: "success", note: "Stock within target range" };
  };

  const renderDashboard = () => {
    const today = todayInputValue();
    const dispenseMovements = getDispenseMovements();
    const inventory = getActiveMedicines();
    const lowStockItems = inventory.filter((medicine) => {
      const statusKey = getStatus(medicine).key;
      return statusKey === "out-of-stock" || statusKey === "critical" || statusKey === "low-stock";
    });
    const expiredItems = inventory.filter((medicine) => {
      return daysUntil(medicine.expiryDate) < 0;
    });
    const releasesToday = dispenseMovements.filter((movement) => text(movement.createdAt).slice(0, 10) === today);
    const profilesWithHistory = state.residentAccounts.filter((resident) => getResidentStats(resident).totalReleases > 0);

    if (refs.dashboardLowCount) refs.dashboardLowCount.textContent = formatNumber(lowStockItems.length);
    if (refs.dashboardExpiredCount) refs.dashboardExpiredCount.textContent = formatNumber(expiredItems.length);
    if (refs.dashboardReleasedToday) refs.dashboardReleasedToday.textContent = formatNumber(releasesToday.length);
    if (refs.dashboardResidentCount) refs.dashboardResidentCount.textContent = formatNumber(profilesWithHistory.length);
  };

  const findMedicine = (id) => getActiveMedicines().find((medicine) => medicine.id === id) || null;
  const findResidentAccount = (id) => state.residentAccounts.find((resident) =>
    text(resident.id) === text(id) || text(resident.residentId) === text(id)
  ) || null;
  const findHouseholdResident = (id) => state.householdResidents.find((resident) =>
    text(resident.id) === text(id) || text(resident.residentId) === text(id)
  ) || null;
  const residentMatchesAccount = (resident, incoming) => (
    text(resident.residentId).toLowerCase() === text(incoming.residentId).toLowerCase()
    || (
      text(resident.fullName).toLowerCase() === text(incoming.fullName).toLowerCase()
      && text(resident.barangay).toLowerCase() === text(incoming.barangay).toLowerCase()
    )
  );
  const findMatchingResidentAccount = (entry) => {
    const incoming = normalizeResidentAccount(entry);
    return state.residentAccounts.find((resident) => residentMatchesAccount(resident, incoming)) || null;
  };

  const clearResidentForm = () => {
    refs.residentForm?.reset();
  };

  const getResidentFormFocusTarget = () => {
    if (state.residentFormMode === "manual") return refs.quickResidentName;
    return refs.residentCabarianSearch;
  };

  const setResidentFormMode = (mode = "cabarian") => {
    state.residentFormMode = mode === "manual" ? "manual" : "cabarian";
    const isCabarian = state.residentFormMode === "cabarian";

    refs.residentHouseholdPanel?.classList.toggle("d-none", !isCabarian);
    refs.residentFormPanel?.classList.toggle("d-none", isCabarian);

    if (refs.residentModeCabarianBtn) {
      refs.residentModeCabarianBtn.classList.toggle("is-active", isCabarian);
      refs.residentModeCabarianBtn.setAttribute("aria-selected", String(isCabarian));
      refs.residentModeCabarianBtn.setAttribute("aria-pressed", String(isCabarian));
    }
    if (refs.residentModeManualBtn) {
      refs.residentModeManualBtn.classList.toggle("is-active", !isCabarian);
      refs.residentModeManualBtn.setAttribute("aria-selected", String(!isCabarian));
      refs.residentModeManualBtn.setAttribute("aria-pressed", String(!isCabarian));
    }
  };

  const filteredCabarianResidents = () => {
    const query = text(state.residentCabarianSearch).toLowerCase();
    return state.householdResidents
      .filter((resident) => {
        if (!query) return true;
        const haystack = [
          resident.residentId,
          resident.householdId,
          resident.fullName,
          resident.barangay,
          resident.zone,
          resident.city
        ].join(" ").toLowerCase();
        return haystack.includes(query);
      })
      .sort((left, right) => text(left.fullName).localeCompare(text(right.fullName)));
  };

  const renderResidentBarangayOptions = () => {
    if (!refs.residentBarangayFilter) return;

    const currentValue = text(state.residentBarangayFilter) || "all";
    const barangays = Array.from(new Set(
      state.residentAccounts
        .map((resident) => text(resident.barangay))
        .filter(Boolean)
        .sort((left, right) => left.localeCompare(right))
    ));

    const options = [
      { value: "all", label: "All Barangays" },
      ...barangays.map((barangay) => ({
        value: keyOf(barangay),
        label: barangay
      }))
    ];

    const hasCurrent = options.some((option) => option.value === currentValue);
    const nextValue = hasCurrent ? currentValue : "all";
    state.residentBarangayFilter = nextValue;

    refs.residentBarangayFilter.innerHTML = options.map((option) => `
      <option value="${esc(option.value)}"${option.value === nextValue ? " selected" : ""}>${esc(option.label)}</option>
    `).join("");
  };

  const renderCabarianResidentResults = () => {
    if (!refs.residentCabarianResults) return;
    const query = text(state.residentCabarianSearch);

    if (!query) {
      refs.residentCabarianResults.innerHTML = '<div class="staff-empty">Search a resident name, resident ID, or household ID to view matches.</div>';
      if (refs.residentCabarianCount) refs.residentCabarianCount.textContent = "";
      return;
    }

    if (state.householdResidentsSyncing) {
      refs.residentCabarianResults.innerHTML = '<div class="staff-empty">Loading Cabarian residents...</div>';
      if (refs.residentCabarianCount) refs.residentCabarianCount.textContent = "Syncing";
      return;
    }

    const matches = filteredCabarianResidents();
    if (refs.residentCabarianCount) {
      refs.residentCabarianCount.textContent = `${formatNumber(matches.length)} resident${matches.length === 1 ? "" : "s"}`;
    }

    if (!matches.length) {
      if (state.householdResidentsError) {
        refs.residentCabarianResults.innerHTML = `<div class="staff-empty">${esc(state.householdResidentsError)}</div>`;
        return;
      }
      refs.residentCabarianResults.innerHTML = '<div class="staff-empty">No matching Cabarian resident found in the household system.</div>';
      return;
    }

    refs.residentCabarianResults.innerHTML = matches.slice(0, 24).map((resident) => {
      const meta = [resident.residentId, text(resident.householdId)].filter(Boolean).join(" | ");
      const address = residentAddressLabel(resident) || "Cabarian, Ligao City";
      const stats = getResidentStats(resident);
      const hasExistingPatient = stats.totalReleases > 0 || Boolean(text(stats.lastReleaseAt));
      const statusLabel = hasExistingPatient ? "Existing patient" : "New patient";
      const statusClass = hasExistingPatient
        ? "staff-account-result__status staff-account-result__status--existing"
        : "staff-account-result__status staff-account-result__status--new";
      return `
        <button type="button" class="staff-account-result" data-cabarian-resident-id="${esc(resident.id)}">
          <span class="staff-account-result__main">
            <strong>${esc(resident.fullName)}</strong>
            <small>${esc(meta || "Household resident")}</small>
          </span>
          <span class="staff-account-result__tail">
            <span>${esc(address)}</span>
            <small class="${statusClass}">${esc(statusLabel)}</small>
          </span>
        </button>
      `;
    }).join("");
  };

  const toggleResidentForm = (forceOpen = null) => {
    const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : !state.residentFormOpen;
    if (shouldOpen && blockPendingCredentialAccess("patient-profiles")) {
      return;
    }
    state.residentFormOpen = shouldOpen;

    const modalInst = refs.residentFormModal && window.bootstrap
      ? (window.bootstrap.Modal.getOrCreateInstance ? window.bootstrap.Modal.getOrCreateInstance(refs.residentFormModal) : (window.bootstrap.Modal.getInstance(refs.residentFormModal) || residentFormModal))
      : residentFormModal;

    if (modalInst) {
      if (shouldOpen) {
        state.residentCabarianSearch = "";
        if (refs.residentCabarianSearch) refs.residentCabarianSearch.value = "";
        setResidentFormMode("cabarian");
        void syncHouseholdResidents();
        renderCabarianResidentResults();
        modalInst.show();
      } else {
        modalInst.hide();
      }
      return;
    }

    refs.residentFormPanel?.classList.toggle("d-none", !shouldOpen);
    if (shouldOpen) {
      window.setTimeout(() => refs.quickResidentName?.focus(), 180);
      return;
    }

    clearResidentForm();
  };

  const setSelectedResident = (resident, { openModal = false } = {}) => {
    state.selectedResidentId = resident?.id || "";
    toggleResidentForm(false);
    renderSelectedResident();
    renderResidentSearchResults();
    renderHistory();
    if (openModal && resident) residentSummaryModal?.show();
    saveDispenseDraft();
  };

  const filteredResidentAccounts = () => {
    const query = text(state.residentSearch).toLowerCase();
    const selectedId = text(state.selectedResidentId);
    const barangayFilter = keyOf(state.residentBarangayFilter);
    const sortKey = keyOf(state.residentSort);

    return state.residentAccounts
      .map((resident) => ({
        resident,
        stats: getResidentStats(resident)
      }))
      .filter(({ resident, stats }) => {
        const haystack = [
          resident.residentId,
          resident.householdId,
          resident.fullName,
          resident.barangay,
          resident.zone,
          resident.city
        ].join(" ").toLowerCase();

        if (query && !haystack.includes(query)) return false;
        if (barangayFilter !== "all" && keyOf(resident.barangay) !== barangayFilter) return false;
        if (!isVisiblePatientAccount(resident, stats)) return false;

        return true;
      })
      .sort((left, right) => {
        if (text(left.resident.id) === selectedId) return -1;
        if (text(right.resident.id) === selectedId) return 1;

        if (sortKey === "name") {
          return text(left.resident.fullName).localeCompare(text(right.resident.fullName));
        }

        if (sortKey === "releases") {
          if (left.stats.totalReleases !== right.stats.totalReleases) {
            return right.stats.totalReleases - left.stats.totalReleases;
          }
          const leftRecent = new Date(text(left.stats.lastReleaseAt) || 0).getTime();
          const rightRecent = new Date(text(right.stats.lastReleaseAt) || 0).getTime();
          return rightRecent - leftRecent;
        }

        const leftRecent = new Date(text(left.stats.lastReleaseAt) || 0).getTime();
        const rightRecent = new Date(text(right.stats.lastReleaseAt) || 0).getTime();
        if (leftRecent !== rightRecent) return rightRecent - leftRecent;

        if (left.stats.totalReleases !== right.stats.totalReleases) {
          return right.stats.totalReleases - left.stats.totalReleases;
        }

        return text(left.resident.fullName).localeCompare(text(right.resident.fullName));
      });
  };

  const filteredPatientProfiles = () => {
    const query = text(state.patientProfileSearch).toLowerCase();
    const selectedId = text(state.selectedResidentId);

    return state.residentAccounts
      .map((resident) => ({
        resident,
        stats: getResidentStats(resident)
      }))
      .filter(({ stats }) => stats.totalReleases > 0)
      .filter(({ resident, stats }) => {
        const haystack = [
          resident.residentId,
          resident.householdId,
          resident.fullName,
          resident.barangay,
          resident.zone,
          resident.city,
          stats.lastMedicine,
          movementConditionLabel(stats.lastMovement)
        ].join(" ").toLowerCase();

        return !query || haystack.includes(query);
      })
      .sort((left, right) => {
        const leftRecent = new Date(text(left.stats.lastReleaseAt) || 0).getTime();
        const rightRecent = new Date(text(right.stats.lastReleaseAt) || 0).getTime();
        if (leftRecent !== rightRecent) return rightRecent - leftRecent;

        if (left.stats.totalReleases !== right.stats.totalReleases) {
          return right.stats.totalReleases - left.stats.totalReleases;
        }

        return text(left.resident.fullName).localeCompare(text(right.resident.fullName));
      });
  };

  const renderPatientProfiles = () => {
    if (!refs.patientProfileList) return;

    const profiles = filteredPatientProfiles();
    if (refs.patientProfileCount) {
      refs.patientProfileCount.textContent = `${formatNumber(profiles.length)} profile${profiles.length === 1 ? "" : "s"}`;
    }

    if (!profiles.length) {
      refs.patientProfileList.innerHTML = `<div class="staff-empty">${
        text(state.patientProfileSearch)
          ? "No matching patient profile with dispense records."
          : "No patient profiles with dispense records yet."
      }</div>`;
      return;
    }

    refs.patientProfileList.innerHTML = profiles.map(({ resident, stats }) => {
      const isActive = text(resident.id) === text(state.selectedResidentId) ? " is-active" : "";
      const address = residentAddressLabel(resident) || resident.barangay || "Resident account";
      const lastDispense = stats.lastReleaseAt ? formatDateTime(stats.lastReleaseAt) : "No recent dispense";
      const patientMeta = [resident.residentId, text(resident.householdId)].filter(Boolean).join(" | ");

      return `
        <button type="button" class="staff-profile-row${isActive}" data-profile-resident-id="${esc(resident.id)}">
          <span class="staff-profile-row__patient">
            <strong>${esc(resident.fullName)}</strong>
            <small>${esc(patientMeta || "Resident profile")}</small>
          </span>
          <span class="staff-profile-row__text staff-profile-row__address" title="${esc(address)}">${esc(address)}</span>
          <span class="staff-profile-row__text">${esc(stats.lastMedicine || "-")}</span>
          <span class="staff-profile-row__text">${esc(lastDispense)}</span>
          <span class="staff-profile-row__count">${esc(formatNumber(stats.totalReleases))}</span>
          <span class="staff-profile-row__action">
            <span class="staff-chip staff-chip--neutral">View Profile</span>
          </span>
        </button>
      `;
    }).join("");
  };

  const filteredDispenseResidents = () => {
    const query = keyOf(state.dispenseResidentSearch);
    const selectedId = text(state.selectedResidentId);

    return state.residentAccounts
      .map((resident) => ({
        resident,
        stats: getResidentStats(resident)
      }))
      .filter(({ resident, stats }) => isVisiblePatientAccount(resident, stats))
      .filter(({ resident }) => {
        if (!query) return true;
        const haystack = [
          resident.residentId,
          resident.householdId,
          resident.fullName,
          resident.barangay,
          resident.zone,
          resident.city
        ].join(" ").toLowerCase();
        return haystack.includes(query);
      })
      .sort((left, right) => {
        const leftSelected = text(left.resident.id) === selectedId ? 1 : 0;
        const rightSelected = text(right.resident.id) === selectedId ? 1 : 0;
        if (leftSelected !== rightSelected) return rightSelected - leftSelected;

        const leftRecent = new Date(text(left.stats.lastReleaseAt) || 0).getTime();
        const rightRecent = new Date(text(right.stats.lastReleaseAt) || 0).getTime();
        if (leftRecent !== rightRecent) return rightRecent - leftRecent;

        return text(left.resident.fullName).localeCompare(text(right.resident.fullName));
      });
  };

  const renderDispenseResidentPicker = () => {
    const resident = findResidentAccount(state.selectedResidentId);
    const query = text(state.dispenseResidentSearch);

    if (refs.dispenseResidentSearchBox) {
      refs.dispenseResidentSearchBox.classList.toggle("d-none", Boolean(resident));
    }

    if (refs.dispenseResidentPreview) {
      if (!resident) {
        refs.dispenseResidentPreview.className = "staff-dispense-patient-preview d-none";
        refs.dispenseResidentPreview.innerHTML = "";
      } else {
        const stats = getResidentStats(resident);
        const latest = stats.lastReleaseAt ? `Last dispense ${formatDateTime(stats.lastReleaseAt)}` : "No dispense history yet";
        refs.dispenseResidentPreview.className = "staff-dispense-patient-preview is-active";
        refs.dispenseResidentPreview.innerHTML = `
          <div class="staff-dispense-patient-preview__head">
            <strong>Selected Patient</strong>
            <button type="button" class="btn btn-sm btn-light" data-change-dispense-resident>Change</button>
          </div>
          <span>${esc(resident.fullName)}</span>
          <small>${esc([resident.residentId, residentAddressLabel(resident)].filter(Boolean).join(" | "))}</small>
          <small>${esc(latest)}</small>
        `;
      }
    }

    if (!refs.dispenseResidentResults) return;

    if (!query) {
      refs.dispenseResidentResults.classList.add("d-none");
      refs.dispenseResidentResults.innerHTML = "";
      return;
    }

    refs.dispenseResidentResults.classList.remove("d-none");

    const residents = filteredDispenseResidents();
    if (!residents.length) {
      refs.dispenseResidentResults.innerHTML = '<div class="staff-empty">No matching patient account found.</div>';
      return;
    }

    refs.dispenseResidentResults.innerHTML = residents.slice(0, 6).map(({ resident, stats }) => {
      const isActive = text(resident.id) === text(state.selectedResidentId);
      const meta = [resident.residentId, text(resident.householdId)].filter(Boolean).join(" | ");
      return `
        <button type="button" class="staff-account-result${isActive ? " is-active" : ""}" data-dispense-resident-id="${esc(resident.id)}">
          <span class="staff-account-result__main">
            <strong>${esc(resident.fullName)}</strong>
            <small>${esc(meta || "Resident account")}</small>
          </span>
          <span class="staff-account-result__tail">
            <span>${esc(residentAddressLabel(resident) || resident.barangay || "Ligao City")}</span>
            <small>${esc(isActive ? "Selected" : "Select patient")}</small>
          </span>
        </button>
      `;
    }).join("");
  };

  const updateDispenseFormState = () => {
    const resident = findResidentAccount(state.selectedResidentId);
    const hasResident = Boolean(resident);
    if (!hasResident) state.dispenseStage = "patient";
    else if (state.dispenseStage === "patient") state.dispenseStage = "medicine";
    refs.dispensePatientCard?.classList.toggle("d-none", hasResident);
    if (!hasResident) {
      state.dispenseItems = [];
      updateDispenseMedicineSelection("");
      renderDispenseItems();
    }
    if (refs.dispenseMedicineCard) {
      refs.dispenseMedicineCard.classList.toggle("d-none", !hasResident || state.dispenseStage !== "medicine");
    }
    if (refs.dispenseMedicineSearch) {
      refs.dispenseMedicineSearch.disabled = !hasResident;
      refs.dispenseMedicineSearch.placeholder = hasResident
        ? "Search medicine, form, strength, or batch"
        : "Select patient first";
    }
    if (refs.dispenseMedicine) refs.dispenseMedicine.disabled = !hasResident;
    updateDispenseGuidance();
    syncDispenseSubmitState();
    renderMedicineSearchResults();
    renderStockPreview();
  };

  const MEDICINE_DISEASE_MAPPING = {
    "analgesic": {
      categories: ["Fever", "Pain / Inflammation"],
      suggestions: {
        "Fever": ["Lagnat (Fever)", "Trankaso (Flu-like fever)", "Mataas na lagnat (High fever)"],
        "Pain / Inflammation": ["Sakit ng ulo (Headache)", "Sakit ng katawan (Body pain)", "Sakit ng ngipin (Toothache)", "Dysmenorrhea (Menstrual cramp)", "Pananakit ng kasu-kasuan (Joint pain)"]
      }
    },
    "antipyretic": {
      categories: ["Fever", "Pain / Inflammation"],
      suggestions: {
        "Fever": ["Lagnat (Fever)", "Trankaso (Flu)", "Mataas na lagnat"],
        "Pain / Inflammation": ["Sakit ng ulo", "Sakit ng katawan"]
      }
    },
    "antibiotic": {
      categories: ["Respiratory", "Skin Disease", "Bacterial Infection / UTI"],
      suggestions: {
        "Respiratory": ["Ubo na may plema (Bacterial bronchitis)", "Tonsillitis / Sore throat", "Pneumonia / Pulmonya"],
        "Skin Disease": ["Sugat na may impeksyon", "Pigsa (Boil / Abscess)", "Cellulitis / Pamamaga ng balat"],
        "Bacterial Infection / UTI": ["Urinary Tract Infection (UTI)", "Bacterial infection", "Impeksyon sa ihi"]
      }
    },
    "antibiotics": {
      categories: ["Respiratory", "Skin Disease", "Bacterial Infection / UTI"],
      suggestions: {
        "Respiratory": ["Ubo na may plema (Bacterial bronchitis)", "Tonsillitis / Sore throat", "Pneumonia / Pulmonya"],
        "Skin Disease": ["Sugat na may impeksyon", "Pigsa (Boil / Abscess)", "Cellulitis / Pamamaga ng balat"],
        "Bacterial Infection / UTI": ["Urinary Tract Infection (UTI)", "Bacterial infection", "Impeksyon sa ihi"]
      }
    },
    "antihistamine": {
      categories: ["Cough / Cold", "Allergy", "Skin Disease"],
      suggestions: {
        "Cough / Cold": ["Sipon (Allergic rhinitis)", "Pangangati ng lalamunan at ilong", "Baradong ilong"],
        "Allergy": ["Allergy (Allergic reaction)", "Pamamantal (Hives / Urticaria)", "Food / environmental allergy"],
        "Skin Disease": ["Makating pantal / Rashes", "Allergic dermatitis", "Kati-kati sa balat"]
      }
    },
    "antihistamines": {
      categories: ["Cough / Cold", "Allergy", "Skin Disease"],
      suggestions: {
        "Cough / Cold": ["Sipon (Allergic rhinitis)", "Pangangati ng lalamunan at ilong", "Baradong ilong"],
        "Allergy": ["Allergy (Allergic reaction)", "Pamamantal (Hives / Urticaria)", "Food / environmental allergy"],
        "Skin Disease": ["Makating pantal / Rashes", "Allergic dermatitis", "Kati-kati sa balat"]
      }
    },
    "respiratory": {
      categories: ["Cough / Cold", "Respiratory"],
      suggestions: {
        "Cough / Cold": ["Ubo (Cough)", "Tuyong ubo (Dry cough)", "Ubo na may malapot na plema"],
        "Respiratory": ["Hika / Bronchial Asthma", "Wheezing / Huni sa dibdib", "Hirap huminga (Shortness of breath)"]
      }
    },
    "gastrointestinal": {
      categories: ["Gastrointestinal / Acid Reflux"],
      suggestions: {
        "Gastrointestinal / Acid Reflux": ["Sakit ng sikmura (Gastritis)", "Hyperacidity / Acid reflux", "Heartburn / Pangangasim ng sikmura", "Ulcer pain / Ulser", "Kabag / Bloating"]
      }
    },
    "antacid": {
      categories: ["Gastrointestinal / Acid Reflux"],
      suggestions: {
        "Gastrointestinal / Acid Reflux": ["Sakit ng sikmura (Gastritis)", "Hyperacidity / Acid reflux", "Heartburn / Pangangasim", "Ulcer pain"]
      }
    },
    "hydration": {
      categories: ["Diarrhea", "Dehydration"],
      suggestions: {
        "Diarrhea": ["Pagtatae (Acute Diarrhea)", "Gastroenteritis / LBM", "Madalas na pagdumi"],
        "Dehydration": ["Dehydration dahil sa pagtatae", "Panghihina / Kakulangan sa tubig"]
      }
    },
    "antidiarrheal": {
      categories: ["Diarrhea", "Dehydration"],
      suggestions: {
        "Diarrhea": ["Pagtatae (Acute Diarrhea)", "Gastroenteritis", "LBM"],
        "Dehydration": ["Dehydration"]
      }
    },
    "anthelmintic": {
      categories: ["Parasitic Infection / Deworming"],
      suggestions: {
        "Parasitic Infection / Deworming": ["Purga sa bulate (Routine deworming)", "Bulate sa tiyan (Soil-transmitted helminths)", "Pangangati ng puwit / bulate"]
      }
    },
    "antihypertensive": {
      categories: ["Hypertension"],
      suggestions: {
        "Hypertension": ["High Blood Pressure Maintenance", "Essential Hypertension", "Mataas na presyon ng dugo"]
      }
    },
    "antidiabetic": {
      categories: ["Diabetes"],
      suggestions: {
        "Diabetes": ["Type 2 Diabetes Mellitus Maintenance", "Mataas na Blood Sugar", "Diabetes maintenance"]
      }
    },
    "lipid-lowering": {
      categories: ["Cardiovascular / Cholesterol"],
      suggestions: {
        "Cardiovascular / Cholesterol": ["High Cholesterol Maintenance", "Hypercholesterolemia", "Cardiovascular support"]
      }
    },
    "maintenance": {
      categories: ["Hypertension", "Diabetes", "Cardiovascular / Cholesterol"],
      suggestions: {
        "Hypertension": ["High Blood Pressure Maintenance", "Essential Hypertension"],
        "Diabetes": ["Type 2 Diabetes Mellitus Maintenance", "Blood Sugar Control"],
        "Cardiovascular / Cholesterol": ["High Cholesterol Maintenance"]
      }
    },
    "vitamins": {
      categories: ["Vitamins / Nutrition", "General Wellness"],
      suggestions: {
        "Vitamins / Nutrition": ["Pampalakas ng resistensya (Immune support)", "Bitamina sa katawan", "Pampagana kumain"],
        "General Wellness": ["Panghihina ng katawan (General weakness)", "Pagod / Fatigue", "Panunumbalik ng lakas"]
      }
    },
    "maternal": {
      categories: ["Maternal Care / Prenatal", "Vitamins / Nutrition"],
      suggestions: {
        "Maternal Care / Prenatal": ["Prenatal care (Buntis)", "Anemia sa pagbubuntis", "Post-partum recovery"],
        "Vitamins / Nutrition": ["Iron & Folic Acid supplement"]
      }
    },
    "prenatal": {
      categories: ["Maternal Care / Prenatal", "Vitamins / Nutrition"],
      suggestions: {
        "Maternal Care / Prenatal": ["Prenatal care (Buntis)", "Anemia / Maputla", "Post-partum recovery"],
        "Vitamins / Nutrition": ["Iron & Folic Acid supplement"]
      }
    },
    "topical": {
      categories: ["Skin Disease"],
      suggestions: {
        "Skin Disease": ["Buni / Alipunga (Fungal infection)", "Eczema / Dermatitis", "Bungang-araw / Rashes", "Paso sa balat (Burn)"]
      }
    },
    "dermatological": {
      categories: ["Skin Disease"],
      suggestions: {
        "Skin Disease": ["Buni / Alipunga (Fungal infection)", "Eczema / Dermatitis", "Rashes / Kati-kati", "Paso sa balat"]
      }
    },
    "eye & ear": {
      categories: ["Eye & Ear Infection"],
      suggestions: {
        "Eye & Ear Infection": ["Sore Eyes / Conjunctivitis", "Pananakit ng tainga (Otitis)", "Impeksyon sa mata o tainga"]
      }
    },
    "family planning": {
      categories: ["Family Planning / Reproductive Health"],
      suggestions: {
        "Family Planning / Reproductive Health": ["Family Planning / Contraceptive Pills", "Birth Spacing", "Reproductive health support"]
      }
    },
    "herbal": {
      categories: ["Cough / Cold", "Respiratory", "Pain / Inflammation"],
      suggestions: {
        "Cough / Cold": ["Ubo (Lagundi)", "Ubo na may plema"],
        "Respiratory": ["Hika / Asthma relief"],
        "Pain / Inflammation": ["Pananakit ng katawan"]
      }
    }
  };

  const inferMedicineMappingKey = (medicine) => {
    if (!medicine) return "";
    const categoryKey = keyOf(medicine.category);
    if (MEDICINE_DISEASE_MAPPING[categoryKey]) return categoryKey;

    for (const key of Object.keys(MEDICINE_DISEASE_MAPPING)) {
      if (categoryKey.includes(key) || key.includes(categoryKey)) return key;
    }

    const nameHaystack = `${keyOf(medicine.name)} ${keyOf(medicine.genericName)}`;
    if (/(paracetamol|biogesic|tempra|calpol|ibuprofen|mefenamic|aspirin|naproxen)/.test(nameHaystack)) return "analgesic";
    if (/(amoxicillin|cefalexin|ciprofloxacin|cotrimoxazole|azithromycin|clindamycin|doxycycline)/.test(nameHaystack)) return "antibiotic";
    if (/(cetirizine|allerkid|loratadine|chlorphenamine|diphenhydramine)/.test(nameHaystack)) return "antihistamine";
    if (/(salbutamol|lagundi|ambroxol|carbocisteine|asmalin|ventolin)/.test(nameHaystack)) return "respiratory";
    if (/(kremil|maalox|omeprazole|antacid|ranitidine|famotidine)/.test(nameHaystack)) return "gastrointestinal";
    if (/(ors|oresol|hydrite|zinc sulfate|zinc)/.test(nameHaystack)) return "hydration";
    if (/(albendazole|mebendazole|antiox|purga)/.test(nameHaystack)) return "anthelmintic";
    if (/(amlodipine|losartan|metoprolol|captopril|norvasc)/.test(nameHaystack)) return "antihypertensive";
    if (/(metformin|gliclazide|glimepiride)/.test(nameHaystack)) return "antidiabetic";
    if (/(atorvastatin|simvastatin|rosuvastatin)/.test(nameHaystack)) return "lipid-lowering";
    if (/(ferrous|folic|prenatal|iron)/.test(nameHaystack)) return "maternal";
    if (/(ascorbic|vitamin|b-complex|multivitamins|calcium)/.test(nameHaystack)) return "vitamins";
    if (/(clotrimazole|hydrocortisone|betamethasone|calamine|silver sulfadiazine|canesten|ointment)/.test(nameHaystack)) return "topical";
    if (/(eye drop|ear drop|tobramycin|chloramphenicol)/.test(nameHaystack)) return "eye & ear";
    if (/(trust pill|microlut|diane|nordette|condom)/.test(nameHaystack)) return "family planning";

    return "";
  };

  const getDispenseAllowedDiseaseData = () => {
    const categoriesSet = new Set();
    const suggestionsMap = new Map();

    const selectedMedicines = state.dispenseItems
      .map((item) => findMedicine(item.medicineId))
      .filter(Boolean);

    if (!selectedMedicines.length) {
      return {
        categories: [],
        suggestions: {}
      };
    }

    selectedMedicines.forEach((medicine) => {
      const mappingKey = inferMedicineMappingKey(medicine);
      const mapped = mappingKey ? MEDICINE_DISEASE_MAPPING[mappingKey] : null;

      if (mapped) {
        (mapped.categories || []).forEach((cat) => categoriesSet.add(cat));
        if (mapped.suggestions) {
          Object.entries(mapped.suggestions).forEach(([cat, list]) => {
            const currentList = suggestionsMap.get(cat) || [];
            suggestionsMap.set(cat, Array.from(new Set([...currentList, ...list])));
          });
        }
      } else {
        categoriesSet.add("Others");
      }
    });

    const categories = Array.from(categoriesSet);
    const suggestions = Object.fromEntries(suggestionsMap.entries());

    return {
      categories: categories.length ? categories : ["Others"],
      suggestions
    };
  };

  const isDispenseMultiMedMode = () => state.dispenseItems.length > 1;

  const formatSelectedPillText = (allParts, defaultText) => {
    if (!allParts.length) {
      return { html: esc(defaultText), title: defaultText };
    }
    const fullText = allParts.join(", ");
    if (allParts.length === 1) {
      return { html: esc(allParts[0]), title: fullText };
    }
    if (allParts.length === 2) {
      const combined = `${allParts[0]}, ${allParts[1]}`;
      if (combined.length <= 32) {
        return {
          html: `<span class="staff-multi-count-pill">2</span><span>${esc(combined)}</span>`,
          title: fullText
        };
      }
      return {
        html: `<span class="staff-multi-count-pill">2</span><span>${esc(allParts[0])} (+1 pa)</span>`,
        title: fullText
      };
    }
    return {
      html: `<span class="staff-multi-count-pill">${allParts.length}</span><span>${esc(allParts[0])} (+${allParts.length - 1} pa)</span>`,
      title: fullText
    };
  };

  const getSelectedDispenseCategories = () => {
    if (!refs.dispenseDiseaseCategoryMenu) return [];
    if (isDispenseMultiMedMode()) {
      return Array.from(refs.dispenseDiseaseCategoryMenu.querySelectorAll('input[type="checkbox"]:checked'))
        .map((cb) => text(cb.getAttribute("data-dispense-category-check")))
        .filter(Boolean);
    }
    const singleEl = refs.dispenseDiseaseCategoryMenu.querySelector('[data-dispense-category-single].is-selected');
    const val = text(singleEl?.getAttribute("data-dispense-category-single"));
    return val ? [val] : [];
  };

  const getDispenseCategoryCustomValue = () => {
    const input = refs.dispenseDiseaseCategoryMenu?.querySelector("[data-dispense-category-custom-input]");
    return text(input?.value);
  };

  const syncDispenseCategoryDisplay = () => {
    const selected = getSelectedDispenseCategories();
    const customVal = getDispenseCategoryCustomValue();

    const allParts = [...selected];
    if (customVal) {
      allParts.push(customVal);
    }

    const combinedStr = allParts.join(", ");
    if (refs.dispenseDiseaseCategory) {
      refs.dispenseDiseaseCategory.value = combinedStr;
    }

    if (refs.dispenseDiseaseCategoryLabel) {
      const formatted = formatSelectedPillText(allParts, "Select disease category");
      refs.dispenseDiseaseCategoryLabel.innerHTML = formatted.html;
      refs.dispenseDiseaseCategoryBtn?.setAttribute("title", formatted.title);
    }

    renderIllnessOptions(selected);
    syncDispenseSubmitState();
  };

  const getSelectedDispenseIllnesses = () => {
    if (!refs.dispenseIllnessMenu) return [];
    if (isDispenseMultiMedMode()) {
      return Array.from(refs.dispenseIllnessMenu.querySelectorAll('input[type="checkbox"]:checked'))
        .map((cb) => text(cb.getAttribute("data-dispense-illness-check")))
        .filter(Boolean);
    }
    const singleEl = refs.dispenseIllnessMenu.querySelector('[data-dispense-illness-single].is-selected');
    const val = text(singleEl?.getAttribute("data-dispense-illness-single"));
    return val ? [val] : [];
  };

  const getDispenseIllnessCustomValue = () => {
    const input = refs.dispenseIllnessMenu?.querySelector("[data-dispense-illness-custom-input]");
    return text(input?.value);
  };

  const syncDispenseIllnessDisplay = () => {
    const selected = getSelectedDispenseIllnesses();
    const customVal = getDispenseIllnessCustomValue();

    const allParts = [...selected];
    if (customVal) {
      allParts.push(customVal);
    }

    const combinedStr = allParts.join(", ");
    if (refs.dispenseIllness) {
      refs.dispenseIllness.value = combinedStr;
    }

    if (refs.dispenseIllnessLabel) {
      const formatted = formatSelectedPillText(allParts, "Select illness / complaint");
      refs.dispenseIllnessLabel.innerHTML = formatted.html;
      refs.dispenseIllnessBtn?.setAttribute("title", formatted.title);
    }

    syncDispenseSubmitState();
  };

  const getDispenseDiseaseCategoryValue = () => {
    return text(refs.dispenseDiseaseCategory?.value);
  };

  const getDispenseIllnessValue = () => {
    return text(refs.dispenseIllness?.value);
  };

  let lastPopulatedCategoriesKey = "";

  const renderDynamicDiseaseCategoryOptions = () => {
    if (!refs.dispenseDiseaseCategoryMenu) return;
    const { categories } = getDispenseAllowedDiseaseData();
    const isMulti = isDispenseMultiMedMode();
    const categoriesKey = `${isMulti ? "multi" : "single"}|${categories.slice().sort().join("|")}`;

    if (lastPopulatedCategoriesKey !== categoriesKey) {
      lastPopulatedCategoriesKey = categoriesKey;

      const currentSelected = getSelectedDispenseCategories();
      const currentCustom = getDispenseCategoryCustomValue();

      const initialSelected = currentSelected.length
        ? currentSelected
        : (categories.length === 1 ? [categories[0]] : []);

      const itemsHtml = [
        ...categories.map((category) => {
          const isChosen = initialSelected.includes(category);
          if (isMulti) {
            return `<label class="staff-multi-select-item">
              <input type="checkbox" data-dispense-category-check="${esc(category)}" ${isChosen ? "checked" : ""}>
              <span>${esc(category)}</span>
            </label>`;
          }
          return `<div class="staff-multi-select-item staff-single-select-item${isChosen ? " is-selected" : ""}" data-dispense-category-single="${esc(category)}">
            <i class="bi bi-${isChosen ? "check-circle-fill text-success" : "circle text-muted"}"></i>
            <span>${esc(category)}</span>
          </div>`;
        }),
        `<div class="staff-multi-select-other-wrap">
          <div class="staff-multi-select-other-label">
            <i class="bi bi-pencil-square"></i> Other / Custom Category:
          </div>
          <input
            type="text"
            class="form-control form-control-sm staff-multi-other-input"
            data-dispense-category-custom-input
            placeholder="Type custom category..."
            value="${esc(currentCustom)}"
          >
        </div>`
      ].join("");

      refs.dispenseDiseaseCategoryMenu.innerHTML = itemsHtml;
      syncDispenseCategoryDisplay();
    }
  };

  let lastPopulatedIllnessCategoryKey = "";

  const renderIllnessOptions = (selectedCategories = null, prefetchedSuggestions = null) => {
    if (!refs.dispenseIllnessMenu) return;

    const categories = Array.isArray(selectedCategories)
      ? selectedCategories
      : getSelectedDispenseCategories();

    const { suggestions: fallbackSuggestions } = prefetchedSuggestions
      ? { suggestions: prefetchedSuggestions }
      : getDispenseAllowedDiseaseData();

    let list = [];
    if (categories.length && fallbackSuggestions) {
      const allSet = new Set();
      categories.forEach((cat) => {
        if (fallbackSuggestions[cat] && Array.isArray(fallbackSuggestions[cat])) {
          fallbackSuggestions[cat].forEach((item) => allSet.add(item));
        }
      });
      list = Array.from(allSet);
    } else if (fallbackSuggestions) {
      const allSet = new Set();
      Object.values(fallbackSuggestions).forEach((arr) => {
        if (Array.isArray(arr)) arr.forEach((item) => allSet.add(item));
      });
      list = Array.from(allSet);
    }

    const isMulti = isDispenseMultiMedMode();
    const categoriesSortedKey = categories.slice().sort().join(",");
    const illnessCacheKey = `${isMulti ? "multi" : "single"}|${categoriesSortedKey}|${list.join(",")}`;

    if (lastPopulatedIllnessCategoryKey !== illnessCacheKey) {
      lastPopulatedIllnessCategoryKey = illnessCacheKey;

      const currentSelected = getSelectedDispenseIllnesses();
      const currentCustom = getDispenseIllnessCustomValue();

      const validCurrent = currentSelected.filter((item) => list.includes(item));
      const initialSelected = validCurrent.length
        ? validCurrent
        : (list.length === 1 ? [list[0]] : []);

      const itemsHtml = [
        ...list.map((item) => {
          const isChosen = initialSelected.includes(item);
          if (isMulti) {
            return `<label class="staff-multi-select-item">
              <input type="checkbox" data-dispense-illness-check="${esc(item)}" ${isChosen ? "checked" : ""}>
              <span>${esc(item)}</span>
            </label>`;
          }
          return `<div class="staff-multi-select-item staff-single-select-item${isChosen ? " is-selected" : ""}" data-dispense-illness-single="${esc(item)}">
            <i class="bi bi-${isChosen ? "check-circle-fill text-success" : "circle text-muted"}"></i>
            <span>${esc(item)}</span>
          </div>`;
        }),
        `<div class="staff-multi-select-other-wrap">
          <div class="staff-multi-select-other-label">
            <i class="bi bi-pencil-square"></i> Other / Custom Complaint:
          </div>
          <input
            type="text"
            class="form-control form-control-sm staff-multi-other-input"
            data-dispense-illness-custom-input
            placeholder="Type custom complaint..."
            value="${esc(currentCustom)}"
          >
        </div>`
      ].join("");

      refs.dispenseIllnessMenu.innerHTML = itemsHtml;
      syncDispenseIllnessDisplay();
    }
  };

  const updateDispenseGuidance = () => {
    const resident = findResidentAccount(state.selectedResidentId);
    const hasMedicine = Boolean(resident && state.dispenseItems.length);
    const showCase = hasMedicine && state.dispenseStage === "case";

    if (showCase) {
      renderDynamicDiseaseCategoryOptions();
    }

    refs.dispenseCaseCard?.classList.toggle("d-none", !showCase);
    refs.dispenseFormActions?.classList.toggle("d-none", !showCase);
    refs.selectedMedicinesCard?.classList.toggle("d-none", !state.dispenseItems.length || state.dispenseStage !== "medicine");
    refs.dispenseCaseCard?.querySelectorAll("input, select").forEach((field) => {
      field.disabled = !hasMedicine;
    });
  };

  const renderSelectedResident = () => {
    const resident = findResidentAccount(state.selectedResidentId);
    if (!resident) {
      if (refs.selectedResidentName) refs.selectedResidentName.textContent = "No patient selected";
      if (refs.selectedResidentMeta) refs.selectedResidentMeta.textContent = "Choose a resident from the directory to review patient details.";
      if (refs.selectedResidentReleaseCount) refs.selectedResidentReleaseCount.textContent = "0";
      if (refs.selectedResidentLastMedicineValue) refs.selectedResidentLastMedicineValue.textContent = "-";
      if (refs.selectedResidentLastReleaseValue) refs.selectedResidentLastReleaseValue.textContent = "-";
      if (refs.selectedResidentUseBtn) refs.selectedResidentUseBtn.disabled = true;
      updateDispenseFormState();
      renderDispenseResidentPicker();
      renderPatientProfiles();
      renderDashboard();
      return;
    }

    const stats = getResidentStats(resident);

    if (refs.selectedResidentName) refs.selectedResidentName.textContent = resident.fullName;
    if (refs.selectedResidentMeta) {
      refs.selectedResidentMeta.textContent = [
        resident.residentId,
        text(resident.householdId),
        residentAddressLabel(resident)
      ].filter(Boolean).join(" | ");
    }
    if (refs.selectedResidentReleaseCount) refs.selectedResidentReleaseCount.textContent = formatNumber(stats.totalReleases);
    if (refs.selectedResidentLastMedicineValue) refs.selectedResidentLastMedicineValue.textContent = stats.lastMedicine || "-";
    if (refs.selectedResidentLastReleaseValue) {
      refs.selectedResidentLastReleaseValue.textContent = stats.lastReleaseAt ? formatDateTime(stats.lastReleaseAt) : "-";
    }
    if (refs.selectedResidentUseBtn) refs.selectedResidentUseBtn.disabled = false;

    updateDispenseFormState();
    renderDispenseResidentPicker();
    renderPatientProfiles();
    renderDashboard();
  };

  const renderResidentSearchResults = () => {
    if (!refs.residentLookupResults) return;
    renderResidentBarangayOptions();
    const results = filteredResidentAccounts();
    if (refs.residentLookupCount) {
      refs.residentLookupCount.textContent = `${formatNumber(results.length)} record${results.length === 1 ? "" : "s"}`;
    }

    if (!results.length) {
      refs.residentLookupResults.innerHTML = '<div class="staff-empty">No matching resident account.</div>';
      return;
    }

    refs.residentLookupResults.innerHTML = results.map(({ resident, stats }) => {
      const isActive = text(resident.id) === text(state.selectedResidentId) ? " is-active" : "";
      const location = residentAddressLabel(resident) || resident.barangay || "Resident account";
      const statusClass = residentStatusChipClass(stats.status.tone);
      const sourceLabel = residentSourceLabel(resident);
      const lastMedicine = stats.totalReleases > 0 ? stats.lastMedicine : "No dispense yet";
      const lastRelease = stats.lastReleaseAt ? formatDateTime(stats.lastReleaseAt) : "No dispense yet";

      return `
        <button type="button" class="staff-resident-row${isActive}" data-resident-id="${esc(resident.id)}">
          <span class="staff-resident-row__patient">
            <strong>${esc(resident.fullName)}</strong>
            <small>${esc(resident.residentId)}${text(resident.householdId) ? ` | ${esc(resident.householdId)}` : ""} | ${esc(sourceLabel)}</small>
          </span>
          <span class="staff-resident-row__text">${esc(location)}</span>
          <span class="staff-resident-row__text">${esc(lastMedicine)}</span>
          <span class="staff-resident-row__text">${esc(lastRelease)}</span>
          <span class="staff-resident-row__count">${esc(formatNumber(stats.totalReleases))}</span>
          <span class="${esc(statusClass)}">${esc(stats.status.label)}</span>
        </button>
      `;
    }).join("");
  };

  const syncDispenseSubmitState = () => {
    if (!refs.dispenseSubmitBtn) return;
    const hasResident = Boolean(findResidentAccount(state.selectedResidentId));
    const itemsValid = state.dispenseItems.length > 0 && state.dispenseItems.every((item) => {
      const medicine = findMedicine(item.medicineId);
      const availableStock = getDispensableStock(medicine);
      return medicine && item.quantity > 0 && item.quantity <= availableStock && !isExpiredMedicine(medicine);
    });
    const hasDetails = Boolean(text(getDispenseDiseaseCategoryValue())
      && text(getDispenseIllnessValue()));
    refs.dispenseSubmitBtn.disabled = !hasResident || !itemsValid || !hasDetails;
  };

  const getMedicineDispenseConfig = (medicine) => {
    const form = keyOf(medicine?.form);
    const unit = keyOf(medicine?.unit);
    const name = keyOf(medicine?.name);

    if (form.includes("syrup") || form.includes("suspension") || form.includes("liquid") || form.includes("drops") || form.includes("solution") || unit.includes("bot") || unit.includes("fl")) {
      const maxLimit = Math.min(2, Math.max(1, Number(medicine?.stockOnHand) || 1));
      return {
        type: "liquid",
        maxLimit,
        warningThreshold: 1,
        presets: [1, 2].filter((n) => n <= maxLimit),
        unitLabel: "bottle(s)"
      };
    }

    if (form.includes("ointment") || form.includes("cream") || form.includes("gel") || unit.includes("tube")) {
      const maxLimit = Math.min(2, Math.max(1, Number(medicine?.stockOnHand) || 1));
      return {
        type: "topical",
        maxLimit,
        warningThreshold: 1,
        presets: [1, 2].filter((n) => n <= maxLimit),
        unitLabel: "tube(s)"
      };
    }

    if (form.includes("sachet") || form.includes("powder") || unit.includes("sachet") || name.includes("ors") || name.includes("oral rehydration")) {
      const maxLimit = Math.min(6, Math.max(1, Number(medicine?.stockOnHand) || 1));
      return {
        type: "sachet",
        maxLimit,
        warningThreshold: 4,
        presets: [2, 4, 6].filter((n) => n <= maxLimit),
        unitLabel: "sachet(s)"
      };
    }

    // Default: Tablets, Capsules
    const maxLimit = Math.min(30, Math.max(1, Number(medicine?.stockOnHand) || 1));
    return {
      type: "tablet",
      maxLimit,
      warningThreshold: 15,
      presets: [5, 10, 15, 20, 30].filter((n) => n <= maxLimit),
      unitLabel: "pc(s)"
    };
  };

  const renderDispenseItems = () => {
    if (!refs.dispenseSelectedItems) return;
    refs.dispenseSelectedItems.innerHTML = state.dispenseItems.map((item) => {
      const medicine = findMedicine(item.medicineId);
      if (!medicine) return "";
      const cfg = getMedicineDispenseConfig(medicine);
      const safeQty = Math.max(1, Math.min(cfg.maxLimit, Number(item.quantity) || 1));
      item.quantity = safeQty;

      const presetsHtml = cfg.presets.map((preset) => {
        const isActive = Number(item.quantity) === preset ? " is-active" : "";
        return `<button type="button" class="staff-qty-preset${isActive}" data-dispense-preset-med="${esc(medicine.id)}" data-dispense-preset-val="${preset}">${preset}</button>`;
      }).join("");

      return `<div class="staff-dispense-item" data-selected-medicine-id="${esc(medicine.id)}">
        <div class="staff-dispense-item__info">
          <strong>${esc(medicineLabel(medicine))}</strong>
          <small>${esc(formatNumber(medicine.stockOnHand))} ${esc(medicine.unit)} available &bull; Max: ${cfg.maxLimit} ${cfg.unitLabel}</small>
        </div>
        <div class="staff-dispense-item__ctrl">
          <div class="staff-qty-stepper">
            <button type="button" class="staff-qty-btn" data-dispense-step-med="${esc(medicine.id)}" data-dispense-step-dir="-1" title="Bawasan" aria-label="Decrease">&minus;</button>
            <input
              type="number"
              min="1"
              max="${cfg.maxLimit}"
              step="1"
              value="${safeQty}"
              data-dispense-item-quantity="${esc(medicine.id)}"
              class="staff-qty-input form-control"
              aria-label="Quantity"
            >
            <button type="button" class="staff-qty-btn" data-dispense-step-med="${esc(medicine.id)}" data-dispense-step-dir="1" title="Dagdagan" aria-label="Increase">&plus;</button>
          </div>
          ${presetsHtml ? `<div class="staff-qty-presets">${presetsHtml}</div>` : ""}
        </div>
        <div class="staff-dispense-item__actions">
          <button type="button" class="btn staff-item-remove-btn" data-remove-dispense-item="${esc(medicine.id)}" aria-label="Remove ${esc(medicineLabel(medicine))}"><i class="bi bi-trash"></i></button>
        </div>
      </div>`;
    }).join("");
    updateDispenseGuidance();
    syncDispenseSubmitState();
  };

  const removeDispenseItem = (medicineId) => {
    const normalizedMedicineId = text(medicineId);
    if (!state.dispenseItems.some((item) => item.medicineId === normalizedMedicineId)) return false;

    state.dispenseItems = state.dispenseItems.filter((item) => item.medicineId !== normalizedMedicineId);
    renderDispenseItems();
    renderMedicineSearchResults();
    saveDispenseDraft();
    return true;
  };

  const openRemoveDispenseMedicineModal = (medicineId, trigger = null) => {
    const normalizedMedicineId = text(medicineId);
    const item = state.dispenseItems.find((entry) => entry.medicineId === normalizedMedicineId);
    const medicine = item ? findMedicine(normalizedMedicineId) : null;
    if (!item || !medicine) return;

    const message = `Remove ${medicineLabel(medicine)} from this dispensing list? Inventory stock will not be changed.`;
    if (!removeDispenseMedicineModal) {
      if (window.confirm(message)) removeDispenseItem(normalizedMedicineId);
      return;
    }

    pendingDispenseMedicineRemoveId = normalizedMedicineId;
    pendingDispenseMedicineRemoveTrigger = trigger instanceof HTMLElement ? trigger : null;
    if (refs.removeDispenseMedicineModalMessage) {
      refs.removeDispenseMedicineModalMessage.textContent = message;
    }
    removeDispenseMedicineModal.show();
  };

  const confirmRemoveDispenseMedicine = () => {
    if (!pendingDispenseMedicineRemoveId) return;
    removeDispenseItem(pendingDispenseMedicineRemoveId);
    removeDispenseMedicineModal?.hide();
  };

  const updateDispenseMedicineSelection = (medicineId, { syncInput = true } = {}) => {
    if (!refs.dispenseMedicine) return;
    const nextMedicine = findMedicine(text(medicineId));

    if (nextMedicine && isExpiredMedicine(nextMedicine)) {
      refs.dispenseMedicine.value = "";
      if (syncInput && refs.dispenseMedicineSearch) refs.dispenseMedicineSearch.value = "";
      showNotice(`${medicineLabel(nextMedicine)} is already expired and cannot be dispensed.`, "danger");
      renderMedicineSearchResults();
      renderStockPreview();
      return;
    }

    refs.dispenseMedicine.value = nextMedicine?.id || "";
    if (nextMedicine && !state.dispenseItems.some((item) => item.medicineId === nextMedicine.id)) {
      state.dispenseItems.push({ medicineId: nextMedicine.id, quantity: 1 });
    }
    if (syncInput && refs.dispenseMedicineSearch) {
      refs.dispenseMedicineSearch.value = nextMedicine ? medicineLabel(nextMedicine) : "";
    }
    renderMedicineSearchResults();
    renderStockPreview();
    renderDispenseItems();
    updateDispenseGuidance();
    syncDispenseSubmitState();
    saveDispenseDraft();
  };

  const getMedicineFormIconClass = (form) => {
    const key = keyOf(form);
    if (key.includes("syrup") || key.includes("liquid") || key.includes("suspension")) return "bi bi-prescription2";
    if (key.includes("capsule")) return "bi bi-capsule";
    if (key.includes("tablet") || key.includes("pill")) return "bi bi-capsule-pill";
    if (key.includes("inhaler") || key.includes("spray")) return "bi bi-lungs";
    if (key.includes("injection") || key.includes("vial") || key.includes("ampoule")) return "bi bi-eyedropper";
    if (key.includes("cream") || key.includes("ointment")) return "bi bi-bandaid";
    if (key.includes("sachet") || key.includes("powder")) return "bi bi-droplet-half";
    if (key.includes("drop")) return "bi bi-droplet";
    return "bi bi-capsule-pill";
  };

  const renderMedicineCategoryPills = (medicines) => {
    if (!refs.dispenseMedicineCategoryPills) return;
    const availableCategories = Array.from(new Set(medicines.map((m) => text(m.category)).filter(Boolean))).sort();

    if (!availableCategories.length) {
      refs.dispenseMedicineCategoryPills.innerHTML = "";
      return;
    }

    const currentFilter = state.dispenseMedicineCategoryFilter || "all";
    const pills = [
      { key: "all", label: "All Medicines" },
      ...availableCategories.map((cat) => ({ key: keyOf(cat), label: cat }))
    ];

    refs.dispenseMedicineCategoryPills.innerHTML = pills.map((pill) => {
      const isActive = currentFilter === pill.key ? " is-active" : "";
      return `<button type="button" class="staff-med-filter-pill${isActive}" data-med-category-filter="${esc(pill.key)}">${esc(pill.label)}</button>`;
    }).join("");
  };

  const renderMedicineSearchResults = () => {
    if (!refs.dispenseMedicineResults) return;
    const resident = findResidentAccount(state.selectedResidentId);

    if (!resident) {
      refs.dispenseMedicineResults.innerHTML = '<div class="staff-empty">Select a patient first to unlock medicine selection.</div>';
      if (refs.dispenseMedicineCategoryPills) refs.dispenseMedicineCategoryPills.innerHTML = "";
      return;
    }

    const medicines = getSortedMedicines({ includeExpired: false });
    const query = keyOf(refs.dispenseMedicineSearch?.value);
    const selectedMedicine = findMedicine(text(refs.dispenseMedicine?.value));
    const hasExpiredMatch = getSortedMedicines()
      .some((medicine) => isExpiredMedicine(medicine) && (!query || medicineSearchText(medicine).includes(query)));

    if (!medicines.length) {
      refs.dispenseMedicineResults.innerHTML = '<div class="staff-empty">No non-expired medicine available in inventory.</div>';
      if (refs.dispenseMedicineCategoryPills) refs.dispenseMedicineCategoryPills.innerHTML = "";
      return;
    }

    renderMedicineCategoryPills(medicines);

    if (selectedMedicine && isExpiredMedicine(selectedMedicine)) {
      refs.dispenseMedicineResults.innerHTML = '<div class="staff-empty">Expired medicines cannot be dispensed. Choose a non-expired stock item.</div>';
      return;
    }

    if (selectedMedicine && (!query || query === keyOf(medicineLabel(selectedMedicine)))) {
      const status = getStatus(selectedMedicine);
      const iconClass = getMedicineFormIconClass(selectedMedicine.form);
      refs.dispenseMedicineResults.innerHTML = `
        <article class="staff-medicine-selected">
          <div class="staff-medicine-selected__main">
            <span class="staff-medicine-row-icon"><i class="${esc(iconClass)}"></i></span>
            <div class="staff-medicine-row-body">
              <strong>${esc(medicineLabel(selectedMedicine))}</strong>
              <div class="staff-medicine-row-tags">
                ${selectedMedicine.category ? `<span class="staff-med-chip staff-med-chip--category">${esc(selectedMedicine.category)}</span>` : ""}
                ${selectedMedicine.form ? `<span class="staff-med-chip staff-med-chip--form">${esc(selectedMedicine.form)}</span>` : ""}
                ${selectedMedicine.genericName ? `<span class="staff-med-generic">${esc(selectedMedicine.genericName)}</span>` : ""}
              </div>
            </div>
          </div>
          <div class="staff-medicine-selected__tail">
            <span class="${esc(stockStatusChipClass(status.tone))}">${esc(status.label)}</span>
            <button type="button" class="btn btn-sm btn-light" data-clear-dispense-medicine>Change</button>
          </div>
        </article>
      `;
      return;
    }

    const categoryFilter = state.dispenseMedicineCategoryFilter || "all";
    const matches = medicines
      .filter((medicine) => categoryFilter === "all" || keyOf(medicine.category) === categoryFilter || keyOf(medicine.category).includes(categoryFilter))
      .filter((medicine) => !query || medicineSearchText(medicine).includes(query))
      .filter((medicine) => !state.dispenseItems.some((item) => item.medicineId === medicine.id));

    if (!matches.length) {
      refs.dispenseMedicineResults.innerHTML = hasExpiredMatch
        ? '<div class="staff-empty">Expired medicines cannot be dispensed. Choose a non-expired stock item.</div>'
        : '<div class="staff-empty">No matching medicine found in inventory.</div>';
      return;
    }

    refs.dispenseMedicineResults.innerHTML = matches.map((medicine) => {
      const status = getStatus(medicine);
      const iconClass = getMedicineFormIconClass(medicine.form);
      const dispensableStock = getDispensableStock(medicine);
      const dispensableBatches = getDispensableBatches(medicine);
      const primaryDispenseBatch = dispensableBatches.length > 0 ? dispensableBatches[0] : null;
      const batchLabel = primaryDispenseBatch
        ? `Batch ${esc(primaryDispenseBatch.batchNumber)}`
        : (text(medicine.batchNumber) && medicine.batchNumber !== "-" ? `Batch ${esc(medicine.batchNumber)}` : "");

      const primaryDays = primaryDispenseBatch ? daysUntil(primaryDispenseBatch.expiryDate) : Number.POSITIVE_INFINITY;
      const expiringNotice = (primaryDays >= 0 && primaryDays <= 90)
        ? `<span class="staff-med-chip staff-med-chip--expiring-soon" title="Batch ${esc(primaryDispenseBatch?.batchNumber)} expires in ${primaryDays} days"><i class="bi bi-clock-history me-1"></i>Expiring Soon (${primaryDays}d left)</span>`
        : "";

      const medBatches = (medicine.batches && medicine.batches.length)
        ? medicine.batches
        : (state.inventoryBatches || []).filter((b) => b.medicineId === medicine.id);
      const expiredBatches = medBatches.filter((b) => b.status === "active" && numeric(b.quantityRemaining) > 0 && daysUntil(b.expiryDate) < 0);
      const expiredQty = expiredBatches.reduce((sum, b) => sum + numeric(b.quantityRemaining), 0);
      const expiredNotice = expiredQty > 0 && dispensableStock > 0
        ? `<span class="staff-med-chip staff-med-chip--expired-notice" title="${formatNumber(expiredQty)} ${esc(medicine.unit)} expired in another batch; quarantined from dispensing"><i class="bi bi-exclamation-triangle me-1"></i>${formatNumber(expiredQty)} expired (quarantined)</span>`
        : "";

      return `
        <button type="button" class="staff-medicine-result" data-dispense-medicine-id="${esc(medicine.id)}">
          <div class="staff-medicine-result__main">
            <span class="staff-medicine-row-icon"><i class="${esc(iconClass)}"></i></span>
            <div class="staff-medicine-row-body">
              <strong>${esc(medicineLabel(medicine))}</strong>
              <div class="staff-medicine-row-tags">
                ${medicine.category ? `<span class="staff-med-chip staff-med-chip--category">${esc(medicine.category)}</span>` : ""}
                ${medicine.form ? `<span class="staff-med-chip staff-med-chip--form">${esc(medicine.form)}</span>` : ""}
                ${medicine.genericName ? `<span class="staff-med-generic">${esc(medicine.genericName)}</span>` : ""}
                ${batchLabel ? `<span class="staff-med-batch">${batchLabel}</span>` : ""}
                ${expiringNotice}
                ${expiredNotice}
              </div>
            </div>
          </div>
          <div class="staff-medicine-result__tail">
            <div class="staff-medicine-stock-block">
              <strong class="staff-medicine-stock-num">${esc(formatNumber(dispensableStock))}</strong>
              <small class="staff-medicine-stock-unit">${esc(medicine.unit)}</small>
            </div>
            <span class="${esc(stockStatusChipClass(status.tone))}">${esc(status.label)}</span>
            <span class="staff-medicine-add"><i class="bi bi-plus-lg"></i> Add</span>
          </div>
        </button>
      `;
    }).join("");
  };

  const renderMedicineOptions = () => {
    if (!refs.dispenseMedicine) return;
    const current = text(refs.dispenseMedicine.value);
    const medicines = getSortedMedicines({ includeExpired: false });

    refs.dispenseMedicine.innerHTML = [
      '<option value="">Select medicine</option>',
      ...medicines.map((medicine) => {
        const status = getStatus(medicine);
        return `<option value="${esc(medicine.id)}">${esc(medicineLabel(medicine))} | ${esc(formatNumber(medicine.stockOnHand))} ${esc(medicine.unit)} | ${esc(status.label)}</option>`;
      })
    ].join("");

    const hasCurrent = medicines.some((medicine) => medicine.id === current);
    refs.dispenseMedicine.value = hasCurrent ? current : "";
    if (refs.dispenseMedicineSearch && !hasCurrent) refs.dispenseMedicineSearch.value = "";
    renderMedicineSearchResults();
    renderStockPreview();
  };

  const renderStockPreview = () => {
    if (!refs.dispenseStockPreview) return;
    syncDispenseSubmitState();
    const resident = findResidentAccount(state.selectedResidentId);

    if (!resident) {
      refs.dispenseStockPreview.className = "staff-stock-preview";
      refs.dispenseStockPreview.innerHTML = "<strong>Medicine selection locked</strong><span>Select a patient first before choosing a medicine.</span>";
      return;
    }

    const medicine = findMedicine(text(refs.dispenseMedicine?.value));

    if (!medicine) {
      refs.dispenseStockPreview.className = "staff-stock-preview";
      refs.dispenseStockPreview.innerHTML = "<strong>No medicine selected</strong><span>Choose a medicine to view stock details.</span>";
      return;
    }

    const status = getStatus(medicine);
    refs.dispenseStockPreview.className = `staff-stock-preview staff-stock-preview--${status.tone}`;

    if (isExpiredMedicine(medicine)) {
      refs.dispenseStockPreview.innerHTML = `
        <strong>${esc(medicineLabel(medicine))} is expired</strong>
        <span>Expired medicines cannot be dispensed. Exp ${esc(formatDate(medicine.expiryDate))} | ${esc(medicine.location || "Main Cabinet")}</span>
      `;
      return;
    }

    refs.dispenseStockPreview.innerHTML = `
      <strong>${esc(formatNumber(medicine.stockOnHand))} ${esc(medicine.unit)} available</strong>
      <span>${esc(status.label)} | Exp ${esc(formatDate(medicine.expiryDate))} | ${esc(medicine.location || "Main Cabinet")}</span>
    `;
  };

  const getCurrentDispenseActor = () => {
    const user = getCurrentBhwUser();
    if (!user) return null;

    return {
      user,
      role: roleName(user.role),
      name: text(user.fullName) || "Assigned Staff"
    };
  };

  const renderSettings = () => {
    const user = getCurrentBhwUser();

    if (!user) {
      syncSettingsUiMode(null);
      refs.settingsForm?.reset();
      if (refs.settingsFullName) refs.settingsFullName.value = "";
      if (refs.settingsUsername) refs.settingsUsername.value = "";
      if (refs.settingsCurrentPassword) refs.settingsCurrentPassword.value = "";
      if (refs.settingsPassword) refs.settingsPassword.value = "";
      if (refs.settingsConfirmPassword) refs.settingsConfirmPassword.value = "";
      if (refs.settingsContact) refs.settingsContact.value = "";
      if (refs.settingsRole) refs.settingsRole.value = "Staff";
      setSettingsNotice("Admin needs to create your staff account first.", "danger");
      setSettingsEditorOpen(false);
      setSettingsDisabled(true);
      renderTopbarAccount();
      return;
    }

    syncSettingsUiMode(user);
    if (refs.settingsFullName) refs.settingsFullName.value = user.fullName || "";
    if (refs.settingsUsername) refs.settingsUsername.value = user.username || "";
    if (refs.settingsCurrentPassword) refs.settingsCurrentPassword.value = "";
    if (refs.settingsPassword) refs.settingsPassword.value = "";
    if (refs.settingsConfirmPassword) refs.settingsConfirmPassword.value = "";
    if (refs.settingsContact) refs.settingsContact.value = user.contact || "";
    if (refs.settingsRole) refs.settingsRole.value = roleName(user.role);
    setSettingsNotice(
      hasPendingCredentialUpdate(user)
        ? "Enter your current temporary password, then create a new password to continue."
        : "Enter your current password to save staff credentials."
    );

    setSettingsDisabled(false);
    renderTopbarAccount();
  };

  const DISPENSE_DRAFT_STORAGE_KEY = "mss_staff_dispense_draft_v2";

  const clearDispenseDraft = () => {
    try {
      window.localStorage.removeItem(DISPENSE_DRAFT_STORAGE_KEY);
      window.sessionStorage.removeItem(DISPENSE_DRAFT_STORAGE_KEY);
    } catch (_e) {}
  };

  const getStoredDispenseDraft = () => {
    try {
      const raw = window.localStorage.getItem(DISPENSE_DRAFT_STORAGE_KEY)
        || window.sessionStorage.getItem(DISPENSE_DRAFT_STORAGE_KEY);
      if (!raw) return null;
      const draft = JSON.parse(raw);
      return (draft && typeof draft === "object") ? draft : null;
    } catch (_e) {
      return null;
    }
  };

  const saveDispenseDraft = () => {
    try {
      if (!state.selectedResidentId) {
        clearDispenseDraft();
        return;
      }
      const resident = findResidentAccount(state.selectedResidentId);
      const draft = {
        selectedResidentId: state.selectedResidentId,
        selectedResident: resident || null,
        dispenseStage: state.dispenseStage,
        dispenseItems: state.dispenseItems,
        dispenseMedicineCategoryFilter: state.dispenseMedicineCategoryFilter,
        diseaseCategory: getDispenseDiseaseCategoryValue(),
        diseaseCategoryCustom: getDispenseCategoryCustomValue(),
        diseaseCategoryIsCustom: Boolean(getSelectedDispenseCategories().includes("Others")),
        illness: getDispenseIllnessValue(),
        illnessCustom: getDispenseIllnessCustomValue(),
        illnessIsCustom: Boolean(getSelectedDispenseIllnesses().includes("Others")),
        updatedAt: Date.now()
      };
      const payload = JSON.stringify(draft);
      window.localStorage.setItem(DISPENSE_DRAFT_STORAGE_KEY, payload);
      window.sessionStorage.setItem(DISPENSE_DRAFT_STORAGE_KEY, payload);
    } catch (_e) {}
  };

  const restoreDispenseDraft = () => {
    const removePreloadStyle = () => {
      document.getElementById("dispenseDraftPreloadStyle")?.remove();
    };

    try {
      const draft = getStoredDispenseDraft();
      if (!draft) {
        removePreloadStyle();
        return false;
      }

      const residentId = text(draft.selectedResidentId);
      if (!residentId) {
        clearDispenseDraft();
        removePreloadStyle();
        return false;
      }

      let resident = findResidentAccount(residentId);
      if (!resident && draft.selectedResident) {
        resident = normalizeResidentAccount(draft.selectedResident);
        state.residentAccounts.push(resident);
      }

      if (!resident) {
        clearDispenseDraft();
        removePreloadStyle();
        return false;
      }

      state.selectedResidentId = resident.id;

      if (Array.isArray(draft.dispenseItems)) {
        state.dispenseItems = draft.dispenseItems.filter((item) => {
          const med = findMedicine(item.medicineId);
          return med && item.quantity > 0;
        });
      } else {
        state.dispenseItems = [];
      }

      if (draft.dispenseMedicineCategoryFilter) {
        state.dispenseMedicineCategoryFilter = text(draft.dispenseMedicineCategoryFilter) || "all";
      }

      const validStage = (draft.dispenseStage === "case" && state.dispenseItems.length)
        ? "case"
        : "medicine";
      state.dispenseStage = validStage;

      renderSelectedResident();
      renderDispenseItems();
      renderMedicineSearchResults();
      renderStockPreview();

      refs.dispensePatientCard?.classList.add("d-none");

      if (validStage === "case") {
        refs.dispenseMedicineCard?.classList.add("d-none");
        updateDispenseGuidance();

        // Restore disease category
        if (refs.dispenseDiseaseCategoryMenu) {
          const savedCategories = draft.diseaseCategory
            ? draft.diseaseCategory.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
          const checkboxes = Array.from(refs.dispenseDiseaseCategoryMenu.querySelectorAll('input[data-dispense-category-check]'));
          checkboxes.forEach((cb) => {
            const val = cb.getAttribute("data-dispense-category-check");
            cb.checked = savedCategories.includes(val);
          });
          const singleCatItems = Array.from(refs.dispenseDiseaseCategoryMenu.querySelectorAll('[data-dispense-category-single]'));
          singleCatItems.forEach((el) => {
            const val = el.getAttribute("data-dispense-category-single");
            const isMatch = savedCategories.includes(val);
            el.classList.toggle("is-selected", isMatch);
            const icon = el.querySelector("i");
            if (icon) icon.className = isMatch ? "bi bi-check-circle-fill text-success" : "bi bi-circle text-muted";
          });
          const customInput = refs.dispenseDiseaseCategoryMenu.querySelector('[data-dispense-category-custom-input]');
          if (customInput && draft.diseaseCategoryCustom) {
            customInput.value = draft.diseaseCategoryCustom;
          }
          syncDispenseCategoryDisplay();
        }

        // Restore illness
        if (refs.dispenseIllnessMenu) {
          const savedIllnesses = draft.illness
            ? draft.illness.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
          const checkboxes = Array.from(refs.dispenseIllnessMenu.querySelectorAll('input[data-dispense-illness-check]'));
          checkboxes.forEach((cb) => {
            const val = cb.getAttribute("data-dispense-illness-check");
            cb.checked = savedIllnesses.includes(val);
          });
          const singleIllItems = Array.from(refs.dispenseIllnessMenu.querySelectorAll('[data-dispense-illness-single]'));
          singleIllItems.forEach((el) => {
            const val = el.getAttribute("data-dispense-illness-single");
            const isMatch = savedIllnesses.includes(val);
            el.classList.toggle("is-selected", isMatch);
            const icon = el.querySelector("i");
            if (icon) icon.className = isMatch ? "bi bi-check-circle-fill text-success" : "bi bi-circle text-muted";
          });
          const customInput = refs.dispenseIllnessMenu.querySelector('[data-dispense-illness-custom-input]');
          if (customInput && draft.illnessCustom) {
            customInput.value = draft.illnessCustom;
          }
          syncDispenseIllnessDisplay();
        }
      } else {
        refs.dispenseMedicineCard?.classList.remove("d-none");
        refs.dispenseCaseCard?.classList.add("d-none");
        updateDispenseGuidance();
      }

      syncDispenseSubmitState();
      removePreloadStyle();
      saveDispenseDraft();
      return true;
    } catch (_e) {
      removePreloadStyle();
      return false;
    }
  };

  const resetDispenseForm = () => {
    state.dispenseItems = [];
    state.dispenseStage = findResidentAccount(state.selectedResidentId) ? "medicine" : "patient";
    lastPopulatedCategoriesKey = "";
    lastPopulatedIllnessCategoryKey = "";
    renderDispenseItems();
    if (refs.dispenseDiseaseCategory) refs.dispenseDiseaseCategory.value = "";
    if (refs.dispenseDiseaseCategoryLabel) refs.dispenseDiseaseCategoryLabel.textContent = "Select disease category";
    if (refs.dispenseDiseaseCategoryMenu) refs.dispenseDiseaseCategoryMenu.innerHTML = "";

    if (refs.dispenseIllness) refs.dispenseIllness.value = "";
    if (refs.dispenseIllnessLabel) refs.dispenseIllnessLabel.textContent = "Select illness / complaint";
    if (refs.dispenseIllnessMenu) refs.dispenseIllnessMenu.innerHTML = "";

    saveDispenseDraft();
  };

  const resetDispenseResidentSelection = () => {
    state.selectedResidentId = "";
    state.dispenseResidentSearch = "";
    if (refs.dispenseResidentSearch) refs.dispenseResidentSearch.value = "";
    clearDispenseDraft();
    renderSelectedResident();
    renderResidentSearchResults();
    renderHistory();
  };

  const renderHistory = () => {
    if (!refs.historyList) return;
    const resident = findResidentAccount(state.selectedResidentId);
    const allDispense = getDispenseMovements();

    const filtered = resident
      ? allDispense.filter((movement) => movementMatchesResident(movement, resident))
      : allDispense;

    const items = filtered.slice(0, 8);
    if (refs.historyTitle) refs.historyTitle.textContent = resident ? "Resident Dispensing Records" : "Dispensing Records";
    if (refs.historySubtitle) {
      refs.historySubtitle.textContent = resident
        ? `Latest dispensing records for ${resident.fullName}.`
        : "Latest medicine dispensing records recorded by BHW.";
    }
    if (refs.historyCount) refs.historyCount.textContent = `${formatNumber(filtered.length)} entr${filtered.length === 1 ? "y" : "ies"}`;

    if (!items.length) {
      refs.historyList.innerHTML = '<div class="staff-empty">No dispensing records found.</div>';
      return;
    }

    refs.historyList.innerHTML = items.map((movement) => {
      const actor = [roleName(movement.releasedByRole), text(movement.releasedByName) || text(movement.user)]
        .filter(Boolean)
        .join(" | ");
      const residentMeta = [text(movement.recipientName), text(movement.recipientBarangay)].filter(Boolean).join(" | ");
      const caseLabel = movementConditionLabel(movement);
      return `
        <article class="staff-history-item">
          <div class="staff-history-item__meta">
            <strong>${esc(movement.medicineName || "Medicine Dispensed")}</strong>
            <span>${esc(formatNumber(movement.quantity))} unit${numeric(movement.quantity) === 1 ? "" : "s"} dispensed</span>
            <small>${esc(residentMeta || "Resident account")}</small>
            ${caseLabel ? `<small>${esc(caseLabel)}</small>` : ""}
            <small>${esc(movement.note || "Dispensing record saved.")}</small>
          </div>
          <div class="staff-history-item__tail">
            <span class="staff-chip staff-chip--neutral">${esc(actor || "BHW")}</span>
            <small>${esc(formatDateTime(movement.createdAt))}</small>
            <small>${esc(formatNumber(movement.stockBefore))} to ${esc(formatNumber(movement.stockAfter))}</small>
          </div>
        </article>
      `;
    }).join("");
  };

  const showResidentRecordExistsModal = (existing) => {
    suppressResidentModalDashboardRedirect = true;
    if (refs.residentFormModal && window.bootstrap) {
      const formModalInst = (window.bootstrap.Modal.getOrCreateInstance ? window.bootstrap.Modal.getOrCreateInstance(refs.residentFormModal) : window.bootstrap.Modal.getInstance(refs.residentFormModal)) || residentFormModal;
      formModalInst?.hide();
    }

    

    if (refs.residentRecordExistsModalMessage && existing) {
      const idInfo = existing.residentId ? ` (${esc(existing.residentId)})` : "";
      refs.residentRecordExistsModalMessage.innerHTML = `
        A patient record for <strong>${esc(existing.fullName)}</strong>${idInfo} already exists.<br>Please select this patient from the search bar.
      `;
    }

    if (refs.residentRecordExistsModal && window.bootstrap) {
      const existsModalInst = (window.bootstrap.Modal.getOrCreateInstance ? window.bootstrap.Modal.getOrCreateInstance(refs.residentRecordExistsModal) : window.bootstrap.Modal.getInstance(refs.residentRecordExistsModal)) || residentRecordExistsModal;
      existsModalInst?.show();
    }
  };

  const createResidentAccount = () => {
    const fullName = text(refs.quickResidentName?.value);
    const barangay = text(refs.quickResidentBarangay?.value);
    const zone = text(refs.quickResidentZone?.value);
    const city = text(refs.quickResidentCity?.value) || "Ligao City";

    if (!fullName || !barangay || !zone) {
      showNotice("Complete the resident name, barangay, and zone to save the account.", "danger");
      return null;
    }

    const existing = findMatchingResidentAccount({ fullName, barangay })
      || state.residentAccounts.find((r) =>
        text(r.fullName).trim().toLowerCase() === fullName.toLowerCase()
        && (!barangay || text(r.barangay).trim().toLowerCase() === barangay.toLowerCase())
      )
      || state.residentAccounts.find((r) => text(r.fullName).trim().toLowerCase() === fullName.toLowerCase());

    if (existing) {
      showResidentRecordExistsModal(existing);
      return null;
    }

    const resident = normalizeResidentAccount({
      id: uid(),
      residentId: nextResidentAccountCode(),
      fullName,
      barangay,
      zone,
      city,
      province: "Albay",
      source: "medicine-system"
    });

    mergeResidentAccounts([resident]);
    const targetResident = findMatchingResidentAccount(resident) || resident;
    clearResidentForm();
    renderResidentSearchResults();
    renderCabarianResidentResults();
    setSelectedResident(targetResident);
    return targetResident;
  };

  const addHouseholdResidentAsPatient = async (resident) => {
    const householdResident = normalizeResidentAccount({
      ...resident,
      source: "household-linked"
    });
    const snapshot = createStaffStateSnapshot();
    const changed = mergeResidentAccounts([householdResident]);
    const selectedResident = findMatchingResidentAccount(householdResident);

    if (!selectedResident) {
      restoreStaffStateSnapshot(snapshot);
      throw new Error("Unable to add the selected Cabarian resident as a patient account.");
    }

    if (changed) {
      saveState();
      void persistStaffState({ showSyncError: false, collections: ["residentAccounts"] });
    }

    return selectedResident;
  };

  const handleResidentFormSubmit = (event) => {
    event.preventDefault();
    const snapshot = createStaffStateSnapshot();
    const resident = createResidentAccount();
    if (!resident) return;

    showNotice(`${resident.fullName} was added to resident accounts.`);
    openSection("dispense-medicine");
    window.setTimeout(() => refs.dispenseMedicineSearch?.focus(), 150);

    void persistStaffState({ showSyncError: false, collections: ["residentAccounts"] }).catch((error) => {
      restoreStaffStateSnapshot(snapshot);
      renderResidentSearchResults();
      renderPatientProfiles();
      renderCabarianResidentResults();
      renderDashboard();
      renderSelectedResident();
      renderMedicineOptions();
      renderHistory();
      showNotice(error.message || "Unable to save the resident account right now.", "danger");
    });
  };

  const handleDispenseSubmit = async (event) => {
    event.preventDefault();
    const resident = findResidentAccount(state.selectedResidentId);
    const dispenseItems = state.dispenseItems.map((item) => ({ ...item, medicine: findMedicine(item.medicineId) }));
    const diseaseCategory = getDispenseDiseaseCategoryValue();
    const illness = getDispenseIllnessValue();
    const dispenseActor = getCurrentDispenseActor();

    if (!resident) {
      showNotice("Select or create a resident account before dispensing medicine.", "danger");
      return;
    }

    if (!dispenseItems.length || dispenseItems.some((item) => !item.medicine || item.quantity <= 0)) {
      showNotice("Select at least one medicine and enter its quantity.", "danger");
      return;
    }

    if (!dispenseActor?.name) {
      showNotice("No active staff account is linked for dispensing.", "danger");
      return;
    }

    if (!diseaseCategory) {
      showNotice("Select or specify the disease category for this dispensing entry.", "danger");
      return;
    }

    if (!illness) {
      showNotice("Enter the illness or complaint for this dispensing entry.", "danger");
      return;
    }

    if (dispenseItems.some((item) => isExpiredMedicine(item.medicine))) {
      showNotice("Expired medicine cannot be dispensed.", "danger");
      return;
    }

    if (dispenseItems.some((item) => item.quantity > item.medicine.stockOnHand)) {
      showNotice("Dispense quantity cannot be greater than available stock.", "danger");
      return;
    }

    const highQtyItems = dispenseItems.filter((item) => {
      const cfg = getMedicineDispenseConfig(item.medicine);
      return item.quantity > cfg.warningThreshold;
    });

    if (highQtyItems.length && !pendingHighQuantityConfirmed) {
      if (highQuantityDispenseModal && refs.highQuantityDispenseModalMessage) {
        refs.highQuantityDispenseModalMessage.innerHTML = `
          <div class="mb-2">Medyo marami ang bilang ng gamot para kay <strong>${esc(resident.fullName)}</strong>:</div>
          <ul class="list-unstyled mb-0 d-grid gap-1">
            ${highQtyItems.map((item) => {
              const cfg = getMedicineDispenseConfig(item.medicine);
              return `<li>&bull; <strong>${esc(medicineLabel(item.medicine))}</strong>: <span class="badge bg-warning text-dark">${item.quantity} ${cfg.unitLabel}</span> <span class="text-muted small">(Karaniwang &le; ${cfg.warningThreshold} lang)</span></li>`;
            }).join("")}
          </ul>
        `;
        highQuantityDispenseModal.show();
        return;
      }
    }
    pendingHighQuantityConfirmed = false;

    const snapshot = createStaffStateSnapshot();
    const createdAt = nowIso();
    const releasedByRole = dispenseActor.role;
    const releasedByName = dispenseActor.name;

    resident.lastDispensedAt = createdAt;
    resident.lastDispensedMedicine = dispenseItems.map((item) => medicineLabel(item.medicine)).join(", ");

    dispenseItems.forEach(({ medicine, quantity }) => {
      const stockBefore = medicine.stockOnHand;
      const stockAfter = stockBefore - quantity;
      medicine.stockOnHand = stockAfter;
      medicine.lastUpdatedAt = createdAt;
      medicine.updatedBy = `${releasedByRole}: ${releasedByName}`;

      let remainingToDeduct = quantity;
      let primaryBatchId = "";
      let primaryBatchNumber = medicine.batchNumber || "";
      let primaryBatchExpiry = medicine.expiryDate || "";
      const affectedBatchesDesc = [];

      const activeBatches = getDispensableBatches(medicine);

      if (activeBatches.length > 0) {
        primaryBatchId = activeBatches[0].id;
        primaryBatchNumber = activeBatches[0].batchNumber;
        primaryBatchExpiry = activeBatches[0].expiryDate;
      }

      for (const batch of activeBatches) {
        if (remainingToDeduct <= 0) break;
        const deduct = Math.min(remainingToDeduct, batch.quantityRemaining);
        batch.quantityRemaining -= deduct;
        if (batch.quantityRemaining <= 0) {
          batch.status = "exhausted";
        }
        batch.updatedAt = createdAt;
        remainingToDeduct -= deduct;
        affectedBatchesDesc.push(`${batch.batchNumber} (${formatNumber(deduct)} ${medicine.unit})`);

        const matchingGlobal = (state.inventoryBatches || []).find((gb) => gb.id === batch.id);
        if (matchingGlobal) {
          matchingGlobal.quantityRemaining = batch.quantityRemaining;
          matchingGlobal.status = batch.status;
          matchingGlobal.updatedAt = createdAt;
        }
      }

      const activeBatchesAfter = activeBatches.filter((b) => b.status === "active" && numeric(b.quantityRemaining) > 0);
      if (activeBatchesAfter.length > 0) {
        medicine.batchNumber = activeBatchesAfter[0].batchNumber;
        medicine.expiryDate = activeBatchesAfter[0].expiryDate;
      }
      medicine.activeBatchesCount = activeBatchesAfter.length;

      const batchSummaryNote = affectedBatchesDesc.length > 1
        ? ` [Batches: ${affectedBatchesDesc.join(", ")}]`
        : (primaryBatchNumber ? ` [Batch: ${primaryBatchNumber}]` : "");

      state.movements.unshift(normalizeMovement({
        medicineId: medicine.id,
        medicineName: medicineLabel(medicine),
        batchId: primaryBatchId,
        batchNumber: primaryBatchNumber,
        batchExpiry: primaryBatchExpiry,
        actionType: "dispense",
        quantity,
        diseaseCategory,
        illness,
        stockBefore,
        stockAfter,
        note: `Dispensed for ${illness} to ${resident.fullName}${resident.residentId ? ` (${resident.residentId})` : ""}.${batchSummaryNote}`,
        createdAt,
        user: releasedByName,
        recipientId: resident.residentId,
        recipientName: resident.fullName,
        recipientBarangay: resident.barangay,
        releasedByRole,
        releasedByName,
        releasedByUserId: dispenseActor.user.id
      }));
    });

    const storedUser = findStoredUser({ fullName: releasedByName, accountType: releasedByRole });
    const username = text(storedUser?.username) || makeUsername(releasedByName, defaultUsernameForRole(releasedByRole));
    const ipAddress = resolveSessionIp(storedUser?.id, defaultIpForRole(releasedByRole));
    const residentLabel = resident.residentId ? `${resident.fullName} (${resident.residentId})` : resident.fullName;
    const itemSummary = dispenseItems.map(({ medicine, quantity }) => `${formatNumber(quantity)} ${medicine.unit} ${medicineLabel(medicine)}`).join(", ");
    const detailParts = [
      `${itemSummary} dispensed to ${residentLabel}.`,
      `Case: ${diseaseCategory}${illness ? ` | ${illness}` : ""}.`,
      `Dispensed by ${releasedByRole}: ${releasedByName}.`,
      `${formatNumber(dispenseItems.length)} medicine item(s) updated in inventory.`
    ];

    appendActivityLog({
      actor: releasedByName,
      username,
      action: "Dispensed medicine",
      actionType: "updated",
      target: dispenseItems.map((item) => medicineLabel(item.medicine)).join(", "),
      details: detailParts.join(" "),
      category: "Dispensing",
      resultLabel: "Dispensed",
      resultTone: "success",
      createdAt,
      ipAddress
    });

    try {
      await persistStaffState();
    } catch (error) {
      restoreStaffStateSnapshot(snapshot);
      renderSelectedResident();
      renderResidentSearchResults();
      renderPatientProfiles();
      renderMedicineOptions();
      renderHistory();
      renderDashboard();
      showNotice(error.message || "Unable to save the dispensing record right now.", "danger");
      return;
    }

    renderSelectedResident();
    renderResidentSearchResults();
    renderPatientProfiles();
    renderMedicineOptions();
    renderHistory();
    renderDashboard();
    emitInventoryNotificationRefresh();

    resetDispenseForm();
    resetDispenseResidentSelection();

    openSection("staff-dashboard");
    showDispenseSuccess({
      medicineName: `${formatNumber(dispenseItems.length)} medicine item(s)`,
      residentName: resident.fullName,
      quantity: dispenseItems.reduce((sum, item) => sum + item.quantity, 0),
      unit: "total units"
    });
  };

  const handleSettingsSubmit = async (event) => {
    event.preventDefault();
    clearNotice();

    const users = getStoredUsers();
    const userIndex = users.findIndex((user) => text(user.id) === text(state.currentUserId) && text(user.role) !== USER_ROLE_ADMIN);
    if (userIndex < 0) {
      setSettingsNotice("No active staff account is available for this module.", "danger");
      renderSettings();
      return;
    }

    const currentUser = users[userIndex];
    const requiresUpdate = hasPendingCredentialUpdate(currentUser) || requiresCredentialUpdate;
    const snapshot = createStaffStateSnapshot();
    const previousName = currentUser.fullName;
    const fullName = text(refs.settingsFullName?.value);
    const username = text(refs.settingsUsername?.value);
    const currentPassword = String(refs.settingsCurrentPassword?.value || "");
    const password = String(refs.settingsPassword?.value || "");
    const confirm = String(refs.settingsConfirmPassword?.value || "");
    const profileChanged = fullName !== text(currentUser.fullName) || username !== text(currentUser.username);
    const passwordChanged = Boolean(password || confirm);

    if (!fullName || !username) {
      setSettingsNotice("Complete the full name and username first.", "danger");
      return;
    }

    if (requiresUpdate && !currentPassword) {
      setSettingsNotice("Enter your current temporary password first.", "danger");
      focusCredentialUpdateField();
      return;
    }

    if (requiresUpdate && !passwordChanged) {
      setSettingsNotice("Enter and confirm a new password to continue.", "danger");
      return;
    }

    if (!profileChanged && !passwordChanged) {
      setSettingsNotice("No changes to save yet.", "danger");
      return;
    }

    if (!currentPassword) {
      setSettingsNotice("Enter your current password first.", "danger");
      focusCredentialUpdateField();
      return;
    }

    const duplicateUsername = users.some((user, index) => index !== userIndex && keyOf(user.username) === keyOf(username));
    if (duplicateUsername) {
      setSettingsNotice("Username is already in use. Choose another one.", "danger");
      return;
    }

    if (passwordChanged) {
      if (!password || !confirm) {
        setSettingsNotice("Enter and confirm the new password.", "danger");
        return;
      }
      if (password.length < 8) {
        setSettingsNotice("New password must be at least 8 characters.", "danger");
        return;
      }
      if (!/[^A-Za-z0-9]/.test(password)) {
        setSettingsNotice("Password must include at least 1 special character.", "danger");
        return;
      }
      if (password !== confirm) {
        setSettingsNotice("Password and confirmation do not match.", "danger");
        return;
      }
    }

    try {
      await requestJson(AUTH_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          action: "verify_current_password",
          currentPassword
        })
      });
    } catch (error) {
      if (refs.settingsCurrentPassword) refs.settingsCurrentPassword.value = "";
      setSettingsNotice(
        error instanceof Error ? error.message : "Unable to verify your current password right now.",
        "danger"
      );
      focusCredentialUpdateField();
      return;
    }

    const updatedAt = nowIso();
    const nextUser = {
      ...currentUser,
      fullName,
      username,
      updatedAt,
      updatedBy: previousName || "BHW Self-Service"
    };

    if (passwordChanged) {
      nextUser.password = password;
      nextUser.credentialsUpdatedAt = updatedAt;
    }

    users[userIndex] = nextUser;
    writeStoredUsers(users);

    const sessions = getStoredSessions();
    const sessionIndex = sessions.findIndex((session) => text(session.userId) === text(nextUser.id));
    if (sessionIndex >= 0) {
      sessions[sessionIndex] = {
        ...sessions[sessionIndex],
        fullName: nextUser.fullName,
        username: nextUser.username,
        role: nextUser.role,
        accountType: nextUser.accountType,
        presence: text(sessions[sessionIndex].presence) || "Online",
        location: "Staff Credentials",
        lastSeenAt: updatedAt
      };
    } else {
      sessions.unshift({
        id: uid(),
        userId: nextUser.id,
        fullName: nextUser.fullName,
        username: nextUser.username,
        role: nextUser.role,
        accountType: nextUser.accountType,
        presence: "Online",
        location: "Staff Credentials",
        deviceLabel: "Android Tablet",
        ipAddress: defaultIpForRole(nextUser.role),
        signedInAt: updatedAt,
        lastSeenAt: updatedAt
      });
    }
    sessions.sort((left, right) => parseTimestamp(right.lastSeenAt) - parseTimestamp(left.lastSeenAt));
    writeStoredSessions(sessions);

    const detailParts = [];
    if (profileChanged) detailParts.push("Staff credentials were updated from the staff settings panel.");
    if (passwordChanged) detailParts.push("Password was changed from the staff settings panel.");

    appendActivityLog({
      actor: nextUser.fullName,
      username: nextUser.username || makeUsername(nextUser.fullName, defaultUsernameForRole(nextUser.role)),
      action: passwordChanged && profileChanged
        ? "Updated staff profile and password"
        : passwordChanged
          ? "Changed staff password"
          : "Updated staff profile",
      actionType: passwordChanged ? "security" : "updated",
      target: nextUser.fullName,
      details: detailParts.join(" "),
      category: passwordChanged ? "Security" : "Settings",
      resultLabel: "Saved",
      resultTone: "success",
      createdAt: updatedAt,
      ipAddress: resolveSessionIp(nextUser.id, defaultIpForRole(nextUser.role))
    });

    try {
      await persistStaffState({ collections: ["users", "logs"] });
    } catch (error) {
      restoreStaffStateSnapshot(snapshot);
      setSettingsNotice(error instanceof Error ? error.message : "Unable to save staff settings right now. Please try again.", "danger");
      return;
    }

    let sessionRefreshFailed = false;
    try {
      await refreshCurrentSession({
        rotate: passwordChanged,
        locationLabel: "Staff Credentials"
      });
    } catch (error) {
      sessionRefreshFailed = true;
      console.error("Unable to refresh the current BHW session after saving credentials.", error);
    }

    state.currentUserId = nextUser.id;
    requiresCredentialUpdate = false;
    if (currentAuthUser && typeof currentAuthUser === "object") {
      currentAuthUser.fullName = nextUser.fullName;
      currentAuthUser.username = nextUser.username;
      currentAuthUser.contact = nextUser.contact || "";
      currentAuthUser.updatedAt = nextUser.updatedAt;
      currentAuthUser.updatedBy = nextUser.updatedBy;
      currentAuthUser.credentialsUpdatedAt = nextUser.credentialsUpdatedAt || updatedAt;
      currentAuthUser.requiresCredentialUpdate = false;
    }
    renderSettings();
    setSettingsEditorOpen(false);
    if (requiresUpdate) {
      openSection("staff-dashboard");
      showTransientSuccess({
        title: "Credentials Updated",
        body: "Password updated successfully. You can now use the BHW dashboard.",
        fallback: "Password updated successfully."
      });
      if (sessionRefreshFailed) {
        showNotice("Password updated successfully. Continue using the dashboard with your new credentials.", "warning");
      }
      return;
    }
    if (sessionRefreshFailed) {
      showNotice("Credentials updated successfully. Continue using the dashboard with your new credentials.", "warning");
    }
    showTransientSuccess({
      title: "Credentials Updated",
      body: "Staff credentials updated successfully.",
      fallback: "Staff credentials updated successfully."
    });
  };

  refs.sidebarToggle?.addEventListener("click", toggleSidebar);
  refs.sidebarBackdrop?.addEventListener("click", closeMobileSidebar);
  refs.logoutLink?.addEventListener("click", (event) => {
    event.preventDefault();
    logoutModal?.show();
  });
  refs.staffDispensingRecordsLink?.addEventListener("click", (event) => {
    if (!blockPendingCredentialAccess("dispensing-records")) return;
    event.preventDefault();
  });

  window.addEventListener("resize", () => {
    if (!isMobile()) closeMobileSidebar();
  });

  window.MSSOpenNotificationCenter = openStaffNotificationCenter;

  staffNotificationTypeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      staffNotificationUiState.typeFilter = text(button.dataset.staffNotificationType) || "all";
      renderStaffNotifications();
    });
  });

  refs.staffNotificationFeed?.addEventListener("click", (event) => {
    const removeButton = event.target.closest('[data-staff-notification-action="remove"][data-staff-notification-id]');
    if (removeButton) {
      event.preventDefault();
      event.stopPropagation();
      const notificationId = text(removeButton.getAttribute("data-staff-notification-id"));
      const notification = getVisibleStaffNotifications().find((entry) => text(entry.id) === notificationId)
        || getStoredNotifications().find((entry) => text(entry.id) === notificationId)
        || null;
      if (!notification) return;
      openStaffNotificationRemoveModal(notification);
      return;
    }

    const card = event.target.closest("[data-staff-notification-id]");
    if (!card) return;

    const notificationId = text(card.getAttribute("data-staff-notification-id"));
    const notification = getStoredNotifications().find((entry) => text(entry.id) === notificationId) || null;
    if (!notification) return;

    const openedNotification = normalizeNotification(notification);
    if (!notification.read && staffNotificationMessageModal) {
      pendingStaffReadNotificationId = notificationId;
      openStaffNotificationDetail(openedNotification);
      return;
    }

    pendingStaffReadNotificationId = "";
    const readNotification = notification.read ? openedNotification : (markStaffNotificationRead(notification) || openedNotification);
    openStaffNotificationDetail(readNotification);
  });

  window.addEventListener("mss:notifications-synced", (event) => {
    let nextNotifications = state.notifications;
    if (Array.isArray(event.detail?.notifications)) {
      nextNotifications = event.detail.notifications.map(normalizeNotification);
    }
    state.notificationReadState = mergeReadStateWithNotifications(
      mergeReadStates(
        state.notificationReadState,
        event.detail?.notificationReadState && typeof event.detail.notificationReadState === "object"
          ? normalizeReadState(event.detail.notificationReadState)
          : {}
      ),
      nextNotifications
    );
    state.notificationResolvedState = mergeResolvedStateWithNotifications(
      mergeResolvedStates(
        state.notificationResolvedState,
        event.detail?.notificationResolvedState && typeof event.detail.notificationResolvedState === "object"
          ? normalizeResolvedState(event.detail.notificationResolvedState)
          : {}
      ),
      nextNotifications
    );
    state.notifications = applyReadStateToNotifications(
      applyResolvedStateToNotifications(nextNotifications, state.notificationResolvedState),
      state.notificationReadState
    );
    syncNotificationRuntimeCache({
      notificationReadState: state.notificationReadState,
      notificationResolvedState: state.notificationResolvedState
    });
    renderStaffNotifications();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    void hydrateStaffState().then(() => {
      renderStaffNotifications();
      renderTopbarAccount();
      renderSettings();
    }).catch(() => {});
  });

  refs.residentFormModal?.addEventListener("shown.bs.modal", () => {
    state.residentFormOpen = true;
    renderCabarianResidentResults();
    const target = getResidentFormFocusTarget();
    window.setTimeout(() => target?.focus(), 120);
  });

  refs.residentFormModal?.addEventListener("hidden.bs.modal", () => {
    state.residentFormOpen = false;
    state.residentCabarianSearch = "";
    if (refs.residentCabarianSearch) refs.residentCabarianSearch.value = "";
    setResidentFormMode("cabarian");
    clearResidentForm();
    renderCabarianResidentResults();
    if (!suppressResidentModalDashboardRedirect && !state.selectedResidentId && state.activeSectionId === "dispense-medicine") {
      openSection("staff-dashboard");
    }
    suppressResidentModalDashboardRedirect = false;
  });

  refs.residentRecordExistsModal?.addEventListener("hidden.bs.modal", () => {
    if (state.activeSectionId === "dispense-medicine") {
      refs.dispenseResidentSearch?.focus();
    } else {
      refs.residentSearchInput?.focus();
    }
  });

  refs.dispenseSuccessModal?.addEventListener("hidden.bs.modal", () => {
    window.clearTimeout(dispenseSuccessTimer);
  });

  refs.confirmRemoveDispenseMedicineBtn?.addEventListener("click", confirmRemoveDispenseMedicine);

  refs.removeDispenseMedicineModal?.addEventListener("shown.bs.modal", () => {
    refs.cancelRemoveDispenseMedicineBtn?.focus();
  });

  refs.removeDispenseMedicineModal?.addEventListener("hidden.bs.modal", () => {
    const focusTarget = pendingDispenseMedicineRemoveTrigger?.isConnected
      ? pendingDispenseMedicineRemoveTrigger
      : (state.dispenseItems.length ? refs.continueDispenseBtn : refs.dispenseMedicineSearch);

    pendingDispenseMedicineRemoveId = "";
    pendingDispenseMedicineRemoveTrigger = null;
    if (refs.removeDispenseMedicineModalMessage) {
      refs.removeDispenseMedicineModalMessage.textContent = "Remove this medicine from the dispensing list? Inventory stock will not be changed.";
    }
    window.setTimeout(() => focusTarget?.focus(), 0);
  });

  refs.confirmStaffNotificationRemoveBtn?.addEventListener("click", confirmStaffNotificationRemove);

  byId("staffNotificationMessageModal")?.addEventListener("shown.bs.modal", () => {
    if (!pendingStaffReadNotificationId) return;
    const notification = getStoredNotifications().find((entry) => text(entry.id) === pendingStaffReadNotificationId) || null;
    if (notification && !notification.read) {
      void markStaffNotificationRead(notification);
    }
    pendingStaffReadNotificationId = "";
  });

  byId("staffNotificationMessageModal")?.addEventListener("hidden.bs.modal", () => {
    pendingStaffReadNotificationId = "";
  });

  staffNotificationRemoveModalElement?.addEventListener("hidden.bs.modal", () => {
    pendingStaffNotificationRemoveId = "";
    if (refs.staffNotificationRemoveMessage) {
      refs.staffNotificationRemoveMessage.textContent = "Remove this resolved notification from your view only?";
    }
  });

  refs.residentSearchInput?.addEventListener("input", (event) => {
    state.residentSearch = text(event.target.value);
    renderResidentSearchResults();
  });

  refs.patientProfileSearchInput?.addEventListener("input", (event) => {
    state.patientProfileSearch = text(event.target.value);
    renderPatientProfiles();
  });

  refs.patientProfileSearchBtn?.addEventListener("click", () => {
    state.patientProfileSearch = text(refs.patientProfileSearchInput?.value);
    renderPatientProfiles();
    refs.patientProfileSearchInput?.focus();
  });

  refs.dispenseResidentSearch?.addEventListener("input", (event) => {
    state.dispenseResidentSearch = text(event.target.value);
    renderDispenseResidentPicker();
  });

  refs.dispenseResidentSearchBtn?.addEventListener("click", () => {
    state.dispenseResidentSearch = text(refs.dispenseResidentSearch?.value);
    renderDispenseResidentPicker();
    refs.dispenseResidentSearch?.focus();
  });

  refs.residentModeCabarianBtn?.addEventListener("click", () => {
    setResidentFormMode("cabarian");
    renderCabarianResidentResults();
    window.setTimeout(() => refs.residentCabarianSearch?.focus(), 120);
  });

  refs.residentModeManualBtn?.addEventListener("click", () => {
    setResidentFormMode("manual");
    window.setTimeout(() => refs.quickResidentName?.focus(), 120);
  });

  refs.residentCabarianSearch?.addEventListener("input", (event) => {
    state.residentCabarianSearch = text(event.target.value);
    if (state.residentCabarianSearch && !state.householdResidentsLoaded && !state.householdResidentsSyncing) {
      void syncHouseholdResidents();
    }
    renderCabarianResidentResults();
  });

  refs.residentCabarianSearchBtn?.addEventListener("click", () => {
    state.residentCabarianSearch = text(refs.residentCabarianSearch?.value);
    if (state.residentCabarianSearch && !state.householdResidentsLoaded && !state.householdResidentsSyncing) {
      void syncHouseholdResidents();
    }
    renderCabarianResidentResults();
    refs.residentCabarianSearch?.focus();
  });

  refs.dispenseMedicineSearch?.addEventListener("input", (event) => {
    const query = text(event.target.value);
    const selectedMedicine = findMedicine(text(refs.dispenseMedicine?.value));
    if (selectedMedicine && keyOf(query) !== keyOf(medicineLabel(selectedMedicine))) {
      if (refs.dispenseMedicine) refs.dispenseMedicine.value = "";
    }
    renderMedicineSearchResults();
    renderStockPreview();
    updateDispenseGuidance();
    syncDispenseSubmitState();
  });

  refs.dispenseMedicineCategoryPills?.addEventListener("click", (event) => {
    const pill = event.target.closest("[data-med-category-filter]");
    if (!pill) return;
    state.dispenseMedicineCategoryFilter = text(pill.getAttribute("data-med-category-filter")) || "all";
    renderMedicineSearchResults();
    saveDispenseDraft();
  });

  refs.dispenseDiseaseCategoryMenu?.addEventListener("change", (event) => {
    if (event.target.matches('input[type="checkbox"]')) {
      syncDispenseCategoryDisplay();
      updateDispenseGuidance();
      saveDispenseDraft();
    }
  });

  refs.dispenseDiseaseCategoryMenu?.addEventListener("input", (event) => {
    if (event.target.matches("[data-dispense-category-custom-input]")) {
      if (!isDispenseMultiMedMode()) {
        refs.dispenseDiseaseCategoryMenu.querySelectorAll('[data-dispense-category-single]').forEach((el) => {
          el.classList.remove("is-selected");
          const icon = el.querySelector("i");
          if (icon) icon.className = "bi bi-circle text-muted";
        });
      }
      syncDispenseCategoryDisplay();
      saveDispenseDraft();
    }
  });

  refs.dispenseDiseaseCategoryMenu?.addEventListener("click", (event) => {
    if (event.target.matches("[data-dispense-category-custom-input]")) {
      event.stopPropagation();
      return;
    }

    const singleItem = event.target.closest("[data-dispense-category-single]");
    if (singleItem) {
      event.preventDefault();
      refs.dispenseDiseaseCategoryMenu.querySelectorAll('[data-dispense-category-single]').forEach((el) => {
        el.classList.remove("is-selected");
        const icon = el.querySelector("i");
        if (icon) icon.className = "bi bi-circle text-muted";
      });
      singleItem.classList.add("is-selected");
      const icon = singleItem.querySelector("i");
      if (icon) icon.className = "bi bi-check-circle-fill text-success";

      const customInput = refs.dispenseDiseaseCategoryMenu.querySelector('[data-dispense-category-custom-input]');
      if (customInput) customInput.value = "";

      syncDispenseCategoryDisplay();
      updateDispenseGuidance();
      saveDispenseDraft();

      if (window.bootstrap && refs.dispenseDiseaseCategoryBtn) {
        const dd = (window.bootstrap.Dropdown.getOrCreateInstance ? window.bootstrap.Dropdown.getOrCreateInstance(refs.dispenseDiseaseCategoryBtn) : window.bootstrap.Dropdown.getInstance(refs.dispenseDiseaseCategoryBtn));
        dd?.hide();
      }
    }
  });

  refs.dispenseIllnessMenu?.addEventListener("change", (event) => {
    if (event.target.matches('input[type="checkbox"]')) {
      syncDispenseIllnessDisplay();
      updateDispenseGuidance();
      saveDispenseDraft();
    }
  });

  refs.dispenseIllnessMenu?.addEventListener("input", (event) => {
    if (event.target.matches("[data-dispense-illness-custom-input]")) {
      if (!isDispenseMultiMedMode()) {
        refs.dispenseIllnessMenu.querySelectorAll('[data-dispense-illness-single]').forEach((el) => {
          el.classList.remove("is-selected");
          const icon = el.querySelector("i");
          if (icon) icon.className = "bi bi-circle text-muted";
        });
      }
      syncDispenseIllnessDisplay();
      saveDispenseDraft();
    }
  });

  refs.dispenseIllnessMenu?.addEventListener("click", (event) => {
    if (event.target.matches("[data-dispense-illness-custom-input]")) {
      event.stopPropagation();
      return;
    }

    const singleItem = event.target.closest("[data-dispense-illness-single]");
    if (singleItem) {
      event.preventDefault();
      refs.dispenseIllnessMenu.querySelectorAll('[data-dispense-illness-single]').forEach((el) => {
        el.classList.remove("is-selected");
        const icon = el.querySelector("i");
        if (icon) icon.className = "bi bi-circle text-muted";
      });
      singleItem.classList.add("is-selected");
      const icon = singleItem.querySelector("i");
      if (icon) icon.className = "bi bi-check-circle-fill text-success";

      const customInput = refs.dispenseIllnessMenu.querySelector('[data-dispense-illness-custom-input]');
      if (customInput) customInput.value = "";

      syncDispenseIllnessDisplay();
      updateDispenseGuidance();
      saveDispenseDraft();

      if (window.bootstrap && refs.dispenseIllnessBtn) {
        const dd = (window.bootstrap.Dropdown.getOrCreateInstance ? window.bootstrap.Dropdown.getOrCreateInstance(refs.dispenseIllnessBtn) : window.bootstrap.Dropdown.getInstance(refs.dispenseIllnessBtn));
        dd?.hide();
      }
    }
  });

  refs.residentBarangayFilter?.addEventListener("change", (event) => {
    state.residentBarangayFilter = text(event.target.value) || "all";
    renderResidentSearchResults();
  });

  refs.residentSortFilter?.addEventListener("change", (event) => {
    state.residentSort = text(event.target.value) || "recent";
    renderResidentSearchResults();
  });

  refs.residentLookupResults?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-resident-id]");
    if (!button) return;
    const resident = findResidentAccount(text(button.getAttribute("data-resident-id")));
    if (!resident) return;
    setSelectedResident(resident, { openModal: true });
  });

  refs.patientProfileList?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-profile-resident-id]");
    if (!button) return;
    const resident = findResidentAccount(text(button.getAttribute("data-profile-resident-id")));
    if (!resident) return;
    setSelectedResident(resident, { openModal: true });
  });

  refs.dispenseResidentResults?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-dispense-resident-id]");
    if (!button) return;

    const resident = findResidentAccount(text(button.getAttribute("data-dispense-resident-id")));
    if (!resident) return;

    state.dispenseResidentSearch = "";
    if (refs.dispenseResidentSearch) refs.dispenseResidentSearch.value = "";
    clearNotice();
    setSelectedResident(resident);
    window.setTimeout(() => refs.dispenseMedicineSearch?.focus(), 120);
  });

  refs.dispenseResidentPreview?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-change-dispense-resident]");
    if (!button) return;
    resetDispenseResidentSelection();
    clearNotice();
    toggleResidentForm(true);
  });
  refs.changeDispensePatientBtn?.addEventListener("click", () => {
    resetDispenseForm();
    resetDispenseResidentSelection();
    clearNotice();
    toggleResidentForm(true);
  });
  refs.continueDispenseBtn?.addEventListener("click", () => {
    if (!state.dispenseItems.length) return;
    state.dispenseStage = "case";
    refs.dispenseMedicineCard?.classList.add("d-none");
    lastPopulatedCategoriesKey = "";
    lastPopulatedIllnessCategoryKey = "";
    updateDispenseGuidance();
    window.setTimeout(() => refs.dispenseDiseaseCategoryBtn?.focus(), 100);
    saveDispenseDraft();
  });
  refs.backToMedicinesBtn?.addEventListener("click", () => {
    state.dispenseStage = "medicine";
    refs.dispenseMedicineCard?.classList.remove("d-none");
    updateDispenseGuidance();
    window.setTimeout(() => refs.dispenseMedicineSearch?.focus(), 100);
    saveDispenseDraft();
  });

  refs.residentCabarianResults?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-cabarian-resident-id]");
    if (!button) return;
    const resident = findHouseholdResident(text(button.getAttribute("data-cabarian-resident-id")));
    if (!resident) return;

    void (async () => {
      try {
        const patientAccount = await addHouseholdResidentAsPatient(resident);
        setSelectedResident(patientAccount);
        if (refs.residentFormModal && window.bootstrap) {
          const modalInst = (window.bootstrap.Modal.getOrCreateInstance ? window.bootstrap.Modal.getOrCreateInstance(refs.residentFormModal) : window.bootstrap.Modal.getInstance(refs.residentFormModal)) || residentFormModal;
          modalInst?.hide();
        }
        openSection("dispense-medicine");
        window.setTimeout(() => {
          showResidentSelectedSuccess({ residentName: patientAccount.fullName });
        }, 180);
      } catch (error) {
        showNotice(error.message || "Unable to add the selected Cabarian resident as a patient account.", "danger");
      }
    })();
  });

  refs.dispenseMedicineResults?.addEventListener("click", (event) => {
    if (!findResidentAccount(state.selectedResidentId)) return;

    const clearButton = event.target.closest("[data-clear-dispense-medicine]");
    if (clearButton) {
      updateDispenseMedicineSelection("");
      refs.dispenseMedicineSearch?.focus();
      return;
    }

    const button = event.target.closest("[data-dispense-medicine-id]");
    if (!button) return;
    updateDispenseMedicineSelection(text(button.getAttribute("data-dispense-medicine-id")));
    if (refs.dispenseMedicine) refs.dispenseMedicine.value = "";
    if (refs.dispenseMedicineSearch) refs.dispenseMedicineSearch.value = "";
    renderMedicineSearchResults();
  });

  refs.dispenseSelectedItems?.addEventListener("input", (event) => {
    const input = event.target.closest("[data-dispense-item-quantity]");
    if (!input) return;
    const medId = text(input.getAttribute("data-dispense-item-quantity"));
    const item = state.dispenseItems.find((entry) => entry.medicineId === medId);
    const medicine = findMedicine(medId);
    if (item && medicine) {
      const cfg = getMedicineDispenseConfig(medicine);
      const val = numeric(input.value);
      if (val > cfg.maxLimit) {
        showNotice(`Maximum dispense limit for ${medicineLabel(medicine)} is ${cfg.maxLimit} ${cfg.unitLabel}.`, "warning");
        input.value = cfg.maxLimit;
        item.quantity = cfg.maxLimit;
      } else {
        item.quantity = Math.max(0, Math.round(val));
      }
    }
    updateDispenseGuidance();
    syncDispenseSubmitState();
    saveDispenseDraft();
  });
  refs.dispenseSelectedItems?.addEventListener("click", (event) => {
    const removeBtn = event.target.closest("[data-remove-dispense-item]");
    if (removeBtn) {
      event.preventDefault();
      const medicineId = text(removeBtn.getAttribute("data-remove-dispense-item"));
      openRemoveDispenseMedicineModal(medicineId, removeBtn);
      return;
    }

    const presetBtn = event.target.closest("[data-dispense-preset-med]");
    if (presetBtn) {
      event.preventDefault();
      const medId = text(presetBtn.getAttribute("data-dispense-preset-med"));
      const presetVal = Number(presetBtn.getAttribute("data-dispense-preset-val")) || 1;
      const item = state.dispenseItems.find((entry) => entry.medicineId === medId);
      const medicine = findMedicine(medId);
      if (item && medicine) {
        const cfg = getMedicineDispenseConfig(medicine);
        item.quantity = Math.min(cfg.maxLimit, presetVal);
        renderDispenseItems();
        saveDispenseDraft();
      }
      return;
    }

    const stepBtn = event.target.closest("[data-dispense-step-med]");
    if (stepBtn) {
      event.preventDefault();
      const medId = text(stepBtn.getAttribute("data-dispense-step-med"));
      const dir = Number(stepBtn.getAttribute("data-dispense-step-dir")) || 0;
      const item = state.dispenseItems.find((entry) => entry.medicineId === medId);
      const medicine = findMedicine(medId);
      if (item && medicine) {
        const cfg = getMedicineDispenseConfig(medicine);
        const nextQty = Math.max(1, Math.min(cfg.maxLimit, (Number(item.quantity) || 1) + dir));
        item.quantity = nextQty;
        renderDispenseItems();
        saveDispenseDraft();
      }
      return;
    }
  });

  refs.selectedResidentUseBtn?.addEventListener("click", () => {
    if (!findResidentAccount(state.selectedResidentId)) return;
    residentSummaryModal?.hide();
    openSection("dispense-medicine");
  });
  refs.dashboardDispenseBtn?.addEventListener("click", () => {
    resetDispenseResidentSelection();
    resetDispenseForm();
    clearNotice();
    toggleResidentForm(true);
  });
  refs.toggleResidentFormBtn?.addEventListener("click", () => toggleResidentForm());
  refs.closeResidentFormBtn?.addEventListener("click", () => toggleResidentForm(false));
  refs.residentForm?.addEventListener("submit", handleResidentFormSubmit);
  refs.dispenseMedicine?.addEventListener("change", () => {
    const selectedMedicine = findMedicine(text(refs.dispenseMedicine?.value));
    if (refs.dispenseMedicineSearch && selectedMedicine) {
      refs.dispenseMedicineSearch.value = medicineLabel(selectedMedicine);
    }
    renderMedicineSearchResults();
    renderStockPreview();
  });
  refs.dispenseForm?.addEventListener("submit", handleDispenseSubmit);
  refs.confirmHighQuantityDispenseBtn?.addEventListener("click", () => {
    pendingHighQuantityConfirmed = true;
    highQuantityDispenseModal?.hide();
    refs.dispenseForm?.requestSubmit();
  });
  refs.dispenseCancelBtn?.addEventListener("click", () => {
    pendingHighQuantityConfirmed = false;
    resetDispenseForm();
    resetDispenseResidentSelection();
    clearNotice();
    openSection("staff-dashboard");
  });
  refs.settingsForm?.addEventListener("submit", handleSettingsSubmit);
  refs.settingsChangeBtn?.addEventListener("click", () => {
    if (refs.settingsChangeBtn?.disabled) return;
    clearNotice();
    openSection("my-settings");
    renderSettings();
    setSettingsEditorOpen(true);
    window.setTimeout(() => refs.settingsUsername?.focus(), 120);
  });
  refs.settingsCancelBtn?.addEventListener("click", () => {
    clearNotice();
    renderSettings();
    setSettingsEditorOpen(false);
    window.setTimeout(() => refs.settingsChangeBtn?.focus(), 120);
  });
  refs.staffAccountToggle?.addEventListener("click", () => {
    clearNotice();
    openSection("my-settings");
    renderSettings();
    setSettingsEditorOpen(requiresCredentialUpdate);
    if (requiresCredentialUpdate) {
      focusCredentialUpdateField();
      return;
    }
    window.setTimeout(() => refs.settingsChangeBtn?.focus(), 120);
  });
  staffNavLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const targetId = text(link.getAttribute("href")).replace(/^#/, "");
      if (!targetId) return;
      openSection(targetId);
      if (targetId === "my-settings") {
        renderSettings();
        setSettingsEditorOpen(requiresCredentialUpdate);
        if (requiresCredentialUpdate) {
          focusCredentialUpdateField();
        }
      }
    });
  });

  window.addEventListener("hashchange", () => {
    const targetId = text(window.location.hash).replace(/^#/, "");
    if (blockPendingCredentialAccess(targetId)) return;
    setActiveSection(targetId);
    if (targetId === "my-settings") {
      renderSettings();
      setSettingsEditorOpen(requiresCredentialUpdate);
    }
  });

  const initializeStaffPage = async () => {
    await hydrateStaffState();
    const legacyHouseholdAccountsChanged = migrateLegacyHouseholdPatientAccounts();
    if (legacyHouseholdAccountsChanged) {
      saveState();
      void persistStaffState({ showSyncError: false, collections: ["residentAccounts"] });
    }
    renderMedicineOptions();
    renderSettings();
    renderTopbarAccount();
    renderResidentSearchResults();
    renderPatientProfiles();
    renderHistory();
    renderStaffNotifications();

    const hasDraft = restoreDispenseDraft();
    if (!hasDraft) {
      renderSelectedResident();
    }

    const currentHash = text(window.location.hash).replace(/^#/, "");
    const initialSectionId = currentHash || (hasDraft ? "dispense-medicine" : "staff-dashboard");
    if (requiresCredentialUpdate) {
      forceCredentialUpdateFlow({ focus: false });
      return;
    }
    setActiveSection(initialSectionId);
  };

  hydrateNotificationRuntimeCache();
  void initializeStaffPage();
})();
