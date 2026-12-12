const SUPABASE_URL = 'https://tbkqkozxghopwsajtbeg.supabase.co';
const SUPABASE_KEY = 'sb_publishable_azLi6g1BLT7qtHbo00-5NA_h0GxBFjK';

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const authScreen = document.getElementById('auth-screen');
const chatScreen = document.getElementById('chat-screen');
const authError = document.getElementById('auth-error');
const authStatus = document.getElementById('auth-status');
const messagesBox = document.getElementById('messages');
const sidebar = document.getElementById('sidebar');

const displayUsername = document.getElementById('display-username');
const displayHandle = document.getElementById('display-handle');
const myAvatar = document.getElementById('my-avatar');
const coinBalance = document.getElementById('coin-balance');
const mileBalance = document.getElementById('mile-balance');
const walletBtn = document.getElementById('wallet-btn');
const roomsList = document.getElementById('rooms-list');
const membersList = document.getElementById('members-list');
const membersCount = document.getElementById('members-count');
const chatTitle = document.getElementById('chat-title');
const headerStatus = document.getElementById('header-status');
const topbarAvatar = document.getElementById('topbar-avatar');

const profileModal = document.getElementById('profile-modal');
const settingsModal = document.getElementById('settings-modal');
const previewAvatar = document.getElementById('preview-avatar');
const previewBanner = document.getElementById('preview-banner');
const editDisplayName = document.getElementById('edit-display-name');
const editBio = document.getElementById('edit-bio');

const viewModal = document.getElementById('view-profile-modal');
const groupModal = document.getElementById('group-modal');
const exchangeModal = document.getElementById('exchange-modal');
const exchangeInput = document.getElementById('exchange-input');
const exchangePreview = document.getElementById('exchange-preview');

const mfaLoginModal = document.getElementById('mfa-login-modal');
const walletSetupModal = document.getElementById('wallet-setup-modal');

const incomingCallModal = document.getElementById('incoming-call-modal');
const callModal = document.getElementById('call-modal');
const remoteVideo = document.getElementById('remote-video');
const localVideo = document.getElementById('local-video');
const audioPlaceholder = document.getElementById('audio-only-placeholder');
const micSelect = document.getElementById('mic-select');
const toggleNsBtn = document.getElementById('toggle-ns-btn');
const enableNotifBtn = document.getElementById('enable-notif-btn');

let currentUser = null;
let currentProfile = null;
let profilesMap = {};
let allProfiles = [];
let myContactIds = [];
let myRooms = [];
let mySubscribedRoomIds = [];
let activeRoomId = null;
let selectedEmoji = '😎';
let selectedColor = '#4e91df';
let selectedAvatarUrl = null;
let selectedBannerColor = '#8b5cf6';
let selectedBannerUrl = null;
let viewedProfile = null;
let searchFilter = '';
let activeFilter = 'all';
let createRoomType = 'group';
let pendingMfaFactorId = null;
let activeMfaFactorId = null;
let pendingWalletAddress = null;

let unreadCounts = {};
let totalUnread = 0;
let currentMessages = [];
let lastMessageIso = null;
let realtimeStarted = false;
let initialHtmlSignature = null;
let isSyncing = false;
let isCallMinimized = false;

let callChannel = null;
let peerConnection = null;
let localStream = null;
let screenStream = null;
let remoteStream = null;
let callPeerId = null;
let callRoomId = null;
let callEarnedMiles = 0;
let pendingOffer = null;
let pendingCandidates = [];
let callTimerInterval = null;
let callStartTime = 0;
let lastRewardedMinute = 0;
let isMicOn = true;
let isCamOn = true;
let isSharingScreen = false;
let useNoiseSuppression = true;
let selectedMicId = '';

const rtcConfig = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

function setAvatarElement(el, photoUrl, emoji, color) {
  el.innerHTML = '';
  if (photoUrl) {
    el.style.background = 'transparent';
    el.style.setProperty('--avatar', 'transparent');
    const img = document.createElement('img');
    img.src = photoUrl;
    img.className = 'avatar-img';
    el.appendChild(img);
  } else {
    const bg = color || '#4e91df';
    el.style.background = bg;
    el.style.setProperty('--avatar', bg);
    el.textContent = emoji || '😎';
  }
}

function applyBannerStyle(el, bannerUrl, bannerColor) {
  if (bannerUrl) {
    el.style.backgroundImage = 'url(' + bannerUrl + ')';
    el.style.backgroundColor = bannerColor || '#8b5cf6';
  } else {
    const c = bannerColor || '#8b5cf6';
    el.style.backgroundImage = 'linear-gradient(135deg, ' + c + ', #1e1b4b)';
  }
}

function compressImageFile(file, targetW, targetH) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        const scale = Math.max(targetW / img.width, targetH / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (targetW - w) / 2, (targetH - h) / 2, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function applyTheme(theme) {
  if (!theme || theme === 'purple') {
    document.body.removeAttribute('data-theme');
    theme = 'purple';
  } else {
    document.body.setAttribute('data-theme', theme);
  }
  localStorage.setItem('trebs_theme', theme);
  document.querySelectorAll('.theme-opt').forEach((btn) => {
    btn.classList.toggle('active-theme', btn.getAttribute('data-theme') === theme);
  });
}

applyTheme(localStorage.getItem('trebs_theme') || 'purple');
document.querySelectorAll('.theme-opt').forEach((btn) => {
  btn.onclick = () => applyTheme(btn.getAttribute('data-theme'));
});

function boostOpusSdp(sdp) {
  if (sdp.includes('maxaveragebitrate')) return sdp;
  return sdp.replace(
    /a=fmtp:111 (.*)/g,
    'a=fmtp:111 $1;maxaveragebitrate=96000;useinbandfec=1'
  );
}

function playBeep(freq, durationMs) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
    setTimeout(() => ctx.close(), durationMs + 100);
  } catch (e) {}
}

function updatePageTitle() {
  document.title = totalUnread > 0 ? '(' + totalUnread + ') Trebs Chat' : 'Trebs Chat';
}

function notifyUser(title, body) {
  playBeep(660, 140);
  if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
    try {
      new Notification(title, { body: body });
    } catch (e) {}
  }
}

function updateNotifButton() {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    enableNotifBtn.classList.add('notif-on');
    enableNotifBtn.title = 'Уведомления включены';
  }
}

enableNotifBtn.onclick = async () => {
  if (!('Notification' in window)) {
    alert('Твой браузер не поддерживает уведомления.');
    return;
  }
  const perm = await Notification.requestPermission();
  updateNotifButton();
  if (perm === 'granted') playBeep(880, 150);
};

async function checkSiteUpdate() {
  if (peerConnection || document.hidden) return;
  try {
    const res = await fetch(window.location.pathname + '?check=' + Date.now(), { cache: 'no-store' });
    const text = await res.text();
    if (!initialHtmlSignature) {
      initialHtmlSignature = text.length;
    } else if (text.length !== initialHtmlSignature) {
      location.reload();
    }
  } catch (e) {}
}

document.querySelectorAll('.filter-btn').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    activeFilter = btn.getAttribute('data-filter');

    if (activeFilter === 'contacts') {
      document.getElementById('members-tab').classList.remove('hidden');
      document.getElementById('rooms-tab').classList.add('hidden');
    } else {
      document.getElementById('rooms-tab').classList.remove('hidden');
      document.getElementById('members-tab').classList.add('hidden');
      renderRooms();
    }
  };
});

document.getElementById('chat-search').oninput = (e) => {
  searchFilter = e.target.value.trim().toLowerCase();
  renderRooms();
  renderContacts();
};

