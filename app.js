const SUPABASE_URL = 'https://tbkqkozxghopwsajtbeg.supabase.co';
const SUPABASE_KEY = 'sb_publishable_azLi6g1BLT7qtHbo00-5NA_h0GxBFjK';
const APP_VERSION = '0.0.29';
const CALL_MILE_PER_MINUTE = 0.12;
const MILE_TO_TREB_RATE = 25;
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const ONLINE_WINDOW_MS = 65000;
const OFFICIAL_CHANNEL_NAME = 'Новости Trebs Chat';
const CHANNEL_REACTIONS = ['👍', '❤️', '🔥', '🎉', '👏'];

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
  callRoomId: null,
  callPeerId: null,
  callStartTime: null,
  callTimerInterval: null,
  callRewardInterval: null,
  presenceInterval: null,
  realtimeChannel: null,
  isMuted: false,
  isCamOff: false,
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

function applyTheme(theme) {
  const t = theme || localStorage.getItem('trebs_theme') || 'purple';
  document.body.setAttribute('data-theme', t);
  localStorage.setItem('trebs_theme', t);
  document.querySelectorAll('.theme-chip').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === t);
  });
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

async function initSession() {
  try {
    const { data } = await sb.auth.getSession();
    if (data?.session?.user) {
      const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
        const { data: factors } = await sb.auth.mfa.listFactors();
        const verified = (factors?.totp || []).find((f) => f.status === 'verified');
        if (verified) {
          state.mfaFactorId = verified.id;
          const { data: ch } = await sb.auth.mfa.challenge({ factorId: verified.id });
          state.mfaChallengeId = ch?.id;
          showAuthPane('mfa');
          return;
        }
      }
      state.user = data.session.user;
      await enterApp();
    } else {
      el('auth-screen').classList.remove('hidden');
      el('app-screen').classList.add('hidden');
      showAuthPane('form');
    }
  } catch (err) {
    setAuthMessages(err.message || 'Ошибка проверки сессии', '');
  }
}

async function enterApp() {
  try {
    el('auth-screen').classList.add('hidden');
    el('app-screen').classList.remove('hidden');
    el('app-version').textContent = APP_VERSION;
    await loadMyProfile();
    await loadContacts();
    await loadAllProfiles();
    await loadRooms();
    subscribeRealtime();
    pingPresence();
    if (state.presenceInterval) clearInterval(state.presenceInterval);
    state.presenceInterval = setInterval(pingPresence, 30000);
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  } catch (err) {
    el('app-screen').classList.add('hidden');
    el('auth-screen').classList.remove('hidden');
    showAuthPane('form');
    setAuthMessages(err.message || 'Ошибка входа в аккаунт', '');
  }
}

async function loadMyProfile() {
  const { data } = await sb.from('profiles').select('*').eq('id', state.user.id).maybeSingle();
  if (data) {
    state.profile = data;
    state.profilesMap.set(data.id, data);
    el('my-name').textContent = data.display_name || data.username || 'Пользователь';
    el('my-username').textContent = '@' + (data.username || 'User').replace(/^@/, '');
    el('treb-balance').textContent = Number(data.coins || 0).toFixed(2);
    el('mile-balance').textContent = Number(data.mile_coins || 0).toFixed(2);
    renderAvatar(el('my-avatar'), data, data.display_name || data.username);
  }
}

function openMyProfileModal() {
  const p = state.profile || {};
  const hasAvatar = !!p.avatar_url;
  const hasBanner = !!p.banner_url;
  const [b1, b2] = parseBannerColors(p.banner_color);

  applyBannerStyle(el('mp-banner'), p.banner_url, p.banner_color);
  renderAvatar(el('mp-avatar'), p, p.display_name || p.username);
  el('mp-name').textContent = p.display_name || p.username || 'Пользователь';
  el('mp-username').textContent = '@' + (p.username || 'User').replace(/^@/, '');
  el('set-display-name').value = p.display_name || '';
  el('set-bio').value = p.bio || '';
  el('set-avatar-color').value = p.avatar_color || '#7c3aed';
  el('set-banner-color').value = b1;
  el('set-banner-color-2').value = b2;

  el('remove-avatar-btn').classList.toggle('hidden', !hasAvatar);
  el('remove-banner-btn').classList.toggle('hidden', !hasBanner);
  el('remove-media-row').classList.toggle('hidden', !hasAvatar && !hasBanner);

  el('avatar-color-wrap').classList.toggle('hidden', hasAvatar);
  el('banner-color-wrap').classList.toggle('hidden', hasBanner);
  el('color-picks-row').classList.toggle('hidden', hasAvatar && hasBanner);

  openModal('my-profile-modal');
}

async function loadContacts() {
  const { data } = await sb.from('contacts').select('contact_id').eq('user_id', state.user.id);
  state.contactsSet = new Set((data || []).map((c) => c.contact_id));
}

async function loadAllProfiles() {
  const { data } = await sb.from('profiles').select('*');
  (data || []).forEach((p) => state.profilesMap.set(p.id, p));
}

async function loadRooms() {
  const { data: memberships } = await sb
    .from('room_members')
    .select('room_id, last_read_at, role')
    .eq('user_id', state.user.id);
  const myRoomIds = (memberships || []).map((m) => m.room_id);
  const { data: allRooms } = await sb.from('rooms').select('*');
  const visible = (allRooms || []).filter(
    (r) => myRoomIds.includes(r.id) || (r.is_channel && r.is_public)
  );
  const visibleIds = visible.map((r) => r.id);
  let allMembers = [];
  if (visibleIds.length > 0) {
    const { data: mems } = await sb
      .from('room_members')
      .select('room_id, user_id, last_read_at, role')
      .in('room_id', visibleIds);
    allMembers = mems || [];
  }
  state.rooms = visible.map((r) => ({
    ...r,
    members: allMembers.filter((m) => m.room_id === r.id)
  }));
  renderChatList();
  if (state.activeRoomId) {
    const active = state.rooms.find((r) => r.id === state.activeRoomId);
    if (active) updateActiveHeader(active);
  }
}

function renderChatList() {
  const list = el('chat-list');
  list.innerHTML = '';
  const q = state.searchQuery.trim().toLowerCase();

  if (state.activeFilter === 'contacts') {
    const users = Array.from(state.profilesMap.values())
      .filter((p) => p.id !== state.user.id && state.contactsSet.has(p.id))
      .filter((p) => !q || (p.display_name || '').toLowerCase().includes(q) || (p.username || '').toLowerCase().includes(q));

    if (users.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chat-list-empty';
      empty.textContent = q
        ? 'Среди контактов никого не найдено.'
        : 'У вас пока нет контактов. Откройте личный чат и нажмите кнопку добавления в контакты.';
      list.appendChild(empty);
      return;
    }

    users.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'chat-item';
      const av = document.createElement('div');
      av.className = 'avatar';
      renderAvatar(av, p, p.display_name || p.username);
      if (isOnline(p.last_seen)) {
        const dot = document.createElement('span');
        dot.className = 'online-dot';
        av.appendChild(dot);
      }
      const meta = document.createElement('div');
      meta.className = 'chat-item-meta';
      const name = document.createElement('div');
      name.className = 'chat-item-name';
      name.textContent = p.display_name || p.username;
      const sub = document.createElement('div');
      sub.className = 'chat-item-sub';
      sub.textContent = `@${(p.username || '').replace(/^@/, '')} • ${isOnline(p.last_seen) ? 'в сети' : 'не в сети'}`;
      meta.appendChild(name);
      meta.appendChild(sub);
      row.appendChild(av);
      row.appendChild(meta);
      row.onclick = () => openDirectChatWithUser(p.id);
      list.appendChild(row);
    });
    return;
  }

  const filtered = state.rooms.filter((r) => {
    if (state.activeFilter === 'dm' && (r.is_group || r.is_channel)) return false;
    if (state.activeFilter === 'group' && (!r.is_group || r.is_channel)) return false;
    if (state.activeFilter === 'channel' && !r.is_channel) return false;
    if (!q) return true;
    const disp = getRoomDisplay(r);
    return disp.title.toLowerCase().includes(q) || disp.subtitle.toLowerCase().includes(q);
  });

  filtered.forEach((r) => {
    const disp = getRoomDisplay(r);
    const row = document.createElement('div');
    row.className = 'chat-item' + (r.id === state.activeRoomId ? ' active' : '');
    const av = document.createElement('div');
    av.className = 'avatar';
    renderAvatar(av, disp.avatarData, disp.title);
    if (disp.online) {
      const dot = document.createElement('span');
      dot.className = 'online-dot';
      av.appendChild(dot);
    }
    const meta = document.createElement('div');
    meta.className = 'chat-item-meta';
    const top = document.createElement('div');
    top.className = 'chat-item-top';
    const name = document.createElement('div');
    name.className = 'chat-item-name';
    name.textContent = disp.title;
    top.appendChild(name);
    const sub = document.createElement('div');
    sub.className = 'chat-item-sub';
    sub.textContent = disp.subtitle;
    meta.appendChild(top);
    meta.appendChild(sub);
    row.appendChild(av);
    row.appendChild(meta);
    row.onclick = () => selectRoom(r.id);
    list.appendChild(row);
  });
}

