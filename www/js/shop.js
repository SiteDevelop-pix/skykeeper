window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  if (!Array.isArray(PVO.profile.ownedVehicles) || PVO.profile.ownedVehicles.length === 0) {
    PVO.profile.ownedVehicles = ['standard'];
  }
  if (!PVO.profile.ownedVehicles.includes('standard')) {
    PVO.profile.ownedVehicles.unshift('standard');
  }
  const savedSelectedVehicle = PVO.VEHICLES.find(vehicle => vehicle.id === PVO.profile.selectedVehicle);
  if (!PVO.profile.ownedVehicles.includes(PVO.profile.selectedVehicle) &&
      !(savedSelectedVehicle && savedSelectedVehicle.temporaryAvailable)) {
    PVO.profile.selectedVehicle = 'standard';
  }

  const consumableList = document.getElementById('consumable-list');
  const ammoSelectionList = document.getElementById('ammo-selection-list');
  const consumableCategoryTabs = Array.from(document.querySelectorAll('.consumable-category-tab'));
  const garageName = document.getElementById('garage-vehicle-name');
  const garageDescription = document.getElementById('garage-vehicle-description');
  const garagePrice = document.getElementById('garage-vehicle-price');
  const garageAction = document.getElementById('btn-garage-action');
  const garageCounter = document.getElementById('garage-counter');
  const garagePanel = document.getElementById('panel-garage');
  const garagePlaceholder = document.getElementById('garage-vehicle-placeholder');
  const garageRarityBadge = document.getElementById('garage-rarity-badge');
  const garageExclusiveBadge = document.getElementById('garage-exclusive-badge');
  const garageVipStatus = document.getElementById('garage-vip-status');
  const garageVipError = document.getElementById('garage-vip-error');
  const garagePreviewCanvas = document.getElementById('menu-pickup-canvas');
  const promoDialog = document.getElementById('vehicle-promo-dialog');
  const promoForm = document.getElementById('vehicle-promo-form');
  const promoCodeInput = document.getElementById('vehicle-promo-code');
  const promoCodeError = document.getElementById('vehicle-promo-error');
  const promoSubmitButton = promoForm.querySelector('button[type="submit"]');
  const promoCloseButton = document.getElementById('vehicle-promo-close');
  const promoCancelButton = promoDialog.querySelector('.vehicle-promo-actions .secondary');
  const PROMO_GUARD_KEY = 'pvo_new_year_promo_guard_v1';
  const PROMO_ATTEMPT_INTERVAL_MS = 5 * 60 * 1000;
  const PROMO_MAX_FAILURES = 10;
  let garageIndex = 0;
  let stockSaveTimeout = null;
  let consumableCategory = 'ammo';
  let promoGuardInterval = null;
  let promoGuardUnavailable = false;

  function getGarageVehicles() {
    return PVO.VEHICLES.filter(vehicle =>
      !vehicle.hiddenUnlessOwned ||
      vehicle.promoCodeRequired ||
      vehicle.temporaryAvailable ||
      PVO.profile.ownedVehicles.includes(vehicle.id)
    );
  }

  function vehicleName(vehicle) {
    const language = PVO.profile.settings.language;
    return vehicle.name[language] || vehicle.name.ru;
  }

  function selectVehicle(vehicleId) {
    const vehicle = PVO.VEHICLES.find(item => item.id === vehicleId);
    if (!vehicle || !vehicle.preview) return false;
    const temporary = vehicle.temporaryAvailable === true;
    if (vehicle.hiddenUnlessOwned &&
        !temporary &&
        !PVO.profile.ownedVehicles.includes(vehicle.id)) return false;

    const owned = PVO.profile.ownedVehicles.includes(vehicle.id);
    if ((owned || temporary) && PVO.profile.selectedVehicle === vehicle.id) return true;
    if (!owned && !temporary && PVO.profile.dollars < vehicle.price) return false;
    if (!owned && !temporary) {
      PVO.profile.dollars -= vehicle.price;
      PVO.profile.ownedVehicles.push(vehicle.id);
    }
    PVO.profile.selectedVehicle = vehicle.id;
    if (PVO.profile.selectedWeapon === 's60' &&
        !PVO.isWeaponCompatible('s60', vehicle.id)) {
      PVO.profile.selectedWeapon = 'machinegun';
      if (PVO.profile.selectedAmmoType === '57x348sr') {
        PVO.profile.selectedAmmoType = PVO.FREE_MISSION_AMMO.id;
      }
    }
    PVO.saveProfile('urgent');
    if (PVO.applySelectedVehicle && vehicle.id !== 'kraz6322') PVO.applySelectedVehicle();
    PVO.updateMoneyUI();
    return true;
  }

  function renderGarage() {
    const garageVehicles = getGarageVehicles();
    const vehicle = garageVehicles[garageIndex];
    if (!vehicle) return;

    const language = PVO.profile.settings.language;
    const vipProduct = vehicle.vipProduct === true;
    const vipPriceLabel = language === 'en' ? `₴${vehicle.priceUah}` : `${vehicle.priceUah} грн`;
    const owned = PVO.profile.ownedVehicles.includes(vehicle.id);
    const active = PVO.profile.selectedVehicle === vehicle.id;
    garageName.textContent = vehicleName(vehicle);
    garageDescription.textContent = vehicle.description[language] || vehicle.description.ru;
    if (vipProduct) garagePrice.textContent = vipPriceLabel;
    else if (vehicle.promoCodeRequired) {
      garagePrice.textContent = PVO.t(owned ? 'vehicleOwned' : 'vehiclePromoPrice');
    }
    else if (vehicle.price) PVO.setMoneyText(garagePrice, `$${vehicle.price.toLocaleString('en-US')}`);
    else if (vehicle.driveOnly) garagePrice.textContent = PVO.t('vehicleDriveOnly');
    else garagePrice.textContent = PVO.t('vehicleFree');
    garageCounter.textContent = `${garageIndex + 1} / ${garageVehicles.length}`;
    garagePanel.classList.toggle('is-coming-soon', !vehicle.preview && !vipProduct);
    garagePanel.classList.toggle('has-vip-vehicle', vipProduct);
    if (garagePlaceholder) garagePlaceholder.hidden = true;
    if (garageRarityBadge) {
      garageRarityBadge.hidden = !vehicle.rare && !vehicle.premium;
      const badgeLabel = garageRarityBadge.querySelector('[data-i18n="vehicleRare"]');
      if (badgeLabel) {
        badgeLabel.dataset.i18n = vehicle.premium ? 'vehiclePremium' : 'vehicleRare';
        badgeLabel.textContent = PVO.t(vehicle.premium ? 'vehiclePremium' : 'vehicleRare');
      }
    }
    if (garageExclusiveBadge) {
      garageExclusiveBadge.hidden = vehicle.id !== 'newYearPickup';
    }
    garagePanel.classList.toggle('has-premium-vehicle', vehicle.premium === true);
    if (garageVipStatus) {
      garageVipStatus.hidden = !vipProduct || !PVO.isVip;
      garageVipStatus.textContent = PVO.t('vipOwned');
    }
    garageAction.classList.toggle('is-vip-purchase', vipProduct && !PVO.isVip);
    if (vipProduct) {
      if (PVO.isVip && owned) {
        garageAction.disabled = active;
        garageAction.textContent = PVO.t(active ? 'vehicleChosen' : 'vehicleChoose');
      } else {
        garageAction.disabled = !PVO.vipStatusReady;
        garageAction.textContent = PVO.t('vipBuy');
      }
    } else if (vehicle.promoCodeRequired && !owned) {
      garageAction.disabled = false;
      const lockIcon = document.createElement('i');
      lockIcon.className = 'fa-solid fa-lock';
      lockIcon.setAttribute('aria-hidden', 'true');
      garageAction.replaceChildren(lockIcon, document.createTextNode(` ${PVO.t('vehiclePromoLocked')}`));
      garageAction.classList.add('is-promo-locked');
    } else if (!vehicle.preview) {
      garageAction.disabled = true;
      garageAction.textContent = PVO.t('vehicleSoon');
    } else if (active) {
      garageAction.disabled = true;
      garageAction.textContent = PVO.t('vehicleChosen');
    } else if (owned) {
      garageAction.disabled = false;
      garageAction.textContent = PVO.t('vehicleChoose');
    } else if (vehicle.temporaryAvailable) {
      garageAction.disabled = false;
      garageAction.textContent = PVO.t('vehicleChoose');
    } else {
      garageAction.disabled = PVO.profile.dollars < vehicle.price;
      PVO.setMoneyText(garageAction, `${PVO.t('vehicleBuy')} $${vehicle.price.toLocaleString('en-US')}`);
    }
    if (!vehicle.promoCodeRequired || owned) garageAction.classList.remove('is-promo-locked');
    if (garagePreviewCanvas) garagePreviewCanvas.hidden = !vehicle.preview;
    if (vehicle.preview && PVO.setMenuShowcaseVehicle) {
      PVO.setMenuShowcaseVehicle(vehicle.id);
    }
  }

  function openGarage() {
    const garageVehicles = getGarageVehicles();
    const selectedIndex = garageVehicles.findIndex(vehicle => vehicle.id === PVO.profile.selectedVehicle);
    garageIndex = selectedIndex >= 0 ? selectedIndex : 0;
    renderGarage();
  }

  function moveGarageSelection(direction) {
    const garageVehicles = getGarageVehicles();
    garageIndex = (garageIndex + direction + garageVehicles.length) % garageVehicles.length;
    renderGarage();
  }

  function readPromoGuard() {
    try {
      const serialized = localStorage.getItem(PROMO_GUARD_KEY);
      if (!serialized) return { consecutiveFailures: 0, nextAttemptAt: 0, locked: false };
      const state = JSON.parse(serialized);
      if (!state || !Number.isSafeInteger(state.consecutiveFailures) ||
          state.consecutiveFailures < 0 || !Number.isSafeInteger(state.nextAttemptAt) ||
          state.nextAttemptAt < 0 || typeof state.locked !== 'boolean') {
        throw new Error('Stored promo-code protection state is invalid.');
      }
      return state;
    } catch (error) {
      promoGuardUnavailable = true;
      console.error('Unable to read New Year pickup promo protection state:', error);
      return null;
    }
  }

  function writePromoGuard(state) {
    try {
      localStorage.setItem(PROMO_GUARD_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      promoGuardUnavailable = true;
      console.error('Unable to save New Year pickup promo protection state:', error);
      return false;
    }
  }

  function formatPromoWait(milliseconds) {
    const totalSeconds = Math.ceil(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    return `${minutes}:${seconds}`;
  }

  function refreshPromoGuardUi() {
    if (promoGuardInterval !== null) {
      clearInterval(promoGuardInterval);
      promoGuardInterval = null;
    }

    const state = promoGuardUnavailable ? null : readPromoGuard();
    if (!state) {
      promoCodeInput.disabled = true;
      promoSubmitButton.disabled = true;
      promoCodeError.textContent = PVO.t('vehiclePromoStorageError');
      promoCodeError.hidden = false;
      return;
    }

    if (state.locked) {
      promoCodeInput.disabled = true;
      promoSubmitButton.disabled = true;
      promoCodeError.textContent = PVO.t('vehiclePromoLockedOut');
      promoCodeError.hidden = false;
      return;
    }

    const wait = state.nextAttemptAt - Date.now();
    if (wait > 0) {
      promoCodeInput.disabled = true;
      promoSubmitButton.disabled = true;
      const waitText = formatPromoWait(wait);
      promoCodeError.textContent = PVO.t(
        state.consecutiveFailures > 0 ? 'vehiclePromoInvalidCooldown' : 'vehiclePromoCooldown',
        { time: waitText }
      );
      promoCodeError.hidden = false;
      promoGuardInterval = setInterval(refreshPromoGuardUi, 1000);
      return;
    }

    promoCodeInput.disabled = false;
    promoSubmitButton.disabled = false;
    promoCodeError.hidden = true;
    promoCodeError.textContent = '';
  }

  function chooseGarageVehicle() {
    const garageVehicles = getGarageVehicles();
    const vehicle = garageVehicles[garageIndex];
    if (vehicle && vehicle.promoCodeRequired &&
        !PVO.profile.ownedVehicles.includes(vehicle.id)) {
      promoCodeInput.value = '';
      promoCodeError.hidden = true;
      promoCodeError.textContent = '';
      promoDialog.hidden = false;
      refreshPromoGuardUi();
      if (!promoCodeInput.disabled) promoCodeInput.focus();
      return;
    }
    if (vehicle && vehicle.vipProduct && !PVO.isVip) {
      if (PVO.purchaseVip) PVO.purchaseVip();
      else if (garageVipError) {
        garageVipError.textContent = PVO.t('vipStatusError');
        garageVipError.hidden = false;
      }
      return;
    }
    if (vehicle && selectVehicle(vehicle.id)) renderGarage();
  }

  document.getElementById('btn-garage-prev').addEventListener('click', () => moveGarageSelection(-1));
  document.getElementById('btn-garage-next').addEventListener('click', () => moveGarageSelection(1));
  garageAction.addEventListener('click', chooseGarageVehicle);

  function closePromoDialog() {
    if (promoGuardInterval !== null) {
      clearInterval(promoGuardInterval);
      promoGuardInterval = null;
    }
    promoDialog.hidden = true;
    promoForm.reset();
    promoCodeError.hidden = true;
    promoCodeError.textContent = '';
  }

  promoForm.addEventListener('submit', event => {
    event.preventDefault();
    const vehicle = PVO.VEHICLES.find(item => item.id === 'newYearPickup');
    if (!vehicle || !vehicle.promoCodeRequired) {
      console.error('New Year pickup promo is not configured.');
      return;
    }
    const guard = readPromoGuard();
    if (!guard) {
      refreshPromoGuardUi();
      return;
    }
    const now = Date.now();
    if (guard.locked || guard.nextAttemptAt > now) {
      refreshPromoGuardUi();
      return;
    }

    guard.nextAttemptAt = now + PROMO_ATTEMPT_INTERVAL_MS;
    if (promoCodeInput.value.trim().toUpperCase() !== 'SKY2027') {
      guard.consecutiveFailures++;
      if (guard.consecutiveFailures > PROMO_MAX_FAILURES) guard.locked = true;
      if (!writePromoGuard(guard)) {
        refreshPromoGuardUi();
        return;
      }
      refreshPromoGuardUi();
      return;
    }
    guard.consecutiveFailures = 0;
    if (!writePromoGuard(guard)) {
      refreshPromoGuardUi();
      return;
    }
    refreshPromoGuardUi();
    if (!PVO.profile.ownedVehicles.includes(vehicle.id)) {
      PVO.profile.ownedVehicles.push(vehicle.id);
    }
    if (!selectVehicle(vehicle.id)) {
      console.error('Could not select the unlocked New Year pickup.');
      return;
    }
    closePromoDialog();
    garageIndex = getGarageVehicles().findIndex(item => item.id === vehicle.id);
    renderGarage();
  });
  promoCloseButton.addEventListener('click', closePromoDialog);
  promoCancelButton.addEventListener('click', closePromoDialog);
  window.addEventListener('storage', event => {
    if (event.key === PROMO_GUARD_KEY && !promoDialog.hidden) refreshPromoGuardUi();
  });
  promoDialog.addEventListener('click', event => {
    if (event.target === promoDialog) closePromoDialog();
  });
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !promoDialog.hidden) closePromoDialog();
  });

  function ammoName(ammo) {
    return ammo.caliber + (ammo.tracer ? ` · ${PVO.t('ammoTracer')}` : '');
  }

  function createAmmoIcon(ammo) {
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('class', 'consumable-icon ammo-logo');
    icon.setAttribute('aria-hidden', 'true');
    icon.style.color = ammo.iconColor;
    const casing = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    casing.setAttribute('d', 'M12 2.2 8.5 5.8a4.8 4.8 0 0 0-1.4 3.4v1.4h9.8V9.2a4.8 4.8 0 0 0-1.4-3.4L12 2.2zM7.1 12l-1.2 7a2.5 2.5 0 0 0 2.5 2.9h7.2a2.5 2.5 0 0 0 2.5-2.9l-1.2-7H7.1z');
    const baseLine = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    baseLine.setAttribute('d', 'M6.3 18.4h11.4');
    baseLine.setAttribute('fill', 'none');
    baseLine.setAttribute('stroke', 'currentColor');
    baseLine.setAttribute('stroke-width', '1.5');
    icon.append(casing, baseLine);
    return icon;
  }

  function renderZrkRocketConsumable() {
    [PVO.getRocketSystem('zrk2m'), PVO.getRocketSystem('strela10')].forEach(system => {
      const priceEach = system.price;
      const stock = PVO.profile[system.stockKey] || 0;
      const row = document.createElement('article');
      row.className = `consumable-item zrk-rocket-item ${system.stockKey}`;

      const icon = document.createElement('i');
      icon.className = 'fa-solid fa-rocket consumable-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.style.color = '#a4b082';

      const details = document.createElement('div');
      details.className = 'consumable-info';
      const name = document.createElement('b');
      name.textContent = PVO.t(system.nameKey);
      const freeNote = document.createElement('span');
      freeNote.className = 'consumable-note';
      freeNote.textContent = PVO.t(system.freeNoteKey);
      const amount = document.createElement('span');
      amount.textContent = PVO.t('ammoQuantity', { count: stock.toLocaleString() });
      const price = document.createElement('small');
      PVO.setMoneyText(price, PVO.t('ammoPriceEach', { price: priceEach }));
      details.append(name, freeNote, amount, price);

      const quantity = document.createElement('input');
      quantity.className = 'consumable-quantity';
      quantity.type = 'number';
      quantity.min = '1';
      quantity.step = '1';
      quantity.value = '1';
      quantity.inputMode = 'numeric';
      quantity.setAttribute('aria-label', PVO.t('zrkRocketQuantity'));
      quantity.max = String(Math.floor(PVO.profile.dollars / priceEach));

      const controls = document.createElement('div');
      controls.className = 'consumable-controls';
      const totalPrice = document.createElement('small');
      totalPrice.className = 'consumable-total';
      const buy = document.createElement('button');
      buy.className = 'consumable-buy';
      buy.type = 'button';
      const updatePurchase = () => {
        quantity.max = String(Math.floor(PVO.profile.dollars / priceEach));
        const count = Number(quantity.value);
        const validCount = Number.isSafeInteger(count) && count > 0;
        const total = validCount ? priceEach * count : 0;
        const currentStock = PVO.profile[system.stockKey] || 0;
        const validTotal = validCount && Number.isSafeInteger(total) &&
          Number.isSafeInteger(currentStock + count);
        if (validTotal) {
          PVO.setMoneyText(totalPrice, PVO.t('ammoTotalPrice', {
            total: total.toLocaleString('en-US')
          }));
        } else {
          totalPrice.textContent = '—';
        }
        buy.textContent = `${PVO.t('ammoBuy')} × ${validCount ? count.toLocaleString() : 0}`;
        buy.disabled = !validCount || !validTotal || total > PVO.profile.dollars;
      };
      quantity.addEventListener('input', updatePurchase);
      buy.addEventListener('click', () => {
        const count = Number(quantity.value);
        const total = priceEach * count;
        const currentStock = PVO.profile[system.stockKey] || 0;
        const updatedStock = currentStock + count;
        if (!Number.isSafeInteger(count) || count <= 0 ||
            !Number.isSafeInteger(total) || !Number.isSafeInteger(updatedStock) ||
            total > PVO.profile.dollars) return;
        PVO.profile.dollars -= total;
        PVO.profile[system.stockKey] = updatedStock;
        PVO.saveProfile('urgent');
        PVO.updateMoneyUI();
        renderConsumables();
      });
      controls.append(totalPrice, buy);
      updatePurchase();

      row.append(icon, details, quantity, controls);
      consumableList.append(row);
    });
  }

  function renderConsumables() {
    consumableList.replaceChildren();
    consumableList.setAttribute('aria-labelledby', `consumable-category-${consumableCategory}`);
    consumableCategoryTabs.forEach(button => {
      const selected = button.dataset.consumableCategory === consumableCategory;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-selected', selected ? 'true' : 'false');
    });
    if (consumableCategory === 'zrk') {
      renderZrkRocketConsumable();
      return;
    }

    PVO.getAmmunitionForSelectedWeapon().forEach(ammo => {
      const row = document.createElement('article');
      row.className = `consumable-item${ammo.tracer ? ' tracer' : ''}`;

      const icon = createAmmoIcon(ammo);
      const details = document.createElement('div');
      details.className = 'consumable-info';
      const name = document.createElement('b');
      name.textContent = ammoName(ammo);
      const amount = document.createElement('span');
      amount.textContent = PVO.t('ammoQuantity', {
        count: (PVO.profile.ammoStock[ammo.id] || 0).toLocaleString()
      });
      const price = document.createElement('small');
      PVO.setMoneyText(price, PVO.t('ammoPriceEach', { price: ammo.price }));
      details.append(name, amount, price);

      const quantity = document.createElement('input');
      quantity.className = 'consumable-quantity';
      quantity.type = 'number';
      quantity.min = '1';
      quantity.step = '1';
      quantity.value = '1';
      quantity.inputMode = 'numeric';
      quantity.setAttribute('aria-label', PVO.t('ammoQuantityToBuy', { caliber: ammoName(ammo) }));
      quantity.max = String(Math.floor(PVO.profile.dollars / ammo.price));

      const controls = document.createElement('div');
      controls.className = 'consumable-controls';
      const totalPrice = document.createElement('small');
      totalPrice.className = 'consumable-total';
      const buy = document.createElement('button');
      buy.className = 'consumable-buy';
      buy.type = 'button';
      const updatePurchase = () => {
        quantity.max = String(Math.floor(PVO.profile.dollars / ammo.price));
        const count = Number(quantity.value);
        const validCount = Number.isSafeInteger(count) && count > 0;
        const total = validCount ? ammo.price * count : 0;
        const validTotal = validCount && Number.isSafeInteger(total) &&
          Number.isSafeInteger((PVO.profile.ammoStock[ammo.id] || 0) + count);
        if (validTotal) PVO.setMoneyText(totalPrice, PVO.t('ammoTotalPrice', { total: total.toLocaleString('en-US') }));
        else totalPrice.textContent = '—';
        buy.textContent = `${PVO.t('ammoBuy')} × ${validCount ? count.toLocaleString() : 0}`;
        buy.disabled = !validCount || !validTotal || total > PVO.profile.dollars;
      };
      quantity.addEventListener('input', updatePurchase);
      buy.addEventListener('click', () => {
        const count = Number(quantity.value);
        const total = ammo.price * count;
        const updatedStock = (PVO.profile.ammoStock[ammo.id] || 0) + count;
        if (!Number.isSafeInteger(count) || count <= 0 ||
            !Number.isSafeInteger(total) || !Number.isSafeInteger(updatedStock) ||
            total > PVO.profile.dollars) return;
        PVO.profile.dollars -= total;
        PVO.profile.ammoStock[ammo.id] = updatedStock;
        PVO.saveProfile('urgent');
        PVO.updateMoneyUI();
        renderConsumables();
        if (document.getElementById('panel-ammo-selection').style.display === 'block') {
          renderAmmoSelection();
        }
      });
      controls.append(totalPrice, buy);
      updatePurchase();

      row.append(icon, details, quantity, controls);
      consumableList.append(row);
    });
  }

  consumableCategoryTabs.forEach(button => {
    button.addEventListener('click', () => {
      const category = button.dataset.consumableCategory;
      if (category !== 'ammo' && category !== 'zrk') return;
      consumableCategory = category;
      renderConsumables();
    });
  });

  function consumeRound(id) {
    const count = PVO.profile.ammoStock[id] || 0;
    if (count <= 0) return false;
    PVO.profile.ammoStock[id] = count - 1;
    clearTimeout(stockSaveTimeout);
    stockSaveTimeout = window.setTimeout(() => PVO.saveProfile('background'), 1000);
    return true;
  }

  function flushAmmoStock() {
    clearTimeout(stockSaveTimeout);
    stockSaveTimeout = null;
    PVO.saveProfile('background');
  }

  function renderAmmoSelection() {
    ammoSelectionList.replaceChildren();
    const zrkSelected = PVO.isZRKSelected();
    document.getElementById('ammo-selection-title-label').textContent = PVO.t('ammoSelectionTitle');
    document.getElementById('ammo-selection-hint').textContent = PVO.t('ammoSelectionHint');
    document.getElementById('ammo-open-shop-label').textContent = PVO.t('ammoOpenShop');
    const emptyNote = document.getElementById('ammo-empty-note');

    if (zrkSelected) {
      emptyNote.hidden = true;
      const rocketSystem = PVO.getRocketSystem(PVO.profile.selectedVehicle);
      const freeRockets = rocketSystem.freeMissionRockets;
      const purchasedRockets = PVO.profile[rocketSystem.stockKey] || 0;
      const totalRockets = freeRockets + purchasedRockets;
      const row = document.createElement('article');
      row.className = 'ammo-choice zrk-ammo-choice';

      const icon = document.createElement('i');
      icon.className = 'fa-solid fa-rocket consumable-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.style.color = '#a4b082';

      const info = document.createElement('div');
      info.className = 'ammo-choice-info';
      const name = document.createElement('b');
      name.textContent = PVO.t(rocketSystem.nameKey);
      const amount = document.createElement('span');
      amount.textContent = PVO.t('ammoQuantity', {
        count: purchasedRockets.toLocaleString()
      });
      const freeAmount = document.createElement('span');
      freeAmount.textContent = PVO.t('ammoStarterFree', {
        count: freeRockets.toLocaleString()
      });
      info.append(name, amount, freeAmount);

      const select = document.createElement('button');
      select.className = 'ammo-choice-button';
      select.type = 'button';
      select.textContent = PVO.t('ammoSelect');
      select.disabled = totalRockets <= 0;
      select.addEventListener('click', () => {
        const difficulty = PVO.pendingDifficulty || PVO.profile.settings.difficulty;
        if (!PVO.startMission(difficulty)) return;
        PVO.pendingDifficulty = null;
        PVO.sound.init();
        PVO.ui.showLoading(1100);
        PVO.ui.enterGameplay();
      });

      row.append(icon, info, select);
      ammoSelectionList.append(row);
      return;
    }

    const availableAmmo = PVO.getAmmunitionForSelectedWeapon();
    const hasAmmo = availableAmmo.some(ammo =>
      (PVO.profile.ammoStock[ammo.id] || 0) +
        (ammo.id === PVO.FREE_MISSION_AMMO.id ? PVO.FREE_MISSION_AMMO.count : 0) > 0
    );
    emptyNote.hidden = hasAmmo;
    availableAmmo.forEach(ammo => {
      const row = document.createElement('article');
      row.className = `ammo-choice${ammo.tracer ? ' tracer' : ''}`;

      const icon = createAmmoIcon(ammo);
      const info = document.createElement('div');
      info.className = 'ammo-choice-info';
      const name = document.createElement('b');
      name.textContent = ammoName(ammo);
      const amount = document.createElement('span');
      const stock = PVO.profile.ammoStock[ammo.id] || 0;
      const freeAmmo = ammo.id === PVO.FREE_MISSION_AMMO.id ? PVO.FREE_MISSION_AMMO.count : 0;
      amount.textContent = PVO.t('ammoQuantity', { count: (stock + freeAmmo).toLocaleString() });
      info.append(name, amount);
      if (freeAmmo > 0) {
        const grant = document.createElement('span');
        grant.textContent = PVO.t('ammoStarterFree', { count: freeAmmo.toLocaleString() });
        info.append(grant);
      }

      const select = document.createElement('button');
      select.className = 'ammo-choice-button';
      select.type = 'button';
      const selected = PVO.profile.selectedAmmoType === ammo.id;
      select.textContent = selected ? PVO.t('ammoSelected') : PVO.t('ammoSelect');
      select.disabled = stock + freeAmmo <= 0;
      select.addEventListener('click', () => {
        const currentStock = PVO.profile.ammoStock[ammo.id] || 0;
        if (currentStock + freeAmmo <= 0) return;
        PVO.profile.selectedAmmoType = ammo.id;
        PVO.saveProfile('urgent');
        const difficulty = PVO.pendingDifficulty || PVO.profile.settings.difficulty;
        if (!PVO.startMission(difficulty, ammo.id)) return;
        PVO.pendingDifficulty = null;
        PVO.sound.init();
        PVO.ui.showLoading(1100);
        PVO.ui.enterGameplay();
      });

      row.append(icon, info, select);
      ammoSelectionList.append(row);
    });
  }

  function selectConsumableCategory(category) {
    if (category !== 'ammo' && category !== 'zrk') return false;
    consumableCategory = category;
    renderConsumables();
    return true;
  }

  PVO.shop = {
    openGarage,
    renderGarage,
    moveGarageSelection,
    selectVehicle,
    renderConsumables,
    renderAmmoSelection,
    selectConsumableCategory
  };
  PVO.ammunition = { consumeRound, flush: flushAmmoStock };
  PVO.saveProfile();

  window.addEventListener('beforeunload', flushAmmoStock);
})(window.PVO);