async function addContactByHandle(rawHandle) {
  const clean = rawHandle.trim().replace(/^@+/, '');
  if (!clean) {
    alert('Введи ник пользователя, например @User');
    return;
  }

  const { data: target, error } = await sb
    .from('profiles')
    .select('*')
    .ilike('username', clean)
    .maybeSingle();

  if (error || !target) {
    alert('Пользователь @' + clean + ' не найден');
    return;
  }
  if (target.id === currentUser.id) {
    alert('Нельзя добавить самого себя в контакты');
    return;
  }
  if (myContactIds.includes(target.id)) {
    alert('@' + target.username + ' уже в твоих контактах');
    return;
  }

  const { error: insErr } = await sb.from('contacts').insert({
    user_id: currentUser.id,
    contact_id: target.id
  });
  if (insErr) {
    alert('Ошибка добавления: ' + insErr.message);
    return;
  }
  await loadMyContacts();
}

document.getElementById('add-contact-btn').onclick = async () => {
  const input = document.getElementById('add-contact-input');
  const val = input.value;
  input.value = '';
  await addContactByHandle(val);
};

async function loadMyContacts() {
  const { data } = await sb.from('contacts').select('contact_id').eq('user_id', currentUser.id);
  myContactIds = (data || []).map((c) => c.contact_id);
  renderContacts();
}

function setAuthLoading(isLoading, statusText) {
  authStatus.textContent = statusText || '';
  document.getElementById('login-btn').disabled = isLoading;
  document.getElementById('signup-btn').disabled = isLoading;
  document.getElementById('web3-auth-btn').disabled = isLoading;
}

document.getElementById('login-btn').onclick = async () => {
  authError.textContent = '';
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  if (!email || !password) {
    authError.textContent = 'Введи Email и пароль';
    return;
  }

  setAuthLoading(true, '⏳ Входим в аккаунт...');
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    setAuthLoading(false, '');
    authError.textContent = error.message;
    return;
  }
  setAuthLoading(false, '✅ Успешный вход!');
  await checkMfaAndEnter();
};

document.getElementById('signup-btn').onclick = async () => {
  authError.textContent = '';
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const username = document.getElementById('username').value.trim();

  if (!email || !password || !username) {
    authError.textContent = 'Заполни Email, пароль и ник для регистрации';
    return;
  }

  setAuthLoading(true, '⏳ Создаём аккаунт...');
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) {
    setAuthLoading(false, '');
    authError.textContent = error.message;
    return;
  }

  if (data.user) {
    const { error: profileError } = await sb.from('profiles').insert({
      id: data.user.id,
      username: username,
      display_name: username,
      coins: 0
    });
    if (profileError) {
      setAuthLoading(false, '');
      authError.textContent = profileError.message;
      return;
    }
    if (!data.session) {
      setAuthLoading(false, '✅ Аккаунт создан! Подтверди почту по ссылке из письма.');
      return;
    }
    setAuthLoading(false, '✅ Аккаунт создан! Открываем чат...');
    await initChat();
  }
};

document.getElementById('web3-auth-btn').onclick = async () => {
  authError.textContent = '';
  if (!window.ethereum) {
    authError.textContent = 'Установи расширение MetaMask или открой сайт в браузере кошелька.';
    return;
  }

  setAuthLoading(true, '⏳ Подпиши запрос в кошельке...');
  const { data, error } = await sb.auth.signInWithWeb3({
    chain: 'ethereum',
    statement: 'Вход и регистрация в Trebs Chat'
  });

  if (error) {
    setAuthLoading(false, '');
    authError.textContent = error.message;
    return;
  }

  if (data && data.user) {
    const accounts = await window.ethereum.request({ method: 'eth_accounts' });
    pendingWalletAddress = accounts[0] || null;
    setAuthLoading(false, '✅ Кошелёк подтверждён!');
    await checkMfaAndEnter();
  }
};

async function checkMfaAndEnter() {
  const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
    const { data: factors } = await sb.auth.mfa.listFactors();
    const totp = factors && factors.totp && factors.totp[0];
    if (totp) {
      pendingMfaFactorId = totp.id;
      document.getElementById('mfa-login-code').value = '';
      mfaLoginModal.classList.remove('hidden');
      return;
    }
  }
  await initChat();
}

document.getElementById('mfa-login-verify-btn').onclick = async () => {
  const code = document.getElementById('mfa-login-code').value.trim();
  if (!code || !pendingMfaFactorId) return;

  const { error } = await sb.auth.mfa.challengeAndVerify({
    factorId: pendingMfaFactorId,
    code: code
  });

  if (error) {
    alert('Неверный код 2FA: ' + error.message);
    return;
  }
  mfaLoginModal.classList.add('hidden');
  pendingMfaFactorId = null;
  await initChat();
};

document.getElementById('wallet-setup-save-btn').onclick = async () => {
  const nick = document.getElementById('wallet-username-input').value.trim();
  if (!nick) {
    alert('Введи ник');
    return;
  }
  const { error } = await sb.from('profiles').insert({
    id: currentUser.id,
    username: nick,
    display_name: nick,
    wallet_address: pendingWalletAddress,
    coins: 0
  });
  if (error) {
    alert('Ошибка: ' + error.message);
    return;
  }
  walletSetupModal.classList.add('hidden');
  await initChat();
};

document.getElementById('logout-btn').onclick = async () => {
  await sb.auth.signOut();
  location.reload();
};

document.getElementById('menu-btn').onclick = () => sidebar.classList.add('open');
document.getElementById('close-sidebar-btn').onclick = () => sidebar.classList.remove('open');

document.getElementById('toggle-transfer-btn').onclick = () => {
  document.getElementById('transfer-bar').classList.toggle('hidden');
};

document.getElementById('minimize-call-btn').onclick = () => {
  isCallMinimized = !isCallMinimized;
  callModal.classList.toggle('minimized-mode', isCallMinimized);
  document.getElementById('minimize-call-btn').textContent = isCallMinimized ? '⤢' : '🗕';
};

document.getElementById('audio-call-btn').onclick = () => startCall(false);
document.getElementById('video-call-btn').onclick = () => startCall(true);

function getActiveDmPeer() {
  if (!activeRoomId) return null;
  const room = myRooms.find((r) => r.id === activeRoomId);
  if (!room || room.is_group || room.is_channel) return null;
  const otherId = room.members.find((id) => id !== currentUser.id);
  return profilesMap[otherId] || null;
}

async function sendCallSystemMessage(text, targetRoomId) {
  if (!currentUser || !currentProfile || !targetRoomId) return;
  await sb.from('messages').insert({
    user_id: currentUser.id,
    username: currentProfile.username,
    content: text,
    msg_type: 'call',
    room_id: targetRoomId
  });
}

async function loadMicDevices() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  const devices = await navigator.mediaDevices.enumerateDevices();
  const mics = devices.filter((d) => d.kind === 'audioinput');
  micSelect.innerHTML = '';
  mics.forEach((m, idx) => {
    const opt = document.createElement('option');
    opt.value = m.deviceId;
    opt.textContent = m.label || 'Микрофон ' + (idx + 1);
    if (m.deviceId === selectedMicId) opt.selected = true;
    micSelect.appendChild(opt);
  });
}

function getAudioConstraints() {
  const constraints = {
    echoCancellation: true,
    noiseSuppression: useNoiseSuppression,
    autoGainControl: true
  };
  if (selectedMicId) {
    constraints.deviceId = { exact: selectedMicId };
  }
  return constraints;
}

