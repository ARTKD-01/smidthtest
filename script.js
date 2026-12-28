const ADMIN_PIN = '2569';
const DEFAULT_DISCORD_CLIENT_ID = '1587020247590764566'; // แทนที่ด้วย Client ID จริง (ตัวเลข 15-22 หลัก)
const STORAGE_KEYS = {
  db: 'looney_school_db_v3',
  media: 'looney_school_media_v1',
  adminSession: 'looney_admin_unlocked',
  discordUser: 'looney_discord_user',
  discordGuilds: 'looney_discord_guilds'
};

const DEFAULT_DB = {
  settings: {
    brandName: 'SMID TH',
    inviteLink: 'discord.gg/looneyschool',
    badge: 'เปิดรับสมัครนักเรียนรุ่นใหม่แล้ว',
    subtitle: 'คอมมูนิตี้และโรงเรียนสุดอบอุ่น บรรยากาศสบายตา ระบบครบครัน พร้อมกิจกรรมใหม่ ๆ ทุกสัปดาห์',
    queueCapacity: 20,
    stats: { members: '0', online: '0', guildId: '1586828243388993629', membersSource: 'local' }
  },
  discord: {
    enabled: true,
    clientId: DEFAULT_DISCORD_CLIENT_ID,
    requireGuildForForm: true,
    webhookUrl: '',
    chatWebhookUrl: '',
    webhookEnabled: true,
    roleSyncEndpoint: '',
    roleSyncSecret: '',
    adminIds: []
  },
  roles: [
    { id: 'member', name: 'นักเรียน', discordRoleId: '', color: '#f43f5e' },
    { id: 'vip', name: 'VIP', discordRoleId: '', color: '#fde047' }
  ],
  members: [],
  announcements: [
    { id: 1, date: '28 ธ.ค. 2026', title: 'เปิดรับสมัครนักเรียนรุ่นใหม่ Season 2', desc: 'ปรับโฉมหน้าเว็บใหม่พร้อมระบบหลังบ้านจัดการข้อมูลครบชุด', image: '' },
    { id: 2, date: '20 ธ.ค. 2026', title: 'กิจกรรมรับรางวัลส่งท้ายปี', desc: 'เข้าร่วมกิจกรรมใน Discord เพื่อลุ้นรับยศพิเศษ', image: '' }
  ],
  submissions: [],
  chats: {},
  chatLogs: [],
  announcementLogs: []
};

const navItems = document.querySelectorAll('.nav-item');
const navLinks = document.getElementById('navLinks');
const indicator = document.getElementById('activeIndicator');
const tabPanels = document.querySelectorAll('.tab-panel');
const toastContainer = document.getElementById('toastContainer');
const adminNav = document.querySelector('.admin-nav');

const navLogoImg = document.getElementById('navLogoImg');
const avatarImg = document.getElementById('avatarImg');
const discordLoginBtn = document.getElementById('discordLoginBtn');
const discordUserName = document.getElementById('discordUserName');
const userRoleBadge = document.getElementById('userRoleBadge');

const profileMenuWrap = document.getElementById('profileMenuWrap');
const profileMenuBtn = document.getElementById('profileMenuBtn');
const profilePopover = document.getElementById('profilePopover');
const popoverUserName = document.getElementById('popoverUserName');
const popoverUserMeta = document.getElementById('popoverUserMeta');
const popoverLoginBtn = document.getElementById('popoverLoginBtn');
const popoverChatBtn = document.getElementById('popoverChatBtn');
const popoverLogoutBtn = document.getElementById('popoverLogoutBtn');

const floatingChatWrap = document.getElementById('floatingChatWrap');
const floatingChatBtn = document.getElementById('floatingChatBtn');
const floatingChatDrawer = document.getElementById('floatingChatDrawer');
const closeFloatingChatBtn = document.getElementById('closeFloatingChatBtn');

const DEFAULT_MEDIA = { logo: navLogoImg?.src || '', avatar: avatarImg?.src || '', bg: '' };

let db = loadDb();
let pendingAnnouncementImage = '';
let currentDiscordUser = loadSavedDiscordUser();
let currentDiscordGuildIds = loadSavedGuildIds();
let activeAdminChatUserId = '';

function loadSavedDiscordUser() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEYS.discordUser) || 'null'); } catch { return null; }
}

function loadSavedGuildIds() {
  try {
    const arr = JSON.parse(localStorage.getItem(STORAGE_KEYS.discordGuilds) || '[]');
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch { return []; }
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.db);
    if (!raw) return structuredClone(DEFAULT_DB);
    const parsed = JSON.parse(raw);

    const migratedMembers = Array.isArray(parsed.members)
      ? parsed.members
      : (Array.isArray(parsed.membersList)
          ? parsed.membersList.map((id) => ({ id: String(id), username: `User ${id}`, roleId: '' }))
          : []);

    const migratedSubmissions = Array.isArray(parsed.submissions)
      ? parsed.submissions
      : (Array.isArray(parsed.applications) ? parsed.applications : []);

    const rawChatLogs = Array.isArray(parsed.chatLogs) ? parsed.chatLogs : [];
    const splitAnnLogs = rawChatLogs.filter((l) => l && (l.channel === 'announcement' || String(l.action || '').includes('ประกาศ') || String(l.action || '').includes('Webhook')));
    const splitChatLogs = rawChatLogs.filter((l) => !splitAnnLogs.includes(l));

    return {
      ...structuredClone(DEFAULT_DB),
      ...parsed,
      roles: Array.isArray(parsed.roles) && parsed.roles.length ? parsed.roles : structuredClone(DEFAULT_DB.roles),
      members: migratedMembers,
      submissions: migratedSubmissions,
      chats: parsed.chats && typeof parsed.chats === 'object' ? parsed.chats : {},
      chatLogs: splitChatLogs,
      announcementLogs: Array.isArray(parsed.announcementLogs) ? parsed.announcementLogs : splitAnnLogs,
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : structuredClone(DEFAULT_DB.announcements),
      settings: {
        ...structuredClone(DEFAULT_DB.settings),
        ...(parsed.settings || {}),
        queueCapacity: Number(parsed.settings?.queueCapacity) > 0 ? Number(parsed.settings.queueCapacity) : 20,
        stats: { ...structuredClone(DEFAULT_DB.settings.stats), ...(parsed.settings?.stats || {}) }
      },
      discord: { ...structuredClone(DEFAULT_DB.discord), ...(parsed.discord || {}) }
    };
  } catch {
    return structuredClone(DEFAULT_DB);
  }
}

function saveDb() {
  localStorage.setItem(STORAGE_KEYS.db, JSON.stringify(db));
  renderAll();
}

function normalizeDiscordClientId(rawValue) {
  const cleaned = String(rawValue || '').trim();
  if (!cleaned) return '';
  const fromUrl = cleaned.match(/client_id=([0-9]{15,22})/i);
  if (fromUrl) return fromUrl[1];
  const digitsOnly = cleaned.replace(/^\[+|\]+$/g, '').trim();
  return /^\d{15,22}$/.test(digitsOnly) ? digitsOnly : '';
}

function getDiscordConfig() {
  const merged = { ...structuredClone(DEFAULT_DB.discord), ...(db.discord || {}) };
  const normalizedSaved = normalizeDiscordClientId(merged.clientId);
  const normalizedDefault = normalizeDiscordClientId(DEFAULT_DISCORD_CLIENT_ID);
  merged.clientId = normalizedSaved || normalizedDefault || '';
  return merged;
}

function getRoleById(roleId) {
  return (db.roles || []).find((r) => String(r.id) === String(roleId)) || null;
}

function hasConfirmedSubmission(userId) {
  if (!userId) return false;
  return (db.submissions || []).some(
    (s) => String(s.userId) === String(userId) && s.status === 'confirmed' && !s.allowResubmit
  );
}

function getDisplayMemberCount() {
  const stats = db.settings.stats || {};
  const localCount = Array.isArray(db.members) ? db.members.length : 0;
  const manualRaw = String(stats.members ?? '').trim();
  const manualNum = Number(manualRaw.replace(/[^\d.-]/g, ''));

  if (localCount > 0) {
    if (!Number.isNaN(manualNum) && manualNum > localCount && stats.membersSource === 'remote') {
      return String(manualNum);
    }
    return String(localCount);
  }
  return Number.isNaN(manualNum) ? '0' : String(manualNum);
}

function mergeRemoteMembers(remoteMembers, totalMembers) {
  let changed = false;
  if (Array.isArray(remoteMembers)) {
    const byId = new Map((db.members || []).map((m) => [String(m.id), m]));
    for (const remote of remoteMembers) {
      if (!remote?.id) continue;
      const id = String(remote.id);
      const prev = byId.get(id) || {};
      byId.set(id, {
        ...prev,
        ...remote,
        id,
        username: remote.username || remote.global_name || prev.username || `User ${id}`
      });
      changed = true;
    }
    db.members = Array.from(byId.values());
  }

  if (totalMembers !== undefined && totalMembers !== null && totalMembers !== '') {
    db.settings.stats.members = String(totalMembers);
    db.settings.stats.membersSource = 'remote';
    changed = true;
  } else if (changed) {
    db.settings.stats.members = String(db.members.length);
  }

  if (changed) {
    localStorage.setItem(STORAGE_KEYS.db, JSON.stringify(db));
  }
}

