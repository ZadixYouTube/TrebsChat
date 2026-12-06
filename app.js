const SUPABASE_URL = 'https://tbkqkozxghopwsajtbeg.supabase.co';
const SUPABASE_KEY = 'sb_publishable_azLi6g1BLT7qtHbo00-5NA_h0GxBFjK';

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const authScreen = document.getElementById('auth-screen');
const chatScreen = document.getElementById('chat-screen');
const authError = document.getElementById('auth-error');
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

const profileModal = document.getElementById('profile-modal');
const previewAvatar = document.getElementById('preview-avatar');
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
let activeRoomId = null;
let selectedEmoji = '😎';
let selectedColor = '#8b5cf6';
let viewedProfile = null;
let searchFilter = '';
let pendingMfaFactorId = null;
let activeMfaFactorId = null;
let pendingWalletAddress = null;

// Непрочитанные, уведомления и автообновление
let unreadCounts = {};
let totalUnread = 0;
let currentMessages = [];
let realtimeStarted = false;
let initialHtmlSignature = null;

// Звонки WebRTC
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

function boostOpusSdp(sdp) {
  return sdp.replace(
    /a=fmtp:111 (.*)/g,
    'a=fmtp:111 $1;maxaveragebitrate=96000;useinbandfec=1'
  );
}

// Звук и уведомления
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
    enableNotifBtn.innerHTML = '🔔 <span>Уведомления: ВКЛ</span>';
  }
}

enableNotifBtn.onclick = async () => {
  if (!('Notification' in window)) {
    alert('Твой браузер не поддерживает уведомления.');
    return;
  }
  const perm = await Notification.requestPermission();
  updateNotifButton();
  if (perm === 'granted') {
    playBeep(880, 150);
  }
};

async function checkSiteUpdate() {
  try {
    const res = await fetch(window.location.pathname + '?check=' + Date.now(), { cache: 'no-store' });
    const text = await res.text();
    if (!initialHtmlSignature) {
      initialHtmlSignature = text.length;
    } else if (text.length !== initialHtmlSignature && !peerConnection) {
      location.reload();
    }
  } catch (e) {}
}

// Навигация VK
document.getElementById('nav-chats-btn').onclick = () => {
  document.getElementById('nav-chats-btn').classList.add('active');
  document.getElementById('nav-members-btn').classList.remove('active');
  document.getElementById('rooms-tab').classList.remove('hidden');
  document.getElementById('members-tab').classList.add('hidden');
  sidebar.classList.add('open');
};

document.getElementById('nav-members-btn').onclick = () => {
  document.getElementById('nav-members-btn').classList.add('active');
  document.getElementById('nav-chats-btn').classList.remove('active');
  document.getElementById('members-tab').classList.remove('hidden');
  document.getElementById('rooms-tab').classList.add('hidden');
  sidebar.classList.add('open');
};

document.getElementById('chat-search').oninput = (e) => {
  searchFilter = e.target.value.trim().toLowerCase();
  renderRooms();
  renderContacts();
};

// Добавление контакта по @нику
async function addContactByHandle(rawHandle) {
  const clean = rawHandle.trim().replace(/^@+/, '');
  if (!clean) {
    alert('Введи ник пользователя, например @Aigerok');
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
  const { data } = await sb
    .from('contacts')
    .select('contact_id')
    .eq('user_id', currentUser.id);

  myContactIds = (data || []).map((c) => c.contact_id);
  renderContacts();
}

// Вход по почте и паролю
document.getElementById('login-btn').onclick = async () => {
  authError.textContent = '';
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;

  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    authError.textContent = error.message;
    return;
  }
  await checkMfaAndEnter();
};

// Регистрация по почте (стартовый баланс 0)
document.getElementById('signup-btn').onclick = async () => {
  authError.textContent = '';
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const username = document.getElementById('username').value.trim();

  if (!username) {
    authError.textContent = 'Придумай ник для регистрации';
    return;
  }

  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) {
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
      authError.textContent = profileError.message;
      return;
    }
    await initChat();
  }
};