async function switchMicTrack() {
  if (!peerConnection || !localStream) return;
  try {
    const newStream = await navigator.mediaDevices.getUserMedia({
      audio: getAudioConstraints(),
      video: false
    });
    const newTrack = newStream.getAudioTracks()[0];
    newTrack.enabled = isMicOn;

    const audioSender = peerConnection.getSenders().find((s) => s.track && s.track.kind === 'audio');
    if (audioSender) {
      await audioSender.replaceTrack(newTrack);
    }
    localStream.getAudioTracks().forEach((t) => {
      t.stop();
      localStream.removeTrack(t);
    });
    localStream.addTrack(newTrack);
  } catch (err) {
    alert('Ошибка переключения микрофона: ' + err.message);
  }
}

micSelect.onchange = async () => {
  selectedMicId = micSelect.value;
  await switchMicTrack();
};

toggleNsBtn.onclick = async () => {
  useNoiseSuppression = !useNoiseSuppression;
  toggleNsBtn.textContent = '🔇 Шумодав: ' + (useNoiseSuppression ? 'ВКЛ' : 'ВЫКЛ');
  await switchMicTrack();
};

async function startCall(withVideo) {
  const peer = getActiveDmPeer();
  if (!peer) {
    alert('Открой личный чат с нужным человеком, и там нажми кнопку звонка!');
    return;
  }
  await setupMedia(withVideo);
  if (!localStream) return;

  callPeerId = peer.id;
  callRoomId = activeRoomId;
  openCallModal(peer, 'Вызов...');
  createPeerConnection();

  if (!withVideo) {
    peerConnection.addTransceiver('video', { direction: 'sendrecv' });
  }

  const offer = await peerConnection.createOffer();
  offer.sdp = boostOpusSdp(offer.sdp);
  await peerConnection.setLocalDescription(offer);

  const myName = currentProfile.display_name || currentProfile.username;
  await sendCallSystemMessage(
    (withVideo ? '📹 ' : '📞 ') + myName + ' начал(а) звонок (ожидает подключения...)',
    callRoomId
  );

  callChannel.send({
    type: 'broadcast',
    event: 'call-signal',
    payload: {
      kind: 'offer',
      to: peer.id,
      from: currentUser.id,
      roomId: callRoomId,
      isVideo: withVideo,
      offer: offer
    }
  });
}

async function setupMedia(withVideo) {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      audio: getAudioConstraints(),
      video: withVideo
    });
    isCamOn = withVideo;
  } catch (err) {
    if (withVideo) {
      try {
        localStream = await navigator.mediaDevices.getUserMedia({
          audio: getAudioConstraints(),
          video: false
        });
        isCamOn = false;
      } catch (e2) {
        alert('Не удалось получить доступ к микрофону: ' + e2.message);
        localStream = null;
        return;
      }
    } else {
      alert('Не удалось получить доступ к микрофону: ' + err.message);
      localStream = null;
      return;
    }
  }

  await loadMicDevices();
  isMicOn = true;
  localVideo.srcObject = localStream;
  localVideo.classList.toggle('hidden', !isCamOn);
  updateCallButtons();
}

document.getElementById('mic-gain').oninput = (e) => {
  const val = parseFloat(e.target.value);
  document.getElementById('mic-gain-label').textContent = Math.round(val * 100) + '%';
  remoteVideo.volume = val;
};

function createPeerConnection() {
  peerConnection = new RTCPeerConnection(rtcConfig);
  pendingCandidates = [];
  remoteStream = new MediaStream();
  remoteVideo.srcObject = remoteStream;

  if (localStream) {
    localStream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, localStream);
    });
  }

  peerConnection.ontrack = (event) => {
    remoteStream.addTrack(event.track);
    remoteVideo.srcObject = remoteStream;
    remoteVideo.play().catch(() => {});
  };

  peerConnection.onconnectionstatechange = () => {
    if (!peerConnection) return;
    if (peerConnection.connectionState === 'disconnected') {
      peerConnection.restartIce();
    } else if (peerConnection.connectionState === 'failed') {
      document.getElementById('call-status').textContent = 'Переподключение...';
      peerConnection.restartIce();
    }
  };

  peerConnection.onicecandidate = (event) => {
    if (event.candidate && callPeerId) {
      callChannel.send({
        type: 'broadcast',
        event: 'call-signal',
        payload: {
          kind: 'ice',
          to: callPeerId,
          from: currentUser.id,
          candidate: event.candidate
        }
      });
    }
  };
}

function getVideoSender() {
  if (!peerConnection) return null;
  const tr = peerConnection.getTransceivers().find(
    (t) => t.receiver && t.receiver.track && t.receiver.track.kind === 'video'
  );
  return tr ? tr.sender : null;
}

function sendVideoState(active) {
  if (callPeerId && callChannel) {
    callChannel.send({
      type: 'broadcast',
      event: 'call-signal',
      payload: { kind: 'video-state', to: callPeerId, from: currentUser.id, active: active }
    });
  }
}

function openCallModal(peer, statusText) {
  isCallMinimized = false;
  callModal.classList.remove('minimized-mode');
  document.getElementById('minimize-call-btn').textContent = '🗕';

  document.getElementById('call-peer-name').textContent = peer.display_name || peer.username;
  document.getElementById('call-status').textContent = statusText;
  const av = document.getElementById('call-peer-avatar');
  setAvatarElement(av, peer.avatar_url, peer.avatar_emoji, peer.avatar_color);
  audioPlaceholder.classList.remove('hidden');
  callEarnedMiles = 0;
  document.getElementById('call-earned-miles').textContent = '⚡ +0,00 MILE';
  document.getElementById('call-timer').textContent = '00:00';
  document.getElementById('mic-gain').value = 1;
  document.getElementById('mic-gain-label').textContent = '100%';
  remoteVideo.volume = 1;
  callModal.classList.remove('hidden');
}

function startCallTimer() {
  stopCallTimer();
  callStartTime = Date.now();
  lastRewardedMinute = 0;
  document.getElementById('call-status').textContent = 'В разговоре (+0,12 MILE/мин)';
  callTimerInterval = setInterval(async () => {
    const elapsed = Math.floor((Date.now() - callStartTime) / 1000);
    const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
    const secs = String(elapsed % 60).padStart(2, '0');
    document.getElementById('call-timer').textContent = mins + ':' + secs;

    const currentMinute = Math.floor(elapsed / 60);
    if (currentMinute > lastRewardedMinute) {
      lastRewardedMinute = currentMinute;
      const { data: newMiles } = await sb.rpc('reward_call_minute');
      if (newMiles !== null && newMiles !== undefined) {
        callEarnedMiles += 0.12;
        document.getElementById('call-earned-miles').textContent = '⚡ +' + formatCoins(callEarnedMiles, 2) + ' MILE';
        await loadAllProfiles();
      }
    }
  }, 1000);
}

function stopCallTimer() {
  if (callTimerInterval) {
    clearInterval(callTimerInterval);
    callTimerInterval = null;
  }
}

function updateCallButtons() {
  document.getElementById('toggle-mic-btn').classList.toggle('off', !isMicOn);
  document.getElementById('toggle-cam-btn').classList.toggle('off', !isCamOn);
  document.getElementById('share-screen-btn').classList.toggle('active-share', isSharingScreen);
}

document.getElementById('toggle-mic-btn').onclick = () => {
  if (!localStream) return;
  isMicOn = !isMicOn;
  localStream.getAudioTracks().forEach((t) => { t.enabled = isMicOn; });
  updateCallButtons();
};

