const SUPABASE_URL = 'https://tbkqkozxghopwsajtbeg.supabase.co';
const SUPABASE_KEY = 'sb_publishable_azLi6g1BLT7qtHbo00-5NA_h0GxBFjK';
const APP_VERSION = '0.0.27';
const CALL_MILE_PER_MINUTE = 0.12;
const MILE_TO_TREB_RATE = 25;
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const ONLINE_WINDOW_MS = 65000;
const OFFICIAL_CHANNEL_NAME = 'Новости Trebs Chat';
const CHANNEL_REACTIONS = ['👍', '❤️', '🔥', '🎉', '👏'];

const RANDOM_EMOJIS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐙', '🦄', '🐝', '🦉', '🐳', '😎', '🚀', '⚡', '💎'];
const RANDOM_COLORS = ['#7c3aed', '#2563eb', '#e11d48', '#16a34a', '#d97706', '#0891b2', '#9333ea', '#db2777'];
const BANNER_COLORS = [
  'linear-gradient(135deg, #7c3aed, #2563eb)',
  'linear-gradient(135deg, #e11d48, #f97316)',
  'linear-gradient(135deg, #16a34a, #0d9488)',
  'linear-gradient(135deg, #0f172a, #334155)',
  'linear-gradient(135deg, #db2777, #9333ea)'
];

