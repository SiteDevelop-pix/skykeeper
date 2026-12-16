window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  const compassCanvas = document.getElementById('compass-canvas');
  const cctx = compassCanvas.getContext('2d');
  const radarCanvas = document.getElementById('radar-canvas');
  const rctx = radarCanvas.getContext('2d');
  const hitmarkerEl = document.getElementById('hitmarker');
  const damageVig = document.getElementById('damage-vignette');
  const interactPrompt = document.getElementById('interact-prompt');

  const overlay = document.getElementById('overlay');
  const hud = document.getElementById('hud');
  const loadingScreen = document.getElementById('loading-screen');
  const loadingPercent = document.getElementById('loading-percent');
  const loadingProgressFill = document.getElementById('loading-progress-fill');
  const menuMain = document.getElementById('menu-main');
  const panelSettings = document.getElementById('panel-settings');
  const panelInventory = document.getElementById('panel-inventory');
  const panelQuests = document.getElementById('panel-quests');
  const panelProfile = document.getElementById('panel-profile');
  const panelDifficulty = document.getElementById('panel-difficulty');
  const panelAmmoSelection = document.getElementById('panel-ammo-selection');
  const panelSupport = document.getElementById('panel-support');
  const deathScreen = document.getElementById('death-screen');
  const btnPlay = document.getElementById('btn-play');
  const btnEndShift = document.getElementById('btn-end-shift');
  const controlsToggle = document.getElementById('controls-toggle');
  const controlsHint = document.getElementById('controls-hint');

  let hitmarkerTimer = 0;
  let rewardTimeout = null;
  let loadingTimer = null;
  let loadingProgressTimer = null;
  let shiftEndTimer = null;
  const loadingStartedAt = performance.now();

  PVO.ui = {
    overlay,
    hud,
    btnPlay,

    showMenuScreen(screen) {
      menuMain.style.display = screen === 'main' ? 'flex' : 'none';
      panelSettings.style.display = screen === 'settings' ? 'block' : 'none';
      panelInventory.style.display = screen === 'inventory' ? 'block' : 'none';
      panelQuests.style.display = screen === 'quests' ? 'block' : 'none';
      panelProfile.style.display = screen === 'profile' ? 'block' : 'none';
      panelDifficulty.style.display = screen === 'difficulty' ? 'block' : 'none';
      panelAmmoSelection.style.display = screen === 'ammo-selection' ? 'block' : 'none';
      panelSupport.style.display = screen === 'support' ? 'block' : 'none';
      if (screen === 'inventory') {
        PVO.ui.renderInventory();
        if (PVO.shop) PVO.shop.selectShopTab('upgrades');
      }
      if (screen === 'quests') PVO.quests.render();
      if (screen === 'ammo-selection') PVO.shop.renderAmmoSelection();
      if (screen === 'profile') PVO.ui.renderProfile();
      if (screen === 'support') PVO.ui.renderSupport();
    },

    showLoading(duration = 1000) {
      clearTimeout(loadingTimer);
      clearInterval(loadingProgressTimer);
      clearTimeout(shiftEndTimer);
      document.getElementById('shift-end-notification').hidden = true;
      loadingScreen.classList.remove('is-hidden');
      const startedAt = performance.now();
      const durationMs = Math.max(1, duration);
      const updateProgress = () => {
        const percent = Math.min(100, Math.floor((performance.now() - startedAt) / durationMs * 100));
        loadingProgressFill.style.width = percent + '%';
        loadingPercent.textContent = PVO.t('loadingPercent', { percent });
      };
      updateProgress();
      loadingProgressTimer = setInterval(updateProgress, 50);
      loadingTimer = setTimeout(() => PVO.ui.hideLoading(), durationMs);
    },

    hideLoading() {
      clearTimeout(loadingTimer);
      clearInterval(loadingProgressTimer);
      loadingProgressFill.style.width = '100%';
      loadingPercent.textContent = PVO.t('loadingPercent', { percent: 100 });
      loadingScreen.classList.add('is-hidden');
    },

    showDeathScreen() {
      PVO.ui.hideLoading();
      overlay.style.display = 'none';
      hud.style.display = 'none';
      deathScreen.style.display = 'flex';
    },

    hideDeathScreen() {
      deathScreen.style.display = 'none';
    },

    showShiftEndNotification(kills, earnings) {
      const notification = document.getElementById('shift-end-notification');
      const locale = { ru: 'ru-RU', ua: 'uk-UA', en: 'en-US' }[PVO.profile.settings.language] || 'ru-RU';
      document.getElementById('shift-end-summary').textContent = PVO.t('shiftEndSummary', {
        kills: kills.toLocaleString(locale),
        reward: earnings.toLocaleString(locale)
      });
      notification.hidden = false;
      clearTimeout(shiftEndTimer);
      shiftEndTimer = setTimeout(() => { notification.hidden = true; }, 5000);
    },

    enterGameplay() {
      if (PVO.isTouchDevice) {
        PVO.state.playing = true;
        overlay.style.display = 'none';
        hud.style.display = 'block';
        return;
      }
      PVO.canvas.requestPointerLock();
    },

    pauseGameplay() {
      if (!PVO.isTouchDevice || !PVO.state.playing) return;
      PVO.state.playing = false;
      PVO.state.firing = false;
      PVO.state.zoomed = false;
      PVO.clearTouchMovement();
      overlay.style.display = 'flex';
      hud.style.display = 'none';
      PVO.ui.showMenuScreen('main');
      PVO.ui.refreshLanguage();
    },

    updateHealth(health) {
      document.getElementById('health-value').textContent = Math.ceil(health);
      document.getElementById('health-fill').style.width = health + '%';
    },

    refreshLanguage() {
      if (PVO.state) {
        const key = PVO.state.missionStarted && !PVO.state.dead ? 'continueMission' : 'startMission';
        btnPlay.querySelector('[data-i18n]').textContent = PVO.t(key);
        btnEndShift.hidden = !PVO.state.missionStarted || PVO.state.dead;
      }
      if (panelInventory.style.display === 'block' &&
          !document.getElementById('shop-upgrades').hidden) PVO.ui.renderInventory();
      if (panelInventory.style.display === 'block' &&
          !document.getElementById('shop-consumables').hidden) PVO.shop.renderConsumables();
      if (panelInventory.style.display === 'block' && PVO.shop &&
          !document.getElementById('shop-vehicles').hidden) PVO.shop.renderVehicles();
      if (panelQuests.style.display === 'block') PVO.quests.render();
      if (panelAmmoSelection.style.display === 'block') PVO.shop.renderAmmoSelection();
      if (panelProfile.style.display === 'block') PVO.ui.renderProfile();
    },

    completeInitialLoad() {
      const remaining = Math.max(0, 1400 - (performance.now() - loadingStartedAt));
      if (remaining > 0) PVO.ui.showLoading(remaining);
      else PVO.ui.hideLoading();
    },

    renderInventory() {
      const list = document.getElementById('inv-list');
      const locale = { ru: 'ru-RU', ua: 'uk-UA', en: 'en-US' }[PVO.profile.settings.language] || 'ru-RU';
      const remainingCost = PVO.INVENTORY_ITEMS.reduce((sum, item) =>
        sum + (PVO.profile.owned[item.id] ? 0 : item.price), 0);
      document.getElementById('inventory-economy-remaining').textContent = remainingCost > 0
        ? PVO.t('inventoryEconomyRemaining', {
          cost: remainingCost.toLocaleString(locale),
          kills: Math.ceil(remainingCost / PVO.KILL_REWARDS.standard)
        })
        : PVO.t('inventoryComplete');
      list.innerHTML = '';
      PVO.INVENTORY_ITEMS.forEach(item => {
        const isOwned = !!PVO.profile.owned[item.id];
        const row = document.createElement('div');
        row.className = 'inv-item' + (isOwned ? ' owned' : '');

        const info = document.createElement('div');
        info.className = 'inv-info';
        const itemIcon = document.createElement('i');
        itemIcon.className = `fa-solid ${item.icon} inv-icon`;
        itemIcon.setAttribute('aria-hidden', 'true');
        const itemText = document.createElement('div');
        itemText.className = 'inv-text';
        const itemName = document.createElement('b');
        itemName.textContent = PVO.t(item.nameKey);
        const itemDescription = document.createElement('span');
        itemDescription.textContent = PVO.t(item.descKey);
        itemText.append(itemName, itemDescription);
        info.append(itemIcon, itemText);

        const btn = document.createElement('button');
        if (isOwned) {
          btn.className = 'inv-btn equipped';
          const icon = document.createElement('i');
          icon.className = 'fa-solid fa-check';
          icon.setAttribute('aria-hidden', 'true');
          const label = document.createElement('span');
          label.textContent = PVO.t('equipped');
          btn.append(icon, label);
        } else {
          btn.className = 'inv-btn buy';
          const icon = document.createElement('i');
          icon.className = 'fa-solid fa-cart-shopping';
          icon.setAttribute('aria-hidden', 'true');
          const label = document.createElement('span');
          label.textContent = PVO.t('buy', { price: item.price });
          btn.append(icon, label);
          btn.disabled = PVO.profile.dollars < item.price;
          btn.addEventListener('click', () => {
            if (PVO.profile.dollars >= item.price) {
              PVO.profile.dollars -= item.price;
              PVO.profile.owned[item.id] = true;
              PVO.saveProfile();
              PVO.quests.addProgress('purchases', 1);
              PVO.applyUpgrades();
              PVO.updateMoneyUI();
              PVO.ui.renderInventory();
            }
          });
        }

        row.appendChild(info);
        row.appendChild(btn);
        list.appendChild(row);
      });
    },

    renderProfile() {
      const locale = { ru: 'ru-RU', ua: 'uk-UA', en: 'en-US' }[PVO.profile.settings.language] || 'ru-RU';
      document.getElementById('profile-kills').textContent = PVO.profile.totalKills.toLocaleString(locale);
      document.getElementById('profile-money').textContent = '$' + PVO.profile.dollars.toLocaleString('en-US');
      document.getElementById('profile-upgrades').textContent = PVO.INVENTORY_ITEMS.filter(item => PVO.profile.owned[item.id]).length;
      if (PVO.auth && PVO.auth.renderProfile) PVO.auth.renderProfile();
    },

    renderSupport() {
      [1, 2, 3].forEach(place => {
        const donor = PVO.DONORS[place - 1];
        const name = donor && typeof donor.name === 'string' ? donor.name.trim() : '';
        const nameElement = document.getElementById(`donor-name-${place}`);
        nameElement.textContent = name || '—';
        nameElement.parentElement.classList.toggle('has-donor', !!name);
      });
    },

    initMenuBindings() {
      const setSens = document.getElementById('set-sens');
      const setVol = document.getElementById('set-vol');
      const setFov = document.getElementById('set-fov');
      const setInvert = document.getElementById('set-invert');
      const setQuality = document.getElementById('set-quality');
      const setDistance = document.getElementById('set-distance');
      const salvoButtons = document.querySelectorAll('.salvo-option');
      const languageButtons = document.querySelectorAll('.language-option');

      setSens.value = PVO.profile.settings.sensitivity;
      document.getElementById('val-sens').textContent = Number(PVO.profile.settings.sensitivity).toFixed(1);
      setVol.value = PVO.profile.settings.volume;
      document.getElementById('val-vol').textContent = PVO.profile.settings.volume;
      setFov.value = PVO.profile.settings.fov;
      document.getElementById('val-fov').textContent = PVO.profile.settings.fov;
      setInvert.checked = !!PVO.profile.settings.invertY;
      setQuality.value = PVO.profile.settings.quality;
      setDistance.value = PVO.profile.settings.drawDistance;
      salvoButtons.forEach(button => {
        const selected = Number(button.dataset.salvos) === Number(PVO.profile.settings.salvos);
        button.classList.toggle('active', selected);
        button.setAttribute('aria-pressed', selected ? 'true' : 'false');
      });

      PVO.updateMoneyUI();

      setSens.addEventListener('input', () => {
        PVO.profile.settings.sensitivity = parseFloat(setSens.value);
        document.getElementById('val-sens').textContent = PVO.profile.settings.sensitivity.toFixed(1);
        PVO.saveProfile();
      });
      setVol.addEventListener('input', () => {
        PVO.profile.settings.volume = parseInt(setVol.value, 10);
        document.getElementById('val-vol').textContent = PVO.profile.settings.volume;
        PVO.sound.setVolume(PVO.profile.settings.volume / 100);
        PVO.saveProfile();
      });
      setFov.addEventListener('input', () => {
        PVO.profile.settings.fov = parseInt(setFov.value, 10);
        document.getElementById('val-fov').textContent = PVO.profile.settings.fov;
        PVO.saveProfile();
      });
      setQuality.addEventListener('change', () => {
        PVO.profile.settings.quality = setQuality.value;
        PVO.saveProfile();
        PVO.applyGraphicsSettings();
      });
      setDistance.addEventListener('change', () => {
        PVO.profile.settings.drawDistance = setDistance.value;
        PVO.saveProfile();
        PVO.applyViewDistance();
      });
      salvoButtons.forEach(button => button.addEventListener('click', () => {
        PVO.profile.settings.salvos = Number(button.dataset.salvos);
        PVO.saveProfile();
        salvoButtons.forEach(option => {
          const selected = option === button;
          option.classList.toggle('active', selected);
          option.setAttribute('aria-pressed', selected ? 'true' : 'false');
        });
      }));
      languageButtons.forEach(button => button.addEventListener('click', () => {
        PVO.profile.settings.language = button.dataset.language;
        PVO.saveProfile();
        PVO.applyLanguage();
      }));
      setInvert.addEventListener('change', () => {
        PVO.profile.settings.invertY = setInvert.checked;
        PVO.saveProfile();
      });

      btnPlay.addEventListener('click', () => {
        if (PVO.state.missionStarted && !PVO.state.dead) {
          PVO.sound.init();
          PVO.ui.enterGameplay();
        } else {
          PVO.ui.showMenuScreen('difficulty');
        }
      });
      btnEndShift.addEventListener('click', () => PVO.endMission());
      controlsToggle.addEventListener('click', () => {
        controlsHint.hidden = !controlsHint.hidden;
        controlsToggle.setAttribute('aria-expanded', controlsHint.hidden ? 'false' : 'true');
      });
      document.querySelectorAll('.difficulty-card').forEach(button => button.addEventListener('click', () => {
        const difficulty = button.dataset.difficulty;
        PVO.profile.settings.difficulty = difficulty;
        PVO.pendingDifficulty = difficulty;
        PVO.saveProfile();
        PVO.ui.showMenuScreen('ammo-selection');
      }));
      document.getElementById('touch-pause').addEventListener('click', () => PVO.ui.pauseGameplay());
      document.getElementById('touch-fire').addEventListener('pointerdown', event => {
        if (!PVO.state.playing || !PVO.state.onTurret) return;
        event.preventDefault();
        PVO.state.firing = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(eventName => {
        document.getElementById('touch-fire').addEventListener(eventName, () => { PVO.state.firing = false; });
      });
      document.getElementById('touch-reload').addEventListener('click', () => PVO.reloadWeapon());
      document.getElementById('touch-interact').addEventListener('click', () => PVO.toggleTurret());
      document.getElementById('touch-zoom').addEventListener('click', event => {
        if (!PVO.state.playing || !PVO.state.onTurret) return;
        PVO.state.zoomed = !PVO.state.zoomed;
        event.currentTarget.setAttribute('aria-pressed', PVO.state.zoomed ? 'true' : 'false');
      });
      document.getElementById('btn-difficulty-back').addEventListener('click', () => PVO.ui.showMenuScreen('main'));
      document.getElementById('btn-ammo-back').addEventListener('click', () => {
        PVO.pendingDifficulty = null;
        PVO.ui.showMenuScreen('difficulty');
      });
      document.getElementById('btn-ammo-shop').addEventListener('click', () => {
        PVO.ui.showMenuScreen('inventory');
        PVO.shop.selectShopTab('consumables');
      });
      document.getElementById('btn-settings').addEventListener('click', () => PVO.ui.showMenuScreen('settings'));
      document.getElementById('btn-quests').addEventListener('click', () => PVO.ui.showMenuScreen('quests'));
      document.getElementById('btn-inventory').addEventListener('click', () => PVO.ui.showMenuScreen('inventory'));
      document.getElementById('btn-profile').addEventListener('click', () => PVO.ui.showMenuScreen('profile'));
      document.getElementById('btn-support').addEventListener('click', () => PVO.ui.showMenuScreen('support'));
      document.getElementById('btn-settings-back').addEventListener('click', () => PVO.ui.showMenuScreen('main'));
      document.getElementById('btn-inv-back').addEventListener('click', () => {
        if (PVO.pendingDifficulty) PVO.ui.showMenuScreen('ammo-selection');
        else PVO.ui.showMenuScreen('main');
      });
      document.getElementById('btn-quests-back').addEventListener('click', () => PVO.ui.showMenuScreen('main'));
      document.getElementById('btn-profile-back').addEventListener('click', () => PVO.ui.showMenuScreen('main'));
      document.getElementById('btn-support-back').addEventListener('click', () => PVO.ui.showMenuScreen('main'));
      document.getElementById('btn-death-menu').addEventListener('click', () => {
        PVO.ui.hideDeathScreen();
        PVO.state.dead = false;
        PVO.state.missionStarted = false;
        PVO.ui.overlay.style.display = 'flex';
        PVO.ui.showMenuScreen('main');
        PVO.ui.refreshLanguage();
      });
      PVO.applyLanguage();
    },

    showBanner(text) {
      const el = document.getElementById('wave-banner');
      el.textContent = text;
      el.style.opacity = '1';
      setTimeout(() => { el.style.opacity = '0'; }, 2400);
    },

    showRewardPopup(amount) {
      const pop = document.getElementById('reward-popup');
      pop.textContent = `+$${amount}`;
      pop.style.opacity = '1';
      pop.style.transform = 'translate(-50%, -14px)';
      clearTimeout(rewardTimeout);
      rewardTimeout = setTimeout(() => {
        pop.style.opacity = '0';
        pop.style.transform = 'translate(-50%, 0)';
      }, 850);
    },

    triggerHitmarker(isKill) {
      hitmarkerEl.classList.toggle('kill', isKill);
      hitmarkerEl.style.opacity = '1';
      hitmarkerEl.style.transform = 'translate(-50%, -50%) scale(1.15)';
      hitmarkerTimer = isKill ? 0.24 : 0.12;
    },

    tickHitmarker(dt) {
      if (hitmarkerTimer > 0) {
        hitmarkerTimer -= dt;
        if (hitmarkerTimer <= 0) {
          hitmarkerEl.style.opacity = '0';
          hitmarkerEl.style.transform = 'translate(-50%, -50%) scale(0.9)';
        }
      }
    },

    triggerDamageFlash() {
      damageVig.style.opacity = '1';
      PVO.state.shake = 0.4;
      setTimeout(() => { damageVig.style.opacity = '0'; }, 350);
    },

    showInjured() {
      PVO.ui.showBanner(PVO.t('injured'));
    },

    updateHUD(state, drones, distToTurret) {
      document.getElementById('stat-wave').textContent = state.wave;
      document.getElementById('stat-kills').textContent = state.kills;
      document.getElementById('stat-active').textContent = drones.filter(d => d.alive && !d.dying).length;
      document.getElementById('stat-missed').textContent = state.missed;
      PVO.ui.updateHealth(state.health);

      const heatPct = Math.round(state.heat);
      document.getElementById('heat-pct').textContent = heatPct + '%';
      document.getElementById('heat-fill').style.width = heatPct + '%';
      document.getElementById('ammo-count').textContent = PVO.t('ammoCount', {
        current: state.ammo,
        max: state.maxAmmo,
        reserve: state.reserveAmmo
      });
      const ammoType = PVO.AMMUNITION_BY_ID[state.ammoType];
      document.getElementById('ammo-type-icon').style.color = ammoType.iconColor;
      document.getElementById('ammo-type-label').textContent = ammoType.caliber +
        (ammoType.tracer ? ` · ${PVO.t('ammoTracer')}` : '');

      const hint = document.getElementById('reload-hint');
      if (state.reloading) hint.textContent = PVO.t('reloadHint');
      else if (state.overheated) hint.textContent = PVO.t('overheatedHint');
      else if (!state.onTurret) hint.textContent = PVO.t('walkingHint');
      else if (state.ammo <= 0 && state.reserveAmmo <= 0) hint.textContent = PVO.t('ammoOutOfStock');
      else if (state.ammo < 35 && state.reserveAmmo > 0) hint.textContent = PVO.t('lowAmmoHint');
      else hint.textContent = '';

      if (!state.onTurret && distToTurret <= 5.2) {
        interactPrompt.style.display = 'block';
        interactPrompt.textContent = PVO.t('interactHint');
      } else {
        interactPrompt.style.display = 'none';
      }
      document.getElementById('touch-interact').hidden = !state.onTurret && distToTurret > 5.2;
      document.getElementById('touch-fire').hidden = !state.onTurret;
      document.getElementById('touch-reload').hidden = !state.onTurret;
      document.getElementById('touch-zoom').hidden = !state.onTurret;
      document.getElementById('touch-zoom').setAttribute('aria-pressed', state.zoomed ? 'true' : 'false');

      drawCompassAndRadar(state, drones);
    }
  };

  function drawCompassAndRadar(state, drones) {
    const headingDeg = ((-THREE.MathUtils.radToDeg(state.yaw)) % 360 + 360) % 360;
    const originX = state.onTurret ? 0 : state.walkPos.x;
    const originZ = state.onTurret ? 0 : state.walkPos.z;

    const cw = compassCanvas.width, ch = compassCanvas.height;
    cctx.clearRect(0, 0, cw, ch);
    const pxPerDeg = 3.2;

    cctx.strokeStyle = 'rgba(149, 213, 178, 0.45)';
    cctx.fillStyle = '#d8f3dc';
    cctx.font = 'bold 12px monospace';
    cctx.textAlign = 'center';

    const cardinals = {
      0: PVO.t('north'), 45: PVO.t('northEast'), 90: PVO.t('east'), 135: PVO.t('southEast'),
      180: PVO.t('south'), 225: PVO.t('southWest'), 270: PVO.t('west'), 315: PVO.t('northWest')
    };
    const startDeg = Math.floor((headingDeg - 80) / 5) * 5;
    for (let d = startDeg; d <= headingDeg + 80; d += 5) {
      const norm = ((d % 360) + 360) % 360;
      const x = cw / 2 + (d - headingDeg) * pxPerDeg;
      const isMajor = (norm % 45 === 0);
      const isMed = (norm % 15 === 0);

      cctx.beginPath();
      cctx.moveTo(x, ch);
      cctx.lineTo(x, ch - (isMajor ? 16 : isMed ? 11 : 6));
      cctx.stroke();

      if (cardinals[norm]) {
        cctx.fillStyle = norm === 0 ? '#ffd166' : '#95d5b2';
        cctx.fillText(cardinals[norm], x, 20);
      } else if (norm % 30 === 0) {
        cctx.fillStyle = 'rgba(216,243,220,0.6)';
        cctx.fillText(String(norm), x, 20);
      }
    }

    for (const dr of drones) {
      if (!dr.alive) continue;
      const dx = dr.pos.x - originX;
      const dz = dr.pos.z - originZ;
      const ang = Math.atan2(dx, -dz);
      const deg = (THREE.MathUtils.radToDeg(ang) + 360) % 360;
      let diff = deg - headingDeg;
      if (diff > 180) diff -= 360;
      if (diff < -180) diff += 360;
      if (Math.abs(diff) < 70) {
        const mx = cw / 2 + diff * pxPerDeg;
        cctx.fillStyle = dr.dying ? '#ff9f1c' : (dr.mode === 'attack' ? '#ff3b30' : '#ff6b6b');
        cctx.beginPath();
        cctx.moveTo(mx, 34);
        cctx.lineTo(mx - 5, 25);
        cctx.lineTo(mx + 5, 25);
        cctx.closePath();
        cctx.fill();
      }
    }

    const rw = radarCanvas.width, rh = radarCanvas.height;
    const cx = rw / 2, cy = rh / 2, rad = rw / 2 - 4;
    rctx.clearRect(0, 0, rw, rh);

    rctx.strokeStyle = 'rgba(116, 198, 157, 0.25)';
    rctx.lineWidth = 1;
    [0.33, 0.66, 1.0].forEach(f => {
      rctx.beginPath(); rctx.arc(cx, cy, rad * f, 0, Math.PI * 2); rctx.stroke();
    });
    rctx.beginPath(); rctx.moveTo(cx, 4); rctx.lineTo(cx, rh - 4); rctx.stroke();
    rctx.beginPath(); rctx.moveTo(4, cy); rctx.lineTo(rw - 4, cy); rctx.stroke();

    rctx.fillStyle = 'rgba(116, 198, 157, 0.16)';
    rctx.beginPath();
    rctx.moveTo(cx, cy);
    rctx.arc(cx, cy, rad, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45);
    rctx.closePath();
    rctx.fill();

    const cosY = Math.cos(state.yaw), sinY = Math.sin(state.yaw);
    for (const dr of drones) {
      if (!dr.alive) continue;
      const dx = dr.pos.x - originX;
      const dz = dr.pos.z - originZ;
      const rx = dx * cosY - dz * sinY;
      const rz = dx * sinY + dz * cosY;
      const scale = rad / 620;
      let px = cx + rx * scale;
      let py = cy + rz * scale;
      const dLen = Math.hypot(px - cx, py - cy);
      if (dLen > rad - 3) {
        px = cx + ((px - cx) / dLen) * (rad - 3);
        py = cy + ((py - cy) / dLen) * (rad - 3);
      }
      rctx.fillStyle = dr.dying ? '#ff9f1c' : (dr.mode === 'attack' ? '#ff3b30' : '#ffd166');
      rctx.beginPath(); rctx.arc(px, py, 3.2, 0, Math.PI * 2); rctx.fill();
    }

    if (!state.onTurret && PVO.pickupGroup) {
      const pickup = PVO.pickupGroup.position;
      const dx = pickup.x - originX;
      const dz = pickup.z - originZ;
      const rx = dx * cosY - dz * sinY;
      const rz = dx * sinY + dz * cosY;
      const scale = rad / 620;
      let px = cx + rx * scale;
      let py = cy + rz * scale;
      const dLen = Math.hypot(px - cx, py - cy);
      if (dLen > rad - 7) {
        px = cx + ((px - cx) / dLen) * (rad - 7);
        py = cy + ((py - cy) / dLen) * (rad - 7);
      }

      const pickupYaw = PVO.pickupGroup.rotation.y;
      const forwardX = -Math.sin(pickupYaw);
      const forwardZ = -Math.cos(pickupYaw);
      const iconForwardX = forwardX * cosY - forwardZ * sinY;
      const iconForwardZ = forwardX * sinY + forwardZ * cosY;
      const iconAngle = Math.atan2(iconForwardX, -iconForwardZ);

      rctx.save();
      rctx.translate(px, py);
      rctx.rotate(iconAngle);
      rctx.fillStyle = '#39d6c6';
      rctx.strokeStyle = '#eafff8';
      rctx.lineWidth = 1.4;
      rctx.beginPath();
      rctx.moveTo(-3.5, -7);
      rctx.lineTo(3.5, -7);
      rctx.lineTo(5, -3);
      rctx.lineTo(5, 7);
      rctx.lineTo(-5, 7);
      rctx.lineTo(-5, -3);
      rctx.closePath();
      rctx.fill();
      rctx.stroke();
      rctx.fillStyle = '#16443d';
      rctx.fillRect(-3, -5, 6, 2.5);
      rctx.fillStyle = '#d7fff1';
      rctx.fillRect(-3.5, 1, 7, 3.5);
      rctx.restore();
    }
  }
})(window.PVO);