document.getElementById('toggle-cam-btn').onclick = async () => {
  if (!localStream || !peerConnection) return;
  const sender = getVideoSender();
  const videoTracks = localStream.getVideoTracks();

  if (videoTracks.length > 0) {
    isCamOn = !isCamOn;
    videoTracks.forEach((t) => { t.enabled = isCamOn; });
    localVideo.classList.toggle('hidden', !isCamOn && !isSharingScreen);
    sendVideoState(isCamOn || isSharingScreen);
  } else if (sender) {
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
      const camTrack = camStream.getVideoTracks()[0];
      localStream.addTrack(camTrack);
      await sender.replaceTrack(camTrack);
      isCamOn = true;
      localVideo.srcObject = localStream;
      localVideo.classList.remove('hidden');
      sendVideoState(true);
    } catch (e) {
      alert('Камера недоступна: ' + e.message);
    }
  }
  updateCallButtons();
};

document.getElementById('share-screen-btn').onclick = async () => {
  if (!peerConnection) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
    alert('Демонстрация экрана не поддерживается в этом браузере.');
    return;
  }

  if (isSharingScreen) {
    await stopScreenShare();
    return;
  }

  try {
    screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
    const screenTrack = screenStream.getVideoTracks()[0];
    const sender = getVideoSender();

    if (sender) {
      await sender.replaceTrack(screenTrack);
    }

    isSharingScreen = true;
    localVideo.srcObject = screenStream;
    localVideo.classList.remove('hidden');
    sendVideoState(true);

    screenTrack.onended = () => stopScreenShare();
    updateCallButtons();
  } catch (err) {
    isSharingScreen = false;
    updateCallButtons();
  }
};

async function stopScreenShare() {
  if (screenStream) {
    screenStream.getTracks().forEach((t) => t.stop());
    screenStream = null;
  }
  isSharingScreen = false;
  if (localStream && peerConnection) {
    const camTrack = (isCamOn && localStream.getVideoTracks()[0]) ? localStream.getVideoTracks()[0] : null;
    const sender = getVideoSender();
    if (sender) {
      await sender.replaceTrack(camTrack);
    }
    localVideo.srcObject = localStream;
    localVideo.classList.toggle('hidden', !isCamOn);
    sendVideoState(!!camTrack);
  }
  updateCallButtons();
}

document.getElementById('accept-call-btn').onclick = async () => {
  if (!pendingOffer) return;
  incomingCallModal.classList.add('hidden');
  const { from, isVideo, offer, roomId } = pendingOffer;
  pendingOffer = null;

  await setupMedia(isVideo);
  if (!localStream) return;

  callPeerId = from;
  callRoomId = roomId || activeRoomId;
  const peer = profilesMap[from] || { username: 'Собеседник' };
  openCallModal(peer, 'Подключение...');
  createPeerConnection();

  await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
  for (const c of pendingCandidates) {
    await peerConnection.addIceCandidate(new RTCIceCandidate(c));
  }
  pendingCandidates = [];

  const answer = await peerConnection.createAnswer();
  answer.sdp = boostOpusSdp(answer.sdp);
  await peerConnection.setLocalDescription(answer);

  callChannel.send({
    type: 'broadcast',
    event: 'call-signal',
    payload: { kind: 'answer', to: from, from: currentUser.id, answer: answer }
  });
  if (isVideo) sendVideoState(true);
  startCallTimer();
};

document.getElementById('reject-call-btn').onclick = async () => {
  incomingCallModal.classList.add('hidden');
  if (pendingOffer) {
    await sendCallSystemMessage('📵 Звонок отклонён', pendingOffer.roomId);
    callChannel.send({
      type: 'broadcast',
      event: 'call-signal',
      payload: { kind: 'end', to: pendingOffer.from, from: currentUser.id }
    });
    pendingOffer = null;
  }
};

document.getElementById('end-call-btn').onclick = async () => {
  const targetRoom = callRoomId;
  if (callStartTime > 0) {
    const elapsed = Math.floor((Date.now() - callStartTime) / 1000);
    const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
    const secs = String(elapsed % 60).padStart(2, '0');
    await sendCallSystemMessage('📞 Звонок завершён • ' + mins + ':' + secs, targetRoom);
  } else {
    await sendCallSystemMessage('📵 Звонок отменён', targetRoom);
  }

  if (callPeerId && callChannel) {
    callChannel.send({
      type: 'broadcast',
      event: 'call-signal',
      payload: { kind: 'end', to: callPeerId, from: currentUser.id }
    });
  }
  cleanupCall();
};

function cleanupCall() {
  stopCallTimer();
  if (screenStream) {
    screenStream.getTracks().forEach((t) => t.stop());
    screenStream = null;
  }
  if (localStream) {
    localStream.getTracks().forEach((t) => t.stop());
    localStream = null;
  }
  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
  }
  remoteStream = null;
  isSharingScreen = false;
  isCallMinimized = false;
  callPeerId = null;
  callRoomId = null;
  callStartTime = 0;
  pendingOffer = null;
  pendingCandidates = [];
  remoteVideo.srcObject = null;
  localVideo.srcObject = null;
  callModal.classList.remove('minimized-mode');
  callModal.classList.add('hidden');
  incomingCallModal.classList.add('hidden');
}

async function handleCallSignal(payload) {
  if (!currentUser || payload.to !== currentUser.id) return;

  if (payload.kind === 'offer') {
    pendingOffer = payload;
    const caller = profilesMap[payload.from] || { username: 'Участник', avatar_emoji: '😎', avatar_color: '#4e91df' };
    const av = document.getElementById('incoming-avatar');
    setAvatarElement(av, caller.avatar_url, caller.avatar_emoji, caller.avatar_color);
    const callerName = caller.display_name || caller.username;
    document.getElementById('incoming-caller-name').textContent = callerName;
    document.getElementById('incoming-call-type').textContent = payload.isVideo ? '📹 Видеозвонок' : '📞 Аудиозвонок';
    incomingCallModal.classList.remove('hidden');
    playBeep(520, 300);
    setTimeout(() => playBeep(660, 300), 350);
    notifyUser('Входящий звонок', callerName + ' звонит тебе');
  } else if (payload.kind === 'answer' && peerConnection) {
    await peerConnection.setRemoteDescription(new RTCSessionDescription(payload.answer));
    for (const c of pendingCandidates) {
      await peerConnection.addIceCandidate(new RTCIceCandidate(c));
    }
    pendingCandidates = [];
    if (isCamOn) sendVideoState(true);
    startCallTimer();
  } else if (payload.kind === 'video-state') {
    audioPlaceholder.classList.toggle('hidden', payload.active);
  } else if (payload.kind === 'ice') {
    if (peerConnection && peerConnection.remoteDescription) {
      await peerConnection.addIceCandidate(new RTCIceCandidate(payload.candidate));
    } else {
      pendingCandidates.push(payload.candidate);
    }
  } else if (payload.kind === 'end') {
    cleanupCall();
  }
}

walletBtn.onclick = async () => {
  if (!window.ethereum) {
    alert('Установи расширение MetaMask (или открой сайт в браузере кошелька на телефоне).');
    return;
  }
  try {
    const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
    const address = accounts[0];
    const { error } = await sb
      .from('profiles')
      .update({ wallet_address: address })
      .eq('id', currentUser.id);

    if (error) throw error;
    updateWalletButton(address);
  } catch (err) {
    alert('Не удалось подключить кошелёк: ' + err.message);
  }
};

function updateWalletButton(address) {
  if (address) {
    walletBtn.textContent = '🦊 ' + address.slice(0, 6) + '...' + address.slice(-4);
  } else {
    walletBtn.textContent = '🦊';
  }
}

