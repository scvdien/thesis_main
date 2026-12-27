const sidebar = document.getElementById('sidebar');
const sidebarBackdrop = document.getElementById('sidebarBackdrop');
function toggleSidebar() {
  const isMobile = window.matchMedia('(max-width: 992px)').matches;
  if (isMobile) {
    sidebar.classList.toggle('open');
    sidebarBackdrop.classList.toggle('show');
    document.body.classList.toggle('sidebar-open');
  } else {
    sidebar.classList.toggle('collapsed');
  }
}
window.addEventListener('resize', () => {
  const isMobile = window.matchMedia('(max-width: 992px)').matches;
  if (!isMobile) {
    sidebar?.classList.remove('open');
    sidebarBackdrop?.classList.remove('show');
    document.body.classList.remove('sidebar-open');
  }
});

const pageParams = new URLSearchParams(window.location.search);
const normalizeYearValue = (value, fallback = '') => {
  const parsed = Number.parseInt(String(value || '').trim(), 10);
  if (Number.isInteger(parsed) && parsed > 0) {
    return String(parsed);
  }
  const fallbackParsed = Number.parseInt(String(fallback || '').trim(), 10);
  return Number.isInteger(fallbackParsed) && fallbackParsed > 0 ? String(fallbackParsed) : '';
};
const roleFromQueryRaw = pageParams.get('role');
const roleFromQuery = (roleFromQueryRaw || '').toLowerCase();
const roleFromStorage = (sessionStorage.getItem('userRole') || '').toLowerCase();
const roleFromBody = (document.body.dataset.role || '').toLowerCase();
const resolvedRole = roleFromBody || roleFromQuery || roleFromStorage || 'captain';
if (roleFromQuery) sessionStorage.setItem('userRole', roleFromQuery);
document.body.dataset.role = resolvedRole;
const canEdit = resolvedRole === 'secretary' || resolvedRole === 'admin';
document.body.classList.toggle('role-can-edit', canEdit);

const backLink = document.querySelector('.hv-back-btn');
const buildHouseholdsListUrl = (yearValue = '') => {
  const params = new URLSearchParams();
  if (canEdit) {
    params.set('role', resolvedRole);
  }
  const normalizedYear = normalizeYearValue(yearValue);
  if (normalizedYear) {
    params.set('year', normalizedYear);
  }
  return `households.php${params.toString() ? `?${params.toString()}` : ''}`;
};
if (backLink) {
  backLink.setAttribute('href', buildHouseholdsListUrl(pageParams.get('year')));
}

let currentRecord = null;
let activeMemberIndex = -1;
const HOUSEHOLD_BASE_DATA_YEAR = String(new Date().getFullYear());
const HOUSEHOLD_API_ENDPOINT = 'registration-sync.php';
const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
const REGISTRATION_HEAD_KEY = 'household_head_data';
const REGISTRATION_MEMBERS_KEY = 'household_members';
const REGISTRATION_REMOVED_MEMBERS_KEY = 'household_removed_members';
const REGISTRATION_MEMBER_EDIT_KEY = 'household_member_edit_index';
const REGISTRATION_HOUSEHOLD_PHOTO_KEY = 'household_registration_photo_id';
const REGISTRATION_HEAD_PHOTO_KEY = 'household_head_profile_photo_id';
const REGISTRATION_RECORDS_KEY = 'household_registration_records';
const REGISTRATION_SYNC_QUEUE_KEY = 'household_registration_sync_queue';
const LOCAL_OWNER_FIELD = 'local_owner_user_id';
const currentUserId = String(document.body?.dataset.currentUserId || '').trim();
let currentDisplayHouseholdId = '';
let currentDisplayYear = HOUSEHOLD_BASE_DATA_YEAR;
const HV_TEMP_MEMBERS_KEY = 'household_view_temp_members';
const HV_TEMP_EDIT_KEY = 'household_view_temp_edit_index';
const HV_CONTEXT_KEY = 'household_view_context';
const HV_RESULT_KEY = 'household_view_edit_result';
const storage = window.createIndexedStorageProxy
  ? window.createIndexedStorageProxy([
      HV_TEMP_MEMBERS_KEY,
      HV_TEMP_EDIT_KEY,
      HV_CONTEXT_KEY,
      HV_RESULT_KEY,
      REGISTRATION_REMOVED_MEMBERS_KEY,
      REGISTRATION_HOUSEHOLD_PHOTO_KEY,
      REGISTRATION_HEAD_PHOTO_KEY,
      REGISTRATION_RECORDS_KEY,
      REGISTRATION_SYNC_QUEUE_KEY
    ])
  : window.localStorage;

const memberDetailsModalEl = document.getElementById('memberDetailsModal');
const memberDetailsModal = memberDetailsModalEl ? new bootstrap.Modal(memberDetailsModalEl) : null;
const hvDeleteMemberModalEl = document.getElementById('hvDeleteMemberModal');
const hvDeleteMemberModal = hvDeleteMemberModalEl ? new bootstrap.Modal(hvDeleteMemberModalEl) : null;
const profilePhotoModalEl = document.getElementById('profilePhotoModal');
const profilePhotoModal = profilePhotoModalEl ? new bootstrap.Modal(profilePhotoModalEl) : null;
const profilePhotoPreview = document.getElementById('profilePhotoPreview');
const profilePhotoModalLabel = document.getElementById('profilePhotoModalLabel');
const profilePhotoModalMeta = document.getElementById('profilePhotoModalMeta');
let photoPreviewSourceModal = null;
let photoPreviewSourceModalEl = null;
let photoPreviewTrigger = null;
let photoPreviewTransitioning = false;
const logoutBtn = document.getElementById('logoutBtn');
const logoutModalEl = document.getElementById('logoutModal');
const logoutModal = logoutModalEl ? new bootstrap.Modal(logoutModalEl) : null;

if (logoutBtn && logoutModal) {
  logoutBtn.addEventListener('click', (event) => {
    event.preventDefault();
    logoutModal.show();
  });
}

const parseHouseholdId = (value) => {
  const match = String(value || '').match(/^HH-(\d{4})-(\d+)$/i);
  if (!match) return null;
  return { year: match[1], sequence: match[2] };
};

const normalizeHouseholdId = (value) => {
  const parts = parseHouseholdId(value);
  if (!parts) return String(value || '');
  return `HH-${HOUSEHOLD_BASE_DATA_YEAR}-${parts.sequence}`;
};

const applyHouseholdYear = (value, year) => {
  const parts = parseHouseholdId(value);
  if (!parts) return String(value || '');
  return `HH-${String(year || HOUSEHOLD_BASE_DATA_YEAR)}-${parts.sequence}`;
};

const replaceFirstYearToken = (value, year) => {
  return String(value || '').replace(/\b(19|20)\d{2}\b/, String(year || HOUSEHOLD_BASE_DATA_YEAR));
};

const setText = (id, val, fallback = '-') => {
  const el = document.getElementById(id);
  if (!el) return;
  if (val === undefined || val === null) {
    el.textContent = fallback;
    return;
  }
  const normalized = typeof val === 'string' ? val.trim() : val;
  el.textContent = normalized === '' ? fallback : normalized;
};
const joinList = (arr) => (!arr || !arr.length ? '-' : arr.filter(Boolean).join(', '));
const toListText = (value) => {
  if (Array.isArray(value)) return joinList(value);
  if (value === undefined || value === null) return '-';
  const normalized = String(value).trim();
  return normalized || '-';
};
const splitName = (fullName = '') => {
  const chunks = String(fullName).trim().split(/\s+/).filter(Boolean);
  if (!chunks.length) return { first: '', middle: '', last: '' };
  if (chunks.length === 1) return { first: chunks[0], middle: '', last: '' };
  if (chunks.length === 2) return { first: chunks[0], middle: '', last: chunks[1] };
  return {
    first: chunks[0],
    middle: chunks.slice(1, -1).join(' '),
    last: chunks[chunks.length - 1]
  };
};

const buildFullName = (memberData = {}, fallback = '-') => {
  const fullName = [
    memberData.first_name,
    memberData.middle_name,
    memberData.last_name,
    memberData.extension_name
  ].filter(Boolean).join(' ').trim();
  return fullName || fallback;
};

const toFormSex = (sex = '') => {
  const value = String(sex).trim().toUpperCase();
  if (value === 'F') return 'Female';
  if (value === 'M') return 'Male';
  return sex || '';
};