async function syncRemoteMembers({ forceAdminRender = false, notifyError = false } = {}) {
  const cfg = getDiscordConfig();
  const endpoint = (cfg.roleSyncEndpoint || '').trim();
  if (!endpoint) return;

  const baseUrl = endpoint.replace(/\/+$/, '');
  const getUrl = baseUrl.endsWith('/members') ? baseUrl : `${baseUrl}/members`;
  const headers = {};
  if (cfg.roleSyncSecret) headers.Authorization = `Bearer ${cfg.roleSyncSecret}`;

  try {
    const res = await fetch(getUrl, { cache: 'no-store', headers });
    if (!res.ok) {
      if (notifyError) showToast(`ดึงรายชื่อสมาชิกไม่สำเร็จ (HTTP ${res.status})`);
      return;
    }
    const data = await res.json();
    if (!data?.ok) return;

    mergeRemoteMembers(data.members, data.totalMembers ?? data.membersCount);
    renderStatsCards({ animate: false });
    if (isAdmin() || forceAdminRender) renderAdminMembers();
    syncProfilePopover(currentDiscordUser);
  } catch {
    if (notifyError) showToast('เชื่อมต่อ Endpoint สมาชิกไม่ได้ (ตรวจ CORS / URL)');
  }
}

function upsertMemberRecord(user) {
  if (!user?.id) return;
  const id = String(user.id);
  const displayName = user.global_name || user.username || `User ${id}`;
  db.members = Array.isArray(db.members) ? db.members : [];

  const existing = db.members.find((m) => String(m.id) === id);
  if (existing) {
    existing.username = displayName;
    existing.avatar = user.avatar || existing.avatar || '';
    existing.lastLoginAt = new Date().toISOString();
  } else {
    db.members.unshift({
      id,
      username: displayName,
      avatar: user.avatar || '',
      roleId: '',
      joinedAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString()
    });
  }

  db.settings.stats.members = String(db.members.length);
  localStorage.setItem(STORAGE_KEYS.db, JSON.stringify(db));
  renderStatsCards({ animate: false });
  if (isAdmin()) renderAdminMembers();

  callBotEndpoint({
    action: 'member_login',
    userId: id,
    username: displayName,
    avatar: user.avatar || ''
  })
    .then((res) => {
      if (!res?.ok || !res.data) return;
      mergeRemoteMembers(res.data.members, res.data.totalMembers ?? res.data.membersCount);
      renderStatsCards({ animate: false });
      if (isAdmin()) renderAdminMembers();
    })
    .catch(() => {});
}

function isUserInTargetGuild() {
  const guildId = String(db.settings.stats?.guildId || '').trim();
  if (!guildId) return true;
  return currentDiscordGuildIds.includes(guildId);
}

function showToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = '0.25s'; setTimeout(() => el.remove(), 250); }, 2800);
}

function isAdmin() {
  return sessionStorage.getItem(STORAGE_KEYS.adminSession) === 'true';
}

function formatReadTime() {
  return new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
}

function markThreadReadByMember(uid) {
  if (!uid) return false;
  const thread = db.chats[String(uid)] || [];
  let changed = false;
  const nowLabel = formatReadTime();
  thread.forEach((m) => {
    if (m.sender === 'admin' && !m.readByMember) { m.readByMember = true; m.readAt = nowLabel; changed = true; }
  });
  return changed;
}

function markThreadReadByAdmin(uid) {
  if (!uid || !isAdmin()) return false;
  const thread = db.chats[String(uid)] || [];
  let changed = false;
  const nowLabel = formatReadTime();
  thread.forEach((m) => {
    if (m.sender === 'member' && !m.readByAdmin) { m.readByAdmin = true; m.readAt = nowLabel; changed = true; }
  });
  return changed;
}

function syncAdminUI() {
  adminNav?.classList.toggle('hidden', !isAdmin());
  if (!isAdmin() && document.getElementById('tab-admin')?.classList.contains('active')) {
    switchTab('home');
  }
  moveIndicator(document.querySelector('.nav-item.active'));
}

/* ==================== Admin Vault Modal + PIN Keypad ==================== */
const adminModal = document.getElementById('adminModal');
const adminPinInput = document.getElementById('adminPinInput');
const vaultModal = document.querySelector('.vault-modal');

function syncPinSlots() {
  const val = adminPinInput?.value || '';
  document.querySelectorAll('#pinSlots .pin-slot').forEach((slot, idx) => {
    slot.classList.toggle('filled', idx < val.length);
  });
}

function openVaultModal() {
  if (isAdmin()) { switchTab('admin'); return; }
  adminModal.classList.remove('hidden');
  if (adminPinInput) { adminPinInput.value = ''; syncPinSlots(); adminPinInput.focus(); }
}

document.getElementById('adminAuthBtn').addEventListener('click', openVaultModal);
document.getElementById('cancelAdminModalBtn').addEventListener('click', () => adminModal.classList.add('hidden'));
adminPinInput?.addEventListener('input', syncPinSlots);

document.getElementById('pinKeypad')?.addEventListener('click', (e) => {
  const keyBtn = e.target.closest('.pin-key');
  if (!keyBtn || !adminPinInput) return;
  const action = keyBtn.dataset.pin;
  if (action === 'clear') adminPinInput.value = '';
  else if (action === 'back') adminPinInput.value = adminPinInput.value.slice(0, -1);
  else if (adminPinInput.value.length < 4) adminPinInput.value += action;
  syncPinSlots();
});

document.getElementById('adminPinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const pin = adminPinInput.value.trim();
  if (pin !== ADMIN_PIN) {
    vaultModal?.classList.remove('shake');
    void vaultModal?.offsetWidth;
    vaultModal?.classList.add('shake');
    showToast('รหัส PIN ไม่ถูกต้อง');
    return;
  }
  sessionStorage.setItem(STORAGE_KEYS.adminSession, 'true');
  adminModal.classList.add('hidden');
  e.target.reset();
  syncPinSlots();
  syncAdminUI();
  switchTab('admin');
  showToast('ปลดล็อกระบบหลังบ้านสำเร็จ');
});

document.getElementById('logoutAdminBtn').addEventListener('click', () => {
  sessionStorage.removeItem(STORAGE_KEYS.adminSession);
  syncAdminUI();
  showToast('ออกจากโหมดแอดมินแล้ว');
});

function setFloatingChatOpen(open) {
  if (!floatingChatDrawer || !floatingChatBtn) return;
  floatingChatDrawer.classList.toggle('hidden', !open);
  floatingChatBtn.setAttribute('aria-expanded', String(open));
  if (open && currentDiscordUser?.id) {
    const changed = markThreadReadByMember(currentDiscordUser.id);
    if (changed) localStorage.setItem(STORAGE_KEYS.db, JSON.stringify(db));
    renderChatBadges(); renderMemberChat(); renderAdminChats();
    document.getElementById('memberChatInput')?.focus();
  }
}

floatingChatBtn?.addEventListener('click', (e) => { e.stopPropagation(); setFloatingChatOpen(floatingChatDrawer?.classList.contains('hidden')); });
closeFloatingChatBtn?.addEventListener('click', () => setFloatingChatOpen(false));
document.getElementById('openChatQuickTile')?.addEventListener('click', () => setFloatingChatOpen(true));

function closeProfilePopover() { profilePopover?.classList.add('hidden'); profileMenuBtn?.setAttribute('aria-expanded', 'false'); }
function syncProfilePopover(user) {
  const isLoggedIn = Boolean(user?.id);
  const member = isLoggedIn ? db.members.find((m) => String(m.id) === String(user.id)) : null;
  const role = member?.roleId ? getRoleById(member.roleId) : null;
  if (popoverUserName) popoverUserName.textContent = isLoggedIn ? (user.global_name || user.username) : 'ผู้เยี่ยมชม';
  if (popoverUserMeta) popoverUserMeta.textContent = isLoggedIn ? (role ? `ยศ: ${role.name} • ID ${user.id}` : `Discord ID: ${user.id}`) : 'ยังไม่ได้เข้าสู่ระบบ Discord';
  popoverLoginBtn?.classList.toggle('hidden', isLoggedIn);
  popoverLogoutBtn?.classList.toggle('hidden', !isLoggedIn);
}

profileMenuBtn?.addEventListener('click', (e) => { e.stopPropagation(); if (!profilePopover) return; const willOpen = profilePopover.classList.contains('hidden'); profilePopover.classList.toggle('hidden', !willOpen); profileMenuBtn.setAttribute('aria-expanded', String(willOpen)); });
popoverLoginBtn?.addEventListener('click', () => { closeProfilePopover(); discordLoginBtn?.click(); });
popoverChatBtn?.addEventListener('click', () => { closeProfilePopover(); setFloatingChatOpen(true); });

document.addEventListener('click', (e) => {
  if (profileMenuWrap && !profileMenuWrap.contains(e.target)) closeProfilePopover();
  if (floatingChatWrap && !floatingChatWrap.contains(e.target) && !e.target.closest('#openChatQuickTile')) setFloatingChatOpen(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeProfilePopover(); setFloatingChatOpen(false); adminModal.classList.add('hidden'); }
});