document.getElementById('open-my-profile').onclick = () => {
  if (!currentProfile) return;
  editDisplayName.value = currentProfile.display_name || currentProfile.username;
  editBio.value = currentProfile.bio || '';
  selectedEmoji = currentProfile.avatar_emoji || '😎';
  selectedColor = currentProfile.avatar_color || '#4e91df';
  selectedAvatarUrl = currentProfile.avatar_url || null;
  selectedBannerColor = currentProfile.banner_color || '#8b5cf6';
  selectedBannerUrl = currentProfile.banner_url || null;
  document.getElementById('profile-handle-badge').textContent = '@' + currentProfile.username + ' 📋';
  updatePreviewVisuals();
  profileModal.classList.remove('hidden');
};

document.getElementById('close-profile-modal').onclick = () => profileModal.classList.add('hidden');

document.getElementById('profile-handle-badge').onclick = () => {
  if (!currentProfile) return;
  const handle = '@' + currentProfile.username;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(handle);
    alert('Скопировано: ' + handle);
  }
};

document.getElementById('avatar-file-input').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    selectedAvatarUrl = await compressImageFile(file, 160, 160);
    updatePreviewVisuals();
  } catch (err) {
    alert('Не удалось загрузить аватар');
  }
};

document.getElementById('reset-avatar-photo-btn').onclick = () => {
  selectedAvatarUrl = null;
  document.getElementById('avatar-file-input').value = '';
  updatePreviewVisuals();
};

document.getElementById('banner-file-input').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    selectedBannerUrl = await compressImageFile(file, 480, 180);
    updatePreviewVisuals();
  } catch (err) {
    alert('Не удалось загрузить баннер');
  }
};

document.getElementById('reset-banner-photo-btn').onclick = () => {
  selectedBannerUrl = null;
  document.getElementById('banner-file-input').value = '';
  updatePreviewVisuals();
};

document.querySelectorAll('.emoji-opt').forEach((btn) => {
  btn.onclick = () => {
    selectedEmoji = btn.textContent;
    selectedAvatarUrl = null;
    updatePreviewVisuals();
  };
});

document.querySelectorAll('#color-picker .color-opt').forEach((btn) => {
  btn.onclick = () => {
    selectedColor = btn.getAttribute('data-color');
    updatePreviewVisuals();
  };
});

document.querySelectorAll('.banner-color-opt').forEach((btn) => {
  btn.onclick = () => {
    selectedBannerColor = btn.getAttribute('data-color');
    selectedBannerUrl = null;
    updatePreviewVisuals();
  };
});

function updatePreviewVisuals() {
  setAvatarElement(previewAvatar, selectedAvatarUrl, selectedEmoji, selectedColor);
  applyBannerStyle(previewBanner, selectedBannerUrl, selectedBannerColor);
  document.getElementById('reset-avatar-photo-btn').classList.toggle('hidden', !selectedAvatarUrl);
  document.getElementById('reset-banner-photo-btn').classList.toggle('hidden', !selectedBannerUrl);
}

document.getElementById('save-profile-btn').onclick = async () => {
  const newName = editDisplayName.value.trim() || currentProfile.username;
  const newBio = editBio.value.trim();

  const { error } = await sb
    .from('profiles')
    .update({
      display_name: newName,
      bio: newBio,
      avatar_emoji: selectedEmoji,
      avatar_color: selectedColor,
      avatar_url: selectedAvatarUrl,
      banner_color: selectedBannerColor,
      banner_url: selectedBannerUrl
    })
    .eq('id', currentUser.id);

  if (error) {
    alert('Ошибка сохранения: ' + error.message);
    return;
  }

  profileModal.classList.add('hidden');
  await loadAllProfiles();
};

async function refreshMfaStatus() {
  const { data: factors } = await sb.auth.mfa.listFactors();
  const verified = factors && factors.totp && factors.totp.find((f) => f.status === 'verified');
  const statusLabel = document.getElementById('mfa-status-label');
  const enrollBtn = document.getElementById('mfa-enroll-btn');
  const disableBtn = document.getElementById('mfa-disable-btn');
  const setupBox = document.getElementById('mfa-setup-box');

  setupBox.classList.add('hidden');
  if (verified) {
    activeMfaFactorId = verified.id;
    statusLabel.textContent = 'ВКЛЮЧЕНА ✅';
    enrollBtn.classList.add('hidden');
    disableBtn.classList.remove('hidden');
  } else {
    activeMfaFactorId = null;
    statusLabel.textContent = 'Отключена';
    enrollBtn.classList.remove('hidden');
    disableBtn.classList.add('hidden');
  }
}

document.getElementById('open-settings-btn').onclick = async () => {
  if (!currentUser) return;
  document.getElementById('current-email-label').textContent = currentUser.email || 'нет (кошелёк)';
  document.getElementById('new-email-input').value = '';
  await refreshMfaStatus();
  settingsModal.classList.remove('hidden');
};

document.getElementById('close-settings-modal').onclick = () => settingsModal.classList.add('hidden');

document.getElementById('change-email-btn').onclick = async () => {
  const newEmail = document.getElementById('new-email-input').value.trim();
  if (!newEmail) {
    alert('Введи новый Email');
    return;
  }
  const { error } = await sb.auth.updateUser({ email: newEmail });
  if (error) {
    alert('Ошибка смены почты: ' + error.message);
  } else {
    alert('Запрос отправлен! Подтверди смену по ссылке, которая придёт на новую (и при необходимости старую) почту.');
    document.getElementById('new-email-input').value = '';
  }
};

document.getElementById('mfa-enroll-btn').onclick = async () => {
  const { data, error } = await sb.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'Trebs Chat'
  });
  if (error) {
    alert('Ошибка 2FA: ' + error.message);
    return;
  }
  activeMfaFactorId = data.id;
  document.getElementById('mfa-qr').src = data.totp.qr_code;
  document.getElementById('mfa-secret-text').textContent = 'Ключ вручную: ' + data.totp.secret;
  document.getElementById('mfa-verify-code').value = '';
  document.getElementById('mfa-setup-box').classList.remove('hidden');
};

document.getElementById('mfa-confirm-btn').onclick = async () => {
  const code = document.getElementById('mfa-verify-code').value.trim();
  if (!code || !activeMfaFactorId) return;

  const { error } = await sb.auth.mfa.challengeAndVerify({
    factorId: activeMfaFactorId,
    code: code
  });
  if (error) {
    alert('Неверный код: ' + error.message);
    return;
  }
  alert('2FA успешно включена!');
  await refreshMfaStatus();
};

document.getElementById('mfa-disable-btn').onclick = async () => {
  if (!activeMfaFactorId) return;
  const { error } = await sb.auth.mfa.unenroll({ factorId: activeMfaFactorId });
  if (error) {
    alert('Ошибка отключения 2FA: ' + error.message);
    return;
  }
  alert('2FA отключена.');
  await refreshMfaStatus();
};

function updateViewContactBtn() {
  if (!viewedProfile) return;
  const btn = document.getElementById('view-contact-btn');
  const inContacts = myContactIds.includes(viewedProfile.id);
  btn.textContent = inContacts ? '✕ Удалить из контактов' : '➕ Добавить в контакты';
}

function openUserProfile(profile) {
  if (!profile) return;
  viewedProfile = profile;
  setAvatarElement(document.getElementById('view-avatar'), profile.avatar_url, profile.avatar_emoji, profile.avatar_color);
  applyBannerStyle(document.getElementById('view-banner'), profile.banner_url, profile.banner_color);

  document.getElementById('view-display-name').textContent = profile.display_name || profile.username;
  document.getElementById('view-username').textContent = '@' + profile.username;
  document.getElementById('view-bio').textContent = profile.bio ? profile.bio : 'Статус пока не указан';
  document.getElementById('view-wallet').textContent = profile.wallet_address
    ? 'Кошелёк: ' + profile.wallet_address.slice(0, 6) + '...' + profile.wallet_address.slice(-4)
    : 'Кошелёк не привязан';

  const isMe = profile.id === currentUser.id;
  document.getElementById('view-actions').classList.toggle('hidden', isMe);
  updateViewContactBtn();

  viewModal.classList.remove('hidden');
}