const toMemberSex = (sex = '') => {
  const value = String(sex).trim().toLowerCase();
  if (value === 'female') return 'F';
  if (value === 'male') return 'M';
  if (value === 'f' || value === 'm') return value.toUpperCase();
  return sex || '-';
};

const statusClass = (status = '') => {
  const s = status.toLowerCase();
  if (s.includes('synced') || s.includes('up to date')) return 'verified';
  if (s.includes('verified')) return 'verified';
  if (s.includes('pending')) return 'pending';
  return 'unverified';
};

const statusLabel = (status = '') => {
  const value = String(status || '').trim();
  const normalized = value.toLowerCase();
  if (!value) return '-';
  if (normalized.includes('synced') || normalized.includes('up to date') || normalized.includes('verified')) {
    return 'Updated';
  }
  return value;
};

const getMemberProfile = (member = {}, record = {}) => {
  const relation = (member.relation || '-').trim();
  const isHead = relation.toLowerCase() === 'head';
  const fallbackCivil = relation.toLowerCase() === 'child' ? 'Single' : '-';

  return {
    name: member.name || '-',
    relation,
    age: member.age ?? '-',
    sex: member.sex || '-',
    civilStatus: member.civilStatus || (isHead ? (record.head?.civilStatus || '-') : fallbackCivil),
    contact: member.contact || (isHead ? (record.head?.contact || '-') : '-'),
    education: member.education || (isHead ? (record.education?.attainment || '-') : '-'),
    occupation: member.occupation || (isHead ? (record.employment?.occupation || '-') : '-'),
    address: member.address || (record.head?.address || '-'),
    healthNotes: member.healthNotes || '-'
  };
};

const toMemberFormData = (member = {}, record = {}) => {
  const profile = getMemberProfile(member, record);
  const existingFormData = (member.formData && typeof member.formData === 'object')
    ? { ...member.formData }
    : null;

  if (existingFormData) {
    const nameParts = splitName(profile.name === '-' ? '' : profile.name);
    existingFormData.first_name = existingFormData.first_name || nameParts.first || 'Member';
    existingFormData.middle_name = existingFormData.middle_name || nameParts.middle || '';
    existingFormData.last_name = existingFormData.last_name || nameParts.last || '';
    existingFormData.age = existingFormData.age || (profile.age === '-' ? '' : String(profile.age));
    existingFormData.sex = existingFormData.sex || toFormSex(profile.sex);
    existingFormData.civil_status = existingFormData.civil_status || (profile.civilStatus === '-' ? '' : profile.civilStatus);
    existingFormData.contact = existingFormData.contact || (profile.contact === '-' ? '' : profile.contact);
    existingFormData.address = existingFormData.address || (profile.address === '-' ? '' : profile.address);
    existingFormData.relation_to_head = existingFormData.relation_to_head || (profile.relation === '-' ? '' : profile.relation);
    existingFormData.zone = existingFormData.zone || record.head?.zone || '';
    existingFormData.barangay = existingFormData.barangay || record.head?.barangay || '';
    existingFormData.city = existingFormData.city || record.head?.city || '';
    existingFormData.province = existingFormData.province || record.head?.province || '';
    existingFormData.profile_photo_id = firstValidRegistrationPhotoId(
      existingFormData.profile_photo_id,
      member.profilePhotoId,
      member.profile_photo_id
    );
    return existingFormData;
  }

  const nameParts = splitName(profile.name === '-' ? '' : profile.name);

  return {
    first_name: nameParts.first || 'Member',
    middle_name: nameParts.middle || '',
    last_name: nameParts.last || '',
    extension_name: '',
    birthday: '',
    age: profile.age === '-' ? '' : String(profile.age),
    sex: toFormSex(profile.sex),
    civil_status: profile.civilStatus === '-' ? '' : profile.civilStatus,
    citizenship: record.head?.citizenship || 'Filipino',
    religion: '',
    height: '',
    weight: '',
    blood_type: '',
    pregnant: '',
    contact: profile.contact === '-' ? '' : profile.contact,
    address: profile.address === '-' ? '' : profile.address,
    zone: record.head?.zone || '',
    barangay: record.head?.barangay || '',
    city: record.head?.city || '',
    province: record.head?.province || '',
    education: profile.education === '-' ? '' : profile.education,
    degree: '',
    school_name: '',
    school_type: 'Private',
    dropout: 'No',
    osy: 'No',
    currently_studying: 'No',
    occupation: profile.occupation === '-' ? '' : profile.occupation,
    employment_status: record.employment?.status || 'Employed',
    work_type: record.employment?.workType || 'Private',
    monthly_income: '',
    four_ps: record.welfare?.fourPs || 'No',
    senior: record.welfare?.senior || 'No',
    pwd: record.welfare?.pwd || 'No',
    ip: record.welfare?.ip || 'No',
    solo_parent: record.welfare?.soloParent || 'No',
    voter: record.voter?.registered || 'No',
    precinct: record.voter?.precinct || '',
    sss: '',
    philhealth: '',
    gsis: '',
    tin: '',
    philid: '',
    driver_license: '',
    passport: '',
    num_members: record.household?.numMembers || record.members?.length || '',
    relation_to_head: profile.relation === '-' ? '' : profile.relation,
    num_children: record.household?.numChildren || '',
    partner_name: record.household?.partnerName || '',
    profile_photo_id: firstValidRegistrationPhotoId(member.profilePhotoId, member.profile_photo_id)
  };
};

const fromMemberFormData = (memberData = {}) => {
  const normalized = { ...memberData };
  normalized.profile_photo_id = normalizeRegistrationPhotoId(normalized.profile_photo_id);
  const fullName = [
    normalized.first_name,
    normalized.middle_name,
    normalized.last_name,
    normalized.extension_name
  ].filter(Boolean).join(' ').trim();

  return {
    name: fullName || '-',
    relation: normalized.relation_to_head || '-',
    age: normalized.age || '-',
    sex: toMemberSex(normalized.sex),
    civilStatus: normalized.civil_status || '-',
    contact: normalized.contact || '-',
    education: normalized.education || '-',
    occupation: normalized.occupation || '-',
    address: normalized.address || '-',
    profilePhotoId: normalized.profile_photo_id,
    formData: normalized
  };
};

const toTextOrEmpty = (value) => String(value ?? '').trim();

const REGISTRATION_PHOTO_UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const normalizeRegistrationPhotoId = (value) => {
  const candidate = toTextOrEmpty(value);
  return REGISTRATION_PHOTO_UUID_V4_PATTERN.test(candidate) ? candidate.toLowerCase() : '';
};

const firstValidRegistrationPhotoId = (...values) => {
  for (const value of values) {
    const normalized = normalizeRegistrationPhotoId(value);
    if (normalized) return normalized;
  }
  return '';
};

const registrationPhotoUrl = (photoId) => {
  const normalized = normalizeRegistrationPhotoId(photoId);
  return normalized ? `registration-photo.php?id=${encodeURIComponent(normalized)}` : '';
};

const memberProfilePhotoId = (member = {}) => firstValidRegistrationPhotoId(
  member.profilePhotoId,
  member.profile_photo_id,
  member.formData?.profile_photo_id
);

const setRegistrationPhotoFrame = (image, fallback, photoId, altText, previewable = false) => {
  if (!(image instanceof HTMLImageElement) || !(fallback instanceof HTMLElement)) return;

  const normalized = normalizeRegistrationPhotoId(photoId);
  image.onload = null;
  image.onerror = null;
  image.removeAttribute('src');
  image.hidden = true;
  fallback.hidden = false;
  delete image.dataset.photoId;
  image.alt = toTextOrEmpty(altText) || 'Profile photo';
  image.classList.remove('is-previewable');
  image.removeAttribute('role');
  image.removeAttribute('tabindex');
  image.removeAttribute('title');
  image.removeAttribute('aria-label');
  image.removeAttribute('aria-haspopup');

  if (!normalized) return;

  image.dataset.photoId = normalized;
  image.onload = () => {
    if (image.dataset.photoId !== normalized) return;
    image.hidden = false;
    fallback.hidden = true;
    if (previewable) {
      image.classList.add('is-previewable');
      image.setAttribute('role', 'button');
      image.tabIndex = 0;
      image.title = 'View full-size photo';
      image.setAttribute('aria-label', `View ${image.alt}`);
      image.setAttribute('aria-haspopup', 'dialog');
    }
  };
  image.onerror = () => {
    if (image.dataset.photoId !== normalized) return;
    image.hidden = true;
    fallback.hidden = false;
    image.removeAttribute('src');
  };
  image.src = registrationPhotoUrl(normalized);
};

