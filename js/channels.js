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