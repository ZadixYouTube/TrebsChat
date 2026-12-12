const SUPABASE_URL = 'https://tbkqkozxghopwsajtbeg.supabase.co';
const SUPABASE_KEY = 'sb_publishable_azLi6g1BLT7qtHbo00-5NA_h0GxBFjK';
const APP_VERSION = '0.0.24';
const CALL_MILE_PER_MINUTE = 0.12;
const MILE_TO_TREB_RATE = 25;
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const ONLINE_WINDOW_MS = 65 * 1000;

const RANDOM_EMOJIS = ['😎', '🦊', '🚀', '👾', '💎', '🔥', '🐱', '⚡', '🦁', '🐼', '🐸', '🦄'];
const RANDOM_COLORS = ['#7c3aed', '#16a34a', '#2563eb', '#d97706', '#dc2626', '#db2777', '#0891b2', '#9333ea'];

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const state = {
  user: null,
  profile: null,
  profilesById: {},
  rooms: [],
  roomMembersByRoom: {},
  roomReadByRoom: {},
  contacts: [],
  activeRoom: null,
  activeFilter: 'all',
  messages: [],
  lastMessageIso: null,
  lastGlobalCheckIso: new Date().toISOString(),
  notifiedMsgIds: new Set(),
  unreadCounts: {},
  notificationsEnabled: localStorage.getItem('trebs_notif') !== '0',
  pendingBannerUrl: null,
  pendingAvatarUrl: null,
  selectedBannerColor: '#7c3aed',
  syncTimer: null,
  presenceTimer: null,
  updateTimer: null,
  pc: null,
  localStream: null,
  remoteStream: null,
  callChannel: null,
  callPeerId: null,
  isCaller: false,
  inCall: false,
  callSeconds: 0,
  callTimerId: null,
  callMileEarned: 0,
  nsEnabled: true,
  micMuted: false,
  camMuted: false,
  screenSharing: false,
  mediaRecorder: null,
  recordedChunks: [],
  recStream: null,
  recTimerId: null,
  recSeconds: 0,
  recType: null,
  recCancelled: false
};

const $ = (id) => document.getElementById(id);

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function isUserOnline(profile) {
  if (!profile?.last_seen) return false;
  return Date.now() - new Date(profile.last_seen).getTime() < ONLINE_WINDOW_MS;
}

function getOnlineText(profile) {
  return isUserOnline(profile) ? 'в сети' : 'не в сети';
}

function setAuthStatus(msg, type = '') {
  const el = $('auth-status');
  if (!msg) {
    el.classList.add('hidden');
    el.textContent = '';
    el.className = 'auth-status hidden';
    return;
  }
  el.textContent = msg;
  el.className = `auth-status ${type}`;
}

function applyTheme(theme) {
  const t = theme || localStorage.getItem('trebs_theme') || 'purple';
  document.documentElement.setAttribute('data-theme', t);
  localStorage.setItem('trebs_theme', t);
  document.querySelectorAll('.theme-chip').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === t);
  });
}

function renderAvatarEl(el, profile, fallbackEmoji = '💬', fallbackColor = '#7c3aed') {
  if (!el) return;
  if (profile?.avatar_url) {
    el.style.backgroundImage = `url("${profile.avatar_url}")`;
    el.style.backgroundColor = 'transparent';
    el.textContent = '';
  } else {
    el.style.backgroundImage = '';
    el.style.backgroundColor = profile?.avatar_color || fallbackColor;
    el.textContent = profile?.avatar_emoji || fallbackEmoji;
  }
}

function formatBytes(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function formatDateDivider(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((today - target) / 86400000);

  if (diffDays === 0) return 'Сегодня';
  if (diffDays === 1) return 'Вчера';
  const opts = { day: 'numeric', month: 'long' };
  if (d.getFullYear() !== now.getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('ru-RU', opts);
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function playBeep(freq = 660) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
  } catch {}
}

function showToast({ title, body, icon = '💬', onClick = null }) {
  const container = $('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `
    <span class="toast-icon">${icon}</span>
    <div class="toast-body">
      <div class="toast-title">${escapeHtml(title)}</div>
      <div class="toast-text">${escapeHtml(body)}</div>
    </div>
  `;
  toast.onclick = () => {
    toast.remove();
    if (onClick) onClick();
  };
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 5500);
}

async function checkSiteUpdate() {
  if (document.hidden || state.inCall) return;
  try {
    const res = await fetch(`index.html?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const html = await res.text();
    const match = html.match(/name="app-version"\s+content="([^"]+)"/);
    if (match && match[1] !== APP_VERSION) {
      location.reload();
    }
  } catch {}
}

async function pingOnlineStatus() {
  if (!state.user || document.hidden) return;
  const nowIso = new Date().toISOString();
  await sb.from('profiles').update({ last_seen: nowIso }).eq('id', state.user.id);
  if (state.profile) state.profile.last_seen = nowIso;
}

async function init() {
  applyTheme();
  bindUI();
  updateNotifButtonUI();

  const { data: { session } } = await sb.auth.getSession();
  if (session?.user) {
    state.user = session.user;
    enterApp();
    sb.auth.getUser().then(({ error }) => {
      if (error && (error.status === 401 || error.status === 403)) {
        sb.auth.signOut();
        location.reload();
      }
    }).catch(() => {});
  } else {
    $('auth-screen').classList.remove('hidden');
    $('app-shell').classList.add('hidden');
  }
}

function updateNotifButtonUI() {
  const btn = $('notif-toggle-btn');
  if (!btn) return;
  btn.textContent = state.notificationsEnabled ? '🔔' : '🔕';
  btn.style.opacity = state.notificationsEnabled ? '1' : '0.6';
}

async function enterApp() {
  $('auth-screen').classList.add('hidden');
  $('app-shell').classList.remove('hidden');

  await ensureProfile();
  await pingOnlineStatus();
  await loadProfiles();
  await loadContacts();
  await loadRooms();

  state.lastGlobalCheckIso = new Date().toISOString();

  if (state.rooms.length && !state.activeRoom) {
    const newsRoom = state.rooms.find((r) => r.name === 'Новости Trebs Chat') || state.rooms[0];
    await selectRoom(newsRoom);
  }

  subscribeCallSignaling();
  startTimers();
}

function startTimers() {
  if (state.syncTimer) clearInterval(state.syncTimer);
  if (state.presenceTimer) clearInterval(state.presenceTimer);
  if (state.updateTimer) clearInterval(state.updateTimer);

  state.syncTimer = setInterval(syncLatestMessages, 6000);
  state.presenceTimer = setInterval(async () => {
    await pingOnlineStatus();
    await loadProfiles();
    updateActiveHeaderStatus();
    renderChatList();
  }, 20000);
  state.updateTimer = setInterval(checkSiteUpdate, 30000);
}

async function ensureProfile() {
  const { data } = await sb.from('profiles').select('*').eq('id', state.user.id).maybeSingle();
  if (data) {
    state.profile = data;
    updateMyProfileUI();
    return;
  }

  const metaName = state.user.user_metadata?.username;
  if (!metaName) {
    $('username-modal').classList.remove('hidden');
    return;
  }

  const newProf = {
    id: state.user.id,
    username: metaName,
    display_name: metaName,
    avatar_emoji: pickRandom(RANDOM_EMOJIS),
    avatar_color: pickRandom(RANDOM_COLORS),
    banner_color: '#7c3aed',
    coins: 0,
    mile_coins: 0,
    last_seen: new Date().toISOString()
  };
  const { data: created } = await sb.from('profiles').insert(newProf).select().single();
  state.profile = created || newProf;
  updateMyProfileUI();
}

