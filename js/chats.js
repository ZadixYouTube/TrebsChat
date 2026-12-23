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
  const myLastReadMap = new Map();
  (memberships || []).forEach((m) => myLastReadMap.set(m.room_id, m.last_read_at));
  const { data: allRooms } = await sb.from('rooms').select('*');
  state.allRooms = allRooms || [];
  const visible = (allRooms || []).filter(
    (r) => myRoomIds.includes(r.id) || isSystemChannel(r)
  );
  const visibleIds = visible.map((r) => r.id);
  let allMembers = [];
  const lastMsgMap = new Map();
  const unreadMap = new Map();
  if (visibleIds.length > 0) {
    const { data: mems } = await sb
      .from('room_members')
      .select('room_id, user_id, last_read_at, role')
      .in('room_id', visibleIds);
    allMembers = mems || [];
    const { data: lastMsgs } = await sb
      .from('messages')
      .select('room_id, user_id, created_at')
      .in('room_id', visibleIds)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });
    (lastMsgs || []).forEach((m) => {
      if (!lastMsgMap.has(m.room_id)) lastMsgMap.set(m.room_id, m.created_at);
      if (m.room_id !== state.activeRoomId && m.user_id !== state.user.id) {
        const lastRead = myLastReadMap.get(m.room_id);
        if (!lastRead || new Date(m.created_at).getTime() > new Date(lastRead).getTime()) {
          unreadMap.set(m.room_id, (unreadMap.get(m.room_id) || 0) + 1);
        }
      }
    });
  }
  state.rooms = visible.map((r) => ({
    ...r,
    members: allMembers.filter((m) => m.room_id === r.id),
    last_message_at: lastMsgMap.get(r.id) || r.created_at || null,
    unread_count: unreadMap.get(r.id) || 0
  }));
  state.rooms.sort((a, b) => new Date(b.last_message_at || 0).getTime() - new Date(a.last_message_at || 0).getTime());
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

  const myIds = new Set(state.rooms.map((r) => r.id));
  const filtered = state.rooms.filter((r) => {
    if (state.activeFilter === 'dm' && (r.is_group || r.is_channel)) return false;
    if (state.activeFilter === 'group' && (!r.is_group || r.is_channel)) return false;
    if (state.activeFilter === 'channel' && !r.is_channel) return false;
    if (!q) return true;
    const disp = getRoomDisplay(r);
    return disp.title.toLowerCase().includes(q) || disp.subtitle.toLowerCase().includes(q);
  }).sort((a, b) => new Date(b.last_message_at || b.created_at || 0).getTime() - new Date(a.last_message_at || a.created_at || 0).getTime());

  const discoverable = q && (state.activeFilter === 'all' || state.activeFilter === 'channel')
    ? (state.allRooms || []).filter((r) => {
      if (!r.is_channel || !r.is_public || myIds.has(r.id) || isSystemChannel(r)) return false;
      const t = (r.name || '').toLowerCase();
      const u = (r.channel_username || '').replace(/^@/, '').toLowerCase();
      return t.includes(q) || u.includes(q.replace(/^@/, ''));
    })
    : [];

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
    if (isSystemChannel(r)) {
      const vBadge = document.createElement('span');
      vBadge.className = 'system-verified-badge';
      vBadge.title = 'Официальный системный чат';
      vBadge.textContent = '✓';
      name.appendChild(vBadge);
    } else if (!r.is_channel && !r.is_group) {
      appendPremiumBadge(name, disp.avatarData);
    }
    top.appendChild(name);
    const unreadCount = r.unread_count || 0;
    if (unreadCount > 0) {
      const badge = document.createElement('span');
      badge.className = 'unread-badge';
      badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
      top.appendChild(badge);
    }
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

  if (discoverable.length > 0) {
    const hdr = document.createElement('div');
    hdr.className = 'channel-search-section muted';
    hdr.textContent = 'Найденные публичные каналы';
    list.appendChild(hdr);
    discoverable.forEach((r) => {
      const row = document.createElement('div');
      row.className = 'chat-item';
      const av = document.createElement('div');
      av.className = 'avatar';
      renderAvatar(av, r, r.name);
      const meta = document.createElement('div');
      meta.className = 'chat-item-meta';
      const name = document.createElement('div');
      name.className = 'chat-item-name';
      name.textContent = r.name || 'Канал';
      const sub = document.createElement('div');
      sub.className = 'chat-item-sub';
      sub.textContent = r.channel_username ? '@' + r.channel_username.replace(/^@/, '') : 'Публичный канал';
      meta.appendChild(name);
      meta.appendChild(sub);
      const joinBtn = document.createElement('button');
      joinBtn.type = 'button';
      joinBtn.className = 'primary-btn small';
      joinBtn.textContent = 'Подписаться';
      joinBtn.onclick = async (e) => {
        e.stopPropagation();
        await toggleChannelSubscribe(r.id);
        await selectRoom(r.id);
      };
      row.appendChild(av);
      row.appendChild(meta);
      row.appendChild(joinBtn);
      list.appendChild(row);
    });
  }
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
  openMobileChat();
  el('empty-state').classList.add('hidden');
  el('active-chat').classList.remove('hidden');
  const room = state.rooms.find((r) => r.id === roomId) || state.allRooms.find((r) => r.id === roomId);
  if (room) {
    room.unread_count = 0;
    updateActiveHeader(room);
  }
  renderChatList();
  await markRoomRead(roomId);
  await loadMessages(roomId);
}

