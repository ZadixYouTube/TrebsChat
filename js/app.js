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
    loadCustomThemeInputs();
    const isPrem = isUserPremium(state.profile);
    if (el('custom-theme-section')) el('custom-theme-section').classList.toggle('is-locked', !isPrem);
    if (el('custom-theme-lock-note')) el('custom-theme-lock-note').classList.toggle('hidden', isPrem);
    openModal('settings-modal');
  };

  if (el('open-premium-btn')) el('open-premium-btn').onclick = openPremiumModal;
  if (el('settings-premium-btn')) el('settings-premium-btn').onclick = () => {
    closeModal('settings-modal');
    openPremiumModal();
  };
  if (el('mp-open-premium-btn')) el('mp-open-premium-btn').onclick = () => {
    closeModal('my-profile-modal');
    openPremiumModal();
  };
  if (el('ct-open-premium-btn')) el('ct-open-premium-btn').onclick = () => {
    closeModal('settings-modal');
    openPremiumModal();
  };

  document.querySelectorAll('.ct-mode-btn').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('.ct-mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
      const mode = btn.dataset.ctmode;
      if (el('ct-simple-panel')) el('ct-simple-panel').classList.toggle('hidden', mode !== 'simple');
      if (el('ct-full-panel')) el('ct-full-panel').classList.toggle('hidden', mode !== 'full');
    };
  });

  const applySimpleTheme = () => {
    if (!isUserPremium(state.profile)) {
      showToast('Trebs Premium', 'Свои темы доступны только с подпиской Premium');
      return;
    }
    const accent = el('ct-simple-accent')?.value || '#7c3aed';
    const isLight = (el('ct-simple-mode')?.value || 'dark') === 'light';
    const generated = generateThemeFromAccent(accent, isLight);
    const map = {
      'ct-bg': generated.bg,
      'ct-surface': generated.surface,
      'ct-surface2': generated.surface2,
      'ct-border': generated.border,
      'ct-text': generated.text,
      'ct-accent': generated.accent,
      'ct-bubble-out': generated.bubbleOut,
      'ct-bubble-in': generated.bubbleIn
    };
    Object.entries(map).forEach(([id, val]) => {
      if (el(id)) el(id).value = val;
    });
    applyCustomThemeVars(generated);
    document.body.setAttribute('data-theme', 'custom');
  };
  if (el('ct-simple-accent')) el('ct-simple-accent').oninput = applySimpleTheme;
  if (el('ct-simple-mode')) el('ct-simple-mode').onchange = applySimpleTheme;

  ['ct-bg', 'ct-surface', 'ct-surface2', 'ct-border', 'ct-text', 'ct-accent', 'ct-bubble-out', 'ct-bubble-in'].forEach((id) => {
    if (el(id)) {
      el(id).oninput = () => {
        if (!isUserPremium(state.profile)) {
          showToast('Trebs Premium', 'Свои темы доступны только с подпиской Premium');
          return;
        }
        applyCustomThemeVars(readCustomThemeInputs());
        document.body.setAttribute('data-theme', 'custom');
      };
    }
  });

  if (el('save-custom-theme-btn')) {
    el('save-custom-theme-btn').onclick = async () => {
      if (!isUserPremium(state.profile)) {
        openPremiumModal();
        return;
      }
      const ct = readCustomThemeInputs();
      localStorage.setItem('trebs_custom_theme', JSON.stringify(ct));
      localStorage.setItem('trebs_theme', 'custom');
      const { error } = await sb.from('profiles').update({ custom_theme: ct }).eq('id', state.user.id);
      if (error) {
        showToast('Ошибка', error.message);
        return;
      }
      await loadMyProfile();
      applyTheme('custom');
      showToast('Оформление', 'Своя тема сохранена');
    };
  }

  if (el('reset-custom-theme-btn')) {
    el('reset-custom-theme-btn').onclick = async () => {
      localStorage.removeItem('trebs_custom_theme');
      applyTheme('purple');
      await sb.from('profiles').update({ custom_theme: null }).eq('id', state.user.id);
      await loadMyProfile();
      loadCustomThemeInputs();
      showToast('Оформление', 'Сброшено к стандартной теме');
    };
  }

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
    const animated = await isAnimatedMedia(file);
    if (animated && !isUserPremium(state.profile)) {
      e.target.value = '';
      showToast('Trebs Premium', 'Анимированные аватарки доступны только с Premium', openPremiumModal);
      return;
    }
    const saveAvatar = async (finalFile) => {
      const url = await uploadToBucket(finalFile, 'avatars');
      if (url) {
        await sb.from('profiles').update({ avatar_url: url }).eq('id', state.user.id);
        await loadMyProfile();
        openMyProfileModal();
      }
    };
    if (animated) {
      await saveAvatar(file);
    } else {
      openImageCropper(file, { title: 'Позиция аватара', shape: 'circle', outW: 512, outH: 512 }, saveAvatar);
    }
    e.target.value = '';
  };

  el('set-banner-btn').onclick = () => el('set-banner-file').click();
  el('set-banner-file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const animated = await isAnimatedMedia(file);
    if (animated && !isUserPremium(state.profile)) {
      e.target.value = '';
      showToast('Trebs Premium', 'Анимированные баннеры доступны только с Premium', openPremiumModal);
      return;
    }
    const saveBanner = async (finalFile) => {
      const url = await uploadToBucket(finalFile, 'banners');
      if (url) {
        await sb.from('profiles').update({ banner_url: url }).eq('id', state.user.id);
        await loadMyProfile();
        openMyProfileModal();
      }
    };
    if (animated) {
      await saveBanner(file);
    } else {
      openImageCropper(file, { title: 'Позиция баннера', shape: 'banner', outW: 1200, outH: 400 }, saveBanner);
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

  if (el('set-profile-bg-1')) el('set-profile-bg-1').oninput = previewProfileBgGradient;
  if (el('set-profile-bg-2')) el('set-profile-bg-2').oninput = previewProfileBgGradient;

  if (el('set-profile-bg-btn')) {
    el('set-profile-bg-btn').onclick = () => {
      if (!isUserPremium(state.profile)) {
        openPremiumModal();
        return;
      }
      el('set-profile-bg-file').click();
    };
  }

  if (el('set-profile-bg-file')) {
    el('set-profile-bg-file').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (!isUserPremium(state.profile)) {
        e.target.value = '';
        openPremiumModal();
        return;
      }
      const animated = await isAnimatedMedia(file);
      const saveBg = async (finalFile) => {
        const url = await uploadToBucket(finalFile, 'profile_bg');
        if (url) {
          await sb.from('profiles').update({ profile_bg: url }).eq('id', state.user.id);
          await loadMyProfile();
          openMyProfileModal();
          showToast('Профиль', 'Фон профиля обновлён');
        }
      };
      if (animated) {
        await saveBg(file);
      } else {
        openImageCropper(file, { title: 'Позиция фона профиля', shape: 'bg', outW: 900, outH: 1200 }, saveBg);
      }
      e.target.value = '';
    };
  }

  if (el('remove-profile-bg-btn')) {
    el('remove-profile-bg-btn').onclick = async () => {
      await sb.from('profiles').update({ profile_bg: null }).eq('id', state.user.id);
      await loadMyProfile();
      openMyProfileModal();
      showToast('Профиль', 'Фон профиля сброшен');
    };
  }

  const bioInput = el('set-bio');
  if (bioInput) {
    bioInput.addEventListener('input', () => {
      bioInput.style.height = 'auto';
      bioInput.style.height = bioInput.scrollHeight + 'px';
    });
  }

  el('save-profile-btn').onclick = async () => {
    const c1 = el('set-banner-color').value;
    const c2 = el('set-banner-color-2').value;
    const bannerColorValue = c1 === c2 ? c1 : `${c1},${c2}`;
    const payload = {
      display_name: el('set-display-name').value.trim(),
      bio: el('set-bio').value.trim(),
      avatar_color: el('set-avatar-color').value,
      banner_color: bannerColorValue
    };
    if (isUserPremium(state.profile)) {
      const bg1 = el('set-profile-bg-1')?.value || '#140d24';
      const bg2 = el('set-profile-bg-2')?.value || '#1d1433';
      const existingBg = state.profile?.profile_bg || '';
      if (!/^https?:\/\//i.test(existingBg)) {
        payload.profile_bg = bg1 === bg2 ? bg1 : `${bg1},${bg2}`;
      }
      if (el('set-badge-emoji')) {
        payload.premium_badge_emoji = el('set-badge-emoji').value || '⭐';
      }
    }
    await sb.from('profiles').update(payload).eq('id', state.user.id);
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
    el('wallet-treb').textContent = formatCoin(state.profile?.coins);
    el('wallet-mile').textContent = formatCoin(state.profile?.mile_coins);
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
    el('wallet-treb').textContent = formatCoin(state.profile?.coins);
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
          content: `Перевод: ${fromTag} → ${toTag} • ${formatCoin(amount)} TREB Coin`,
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
    applyProfileBg(el('up-body'), isUserPremium(p) ? p.profile_bg : '');
    renderAvatar(el('up-avatar'), p, p.display_name || p.username);
    el('up-name').textContent = p.display_name || p.username;
    appendPremiumBadge(el('up-name'), p);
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
    const roomId = state.activeRoomId;
    const animated = await isAnimatedMedia(file);
    const saveChAvatar = async (finalFile) => {
      const url = await uploadToBucket(finalFile, 'channels');
      if (url) {
        await sb.from('rooms').update({ avatar_url: url }).eq('id', roomId);
        await loadRooms();
        showToast('Канал', 'Аватар канала обновлён');
      }
    };
    if (animated) {
      await saveChAvatar(file);
    } else {
      openImageCropper(file, { title: 'Позиция аватара канала', shape: 'circle', outW: 512, outH: 512 }, saveChAvatar);
    }
    e.target.value = '';
  };

  el('cs-banner-btn').onclick = () => el('cs-banner-file').click();
  el('cs-banner-file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file || !state.activeRoomId) return;
    const roomId = state.activeRoomId;
    const animated = await isAnimatedMedia(file);
    const saveChBanner = async (finalFile) => {
      const url = await uploadToBucket(finalFile, 'channels');
      if (url) {
        await sb.from('rooms').update({ banner_url: url }).eq('id', roomId);
        await loadRooms();
        showToast('Канал', 'Баннер канала обновлён');
      }
    };
    if (animated) {
      await saveChBanner(file);
    } else {
      openImageCropper(file, { title: 'Позиция баннера канала', shape: 'banner', outW: 1200, outH: 400 }, saveChBanner);
    }
    e.target.value = '';
  };

  if (el('cs-banner-color')) el('cs-banner-color').oninput = previewChannelBannerGradient;
  if (el('cs-banner-color-2')) el('cs-banner-color-2').oninput = previewChannelBannerGradient;
  if (el('cs-bg-1')) el('cs-bg-1').oninput = previewChannelBgGradient;
  if (el('cs-bg-2')) el('cs-bg-2').oninput = previewChannelBgGradient;

  if (el('cs-bg-btn')) el('cs-bg-btn').onclick = () => el('cs-bg-file')?.click();
  if (el('cs-bg-file')) {
    el('cs-bg-file').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file || !state.activeRoomId) return;
      const roomId = state.activeRoomId;
      const animated = await isAnimatedMedia(file);
      const saveChBg = async (finalFile) => {
        const url = await uploadToBucket(finalFile, 'channels');
        if (url) {
          await sb.from('rooms').update({ profile_bg: url }).eq('id', roomId);
          await loadRooms();
          openChannelSettings();
          showToast('Канал', 'Фон канала обновлён');
        }
      };
      if (animated) {
        await saveChBg(file);
      } else {
        openImageCropper(file, { title: 'Позиция фона канала', shape: 'bg', outW: 900, outH: 1200 }, saveChBg);
      }
      e.target.value = '';
    };
  }
  if (el('cs-bg-remove-btn')) {
    el('cs-bg-remove-btn').onclick = async () => {
      if (!state.activeRoomId) return;
      await sb.from('rooms').update({ profile_bg: null }).eq('id', state.activeRoomId);
      await loadRooms();
      openChannelSettings();
      showToast('Канал', 'Фон канала сброшен');
    };
  }

  el('cs-save-btn').onclick = async () => {
    if (!state.activeRoomId) return;
    const curRoom = state.rooms.find((r) => r.id === state.activeRoomId) || state.allRooms.find((r) => r.id === state.activeRoomId);
    const sys = isSystemChannel(curRoom);
    const bc1 = el('cs-banner-color')?.value || '#7c3aed';
    const bc2 = el('cs-banner-color-2')?.value || '#ec4899';
    const chPayload = {
      name: sys ? 'Trebs Chat' : el('cs-name').value.trim(),
      channel_username: sys ? 'TrebsChat' : el('cs-username').value.trim().replace(/^@/, ''),
      description: el('cs-desc').value.trim(),
      is_public: sys ? true : el('cs-public').checked,
      sign_messages: sys ? false : el('cs-sign').checked,
      show_views: el('cs-views').checked,
      avatar_color: el('cs-avatar-color')?.value || '#7c3aed',
      banner_color: bc1 === bc2 ? bc1 : `${bc1},${bc2}`
    };
    if (!/^https?:\/\//i.test(curRoom?.profile_bg || '')) {
      const g1 = el('cs-bg-1')?.value || '#140d24';
      const g2 = el('cs-bg-2')?.value || '#1d1433';
      chPayload.profile_bg = g1 === g2 ? g1 : `${g1},${g2}`;
    }
    await sb.from('rooms').update(chPayload).eq('id', state.activeRoomId);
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
    if (isSystemChannel(room)) return;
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
    const { error } = await sb
      .from('rooms')
      .update({ pinned_message_id: null })
      .eq('id', state.activeRoomId);
    if (error) {
      showToast('Не удалось открепить', error.message);
      return;
    }
    const room = state.rooms.find((r) => r.id === state.activeRoomId);
    if (room) room.pinned_message_id = null;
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

  el('call-cam-btn').onclick = async () => {
    if (!state.pc) return;
    const existingVideoTrack = state.localStream?.getVideoTracks()[0];
    if (existingVideoTrack && !state.isScreenSharing) {
      state.isCamOff = !state.isCamOff;
      existingVideoTrack.enabled = !state.isCamOff;
      el('call-cam-btn').classList.toggle('active', state.isCamOff);
      if (state.callRoomId && state.callPeerId) {
        await sendCallSignal(state.callRoomId, state.callPeerId, 'video-state', { hasVideo: !state.isCamOff });
      }
      updateCallPlaceholders();
      return;
    }
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
      const camTrack = camStream.getVideoTracks()[0];
      if (state.screenStream) {
        state.screenStream.getTracks().forEach((t) => t.stop());
        state.screenStream = null;
        state.isScreenSharing = false;
        el('call-screen-btn').classList.remove('active');
      }
      if (state.localStream) {
        state.localStream.getVideoTracks().forEach((t) => {
          state.localStream.removeTrack(t);
          t.stop();
        });
        state.localStream.addTrack(camTrack);
      } else {
        state.localStream = camStream;
      }
      state.isCamOff = false;
      el('call-cam-btn').classList.remove('active');
      await attachVideoTrack(camTrack, state.localStream);
    } catch {
      showToast('Камера', 'Не удалось включить камеру');
    }
  };

  el('call-screen-btn').onclick = async () => {
    if (!state.pc) return;
    if (state.isScreenSharing && state.screenStream) {
      state.screenStream.getTracks().forEach((t) => t.stop());
      state.screenStream = null;
      state.isScreenSharing = false;
      el('call-screen-btn').classList.remove('active');
      const camTrack = state.localStream?.getVideoTracks()[0];
      const videoSender = state.pc.getSenders().find((s) => s.track?.kind === 'video');
      const keepVideo = !!(camTrack && !state.isCamOff);
      if (videoSender && camTrack) {
        await videoSender.replaceTrack(camTrack);
        el('local-video').srcObject = state.localStream;
      } else if (videoSender) {
        await videoSender.replaceTrack(null);
      }
      if (state.callRoomId && state.callPeerId) {
        await sendCallSignal(state.callRoomId, state.callPeerId, 'video-state', { hasVideo: keepVideo });
      }
      updateCallPlaceholders();
      return;
    }
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const track = screen.getVideoTracks()[0];
      state.screenStream = screen;
      state.isScreenSharing = true;
      el('call-screen-btn').classList.add('active');
      track.onended = () => {
        if (state.isScreenSharing) el('call-screen-btn').click();
      };
      await attachVideoTrack(track, screen);
    } catch {
      showToast('Экран', 'Не удалось запустить демонстрацию экрана');
    }
  };
}