function buildDiscordAuthUrl() {
  const cfg = getDiscordConfig();
  const clientId = normalizeDiscordClientId(cfg.clientId);
  if (!clientId) return '';
  const state = Math.random().toString(36).slice(2);
  sessionStorage.setItem('discord_oauth_state', state);
  const redirectUri = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: 'token', scope: 'identify guilds', state });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

async function fetchDiscordUser(accessToken) { const res = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: `Bearer ${accessToken}` } }); if (!res.ok) throw new Error('Discord API error'); return res.json(); }
async function fetchDiscordGuildIds(accessToken) { try { const res = await fetch('https://discord.com/api/users/@me/guilds', { headers: { Authorization: `Bearer ${accessToken}` } }); if (!res.ok) return []; const guilds = await res.json(); return Array.isArray(guilds) ? guilds.map((g) => String(g.id)) : []; } catch { return []; } }

function applyDiscordUser(user, { animateStats = false, notifyOnFail = false } = {}) {
  currentDiscordUser = user;
  const cfg = getDiscordConfig();
  const isLoggedIn = Boolean(user);
  discordLoginBtn?.classList.toggle('hidden', isLoggedIn || !cfg.enabled);
  if (discordUserName) { discordUserName.classList.toggle('hidden', !isLoggedIn); discordUserName.textContent = isLoggedIn ? (user.global_name || user.username) : ''; }
  if (userRoleBadge) {
    const member = isLoggedIn ? db.members.find((m) => String(m.id) === String(user.id)) : null;
    const role = member?.roleId ? getRoleById(member.roleId) : null;
    if (role) { userRoleBadge.textContent = role.name; userRoleBadge.style.borderColor = role.color || '#f43f5e'; userRoleBadge.style.color = role.color || '#fef08a'; userRoleBadge.classList.remove('hidden'); }
    else userRoleBadge.classList.add('hidden');
  }
  if (isLoggedIn) {
    upsertMemberRecord(user);
    if (user.avatar && avatarImg) { const ext = user.avatar.startsWith('a_') ? 'gif' : 'png'; avatarImg.src = `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=128`; }
    const rfDiscord = document.getElementById('rfDiscord');
    if (rfDiscord && !rfDiscord.value) rfDiscord.value = user.username;
    if (cfg.adminIds.includes(String(user.id))) { sessionStorage.setItem(STORAGE_KEYS.adminSession, 'true'); syncAdminUI(); }
  }
  syncProfilePopover(user); renderRoleFormGate(); renderMemberChat(); renderAdminMembers();
  syncDiscordWidgetStats({ animate: animateStats, notifyOnFail });
}

async function handleDiscordCallback() {
  const hash = window.location.hash.slice(1);
  if (!hash) { applyDiscordUser(currentDiscordUser); return; }
  const fragment = new URLSearchParams(hash);
  const accessToken = fragment.get('access_token');
  const returnedState = fragment.get('state');
  const savedState = sessionStorage.getItem('discord_oauth_state');
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  if (!accessToken) { applyDiscordUser(null); return; }
  if (savedState && returnedState !== savedState) { showToast('การยืนยันตัวตนไม่ถูกต้อง'); return; }
  try {
    const [user, guildIds] = await Promise.all([fetchDiscordUser(accessToken), fetchDiscordGuildIds(accessToken)]);
    currentDiscordGuildIds = guildIds;
    localStorage.setItem(STORAGE_KEYS.discordUser, JSON.stringify(user));
    localStorage.setItem(STORAGE_KEYS.discordGuilds, JSON.stringify(guildIds));
    applyDiscordUser(user, { animateStats: true, notifyOnFail: true });
    showToast(`ยินดีต้อนรับ ${user.global_name || user.username}!`);
  } catch { showToast('เข้าสู่ระบบด้วย Discord ไม่สำเร็จ'); }
}

discordLoginBtn?.addEventListener('click', (e) => {
  e.preventDefault(); e.stopPropagation();
  const cfg = getDiscordConfig();
  if (!cfg.enabled) { showToast('ระบบเข้าสู่ระบบ Discord ถูกปิดใช้งานชั่วคราว'); return; }
  const authUrl = buildDiscordAuthUrl();
  if (!authUrl) { showToast('ยังไม่ได้ใส่ Discord Client ID หรือรูปแบบไม่ถูกต้อง'); return; }
  window.location.assign(authUrl);
});

function logoutDiscordSession() {
  localStorage.removeItem(STORAGE_KEYS.discordUser); localStorage.removeItem(STORAGE_KEYS.discordGuilds); sessionStorage.removeItem('discord_oauth_state');
  currentDiscordGuildIds = []; applyDiscordUser(null);
  const savedMedia = JSON.parse(localStorage.getItem(STORAGE_KEYS.media) || '{}');
  if (avatarImg) avatarImg.src = savedMedia.avatar || DEFAULT_MEDIA.avatar;
  closeProfilePopover(); showToast('ออกจากระบบ Discord แล้ว');
}
popoverLogoutBtn?.addEventListener('click', logoutDiscordSession);

async function callBotEndpoint(payload) {
  const cfg = getDiscordConfig(); const endpoint = (cfg.roleSyncEndpoint || '').trim();
  if (!endpoint) return { ok: false, reason: 'not_configured' };
  const headers = { 'Content-Type': 'application/json' };
  if (cfg.roleSyncSecret) headers.Authorization = `Bearer ${cfg.roleSyncSecret}`;
  try {
    const res = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(payload) });
    let data = null;
    try { data = await res.json(); } catch {}
    return { ok: res.ok, status: res.status, data };
  } catch { return { ok: false, reason: 'network' }; }
}

function dataUrlToFile(dataUrl, filename = 'announcement.png') {
  const [header, base64] = dataUrl.split(','); const mime = (header.match(/data:(.*?);base64/) || [])[1] || 'image/png';
  const ext = mime.split('/')[1]?.split('+')[0] || 'png'; const binary = atob(base64); const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], `${filename}.${ext}`, { type: mime });
}

function appendAnnouncementLog({ action, title, status, detail }) {
  db.announcementLogs = Array.isArray(db.announcementLogs) ? db.announcementLogs : [];
  db.announcementLogs.unshift({ id: Date.now() + Math.random(), channel: 'announcement', time: new Date().toLocaleString('th-TH'), action: String(action), title: String(title), status: String(status), detail: String(detail || '') });
  if (db.announcementLogs.length > 500) db.announcementLogs.length = 500;
}

async function notifyDiscordAnnouncement(announcement) {
  const cfg = getDiscordConfig(); const webhookUrl = (cfg.webhookUrl || '').trim();
  if (!cfg.webhookEnabled || !webhookUrl) { appendAnnouncementLog({ action: 'ข้าม Webhook ประกาศ', title: announcement.title, status: 'disabled', detail: 'ไม่ได้เปิดหรือไม่มี Webhook URL' }); localStorage.setItem(STORAGE_KEYS.db, JSON.stringify(db)); return { sent: false, reason: 'disabled' }; }
  const embed = { title: `📢 ${announcement.title}`, description: announcement.desc, color: 0xe11d48, footer: { text: `${db.settings.brandName || 'SMID TH'} • ${announcement.date}` } };
  try {
    let res;
    if (announcement.image && announcement.image.startsWith('data:')) {
      const file = dataUrlToFile(announcement.image, `announcement_${announcement.id}`); embed.image = { url: `attachment://${file.name}` };
      const fd = new FormData(); fd.append('payload_json', JSON.stringify({ embeds: [embed] })); fd.append('files[0]', file, file.name);
      res = await fetch(webhookUrl, { method: 'POST', body: fd });
    } else {
      if (announcement.image) embed.image = { url: announcement.image };
      res = await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ embeds: [embed] }) });
    }
    appendAnnouncementLog({ action: 'ส่ง Webhook ประกาศ', title: announcement.title, status: res.ok ? 'ok' : 'error', detail: `HTTP ${res.status}` });
    localStorage.setItem(STORAGE_KEYS.db, JSON.stringify(db)); renderAdminAnnouncementLogs();
    return { sent: res.ok, status: res.status };
  } catch {
    appendAnnouncementLog({ action: 'ส่ง Webhook ประกาศ', title: announcement.title, status: 'error', detail: 'network error' });
    localStorage.setItem(STORAGE_KEYS.db, JSON.stringify(db)); renderAdminAnnouncementLogs();
    return { sent: false, reason: 'network' };
  }
}

async function notifyDiscordChatToAdmin({ userId, username, text }) {
  const cfg = getDiscordConfig(); const webhookUrl = (cfg.chatWebhookUrl || cfg.webhookUrl || '').trim();
  if (!cfg.webhookEnabled || !webhookUrl) return;
  try { await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ embeds: [{ title: '💬 มีข้อความติดต่อแอดมินใหม่', description: text, color: 0xfde047, fields: [{ name: 'ผู้ส่ง', value: `${username} (ID: ${userId})`, inline: false }], footer: { text: db.settings.brandName || 'SMID TH' } }] }) }); } catch {}
}

function appendChatLog({ action, userId, username, senderRole, text }) {
  db.chatLogs = Array.isArray(db.chatLogs) ? db.chatLogs : [];
  db.chatLogs.unshift({ id: Date.now() + Math.random(), channel: 'private_chat', time: new Date().toLocaleString('th-TH'), action, userId: String(userId), username: String(username), senderRole, text: String(text) });
  if (db.chatLogs.length > 500) db.chatLogs.length = 500;
}