async function ensureDirectRoomId(targetUserId) {
  const existing = state.rooms.find(
    (r) => !r.is_group && !r.is_channel && (r.members || []).some((m) => m.user_id === targetUserId)
  );
  if (existing) return existing.id;

  const target = state.profilesMap.get(targetUserId);
  const { data: created, error } = await sb
    .from('rooms')
    .insert({ name: target?.display_name || target?.username || 'Чат', is_group: false, is_channel: false, created_by: state.user.id })
    .select()
    .single();
  if (error || !created) return null;

  await sb.from('room_members').insert([
    { room_id: created.id, user_id: state.user.id, role: 'owner' },
    { room_id: created.id, user_id: targetUserId, role: 'member' }
  ]);
  await loadRooms();
  return created.id;
}

async function openDirectChatWithUser(targetUserId) {
  const roomId = await ensureDirectRoomId(targetUserId);
  if (roomId) await selectRoom(roomId);
}

async function selectRoom(roomId) {
  state.activeRoomId = roomId;
  document.body.classList.add('chat-open');
  el('empty-state').classList.add('hidden');
  el('active-chat').classList.remove('hidden');
  const room = state.rooms.find((r) => r.id === roomId);
  if (room) updateActiveHeader(room);
  renderChatList();
  await markRoomRead(roomId);
  await loadMessages(roomId);
}

function updateActiveHeader(room) {
  const disp = getRoomDisplay(room);
  renderAvatar(el('chat-avatar'), disp.avatarData, disp.title);
  el('chat-title').textContent = disp.title;
  el('chat-subtitle').textContent = disp.subtitle;

  const isCh = !!room.is_channel;
  const isDm = !room.is_group && !room.is_channel;
  const admin = isChannelAdmin(room);

  el('channel-settings-btn').classList.toggle('hidden', !(isCh && admin));
  el('channel-profile-btn').classList.toggle('hidden', !isCh);
  el('add-contact-btn').classList.toggle('hidden', !isDm);
  el('call-btn').classList.toggle('hidden', !isDm);
  el('video-call-btn').classList.toggle('hidden', !isDm);
  el('delete-chat-btn').classList.toggle('hidden', isCh && room.name === OFFICIAL_CHANNEL_NAME);
  el('silent-post-btn').classList.toggle('hidden', !isCh);

  if (isDm) {
    const otherId = getOtherMemberId(room);
    el('add-contact-btn').classList.toggle('active', !!otherId && state.contactsSet.has(otherId));
  }

  const isMember = (room.members || []).some((m) => m.user_id === state.user.id);
  const canCompose = !isCh || admin;
  el('composer').classList.toggle('hidden', !canCompose);
  el('channel-readonly-bar').classList.toggle('hidden', canCompose);
  if (!canCompose) {
    el('channel-sub-toggle-bar').textContent = isMember ? 'Отписаться' : 'Подписаться';
  }
}

async function markRoomRead(roomId) {
  await sb
    .from('room_members')
    .update({ last_read_at: new Date().toISOString() })
    .eq('room_id', roomId)
    .eq('user_id', state.user.id);
}

async function loadMessages(roomId) {
  const { data } = await sb
    .from('messages')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: true });
  state.messages = data || [];
  const ids = state.messages.map((m) => m.id);
  state.viewsMap.clear();
  state.reactionsMap.clear();

  if (ids.length > 0) {
    const room = state.rooms.find((r) => r.id === roomId);
    if (room?.is_channel) {
      const upsertRows = ids.map((id) => ({ message_id: id, user_id: state.user.id }));
      await sb.from('message_views').upsert(upsertRows, { onConflict: 'message_id,user_id', ignoreDuplicates: true });
      const { data: views } = await sb.from('message_views').select('message_id, user_id').in('message_id', ids);
      (views || []).forEach((v) => {
        const key = String(v.message_id);
        if (!state.viewsMap.has(key)) state.viewsMap.set(key, new Set());
        state.viewsMap.get(key).add(v.user_id);
      });
    }
    const { data: reacts } = await sb.from('message_reactions').select('message_id, user_id, emoji').in('message_id', ids);
    (reacts || []).forEach((r) => {
      const key = String(r.message_id);
      if (!state.reactionsMap.has(key)) state.reactionsMap.set(key, []);
      state.reactionsMap.get(key).push(r);
    });
  }

  renderPinnedBar();
  renderMessages();
}

function renderPinnedBar() {
  const room = state.rooms.find((r) => r.id === state.activeRoomId);
  if (!room?.pinned_message_id) {
    el('pinned-bar').classList.add('hidden');
    return;
  }
  const msg = state.messages.find((m) => String(m.id) === String(room.pinned_message_id));
  if (!msg) {
    el('pinned-bar').classList.add('hidden');
    return;
  }
  el('pinned-bar').classList.remove('hidden');
  el('pinned-preview').textContent = msg.content || msg.file_name || 'Медиа';
  el('unpin-btn').classList.toggle('hidden', !isChannelAdmin(room) && room.is_channel);
}