// Вход и регистрация через криптокошелёк (Web3)
document.getElementById('web3-auth-btn').onclick = async () => {
  authError.textContent = '';
  if (!window.ethereum) {
    authError.textContent = 'Установи расширение MetaMask или открой сайт в браузере кошелька.';
    return;
  }

  const { data, error } = await sb.auth.signInWithWeb3({
    chain: 'ethereum',
    statement: 'Вход и регистрация в Trebs Chat'
  });

  if (error) {
    authError.textContent = error.message;
    return;
  }

  if (data && data.user) {
    const accounts = await window.ethereum.request({ method: 'eth_accounts' });
    pendingWalletAddress = accounts[0] || null;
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

// Выход
document.getElementById('logout-btn').onclick = async () => {
  await sb.auth.signOut();
  location.reload();
};

// Мобильное меню и панели
document.getElementById('menu-btn').onclick = () => sidebar.classList.add('open');
document.getElementById('close-sidebar-btn').onclick = () => sidebar.classList.remove('open');

document.getElementById('toggle-transfer-btn').onclick = () => {
  document.getElementById('transfer-bar').classList.toggle('hidden');
};

// Звонки
document.getElementById('audio-call-btn').onclick = () => startCall(false);
document.getElementById('video-call-btn').onclick = () => startCall(true);

function getActiveDmPeer() {
  if (!activeRoomId) return null;
  const room = myRooms.find((r) => r.id === activeRoomId);
  if (!room || room.is_group) return null;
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

    await loadMicDevices();
    isMicOn = true;
    isCamOn = withVideo;
    localVideo.srcObject = localStream;
    localVideo.classList.toggle('hidden', !withVideo);
    updateCallButtons();
  } catch (err) {
    alert('Не удалось получить доступ к микрофону/камере: ' + err.message);
    localStream = null;
  }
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
  document.getElementById('call-peer-name').textContent = peer.display_name || peer.username;
  document.getElementById('call-status').textContent = statusText;
  const av = document.getElementById('call-peer-avatar');
  av.textContent = peer.avatar_emoji || '😎';
  av.style.background = peer.avatar_color || '#8b5cf6';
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
  document.getElementById('call-status').textContent = 'В разговоре (+0,05 MILE/мин)';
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
        callEarnedMiles += 0.05;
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
  callPeerId = null;
  callRoomId = null;
  callStartTime = 0;
  pendingOffer = null;
  pendingCandidates = [];
  remoteVideo.srcObject = null;
  localVideo.srcObject = null;
  callModal.classList.add('hidden');
  incomingCallModal.classList.add('hidden');
}

async function handleCallSignal(payload) {
  if (!currentUser || payload.to !== currentUser.id) return;

  if (payload.kind === 'offer') {
    pendingOffer = payload;
    const caller = profilesMap[payload.from] || { username: 'Участник', avatar_emoji: '😎', avatar_color: '#8b5cf6' };
    const av = document.getElementById('incoming-avatar');
    av.textContent = caller.avatar_emoji || '😎';
    av.style.background = caller.avatar_color || '#8b5cf6';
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

// Кошелёк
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
    walletBtn.textContent = '🦊 Кошелёк';
  }
}

// Профиль, отображение @юзера, смена почты и 2FA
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

async function openMyProfileModal() {
  if (!currentProfile) return;
  editDisplayName.value = currentProfile.display_name || currentProfile.username;
  editBio.value = currentProfile.bio || '';
  selectedEmoji = currentProfile.avatar_emoji || '😎';
  selectedColor = currentProfile.avatar_color || '#8b5cf6';
  document.getElementById('profile-handle-badge').textContent = '@' + currentProfile.username + ' 📋';
  document.getElementById('current-email-label').textContent = currentUser.email || 'нет (кошелёк)';
  document.getElementById('new-email-input').value = '';
  updatePreviewAvatar();
  await refreshMfaStatus();
  profileModal.classList.remove('hidden');
}

document.getElementById('profile-handle-badge').onclick = () => {
  if (!currentProfile) return;
  const handle = '@' + currentProfile.username;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(handle);
    alert('Скопировано: ' + handle);
  }
};

document.getElementById('open-my-profile').onclick = openMyProfileModal;
document.getElementById('open-my-profile-2').onclick = openMyProfileModal;
document.getElementById('close-profile-modal').onclick = () => profileModal.classList.add('hidden');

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

document.querySelectorAll('.emoji-opt').forEach((btn) => {
  btn.onclick = () => {
    selectedEmoji = btn.textContent;
    updatePreviewAvatar();
  };
});

document.querySelectorAll('.color-opt').forEach((btn) => {
  btn.onclick = () => {
    selectedColor = btn.getAttribute('data-color');
    updatePreviewAvatar();
  };
});

function updatePreviewAvatar() {
  previewAvatar.textContent = selectedEmoji;
  previewAvatar.style.background = selectedColor;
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
      avatar_color: selectedColor
    })
    .eq('id', currentUser.id);

  if (error) {
    alert('Ошибка сохранения: ' + error.message);
    return;
  }

  profileModal.classList.add('hidden');
  await loadAllProfiles();
};

