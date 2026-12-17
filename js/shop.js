window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  if (!Array.isArray(PVO.profile.ownedVehicles) || PVO.profile.ownedVehicles.length === 0) {
    PVO.profile.ownedVehicles = ['standard'];
  }
  if (!PVO.profile.ownedVehicles.includes('standard')) {
    PVO.profile.ownedVehicles.unshift('standard');
  }
  if (!PVO.profile.ownedVehicles.includes(PVO.profile.selectedVehicle)) {
    PVO.profile.selectedVehicle = 'standard';
  }

  const consumableList = document.getElementById('consumable-list');
  const ammoSelectionList = document.getElementById('ammo-selection-list');
  const tabButtons = Array.from(document.querySelectorAll('.shop-tab'));
  const garageName = document.getElementById('garage-vehicle-name');
  const garageDescription = document.getElementById('garage-vehicle-description');
  const garagePrice = document.getElementById('garage-vehicle-price');
  const garageAction = document.getElementById('btn-garage-action');
  const garageCounter = document.getElementById('garage-counter');
  const garagePanel = document.getElementById('panel-garage');
  let garageIndex = 0;
  let stockSaveTimeout = null;

  function vehicleName(vehicle) {
    const language = PVO.profile.settings.language;
    return vehicle.name[language] || vehicle.name.ru;
  }

  function selectVehicle(vehicleId) {
    const vehicle = PVO.VEHICLES.find(item => item.id === vehicleId);
    if (!vehicle || !vehicle.preview) return false;

    const owned = PVO.profile.ownedVehicles.includes(vehicle.id);
    if (owned && PVO.profile.selectedVehicle === vehicle.id) return true;
    if (!owned) {
      if (PVO.profile.dollars < vehicle.price) return false;
      PVO.profile.dollars -= vehicle.price;
      PVO.profile.ownedVehicles.push(vehicle.id);
    }

    PVO.profile.selectedVehicle = vehicle.id;
    PVO.saveProfile();
    if (PVO.applySelectedVehicle) PVO.applySelectedVehicle();
    PVO.updateMoneyUI();
    return true;
  }

  function renderGarage() {
    const vehicle = PVO.VEHICLES[garageIndex];
    if (!vehicle) return;

    const language = PVO.profile.settings.language;
    const owned = PVO.profile.ownedVehicles.includes(vehicle.id);
    const active = PVO.profile.selectedVehicle === vehicle.id;
    garageName.textContent = vehicleName(vehicle);
    garageDescription.textContent = vehicle.description[language] || vehicle.description.ru;
    if (vehicle.price) PVO.setMoneyText(garagePrice, `$${vehicle.price.toLocaleString('en-US')}`);
    else garagePrice.textContent = PVO.t('vehicleFree');
    garageCounter.textContent = `${garageIndex + 1} / ${PVO.VEHICLES.length}`;
    garagePanel.classList.toggle('is-coming-soon', !vehicle.preview);
    garageAction.disabled = !vehicle.preview || active ||
      (!owned && PVO.profile.dollars < vehicle.price);
    if (!vehicle.preview) garageAction.textContent = PVO.t('vehicleSoon');
    else if (active) garageAction.textContent = PVO.t('vehicleChosen');
    else if (owned) garageAction.textContent = PVO.t('vehicleChoose');
    else PVO.setMoneyText(garageAction, `${PVO.t('vehicleBuy')} $${vehicle.price.toLocaleString('en-US')}`);
    if (PVO.setMenuShowcaseVehicle) PVO.setMenuShowcaseVehicle(vehicle.id);
  }

  function openGarage() {
    const selectedIndex = PVO.VEHICLES.findIndex(vehicle => vehicle.id === PVO.profile.selectedVehicle);
    garageIndex = selectedIndex >= 0 ? selectedIndex : 0;
    renderGarage();
  }

  function moveGarageSelection(direction) {
    garageIndex = (garageIndex + direction + PVO.VEHICLES.length) % PVO.VEHICLES.length;
    renderGarage();
  }

  function chooseGarageVehicle() {
    const vehicle = PVO.VEHICLES[garageIndex];
    if (vehicle && selectVehicle(vehicle.id)) renderGarage();
  }

  document.getElementById('btn-garage-prev').addEventListener('click', () => moveGarageSelection(-1));
  document.getElementById('btn-garage-next').addEventListener('click', () => moveGarageSelection(1));
  garageAction.addEventListener('click', chooseGarageVehicle);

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

  function renderConsumables() {
    consumableList.replaceChildren();
    PVO.AMMUNITION.forEach(ammo => {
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
        PVO.saveProfile();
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

  function consumeRound(id) {
    const count = PVO.profile.ammoStock[id] || 0;
    if (count <= 0) return false;
    PVO.profile.ammoStock[id] = count - 1;
    clearTimeout(stockSaveTimeout);
    stockSaveTimeout = window.setTimeout(PVO.saveProfile, 1000);
    return true;
  }

  function flushAmmoStock() {
    clearTimeout(stockSaveTimeout);
    stockSaveTimeout = null;
    PVO.saveProfile();
  }

  function renderAmmoSelection() {
    ammoSelectionList.replaceChildren();
    const hasAmmo = PVO.AMMUNITION.some(ammo =>
      (PVO.profile.ammoStock[ammo.id] || 0) +
        (ammo.id === PVO.FREE_MISSION_AMMO.id ? PVO.FREE_MISSION_AMMO.count : 0) > 0
    );
    document.getElementById('ammo-empty-note').hidden = hasAmmo;
    PVO.AMMUNITION.forEach(ammo => {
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
        PVO.saveProfile();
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

  function selectShopTab(tabName) {
    tabButtons.forEach(tab => {
      const selected = tab.dataset.shopTab === tabName;
      tab.classList.toggle('active', selected);
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
    });
    document.getElementById('shop-upgrades').hidden = tabName !== 'upgrades';
    document.getElementById('shop-consumables').hidden = tabName !== 'consumables';
    if (tabName === 'consumables') renderConsumables();
  }

  tabButtons.forEach(tab => tab.addEventListener('click', () => selectShopTab(tab.dataset.shopTab)));

  PVO.shop = {
    openGarage,
    renderGarage,
    moveGarageSelection,
    selectVehicle,
    renderConsumables,
    renderAmmoSelection,
    selectShopTab
  };
  PVO.ammunition = { consumeRound, flush: flushAmmoStock };
  PVO.saveProfile();

  window.addEventListener('beforeunload', flushAmmoStock);
})(window.PVO);