function renderMessages() {
  const list = el('messages-list');
  list.innerHTML = '';
  const room = state.rooms.find((r) => r.id === state.activeRoomId);
  if (!room) return;
  const isCh = !!room.is_channel;
  const admin = isChannelAdmin(room);
  const otherMembers = (room.members || []).filter((m) => m.user_id !== state.user.id);
  let lastDate = '';

  state.messages.forEach((m) => {
    const dateLabel = formatDateDivider(m.created_at);
    if (dateLabel !== lastDate) {
      lastDate = dateLabel;
      const div = document.createElement('div');
      div.className = 'date-divider';
      div.textContent = dateLabel;
      list.appendChild(div);
    }

    if (m.msg_type === 'system') {
      const sys = document.createElement('div');
      sys.className = 'system-msg';
      sys.id = 'msg-' + m.id;
      const txt = document.createElement('span');
      txt.textContent = m.content || 'Системное сообщение';
      const tm = document.createElement('span');
      tm.className = 'sys-time';
      tm.textContent = formatTime(m.created_at);
      sys.appendChild(txt);
      sys.appendChild(tm);
      list.appendChild(sys);
      return;
    }

    const mine = m.user_id === state.user.id;
    const row = document.createElement('div');
    row.className = 'msg-row ' + (mine ? 'out' : 'in');
    row.id = 'msg-' + m.id;

    const sender = state.profilesMap.get(m.user_id);
    if (!mine) {
      const av = document.createElement('div');
      av.className = 'avatar small';
      renderAvatar(av, sender || {}, m.username);
      row.appendChild(av);
    }

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';

    if (!mine && (room.is_group || (isCh && room.sign_messages))) {
      const author = document.createElement('div');
      author.className = 'msg-author';
      author.textContent = sender?.display_name || m.username || 'Пользователь';
      bubble.appendChild(author);
    }

    if (m.msg_type === 'image' && m.media_url) {
      const img = document.createElement('img');
      img.className = 'msg-media';
      img.src = m.media_url;
      img.onclick = () => openLightbox('image', m.media_url);
      bubble.appendChild(img);
    } else if (m.msg_type === 'video' && m.media_url) {
      const vid = document.createElement('video');
      vid.className = 'msg-media';
      vid.src = m.media_url;
      vid.controls = true;
      bubble.appendChild(vid);
    } else if (m.msg_type === 'video_note' && m.media_url) {
      const vid = document.createElement('video');
      vid.className = 'msg-video-note';
      vid.src = m.media_url;
      vid.loop = true;
      vid.muted = true;
      vid.autoplay = true;
      vid.playsInline = true;
      vid.onclick = () => openLightbox('video', m.media_url);
      bubble.appendChild(vid);
    } else if (m.msg_type === 'audio' && m.media_url) {
      const aud = document.createElement('audio');
      aud.className = 'msg-audio';
      aud.src = m.media_url;
      aud.controls = true;
      bubble.appendChild(aud);
    } else if (m.msg_type === 'file' && m.media_url) {
      const link = document.createElement('a');
      link.className = 'msg-file-link';
      link.href = m.media_url;
      link.target = '_blank';
      link.textContent = m.file_name || 'Файл';
      bubble.appendChild(link);
    }

    if (m.content) {
      const text = document.createElement('div');
      text.className = 'msg-text';
      text.textContent = m.content;
      bubble.appendChild(text);
    }

    if (isCh) {
      const reactsRow = document.createElement('div');
      reactsRow.className = 'reactions-row';
      const msgReacts = state.reactionsMap.get(String(m.id)) || [];
      CHANNEL_REACTIONS.forEach((emoji) => {
        const listForEmoji = msgReacts.filter((r) => r.emoji === emoji);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'reaction-pill' + (listForEmoji.some((r) => r.user_id === state.user.id) ? ' mine' : '');
        btn.textContent = listForEmoji.length > 0 ? `${emoji} ${listForEmoji.length}` : emoji;
        btn.onclick = () => toggleReaction(m.id, emoji);
        reactsRow.appendChild(btn);
      });
      bubble.appendChild(reactsRow);
    }

    const meta = document.createElement('div');
    meta.className = 'msg-meta';
    const timeSpan = document.createElement('span');
    timeSpan.textContent = formatTime(m.created_at);
    meta.appendChild(timeSpan);

    if (isCh) {
      if (room.show_views !== false) {
        const viewsCount = state.viewsMap.get(String(m.id))?.size || 0;
        const vSpan = document.createElement('span');
        vSpan.textContent = `👁 ${viewsCount}`;
        meta.appendChild(vSpan);
      }
    } else if (mine) {
      const isRead = otherMembers.some(
        (om) => om.last_read_at && new Date(om.last_read_at) >= new Date(m.created_at)
      );
      const rSpan = document.createElement('span');
      rSpan.textContent = isRead ? '✓✓' : '✓';
      meta.appendChild(rSpan);
    }

    const actions = document.createElement('span');
    actions.className = 'msg-actions';
    if (isCh && admin) {
      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'msg-action-btn';
      pinBtn.title = 'Закрепить';
      pinBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>';
      pinBtn.onclick = () => pinMessage(m.id);
      actions.appendChild(pinBtn);
    }
    if (mine || (isCh && admin)) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'msg-action-btn';
      delBtn.title = 'Удалить';
      delBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>';
      delBtn.onclick = () => deleteMessage(m.id);
      actions.appendChild(delBtn);
    }
    meta.appendChild(actions);
    bubble.appendChild(meta);
    row.appendChild(bubble);
    list.appendChild(row);
  });

  const area = el('messages-area');
  area.scrollTop = area.scrollHeight;
}

async function sendMessage() {
  const input = el('msg-input');
  const content = input.value.trim();
  if (!content || !state.activeRoomId) return;
  const room = state.rooms.find((r) => r.id === state.activeRoomId);
  if (room?.is_channel && !isChannelAdmin(room)) return;

  input.value = '';
  autoResizeMsgInput();
  await sb.from('messages').insert({
    room_id: state.activeRoomId,
    user_id: state.user.id,
    username: state.profile?.username || state.user.email,
    content,
    msg_type: 'text',
    is_silent: !!room?.is_channel && state.silentPostMode
  });
}

async function deleteMessage(msgId) {
  await sb.from('messages').delete().eq('id', msgId);
  await loadMessages(state.activeRoomId);
}

async function pinMessage(msgId) {
  await sb.from('rooms').update({ pinned_message_id: msgId }).eq('id', state.activeRoomId);
  await loadRooms();
  renderPinnedBar();
}

async function toggleReaction(msgId, emoji) {
  const existing = (state.reactionsMap.get(String(msgId)) || []).find(
    (r) => r.user_id === state.user.id && r.emoji === emoji
  );
  if (existing) {
    await sb
      .from('message_reactions')
      .delete()
      .eq('message_id', msgId)
      .eq('user_id', state.user.id)
      .eq('emoji', emoji);
  } else {
    await sb.from('message_reactions').insert({ message_id: msgId, user_id: state.user.id, emoji });
  }
  await loadMessages(state.activeRoomId);
}

async function uploadToBucket(file, folder) {
  if (file.size > MAX_UPLOAD_BYTES) {
    showToast('Ошибка', 'Файл превышает лимит 50 МБ');
    return null;
  }
  const path = `${folder}/${state.user.id}/${Date.now()}_${file.name}`;
  const { error } = await sb.storage.from('chat-media').upload(path, file);
  if (error) {
    showToast('Ошибка загрузки', error.message);
    return null;
  }
  const { data } = sb.storage.from('chat-media').getPublicUrl(path);
  return data.publicUrl;
}

function openLightbox(type, url) {
  const img = el('lightbox-img');
  const vid = el('lightbox-video');
  img.classList.toggle('hidden', type !== 'image');
  vid.classList.toggle('hidden', type !== 'video');
  if (type === 'image') img.src = url;
  else vid.src = url;
  openModal('lightbox-modal');
}

async function toggleRecording(mode) {
  if (state.mediaRecorder && state.mediaRecorder.state === 'recording') {
    state.mediaRecorder.stop();
    el('voice-btn').classList.remove('active');
    el('video-note-btn').classList.remove('active');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia(
      mode === 'video_note' ? { audio: true, video: true } : { audio: true }
    );
    state.recordMode = mode;
    state.recordChunks = [];
    const rec = new MediaRecorder(stream);
    state.mediaRecorder = rec;
    rec.ondataavailable = (e) => { if (e.data.size > 0) state.recordChunks.push(e.data); };
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const mime = mode === 'video_note' ? 'video/webm' : 'audio/webm';
      const blob = new Blob(state.recordChunks, { type: mime });
      const file = new File([blob], `${mode}_${Date.now()}.webm`, { type: mime });
      const url = await uploadToBucket(file, 'messages');
      if (url && state.activeRoomId) {
        await sb.from('messages').insert({
          room_id: state.activeRoomId,
          user_id: state.user.id,
          username: state.profile?.username || 'User',
          content: '',
          msg_type: mode === 'video_note' ? 'video_note' : 'audio',
          media_url: url
        });
      }
    };
    rec.start();
    el(mode === 'video_note' ? 'video-note-btn' : 'voice-btn').classList.add('active');
  } catch {
    showToast('Доступ запрещён', 'Разрешите доступ к микрофону или камере');
  }
}