document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  initTrebs0033Bindings();
  initSession();
});

const cropState = {
  img: null,
  shape: 'circle',
  outW: 512,
  outH: 512,
  scale: 1,
  baseScale: 1,
  offsetX: 0,
  offsetY: 0,
  dragging: false,
  startX: 0,
  startY: 0,
  onConfirm: null,
  fileName: 'cropped.jpg'
};

function getCropBoxSize() {
  const stage = el('crop-stage');
  return { w: stage.clientWidth || 300, h: stage.clientHeight || 300 };
}

function clampCropOffset() {
  if (!cropState.img) return;
  const { w, h } = getCropBoxSize();
  const s = cropState.baseScale * cropState.scale;
  const drawW = cropState.img.width * s;
  const drawH = cropState.img.height * s;
  const maxX = Math.max(0, (drawW - w) / 2);
  const maxY = Math.max(0, (drawH - h) / 2);
  cropState.offsetX = Math.max(-maxX, Math.min(maxX, cropState.offsetX));
  cropState.offsetY = Math.max(-maxY, Math.min(maxY, cropState.offsetY));
}

function renderCropPreview() {
  if (!cropState.img) return;
  const imgEl = el('crop-image');
  const s = cropState.baseScale * cropState.scale;
  const drawW = cropState.img.width * s;
  const drawH = cropState.img.height * s;
  imgEl.style.width = `${drawW}px`;
  imgEl.style.height = `${drawH}px`;
  imgEl.style.transform = `translate(calc(-50% + ${cropState.offsetX}px), calc(-50% + ${cropState.offsetY}px))`;
}

