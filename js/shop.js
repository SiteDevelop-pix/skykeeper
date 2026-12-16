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
  const tabButtons = Array.from(document.querySelectorAll('.shop-tab'));
  const previewInstances = [];
  const vehicleCards = new Map();
  let cardsCreated = false;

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

    let dragging = false;
    let lastX = 0;
    const preview = { renderer, scene, camera, canvas, model, frame: 0 };
    canvas.addEventListener('pointerdown', event => {
      dragging = true;
      lastX = event.clientX;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (!dragging) return;
      model.group.rotation.y += (event.clientX - lastX) * 0.012;
      lastX = event.clientX;
      schedulePreviewRender(preview);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(eventName => {
      canvas.addEventListener(eventName, () => { dragging = false; });
    });

    previewInstances.push(preview);
    schedulePreviewRender(preview);
    return preview;
  }

  function schedulePreviewRender(preview) {
    if (preview.frame) return;
    preview.frame = window.requestAnimationFrame(() => {
      preview.frame = 0;
      if (!preview.canvas.isConnected || preview.canvas.offsetParent === null) return;
      const rect = preview.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      preview.renderer.setSize(rect.width, rect.height, false);
      preview.camera.aspect = rect.width / rect.height;
      preview.camera.updateProjectionMatrix();
      preview.renderer.render(preview.scene, preview.camera);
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

  function selectShopTab(tabName) {
    tabButtons.forEach(tab => {
      const selected = tab.dataset.shopTab === tabName;
      tab.classList.toggle('active', selected);
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
    });
    document.getElementById('shop-upgrades').hidden = tabName !== 'upgrades';
    document.getElementById('shop-vehicles').hidden = tabName !== 'vehicles';
    if (tabName === 'vehicles') {
      renderVehicles();
      previewInstances.forEach(schedulePreviewRender);
    }
  }

  tabButtons.forEach(tab => tab.addEventListener('click', () => selectShopTab(tab.dataset.shopTab)));

  PVO.shop = { renderVehicles, selectShopTab };
  PVO.saveProfile();

  window.addEventListener('resize', () => {
    previewInstances.forEach(schedulePreviewRender);
  });
})(window.PVO);
