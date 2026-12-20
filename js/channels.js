function openChannelProfile() {
  const room = state.rooms.find((r) => r.id === state.activeRoomId) || state.allRooms.find((r) => r.id === state.activeRoomId);
  if (!room) return;
  const sys = isSystemChannel(room);
  applyBannerStyle(el('cp-banner'), safeUrl(room.banner_url), room.banner_color);
  applyProfileBg(el('cp-body'), room.profile_bg || '');
  renderAvatar(el('cp-avatar'), sys ? { ...room, avatar_color: room.avatar_color || '#7c3aed', avatar_emoji: room.avatar_emoji || 'T' } : room, room.name);
  el('cp-name').textContent = sys ? 'Trebs Chat' : room.name;
  el('cp-username').textContent = sys ? '@TrebsChat' : (room.channel_username ? '@' + room.channel_username.replace(/^@/, '') : 'Без ссылки');
  el('cp-subs').textContent = sys ? 'Официальный системный чат' : `${(room.members || []).length} подписчиков`;
  el('cp-desc').textContent = room.description || (sys ? 'Официальные новости и обновления Trebs Chat' : 'Описание отсутствует');
  el('cp-posts-count').textContent = state.messages.filter((m) => !m.deleted_at).length;
  let totalViews = 0;
  state.viewsMap.forEach((s) => { totalViews += s.size; });
  el('cp-views-count').textContent = totalViews;
  el('cp-type').textContent = sys ? 'Системный' : (room.is_public ? 'Публичный' : 'Приватный');
  const isMem = (room.members || []).some((m) => m.user_id === state.user.id);
  el('cp-sub-btn').textContent = isMem ? 'Отписаться' : 'Подписаться';
  el('cp-sub-btn').classList.toggle('hidden', sys);
  el('cp-mute-btn').textContent = state.mutedRooms.has(room.id) ? 'Включить звук' : 'Без звука';
  el('cp-settings-btn').classList.toggle('hidden', !isChannelAdmin(room));
  openModal('channel-profile-modal');
}

function previewChannelBannerGradient() {
  const c1 = el('cs-banner-color')?.value || '#7c3aed';
  const c2 = el('cs-banner-color-2')?.value || '#ec4899';
  applyBannerStyle(el('cp-banner'), null, c1 === c2 ? c1 : `${c1},${c2}`);
}

function previewChannelBgGradient() {
  const c1 = el('cs-bg-1')?.value || '#140d24';
  const c2 = el('cs-bg-2')?.value || '#1d1433';
  applyProfileBg(el('cp-body'), c1 === c2 ? c1 : `${c1},${c2}`);
}

function openChannelSettings() {
  const room = state.rooms.find((r) => r.id === state.activeRoomId);
  if (!room) return;
  const sys = isSystemChannel(room);
  const [b1, b2] = parseBannerColors(room.banner_color);
  const bgVal = room.profile_bg || '';
  const isBgImg = /^https?:\/\//i.test(bgVal);
  const [bg1, bg2] = isBgImg ? ['#140d24', '#1d1433'] : parseBannerColors(bgVal || '#140d24,#1d1433');

  el('cs-name').value = room.name || '';
  el('cs-username').value = room.channel_username || '';
  el('cs-desc').value = room.description || '';
  el('cs-public').checked = !!room.is_public;
  el('cs-sign').checked = !!room.sign_messages;
  el('cs-views').checked = room.show_views !== false;
  if (el('cs-avatar-color')) el('cs-avatar-color').value = room.avatar_color || '#7c3aed';
  if (el('cs-banner-color')) el('cs-banner-color').value = b1;
  if (el('cs-banner-color-2')) el('cs-banner-color-2').value = b2;
  if (el('cs-bg-1')) el('cs-bg-1').value = bg1;
  if (el('cs-bg-2')) el('cs-bg-2').value = bg2;
  if (el('cs-bg-remove-btn')) el('cs-bg-remove-btn').classList.toggle('hidden', !bgVal);
  el('cs-delete-btn').classList.toggle('hidden', sys);
  if (el('cs-username')) el('cs-username').disabled = sys;
  if (el('cs-public')) el('cs-public').disabled = sys;

  const memList = el('cs-members-list');
  memList.innerHTML = '';
  (room.members || []).forEach((m) => {
    const p = state.profilesMap.get(m.user_id);
    const row = document.createElement('div');
    row.className = 'member-row';
    const left = document.createElement('div');
    left.textContent = `${p?.display_name || p?.username || m.user_id} (${m.role || 'member'})`;
    row.appendChild(left);
    if (!sys && m.user_id !== room.created_by && m.user_id !== state.user.id) {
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
  el('st-posts').textContent = state.messages.filter((m) => !m.deleted_at).length;
  el('st-views').textContent = totalViews;
  el('st-avg').textContent = state.messages.length ? Math.round(totalViews / state.messages.length) : 0;
  openModal('channel-settings-modal');
}

async function toggleChannelSubscribe(roomIdArg) {
  const targetId = roomIdArg || state.activeRoomId;
  const room = state.rooms.find((r) => r.id === targetId) || state.allRooms.find((r) => r.id === targetId);
  if (!room || isSystemChannel(room)) return;
  const isMem = (room.members || []).some((m) => m.user_id === state.user.id);
  if (isMem) {
    await sb.from('room_members').delete().eq('room_id', room.id).eq('user_id', state.user.id);
  } else {
    await sb.from('room_members').insert({ room_id: room.id, user_id: state.user.id, role: 'member' });
  }
  await loadRooms();
  if (!el('channel-profile-modal').classList.contains('hidden')) openChannelProfile();
}