function initCropBindings() {
  const stage = el('crop-stage');
  const zoom = el('crop-zoom');
  const resetBtn = el('crop-reset-btn');
  const applyBtn = el('crop-apply-btn');
  const cancelBtn = el('crop-cancel-btn');
  if (!stage || stage.dataset.ready) return;
  stage.dataset.ready = '1';

  if (cancelBtn) cancelBtn.onclick = () => closeModal('image-crop-modal');

  stage.addEventListener('pointerdown', (e) => {
    cropState.dragging = true;
    cropState.startX = e.clientX - cropState.offsetX;
    cropState.startY = e.clientY - cropState.offsetY;
    stage.setPointerCapture(e.pointerId);
  });

  stage.addEventListener('pointermove', (e) => {
    if (!cropState.dragging) return;
    cropState.offsetX = e.clientX - cropState.startX;
    cropState.offsetY = e.clientY - cropState.startY;
    clampCropOffset();
    renderCropPreview();
  });

  const stopDrag = () => { cropState.dragging = false; };
  stage.addEventListener('pointerup', stopDrag);
  stage.addEventListener('pointercancel', stopDrag);

  if (zoom) {
    zoom.oninput = () => {
      cropState.scale = parseFloat(zoom.value) || 1;
      clampCropOffset();
      renderCropPreview();
    };
  }

  if (resetBtn) {
    resetBtn.onclick = () => {
      cropState.scale = 1;
      cropState.offsetX = 0;
      cropState.offsetY = 0;
      if (zoom) zoom.value = '1';
      renderCropPreview();
    };
  }

  if (applyBtn) {
    applyBtn.onclick = async () => {
      if (!cropState.img || !cropState.onConfirm) return;
      const { w, h } = getCropBoxSize();
      const canvas = document.createElement('canvas');
      canvas.width = cropState.outW;
      canvas.height = cropState.outH;
      const ctx = canvas.getContext('2d');
      const s = cropState.baseScale * cropState.scale;
      const ratioX = cropState.outW / w;
      const ratioY = cropState.outH / h;
      const drawW = cropState.img.width * s * ratioX;
      const drawH = cropState.img.height * s * ratioY;
      const dx = (cropState.outW - drawW) / 2 + cropState.offsetX * ratioX;
      const dy = (cropState.outH - drawH) / 2 + cropState.offsetY * ratioY;
      ctx.fillStyle = '#0f0a1a';
      ctx.fillRect(0, 0, cropState.outW, cropState.outH);
      ctx.drawImage(cropState.img, dx, dy, drawW, drawH);
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const outFile = new File([blob], cropState.fileName, { type: 'image/jpeg' });
        const cb = cropState.onConfirm;
        closeModal('image-crop-modal');
        await cb(outFile);
      }, 'image/jpeg', 0.92);
    };
  }
}

