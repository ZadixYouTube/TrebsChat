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
      appendPremiumBadge(name, p);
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
    if (!r.is_channel && !r.is_group) appendPremiumBadge(name, disp.avatarData);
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
  if (!room.is_channel && !room.is_group) appendPremiumBadge(el('chat-title'), disp.avatarData);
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
      const availableReacts = isUserPremium(state.profile) ? CHANNEL_REACTIONS.concat(PREMIUM_REACTIONS) : CHANNEL_REACTIONS;
      availableReacts.forEach((emoji) => {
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
  const isPrem = isUserPremium(state.profile);
  const limitBytes = isPrem ? PREMIUM_MAX_UPLOAD_BYTES : MAX_UPLOAD_BYTES;
  if (file.size > limitBytes) {
    showToast('Ошибка', `Файл превышает лимит ${isPrem ? '100' : '50'} МБ`);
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