function renderAdminAnnouncementLogs() {
  const logEl = document.getElementById('adminAnnouncementLogList'); if (!logEl) return;
  logEl.innerHTML = (db.announcementLogs || []).map((l) => `<div class="admin-row"><div><span class="status-pill ${l.status === 'ok' ? 'status-confirmed' : 'status-cancelled'}">${escapeHtml(l.action)}</span> <strong>${escapeHtml(l.title)}</strong> <code>${escapeHtml(l.detail || l.status)}</code><div class="shop-desc">${escapeHtml(l.time)}</div></div></div>`).join('') || '<p class="shop-desc">ยังไม่มี Log การส่งประกาศ</p>';
}

function renderChatBadges() {
  const floatBadge = document.getElementById('chatFloatBadge'), adminBadge = document.getElementById('adminChatBadge'), subBadge = document.getElementById('chatUnreadBadge');
  let memberUnread = 0;
  if (currentDiscordUser?.id) memberUnread = (db.chats[String(currentDiscordUser.id)] || []).filter((m) => m.sender === 'admin' && !m.readByMember).length;
  let adminUnread = 0;
  Object.values(db.chats || {}).forEach((t) => { adminUnread += (t || []).filter((m) => m.sender === 'member' && !m.readByAdmin).length; });
  if (floatBadge) { floatBadge.textContent = memberUnread; floatBadge.classList.toggle('hidden', memberUnread <= 0); }
  if (adminBadge) { adminBadge.textContent = adminUnread; adminBadge.classList.toggle('hidden', adminUnread <= 0); }
  if (subBadge) subBadge.textContent = adminUnread;
}

function renderReadReceipt(msg, viewer) {
  if (viewer === 'member' && msg.sender === 'member') return msg.readByAdmin ? `<span class="chat-read-status is-read">✓ อ่านแล้ว${msg.readAt ? ` ${escapeHtml(msg.readAt)}` : ''}</span>` : '<span class="chat-read-status">ส่งแล้ว</span>';
  if (viewer === 'admin' && msg.sender === 'admin') return msg.readByMember ? `<span class="chat-read-status is-read">✓ อ่านแล้ว${msg.readAt ? ` ${escapeHtml(msg.readAt)}` : ''}</span>` : '<span class="chat-read-status">ส่งแล้ว</span>';
  return '';
}

function renderMemberChat() {
  const gate = document.getElementById('memberChatGate'), box = document.getElementById('memberChatMessages'), input = document.getElementById('memberChatInput'), btn = document.getElementById('memberChatSendBtn');
  if (!box) return;
  const isLoggedIn = Boolean(currentDiscordUser?.id);
  if (gate) gate.textContent = isLoggedIn ? `ห้องแชทส่วนตัวของ ${currentDiscordUser.global_name || currentDiscordUser.username}` : '❌ กรุณาเข้าสู่ระบบ Discord เพื่อแชทกับแอดมิน';
  if (input) input.disabled = !isLoggedIn; if (btn) btn.disabled = !isLoggedIn;
  if (!isLoggedIn) { box.innerHTML = '<p class="shop-desc">ยังไม่ได้เข้าสู่ระบบ</p>'; return; }
  const messages = db.chats[String(currentDiscordUser.id)] || [];
  box.innerHTML = messages.map((m) => `<div class="chat-msg ${m.sender === 'admin' ? 'from-admin' : 'from-member'}"><div class="chat-msg-meta">${escapeHtml(m.senderName)} • ${escapeHtml(m.time)}${renderReadReceipt(m, 'member')}</div><div>${escapeHtml(m.text)}</div></div>`).join('') || '<p class="shop-desc">เริ่มส่งข้อความหาแอดมินได้เลย</p>';
  box.scrollTop = box.scrollHeight;
}

function renderAdminChats() {
  const threadsEl = document.getElementById('adminChatThreadsList'), msgsEl = document.getElementById('adminChatMessages'), headerEl = document.getElementById('adminChatActiveHeader'), replyBtn = document.getElementById('adminChatReplyBtn'), logEl = document.getElementById('adminChatLogList');
  if (!threadsEl || !msgsEl) return;
  const userIds = Object.keys(db.chats || {});
  if (!activeAdminChatUserId && userIds.length) activeAdminChatUserId = userIds[0];
  threadsEl.innerHTML = userIds.map((uid) => {
    const thread = db.chats[uid] || []; const member = db.members.find((m) => String(m.id) === String(uid));
    const unread = thread.filter((m) => m.sender === 'member' && !m.readByAdmin).length;
    return `<button type="button" class="chat-thread-btn ${uid === activeAdminChatUserId ? 'active' : ''}" onclick="selectAdminChatThread('${escapeHtml(uid)}')"><span><strong>${escapeHtml(member?.username || `User ${uid}`)}</strong><br><small>${escapeHtml(uid)}</small></span>${unread ? `<span class="pill-count">${unread}</span>` : ''}</button>`;
  }).join('') || '<p class="shop-desc">ยังไม่มีห้องแชทสมาชิก</p>';
  const activeThread = activeAdminChatUserId ? (db.chats[activeAdminChatUserId] || []) : [];
  if (headerEl) headerEl.textContent = activeAdminChatUserId ? `กำลังคุยกับ ID: ${activeAdminChatUserId} • อ่านแล้วอัตโนมัติ` : 'เลือกห้องแชทสมาชิกทางซ้าย';
  if (replyBtn) replyBtn.disabled = !activeAdminChatUserId;
  msgsEl.innerHTML = activeThread.map((m) => `<div class="chat-msg ${m.sender === 'admin' ? 'from-admin' : 'from-member'}"><div class="chat-msg-meta">${escapeHtml(m.senderName)} • ${escapeHtml(m.time)}${renderReadReceipt(m, 'admin')}</div><div>${escapeHtml(m.text)}</div></div>`).join('') || '<p class="shop-desc">ไม่มีข้อความในห้องนี้</p>';
  msgsEl.scrollTop = msgsEl.scrollHeight;
  if (logEl) logEl.innerHTML = (db.chatLogs || []).map((l) => `<div class="admin-row"><div><span class="status-pill ${l.senderRole === 'admin' ? 'status-confirmed' : 'status-pending'}">${escapeHtml(l.action)}</span> <strong>${escapeHtml(l.username)}</strong> <code>${escapeHtml(l.userId)}</code> — ${escapeHtml(l.text)}<div class="shop-desc">${escapeHtml(l.time)}</div></div></div>`).join('') || '<p class="shop-desc">ยังไม่มี Private Chat Log</p>';
}

window.selectAdminChatThread = (uid) => { activeAdminChatUserId = String(uid); markThreadReadByAdmin(activeAdminChatUserId); saveDb(); };

document.getElementById('memberChatForm')?.addEventListener('submit', async (e) => {
  e.preventDefault(); if (!currentDiscordUser?.id) { showToast('กรุณาเข้าสู่ระบบ Discord ก่อน'); return; }
  const input = document.getElementById('memberChatInput'); const text = (input?.value || '').trim(); if (!text) return;
  const uid = String(currentDiscordUser.id); const username = currentDiscordUser.global_name || currentDiscordUser.username || `User ${uid}`;
  db.chats[uid] = db.chats[uid] || [];
  db.chats[uid].push({ id: Date.now(), sender: 'member', senderName: username, text, time: formatReadTime(), readByAdmin: false, readByMember: true, readAt: '' });
  appendChatLog({ action: 'สมาชิกส่งข้อความ', userId: uid, username, senderRole: 'member', text });
  input.value = ''; saveDb(); await notifyDiscordChatToAdmin({ userId: uid, username, text }); showToast('ส่งข้อความถึงแอดมินแล้ว');
});

document.getElementById('adminChatReplyForm')?.addEventListener('submit', async (e) => {
  e.preventDefault(); if (!isAdmin() || !activeAdminChatUserId) return;
  const input = document.getElementById('adminChatReplyInput'); const text = (input?.value || '').trim(); if (!text) return;
  const uid = String(activeAdminChatUserId); const member = db.members.find((m) => String(m.id) === uid); const username = member?.username || `User ${uid}`;
  db.chats[uid] = db.chats[uid] || [];
  db.chats[uid].push({ id: Date.now(), sender: 'admin', senderName: 'แอดมิน', text, time: formatReadTime(), readByAdmin: true, readByMember: false, readAt: '' });
  appendChatLog({ action: 'แอดมินตอบกลับ', userId: uid, username, senderRole: 'admin', text });
  input.value = ''; saveDb(); await callBotEndpoint({ action: 'notify_member_reply', userId: uid, text }); showToast(`ตอบกลับ ${username} แล้ว`);
});