function subscribeRealtime() {
  if (state.realtimeChannel) {
    sb.removeChannel(state.realtimeChannel);
    state.realtimeChannel = null;
  }
  state.realtimeChannel = sb.channel('trebs-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, async (payload) => {
      if (payload.eventType === 'INSERT') {
        const msg = payload.new;
        if (msg.room_id === state.activeRoomId) {
          await markRoomRead(msg.room_id);
          await loadMessages(msg.room_id);
        } else if (msg.user_id !== state.user.id && !msg.is_silent && !state.mutedRooms.has(msg.room_id)) {
          const sender = state.profilesMap.get(msg.user_id);
          const title = sender?.display_name || msg.username || 'Новое сообщение';
          const body = msg.content || 'Медиафайл';
          showToast(title, body, () => selectRoom(msg.room_id));
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(title, { body });
          }
        }
      } else if (payload.eventType === 'DELETE' && payload.old?.room_id === state.activeRoomId) {
        await loadMessages(state.activeRoomId);
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'room_members' }, () => loadRooms())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => loadAllProfiles().then(renderChatList))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'call_signals' }, (payload) => handleCallSignal(payload.new))
    .subscribe();
}

async function getCallStream(withVideo) {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true, video: !!withVideo });
  } catch (err) {
    if (withVideo) {
      showToast('Камера недоступна', 'Звонок продолжится только с аудио');
      return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    }
    throw err;
  }
}

async function flushPendingIceCandidates() {
  if (!state.pc || !state.pc.remoteDescription) return;
  while (state.pendingIceCandidates.length > 0) {
    const candidate = state.pendingIceCandidates.shift();
    try {
      await state.pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
    }
  }
}

async function startCall(withVideo) {
  const room = state.rooms.find((r) => r.id === state.activeRoomId);
  const peerId = getOtherMemberId(room);
  if (!peerId) return;
  const peer = state.profilesMap.get(peerId);
  state.callRoomId = room.id;
  state.callPeerId = peerId;
  state.pendingIceCandidates = [];
  state.isMuted = false;
  state.isCamOff = !withVideo;
  el('call-mute-btn').classList.remove('active');
  el('call-cam-btn').classList.toggle('active', !withVideo);
  el('call-peer-name').textContent = peer?.display_name || peer?.username || 'Собеседник';
  el('call-status-text').textContent = 'Вызов...';
  el('call-accept-btn').classList.add('hidden');
  openModal('call-overlay');

  try {
    state.localStream = await getCallStream(withVideo);
    el('local-video').srcObject = state.localStream;
    setupPeerConnection();
    state.localStream.getTracks().forEach((t) => state.pc.addTrack(t, state.localStream));
    const offer = await state.pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: !!withVideo
    });
    await state.pc.setLocalDescription(offer);
    const { error } = await sb.from('call_signals').insert({
      room_id: room.id,
      sender_id: state.user.id,
      receiver_id: peerId,
      type: 'offer',
      payload: { type: offer.type, sdp: offer.sdp, withVideo: !!withVideo }
    });
    if (error) {
      showToast('Ошибка звонка', error.message);
      await endCall(false);
    }
  } catch (err) {
    showToast('Не удалось начать звонок', err.message || 'Проверьте доступ к микрофону и камере');
    await endCall(false);
  }
}

function setupPeerConnection() {
  if (state.pc) {
    state.pc.close();
    state.pc = null;
  }
  state.pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  state.pc.ontrack = (e) => {
    if (e.streams && e.streams[0]) {
      el('remote-video').srcObject = e.streams[0];
    }
  };
  state.pc.onicecandidate = (e) => {
    if (e.candidate && state.callRoomId && state.callPeerId) {
      sb.from('call_signals').insert({
        room_id: state.callRoomId,
        sender_id: state.user.id,
        receiver_id: state.callPeerId,
        type: 'ice',
        payload: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate
      });
    }
  };
  state.pc.onconnectionstatechange = () => {
    const st = state.pc?.connectionState;
    if (st === 'connected') {
      el('call-status-text').textContent = 'Разговор';
      startCallTimers();
    } else if (st === 'connecting') {
      el('call-status-text').textContent = 'Соединение...';
    } else if (st === 'failed') {
      el('call-status-text').textContent = 'Ошибка соединения';
      showToast('Звонок', 'Не удалось установить соединение');
    } else if (st === 'disconnected') {
      el('call-status-text').textContent = 'Переподключение...';
    }
  };
}

function startCallTimers() {
  if (state.callTimerInterval) return;
  state.callStartTime = Date.now();
  let earned = 0;
  state.callTimerInterval = setInterval(() => {
    const sec = Math.floor((Date.now() - state.callStartTime) / 1000);
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    el('call-timer').textContent = `${mm}:${ss}`;
  }, 1000);
  state.callRewardInterval = setInterval(async () => {
    await sb.rpc('reward_call_minute');
    earned += CALL_MILE_PER_MINUTE;
    el('call-mile-earned').textContent = `+${earned.toFixed(2)} MILE Coin`;
    await loadMyProfile();
  }, 60000);
}

async function handleCallSignal(sig) {
  if (!sig || !state.user) return;
  if (sig.sender_id === state.user.id) return;
  if (sig.receiver_id !== state.user.id) return;

  try {
    if (sig.type === 'offer') {
      state.pendingOffer = sig;
      state.pendingIceCandidates = [];
      state.callRoomId = sig.room_id;
      state.callPeerId = sig.sender_id;
      const peer = state.profilesMap.get(sig.sender_id);
      const name = peer?.display_name || peer?.username || 'Входящий звонок';
      el('call-peer-name').textContent = name;
      el('call-status-text').textContent = sig.payload?.withVideo ? 'Входящий видеозвонок...' : 'Входящий аудиозвонок...';
      el('call-accept-btn').classList.remove('hidden');
      openModal('call-overlay');
      showToast('Входящий звонок', name);
    } else if (sig.type === 'answer' && state.pc) {
      await state.pc.setRemoteDescription(new RTCSessionDescription({ type: sig.payload.type, sdp: sig.payload.sdp }));
      await flushPendingIceCandidates();
    } else if (sig.type === 'ice') {
      if (state.pc && state.pc.remoteDescription) {
        await state.pc.addIceCandidate(new RTCIceCandidate(sig.payload));
      } else {
        state.pendingIceCandidates.push(sig.payload);
      }
    } else if (sig.type === 'hangup') {
      await endCall(false);
    }
  } catch (err) {
    showToast('Ошибка сигнала звонка', err.message || 'Повторите попытку');
  }
}

async function acceptIncomingCall() {
  if (!state.pendingOffer) return;
  const offerSig = state.pendingOffer;
  const withVideo = offerSig.payload?.withVideo !== undefined
    ? !!offerSig.payload.withVideo
    : String(offerSig.payload?.sdp || '').includes('m=video');
  el('call-accept-btn').classList.add('hidden');
  el('call-status-text').textContent = 'Соединение...';

  try {
    state.localStream = await getCallStream(withVideo);
    el('local-video').srcObject = state.localStream;
    state.isMuted = false;
    state.isCamOff = !withVideo;
    el('call-mute-btn').classList.remove('active');
    el('call-cam-btn').classList.toggle('active', !withVideo);

    setupPeerConnection();
    state.localStream.getTracks().forEach((t) => state.pc.addTrack(t, state.localStream));
    await state.pc.setRemoteDescription(new RTCSessionDescription({
      type: offerSig.payload.type,
      sdp: offerSig.payload.sdp
    }));
    await flushPendingIceCandidates();

    const answer = await state.pc.createAnswer();
    await state.pc.setLocalDescription(answer);
    await sb.from('call_signals').insert({
      room_id: state.callRoomId,
      sender_id: state.user.id,
      receiver_id: state.callPeerId,
      type: 'answer',
      payload: { type: answer.type, sdp: answer.sdp }
    });
    state.pendingOffer = null;
  } catch (err) {
    showToast('Не удалось принять звонок', err.message || 'Проверьте доступ к микрофону и камере');
    await endCall(true);
  }
}

