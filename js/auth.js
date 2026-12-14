window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  const authScreen = document.getElementById('auth-screen');
  const authLoading = document.getElementById('auth-loading');
  const authContent = document.getElementById('auth-content');
  const authError = document.getElementById('auth-error');
  const authForm = document.getElementById('auth-form');
  const authEmail = document.getElementById('auth-email');
  const authPassword = document.getElementById('auth-password');
  const authSubmit = document.getElementById('auth-submit');
  const authSubmitLabel = document.getElementById('auth-submit-label');
  const authGoogle = document.getElementById('auth-google');
  const authAnonymous = document.getElementById('auth-anonymous');
  const authModeToggle = document.getElementById('auth-mode-toggle');
  const authModeLabel = document.getElementById('auth-mode-label');
  const profileName = document.getElementById('profile-name');
  const profileAccountName = document.getElementById('profile-account-name');
  const profileAccountEmail = document.getElementById('profile-account-email');
  const profileFeedback = document.getElementById('profile-account-feedback');
  const profileSaveName = document.getElementById('profile-save-name');
  const profileSignOut = document.getElementById('profile-sign-out');
  const authControls = [authEmail, authPassword, authSubmit, authGoogle, authAnonymous, authModeToggle];
  let auth = null;
  let isCreateMode = false;

  function showAuthControls() {
    authLoading.hidden = true;
    authContent.hidden = false;
  }

  function setAuthError(message) {
    authError.textContent = message;
    authError.hidden = !message;
  }

  function setAuthControlsDisabled(disabled) {
    authControls.forEach(control => { control.disabled = disabled; });
  }

  function setAuthBusy(busy) {
    setAuthControlsDisabled(busy);
  }

  function setProfileFeedback(message, isError) {
    profileFeedback.textContent = message;
    profileFeedback.hidden = !message;
    profileFeedback.classList.toggle('error', !!isError);
  }

  function errorKey(error) {
    switch (error && error.code) {
      case 'auth/invalid-email':
        return 'authErrorInvalidEmail';
      case 'auth/weak-password':
        return 'authErrorWeakPassword';
      case 'auth/email-already-in-use':
        return 'authErrorEmailInUse';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'authErrorCredential';
      case 'auth/unauthorized-domain':
        return 'authErrorDomain';
      case 'auth/operation-not-allowed':
        return 'authErrorProvider';
      case 'auth/network-request-failed':
        return 'authErrorNetwork';
      case 'auth/popup-blocked':
        return 'authErrorPopup';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'authErrorPopupClosed';
      case 'auth/too-many-requests':
        return 'authErrorRate';
      default:
        return 'authErrorGeneric';
    }
  }

  function showAuthFailure(error) {
    console.error('Firebase authentication failed:', error);
    setAuthError(PVO.t(errorKey(error)));
  }

  function runAuthAction(action) {
    if (location.protocol === 'file:') {
      setAuthError(PVO.t('authLocalServerRequired'));
      return;
    }
    if (!auth) {
      setAuthError(PVO.t('authErrorGeneric'));
      return;
    }

    setAuthError('');
    setAuthBusy(true);
    let result;
    try {
      result = action();
    } catch (error) {
      setAuthBusy(false);
      showAuthFailure(error);
      return;
    }
    Promise.resolve(result)
      .catch(showAuthFailure)
      .finally(() => setAuthBusy(false));
  }

  function updateAuthMode() {
    authSubmitLabel.textContent = PVO.t(isCreateMode ? 'authCreateAccount' : 'authSignIn');
    authModeLabel.textContent = PVO.t(isCreateMode ? 'authHaveAccount' : 'authNeedAccount');
    authPassword.autocomplete = isCreateMode ? 'new-password' : 'current-password';
  }

  function updateAuthVisibility(user) {
    PVO.auth.user = user || null;
    authScreen.classList.toggle('is-hidden', !!user);
    PVO.ui.overlay.style.display = user ? 'flex' : 'none';
    PVO.ui.hud.style.display = 'none';

    if (user) {
      PVO.ui.showMenuScreen('main');
    } else {
      showAuthControls();
      PVO.ui.showMenuScreen('main');
    }
  }

  PVO.auth = {
    user: null,
    refreshLanguage: updateAuthMode,
    renderProfile() {
      const user = PVO.auth.user;
      if (!user) return;

      const accountName = user.displayName
        || (user.isAnonymous ? PVO.t('authAccountAnonymous') : (user.email || ''));
      profileAccountName.textContent = accountName;
      profileAccountEmail.textContent = user.isAnonymous ? PVO.t('authAnonymous') : (user.email || '');
      profileName.value = user.displayName || '';
      setProfileFeedback('', false);
    }
  };

  authForm.addEventListener('submit', event => {
    event.preventDefault();
    const email = authEmail.value.trim();
    const password = authPassword.value;
    runAuthAction(() => isCreateMode
      ? auth.createUserWithEmailAndPassword(email, password)
      : auth.signInWithEmailAndPassword(email, password));
  });

  authModeToggle.addEventListener('click', () => {
    isCreateMode = !isCreateMode;
    updateAuthMode();
    setAuthError('');
  });

  authGoogle.addEventListener('click', () => runAuthAction(() => {
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return auth.signInWithPopup(provider);
  }));

  authAnonymous.addEventListener('click', () => runAuthAction(() => auth.signInAnonymously()));

  profileSaveName.addEventListener('click', async () => {
    const user = PVO.auth.user;
    const name = profileName.value.trim();
    if (!user) return;
    if (location.protocol === 'file:') {
      setProfileFeedback(PVO.t('authLocalServerRequired'), true);
      return;
    }
    if (!name || name.length > 32) {
      setProfileFeedback(PVO.t('profileNameRequired'), true);
      return;
    }

    profileSaveName.disabled = true;
    profileSignOut.disabled = true;
    setProfileFeedback('', false);
    try {
      await user.updateProfile({ displayName: name });
      PVO.auth.renderProfile();
      setProfileFeedback(PVO.t('profileNameSaved'), false);
    } catch (error) {
      showAuthFailure(error);
      setProfileFeedback(PVO.t(errorKey(error)), true);
    } finally {
      profileSaveName.disabled = false;
      profileSignOut.disabled = false;
    }
  });

  profileSignOut.addEventListener('click', async () => {
    if (!auth) return;
    profileSaveName.disabled = true;
    profileSignOut.disabled = true;
    setProfileFeedback('', false);
    try {
      await auth.signOut();
    } catch (error) {
      showAuthFailure(error);
      setProfileFeedback(PVO.t(errorKey(error)), true);
    } finally {
      profileSaveName.disabled = false;
      profileSignOut.disabled = false;
    }
  });

  updateAuthMode();
  showAuthControls();
  setAuthControlsDisabled(true);

  if (location.protocol === 'file:') {
    setAuthError(PVO.t('authLocalServerRequired'));
    return;
  }

  if (!window.firebase || !window.PVO_FIREBASE_CONFIG) {
    setAuthControlsDisabled(true);
    setAuthError(PVO.t('authErrorGeneric'));
    console.error('Firebase SDK or web configuration is unavailable.');
    return;
  }

  try {
    if (!firebase.apps.length) firebase.initializeApp(window.PVO_FIREBASE_CONFIG);
    auth = firebase.auth();
  } catch (error) {
    setAuthControlsDisabled(true);
    showAuthFailure(error);
    return;
  }

  auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)
    .then(() => {
      setAuthControlsDisabled(false);
      auth.onAuthStateChanged(updateAuthVisibility, showAuthFailure);
    })
    .catch(error => {
      setAuthControlsDisabled(true);
      showAuthFailure(error);
    });
})(window.PVO);
