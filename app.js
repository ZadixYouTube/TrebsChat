const SUPABASE_URL = 'https://tbkqkozxghopwsajtbeg.supabase.co';
const SUPABASE_KEY = 'sb_publishable_azLi6g1BLT7qtHbo00-5NA_h0GxBFjK';
const APP_VERSION = '0.0.29';
const CALL_MILE_PER_MINUTE = 0.12;
const MILE_TO_TREB_RATE = 25;
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const ONLINE_WINDOW_MS = 65000;
const OFFICIAL_CHANNEL_NAME = 'Новости Trebs Chat';
const CHANNEL_REACTIONS = ['👍', '❤️', '🔥', '🎉', '👏'];

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const state = {
  user: null,
  profile: null,
  rooms: [],
  profilesById: {},
  contacts: new Set(),
  currentRoomId: null,
  currentFilter: 'all',
  searchQuery: '',
  pendingMfaFactorId: null,
  silentPost: false,
  mediaRecorder: null,
  mediaChunks: [],
  recordingKind: null,
  peerConnection: null,
  localStream: null,
  callRoomId: null,
  callTargetId: null,
  callSeconds: 0,
  callTimerInterval: null,
  callRewardInterval: null,
  presenceInterval: null,
  realtimeChannel: null,
  notifications: []
};

const el = (id) => document.getElementById(id);

function showToast(text) {
  const node = el('toast');
  node.textContent = text;
  node.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => node.classList.add('hidden'), 3200);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseBannerColors(raw) {
  const parts = String(raw || '').split(',').map((s) => s.trim()).filter(Boolean);
  const c1 = parts[0] || '#7c3aed';
  const c2 = parts[1] || c1;
  return [c1, c2];
}

function applyBannerStyle(node, bannerUrl, bannerColor) {
  if (!node) return;
  if (bannerUrl) {
    node.style.backgroundImage = `url("${bannerUrl}")`;
    node.style.backgroundColor = '';
    return;
  }
  const [c1, c2] = parseBannerColors(bannerColor);
  if (c1.toLowerCase() === c2.toLowerCase()) {
    node.style.backgroundImage = 'none';
    node.style.backgroundColor = c1;
  } else {
    node.style.backgroundColor = '';
    node.style.backgroundImage = `linear-gradient(90deg, ${c1}, ${c2})`;
  }
}

function renderAvatar(node, profile, fallbackText) {
  if (!node) return;
  if (profile && profile.avatar_url) {
    node.style.background = 'transparent';
    node.innerHTML = `<img src="${escapeHtml(profile.avatar_url)}" alt="">`;
    return;
  }
  node.style.background = (profile && profile.avatar_color) || 'var(--accent)';
  const label = (profile && profile.avatar_emoji)
    || ((profile && (profile.display_name || profile.username)) || fallbackText || '?').slice(0, 2).toUpperCase();
  node.textContent = label;
}

function isOnline(profile) {
  if (!profile || !profile.last_seen) return false;
  return Date.now() - new Date(profile.last_seen).getTime() < ONLINE_WINDOW_MS;
}

function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function formatDateLabel(iso) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Сегодня';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function applyTheme(theme) {
  document.body.className = `theme-${theme}`;
  localStorage.setItem('trebs_theme', theme);
  document.querySelectorAll('.theme-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === theme);
  });
}

function closeAllModals() {
  document.querySelectorAll('.modal').forEach((m) => {
    if (m.id !== 'call-modal') m.classList.add('hidden');
  });
}

function openModal(id) {
  closeAllModals();
  const node = el(id);
  if (node) node.classList.remove('hidden');
}

function setAuthError(msg) {
  const box = el('auth-error');
  if (!msg) {
    box.textContent = '';
    box.classList.add('hidden');
    return;
  }
  box.textContent = msg;
  box.classList.remove('hidden');
}

function resetComposerHeight() {
  const input = el('msg-input');
  if (!input) return;
  input.style.height = 'auto';
  const nextHeight = Math.min(input.scrollHeight, 100);
  input.style.height = `${Math.max(40, nextHeight)}px`;
  input.style.overflowY = input.scrollHeight > 100 ? 'auto' : 'hidden';
}

async function initAuth() {
  try {
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    if (data && data.session && data.session.user) {
      await handleSignedIn(data.session.user);
    } else {
      showAuthScreen();
    }
  } catch (err) {
    showAuthScreen();
    setAuthError(err.message || 'Ошибка инициализации сессии');
  }
}