async function endCall(notifyPeer) {
  if (notifyPeer && state.callRoomId && state.callPeerId) {
    await sb.from('call_signals').insert({
      room_id: state.callRoomId,
      sender_id: state.user.id,
      receiver_id: state.callPeerId,
      type: 'hangup',
      payload: {}
    });
  }
  clearInterval(state.callTimerInterval);
  clearInterval(state.callRewardInterval);
  state.callTimerInterval = null;
  state.callRewardInterval = null;
  if (state.localStream) {
    state.localStream.getTracks().forEach((t) => t.stop());
  }
  if (state.pc) {
    state.pc.close();
  }
  state.pc = null;
  state.localStream = null;
  state.pendingOffer = null;
  state.pendingIceCandidates = [];
  state.callRoomId = null;
  state.callPeerId = null;
  el('remote-video').srcObject = null;
  el('local-video').srcObject = null;
  el('call-timer').textContent = '00:00';
  el('call-status-text').textContent = 'Соединение...';
  el('call-mile-earned').textContent = '+0.00 MILE Coin';
  closeModal('call-overlay');
}

async function refreshMfaStatus() {
  const { data } = await sb.auth.mfa.listFactors();
  const verified = (data?.totp || []).find((f) => f.status === 'verified');
  el('mfa-qr-wrap').classList.add('hidden');
  if (verified) {
    state.mfaFactorId = verified.id;
    el('mfa-status-text').textContent = '2FA включена';
    el('mfa-enable-btn').classList.add('hidden');
    el('mfa-disable-btn').classList.remove('hidden');
  } else {
    state.mfaFactorId = null;
    el('mfa-status-text').textContent = '2FA не подключена';
    el('mfa-enable-btn').classList.remove('hidden');
    el('mfa-disable-btn').classList.add('hidden');
  }
}

function openChannelProfile() {
  const room = state.rooms.find((r) => r.id === state.activeRoomId);
  if (!room) return;
  applyBannerStyle(el('cp-banner'), room.banner_url, room.banner_color);
  renderAvatar(el('cp-avatar'), room, room.name);
  el('cp-name').textContent = room.name;
  el('cp-username').textContent = room.channel_username ? '@' + room.channel_username.replace(/^@/, '') : 'Без ссылки';
  el('cp-subs').textContent = `${(room.members || []).length} подписчиков`;
  el('cp-desc').textContent = room.description || 'Описание отсутствует';
  el('cp-posts-count').textContent = state.messages.length;
  let totalViews = 0;
  state.viewsMap.forEach((s) => { totalViews += s.size; });
  el('cp-views-count').textContent = totalViews;
  el('cp-type').textContent = room.is_public ? 'Публичный' : 'Приватный';
  const isMem = (room.members || []).some((m) => m.user_id === state.user.id);
  el('cp-sub-btn').textContent = isMem ? 'Отписаться' : 'Подписаться';
  el('cp-mute-btn').textContent = state.mutedRooms.has(room.id) ? 'Включить звук' : 'Без звука';
  el('cp-settings-btn').classList.toggle('hidden', !isChannelAdmin(room));
  openModal('channel-profile-modal');
}

function openChannelSettings() {
  const room = state.rooms.find((r) => r.id === state.activeRoomId);
  if (!room) return;
  el('cs-name').value = room.name || '';
  el('cs-username').value = room.channel_username || '';
  el('cs-desc').value = room.description || '';
  el('cs-public').checked = !!room.is_public;
  el('cs-sign').checked = !!room.sign_messages;
  el('cs-views').checked = room.show_views !== false;
  el('cs-delete-btn').classList.toggle('hidden', room.name === OFFICIAL_CHANNEL_NAME);

  const memList = el('cs-members-list');
  memList.innerHTML = '';
  (room.members || []).forEach((m) => {
    const p = state.profilesMap.get(m.user_id);
    const row = document.createElement('div');
    row.className = 'member-row';
    const left = document.createElement('div');
    left.textContent = `${p?.display_name || p?.username || m.user_id} (${m.role || 'member'})`;
    row.appendChild(left);
    if (m.user_id !== room.created_by && m.user_id !== state.user.id) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'secondary-btn';
      btn.textContent = m.role === 'admin' ? 'Разжаловать' : 'Сделать админом';
      btn.onclick = async () => {
        const nextRole = m.role === 'admin' ? 'member' : 'admin';
        await sb.from('room_members').update({ role: nextRole }).eq('room_id', room.id).eq('user_id', m.user_id);
        await loadRooms();
        openChannelSettings();
      };
      row.appendChild(btn);
    }
    memList.appendChild(row);
  });

  let totalViews = 0;
  state.viewsMap.forEach((s) => { totalViews += s.size; });
  el('st-subs').textContent = (room.members || []).length;
  el('st-posts').textContent = state.messages.length;
  el('st-views').textContent = totalViews;
  el('st-avg').textContent = state.messages.length ? Math.round(totalViews / state.messages.length) : 0;
  openModal('channel-settings-modal');
}

async function toggleChannelSubscribe() {
  const room = state.rooms.find((r) => r.id === state.activeRoomId);
  if (!room) return;
  const isMem = (room.members || []).some((m) => m.user_id === state.user.id);
  if (isMem) {
    await sb.from('room_members').delete().eq('room_id', room.id).eq('user_id', state.user.id);
  } else {
    await sb.from('room_members').insert({ room_id: room.id, user_id: state.user.id, role: 'member' });
  }
  await loadRooms();
  if (!el('channel-profile-modal').classList.contains('hidden')) openChannelProfile();
}

async function verifyMfaLogin() {
  try {
    setAuthMessages('', '');
    const code = el('mfa-login-code').value.trim();
    if (!code) { setAuthMessages('Введите код из приложения', ''); return; }
    const { data, error } = await sb.auth.mfa.verify({
      factorId: state.mfaFactorId,
      challengeId: state.mfaChallengeId,
      code
    });
    if (error) { setAuthMessages(error.message, ''); return; }
    const userRes = data?.user ? { data: { user: data.user } } : await sb.auth.getUser();
    state.user = userRes?.data?.user || null;
    if (!state.user) { setAuthMessages('Не удалось получить пользователя', ''); return; }
    await enterApp();
  } catch (err) {
    setAuthMessages(err.message || 'Ошибка подтверждения 2FA', '');
  }
}

function previewBannerGradient() {
  const c1 = el('set-banner-color').value;
  const c2 = el('set-banner-color-2').value;
  applyBannerStyle(el('mp-banner'), null, c1 === c2 ? c1 : `${c1},${c2}`);
}