function openImageCropper(file, opts, onConfirm) {
  if (!file || !file.type.startsWith('image/')) return;
  initCropBindings();
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      cropState.img = img;
      cropState.shape = opts.shape || 'circle';
      cropState.outW = opts.outW || 512;
      cropState.outH = opts.outH || 512;
      cropState.scale = 1;
      cropState.offsetX = 0;
      cropState.offsetY = 0;
      cropState.onConfirm = onConfirm;
      cropState.fileName = (file.name || 'image').replace(/\.[^.]+$/, '') + '.jpg';

      el('crop-modal-title').textContent = opts.title || 'Позиция изображения';
      const stage = el('crop-stage');
      stage.className = 'crop-stage crop-' + cropState.shape;
      el('crop-image').src = reader.result;
      if (el('crop-zoom')) el('crop-zoom').value = '1';

      openModal('image-crop-modal');
      requestAnimationFrame(() => {
        const { w, h } = getCropBoxSize();
        cropState.baseScale = Math.max(w / img.width, h / img.height);
        clampCropOffset();
        renderCropPreview();
      });
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}
function openProxyModal() {
  const currentUrl = getActiveSupabaseUrl();
  const isCustom = !!localStorage.getItem('trebs_proxy_url');
  if (el('proxy-current-label')) {
    el('proxy-current-label').textContent = isCustom ? `Прокси: ${currentUrl}` : `Стандартный: ${currentUrl}`;
  }
  if (el('proxy-url-input')) {
    el('proxy-url-input').value = localStorage.getItem('trebs_proxy_url') || '';
  }
  if (el('proxy-status-msg')) {
    el('proxy-status-msg').textContent = '';
  }
  openModal('proxy-modal');
}