// Просмотр чужого профиля + добавление/удаление контакта
function updateViewContactBtn() {
  if (!viewedProfile) return;
  const btn = document.getElementById('view-contact-btn');
  const inContacts = myContactIds.includes(viewedProfile.id);
  btn.textContent = inContacts ? '✕ Удалить из контактов' : '➕ Добавить в контакты';
}

function openUserProfile(profile) {
  if (!profile) return;
  viewedProfile = profile;
  const viewAvatar = document.getElementById('view-avatar');
  viewAvatar.textContent = profile.avatar_emoji || '😎';
  viewAvatar.style.background = profile.avatar_color || '#8b5cf6';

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

// Личные чаты, группы и отметка прочтения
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
  const { data: memberships } = await sb
    .from('room_members')
    .select('room_id')
    .eq('user_id', currentUser.id);

  if (!memberships || memberships.length === 0) {
    myRooms = [];
    renderRooms();
    return;
  }

  const roomIds = memberships.map((m) => m.room_id);
  const [roomsRes, membersRes] = await Promise.all([
    sb.from('rooms').select('*').in('id', roomIds),
    sb.from('room_members').select('*').in('room_id', roomIds)
  ]);

  myRooms = (roomsRes.data || []).map((r) => {
    const rm = (membersRes.data || []).filter((m) => m.room_id === r.id);
    const readMap = {};
    rm.forEach((m) => { readMap[m.user_id] = m.last_read_at; });
    return {
      id: r.id,
      name: r.name,
      is_group: r.is_group,
      members: rm.map((m) => m.user_id),
      readMap: readMap
    };
  });

  renderRooms();
  refreshReadTicks();
}