function bindEvents() {
  applyTheme();

  document.querySelectorAll('.modal-close').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });

  document.querySelectorAll('.modal').forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal.id);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllModals();
  });

  el('tab-login').onclick = () => {
    state.isRegister = false;
    el('tab-login').classList.add('active');
    el('tab-register').classList.remove('active');
    el('register-fields').classList.add('hidden');
    el('forgot-password-btn').classList.remove('hidden');
    el('auth-submit-btn').textContent = 'Войти';
    showAuthPane('form');
    setAuthMessages('', '');
  };

  el('tab-register').onclick = () => {
    state.isRegister = true;
    el('tab-register').classList.add('active');
    el('tab-login').classList.remove('active');
    el('register-fields').classList.remove('hidden');
    el('forgot-password-btn').classList.add('hidden');
    el('auth-submit-btn').textContent = 'Создать аккаунт';
    showAuthPane('form');
    setAuthMessages('', '');
  };

  el('forgot-password-btn').onclick = () => {
    el('reset-email').value = el('auth-email').value.trim();
    showAuthPane('reset-request');
    setAuthMessages('', '');
  };

  el('reset-back-btn').onclick = () => {
    showAuthPane('form');
    setAuthMessages('', '');
  };

  el('reset-confirm-back-btn').onclick = () => {
    showAuthPane('reset-request');
    setAuthMessages('', '');
  };

  el('reset-send-btn').onclick = async () => {
    const email = el('reset-email').value.trim();
    if (!email) { setAuthMessages('Введите email', ''); return; }
    setAuthMessages('', '');
    const { error } = await sb.auth.resetPasswordForEmail(email);
    if (error) { setAuthMessages(error.message, ''); return; }
    state.pendingResetEmail = email;
    el('reset-email-label').textContent = email;
    el('reset-code').value = '';
    el('reset-new-password').value = '';
    showAuthPane('reset-confirm');
    setAuthMessages('', 'Письмо с кодом восстановления отправлено');
  };

  el('reset-confirm-btn').onclick = async () => {
    const code = el('reset-code').value.trim();
    const newPassword = el('reset-new-password').value;
    if (!code) { setAuthMessages('Введите код из письма', ''); return; }
    if (!newPassword || newPassword.length < 6) {
      setAuthMessages('Новый пароль должен быть не короче 6 символов', '');
      return;
    }
    setAuthMessages('', '');
    const { data, error } = await sb.auth.verifyOtp({
      email: state.pendingResetEmail,
      token: code,
      type: 'recovery'
    });
    if (error) { setAuthMessages(error.message, ''); return; }
    const { error: updErr } = await sb.auth.updateUser({ password: newPassword });
    if (updErr) { setAuthMessages(updErr.message, ''); return; }
    const userRes = data?.user ? { data: { user: data.user } } : await sb.auth.getUser();
    if (userRes?.data?.user) {
      state.user = userRes.data.user;
      showToast('Пароль изменён', 'Вы вошли в аккаунт');
      await enterApp();
    } else {
      showAuthPane('form');
      setAuthMessages('', 'Пароль обновлён. Войдите с новым паролем.');
    }
  };

  el('email-verify-back-btn').onclick = () => {
    showAuthPane('form');
    setAuthMessages('', '');
  };

  el('email-verify-btn').onclick = async () => {
    const code = el('email-verify-code').value.trim();
    if (!code) { setAuthMessages('Введите код из письма', ''); return; }
    setAuthMessages('', '');
    const { data, error } = await sb.auth.verifyOtp({
      email: state.pendingVerifyEmail,
      token: code,
      type: 'signup'
    });
    if (error) { setAuthMessages(error.message, ''); return; }
    const user = data?.user || (await sb.auth.getUser())?.data?.user;
    if (!user) { setAuthMessages('Не удалось подтвердить аккаунт', ''); return; }
    await sb.from('profiles').upsert({
      id: user.id,
      username: state.pendingVerifyUsername || user.email.split('@')[0],
      display_name: state.pendingVerifyDisplayName || state.pendingVerifyUsername || 'Пользователь'
    });
    state.user = user;
    showToast('Почта подтверждена', 'Добро пожаловать в Trebs Chat');
    await enterApp();
  };

  el('email-resend-btn').onclick = async () => {
    if (!state.pendingVerifyEmail) return;
    setAuthMessages('', '');
    const { error } = await sb.auth.resend({
      type: 'signup',
      email: state.pendingVerifyEmail
    });
    if (error) { setAuthMessages(error.message, ''); return; }
    setAuthMessages('', 'Новый код отправлен на почту');
  };

  el('mfa-back-btn').onclick = () => {
    showAuthPane('form');
    setAuthMessages('', '');
  };

  el('auth-form').onsubmit = async (e) => {
    e.preventDefault();
    setAuthMessages('', '');
    const email = el('auth-email').value.trim();
    const password = el('auth-password').value;
    try {
      if (state.isRegister) {
        const username = el('auth-username').value.trim().replace(/^@/, '');
        const displayName = el('auth-display-name').value.trim() || username;
        if (!username) { setAuthMessages('Укажите юзернейм', ''); return; }
        const { data, error } = await sb.auth.signUp({
          email,
          password,
          options: { data: { username, display_name: displayName } }
        });
        if (error) { setAuthMessages(error.message, ''); return; }
        state.pendingVerifyEmail = email;
        state.pendingVerifyUsername = username;
        state.pendingVerifyDisplayName = displayName;
        if (data.session && data.user) {
          await sb.from('profiles').upsert({ id: data.user.id, username, display_name: displayName });
          state.user = data.user;
          await enterApp();
        } else {
          el('verify-email-label').textContent = email;
          el('email-verify-code').value = '';
          showAuthPane('verify');
          setAuthMessages('', 'Введите код подтверждения из письма');
        }
      } else {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) { setAuthMessages(error.message, ''); return; }
        const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
          const { data: factors } = await sb.auth.mfa.listFactors();
          const verified = (factors?.totp || []).find((f) => f.status === 'verified');
          if (verified) {
            state.mfaFactorId = verified.id;
            const { data: ch } = await sb.auth.mfa.challenge({ factorId: verified.id });
            state.mfaChallengeId = ch?.id;
            showAuthPane('mfa');
            el('mfa-login-code').focus();
            return;
          }
        }
        state.user = data.user;
        await enterApp();
      }
    } catch (err) {
      setAuthMessages(err.message || 'Ошибка авторизации', '');
    }
  };

  el('mfa-verify-btn').onclick = verifyMfaLogin;
  el('mfa-login-code').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      verifyMfaLogin();
    }
  });

  el('search-input').oninput = (e) => {
    state.searchQuery = e.target.value;
    renderChatList();
  };

  document.querySelectorAll('.filter-tab').forEach((btn) => {
    btn.onclick = () => {
      state.activeFilter = btn.dataset.filter;
      document.querySelectorAll('.filter-tab').forEach((b) => b.classList.toggle('active', b === btn));
      renderChatList();
    };
  });

  el('msg-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });
  el('msg-input').addEventListener('input', autoResizeMsgInput);
  el('send-btn').onclick = sendMessage;

  el('silent-post-btn').onclick = () => {
    state.silentPostMode = !state.silentPostMode;
    el('silent-post-btn').classList.toggle('active', state.silentPostMode);
    showToast('Режим публикации', state.silentPostMode ? 'Тихий пост включён' : 'Звук уведомлений включён');
  };

  el('attach-btn').onclick = () => el('file-input').click();
  el('file-input').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file || !state.activeRoomId) return;
    const url = await uploadToBucket(file, 'messages');
    if (!url) return;
    let msgType = 'file';
    if (file.type.startsWith('image/')) msgType = 'image';
    else if (file.type.startsWith('video/')) msgType = 'video';
    else if (file.type.startsWith('audio/')) msgType = 'audio';
    await sb.from('messages').insert({
      room_id: state.activeRoomId,
      user_id: state.user.id,
      username: state.profile?.username || 'User',
      content: '',
      msg_type: msgType,
      media_url: url,
      file_name: file.name,
      file_size: file.size
    });
    e.target.value = '';
  };

  el('voice-btn').onclick = () => toggleRecording('audio');
  el('video-note-btn').onclick = () => toggleRecording('video_note');

  el('my-profile-trigger').onclick = openMyProfileModal;

  el('settings-btn').onclick = async () => {
    await refreshMfaStatus();
    openModal('settings-modal');
  };

  document.querySelectorAll('.theme-chip').forEach((btn) => {
    btn.onclick = () => applyTheme(btn.dataset.theme);
  });

  el('set-avatar-color').oninput = (e) => {
    el('mp-avatar').style.backgroundColor = e.target.value;
  };

  el('set-banner-color').oninput = previewBannerGradient;
  el('set-banner-color-2').oninput = previewBannerGradient;

  el('set-avatar-btn').onclick = () => el('set-avatar-file').click();
  el('set-avatar-file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = await uploadToBucket(file, 'avatars');
    if (url) {
      await sb.from('profiles').update({ avatar_url: url }).eq('id', state.user.id);
      await loadMyProfile();
      openMyProfileModal();
    }
    e.target.value = '';
  };

  el('set-banner-btn').onclick = () => el('set-banner-file').click();
  el('set-banner-file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = await uploadToBucket(file, 'banners');
    if (url) {
      await sb.from('profiles').update({ banner_url: url }).eq('id', state.user.id);
      await loadMyProfile();
      openMyProfileModal();
    }
    e.target.value = '';
  };

  el('remove-avatar-btn').onclick = async () => {
    await sb.from('profiles').update({ avatar_url: null }).eq('id', state.user.id);
    await loadMyProfile();
    openMyProfileModal();
    showToast('Профиль', 'Аватар удалён');
  };

  el('remove-banner-btn').onclick = async () => {
    await sb.from('profiles').update({ banner_url: null }).eq('id', state.user.id);
    await loadMyProfile();
    openMyProfileModal();
    showToast('Профиль', 'Баннер удалён');
  };

  el('save-profile-btn').onclick = async () => {
    const c1 = el('set-banner-color').value;
    const c2 = el('set-banner-color-2').value;
    const bannerColorValue = c1 === c2 ? c1 : `${c1},${c2}`;
    await sb.from('profiles').update({
      display_name: el('set-display-name').value.trim(),
      bio: el('set-bio').value.trim(),
      avatar_color: el('set-avatar-color').value,
      banner_color: bannerColorValue
    }).eq('id', state.user.id);
    await loadMyProfile();
    openMyProfileModal();
    showToast('Профиль', 'Изменения сохранены');
  };

  el('update-email-btn').onclick = async () => {
    const email = el('set-new-email').value.trim();
    if (!email) return;
    const { error } = await sb.auth.updateUser({ email });
    showToast('Email', error ? error.message : 'Подтвердите новый адрес по письму');
  };

  el('mfa-enable-btn').onclick = async () => {
    const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp' });
    if (error) { showToast('2FA', error.message); return; }
    state.mfaEnrollId = data.id;
    el('mfa-qr-img').src = data.totp.qr_code;
    el('mfa-qr-wrap').classList.remove('hidden');
  };

  el('mfa-confirm-btn').onclick = async () => {
    const code = el('mfa-enroll-code').value.trim();
    const { data: ch } = await sb.auth.mfa.challenge({ factorId: state.mfaEnrollId });
    const { error } = await sb.auth.mfa.verify({ factorId: state.mfaEnrollId, challengeId: ch.id, code });
    if (error) { showToast('2FA', error.message); return; }
    await sb.rpc('claim_mfa_reward');
    await loadMyProfile();
    await refreshMfaStatus();
    showToast('2FA подключена', 'Начислено 100 MILE Coin');
  };

  el('mfa-disable-btn').onclick = async () => {
    if (!state.mfaFactorId) return;
    await sb.auth.mfa.unenroll({ factorId: state.mfaFactorId });
    await refreshMfaStatus();
  };

  el('logout-btn').onclick = async () => {
    await sb.auth.signOut();
    location.reload();
  };

  el('wallet-btn').onclick = () => {
    el('wallet-treb').textContent = Number(state.profile?.coins || 0).toFixed(2);
    el('wallet-mile').textContent = Number(state.profile?.mile_coins || 0).toFixed(2);
    el('wallet-address').textContent = state.profile?.wallet_address || state.user.id;
    el('wallet-msg').textContent = '';
    openModal('wallet-modal');
  };

  el('transfer-send-btn').onclick = async () => {
    const to = el('transfer-to').value.trim().replace(/^@/, '');
    const amount = Number(el('transfer-amount').value);
    if (!to || !amount || amount <= 0) {
      el('wallet-msg').textContent = 'Укажите получателя и сумму';
      return;
    }
    const { error } = await sb.rpc('transfer_coins', { recipient_username: to, amount });
    if (error) {
      el('wallet-msg').textContent = error.message;
      return;
    }
    el('wallet-msg').textContent = 'Перевод выполнен';
    await loadMyProfile();
    el('wallet-treb').textContent = Number(state.profile?.coins || 0).toFixed(2);
    el('transfer-amount').value = '';

    await loadAllProfiles();
    const recipient = Array.from(state.profilesMap.values()).find(
      (p) => (p.username || '').toLowerCase() === to.toLowerCase()
    );
    if (recipient && recipient.id !== state.user.id) {
      const dmRoomId = await ensureDirectRoomId(recipient.id);
      if (dmRoomId) {
        const fromTag = '@' + (state.profile?.username || 'User').replace(/^@/, '');
        const toTag = '@' + (recipient.username || to).replace(/^@/, '');
        await sb.from('messages').insert({
          room_id: dmRoomId,
          user_id: state.user.id,
          username: state.profile?.username || 'User',
          content: `Перевод: ${fromTag} → ${toTag} • ${amount.toFixed(2)} TREB Coin`,
          msg_type: 'system',
          is_silent: false
        });
        if (state.activeRoomId === dmRoomId) {
          await loadMessages(dmRoomId);
        }
      }
    }
  };

  el('exchange-btn').onclick = () => {
    el('exchange-msg').textContent = '';
    openModal('exchange-modal');
  };
  el('exchange-confirm-btn').onclick = async () => {
    const mileAmount = Number(el('exchange-amount').value);
    if (!mileAmount || mileAmount <= 0) {
      el('exchange-msg').textContent = 'Укажите количество MILE Coin';
      return;
    }
    const { error } = await sb.rpc('exchange_mile_to_treb', { mile_amount: mileAmount });
    el('exchange-msg').textContent = error ? error.message : 'Обмен выполнен';
    await loadMyProfile();
  };

  el('new-chat-btn').onclick = () => {
    el('create-msg').textContent = '';
    openModal('new-chat-modal');
  };
  document.querySelectorAll('.create-tab').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('.create-tab').forEach((b) => b.classList.toggle('active', b === btn));
      const t = btn.dataset.ctype;
      el('create-dm-form').classList.toggle('hidden', t !== 'dm');
      el('create-group-form').classList.toggle('hidden', t !== 'group');
      el('create-channel-form').classList.toggle('hidden', t !== 'channel');
    };
  });

  el('create-dm-btn').onclick = async () => {
    const uname = el('dm-username').value.trim().replace(/^@/, '').toLowerCase();
    const target = Array.from(state.profilesMap.values()).find((p) => (p.username || '').toLowerCase() === uname);
    if (!target) { el('create-msg').textContent = 'Пользователь не найден'; return; }
    closeModal('new-chat-modal');
    await openDirectChatWithUser(target.id);
  };

  el('create-group-btn').onclick = async () => {
    const name = el('group-name').value.trim();
    const raw = el('group-members').value.split(',').map((s) => s.trim().replace(/^@/, '').toLowerCase()).filter(Boolean);
    if (!name) return;
    const { data: room } = await sb.from('rooms').insert({ name, is_group: true, is_channel: false, created_by: state.user.id }).select().single();
    if (!room) return;
    const rows = [{ room_id: room.id, user_id: state.user.id, role: 'owner' }];
    raw.forEach((u) => {
      const p = Array.from(state.profilesMap.values()).find((x) => (x.username || '').toLowerCase() === u);
      if (p && p.id !== state.user.id) rows.push({ room_id: room.id, user_id: p.id, role: 'member' });
    });
    await sb.from('room_members').insert(rows);
    closeModal('new-chat-modal');
    await loadRooms();
    await selectRoom(room.id);
  };

  el('create-channel-btn').onclick = async () => {
    const name = el('channel-name').value.trim();
    const channel_username = el('channel-username').value.trim().replace(/^@/, '');
    const description = el('channel-desc').value.trim();
    const is_public = el('channel-public').checked;
    if (!name) return;
    const { data: room } = await sb.from('rooms').insert({
      name,
      channel_username,
      description,
      is_public,
      is_channel: true,
      is_group: false,
      show_views: true,
      created_by: state.user.id
    }).select().single();
    if (!room) return;
    await sb.from('room_members').insert({ room_id: room.id, user_id: state.user.id, role: 'owner' });
    closeModal('new-chat-modal');
    await loadRooms();
    await selectRoom(room.id);
  };

  el('chat-header-info').onclick = () => {
    const room = state.rooms.find((r) => r.id === state.activeRoomId);
    if (!room) return;
    if (room.is_channel) { openChannelProfile(); return; }
    const otherId = getOtherMemberId(room);
    if (!otherId) return;
    const p = state.profilesMap.get(otherId);
    if (!p) return;
    applyBannerStyle(el('up-banner'), p.banner_url, p.banner_color);
    renderAvatar(el('up-avatar'), p, p.display_name || p.username);
    el('up-name').textContent = p.display_name || p.username;
    el('up-username').textContent = '@' + (p.username || 'User').replace(/^@/, '');
    el('up-status').textContent = isOnline(p.last_seen) ? 'в сети' : 'не в сети';
    el('up-bio').textContent = p.bio || 'Нет описания';
    el('up-contact-btn').textContent = state.contactsSet.has(p.id) ? 'Удалить из контактов' : 'В контакты';
    el('up-contact-btn').onclick = async () => {
      if (state.contactsSet.has(p.id)) {
        await sb.from('contacts').delete().eq('user_id', state.user.id).eq('contact_id', p.id);
      } else {
        await sb.from('contacts').insert({ user_id: state.user.id, contact_id: p.id });
      }
      await loadContacts();
      el('up-contact-btn').textContent = state.contactsSet.has(p.id) ? 'Удалить из контактов' : 'В контакты';
      if (state.activeRoomId) {
        const active = state.rooms.find((r) => r.id === state.activeRoomId);
        if (active) updateActiveHeader(active);
      }
      renderChatList();
    };
    el('up-dm-btn').onclick = () => { closeModal('user-profile-modal'); openDirectChatWithUser(p.id); };
    openModal('user-profile-modal');
  };

  el('channel-profile-btn').onclick = openChannelProfile;
  el('channel-settings-btn').onclick = openChannelSettings;
  el('cp-settings-btn').onclick = () => { closeModal('channel-profile-modal'); openChannelSettings(); };
  el('cp-sub-btn').onclick = toggleChannelSubscribe;
  el('channel-sub-toggle-bar').onclick = toggleChannelSubscribe;

  el('cp-mute-btn').onclick = () => {
    if (!state.activeRoomId) return;
    if (state.mutedRooms.has(state.activeRoomId)) state.mutedRooms.delete(state.activeRoomId);
    else state.mutedRooms.add(state.activeRoomId);
    localStorage.setItem('trebs_muted_rooms', JSON.stringify(Array.from(state.mutedRooms)));
    openChannelProfile();
  };

  document.querySelectorAll('.cs-tab').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('.cs-tab').forEach((b) => b.classList.toggle('active', b === btn));
      const t = btn.dataset.cstab;
      el('cs-tab-general').classList.toggle('hidden', t !== 'general');
      el('cs-tab-members').classList.toggle('hidden', t !== 'members');
      el('cs-tab-stats').classList.toggle('hidden', t !== 'stats');
    };
  });

  el('cs-avatar-btn').onclick = () => el('cs-avatar-file').click();
  el('cs-avatar-file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file || !state.activeRoomId) return;
    const url = await uploadToBucket(file, 'channels');
    if (url) {
      await sb.from('rooms').update({ avatar_url: url }).eq('id', state.activeRoomId);
      await loadRooms();
    }
  };

  el('cs-banner-btn').onclick = () => el('cs-banner-file').click();
  el('cs-banner-file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file || !state.activeRoomId) return;
    const url = await uploadToBucket(file, 'channels');
    if (url) {
      await sb.from('rooms').update({ banner_url: url }).eq('id', state.activeRoomId);
      await loadRooms();
    }
  };

  el('cs-save-btn').onclick = async () => {
    if (!state.activeRoomId) return;
    await sb.from('rooms').update({
      name: el('cs-name').value.trim(),
      channel_username: el('cs-username').value.trim().replace(/^@/, ''),
      description: el('cs-desc').value.trim(),
      is_public: el('cs-public').checked,
      sign_messages: el('cs-sign').checked,
      show_views: el('cs-views').checked
    }).eq('id', state.activeRoomId);
    await loadRooms();
    showToast('Канал', 'Настройки сохранены');
  };

  el('cs-add-admin-btn').onclick = async () => {
    const uname = el('cs-admin-username').value.trim().replace(/^@/, '').toLowerCase();
    const target = Array.from(state.profilesMap.values()).find((p) => (p.username || '').toLowerCase() === uname);
    if (!target || !state.activeRoomId) return;
    await sb.from('room_members').upsert({ room_id: state.activeRoomId, user_id: target.id, role: 'admin' }, { onConflict: 'room_id,user_id' });
    await loadRooms();
    openChannelSettings();
  };

  el('cs-delete-btn').onclick = async () => {
    if (!state.activeRoomId) return;
    await sb.from('rooms').delete().eq('id', state.activeRoomId);
    state.activeRoomId = null;
    el('active-chat').classList.add('hidden');
    el('empty-state').classList.remove('hidden');
    closeModal('channel-settings-modal');
    await loadRooms();
  };

  el('delete-chat-btn').onclick = async () => {
    if (!state.activeRoomId) return;
    const room = state.rooms.find((r) => r.id === state.activeRoomId);
    if (room?.is_channel && room.name === OFFICIAL_CHANNEL_NAME) return;
    await sb.from('rooms').delete().eq('id', state.activeRoomId);
    state.activeRoomId = null;
    el('active-chat').classList.add('hidden');
    el('empty-state').classList.remove('hidden');
    await loadRooms();
  };

  el('add-contact-btn').onclick = async () => {
    const room = state.rooms.find((r) => r.id === state.activeRoomId);
    const otherId = getOtherMemberId(room);
    if (!otherId) return;
    if (state.contactsSet.has(otherId)) {
      await sb.from('contacts').delete().eq('user_id', state.user.id).eq('contact_id', otherId);
      showToast('Контакты', 'Удалено из контактов');
    } else {
      await sb.from('contacts').insert({ user_id: state.user.id, contact_id: otherId });
      showToast('Контакты', 'Добавлено в контакты');
    }
    await loadContacts();
    updateActiveHeader(room);
    renderChatList();
  };

  el('pinned-jump').onclick = () => {
    const room = state.rooms.find((r) => r.id === state.activeRoomId);
    if (!room?.pinned_message_id) return;
    const node = el('msg-' + room.pinned_message_id);
    if (node) node.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  el('unpin-btn').onclick = async () => {
    if (!state.activeRoomId) return;
    await sb.from('rooms').update({ pinned_message_id: null }).eq('id', state.activeRoomId);
    await loadRooms();
    renderPinnedBar();
  };

  el('call-btn').onclick = () => startCall(false);
  el('video-call-btn').onclick = () => startCall(true);
  el('call-accept-btn').onclick = acceptIncomingCall;
  el('call-hangup-btn').onclick = () => endCall(true);

  el('call-mute-btn').onclick = () => {
    state.isMuted = !state.isMuted;
    state.localStream?.getAudioTracks().forEach((t) => { t.enabled = !state.isMuted; });
    el('call-mute-btn').classList.toggle('active', state.isMuted);
  };

  el('call-cam-btn').onclick = () => {
    state.isCamOff = !state.isCamOff;
    state.localStream?.getVideoTracks().forEach((t) => { t.enabled = !state.isCamOff; });
    el('call-cam-btn').classList.toggle('active', state.isCamOff);
  };

  el('call-screen-btn').onclick = async () => {
    if (!state.pc) return;
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const track = screen.getVideoTracks()[0];
      const sender = state.pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) sender.replaceTrack(track);
      el('local-video').srcObject = screen;
    } catch {
      showToast('Экран', 'Не удалось запустить демонстрацию экрана');
    }
  };
}

document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  initSession();
});