document.getElementById('close-view-modal').onclick = () => viewModal.classList.add('hidden');

document.getElementById('view-contact-btn').onclick = async () => {
  if (!viewedProfile) return;
  const inContacts = myContactIds.includes(viewedProfile.id);
  if (inContacts) {
    await sb.from('contacts').delete().eq('user_id', currentUser.id).eq('contact_id', viewedProfile.id);
  } else {
    await sb.from('contacts').insert({ user_id: currentUser.id, contact_id: viewedProfile.id });
  }
  await loadMyContacts();
  updateViewContactBtn();
};

document.getElementById('view-send-coins-btn').onclick = () => {
  viewModal.classList.add('hidden');
  sidebar.classList.remove('open');
  document.getElementById('transfer-bar').classList.remove('hidden');
  document.getElementById('recipient').value = viewedProfile.username;
  document.getElementById('amount').focus();
};

document.getElementById('view-dm-btn').onclick = async () => {
  viewModal.classList.add('hidden');
  sidebar.classList.remove('open');
  if (viewedProfile) {
    await openDirectMessage(viewedProfile);
  }
};

async function markRoomAsRead(roomId) {
  const key = roomId || 'global';
  if (unreadCounts[key]) {
    totalUnread = Math.max(0, totalUnread - unreadCounts[key]);
    unreadCounts[key] = 0;
    updatePageTitle();
    renderRooms();
  }
  if (roomId && currentUser) {
    await sb
      .from('room_members')
      .update({ last_read_at: new Date().toISOString() })
      .eq('room_id', roomId)
      .eq('user_id', currentUser.id);
  }
}

async function loadMyRooms() {
  const [membershipsRes, channelsRes] = await Promise.all([
    sb.from('room_members').select('room_id').eq('user_id', currentUser.id),
    sb.from('rooms').select('*').eq('is_channel', true)
  ]);

  const myIds = (membershipsRes.data || []).map((m) => m.room_id);
  mySubscribedRoomIds = myIds;

  const channelIds = (channelsRes.data || []).map((c) => c.id);
  const allRoomIds = Array.from(new Set(myIds.concat(channelIds)));

  if (allRoomIds.length === 0) {
    myRooms = [];
    renderRooms();
    return;
  }

  const [roomsRes, membersRes] = await Promise.all([
    sb.from('rooms').select('*').in('id', allRoomIds),
    sb.from('room_members').select('*').in('room_id', allRoomIds)
  ]);

  myRooms = (roomsRes.data || []).map((r) => {
    const rm = (membersRes.data || []).filter((m) => m.room_id === r.id);
    const readMap = {};
    rm.forEach((m) => { readMap[m.user_id] = m.last_read_at; });
    return {
      id: r.id,
      name: r.name,
      is_group: r.is_group,
      is_channel: r.is_channel,
      description: r.description,
      created_by: r.created_by,
      members: rm.map((m) => m.user_id),
      readMap: readMap
    };
  });

  renderRooms();
  refreshReadTicks();
  updateComposerForRoom();
}

function getRoomDisplay(room) {
  if (!room) {
    return { title: 'Общий чат', sub: 'Общий канал', emoji: '🌐', color: '#4e91df', photo: null };
  }
  if (room.is_channel) {
    return {
      title: room.name || 'Канал',
      sub: room.description || ('Канал • ' + room.members.length + ' подп.'),
      emoji: '📢',
      color: '#a855f7',
      photo: null
    };
  }
  if (room.is_group) {
    return {
      title: room.name || 'Группа',
      sub: 'Группа • ' + room.members.length + ' уч.',
      emoji: '👥',
      color: '#8b5cf6',
      photo: null
    };
  }
  const otherId = room.members.find((id) => id !== currentUser.id);
  const other = profilesMap[otherId];
  const name = other ? (other.display_name || other.username) : 'Личный чат';
  const handle = other ? '@' + other.username : '';
  return {
    title: name,
    sub: 'Личный чат • ' + handle,
    emoji: (other && other.avatar_emoji) ? other.avatar_emoji : '💬',
    color: (other && other.avatar_color) ? other.avatar_color : '#4e91df',
    photo: other ? other.avatar_url : null
  };
}

function renderRooms() {
  roomsList.innerHTML = '';

  const allItems = [null].concat(myRooms);
  allItems.forEach((room) => {
    if (activeFilter === 'all' && room && room.is_channel && !mySubscribedRoomIds.includes(room.id)) return;
    if (activeFilter === 'dm' && (!room || room.is_group || room.is_channel)) return;
    if (activeFilter === 'group' && (!room || !room.is_group || room.is_channel)) return;
    if (activeFilter === 'channel' && (!room || !room.is_channel)) return;

    const info = getRoomDisplay(room);
    if (searchFilter && info.title.toLowerCase().indexOf(searchFilter) === -1) return;

    const rId = room ? room.id : null;
    const key = rId || 'global';
    const item = document.createElement('button');
    item.className = 'chatrow' + (activeRoomId === rId ? ' chosen' : '');
    item.onclick = () => selectRoom(rId);

    const av = document.createElement('span');
    av.className = 'avatar';
    setAvatarElement(av, info.photo, info.emoji, info.color);

    const meta = document.createElement('span');
    meta.className = 'chatmeta';

    const line = document.createElement('span');
    line.className = 'chatline';

    const title = document.createElement('b');
    title.textContent = info.title;
    line.appendChild(title);

    if (unreadCounts[key] && unreadCounts[key] > 0) {
      const badge = document.createElement('span');
      badge.className = 'unread-badge';
      badge.textContent = unreadCounts[key];
      line.appendChild(badge);
    }

    const sub = document.createElement('span');
    sub.className = 'preview';
    sub.textContent = info.sub;

    meta.appendChild(line);
    meta.appendChild(sub);
    item.appendChild(av);
    item.appendChild(meta);
    roomsList.appendChild(item);
  });
}

function updateComposerForRoom() {
  const room = myRooms.find((r) => r.id === activeRoomId) || null;
  const msgForm = document.getElementById('message-form');
  const readonlyBar = document.getElementById('channel-readonly-bar');
  const subBtn = document.getElementById('channel-sub-btn');

  if (room && room.is_channel && room.created_by !== currentUser.id) {
    msgForm.classList.add('hidden');
    readonlyBar.classList.remove('hidden');
    const isSub = mySubscribedRoomIds.includes(room.id);
    subBtn.textContent = isSub ? 'Отписаться' : 'Подписаться';
    subBtn.onclick = async () => {
      if (isSub) {
        await sb.from('room_members').delete().eq('room_id', room.id).eq('user_id', currentUser.id);
      } else {
        await sb.from('room_members').insert({ room_id: room.id, user_id: currentUser.id });
      }
      await loadMyRooms();
    };
  } else {
    msgForm.classList.remove('hidden');
    readonlyBar.classList.add('hidden');
  }
}

async function selectRoom(roomId) {
  activeRoomId = roomId;
  sidebar.classList.remove('open');

  const room = myRooms.find((r) => r.id === roomId) || null;
  const info = getRoomDisplay(room);
  chatTitle.textContent = info.title;
  headerStatus.textContent = info.sub;
  setAvatarElement(topbarAvatar, info.photo, info.emoji, info.color);

  updateComposerForRoom();
  await markRoomAsRead(roomId);
  renderRooms();
  await loadMessages();
}