function getRoomDisplay(room) {
  if (!room) {
    return { title: 'Общий чат', sub: 'Общий канал', emoji: '🌐', color: '#4c1d95' };
  }
  if (room.is_group) {
    return {
      title: room.name || 'Группа',
      sub: 'Группа • ' + room.members.length + ' уч.',
      emoji: '👥',
      color: '#6d28d9'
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
    color: (other && other.avatar_color) ? other.avatar_color : '#8b5cf6'
  };
}

function renderRooms() {
  roomsList.innerHTML = '';

  const allItems = [null].concat(myRooms);
  allItems.forEach((room) => {
    const info = getRoomDisplay(room);
    if (searchFilter && info.title.toLowerCase().indexOf(searchFilter) === -1) return;

    const rId = room ? room.id : null;
    const key = rId || 'global';
    const item = document.createElement('div');
    item.className = 'nav-item' + (activeRoomId === rId ? ' active' : '');
    item.onclick = () => selectRoom(rId);

    const av = document.createElement('div');
    av.className = 'avatar tiny';
    av.textContent = info.emoji;
    av.style.background = info.color;

    const meta = document.createElement('div');
    meta.className = 'my-profile-meta';

    const title = document.createElement('div');
    title.className = 'member-name';
    title.textContent = info.title;

    const sub = document.createElement('div');
    sub.className = 'member-bio';
    sub.textContent = info.sub;

    meta.appendChild(title);
    meta.appendChild(sub);
    item.appendChild(av);
    item.appendChild(meta);

    if (unreadCounts[key] && unreadCounts[key] > 0) {
      const badge = document.createElement('span');
      badge.className = 'unread-badge';
      badge.textContent = unreadCounts[key];
      item.appendChild(badge);
    }

    roomsList.appendChild(item);
  });
}

async function selectRoom(roomId) {
  activeRoomId = roomId;
  sidebar.classList.remove('open');

  const room = myRooms.find((r) => r.id === roomId) || null;
  const info = getRoomDisplay(room);
  chatTitle.textContent = info.emoji + ' ' + info.title;
  headerStatus.textContent = info.sub;

  await markRoomAsRead(roomId);
  renderRooms();
  await loadMessages();
}

async function openDirectMessage(otherProfile) {
  const existing = myRooms.find(
    (r) => !r.is_group && r.members.length === 2 && r.members.includes(otherProfile.id)
  );
  if (existing) {
    await selectRoom(existing.id);
    return;
  }

  const { data: room, error } = await sb
    .from('rooms')
    .insert({ is_group: false, created_by: currentUser.id })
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

// Создание группы (выбор из контактов)
document.getElementById('open-group-modal-btn').onclick = () => {
  const picker = document.getElementById('group-members-picker');
  picker.innerHTML = '';
  document.getElementById('group-name-input').value = '';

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
    alert('Введи название группы');
    return;
  }

  const checked = Array.from(document.querySelectorAll('#group-members-picker input:checked')).map((c) => c.value);
  const { data: room, error } = await sb
    .from('rooms')
    .insert({ name: name, is_group: true, created_by: currentUser.id })
    .select()
    .single();

  if (error) {
    alert('Ошибка создания группы: ' + error.message);
    return;
  }

  const rows = [{ room_id: room.id, user_id: currentUser.id }];
  checked.forEach((uid) => rows.push({ room_id: room.id, user_id: uid }));

  await sb.from('room_members').insert(rows);

  groupModal.classList.add('hidden');
  await loadMyRooms();
  await selectRoom(room.id);
};

// Перевод монет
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

// Отправка сообщения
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

  if (msg.msg_type === 'system') {
    const sys = document.createElement('div');
    sys.className = 'msg-system';
    sys.textContent = msg.content + ' • ' + formatTime(msg.created_at);
    messagesBox.appendChild(sys);
    messagesBox.scrollTop = messagesBox.scrollHeight;
    return;
  }

  const authorProfile = profilesMap[msg.user_id];
  const row = document.createElement('div');
  row.className = 'msg-row' + (msg.user_id === currentUser.id ? ' mine' : '');

  const av = document.createElement('div');
  av.className = 'avatar tiny';
  av.textContent = (authorProfile && authorProfile.avatar_emoji) ? authorProfile.avatar_emoji : '😎';
  av.style.background = (authorProfile && authorProfile.avatar_color) ? authorProfile.avatar_color : '#334155';
  av.onclick = () => openUserProfile(authorProfile);

  const bubble = document.createElement('div');
  bubble.className = 'msg' + (msg.msg_type === 'call' ? ' call-msg' : '');

  const top = document.createElement('div');
  top.className = 'msg-top';

  const author = document.createElement('span');
  author.className = 'author';
  author.textContent = (authorProfile && authorProfile.display_name) ? authorProfile.display_name : msg.username;
  author.onclick = () => openUserProfile(authorProfile);

  const time = document.createElement('span');
  time.className = 'time';
  time.textContent = formatTime(msg.created_at);

  top.appendChild(author);
  top.appendChild(time);

  if (msg.user_id === currentUser.id && activeRoomId !== null) {
    const ticks = document.createElement('span');
    const read = isMessageRead(msg);
    ticks.className = 'read-ticks' + (read ? ' read' : '');
    ticks.setAttribute('data-msg-id', msg.id);
    ticks.textContent = read ? '✓✓' : '✓';
    top.appendChild(ticks);
  }

  const text = document.createElement('div');
  text.textContent = msg.content;

  bubble.appendChild(top);
  bubble.appendChild(text);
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

    const item = document.createElement('div');
    item.className = 'member-item';
    item.onclick = () => openUserProfile(p);

    const av = document.createElement('div');
    av.className = 'avatar tiny';
    av.textContent = p.avatar_emoji || '😎';
    av.style.background = p.avatar_color || '#8b5cf6';

    const info = document.createElement('div');
    const name = document.createElement('div');
    name.className = 'member-name';
    name.textContent = p.display_name || p.username;

    const bio = document.createElement('div');
    bio.className = 'member-bio';
    bio.textContent = p.bio || '@' + p.username;

    info.appendChild(name);
    info.appendChild(bio);
    item.appendChild(av);
    item.appendChild(info);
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
    myAvatar.textContent = currentProfile.avatar_emoji || '😎';
    myAvatar.style.background = currentProfile.avatar_color || '#8b5cf6';
    coinBalance.textContent = formatCoins(currentProfile.coins, 0);
    mileBalance.textContent = formatCoins(currentProfile.mile_coins, 2);
    updateWalletButton(currentProfile.wallet_address);
  }
}

// Обменник MILE Coin -> TREB Coin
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

async function syncAllData() {
  if (!currentUser) return;
  await Promise.all([loadAllProfiles(), loadMyRooms(), loadMyContacts()]);
  let query = sb.from('messages').select('*').order('created_at', { ascending: true }).limit(80);
  if (activeRoomId === null) {
    query = query.is('room_id', null);
  } else {
    query = query.eq('room_id', activeRoomId);
  }
  const { data } = await query;
  (data || []).forEach(appendMessage);
}

async function initChat() {
  const { data: { user }, error: userError } = await sb.auth.getUser();
  if (userError || !user) {
    await sb.auth.signOut();
    return;
  }

  currentUser = user;

  const { data: myProf } = await sb.from('profiles').select('id').eq('id', currentUser.id).maybeSingle();
  if (!myProf) {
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
        await syncAllData();
      }
    });

    setInterval(syncAllData, 8000);
    checkSiteUpdate();
    setInterval(checkSiteUpdate, 60000);
  }
}

initChat();