const openProfilePhotoPreview = (image) => {
  if (
    !(image instanceof HTMLImageElement)
    || image.hidden
    || !image.classList.contains('is-previewable')
    || !profilePhotoModal
    || !(profilePhotoPreview instanceof HTMLImageElement)
    || photoPreviewTransitioning
    || profilePhotoModalEl?.classList.contains('show')
  ) return;

  const photoSource = image.currentSrc || image.src;
  if (!photoSource) return;

  photoPreviewTransitioning = true;
  photoPreviewTrigger = image;
  profilePhotoPreview.src = photoSource;
  profilePhotoPreview.alt = image.alt || 'Profile photo';
  if (profilePhotoModalLabel) {
    const personName = String(image.alt || '').replace(/\s+profile photo$/i, '').trim();
    profilePhotoModalLabel.textContent = personName || 'Profile Photo';
  }
  if (profilePhotoModalMeta) {
    profilePhotoModalMeta.textContent = image.id === 'hvHeadPhoto'
      ? 'Household Head'
      : 'Household Member';
  }

  const sourceModalEl = image.closest('.modal.show');
  if (sourceModalEl instanceof HTMLElement && sourceModalEl !== profilePhotoModalEl) {
    const sourceModal = bootstrap.Modal.getOrCreateInstance(sourceModalEl);
    photoPreviewSourceModal = sourceModal;
    photoPreviewSourceModalEl = sourceModalEl;
    sourceModalEl.addEventListener('hidden.bs.modal', () => profilePhotoModal.show(), { once: true });
    sourceModal.hide();
    return;
  }

  photoPreviewSourceModal = null;
  photoPreviewSourceModalEl = null;
  profilePhotoModal.show();
};

document.addEventListener('click', (event) => {
  const image = event.target instanceof Element
    ? event.target.closest('#hvHeadPhoto.is-previewable, #mdProfilePhoto.is-previewable')
    : null;
  if (image instanceof HTMLImageElement) {
    openProfilePhotoPreview(image);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const image = event.target instanceof Element
    ? event.target.closest('#hvHeadPhoto.is-previewable, #mdProfilePhoto.is-previewable')
    : null;
  if (!(image instanceof HTMLImageElement)) return;
  event.preventDefault();
  openProfilePhotoPreview(image);
});

profilePhotoModalEl?.addEventListener('shown.bs.modal', () => {
  photoPreviewTransitioning = false;
});

profilePhotoModalEl?.addEventListener('hidden.bs.modal', () => {
  if (profilePhotoPreview instanceof HTMLImageElement) {
    profilePhotoPreview.removeAttribute('src');
    profilePhotoPreview.alt = '';
  }

  const sourceModal = photoPreviewSourceModal;
  const sourceModalEl = photoPreviewSourceModalEl;
  const trigger = photoPreviewTrigger;
  photoPreviewSourceModal = null;
  photoPreviewSourceModalEl = null;
  photoPreviewTrigger = null;

  if (sourceModal && sourceModalEl) {
    photoPreviewTransitioning = true;
    sourceModalEl.addEventListener('shown.bs.modal', () => {
      photoPreviewTransitioning = false;
      if (trigger?.isConnected) trigger.focus();
    }, { once: true });
    sourceModal.show();
    return;
  }

  photoPreviewTransitioning = false;
  if (trigger?.isConnected) trigger.focus();
});

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

const toListFromValue = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => toTextOrEmpty(item)).filter(Boolean);
  }
  const text = toTextOrEmpty(value);
  if (!text) return [];
  if (text.includes(',')) {
    return text.split(',').map((item) => item.trim()).filter(Boolean);
  }
  return [text];
};

const withUnit = (value, unit) => {
  const text = toTextOrEmpty(value);
  if (!text) return '';
  if (text.toLowerCase().includes(String(unit).toLowerCase())) return text;
  return `${text} ${unit}`;
};

const formatServerDate = (value) => {
  const text = toTextOrEmpty(value);
  if (!text) return '-';
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return text;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric'
  });
};

const mapMemberFormToViewRow = (memberData = {}, fallbackRelation = 'Member') => {
  const formData = memberData && typeof memberData === 'object' ? { ...memberData } : {};
  const relation = toTextOrEmpty(formData.relation_to_head) || fallbackRelation;
  const fullName = buildFullName(formData, '-');
  const residentId = toTextOrEmpty(formData.resident_id || formData.resident_code);

  return {
    name: fullName,
    relation,
    age: toTextOrEmpty(formData.age) || '-',
    sex: toMemberSex(formData.sex || ''),
    civilStatus: toTextOrEmpty(formData.civil_status) || '-',
    contact: toTextOrEmpty(formData.contact) || '-',
    education: toTextOrEmpty(formData.education) || '-',
    occupation: toTextOrEmpty(formData.occupation) || '-',
    address: toTextOrEmpty(formData.address) || '-',
    resident_id: residentId,
    resident_code: residentId,
    profilePhotoId: normalizeRegistrationPhotoId(formData.profile_photo_id),
    formData
  };
};

const mapApiHouseholdToViewRecord = (payload) => {
  const apiData = payload?.data;
  if (!apiData || typeof apiData !== 'object') return null;

  const record = (apiData.record && typeof apiData.record === 'object') ? apiData.record : {};
  const head = (record.head && typeof record.head === 'object') ? record.head : {};
  const rawMembers = Array.isArray(record.members)
    ? record.members.filter((member) => member && typeof member === 'object')
    : [];
  const rawRemovedMembers = Array.isArray(record.removed_members)
    ? record.removed_members.filter((item) => item && typeof item === 'object')
    : [];

  const householdId = toTextOrEmpty(apiData.household_id || record.household_id);
  if (!householdId) return null;

  const headName = toTextOrEmpty(apiData.head_name || record.head_name) || buildFullName(head, 'Unnamed household head');
  const headMember = mapMemberFormToViewRow({
    ...head,
    relation_to_head: toTextOrEmpty(head.relation_to_head) || 'Head'
  }, 'Head');
  if (headMember.name === '-') {
    headMember.name = headName;
  }
  headMember.relation = 'Head';

  const memberRows = rawMembers.map((member) => mapMemberFormToViewRow(member, 'Member'));
  const allMembers = [headMember, ...memberRows];
  const memberCountRaw = Number(apiData.member_count ?? record.member_count ?? head.num_members ?? allMembers.length);
  const memberCount = Number.isFinite(memberCountRaw) && memberCountRaw > 0 ? memberCountRaw : allMembers.length;

  return {
    id: householdId,
    householdPhotoId: normalizeRegistrationPhotoId(record.household_photo_id),
    status: toTextOrEmpty(payload?._offlineStatus) || 'Synced',
    updated: formatServerDate(apiData.updated_at || record.updated_at || apiData.created_at),
    head: {
      name: headName,
      profilePhotoId: normalizeRegistrationPhotoId(head.profile_photo_id),
      age: head.age,
      sex: head.sex,
      civilStatus: head.civil_status,
      birthday: head.birthday,
      citizenship: head.citizenship,
      religion: head.religion,
      blood: head.blood_type,
      height: withUnit(head.height, 'cm'),
      weight: withUnit(head.weight, 'kg'),
      pregnant: head.pregnant,
      contact: head.contact,
      address: head.address,
      zone: head.zone || apiData.zone || record.zone,
      barangay: head.barangay,
      city: head.city,
      province: head.province
    },
    education: {
      attainment: head.education,
      degree: head.degree,
      school: head.school_name,
      schoolType: head.school_type,
      dropout: head.dropout,
      osy: head.osy,
      studying: head.currently_studying
    },
    employment: {
      occupation: head.occupation,
      status: head.employment_status,
      workType: head.work_type,
      income: head.monthly_income
    },
    welfare: {
      fourPs: head.four_ps,
      senior: head.senior,
      pwd: head.pwd,
      ip: head.ip,
      soloParent: head.solo_parent || 'No'
    },
    voter: {
      registered: head.voter,
      precinct: head.precinct
    },
    ids: {
      sss: head.sss,
      philhealth: head.philhealth,
      gsis: head.gsis,
      tin: head.tin,
      philid: head.philid,
      driver: head.driver_license,
      passport: head.passport
    },
    household: {
      numMembers: memberCount,
      relationToHead: toTextOrEmpty(head.relation_to_head) || 'Head',
      numChildren: head.num_children,
      partnerName: head.partner_name
    },
    housing: {
      ownership: head.ownership,
      houseType: head.house_type,
      toilet: head.toilet,
      rooms: head.num_rooms,
      electricity: head.electricity,
      water: head.water,
      internet: head.internet
    },
    members: allMembers,
    removedMembers: rawRemovedMembers
  };
};