async function loadAdminStats() {
  if (!isOwnerAdmin()) return;
  const { data, error } = await sb.rpc('admin_get_stats');
  if (error || !data) {
    showToast('Админ-панель', error?.message || 'Не удалось загрузить статистику');
    return;
  }
  if (el('adm-st-users')) el('adm-st-users').textContent = data.users ?? 0;
  if (el('adm-st-channels')) el('adm-st-channels').textContent = data.channels ?? 0;
  if (el('adm-st-groups')) el('adm-st-groups').textContent = data.groups ?? 0;
  if (el('adm-st-msgs')) el('adm-st-msgs').textContent = data.messages ?? 0;
  if (el('adm-st-prem')) el('adm-st-prem').textContent = data.premium ?? 0;
  if (el('adm-st-ban')) el('adm-st-ban').textContent = data.banned ?? 0;
  if (el('adm-total-treb')) el('adm-total-treb').textContent = formatCoin(data.total_treb);
  if (el('adm-total-mile')) el('adm-total-mile').textContent = formatCoin(data.total_mile);
}

function renderAdminUsers() {
  const container = el('adm-users-list');
  if (!container) return;
  const q = (el('adm-user-search')?.value || '').trim().toLowerCase().replace(/^@/, '');
  const list = Array.from(state.profilesMap.values())
    .filter((p) => {
      if (!q) return true;
      return (p.username || '').toLowerCase().includes(q) || (p.display_name || '').toLowerCase().includes(q);
    })
    .sort((a, b) => (a.username || '').localeCompare(b.username || ''));

  container.innerHTML = '';
  if (!list.length) {
    const empty = document.createElement('div');
    empty.className = 'muted small-text';
    empty.textContent = 'Пользователи не найдены';
    container.appendChild(empty);
    return;
  }

  list.forEach((p) => {
    const card = document.createElement('div');
    card.className = 'admin-item';

    const top = document.createElement('div');
    top.className = 'admin-item-top';
    const av = document.createElement('div');
    av.className = 'avatar tiny';
    renderAvatar(av, p, p.display_name || p.username);

    const meta = document.createElement('div');
    meta.className = 'admin-item-meta';
    const nameRow = document.createElement('div');
    nameRow.className = 'member-row-name';
    nameRow.textContent = p.display_name || p.username || 'Пользователь';
    appendPremiumBadge(nameRow, p);
    const subRow = document.createElement('div');
    subRow.className = 'muted small-text';
    const uname = '@' + (p.username || 'User').replace(/^@/, '');
    subRow.textContent = `${uname} • ${formatCoin(p.coins)} TREB • ${formatCoin(p.mile_coins)} MILE`;
    meta.appendChild(nameRow);
    meta.appendChild(subRow);
    top.appendChild(av);
    top.appendChild(meta);

    if (p.is_banned) {
      const b = document.createElement('span');
      b.className = 'admin-status-pill banned';
      b.textContent = 'БАН';
      top.appendChild(b);
    } else if (isUserFrozen(p)) {
      const f = document.createElement('span');
      f.className = 'admin-status-pill frozen';
      f.textContent = `Фриз до ${formatDateTimeRu(p.frozen_until)}`;
      top.appendChild(f);
    }

    card.appendChild(top);

    const actions = document.createElement('div');
    actions.className = 'admin-item-actions';

    const grantTreb = document.createElement('button');
    grantTreb.type = 'button';
    grantTreb.className = 'secondary-btn small';
    grantTreb.textContent = '+/- TREB';
    grantTreb.onclick = async () => {
      const raw = prompt(`Сумма TREB Coin для ${uname} (можно с минусом):`, '100');
      if (raw === null) return;
      const amount = Number(raw.replace(',', '.'));
      if (!Number.isFinite(amount) || amount === 0) return;
      const { error } = await sb.rpc('admin_grant_coins', {
        target_user_id: p.id,
        coin_type: 'treb',
        amount
      });
      if (error) { showToast('Ошибка', error.message); return; }
      showToast('Баланс обновлён', `${uname}: ${amount > 0 ? '+' : ''}${formatCoin(amount)} TREB Coin`);
      await loadAllProfiles();
      await loadMyProfile();
      await loadAdminStats();
      renderAdminUsers();
    };

    const grantMile = document.createElement('button');
    grantMile.type = 'button';
    grantMile.className = 'secondary-btn small';
    grantMile.textContent = '+/- MILE';
    grantMile.onclick = async () => {
      const raw = prompt(`Сумма MILE Coin для ${uname} (можно с минусом):`, '100');
      if (raw === null) return;
      const amount = Number(raw.replace(',', '.'));
      if (!Number.isFinite(amount) || amount === 0) return;
      const { error } = await sb.rpc('admin_grant_coins', {
        target_user_id: p.id,
        coin_type: 'mile',
        amount
      });
      if (error) { showToast('Ошибка', error.message); return; }
      showToast('Баланс обновлён', `${uname}: ${amount > 0 ? '+' : ''}${formatCoin(amount)} MILE Coin`);
      await loadAllProfiles();
      await loadMyProfile();
      await loadAdminStats();
      renderAdminUsers();
    };

    const premBtn = document.createElement('button');
    premBtn.type = 'button';
    premBtn.className = 'secondary-btn small';
    premBtn.textContent = isUserPremium(p) ? 'Premium ±' : '+Premium';
    premBtn.onclick = async () => {
      const raw = prompt(`На сколько дней изменить Trebs Premium для ${uname}? (0 — снять)`, '30');
      if (raw === null) return;
      const days = parseInt(raw, 10);
      if (!Number.isFinite(days)) return;
      const { error } = await sb.rpc('admin_grant_premium', {
        target_user_id: p.id,
        add_days: days
      });
      if (error) { showToast('Ошибка', error.message); return; }
      showToast('Trebs Premium', days > 0 ? `Выдано +${days} дн. для ${uname}` : `Снято у ${uname}`);
      await loadAllProfiles();
      await loadMyProfile();
      await loadAdminStats();
      renderAdminUsers();
    };

    actions.appendChild(grantTreb);
    actions.appendChild(grantMile);
    actions.appendChild(premBtn);

    if (!isOwnerAdminProfile(p)) {
      const freezeBtn = document.createElement('button');
      freezeBtn.type = 'button';
      freezeBtn.className = 'secondary-btn small';
      freezeBtn.textContent = isUserFrozen(p) ? 'Разморозить' : 'Фриз';
      freezeBtn.onclick = async () => {
        if (isUserFrozen(p)) {
          const { error } = await sb.rpc('admin_set_ban', {
            target_user_id: p.id,
            banned: false,
            reason: '',
            freeze_days: 0
          });
          if (error) { showToast('Ошибка', error.message); return; }
          showToast('Аккаунт', `${uname} разморожен`);
        } else {
          const raw = prompt(`На сколько дней заморозить ${uname}?`, '7');
          if (raw === null) return;
          const days = parseInt(raw, 10);
          if (!Number.isFinite(days) || days <= 0) return;
          const reason = prompt('Причина заморозки:', 'Временное ограничение') || '';
          const { error } = await sb.rpc('admin_set_ban', {
            target_user_id: p.id,
            banned: false,
            reason,
            freeze_days: days
          });
          if (error) { showToast('Ошибка', error.message); return; }
          showToast('Аккаунт', `${uname} заморожен на ${days} дн.`);
        }
        await loadAllProfiles();
        await loadAdminStats();
        renderAdminUsers();
      };

      const banBtn = document.createElement('button');
      banBtn.type = 'button';
      banBtn.className = p.is_banned ? 'secondary-btn small' : 'danger-btn soft small';
      banBtn.textContent = p.is_banned ? 'Разбан' : 'Бан';
      banBtn.onclick = async () => {
        if (p.is_banned) {
          const { error } = await sb.rpc('admin_set_ban', {
            target_user_id: p.id,
            banned: false,
            reason: '',
            freeze_days: 0
          });
          if (error) { showToast('Ошибка', error.message); return; }
          showToast('Аккаунт', `${uname} разблокирован`);
        } else {
          const reason = prompt(`Причина блокировки ${uname}:`, 'Нарушение правил');
          if (reason === null) return;
          const { error } = await sb.rpc('admin_set_ban', {
            target_user_id: p.id,
            banned: true,
            reason,
            freeze_days: 0
          });
          if (error) { showToast('Ошибка', error.message); return; }
          showToast('Аккаунт', `${uname} заблокирован`);
        }
        await loadAllProfiles();
        await loadAdminStats();
        renderAdminUsers();
      };

      actions.appendChild(freezeBtn);
      actions.appendChild(banBtn);
    }

    card.appendChild(actions);
    container.appendChild(card);
  });
}