function updateActiveHeader(room) {
  const disp = getRoomDisplay(room);
  renderAvatar(el('chat-avatar'), disp.avatarData, disp.title);
  el('chat-title').textContent = disp.title;
  if (isSystemChannel(room)) {
    const vBadge = document.createElement('span');
    vBadge.className = 'system-verified-badge';
    vBadge.title = 'Официальный системный чат';
    vBadge.textContent = '✓';
    el('chat-title').appendChild(vBadge);
  } else if (!room.is_channel && !room.is_group) {
    appendPremiumBadge(el('chat-title'), disp.avatarData);
  }
  el('chat-subtitle').textContent = disp.subtitle;

  const isCh = !!room.is_channel;
  const isGrp = !!room.is_group;
  const isDm = !room.is_group && !room.is_channel;
  const admin = isChannelAdmin(room);

  el('channel-settings-btn').classList.toggle('hidden', !(isCh && admin));
  el('channel-profile-btn').classList.toggle('hidden', !isCh);
  if (el('group-settings-btn')) el('group-settings-btn').classList.toggle('hidden', !isGrp);
  el('add-contact-btn').classList.toggle('hidden', !isDm);
  el('call-btn').classList.toggle('hidden', !isDm);
  el('video-call-btn').classList.toggle('hidden', !isDm);
  el('delete-chat-btn').classList.toggle('hidden', isSystemChannel(room));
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
    el('channel-sub-toggle-bar').classList.toggle('hidden', isSystemChannel(room));
    el('channel-sub-toggle-bar').textContent = isMember ? 'Отписаться' : 'Подписаться';
  }
}