function showAuthScreen() {
  el('auth-screen').classList.remove('hidden');
  el('app-screen').classList.add('hidden');
  el('mfa-login-box').classList.add('hidden');
  el('auth-tabs').classList.remove('hidden');
  el('login-form').classList.remove('hidden');
  el('register-form').classList.add('hidden');
}

async function handleSignedIn(user) {
  state.user = user;
  el('auth-screen').classList.add('hidden');
  el('app-screen').classList.remove('hidden');
  el('app-version-badge').textContent = APP_VERSION;
  await loadMyProfile();
  await loadAllData();
  subscribeRealtime();
  startPresence();
}

async function loadMyProfile() {
  const { data, error } = await sb
    .from('profiles')
    .select('*')
    .eq('id', state.user.id)
    .maybeSingle();

  if (error) {
    showToast(error.message);
    return;
  }

  state.profile = data;
  if (data) {
    state.profilesById[data.id] = data;
    el('my-name').textContent = data.display_name || data.username || 'Профиль';
    el('my-username').textContent = `@${(data.username || 'User').replace(/^@/, '')}`;
    el('treb-balance').textContent = Number(data.coins || 0).toFixed(2);
    el('mile-balance').textContent = Number(data.mile_coins || 0).toFixed(2);
    renderAvatar(el('my-avatar'), data, data.display_name);
  }
}

async function loadAllData() {
  const [profilesRes, contactsRes, membershipsRes] = await Promise.all([
    sb.from('profiles').select('*'),
    sb.from('contacts').select('contact_id').eq('user_id', state.user.id),
    sb.from('room_members').select('room_id').eq('user_id', state.user.id)
  ]);

  if (profilesRes.data) {
    profilesRes.data.forEach((p) => {
      state.profilesById[p.id] = p;
    });
  }

  state.contacts = new Set((contactsRes.data || []).map((c) => c.contact_id));

  const memberIds = (membershipsRes.data || []).map((m) => m.room_id);
  const { data: roomsData } = await sb
    .from('rooms')
    .select('*')
    .or(memberIds.length ? `id.in.(${memberIds.join(',')}),is_public.eq.true` : 'is_public.eq.true');

  state.rooms = roomsData || [];
  renderChatList();
}

function getRoomDisplayInfo(room) {
  if (room.is_channel || room.is_group) {
    return {
      title: room.name || OFFICIAL_CHANNEL_NAME,
      subtitle: room.is_channel
        ? (room.is_public ? 'Публичный канал' : 'Приватный канал')
        : 'Группа',
      avatarProfile: { avatar_url: room.avatar_url, avatar_color: '#7c3aed', display_name: room.name }
    };
  }
  const otherId = room.peer_id || null;
  const peer = otherId ? state.profilesById[otherId] : null;
  return {
    title: (peer && (peer.display_name || peer.username)) || room.name || 'Личный чат',
    subtitle: peer
      ? `@${(peer.username || 'User').replace(/^@/, '')} • ${isOnline(peer) ? 'в сети' : 'не в сети'}`
      : 'Личный чат',
    avatarProfile: peer
  };
}

