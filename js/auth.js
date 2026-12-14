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
  const profileFeedback = document.getElementById('profile-account-feedback');
  const profileSaveName = document.getElementById('profile-save-name');
  const profileSignOut = document.getElementById('profile-sign-out');

  let auth = null;
  let authReady = false;
  let creatingAccount = false;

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
      profileName.value = '';
      return;
    }

    profileAccountName.textContent = user.displayName ||
      (user.isAnonymous ? translate('authAccountAnonymous') : user.email || '');
    profileAccountEmail.textContent = user.isAnonymous ? '' : user.email || '';
    if (document.activeElement !== profileName) {
      profileName.value = user.displayName || '';
    }
  }

  function handleAuthState(user) {
    authReady = true;
    setAuthControlsDisabled(false);
    clearAuthError();
    if (user) {
      hideAuthScreen();
      renderProfile();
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
      await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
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

  profileSignOut.addEventListener('click', async () => {
    if (!auth) return;
    profileSignOut.disabled = true;
    try {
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