function updateMyProfileUI() {
  if (!state.profile) return;
  renderAvatarEl($('my-avatar'), state.profile);
  $('my-display-name').textContent = state.profile.display_name || state.profile.username;
  $('my-username').textContent = `@${state.profile.username}`;
  $('treb-balance').textContent = Number(state.profile.coins || 0).toFixed(2);
  $('mile-balance').textContent = Number(state.profile.mile_coins || 0).toFixed(2);
  if (state.profile.wallet_address) {
    $('wallet-connect-btn').title = state.profile.wallet_address;
  }
}

async function loadProfiles() {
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
  const { data: allRooms } = await sb.from('rooms').select('*').order('created_at', { ascending: true });
  const { data: myMemberships } = await sb
    .from('room_members')
    .select('room_id, user_id, last_read_at')
    .eq('user_id', state.user.id);

  const myRoomIds = (myMemberships || []).map((m) => m.room_id);
  const memberSet = new Set(myRoomIds);

  state.roomMembersByRoom = {};
  state.roomReadByRoom = {};
  if (myRoomIds.length) {
    const { data: allMembers } = await sb
      .from('room_members')
      .select('room_id, user_id, last_read_at')
      .in('room_id', myRoomIds);
    (allMembers || []).forEach((m) => {
      if (!state.roomMembersByRoom[m.room_id]) state.roomMembersByRoom[m.room_id] = [];
      state.roomMembersByRoom[m.room_id].push(m.user_id);

      if (m.user_id !== state.user.id && m.last_read_at) {
        const prev = state.roomReadByRoom[m.room_id];
        if (!prev || new Date(m.last_read_at) > new Date(prev)) {
          state.roomReadByRoom[m.room_id] = m.last_read_at;
        }
      }
    });
  }

  state.rooms = (allRooms || []).filter((r) => {
    if (r.is_channel || r.is_group) return true;
    return memberSet.has(r.id);
  });

  state.rooms.sort((a, b) => {
    if (a.name === 'Новости Trebs Chat') return -1;
    if (b.name === 'Новости Trebs Chat') return 1;
    return 0;
  });

  renderChatList();
}

function getDmPartner(room) {
  if (!room || room.is_group || room.is_channel) return null;

  const members = state.roomMembersByRoom?.[room.id] || [];
  const otherMemberId = members.find((id) => id !== state.user.id);
  if (otherMemberId && state.profilesById[otherMemberId]) {
    return state.profilesById[otherMemberId];
  }

  const uuids = (room.name || '').match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) || [];
  const otherUuid = uuids.find((id) => id.toLowerCase() !== state.user.id.toLowerCase());
  if (otherUuid && state.profilesById[otherUuid]) {
    return state.profilesById[otherUuid];
  }

  if (room.created_by && room.created_by !== state.user.id && state.profilesById[room.created_by]) {
    return state.profilesById[room.created_by];
  }

  const cleanName = (room.name || '').replace(/^dm[:_]/i, '');
  const tokens = cleanName.split(/[:_,\s]+/).filter(Boolean);
  for (const tok of tokens) {
    const byName = Object.values(state.profilesById).find(
      (p) => p.id !== state.user.id && p.username?.toLowerCase() === tok.toLowerCase()
    );
    if (byName) return byName;
  }

  return null;
}

function getRoomDisplay(room) {
  if (room.is_channel) {
    const isOfficial = room.name === 'Новости Trebs Chat';
    return {
      title: room.name,
      subtitle: isOfficial ? 'Официальный канал новостей' : 'Канал',
      emoji: isOfficial ? '📢' : '📣',
      color: '#7c3aed',
      profile: null
    };
  }
  if (room.is_group) {
    return { title: room.name, subtitle: 'Группа', emoji: '👥', color: '#2563eb', profile: null };
  }
  const partner = getDmPartner(room);
  return {
    title: partner?.display_name || partner?.username || 'Личный чат',
    subtitle: partner ? `@${partner.username}` : 'Личный чат',
    emoji: partner?.avatar_emoji || '💬',
    color: partner?.avatar_color || '#7c3aed',
    profile: partner
  };
}

function updateActiveHeaderStatus() {
  if (!state.activeRoom) return;
  const info = getRoomDisplay(state.activeRoom);
  const subEl = $('active-chat-subtitle');
  if (info.profile) {
    const online = isUserOnline(info.profile);
    subEl.innerHTML = `${escapeHtml(info.subtitle)} • <span class="status-dot ${online ? 'online' : 'offline'}"></span>${online ? 'в сети' : 'не в сети'}`;
  } else {
    subEl.textContent = info.subtitle;
  }
}

function renderChatList() {
  const list = $('chat-list');
  const query = ($('chat-search').value || '').trim().toLowerCase();
  list.innerHTML = '';

  if (state.activeFilter === 'contacts') {
    const contactProfiles = state.contacts.map((id) => state.profilesById[id]).filter(Boolean);
    const filtered = contactProfiles.filter((p) =>
      `${p.display_name || ''} ${p.username}`.toLowerCase().includes(query)
    );
    if (!filtered.length) {
      list.innerHTML = '<p class="muted" style="padding:12px;">Контактов пока нет. Нажмите ✏️ чтобы добавить по @User.</p>';
      return;
    }
    filtered.forEach((p) => {
      const online = isUserOnline(p);
      const item = document.createElement('div');
      item.className = 'chat-item';
      const av = document.createElement('div');
      av.className = 'avatar';
      renderAvatarEl(av, p);
      item.appendChild(av);
      item.insertAdjacentHTML('beforeend', `
        <div class="chat-item-meta">
          <div class="chat-item-top"><span class="chat-item-name">${escapeHtml(p.display_name || p.username)}</span></div>
          <div class="chat-item-preview"><span class="status-dot ${online ? 'online' : 'offline'}"></span>@${escapeHtml(p.username)} • ${getOnlineText(p)}</div>
        </div>
      `);
      item.onclick = () => openOrCreateDm(p.id);
      list.appendChild(item);
    });
    return;
  }

  const filteredRooms = state.rooms.filter((r) => {
    if (state.activeFilter === 'dm' && (r.is_group || r.is_channel)) return false;
    if (state.activeFilter === 'group' && !r.is_group) return false;
    if (state.activeFilter === 'channel' && !r.is_channel) return false;
    const info = getRoomDisplay(r);
    return `${info.title} ${info.subtitle}`.toLowerCase().includes(query);
  });

  filteredRooms.forEach((room) => {
    const info = getRoomDisplay(room);
    const item = document.createElement('div');
    item.className = `chat-item ${state.activeRoom?.id === room.id ? 'active' : ''}`;
    const av = document.createElement('div');
    av.className = 'avatar';
    renderAvatarEl(av, info.profile, info.emoji, info.color);
    item.appendChild(av);

    const unread = state.unreadCounts[room.id] || 0;
    const statusHtml = info.profile
      ? `<span class="status-dot ${isUserOnline(info.profile) ? 'online' : 'offline'}"></span>${escapeHtml(info.subtitle)} • ${getOnlineText(info.profile)}`
      : escapeHtml(info.subtitle);

    item.insertAdjacentHTML('beforeend', `
      <div class="chat-item-meta">
        <div class="chat-item-top">
          <span class="chat-item-name">${escapeHtml(info.title)}</span>
          ${unread ? `<span class="unread-badge">${unread}</span>` : ''}
        </div>
        <div class="chat-item-preview">${statusHtml}</div>
      </div>
    `);
    item.onclick = () => selectRoom(room);
    list.appendChild(item);
  });
}

