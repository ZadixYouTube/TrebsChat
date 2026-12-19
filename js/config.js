const SUPABASE_URL = 'https://tbkqkozxghopwsajtbeg.supabase.co';
const SUPABASE_KEY = 'sb_publishable_azLi6g1BLT7qtHbo00-5NA_h0GxBFjK';
const APP_VERSION = '0.0.31';
const CALL_MILE_PER_MINUTE = 0.12;
const MILE_TO_TREB_RATE = 25;
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const PREMIUM_MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
const ONLINE_WINDOW_MS = 65000;
const OFFICIAL_CHANNEL_NAME = 'Новости Trebs Chat';
const CHANNEL_REACTIONS = ['👍', '❤️', '🔥', '🎉', '👏'];
const PREMIUM_REACTIONS = ['💎', '⚡', '🚀', '👑', '🌟'];
const PREMIUM_PLANS = [
  { months: 1, days: 30, price: 499, label: '1 месяц', discount: 0, badge: '' },
  { months: 3, days: 90, price: 1299, label: '3 месяца', discount: 13.2, badge: '−13%' },
  { months: 6, days: 180, price: 2399, label: '6 месяцев', discount: 19.9, badge: '−20%' },
  { months: 12, days: 360, price: 4599, label: '12 месяцев', discount: 23.2, badge: '−23%' }
];
const DEFAULT_CUSTOM_THEME = {
  bg: '#0c0716',
  surface: '#140d24',
  surface2: '#1d1433',
  border: '#2d204d',
  text: '#f3effc',
  muted: '#9c8ec0',
  accent: '#7c3aed',
  bubbleOut: '#7c3aed',
  bubbleIn: '#1b1330'
};

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' }
];

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const state = {
  user: null,
  profile: null,
  isRegister: false,
  mfaFactorId: null,
  mfaChallengeId: null,
  mfaEnrollId: null,
  pendingVerifyEmail: '',
  pendingVerifyUsername: '',
  pendingVerifyDisplayName: '',
  pendingResetEmail: '',
  rooms: [],
  profilesMap: new Map(),
  contactsSet: new Set(),
  mutedRooms: new Set(JSON.parse(localStorage.getItem('trebs_muted_rooms') || '[]')),
  activeRoomId: null,
  activeFilter: 'all',
  searchQuery: '',
  messages: [],
  viewsMap: new Map(),
  reactionsMap: new Map(),
  silentPostMode: false,
  mediaRecorder: null,
  recordChunks: [],
  recordMode: null,
  pc: null,
  localStream: null,
  screenStream: null,
  callRoomId: null,
  callPeerId: null,
  callStartTime: null,
  callTimerInterval: null,
  callRewardInterval: null,
  callPollInterval: null,
  callRingTimeout: null,
  callConnectTimeout: null,
  callSinceIso: null,
  callWasConnected: false,
  callIsIncoming: false,
  callIsVideo: false,
  remoteHasVideo: false,
  seenSignalIds: new Set(),
  presenceInterval: null,
  realtimeChannel: null,
  isMuted: false,
  isCamOff: true,
  isScreenSharing: false,
  pendingOffer: null,
  pendingIceCandidates: []
};

const el = (id) => document.getElementById(id);

function showToast(title, text, onClick) {
  const container = el('toast-container');
  const item = document.createElement('div');
  item.className = 'toast';
  const t = document.createElement('strong');
  t.textContent = title;
  const s = document.createElement('span');
  s.textContent = text;
  item.appendChild(t);
  item.appendChild(s);
  if (onClick) item.onclick = () => { onClick(); item.remove(); };
  container.appendChild(item);
  setTimeout(() => item.remove(), 5000);
}

function setAuthMessages(errText, infoText) {
  el('auth-error').textContent = errText || '';
  el('auth-info').textContent = infoText || '';
}

function showAuthPane(pane) {
  el('auth-tabs').classList.toggle('hidden', pane !== 'form');
  el('auth-form').classList.toggle('hidden', pane !== 'form');
  el('mfa-verify-box').classList.toggle('hidden', pane !== 'mfa');
  el('email-verify-box').classList.toggle('hidden', pane !== 'verify');
  el('reset-request-box').classList.toggle('hidden', pane !== 'reset-request');
  el('reset-confirm-box').classList.toggle('hidden', pane !== 'reset-confirm');
}

