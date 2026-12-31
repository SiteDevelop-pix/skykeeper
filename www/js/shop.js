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
      PVO.purchases.add('vehicle',vehicle.id,vehicleName(vehicle),vehicle.price);
      PVO.profile.ownedVehicles.push(vehicle.id);
    }
    PVO.profile.selectedVehicle = vehicle.id;
    PVO.profile.selectedCamouflage = PVO.getLook(vehicle.id).paint;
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
    PVO.workshop?.describe(vehicle);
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
    if (!garagePanel.hidden && vehicle.preview && PVO.setMenuShowcaseVehicle) {
      PVO.queueGaragePreview(vehicle.id);
    }
  }

  function openGarage(vehicleId = PVO.profile.selectedVehicle) {
    const garageVehicles = getGarageVehicles();
    const selectedIndex = garageVehicles.findIndex(vehicle => vehicle.id === vehicleId);
    garageIndex = selectedIndex >= 0 ? selectedIndex : 0;
    renderGarage();
  }

  function moveGarageSelection(direction) {
    const garageVehicles = getGarageVehicles();
    garageIndex = (garageIndex + direction + garageVehicles.length) % garageVehicles.length;
    if(PVO.bay?.active)PVO.bay.effects.requestLanding(garageVehicles[garageIndex].id);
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

  function element(tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  function supply(item) {
    const rocket = !!item.stockKey;
    const stock = rocket ? PVO.profile : PVO.profile.ammoStock;
    const key = item.stockKey || item.id;
    const free = rocket ? item.freeMissionRockets : PVO.missionBonus(item.id);
    return { stock, key, free, name: rocket ? PVO.t(item.nameKey) : ammoName(item) };
  }

  function insignia(item) {
    const art = element('span', 'ordnance' + (item.stockKey ? ' missile' : ''));
    art.setAttribute('aria-hidden', 'true');
    art.style.setProperty('--tip', item.iconColor || (item.stockKey === 'zrkRocketStock' ? '#cbde96' : '#9ed6ef'));
    art.append(element('i',''), element('i',''), element('i',''));
    return art;
  }

  const supplyToast=element('div','supply-confirmation');
  supplyToast.hidden=true;
  supplyToast.setAttribute('role','status');
  supplyToast.setAttribute('aria-live','polite');
  document.getElementById('panel-inventory').append(supplyToast);
  const quietMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let toastTimer,stockTimer,lastStock,toastAnimation,stockAnimation;
  function confirmSupply(name,count,before,after,paid,amount) {
    clearTimeout(toastTimer);
    clearTimeout(stockTimer);
    toastAnimation?.cancel();
    stockAnimation?.cancel();
    lastStock?.classList.remove('stock-updated');
    const fmt=n=>n.toLocaleString();
    supplyToast.hidden=false;
    const title=element('strong','', '✓ '+PVO.t('supplyAdded')+' +'+fmt(count)+' · '+name);
    const change=element('span','',PVO.t('ammoQuantity',{count:fmt(before)+' → '+fmt(after)}));
    const cost=element('b','', '−$'+paid.toLocaleString('en-US'));
    supplyToast.replaceChildren(title,change,cost);
    lastStock=amount;
    amount.classList.add('stock-updated');
    if(!quietMotion.matches) {
      toastAnimation=supplyToast.animate?.([
        {opacity:0,translate:'0 -8px'}, {opacity:1,translate:'0 0',offset:.09},
        {opacity:1,offset:.87}, {opacity:0,translate:'0 -4px'}
      ],{duration:2600,easing:'ease-out'});
      stockAnimation=amount.animate?.([{scale:1},{scale:1.12},{scale:1}],{duration:420,easing:'ease-out'});
    }
    stockTimer=setTimeout(()=>amount.classList.remove('stock-updated'),1800);
    toastTimer=setTimeout(()=>{supplyToast.hidden=true;},2600);
  }
  function renderConsumables() {
    supplyToast.hidden=true;
    consumableList.replaceChildren();
    consumableList.setAttribute('aria-labelledby', 'consumable-category-' + consumableCategory);
    consumableCategoryTabs.forEach(button => {
      const selected = button.dataset.consumableCategory === consumableCategory;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-selected', selected);
    });
    const rockets = consumableCategory === 'zrk';
    const products = rockets ? ['zrk2m','strela10'].map(id => PVO.getRocketSystem(id))
      : PVO.getAmmunitionForSelectedWeapon();
    const refresh = [];
    for (const item of products) {
      const { stock, key, free, name } = supply(item);
      const card = element('article','supply-card');
      const info = element('div','supply-info');
      const amount = element('span','stock');
      const price = element('span','unit');
      PVO.setMoneyText(price, PVO.t('ammoPriceEach', {price:item.price}));
      info.append(element('strong','',name), amount, price);
      if (rockets) info.append(element('small','grant', PVO.t('ammoStarterFree',{count:free})));
      const quantity = element('input','');
      Object.assign(quantity, {type:'number', min:1, step:1, value:1, inputMode:'numeric'});
      quantity.setAttribute('aria-label', PVO.t('ammoQuantityToBuy',{caliber:name}));
      const stepper = element('div','stepper');
      const buy = element('button','supply-buy');
      buy.type = 'button';
      const limit = () => Math.max(0,Math.min(Math.floor(PVO.profile.dollars/item.price),
        Number.MAX_SAFE_INTEGER - (stock[key] || 0)));
      const valid = n => Number.isSafeInteger(n) && n > 0 && n <= limit() &&
        Number.isSafeInteger(n*item.price) && Number.isSafeInteger((stock[key] || 0)+n);
      function adjust(label, delta) {
        const btn = element('button','',label);
        btn.type = 'button';
        btn.setAttribute('aria-label',name + ' ' + label);
        btn.onclick = () => {
          quantity.value = Math.max(1,Math.min(limit(),Math.floor(Number(quantity.value))+delta));
          update();
        };
        return btn;
      }
      const minus = adjust('−',-1), plus = adjust('+',1), pack = adjust(rockets?'+5':'+100',rockets?5:100);
      stepper.append(minus,quantity,plus,pack);
      function update() {
        const n = Number(quantity.value);
        quantity.max = limit();
        minus.disabled = n <= 1;
        plus.disabled = pack.disabled = n >= limit();
        buy.disabled = !valid(n);
        const cost = Number.isSafeInteger(n) && n>0 && Number.isSafeInteger(n*item.price)
          ? '$'+(n*item.price).toLocaleString('en-US') : '—';
        PVO.setMoneyText(buy,PVO.t('ammoBuy')+'  '+cost);
        amount.textContent = PVO.t('ammoQuantity',{count:(stock[key] || 0).toLocaleString()});
      }
      refresh.push(update);
      quantity.oninput = update;
      buy.onclick = () => {
        const n = Number(quantity.value);
        if (!valid(n)) return;
        PVO.profile.dollars -= n*item.price;
        PVO.purchases.add(rockets?'rocket':'ammo',item.id || key,name,n*item.price,n);
        stock[key] = (stock[key] || 0)+n;
        PVO.saveProfile('urgent');
        PVO.updateMoneyUI();
        refresh.forEach(fn=>fn());
        confirmSupply(name,n,stock[key]-n,stock[key],n*item.price,amount);
      };
      update();
      card.append(insignia(item),info,stepper,buy);
      consumableList.append(card);
    }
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

  let pendingChoice;
  document.getElementById('btn-ammo-back').addEventListener('click',()=>{ pendingChoice = null; });
  function renderAmmoSelection() {
    const rocket = PVO.isZRKSelected();
    const items = rocket ? [PVO.getRocketSystem()] : PVO.getAmmunitionForSelectedWeapon();
    const start = document.getElementById('launch-shift');
    const options = items.map(item => ({item,...supply(item)}));
    const total = o => (o.stock[o.key] || 0) + o.free;
    let chosen = options.find(o=>o.key===(pendingChoice || PVO.profile.selectedAmmoType) && total(o)>0) ||
      options.find(o=>total(o)>0);
    document.getElementById('ammo-empty-note').hidden = !!chosen;
    document.getElementById('ammo-selection-hint').hidden = items.length===1;
    ammoSelectionList.replaceChildren();
    function sync() {
      for (const o of options) o.button.setAttribute('aria-pressed',o===chosen);
      start.disabled = !chosen;
      start.textContent = PVO.t('startMission') + (chosen ? '  ·  '+total(chosen).toLocaleString() : '');
    }
    for (const o of options) {
      const button = o.button = element('button','load-choice');
      button.type = 'button';
      const info = element('span','supply-info');
      info.append(element('strong','',o.name),
        element('span','stock',PVO.t('ammoQuantity',{count:(o.stock[o.key]||0).toLocaleString()})));
      if (o.free) info.append(element('small','grant',PVO.t('ammoStarterFree',{count:o.free})));
      button.append(insignia(o.item),info,element('b','load-total',total(o).toLocaleString()));
      button.disabled = total(o)<=0;
      button.onclick = () => { chosen = o; pendingChoice = o.key; sync(); };
      ammoSelectionList.append(button);
    }
    sync();
    start.onclick = () => {
      if (!chosen || total(chosen)<=0 || start.disabled) return;
      const difficulty = PVO.pendingDifficulty || PVO.profile.settings.difficulty;
      if (!PVO.startMission(difficulty,chosen.item.id)) return;
      start.disabled = true;
      pendingChoice = null;
      if (!rocket) {
        PVO.profile.selectedAmmoType = chosen.item.id;
        PVO.saveProfile('urgent');
      }
      PVO.pendingDifficulty = null;
      PVO.sound.init();
      PVO.departure.begin();
      PVO.ui.enterGameplay();
    };
  }


  function selectConsumableCategory(category) {
    if (category !== 'ammo' && category !== 'zrk') return false;
    consumableCategory = category;
    renderConsumables();
    return true;
  }

  PVO.shop = {
    openGarage,
    neighbourVehicles(id) {
      const vehicles=getGarageVehicles().filter(v=>v.preview);
      const i=vehicles.findIndex(v=>v.id===id), n=vehicles.length;
      if(i<0 || n<2) return [];
      return [...new Set([vehicles[(i+1)%n].id,vehicles[(i+n-1)%n].id])];
    },
    currentGarageVehicle: () => getGarageVehicles()[garageIndex],
    vehicleName,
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
