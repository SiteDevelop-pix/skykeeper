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

  let auth = null;
  let authReady = false;
  let creatingAccount = false;
  let profileUnsubscribe = null;
  let profileDoc = null;
  let profileSaveTimer = null;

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
    const serverKeys = [
      'dollars', 'totalKills', 'owned', 'questState', 'selectedVehicle',
      'ownedVehicles', 'selectedWeapon', 'ownedWeapons', 'ammoStock',
      'zrkRocketStock', 'selectedAmmoType'
    ];
    serverKeys.forEach(key => {
      if (Object.prototype.hasOwnProperty.call(serverProfile, key) &&
          serverProfile[key] !== undefined) {
        PVO.profile[key] = serverProfile[key];
      }
    });
    PVO.saveProfile();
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

    profileAccountName.textContent = user.displayName ||
      (user.isAnonymous ? translate('authAccountAnonymous') : user.email || '');
    profileAccountEmail.textContent = user.isAnonymous ? '' : user.email || '';
    profileUserId.textContent = user.uid || '';
    profileUserId.title = user.uid || '';
    if (document.activeElement !== profileName) {
      profileName.value = user.displayName || '';
    }
  }

  function mergeProfiles(serverProfile, localProfile) {
    if (!serverProfile || typeof serverProfile !== 'object') return localProfile;
    const merged = JSON.parse(JSON.stringify(serverProfile));
    merged.dollars = Math.max(
      Number.isSafeInteger(serverProfile.dollars) ? serverProfile.dollars : 0,
      Number.isSafeInteger(localProfile.dollars) ? localProfile.dollars : 0
    );
    merged.totalKills = Math.max(
      Number.isSafeInteger(serverProfile.totalKills) ? serverProfile.totalKills : 0,
      Number.isSafeInteger(localProfile.totalKills) ? localProfile.totalKills : 0
    );
    merged.owned = Object.assign({}, localProfile.owned || {}, serverProfile.owned || {});
    merged.ownedVehicles = Array.from(new Set([
      ...(Array.isArray(localProfile.ownedVehicles) ? localProfile.ownedVehicles : []),
      ...(Array.isArray(serverProfile.ownedVehicles) ? serverProfile.ownedVehicles : [])
    ]));
    merged.ownedWeapons = Array.from(new Set([
      ...(Array.isArray(localProfile.ownedWeapons) ? localProfile.ownedWeapons : []),
      ...(Array.isArray(serverProfile.ownedWeapons) ? serverProfile.ownedWeapons : [])
    ]));
    const serverSelectedWeapon = serverProfile.selectedWeapon;
    const localSelectedWeapon = localProfile.selectedWeapon;
    if (serverSelectedWeapon === 'zrk2m' && merged.ownedWeapons.includes('zrk2m')) {
      merged.selectedWeapon = 'zrk2m';
    } else if (localSelectedWeapon === 'zrk2m' && merged.ownedWeapons.includes('zrk2m')) {
      merged.selectedWeapon = 'zrk2m';
    } else if (merged.ownedWeapons.includes(serverSelectedWeapon)) {
      merged.selectedWeapon = serverSelectedWeapon;
    } else if (merged.ownedWeapons.includes(localSelectedWeapon)) {
      merged.selectedWeapon = localSelectedWeapon;
    } else {
      merged.selectedWeapon = 'machinegun';
    }
    merged.ammoStock = Object.assign({}, localProfile.ammoStock || {}, serverProfile.ammoStock || {});
    Object.keys(merged.ammoStock).forEach(key => {
      merged.ammoStock[key] = Math.max(
        Number.isSafeInteger(localProfile.ammoStock && localProfile.ammoStock[key])
          ? localProfile.ammoStock[key] : 0,
        Number.isSafeInteger(serverProfile.ammoStock && serverProfile.ammoStock[key])
          ? serverProfile.ammoStock[key] : 0
      );
    });
    merged.zrkRocketStock = Math.max(
      Number.isSafeInteger(serverProfile.zrkRocketStock) ? serverProfile.zrkRocketStock : 0,
      Number.isSafeInteger(localProfile.zrkRocketStock) ? localProfile.zrkRocketStock : 0
    );
    return merged;
  }

  function queueServerProfileSave() {
    if (!profileDoc) return;
    if (profileSaveTimer) window.clearTimeout(profileSaveTimer);
    profileSaveTimer = window.setTimeout(() => {
      profileDoc.set({
        profile: PVO.profile,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true }).catch(error => {
        console.error('Could not save Sky Keeper profile to Firestore:', error);
      });
    }, 500);
  }

  async function syncServerProfile(uid) {
    if (!firebase.firestore) return;
    profileDoc = firebase.firestore().collection('profiles').doc(uid);
    const localProfile = JSON.parse(JSON.stringify(PVO.profile));
    try {
      const snapshot = await profileDoc.get();
      let profileToUse = localProfile;
      if (snapshot.exists) {
        const serverProfile = snapshot.data() && snapshot.data().profile;
        profileToUse = mergeProfiles(serverProfile, localProfile);
      }
      PVO.profile = profileToUse;
      PVO.saveProfile();
      await profileDoc.set({
        profile: PVO.profile,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      const localSaveProfile = PVO.saveProfile;
      PVO.saveProfile = function () {
        localSaveProfile();
        queueServerProfileSave();
      };
      if (PVO.updateMoneyUI) PVO.updateMoneyUI();
    } catch (error) {
      console.error('Could not synchronize Sky Keeper profile:', error);
    }
  }

  async function handleAuthState(user) {
    authReady = true;
    setAuthControlsDisabled(false);
    clearAuthError();
    if (profileUnsubscribe) {
      profileUnsubscribe();
      profileUnsubscribe = null;
    }
    if (user) {
      hideAuthScreen();
      renderProfile();
      if (PVO.activateProfileForUid) PVO.activateProfileForUid(user.uid);
      await syncServerProfile(user.uid);
    } else {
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

  profileSignOut.addEventListener('click', async () => {
    if (!auth) return;
    profileSignOut.disabled = true;
    try {
      if (PVO.state) {
        PVO.state.playing = false;
        PVO.state.firing = false;
        PVO.state.zoomed = false;
        PVO.clearTouchMovement();
      }
      if (PVO.sound) PVO.sound.stopAll();
      if (PVO.endMission && PVO.state && PVO.state.missionStarted) PVO.endMission();
      if (isNativeApp()) {
        const FirebaseAuthentication = getNativeFirebaseAuthentication();
        if (FirebaseAuthentication) {
          await FirebaseAuthentication.signOut();
        }
      }
      await auth.signOut();
      showProfileFeedback('', false);
    } catch (error) {
      console.error('Firebase sign-out failed:', error);
      showProfileFeedback(translate(authErrorKey(error)), true);
    } finally {
      profileSignOut.disabled = false;
    }
  });

  PVO.auth = { renderProfile, refreshLanguage: updateAuthMode };
  updateAuthMode();
  initializeAuth();
})(window.PVO);