function openModal(id) {
  el(id).classList.remove('hidden');
}

function closeModal(id) {
  el(id).classList.add('hidden');
  if (id === 'lightbox-modal') {
    const vid = el('lightbox-video');
    vid.pause();
    vid.src = '';
  }
}

function closeAllModals() {
  document.querySelectorAll('.modal').forEach((m) => {
    if (!m.classList.contains('hidden')) closeModal(m.id);
  });
}

function isUserPremium(profile) {
  if (!profile?.premium_until) return false;
  return new Date(profile.premium_until).getTime() > Date.now();
}

function formatPremiumUntil(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

function getPremiumBadgeEmoji(profile) {
  if (!isUserPremium(profile)) return '';
  return profile.premium_badge_emoji || '⭐';
}

function appendPremiumBadge(container, profile) {
  if (!container) return;
  const old = container.querySelector('.premium-badge');
  if (old) old.remove();
  if (!isUserPremium(profile)) return;
  const badge = document.createElement('span');
  badge.className = 'premium-badge';
  badge.title = 'Trebs Premium';
  badge.textContent = getPremiumBadgeEmoji(profile);
  container.appendChild(badge);
}

function clearCustomThemeVars() {
  const keys = ['--bg', '--surface', '--surface-2', '--border', '--text', '--muted', '--accent', '--accent-hover', '--bubble-out', '--bubble-in'];
  keys.forEach((k) => document.body.style.removeProperty(k));
}

function applyCustomThemeVars(ct) {
  const c = { ...DEFAULT_CUSTOM_THEME, ...(ct || {}) };
  document.body.style.setProperty('--bg', c.bg);
  document.body.style.setProperty('--surface', c.surface);
  document.body.style.setProperty('--surface-2', c.surface2);
  document.body.style.setProperty('--border', c.border);
  document.body.style.setProperty('--text', c.text);
  document.body.style.setProperty('--muted', c.muted);
  document.body.style.setProperty('--accent', c.accent);
  document.body.style.setProperty('--accent-hover', c.accent);
  document.body.style.setProperty('--bubble-out', c.bubbleOut);
  document.body.style.setProperty('--bubble-in', c.bubbleIn);
}

function applyTheme(theme) {
  const t = theme || localStorage.getItem('trebs_theme') || 'purple';
  if (t === 'custom') {
    let ct = state.profile?.custom_theme || null;
    if (!ct) {
      try { ct = JSON.parse(localStorage.getItem('trebs_custom_theme') || 'null'); } catch (e) { ct = null; }
    }
    if (ct && isUserPremium(state.profile)) {
      document.body.setAttribute('data-theme', 'custom');
      localStorage.setItem('trebs_theme', 'custom');
      localStorage.setItem('trebs_custom_theme', JSON.stringify(ct));
      applyCustomThemeVars(ct);
    } else {
      clearCustomThemeVars();
      document.body.setAttribute('data-theme', 'purple');
      localStorage.setItem('trebs_theme', 'purple');
    }
  } else {
    clearCustomThemeVars();
    document.body.setAttribute('data-theme', t);
    localStorage.setItem('trebs_theme', t);
  }
  const active = document.body.getAttribute('data-theme') || 'purple';
  document.querySelectorAll('.theme-chip').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === active);
  });
}

function applyProfileBg(node, bgValue) {
  if (!node) return;
  if (!bgValue) {
    node.style.backgroundImage = '';
    node.style.backgroundColor = '';
    node.classList.remove('has-custom-bg');
    return;
  }
  node.classList.add('has-custom-bg');
  const val = String(bgValue).trim();
  if (/^https?:\/\//i.test(val)) {
    node.style.backgroundColor = '';
    node.style.backgroundImage = `linear-gradient(180deg, rgba(10, 8, 18, 0.55), rgba(10, 8, 18, 0.78)), url("${val}")`;
    return;
  }
  const [c1, c2] = parseBannerColors(val);
  if (c1 === c2) {
    node.style.backgroundImage = '';
    node.style.backgroundColor = c1;
  } else {
    node.style.backgroundColor = c1;
    node.style.backgroundImage = `linear-gradient(160deg, ${c1}, ${c2})`;
  }
}