const SVG = {
  bell: `<svg class="ui-svg" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`,
  bellOff: `<svg class="ui-svg" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="m2 2 20 20"/></svg>`,
  bellOffSm: `<svg class="ui-svg-sm" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="m2 2 20 20"/></svg>`,
  eye: `<svg class="ui-svg-sm" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>`,
  pin: `<svg class="ui-svg-sm" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><line x1="12" x2="12" y1="17" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>`,
  trash: `<svg class="ui-svg-sm" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
  file: `<svg class="ui-svg" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg>`,
  megaphone: `<svg class="ui-svg" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>`,
  users: `<svg class="ui-svg" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  x: `<svg class="ui-svg-sm" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`
};

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const state = {
  user: null,
  profile: null,
  profilesById: {},
  rooms: [],
  roomMembersByRoom: {},
  roomReadByRoom: {},
  contacts: [],
  currentRoomId: null,
  filter: 'all',
  search: '',
  messagesByRoom: {},
  viewsByMessage: {},
  myViewedMessages: new Set(),
  reactionsByMessage: {},
  unreadByRoom: {},
  mutedChannels: new Set(JSON.parse(localStorage.getItem('trebs_muted_channels') || '[]')),
  silentPost: false,
  editingChannelBannerColor: null,
  editingChannelBannerUrl: null,
  editingChannelAvatarUrl: null,
  pc: null,
  localStream: null,
  callRoomId: null,
  callPeerId: null,
  callTimer: null,
  callSeconds: 0,
  callRewardInterval: null,
  isMuted: false,
  isCamOff: false,
  voiceRecorder: null,
  voiceChunks: [],
  voiceTimer: null,
  voiceSeconds: 0,
  circleStream: null,
  circleRecorder: null,
  circleChunks: [],
  circleBlob: null,
  circleTimer: null,
  circleSeconds: 0,
  syncTimer: null,
  presenceTimer: null
};

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isOnline(profile) {
  if (!profile?.last_seen) return false;
  return Date.now() - new Date(profile.last_seen).getTime() < ONLINE_WINDOW_MS;
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function formatDateLabel(iso) {
  const d = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((today - target) / 86400000);
  if (diffDays === 0) return 'Сегодня';
  if (diffDays === 1) return 'Вчера';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function playNotifBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 660;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch {}
}

function showToast(title, body, onClick) {
  const box = $('toast-container');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<div class="toast-title">${escapeHtml(title)}</div><div class="toast-body">${escapeHtml(body)}</div>`;
  el.onclick = () => {
    el.remove();
    if (onClick) onClick();
  };
  box.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

function renderAvatar(el, { avatar_url, avatar_emoji, avatar_color, fallbackSvg, fallbackText = '💬' }) {
  if (!el) return;
  el.innerHTML = '';
  el.style.background = avatar_color || 'var(--accent)';
  if (avatar_url) {
    const img = document.createElement('img');
    img.src = avatar_url;
    el.appendChild(img);
  } else if (fallbackSvg) {
    el.innerHTML = fallbackSvg;
  } else {
    el.textContent = avatar_emoji || fallbackText;
  }
}

function applyTheme(theme) {
  const t = theme || localStorage.getItem('trebs_theme') || 'purple';
  document.documentElement.setAttribute('data-theme', t);
  localStorage.setItem('trebs_theme', t);
  document.querySelectorAll('.theme-chip').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === t);
  });
}

let authMode = 'login';
let pendingMfaFactorId = null;

document.querySelectorAll('.auth-tab').forEach((tab) => {
  tab.onclick = () => {
    authMode = tab.dataset.tab;
    document.querySelectorAll('.auth-tab').forEach((t) => t.classList.toggle('active', t === tab));
    $('auth-submit-btn').textContent = authMode === 'login' ? 'Войти' : 'Создать аккаунт';
  };
});

$('auth-form').onsubmit = async (e) => {
  e.preventDefault();
  const email = $('auth-email').value.trim();
  const password = $('auth-password').value;
  $('auth-status').textContent = 'Проверка...';

  if (authMode === 'login') {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      $('auth-status').textContent = error.message;
      return;
    }
    const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
      const { data: factors } = await sb.auth.mfa.listFactors();
      const totp = factors?.totp?.[0];
      if (totp) {
        pendingMfaFactorId = totp.id;
        $('auth-form').classList.add('hidden');
        $('auth-tabs').classList.add('hidden');
        $('auth-mfa-box').classList.remove('hidden');
        $('auth-status').textContent = 'Требуется код 2FA';
        return;
      }
    }
    await onSignedIn(data.user);
  } else {
    const { data, error } = await sb.auth.signUp({ email, password });
    if (error) {
      $('auth-status').textContent = error.message;
      return;
    }
    if (!data.session) {
      $('auth-status').textContent = 'Проверьте почту для подтверждения аккаунта!';
      return;
    }
    await onSignedIn(data.user);
  }
};

$('auth-mfa-submit').onclick = async () => {
  const code = $('auth-mfa-code').value.trim();
  const { data: chal, error: cErr } = await sb.auth.mfa.challenge({ factorId: pendingMfaFactorId });
  if (cErr) {
    $('auth-status').textContent = cErr.message;
    return;
  }
  const { error: vErr } = await sb.auth.mfa.verify({ factorId: pendingMfaFactorId, challengeId: chal.id, code });
  if (vErr) {
    $('auth-status').textContent = 'Неверный код 2FA';
    return;
  }
  const { data: { user } } = await sb.auth.getUser();
  await onSignedIn(user);
};

async function onSignedIn(user) {
  state.user = user;
  const { data: prof } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (!prof || !prof.username) {
    $('auth-form').classList.add('hidden');
    $('auth-tabs').classList.add('hidden');
    $('auth-mfa-box').classList.add('hidden');
    $('auth-username-box').classList.remove('hidden');
    $('auth-status').textContent = '';
    return;
  }
  state.profile = prof;
  await startApp();
}

$('save-username-btn').onclick = async () => {
  let username = $('setup-username').value.trim().replace(/^@+/, '');
  const displayName = $('setup-display-name').value.trim() || username;
  if (!username) return ($('auth-status').textContent = 'Введите @username');

  const emoji = RANDOM_EMOJIS[Math.floor(Math.random() * RANDOM_EMOJIS.length)];
  const color = RANDOM_COLORS[Math.floor(Math.random() * RANDOM_COLORS.length)];

  const { data, error } = await sb.from('profiles').upsert({
    id: state.user.id,
    username,
    display_name: displayName,
    avatar_emoji: emoji,
    avatar_color: color,
    banner_color: BANNER_COLORS[0],
    last_seen: new Date().toISOString()
  }).select().single();

  if (error) {
    $('auth-status').textContent = error.message;
    return;
  }
  state.profile = data;
  await startApp();
};

async function startApp() {
  $('auth-screen').classList.add('hidden');
  $('app-shell').classList.remove('hidden');
  $('app-ver-badge').textContent = APP_VERSION;

  updateMyProfileUI();
  await ensureOfficialChannel();
  await loadAllProfiles();
  await loadContacts();
  await loadRooms();

  const defaultRoom = state.rooms.find((r) => r.name === OFFICIAL_CHANNEL_NAME) || state.rooms[0];
  if (defaultRoom) await selectRoom(defaultRoom.id);

  await updatePresence();
  if (state.presenceTimer) clearInterval(state.presenceTimer);
  state.presenceTimer = setInterval(updatePresence, 20000);

  if (state.syncTimer) clearInterval(state.syncTimer);
  state.syncTimer = setInterval(syncAll, 3000);

  setupRealtime();
}

async function updatePresence() {
  if (!state.user) return;
  const now = new Date().toISOString();
  await sb.from('profiles').update({ last_seen: now }).eq('id', state.user.id);
  if (state.profile) state.profile.last_seen = now;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state.user) {
    updatePresence();
    syncAll();
  }
});

function updateMyProfileUI() {
  if (!state.profile) return;
  $('my-display-name').textContent = state.profile.display_name || state.profile.username;
  $('my-username').textContent = '@' + state.profile.username;
  $('treb-balance').textContent = Number(state.profile.coins || 0).toFixed(2);
  $('mile-balance').textContent = Number(state.profile.mile_coins || 0).toFixed(2);
  renderAvatar($('my-avatar'), state.profile);
}

async function ensureOfficialChannel() {
  const { data: existing } = await sb
    .from('rooms')
    .select('*')
    .eq('name', OFFICIAL_CHANNEL_NAME)
    .eq('is_channel', true)
    .maybeSingle();

  if (!existing) {
    const { data: created } = await sb
      .from('rooms')
      .insert({
        name: OFFICIAL_CHANNEL_NAME,
        is_channel: true,
        is_group: false,
        is_public: true,
        show_views: true,
        sign_messages: false,
        description: 'Официальный канал новостей Trebs Chat',
        channel_username: 'trebs_news',
        created_by: state.user.id
      })
      .select()
      .single();
    if (created) {
      await sb.from('room_members').upsert({ room_id: created.id, user_id: state.user.id, role: 'owner' });
    }
  } else {
    await sb.from('room_members').upsert(
      { room_id: existing.id, user_id: state.user.id, role: existing.created_by === state.user.id ? 'owner' : 'member' },
      { onConflict: 'room_id,user_id', ignoreDuplicates: true }
    );
  }
}

async function loadAllProfiles() {
  const { data } = await sb.from('profiles').select('*');
  state.profilesById = {};
  (data || []).forEach((p) => {
    state.profilesById[p.id] = p;
    if (p.id === state.user?.id) state.profile = p;
  });
  updateMyProfileUI();
}

async function loadContacts() {
  const { data } = await sb.from('contacts').select('contact_id').eq('user_id', state.user.id);
  state.contacts = (data || []).map((c) => c.contact_id);
}

async function loadRooms() {
  const { data: myMem } = await sb.from('room_members').select('room_id').eq('user_id', state.user.id);
  const myRoomIds = (myMem || []).map((m) => m.room_id);

  const { data: publicChannels } = await sb.from('rooms').select('*').eq('is_channel', true).eq('is_public', true);
  let myRooms = [];
  if (myRoomIds.length) {
    const { data } = await sb.from('rooms').select('*').in('id', myRoomIds);
    myRooms = data || [];
  }

  const map = {};
  [...myRooms, ...(publicChannels || [])].forEach((r) => (map[r.id] = r));
  state.rooms = Object.values(map);

  const allIds = state.rooms.map((r) => r.id);
  if (allIds.length) {
    const { data: allMembers } = await sb.from('room_members').select('*').in('room_id', allIds);
    state.roomMembersByRoom = {};
    state.roomReadByRoom = {};
    (allMembers || []).forEach((m) => {
      if (!state.roomMembersByRoom[m.room_id]) state.roomMembersByRoom[m.room_id] = [];
      state.roomMembersByRoom[m.room_id].push(m);
      if (m.user_id !== state.user.id && m.last_read_at) {
        const prev = state.roomReadByRoom[m.room_id];
        if (!prev || new Date(m.last_read_at) > new Date(prev)) {
          state.roomReadByRoom[m.room_id] = m.last_read_at;
        }
      }
    });
  }

  renderChatList();
}

function getDmPartner(room) {
  if (!room || room.is_group || room.is_channel) return null;
  const members = state.roomMembersByRoom[room.id] || [];
  const other = members.find((m) => m.user_id !== state.user.id);
  if (other && state.profilesById[other.user_id]) return state.profilesById[other.user_id];
  if (room.created_by && room.created_by !== state.user.id && state.profilesById[room.created_by]) {
    return state.profilesById[room.created_by];
  }
  return null;
}

function getMyRoleInRoom(room) {
  if (!room) return 'member';
  if (room.created_by === state.user.id) return 'owner';
  const mem = (state.roomMembersByRoom[room.id] || []).find((m) => m.user_id === state.user.id);
  return mem?.role || 'member';
}

function isChannelAdmin(room) {
  if (!room?.is_channel) return false;
  const role = getMyRoleInRoom(room);
  return role === 'owner' || role === 'admin';
}

function isRoomSubscribed(roomId) {
  return (state.roomMembersByRoom[roomId] || []).some((m) => m.user_id === state.user.id);
}

document.querySelectorAll('.pill').forEach((p) => {
  p.onclick = () => {
    state.filter = p.dataset.filter;
    document.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
    renderChatList();
  };
});

$('search-input').oninput = (e) => {
  state.search = e.target.value.trim().toLowerCase();
  renderChatList();
};

function renderChatList() {
  const box = $('chat-list');
  box.innerHTML = '';

  if (state.filter === 'contacts') {
    const list = Object.values(state.profilesById).filter((p) => {
      if (p.id === state.user.id || !p.username) return false;
      if (!state.search) return true;
      return (p.display_name || '').toLowerCase().includes(state.search) || (p.username || '').toLowerCase().includes(state.search);
    });
    list.sort((a, b) => {
      const aSaved = state.contacts.includes(a.id) ? 1 : 0;
      const bSaved = state.contacts.includes(b.id) ? 1 : 0;
      return bSaved - aSaved;
    });
    list.forEach((p) => {
      const item = document.createElement('div');
      item.className = 'chat-item';
      const av = document.createElement('div');
      av.className = 'avatar-md';
      renderAvatar(av, p);
      const online = isOnline(p);
      item.innerHTML = `
        <div class="chat-item-body">
          <div class="chat-item-top">
            <span class="chat-item-name">${escapeHtml(p.display_name || p.username)}</span>
          </div>
          <div class="chat-item-sub">
            <span class="status-dot ${online ? 'online' : 'offline'}"></span>
            <span>@${escapeHtml(p.username)} • ${online ? 'в сети' : 'не в сети'}</span>
          </div>
        </div>
      `;
      item.prepend(av);
      item.onclick = () => openOrCreateDm(p.id);
      box.appendChild(item);
    });
    return;
  }

  const filtered = state.rooms.filter((r) => {
    if (state.filter === 'dm' && (r.is_group || r.is_channel)) return false;
    if (state.filter === 'group' && !r.is_group) return false;
    if (state.filter === 'channel' && !r.is_channel) return false;
    const partner = getDmPartner(r);
    const title = partner ? (partner.display_name || partner.username) : r.name;
    if (state.search && !title.toLowerCase().includes(state.search)) return false;
    return true;
  });

  filtered.sort((a, b) => {
    if (a.name === OFFICIAL_CHANNEL_NAME) return -1;
    if (b.name === OFFICIAL_CHANNEL_NAME) return 1;
    return 0;
  });

  filtered.forEach((r) => {
    const partner = getDmPartner(r);
    const title = partner ? (partner.display_name || partner.username) : r.name;
    const item = document.createElement('div');
    item.className = 'chat-item' + (r.id === state.currentRoomId ? ' active' : '');

    const av = document.createElement('div');
    av.className = 'avatar-md';
    if (partner) {
      renderAvatar(av, partner);
    } else if (r.is_channel) {
      renderAvatar(av, { avatar_url: r.avatar_url, fallbackSvg: SVG.megaphone, avatar_color: '#7c3aed' });
    } else {
      renderAvatar(av, { fallbackSvg: SVG.users, avatar_color: '#2563eb' });
    }

    let subHtml = '';
    if (partner) {
      const online = isOnline(partner);
      subHtml = `<span class="status-dot ${online ? 'online' : 'offline'}"></span><span>@${escapeHtml(partner.username)} • ${online ? 'в сети' : 'не в сети'}</span>`;
    } else if (r.is_channel) {
      const subs = (state.roomMembersByRoom[r.id] || []).length;
      subHtml = `<span>${escapeHtml(r.description || 'Канал')} • ${subs} подп.</span>`;
    } else {
      subHtml = '<span>Группа</span>';
    }

    const unread = state.unreadByRoom[r.id] || 0;
    item.innerHTML = `
      <div class="chat-item-body">
        <div class="chat-item-top">
          <span class="chat-item-name">${escapeHtml(title)}</span>
          ${unread ? `<span class="unread-badge">${unread}</span>` : ''}
        </div>
        <div class="chat-item-sub">${subHtml}</div>
      </div>
    `;
    item.prepend(av);
    item.onclick = () => selectRoom(r.id);
    box.appendChild(item);
  });
}

async function selectRoom(roomId) {
  state.currentRoomId = roomId;
  state.unreadByRoom[roomId] = 0;
  $('sidebar').classList.add('mobile-hidden');

  const room = state.rooms.find((r) => r.id === roomId);
  if (!room) return;

  updateChatHeader(room);
  updateComposerVisibility(room);
  renderChatList();

  await loadMessages(roomId);
  await markRoomRead(roomId);
  await updatePinnedBar(room);
}

function updateChatHeader(room) {
  const partner = getDmPartner(room);
  const titleEl = $('chat-header-title');
  const subEl = $('chat-header-sub');
  const avEl = $('chat-header-avatar');

  if (partner) {
    titleEl.textContent = partner.display_name || partner.username;
    const online = isOnline(partner);
    subEl.innerHTML = `<span class="status-dot ${online ? 'online' : 'offline'}"></span><span>@${escapeHtml(partner.username)} • ${online ? 'в сети' : 'не в сети'}</span>`;
    renderAvatar(avEl, partner);
    $('call-audio-btn').classList.remove('hidden');
    $('call-video-btn').classList.remove('hidden');
    $('channel-settings-header-btn').classList.add('hidden');
    $('delete-chat-btn').classList.remove('hidden');
  } else if (room.is_channel) {
    titleEl.textContent = room.name;
    const subs = (state.roomMembersByRoom[room.id] || []).length;
    subEl.textContent = `${room.is_public === false ? 'Приватный канал' : 'Публичный канал'} • ${subs} подп.`;
    renderAvatar(avEl, { avatar_url: room.avatar_url, fallbackSvg: SVG.megaphone, avatar_color: '#7c3aed' });
    $('call-audio-btn').classList.add('hidden');
    $('call-video-btn').classList.add('hidden');
    $('channel-settings-header-btn').classList.toggle('hidden', !isChannelAdmin(room));
    $('delete-chat-btn').classList.toggle('hidden', room.name === OFFICIAL_CHANNEL_NAME || getMyRoleInRoom(room) !== 'owner');
  } else {
    titleEl.textContent = room.name;
    subEl.textContent = `Группа • ${(state.roomMembersByRoom[room.id] || []).length} участн.`;
    renderAvatar(avEl, { fallbackSvg: SVG.users, avatar_color: '#2563eb' });
    $('call-audio-btn').classList.add('hidden');
    $('call-video-btn').classList.add('hidden');
    $('channel-settings-header-btn').classList.add('hidden');
    $('delete-chat-btn').classList.remove('hidden');
  }
}

function updateComposerVisibility(room) {
  if (room.is_channel && !isChannelAdmin(room)) {
    $('input-area').classList.add('hidden');
    $('channel-readonly-bar').classList.remove('hidden');
    const subbed = isRoomSubscribed(room.id);
    $('channel-sub-toggle-btn').textContent = subbed ? 'Отписаться' : 'Подписаться';
    $('channel-mute-toggle-btn').innerHTML = state.mutedChannels.has(room.id) ? SVG.bellOff : SVG.bell;
  } else {
    $('input-area').classList.remove('hidden');
    $('channel-readonly-bar').classList.add('hidden');
    $('silent-post-btn').classList.toggle('hidden', !room.is_channel);
    $('silent-post-btn').innerHTML = state.silentPost ? SVG.bellOff : SVG.bell;
    $('silent-post-btn').classList.toggle('active-toggle', state.silentPost);
  }
}

async function markRoomRead(roomId) {
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room || !isRoomSubscribed(roomId)) return;
  const now = new Date().toISOString();
  await sb.from('room_members').update({ last_read_at: now }).eq('room_id', roomId).eq('user_id', state.user.id);
}

async function loadMessages(roomId) {
  const { data } = await sb
    .from('messages')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: true })
    .limit(200);

  const msgs = data || [];
  state.messagesByRoom[roomId] = msgs;

  const room = state.rooms.find((r) => r.id === roomId);
  if (room?.is_channel && msgs.length) {
    const ids = msgs.map((m) => m.id);
    await recordChannelViews(ids);
    await loadChannelMeta(ids);
  }

  renderMessages(roomId);
}

async function recordChannelViews(msgIds) {
  const toInsert = msgIds.filter((id) => !state.myViewedMessages.has(String(id)));
  if (!toInsert.length) return;
  const rows = toInsert.map((id) => ({ message_id: id, user_id: state.user.id }));
  await sb.from('message_views').upsert(rows, { onConflict: 'message_id,user_id', ignoreDuplicates: true });
  toInsert.forEach((id) => state.myViewedMessages.add(String(id)));
}

async function loadChannelMeta(msgIds) {
  if (!msgIds.length) return;
  const [{ data: views }, { data: reacts }] = await Promise.all([
    sb.from('message_views').select('message_id, user_id').in('message_id', msgIds),
    sb.from('message_reactions').select('message_id, user_id, emoji').in('message_id', msgIds)
  ]);

  msgIds.forEach((id) => {
    const key = String(id);
    state.viewsByMessage[key] = new Set();
    state.reactionsByMessage[key] = {};
  });

  (views || []).forEach((v) => {
    const key = String(v.message_id);
    if (!state.viewsByMessage[key]) state.viewsByMessage[key] = new Set();
    state.viewsByMessage[key].add(v.user_id);
  });

  (reacts || []).forEach((r) => {
    const key = String(r.message_id);
    if (!state.reactionsByMessage[key]) state.reactionsByMessage[key] = {};
    if (!state.reactionsByMessage[key][r.emoji]) state.reactionsByMessage[key][r.emoji] = new Set();
    state.reactionsByMessage[key][r.emoji].add(r.user_id);
  });
}

function renderMessages(roomId) {
  const area = $('messages-area');
  const room = state.rooms.find((r) => r.id === roomId);
  const msgs = state.messagesByRoom[roomId] || [];
  const isChan = !!room?.is_channel;
  const admin = isChannelAdmin(room);
  const otherReadAt = state.roomReadByRoom[roomId] ? new Date(state.roomReadByRoom[roomId]).getTime() : 0;

  area.innerHTML = '';
  let lastDate = '';

  msgs.forEach((m) => {
    const key = String(m.id);
    const dateLbl = formatDateLabel(m.created_at);
    if (dateLbl !== lastDate) {
      lastDate = dateLbl;
      const div = document.createElement('div');
      div.className = 'date-divider';
      div.textContent = dateLbl;
      area.appendChild(div);
    }

    const isOut = m.user_id === state.user.id;
    const row = document.createElement('div');
    row.id = `msg-${key}`;
    row.className = 'msg-row ' + (isChan ? 'channel-post' : isOut ? 'out' : 'in');

    const av = document.createElement('div');
    av.className = 'avatar-sm';
    if (isChan) {
      if (room.sign_messages && state.profilesById[m.user_id]) {
        renderAvatar(av, state.profilesById[m.user_id]);
      } else {
        renderAvatar(av, { avatar_url: room.avatar_url, fallbackSvg: SVG.megaphone, avatar_color: '#7c3aed' });
      }
    } else {
      renderAvatar(av, state.profilesById[m.user_id] || { avatar_emoji: '👤' });
    }

    const bubble = document.createElement('div');
    bubble.className = 'bubble';

    let authorLine = '';
    if (isChan) {
      const authorProf = state.profilesById[m.user_id];
      const label = room.sign_messages && authorProf
        ? `${room.name} • ${authorProf.display_name || authorProf.username}`
        : room.name;
      authorLine = `<div class="bubble-author">${escapeHtml(label)}</div>`;
    } else if (!isOut && room?.is_group) {
      const authorProf = state.profilesById[m.user_id];
      authorLine = `<div class="bubble-author">${escapeHtml(authorProf?.display_name || m.username || 'User')}</div>`;
    }

    let mediaHtml = '';
    if (m.media_url) {
      if (m.msg_type === 'image') {
        mediaHtml = `<img class="msg-img" src="${escapeHtml(m.media_url)}" onclick="openLightbox('${escapeHtml(m.media_url)}')" />`;
      } else if (m.msg_type === 'video') {
        mediaHtml = `<video class="msg-video" controls src="${escapeHtml(m.media_url)}"></video>`;
      } else if (m.msg_type === 'circle') {
        mediaHtml = `<video class="msg-circle" controls playsinline src="${escapeHtml(m.media_url)}"></video>`;
      } else if (m.msg_type === 'voice' || m.msg_type === 'audio') {
        mediaHtml = `<audio class="msg-audio" controls src="${escapeHtml(m.media_url)}"></audio>`;
      } else {
        mediaHtml = `<a class="file-card" href="${escapeHtml(m.media_url)}" target="_blank" download>${SVG.file} <span>${escapeHtml(m.file_name || 'Файл')}</span></a>`;
      }
    }

    const textHtml = m.content ? `<div>${escapeHtml(m.content)}</div>` : '';

    let statusHtml = '';
    if (isChan) {
      if (room.show_views !== false) {
        const viewCount = state.viewsByMessage[key]?.size || 1;
        statusHtml = `<span class="views-badge" title="Уникальные просмотры">${SVG.eye} ${viewCount}</span>`;
      }
    } else if (isOut) {
      const isRead = otherReadAt >= new Date(m.created_at).getTime();
      statusHtml = `<span class="read-ticks ${isRead ? 'read' : ''}">${isRead ? '✓✓' : '✓'}</span>`;
    }

    const canDelete = isOut || admin;
    const pinBtnHtml = isChan && admin ? `<button class="msg-action-btn" title="Закрепить" onclick="pinChannelMessage('${key}')">${SVG.pin}</button>` : '';
    const delBtnHtml = canDelete ? `<button class="msg-action-btn" title="Удалить" onclick="deleteMessage('${key}')">${SVG.trash}</button>` : '';
    const silentBadge = m.is_silent ? `<span title="Тихий пост">${SVG.bellOffSm}</span>` : '';

    let reactionsHtml = '';
    if (isChan) {
      const msgReacts = state.reactionsByMessage[key] || {};
      const chips = CHANNEL_REACTIONS.map((emoji) => {
        const usersSet = msgReacts[emoji] || new Set();
        const active = usersSet.has(state.user.id) ? 'active' : '';
        const cnt = usersSet.size;
        return `<button class="reaction-chip ${active}" onclick="toggleReaction('${key}', '${emoji}')">${emoji}${cnt ? ` <span>${cnt}</span>` : ''}</button>`;
      }).join('');
      reactionsHtml = `<div class="reactions-bar">${chips}</div>`;
    }

    bubble.innerHTML = `
      ${authorLine}
      ${mediaHtml}
      ${textHtml}
      ${reactionsHtml}
      <div class="bubble-meta">
        ${silentBadge}
        <span>${formatTime(m.created_at)}</span>
        ${statusHtml}
        ${pinBtnHtml}
        ${delBtnHtml}
      </div>
    `;

    row.appendChild(av);
    row.appendChild(bubble);
    area.appendChild(row);
  });

  area.scrollTop = area.scrollHeight;
}

window.openLightbox = (url) => {
  $('lightbox-img').src = url;
  $('lightbox-modal').classList.remove('hidden');
};
$('lightbox-close').onclick = () => $('lightbox-modal').classList.add('hidden');

window.toggleReaction = async (msgId, emoji) => {
  const key = String(msgId);
  const set = state.reactionsByMessage[key]?.[emoji];
  if (set && set.has(state.user.id)) {
    await sb.from('message_reactions').delete().eq('message_id', msgId).eq('user_id', state.user.id).eq('emoji', emoji);
  } else {
    await sb.from('message_reactions').insert({ message_id: msgId, user_id: state.user.id, emoji });
  }
  await loadChannelMeta([msgId]);
  renderMessages(state.currentRoomId);
};

window.pinChannelMessage = async (msgId) => {
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  if (!room || !isChannelAdmin(room)) return;
  const newPinned = String(room.pinned_message_id) === String(msgId) ? null : msgId;
  await sb.from('rooms').update({ pinned_message_id: newPinned }).eq('id', room.id);
  room.pinned_message_id = newPinned;
  await updatePinnedBar(room);
  showToast('Канал', newPinned ? 'Сообщение закреплено' : 'Сообщение откреплено');
};

async function updatePinnedBar(room) {
  const bar = $('pinned-bar');
  if (!room?.is_channel || !room.pinned_message_id) {
    bar.classList.add('hidden');
    return;
  }
  const msgs = state.messagesByRoom[room.id] || [];
  let pinned = msgs.find((m) => String(m.id) === String(room.pinned_message_id));
  if (!pinned) {
    const { data } = await sb.from('messages').select('*').eq('id', room.pinned_message_id).maybeSingle();
    pinned = data;
  }
  if (!pinned) {
    bar.classList.add('hidden');
    return;
  }
  $('pinned-preview').textContent = pinned.content || pinned.file_name || 'Медиа-публикация';
  $('unpin-bar-btn').classList.toggle('hidden', !isChannelAdmin(room));
  bar.classList.remove('hidden');
  $('pinned-bar-content').onclick = () => {
    const el = document.getElementById(`msg-${pinned.id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
}

$('unpin-bar-btn').onclick = () => {
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  if (room?.pinned_message_id) window.pinChannelMessage(room.pinned_message_id);
};

window.deleteMessage = async (msgId) => {
  await sb.from('messages').delete().eq('id', msgId);
  const msgs = state.messagesByRoom[state.currentRoomId] || [];
  state.messagesByRoom[state.currentRoomId] = msgs.filter((m) => String(m.id) !== String(msgId));
  renderMessages(state.currentRoomId);
};

$('silent-post-btn').onclick = () => {
  state.silentPost = !state.silentPost;
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  if (room) updateComposerVisibility(room);
};

$('input-area').onsubmit = async (e) => {
  e.preventDefault();
  const text = $('message-input').value.trim();
  if (!text || !state.currentRoomId) return;
  $('message-input').value = '';
  await sendMessage({ content: text, msg_type: 'text' });
};

async function sendMessage({ content = '', msg_type = 'text', media_url = null, file_name = null, file_size = null }) {
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  if (!room) return;
  if (room.is_channel && !isChannelAdmin(room)) return;

  const { data, error } = await sb.from('messages').insert({
    room_id: room.id,
    user_id: state.user.id,
    username: state.profile.username,
    content,
    msg_type,
    media_url,
    file_name,
    file_size,
    is_silent: room.is_channel ? state.silentPost : false
  }).select().single();

  if (error) {
    showToast('Ошибка отправки', error.message);
    return;
  }

  if (!state.messagesByRoom[room.id]) state.messagesByRoom[room.id] = [];
  state.messagesByRoom[room.id].push(data);
  if (room.is_channel) {
    await recordChannelViews([data.id]);
    await loadChannelMeta([data.id]);
  }
  renderMessages(room.id);
}

async function uploadToChatMedia(fileOrBlob, fileName) {
  if (fileOrBlob.size > MAX_UPLOAD_BYTES) {
    showToast('Ошибка', 'Файл превышает 50 МБ');
    return null;
  }
  const safeName = `${Date.now()}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const path = `${state.user.id}/${safeName}`;
  const { error } = await sb.storage.from('chat-media').upload(path, fileOrBlob, { upsert: true });
  if (error) {
    showToast('Ошибка загрузки', error.message);
    return null;
  }
  const { data } = sb.storage.from('chat-media').getPublicUrl(path);
  return data.publicUrl;
}

$('attach-btn').onclick = () => $('file-upload-input').click();
$('file-upload-input').onchange = async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  const url = await uploadToChatMedia(file, file.name);
  if (!url) return;
  let type = 'file';
  if (file.type.startsWith('image/')) type = 'image';
  else if (file.type.startsWith('video/')) type = 'video';
  else if (file.type.startsWith('audio/')) type = 'audio';
  await sendMessage({ msg_type: type, media_url: url, file_name: file.name, file_size: file.size });
};

$('voice-btn').onclick = async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    state.voiceChunks = [];
    state.voiceRecorder = new MediaRecorder(stream);
    state.voiceRecorder.ondataavailable = (e) => { if (e.data.size) state.voiceChunks.push(e.data); };
    state.voiceRecorder.onstop = () => stream.getTracks().forEach((t) => t.stop());
    state.voiceRecorder.start();
    state.voiceSeconds = 0;
    $('voice-rec-timer').textContent = '00:00';
    $('voice-recording-bar').classList.remove('hidden');
    state.voiceTimer = setInterval(() => {
      state.voiceSeconds++;
      const m = String(Math.floor(state.voiceSeconds / 60)).padStart(2, '0');
      const s = String(state.voiceSeconds % 60).padStart(2, '0');
      $('voice-rec-timer').textContent = `${m}:${s}`;
    }, 1000);
  } catch {
    showToast('Микрофон', 'Нет доступа к микрофону');
  }
};

$('voice-cancel-btn').onclick = () => {
  clearInterval(state.voiceTimer);
  if (state.voiceRecorder && state.voiceRecorder.state !== 'inactive') state.voiceRecorder.stop();
  state.voiceChunks = [];
  $('voice-recording-bar').classList.add('hidden');
};

$('voice-send-btn').onclick = async () => {
  clearInterval(state.voiceTimer);
  if (!state.voiceRecorder) return;
  state.voiceRecorder.onstop = async () => {
    const blob = new Blob(state.voiceChunks, { type: 'audio/webm' });
    const url = await uploadToChatMedia(blob, 'voice.webm');
    if (url) await sendMessage({ msg_type: 'voice', media_url: url, file_name: 'Голосовое сообщение' });
  };
  state.voiceRecorder.stop();
  $('voice-recording-bar').classList.add('hidden');
};

$('circle-btn').onclick = async () => {
  try {
    state.circleStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    $('circle-preview').srcObject = state.circleStream;
    $('circle-send-btn').classList.add('hidden');
    $('circle-record-btn').classList.remove('hidden');
    $('circle-record-btn').textContent = 'Начать запись';
    $('circle-timer').textContent = '00:00 / 01:00';
    $('circle-modal').classList.remove('hidden');
  } catch {
    showToast('Камера', 'Нет доступа к камере');
  }
};

$('circle-record-btn').onclick = () => {
  if (!state.circleRecorder || state.circleRecorder.state === 'inactive') {
    state.circleChunks = [];
    state.circleRecorder = new MediaRecorder(state.circleStream);
    state.circleRecorder.ondataavailable = (e) => { if (e.data.size) state.circleChunks.push(e.data); };
    state.circleRecorder.onstop = () => {
      state.circleBlob = new Blob(state.circleChunks, { type: 'video/webm' });
      $('circle-send-btn').classList.remove('hidden');
      $('circle-record-btn').classList.add('hidden');
    };
    state.circleRecorder.start();
    state.circleSeconds = 0;
    $('circle-record-btn').textContent = 'Стоп';
    state.circleTimer = setInterval(() => {
      state.circleSeconds++;
      const s = String(state.circleSeconds).padStart(2, '0');
      $('circle-timer').textContent = `00:${s} / 01:00`;
      if (state.circleSeconds >= 60) $('circle-record-btn').click();
    }, 1000);
  } else {
    clearInterval(state.circleTimer);
    state.circleRecorder.stop();
  }
};

$('circle-send-btn').onclick = async () => {
  if (!state.circleBlob) return;
  const url = await uploadToChatMedia(state.circleBlob, 'circle.webm');
  closeCircleModal();
  if (url) await sendMessage({ msg_type: 'circle', media_url: url, file_name: 'Видеокружок' });
};

function closeCircleModal() {
  clearInterval(state.circleTimer);
  if (state.circleStream) state.circleStream.getTracks().forEach((t) => t.stop());
  state.circleStream = null;
  state.circleRecorder = null;
  $('circle-modal').classList.add('hidden');
}
$('circle-close-btn').onclick = closeCircleModal;

async function openOrCreateDm(otherId) {
  const existing = state.rooms.find((r) => !r.is_group && !r.is_channel && getDmPartner(r)?.id === otherId);
  if (existing) {
    await selectRoom(existing.id);
    return;
  }
  const other = state.profilesById[otherId];
  const { data: room, error } = await sb.from('rooms').insert({
    name: `DM: ${state.profile.username} & ${other?.username || 'User'}`,
    is_group: false,
    is_channel: false,
    created_by: state.user.id
  }).select().single();

  if (error || !room) {
    showToast('Ошибка', error?.message || 'Не удалось создать чат');
    return;
  }
  await sb.from('room_members').insert([
    { room_id: room.id, user_id: state.user.id, role: 'member' },
    { room_id: room.id, user_id: otherId, role: 'member' }
  ]);
  await loadRooms();
  await selectRoom(room.id);
}

$('new-chat-btn').onclick = () => $('new-chat-modal').classList.remove('hidden');

$('start-dm-btn').onclick = async () => {
  const uname = $('dm-username-input').value.trim().replace(/^@+/, '').toLowerCase();
  const target = Object.values(state.profilesById).find((p) => (p.username || '').toLowerCase() === uname);
  if (!target) return showToast('Не найдено', 'Пользователь не найден');
  $('new-chat-modal').classList.add('hidden');
  await openOrCreateDm(target.id);
};

$('create-room-btn').onclick = async () => {
  const name = $('new-room-name').value.trim();
  const desc = $('new-room-desc').value.trim();
  const isChan = $('new-room-is-channel').checked;
  if (!name) return;

  const { data: room, error } = await sb.from('rooms').insert({
    name,
    description: desc,
    is_channel: isChan,
    is_group: !isChan,
    is_public: true,
    show_views: true,
    created_by: state.user.id
  }).select().single();

  if (error || !room) return showToast('Ошибка', error?.message || 'Не удалось создать');
  await sb.from('room_members').insert({ room_id: room.id, user_id: state.user.id, role: 'owner' });
  $('new-chat-modal').classList.add('hidden');
  $('new-room-name').value = '';
  $('new-room-desc').value = '';
  await loadRooms();
  await selectRoom(room.id);
};

$('delete-chat-btn').onclick = async () => {
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  if (!room || room.name === OFFICIAL_CHANNEL_NAME) return;
  if (!confirm(`Удалить "${room.name}"?`)) return;
  await sb.from('rooms').delete().eq('id', room.id);
  state.currentRoomId = null;
  await loadRooms();
  if (state.rooms[0]) await selectRoom(state.rooms[0].id);
};

$('chat-header-info').onclick = () => {
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  if (!room) return;
  if (room.is_channel) {
    openChannelProfileModal(room);
  } else {
    const partner = getDmPartner(room);
    if (partner) openUserInfoModal(partner);
  }
};

function openChannelProfileModal(room) {
  const banner = $('cp-banner');
  banner.style.background = room.banner_url ? `url(${room.banner_url}) center/cover` : (room.banner_color || BANNER_COLORS[0]);

  renderAvatar($('cp-avatar'), { avatar_url: room.avatar_url, fallbackSvg: SVG.megaphone, avatar_color: '#7c3aed' });
  $('cp-name').textContent = room.name;
  $('cp-handle').textContent = room.channel_username ? '@' + room.channel_username.replace(/^@+/, '') : (room.is_public === false ? 'Приватный канал' : 'Публичный канал');

  const subs = (state.roomMembersByRoom[room.id] || []).length;
  $('cp-subs-count').textContent = `${subs} подписчиков`;
  $('cp-desc').textContent = room.description || 'Описание канала не указано.';

  const msgs = state.messagesByRoom[room.id] || [];
  let totalViews = 0;
  msgs.forEach((m) => { totalViews += state.viewsByMessage[String(m.id)]?.size || 1; });

  $('cp-stat-posts').textContent = msgs.length;
  $('cp-stat-views').textContent = totalViews;
  $('cp-stat-type').textContent = room.is_public === false ? 'Приватный' : 'Публичный';

  const subbed = isRoomSubscribed(room.id);
  $('cp-sub-btn').textContent = subbed ? 'Отписаться' : 'Подписаться';
  $('cp-sub-btn').classList.toggle('hidden', getMyRoleInRoom(room) === 'owner');
  $('cp-mute-btn').textContent = state.mutedChannels.has(room.id) ? 'Вкл. звук' : 'Выкл. звук';
  $('cp-open-settings-btn').classList.toggle('hidden', !isChannelAdmin(room));

  $('channel-profile-modal').classList.remove('hidden');
}

async function toggleChannelSubscription(roomId) {
  if (isRoomSubscribed(roomId)) {
    await sb.from('room_members').delete().eq('room_id', roomId).eq('user_id', state.user.id);
  } else {
    await sb.from('room_members').upsert({ room_id: roomId, user_id: state.user.id, role: 'member' });
  }
  await loadRooms();
  const room = state.rooms.find((r) => r.id === roomId);
  if (room) {
    updateChatHeader(room);
    updateComposerVisibility(room);
    if (!$('channel-profile-modal').classList.contains('hidden')) openChannelProfileModal(room);
  }
}

function toggleChannelMute(roomId) {
  if (state.mutedChannels.has(roomId)) state.mutedChannels.delete(roomId);
  else state.mutedChannels.add(roomId);
  localStorage.setItem('trebs_muted_channels', JSON.stringify([...state.mutedChannels]));
  const room = state.rooms.find((r) => r.id === roomId);
  if (room) {
    updateComposerVisibility(room);
    if (!$('channel-profile-modal').classList.contains('hidden')) openChannelProfileModal(room);
  }
}

$('cp-sub-btn').onclick = () => toggleChannelSubscription(state.currentRoomId);
$('channel-sub-toggle-btn').onclick = () => toggleChannelSubscription(state.currentRoomId);
$('cp-mute-btn').onclick = () => toggleChannelMute(state.currentRoomId);
$('channel-mute-toggle-btn').onclick = () => toggleChannelMute(state.currentRoomId);

$('cp-open-settings-btn').onclick = () => {
  $('channel-profile-modal').classList.add('hidden');
  openChannelSettingsModal();
};
$('channel-settings-header-btn').onclick = () => openChannelSettingsModal();

function openChannelSettingsModal() {
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  if (!room || !isChannelAdmin(room)) return;

  state.editingChannelBannerColor = room.banner_color || BANNER_COLORS[0];
  state.editingChannelBannerUrl = room.banner_url || null;
  state.editingChannelAvatarUrl = room.avatar_url || null;

  renderChannelSettingsPreviews();
  $('cs-name').value = room.name || '';
  $('cs-username').value = room.channel_username ? '@' + room.channel_username.replace(/^@+/, '') : '';
  $('cs-desc').value = room.description || '';
  $('cs-is-public').checked = room.is_public !== false;
  $('cs-sign-messages').checked = !!room.sign_messages;
  $('cs-show-views').checked = room.show_views !== false;
  $('cs-delete-channel-btn').classList.toggle('hidden', room.name === OFFICIAL_CHANNEL_NAME || getMyRoleInRoom(room) !== 'owner');

  const sw = $('cs-banner-swatches');
  sw.innerHTML = '';
  BANNER_COLORS.forEach((grad) => {
    const dot = document.createElement('div');
    dot.className = 'swatch';
    dot.style.background = grad;
    dot.onclick = () => {
      state.editingChannelBannerColor = grad;
      state.editingChannelBannerUrl = null;
      renderChannelSettingsPreviews();
    };
    sw.appendChild(dot);
  });

  renderChannelMembersAdminList(room);
  renderChannelStatsTab(room);

  $('channel-settings-modal').classList.remove('hidden');
}

function renderChannelSettingsPreviews() {
  const b = $('cs-banner-preview');
  b.style.background = state.editingChannelBannerUrl
    ? `url(${state.editingChannelBannerUrl}) center/cover`
    : (state.editingChannelBannerColor || BANNER_COLORS[0]);
  renderAvatar($('cs-avatar-preview'), {
    avatar_url: state.editingChannelAvatarUrl,
    fallbackSvg: SVG.megaphone,
    avatar_color: '#7c3aed'
  });
}

$('cs-banner-upload').onchange = async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  const url = await uploadToChatMedia(file, `ch_banner_${file.name}`);
  if (url) {
    state.editingChannelBannerUrl = url;
    renderChannelSettingsPreviews();
  }
};
$('cs-banner-clear').onclick = () => {
  state.editingChannelBannerUrl = null;
  renderChannelSettingsPreviews();
};
$('cs-avatar-upload').onchange = async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  const url = await uploadToChatMedia(file, `ch_avatar_${file.name}`);
  if (url) {
    state.editingChannelAvatarUrl = url;
    renderChannelSettingsPreviews();
  }
};
$('cs-avatar-clear').onclick = () => {
  state.editingChannelAvatarUrl = null;
  renderChannelSettingsPreviews();
};

$('cs-save-btn').onclick = async () => {
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  if (!room) return;

  const updates = {
    name: $('cs-name').value.trim() || room.name,
    channel_username: $('cs-username').value.trim().replace(/^@+/, ''),
    description: $('cs-desc').value.trim(),
    is_public: $('cs-is-public').checked,
    sign_messages: $('cs-sign-messages').checked,
    show_views: $('cs-show-views').checked,
    banner_color: state.editingChannelBannerColor,
    banner_url: state.editingChannelBannerUrl,
    avatar_url: state.editingChannelAvatarUrl
  };

  const { error } = await sb.from('rooms').update(updates).eq('id', room.id);
  if (error) return showToast('Ошибка', error.message);

  Object.assign(room, updates);
  updateChatHeader(room);
  renderChatList();
  renderMessages(room.id);
  $('channel-settings-modal').classList.add('hidden');
  showToast('Канал', 'Настройки сохранены');
};

$('cs-delete-channel-btn').onclick = async () => {
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  if (!room || room.name === OFFICIAL_CHANNEL_NAME) return;
  if (!confirm(`Удалить канал "${room.name}" навсегда?`)) return;
  await sb.from('rooms').delete().eq('id', room.id);
  $('channel-settings-modal').classList.add('hidden');
  state.currentRoomId = null;
  await loadRooms();
  if (state.rooms[0]) await selectRoom(state.rooms[0].id);
};

document.querySelectorAll('.cs-tab').forEach((tab) => {
  tab.onclick = () => {
    document.querySelectorAll('.cs-tab').forEach((t) => t.classList.toggle('active', t === tab));
    ['general', 'admins', 'stats'].forEach((k) => {
      $(`cs-tab-${k}`).classList.toggle('hidden', tab.dataset.csTab !== k);
    });
  };
});

function renderChannelMembersAdminList(room) {
  const box = $('cs-members-list');
  box.innerHTML = '';
  const members = state.roomMembersByRoom[room.id] || [];
  const isOwner = getMyRoleInRoom(room) === 'owner';

  members.forEach((m) => {
    const prof = state.profilesById[m.user_id];
    if (!prof) return;
    const role = m.user_id === room.created_by ? 'owner' : (m.role || 'member');
    const row = document.createElement('div');
    row.className = 'cs-member-row';

    const av = document.createElement('div');
    av.className = 'avatar-sm';
    renderAvatar(av, prof);

    const info = document.createElement('div');
    info.className = 'cs-member-info';
    info.appendChild(av);
    info.innerHTML += `<div><div style="font-size:13px;font-weight:700">${escapeHtml(prof.display_name || prof.username)}</div><div style="font-size:11px;color:var(--muted)">@${escapeHtml(prof.username)}</div></div>`;

    const acts = document.createElement('div');
    acts.className = 'cs-member-actions';
    const badge = document.createElement('span');
    badge.className = 'role-badge';
    badge.textContent = role === 'owner' ? 'Владелец' : role === 'admin' ? 'Админ' : 'Подписчик';
    acts.appendChild(badge);

    if (isOwner && m.user_id !== state.user.id) {
      const toggleAdm = document.createElement('button');
      toggleAdm.className = 'btn-secondary-sm';
      toggleAdm.textContent = role === 'admin' ? 'Снять' : 'Админ';
      toggleAdm.onclick = async () => {
        const nextRole = role === 'admin' ? 'member' : 'admin';
        await sb.from('room_members').update({ role: nextRole }).eq('room_id', room.id).eq('user_id', m.user_id);
        await loadRooms();
        renderChannelMembersAdminList(room);
      };
      acts.appendChild(toggleAdm);

      const kickBtn = document.createElement('button');
      kickBtn.className = 'btn-danger-sm';
      kickBtn.innerHTML = SVG.x;
      kickBtn.onclick = async () => {
        await sb.from('room_members').delete().eq('room_id', room.id).eq('user_id', m.user_id);
        await loadRooms();
        renderChannelMembersAdminList(room);
      };
      acts.appendChild(kickBtn);
    }

    row.appendChild(info);
    row.appendChild(acts);
    box.appendChild(row);
  });
}

$('cs-add-admin-btn').onclick = async () => {
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  if (!room) return;
  const uname = $('cs-add-admin-input').value.trim().replace(/^@+/, '').toLowerCase();
  const target = Object.values(state.profilesById).find((p) => (p.username || '').toLowerCase() === uname);
  if (!target) return showToast('Ошибка', 'Пользователь не найден');
  await sb.from('room_members').upsert({ room_id: room.id, user_id: target.id, role: 'admin' }, { onConflict: 'room_id,user_id' });
  $('cs-add-admin-input').value = '';
  await loadRooms();
  renderChannelMembersAdminList(room);
  showToast('Админ назначен', `@${target.username}`);
};

function renderChannelStatsTab(room) {
  const subs = (state.roomMembersByRoom[room.id] || []).length;
  const msgs = state.messagesByRoom[room.id] || [];
  let totalViews = 0;
  msgs.forEach((m) => { totalViews += state.viewsByMessage[String(m.id)]?.size || 1; });
  $('st-subs').textContent = subs;
  $('st-posts').textContent = msgs.length;
  $('st-views').textContent = totalViews;
  $('st-avg').textContent = msgs.length ? Math.round(totalViews / msgs.length) : 0;
}

let editBannerColor = null;
let editBannerUrl = null;
let editAvatarUrl = null;

$('my-profile-trigger').onclick = () => {
  editBannerColor = state.profile.banner_color || BANNER_COLORS[0];
  editBannerUrl = state.profile.banner_url || null;
  editAvatarUrl = state.profile.avatar_url || null;
  $('edit-display-name').value = state.profile.display_name || '';
  $('edit-username').value = '@' + (state.profile.username || '');
  $('edit-bio').value = state.profile.bio || '';
  $('edit-wallet').value = state.profile.wallet_address || '';

  const sw = $('banner-color-swatches');
  sw.innerHTML = '';
  BANNER_COLORS.forEach((grad) => {
    const dot = document.createElement('div');
    dot.className = 'swatch';
    dot.style.background = grad;
    dot.onclick = () => { editBannerColor = grad; editBannerUrl = null; renderMyEditPreviews(); };
    sw.appendChild(dot);
  });
  renderMyEditPreviews();
  $('profile-modal').classList.remove('hidden');
};

function renderMyEditPreviews() {
  $('profile-banner-preview').style.background = editBannerUrl
    ? `url(${editBannerUrl}) center/cover`
    : (editBannerColor || BANNER_COLORS[0]);
  renderAvatar($('profile-avatar-preview'), { ...state.profile, avatar_url: editAvatarUrl });
}

$('banner-upload-input').onchange = async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  const url = await uploadToChatMedia(file, `banner_${file.name}`);
  if (url) { editBannerUrl = url; renderMyEditPreviews(); }
};
$('banner-clear-btn').onclick = () => { editBannerUrl = null; renderMyEditPreviews(); };

$('avatar-upload-input').onchange = async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  const url = await uploadToChatMedia(file, `avatar_${file.name}`);
  if (url) { editAvatarUrl = url; renderMyEditPreviews(); }
};
$('avatar-clear-btn').onclick = () => { editAvatarUrl = null; renderMyEditPreviews(); };

$('save-profile-btn').onclick = async () => {
  const updates = {
    display_name: $('edit-display-name').value.trim(),
    username: $('edit-username').value.trim().replace(/^@+/, ''),
    bio: $('edit-bio').value.trim(),
    banner_color: editBannerColor,
    banner_url: editBannerUrl,
    avatar_url: editAvatarUrl
  };
  const { data, error } = await sb.from('profiles').update(updates).eq('id', state.user.id).select().single();
  if (error) return showToast('Ошибка', error.message);
  state.profile = data;
  state.profilesById[data.id] = data;
  updateMyProfileUI();
  $('profile-modal').classList.add('hidden');
  showToast('Профиль', 'Изменения сохранены');
};

function openUserInfoModal(prof) {
  $('ui-banner').style.background = prof.banner_url
    ? `url(${prof.banner_url}) center/cover`
    : (prof.banner_color || BANNER_COLORS[0]);
  renderAvatar($('ui-avatar'), prof);
  $('ui-name').textContent = prof.display_name || prof.username;
  $('ui-handle').textContent = '@' + prof.username;
  $('ui-status').textContent = isOnline(prof) ? 'в сети' : 'не в сети';
  $('ui-bio').textContent = prof.bio || 'Нет описания';
  $('ui-chat-btn').onclick = () => { $('user-info-modal').classList.add('hidden'); openOrCreateDm(prof.id); };
  $('ui-add-contact-btn').onclick = async () => {
    await sb.from('contacts').upsert({ user_id: state.user.id, contact_id: prof.id });
    await loadContacts();
    showToast('Контакты', `@${prof.username} добавлен`);
  };
  $('user-info-modal').classList.remove('hidden');
}

$('settings-btn').onclick = async () => {
  await loadMfaSettingsUI();
  $('settings-modal').classList.remove('hidden');
};

document.querySelectorAll('.theme-chip').forEach((btn) => {
  btn.onclick = () => applyTheme(btn.dataset.theme);
});

$('change-email-btn').onclick = async () => {
  const email = $('new-email-input').value.trim();
  if (!email) return;
  const { error } = await sb.auth.updateUser({ email });
  showToast('Email', error ? error.message : 'Письмо с подтверждением отправлено');
};

async function loadMfaSettingsUI() {
  const box = $('mfa-status-box');
  const { data } = await sb.auth.mfa.listFactors();
  const verified = (data?.totp || []).find((f) => f.status === 'verified');
  if (verified) {
    box.innerHTML = `<div>2FA включена</div><button id="disable-mfa-btn" class="btn-danger">Отключить 2FA</button>`;
    $('disable-mfa-btn').onclick = async () => {
      await sb.auth.mfa.unenroll({ factorId: verified.id });
      await loadMfaSettingsUI();
    };
  } else {
    box.innerHTML = `<div>Защитите аккаунт и получите <strong>+100 MILE Coin</strong></div><button id="enable-mfa-btn" class="btn-primary">Подключить 2FA</button><div id="mfa-enroll-area"></div>`;
    $('enable-mfa-btn').onclick = async () => {
      const { data: enr, error } = await sb.auth.mfa.enroll({ factorType: 'totp' });
      if (error) return showToast('Ошибка', error.message);
      $('mfa-enroll-area').innerHTML = `
        <img class="mfa-qr" src="${enr.totp.qr_code}" />
        <input type="text" id="enroll-code-inp" placeholder="6-значный код" maxlength="6" />
        <button id="verify-enroll-btn" class="btn-primary-sm">Подтвердить</button>
      `;
      $('verify-enroll-btn').onclick = async () => {
        const code = $('enroll-code-inp').value.trim();
        const { data: chal } = await sb.auth.mfa.challenge({ factorId: enr.id });
        const { error: vErr } = await sb.auth.mfa.verify({ factorId: enr.id, challengeId: chal.id, code });
        if (vErr) return showToast('Ошибка', 'Неверный код');
        await sb.rpc('claim_mfa_reward');
        await loadAllProfiles();
        await loadMfaSettingsUI();
        showToast('2FA подключена!', '+100 MILE Coin начислено');
      };
    };
  }
}

$('logout-btn').onclick = async () => {
  await sb.auth.signOut();
  location.reload();
};

$('transfer-btn').onclick = () => {
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  const partner = getDmPartner(room);
  $('transfer-to').value = partner ? '@' + partner.username : '';
  $('transfer-modal').classList.remove('hidden');
};

$('confirm-transfer-btn').onclick = async () => {
  const to = $('transfer-to').value.trim().replace(/^@+/, '');
  const amount = parseFloat($('transfer-amount').value);
  if (!to || !amount) return;
  const { error } = await sb.rpc('transfer_coins', { recipient_username: to, amount });
  if (error) return showToast('Ошибка', error.message);
  await loadAllProfiles();
  $('transfer-modal').classList.add('hidden');
  showToast('Перевод', `Отправлено ${amount} TREB Coin → @${to}`);
};

$('exchange-btn').onclick = () => $('exchange-modal').classList.remove('hidden');
$('confirm-exchange-btn').onclick = async () => {
  const amt = parseFloat($('exchange-amount').value);
  if (!amt) return;
  const { error } = await sb.rpc('exchange_mile_to_treb', { mile_amount: amt });
  if (error) return showToast('Ошибка', error.message);
  await loadAllProfiles();
  $('exchange-modal').classList.add('hidden');
  showToast('Обмен выполнен', `${amt} MILE Coin → ${(amt * MILE_TO_TREB_RATE).toFixed(2)} TREB Coin`);
};

$('metamask-btn').onclick = async () => {
  if (!window.ethereum) return showToast('Web3', 'Установите MetaMask');
  const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
  if (accounts?.[0]) {
    await sb.from('profiles').update({ wallet_address: accounts[0] }).eq('id', state.user.id);
    await loadAllProfiles();
    showToast('Web3', 'Кошелёк подключён');
  }
};

const ICE_SERVERS = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

$('call-audio-btn').onclick = () => startCall(false);
$('call-video-btn').onclick = () => startCall(true);

async function startCall(withVideo) {
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  const partner = getDmPartner(room);
  if (!partner) return;

  state.callRoomId = room.id;
  state.callPeerId = partner.id;
  $('call-peer-name').textContent = partner.display_name || partner.username;
  $('call-status-text').textContent = 'Вызов...';
  $('call-overlay').classList.remove('hidden');

  await initPeerConnection(withVideo);
  const offer = await state.pc.createOffer();
  await state.pc.setLocalDescription(offer);
  await sb.from('call_signals').insert({
    room_id: room.id,
    sender_id: state.user.id,
    receiver_id: partner.id,
    type: 'offer',
    payload: offer
  });
}

async function initPeerConnection(withVideo) {
  state.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: withVideo });
  $('local-video').srcObject = state.localStream;
  state.pc = new RTCPeerConnection(ICE_SERVERS);
  state.localStream.getTracks().forEach((t) => state.pc.addTrack(t, state.localStream));

  state.pc.ontrack = (e) => {
    $('remote-video').srcObject = e.streams[0];
    $('call-status-text').textContent = 'В разговоре';
    startCallTimers();
  };
  state.pc.onicecandidate = async (e) => {
    if (e.candidate && state.callPeerId) {
      await sb.from('call_signals').insert({
        room_id: state.callRoomId,
        sender_id: state.user.id,
        receiver_id: state.callPeerId,
        type: 'ice',
        payload: e.candidate
      });
    }
  };
}

function startCallTimers() {
  if (state.callTimer) return;
  state.callSeconds = 0;
  state.callTimer = setInterval(() => {
    state.callSeconds++;
    const m = String(Math.floor(state.callSeconds / 60)).padStart(2, '0');
    const s = String(state.callSeconds % 60).padStart(2, '0');
    $('call-mini-timer').textContent = `${m}:${s}`;
    $('call-status-text').textContent = `В разговоре • ${m}:${s}`;
  }, 1000);
  state.callRewardInterval = setInterval(async () => {
    await sb.rpc('reward_call_minute');
    await loadAllProfiles();
  }, 60000);
}

$('call-minimize-btn').onclick = () => {
  $('call-overlay').classList.add('hidden');
  $('call-mini-name').textContent = $('call-peer-name').textContent;
  $('call-mini-bar').classList.remove('hidden');
};
$('call-mini-restore').onclick = () => {
  $('call-mini-bar').classList.add('hidden');
  $('call-overlay').classList.remove('hidden');
};

function hangupCall(notifyPeer = true) {
  if (notifyPeer && state.callPeerId) {
    sb.from('call_signals').insert({
      room_id: state.callRoomId,
      sender_id: state.user.id,
      receiver_id: state.callPeerId,
      type: 'hangup',
      payload: {}
    });
  }
  clearInterval(state.callTimer);
  clearInterval(state.callRewardInterval);
  state.callTimer = null;
  state.callRewardInterval = null;
  if (state.pc) state.pc.close();
  if (state.localStream) state.localStream.getTracks().forEach((t) => t.stop());
  state.pc = null;
  state.localStream = null;
  $('call-overlay').classList.add('hidden');
  $('call-mini-bar').classList.add('hidden');
}

$('call-hangup-btn').onclick = () => hangupCall(true);
$('mini-hangup-btn').onclick = () => hangupCall(true);

async function syncAll() {
  if (!state.user) return;
  await loadAllProfiles();
  if (state.currentRoomId) {
    await loadMessages(state.currentRoomId);
    await loadRooms();
  }
}

function setupRealtime() {
  sb.channel('trebs-live')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload) => {
      const m = payload.new;
      if (m.user_id === state.user.id) return;

      const room = state.rooms.find((r) => r.id === m.room_id);
      if (!room) await loadRooms();

      if (m.room_id === state.currentRoomId) {
        await loadMessages(m.room_id);
        await markRoomRead(m.room_id);
      } else {
        state.unreadByRoom[m.room_id] = (state.unreadByRoom[m.room_id] || 0) + 1;
        renderChatList();
        const isMuted = m.is_silent || state.mutedChannels.has(m.room_id);
        if (!isMuted) {
          playNotifBeep();
          const partner = getDmPartner(room);
          const title = partner ? (partner.display_name || partner.username) : (room?.name || 'Новое сообщение');
          const body = m.content || m.file_name || 'Медиа';
          showToast(title, body, () => selectRoom(m.room_id));
          if (Notification.permission === 'granted' && document.visibilityState !== 'visible') {
            new Notification(title, { body });
          }
        }
      }
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'call_signals', filter: `receiver_id=eq.${state.user.id}` }, async (payload) => {
      const sig = payload.new;
      if (sig.type === 'offer') {
        const caller = state.profilesById[sig.sender_id];
        playNotifBeep();
        showToast('Входящий звонок', caller?.display_name || 'Собеседник', async () => {
          state.callRoomId = sig.room_id;
          state.callPeerId = sig.sender_id;
          $('call-peer-name').textContent = caller?.display_name || 'Собеседник';
          $('call-overlay').classList.remove('hidden');
          await initPeerConnection(true);
          await state.pc.setRemoteDescription(new RTCSessionDescription(sig.payload));
          const ans = await state.pc.createAnswer();
          await state.pc.setLocalDescription(ans);
          await sb.from('call_signals').insert({
            room_id: sig.room_id,
            sender_id: state.user.id,
            receiver_id: sig.sender_id,
            type: 'answer',
            payload: ans
          });
        });
      } else if (sig.type === 'answer' && state.pc) {
        await state.pc.setRemoteDescription(new RTCSessionDescription(sig.payload));
      } else if (sig.type === 'ice' && state.pc) {
        await state.pc.addIceCandidate(new RTCIceCandidate(sig.payload));
      } else if (sig.type === 'hangup') {
        hangupCall(false);
      }
    })
    .subscribe();
}

$('notif-perm-btn').onclick = async () => {
  if ('Notification' in window) {
    const res = await Notification.requestPermission();
    showToast('Уведомления', res === 'granted' ? 'Уведомления включены!' : 'Разрешение не выдано');
  }
};

$('mobile-back-btn').onclick = () => $('sidebar').classList.remove('mobile-hidden');

document.querySelectorAll('.modal-close').forEach((btn) => {
  btn.onclick = () => {
    if (btn.dataset.close) $(btn.dataset.close)?.classList.add('hidden');
  };
});

document.querySelectorAll('.modal').forEach((modal) => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      if (modal.id === 'circle-modal') closeCircleModal();
      else modal.classList.add('hidden');
    }
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal:not(.hidden)').forEach((m) => {
      if (m.id === 'circle-modal') closeCircleModal();
      else m.classList.add('hidden');
    });
    $('lightbox-modal').classList.add('hidden');
  }
});

applyTheme();
sb.auth.getSession().then(async ({ data: { session } }) => {
  if (session?.user) {
    await onSignedIn(session.user);
  }
});