async function selectRoom(room) {
  state.activeRoom = room;
  state.unreadCounts[room.id] = 0;
  updateTabTitle();

  const info = getRoomDisplay(room);
  renderAvatarEl($('active-chat-avatar'), info.profile, info.emoji, info.color);
  $('active-chat-title').textContent = info.title;
  updateActiveHeaderStatus();

  const isReadOnlyChannel = room.is_channel && room.created_by && room.created_by !== state.user.id;
  $('composer-area').classList.toggle('hidden', isReadOnlyChannel);
  $('composer-readonly').classList.toggle('hidden', !isReadOnlyChannel);

  const isDm = !room.is_group && !room.is_channel;
  $('audio-call-btn').classList.toggle('hidden', !isDm);
  $('video-call-btn').classList.toggle('hidden', !isDm);

  const canDeleteChat = room.name !== 'Новости Trebs Chat' && (isDm || room.created_by === state.user.id);
  $('delete-chat-btn').classList.toggle('hidden', !canDeleteChat);

  renderChatList();
  await refreshRoomReads(room.id);
  await loadMessages(room.id);
  await markRoomRead(room.id);
}

async function refreshRoomReads(roomId) {
  const { data } = await sb
    .from('room_members')
    .select('user_id, last_read_at')
    .eq('room_id', roomId)
    .neq('user_id', state.user.id);

  let latest = null;
  (data || []).forEach((m) => {
    if (m.last_read_at && (!latest || new Date(m.last_read_at) > new Date(latest))) {
      latest = m.last_read_at;
    }
  });
  state.roomReadByRoom[roomId] = latest;
}

async function deleteActiveChat() {
  const room = state.activeRoom;
  if (!room || room.name === 'Новости Trebs Chat') return;
  if (!confirm('Удалить этот чат?')) return;

  const isDm = !room.is_group && !room.is_channel;
  if (isDm) {
    await sb.from('room_members').delete().eq('room_id', room.id).eq('user_id', state.user.id);
    if (room.created_by === state.user.id) {
      await sb.from('rooms').delete().eq('id', room.id).eq('created_by', state.user.id);
    }
  } else if (room.created_by === state.user.id) {
    await sb.from('messages').delete().eq('room_id', room.id);
    await sb.from('room_members').delete().eq('room_id', room.id);
    await sb.from('rooms').delete().eq('id', room.id);
  }

  state.activeRoom = null;
  state.messages = [];
  await loadRooms();
  if (state.rooms.length) {
    const fallback = state.rooms.find((r) => r.name === 'Новости Trebs Chat') || state.rooms[0];
    await selectRoom(fallback);
  }
}

async function deleteMessage(msgId) {
  if (!confirm('Удалить это сообщение?')) return;
  const { error } = await sb.from('messages').delete().eq('id', msgId);
  if (error) return alert('Не удалось удалить сообщение: ' + error.message);
  state.messages = state.messages.filter((m) => m.id !== msgId);
  renderMessages();
}

async function markRoomRead(roomId) {
  await sb.from('room_members').upsert(
    { room_id: roomId, user_id: state.user.id, last_read_at: new Date().toISOString() },
    { onConflict: 'room_id,user_id' }
  );
}

async function loadMessages(roomId) {
  const { data } = await sb
    .from('messages')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: true })
    .limit(120);

  state.messages = data || [];
  state.lastMessageIso = state.messages.length ? state.messages[state.messages.length - 1].created_at : null;
  renderMessages();
}

async function syncLatestMessages() {
  if (!state.user) return;

  if (state.activeRoom) {
    const prevRead = state.roomReadByRoom[state.activeRoom.id];
    await refreshRoomReads(state.activeRoom.id);
    const readChanged = prevRead !== state.roomReadByRoom[state.activeRoom.id];

    let q = sb
      .from('messages')
      .select('*')
      .eq('room_id', state.activeRoom.id)
      .order('created_at', { ascending: true });

    if (state.lastMessageIso) q = q.gt('created_at', state.lastMessageIso);

    const { data } = await q;
    let hasNew = false;
    if (data && data.length) {
      const existingIds = new Set(state.messages.map((m) => m.id));
      const fresh = data.filter((m) => !existingIds.has(m.id));
      if (fresh.length) {
        state.messages.push(...fresh);
        state.lastMessageIso = state.messages[state.messages.length - 1].created_at;
        hasNew = true;
        await markRoomRead(state.activeRoom.id);
      }
    }

    if (hasNew || readChanged) renderMessages();
  }

  const allowedRoomIds = new Set(state.rooms.map((r) => r.id));
  if (!allowedRoomIds.size) return;

  const { data: globalFresh } = await sb
    .from('messages')
    .select('*')
    .gt('created_at', state.lastGlobalCheckIso)
    .order('created_at', { ascending: true })
    .limit(30);

  if (globalFresh && globalFresh.length) {
    state.lastGlobalCheckIso = globalFresh[globalFresh.length - 1].created_at;
    let updatedUnread = false;

    globalFresh.forEach((m) => {
      if (m.user_id === state.user.id || state.notifiedMsgIds.has(m.id)) return;
      if (!allowedRoomIds.has(m.room_id)) return;
      state.notifiedMsgIds.add(m.id);

      if (m.room_id !== state.activeRoom?.id) {
        state.unreadCounts[m.room_id] = (state.unreadCounts[m.room_id] || 0) + 1;
        updatedUnread = true;
      }
      notifyNewMessage(m);
    });

    if (updatedUnread) renderChatList();
  }
}

function notifyNewMessage(msg) {
  const room = state.rooms.find((r) => r.id === msg.room_id);
  const sender = state.profilesById[msg.user_id];
  const senderTitle = sender?.display_name || `@${msg.username || 'User'}`;
  const preview = msg.msg_type === 'video_note'
    ? '⭕ Видеокружочек'
    : msg.msg_type === 'voice'
      ? '🎤 Голосовое сообщение'
      : msg.content || `📎 ${msg.file_name || 'Медиафайл'}`;

  playBeep(660);
  updateTabTitle();

  showToast({
    title: room?.is_channel || room?.is_group ? `${room.name} • ${senderTitle}` : senderTitle,
    body: preview,
    icon: '💬',
    onClick: () => { if (room) selectRoom(room); }
  });

  if (state.notificationsEnabled && 'Notification' in window && Notification.permission === 'granted') {
    new Notification(`Trebs Chat • ${senderTitle}`, { body: preview });
  }
}

function updateTabTitle() {
  const total = Object.values(state.unreadCounts).reduce((a, b) => a + b, 0);
  document.title = total > 0 ? `(${total}) Trebs Chat` : 'Trebs Chat';
}