const readOfflineArray = (key) => {
  try {
    const parsed = JSON.parse(storage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
};

const isCurrentUserOfflineRecord = (record) => (
  Boolean(currentUserId)
  && String(record?.[LOCAL_OWNER_FIELD] || '').trim() === currentUserId
);

const cacheHouseholdPayload = async (payload) => {
  const apiData = payload?.data;
  const record = apiData?.record;
  const householdId = toTextOrEmpty(apiData?.household_id || record?.household_id);
  if (!currentUserId || !householdId || !record || typeof record !== 'object') return;

  const hasPendingVersion = readOfflineArray(REGISTRATION_SYNC_QUEUE_KEY).some((item) => (
    isCurrentUserOfflineRecord(item)
    && toTextOrEmpty(item?.household_id) === householdId
  ));
  if (hasPendingVersion) return;

  const records = readOfflineArray(REGISTRATION_RECORDS_KEY);
  const nextRecord = {
    ...record,
    household_id: householdId,
    record_year: Number(apiData?.record_year || record.record_year || 0),
    head_name: toTextOrEmpty(apiData?.head_name || record.head_name),
    zone: toTextOrEmpty(apiData?.zone || record.zone || record?.head?.zone),
    member_count: Number(apiData?.member_count || record.member_count || 0),
    source: toTextOrEmpty(apiData?.source || record.source || 'registration-module'),
    row_version: Number(apiData?.row_version || record.row_version || 0),
    base_version: Number(apiData?.row_version || record.base_version || record.row_version || 0),
    created_at: toTextOrEmpty(apiData?.created_at || record.created_at),
    updated_at: toTextOrEmpty(apiData?.updated_at || record.updated_at),
    base_updated_at: toTextOrEmpty(apiData?.updated_at),
    [LOCAL_OWNER_FIELD]: currentUserId
  };
  const filtered = records.filter((item) => !(
    isCurrentUserOfflineRecord(item)
    && toTextOrEmpty(item?.household_id) === householdId
  ));
  await storage.setItem(REGISTRATION_RECORDS_KEY, JSON.stringify([nextRecord, ...filtered]));
};

const getCachedHouseholdPayload = (householdIds, { pendingOnly = false } = {}) => {
  const ids = new Set((Array.isArray(householdIds) ? householdIds : [householdIds])
    .map((value) => toTextOrEmpty(value))
    .filter(Boolean));
  if (!ids.size) return null;

  const sources = [
    { records: readOfflineArray(REGISTRATION_SYNC_QUEUE_KEY), status: 'Pending Sync' },
    ...(!pendingOnly
      ? [{ records: readOfflineArray(REGISTRATION_RECORDS_KEY), status: 'Offline Cached' }]
      : [])
  ];
  for (const source of sources) {
    const record = source.records.find((item) => (
      isCurrentUserOfflineRecord(item)
      && ids.has(toTextOrEmpty(item?.household_id))
    ));
    if (!record) continue;
    return {
      _offlineStatus: source.status,
      data: {
        household_id: toTextOrEmpty(record.household_id),
        record_year: Number(record.record_year || 0),
        head_name: toTextOrEmpty(record.head_name),
        zone: toTextOrEmpty(record.zone || record?.head?.zone),
        member_count: Number(record.member_count || (Array.isArray(record.members) ? record.members.length + 1 : 0)),
        source: toTextOrEmpty(record.source || 'registration-module'),
        created_at: toTextOrEmpty(record.created_at),
        updated_at: toTextOrEmpty(record.updated_at || record.created_at),
        record
      }
    };
  }
  return null;
};

const fetchHouseholdFromServer = async (householdId) => {
  const candidate = toTextOrEmpty(householdId);
  if (!candidate) return null;

  const params = new URLSearchParams({
    action: 'get_household',
    household_id: candidate
  });
  const response = await fetch(`${HOUSEHOLD_API_ENDPOINT}?${params.toString()}`, {
    method: 'GET',
    credentials: 'same-origin',
    cache: 'no-store'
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
      : `Failed to load household (${response.status}).`;
    const error = new Error(message);
    error.status = Number(response.status || 0);
    throw error;
  }

  await cacheHouseholdPayload(payload);
  return mapApiHouseholdToViewRecord(payload);
};

const deleteHouseholdFromServer = async (householdId) => {
  const candidate = toTextOrEmpty(householdId);
  if (!candidate) {
    throw new Error('Household ID is required.');
  }

  const response = await fetch(HOUSEHOLD_API_ENDPOINT, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {})
    },
    body: JSON.stringify({
      action: 'delete_household',
      household_id: candidate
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
      : `Failed to delete household (${response.status}).`;
    throw new Error(message);
  }

  return payload;
};

const removeHouseholdFromRegistrationCache = async (householdId) => {
  const targetId = toTextOrEmpty(householdId);
  if (!targetId || !currentUserId) return;

  const shouldRemoveOwnedRecord = (item) => (
    String(item?.[LOCAL_OWNER_FIELD] || '').trim() === currentUserId
    && String(item?.household_id || '').trim() === targetId
  );

  try {
    const records = JSON.parse(storage.getItem(REGISTRATION_RECORDS_KEY) || '[]');
    if (Array.isArray(records)) {
      const filtered = records.filter((item) => !shouldRemoveOwnedRecord(item));
      await storage.setItem(REGISTRATION_RECORDS_KEY, JSON.stringify(filtered));
    }
  } catch (error) {
    // Ignore cache cleanup issues.
  }

  try {
    const queue = JSON.parse(storage.getItem(REGISTRATION_SYNC_QUEUE_KEY) || '[]');
    if (Array.isArray(queue)) {
      const filtered = queue.filter((item) => !shouldRemoveOwnedRecord(item));
      await storage.setItem(REGISTRATION_SYNC_QUEUE_KEY, JSON.stringify(filtered));
    }
  } catch (error) {
    // Ignore cache cleanup issues.
  }
};

const loadHouseholdRecordFromApi = async (requestedId) => {
  const primaryId = toTextOrEmpty(requestedId);
  if (!primaryId) return null;

  const normalizedId = normalizeHouseholdId(primaryId);
  const idsToTry = normalizedId && normalizedId !== primaryId
    ? [primaryId, normalizedId]
    : [primaryId];

  const pendingPayload = getCachedHouseholdPayload(idsToTry, { pendingOnly: true });
  if (pendingPayload) {
    return mapApiHouseholdToViewRecord(pendingPayload);
  }

  let authoritativeFailure = false;
  let transientFailure = false;
  for (const householdId of idsToTry) {
    try {
      const mapped = await fetchHouseholdFromServer(householdId);
      if (mapped && mapped.id) {
        return mapped;
      }
    } catch (error) {
      const status = Number(error?.status || 0);
      if ([401, 403, 404].includes(status)) {
        authoritativeFailure = true;
      } else {
        transientFailure = true;
      }
    }
  }

  if (authoritativeFailure && !transientFailure) {
    return null;
  }

  const cachedPayload = getCachedHouseholdPayload(idsToTry);
  return cachedPayload ? mapApiHouseholdToViewRecord(cachedPayload) : null;
};

const isHeadMemberRow = (member, headName = '') => {
  const relation = toTextOrEmpty(member?.relation).toLowerCase();
  if (relation === 'head') return true;
  const memberName = toTextOrEmpty(member?.name).toLowerCase();
  return !!(headName && memberName && memberName === headName);
};

const buildRegistrationHeadDraft = (record) => {
  const members = Array.isArray(record?.members) ? record.members : [];
  const headName = toTextOrEmpty(record?.head?.name).toLowerCase();
  const headMember = members.find((member) => isHeadMemberRow(member, headName)) || members[0] || null;
  if (headMember) {
    return toMemberFormData(headMember, record);
  }
  return {
    ...(record?.head && typeof record.head === 'object' ? record.head : {}),
    first_name: '',
    last_name: ''
  };
};

const buildRegistrationMemberDrafts = (record) => {
  const members = Array.isArray(record?.members) ? record.members : [];
  const headName = toTextOrEmpty(record?.head?.name).toLowerCase();
  return members
    .filter((member) => !isHeadMemberRow(member, headName))
    .map((member) => toMemberFormData(member, record));
};

const seedRegistrationEditDraft = async (record) => {
  if (!record) return;

  const headDraft = buildRegistrationHeadDraft(record);
  const memberDrafts = buildRegistrationMemberDrafts(record);
  const removedMembers = Array.isArray(record.removedMembers) ? record.removedMembers : [];

  await storage.setItem(REGISTRATION_HEAD_KEY, JSON.stringify(headDraft));
  await storage.setItem(REGISTRATION_MEMBERS_KEY, JSON.stringify(memberDrafts));
  await storage.setItem(REGISTRATION_REMOVED_MEMBERS_KEY, JSON.stringify(removedMembers));
  const householdPhotoId = firstValidRegistrationPhotoId(
    record.householdPhotoId,
    record.household_photo_id
  );
  const headPhotoId = firstValidRegistrationPhotoId(
    record.head?.profilePhotoId,
    record.head?.profile_photo_id,
    headDraft.profile_photo_id
  );
  if (householdPhotoId) {
    await storage.setItem(REGISTRATION_HOUSEHOLD_PHOTO_KEY, householdPhotoId);
  } else {
    await storage.removeItem(REGISTRATION_HOUSEHOLD_PHOTO_KEY);
  }
  if (headPhotoId) {
    await storage.setItem(REGISTRATION_HEAD_PHOTO_KEY, headPhotoId);
  } else {
    await storage.removeItem(REGISTRATION_HEAD_PHOTO_KEY);
  }
  await storage.removeItem(REGISTRATION_MEMBER_EDIT_KEY);
  if (typeof storage.flush === 'function') {
    await storage.flush();
  }
};

const applyPendingMemberEditResult = async (record, householdId) => {
  if (!record || !Array.isArray(record.members)) {
    return;
  }

  const rawResult = storage.getItem(HV_RESULT_KEY);
  if (!rawResult) return;

  let result = null;
  try {
    result = JSON.parse(rawResult);
  } catch (error) {
    await storage.removeItem(HV_RESULT_KEY);
    return;
  }

  const normalizedTargetId = normalizeHouseholdId(householdId);
  const normalizedResultId = normalizeHouseholdId(result?.householdId);
  if (!result || normalizedResultId !== normalizedTargetId) return;

  const memberIndex = Number(result.memberIndex);
  if (Number.isNaN(memberIndex) || memberIndex < 0 || memberIndex >= record.members.length) {
    await storage.removeItem(HV_RESULT_KEY);
    return;
  }

  const updatedMember = fromMemberFormData(result.memberData || {});
  record.members[memberIndex] = {
    ...record.members[memberIndex],
    ...updatedMember
  };

  if (record.household) {
    record.household.numMembers = record.members.length;
  }

  const updatedRelation = (updatedMember.relation || '').toLowerCase();
  if (updatedRelation === 'head' && record.head) {
    if (updatedMember.name && updatedMember.name !== '-') record.head.name = updatedMember.name;
    if (updatedMember.age && updatedMember.age !== '-') record.head.age = String(updatedMember.age);
    if (updatedMember.sex && updatedMember.sex !== '-') record.head.sex = toFormSex(updatedMember.sex);
    if (updatedMember.civilStatus && updatedMember.civilStatus !== '-') record.head.civilStatus = updatedMember.civilStatus;
    if (updatedMember.contact && updatedMember.contact !== '-') record.head.contact = updatedMember.contact;
    if (updatedMember.address && updatedMember.address !== '-') record.head.address = updatedMember.address;
    if (updatedMember.education && updatedMember.education !== '-' && record.education) record.education.attainment = updatedMember.education;
    if (updatedMember.occupation && updatedMember.occupation !== '-' && record.employment) record.employment.occupation = updatedMember.occupation;
    record.head.profilePhotoId = memberProfilePhotoId(updatedMember);
  }

  await storage.removeItem(HV_RESULT_KEY);
  await storage.removeItem(HV_TEMP_MEMBERS_KEY);
  await storage.removeItem(HV_TEMP_EDIT_KEY);
  await storage.removeItem(HV_CONTEXT_KEY);
};

const renderMembersTable = (members) => {
  const tbody = document.getElementById('hvMembersTable');
  const label = document.getElementById('hvMembersLabel');
  const headName = String(currentRecord?.head?.name || '').trim().toLowerCase();
  const visibleMembers = (Array.isArray(members) ? members : [])
    .map((member, originalIndex) => ({ member, originalIndex }))
    .filter(({ member }) => {
      const relation = String(member?.relation || '').trim().toLowerCase();
      if (relation === 'head') return false;
      if (relation) return true;

      const memberName = String(member?.name || '').trim().toLowerCase();
      return !(headName && memberName && memberName === headName);
    });

  const tabBadge = document.getElementById('hvMembersTabBadge');
  if (!tbody) return;
  if (!visibleMembers.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-muted text-center">No members listed.</td></tr>';
    if (label) label.textContent = '0 members';
    if (tabBadge) tabBadge.textContent = '0';
    return;
  }

  tbody.innerHTML = visibleMembers
    .map(({ member: m, originalIndex }, idx) => {
      const name = toTextOrEmpty(m.name) || '-';
      const photoId = memberProfilePhotoId(m);
      const relation = toTextOrEmpty(m.relation) || '-';
      const age = toTextOrEmpty(m.age) || '-';
      const rawSex = toTextOrEmpty(m.sex) || '-';
      const normalizedSex = rawSex.toLowerCase();
      const sexLabel = normalizedSex === 'm' || normalizedSex === 'male'
        ? 'Male'
        : normalizedSex === 'f' || normalizedSex === 'female'
          ? 'Female'
          : rawSex;
      const ageLabel = age === '-' ? 'Age -' : `${age} yrs`;
      return `
        <tr class="hv-member-row">
          <td class="hv-member-index-cell">${idx + 1}</td>
          <td class="hv-member-identity-cell">
            <div class="hv-member-name-cell">
              <span class="hv-member-avatar" data-photo-id="${escapeHtml(photoId)}">
                <img class="hv-photo-image" alt="" hidden>
                <span class="hv-photo-fallback" role="img" aria-label="No profile photo">
                  <i class="bi bi-person-fill" aria-hidden="true"></i>
                </span>
              </span>
              <span class="hv-member-identity-copy">
                <span class="hv-member-name">${escapeHtml(name)}</span>
                <span class="hv-member-mobile-meta">
                  <span>${escapeHtml(relation)}</span>
                  <span class="hv-member-meta-divider" aria-hidden="true">&middot;</span>
                  <span>${escapeHtml(ageLabel)}</span>
                  <span class="hv-member-meta-divider" aria-hidden="true">&middot;</span>
                  <span>${escapeHtml(sexLabel)}</span>
                </span>
              </span>
            </div>
          </td>
          <td class="hv-member-relation-cell">${escapeHtml(relation)}</td>
          <td class="hv-member-age-cell">${escapeHtml(age)}</td>
          <td class="hv-member-sex-cell">${escapeHtml(rawSex)}</td>
          <td class="member-action-cell">
            <div class="member-action-wrap">
              <button type="button" class="member-btn member-view-btn" data-member-index="${originalIndex}" aria-label="View details for ${escapeHtml(name)}">
                <i class="bi bi-eye hv-member-action-icon-wide" aria-hidden="true"></i>
                <span class="hv-member-action-label">View Details</span>
                <i class="bi bi-chevron-right hv-member-action-icon-mobile" aria-hidden="true"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

  tbody.querySelectorAll('.hv-member-avatar').forEach((avatar) => {
    const image = avatar.querySelector('.hv-photo-image');
    const fallback = avatar.querySelector('.hv-photo-fallback');
    const name = avatar.closest('.hv-member-name-cell')?.querySelector('.hv-member-name')?.textContent || 'Household member';
    setRegistrationPhotoFrame(image, fallback, avatar.dataset.photoId, `${name} profile photo`);
  });

  if (label) {
    label.textContent = `${visibleMembers.length} ${visibleMembers.length === 1 ? 'member' : 'members'}`;
  }
  if (tabBadge) {
    tabBadge.textContent = String(visibleMembers.length);
  }
};

const formatRemovedActorRole = (roleValue = '') => {
  const role = toTextOrEmpty(roleValue).toLowerCase();
  if (role === 'staff') return 'Registration Staff';
  if (role === 'secretary' || role === 'admin') return 'Secretary / Admin';
  if (role === 'captain') return 'Barangay Captain';
  return roleValue || 'Staff';
};

const getRemovalReasonBadgeClass = (reasonValue = '') => {
  const lower = toTextOrEmpty(reasonValue).toLowerCase();
  if (lower.includes('deceased') || lower.includes('namatay')) {
    return 'bg-danger-subtle text-danger';
  }
  if (lower.includes('married') || lower.includes('nag-asawa') || lower.includes('bumukod')) {
    return 'bg-primary-subtle text-primary';
  }
  if (lower.includes('moved') || lower.includes('relocated') || lower.includes('lumipat')) {
    return 'bg-warning-subtle text-dark';
  }
  return 'bg-secondary-subtle text-secondary';
};

const renderRemovedMembersTable = (removedMembers = []) => {
  const card = document.getElementById('hv-card-removed-members');
  const tbody = document.getElementById('hvRemovedMembersTable');
  const label = document.getElementById('hvRemovedMembersLabel');
  const list = Array.isArray(removedMembers)
    ? removedMembers.filter((item) => item && typeof item === 'object')
    : [];

  if (!card || !tbody) return;
  if (!list.length) {
    card.hidden = true;
    tbody.innerHTML = '<tr><td colspan="7" class="text-muted text-center">No removed members recorded for this year.</td></tr>';
    if (label) label.textContent = '0 removed';
    return;
  }

  card.hidden = false;
  if (label) {
    label.textContent = `${list.length} ${list.length === 1 ? 'former member' : 'former members'}`;
  }

  tbody.innerHTML = list.map((item, idx) => {
    const name = toTextOrEmpty(item.full_name) || 'Member';
    const relation = toTextOrEmpty(item.relation_to_head) || 'Member';
    const age = toTextOrEmpty(item.age) || '-';
    const sex = toMemberSex(item.sex || '');
    const ageSex = `${age === '-' ? '-' : `${age} yrs`} / ${sex}`;
    const reason = toTextOrEmpty(item.reason) || 'Unspecified';
    const notes = toTextOrEmpty(item.notes);
    const badgeClass = getRemovalReasonBadgeClass(reason);
    const actorName = toTextOrEmpty(item.removed_by_name || item.removed_by_username) || 'System User';
    const actorRole = formatRemovedActorRole(item.removed_by_role);
    const removedAt = formatServerDate(item.removed_at);

    return `
      <tr>
        <td>${idx + 1}</td>
        <td class="fw-semibold">${escapeHtml(name)}</td>
        <td>${escapeHtml(relation)}</td>
        <td>${escapeHtml(ageSex)}</td>
        <td>
          <span class="badge ${badgeClass}">${escapeHtml(reason)}</span>
          ${notes ? `<div class="small text-muted mt-1">${escapeHtml(notes)}</div>` : ''}
        </td>
        <td>
          <div>${escapeHtml(actorName)}</div>
          <div class="small text-muted">${escapeHtml(actorRole)}</div>
        </td>
        <td class="text-muted small">${escapeHtml(removedAt)}</td>
      </tr>
    `;
  }).join('');
};

const hydratePage = (record) => {
  currentRecord = record;

  const head = record.head || {};
  const education = record.education || {};
  const employment = record.employment || {};
  const welfare = record.welfare || {};
  const voter = record.voter || {};
  const ids = record.ids || {};
  const hh = record.household || {};
  const housing = record.housing || {};
  const health = record.health || {};
  const members = record.members || [];
  const removedMembers = record.removedMembers || [];

  setRegistrationPhotoFrame(
    document.getElementById('hvHeadPhoto'),
    document.getElementById('hvHeadPhotoFallback'),
    firstValidRegistrationPhotoId(head.profilePhotoId, head.profile_photo_id),
    `${toTextOrEmpty(head.name) || 'Household head'} profile photo`,
    true
  );

  setText('hvId', currentDisplayHouseholdId || record.id);
  const statusEl = document.getElementById('hvStatus');
  if (statusEl) {
    statusEl.textContent = statusLabel(record.status);
    statusEl.className = `badge status ${statusClass(record.status)}`;
  }
  setText('hvUpdated', replaceFirstYearToken(record.updated, currentDisplayYear));
  setText('hvMembersCount', members.length || hh.numMembers || '-');

  setText('hvHeadName', head.name);
  setText('hvHeadAge', head.age);
  setText('hvHeadSex', head.sex);
  setText('hvHeadCivil', head.civilStatus);
  setText('hvHeadRelationship', hh.relationToHead || 'Head');
  setText('hvHeadBirthday', head.birthday);
  setText('hvHeadAgeInPersonal', head.age);
  setText('hvHeadCitizenship', head.citizenship);
  setText('hvHeadReligion', head.religion);
  setText('hvHeadBlood', head.blood);
  setText('hvHeadHeight', head.height);
  setText('hvHeadWeight', head.weight);
  setText('hvHeadPregnant', head.pregnant);

  setText('hvHeadContact', head.contact);
  setText('hvHeadAddress', head.address);
  setText('hvHeadZone', head.zone);
  setText('hvPrimaryOccupation', employment.occupation);
  setText('hvPrimaryChildren', hh.numChildren);
  setText('hvPrimaryOwnership', housing.ownership);
  setText('hvPrimaryHouseType', housing.houseType);

  setText('hvHeadEducation', education.attainment);
  setText('hvHeadDegree', education.degree);
  setText('hvHeadSchool', education.school);
  setText('hvHeadSchoolType', education.schoolType);
  setText('hvHeadDropout', education.dropout);
  setText('hvHeadOSY', education.osy);
  setText('hvHeadCurrentlyStudying', education.studying);

  setText('hvHeadOccupation', employment.occupation);
  setText('hvHeadEmploymentStatus', employment.status);
  setText('hvHeadWorkType', employment.workType);
  setText('hvHeadIncome', employment.income);

  setText('hvHead4ps', welfare.fourPs);
  setText('hvHeadSenior', welfare.senior);
  setText('hvHeadPWD', welfare.pwd);
  setText('hvHeadIP', welfare.ip);
  setText('hvHeadSoloParent', welfare.soloParent);

  setText('hvHeadVoter', voter.registered);
  setText('hvHeadPrecinct', voter.precinct);
  setText('hvHeadSSS', ids.sss);
  setText('hvHeadPhilhealth', ids.philhealth);
  setText('hvHeadGSIS', ids.gsis);
  setText('hvHeadTIN', ids.tin);
  setText('hvHeadPhilID', ids.philid);
  setText('hvHeadDriver', ids.driver);
  setText('hvHeadPassport', ids.passport);

  setText('hvHouseNumMembers', hh.numMembers);
  setText('hvHouseRelationToHead', hh.relationToHead);
  setText('hvHouseNumChildren', hh.numChildren);
  setText('hvHousePartnerName', hh.partnerName);

  setText('hvHouseOwnership', housing.ownership);
  setText('hvHouseType', housing.houseType);
  setText('hvHouseToilet', housing.toilet);
  setText('hvHouseRooms', housing.rooms);
  setText('hvHouseElectricity', housing.electricity);
  setText('hvHouseWater', housing.water);
  setText('hvHouseInternet', housing.internet);

  renderMembersTable(members);
  renderRemovedMembersTable(removedMembers);
};

const openMemberDetails = (memberIndex) => {
  if (!currentRecord || !currentRecord.members || !currentRecord.members[memberIndex]) return;
  activeMemberIndex = memberIndex;

  const member = currentRecord.members[memberIndex];
  const memberData = toMemberFormData(member, currentRecord);
  const relation = memberData.relation_to_head || member.relation || '-';
  const fullName = buildFullName(memberData, member.name || '-');
  const residentId = toTextOrEmpty(memberData.resident_id || memberData.resident_code || member.resident_id || member.resident_code) || '-';
  const householdId = toTextOrEmpty(currentDisplayHouseholdId || currentRecord.id || memberData.household_id || memberData.household_code) || '-';

  setRegistrationPhotoFrame(
    document.getElementById('mdProfilePhoto'),
    document.getElementById('mdProfilePhotoFallback'),
    firstValidRegistrationPhotoId(memberData.profile_photo_id, memberProfilePhotoId(member)),
    `${fullName === '-' ? 'Household member' : fullName} profile photo`,
    true
  );

  setText('mdHeaderName', fullName === '-' ? 'Member Details' : fullName);
  setText('mdBadgeRelation', relation);
  setText('mdBadgeResidentId', residentId !== '-' ? `ID: ${residentId}` : 'ID: -');
  setText('mdBadgeHouseholdId', householdId !== '-' ? `Household: ${householdId}` : 'Household: -');
  setText('mdName', fullName);
  setText('mdRelation', `Relation: ${relation} | Resident ID: ${residentId} | Household: ${householdId}`);
  setText('mdRelationToHeadValue', relation);
  setText('mdBirthday', memberData.birthday);
  setText('mdAge', memberData.age);
  setText('mdSex', memberData.sex || member.sex);
  setText('mdCivilStatus', memberData.civil_status);
  setText('mdCitizenship', memberData.citizenship);
  setText('mdReligion', memberData.religion);
  setText('mdBloodType', memberData.blood_type);
  setText('mdPregnant', memberData.pregnant);
  setText('mdHeight', memberData.height);
  setText('mdWeight', memberData.weight);

  setText('mdContact', memberData.contact);
  setText('mdZone', memberData.zone);
  setText('mdBarangay', memberData.barangay);
  setText('mdCity', memberData.city);
  setText('mdProvince', memberData.province);
  setText('mdAddress', memberData.address);

  setText('mdEducation', memberData.education);
  setText('mdDegree', memberData.degree);
  setText('mdSchoolName', memberData.school_name);
  setText('mdSchoolType', memberData.school_type);
  setText('mdDropout', memberData.dropout);
  setText('mdOSY', memberData.osy);
  setText('mdCurrentlyStudying', memberData.currently_studying);
  setText('mdOccupation', memberData.occupation);
  setText('mdEmploymentStatus', memberData.employment_status);
  setText('mdWorkType', memberData.work_type);
  setText('mdMonthlyIncome', memberData.monthly_income);

  setText('md4ps', memberData.four_ps);
  setText('mdSenior', memberData.senior);
  setText('mdPWD', memberData.pwd);
  setText('mdIP', memberData.ip);
  setText('mdSoloParent', memberData.solo_parent);
  setText('mdVoter', memberData.voter);
  setText('mdPrecinct', memberData.precinct);
  setText('mdSSS', memberData.sss);
  setText('mdPhilhealth', memberData.philhealth);
  setText('mdGSIS', memberData.gsis);
  setText('mdTIN', memberData.tin);
  setText('mdPhilID', memberData.philid);
  setText('mdDriverLicense', memberData.driver_license);
  setText('mdPassport', memberData.passport);

  setText('mdNumMembers', memberData.num_members);
  setText('mdRelationToHead', memberData.relation_to_head || relation);
  setText('mdNumChildren', memberData.num_children);
  setText('mdPartnerName', memberData.partner_name);

  const firstMemberTabBtn = document.getElementById('memberDetailsBasicTab');
  if (firstMemberTabBtn && window.bootstrap?.Tab) {
    window.bootstrap.Tab.getOrCreateInstance(firstMemberTabBtn).show();
  }
  const memberModalBody = memberDetailsModalEl?.querySelector('.member-details-body');
  if (memberModalBody) memberModalBody.scrollTop = 0;

  memberDetailsModal?.show();
};

const openMemberEdit = async (memberIndex) => {
  if (!canEdit || !currentRecord || !currentRecord.members || !currentRecord.members[memberIndex]) return;

  const tempMembers = currentRecord.members.map((member) => toMemberFormData(member, currentRecord));
  const context = {
    householdId: currentDisplayHouseholdId || currentRecord.id,
    role: resolvedRole
  };

  await storage.setItem(HV_TEMP_MEMBERS_KEY, JSON.stringify(tempMembers));
  await storage.setItem(HV_TEMP_EDIT_KEY, String(memberIndex));
  await storage.setItem(HV_CONTEXT_KEY, JSON.stringify(context));
  if (typeof storage.flush === 'function') {
    await storage.flush();
  }

  memberDetailsModal?.hide();

  const params = new URLSearchParams();
  params.set('mode', 'household-view');
  params.set('hid', currentDisplayHouseholdId || currentRecord.id);
  if (resolvedRole) params.set('role', resolvedRole);
  window.location.href = `member.php?${params.toString()}`;
};

const deleteMemberFromServer = async ({ residentId, householdId, memberOrder, reason, notes }) => {
  const response = await fetch(HOUSEHOLD_API_ENDPOINT, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {})
    },
    body: JSON.stringify({
      action: 'delete_member',
      resident_id: toTextOrEmpty(residentId),
      household_id: toTextOrEmpty(householdId),
      member_order: Number(memberOrder || 0),
      reason: toTextOrEmpty(reason),
      notes: toTextOrEmpty(notes)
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
      : `Failed to remove household member (${response.status}).`;
    throw new Error(message);
  }

  return payload;
};

let pendingDeleteMemberIndex = -1;

const deleteActiveMember = () => {
  if (!canEdit || !currentRecord || !currentRecord.members) return;
  if (activeMemberIndex < 0 || !currentRecord.members[activeMemberIndex]) return;

  const member = currentRecord.members[activeMemberIndex];
  const memberName = member?.name || 'this member';
  const relation = (member?.relation || '').toLowerCase();

  if (relation === 'head') {
    window.alert('Cannot delete the household head. Please assign a new head first.');
    return;
  }

  pendingDeleteMemberIndex = activeMemberIndex;
  const messageEl = document.getElementById('hvDeleteMemberMessage');
  const reasonSelect = document.getElementById('hvDeleteMemberReasonSelect');
  const otherReasonWrap = document.getElementById('hvDeleteMemberOtherReasonWrap');
  const reasonNotes = document.getElementById('hvDeleteMemberReasonNotes');
  const reasonError = document.getElementById('hvDeleteMemberReasonError');
  if (messageEl) {
    messageEl.textContent = `Select the reason for removing ${memberName} from this household. This will be recorded for Admin/Secretary review.`;
  }
  if (reasonSelect) {
    reasonSelect.value = '';
    reasonSelect.classList.remove('is-invalid');
  }
  otherReasonWrap?.classList.add('d-none');
  if (reasonNotes) {
    reasonNotes.value = '';
    reasonNotes.classList.remove('is-invalid');
  }
  reasonError?.classList.add('d-none');

  memberDetailsModal?.hide();
  hvDeleteMemberModal?.show();
};

const main = async () => {
  const params = new URLSearchParams(window.location.search);
  const requestedIdFromQuery = params.get('id') || params.get('household_id') || params.get('hid') || '';
  let requestedId = requestedIdFromQuery;
  if (!requestedId) {
    try {
      requestedId = String(sessionStorage.getItem('selectedHouseholdId') || '').trim();
    } catch (error) {
      requestedId = '';
    }
  }
  const requestedIdParts = parseHouseholdId(requestedId);
  const selectedYear = normalizeYearValue(params.get('year'), requestedIdParts?.year || HOUSEHOLD_BASE_DATA_YEAR);

  currentDisplayYear = selectedYear;
  if (backLink) {
    backLink.setAttribute('href', buildHouseholdsListUrl(selectedYear));
  }
  if (typeof storage.ready === 'function') {
    await storage.ready();
  }

  if (!requestedId) {
    setText('hvId', '-');
    setText('hvUpdated', '-');
    renderMembersTable([]);
    renderRemovedMembersTable([]);
    return;
  }

  let resolvedRecord = await loadHouseholdRecordFromApi(requestedId);

  if (!resolvedRecord) {
    setText('hvId', applyHouseholdYear(requestedId, selectedYear) || requestedId);
    setText('hvUpdated', '-');
    renderMembersTable([]);
    renderRemovedMembersTable([]);
    const statusEl = document.getElementById('hvStatus');
    if (statusEl) {
      statusEl.textContent = navigator.onLine === false ? 'Not Cached' : 'Unavailable';
      statusEl.className = 'badge status pending';
    }
    return;
  }

  await applyPendingMemberEditResult(resolvedRecord, resolvedRecord.id || requestedId);
  currentRecord = resolvedRecord;
  try {
    sessionStorage.setItem('selectedHouseholdId', currentRecord.id || requestedId);
  } catch (error) {
    // Ignore storage errors.
  }
  currentDisplayHouseholdId = applyHouseholdYear(currentRecord.id, selectedYear);
  hydratePage(currentRecord);

  const deleteBtn = document.getElementById('viewDeleteBtn');
  const editBtn = document.getElementById('viewEditBtn');
  const deleteModalEl = document.getElementById('viewDeleteModal');
  const deleteModal = deleteModalEl ? new bootstrap.Modal(deleteModalEl) : null;
  const deleteConfirmBtn = document.getElementById('viewDeleteConfirmBtn');
  const memberDetailsEditBtn = document.getElementById('memberDetailsEditBtn');
  const memberDetailsDeleteBtn = document.getElementById('memberDetailsDeleteBtn');
  const hvDeleteMemberConfirmBtn = document.getElementById('hvDeleteMemberConfirmBtn');
  const hvDeleteMemberReasonSelect = document.getElementById('hvDeleteMemberReasonSelect');
  const hvDeleteMemberOtherReasonWrap = document.getElementById('hvDeleteMemberOtherReasonWrap');
  const hvDeleteMemberReasonNotes = document.getElementById('hvDeleteMemberReasonNotes');
  const hvDeleteMemberReasonError = document.getElementById('hvDeleteMemberReasonError');
  let isDeletingHousehold = false;
  let isDeletingMember = false;

  if (deleteBtn && deleteModal) {
    deleteBtn.addEventListener('click', () => {
      const label = document.getElementById('viewDeleteId');
      if (label && currentRecord) label.textContent = currentDisplayHouseholdId || currentRecord.id;
      deleteModal.show();
    });
  }

  deleteConfirmBtn?.addEventListener('click', async () => {
    if (!canEdit || !currentRecord || isDeletingHousehold) return;

    const householdId = toTextOrEmpty(currentRecord.id);
    if (!householdId) {
      window.alert('Unable to identify the household record to delete.');
      return;
    }

    isDeletingHousehold = true;
    deleteConfirmBtn.disabled = true;
    const originalLabel = deleteConfirmBtn.textContent;
    deleteConfirmBtn.textContent = 'Deleting...';

    try {
      await deleteHouseholdFromServer(householdId);
      await removeHouseholdFromRegistrationCache(householdId);
      try {
        const selected = String(sessionStorage.getItem('selectedHouseholdId') || '').trim();
        if (selected === householdId) {
          sessionStorage.removeItem('selectedHouseholdId');
        }
      } catch (error) {
        // Ignore storage errors.
      }
      deleteModal?.hide();
      window.location.href = buildHouseholdsListUrl(currentDisplayYear);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to delete household right now.';
      window.alert(message);
    } finally {
      isDeletingHousehold = false;
      deleteConfirmBtn.disabled = false;
      deleteConfirmBtn.textContent = originalLabel;
    }
  });

  if (editBtn) {
    editBtn.addEventListener('click', async () => {
      if (!currentRecord) return;
      try {
        await seedRegistrationEditDraft(currentRecord);
      } catch (error) {
        // Continue to edit page even if draft seeding fails.
      }
      const nextUrl = new URL('registration.php', window.location.href);
      nextUrl.searchParams.set('edit', currentRecord.id);
      nextUrl.searchParams.set('from', 'household-view');
      nextUrl.searchParams.set('return_id', currentRecord.id);
      const targetYear = normalizeYearValue(pageParams.get('year') || currentDisplayYear);
      if (targetYear) {
        nextUrl.searchParams.set('year', targetYear);
      }
      if (resolvedRole) {
        nextUrl.searchParams.set('role', resolvedRole);
      }
      window.location.href = nextUrl.toString();
    });
  }

  document.addEventListener('click', (event) => {
    const viewBtn = event.target.closest('.member-view-btn');
    if (viewBtn) {
      const memberIndex = Number(viewBtn.dataset.memberIndex);
      if (!Number.isNaN(memberIndex)) openMemberDetails(memberIndex);
      return;
    }
  });

  memberDetailsEditBtn?.addEventListener('click', async () => {
    if (activeMemberIndex < 0) return;
    memberDetailsModal?.hide();
    await openMemberEdit(activeMemberIndex);
  });

  memberDetailsDeleteBtn?.addEventListener('click', deleteActiveMember);

  hvDeleteMemberReasonSelect?.addEventListener('change', () => {
    const selectedValue = toTextOrEmpty(hvDeleteMemberReasonSelect.value);
    hvDeleteMemberReasonSelect.classList.remove('is-invalid');
    if (hvDeleteMemberOtherReasonWrap) {
      const isOther = selectedValue === 'Other';
      hvDeleteMemberOtherReasonWrap.classList.toggle('d-none', !isOther);
      if (isOther) {
        hvDeleteMemberReasonNotes?.focus();
      } else if (hvDeleteMemberReasonNotes) {
        hvDeleteMemberReasonNotes.value = '';
        hvDeleteMemberReasonNotes.classList.remove('is-invalid');
      }
    }
    if (selectedValue) {
      hvDeleteMemberReasonError?.classList.add('d-none');
    }
  });

  hvDeleteMemberReasonNotes?.addEventListener('input', () => {
    if (toTextOrEmpty(hvDeleteMemberReasonNotes.value)) {
      hvDeleteMemberReasonNotes.classList.remove('is-invalid');
      hvDeleteMemberReasonError?.classList.add('d-none');
    }
  });

  hvDeleteMemberConfirmBtn?.addEventListener('click', async () => {
    if (!canEdit || !currentRecord || isDeletingMember) return;
    if (pendingDeleteMemberIndex < 0 || !currentRecord.members?.[pendingDeleteMemberIndex]) return;

    const selectedReason = toTextOrEmpty(hvDeleteMemberReasonSelect?.value);
    const notesText = toTextOrEmpty(hvDeleteMemberReasonNotes?.value);
    if (!selectedReason) {
      hvDeleteMemberReasonSelect?.classList.add('is-invalid');
      if (hvDeleteMemberReasonError) {
        hvDeleteMemberReasonError.textContent = 'Please select a reason for removing this member.';
        hvDeleteMemberReasonError.classList.remove('d-none');
      }
      hvDeleteMemberReasonSelect?.focus();
      return;
    }
    if (selectedReason === 'Other' && !notesText) {
      hvDeleteMemberReasonNotes?.classList.add('is-invalid');
      if (hvDeleteMemberReasonError) {
        hvDeleteMemberReasonError.textContent = 'Please specify the reason for removing this member.';
        hvDeleteMemberReasonError.classList.remove('d-none');
      }
      hvDeleteMemberReasonNotes?.focus();
      return;
    }

    const resolvedReason = selectedReason === 'Other' ? `Other: ${notesText}` : selectedReason;
    const member = currentRecord.members[pendingDeleteMemberIndex];
    const memberFormData = toMemberFormData(member, currentRecord);
    const residentId = toTextOrEmpty(member.resident_id || member.resident_code || memberFormData.resident_id || memberFormData.resident_code);
    const householdId = toTextOrEmpty(currentRecord.id);

    isDeletingMember = true;
    hvDeleteMemberConfirmBtn.disabled = true;
    const originalLabel = hvDeleteMemberConfirmBtn.textContent;
    hvDeleteMemberConfirmBtn.textContent = 'Removing...';

    try {
      const response = await deleteMemberFromServer({
        residentId,
        householdId,
        memberOrder: pendingDeleteMemberIndex,
        reason: resolvedReason,
        notes: ''
      });

      const refreshed = await fetchHouseholdFromServer(householdId).catch(() => null);
      if (refreshed) {
        currentRecord = refreshed;
      } else {
        currentRecord.members.splice(pendingDeleteMemberIndex, 1);
        if (currentRecord.household) {
          currentRecord.household.numMembers = currentRecord.members.length;
        }
        if (Array.isArray(response?.removed_members)) {
          currentRecord.removedMembers = response.removed_members;
        }
      }

      pendingDeleteMemberIndex = -1;
      activeMemberIndex = -1;
      hvDeleteMemberModal?.hide();
      hydratePage(currentRecord);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to remove household member right now.';
      window.alert(message);
    } finally {
      isDeletingMember = false;
      hvDeleteMemberConfirmBtn.disabled = false;
      hvDeleteMemberConfirmBtn.textContent = originalLabel;
    }
  });
};

document.addEventListener('DOMContentLoaded', main);