function renderAdminRooms() {
  const container = el('adm-rooms-list');
  if (!container) return;
  const q = (el('adm-room-search')?.value || '').trim().toLowerCase();
  const pool = state.allRooms.length ? state.allRooms : state.rooms;
  const list = pool
    .filter((r) => r.is_channel || r.is_group)
    .filter((r) => {
      if (!q) return true;
      return (r.name || '').toLowerCase().includes(q) || (r.channel_username || '').toLowerCase().includes(q);
    });

  container.innerHTML = '';
  if (!list.length) {
    const empty = document.createElement('div');
    empty.className = 'muted small-text';
    empty.textContent = 'Каналы и группы не найдены';
    container.appendChild(empty);
    return;
  }

  list.forEach((r) => {
    const sys = isSystemChannel(r);
    const card = document.createElement('div');
    card.className = 'admin-item';

    const top = document.createElement('div');
    top.className = 'admin-item-top';
    const av = document.createElement('div');
    av.className = 'avatar tiny';
    renderAvatar(av, sys ? { ...r, avatar_color: r.avatar_color || '#7c3aed', avatar_emoji: r.avatar_emoji || 'T' } : r, r.name);

    const meta = document.createElement('div');
    meta.className = 'admin-item-meta';
    const title = document.createElement('div');
    title.className = 'member-row-name';
    title.textContent = sys ? 'Trebs Chat' : (r.name || 'Без названия');
    const sub = document.createElement('div');
    sub.className = 'muted small-text';
    const kind = sys ? 'Системный канал' : (r.is_channel ? (r.is_public ? 'Публичный канал' : 'Приватный канал') : 'Группа');
    const link = r.channel_username ? ` • @${r.channel_username.replace(/^@/, '')}` : '';
    sub.textContent = `${kind}${link} • ${(r.members || []).length} участн.`;
    meta.appendChild(title);
    meta.appendChild(sub);
    top.appendChild(av);
    top.appendChild(meta);
    card.appendChild(top);

    const actions = document.createElement('div');
    actions.className = 'admin-item-actions';

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'secondary-btn small';
    openBtn.textContent = 'Открыть';
    openBtn.onclick = async () => {
      closeModal('admin-modal');
      await selectRoom(r.id);
    };
    actions.appendChild(openBtn);

    const setBtn = document.createElement('button');
    setBtn.type = 'button';
    setBtn.className = 'secondary-btn small';
    setBtn.textContent = 'Настроить';
    setBtn.onclick = () => {
      closeModal('admin-modal');
      if (r.is_channel) openChannelSettings(r.id);
      else openGroupSettings(r.id);
    };
    actions.appendChild(setBtn);

    if (!sys) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'danger-btn soft small';
      delBtn.textContent = 'Удалить';
      delBtn.onclick = async () => {
        if (!confirm(`Удалить "${r.name || 'комнату'}"?`)) return;
        const { error } = await sb.rpc('admin_delete_room', { target_room_id: r.id });
        if (error) { showToast('Ошибка', error.message); return; }
        if (state.activeRoomId === r.id) {
          state.activeRoomId = null;
          el('active-chat').classList.add('hidden');
          el('empty-state').classList.remove('hidden');
        }
        await loadRooms();
        await loadAdminStats();
        renderAdminRooms();
        showToast('Админ-панель', 'Комната удалена');
      };
      actions.appendChild(delBtn);
    }

    card.appendChild(actions);
    container.appendChild(card);
  });
}