async function openDirectMessage(otherProfile) {
  const existing = myRooms.find(
    (r) => !r.is_group && !r.is_channel && r.members.length === 2 && r.members.includes(otherProfile.id)
  );
  if (existing) {
    await selectRoom(existing.id);
    return;
  }

  const { data: room, error } = await sb
    .from('rooms')
    .insert({ is_group: false, is_channel: false, created_by: currentUser.id })
    .select()
    .single();

  if (error) {
    alert('Ошибка создания чата: ' + error.message);
    return;
  }

  await sb.from('room_members').insert([
    { room_id: room.id, user_id: currentUser.id },
    { room_id: room.id, user_id: otherProfile.id }
  ]);

  await loadMyRooms();
  await selectRoom(room.id);
}

function setCreateRoomType(type) {
  createRoomType = type;
  const isChan = type === 'channel';
  document.getElementById('mode-group-btn').className = isChan ? 'small secondary' : 'small';
  document.getElementById('mode-channel-btn').className = isChan ? 'small' : 'small secondary';
  document.getElementById('room-name-label').textContent = isChan ? 'Название канала' : 'Название группы';
  document.getElementById('group-name-input').placeholder = isChan ? 'Например, Новости Trebs' : 'Например, Дизайн-команда';
  document.getElementById('channel-desc-wrap').classList.toggle('hidden', !isChan);
  document.getElementById('group-members-wrap').classList.toggle('hidden', isChan);
  document.getElementById('create-group-btn').textContent = isChan ? 'Создать канал' : 'Создать группу';
}

document.getElementById('mode-group-btn').onclick = () => setCreateRoomType('group');
document.getElementById('mode-channel-btn').onclick = () => setCreateRoomType('channel');

document.getElementById('open-group-modal-btn').onclick = () => {
  setCreateRoomType('group');
  const picker = document.getElementById('group-members-picker');
  picker.innerHTML = '';
  document.getElementById('group-name-input').value = '';
  document.getElementById('channel-desc-input').value = '';

  const contactsList = myContactIds.map((id) => profilesMap[id]).filter(Boolean);
  if (contactsList.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'subtitle';
    empty.textContent = 'Сначала добавь кого-нибудь в Контакты по @нику';
    picker.appendChild(empty);
  } else {
    contactsList.forEach((p) => {
      const label = document.createElement('label');
      label.className = 'pick-member';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = p.id;

      const span = document.createElement('span');
      span.textContent = (p.avatar_emoji || '😎') + ' ' + (p.display_name || p.username) + ' (@' + p.username + ')';

      label.appendChild(cb);
      label.appendChild(span);
      picker.appendChild(label);
    });
  }

  groupModal.classList.remove('hidden');
};

document.getElementById('close-group-modal').onclick = () => groupModal.classList.add('hidden');

document.getElementById('create-group-btn').onclick = async () => {
  const name = document.getElementById('group-name-input').value.trim();
  if (!name) {
    alert('Введи название');
    return;
  }

  const isChan = createRoomType === 'channel';
  const desc = document.getElementById('channel-desc-input').value.trim();
  const checked = isChan
    ? []
    : Array.from(document.querySelectorAll('#group-members-picker input:checked')).map((c) => c.value);

  const { data: room, error } = await sb
    .from('rooms')
    .insert({
      name: name,
      is_group: !isChan,
      is_channel: isChan,
      description: desc,
      created_by: currentUser.id
    })
    .select()
    .single();

  if (error) {
    alert('Ошибка создания: ' + error.message);
    return;
  }

  const rows = [{ room_id: room.id, user_id: currentUser.id }];
  checked.forEach((uid) => rows.push({ room_id: room.id, user_id: uid }));

  await sb.from('room_members').insert(rows);

  groupModal.classList.add('hidden');
  await loadMyRooms();
  await selectRoom(room.id);
};

document.getElementById('send-coins-btn').onclick = async () => {
  const recipient = document.getElementById('recipient').value.trim();
  const amount = parseFloat(document.getElementById('amount').value);

  if (!recipient || !amount) {
    alert('Укажи ник получателя и сумму');
    return;
  }

  const { error } = await sb.rpc('transfer_coins', {
    recipient_username: recipient,
    amount: amount
  });

  if (error) {
    alert('Ошибка перевода: ' + error.message);
  } else {
    document.getElementById('recipient').value = '';
    document.getElementById('amount').value = '';
    document.getElementById('transfer-bar').classList.add('hidden');
    await loadAllProfiles();
  }
};

document.getElementById('message-form').onsubmit = async (e) => {
  e.preventDefault();
  const input = document.getElementById('message-input');
  const content = input.value.trim();
  if (!content || !currentProfile) return;

  input.value = '';
  const { error } = await sb.from('messages').insert({
    user_id: currentUser.id,
    username: currentProfile.username,
    content: content,
    room_id: activeRoomId
  });
  if (error) alert(error.message);
};

