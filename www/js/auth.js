window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  const authScreen = document.getElementById('auth-screen');
  const authContent = document.getElementById('auth-content');
  const authForm = document.getElementById('auth-form');
  const authEmail = document.getElementById('auth-email');
  const authPassword = document.getElementById('auth-password');
  const authSubmit = document.getElementById('auth-submit');
  const authSubmitLabel = document.getElementById('auth-submit-label');
  const authGoogle = document.getElementById('auth-google');
  const authAnonymous = document.getElementById('auth-anonymous');
  const authModeToggle = document.getElementById('auth-mode-toggle');
  const authModeLabel = document.getElementById('auth-mode-label');
  const authError = document.getElementById('auth-error');
  const profileName = document.getElementById('profile-name');
  const profileAccountName = document.getElementById('profile-account-name');
  const profileAccountEmail = document.getElementById('profile-account-email');
  const profileUserId = document.getElementById('profile-user-id');
  const profileCopyUid = document.getElementById('profile-copy-uid');
  const profileFeedback = document.getElementById('profile-account-feedback');
  const profileSaveName = document.getElementById('profile-save-name');
  const profileSignOut = document.getElementById('profile-sign-out');
  const garageVipStatus = document.getElementById('garage-vip-status');
  const garageVipError = document.getElementById('garage-vip-error');
  const paymentOverlay = document.getElementById('payment-overlay');
  const paymentCancel = document.getElementById('payment-cancel');
  const paymentWarning = document.getElementById('payment-warning');
  const paymentWarningOk = document.getElementById('payment-warning-ok');
  const vipPurchaseNotice = document.getElementById('vip-purchase-notice');

  let auth = null;
  let database = null;
  let authReady = false;
  let creatingAccount = false;
  let profileUnsubscribe = null;
  let profileDoc = null;
  let profilePendingKey = null;
  let backgroundProfileSaveTimer = null;
  let urgentProfileSaveTimer = null;
  let profileDirty = false;
  let profileSyncInProgress = false;
  let profileUid = null;
  let profileSyncRevision = 0;
  let vipUnsubscribe = null;
  let vipPollTimer = null;
  let vipStatusRef = null;
  let vipStatusHandler = null;
  let vipInitialStatusResolve = null;
  let vipStatusReady = false;
  let isVip = false;
  let awaitingVipPayment = false;
  let payWindow = null;
  let vipNoticeTimer = null;
  let vipWarningTimer = null;
  let vipWarningCountdown = null;
  const PROFILE_PENDING_KEY_PREFIX = 'pvo_profile_pending_v1:';
  const PROFILE_SYNCED_KEY_PREFIX = 'pvo_profile_synced_v1:';
  const BACKGROUND_SAVE_INTERVAL_MS = 30000;
  const URGENT_SAVE_DELAY_MS = 1000;
  const localSaveProfile = PVO.saveProfileLocally || PVO.saveProfile;

  PVO.saveProfile = function (priority) {
    if (PVO.recordingMode) return localSaveProfile();
    if (profileDoc && auth?.currentUser?.uid===profileUid) queueServerProfileSave(priority);
  };

  function isNativeApp() {
    return !!(
      window.Capacitor &&
      typeof window.Capacitor.isNativePlatform === 'function' &&
      window.Capacitor.isNativePlatform()
    );
  }

  function getNativeFirebaseAuthentication() {
    return window.Capacitor &&
      window.Capacitor.Plugins &&
      window.Capacitor.Plugins.FirebaseAuthentication;
  }

  function applyServerProfile(serverProfile) {
    if (!serverProfile || typeof serverProfile !== 'object') return;
    const spawnGiftClaimed = PVO.profile.spawnGiftClaimed === true ||
      serverProfile.spawnGiftClaimed === true;
    const serverKeys = [
      'dollars', 'totalKills', 'owned', 'questState', 'selectedVehicle',
      'ownedVehicles', 'selectedWeapon', 'ownedWeapons', 'ammoStock',
      'zrkRocketStock', 'strela10RocketStock', 'selectedAmmoType',
      'spawnGiftClaimed', 'selectedCamouflage', 'ownedCamouflages', 'ownedKits', 'vehicleLooks', 'garageHome'
    ];
    serverKeys.forEach(key => {
      if (Object.prototype.hasOwnProperty.call(serverProfile, key) &&
          serverProfile[key] !== undefined) {
        PVO.profile[key] = serverProfile[key];
      }
    });
    PVO.profile.spawnGiftClaimed = spawnGiftClaimed;
    PVO.profile.ownedCamouflages = Array.isArray(PVO.profile.ownedCamouflages)
      ? Array.from(new Set(PVO.profile.ownedCamouflages.filter(id => typeof id === 'string')))
      : ['standard'];
    if (!PVO.profile.ownedCamouflages.includes('standard')) {
      PVO.profile.ownedCamouflages.unshift('standard');
    }
    if (!PVO.profile.ownedCamouflages.includes(PVO.profile.selectedCamouflage)) {
      PVO.profile.selectedCamouflage = 'standard';
    }
    PVO.profile.ownedKits=PVO.normalizeKits(PVO.profile);
    PVO.profile.garageHome=PVO.homeState(PVO.profile);
    PVO.profile.vehicleLooks = PVO.normalizeLooks(PVO.profile);
    PVO.profile.selectedCamouflage = PVO.getLook().paint;
    ['zrkRocketStock', 'strela10RocketStock'].forEach(key => {
      PVO.profile[key] = Number.isSafeInteger(PVO.profile[key]) && PVO.profile[key] > 0
        ? PVO.profile[key]
        : 0;
    });
    localSaveProfile();
    if (PVO.updateMoneyUI) PVO.updateMoneyUI();
  }

  PVO.applyServerProfile = applyServerProfile;

  function translate(key) {
    return typeof PVO.t === 'function' ? PVO.t(key) : key;
  }

  function showAuthError(message) {
    authError.textContent = message;
    authError.hidden = false;
  }

  function showAuthErrorKey(key) {
    showAuthError(translate(key));
  }

  function clearAuthError() {
    authError.textContent = '';
    authError.hidden = true;
  }

  function showVipNotice(message) {
    vipPurchaseNotice.textContent = message;
    vipPurchaseNotice.hidden = false;
    window.clearTimeout(vipNoticeTimer);
    vipNoticeTimer = window.setTimeout(() => {
      vipPurchaseNotice.hidden = true;
    }, 5000);
  }

  function closePaymentWindow() {
    const windowToClose = payWindow;
    payWindow = null;
    if (!windowToClose) return;
    try {
      windowToClose.close();
    } catch (error) {
      console.warn('Could not close the Monobank payment window:', error);
    }
  }

  function closePaymentOverlay() {
    awaitingVipPayment = false;
    window.clearTimeout(vipPollTimer);
    vipPollTimer = null;
    paymentOverlay.hidden = true;
  }

  function closePaymentWarning() {
    if (vipWarningCountdown) window.clearInterval(vipWarningCountdown);
    vipWarningCountdown = null;
    paymentWarning.hidden = true;
  }

  function openPaymentWarning(payUrl) {
    closePaymentWarning();
    paymentWarning.dataset.payUrl = payUrl;
    paymentWarning.hidden = false;
    paymentWarningOk.disabled = true;
    let seconds = 3;
    paymentWarningOk.textContent = `${translate('vipWarningOk')} (${seconds})`;
    vipWarningCountdown = window.setInterval(() => {
      seconds -= 1;
      if (seconds > 0) {
        paymentWarningOk.textContent = `${translate('vipWarningOk')} (${seconds})`;
        return;
      }
      window.clearInterval(vipWarningCountdown);
      vipWarningCountdown = null;
      paymentWarningOk.disabled = false;
      paymentWarningOk.textContent = translate('vipWarningOk');
    }, 1000);
  }

  function startVipPayment() {
    const payUrl = paymentWarning.dataset.payUrl;
    closePaymentWarning();
    if (!payUrl) return;
    payWindow = window.open(payUrl, '_blank');
    if (!payWindow) {
      showVipNotice(translate('vipPopupBlocked'));
      return;
    }
    PVO.sound.init();
    awaitingVipPayment = true;
    paymentOverlay.hidden = false;
    scheduleVipStatusPoll();
  }

  function updateVipUI() {
    PVO.isVip = isVip;
    PVO.vipStatusReady = vipStatusReady;
    if (PVO.shop && PVO.shop.renderGarage) PVO.shop.renderGarage();
  }

  function stopVipListener() {
    window.clearTimeout(vipPollTimer);
    vipPollTimer = null;
    vipStatusRef = null;
    vipStatusHandler = null;
    if (vipInitialStatusResolve) {
      const resolveInitialStatus = vipInitialStatusResolve;
      vipInitialStatusResolve = null;
      resolveInitialStatus(false);
    }
    if (vipUnsubscribe) {
      vipUnsubscribe();
      vipUnsubscribe = null;
    }
  }

  function scheduleVipStatusPoll() {
    if (!awaitingVipPayment || !vipStatusRef || !vipStatusHandler) return;
    window.clearTimeout(vipPollTimer);
    vipPollTimer = window.setTimeout(() => {
      vipPollTimer = null;
      const statusRef = vipStatusRef;
      const statusHandler = vipStatusHandler;
      if (!awaitingVipPayment || !statusRef || !statusHandler) return;
      statusRef.once('value').then(snapshot => {
        statusHandler(snapshot);
        if (awaitingVipPayment) scheduleVipStatusPoll();
      }, error => {
        console.error('Could not refresh the Sky Keeper VIP status:', error);
        if (awaitingVipPayment) scheduleVipStatusPoll();
      });
    }, 5000);
  }

  function listenForVip(user) {
    stopVipListener();
    let resolveInitialStatus;
    const initialStatus = new Promise(resolve => {
      resolveInitialStatus = resolve;
    });
    vipInitialStatusResolve = resolveInitialStatus;
    const settleInitialStatus = value => {
      if (!vipInitialStatusResolve) return;
      const resolve = vipInitialStatusResolve;
      vipInitialStatusResolve = null;
      resolve(value);
    };
    vipStatusReady = false;
    isVip = false;
    garageVipStatus.hidden = true;
    garageVipError.hidden = true;
    updateVipUI();

    if (!user) {
      settleInitialStatus(false);
      return initialStatus;
    }
    if (!database) {
      garageVipError.textContent = translate('vipStatusError');
      garageVipError.hidden = false;
      settleInitialStatus(false);
      return initialStatus;
    }

    const vipUid = String(user.uid).toLowerCase();
    const vipRef = database.ref(`users/${vipUid}/isVip`);
    const onValue = snapshot => {
      if (!auth || !auth.currentUser || auth.currentUser.uid !== user.uid) return;
      const hadVipSnapshot = vipStatusReady;
      vipStatusReady = true;
      isVip = snapshot.val() === true;
      settleInitialStatus(isVip);
      garageVipError.hidden = true;
      if (isVip && !Array.isArray(PVO.profile.ownedVehicles)) {
        PVO.profile.ownedVehicles = ['standard'];
      }
      if (isVip && !PVO.profile.ownedVehicles.includes('strela10')) {
        PVO.profile.ownedVehicles.push('strela10');
        PVO.saveProfile('urgent');
      }
      updateVipUI();
      if (!isVip) return;

      const paymentWasPending = awaitingVipPayment;
      stopVipListener();
      closePaymentWindow();
      closePaymentOverlay();
      if (hadVipSnapshot || paymentWasPending) {
        showVipNotice(translate('vipActivated'));
        PVO.sound.playVipPurchase();
      }
    };
    vipStatusRef = vipRef;
    vipStatusHandler = onValue;
    const onError = error => {
      console.error('Could not listen for the Sky Keeper VIP status:', error);
      settleInitialStatus(false);
      const paymentWasPending = awaitingVipPayment;
      vipStatusReady = false;
      isVip = false;
      garageVipError.textContent = translate('vipStatusError');
      garageVipError.hidden = false;
      updateVipUI();
      if (paymentWasPending) {
        console.warn('Waiting for VIP status; Realtime Database read access is denied.');
      }
    };

    vipRef.on('value', onValue, onError);
    vipUnsubscribe = () => vipRef.off('value', onValue);
    return initialStatus;
  }

  function purchaseVip() {
    const user = auth && auth.currentUser;
    if (!user) {
      revealAuthScreen();
      showAuthError(translate('vipLoginRequired'));
      return;
    }
    if (isVip) {
      updateVipUI();
      return;
    }
    if (!database || !vipStatusReady) {
      garageVipError.textContent = translate('vipStatusError');
      garageVipError.hidden = false;
      return;
    }

    const vipUid = String(user.uid).toLowerCase();
    const payUrl = `https://send.monobank.ua/jar/2jUS4X2M9k?a=${PVO.VIP_PRICE_UAH}&t=${encodeURIComponent(vipUid)}`;
    openPaymentWarning(payUrl);
  }
  PVO.purchaseVip = purchaseVip;

  paymentWarningOk.addEventListener('click', () => {
    if (paymentWarningOk.disabled) return;
    startVipPayment();
  });

  paymentCancel.addEventListener('click', () => {
    closePaymentWindow();
    closePaymentOverlay();
  });

  function setAuthControlsDisabled(disabled) {
    authContent.querySelectorAll('input, button').forEach(control => {
      control.disabled = disabled;
    });
  }

  function revealAuthScreen() {
    document.body.classList.remove('auth-pending');
    authScreen.classList.remove('is-hidden');
    if (PVO.ui) PVO.ui.hideLoading();
  }

  function hideAuthScreen() {
    authScreen.classList.add('is-hidden');
    document.body.classList.remove('auth-pending');
    if (PVO.ui) PVO.ui.hideLoading();
  }

  function updateAuthMode() {
    authSubmitLabel.textContent = translate(creatingAccount ? 'authCreateAccount' : 'authSignIn');
    authModeLabel.textContent = translate(creatingAccount ? 'authHaveAccount' : 'authNeedAccount');
    authPassword.autocomplete = creatingAccount ? 'new-password' : 'current-password';
  }

  function authErrorKey(error) {
    const code = error && error.code;
    const errors = {
      'auth/invalid-email': 'authErrorInvalidEmail',
      'auth/weak-password': 'authErrorWeakPassword',
      'auth/email-already-in-use': 'authErrorEmailInUse',
      'auth/credential-already-in-use': 'authErrorEmailInUse',
      'auth/wrong-password': 'authErrorCredential',
      'auth/user-not-found': 'authErrorCredential',
      'auth/invalid-credential': 'authErrorCredential',
      'auth/unauthorized-domain': 'authErrorDomain',
      'auth/operation-not-allowed': 'authErrorProvider',
      'auth/network-request-failed': 'authErrorNetwork',
      'auth/popup-blocked': 'authErrorPopup',
      'auth/popup-closed-by-user': 'authErrorPopupClosed',
      'auth/cancelled-popup-request': 'authErrorPopupClosed',
      'auth/too-many-requests': 'authErrorRate',
      'auth/timeout': 'authErrorNetwork'
    };
    return errors[code] || 'authErrorGeneric';
  }

  function showProfileFeedback(message, isError) {
    profileFeedback.textContent = message;
    profileFeedback.hidden = !message;
    profileFeedback.classList.toggle('error', !!isError);
  }

  function renderProfile() {
    const user = auth && auth.currentUser;
    if (!user) {
      profileAccountName.textContent = '';
      profileAccountEmail.textContent = '';
      profileUserId.textContent = '';
      profileName.value = '';
      return;
    }

    linkGuest.hidden=!user.isAnonymous;
    linkGuest.style.display=user.isAnonymous?'':'none';
    profileAccountName.textContent = user.displayName ||
      (user.isAnonymous ? translate('authAccountAnonymous') : user.email || '');
    profileAccountEmail.textContent = user.isAnonymous ? '' : user.email || '';
    profileUserId.textContent = user.uid || '';
    profileUserId.title = user.uid || '';
    if (document.activeElement !== profileName) {
      profileName.value = user.displayName || '';
    }
  }

  function mergeQuestPeriod(serverPeriod, localPeriod, preferLocal) {
    if (!serverPeriod) return localPeriod;
    if (!localPeriod) return serverPeriod;
    if (Number.isFinite(serverPeriod.expiresAt) &&
        Number.isFinite(localPeriod.expiresAt) &&
        serverPeriod.expiresAt !== localPeriod.expiresAt) {
      return serverPeriod.expiresAt > localPeriod.expiresAt ? serverPeriod : localPeriod;
    }

    const basePeriod = preferLocal ? localPeriod : serverPeriod;
    const otherPeriod = preferLocal ? serverPeriod : localPeriod;
    const otherQuests = new Map(
      (Array.isArray(otherPeriod.quests) ? otherPeriod.quests : [])
        .filter(quest => quest && quest.id)
        .map(quest => [quest.id, quest])
    );
    const quests = (Array.isArray(basePeriod.quests) ? basePeriod.quests : []).map(quest => {
      const otherQuest = quest && otherQuests.get(quest.id);
      if (!otherQuest) return quest;
      const startValues = [quest.startValue, otherQuest.startValue].filter(Number.isSafeInteger);
      const rewards = [quest.reward, otherQuest.reward].filter(Number.isSafeInteger);
      return Object.assign({}, otherQuest, quest, {
        startValue: startValues.length ? Math.min(...startValues) : quest.startValue,
        reward: rewards.length ? Math.max(...rewards) : quest.reward,
        claimed: !!(quest.claimed || otherQuest.claimed)
      });
    });
    return Object.assign({}, otherPeriod, basePeriod, { quests });
  }

  function mergeQuestState(serverState, localState, preferLocal) {
    if (!serverState) return localState;
    if (!localState) return serverState;
    const baseState = preferLocal ? localState : serverState;
    const otherState = preferLocal ? serverState : localState;
    const metrics = {};
    const metricKeys = new Set([
      ...Object.keys(serverState.metrics || {}),
      ...Object.keys(localState.metrics || {})
    ]);
    metricKeys.forEach(key => {
      const values = [serverState.metrics && serverState.metrics[key],
        localState.metrics && localState.metrics[key]].filter(Number.isFinite);
      if (values.length) metrics[key] = Math.max(...values);
    });
    return Object.assign({}, otherState, baseState, {
      metrics,
      daily: mergeQuestPeriod(serverState.daily, localState.daily, preferLocal),
      weekly: mergeQuestPeriod(serverState.weekly, localState.weekly, preferLocal),
      deck: Array.isArray(baseState.deck) ? baseState.deck : otherState.deck
    });
  }

  function mergeProfiles(serverProfile, localProfile, preferLocal, baselineProfile) {
    if (!serverProfile || typeof serverProfile !== 'object') return localProfile;
    localProfile = localProfile && typeof localProfile === 'object' ? localProfile : {};
    const merged = JSON.parse(JSON.stringify(serverProfile));
    if(preferLocal && economyChanged(localProfile,baselineProfile)) {
      for(const key of ['dollars','ammoStock','zrkRocketStock','strela10RocketStock'])
        if(key in localProfile) merged[key]=copy(localProfile[key]);
    }
    merged.totalKills = Math.max(
      Number.isSafeInteger(serverProfile.totalKills) ? serverProfile.totalKills : 0,
      Number.isSafeInteger(localProfile.totalKills) ? localProfile.totalKills : 0
    );
    merged.spawnGiftClaimed = serverProfile.spawnGiftClaimed === true ||
      localProfile.spawnGiftClaimed === true;
    const serverOwned = serverProfile.owned || {};
    const localOwned = localProfile.owned || {};
    const ownedKeys = new Set([...Object.keys(serverOwned), ...Object.keys(localOwned)]);
    merged.owned = {};
    ownedKeys.forEach(key => {
      merged.owned[key] = !!(serverOwned[key] || localOwned[key]);
    });
    merged.ownedVehicles = Array.from(new Set([
      ...(Array.isArray(localProfile.ownedVehicles) ? localProfile.ownedVehicles : []),
      ...(Array.isArray(serverProfile.ownedVehicles) ? serverProfile.ownedVehicles : [])
    ])).filter(vehicleId => vehicleId !== 'tesla');
    merged.ownedWeapons = Array.from(new Set([
      ...(Array.isArray(localProfile.ownedWeapons) ? localProfile.ownedWeapons : []),
      ...(Array.isArray(serverProfile.ownedWeapons) ? serverProfile.ownedWeapons : [])
    ]));
    merged.ownedCamouflages = Array.from(new Set([
      ...(Array.isArray(localProfile.ownedCamouflages) ? localProfile.ownedCamouflages : []),
      ...(Array.isArray(serverProfile.ownedCamouflages) ? serverProfile.ownedCamouflages : []),
      'standard'
    ]));
    const serverSelectedWeapon = serverProfile.selectedWeapon;
    const localSelectedWeapon = localProfile.selectedWeapon;
    const selectedWeapons = preferLocal
      ? [localSelectedWeapon, serverSelectedWeapon]
      : [serverSelectedWeapon, localSelectedWeapon];
    merged.selectedWeapon=selectedWeapons.find(id=>merged.ownedWeapons.includes(id)) || 'machinegun';
    merged.questState = mergeQuestState(
      serverProfile.questState,
      localProfile.questState,
      !!preferLocal
    );
    if (preferLocal) {
      merged.settings = Object.assign({}, serverProfile.settings || {}, localProfile.settings || {});
    }
    const selectedVehicle = (preferLocal
      ? [localProfile.selectedVehicle, serverProfile.selectedVehicle]
      : [serverProfile.selectedVehicle, localProfile.selectedVehicle]
    ).find(vehicle => merged.ownedVehicles.includes(vehicle));
    if (selectedVehicle) merged.selectedVehicle = selectedVehicle;
    else if (merged.selectedVehicle === 'tesla') merged.selectedVehicle = 'standard';
    merged.vehicleLooks = PVO.normalizeLooks(serverProfile);
    merged.ownedKits = [...new Set([...PVO.normalizeKits(serverProfile),...PVO.normalizeKits(localProfile)])];
    merged.garageHome = PVO.homeState(serverProfile);
    const localHome = PVO.homeState(localProfile);
    merged.garageHome.upgrades = [...new Set([...merged.garageHome.upgrades, ...localHome.upgrades])];
    for (const [id, preset] of Object.entries(localHome.presets)) {
      const prev = merged.garageHome.presets[id];
      if (!prev || preset.updated > prev.updated) merged.garageHome.presets[id] = preset;
    }
    for (const [id, look] of Object.entries(PVO.normalizeLooks(localProfile))) {
      const other = merged.vehicleLooks[id];
      if (!other || look.updated > other.updated || (preferLocal && look.updated === other.updated)) {
        merged.vehicleLooks[id] = look;
      }
    }
    merged.selectedCamouflage = merged.vehicleLooks[merged.selectedVehicle]?.paint || 'standard';
    if (preferLocal && localProfile.selectedAmmoType) {
      merged.selectedAmmoType = localProfile.selectedAmmoType;
    }
    return merged;
  }

  function profilesEqual(left, right) {
    if (left === right) return true;
    if (!left || !right || typeof left !== 'object' || typeof right !== 'object') {
      return false;
    }
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    if (leftKeys.length !== rightKeys.length) return false;
    return leftKeys.every(key =>
      Object.prototype.hasOwnProperty.call(right, key) &&
      profilesEqual(left[key], right[key])
    );
  }

  const copy = value => JSON.parse(JSON.stringify(value));
  let confirmed = null;
  let sent = null;
  let tail = Promise.resolve();
  let pendingRaw = null;

  function usable(profile) {
    const count=n=>Number.isSafeInteger(n) && n>=0;
    const record=o=>o && typeof o==='object' && !Array.isArray(o);
    return record(profile) && count(profile.dollars) &&
      Array.isArray(profile.ownedVehicles) && profile.ownedVehicles.includes('standard') &&
      ['ownedVehicles','ownedWeapons','ownedCamouflages','ownedKits'].every(key =>
        !(key in profile) || (Array.isArray(profile[key]) && profile[key].every(id=>typeof id==='string'))) &&
      ['zrkRocketStock','strela10RocketStock'].every(key=>!(key in profile) || count(profile[key])) &&
      (!('ammoStock' in profile) || (record(profile.ammoStock) && Object.values(profile.ammoStock).every(count)));
  }

  function conflict() {
    return Object.assign(new Error('Conflicting saves'),{profileConflict:true});
  }

  function checkOwnership(before,after) {
    for(const field of ['ownedVehicles','ownedWeapons','ownedCamouflages','ownedKits']) {
      for(const id of before[field]||[]) {
        if(field==='ownedVehicles' && (id==='strela10' || id==='tesla')) continue;
        if(!after[field]?.includes(id)) throw conflict();
      }
    }
    for(const id of before.garageHome?.upgrades||[])
      if(!after.garageHome?.upgrades?.includes(id)) throw conflict();
    for(const [id,owned] of Object.entries(before.owned||{}))
      if(owned && !after.owned?.[id]) throw conflict();
  }

  function checkSession(doc) {
    if (!doc || doc !== profileDoc || auth?.currentUser?.uid !== profileUid)
      throw new Error('Profile session changed');
  }

  function remember() {
    try {
      if (localStorage.getItem(profilePendingKey)!==pendingRaw) return;
      const next = profileDirty ? JSON.stringify({base:confirmed, profile:PVO.profile, sent,
        rows:PVO.purchases.batch(profileUid)}) : null;
      if (next) localStorage.setItem(profilePendingKey,next);
      else localStorage.removeItem(profilePendingKey);
      pendingRaw=next;
    } catch(error) { console.warn('Profile journal unavailable',error); }
  }

  function cacheConfirmed(value) {
    confirmed=copy(value);
    try { localStorage.setItem(PROFILE_SYNCED_KEY_PREFIX+profileUid, JSON.stringify(confirmed)); }
    catch(error) { console.warn('Profile cache unavailable',error); }
  }

  function serialize(doc,action) {
    const result=tail.then(()=>{ checkSession(doc); return action(); });
    tail=result.catch(error=>{
      if(doc===profileDoc && profileDirty && !error.profileConflict) scheduleProfileSave('background');
    });
    return result;
  }

  function economyChanged(a,b) {
    return ['dollars','ammoStock','zrkRocketStock','strela10RocketStock','spawnGiftClaimed']
      .some(k=>!profilesEqual(a[k],b[k]));
  }

  // A conflicting debit must never be guessed, clamped to zero or applied twice.
  function reconcile(remote,local,base) {
    if (!usable(remote) || !usable(local) || !usable(base)) throw new Error('Incomplete profile');
    checkOwnership(base,local);
    if (profilesEqual(remote,base)) return copy(local);
    checkOwnership(base,remote);
    if (profilesEqual(local,base)) return copy(remote);
    if (economyChanged(remote,base) && economyChanged(local,base))
      throw conflict();
    const next=mergeProfiles(remote,local,true,base);
    for(const key of ['selectedVehicle','selectedWeapon','selectedAmmoType'])
      if(remote[key] && base[key]===local[key]) next[key]=remote[key];
    next.selectedCamouflage=next.vehicleLooks[next.selectedVehicle]?.paint || 'standard';
    return next;
  }

  function clearProfileSaveTimers() {
    window.clearTimeout(backgroundProfileSaveTimer);
    window.clearTimeout(urgentProfileSaveTimer);
    backgroundProfileSaveTimer=urgentProfileSaveTimer=null;
  }

  function scheduleProfileSave(priority) {
    if (!profileDoc || profileSyncInProgress) return;
    if (priority==='urgent') {
      if (urgentProfileSaveTimer) return;
      clearProfileSaveTimers();
      urgentProfileSaveTimer=window.setTimeout(flushServerProfileSave,URGENT_SAVE_DELAY_MS);
    } else if (!urgentProfileSaveTimer && !backgroundProfileSaveTimer) {
      backgroundProfileSaveTimer=window.setTimeout(flushServerProfileSave,BACKGROUND_SAVE_INTERVAL_MS);
    }
  }

  function queueServerProfileSave(priority) {
    if (!profileDoc) return;
    profileDirty=true;
    remember();
    localSaveProfile();
    scheduleProfileSave(priority);
  }

  async function drain(doc) {
    checkSession(doc);
    clearProfileSaveTimers();
    while (profileDirty) {
      if (!sent) {
        sent={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),
          profile:copy(PVO.profile),rows:PVO.purchases.batch(profileUid)};
        remember();
      }
      const job=sent, base=confirmed;
      const saved=await doc.firestore.runTransaction(async tx=>{
        const data=(await tx.get(doc)).data();
        checkSession(doc);
        if (!usable(data?.profile)) throw new Error('Missing cloud profile');
        if (data.profileSyncId===job.id) return data.profile;
        const next=reconcile(data.profile,job.profile,base);
        checkOwnership(data.profile,next);
        if (profilesEqual(next,data.profile) && !Object.keys(job.rows).length) return next;
        const change={profile:next,profileSyncId:job.id,updatedAt:firebase.firestore.FieldValue.serverTimestamp()};
        const mergeFields=Object.keys(change);
        if(Object.keys(job.rows).length) {
          change.purchaseHistory={...data.purchaseHistory,...job.rows};
          mergeFields.push('purchaseHistory');
        }
        tx.set(doc,change,{mergeFields});
        return next;
      });
      checkSession(doc);
      const current=copy(PVO.profile);
      const latest=profilesEqual(saved,job.profile) ? current : reconcile(saved,current,job.profile);
      if(!profilesEqual(current,latest)) {
        Object.assign(PVO.profile,latest);
        PVO.updateMoneyUI?.();
      }
      if(Object.keys(job.rows).length) PVO.purchases.committed(profileUid,job.rows);
      cacheConfirmed(saved);
      sent=null;
      profileDirty=!profilesEqual(latest,saved) || !!Object.keys(PVO.purchases.batch(profileUid)).length;
      remember();
      localSaveProfile();
    }
  }

  function flushServerProfileSave() {
    if(!profileDoc || !profileDirty) return;
    const doc=profileDoc;
    serialize(doc,()=>drain(doc)).catch(error=>{
      if(doc!==profileDoc) return;
      console.warn('Cloud save pending',error);
      if(error.profileConflict) {
        showProfileFeedback('Конфликт сохранений. Закройте другие вкладки игры и перезагрузите страницу.',true);
        return;
      }
      clearProfileSaveTimers();
      scheduleProfileSave('background');
      showProfileFeedback('Облако не подтвердило сохранение. Не меняйте сайт и не очищайте данные.',true);
    });
  }

  PVO.flushProfileSave=()=>{
    const doc=profileDoc;
    return serialize(doc,()=>drain(doc));
  };

  // Rewards and normal writes must never race for the same balance.
  PVO.withProfileReward=(doc,action)=>serialize(doc,async()=>{
    await drain(doc);
    const baseline=confirmed;
    return action(profile=>{
      checkSession(doc);
      if(!profilesEqual(profile,baseline)) throw new Error('Cloud profile changed');
    });
  });

  async function syncServerProfile(uid) {
    const rev=++profileSyncRevision;
    const doc=firebase.firestore().collection('profiles').doc(uid);
    const active=()=>rev===profileSyncRevision && auth?.currentUser?.uid===uid;
    const raw=PVO.activateProfileForUid(uid);
    const key=PROFILE_PENDING_KEY_PREFIX+uid;
    const marker=localStorage.getItem(key);
    const cached=localStorage.getItem(PROFILE_SYNCED_KEY_PREFIX+uid);
    const legacy=marker && /^\d+$/.test(marker);
    let journal=marker && !legacy ? JSON.parse(marker) : null;
    const snap=await doc.get({source:'server'});
    if(!active()) return false;
    if(snap.metadata?.fromCache || snap.metadata?.hasPendingWrites) throw new Error('Cloud unavailable');
    let data=snap.data();
    if(!snap.exists) {
      const meta=auth.currentUser.metadata;
      if(raw || cached || marker || (meta?.creationTime && meta.creationTime!==meta.lastSignInTime))
        throw new Error('Existing account without cloud profile');
      data=await doc.firestore.runTransaction(async tx=>{
        const other=await tx.get(doc);
        if(!active()) throw new Error('Account changed');
        if(other.exists) return other.data();
        const initial={profile:PVO.createDefaultProfile()};
        tx.set(doc,{...initial,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
        return initial;
      });
    }
    if(!active()) return false;
    const remote=data?.profile;
    if(!usable(remote)) throw new Error('Invalid cloud profile');
    if(cached && !marker) {
      let previous;
      try { previous=JSON.parse(cached); } catch {}
      if(usable(previous)) checkOwnership(previous,remote);
    }
    if(legacy) {
      const local=JSON.parse(raw), base=JSON.parse(cached);
      if(!usable(local)) throw new Error('Invalid pending profile');
      if(!profilesEqual(remote,local)) {
        if(!usable(base)) throw conflict();
        if(local.dollars===0 && base.dollars>0 && !Object.keys(local.owned||{}).length &&
           !local.totalKills && local.ownedVehicles.length===1 && (local.ownedCamouflages||[]).length<=1 &&
           !Object.values(local.ammoStock||{}).some(Boolean) && !local.zrkRocketStock && !local.strela10RocketStock)
          throw conflict();
        journal={base,profile:local};
      }
    }
    if(marker && !legacy && !journal) throw new Error('Invalid journal');
    if(journal && (!usable(journal.base)||!usable(journal.profile) ||
        (journal.sent && !usable(journal.sent.profile)))) throw new Error('Incomplete local journal');
    if(localStorage.getItem(key)!==marker) throw new Error('Another tab updated this account');
    profileUid=uid;
    profilePendingKey=key;
    pendingRaw=marker;
    profileDoc=doc;
    profileSyncInProgress=true;
    confirmed=journal?.base || copy(remote);
    sent=journal?.sent || null;
    PVO.profile=copy(journal?.profile || remote);
    profileDirty=!!PVO.purchases.bind(uid,journal?.rows);
    if(journal) {
      profileDirty=true;
      await drain(doc);
      if(!active()) return false;
    } else cacheConfirmed(remote);
    const defaults=PVO.createDefaultProfile();
    const p=PVO.profile;
    PVO.profile={...defaults,...p,settings:{...defaults.settings,...p.settings}};
    const profile=PVO.profile;
    profile.ownedCamouflages=[...new Set(['standard',...profile.ownedCamouflages])];
    profile.ownedKits=PVO.normalizeKits(profile);
    profile.vehicleLooks=PVO.normalizeLooks(profile);
    profile.garageHome=PVO.homeState(profile);
    profile.selectedCamouflage=PVO.getLook().paint;
    if(isVip && !profile.ownedVehicles.includes('strela10')) profile.ownedVehicles.push('strela10');
    PVO.cases.setFreeTime(data.freeCase?.at || 0);
    PVO.applyExclusiveVehicleGrantsForUid?.(uid);
    PVO.quests?.activateProfile?.();
    profileSyncInProgress=false;
    if(!profilesEqual(copy(profile),confirmed) || profileDirty) {
      queueServerProfileSave('urgent');
      await PVO.flushProfileSave();
      if(!active()) return false;
    }
    remember();
    localSaveProfile();
    PVO.updateMoneyUI?.();
    return true;
  }

  window.addEventListener('online',flushServerProfileSave);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushServerProfileSave(true);
  });
  window.addEventListener('pagehide', () => flushServerProfileSave(true));

  async function handleAuthState(user) {
    profileDoc=null;
    confirmed=sent=null;
    tail=Promise.resolve();
    showProfileFeedback('',false);
    recovery.style.display='none';
    retry.hidden=true;
    retry.style.display='none';
    PVO.purchases.bind(null);
    PVO.cases.setFreeTime(null);
    PVO.daily.stop();
    authReady = true;
    setAuthControlsDisabled(false);
    clearAuthError();
    if (profileUnsubscribe) {
      profileUnsubscribe();
      profileUnsubscribe = null;
    }
    if (user) {
      setAuthControlsDisabled(true);
      profileSyncRevision += 1;
      profileSyncInProgress = false;
      clearProfileSaveTimers();
      profileDoc = null;
      profilePendingKey = null;
      profileDirty = false;
      profileUid=null;
      authScreen.classList.add('is-hidden');
      document.body.classList.add('auth-pending');
      const rev=profileSyncRevision;
      await Promise.race([listenForVip(user),new Promise(resolve=>window.setTimeout(resolve,5000))]);
      if(rev!==profileSyncRevision || auth.currentUser?.uid!==user.uid) return;
      try {
        if(!await syncServerProfile(user.uid)) return;
      } catch(error) {
        if(rev+1!==profileSyncRevision || auth.currentUser?.uid!==user.uid) return;
        revealAuthScreen();
        console.error('Cloud load stopped',error);
        clearProfileSaveTimers();
        profileDoc=profilePendingKey=profileUid=null;
        profileSyncInProgress=false;
        PVO.purchases.bind(null);
        PVO.deactivateProfileForUid();
        setAuthControlsDisabled(true);
        showAuthError('Не удалось подтвердить профиль. Данные не сброшены. Проверьте сеть и повторите вход. UID '+user.uid);
        if(error.profileConflict) {
          showAuthError('Две версии профиля. Закройте другие вкладки игры. Для сверки сохраните UID '+user.uid);
          recovery.style.display='';
          recovery.onclick=()=>restoreCloud(user.uid);
        }
        retry.disabled=false;
        retry.hidden=false;
        retry.style.display='';
        return;
      }
      if (vipStatusReady) {
        const ownedVehicles = Array.isArray(PVO.profile.ownedVehicles)
          ? PVO.profile.ownedVehicles
          : [];
        const hadStrela = ownedVehicles.includes('strela10');
        const hadStrelaSelected = PVO.profile.selectedVehicle === 'strela10';
        let profileChanged = false;
        if (isVip && !hadStrela) {
          ownedVehicles.push('strela10');
          profileChanged = true;
        }
        if (!isVip && hadStrela) {
          PVO.profile.ownedVehicles = ownedVehicles.filter(vehicleId => vehicleId !== 'strela10');
          profileChanged = true;
        }
        if (!isVip && hadStrelaSelected) {
          PVO.profile.selectedVehicle = 'standard';
          profileChanged = true;
        }
        if (profileChanged) PVO.saveProfile('urgent');
      }
      if (PVO.applySelectedVehicle && PVO.profile.selectedVehicle !== 'kraz6322') {
        PVO.applySelectedVehicle(true);
      }
      if (PVO.shop && PVO.shop.openGarage) PVO.shop.openGarage();
      if (PVO.ui.overlay.dataset.activeScreen==='main') PVO.setMenuShowcaseVehicle(PVO.profile.selectedVehicle);
      renderProfile();
      setAuthControlsDisabled(false);
      hideAuthScreen();
      const doc=profileDoc;
      PVO.daily.start(doc, database, saved=>{
        checkSession(doc);
        cacheConfirmed(saved);
        remember();
      });
    } else {
      profileSyncRevision += 1;
      profileSyncInProgress = false;
      stopVipListener();
      vipStatusReady = false;
      isVip = false;
      garageVipStatus.hidden = true;
      garageVipError.hidden = true;
      updateVipUI();
      closePaymentWindow();
      closePaymentOverlay();
      closePaymentWarning();
      clearProfileSaveTimers();
      profileDoc = null;
      profilePendingKey = null;
      profileDirty = false;
      profileUid = null;
      if (PVO.deactivateProfileForUid) PVO.deactivateProfileForUid();
      revealAuthScreen();
    }
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timeout = window.setTimeout(() => {
        script.remove();
        const error = new Error('Firebase SDK load timed out');
        error.code = 'auth/network-request-failed';
        reject(error);
      }, 8000);

      script.src = src;
      script.async = true;
      script.onload = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      script.onerror = () => {
        window.clearTimeout(timeout);
        const error = new Error('Firebase SDK failed to load');
        error.code = 'auth/network-request-failed';
        reject(error);
      };
      document.head.appendChild(script);
    });
  }

  async function initializeAuth() {
    setAuthControlsDisabled(true);

    const isLocalRecordingMode = new URLSearchParams(window.location.search).get('record') === '1' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
    if (isLocalRecordingMode) {
      PVO.recordingMode = true;
      hideAuthScreen();
      return;
    }

    if (window.location.protocol === 'file:') {
      revealAuthScreen();
      showAuthErrorKey('authLocalServerRequired');
      return;
    }

    if (!window.PVO_FIREBASE_CONFIG) {
      console.error('Firebase authentication is not configured.');
      revealAuthScreen();
      showAuthErrorKey('authErrorGeneric');
      return;
    }

    try {
      await loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
      await loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js');
      await loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js');

      if (!window.firebase || !firebase.auth) {
        throw new Error('Firebase Auth SDK is unavailable');
      }

      if (!firebase.apps.length) {
        firebase.initializeApp(window.PVO_FIREBASE_CONFIG);
      }

      auth = firebase.auth();
      try {
        await loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-database-compat.js');
        database = firebase.database();
      } catch (error) {
        console.error('Firebase Realtime Database is unavailable for VIP status:', error);
      }
      await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
      auth.onAuthStateChanged(handleAuthState, error => {
        console.error('Firebase authentication state could not be restored:', error);
        authReady = false;
        setAuthControlsDisabled(true);
        revealAuthScreen();
        showAuthErrorKey(authErrorKey(error));
      });
    } catch (error) {
      console.error('Firebase authentication initialization failed:', error);
      revealAuthScreen();
      showAuthErrorKey(authErrorKey(error));
    }
  }

  authForm.addEventListener('submit', async event => {
    event.preventDefault();
    clearAuthError();

    if (!authReady || !auth) {
      showAuthErrorKey(window.location.protocol === 'file:' ? 'authLocalServerRequired' : 'authErrorNetwork');
      return;
    }

    setAuthControlsDisabled(true);
    try {
      const email = authEmail.value.trim();
      const password = authPassword.value;
      if (creatingAccount) {
        await auth.createUserWithEmailAndPassword(email, password);
      } else {
        await auth.signInWithEmailAndPassword(email, password);
      }
    } catch (error) {
      console.error('Firebase email authentication failed:', error);
      showAuthErrorKey(authErrorKey(error));
      setAuthControlsDisabled(false);
    }
  });

  authModeToggle.addEventListener('click', () => {
    creatingAccount = !creatingAccount;
    clearAuthError();
    updateAuthMode();
  });

  authGoogle.addEventListener('click', async () => {
    clearAuthError();
    if (!authReady || !auth) {
      showAuthErrorKey('authErrorNetwork');
      return;
    }

    setAuthControlsDisabled(true);
    try {
      if (isNativeApp()) {
        const FirebaseAuthentication = getNativeFirebaseAuthentication();
        if (!FirebaseAuthentication) {
          throw new Error('NATIVE_GOOGLE_PLUGIN_NOT_AVAILABLE');
        }
        const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
        const idToken = result && result.credential && result.credential.idToken;
        if (!idToken) throw new Error('GOOGLE_ID_TOKEN_MISSING');
        const credential = firebase.auth.GoogleAuthProvider.credential(idToken);
        await auth.signInWithCredential(credential);
        return;
      }
      const provider = new firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await auth.signInWithPopup(provider);
    } catch (error) {
      console.error('Firebase Google authentication failed:', error);
      showAuthErrorKey(authErrorKey(error));
      setAuthControlsDisabled(false);
    }
  });

  authAnonymous.addEventListener('click', async () => {
    clearAuthError();
    if (!authReady || !auth) {
      showAuthErrorKey('authErrorNetwork');
      return;
    }

    setAuthControlsDisabled(true);
    try {
      await auth.signInAnonymously();
    } catch (error) {
      console.error('Firebase anonymous authentication failed:', error);
      showAuthErrorKey(authErrorKey(error));
      setAuthControlsDisabled(false);
    }
  });

  profileSaveName.addEventListener('click', async () => {
    const name = profileName.value.trim();
    if (!name || name.length > 32) {
      showProfileFeedback(translate('profileNameRequired'), true);
      return;
    }
    if (!auth || !auth.currentUser) return;

    profileSaveName.disabled = true;
    try {
      await auth.currentUser.updateProfile({ displayName: name });
      renderProfile();
      showProfileFeedback(translate('profileNameSaved'), false);
    } catch (error) {
      console.error('Firebase profile name update failed:', error);
      showProfileFeedback(translate(authErrorKey(error)), true);
    } finally {
      profileSaveName.disabled = false;
    }
  });

  profileCopyUid.addEventListener('click', async () => {
    const uid = auth && auth.currentUser ? auth.currentUser.uid : '';
    if (!uid) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(uid);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = uid;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        textarea.remove();
      }
      showProfileFeedback('UID скопирован', false);
    } catch (error) {
      console.error('Could not copy Firebase UID:', error);
      showProfileFeedback('Не удалось скопировать UID', true);
    }
  });

  const retry=document.getElementById('profile-retry');
  const recovery=document.getElementById('profile-recovery');
  function restoreCloud(uid) {
    if(auth.currentUser?.uid!==uid || !window.confirm('Загрузить серверный профиль? Несинхронизированные изменения останутся в резервной копии только в этом браузере.')) return;
    try {
      const key=PROFILE_PENDING_KEY_PREFIX+uid;
      const history='sky:purchases:'+uid;
      const backup={journal:localStorage.getItem(key),receipts:localStorage.getItem(history),
        profile:localStorage.getItem('pvo_sim_profile_v2:'+uid),base:localStorage.getItem(PROFILE_SYNCED_KEY_PREFIX+uid)};
      localStorage.setItem('sky:conflict:'+uid+':'+Date.now(),JSON.stringify(backup));
      if(backup.receipts) {
        const data=JSON.parse(backup.receipts);
        localStorage.setItem(history,JSON.stringify({...data,pending:{}}));
      }
      localStorage.removeItem(key);
      localStorage.removeItem(PROFILE_SYNCED_KEY_PREFIX+uid);
      window.location.reload();
    } catch(error) {
      showAuthError('Не удалось сохранить резервную копию. Обратитесь к администратору. UID '+uid);
    }
  }
  const verify=document.getElementById('profile-cloud');
  const linkGuest=document.getElementById('profile-link-google');
  retry.onclick=()=>window.location.reload();

  async function verifyCloud() {
    const doc=profileDoc;
    checkSession(doc);
    PVO.saveProfile('urgent');
    await PVO.flushProfileSave();
    const snap=await doc.get({source:'server'});
    checkSession(doc);
    if(snap.metadata?.fromCache || snap.metadata?.hasPendingWrites || profileDirty ||
       !profilesEqual(snap.data()?.profile,copy(PVO.profile))) throw new Error('Cloud verification failed');
  }
  verify.onclick=async()=>{
    verify.disabled=true;
    showProfileFeedback('Проверяем сохранение…',false);
    try {
      await verifyCloud();
      showProfileFeedback(auth.currentUser.isAnonymous ?
        'Сохранено. Перед переездом привяжите гостя к Google.' :
        'Сохранено в облаке · $'+PVO.profile.dollars.toLocaleString('ru-RU'),false);
    } catch(error) {
      showProfileFeedback('Сохранение не подтверждено. Не меняйте сайт и не очищайте данные.',true);
    } finally { verify.disabled=false; }
  };
  linkGuest.onclick=async()=>{
    const user=auth.currentUser;
    if(!user?.isAnonymous || !profileDoc) return;
    linkGuest.disabled=profileSignOut.disabled=true;
    try {
      const provider=new firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({prompt:'select_account'});
      await user.linkWithPopup(provider);
      if(auth.currentUser?.uid!==user.uid) return;
      renderProfile();
      await verify.onclick();
    } catch(error) {
      showProfileFeedback(['auth/credential-already-in-use','auth/email-already-in-use'].includes(error.code)
        ? 'Этот Google уже занят. Выберите другой, чтобы сохранить гостевой профиль.'
        : 'Привязка не подтверждена. Не выходите из гостевого профиля.',true);
    } finally {linkGuest.disabled=profileSignOut.disabled=false;}
  };

  profileSignOut.addEventListener('click', async () => {
    if (!auth || !profileDoc) return;
    if(auth.currentUser?.isAnonymous && !window.confirm('После выхода гостевой профиль можно потерять. Для переноса привяжите Google. Всё равно выйти?')) return;
    profileSignOut.disabled = true;
    try {
      try {
        if (PVO.state) {
          PVO.state.playing = false;
          PVO.state.firing = false;
          PVO.state.zoomed = false;
          PVO.clearTouchMovement();
        }
        if (PVO.sound && typeof PVO.sound.stopAll === 'function') PVO.sound.stopAll();
        if (PVO.endMission && PVO.state && PVO.state.missionStarted) PVO.endMission();
      } catch (error) {
        console.error('Could not stop gameplay before sign-out:', error);
      }
      try {
        await verifyCloud();
      } catch(error) {
        showProfileFeedback('Выход отменён. Облако не подтвердило сохранение. Проверьте интернет и повторите.',true);
        return;
      }
      if (isNativeApp()) {
        const FirebaseAuthentication = getNativeFirebaseAuthentication();
        if (FirebaseAuthentication) {
          try {
            FirebaseAuthentication.signOut().catch(error => {
              console.error('Native Firebase sign-out failed:', error);
            });
          } catch (error) {
            console.error('Native Firebase sign-out failed:', error);
          }
        }
      }
      await auth.signOut();
      showProfileFeedback('', false);
    } catch (error) {
      console.error('Firebase sign-out failed:', error);
      showProfileFeedback(translate('authSignOutError'), true);
    } finally {
      profileSignOut.disabled = false;
    }
  });

  PVO.auth = { renderProfile, refreshLanguage: updateAuthMode };
  updateAuthMode();
  initializeAuth();
})(window.PVO);
