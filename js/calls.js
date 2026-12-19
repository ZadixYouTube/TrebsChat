function formatCallDuration(sec) {
  const safe = Math.max(0, Math.floor(sec || 0));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function setCallAvatars(peer) {
  const peerName = peer?.display_name || peer?.username || 'Собеседник';
  const peerAv = el('call-peer-avatar');
  const myAv = el('call-my-avatar');
  const nameNode = el('call-peer-placeholder-name');
  if (peerAv) renderAvatar(peerAv, peer || {}, peerName);
  if (myAv) renderAvatar(myAv, state.profile || {}, state.profile?.display_name || state.profile?.username || 'Я');
  if (nameNode) nameNode.textContent = peerName;
}

function updateCallPlaceholders(statusOverride) {
  const remotePlaceholder = el('call-remote-placeholder');
  const localPlaceholder = el('call-local-placeholder');
  const remoteVideo = el('remote-video');
  const localVideo = el('local-video');
  const sub = el('call-peer-placeholder-sub');
  const statusEl = el('call-status-text');

  const localHasVideo = state.isScreenSharing || (!state.isCamOff && (state.localStream?.getVideoTracks().some((t) => t.enabled && t.readyState === 'live') || false));
  if (remotePlaceholder) remotePlaceholder.classList.toggle('hidden', state.remoteHasVideo);
  if (remoteVideo) remoteVideo.classList.toggle('hidden', !state.remoteHasVideo);
  if (localPlaceholder) localPlaceholder.classList.toggle('hidden', localHasVideo);
  if (localVideo) localVideo.classList.toggle('hidden', !localHasVideo);

  if (sub) {
    sub.textContent = statusOverride || statusEl?.textContent || 'Аудиозвонок';
  }
}

async function logCallSystemMessage(roomId, text) {
  if (!roomId || !text || !state.user) return;
  await sb.from('messages').insert({
    room_id: roomId,
    user_id: state.user.id,
    username: state.profile?.username || 'User',
    content: text,
    msg_type: 'system',
    is_silent: false
  });
  if (String(state.activeRoomId) === String(roomId)) {
    await loadMessages(state.activeRoomId);
  }
}

async function sendCallSignal(roomId, receiverId, type, payload) {
  const { error } = await sb.from('call_signals').insert({
    room_id: String(roomId),
    sender_id: state.user.id,
    receiver_id: receiverId,
    type,
    payload: payload || {}
  });
  if (error) {
    showToast('Ошибка звонка', error.message);
  }
  return error;
}

function clearCallTimers() {
  if (state.callTimerInterval) {
    clearInterval(state.callTimerInterval);
    state.callTimerInterval = null;
  }
  if (state.callRewardInterval) {
    clearInterval(state.callRewardInterval);
    state.callRewardInterval = null;
  }
  if (state.callPollInterval) {
    clearInterval(state.callPollInterval);
    state.callPollInterval = null;
  }
  if (state.callRingTimeout) {
    clearTimeout(state.callRingTimeout);
    state.callRingTimeout = null;
  }
  if (state.callConnectTimeout) {
    clearTimeout(state.callConnectTimeout);
    state.callConnectTimeout = null;
  }
}

function startCallSignalPoller() {
  if (state.callPollInterval) clearInterval(state.callPollInterval);
  state.callPollInterval = setInterval(async () => {
    if (!state.callRoomId || !state.user) return;
    let query = sb
      .from('call_signals')
      .select('*')
      .eq('receiver_id', state.user.id)
      .eq('room_id', String(state.callRoomId))
      .order('created_at', { ascending: true });
    if (state.callSinceIso) {
      query = query.gte('created_at', state.callSinceIso);
    }
    const { data } = await query;
    if (!data) return;
    for (const sig of data) {
      await handleCallSignal(sig);
    }
  }, 1500);
}

function startConnectTimeout() {
  if (state.callConnectTimeout) clearTimeout(state.callConnectTimeout);
  state.callConnectTimeout = setTimeout(() => {
    if (!state.callWasConnected && state.callRoomId) {
      el('call-status-text').textContent = 'Не удалось подключиться';
      updateCallPlaceholders('Проверьте сеть или попробуйте снова');
      showToast('Звонок', 'Время ожидания соединения истекло');
    }
  }, 25000);
}

function markCallConnected() {
  if (state.callRingTimeout) {
    clearTimeout(state.callRingTimeout);
    state.callRingTimeout = null;
  }
  if (state.callConnectTimeout) {
    clearTimeout(state.callConnectTimeout);
    state.callConnectTimeout = null;
  }
  state.callWasConnected = true;
  el('call-status-text').textContent = 'Разговор';
  updateCallPlaceholders('Аудиозвонок');
  startCallTimers();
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

async function renegotiateCall() {
  if (!state.pc || !state.callRoomId || !state.callPeerId) return;
  const offer = await state.pc.createOffer();
  await state.pc.setLocalDescription(offer);
  await sendCallSignal(state.callRoomId, state.callPeerId, 'offer', {
    type: offer.type,
    sdp: offer.sdp,
    withVideo: true,
    renegotiate: true
  });
}

async function attachVideoTrack(track, streamForPreview) {
  if (!state.pc) return;
  const videoSender = state.pc.getSenders().find((s) => s.track?.kind === 'video');
  if (videoSender) {
    await videoSender.replaceTrack(track);
  } else {
    state.pc.addTrack(track, streamForPreview);
    await renegotiateCall();
  }
  el('local-video').srcObject = streamForPreview;
  if (state.callRoomId && state.callPeerId) {
    await sendCallSignal(state.callRoomId, state.callPeerId, 'video-state', { hasVideo: true });
  }
  updateCallPlaceholders();
}

async function startCall(withVideo) {
  const room = state.rooms.find((r) => r.id === state.activeRoomId);
  const peerId = getOtherMemberId(room);
  if (!peerId) return;
  const peer = state.profilesMap.get(peerId);
  clearCallTimers();
  state.seenSignalIds = new Set();
  state.callSinceIso = new Date(Date.now() - 5000).toISOString();
  state.callRoomId = String(room.id);
  state.callPeerId = peerId;
  state.callWasConnected = false;
  state.callIsIncoming = false;
  state.callIsVideo = !!withVideo;
  state.remoteHasVideo = false;
  state.pendingIceCandidates = [];
  state.isMuted = false;
  state.isCamOff = !withVideo;
  state.isScreenSharing = false;
  el('call-mute-btn').classList.remove('active');
  el('call-cam-btn').classList.toggle('active', !withVideo);
  el('call-screen-btn').classList.remove('active');
  el('call-peer-name').textContent = peer?.display_name || peer?.username || 'Собеседник';
  el('call-status-text').textContent = withVideo ? 'Видеовызов...' : 'Аудиовызов...';
  el('call-accept-btn').classList.add('hidden');
  setCallAvatars(peer);
  updateCallPlaceholders(withVideo ? 'Видеовызов...' : 'Аудиовызов...');
  openModal('call-overlay');

  try {
    state.localStream = await getCallStream(withVideo);
    const actualHasVideo = state.localStream.getVideoTracks().length > 0;
    state.isCamOff = !actualHasVideo;
    state.callIsVideo = actualHasVideo;
    el('call-cam-btn').classList.toggle('active', !actualHasVideo);
    el('local-video').srcObject = state.localStream;
    updateCallPlaceholders(actualHasVideo ? 'Видеовызов...' : 'Аудиовызов...');
    setupPeerConnection();
    state.localStream.getTracks().forEach((t) => state.pc.addTrack(t, state.localStream));
    const offer = await state.pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: actualHasVideo
    });
    await state.pc.setLocalDescription(offer);
    const err = await sendCallSignal(room.id, peerId, 'offer', {
      type: offer.type,
      sdp: offer.sdp,
      withVideo: actualHasVideo,
      renegotiate: false
    });
    if (err) {
      await endCall(false);
      return;
    }
    await logCallSystemMessage(room.id, actualHasVideo ? 'Начат видеозвонок' : 'Начат аудиозвонок');
    startCallSignalPoller();
    state.callRingTimeout = setTimeout(() => {
      if (!state.callWasConnected && state.callRoomId) {
        showToast('Звонок', 'Абонент не отвечает');
        endCall(true, 'missed');
      }
    }, 45000);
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
  state.pc = new RTCPeerConnection({ iceServers: ICE_SERVERS, iceCandidatePoolSize: 4 });
  state.pc.ontrack = (e) => {
    const videoEl = el('remote-video');
    if (e.streams && e.streams[0]) {
      videoEl.srcObject = e.streams[0];
    } else {
      const existing = videoEl.srcObject instanceof MediaStream ? videoEl.srcObject : new MediaStream();
      existing.addTrack(e.track);
      videoEl.srcObject = existing;
    }
    if (e.track.kind === 'video') {
      state.remoteHasVideo = !e.track.muted && e.track.readyState === 'live';
      e.track.onunmute = () => {
        state.remoteHasVideo = true;
        updateCallPlaceholders();
      };
      e.track.onmute = () => {
        state.remoteHasVideo = false;
        updateCallPlaceholders();
      };
      e.track.onended = () => {
        state.remoteHasVideo = false;
        updateCallPlaceholders();
      };
      updateCallPlaceholders();
    }
  };
  state.pc.onicecandidate = (e) => {
    if (e.candidate && state.callRoomId && state.callPeerId) {
      sendCallSignal(
        state.callRoomId,
        state.callPeerId,
        'ice',
        e.candidate.toJSON ? e.candidate.toJSON() : e.candidate
      );
    }
  };
  const syncConnState = () => {
    const pcState = state.pc?.connectionState;
    const iceState = state.pc?.iceConnectionState;
    if (pcState === 'connected' || iceState === 'connected' || iceState === 'completed') {
      markCallConnected();
    } else if (pcState === 'connecting' || iceState === 'checking') {
      if (!state.callWasConnected) {
        el('call-status-text').textContent = 'Соединение...';
        updateCallPlaceholders('Соединение...');
      }
    } else if (pcState === 'failed' || iceState === 'failed') {
      el('call-status-text').textContent = 'Ошибка соединения';
      updateCallPlaceholders('Не удалось подключиться');
      showToast('Звонок', 'Не удалось установить соединение');
    } else if (pcState === 'disconnected' || iceState === 'disconnected') {
      el('call-status-text').textContent = 'Переподключение...';
      updateCallPlaceholders('Переподключение...');
    }
  };
  state.pc.onconnectionstatechange = syncConnState;
  state.pc.oniceconnectionstatechange = syncConnState;
}

function startCallTimers() {
  if (state.callTimerInterval) return;
  state.callStartTime = Date.now();
  let earned = 0;
  state.callTimerInterval = setInterval(() => {
    const sec = Math.floor((Date.now() - state.callStartTime) / 1000);
    el('call-timer').textContent = formatCallDuration(sec);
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
  if (sig.id) {
    if (state.seenSignalIds.has(sig.id)) return;
    state.seenSignalIds.add(sig.id);
  }

  try {
    if (sig.type === 'offer') {
      if (sig.payload?.renegotiate && state.pc && String(sig.room_id) === String(state.callRoomId)) {
        await state.pc.setRemoteDescription(new RTCSessionDescription({
          type: sig.payload.type,
          sdp: sig.payload.sdp
        }));
        await flushPendingIceCandidates();
        const answer = await state.pc.createAnswer();
        await state.pc.setLocalDescription(answer);
        await sendCallSignal(state.callRoomId, state.callPeerId, 'answer', {
          type: answer.type,
          sdp: answer.sdp,
          renegotiate: true
        });
        return;
      }

      if (state.callRoomId && String(sig.room_id) !== String(state.callRoomId)) return;
      clearCallTimers();
      state.pendingOffer = sig;
      state.pendingIceCandidates = [];
      state.callRoomId = String(sig.room_id);
      state.callPeerId = sig.sender_id;
      state.callSinceIso = new Date(Date.now() - 5000).toISOString();
      state.callWasConnected = false;
      state.callIsIncoming = true;
      state.callIsVideo = !!sig.payload?.withVideo;
      state.remoteHasVideo = false;
      const peer = state.profilesMap.get(sig.sender_id);
      const name = peer?.display_name || peer?.username || 'Входящий звонок';
      el('call-peer-name').textContent = name;
      const statusText = sig.payload?.withVideo ? 'Входящий видеозвонок...' : 'Входящий аудиозвонок...';
      el('call-status-text').textContent = statusText;
      el('call-accept-btn').classList.remove('hidden');
      setCallAvatars(peer);
      updateCallPlaceholders(statusText);
      openModal('call-overlay');
      startCallSignalPoller();
      showToast('Входящий звонок', name);
    } else if (sig.type === 'answer' && state.pc && String(sig.room_id) === String(state.callRoomId)) {
      if (state.callRingTimeout) {
        clearTimeout(state.callRingTimeout);
        state.callRingTimeout = null;
      }
      el('call-status-text').textContent = 'Соединение...';
      updateCallPlaceholders('Соединение...');
      await state.pc.setRemoteDescription(new RTCSessionDescription({ type: sig.payload.type, sdp: sig.payload.sdp }));
      await flushPendingIceCandidates();
      startConnectTimeout();
    } else if (sig.type === 'ice') {
      if (state.callRoomId && String(sig.room_id) !== String(state.callRoomId)) return;
      if (state.pc && state.pc.remoteDescription) {
        await state.pc.addIceCandidate(new RTCIceCandidate(sig.payload));
      } else {
        state.pendingIceCandidates.push(sig.payload);
      }
    } else if (sig.type === 'video-state' && String(sig.room_id) === String(state.callRoomId)) {
      state.remoteHasVideo = !!sig.payload?.hasVideo;
      updateCallPlaceholders();
    } else if (sig.type === 'hangup' && String(sig.room_id) === String(state.callRoomId)) {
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
  updateCallPlaceholders('Соединение...');

  try {
    state.localStream = await getCallStream(withVideo);
    const actualHasVideo = state.localStream.getVideoTracks().length > 0;
    el('local-video').srcObject = state.localStream;
    state.isMuted = false;
    state.isCamOff = !actualHasVideo;
    state.callIsVideo = actualHasVideo;
    state.isScreenSharing = false;
    el('call-mute-btn').classList.remove('active');
    el('call-cam-btn').classList.toggle('active', !actualHasVideo);
    el('call-screen-btn').classList.remove('active');
    updateCallPlaceholders('Соединение...');

    setupPeerConnection();
    state.localStream.getTracks().forEach((t) => state.pc.addTrack(t, state.localStream));
    await state.pc.setRemoteDescription(new RTCSessionDescription({
      type: offerSig.payload.type,
      sdp: offerSig.payload.sdp
    }));
    await flushPendingIceCandidates();

    const answer = await state.pc.createAnswer();
    await state.pc.setLocalDescription(answer);
    await sendCallSignal(state.callRoomId, state.callPeerId, 'answer', {
      type: answer.type,
      sdp: answer.sdp
    });
    state.pendingOffer = null;
    startConnectTimeout();
  } catch (err) {
    showToast('Не удалось принять звонок', err.message || 'Проверьте доступ к микрофону и камере');
    await endCall(true, 'declined');
  }
}

async function endCall(notifyPeer, reason) {
  const roomId = state.callRoomId;
  const peerId = state.callPeerId;
  const wasConnected = state.callWasConnected;
  const wasIncoming = state.callIsIncoming;
  const startedAt = state.callStartTime;
  const durationSec = startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0;

  if (notifyPeer && roomId && peerId) {
    await sendCallSignal(roomId, peerId, 'hangup', {});
    let logText = 'Звонок завершён';
    if (wasConnected) {
      logText = `Звонок завершён • ${formatCallDuration(durationSec)}`;
    } else if (reason === 'declined' || wasIncoming) {
      logText = 'Звонок отклонён';
    } else {
      logText = 'Пропущенный звонок';
    }
    await logCallSystemMessage(roomId, logText);
  }

  clearCallTimers();
  if (state.localStream) {
    state.localStream.getTracks().forEach((t) => t.stop());
  }
  if (state.screenStream) {
    state.screenStream.getTracks().forEach((t) => t.stop());
  }
  if (state.pc) {
    state.pc.close();
  }
  state.pc = null;
  state.localStream = null;
  state.screenStream = null;
  state.isScreenSharing = false;
  state.isCamOff = true;
  state.isMuted = false;
  state.remoteHasVideo = false;
  state.callWasConnected = false;
  state.callIsIncoming = false;
  state.callIsVideo = false;
  state.callStartTime = null;
  state.callSinceIso = null;
  state.pendingOffer = null;
  state.pendingIceCandidates = [];
  state.seenSignalIds = new Set();
  state.callRoomId = null;
  state.callPeerId = null;
  el('remote-video').srcObject = null;
  el('local-video').srcObject = null;
  el('call-timer').textContent = '00:00';
  el('call-status-text').textContent = 'Соединение...';
  el('call-mile-earned').textContent = '+0.00 MILE Coin';
  el('call-screen-btn').classList.remove('active');
  updateCallPlaceholders('Аудиозвонок');
  closeModal('call-overlay');
}