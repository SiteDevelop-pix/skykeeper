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

  function vehicleName(vehicle) {
    const language = PVO.profile.settings.language;
    return vehicle.name[language] || vehicle.name.ru;
  }

  function disposePreview(preview) {
    if (!preview) return;
    preview.renderer.dispose();
  }

  function createPreview(canvas, vehicle) {
    if (!canvas || !vehicle.preview) return null;
    if (!window.THREE) return null;
    const factory = vehicle.model === 'alternate'
      ? PVO.createPickupModel2
      : PVO.createPickupModel1;
    if (typeof factory !== 'function') return null;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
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

    let dragging = false;
    let lastX = 0;
    let targetRotation = model.group.rotation.y;
    canvas.addEventListener('pointerdown', event => {
      dragging = true;
      lastX = event.clientX;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (!dragging) return;
      targetRotation += (event.clientX - lastX) * 0.012;
      lastX = event.clientX;
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(eventName => {
      canvas.addEventListener(eventName, () => { dragging = false; });
    });

    const preview = { renderer, scene, camera, canvas, model, targetRotation: () => targetRotation };
    previewInstances.push(preview);
    return preview;
  }

  function renderVehicles() {
    previewInstances.forEach(disposePreview);
    previewInstances.length = 0;
    list.replaceChildren();
    PVO.VEHICLES.forEach(vehicle => {
      const owned = PVO.profile.ownedVehicles.includes(vehicle.id);
      const active = PVO.profile.selectedVehicle === vehicle.id;
      const card = document.createElement('article');
      card.className = `vehicle-card${active ? ' active' : ''}${!vehicle.preview ? ' coming-soon' : ''}`;

      const previewWrap = document.createElement('div');
      previewWrap.className = 'vehicle-preview';
      if (vehicle.preview) {
        const canvas = document.createElement('canvas');
        canvas.className = 'vehicle-canvas';
        canvas.setAttribute('aria-label', vehicleName(vehicle));
        previewWrap.append(canvas);
        createPreview(canvas, vehicle);
      } else {
        const placeholder = document.createElement('i');
        placeholder.className = 'fa-solid fa-truck-field';
        placeholder.setAttribute('aria-hidden', 'true');
        previewWrap.append(placeholder);
      }

      const name = document.createElement('h3');
      name.textContent = vehicleName(vehicle);
      const status = document.createElement('span');
      status.className = 'vehicle-status';
      if (!vehicle.preview) status.textContent = PVO.t('vehicleSoon');
      else if (active) status.textContent = PVO.t('vehicleChosen');
      else if (owned) status.textContent = PVO.t('vehicleOwned');

      const action = document.createElement('button');
      action.type = 'button';
      action.className = 'vehicle-action';

      if (!vehicle.preview) {
        action.disabled = true;
        action.textContent = PVO.t('vehicleSoon');
      } else if (active) {
        action.disabled = true;
        action.textContent = PVO.t('vehicleChosen');
      } else if (owned) {
        action.textContent = PVO.t('vehicleChoose');
        action.addEventListener('click', () => {
          PVO.profile.selectedVehicle = vehicle.id;
          PVO.saveProfile();
          if (PVO.applySelectedVehicle) PVO.applySelectedVehicle();
          PVO.updateMoneyUI();
          renderVehicles();
        });
      } else {
        action.textContent = `${PVO.t('vehicleBuy')} $${vehicle.price.toLocaleString('en-US')}`;
        action.disabled = PVO.profile.dollars < vehicle.price;
        action.addEventListener('click', () => {
          if (PVO.profile.dollars < vehicle.price) return;
          PVO.profile.dollars -= vehicle.price;
          PVO.profile.ownedVehicles.push(vehicle.id);
          PVO.profile.selectedVehicle = vehicle.id;
          PVO.saveProfile();
          if (PVO.applySelectedVehicle) PVO.applySelectedVehicle();
          PVO.updateMoneyUI();
          renderVehicles();
        });
      }

      card.append(previewWrap, name, status, action);
      list.append(card);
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
    if (tabName === 'vehicles') renderVehicles();
  }

  tabButtons.forEach(tab => tab.addEventListener('click', () => selectShopTab(tab.dataset.shopTab)));

  PVO.shop = { renderVehicles, selectShopTab };
  PVO.saveProfile();

  function resizeAndRender() {
    previewInstances.forEach(preview => {
      const rect = preview.canvas.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return;
      preview.renderer.setSize(rect.width, rect.height, false);
      preview.camera.aspect = rect.width / rect.height;
      preview.camera.updateProjectionMatrix();
    });
  }

  function animate() {
    previewInstances.forEach(preview => {
      if (preview.canvas.offsetParent === null) return;
      preview.model.group.rotation.y += (preview.targetRotation() - preview.model.group.rotation.y) * 0.12;
      preview.renderer.render(preview.scene, preview.camera);
    });
    window.requestAnimationFrame(animate);
  }

  window.addEventListener('resize', resizeAndRender);
  animate();
})(window.PVO);
