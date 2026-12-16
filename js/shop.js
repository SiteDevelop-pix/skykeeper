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

  const list = document.getElementById('vehicle-list');
  const consumableList = document.getElementById('consumable-list');
  const ammoSelectionList = document.getElementById('ammo-selection-list');
  const tabButtons = Array.from(document.querySelectorAll('.shop-tab'));
  const previewInstances = [];
  const vehicleCards = new Map();
  let cardsCreated = false;
  let stockSaveTimeout = null;

  function vehicleName(vehicle) {
    const language = PVO.profile.settings.language;
    return vehicle.name[language] || vehicle.name.ru;
  }

  function createPreview(canvas, vehicle) {
    if (!canvas || !vehicle.preview) return null;
    if (!window.THREE) return null;
    const factory = vehicle.model === 'alternate'
      ? PVO.createPickupModel2
      : PVO.createPickupModel1;
    if (typeof factory !== 'function') return null;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace || renderer.outputEncoding;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(5.8, 3.0, 7.2);
    camera.lookAt(0, 1.0, 0);

    scene.add(new THREE.HemisphereLight(0xd9f4df, 0x263126, 2.0));
    const key = new THREE.DirectionalLight(0xfff1c4, 2.2);
    key.position.set(5, 8, 4);
    scene.add(key);

    const model = factory({ scene, baseHeight: 0 });
    model.group.rotation.y = -0.55;
    model.group.scale.setScalar(0.78);

    const previewMaterials = new Map();
    model.group.traverse(object => {
      if (!object.isMesh) return;
      const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
      // The blank side-decal texture uses alpha; removing it would turn the panel white.
      if (sourceMaterials.some(material =>
        material && material.transparent && material.depthWrite === false && material.map
      )) {
        object.visible = false;
        return;
      }
      const simplifyMaterial = material => {
        if (!material) return material;
        if (previewMaterials.has(material.uuid)) return previewMaterials.get(material.uuid);
        const clone = material.clone();
        [
          'map', 'lightMap', 'aoMap', 'emissiveMap', 'bumpMap', 'normalMap',
          'displacementMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'envMap'
        ].forEach(property => { clone[property] = null; });
        clone.needsUpdate = true;
        previewMaterials.set(material.uuid, clone);
        return clone;
      };
      object.material = Array.isArray(object.material)
        ? object.material.map(simplifyMaterial)
        : simplifyMaterial(object.material);
    });

    let dragPointerId = null;
    let lastX = 0;
    const preview = {
      renderer,
      scene,
      camera,
      canvas,
      model,
      targetYaw: Math.atan2(camera.position.x, camera.position.z),
      orbitYaw: Math.atan2(camera.position.x, camera.position.z),
      orbitRadius: Math.hypot(camera.position.x, camera.position.z),
      cameraHeight: camera.position.y,
      lastFrameTime: 0,
      frame: 0
    };
    canvas.addEventListener('pointerdown', event => {
      if (dragPointerId !== null || event.button !== 0) return;
      dragPointerId = event.pointerId;
      lastX = event.clientX;
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    canvas.addEventListener('pointermove', event => {
      if (event.pointerId !== dragPointerId) return;
      preview.targetYaw -= (event.clientX - lastX) * 0.008;
      lastX = event.clientX;
      schedulePreviewRender(preview);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(eventName => {
      canvas.addEventListener(eventName, event => {
        if (event.pointerId !== dragPointerId) return;
        dragPointerId = null;
      });
    });

    previewInstances.push(preview);
    schedulePreviewRender(preview);
    return preview;
  }

  function schedulePreviewRender(preview) {
    if (preview.frame) return;
    preview.frame = window.requestAnimationFrame(time => {
      preview.frame = 0;
      if (!preview.canvas.isConnected || preview.canvas.offsetParent === null) {
        preview.lastFrameTime = 0;
        return;
      }
      const rect = preview.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dt = preview.lastFrameTime
        ? Math.min((time - preview.lastFrameTime) / 1000, 0.05)
        : 1 / 60;
      preview.lastFrameTime = time;
      const yawDelta = preview.targetYaw - preview.orbitYaw;
      preview.orbitYaw += yawDelta * (1 - Math.exp(-14 * dt));
      preview.camera.position.set(
        Math.sin(preview.orbitYaw) * preview.orbitRadius,
        preview.cameraHeight,
        Math.cos(preview.orbitYaw) * preview.orbitRadius
      );
      preview.camera.lookAt(0, 1, 0);
      preview.renderer.setSize(rect.width, rect.height, false);
      preview.camera.aspect = rect.width / rect.height;
      preview.camera.updateProjectionMatrix();
      preview.renderer.render(preview.scene, preview.camera);
      if (Math.abs(yawDelta) > 0.0005) schedulePreviewRender(preview);
    });
  }

  function createVehicleCard(vehicle) {
    const card = document.createElement('article');
    const previewWrap = document.createElement('div');
    previewWrap.className = 'vehicle-preview';
    if (vehicle.preview) {
      const canvas = document.createElement('canvas');
      canvas.className = 'vehicle-canvas';
      canvas.setAttribute('aria-label', vehicleName(vehicle));
      previewWrap.append(canvas);
      card.preview = createPreview(canvas, vehicle);
    } else {
      const placeholder = document.createElement('i');
      placeholder.className = 'fa-solid fa-truck-field';
      placeholder.setAttribute('aria-hidden', 'true');
      previewWrap.append(placeholder);
    }

    const name = document.createElement('h3');
    card.vehicleName = name;
    const price = document.createElement('span');
    price.className = 'vehicle-price';
    card.price = price;
    const status = document.createElement('span');
    status.className = 'vehicle-status';
    card.status = status;

    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'vehicle-action';
    card.action = action;
    action.addEventListener('click', () => {
      if (!vehicle.preview) return;
      const owned = PVO.profile.ownedVehicles.includes(vehicle.id);
      if (owned) {
        if (PVO.profile.selectedVehicle === vehicle.id) return;
        PVO.profile.selectedVehicle = vehicle.id;
      } else {
        if (PVO.profile.dollars < vehicle.price) return;
        PVO.profile.dollars -= vehicle.price;
        PVO.profile.ownedVehicles.push(vehicle.id);
        PVO.profile.selectedVehicle = vehicle.id;
      }
      PVO.saveProfile();
      if (PVO.applySelectedVehicle) PVO.applySelectedVehicle();
      PVO.updateMoneyUI();
      renderVehicles();
    });

    card.append(previewWrap, name, price, status, action);
    return card;
  }

  function renderVehicles() {
    if (!cardsCreated) {
      list.replaceChildren();
      PVO.VEHICLES.forEach(vehicle => {
        const card = createVehicleCard(vehicle);
        vehicleCards.set(vehicle.id, card);
        list.append(card);
      });
      cardsCreated = true;
    }

    PVO.VEHICLES.forEach(vehicle => {
      const card = vehicleCards.get(vehicle.id);
      const owned = PVO.profile.ownedVehicles.includes(vehicle.id);
      const active = PVO.profile.selectedVehicle === vehicle.id;
      card.className = `vehicle-card${active ? ' active' : ''}${!vehicle.preview ? ' coming-soon' : ''}`;
      card.vehicleName.textContent = vehicleName(vehicle);
      card.price.textContent = vehicle.preview
        ? (vehicle.price ? `$${vehicle.price.toLocaleString('en-US')}` : PVO.t('vehicleFree'))
        : '';
      card.status.textContent = !vehicle.preview ? PVO.t('vehicleSoon')
        : active ? PVO.t('vehicleChosen')
          : owned ? PVO.t('vehicleOwned') : '';
      card.action.disabled = !vehicle.preview || active ||
        (!owned && PVO.profile.dollars < vehicle.price);
      card.action.textContent = !vehicle.preview ? PVO.t('vehicleSoon')
        : active ? PVO.t('vehicleChosen')
          : owned ? PVO.t('vehicleChoose')
            : `${PVO.t('vehicleBuy')} $${vehicle.price.toLocaleString('en-US')}`;
    });
  }

  function ammoName(ammo) {
    return ammo.caliber + (ammo.tracer ? ` · ${PVO.t('ammoTracer')}` : '');
  }

  function createAmmoIcon(ammo) {
    const icon = document.createElement('i');
    icon.className = 'fa-solid fa-cartridge consumable-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.style.color = ammo.iconColor;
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
      price.textContent = PVO.t('ammoPriceEach', { price: ammo.price });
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
        totalPrice.textContent = validTotal
          ? PVO.t('ammoTotalPrice', { total: total.toLocaleString('en-US') })
          : '—';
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
    document.getElementById('shop-vehicles').hidden = tabName !== 'vehicles';
    if (tabName === 'consumables') renderConsumables();
    if (tabName === 'vehicles') {
      renderVehicles();
      previewInstances.forEach(schedulePreviewRender);
    }
  }

  tabButtons.forEach(tab => tab.addEventListener('click', () => selectShopTab(tab.dataset.shopTab)));

  PVO.shop = { renderVehicles, renderConsumables, renderAmmoSelection, selectShopTab };
  PVO.ammunition = { consumeRound, flush: flushAmmoStock };
  PVO.saveProfile();

  window.addEventListener('beforeunload', flushAmmoStock);
  window.addEventListener('resize', () => {
    previewInstances.forEach(schedulePreviewRender);
  });
})(window.PVO);