function renderMessages() {
  const box = $('messages-container');
  box.innerHTML = '';

  let lastDateKey = null;
  const isChannelOwner = state.activeRoom?.is_channel && state.activeRoom?.created_by === state.user.id;
  const otherReadIso = state.roomReadByRoom[state.activeRoom?.id];
  const otherReadMs = otherReadIso ? new Date(otherReadIso).getTime() : 0;

  state.messages.forEach((msg) => {
    const d = new Date(msg.created_at);
    const dateKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (dateKey !== lastDateKey) {
      lastDateKey = dateKey;
      const divider = document.createElement('div');
      divider.className = 'date-divider';
      divider.innerHTML = `<span>${escapeHtml(formatDateDivider(msg.created_at))}</span>`;
      box.appendChild(divider);
    }

    if (msg.msg_type === 'system') {
      box.insertAdjacentHTML('beforeend', `
        <div class="msg-row system"><div class="system-pill">${escapeHtml(msg.content)} • ${formatTime(msg.created_at)}</div></div>
      `);
      return;
    }

    const mine = msg.user_id === state.user.id;
    const canDelete = mine || isChannelOwner;
    const senderProf = state.profilesById[msg.user_id];
    const isRead = mine && otherReadMs > 0 && otherReadMs >= new Date(msg.created_at).getTime();

    const row = document.createElement('div');
    row.className = `msg-row ${mine ? 'mine' : ''}`;

    const av = document.createElement('div');
    av.className = 'avatar';
    av.style.width = '32px';
    av.style.height = '32px';
    av.style.fontSize = '15px';
    av.style.cursor = 'pointer';
    renderAvatarEl(av, senderProf, '💬');
    if (senderProf) av.onclick = () => openUserInfoModal(senderProf.id);
    row.appendChild(av);

    const bubble = document.createElement('div');
    bubble.className = `bubble ${msg.msg_type === 'video_note' ? 'circle-bubble' : ''}`;

    if (!mine && msg.msg_type !== 'video_note') {
      const senderName = senderProf?.display_name || msg.username || 'User';
      bubble.insertAdjacentHTML('beforeend', `<div class="bubble-sender">${escapeHtml(senderName)}</div>`);
    }

    if (msg.media_url) {
      if (msg.msg_type === 'video_note') {
        const wrap = document.createElement('div');
        wrap.className = 'video-note-wrap';
        const vid = document.createElement('video');
        vid.src = msg.media_url;
        vid.playsInline = true;
        vid.loop = true;
        vid.muted = true;
        wrap.appendChild(vid);
        wrap.insertAdjacentHTML('beforeend', `<span class="video-note-badge">⭕ Нажмите</span>`);
        wrap.onclick = () => {
          if (vid.paused) {
            vid.muted = false;
            vid.play().catch(() => {});
          } else {
            vid.pause();
          }
        };
        bubble.appendChild(wrap);
      } else if (msg.msg_type === 'voice' || (msg.media_type || '').startsWith('audio/')) {
        const audio = document.createElement('audio');
        audio.className = 'media-audio';
        audio.controls = true;
        audio.src = msg.media_url;
        bubble.appendChild(audio);
      } else if ((msg.media_type || '').startsWith('image/')) {
        const img = document.createElement('img');
        img.className = 'media-img';
        img.src = msg.media_url;
        img.alt = msg.file_name || 'Изображение';
        img.onclick = () => {
          $('lightbox-img').src = msg.media_url;
          $('lightbox-modal').classList.remove('hidden');
        };
        bubble.appendChild(img);
      } else if ((msg.media_type || '').startsWith('video/')) {
        const vid = document.createElement('video');
        vid.className = 'media-video';
        vid.controls = true;
        vid.playsInline = true;
        vid.src = msg.media_url;
        bubble.appendChild(vid);
      } else {
        const card = document.createElement('a');
        card.className = 'file-card';
        card.href = msg.media_url;
        card.target = '_blank';
        card.download = msg.file_name || 'file';
        card.innerHTML = `
          <span class="file-icon">📄</span>
          <div class="file-info">
            <div class="file-name">${escapeHtml(msg.file_name || 'Файл')}</div>
            <div class="file-size">${formatBytes(msg.file_size)} • Скачать</div>
          </div>
        `;
        bubble.appendChild(card);
      }
    }

    if (msg.content && msg.msg_type !== 'video_note') {
      bubble.insertAdjacentHTML('beforeend', `<div class="bubble-text">${escapeHtml(msg.content)}</div>`);
    }

    const meta = document.createElement('div');
    meta.className = 'bubble-meta';
    const ticksHtml = mine
      ? `<span class="read-ticks ${isRead ? 'read' : ''}" title="${isRead ? 'Прочитано' : 'Отправлено'}">${isRead ? '✓✓' : '✓'}</span>`
      : '';
    meta.innerHTML = `<span>${formatTime(msg.created_at)}</span>${ticksHtml}`;
    if (canDelete) {
      const delBtn = document.createElement('button');
      delBtn.className = 'msg-delete-btn';
      delBtn.type = 'button';
      delBtn.title = 'Удалить сообщение';
      delBtn.textContent = '🗑️';
      delBtn.onclick = (e) => {
        e.stopPropagation();
        deleteMessage(msg.id);
      };
      meta.appendChild(delBtn);
    }
    bubble.appendChild(meta);

    row.appendChild(bubble);
    box.appendChild(row);
  });

  box.scrollTop = box.scrollHeight;
}

async function sendTextMessage() {
  const input = $('message-input');
  const text = input.value.trim();
  if (!text || !state.activeRoom) return;
  if (state.activeRoom.is_channel && state.activeRoom.created_by && state.activeRoom.created_by !== state.user.id) {
    return alert('В этом канале писать может только администратор.');
  }

  input.value = '';
  const payload = {
    room_id: state.activeRoom.id,
    user_id: state.user.id,
    username: state.profile?.username || 'User',
    content: text,
    msg_type: 'text'
  };
  await sb.from('messages').insert(payload);
  await syncLatestMessages();
}