async function openAdminModal() {
  if (!isOwnerAdmin()) {
    showToast('Доступ запрещён', 'Админ-панель доступна только владельцу');
    return;
  }
  await loadAllProfiles();
  await loadRooms();
  await loadAdminStats();
  renderAdminUsers();
  renderAdminRooms();
  openModal('admin-modal');
}

function initTrebs0033Bindings() {
  if (el('auth-proxy-btn')) el('auth-proxy-btn').onclick = openProxyModal;
  if (el('settings-proxy-btn')) {
    el('settings-proxy-btn').onclick = () => {
      closeModal('settings-modal');
      openProxyModal();
    };
  }

  if (el('proxy-ping-btn')) {
    el('proxy-ping-btn').onclick = async () => {
      const url = (el('proxy-url-input')?.value || '').trim();
      const status = el('proxy-status-msg');
      if (status) status.textContent = 'Проверяю соединение...';
      const res = await checkEndpointPing(url || SUPABASE_URL);
      if (status) {
        status.textContent = res.ok ? `Сервер доступен • ${res.ms} мс` : `Ошибка: ${res.error}`;
      }
    };
  }

  if (el('proxy-save-btn')) {
    el('proxy-save-btn').onclick = () => {
      const raw = (el('proxy-url-input')?.value || '').trim().replace(/\/+$/, '');
      if (!raw) {
        localStorage.removeItem('trebs_proxy_url');
      } else if (!/^https?:\/\//i.test(raw)) {
        if (el('proxy-status-msg')) el('proxy-status-msg').textContent = 'Укажите полный адрес, начиная с https://';
        return;
      } else {
        localStorage.setItem('trebs_proxy_url', raw);
      }
      location.reload();
    };
  }

  if (el('proxy-reset-btn')) {
    el('proxy-reset-btn').onclick = () => {
      localStorage.removeItem('trebs_proxy_url');
      location.reload();
    };
  }

  if (el('banned-logout-btn')) {
    el('banned-logout-btn').onclick = async () => {
      await sb.auth.signOut();
      location.reload();
    };
  }

  if (el('mobile-back-btn')) {
    el('mobile-back-btn').onclick = () => {
      closeMobileChat();
      setMobileNavActive('chats');
    };
  }

  document.querySelectorAll('.mobile-nav-btn').forEach((btn) => {
    btn.onclick = () => {
      const key = btn.dataset.mnav;
      setMobileNavActive(key);
      if (key === 'chats') {
        closeMobileChat();
        const allTab = document.querySelector('.filter-tab[data-filter="all"]');
        if (allTab) allTab.click();
      } else if (key === 'contacts') {
        closeMobileChat();
        const cTab = document.querySelector('.filter-tab[data-filter="contacts"]');
        if (cTab) cTab.click();
      } else if (key === 'wallet') {
        el('wallet-btn')?.click();
      } else if (key === 'settings') {
        el('settings-btn')?.click();
      }
    };
  });

  if (el('group-settings-btn')) el('group-settings-btn').onclick = () => openGroupSettings();
  if (el('gs-banner-color')) el('gs-banner-color').oninput = previewGroupBannerGradient;
  if (el('gs-banner-color-2')) el('gs-banner-color-2').oninput = previewGroupBannerGradient;

  if (el('gs-avatar-btn')) el('gs-avatar-btn').onclick = () => el('gs-avatar-file')?.click();
  if (el('gs-avatar-file')) {
    el('gs-avatar-file').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file || !state.activeRoomId) return;
      const roomId = state.activeRoomId;
      const animated = await isAnimatedMedia(file);
      const saveGrAvatar = async (finalFile) => {
        const url = await uploadToBucket(finalFile, 'channels');
        if (url) {
          await sb.from('rooms').update({ avatar_url: url }).eq('id', roomId);
          await loadRooms();
          openGroupSettings(roomId);
          showToast('Группа', 'Аватар группы обновлён');
        }
      };
      if (animated) await saveGrAvatar(file);
      else openImageCropper(file, { title: 'Позиция аватара группы', shape: 'circle', outW: 512, outH: 512 }, saveGrAvatar);
      e.target.value = '';
    };
  }

  if (el('gs-banner-btn')) el('gs-banner-btn').onclick = () => el('gs-banner-file')?.click();
  if (el('gs-banner-file')) {
    el('gs-banner-file').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file || !state.activeRoomId) return;
      const roomId = state.activeRoomId;
      const animated = await isAnimatedMedia(file);
      const saveGrBanner = async (finalFile) => {
        const url = await uploadToBucket(finalFile, 'channels');
        if (url) {
          await sb.from('rooms').update({ banner_url: url }).eq('id', roomId);
          await loadRooms();
          openGroupSettings(roomId);
          showToast('Группа', 'Баннер группы обновлён');
        }
      };
      if (animated) await saveGrBanner(file);
      else openImageCropper(file, { title: 'Позиция баннера группы', shape: 'banner', outW: 1200, outH: 400 }, saveGrBanner);
      e.target.value = '';
    };
  }

  if (el('gs-bg-btn')) el('gs-bg-btn').onclick = () => el('gs-bg-file')?.click();
  if (el('gs-bg-file')) {
    el('gs-bg-file').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file || !state.activeRoomId) return;
      const roomId = state.activeRoomId;
      const animated = await isAnimatedMedia(file);
      const saveGrBg = async (finalFile) => {
        const url = await uploadToBucket(finalFile, 'channels');
        if (url) {
          await sb.from('rooms').update({ profile_bg: url }).eq('id', roomId);
          await loadRooms();
          openGroupSettings(roomId);
          showToast('Группа', 'Фон группы обновлён');
        }
      };
      if (animated) await saveGrBg(file);
      else openImageCropper(file, { title: 'Позиция фона группы', shape: 'bg', outW: 900, outH: 1200 }, saveGrBg);
      e.target.value = '';
    };
  }

  if (el('gs-bg-remove-btn')) {
    el('gs-bg-remove-btn').onclick = async () => {
      if (!state.activeRoomId) return;
      await sb.from('rooms').update({ profile_bg: null }).eq('id', state.activeRoomId);
      await loadRooms();
      openGroupSettings(state.activeRoomId);
      showToast('Группа', 'Фон группы сброшен');
    };
  }

  if (el('gs-add-member-btn')) el('gs-add-member-btn').onclick = addGroupMemberByUsername;
  if (el('gs-add-username')) {
    el('gs-add-username').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addGroupMemberByUsername();
      }
    });
  }

  if (el('gs-save-btn')) {
    el('gs-save-btn').onclick = async () => {
      if (!state.activeRoomId) return;
      const curRoom = state.rooms.find((r) => r.id === state.activeRoomId) || state.allRooms.find((r) => r.id === state.activeRoomId);
      const bc1 = el('gs-banner-color')?.value || '#7c3aed';
      const bc2 = el('gs-banner-color-2')?.value || '#ec4899';
      const payload = {
        name: el('gs-name')?.value.trim() || curRoom?.name || 'Группа',
        description: el('gs-desc')?.value.trim() || '',
        avatar_color: el('gs-avatar-color')?.value || '#7c3aed',
        banner_color: bc1 === bc2 ? bc1 : `${bc1},${bc2}`
      };
      if (!/^https?:\/\//i.test(curRoom?.profile_bg || '')) {
        const g1 = el('gs-bg-1')?.value || '#140d24';
        const g2 = el('gs-bg-2')?.value || '#1d1433';
        payload.profile_bg = g1 === g2 ? g1 : `${g1},${g2}`;
      }
      const { error } = await sb.from('rooms').update(payload).eq('id', state.activeRoomId);
      if (error) { showToast('Ошибка', error.message); return; }
      await loadRooms();
      openGroupSettings(state.activeRoomId);
      showToast('Группа', 'Настройки сохранены');
    };
  }

  if (el('gs-leave-btn')) {
    el('gs-leave-btn').onclick = async () => {
      if (!state.activeRoomId) return;
      if (!confirm('Выйти из этой группы?')) return;
      await sb.from('room_members').delete().eq('room_id', state.activeRoomId).eq('user_id', state.user.id);
      state.activeRoomId = null;
      closeModal('group-settings-modal');
      closeMobileChat();
      el('active-chat').classList.add('hidden');
      el('empty-state').classList.remove('hidden');
      await loadRooms();
      showToast('Группа', 'Вы вышли из группы');
    };
  }

  if (el('gs-delete-btn')) {
    el('gs-delete-btn').onclick = async () => {
      if (!state.activeRoomId) return;
      if (!confirm('Удалить эту группу навсегда?')) return;
      const roomId = state.activeRoomId;
      const { error } = isOwnerAdmin()
        ? await sb.rpc('admin_delete_room', { target_room_id: roomId })
        : await sb.from('rooms').delete().eq('id', roomId);
      if (error) { showToast('Ошибка', error.message); return; }
      state.activeRoomId = null;
      closeModal('group-settings-modal');
      closeMobileChat();
      el('active-chat').classList.add('hidden');
      el('empty-state').classList.remove('hidden');
      await loadRooms();
      showToast('Группа', 'Группа удалена');
    };
  }

  if (el('open-admin-btn')) el('open-admin-btn').onclick = openAdminModal;
  if (el('settings-admin-btn')) {
    el('settings-admin-btn').onclick = () => {
      closeModal('settings-modal');
      openAdminModal();
    };
  }

  document.querySelectorAll('.adm-tab').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('.adm-tab').forEach((b) => b.classList.toggle('active', b === btn));
      const t = btn.dataset.admtab;
      if (el('adm-tab-users')) el('adm-tab-users').classList.toggle('hidden', t !== 'users');
      if (el('adm-tab-rooms')) el('adm-tab-rooms').classList.toggle('hidden', t !== 'rooms');
      if (el('adm-tab-tools')) el('adm-tab-tools').classList.toggle('hidden', t !== 'tools');
    };
  });

  if (el('adm-user-search')) el('adm-user-search').oninput = renderAdminUsers;
  if (el('adm-room-search')) el('adm-room-search').oninput = renderAdminRooms;

  if (el('adm-refresh-btn')) {
    el('adm-refresh-btn').onclick = async () => {
      await loadAllProfiles();
      await loadRooms();
      await loadAdminStats();
      renderAdminUsers();
      renderAdminRooms();
      showToast('Админ-панель', 'Данные обновлены');
    };
  }

  if (el('adm-broadcast-btn')) {
    el('adm-broadcast-btn').onclick = async () => {
      const text = (el('adm-broadcast-text')?.value || '').trim();
      if (!text) return;
      const pool = state.allRooms.length ? state.allRooms : state.rooms;
      const sysRoom = pool.find((r) => isSystemChannel(r));
      if (!sysRoom) {
        showToast('Ошибка', 'Системный канал @TrebsChat не найден');
        return;
      }
      const { error } = await sb.from('messages').insert({
        room_id: sysRoom.id,
        user_id: state.user.id,
        username: state.profile?.username || 'Zadi',
        content: text,
        msg_type: 'text',
        is_silent: false
      });
      if (error) { showToast('Ошибка', error.message); return; }
      if (el('adm-broadcast-text')) el('adm-broadcast-text').value = '';
      showToast('Trebs Chat', 'Объявление опубликовано в @TrebsChat');
    };
  }
}