async function isAnimatedMedia(file) {
  if (!file) return false;
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  if (type === 'image/gif' || name.endsWith('.gif')) return true;
  if (type.startsWith('video/') || name.endsWith('.mp4') || name.endsWith('.webm')) return true;
  if (type === 'image/webp' || name.endsWith('.webp')) {
    try {
      const buf = new Uint8Array(await file.slice(0, 256).arrayBuffer());
      const str = String.fromCharCode(...buf);
      if (str.includes('ANIM')) return true;
    } catch (e) {}
  }
  return false;
}

function parseBannerColors(val) {
  if (!val) return ['#7c3aed', '#7c3aed'];
  const parts = String(val).split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) return [parts[0], parts[1]];
  return [parts[0], parts[0]];
}

function applyBannerStyle(node, bannerUrl, bannerColor) {
  if (!node) return;
  if (bannerUrl) {
    node.style.backgroundColor = '';
    node.style.backgroundImage = `url("${bannerUrl}")`;
    return;
  }
  const [c1, c2] = parseBannerColors(bannerColor);
  if (c1 === c2) {
    node.style.backgroundImage = '';
    node.style.backgroundColor = c1;
  } else {
    node.style.backgroundColor = c1;
    node.style.backgroundImage = `linear-gradient(90deg, ${c1}, ${c2})`;
  }
}

function autoResizeMsgInput() {
  const input = el('msg-input');
  if (!input) return;
  input.style.height = 'auto';
  const maxH = 100;
  if (input.scrollHeight <= maxH) {
    input.style.height = Math.max(40, input.scrollHeight) + 'px';
    input.style.overflowY = 'hidden';
  } else {
    input.style.height = maxH + 'px';
    input.style.overflowY = 'auto';
  }
}

function isOnline(lastSeen) {
  if (!lastSeen) return false;
  return Date.now() - new Date(lastSeen).getTime() < ONLINE_WINDOW_MS;
}

function formatDateDivider(iso) {
  const d = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = (today - target) / 86400000;
  if (diff === 0) return 'Сегодня';
  if (diff === 1) return 'Вчера';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function renderAvatar(node, data, fallbackName) {
  if (!node) return;
  const label = (fallbackName || data?.display_name || data?.username || 'U').trim();
  node.style.backgroundImage = '';
  node.textContent = '';
  node.style.backgroundColor = data?.avatar_color || '#7c3aed';
  if (data?.avatar_url) {
    node.style.backgroundImage = `url("${data.avatar_url}")`;
  } else {
    node.textContent = data?.avatar_emoji || label.charAt(0).toUpperCase();
  }
}

function getOtherMemberId(room) {
  if (!room || room.is_group || room.is_channel) return null;
  const other = (room.members || []).find((m) => m.user_id !== state.user.id);
  return other ? other.user_id : null;
}

function getRoomDisplay(room) {
  if (room.is_channel || room.is_group) {
    return {
      title: room.name || 'Чат',
      avatarData: room,
      online: false,
      subtitle: room.is_channel
        ? `${room.is_public ? 'Публичный канал' : 'Приватный канал'} • ${(room.members || []).length} подп.`
        : `${(room.members || []).length} участн.`
    };
  }
  const otherId = getOtherMemberId(room);
  const p = state.profilesMap.get(otherId);
  const online = isOnline(p?.last_seen);
  return {
    title: p?.display_name || p?.username || room.name || 'Личный чат',
    avatarData: p || {},
    online,
    subtitle: `${p?.username ? '@' + p.username.replace(/^@/, '') + ' • ' : ''}${online ? 'в сети' : 'не в сети'}`
  };
}

function getMyRoleInRoom(room) {
  if (!room) return 'member';
  if (room.created_by === state.user.id) return 'owner';
  const mem = (room.members || []).find((m) => m.user_id === state.user.id);
  return mem?.role || 'member';
}

function isChannelAdmin(room) {
  if (!room || !room.is_channel) return false;
  const role = getMyRoleInRoom(room);
  return role === 'owner' || role === 'admin';
}

async function pingPresence() {
  if (!state.user) return;
  await sb.from('profiles').update({ last_seen: new Date().toISOString() }).eq('id', state.user.id);
}