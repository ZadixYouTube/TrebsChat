function openChannelProfile() {
  const room = state.rooms.find((r) => r.id === state.activeRoomId) || state.allRooms.find((r) => r.id === state.activeRoomId);
  if (!room) return;
  const sys = isSystemChannel(room);
  applyBannerStyle(el('cp-banner'), safeImageUrl(room.banner_url), room.banner_color);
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

function openChannelSettings(roomIdArg) {
  const targetId = roomIdArg || state.activeRoomId;
  const room = state.rooms.find((r) => r.id === targetId) || state.allRooms.find((r) => r.id === targetId);
  if (!room) return;
  if (roomIdArg && state.activeRoomId !== roomIdArg) state.activeRoomId = roomIdArg;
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
  el('cs-delete-btn').classList.toggle('hidden', sys || !(getMyRoleInRoom(room) === 'owner' || isOwnerAdmin()));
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
      const actions = document.createElement('div');
      actions.className = 'row-gap compact-gap';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'secondary-btn small';
      btn.textContent = m.role === 'admin' ? 'Разжаловать' : 'Админ';
      btn.onclick = async () => {
        const nextRole = m.role === 'admin' ? 'member' : 'admin';
        await sb.from('room_members').update({ role: nextRole }).eq('room_id', room.id).eq('user_id', m.user_id);
        await loadRooms();
        openChannelSettings(room.id);
      };
      actions.appendChild(btn);
      if (isOwnerAdmin()) {
        const kick = document.createElement('button');
        kick.type = 'button';
        kick.className = 'danger-btn soft small';
        kick.textContent = 'Убрать';
        kick.onclick = async () => {
          await sb.from('room_members').delete().eq('room_id', room.id).eq('user_id', m.user_id);
          await loadRooms();
          openChannelSettings(room.id);
        };
        actions.appendChild(kick);
      }
      row.appendChild(actions);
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

function previewGroupBannerGradient() {
  const c1 = el('gs-banner-color')?.value || '#7c3aed';
  const c2 = el('gs-banner-color-2')?.value || '#ec4899';
  applyBannerStyle(el('gs-banner-preview'), null, c1 === c2 ? c1 : `${c1},${c2}`);
}

function openGroupSettings(roomIdArg) {
  const targetId = roomIdArg || state.activeRoomId;
  const room = state.rooms.find((r) => r.id === targetId) || state.allRooms.find((r) => r.id === targetId);
  if (!room || !room.is_group) return;
  if (roomIdArg && state.activeRoomId !== roomIdArg) state.activeRoomId = roomIdArg;
  const canEdit = isGroupAdmin(room);
  const canDelete = getMyRoleInRoom(room) === 'owner' || isOwnerAdmin();
  const [b1, b2] = parseBannerColors(room.banner_color);
  const bgVal = room.profile_bg || '';
  const isBgImg = /^https?:\/\//i.test(bgVal);
  const [bg1, bg2] = isBgImg ? ['#140d24', '#1d1433'] : parseBannerColors(bgVal || '#140d24,#1d1433');

  applyBannerStyle(el('gs-banner-preview'), safeImageUrl(room.banner_url), room.banner_color);
  renderAvatar(el('gs-avatar-preview'), room, room.name);
  if (el('gs-name')) { el('gs-name').value = room.name || ''; el('gs-name').disabled = !canEdit; }
  if (el('gs-desc')) { el('gs-desc').value = room.description || ''; el('gs-desc').disabled = !canEdit; }
  if (el('gs-avatar-color')) el('gs-avatar-color').value = room.avatar_color || '#7c3aed';
  if (el('gs-banner-color')) el('gs-banner-color').value = b1;
  if (el('gs-banner-color-2')) el('gs-banner-color-2').value = b2;
  if (el('gs-bg-1')) el('gs-bg-1').value = bg1;
  if (el('gs-bg-2')) el('gs-bg-2').value = bg2;
  if (el('gs-bg-remove-btn')) el('gs-bg-remove-btn').classList.toggle('hidden', !bgVal || !canEdit);
  if (el('gs-edit-controls')) el('gs-edit-controls').classList.toggle('hidden', !canEdit);
  if (el('gs-add-member-wrap')) el('gs-add-member-wrap').classList.toggle('hidden', !canEdit);
  if (el('gs-save-btn')) el('gs-save-btn').classList.toggle('hidden', !canEdit);
  if (el('gs-delete-btn')) el('gs-delete-btn').classList.toggle('hidden', !canDelete);
  if (el('gs-members-count')) el('gs-members-count').textContent = `${(room.members || []).length} участников`;

  const memList = el('gs-members-list');
  if (memList) {
    memList.innerHTML = '';
    (room.members || []).forEach((m) => {
      const p = state.profilesMap.get(m.user_id);
      const row = document.createElement('div');
      row.className = 'member-row';
      const info = document.createElement('div');
      info.className = 'member-row-info';
      const av = document.createElement('div');
      av.className = 'avatar tiny';
      renderAvatar(av, p || {}, p?.display_name || p?.username || 'U');
      const txt = document.createElement('div');
      const nameEl = document.createElement('div');
      nameEl.className = 'member-row-name';
      nameEl.textContent = p?.display_name || p?.username || 'Пользователь';
      appendPremiumBadge(nameEl, p);
      const subEl = document.createElement('div');
      subEl.className = 'muted small-text';
      const roleLabel = m.user_id === room.created_by ? 'владелец' : (m.role === 'admin' ? 'админ' : 'участник');
      subEl.textContent = `@${(p?.username || 'User').replace(/^@/, '')} • ${roleLabel}`;
      txt.appendChild(nameEl);
      txt.appendChild(subEl);
      info.appendChild(av);
      info.appendChild(txt);
      row.appendChild(info);

      if (canEdit && m.user_id !== room.created_by && m.user_id !== state.user.id) {
        const actions = document.createElement('div');
        actions.className = 'row-gap compact-gap';
        const roleBtn = document.createElement('button');
        roleBtn.type = 'button';
        roleBtn.className = 'secondary-btn small';
        roleBtn.textContent = m.role === 'admin' ? 'Снять' : 'Админ';
        roleBtn.onclick = async () => {
          const nextRole = m.role === 'admin' ? 'member' : 'admin';
          const { error } = await sb.from('room_members').update({ role: nextRole }).eq('room_id', room.id).eq('user_id', m.user_id);
          if (error) { showToast('Ошибка', error.message); return; }
          await loadRooms();
          openGroupSettings(room.id);
        };
        const kickBtn = document.createElement('button');
        kickBtn.type = 'button';
        kickBtn.className = 'danger-btn soft small';
        kickBtn.textContent = 'Убрать';
        kickBtn.onclick = async () => {
          const { error } = await sb.from('room_members').delete().eq('room_id', room.id).eq('user_id', m.user_id);
          if (error) { showToast('Ошибка', error.message); return; }
          await loadRooms();
          openGroupSettings(room.id);
          showToast('Группа', 'Участник удалён');
        };
        actions.appendChild(roleBtn);
        actions.appendChild(kickBtn);
        row.appendChild(actions);
      }
      memList.appendChild(row);
    });
  }
  openModal('group-settings-modal');
}

async function addGroupMemberByUsername() {
  if (!state.activeRoomId) return;
  const raw = (el('gs-add-username')?.value || '').trim().replace(/^@/, '').toLowerCase();
  if (!raw) return;
  await loadAllProfiles();
  const target = Array.from(state.profilesMap.values()).find((p) => (p.username || '').toLowerCase() === raw);
  if (!target) {
    showToast('Группа', 'Пользователь не найден');
    return;
  }
  const { error } = await sb.from('room_members').upsert(
    { room_id: state.activeRoomId, user_id: target.id, role: 'member' },
    { onConflict: 'room_id,user_id' }
  );
  if (error) {
    showToast('Ошибка', error.message);
    return;
  }
  if (el('gs-add-username')) el('gs-add-username').value = '';
  await loadRooms();
  openGroupSettings(state.activeRoomId);
  showToast('Группа', `@${target.username} добавлен(а) в группу`);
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