function formatTime(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function formatCoins(num, minDecimals) {
  return Number(num || 0).toLocaleString('de-DE', {
    minimumFractionDigits: minDecimals || 0,
    maximumFractionDigits: 2
  });
}

function isMessageRead(msg) {
  if (!activeRoomId || msg.user_id !== currentUser.id) return false;
  const room = myRooms.find((r) => r.id === activeRoomId);
  if (!room || !room.readMap) return false;
  const msgTime = new Date(msg.created_at).getTime();
  return room.members.some((uid) => {
    if (uid === currentUser.id) return false;
    const readAt = room.readMap[uid];
    return readAt && new Date(readAt).getTime() >= msgTime;
  });
}

function refreshReadTicks() {
  document.querySelectorAll('.read-ticks').forEach((el) => {
    const msgId = parseInt(el.getAttribute('data-msg-id'), 10);
    const msg = currentMessages.find((m) => m.id === msgId);
    if (msg) {
      const read = isMessageRead(msg);
      el.textContent = read ? '✓✓' : '✓';
      el.classList.toggle('read', read);
    }
  });
}

function appendMessage(msg) {
  if (currentMessages.some((m) => m.id === msg.id)) return;
  currentMessages.push(msg);
  if (!lastMessageIso || msg.created_at > lastMessageIso) {
    lastMessageIso = msg.created_at;
  }

  if (msg.msg_type === 'system') {
    const sys = document.createElement('div');
    sys.className = 'msg-system';
    sys.textContent = msg.content + ' • ' + formatTime(msg.created_at);
    messagesBox.appendChild(sys);
    messagesBox.scrollTop = messagesBox.scrollHeight;
    return;
  }

  const authorProfile = profilesMap[msg.user_id];
  const isMine = msg.user_id === currentUser.id;
  const row = document.createElement('div');
  row.className = 'msg-row' + (isMine ? ' mine' : '');

  const av = document.createElement('div');
  av.className = 'avatar tiny';
  setAvatarElement(
    av,
    authorProfile ? authorProfile.avatar_url : null,
    authorProfile ? authorProfile.avatar_emoji : '😎',
    authorProfile ? authorProfile.avatar_color : '#4e91df'
  );
  av.style.cursor = 'pointer';
  av.onclick = () => openUserProfile(authorProfile);

  const bubble = document.createElement('div');
  bubble.className = 'bubble' + (msg.msg_type === 'call' ? ' call-msg' : '');

  if (!isMine) {
    const author = document.createElement('span');
    author.className = 'author';
    author.textContent = (authorProfile && authorProfile.display_name) ? authorProfile.display_name : msg.username;
    author.onclick = () => openUserProfile(authorProfile);
    bubble.appendChild(author);
  }

  const text = document.createElement('div');
  text.textContent = msg.content;
  bubble.appendChild(text);

  const meta = document.createElement('small');
  meta.textContent = formatTime(msg.created_at) + ' ';

  if (isMine && activeRoomId !== null) {
    const ticks = document.createElement('span');
    const read = isMessageRead(msg);
    ticks.className = 'read-ticks' + (read ? ' read' : '');
    ticks.setAttribute('data-msg-id', msg.id);
    ticks.textContent = read ? '✓✓' : '✓';
    meta.appendChild(ticks);
  }

  bubble.appendChild(meta);
  row.appendChild(av);
  row.appendChild(bubble);

  messagesBox.appendChild(row);
  messagesBox.scrollTop = messagesBox.scrollHeight;
}

async function loadMessages() {
  let query = sb.from('messages').select('*').order('created_at', { ascending: true }).limit(80);
  if (activeRoomId === null) {
    query = query.is('room_id', null);
  } else {
    query = query.eq('room_id', activeRoomId);
  }

  const { data: messages } = await query;
  currentMessages = [];
  lastMessageIso = null;
  messagesBox.innerHTML = '';
  (messages || []).forEach(appendMessage);
}

function renderContacts() {
  membersList.innerHTML = '';
  const contacts = myContactIds.map((id) => profilesMap[id]).filter(Boolean);
  membersCount.textContent = contacts.length;

  if (contacts.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'subtitle';
    empty.style.padding = '8px 12px';
    empty.textContent = 'Контактов пока нет. Введи @ник выше, чтобы добавить!';
    membersList.appendChild(empty);
    return;
  }

  contacts.forEach((p) => {
    const label = ((p.display_name || '') + ' ' + p.username).toLowerCase();
    if (searchFilter && label.indexOf(searchFilter) === -1) return;

    const item = document.createElement('button');
    item.className = 'chatrow';
    item.onclick = () => openUserProfile(p);

    const av = document.createElement('span');
    av.className = 'avatar';
    setAvatarElement(av, p.avatar_url, p.avatar_emoji, p.avatar_color);

    const meta = document.createElement('span');
    meta.className = 'chatmeta';

    const line = document.createElement('span');
    line.className = 'chatline';
    const name = document.createElement('b');
    name.textContent = p.display_name || p.username;
    line.appendChild(name);

    const bio = document.createElement('span');
    bio.className = 'preview';
    bio.textContent = p.bio || '@' + p.username;

    meta.appendChild(line);
    meta.appendChild(bio);
    item.appendChild(av);
    item.appendChild(meta);
    membersList.appendChild(item);
  });
}

async function loadAllProfiles() {
  const { data } = await sb.from('profiles').select('*').order('username');
  if (!data) return;

  allProfiles = data;
  profilesMap = {};
  data.forEach((p) => {
    profilesMap[p.id] = p;
  });

  renderContacts();
  renderRooms();

  if (currentUser && profilesMap[currentUser.id]) {
    currentProfile = profilesMap[currentUser.id];
    displayUsername.textContent = currentProfile.display_name || currentProfile.username;
    displayHandle.textContent = '@' + currentProfile.username;
    setAvatarElement(myAvatar, currentProfile.avatar_url, currentProfile.avatar_emoji, currentProfile.avatar_color);
    coinBalance.textContent = formatCoins(currentProfile.coins, 0);
    mileBalance.textContent = formatCoins(currentProfile.mile_coins, 2);
    updateWalletButton(currentProfile.wallet_address);
  }
}

document.getElementById('open-exchange-btn').onclick = () => {
  if (!currentProfile) return;
  document.getElementById('exchange-available').textContent = formatCoins(currentProfile.mile_coins, 2) + ' MILE Coin';
  exchangeInput.value = '';
  exchangePreview.textContent = 'Вы получите: 0,00 TREB Coin';
  exchangeModal.classList.remove('hidden');
};

document.getElementById('close-exchange-modal').onclick = () => {
  exchangeModal.classList.add('hidden');
};

exchangeInput.oninput = () => {
  const val = parseFloat(exchangeInput.value) || 0;
  const treb = Math.floor((val / 25) * 100) / 100;
  exchangePreview.textContent = 'Вы получите: ' + formatCoins(treb, 2) + ' TREB Coin';
};

document.getElementById('confirm-exchange-btn').onclick = async () => {
  const val = parseFloat(exchangeInput.value);
  if (!val || val < 0.25) {
    alert('Минимум для обмена — 0.25 MILE Coin');
    return;
  }
  const { data: gained, error } = await sb.rpc('exchange_mile_to_treb', { mile_amount: val });
  if (error) {
    alert('Ошибка обмена: ' + error.message);
    return;
  }
  exchangeModal.classList.add('hidden');
  await loadAllProfiles();
  alert('Обмен успешен! Получено ' + formatCoins(gained, 2) + ' TREB Coin');
};

async function syncLatestMessages() {
  if (!currentUser || isSyncing || document.hidden) return;
  isSyncing = true;
  try {
    let query = sb.from('messages').select('*').order('created_at', { ascending: true }).limit(40);
    if (activeRoomId === null) {
      query = query.is('room_id', null);
    } else {
      query = query.eq('room_id', activeRoomId);
    }
    if (lastMessageIso) {
      query = query.gt('created_at', lastMessageIso);
    }
    const { data } = await query;
    (data || []).forEach(appendMessage);
  } finally {
    isSyncing = false;
  }
}

async function initChat() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    chatScreen.classList.add('hidden');
    authScreen.classList.remove('hidden');
    return;
  }

  currentUser = session.user;

  sb.auth.getUser().then(({ error }) => {
    if (error && (error.status === 401 || error.status === 403)) {
      sb.auth.signOut().then(() => location.reload());
    }
  });

  const { data: myProf } = await sb.from('profiles').select('id').eq('id', currentUser.id).maybeSingle();
  if (!myProf) {
    authScreen.classList.add('hidden');
    walletSetupModal.classList.remove('hidden');
    return;
  }

  await Promise.all([loadAllProfiles(), loadMyRooms(), loadMyContacts()]);

  authScreen.classList.add('hidden');
  chatScreen.classList.remove('hidden');
  updateNotifButton();

  await loadMessages();
  await markRoomAsRead(activeRoomId);

  if (!realtimeStarted) {
    realtimeStarted = true;

    sb.channel('realtime-chat')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload) => {
        const msg = payload.new;
        const msgRoom = msg.room_id || null;
        const key = msgRoom || 'global';

        if (msgRoom === activeRoomId) {
          appendMessage(msg);
          if (!document.hidden && msg.user_id !== currentUser.id) {
            await markRoomAsRead(activeRoomId);
          }
        } else if (msg.user_id !== currentUser.id) {
          unreadCounts[key] = (unreadCounts[key] || 0) + 1;
          totalUnread += 1;
          updatePageTitle();
          renderRooms();
        }

        if (msg.user_id !== currentUser.id) {
          if (document.hidden && msgRoom === activeRoomId) {
            totalUnread += 1;
            unreadCounts[key] = (unreadCounts[key] || 0) + 1;
            updatePageTitle();
            renderRooms();
          }
          notifyUser('Trebs Chat • ' + msg.username, msg.content);
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, async () => {
        await loadAllProfiles();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_members' }, async () => {
        await loadMyRooms();
      })
      .subscribe();

    callChannel = sb.channel('trebs-calls', { config: { broadcast: { self: false } } });
    callChannel
      .on('broadcast', { event: 'call-signal' }, (msg) => {
        handleCallSignal(msg.payload);
      })
      .subscribe();

    document.addEventListener('visibilitychange', async () => {
      if (!document.hidden && currentUser) {
        await markRoomAsRead(activeRoomId);
        await syncLatestMessages();
      }
    });

    setInterval(syncLatestMessages, 10000);
    checkSiteUpdate();
    setInterval(checkSiteUpdate, 30000);
  }
}

initChat();