async function markRoomRead(roomId) {
  const now = new Date().toISOString();
  const room = state.rooms.find((r) => r.id === roomId);
  if (room) {
    room.unread_count = 0;
    const me = (room.members || []).find((m) => m.user_id === state.user.id);
    if (me) me.last_read_at = now;
  }
  await sb
    .from('room_members')
    .update({ last_read_at: now })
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
  if (!msg || (msg.deleted_at && !isUserPremium(state.profile))) {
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

  const viewerIsPrem = isUserPremium(state.profile);
  const sysRoom = isSystemChannel(room);
  state.messages.forEach((m) => {
    if (m.deleted_at && !viewerIsPrem) return;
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

    const mine = sysRoom ? false : (m.user_id === state.user.id);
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
    bubble.className = 'msg-bubble' + (mine ? ' mine' : '') + (m.deleted_at ? ' is-deleted' : '');

    if (m.deleted_at && viewerIsPrem) {
      const delTag = document.createElement('div');
      delTag.className = 'deleted-badge';
      delTag.textContent = 'Удалено';
      bubble.appendChild(delTag);
    }
    if (sysRoom) {
      const author = document.createElement('div');
      author.className = 'msg-author system-author';
      author.textContent = 'Trebs Chat ✓';
      bubble.appendChild(author);
    } else if (!mine && (room.is_group || (isCh && room.sign_messages))) {
      const author = document.createElement('div');
      author.className = 'msg-author';
      author.textContent = sender?.display_name || m.username || 'Пользователь';
      bubble.appendChild(author);
    }

    const mediaUrl = safeUrl(m.media_url);
    if (m.msg_type === 'image' && mediaUrl) {
      const img = document.createElement('img');
      img.className = 'msg-media';
      img.src = mediaUrl;
      img.onclick = () => openLightbox('image', mediaUrl);
      bubble.appendChild(img);
    } else if (m.msg_type === 'video' && mediaUrl) {
      const vid = document.createElement('video');
      vid.className = 'msg-media';
      vid.src = mediaUrl;
      vid.controls = true;
      bubble.appendChild(vid);
    } else if (m.msg_type === 'video_note' && mediaUrl) {
      const vid = document.createElement('video');
      vid.className = 'msg-video-note';
      vid.src = mediaUrl;
      vid.loop = true;
      vid.muted = true;
      vid.autoplay = true;
      vid.playsInline = true;
      vid.onclick = () => openLightbox('video', mediaUrl);
      bubble.appendChild(vid);
    } else if (m.msg_type === 'audio' && mediaUrl) {
      const aud = document.createElement('audio');
      aud.className = 'msg-audio';
      aud.src = mediaUrl;
      aud.controls = true;
      bubble.appendChild(aud);
    } else if (m.msg_type === 'file' && mediaUrl) {
      const link = document.createElement('a');
      link.className = 'msg-file-link';
      link.href = mediaUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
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
    const isOwnReal = m.user_id === state.user.id;
    const canPin = !m.deleted_at && (!isCh || admin);
    const canDelete = isOwnReal || (isCh && admin);
    if (canPin) {
      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'msg-action-btn';
      pinBtn.title = 'Закрепить';
      pinBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>';
      pinBtn.onclick = () => pinMessage(m.id);
      actions.appendChild(pinBtn);
    }
    if (canDelete && !m.deleted_at) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'msg-action-btn';
      delBtn.title = 'Удалить';
      delBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>';
      delBtn.onclick = () => deleteMessage(m.id, false);
      actions.appendChild(delBtn);
    }
    if (canDelete && viewerIsPrem) {
      const hardBtn = document.createElement('button');
      hardBtn.type = 'button';
      hardBtn.className = 'msg-action-btn danger';
      hardBtn.title = 'Удалить навсегда (даже у Premium)';
      hardBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><line x1="10" y1="11" x2="14" y2="15"/><line x1="14" y1="11" x2="10" y2="15"/></svg>';
      hardBtn.onclick = () => deleteMessage(m.id, true);
      actions.appendChild(hardBtn);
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
  const now = Date.now();
  if (now - (state.lastSentAt || 0) < 450) return;
  const room = state.rooms.find((r) => r.id === state.activeRoomId);
  if (room?.is_channel && !isChannelAdmin(room)) return;

  state.lastSentAt = now;
  input.value = '';
  autoResizeMsgInput();
  const sys = isSystemChannel(room);
  const { error } = await sb.from('messages').insert({
    room_id: state.activeRoomId,
    user_id: state.user.id,
    username: sys ? 'TrebsChat' : (state.profile?.username || state.user.email),
    content,
    msg_type: 'text',
    is_silent: !!room?.is_channel && state.silentPostMode
  });
  if (error) showToast('Ошибка отправки', error.message);
}

async function deleteMessage(msgId, hard) {
  if (hard) {
    if (!isUserPremium(state.profile)) {
      showToast('Trebs Premium', 'Удаление навсегда доступно только с Premium', openPremiumModal);
      return;
    }
    const { error } = await sb.rpc('hard_delete_message', { target_msg_id: msgId });
    if (error) {
      showToast('Ошибка удаления', error.message);
      return;
    }
  } else {
    const { error } = await sb.from('messages').update({
      deleted_at: new Date().toISOString(),
      deleted_by: state.user.id
    }).eq('id', msgId);
    if (error) {
      showToast('Ошибка удаления', error.message);
      return;
    }
  }
  await loadMessages(state.activeRoomId);
}

async function pinMessage(msgId) {
  const { error } = await sb
    .from('rooms')
    .update({ pinned_message_id: msgId })
    .eq('id', state.activeRoomId);
  if (error) {
    showToast('Не удалось закрепить', error.message);
    return;
  }
  const room = state.rooms.find((r) => r.id === state.activeRoomId);
  if (room) room.pinned_message_id = msgId;
  renderPinnedBar();
  showToast('Готово', 'Сообщение закреплено');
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
  if (!validateUploadFile(file)) return null;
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
        const targetRoom = state.rooms.find((r) => r.id === msg.room_id);
        if (!targetRoom || msg.deleted_at) return;
        targetRoom.last_message_at = msg.created_at || new Date().toISOString();
        if (msg.room_id !== state.activeRoomId && msg.user_id !== state.user.id) {
          targetRoom.unread_count = (targetRoom.unread_count || 0) + 1;
        }
        renderChatList();
        if (msg.room_id === state.activeRoomId) {
          await markRoomRead(msg.room_id);
          await loadMessages(msg.room_id);
        } else if (msg.user_id !== state.user.id && !msg.is_silent && !state.mutedRooms.has(msg.room_id)) {
          const sys = isSystemChannel(targetRoom);
          const sender = state.profilesMap.get(msg.user_id);
          const title = sys ? 'Trebs Chat' : (sender?.display_name || msg.username || 'Новое сообщение');
          const body = msg.content || 'Медиафайл';
          showToast(title, body, () => selectRoom(msg.room_id));
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(title, { body });
          }
        }
      } else if (payload.eventType === 'UPDATE' && payload.new?.room_id === state.activeRoomId) {
        await loadMessages(state.activeRoomId);
      } else if (payload.eventType === 'DELETE' && payload.old?.room_id === state.activeRoomId) {
        await loadMessages(state.activeRoomId);
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'room_members' }, () => loadRooms())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => loadAllProfiles().then(renderChatList))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'call_signals' }, (payload) => handleCallSignal(payload.new))
    .subscribe();
}