async function uploadAndSendFile(fileOrBlob, fileName, mimeType, msgType = 'file', caption = '') {
  if (!state.activeRoom) return;
  if (fileOrBlob.size > MAX_UPLOAD_BYTES) {
    return alert('Файл слишком большой! Максимум 50 МБ.');
  }

  $('upload-progress-bar').classList.remove('hidden');
  try {
    const ext = (fileName.split('.').pop() || 'bin').replace(/[^a-zA-Z0-9]/g, '');
    const path = `${state.user.id}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error: upErr } = await sb.storage.from('chat-media').upload(path, fileOrBlob, {
      contentType: mimeType || 'application/octet-stream',
      upsert: false
    });
    if (upErr) throw upErr;

    const { data: pub } = sb.storage.from('chat-media').getPublicUrl(path);
    await sb.from('messages').insert({
      room_id: state.activeRoom.id,
      user_id: state.user.id,
      username: state.profile?.username || 'User',
      content: caption || (msgType === 'voice' ? '🎤 Голосовое сообщение' : ''),
      msg_type: msgType,
      media_url: pub.publicUrl,
      media_type: mimeType || 'application/octet-stream',
      file_name: fileName,
      file_size: fileOrBlob.size
    });
    await syncLatestMessages();
  } catch (err) {
    alert('Ошибка загрузки файла: ' + (err.message || err));
  } finally {
    $('upload-progress-bar').classList.add('hidden');
  }
}

async function startVoiceRecording() {
  if (!state.activeRoom) return;
  try {
    state.recStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
    state.mediaRecorder = new MediaRecorder(state.recStream, { mimeType: mime });
    state.recordedChunks = [];
    state.recType = 'voice';
    state.recCancelled = false;
    state.recSeconds = 0;

    state.mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) state.recordedChunks.push(e.data); };
    state.mediaRecorder.onstop = async () => {
      cleanupRecorderStream();
      if (state.recCancelled || !state.recordedChunks.length) return;
      const blob = new Blob(state.recordedChunks, { type: mime });
      const ext = mime.includes('mp4') ? 'm4a' : 'webm';
      await uploadAndSendFile(blob, `voice_${Date.now()}.${ext}`, mime, 'voice');
    };

    state.mediaRecorder.start();
    $('composer-area').classList.add('hidden');
    $('voice-recording-bar').classList.remove('hidden');
    $('voice-rec-timer').textContent = '0:00';
    state.recTimerId = setInterval(() => {
      state.recSeconds += 1;
      $('voice-rec-timer').textContent = formatDuration(state.recSeconds);
    }, 1000);
  } catch (err) {
    alert('Нет доступа к микрофону: ' + err.message);
  }
}

async function startCircleRecording() {
  if (!state.activeRoom) return;
  try {
    state.recStream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 480 }, height: { ideal: 480 }, facingMode: 'user' },
      audio: true
    });
    $('circle-preview-video').srcObject = state.recStream;

    const mime = MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : 'video/mp4';
    state.mediaRecorder = new MediaRecorder(state.recStream, { mimeType: mime });
    state.recordedChunks = [];
    state.recType = 'video_note';
    state.recCancelled = false;
    state.recSeconds = 0;

    state.mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) state.recordedChunks.push(e.data); };
    state.mediaRecorder.onstop = async () => {
      cleanupRecorderStream();
      if (state.recCancelled || !state.recordedChunks.length) return;
      const blob = new Blob(state.recordedChunks, { type: mime });
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      await uploadAndSendFile(blob, `circle_${Date.now()}.${ext}`, mime, 'video_note');
    };

    state.mediaRecorder.start();
    $('circle-modal').classList.remove('hidden');
    $('circle-rec-timer').textContent = '0:00';
    state.recTimerId = setInterval(() => {
      state.recSeconds += 1;
      $('circle-rec-timer').textContent = formatDuration(state.recSeconds);
      if (state.recSeconds >= 60) stopActiveRecording(false);
    }, 1000);
  } catch (err) {
    alert('Нет доступа к камере или микрофону: ' + err.message);
  }
}

function stopActiveRecording(cancel = false) {
  state.recCancelled = cancel;
  if (state.recTimerId) {
    clearInterval(state.recTimerId);
    state.recTimerId = null;
  }
  if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
    state.mediaRecorder.stop();
  } else {
    cleanupRecorderStream();
  }
  $('voice-recording-bar').classList.add('hidden');
  $('circle-modal').classList.add('hidden');
  if (state.activeRoom) $('composer-area').classList.remove('hidden');
}

function cleanupRecorderStream() {
  if (state.recStream) {
    state.recStream.getTracks().forEach((t) => t.stop());
    state.recStream = null;
  }
  $('circle-preview-video').srcObject = null;
}

function compressImage(file, maxW, maxH) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * ratio);
      canvas.height = Math.round(img.height * ratio);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = reject;
    img.src = url;
  });
}

function openProfileModal() {
  const p = state.profile;
  if (!p) return;
  state.pendingAvatarUrl = p.avatar_url || null;
  state.pendingBannerUrl = p.banner_url || null;
  state.selectedBannerColor = p.banner_color || '#7c3aed';

  updateBannerPreview($('profile-banner-preview'), state.selectedBannerColor, state.pendingBannerUrl);
  renderAvatarEl($('profile-avatar-preview'), { ...p, avatar_url: state.pendingAvatarUrl });
  $('profile-username-badge').textContent = `@${p.username}`;
  $('profile-display-name').value = p.display_name || '';
  $('profile-bio').value = p.bio || '';

  document.querySelectorAll('#banner-color-picker .color-dot').forEach((dot) => {
    dot.classList.toggle('active', dot.dataset.color === state.selectedBannerColor);
  });

  $('profile-modal').classList.remove('hidden');
}

function updateBannerPreview(el, color, url) {
  if (!el) return;
  if (url) {
    el.style.backgroundImage = `url("${url}")`;
    el.style.backgroundColor = color || '#7c3aed';
  } else {
    el.style.backgroundImage = '';
    el.style.backgroundColor = color || '#7c3aed';
  }
}

async function saveProfile() {
  const updates = {
    display_name: $('profile-display-name').value.trim() || state.profile.username,
    bio: $('profile-bio').value.trim(),
    avatar_url: state.pendingAvatarUrl,
    banner_color: state.selectedBannerColor,
    banner_url: state.pendingBannerUrl
  };
  const { error } = await sb.from('profiles').update(updates).eq('id', state.user.id);
  if (error) return alert('Ошибка сохранения профиля: ' + error.message);

  state.profile = { ...state.profile, ...updates };
  state.profilesById[state.user.id] = state.profile;
  updateMyProfileUI();
  renderChatList();
  renderMessages();
  $('profile-modal').classList.add('hidden');
}

function openUserInfoModal(userId) {
  const p = state.profilesById[userId];
  if (!p) return;
  updateBannerPreview($('info-banner'), p.banner_color || '#7c3aed', p.banner_url);
  renderAvatarEl($('info-avatar'), p);
  $('info-display-name').textContent = p.display_name || p.username;
  $('info-username').textContent = `@${p.username}`;

  const online = isUserOnline(p);
  const stEl = $('info-online-status');
  stEl.className = `status-text ${online ? 'online' : ''}`;
  stEl.innerHTML = `<span class="status-dot ${online ? 'online' : 'offline'}"></span>${getOnlineText(p)}`;

  $('info-bio').textContent = p.bio || 'Нет описания';

  const isContact = state.contacts.includes(p.id);
  $('info-toggle-contact-btn').textContent = isContact ? 'Удалить из контактов' : 'Добавить в контакты';
  $('info-toggle-contact-btn').onclick = async () => {
    if (isContact) {
      await sb.from('contacts').delete().eq('user_id', state.user.id).eq('contact_id', p.id);
    } else {
      await sb.from('contacts').insert({ user_id: state.user.id, contact_id: p.id });
    }
    await loadContacts();
    renderChatList();
    $('user-info-modal').classList.add('hidden');
  };

  $('info-start-dm-btn').onclick = () => {
    $('user-info-modal').classList.add('hidden');
    openOrCreateDm(p.id);
  };
  $('info-send-treb-btn').onclick = () => {
    $('user-info-modal').classList.add('hidden');
    $('transfer-to-input').value = `@${p.username}`;
    $('transfer-modal').classList.remove('hidden');
  };

  $('user-info-modal').classList.remove('hidden');
}

async function openOrCreateDm(otherId) {
  const ids = [state.user.id, otherId].sort();
  const roomName = `dm:${ids[0]}:${ids[1]}`;
  let existing = state.rooms.find(
    (r) => !r.is_group && !r.is_channel && (r.name === roomName || getDmPartner(r)?.id === otherId)
  );
  if (!existing) {
    const { data: created } = await sb
      .from('rooms')
      .insert({ name: roomName, is_group: false, is_channel: false, created_by: state.user.id })
      .select()
      .single();
    if (created) {
      await sb.from('room_members').upsert([
        { room_id: created.id, user_id: state.user.id },
        { room_id: created.id, user_id: otherId }
      ]);
      await loadRooms();
      existing = state.rooms.find((r) => r.id === created.id);
    }
  }
  if (existing) await selectRoom(existing);
}

function subscribeCallSignaling() {
  if (state.callChannel) sb.removeChannel(state.callChannel);
  state.callChannel = sb.channel(`calls:${state.user.id}`);
  state.callChannel
    .on('broadcast', { event: 'signal' }, async ({ payload }) => {
      if (payload.to !== state.user.id) return;
      if (payload.type === 'offer') {
        state.callPeerId = payload.from;
        state.pendingOffer = payload;
        const caller = state.profilesById[payload.from];
        const callerLabel = caller ? `@${caller.username}` : '@User';
        $('incoming-caller-name').textContent = callerLabel;
        $('incoming-call-banner').classList.remove('hidden');

        playBeep(880);
        showToast({
          title: 'Входящий звонок',
          body: `${callerLabel} звонит вам`,
          icon: '📞'
        });
        if (state.notificationsEnabled && 'Notification' in window && Notification.permission === 'granted') {
          new Notification('Trebs Chat • Входящий звонок', { body: `${callerLabel} звонит вам` });
        }
      } else if (payload.type === 'answer' && state.pc) {
        await state.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
      } else if (payload.type === 'ice' && state.pc && payload.candidate) {
        await state.pc.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
      } else if (payload.type === 'hangup') {
        endCall(false);
      }
    })
    .subscribe();
}

function sendSignal(to, payload) {
  sb.channel(`calls:${to}`).send({
    type: 'broadcast',
    event: 'signal',
    payload: { ...payload, from: state.user.id, to }
  });
}

async function startCall(withVideo) {
  const partner = getDmPartner(state.activeRoom);
  if (!partner) return alert('Звонить можно только в личных чатах.');
  state.callPeerId = partner.id;
  state.isCaller = true;
  await initPeerAndMedia(withVideo);
  const offer = await state.pc.createOffer();
  offer.sdp = boostOpus(offer.sdp);
  await state.pc.setLocalDescription(offer);
  sendSignal(partner.id, { type: 'offer', sdp: offer, withVideo });
}

async function acceptIncomingCall() {
  const offer = state.pendingOffer;
  if (!offer) return;
  $('incoming-call-banner').classList.add('hidden');
  state.isCaller = false;
  await initPeerAndMedia(offer.withVideo);
  await state.pc.setRemoteDescription(new RTCSessionDescription(offer.sdp));
  const answer = await state.pc.createAnswer();
  answer.sdp = boostOpus(answer.sdp);
  await state.pc.setLocalDescription(answer);
  sendSignal(offer.from, { type: 'answer', sdp: answer });
}

function boostOpus(sdp) {
  return sdp.replace(/a=fmtp:111 /g, 'a=fmtp:111 maxaveragebitrate=96000;useinbandfec=1;');
}

async function initPeerAndMedia(withVideo) {
  $('call-modal').classList.remove('hidden', 'minimized-mode');
  $('minimize-call-btn').textContent = '🗕';
  $('call-status-text').textContent = 'Соединение...';

  const audioConstraints = {
    echoCancellation: true,
    autoGainControl: true,
    noiseSuppression: state.nsEnabled
  };

  try {
    state.localStream = await navigator.mediaDevices.getUserMedia({
      audio: audioConstraints,
      video: withVideo ? { width: { ideal: 640 }, height: { ideal: 480 } } : false
    });
  } catch {
    state.localStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints, video: false });
  }

  $('local-video').srcObject = state.localStream;
  await populateMicrophones();

  state.pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  state.localStream.getTracks().forEach((t) => state.pc.addTrack(t, state.localStream));

  state.pc.ontrack = (e) => {
    $('remote-video').srcObject = e.streams[0];
    $('remote-video').play().catch(() => {});
  };
  state.pc.onicecandidate = (e) => {
    if (e.candidate && state.callPeerId) sendSignal(state.callPeerId, { type: 'ice', candidate: e.candidate });
  };
  state.pc.onconnectionstatechange = () => {
    const st = state.pc?.connectionState;
    if (st === 'connected') {
      $('call-status-text').textContent = 'В звонке';
      startCallTimer();
    } else if (st === 'disconnected' || st === 'failed') {
      state.pc.restartIce?.();
    }
  };
  state.inCall = true;
}

async function populateMicrophones() {
  const devices = await navigator.mediaDevices.enumerateDevices();
  const mics = devices.filter((d) => d.kind === 'audioinput');
  const sel = $('mic-select');
  sel.innerHTML = '';
  mics.forEach((m, i) => {
    const opt = document.createElement('option');
    opt.value = m.deviceId;
    opt.textContent = m.label || `Микрофон ${i + 1}`;
    sel.appendChild(opt);
  });
}

function startCallTimer() {
  if (state.callTimerId) return;
  state.callSeconds = 0;
  state.callMileEarned = 0;
  state.callTimerId = setInterval(async () => {
    state.callSeconds += 1;
    $('call-timer-text').textContent = formatDuration(state.callSeconds);
    if (state.callSeconds % 60 === 0) {
      const { data: newMile } = await sb.rpc('reward_call_minute');
      state.callMileEarned += CALL_MILE_PER_MINUTE;
      $('call-mile-earned').textContent = `+${state.callMileEarned.toFixed(2)} MILE Coin`;
      if (newMile !== null && state.profile) {
        state.profile.mile_coins = newMile;
        updateMyProfileUI();
      }
    }
  }, 1000);
}

function endCall(notifyPeer = true) {
  if (notifyPeer && state.callPeerId) sendSignal(state.callPeerId, { type: 'hangup' });
  if (state.callTimerId) clearInterval(state.callTimerId);
  state.callTimerId = null;
  if (state.pc) state.pc.close();
  state.pc = null;
  if (state.localStream) state.localStream.getTracks().forEach((t) => t.stop());
  state.localStream = null;
  state.inCall = false;
  state.callPeerId = null;
  $('incoming-call-banner').classList.add('hidden');
  $('call-modal').classList.add('hidden');
  $('call-modal').classList.remove('minimized-mode');
}

async function refreshMfaUI() {
  const { data } = await sb.auth.mfa.listFactors();
  const verified = (data?.totp || []).find((f) => f.status === 'verified');
  if (verified) {
    $('mfa-status-text').textContent = '2FA включена ✅';
    $('mfa-enroll-btn').classList.add('hidden');
    $('mfa-disable-btn').classList.remove('hidden');
    $('mfa-disable-btn').dataset.factorId = verified.id;
  } else {
    $('mfa-status-text').textContent = '2FA отключена';
    $('mfa-enroll-btn').classList.remove('hidden');
    $('mfa-disable-btn').classList.add('hidden');
  }
  $('mfa-qr-box').classList.add('hidden');
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function bindUI() {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.user) pingOnlineStatus();
  });

  $('tab-login').onclick = () => {
    $('tab-login').classList.add('active');
    $('tab-register').classList.remove('active');
    $('login-form').classList.remove('hidden');
    $('register-form').classList.add('hidden');
    setAuthStatus('');
  };
  $('tab-register').onclick = () => {
    $('tab-register').classList.add('active');
    $('tab-login').classList.remove('active');
    $('register-form').classList.remove('hidden');
    $('login-form').classList.add('hidden');
    setAuthStatus('');
  };

  $('login-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('login-submit-btn');
    btn.disabled = true;
    setAuthStatus('⏳ Входим в аккаунт...');
    const { data, error } = await sb.auth.signInWithPassword({
      email: $('login-email').value.trim(),
      password: $('login-password').value
    });
    btn.disabled = false;
    if (error) return setAuthStatus('❌ ' + error.message, 'error');

    const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2') {
      setAuthStatus('🔐 Введите код двухфакторной защиты');
      $('mfa-login-box').classList.remove('hidden');
      return;
    }
    state.user = data.user;
    setAuthStatus('✅ Успешный вход!', 'success');
    await enterApp();
  };

  $('mfa-login-verify-btn').onclick = async () => {
    const { data: factors } = await sb.auth.mfa.listFactors();
    const totp = factors?.totp?.[0];
    if (!totp) return;
    const { error } = await sb.auth.mfa.challengeAndVerify({
      factorId: totp.id,
      code: $('mfa-login-code').value.trim()
    });
    if (error) return setAuthStatus('❌ Неверный код 2FA', 'error');
    const { data: { user } } = await sb.auth.getUser();
    state.user = user;
    $('mfa-login-box').classList.add('hidden');
    await enterApp();
  };

  $('register-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('reg-submit-btn');
    const username = $('reg-username').value.trim().replace(/^@/, '');
    if (username.length < 3) return setAuthStatus('❌ Минимум 3 символа для @username', 'error');

    btn.disabled = true;
    setAuthStatus('⏳ Создаём аккаунт...');
    const { data, error } = await sb.auth.signUp({
      email: $('reg-email').value.trim(),
      password: $('reg-password').value,
      options: { data: { username } }
    });
    btn.disabled = false;
    if (error) return setAuthStatus('❌ ' + error.message, 'error');

    if (data.session) {
      state.user = data.user;
      setAuthStatus('✅ Аккаунт создан!', 'success');
      await enterApp();
    } else {
      setAuthStatus('✅ Аккаунт создан! Подтвердите email и войдите.', 'success');
    }
  };

  $('web3-login-btn').onclick = async () => {
    if (!window.ethereum) return setAuthStatus('❌ Установите MetaMask или другой Web3-кошелёк', 'error');
    setAuthStatus('⏳ Подключаем Web3-кошелёк...');
    const { data, error } = await sb.auth.signInWithWeb3({ chain: 'ethereum', statement: 'Вход в Trebs Chat' });
    if (error) return setAuthStatus('❌ ' + error.message, 'error');
    state.user = data.user;
    await enterApp();
  };

  $('save-username-btn').onclick = async () => {
    const username = $('setup-username-input').value.trim().replace(/^@/, '');
    if (username.length < 3) return alert('Минимум 3 символа');
    const prof = {
      id: state.user.id,
      username,
      display_name: username,
      avatar_emoji: pickRandom(RANDOM_EMOJIS),
      avatar_color: pickRandom(RANDOM_COLORS),
      banner_color: '#7c3aed',
      coins: 0,
      mile_coins: 0,
      last_seen: new Date().toISOString()
    };
    const { error } = await sb.from('profiles').insert(prof);
    if (error) return alert('Ошибка: ' + error.message);
    state.profile = prof;
    $('username-modal').classList.add('hidden');
    await enterApp();
  };

  $('chat-search').oninput = renderChatList;
  document.querySelectorAll('#filter-pills .pill').forEach((pill) => {
    pill.onclick = () => {
      document.querySelectorAll('#filter-pills .pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      state.activeFilter = pill.dataset.filter;
      renderChatList();
    };
  });

  $('delete-chat-btn').onclick = deleteActiveChat;

  $('send-btn').onclick = sendTextMessage;
  $('message-input').onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendTextMessage();
    }
  };
  $('attach-file-btn').onclick = () => $('chat-file-input').click();
  $('chat-file-input').onchange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await uploadAndSendFile(file, file.name, file.type, 'file');
  };

  $('voice-record-btn').onclick = startVoiceRecording;
  $('voice-cancel-btn').onclick = () => stopActiveRecording(true);
  $('voice-send-btn').onclick = () => stopActiveRecording(false);

  $('circle-record-btn').onclick = startCircleRecording;
  $('circle-cancel-btn').onclick = () => stopActiveRecording(true);
  $('circle-send-btn').onclick = () => stopActiveRecording(false);

  $('my-profile-trigger').onclick = openProfileModal;
  $('close-profile-modal').onclick = () => $('profile-modal').classList.add('hidden');
  $('save-profile-btn').onclick = saveProfile;
  $('profile-username-badge').onclick = () => {
    navigator.clipboard?.writeText(`@${state.profile.username}`);
    alert('Юзернейм скопирован!');
  };
  document.querySelectorAll('#banner-color-picker .color-dot').forEach((dot) => {
    dot.onclick = () => {
      state.selectedBannerColor = dot.dataset.color;
      state.pendingBannerUrl = null;
      document.querySelectorAll('#banner-color-picker .color-dot').forEach((d) => d.classList.remove('active'));
      dot.classList.add('active');
      updateBannerPreview($('profile-banner-preview'), state.selectedBannerColor, null);
    };
  });
  $('banner-file-input').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    state.pendingBannerUrl = await compressImage(file, 480, 180);
    updateBannerPreview($('profile-banner-preview'), state.selectedBannerColor, state.pendingBannerUrl);
  };
  $('avatar-file-input').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    state.pendingAvatarUrl = await compressImage(file, 160, 160);
    renderAvatarEl($('profile-avatar-preview'), { ...state.profile, avatar_url: state.pendingAvatarUrl });
  };

  $('chat-header-info').onclick = () => {
    const partner = getDmPartner(state.activeRoom);
    if (partner) openUserInfoModal(partner.id);
  };
  $('close-user-info-modal').onclick = () => $('user-info-modal').classList.add('hidden');

  $('open-settings-btn').onclick = () => {
    refreshMfaUI();
    $('settings-modal').classList.remove('hidden');
  };
  $('close-settings-modal').onclick = () => $('settings-modal').classList.add('hidden');
  document.querySelectorAll('.theme-chip').forEach((btn) => {
    btn.onclick = () => applyTheme(btn.dataset.theme);
  });
  $('change-email-btn').onclick = async () => {
    const email = $('new-email-input').value.trim();
    if (!email) return;
    const { error } = await sb.auth.updateUser({ email });
    alert(error ? error.message : 'Письмо для подтверждения новой почты отправлено!');
  };
  $('mfa-enroll-btn').onclick = async () => {
    const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp' });
    if (error) return alert(error.message);
    $('mfa-qr-img').src = data.totp.qr_code;
    $('mfa-secret-text').textContent = data.totp.secret;
    $('mfa-verify-btn').dataset.factorId = data.id;
    $('mfa-qr-box').classList.remove('hidden');
  };
  $('mfa-verify-btn').onclick = async () => {
    const factorId = $('mfa-verify-btn').dataset.factorId;
    const { error } = await sb.auth.mfa.challengeAndVerify({
      factorId,
      code: $('mfa-verify-code').value.trim()
    });
    if (error) return alert(error.message);
    await refreshMfaUI();

    const { data: newMile } = await sb.rpc('claim_mfa_reward');
    if (newMile !== null && newMile !== undefined) {
      if (state.profile) {
        state.profile.mile_coins = newMile;
        updateMyProfileUI();
      }
      alert('2FA подключена! Вы получили +100 MILE Coin 🎉');
    }
  };
  $('mfa-disable-btn').onclick = async () => {
    const factorId = $('mfa-disable-btn').dataset.factorId;
    await sb.auth.mfa.unenroll({ factorId });
    await refreshMfaUI();
  };
  $('logout-btn').onclick = async () => {
    await sb.auth.signOut();
    location.reload();
  };

  $('new-chat-btn').onclick = () => $('new-chat-modal').classList.remove('hidden');
  $('close-new-chat-modal').onclick = () => $('new-chat-modal').classList.add('hidden');

  $('add-contact-btn').onclick = async () => {
    const uname = $('add-contact-input').value.trim().replace(/^@/, '').toLowerCase();
    const target = Object.values(state.profilesById).find((p) => p.username.toLowerCase() === uname);
    if (!target) return alert('Пользователь не найден');
    await sb.from('contacts').upsert({ user_id: state.user.id, contact_id: target.id });
    await loadContacts();
    renderChatList();
    $('new-chat-modal').classList.add('hidden');
  };

  $('create-group-btn').onclick = async () => {
    const name = $('new-group-name').value.trim();
    if (!name) return;
    const { data: room } = await sb.from('rooms').insert({
      name, is_group: true, is_channel: false, created_by: state.user.id
    }).select().single();
    await loadRooms();
    if (room) await selectRoom(room);
    $('new-chat-modal').classList.add('hidden');
  };

  $('create-channel-btn').onclick = async () => {
    const name = $('new-channel-name').value.trim();
    if (!name) return;
    const { data: room } = await sb.from('rooms').insert({
      name,
      description: $('new-channel-desc').value.trim(),
      is_group: false,
      is_channel: true,
      created_by: state.user.id
    }).select().single();
    await loadRooms();
    if (room) await selectRoom(room);
    $('new-chat-modal').classList.add('hidden');
  };

  $('open-transfer-btn').onclick = () => {
    const partner = getDmPartner(state.activeRoom);
    $('transfer-to-input').value = partner ? `@${partner.username}` : '';
    $('transfer-modal').classList.remove('hidden');
  };
  $('close-transfer-modal').onclick = () => $('transfer-modal').classList.add('hidden');
  $('confirm-transfer-btn').onclick = async () => {
    const recipient = $('transfer-to-input').value.trim().replace(/^@/, '');
    const amount = Number($('transfer-amount-input').value);
    if (!recipient || !amount || amount <= 0) return alert('Укажите получателя и сумму');
    const { error } = await sb.rpc('transfer_coins', { recipient_username: recipient, amount });
    if (error) return alert('Ошибка перевода: ' + error.message);
    await loadProfiles();
    $('transfer-modal').classList.add('hidden');
    if (state.activeRoom) {
      await sb.from('messages').insert({
        room_id: state.activeRoom.id,
        user_id: state.user.id,
        username: state.profile.username,
        content: `💸 @${state.profile.username} перевёл(а) ${amount.toFixed(2)} TREB Coin → @${recipient}`,
        msg_type: 'system'
      });
      await syncLatestMessages();
    }
  };

  $('open-exchange-btn').onclick = () => {
    $('exchange-mile-available').textContent = Number(state.profile?.mile_coins || 0).toFixed(2);
    $('exchange-modal').classList.remove('hidden');
  };
  $('close-exchange-modal').onclick = () => $('exchange-modal').classList.add('hidden');
  $('exchange-mile-input').oninput = () => {
    const val = Number($('exchange-mile-input').value || 0);
    $('exchange-treb-preview').textContent = (val / MILE_TO_TREB_RATE).toFixed(4);
  };
  $('confirm-exchange-btn').onclick = async () => {
    const mile = Number($('exchange-mile-input').value);
    if (mile < 0.25) return alert('Минимум 0.25 MILE Coin');
    const { error } = await sb.rpc('exchange_mile_to_treb', { mile_amount: mile });
    if (error) return alert('Ошибка обмена: ' + error.message);
    await loadProfiles();
    $('exchange-modal').classList.add('hidden');
  };

  $('notif-toggle-btn').onclick = async () => {
    if (!state.notificationsEnabled && 'Notification' in window) {
      await Notification.requestPermission();
    }
    state.notificationsEnabled = !state.notificationsEnabled;
    localStorage.setItem('trebs_notif', state.notificationsEnabled ? '1' : '0');
    updateNotifButtonUI();
  };
  $('wallet-connect-btn').onclick = async () => {
    if (!window.ethereum) return alert('Web3-кошелёк не найден');
    const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
    if (accounts?.[0]) {
      await sb.from('profiles').update({ wallet_address: accounts[0] }).eq('id', state.user.id);
      state.profile.wallet_address = accounts[0];
      updateMyProfileUI();
      alert(`Кошелёк подключён: ${accounts[0].slice(0, 6)}...${accounts[0].slice(-4)}`);
    }
  };

  $('audio-call-btn').onclick = () => startCall(false);
  $('video-call-btn').onclick = () => startCall(true);
  $('accept-call-btn').onclick = acceptIncomingCall;
  $('reject-call-btn').onclick = () => {
    $('incoming-call-banner').classList.add('hidden');
    if (state.callPeerId) sendSignal(state.callPeerId, { type: 'hangup' });
  };
  $('end-call-btn').onclick = () => endCall(true);
  $('minimize-call-btn').onclick = () => {
    const modal = $('call-modal');
    const isMin = modal.classList.toggle('minimized-mode');
    $('minimize-call-btn').textContent = isMin ? '⤢' : '🗕';
  };
  $('toggle-mic-btn').onclick = () => {
    state.micMuted = !state.micMuted;
    state.localStream?.getAudioTracks().forEach((t) => { t.enabled = !state.micMuted; });
    $('toggle-mic-btn').textContent = state.micMuted ? '🔇 Вкл микрофон' : '🎤 Микрофон';
  };
  $('toggle-cam-btn').onclick = () => {
    state.camMuted = !state.camMuted;
    state.localStream?.getVideoTracks().forEach((t) => { t.enabled = !state.camMuted; });
    $('toggle-cam-btn').textContent = state.camMuted ? '📷 Вкл камеру' : '📹 Камера';
  };
  $('toggle-screen-btn').onclick = async () => {
    if (!state.pc) return;
    const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
    const screenTrack = screenStream.getVideoTracks()[0];
    const sender = state.pc.getSenders().find((s) => s.track?.kind === 'video');
    if (sender) await sender.replaceTrack(screenTrack);
  };
  $('remote-volume').oninput = (e) => {
    $('remote-video').volume = Number(e.target.value);
  };
  $('ns-toggle-btn').onclick = async () => {
    state.nsEnabled = !state.nsEnabled;
    $('ns-toggle-btn').textContent = `Шумоподавление: ${state.nsEnabled ? 'ВКЛ' : 'ВЫКЛ'}`;
    const track = state.localStream?.getAudioTracks()?.[0];
    if (track?.applyConstraints) {
      await track.applyConstraints({ noiseSuppression: state.nsEnabled }).catch(() => {});
    }
  };
  $('mic-select').onchange = async (e) => {
    if (!state.pc) return;
    const newStream = await navigator.mediaDevices.getUserMedia({
      audio: { deviceId: { exact: e.target.value }, echoCancellation: true, autoGainControl: true, noiseSuppression: state.nsEnabled }
    });
    const newTrack = newStream.getAudioTracks()[0];
    const sender = state.pc.getSenders().find((s) => s.track?.kind === 'audio');
    if (sender) await sender.replaceTrack(newTrack);
  };

  $('close-lightbox-modal').onclick = () => $('lightbox-modal').classList.add('hidden');
}

document.addEventListener('DOMContentLoaded', init);