document.getElementById('exportChatLogBtn')?.addEventListener('click', () => { const blob = new Blob([JSON.stringify(db.chatLogs || [], null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'looney-private-chat-logs.json'; a.click(); showToast('ดาวน์โหลด Private Chat Log แล้ว'); });
document.getElementById('clearChatLogBtn')?.addEventListener('click', () => { if (!isAdmin()) return; db.chatLogs = []; saveDb(); showToast('ล้าง Private Chat Log แล้ว'); });
document.getElementById('exportAnnouncementLogBtn')?.addEventListener('click', () => { const blob = new Blob([JSON.stringify(db.announcementLogs || [], null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'looney-announcement-logs.json'; a.click(); showToast('ดาวน์โหลด Announcement Log แล้ว'); });
document.getElementById('clearAnnouncementLogBtn')?.addEventListener('click', () => { if (!isAdmin()) return; db.announcementLogs = []; saveDb(); showToast('ล้าง Announcement Log แล้ว'); });

function animateStatValue(el, targetText) {
  if (!el) return; const raw = String(targetText ?? '0'); const suffix = raw.includes('+') ? '+' : ''; const numeric = Number(raw.replace(/[^\d.-]/g, ''));
  if (Number.isNaN(numeric) || raw.trim() === '') { el.textContent = raw; return; }
  const duration = 650; const startTime = performance.now();
  function step(now) { const progress = Math.min((now - startTime) / duration, 1); const eased = 1 - Math.pow(1 - progress, 3); el.textContent = `${Math.round(numeric * eased).toLocaleString('th-TH')}${suffix}`; if (progress < 1) requestAnimationFrame(step); }
  requestAnimationFrame(step);
}

function renderStatsCards({ animate = false } = {}) {
  const stats = db.settings.stats || {};
  const memberCount = getDisplayMemberCount();
  const onlineVal = String(stats.online ?? '0');
  const items = [['statMembers', 'สมาชิกทั้งหมด', memberCount], ['statOnline', 'ออนไลน์ขณะนี้', onlineVal]];
  document.getElementById('statsGrid').innerHTML = items.map(([id, label, val]) => `<div class="stat-card glass-card spotlight"><div id="${id}" class="stat-value">${escapeHtml(animate ? '0' : val)}</div><div class="stat-label">${label}</div></div>`).join('');
  if (animate) { animateStatValue(document.getElementById('statMembers'), memberCount); animateStatValue(document.getElementById('statOnline'), onlineVal); }
  bindSpotlight();
}

async function syncDiscordWidgetStats({ animate = false, notifyOnFail = false } = {}) {
  const rawInput = db.settings.stats?.guildId?.trim() || ''; renderStatsCards({ animate: false });
  if (!rawInput) { if (animate) renderStatsCards({ animate: true }); return; }
  const guildId = (rawInput.match(/guilds\/(\d+)\/widget\.json/i) || [])[1] || rawInput;
  const endpoints = rawInput.startsWith('http') ? [rawInput, `https://canary.discord.com/api/guilds/${encodeURIComponent(guildId)}/widget.json`, `https://discord.com/api/guilds/${encodeURIComponent(guildId)}/widget.json`] : [`https://canary.discord.com/api/guilds/${encodeURIComponent(guildId)}/widget.json`, `https://discord.com/api/guilds/${encodeURIComponent(guildId)}/widget.json`];
  let data = null;
  for (const url of endpoints) { try { const res = await fetch(url, { cache: 'no-store' }); if (res.ok) { data = await res.json(); break; } } catch {} }
  if (!data) { if (notifyOnFail) showToast('ดึง Discord Widget ไม่ได้'); renderStatsCards({ animate }); return; }
  const members = Array.isArray(data.members) ? data.members : [];
  const hasStatusField = members.some((m) => Boolean(m.status));
  const onlineMembers = hasStatusField ? members.filter((m) => m.status === 'online' || m.status === 'idle' || m.status === 'dnd') : members;
  db.settings.stats.online = String(data.presence_count ?? onlineMembers.length ?? 0);
  localStorage.setItem(STORAGE_KEYS.db, JSON.stringify(db)); renderStatsCards({ animate });
}

function moveIndicator(el) { if (!el || !indicator) return; indicator.style.width = `${el.offsetWidth}px`; indicator.style.transform = `translateX(${el.offsetLeft}px)`; }

function switchTab(tab) {
  if (tab === 'admin' && !isAdmin()) { openVaultModal(); return; }
  navItems.forEach((n) => { const match = n.dataset.tab === tab; n.classList.toggle('active', match); if (match) moveIndicator(n); });
  document.querySelectorAll('.mobile-nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.mobileTab === tab));
  tabPanels.forEach((p) => p.classList.toggle('active', p.id === `tab-${tab}`));
  if (tab === 'admin' && isAdmin()) {
    renderAdminMembers();
    syncRemoteMembers({ forceAdminRender: true });
    const targetUid = activeAdminChatUserId || Object.keys(db.chats || {})[0] || '';
    if (targetUid) { activeAdminChatUserId = targetUid; if (markThreadReadByAdmin(targetUid)) { localStorage.setItem(STORAGE_KEYS.db, JSON.stringify(db)); renderChatBadges(); renderMemberChat(); renderAdminChats(); } }
  }
}

navItems.forEach((item) => { item.addEventListener('mouseenter', () => moveIndicator(item)); item.addEventListener('click', (e) => { e.preventDefault(); switchTab(item.dataset.tab); }); });
document.querySelectorAll('[data-tab-jump]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); switchTab(b.dataset.tabJump); }));
navLinks?.addEventListener('mouseleave', () => moveIndicator(document.querySelector('.nav-item.active')));

function bindSpotlight() {
  document.querySelectorAll('.spotlight').forEach((card) => {
    card.onmousemove = (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mouse-x', `${e.clientX - r.left}px`);
      card.style.setProperty('--mouse-y', `${e.clientY - r.top}px`);
    };
  });
}

function bindTiltCards() {
  document.querySelectorAll('.tilt-card').forEach((card) => {
    card.onmousemove = (e) => {
      const r = card.getBoundingClientRect();
      const rx = ((e.clientY - r.top) / r.height - 0.5) * -6;
      const ry = ((e.clientX - r.left) / r.width - 0.5) * 6;
      card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    };
    card.onmouseleave = () => { card.style.transform = ''; };
  });
}

function escapeHtml(str) { return String(str).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }

function renderRoleFormGate() {
  const pendingCount = db.submissions.filter((s) => s.status === 'pending').length;
  const capacity = Number(db.settings.queueCapacity) || 20;
  const remaining = Math.max(0, capacity - pendingCount);
  const queueEl = document.getElementById('queueRemainingText');
  if (queueEl) queueEl.textContent = `เหลือคิว ${remaining} คิว (รอตรวจ ${pendingCount}/${capacity})`;

  const gateEl = document.getElementById('roleFormGateStatus');
  const submitBtn = document.getElementById('submitRoleFormBtn');
  const cfg = getDiscordConfig();
  const isLoggedIn = Boolean(currentDiscordUser?.id);
  const inGuild = !cfg.requireGuildForForm || isUserInTargetGuild();
  const alreadyConfirmed = isLoggedIn && hasConfirmedSubmission(currentDiscordUser.id);
  const canSubmit = isLoggedIn && inGuild && !alreadyConfirmed && remaining > 0;

  if (gateEl) {
    if (!isLoggedIn) gateEl.textContent = '❌ กรุณาเข้าสู่ระบบ Discord ก่อนกรอกแบบฟอร์ม';
    else if (!inGuild) gateEl.textContent = '❌ คุณยังไม่ได้อยู่ในเซิร์ฟเวอร์ Discord ของโรงเรียน';
    else if (alreadyConfirmed) gateEl.textContent = '🔒 แบบฟอร์มของคุณได้รับการยืนยันแล้ว ไม่สามารถกรอกซ้ำได้';
    else if (remaining <= 0) gateEl.textContent = '❌ คิวเต็มชั่วคราว';
    else gateEl.textContent = '✅ พร้อมกรอกแบบฟอร์มรับยศ';
  }
  if (submitBtn) submitBtn.disabled = !canSubmit;

  const myList = document.getElementById('myRoleRequestsList');
  if (myList) {
    const mine = isLoggedIn ? db.submissions.filter((s) => String(s.userId) === String(currentDiscordUser.id)) : [];
    myList.innerHTML = mine.map((s) => {
      const label = s.status === 'confirmed' ? 'ยืนยันแล้ว' : (s.status === 'cancelled' ? 'ยกเลิกแล้ว' : 'รอตรวจสอบ');
      return `<div class="admin-row"><div><strong>${escapeHtml(s.name)}</strong> <span class="status-pill status-${s.status}">${label}</span>${s.reviewReason ? `<div class="shop-desc" style="color:var(--accent-bright);">เหตุผลจากแอดมิน: ${escapeHtml(s.reviewReason)}</div>` : ''}</div></div>`;
    }).join('') || '<p class="shop-desc">ยังไม่มีประวัติการกรอกแบบฟอร์ม</p>';
  }
}

function renderPublic() {
  const { settings, announcements } = db;
  document.getElementById('brandNameText').textContent = settings.brandName;
  document.getElementById('heroTitleBrand').textContent = settings.brandName;
  document.getElementById('heroBadgeText').textContent = settings.badge;
  document.getElementById('heroSubtitleText').textContent = settings.subtitle;

  const capacity = Number(settings.queueCapacity) || 20;
  const pendingCount = db.submissions.filter((s) => s.status === 'pending').length;
  const remainingQueue = Math.max(0, capacity - pendingCount);
  const homeQueueHint = document.getElementById('homeQueueHint');
  if (homeQueueHint) homeQueueHint.textContent = `เหลือ ${remainingQueue} คิวจากทั้งหมด ${capacity}`;

  renderStatsCards({ animate: false }); renderRoleFormGate(); renderMemberChat(); renderChatBadges();
  document.getElementById('announcementsList').innerHTML = announcements.map((a) => `<article class="glass-card announcement-item spotlight"><span class="announcement-date">${escapeHtml(a.date)}</span><div><h3>${escapeHtml(a.title)}</h3><p>${escapeHtml(a.desc)}</p>${a.image ? `<img src="${escapeHtml(a.image)}" alt="${escapeHtml(a.title)}" class="announcement-img">` : ''}</div></article>`).join('');
}

function renderAdminDiscord() {
  const cfg = getDiscordConfig();
  document.getElementById('cfgDiscordClientId').value = cfg.clientId;
  document.getElementById('cfgDiscordEnabled').value = String(cfg.enabled);
  document.getElementById('cfgAnnouncementWebhookUrl').value = cfg.webhookUrl || '';
  document.getElementById('cfgChatWebhookUrl').value = cfg.chatWebhookUrl || '';
  document.getElementById('cfgRoleSyncEndpoint').value = cfg.roleSyncEndpoint || '';
  document.getElementById('cfgRoleSyncSecret').value = cfg.roleSyncSecret || '';
  document.getElementById('cfgAnnouncementWebhookEnabled').checked = Boolean(cfg.webhookEnabled);
  document.getElementById('cfgRequireGuildForForm').checked = Boolean(cfg.requireGuildForForm);
  document.getElementById('adminDiscordIdList').innerHTML = cfg.adminIds.map((id) => `<div class="admin-row"><div><strong>Discord ID:</strong> <code>${escapeHtml(id)}</code></div><div class="admin-row-actions"><button class="btn btn-danger btn-sm" onclick="removeAdminDiscordId('${escapeHtml(id)}')">ลบ</button></div></div>`).join('') || '<p class="shop-desc">ยังไม่ได้เพิ่ม Discord ID แอดมิน</p>';
}

function renderAdminMembers() {
  const listEl = document.getElementById('adminMembersList');
  if (!listEl) return;
  const badge = document.getElementById('memberCountBadge');
  if (badge) badge.textContent = getDisplayMemberCount();

  const cfg = getDiscordConfig();
  const endpointHint = (cfg.roleSyncEndpoint || '').trim()
    ? ''
    : '<div class="role-gate-banner">⚠️ ยังไม่ได้ตั้งค่า Bot / Worker Endpoint URL ในแท็บ "ตั้งค่า Discord" — ตอนนี้รายชื่อจะเห็นเฉพาะคนที่ล็อกอินในเครื่องนี้เท่านั้น</div>';

  const rowsHtml = (db.members || []).map((m) => {
    const role = getRoleById(m.roleId);
    const isLocked = hasConfirmedSubmission(m.id);
    const roleOptions = [`<option value="">-- ยังไม่มียศ --</option>`]
      .concat((db.roles || []).map((r) => `<option value="${escapeHtml(r.id)}" ${String(r.id) === String(m.roleId) ? 'selected' : ''}>${escapeHtml(r.name)}</option>`))
      .join('');
    return `
      <div class="admin-row">
        <div class="member-info">
          <strong>${escapeHtml(m.username || m.id)}</strong>
          <code>${escapeHtml(m.id)}</code>
          <span class="status-pill ${role ? 'status-confirmed' : 'status-pending'}">${role ? `รับยศแล้ว: ${escapeHtml(role.name)}` : 'ยังไม่รับยศ'}</span>
          <span class="status-pill ${isLocked ? 'status-cancelled' : 'status-confirmed'}">${isLocked ? 'ล็อกฟอร์มแล้ว' : 'กรอกฟอร์มได้'}</span>
        </div>
        <div class="admin-row-actions">
          <select class="role-assign-select" onchange="assignMemberRole('${escapeHtml(m.id)}', this.value)">${roleOptions}</select>
          ${isLocked ? `<button class="btn btn-secondary btn-sm" onclick="unlockMemberForm('${escapeHtml(m.id)}')">ปลดล็อกให้กรอกใหม่</button>` : ''}
        </div>
      </div>
    `;
  }).join('') || '<p class="shop-desc">ยังไม่มีสมาชิกที่เข้าสู่ระบบ</p>';

  listEl.innerHTML = endpointHint + rowsHtml;
}

function renderAdminRoles() {
  const listEl = document.getElementById('adminRolesList'); if (!listEl) return;
  listEl.innerHTML = (db.roles || []).map((r) => `<div class="admin-row"><div><span class="role-chip" style="border-color:${escapeHtml(r.color || '#f43f5e')};color:${escapeHtml(r.color || '#fef08a')};">${escapeHtml(r.name)}</span><code style="margin-left:8px;">Discord Role ID: ${escapeHtml(r.discordRoleId || '-')}</code></div><div class="admin-row-actions"><button class="btn btn-secondary btn-sm" onclick="startEditRole('${escapeHtml(r.id)}')">แก้ไข</button><button class="btn btn-danger btn-sm" onclick="deleteRole('${escapeHtml(r.id)}')">ลบ</button></div></div>`).join('') || '<p class="shop-desc">ยังไม่มีศ</p>';
}

function renderAdmin() {
  const { settings, announcements, submissions } = db;
  document.getElementById('cfgBrandName').value = settings.brandName; document.getElementById('cfgInviteLink').value = settings.inviteLink;
  document.getElementById('cfgBadge').value = settings.badge; document.getElementById('cfgSubtitle').value = settings.subtitle;
  document.getElementById('cfgStatMembers').value = getDisplayMemberCount(); document.getElementById('cfgStatOnline').value = settings.stats.online;
  document.getElementById('cfgQueueCapacity').value = settings.queueCapacity || 20; document.getElementById('cfgDiscordGuildId').value = settings.stats.guildId || '';
  document.getElementById('appCountBadge').textContent = submissions.filter((a) => a.status === 'pending').length;

  document.getElementById('adminAnnouncementsList').innerHTML = announcements.map((a) => `<div class="admin-row"><div class="admin-item-meta">${a.image ? `<img src="${escapeHtml(a.image)}" alt="${escapeHtml(a.title)}" class="item-thumb">` : ''}<div><span class="announcement-date" style="margin-right:8px;">${escapeHtml(a.date)}</span><strong>${escapeHtml(a.title)}</strong><div class="shop-desc">${escapeHtml(a.desc)}</div></div></div><div class="admin-row-actions"><button class="btn btn-secondary btn-sm" onclick="resendAnnouncementWebhook(${a.id})">ส่งเข้า Discord</button><button class="btn btn-danger btn-sm" onclick="deleteItem('announcements', ${a.id})">ลบ</button></div></div>`).join('') || '<p class="shop-desc">ยังไม่มีประกาศ</p>';

  document.getElementById('adminSubmissionsList').innerHTML = submissions.map((s) => {
    const isPending = s.status === 'pending';
    const label = s.status === 'confirmed' ? 'ยืนยันแล้ว' : (s.status === 'cancelled' ? 'ยกเลิกแล้ว' : 'รอตรวจสอบ');
    const actionHtml = isPending
      ? `<input type="text" id="reason-${s.id}" class="review-reason-input" placeholder="เหตุผล (ยืนยัน/ยกเลิก)" value="${escapeHtml(s.reviewReason || '')}"><button class="btn btn-primary btn-sm" onclick="reviewSubmission(${s.id}, 'confirmed')">ยืนยัน</button><button class="btn btn-danger btn-sm" onclick="reviewSubmission(${s.id}, 'cancelled')">ยกเลิก</button>`
      : `<button class="btn btn-danger btn-sm" onclick="deleteItem('submissions', ${s.id})">ลบ</button>`;
    return `<div class="admin-row"><div><strong>${escapeHtml(s.name)}</strong> (Discord: ${escapeHtml(s.discord)} / ID: <code>${escapeHtml(s.userId || '-')}</code>) <span class="status-pill status-${s.status}">${label}</span>${s.reviewReason ? `<div class="shop-desc" style="color:var(--accent-bright);">เหตุผล: ${escapeHtml(s.reviewReason)}</div>` : ''}</div><div class="admin-row-actions">${actionHtml}</div></div>`;
  }).join('') || '<p class="shop-desc">ยังไม่มีใบกรอกแบบฟอร์ม</p>';

  renderAdminMembers(); renderAdminRoles(); renderAdminDiscord(); renderAdminChats(); renderAdminAnnouncementLogs();
}

function renderAll() { renderPublic(); renderAdmin(); bindSpotlight(); bindTiltCards(); }

window.deleteItem = (collection, id) => { if (!isAdmin()) return; db[collection] = db[collection].filter((item) => item.id !== id); saveDb(); showToast('ลบข้อมูลเรียบร้อยแล้ว'); };
window.assignMemberRole = async (memberId, roleId) => {
  if (!isAdmin()) return;
  const member = db.members.find((m) => String(m.id) === String(memberId));
  if (!member) return;
  member.roleId = roleId;
  saveDb();
  await callBotEndpoint({ action: 'set_role', userId: String(memberId), roleId: String(roleId || '') });
  showToast(roleId ? 'อัปเดตยศในเว็บแล้ว' : 'ถอดยศในเว็บแล้ว');
  applyDiscordUser(currentDiscordUser);
};
window.unlockMemberForm = (memberId) => { if (!isAdmin()) return; db.submissions.forEach((s) => { if (String(s.userId) === String(memberId) && s.status === 'confirmed') s.allowResubmit = true; }); saveDb(); renderRoleFormGate(); showToast('ปลดล็อกให้สมาชิกกรอกแบบฟอร์มอีกครั้งแล้ว'); };
window.startEditRole = (roleId) => { const role = getRoleById(roleId); if (!role) return; document.getElementById('editingRoleId').value = role.id; document.getElementById('roleNameInput').value = role.name; document.getElementById('roleDiscordIdInput').value = role.discordRoleId || ''; document.getElementById('roleColorInput').value = role.color || '#f43f5e'; document.getElementById('saveRoleBtn').textContent = 'บันทึกการแก้'; document.getElementById('cancelEditRoleBtn').classList.remove('hidden'); };
document.getElementById('cancelEditRoleBtn')?.addEventListener('click', () => { document.getElementById('roleEditorForm').reset(); document.getElementById('editingRoleId').value = ''; document.getElementById('saveRoleBtn').textContent = '+ เพิ่มยศ'; document.getElementById('cancelEditRoleBtn').classList.add('hidden'); });
window.deleteRole = (roleId) => { if (!isAdmin()) return; db.roles = db.roles.filter((r) => String(r.id) !== roleId); db.members.forEach((m) => { if (String(m.roleId) === roleId) m.roleId = ''; }); saveDb(); showToast('ลบยศเรียบร้อยแล้ว'); applyDiscordUser(currentDiscordUser); };

document.getElementById('roleEditorForm').addEventListener('submit', (e) => {
  e.preventDefault(); if (!isAdmin()) return;
  const editId = document.getElementById('editingRoleId').value.trim(); const name = document.getElementById('roleNameInput').value.trim(); const discordRoleId = document.getElementById('roleDiscordIdInput').value.trim(); const color = document.getElementById('roleColorInput').value;
  if (editId) { const target = db.roles.find((r) => String(r.id) === editId); if (target) { target.name = name; target.discordRoleId = discordRoleId; target.color = color; } showToast('แก้ไขยศเรียบร้อยแล้ว'); }
  else { db.roles.push({ id: `role_${Date.now()}`, name, discordRoleId, color }); showToast('เพิ่มยศใหม่แล้ว'); }
  e.target.reset(); document.getElementById('editingRoleId').value = ''; document.getElementById('saveRoleBtn').textContent = '+ เพิ่มยศ'; document.getElementById('cancelEditRoleBtn').classList.add('hidden');
  saveDb(); applyDiscordUser(currentDiscordUser);
});

window.reviewSubmission = async (id, status) => {
  if (!isAdmin()) return; const sub = db.submissions.find((s) => s.id === id); if (!sub) return;
  const reason = (document.getElementById(`reason-${id}`)?.value || '').trim();
  if (!reason) { showToast('กรุณากรอกเหตุผลก่อนยืนยันหรือยกเลิก'); return; }
  sub.status = status; sub.reviewReason = reason;
  if (status === 'confirmed') sub.allowResubmit = false;
  saveDb(); showToast(status === 'confirmed' ? 'ยืนยันแบบฟอร์มแล้ว' : 'ยกเลิกแบบฟอร์มและบันทึกเหตุผลแล้ว'); applyDiscordUser(currentDiscordUser);
};

window.resendAnnouncementWebhook = async (id) => { if (!isAdmin()) return; const item = (db.announcements || []).find((a) => a.id === id); if (!item) return; if (!(getDiscordConfig().webhookUrl || '').trim()) { showToast('กรุณาใส่ Discord Webhook URL ก่อน'); return; } const res = await notifyDiscordAnnouncement(item); showToast(res.sent ? 'ส่งประกาศเข้าห้อง Discord แล้ว' : `ส่งไม่สำเร็จ (${res.status || res.reason || 'error'})`); };
document.getElementById('testWebhookBtn')?.addEventListener('click', async () => { if (!isAdmin()) return; const urlInput = document.getElementById('cfgAnnouncementWebhookUrl')?.value.trim() || ''; if (!urlInput) { showToast('กรุณาใส่ Discord Webhook URL ก่อนทดสอบ'); return; } db.discord = { ...getDiscordConfig(), webhookUrl: urlInput, webhookEnabled: true }; localStorage.setItem(STORAGE_KEYS.db, JSON.stringify(db)); const res = await notifyDiscordAnnouncement({ id: 'test', date: new Date().toLocaleDateString('th-TH'), title: 'ทดสอบการแจ้งเตือนจากเว็บหลังบ้าน', desc: 'Webhook พร้อมใช้งานแล้ว', image: '' }); showToast(res.sent ? 'ทดสอบส่ง Webhook สำเร็จ!' : `ทดสอบไม่สำเร็จ (${res.status || res.reason || 'error'})`); });
window.removeAdminDiscordId = (id) => { if (!isAdmin()) return; db.discord = getDiscordConfig(); db.discord.adminIds = db.discord.adminIds.filter((i) => i !== id); saveDb(); showToast('ลบ Discord ID แอดมินแล้ว'); };

function bindImagePicker({ inputId, previewBarId, previewImgId, previewNameId, clearBtnId, onChange }) {
  const input = document.getElementById(inputId), bar = document.getElementById(previewBarId), img = document.getElementById(previewImgId), nameEl = document.getElementById(previewNameId), clearBtn = document.getElementById(clearBtnId);
  const clear = () => { onChange(''); if (input) input.value = ''; if (img) img.src = ''; if (nameEl) nameEl.textContent = ''; bar?.classList.add('hidden'); };
  input?.addEventListener('change', (e) => { const file = e.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { const res = String(reader.result || ''); onChange(res); if (img) img.src = res; if (nameEl) nameEl.textContent = file.name; bar?.classList.remove('hidden'); }; reader.readAsDataURL(file); });
  clearBtn?.addEventListener('click', clear); return clear;
}
const clearAnnouncementImagePicker = bindImagePicker({ inputId: 'announcementImageInput', previewBarId: 'announcementImagePreviewBar', previewImgId: 'announcementImagePreviewImg', previewNameId: 'announcementImagePreviewName', clearBtnId: 'clearAnnouncementImageBtn', onChange: (v) => { pendingAnnouncementImage = v; } });

document.getElementById('generalSettingsForm').addEventListener('submit', (e) => { e.preventDefault(); if (!isAdmin()) return; db.settings = { ...db.settings, brandName: cfgBrandName.value.trim(), inviteLink: cfgInviteLink.value.trim(), badge: cfgBadge.value.trim(), subtitle: cfgSubtitle.value.trim(), queueCapacity: Math.max(1, Number(cfgQueueCapacity.value) || 20), stats: { ...db.settings.stats, members: cfgStatMembers.value.trim(), online: cfgStatOnline.value.trim(), membersSource: 'manual' } }; saveDb(); showToast('บันทึกการตั้งค่าหลักแล้ว'); });
document.getElementById('discordWidgetForm').addEventListener('submit', async (e) => { e.preventDefault(); if (!isAdmin()) return; db.settings.stats = { ...db.settings.stats, guildId: cfgDiscordGuildId.value.trim() }; saveDb(); await syncDiscordWidgetStats({ animate: true, notifyOnFail: true }); showToast('บันทึก Server ID และซิงก์สถิติแล้ว'); });
document.getElementById('discordSettingsForm').addEventListener('submit', async (e) => {
  e.preventDefault(); if (!isAdmin()) return;
  const rawClientId = cfgDiscordClientId.value.trim();
  const normalizedId = normalizeDiscordClientId(rawClientId);
  const fallbackId = normalizeDiscordClientId(DEFAULT_DISCORD_CLIENT_ID);
  db.discord = {
    ...getDiscordConfig(),
    clientId: normalizedId || fallbackId || '',
    enabled: cfgDiscordEnabled.value === 'true',
    webhookUrl: cfgAnnouncementWebhookUrl.value.trim(),
    chatWebhookUrl: cfgChatWebhookUrl.value.trim(),
    roleSyncEndpoint: cfgRoleSyncEndpoint.value.trim(),
    roleSyncSecret: cfgRoleSyncSecret.value.trim(),
    webhookEnabled: cfgAnnouncementWebhookEnabled.checked,
    requireGuildForForm: cfgRequireGuildForForm.checked
  };
  saveDb();
  await syncRemoteMembers({ forceAdminRender: true, notifyError: true });
  showToast(rawClientId && !normalizedId ? 'บันทึกแล้ว แต่ Client ID ต้องเป็นตัวเลข 15-22 หลักเท่านั้น' : 'บันทึกการตั้งค่า Discord แล้ว');
});
document.getElementById('addAdminIdForm').addEventListener('submit', (e) => { e.preventDefault(); if (!isAdmin()) return; const id = adminDiscordIdInput.value.trim(); if (!id) return; const cfg = getDiscordConfig(); if (!cfg.adminIds.includes(id)) { cfg.adminIds.push(id); db.discord = cfg; saveDb(); showToast('เพิ่ม Discord ID แอดมินแล้ว'); } e.target.reset(); });

document.getElementById('addAnnouncementForm').addEventListener('submit', async (e) => {
  e.preventDefault(); if (!isAdmin()) return; const item = { id: Date.now(), date: announcementDateInput.value.trim(), title: announcementTitleInput.value.trim(), desc: announcementDescInput.value.trim(), image: pendingAnnouncementImage };
  db.announcements.unshift(item);
  try { saveDb(); e.target.reset(); clearAnnouncementImagePicker(); } catch { db.announcements.shift(); showToast('รูปใหญ่เกินไป'); return; }
  const notify = await notifyDiscordAnnouncement(item);
  showToast(notify.sent ? 'ลงประกาศและแจ้งเตือนเข้าห้อง Discord แล้ว' : 'ลงประกาศแล้ว (ไม่ได้ส่งแจ้งเตือนเข้า Discord)');
});

document.getElementById('roleRequestForm').addEventListener('submit', (e) => {
  e.preventDefault(); const cfg = getDiscordConfig();
  if (!currentDiscordUser?.id) { showToast('กรุณาเข้าสู่ระบบ Discord ก่อนกรอกแบบฟอร์ม'); return; }
  if (cfg.requireGuildForForm && !isUserInTargetGuild()) { showToast('คุณต้องอยู่ในเซิร์ฟเวอร์ Discord ของโรงเรียนก่อน'); return; }
  if (hasConfirmedSubmission(currentDiscordUser.id)) { showToast('แบบฟอร์มของคุณได้รับการยืนยันแล้ว ไม่สามารถกรอกซ้ำได้'); renderRoleFormGate(); return; }
  if (db.submissions.filter((s) => s.status === 'pending').length >= (Number(db.settings.queueCapacity) || 20)) { showToast('คิวเต็มชั่วคราว'); return; }
  db.submissions.unshift({ id: Date.now(), status: 'pending', allowResubmit: false, userId: String(currentDiscordUser.id), name: rfName.value.trim(), discord: rfDiscord.value.trim(), roleId: '', reason: '', reviewReason: '' });
  e.target.reset(); saveDb(); showToast('ส่งแบบฟอร์มเรียบร้อยแล้ว');
});

document.querySelectorAll('.subtab-btn').forEach((btn) => btn.addEventListener('click', () => {
  document.querySelectorAll('.subtab-btn').forEach((b) => b.classList.remove('active')); document.querySelectorAll('.admin-panel').forEach((p) => p.classList.remove('active'));
  btn.classList.add('active'); const subtab = btn.dataset.subtab; document.getElementById(`subtab-${subtab}`).classList.add('active');
  if (subtab === 'members' && isAdmin()) { renderAdminMembers(); syncRemoteMembers({ forceAdminRender: true }); }
  if (subtab === 'chats' && isAdmin()) { const uid = activeAdminChatUserId || Object.keys(db.chats || {})[0] || ''; if (uid) { activeAdminChatUserId = uid; if (markThreadReadByAdmin(uid)) saveDb(); } }
}));
document.getElementById('exportJsonBtn').addEventListener('click', () => { const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'looney-school-backup.json'; a.click(); showToast('ดาวน์โหลดไฟล์สำรอง JSON แล้ว'); });
document.getElementById('importJsonInput').addEventListener('change', (e) => { const file = e.target.files?.[0]; if (!file || !isAdmin()) return; const reader = new FileReader(); reader.onload = () => { try { db = { ...structuredClone(DEFAULT_DB), ...JSON.parse(reader.result) }; saveDb(); showToast('นำเข้าข้อมูล JSON สำเร็จ'); } catch { showToast('ไฟล์ JSON ไม่ถูกต้อง'); } }; reader.readAsText(file); });
document.getElementById('resetAllDataBtn').addEventListener('click', () => { if (!isAdmin()) return; db = structuredClone(DEFAULT_DB); saveDb(); showToast('รีเซ็ตข้อมูลทั้งหมดแล้ว'); });

function applyMedia(media) { document.documentElement.style.setProperty('--bg-image', media.bg ? `url("${media.bg}")` : 'none'); if (media.logo && navLogoImg) { navLogoImg.src = media.logo; navLogoImg.style.display = 'block'; } if (media.avatar && avatarImg) avatarImg.src = media.avatar; }
function bindMediaUpload(inputId, key, label) { document.getElementById(inputId).addEventListener('change', (e) => { if (!isAdmin()) { showToast('เฉพาะแอดมินเท่านั้น'); return; } const file = e.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { const current = JSON.parse(localStorage.getItem(STORAGE_KEYS.media) || '{}'); current[key] = reader.result; try { localStorage.setItem(STORAGE_KEYS.media, JSON.stringify(current)); } catch {} applyMedia({ ...DEFAULT_MEDIA, ...current }); showToast(`อัปเดต${label}แล้ว`); }; reader.readAsDataURL(file); }); }
bindMediaUpload('bgUpload', 'bg', 'รูปพื้นหลัง'); bindMediaUpload('logoUpload', 'logo', 'โลโก้'); bindMediaUpload('avatarUpload', 'avatar', 'รูปโปรไฟล์');
document.getElementById('resetImagesBtn').addEventListener('click', () => { if (!isAdmin()) return; localStorage.removeItem(STORAGE_KEYS.media); applyMedia(DEFAULT_MEDIA); showToast('รีเซ็ตรูปทั้งหมดแล้ว'); });
document.getElementById('copyIpBtn').addEventListener('click', () => { navigator.clipboard?.writeText(db.settings.inviteLink).catch(() => {}); showToast(`คัดลอก "${db.settings.inviteLink}" แล้ว`); });

const scrollProgress = document.getElementById('scrollProgress');
window.addEventListener('scroll', () => { if (!scrollProgress) return; const max = document.documentElement.scrollHeight - window.innerHeight; scrollProgress.style.width = `${max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0}%`; }, { passive: true });
document.querySelectorAll('.mobile-nav-btn').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.mobileTab)));
document.addEventListener('pointerdown', (e) => { const btn = e.target.closest('.btn'); if (!btn || btn.disabled) return; const rect = btn.getBoundingClientRect(); const size = Math.max(rect.width, rect.height); const wave = document.createElement('span'); wave.className = 'ripple-wave'; wave.style.width = wave.style.height = `${size}px`; wave.style.left = `${e.clientX - rect.left - size / 2}px`; wave.style.top = `${e.clientY - rect.top - size / 2}px`; btn.appendChild(wave); wave.addEventListener('animationend', () => wave.remove(), { once: true }); });

/* ==================== Starfield & Christmas Snowfall ==================== */
function initStarfield() {
  const canvas = document.getElementById('starfieldCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w = (canvas.width = window.innerWidth);
  let h = (canvas.height = window.innerHeight);
  const stars = Array.from({ length: 58 }, () => ({
    x: Math.random() * w, y: Math.random() * h,
    r: Math.random() * 1.45 + 0.35,
    vx: (Math.random() - 0.5) * 0.22, vy: (Math.random() - 0.5) * 0.22,
    alpha: Math.random() * 0.65 + 0.2
  }));
  window.addEventListener('resize', () => { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; });
  function draw() {
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      s.x = (s.x + s.vx + w) % w; s.y = (s.y + s.vy + h) % h;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(254, 240, 138, ${s.alpha})`; ctx.fill();
    }
    requestAnimationFrame(draw);
  }
  draw();
}

function initSnowfall() {
  const canvas = document.getElementById('snowCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w = (canvas.width = window.innerWidth);
  let h = (canvas.height = window.innerHeight);
  const flakes = Array.from({ length: 90 }, () => ({
    x: Math.random() * w, y: Math.random() * h,
    r: Math.random() * 3.2 + 1.1,
    speedY: Math.random() * 1.1 + 0.45,
    sway: Math.random() * Math.PI * 2,
    swaySpeed: Math.random() * 0.018 + 0.008,
    alpha: Math.random() * 0.65 + 0.25,
    isSparkle: Math.random() < 0.14
  }));
  window.addEventListener('resize', () => { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; });
  function draw() {
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.y += f.speedY;
      f.sway += f.swaySpeed;
      f.x += Math.sin(f.sway) * 0.65;
      if (f.y > h + 10) { f.y = -12; f.x = Math.random() * w; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = f.isSparkle ? `rgba(253, 224, 71, ${f.alpha})` : `rgba(255, 255, 255, ${f.alpha})`;
      ctx.fill();
    }
    requestAnimationFrame(draw);
  }
  draw();
}

window.addEventListener('load', async () => {
  initStarfield();
  initSnowfall();
  const savedMedia = JSON.parse(localStorage.getItem(STORAGE_KEYS.media) || '{}');
  applyMedia({ ...DEFAULT_MEDIA, ...savedMedia });
  renderAll();
  syncAdminUI();
  await handleDiscordCallback();
  await syncRemoteMembers();
  await syncDiscordWidgetStats({ animate: false });
});
window.addEventListener('resize', () => moveIndicator(document.querySelector('.nav-item.active')));
setInterval(() => syncDiscordWidgetStats({ animate: false }), 60000);