function renderChatList() {
  const list = el('chat-list');
  list.innerHTML = '';
  const q = state.searchQuery.trim().toLowerCase();

  if (state.currentFilter === 'contacts') {
    const items = Object.values(state.profilesById).filter((p) => {
      if (p.id === state.user.id) return false;
      if (!state.contacts.has(p.id) && !q) return false;
      if (!q) return true;
      return (p.display_name || '').toLowerCase().includes(q) || (p.username || '').toLowerCase().includes(q);
    });

    items.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chat-item';
      btn.innerHTML = `
        <div class="avatar sm"></div>
        <div class="chat-item-body">
          <div class="chat-item-top">
            <span class="chat-item-name">${escapeHtml(p.display_name || p.username)}</span>
          </div>
          <div class="chat-item-sub">@${escapeHtml((p.username || 'User').replace(/^@/, ''))} • ${isOnline(p) ? 'в сети' : 'не в сети'}</div>
        </div>
      `;
      renderAvatar(btn.querySelector('.avatar'), p, p.display_name);
      btn.addEventListener('click', () => openDirectChatWithUser(p.id));
      list.appendChild(btn);
    });
    return;
  }

  const filtered = state.rooms.filter((r) => {
    if (state.currentFilter === 'dm' && (r.is_group || r.is_channel)) return false;
    if (state.currentFilter === 'group' && !r.is_group) return false;
    if (state.currentFilter === 'channel' && !r.is_channel) return false;
    if (!q) return true;
    const info = getRoomDisplayInfo(r);
    return info.title.toLowerCase().includes(q) || info.subtitle.toLowerCase().includes(q);
  });

  filtered.forEach((room) => {
    const info = getRoomDisplayInfo(room);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chat-item ${state.currentRoomId === room.id ? 'active' : ''}`;
    btn.innerHTML = `
      <div class="avatar sm"></div>
      <div class="chat-item-body">
        <div class="chat-item-top">
          <span class="chat-item-name">${escapeHtml(info.title)}</span>
        </div>
        <div class="chat-item-sub">${escapeHtml(info.subtitle)}</div>
      </div>
    `;
    renderAvatar(btn.querySelector('.avatar'), info.avatarProfile, info.title);
    btn.addEventListener('click', () => openRoom(room.id));
    list.appendChild(btn);
  });
}

async function openRoom(roomId) {
  state.currentRoomId = roomId;
  renderChatList();
  el('empty-state').classList.add('hidden');
  el('chat-view').classList.remove('hidden');

  const room = state.rooms.find((r) => r.id === roomId);
  if (!room) return;

  const info = getRoomDisplayInfo(room);
  el('chat-title').textContent = info.title;
  el('chat-subtitle').textContent = info.subtitle;
  renderAvatar(el('chat-avatar'), info.avatarProfile, info.title);

  const actions = el('chat-actions');
  actions.innerHTML = '';

  if (room.is_channel) {
    el('silent-post-btn').classList.remove('hidden');
  } else {
    el('silent-post-btn').classList.add('hidden');
    if (!room.is_group && room.peer_id) {
      const audioBtn = document.createElement('button');
      audioBtn.type = 'button';
      audioBtn.className = 'icon-btn sm';
      audioBtn.title = 'Аудиозвонок';
      audioBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';
      audioBtn.addEventListener('click', () => startCall(room.id, room.peer_id, false));

      const videoBtn = document.createElement('button');
      videoBtn.type = 'button';
      videoBtn.className = 'icon-btn sm';
      videoBtn.title = 'Видеозвонок';
      videoBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>';
      videoBtn.addEventListener('click', () => startCall(room.id, room.peer_id, true));

      actions.appendChild(audioBtn);
      actions.appendChild(videoBtn);
    }
  }

  await loadMessages(roomId);
}

async function loadMessages(roomId) {
  const { data: msgs } = await sb
    .from('messages')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: true });

  const area = el('messages-area');
  area.innerHTML = '';
  let lastDate = '';

  (msgs || []).forEach((m) => {
    const day = formatDateLabel(m.created_at);
    if (day !== lastDate) {
      lastDate = day;
      const sep = document.createElement('div');
      sep.className = 'date-sep';
      sep.textContent = day;
      area.appendChild(sep);
    }

    const own = m.user_id === state.user.id;
    const author = state.profilesById[m.user_id];
    const row = document.createElement('div');
    row.className = `msg-row ${own ? 'own' : ''}`;

    let mediaHtml = '';
    if (m.media_url) {
      if (m.msg_type === 'image') {
        mediaHtml = `<div class="msg-media"><img src="${escapeHtml(m.media_url)}" alt=""></div>`;
      } else if (m.msg_type === 'video' || m.msg_type === 'video_note') {
        mediaHtml = `<div class="msg-media"><video class="${m.msg_type === 'video_note' ? 'video-note' : ''}" controls src="${escapeHtml(m.media_url)}"></video></div>`;
      } else if (m.msg_type === 'audio' || m.msg_type === 'voice') {
        mediaHtml = `<div class="msg-media"><audio controls src="${escapeHtml(m.media_url)}"></audio></div>`;
      } else {
        mediaHtml = `<a class="msg-file" href="${escapeHtml(m.media_url)}" target="_blank" rel="noopener">${escapeHtml(m.file_name || 'Файл')}</a>`;
      }
    }

    row.innerHTML = `
      <div class="avatar sm"></div>
      <div class="msg-bubble">
        ${!own ? `<span class="msg-author">${escapeHtml((author && author.display_name) || m.username || 'Пользователь')}</span>` : ''}
        ${mediaHtml}
        ${m.content ? `<div class="msg-text">${escapeHtml(m.content)}</div>` : ''}
        <div class="msg-meta">
          <span>${formatTime(m.created_at)}</span>
        </div>
      </div>
    `;
    renderAvatar(row.querySelector('.avatar'), author, m.username);
    area.appendChild(row);
  });

  area.scrollTop = area.scrollHeight;
}

async function sendTextMessage() {
  const input = el('msg-input');
  const text = input.value.trim();
  if (!text || !state.currentRoomId) return;

  input.value = '';
  resetComposerHeight();

  const { error } = await sb.from('messages').insert({
    room_id: state.currentRoomId,
    user_id: state.user.id,
    username: (state.profile && state.profile.username) || 'User',
    content: text,
    msg_type: 'text',
    is_silent: state.silentPost
  });

  if (error) {
    showToast(error.message);
    return;
  }
  await loadMessages(state.currentRoomId);
}

async function openDirectChatWithUser(targetUserId) {
  const cleanRoom = state.rooms.find((r) => !r.is_group && !r.is_channel && r.peer_id === targetUserId);
  if (cleanRoom) {
    await openRoom(cleanRoom.id);
    return;
  }

  const peer = state.profilesById[targetUserId];
  const { data: newRoom, error } = await sb
    .from('rooms')
    .insert({
      name: (peer && (peer.display_name || peer.username)) || 'Личный чат',
      is_group: false,
      is_channel: false,
      created_by: state.user.id
    })
    .select()
    .single();

  if (error) {
    showToast(error.message);
    return;
  }

  await sb.from('room_members').insert([
    { room_id: newRoom.id, user_id: state.user.id, role: 'owner' },
    { room_id: newRoom.id, user_id: targetUserId, role: 'member' }
  ]);

  newRoom.peer_id = targetUserId;
  state.rooms.unshift(newRoom);
  renderChatList();
  await openRoom(newRoom.id);
}

function previewBannerGradient() {
  if (state.profile && state.profile.banner_url) return;
  const c1 = el('set-banner-color').value || '#7c3aed';
  const c2 = el('set-banner-color-2').value || c1;
  applyBannerStyle(el('mp-banner'), null, `${c1},${c2}`);
}

function openMyProfileModal() {
  const p = state.profile || {};
  el('mp-title').textContent = p.display_name || p.username || 'Профиль';
  el('mp-username').textContent = `@${(p.username || 'User').replace(/^@/, '')}`;
  el('set-display-name').value = p.display_name || '';
  el('set-bio').value = p.bio || '';
  el('set-avatar-color').value = p.avatar_color || '#7c3aed';

  const [b1, b2] = parseBannerColors(p.banner_color);
  el('set-banner-color').value = b1;
  el('set-banner-color-2').value = b2;

  const hasAvatar = Boolean(p.avatar_url);
  const hasBanner = Boolean(p.banner_url);

  el('remove-avatar-btn').classList.toggle('hidden', !hasAvatar);
  el('remove-banner-btn').classList.toggle('hidden', !hasBanner);
  el('avatar-color-wrap').classList.toggle('hidden', hasAvatar);
  el('banner-color-wrap').classList.toggle('hidden', hasBanner);
  el('color-picks-row').classList.toggle('hidden', hasAvatar && hasBanner);

  renderAvatar(el('mp-avatar'), p, p.display_name);
  applyBannerStyle(el('mp-banner'), p.banner_url, p.banner_color);
  openModal('my-profile-modal');
}

async function saveMyProfile() {
  const c1 = el('set-banner-color').value;
  const c2 = el('set-banner-color-2').value;
  const bannerColorValue = c1.toLowerCase() === c2.toLowerCase() ? c1 : `${c1},${c2}`;

  const updates = {
    display_name: el('set-display-name').value.trim(),
    bio: el('set-bio').value.trim(),
    avatar_color: el('set-avatar-color').value,
    banner_color: bannerColorValue
  };

  const { error } = await sb.from('profiles').update(updates).eq('id', state.user.id);
  if (error) {
    showToast(error.message);
    return;
  }

  await loadMyProfile();
  openMyProfileModal();
  showToast('Профиль обновлён');
}

async function uploadProfileImage(file, fieldName) {
  if (!file || file.size > MAX_UPLOAD_BYTES) {
    showToast('Файл слишком большой (максимум 50 МБ)');
    return;
  }
  const ext = (file.name.split('.').pop() || 'png').toLowerCase();
  const path = `profiles/${state.user.id}/${fieldName}-${Date.now()}.${ext}`;
  const { error: upErr } = await sb.storage.from('chat-media').upload(path, file, { upsert: true });
  if (upErr) {
    showToast(upErr.message);
    return;
  }
  const { data: urlData } = sb.storage.from('chat-media').getPublicUrl(path);
  const { error: dbErr } = await sb.from('profiles').update({ [fieldName]: urlData.publicUrl }).eq('id', state.user.id);
  if (dbErr) {
    showToast(dbErr.message);
    return;
  }
  await loadMyProfile();
  openMyProfileModal();
  showToast(fieldName === 'avatar_url' ? 'Аватар обновлён' : 'Баннер обновлён');
}

async function removeProfileImage(fieldName) {
  const { error } = await sb.from('profiles').update({ [fieldName]: null }).eq('id', state.user.id);
  if (error) {
    showToast(error.message);
    return;
  }
  await loadMyProfile();
  openMyProfileModal();
  showToast(fieldName === 'avatar_url' ? 'Аватар удалён' : 'Баннер удалён');
}

async function renderMfaBox() {
  const box = el('mfa-box');
  box.innerHTML = 'Загрузка...';
  const { data, error } = await sb.auth.mfa.listFactors();
  if (error) {
    box.textContent = error.message;
    return;
  }
  const verified = (data.totp || []).filter((f) => f.status === 'verified');
  if (verified.length > 0) {
    const factor = verified[0];
    box.innerHTML = `
      <p>2FA включена</p>
      <button id="mfa-disable-btn" class="danger-btn" type="button">Отключить 2FA</button>
    `;
    el('mfa-disable-btn').addEventListener('click', async () => {
      const { error: unErr } = await sb.auth.mfa.unenroll({ factorId: factor.id });
      if (unErr) {
        showToast(unErr.message);
        return;
      }
      showToast('2FA отключена');
      renderMfaBox();
    });
  } else {
    box.innerHTML = `
      <p>Защитите аккаунт приложением-аутентификатором.</p>
      <button id="mfa-setup-btn" class="primary-btn" type="button">Включить 2FA</button>
    `;
    el('mfa-setup-btn').addEventListener('click', async () => {
      const { data: enrollData, error: enrollErr } = await sb.auth.mfa.enroll({ factorType: 'totp' });
      if (enrollErr) {
        showToast(enrollErr.message);
        return;
      }
      box.innerHTML = `
        <p>Отсканируйте QR-код и введите код подтверждения:</p>
        <img src="${enrollData.totp.qr_code}" alt="QR" style="width:160px;height:160px;border-radius:12px;background:#fff;padding:6px;">
        <input id="mfa-setup-code" type="text" inputmode="numeric" maxlength="6" placeholder="000000">
        <button id="mfa-confirm-btn" class="primary-btn" type="button">Подтвердить</button>
      `;
      el('mfa-confirm-btn').addEventListener('click', async () => {
        const code = el('mfa-setup-code').value.trim();
        const { data: chData, error: chErr } = await sb.auth.mfa.challenge({ factorId: enrollData.id });
        if (chErr) {
          showToast(chErr.message);
          return;
        }
        const { error: verErr } = await sb.auth.mfa.verify({
          factorId: enrollData.id,
          challengeId: chData.id,
          code
        });
        if (verErr) {
          showToast(verErr.message);
          return;
        }
        await sb.rpc('claim_mfa_reward');
        await loadMyProfile();
        showToast('2FA включена');
        renderMfaBox();
      });
    });
  }
}

async function startCall(roomId, targetId, withVideo) {
  showToast(withVideo ? 'Видеозвонок запускается...' : 'Аудиозвонок запускается...');
  state.callRoomId = roomId;
  state.callTargetId = targetId;
  el('call-modal').classList.remove('hidden');
}

function subscribeRealtime() {
  if (state.realtimeChannel) sb.removeChannel(state.realtimeChannel);
  state.realtimeChannel = sb
    .channel('trebs-realtime')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
      if (payload.new && payload.new.room_id === state.currentRoomId) {
        loadMessages(state.currentRoomId);
      }
    })
    .subscribe();
}

function startPresence() {
  clearInterval(state.presenceInterval);
  const ping = () => {
    if (!state.user) return;
    sb.from('profiles').update({ last_seen: new Date().toISOString() }).eq('id', state.user.id);
  };
  ping();
  state.presenceInterval = setInterval(ping, 30000);
}

function bindEvents() {
  el('tab-login').addEventListener('click', () => {
    el('tab-login').classList.add('active');
    el('tab-register').classList.remove('active');
    el('login-form').classList.remove('hidden');
    el('register-form').classList.add('hidden');
    setAuthError('');
  });

  el('tab-register').addEventListener('click', () => {
    el('tab-register').classList.add('active');
    el('tab-login').classList.remove('active');
    el('register-form').classList.remove('hidden');
    el('login-form').classList.add('hidden');
    setAuthError('');
  });

  el('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    setAuthError('');
    const email = el('login-email').value.trim();
    const password = el('login-password').value;
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError(error.message);
      return;
    }
    const { data: factorsData } = await sb.auth.mfa.listFactors();
    const verifiedTotp = (factorsData && factorsData.totp ? factorsData.totp : []).filter((f) => f.status === 'verified');
    if (verifiedTotp.length > 0) {
      state.pendingMfaFactorId = verifiedTotp[0].id;
      el('auth-tabs').classList.add('hidden');
      el('login-form').classList.add('hidden');
      el('mfa-login-box').classList.remove('hidden');
      el('mfa-login-code').focus();
      return;
    }
    await handleSignedIn(data.user);
  });

  el('mfa-verify-btn').addEventListener('click', async () => {
    setAuthError('');
    const code = el('mfa-login-code').value.trim();
    if (!code || !state.pendingMfaFactorId) return;
    const { data: chData, error: chErr } = await sb.auth.mfa.challenge({ factorId: state.pendingMfaFactorId });
    if (chErr) {
      setAuthError(chErr.message);
      return;
    }
    const { data: verData, error: verErr } = await sb.auth.mfa.verify({
      factorId: state.pendingMfaFactorId,
      challengeId: chData.id,
      code
    });
    if (verErr) {
      setAuthError(verErr.message);
      return;
    }
    let user = verData && verData.user;
    if (!user) {
      const { data: uData } = await sb.auth.getUser();
      user = uData && uData.user;
    }
    if (user) {
      await handleSignedIn(user);
    } else {
      setAuthError('Не удалось подтвердить сессию');
    }
  });

  el('mfa-login-code').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      el('mfa-verify-btn').click();
    }
  });

  el('mfa-back-btn').addEventListener('click', async () => {
    await sb.auth.signOut();
    state.pendingMfaFactorId = null;
    showAuthScreen();
  });

  el('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    setAuthError('');
    const email = el('reg-email').value.trim();
    const password = el('reg-password').value;
    const username = el('reg-username').value.trim().replace(/^@/, '');
    const displayName = el('reg-display-name').value.trim();
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { username, display_name: displayName } }
    });
    if (error) {
      setAuthError(error.message);
      return;
    }
    if (data.user) await handleSignedIn(data.user);
  });

  document.querySelectorAll('.filter-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-tab').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.currentFilter = btn.dataset.filter;
      renderChatList();
    });
  });

  el('search-input').addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderChatList();
  });

  el('msg-input').addEventListener('input', resetComposerHeight);
  el('msg-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendTextMessage();
    }
  });
  el('send-btn').addEventListener('click', sendTextMessage);

  el('settings-btn').addEventListener('click', () => {
    renderMfaBox();
    openModal('settings-modal');
  });

  el('my-profile-trigger').addEventListener('click', openMyProfileModal);
  el('save-profile-btn').addEventListener('click', saveMyProfile);
  el('set-banner-color').addEventListener('input', previewBannerGradient);
  el('set-banner-color-2').addEventListener('input', previewBannerGradient);

  el('avatar-upload-input').addEventListener('change', (e) => {
    if (e.target.files[0]) uploadProfileImage(e.target.files[0], 'avatar_url');
  });
  el('banner-upload-input').addEventListener('change', (e) => {
    if (e.target.files[0]) uploadProfileImage(e.target.files[0], 'banner_url');
  });
  el('remove-avatar-btn').addEventListener('click', () => removeProfileImage('avatar_url'));
  el('remove-banner-btn').addEventListener('click', () => removeProfileImage('banner_url'));

  el('new-chat-btn').addEventListener('click', () => openModal('new-chat-modal'));
  el('wallet-btn').addEventListener('click', () => {
    el('wm-treb').textContent = Number((state.profile && state.profile.coins) || 0).toFixed(2);
    el('wm-mile').textContent = Number((state.profile && state.profile.mile_coins) || 0).toFixed(2);
    el('wm-address').textContent = (state.profile && state.profile.wallet_address) || '—';
    openModal('wallet-modal');
  });
  el('exchange-btn').addEventListener('click', () => openModal('exchange-modal'));
  el('notif-btn').addEventListener('click', () => openModal('notif-modal'));

  el('nc-tab-dm').addEventListener('click', () => {
    el('nc-tab-dm').classList.add('active');
    el('nc-tab-group').classList.remove('active');
    el('nc-tab-channel').classList.remove('active');
    el('nc-dm-pane').classList.remove('hidden');
    el('nc-group-pane').classList.add('hidden');
    el('nc-channel-pane').classList.add('hidden');
  });

  el('nc-tab-group').addEventListener('click', () => {
    el('nc-tab-group').classList.add('active');
    el('nc-tab-dm').classList.remove('active');
    el('nc-tab-channel').classList.remove('active');
    el('nc-group-pane').classList.remove('hidden');
    el('nc-dm-pane').classList.add('hidden');
    el('nc-channel-pane').classList.add('hidden');
  });

  el('nc-tab-channel').addEventListener('click', () => {
    el('nc-tab-channel').classList.add('active');
    el('nc-tab-dm').classList.remove('active');
    el('nc-tab-group').classList.remove('active');
    el('nc-channel-pane').classList.remove('hidden');
    el('nc-dm-pane').classList.add('hidden');
    el('nc-group-pane').classList.add('hidden');
  });

  el('nc-dm-submit').addEventListener('click', async () => {
    const uname = el('nc-dm-username').value.trim().replace(/^@/, '').toLowerCase();
    const target = Object.values(state.profilesById).find((p) => (p.username || '').toLowerCase() === uname);
    if (!target) {
      showToast('Пользователь не найден');
      return;
    }
    closeAllModals();
    await openDirectChatWithUser(target.id);
  });

  el('exchange-submit').addEventListener('click', async () => {
    const amount = parseFloat(el('exchange-amount').value);
    if (!amount || amount <= 0) {
      showToast('Укажите корректную сумму');
      return;
    }
    const { error } = await sb.rpc('exchange_mile_to_treb', { mile_amount: amount });
    if (error) {
      showToast(error.message);
      return;
    }
    await loadMyProfile();
    closeAllModals();
    showToast(`Обменено ${amount} MILE Coin (${(amount * MILE_TO_TREB_RATE).toFixed(2)} TREB Coin)`);
  });

  el('transfer-submit').addEventListener('click', async () => {
    const recipient = el('transfer-to').value.trim().replace(/^@/, '');
    const amount = parseFloat(el('transfer-amount').value);
    if (!recipient || !amount || amount <= 0) {
      showToast('Проверьте получателя и сумму');
      return;
    }
    const { error } = await sb.rpc('transfer_coins', { recipient_username: recipient, amount });
    if (error) {
      showToast(error.message);
      return;
    }
    await loadMyProfile();
    closeAllModals();
    showToast('Перевод выполнен');
  });

  document.querySelectorAll('.theme-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.theme));
  });

  el('change-email-btn').addEventListener('click', async () => {
    const newEmail = el('new-email-input').value.trim();
    if (!newEmail) return;
    const { error } = await sb.auth.updateUser({ email: newEmail });
    if (error) {
      showToast(error.message);
      return;
    }
    showToast('Письмо для подтверждения отправлено');
  });

  el('logout-btn').addEventListener('click', async () => {
    await sb.auth.signOut();
    closeAllModals();
    showAuthScreen();
  });

  document.querySelectorAll('.modal-close').forEach((btn) => {
    btn.addEventListener('click', closeAllModals);
  });

  document.querySelectorAll('.modal').forEach((m) => {
    m.addEventListener('click', (e) => {
      if (e.target === m && m.id !== 'call-modal') closeAllModals();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllModals();
  });

  el('call-end-btn').addEventListener('click', () => {
    el('call-modal').classList.add('hidden');
  });
}

applyTheme(localStorage.getItem('trebs_theme') || 'purple');
bindEvents();
initAuth();