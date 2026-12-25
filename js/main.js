(function (PVO) {
  'use strict';

  const hasCoarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const hasFinePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
  PVO.isTouchDevice = !!hasCoarsePointer ||
    (!hasFinePointer && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window));
  document.documentElement.classList.toggle('touch-device', PVO.isTouchDevice);
  PVO.initWorld();
  PVO.initEntities();
  PVO.ui.initMenuBindings();

  const scene = PVO.scene;
  const renderer = PVO.renderer;
  const canvas = PVO.canvas;
  const sound = PVO.sound;
  const baseHeight = PVO.baseHeight;
  const terrainGroundHeightAt = (x, z) => PVO.getTerrainSurfaceHeight(x, z);

  const camera = new THREE.PerspectiveCamera(PVO.profile.settings.fov, window.innerWidth / window.innerHeight, 0.08, 2200);
  PVO.camera = camera;
  PVO.applyViewDistance = function () {
    const presets = {
      near: { far: 800, fogDensity: 0.0019 },
      medium: { far: 1500, fogDensity: 0.0013 },
      far: { far: 2200, fogDensity: 0.00105 }
    };
    const preset = presets[PVO.profile.settings.drawDistance] || presets.far;
    camera.far = preset.far;
    camera.updateProjectionMatrix();
    if (scene.fog && 'density' in scene.fog) scene.fog.density = preset.fogDensity;
  };
  PVO.applyViewDistance();
  const turretCamLocalPos = new THREE.Vector3(0, 0.20, 0.36);
  const zrkCamLocalPos = new THREE.Vector3(0, 0.12, 0.18);

  const difficultyPresets = {
    easy: { minSpeed: 12, maxSpeed: 17, attackChance: 0, deathChance: 0 },
    medium: { minSpeed: 20, maxSpeed: 29, attackChance: 0.08, deathChance: 0.12 },
    hard: { minSpeed: 32, maxSpeed: 44, attackChance: 0.5, deathChance: 0.24 },
    dangerous: { minSpeed: 48, maxSpeed: 65, attackChance: 0.82, deathChance: 0.4 }
  };
  const CRITICAL_12_7_HIT_CHANCE = 0.04;
  const DRONE_IGNITION_CHANCE = 0.4;

  const state = {
    playing: false,
    onTurret: true,
    walkPos: new THREE.Vector3(0, baseHeight + 1.75, 3.4),
    walkVelY: 0,
    grounded: true,

    wave: 1,
    kills: 0,
    shiftEarnings: 0,
    missed: 0,
    health: 100,
    dead: false,
    missionStarted: false,
    difficulty: PVO.profile.settings.difficulty || 'medium',
    dronesToSpawn: 0,
    spawnTimer: 0,
    waveCooldown: 0,

    yaw: 0,
    pitch: 0.14,
    targetYaw: 0,
    targetPitch: 0.14,
    lockAcquiredAt: 0,

    zoomed: false,
    firing: false,
    fireTimer: 0,
    barrelIdx: 0,
    shotCounter: 0,

    ammo: 0,
    maxAmmo: 200,
    reserveAmmo: 0,
    freeAmmo: 0,
    ammoType: '12-7x108',
    reloading: false,
    reloadTimer: 0,

    heat: 0,
    overheated: false,

    shake: 0,
    nextDroneId: 1
  };
  PVO.state = state;
  const zrkMission = {
    lockProgress: 0,
    lockCandidate: null,
    lockedTarget: null,
    rangeTarget: null,
    outOfRange: false,
    freeRocketsRemaining: 0,
    totalRockets: 0,
    ammoOut: false,
    reloadRequired: false,
    reloadRemaining: 0
  };
  PVO.zrkMission = zrkMission;

  const menuShowcaseCanvas = document.getElementById('menu-pickup-canvas');
  const menuShowcaseRenderer = new THREE.WebGLRenderer({
    canvas: menuShowcaseCanvas,
    alpha: true,
    antialias: false,
    powerPreference: 'low-power'
  });
  menuShowcaseRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PVO.isTouchDevice ? 0.9 : 1.15));
  menuShowcaseRenderer.outputColorSpace = THREE.SRGBColorSpace || menuShowcaseRenderer.outputEncoding;
  menuShowcaseRenderer.setClearColor(0x000000, 0);

  const menuShowcaseScene = new THREE.Scene();
  menuShowcaseScene.add(new THREE.HemisphereLight(0xe4f5e8, 0x26352c, 0.93));
  const menuShowcaseKeyLight = new THREE.DirectionalLight(0xffe6ad, 1.45);
  menuShowcaseKeyLight.position.set(-5, 9, 7);
  menuShowcaseScene.add(menuShowcaseKeyLight);
  const menuShowcaseRimLight = new THREE.DirectionalLight(0x74c69d, 0.55);
  menuShowcaseRimLight.position.set(5, 4, -6);
  menuShowcaseScene.add(menuShowcaseRimLight);

  function createMenuShowcasePlatformTexture() {
    const size = PVO.isTouchDevice ? 256 : 512;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    const image = context.createImageData(size, size);
    let seed = 93751;
    for (let index = 0; index < image.data.length; index += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const grain = (seed & 15) - 7;
      image.data[index] = 126 + grain;
      image.data[index + 1] = 131 + grain;
      image.data[index + 2] = 136 + grain;
      image.data[index + 3] = 255;
    }
    context.putImageData(image, 0, 0);

    const center = size / 2;
    context.lineWidth = Math.max(1, size / 320);
    context.strokeStyle = 'rgba(38, 44, 49, .24)';
    [0.3, 0.58, 0.88].forEach(radius => {
      context.beginPath();
      context.arc(center, center, center * radius, 0, Math.PI * 2);
      context.stroke();
    });
    for (let index = 0; index < 12; index++) {
      const angle = index * Math.PI / 6;
      const inner = center * 0.61;
      const outer = center * 0.86;
      context.beginPath();
      context.moveTo(center + Math.cos(angle) * inner, center + Math.sin(angle) * inner);
      context.lineTo(center + Math.cos(angle) * outer, center + Math.sin(angle) * outer);
      context.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
    else texture.encoding = THREE.sRGBEncoding;
    return texture;
  }

  const menuShowcasePlatform = new THREE.Group();
  const platformBase = new THREE.Mesh(
    new THREE.CylinderGeometry(3.55, 3.72, 0.28, 64),
    new THREE.MeshStandardMaterial({ color: 0x555a5f, metalness: 0.24, roughness: 0.82 })
  );
  platformBase.position.y = -0.18;
  menuShowcasePlatform.add(platformBase);
  const platformSurfaceTexture = createMenuShowcasePlatformTexture();
  const platformTop = new THREE.Mesh(
    new THREE.CylinderGeometry(3.28, 3.5, 0.08, 64),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: platformSurfaceTexture,
      metalness: 0.16,
      roughness: 0.9
    })
  );
  platformTop.position.y = -0.01;
  menuShowcasePlatform.add(platformTop);
  const platformTrim = new THREE.Group();
  menuShowcasePlatform.add(platformTrim);
  const platformRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.36, 0.035, 8, 96),
    new THREE.MeshStandardMaterial({
      color: 0x9ba1a5,
      emissive: 0x101316,
      metalness: 0.34,
      roughness: 0.68
    })
  );
  platformRing.rotation.x = Math.PI / 2;
  platformRing.position.y = 0.045;
  platformTrim.add(platformRing);
  const platformInnerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.98, 0.012, 6, 96),
    new THREE.MeshStandardMaterial({ color: 0x777e83, metalness: 0.3, roughness: 0.76 })
  );
  platformInnerRing.rotation.x = Math.PI / 2;
  platformInnerRing.position.y = 0.036;
  platformTrim.add(platformInnerRing);
  const platformBoltGeometry = new THREE.CylinderGeometry(0.035, 0.035, 0.018, 8);
  const platformBoltMaterial = new THREE.MeshStandardMaterial({
    color: 0xb5b9bb,
    metalness: 0.62,
    roughness: 0.42
  });
  for (let index = 0; index < 16; index++) {
    const angle = index * Math.PI / 8;
    const bolt = new THREE.Mesh(platformBoltGeometry, platformBoltMaterial);
    bolt.position.set(Math.cos(angle) * 3.08, 0.044, Math.sin(angle) * 3.08);
    platformTrim.add(bolt);
  }
  menuShowcaseScene.add(menuShowcasePlatform);

  const menuShowcaseVehicle = new THREE.Group();
  menuShowcaseScene.add(menuShowcaseVehicle);
  const initialShowcaseVehicleId = PVO.profile.selectedVehicle || 'standard';
  const initialShowcaseWeaponId = PVO.getSelectedWeaponId ? PVO.getSelectedWeaponId() : 'machinegun';
  const initialMenuPickupModel = PVO.createMenuPickupPreview(initialShowcaseVehicleId, initialShowcaseWeaponId);
  const initialModelId = initialShowcaseVehicleId === 'armored' || initialShowcaseVehicleId === 'landtrek'
    ? initialShowcaseVehicleId
    : 'standard';
  menuShowcaseVehicle.add(initialMenuPickupModel);
  function isWithinObjectTree(object, root) {
    for (let current = object; current; current = current.parent) {
      if (current === root) return true;
    }
    return false;
  }

  const menuPreviewModels = new Map([[`${initialModelId}:${initialShowcaseWeaponId}`, initialMenuPickupModel]]);
  const menuPreviewMaterials = new Map();
  const menuPreviewTextures = new Map();
  function downsampleMenuTexture(texture) {
    if (!texture || !texture.image) return texture;
    if (menuPreviewTextures.has(texture.uuid)) return menuPreviewTextures.get(texture.uuid);
    const image = texture.image;
    const sourceWidth = image.naturalWidth || image.videoWidth || image.width;
    const sourceHeight = image.naturalHeight || image.videoHeight || image.height;
    if (!sourceWidth || !sourceHeight) return texture;
    const scale = Math.min(1, 256 / Math.max(sourceWidth, sourceHeight));
    if (scale === 1) return texture;

    const textureCanvas = document.createElement('canvas');
    textureCanvas.width = Math.max(1, Math.round(sourceWidth * scale));
    textureCanvas.height = Math.max(1, Math.round(sourceHeight * scale));
    const context = textureCanvas.getContext('2d');
    context.drawImage(image, 0, 0, textureCanvas.width, textureCanvas.height);
    const lowResolutionTexture = new THREE.CanvasTexture(textureCanvas);
    lowResolutionTexture.wrapS = texture.wrapS;
    lowResolutionTexture.wrapT = texture.wrapT;
    lowResolutionTexture.repeat.copy(texture.repeat);
    lowResolutionTexture.offset.copy(texture.offset);
    lowResolutionTexture.center.copy(texture.center);
    lowResolutionTexture.rotation = texture.rotation;
    lowResolutionTexture.flipY = texture.flipY;
    lowResolutionTexture.colorSpace = texture.colorSpace;
    lowResolutionTexture.anisotropy = 1;
    menuPreviewTextures.set(texture.uuid, lowResolutionTexture);
    return lowResolutionTexture;
  }

  function simplifyMenuPreviewModel(model) {
    model.traverse(object => {
      if (!object.isMesh) return;
      if (object.userData.isPickupTailgateIcon) return;
      const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
      if (sourceMaterials.some(material =>
        material && material.transparent && material.depthWrite === false && material.map
      )) {
        object.visible = false;
        return;
      }
      const simplifyMaterial = material => {
        if (!material) return material;
        if (menuPreviewMaterials.has(material.uuid)) return menuPreviewMaterials.get(material.uuid);
        const clone = material.clone();
        clone.map = downsampleMenuTexture(material.map);
        clone.alphaMap = downsampleMenuTexture(material.alphaMap);
        clone.emissiveMap = downsampleMenuTexture(material.emissiveMap);
        [
          'lightMap', 'aoMap', 'bumpMap', 'normalMap', 'displacementMap',
          'roughnessMap', 'metalnessMap', 'envMap'
        ].forEach(property => { clone[property] = null; });
        clone.needsUpdate = true;
        menuPreviewMaterials.set(material.uuid, clone);
        return clone;
      };
      object.material = Array.isArray(object.material)
        ? object.material.map(simplifyMaterial)
        : simplifyMaterial(object.material);
    });
  }
  simplifyMenuPreviewModel(initialMenuPickupModel);

  PVO.setMenuShowcaseVehicle = function (vehicleId, selectedWeaponId) {
    const modelId = vehicleId === 'armored'
      ? 'armored'
      : vehicleId === 'landtrek'
        ? 'landtrek'
        : 'standard';
    const weaponId = selectedWeaponId || (PVO.getSelectedWeaponId ? PVO.getSelectedWeaponId() : 'machinegun');
    const cacheKey = `${modelId}:${weaponId}`;
    let model = menuPreviewModels.get(cacheKey);
    if (!model) {
      model = PVO.createMenuPickupPreview(modelId, weaponId);
      simplifyMenuPreviewModel(model);
      menuPreviewModels.set(cacheKey, model);
    }
    menuShowcaseVehicle.clear();
    menuShowcaseVehicle.add(model);
    return model;
  };

  const menuShowcaseCamera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  menuShowcaseCamera.position.set(6.6, 3.9, -7.6);
  menuShowcaseCamera.lookAt(0, 1.1, 0);
  let menuShowcaseWidth = 0;
  let menuShowcaseHeight = 0;
  let menuShowcasePointerId = null;
  let menuShowcasePointerX = 0;
  const menuShowcaseRaycaster = new THREE.Raycaster();
  const menuShowcasePointer = new THREE.Vector2();
  let lastMenuShowcaseRender = 0;

  function resizeMenuShowcase() {
    const rect = menuShowcaseCanvas.getBoundingClientRect();
    const width = Math.round(rect.width);
    const height = Math.round(rect.height);
    if (!width || !height || (width === menuShowcaseWidth && height === menuShowcaseHeight)) return;
    menuShowcaseWidth = width;
    menuShowcaseHeight = height;
    menuShowcaseRenderer.setSize(width, height, false);
    menuShowcaseCamera.aspect = width / height;
    menuShowcaseCamera.updateProjectionMatrix();
  }
  PVO.mountMenuShowcase = function (host) {
    if (!host || menuShowcaseCanvas.parentElement === host) return;
    host.appendChild(menuShowcaseCanvas);
    menuShowcaseWidth = 0;
    menuShowcaseHeight = 0;
    resizeMenuShowcase();
  };

  menuShowcaseCanvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || menuShowcasePointerId !== null) return;
    const showcaseModel = menuShowcaseVehicle.children[0];
    const tailgatePivot = showcaseModel && showcaseModel.userData.tailgatePivot;
    if (tailgatePivot && typeof showcaseModel.userData.toggleTailgate === 'function') {
      const rect = menuShowcaseCanvas.getBoundingClientRect();
      menuShowcasePointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );
      menuShowcaseScene.updateMatrixWorld(true);
      menuShowcaseRaycaster.setFromCamera(menuShowcasePointer, menuShowcaseCamera);
      const hits = menuShowcaseRaycaster.intersectObject(showcaseModel, true);
      if (hits.length && isWithinObjectTree(hits[0].object, tailgatePivot)) {
        showcaseModel.userData.toggleTailgate();
        event.preventDefault();
        return;
      }
    }
    menuShowcasePointerId = event.pointerId;
    menuShowcasePointerX = event.clientX;
    menuShowcaseCanvas.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  menuShowcaseCanvas.addEventListener('pointermove', event => {
    if (event.pointerId !== menuShowcasePointerId) return;
    menuShowcaseVehicle.rotation.y += (event.clientX - menuShowcasePointerX) * 0.008;
    menuShowcasePointerX = event.clientX;
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(eventName => {
    menuShowcaseCanvas.addEventListener(eventName, event => {
      if (event.pointerId === menuShowcasePointerId) menuShowcasePointerId = null;
    });
  });

  PVO.applyUpgrades = function () {
    state.maxAmmo = PVO.profile.owned.belt400 ? 400 : PVO.profile.owned.belt300 ? 300 : 200;
    if (state.ammo > state.maxAmmo) state.ammo = state.maxAmmo;
  };

  const keys = {};
  const drones = [];
  const bullets = [];
  const casings = [];
  const debrisPieces = [];
  const particles = [];
  const particlePool = [];
  const particleLimit = PVO.isTouchDevice ? 120 : 260;
  const shockwaves = [];
  const EXPLOSION_SIZE_MULTIPLIER = 3.5;
  const impactSites = [];
  const droneAttackTarget = new THREE.Vector3();
  const pickupFireLocalPos = new THREE.Vector3();
  let pickupFireRemaining = 0;
  let pickupFireTimer = 0;
  const pickupBurnStates = new WeakMap();
  const burntMaterialSources = new WeakMap();

  function syncAimTargets() {
    state.targetYaw = state.yaw;
    state.targetPitch = state.pitch;
  }

  function attachCameraToTurret() {
    const zrkSight = PVO.isZRKSelected() && PVO.activeZRKLauncher
      ? PVO.activeZRKLauncher.sightGroup
      : null;
    const cameraMount = zrkSight || PVO.turretPitch;
    if (camera.parent !== cameraMount) cameraMount.add(camera);
    syncAimTargets();
    camera.position.copy(zrkSight ? zrkCamLocalPos : turretCamLocalPos);
    camera.rotation.set(0, 0, 0);
    state.onTurret = true;
  }
  PVO.attachCameraToTurret = attachCameraToTurret;

  PVO.resetMissionForWeaponChange = function () {
    if (PVO.sound) PVO.sound.stopAll();
    PVO.clearTouchMovement();
    state.firing = false;
    state.zoomed = false;
    state.reloading = false;
    state.heat = 0;
    state.reloadTimer = 0;
    state.pitch = 0.14;
    state.targetPitch = 0.14;
    zrkMission.lockProgress = 0;
    zrkMission.lockCandidate = null;
    zrkMission.lockedTarget = null;
    zrkMission.reloadRequired = false;
    zrkMission.reloadRemaining = 0;
    zrkMission.rangeTarget = null;
    zrkMission.outOfRange = false;
  };

  function detachCameraToWalk(spawnNearPickup = false) {
    const worldPos = new THREE.Vector3();
    if (spawnNearPickup) {
      worldPos.copy(PVO.pickupGroup.position);
      worldPos.z += 3.4;
      worldPos.y = PVO.getTerrainSurfaceHeight(worldPos.x, worldPos.z) + 1.75;
    } else {
      camera.getWorldPosition(worldPos);
      const groundY = PVO.getTerrainSurfaceHeight(worldPos.x, worldPos.z);
      worldPos.y = Math.max(groundY + 1.75, worldPos.y);
    }
    if (camera.parent) camera.parent.remove(camera);
    scene.add(camera);

    state.walkPos.copy(worldPos);
    state.walkVelY = 0;
    state.grounded = true;
    state.onTurret = false;
    syncAimTargets();
    state.firing = false;
    state.zoomed = false;
    camera.position.copy(state.walkPos);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(state.pitch, state.yaw, 0);
  }
  attachCameraToTurret();

  const bulletGeo = new THREE.BoxGeometry(0.06, 0.06, 0.9);
  const tracerGeo = new THREE.BoxGeometry(0.11, 0.11, 4.8);
  const bulletMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3 });
  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xff5a22 });
  const redTracerMat = new THREE.MeshBasicMaterial({ color: 0xff1d2d });
  const tracerMaterials = new Map();
  const casingGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.075, 6);
  const debrisGeo = new THREE.BoxGeometry(0.16, 0.08, 0.42);
  const debrisMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x48443c, roughness: 0.82, metalness: 0.42 }),
    new THREE.MeshStandardMaterial({ color: 0x282b2a, roughness: 0.78, metalness: 0.36 }),
    new THREE.MeshStandardMaterial({ color: 0x645c4e, roughness: 0.88, metalness: 0.28 })
  ];
  const particleGeo = new THREE.DodecahedronGeometry(0.5, 0);
  const sparkGeo = new THREE.BoxGeometry(0.12, 0.12, 0.45);
  const ringGeo = new THREE.RingGeometry(0.8, 1.15, 24);
  const impactCraterMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.98,
    metalness: 0,
    side: THREE.DoubleSide
  });

  function spawnParticle(pos, vel, color, size, life, gravity = -3.5, isSmoke = false, opacity) {
    if (particles.length >= particleLimit) return;
    let particle = particlePool.pop();
    if (!particle) {
      const material = new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false
      });
      particle = {
        mesh: new THREE.Mesh(particleGeo, material),
        vel: new THREE.Vector3()
      };
      scene.add(particle.mesh);
    }
    particle.mesh.geometry = isSmoke ? particleGeo : sparkGeo;
    particle.mesh.material.color.setHex(color);
    particle.opacity = opacity === undefined ? (isSmoke ? 0.68 : 0.95) : opacity;
    particle.mesh.material.opacity = particle.opacity;
    particle.mesh.position.copy(pos);
    particle.mesh.scale.setScalar(size);
    particle.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    particle.mesh.visible = true;
    particle.vel.copy(vel);
    particle.life = life;
    particle.maxLife = life;
    particle.gravity = gravity;
    particle.isSmoke = isSmoke;
    particle.size = size;
    particles.push(particle);
  }

  function spawnExplosion(pos, isMidAir = false) {
    const durationScale = 1.28;
    const spawnExplosionParticle = (particlePos, velocity, color, size, life, gravity, isSmoke, opacity) => {
      velocity.multiplyScalar(0.84);
      spawnParticle(particlePos, velocity, color, size * EXPLOSION_SIZE_MULTIPLIER, life * durationScale, gravity, isSmoke, opacity);
    };
    const camWorld = new THREE.Vector3();
    camera.getWorldPosition(camWorld);
    const dist = pos.distanceTo(camWorld);
    sound.playExplosion(dist);
    if (dist < 220) state.shake = Math.min(0.55, state.shake + (1 - dist / 220) * 0.42);

    const rMat = new THREE.MeshBasicMaterial({
      color: isMidAir ? 0xffdf88 : 0xffc978,
      transparent: true, opacity: 0.85,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const ring = new THREE.Mesh(ringGeo, rMat);
    ring.scale.setScalar(EXPLOSION_SIZE_MULTIPLIER);
    ring.position.copy(pos);
    ring.lookAt(camWorld);
    scene.add(ring);
    shockwaves.push({
      mesh: ring,
      life: 0.52 * durationScale,
      maxLife: 0.52 * durationScale,
      sizeScale: EXPLOSION_SIZE_MULTIPLIER
    });

    const fireCount = isMidAir ? 12 : 10;
    for (let i = 0; i < fireCount; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5)
        .normalize().multiplyScalar(10 + Math.random() * 32);
      spawnExplosionParticle(pos, v, i % 2 ? 0xff7b1a : 0xffe066, 1.6 + Math.random() * 2.7, 0.6 + Math.random() * 0.45, isMidAir ? -1.5 : 2.5, true);
    }
    for (let i = 0; i < 8; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5)
        .normalize().multiplyScalar(5 + Math.random() * 18);
      spawnExplosionParticle(pos, v, 0x22201e, 2.2 + Math.random() * 3.2, 1.7 + Math.random() * 1.4, 2.8, true);
    }
    for (let i = 0; i < 7; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5)
        .normalize().multiplyScalar(18 + Math.random() * 48);
      spawnExplosionParticle(pos, v, 0xffaa33, 1.0 + Math.random() * 0.85, 1.3 + Math.random() * 1.1, -18, false);
    }
  }

  function spawnDroneDebris(pos, droneVelocity) {
    for (let i = 0; i < 7; i++) {
      const mesh = new THREE.Mesh(debrisGeo, debrisMaterials[Math.floor(Math.random() * debrisMaterials.length)]);
      mesh.position.copy(pos);
      mesh.scale.set(
        0.55 + Math.random() * 0.8,
        0.55 + Math.random() * 0.7,
        0.65 + Math.random() * 1.0
      );
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      scene.add(mesh);

      const velocity = new THREE.Vector3(
        Math.random() - 0.5,
        0.2 + Math.random() * 0.9,
        Math.random() - 0.5
      ).normalize().multiplyScalar(5 + Math.random() * 11);
      velocity.addScaledVector(droneVelocity, 0.16);
      debrisPieces.push({
        mesh,
        velocity,
        rotation: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        ),
        life: 2.2 + Math.random() * 1.3
      });
    }
  }

  function createDroneImpactSite(x, z, groundY) {
    const segments = 32;
    const phase = Math.random() * Math.PI * 2;
    const positions = [0, 0.04, 0];
    const colors = [];
    const indices = [];
    const centerColor = new THREE.Color(0x24150c);
    colors.push(centerColor.r, centerColor.g, centerColor.b);

    const rings = [
      { radius: 1.3, height: 0.035, color: 0x302015 },
      { radius: 2.6, height: 0.055, color: 0x3b2517 },
      { radius: 4.0, height: 0.38, color: 0x4b2f1e },
      { radius: 5.2, height: 0.045, color: 0x342014 }
    ];
    const ringStarts = [];

    rings.forEach((ring, ringIndex) => {
      ringStarts.push(positions.length / 3);
      const color = new THREE.Color(ring.color);
      for (let i = 0; i < segments; i++) {
        const angle = (i / segments) * Math.PI * 2;
        const irregularity = 1 + Math.sin(angle * 3 + phase) * 0.045 + Math.sin(angle * 7 - phase) * 0.022;
        const radius = ring.radius * irregularity;
        const dx = Math.cos(angle) * radius;
        const dz = Math.sin(angle) * radius;
        const terrainOffset = PVO.getTerrainSurfaceHeight(x + dx, z + dz) - groundY;
        const rimVariation = ringIndex === 2 ? Math.sin(angle * 4 + phase) * 0.025 : 0;
        positions.push(dx, terrainOffset + ring.height + rimVariation, dz);
        colors.push(color.r, color.g, color.b);
      }
    });

    for (let i = 0; i < segments; i++) {
      const current = ringStarts[0] + i;
      const next = ringStarts[0] + (i + 1) % segments;
      indices.push(0, next, current);
    }

    for (let ringIndex = 0; ringIndex < ringStarts.length - 1; ringIndex++) {
      const innerStart = ringStarts[ringIndex];
      const outerStart = ringStarts[ringIndex + 1];
      for (let i = 0; i < segments; i++) {
        const next = (i + 1) % segments;
        const inner = innerStart + i;
        const innerNext = innerStart + next;
        const outer = outerStart + i;
        const outerNext = outerStart + next;
        indices.push(inner, outerNext, outer, inner, innerNext, outerNext);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();

    const crater = new THREE.Mesh(geometry, impactCraterMaterial);
    crater.position.set(x, groundY, z);
    crater.receiveShadow = true;
    crater.renderOrder = 1;
    scene.add(crater);

    impactSites.push({
      mesh: crater,
      position: new THREE.Vector3(x, groundY + 3.5, z),
      smokeRemaining: 20,
      smokeTimer: 0
    });
  }

  function createDroneBuildingImpactSite(position) {
    const firePosition = position.clone();
    firePosition.y += 1.1;
    const light = new THREE.PointLight(0xff6b1a, 2.4, 34, 2);
    light.position.copy(firePosition);
    scene.add(light);
    impactSites.push({
      mesh: null,
      light,
      position: firePosition,
      smokeRemaining: 20,
      smokeTimer: 0,
      fireTimer: 0,
      phase: Math.random() * Math.PI * 2
    });
  }

  function spawnCasing(barrelIdx) {
    if (casings.length > 48) {
      const old = casings.shift();
      scene.remove(old.mesh);
    }
    const mesh = new THREE.Mesh(casingGeo, PVO.brassMat);
    const localPos = new THREE.Vector3(barrelIdx === 0 ? -0.22 : 0.22, 0.04, -0.14);
    PVO.gunGroup.localToWorld(localPos);
    mesh.position.copy(localPos);

    const sideDir = new THREE.Vector3(barrelIdx === 0 ? -1 : 1, 0.65 + Math.random() * 0.4, 0.25 + Math.random() * 0.3)
      .applyQuaternion(PVO.turretYaw.quaternion)
      .normalize()
      .multiplyScalar(2.4 + Math.random() * 1.1);

    scene.add(mesh);
    casings.push({
      mesh,
      vel: sideDir,
      rotVel: new THREE.Vector3(Math.random() * 18, Math.random() * 18, Math.random() * 18),
      life: 1.5
    });
  }

  let ammoEmptyEndTimer = null;

  function scheduleAmmoEmptyEnd() {
    if (ammoEmptyEndTimer) return;
    ammoEmptyEndTimer = window.setTimeout(() => {
      ammoEmptyEndTimer = null;
      if (state.missionStarted && state.ammo <= 0 && state.reserveAmmo <= 0 && state.freeAmmo <= 0) {
        PVO.endMission('ammo-empty');
      }
    }, 1600);
  }

  function fireShot() {
    if (!state.onTurret || PVO.isZRKSelected()) {
      state.firing = false;
      return;
    }
    const barrelCount = Math.min(
      Array.isArray(PVO.barrelAssemblies) ? PVO.barrelAssemblies.length : 0,
      Array.isArray(PVO.muzzleFlashMeshes) ? PVO.muzzleFlashMeshes.length : 0,
      Array.isArray(PVO.muzzleLocalPositions) ? PVO.muzzleLocalPositions.length : 0
    );
    if (barrelCount === 0) {
      state.firing = false;
      console.error('Cannot fire: machine-gun barrel assets are not initialized.');
      return;
    }
    if (state.ammo <= 0) {
      if (state.reserveAmmo > 0 && !state.reloading) startReload();
      else if (state.reserveAmmo <= 0) {
        state.firing = false;
        if (!ammoEmptyEndTimer) PVO.endMission('ammo-empty');
      }
      return;
    }
    if (state.reloading || state.overheated) {
      return;
    }

    if (state.freeAmmo > 0) {
      state.freeAmmo--;
    } else if (!PVO.ammunition.consumeRound(state.ammoType)) {
      state.ammo = 0;
      state.reserveAmmo = 0;
      state.firing = false;
      PVO.endMission('ammo-empty');
      return;
    }
    state.ammo--;
    state.shotCounter++;
    state.barrelIdx = (state.barrelIdx + 1) % barrelCount;
    const idx = state.barrelIdx;
    const ammoType = PVO.AMMUNITION_BY_ID[state.ammoType];
    const isTracer = ammoType.tracer || (PVO.profile.owned.redTracers && state.shotCounter % 2 === 0);

    const heatStep = PVO.profile.owned.coolingPro ? 1.1 : PVO.profile.owned.cooling ? 1.5 : 2.35;
    state.heat = Math.min(100, state.heat + heatStep);
    if (state.heat >= 100) {
      state.overheated = true;
      sound.playReloadCool();
    }

    const isBrowning = PVO.activeWeaponId === 'browning';
    if (isBrowning) {
      PVO.activeWeaponModel.triggerShot();
      sound.playBrowningShot();
    } else {
      PVO.barrelAssemblies[idx].recoil = 0.14;
      const flash = PVO.muzzleFlashMeshes[idx];
      flash.visible = true;
      flash.rotation.z = Math.random() * Math.PI;
      flash.scale.setScalar(0.85 + Math.random() * 0.45);
      setTimeout(() => { flash.visible = false; }, 38);
      PVO.muzzleLight.intensity = 7.5;
      sound.playShot(idx);
      spawnCasing(idx);
    }
    state.shake = Math.min(isBrowning ? 0.14 : 0.10, state.shake + (isBrowning ? 0.03 : 0.018));

    const startPos = isBrowning
      ? PVO.activeWeaponModel.getMuzzleWorldPositionAndDir().pos
      : PVO.muzzleLocalPositions[idx].clone();
    if (!isBrowning) PVO.gunGroup.localToWorld(startPos);

    const aimPoint = new THREE.Vector3(0, 0.20, -240);
    PVO.turretPitch.localToWorld(aimPoint);
    const dir = aimPoint.sub(startPos).normalize();

    const spreadFactor = PVO.profile.owned.stabilizer ? 0.55 : 1;
    const spread = (state.zoomed ? 0.0020 : 0.0035) * spreadFactor;
    dir.x += (Math.random() - 0.5) * spread;
    dir.y += (Math.random() - 0.5) * spread;
    dir.z += (Math.random() - 0.5) * spread;
    dir.normalize();

    let tracerMaterial = PVO.profile.owned.redTracers ? redTracerMat : tracerMat;
    if (ammoType.tracer) {
      if (!tracerMaterials.has(ammoType.id)) {
        tracerMaterials.set(ammoType.id, new THREE.MeshBasicMaterial({ color: ammoType.iconColor }));
      }
      tracerMaterial = tracerMaterials.get(ammoType.id);
    }
    const mesh = new THREE.Mesh(isTracer ? tracerGeo : bulletGeo, isTracer ? tracerMaterial : bulletMat);
    mesh.position.copy(startPos);
    mesh.lookAt(startPos.clone().add(dir));
    scene.add(mesh);

    bullets.push({
      mesh,
      pos: startPos.clone(),
      prevPos: startPos.clone(),
      vel: dir.multiplyScalar(430),
      life: 2.6,
      isTracer
    });
    if (state.ammo <= 0 && state.reserveAmmo <= 0 && state.freeAmmo <= 0) {
      scheduleAmmoEmptyEnd();
    }
  }

  function startReload() {
    if (PVO.isZRKSelected()) {
      const launcher = PVO.activeZRKLauncher;
      const hasSpentTube = launcher && launcher.tubes.some(tube => !tube.loaded);
      const availableRockets = zrkMission.freeRocketsRemaining +
        Math.max(0, PVO.profile.zrkRocketStock || 0);
      if (!state.missionStarted || !state.onTurret || !hasSpentTube ||
          availableRockets <= 0 || zrkMission.reloadRemaining > 0) return;
      zrkMission.reloadRemaining = 10;
      zrkMission.reloadRequired = true;
      zrkMission.lockProgress = 0;
      zrkMission.lockCandidate = null;
      zrkMission.lockedTarget = null;
      sound.playReloadCool();
      return;
    }
    if (state.reloading) return;
    if (state.reserveAmmo <= 0 && state.heat < 10) return;
    if (state.ammo === state.maxAmmo && state.heat < 10) return;
    state.reloading = true;
    state.reloadTimer = 1.65;
    sound.playReloadCool();
  }
  PVO.reloadWeapon = startReload;

  function takeImpactDamage() {
    if (state.dead) return;
    state.missed++;
    const difficulty = difficultyPresets[state.difficulty] || difficultyPresets.medium;
    const armor = !!PVO.profile.owned.armor;
    if (Math.random() < difficulty.deathChance * (armor ? 0.5 : 1)) state.health = 0;
    else state.health = Math.max(0, state.health - (armor ? 25 : 40));
    PVO.ui.triggerDamageFlash();
    PVO.ui.updateHealth(state.health);

    if (state.health <= 0) {
      clearTimeout(ammoEmptyEndTimer);
      ammoEmptyEndTimer = null;
      state.dead = true;
      state.missionStarted = false;
      state.playing = false;
      state.firing = false;
      state.zoomed = false;
      PVO.clearTouchMovement();
      if (PVO.sound) PVO.sound.stopAll();
      if (PVO.ammunition) PVO.ammunition.flush();
      PVO.ui.showDeathScreen();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    } else {
      PVO.ui.showInjured();
    }
  }

  function damagePickup() {
    pickupFireRemaining = 12;
    pickupFireTimer = 0;
    blackenPickup();
  }

  function blackenPickup() {
    const pickup = PVO.pickupGroup;
    if (!pickup) return;
    let burnState = pickupBurnStates.get(pickup);
    if (!burnState) {
      burnState = { amount: 0, materials: new Map() };
      pickupBurnStates.set(pickup, burnState);
    }
    burnState.amount = Math.min(0.76, burnState.amount + 0.46);

    pickup.traverse(object => {
      if (!object.isMesh) return;
      const charMaterial = material => {
        if (!material || !material.color) return material;
        const original = burntMaterialSources.get(material) || material;
        let burnt = burnState.materials.get(original);
        if (!burnt) {
          burnt = original.clone();
          burnState.materials.set(original, burnt);
          burntMaterialSources.set(burnt, original);
        }
        burnt.color.copy(original.color).multiplyScalar(1 - burnState.amount);
        if (burnt.emissive && original.emissive) {
          burnt.emissive.copy(original.emissive).multiplyScalar(1 - burnState.amount);
        }
        if ('roughness' in burnt) burnt.roughness = Math.max(original.roughness || 0, 0.92);
        if ('metalness' in burnt) burnt.metalness = (original.metalness || 0) * (1 - burnState.amount);
        burnt.needsUpdate = true;
        return burnt;
      };
      object.material = Array.isArray(object.material)
        ? object.material.map(charMaterial)
        : charMaterial(object.material);
    });
  }

  function restorePickupAppearance() {
    const pickup = PVO.pickupGroup;
    const burnState = pickup && pickupBurnStates.get(pickup);
    if (!burnState) return;
    pickup.traverse(object => {
      if (!object.isMesh) return;
      const restore = material => burntMaterialSources.get(material) || material;
      object.material = Array.isArray(object.material)
        ? object.material.map(restore)
        : restore(object.material);
    });
    burnState.amount = 0;
  }

  function awardKillDollars(amount, mode) {
    PVO.profile.dollars += amount;
    if (state.missionStarted) state.shiftEarnings += amount;
    PVO.profile.totalKills++;
    PVO.saveProfile('background');
    PVO.quests.addProgress('kills', 1);
    PVO.quests.addProgress('earnings', amount);
    PVO.updateMoneyUI();
    PVO.ui.showRewardPopup(amount);
  }

  function registerDroneKill(drone) {
    state.kills++;
    PVO.ui.triggerHitmarker(true);
    sound.playHit(true);
    const isAttackingTarget = drone.mode === 'attack';
    if (isAttackingTarget) PVO.quests.addProgress('attack', 1);
    awardKillDollars(
      isAttackingTarget ? PVO.KILL_REWARDS.attack : PVO.KILL_REWARDS.standard,
      isAttackingTarget ? 'attack' : 'standard'
    );
  }

  function startWave(waveNum) {
    state.wave = waveNum;
    PVO.quests.addProgress('waves', 1);
    state.dronesToSpawn = 4 + waveNum * 2;
    state.spawnTimer = 1.2;
    PVO.ui.showBanner(PVO.t('waveFound', { wave: waveNum }));
  }

  function clearMissionEntities() {
    if (PVO.activeZRKLauncher) PVO.activeZRKLauncher.resetAll(0);
    zrkMission.lockProgress = 0;
    zrkMission.lockCandidate = null;
    zrkMission.lockedTarget = null;
    zrkMission.reloadRequired = false;
    zrkMission.reloadRemaining = 0;
    drones.forEach(drone => scene.remove(drone.mesh));
    drones.length = 0;
    bullets.forEach(bullet => scene.remove(bullet.mesh));
    bullets.length = 0;
    casings.forEach(casing => scene.remove(casing.mesh));
    casings.length = 0;
    particles.forEach(particle => {
      particle.mesh.visible = false;
      particlePool.push(particle);
    });
    particles.length = 0;
    shockwaves.forEach(wave => {
      scene.remove(wave.mesh);
      wave.mesh.material.dispose();
    });
    shockwaves.length = 0;
    impactSites.forEach(site => {
      if (site.mesh) {
        scene.remove(site.mesh);
        site.mesh.geometry.dispose();
      }
      if (site.light) scene.remove(site.light);
    });
    impactSites.length = 0;
  }

  PVO.startMission = function (difficulty, selectedAmmoId) {
    if (PVO.sound) PVO.sound.resumeAll();
    clearTimeout(ammoEmptyEndTimer);
    ammoEmptyEndTimer = null;
    const selectedDifficulty = difficultyPresets[difficulty] ? difficulty : 'medium';
    const zrkSelected = PVO.isZRKSelected();
    const requestedAmmoType = PVO.AMMUNITION_BY_ID[selectedAmmoId || PVO.profile.selectedAmmoType];
    const ammoType = zrkSelected
      ? requestedAmmoType || PVO.AMMUNITION_BY_ID[PVO.profile.selectedAmmoType] || PVO.AMMUNITION_BY_ID['12-7x108']
      : requestedAmmoType;
    if (!zrkSelected && !ammoType) return false;
    const stockAmmo = Math.max(0, Math.floor(PVO.profile.ammoStock[ammoType.id] || 0));
    const freeAmmo = !zrkSelected && ammoType.id === PVO.FREE_MISSION_AMMO.id
      ? PVO.FREE_MISSION_AMMO.count
      : 0;
    const availableAmmo = stockAmmo + freeAmmo;
    if (!zrkSelected && availableAmmo <= 0) return false;
    if (PVO.applySelectedVehicle) PVO.applySelectedVehicle(true);
    restorePickupAppearance();
    clearMissionEntities();
    detachCameraToWalk(true);
    if (PVO.attachCameraToTurret) PVO.attachCameraToTurret();
    state.difficulty = selectedDifficulty;
    state.missionStarted = true;
    PVO.quests.addProgress('missions', 1);
    state.dead = false;
    state.health = 100;
    state.wave = 0;
    state.kills = 0;
    pickupFireRemaining = 0;
    pickupFireTimer = 0;
    state.shotCounter = 0;
    state.shiftEarnings = 0;
    zrkMission.freeRocketsRemaining = zrkSelected ? PVO.ZRK_FREE_MISSION_ROCKETS : 0;
    zrkMission.totalRockets = zrkMission.freeRocketsRemaining +
      (zrkSelected ? Math.max(0, PVO.profile.zrkRocketStock || 0) : 0);
    if (zrkSelected && PVO.activeZRKLauncher) {
      PVO.activeZRKLauncher.resetAll(Math.min(2, zrkMission.totalRockets));
    }
    zrkMission.ammoOut = false;
    zrkMission.outOfRange = false;
    zrkMission.rangeTarget = null;
    zrkMission.reloadRequired = false;
    zrkMission.reloadRemaining = 0;
    state.missed = 0;
    state.waveCooldown = 0;
    state.firing = false;
    state.zoomed = false;
    state.reloading = false;
    state.freeAmmo = 0;
    state.reloadTimer = 0;
    state.fireTimer = 0;
    state.overheated = false;
    state.heat = 0;
    state.shake = 0;
    const hasBelt400 = !!PVO.profile.owned.belt400;
    const hasBelt300 = !!PVO.profile.owned.belt300;
    state.maxAmmo = hasBelt400 ? 400 : hasBelt300 ? 300 : 200;
    const missionAmmo = zrkSelected ? 0 : availableAmmo;
    state.ammoType = ammoType.id;
    state.ammo = Math.min(missionAmmo, state.maxAmmo);
    state.reserveAmmo = Math.max(0, missionAmmo - state.ammo);
    state.freeAmmo = zrkSelected ? 0 : freeAmmo;
    if (ammoType) PVO.profile.selectedAmmoType = ammoType.id;
    PVO.saveProfile('background');
    PVO.ui.updateHealth(state.health);
    startWave(1);
    return true;
  }

  PVO.endMission = function (reason) {
    if (!state.missionStarted || state.dead) return;
    if (PVO.sound) PVO.sound.stopAll();
    clearTimeout(ammoEmptyEndTimer);
    ammoEmptyEndTimer = null;
    const shiftKills = state.kills;
    const shiftEarnings = state.shiftEarnings;
    const activeDrones = drones.some(drone => drone.alive);
    const completedWaves = Math.max(0, state.wave -
      (state.dronesToSpawn === 0 && !activeDrones ? 0 : 1));
    const shotsFired = state.shotCounter;
    state.missionStarted = false;
    state.playing = false;
    PVO.clearTouchMovement();
    state.firing = false;
    state.zoomed = false;
    state.reloading = false;
    state.freeAmmo = 0;
    state.dronesToSpawn = 0;
    state.waveCooldown = 0;
    clearMissionEntities();
    if (PVO.ammunition) PVO.ammunition.flush();
    PVO.saveProfile('urgent');
    PVO.ui.showMenuScreen('main');
    PVO.ui.refreshLanguage();
    PVO.ui.showShiftResults({
      kills: shiftKills,
      waves: completedWaves,
      ammo: shotsFired,
      earnings: shiftEarnings,
      ammoEmpty: reason === 'ammo-empty'
    });
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  };

  function spawnDroneGroup() {
    const groupSize = (state.wave >= 2 && state.dronesToSpawn >= 2 && Math.random() < 0.45)
      ? Math.min(state.dronesToSpawn, 2 + (Math.random() < 0.35 ? 1 : 0))
      : 1;

    const spawnAngle = Math.random() * Math.PI * 2;
    const spawnDist = 520 + Math.random() * 120;
    const lowFlight = Math.random() < 0.18;
    const baseAlt = lowFlight
      ? 28 + Math.random() * 32
      : 85 + Math.random() * 65;
    const difficulty = difficultyPresets[state.difficulty] || difficultyPresets.medium;
    const speed = difficulty.minSpeed + Math.random() * (difficulty.maxSpeed - difficulty.minSpeed) +
      Math.min(5, (state.wave - 1) * 0.7);

    const modeRoll = Math.random();
    let mode = 'flyby';
    if (modeRoll < difficulty.attackChance) mode = 'attack';
    else if (modeRoll < difficulty.attackChance + 0.38) mode = 'weave';

    const missOffset = mode === 'attack'
      ? new THREE.Vector3(0, baseHeight + 3, 0)
      : new THREE.Vector3(
          Math.cos(spawnAngle + Math.PI + (Math.random() - 0.5) * 0.55) * 600,
          baseAlt + (Math.random() - 0.5) * 28,
          Math.sin(spawnAngle + Math.PI + (Math.random() - 0.5) * 0.55) * 600
        );

    const passAngle = spawnAngle + Math.PI / 2;
    const passOffset = mode === 'attack' ? 0 : (Math.random() < 0.5 ? -1 : 1) * (35 + Math.random() * 85);
    const selectedAmmo = PVO.AMMUNITION_BY_ID[state.ammoType];
    const bztReduction = PVO.profile.owned.bzt && state.ammoType !== '12-7x108' ? 1 : 0;
    const droneMaxHp = Math.max(1, selectedAmmo.hitsToDestroy - bztReduction);

    for (let i = 0; i < groupSize; i++) {
      state.dronesToSpawn--;
      const formOff = new THREE.Vector3(
        Math.cos(passAngle) * (i * 22 - (groupSize - 1) * 11),
        (i % 2) * 8,
        Math.sin(passAngle) * (i * 22 - (groupSize - 1) * 11)
      );

      const startPos = new THREE.Vector3(
        Math.cos(spawnAngle) * spawnDist + Math.cos(passAngle) * passOffset,
        baseHeight + baseAlt,
        Math.sin(spawnAngle) * spawnDist + Math.sin(passAngle) * passOffset
      ).add(formOff);

      const endPos = missOffset.clone().add(
        mode === 'attack' ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(Math.cos(passAngle) * passOffset, 0, Math.sin(passAngle) * passOffset)
      ).add(formOff);

      const dir = endPos.clone().sub(startPos).normalize();
      const mesh = PVO.createGeran2Mesh();
      mesh.position.copy(startPos);
      scene.add(mesh);

      drones.push({
        id: state.nextDroneId++,
        mesh,
        pos: startPos,
        prevPos: startPos.clone(),
        vel: dir.multiplyScalar(speed),
        baseDir: dir.clone().normalize(),
        speed,
        hp: droneMaxHp,
        maxHp: droneMaxHp,
        mode,
        phase: Math.random() * Math.PI * 2,
        alive: true,
        dying: false,
        burning: false,
        hitsTaken: 0,
        spinRate: 0,
        smokeTimer: 0,
        age: 0
      });
    }
  }

  function getDistanceToTurret() {
    const turretWorld = new THREE.Vector3();
    PVO.turretBase.getWorldPosition(turretWorld);
    return Math.hypot(state.walkPos.x - turretWorld.x, state.walkPos.z - turretWorld.z);
  }
  PVO.toggleTurret = function () {
    if (state.onTurret) {
      state.firing = false;
      state.zoomed = false;
      detachCameraToWalk();
    } else if (getDistanceToTurret() <= 5.2) {
      attachCameraToTurret();
    }
  };
  PVO.setTouchMovement = function (x, y) {
    keys.KeyW = y < -0.28;
    keys.KeyS = y > 0.28;
    keys.KeyA = x < -0.28;
    keys.KeyD = x > 0.28;
  };
  PVO.clearTouchMovement = function () {
    keys.KeyW = keys.KeyS = keys.KeyA = keys.KeyD = false;
  };

  document.addEventListener('pointerlockchange', () => {
    const locked = (document.pointerLockElement === canvas);
    state.playing = locked;
    PVO.ui.overlay.style.display = locked ? 'none' : 'flex';
    PVO.ui.hud.style.display = locked ? 'block' : 'none';
    if (locked) {
      state.lockAcquiredAt = performance.now();
      state.targetYaw = state.yaw;
      state.targetPitch = state.pitch;
      if (!state.missionStarted && !state.dead) PVO.startMission(PVO.profile.settings.difficulty);
    } else {
      state.firing = false;
      state.zoomed = false;
      Object.keys(keys).forEach(k => { keys[k] = false; });
      if (state.dead) {
        PVO.ui.overlay.style.display = 'none';
        PVO.ui.hud.style.display = 'none';
        return;
      }
      PVO.ui.showMenuScreen('main');
      PVO.ui.refreshLanguage();
    }
  });

  let touchAimPointerId = null;
  let touchAimX = 0;
  let touchAimY = 0;
  const maxAimRotation = 0.12;

  function applyAimInput(dx, dy, baseSensitivity) {
    const safeDx = Number.isFinite(dx) ? dx : 0;
    const safeDy = Number.isFinite(dy) ? dy : 0;
    const sensitivity = baseSensitivity * PVO.profile.settings.sensitivity;
    const invertY = PVO.profile.settings.invertY ? -1 : 1;
    const yawDelta = THREE.MathUtils.clamp(
      safeDx * sensitivity,
      -maxAimRotation,
      maxAimRotation
    );
    const pitchDelta = THREE.MathUtils.clamp(
      safeDy * sensitivity * invertY,
      -maxAimRotation,
      maxAimRotation
    );
    state.targetYaw -= yawDelta;
    const minPitch = state.onTurret ? -0.32 : -1.25;
    const maxPitch = state.onTurret ? 1.38 : 1.35;
    state.targetPitch = THREE.MathUtils.clamp(
      state.targetPitch - pitchDelta,
      minPitch,
      maxPitch
    );
  }

  const pickupTailgateRaycaster = new THREE.Raycaster();
  const pickupTailgatePointer = new THREE.Vector2();
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !state.playing || state.onTurret ||
        PVO.profile.selectedVehicle !== 'landtrek') return;
    const pickupModel = PVO.activePickupModel;
    const tailgatePivot = pickupModel && pickupModel.tailgatePivot;
    if (!tailgatePivot || typeof pickupModel.toggleTailgate !== 'function') return;

    const rect = canvas.getBoundingClientRect();
    pickupTailgatePointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    scene.updateMatrixWorld(true);
    pickupTailgateRaycaster.setFromCamera(pickupTailgatePointer, camera);
    const hits = pickupTailgateRaycaster.intersectObject(pickupModel.group, true);
    if (!hits.length || !isWithinObjectTree(hits[0].object, tailgatePivot)) return;

    pickupModel.toggleTailgate();
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  canvas.addEventListener('pointerdown', event => {
    if (!PVO.isTouchDevice || !state.playing || event.pointerType !== 'touch') return;
    touchAimPointerId = event.pointerId;
    touchAimX = event.clientX;
    touchAimY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== touchAimPointerId || !state.playing) return;
    const dx = event.clientX - touchAimX;
    const dy = event.clientY - touchAimY;
    touchAimX = event.clientX;
    touchAimY = event.clientY;
    const baseSens = state.onTurret ? (state.zoomed ? 0.0024 : 0.0043) : 0.0048;
    applyAimInput(dx, dy, baseSens);
    event.preventDefault();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(eventName => {
    canvas.addEventListener(eventName, event => {
      if (event.pointerId === touchAimPointerId) touchAimPointerId = null;
    });
  });

  const touchJoystick = document.getElementById('touch-joystick');
  const touchJoystickKnob = document.getElementById('touch-joystick-knob');
  let joystickPointerId = null;
  function updateTouchJoystick(event) {
    const rect = touchJoystick.getBoundingClientRect();
    const radius = rect.width * 0.34;
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(dx, dy);
    const scale = distance > radius ? radius / distance : 1;
    const x = dx * scale;
    const y = dy * scale;
    touchJoystickKnob.style.transform = `translate(${x}px, ${y}px)`;
    PVO.setTouchMovement(x / radius, y / radius);
  }
  touchJoystick.addEventListener('pointerdown', event => {
    if (!state.playing || state.onTurret) return;
    joystickPointerId = event.pointerId;
    touchJoystick.setPointerCapture(event.pointerId);
    updateTouchJoystick(event);
    event.preventDefault();
  });
  touchJoystick.addEventListener('pointermove', event => {
    if (event.pointerId === joystickPointerId) updateTouchJoystick(event);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(eventName => {
    touchJoystick.addEventListener(eventName, event => {
      if (event.pointerId !== joystickPointerId) return;
      joystickPointerId = null;
      touchJoystickKnob.style.transform = 'translate(0, 0)';
      PVO.clearTouchMovement();
    });
  });

  document.addEventListener('mousemove', (e) => {
    if (!state.playing || PVO.isTouchDevice) return;
    if (performance.now() - state.lockAcquiredAt < 140) return;

    const mx = e.movementX || 0;
    const my = e.movementY || 0;

    const baseSens = state.onTurret ? (state.zoomed ? 0.0008 : 0.0017) : 0.0019;
    applyAimInput(mx, my, baseSens);
  });

  window.addEventListener('mousedown', (e) => {
    if (!state.playing || PVO.isTouchDevice) return;
    if (e.button === 0 && state.onTurret) {
      if (PVO.isZRKSelected()) {
        e.preventDefault();
        PVO.fireZRK();
      } else {
        state.firing = true;
      }
    }
    if (e.button === 2 && state.onTurret) {
      if (!PVO.isZRKSelected()) state.zoomed = true;
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (PVO.isTouchDevice) return;
    if (e.button === 0) state.firing = false;
    if (e.button === 2) state.zoomed = false;
  });

  window.addEventListener('contextmenu', (e) => e.preventDefault());

  PVO.jump = function () {
    if (!state.playing || state.onTurret || !state.grounded) return;
    state.walkVelY = 7.2;
    state.grounded = false;
  };

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (!state.playing) return;

    if (e.code === 'KeyH') {
      const controlsHint = document.getElementById('controls-hint');
      const controlsToggle = document.getElementById('controls-toggle');
      controlsHint.hidden = !controlsHint.hidden;
      controlsToggle.setAttribute('aria-expanded', controlsHint.hidden ? 'false' : 'true');
    }

    if (e.code === 'Space') {
      const controlsHint = document.getElementById('controls-hint');
      if (!controlsHint.hidden) {
        controlsHint.hidden = true;
        document.getElementById('controls-toggle').setAttribute('aria-expanded', 'false');
        keys[e.code] = false;
        e.preventDefault();
        return;
      }
      if (e.repeat) {
        e.preventDefault();
        return;
      }
    }

    if (e.code === 'KeyR' && state.onTurret) startReload();
    if (e.code === 'KeyE' || e.code === 'KeyF') PVO.toggleTurret();

    if (e.code === 'Space') PVO.jump();
  });

  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    resizeMenuShowcase();
    if (PVO.isTouchDevice && window.matchMedia('(orientation: portrait)').matches && state.playing) {
      PVO.ui.pauseGameplay();
    }
  });

  const clock = new THREE.Clock();
  const tmpSeg = new THREE.Vector3();
  const tmpToCenter = new THREE.Vector3();
  const tmpClosest = new THREE.Vector3();
  const bulletImpact = new THREE.Vector3();
  const listenerPos = new THREE.Vector3();
  const listenerRight = new THREE.Vector3();
  const moveForward = new THREE.Vector3();
  const moveRight = new THREE.Vector3();
  const pickupCollisionCenter = new THREE.Vector3();
  const zrkProjectedPosition = new THREE.Vector3();
  const zrkCameraWorldPosition = new THREE.Vector3();
  const zrkLeadOffset = new THREE.Vector3();
  const zrkLeadPoint = new THREE.Vector3();
  const zrkZeroVelocity = new THREE.Vector3();

  function segmentHitsSphere(p0, p1, center, radius, hitPoint) {
    tmpSeg.subVectors(p1, p0);
    const segLenSq = tmpSeg.lengthSq();
    if (segLenSq < 1e-6) {
      const hit = p0.distanceTo(center) <= radius;
      if (hit && hitPoint) hitPoint.copy(p0);
      return hit;
    }
    tmpToCenter.subVectors(center, p0);
    const t = THREE.MathUtils.clamp(tmpToCenter.dot(tmpSeg) / segLenSq, 0, 1);
    tmpClosest.copy(p0).addScaledVector(tmpSeg, t);
    if (tmpClosest.distanceTo(center) > radius) return false;

    if (hitPoint) {
      const offsetSq = tmpToCenter.lengthSq();
      if (offsetSq <= radius * radius) {
        hitPoint.copy(p0);
      } else {
        const halfB = -tmpToCenter.dot(tmpSeg);
        const discriminant = Math.max(0, halfB * halfB - segLenSq * (offsetSq - radius * radius));
        const entryT = (-halfB - Math.sqrt(discriminant)) / segLenSq;
        if (entryT >= 0 && entryT <= 1) hitPoint.copy(p0).addScaledVector(tmpSeg, entryT);
        else hitPoint.copy(tmpClosest);
      }
    }
    return true;
  }

  function updateZRKTargeting(dt) {
    if (PVO.activeZRKLauncher && zrkMission.reloadRemaining <= 0 &&
        zrkMission.reloadRequired && !zrkMission.ammoOut &&
        PVO.activeZRKLauncher.tubes.some(tube => tube.loaded)) {
      zrkMission.reloadRequired = false;
    }
    if (!PVO.isZRKSelected() || !state.missionStarted || !state.onTurret ||
        zrkMission.ammoOut || zrkMission.reloadRequired || zrkMission.reloadRemaining > 0) {
      zrkMission.lockProgress = 0;
      zrkMission.lockCandidate = null;
      zrkMission.lockedTarget = null;
      zrkMission.rangeTarget = null;
      zrkMission.outOfRange = false;
      return;
    }

    camera.updateMatrixWorld(true);
    camera.getWorldPosition(zrkCameraWorldPosition);
    const sightBounds = document.querySelector('.zrk-reticle-square').getBoundingClientRect();
    const lockHalfWidth = sightBounds.width / window.innerWidth;
    const lockHalfHeight = sightBounds.height / window.innerHeight;
    let bestTarget = null;
    let bestDistanceSq = Infinity;
    let bestOutOfRangeTarget = null;
    let bestOutOfRangeDistanceSq = Infinity;
    for (const drone of drones) {
      if (!drone.alive || drone.dying) continue;
      zrkProjectedPosition.copy(drone.pos).project(camera);
      if (zrkProjectedPosition.z < -1 || zrkProjectedPosition.z > 1) continue;
      if (Math.abs(zrkProjectedPosition.x) > lockHalfWidth ||
          Math.abs(zrkProjectedPosition.y) > lockHalfHeight) continue;
      const distanceSq = zrkProjectedPosition.x * zrkProjectedPosition.x +
        zrkProjectedPosition.y * zrkProjectedPosition.y;
      if (zrkCameraWorldPosition.distanceTo(drone.pos) > PVO.ZRK_MAX_LOCK_RANGE) {
        if (distanceSq < bestOutOfRangeDistanceSq) {
          bestOutOfRangeDistanceSq = distanceSq;
          bestOutOfRangeTarget = drone;
        }
        continue;
      }
      if (distanceSq < bestDistanceSq) {
        bestDistanceSq = distanceSq;
        bestTarget = drone;
      }
    }

    if (!bestTarget) {
      zrkMission.lockCandidate = null;
      zrkMission.lockProgress = 0;
      zrkMission.lockedTarget = null;
      zrkMission.rangeTarget = bestOutOfRangeTarget;
      zrkMission.outOfRange = !!bestOutOfRangeTarget;
      return;
    }
    zrkMission.rangeTarget = bestTarget;
    zrkMission.outOfRange = false;
    if (bestTarget === zrkMission.lockCandidate) {
      zrkMission.lockProgress = Math.min(1, zrkMission.lockProgress + dt / 1.15);
    } else {
      zrkMission.lockCandidate = bestTarget;
      zrkMission.lockProgress = 0;
    }
    zrkMission.lockedTarget = zrkMission.lockProgress >= 1 ? bestTarget : null;
  }

  function getZRKInterceptPoint(target, missile) {
    const velocity = target.vel && target.vel.isVector3 ? target.vel : zrkZeroVelocity;
    zrkLeadOffset.subVectors(target.pos, missile.pos);
    const speed = Math.max(60, missile.speed || 0);
    const a = velocity.lengthSq() - speed * speed;
    const b = 2 * zrkLeadOffset.dot(velocity);
    const c = zrkLeadOffset.lengthSq();
    const discriminant = b * b - 4 * a * c;
    let interceptTime = 0;

    if (discriminant >= 0 && Math.abs(a) > 1e-6) {
      const root = Math.sqrt(discriminant);
      const firstRoot = (-b - root) / (2 * a);
      const secondRoot = (-b + root) / (2 * a);
      if (firstRoot > 0) interceptTime = firstRoot;
      if (secondRoot > 0 && (!interceptTime || secondRoot < interceptTime)) {
        interceptTime = secondRoot;
      }
    } else if (Math.abs(b) > 1e-6) {
      interceptTime = -c / b;
    }

    if (!Number.isFinite(interceptTime) || interceptTime <= 0) {
      interceptTime = Math.sqrt(c) / speed;
    }
    interceptTime = THREE.MathUtils.clamp(interceptTime, 0, 6);
    return zrkLeadPoint.copy(target.pos).addScaledVector(velocity, interceptTime);
  }

  PVO.fireZRK = function () {
    const launcher = PVO.activeZRKLauncher;
    const target = zrkMission.lockedTarget;
    const availableRockets = zrkMission.freeRocketsRemaining +
      Math.max(0, PVO.profile.zrkRocketStock || 0);
    if (!PVO.isZRKSelected() || !state.missionStarted || !state.playing ||
        !state.onTurret || zrkMission.ammoOut || availableRockets <= 0 ||
        zrkMission.reloadRequired || zrkMission.reloadRemaining > 0 ||
        !target || !target.alive || target.dying || !launcher) return false;
    camera.getWorldPosition(zrkCameraWorldPosition);
    if (zrkCameraWorldPosition.distanceTo(target.pos) > PVO.ZRK_MAX_LOCK_RANGE) return false;

    const tubeIndex = launcher.tubes.findIndex(tube => tube.loaded);
    if (tubeIndex < 0) {
      zrkMission.reloadRequired = true;
      return false;
    }

    const roll = Math.random();
    const outcome = roll < PVO.ZRK_HIT_CHANCE
      ? 'hit'
      : roll < PVO.ZRK_HIT_CHANCE + 0.1 ? 'miss' : 'ground';
    const aimPoint = target.pos.clone();
    if (outcome !== 'hit') {
      const deviation = outcome === 'ground' ? 34 : 48;
      aimPoint.x += (Math.random() - 0.5) * deviation;
      aimPoint.z += (Math.random() - 0.5) * deviation;
    }
    if (outcome === 'ground') {
      aimPoint.y = PVO.getTerrainHeight(aimPoint.x, aimPoint.z) + 1.2;
    } else if (outcome === 'miss') {
      aimPoint.y += (Math.random() - 0.5) * 24;
    }
    const fired = launcher.fireTube(tubeIndex, {
      fxRoot: scene,
      groundY: baseHeight,
      groundHeightAt: terrainGroundHeightAt,
      maxFlightSeconds: 10,
      turnRate: 3.0,
      guidanceTarget: missile => outcome === 'hit' && target.alive && !target.dying
        ? getZRKInterceptPoint(target, missile)
        : aimPoint,
      onMissile: missile => {
        missile.arcadeOutcome = outcome;
        missile.arcadeTarget = target;
        missile.impactResolved = false;
      },
      onFire: () => sound.playZRKLaunch()
    });
    if (!fired) return false;

    if (zrkMission.freeRocketsRemaining > 0) {
      zrkMission.freeRocketsRemaining--;
    } else {
      PVO.profile.zrkRocketStock--;
      PVO.saveProfile('background');
    }
    const remainingRockets = zrkMission.freeRocketsRemaining +
      Math.max(0, PVO.profile.zrkRocketStock || 0);
    zrkMission.ammoOut = remainingRockets <= 0;
    sound.stopZRKLock();
    state.shotCounter++;
    state.shake = Math.min(0.18, state.shake + 0.07);
    zrkMission.reloadRequired = zrkMission.ammoOut ||
      !launcher.tubes.some(tube => tube.loaded);
    zrkMission.lockProgress = 0;
    zrkMission.lockCandidate = null;
    zrkMission.lockedTarget = null;
    zrkMission.rangeTarget = null;
    zrkMission.outOfRange = false;
    return true;
  };

  function updateZRKMissileImpacts() {
    const launcher = PVO.activeZRKLauncher;
    if (!launcher) return;
    for (const missile of launcher.getActiveMissiles()) {
      if (missile.impactResolved) continue;
      const target = missile.arcadeTarget;
      if (missile.arcadeOutcome === 'hit' && target && target.alive && !target.dying &&
          segmentHitsSphere(missile.prevPos, missile.pos, target.pos, 3.6, bulletImpact)) {
        missile.impactResolved = true;
        target.hp = 0;
        registerDroneKill(target);
        spawnExplosion(bulletImpact, true);
        spawnDroneDebris(target.pos, target.vel);
        target.alive = false;
        target.dying = false;
        missile.age = missile.maxAge;
        for (const otherMissile of launcher.getActiveMissiles()) {
          if (otherMissile !== missile && otherMissile.arcadeTarget === target) {
            otherMissile.impactResolved = true;
            otherMissile.age = otherMissile.maxAge;
          }
        }
        continue;
      }

      const groundHeight = PVO.getTerrainHeight(missile.pos.x, missile.pos.z);
      if (missile.pos.y <= groundHeight + 0.35) {
        missile.impactResolved = true;
        spawnExplosion(missile.pos, true);
        missile.age = missile.maxAge;
      }
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    PVO.windUniform.value += dt;
    PVO.skyUniforms.uTime.value += dt;

    const smoothFactor = 1 - Math.exp(-32 * dt);
    state.yaw += (state.targetYaw - state.yaw) * smoothFactor;
    state.pitch += (state.targetPitch - state.pitch) * smoothFactor;

    const zoomFov = PVO.profile.owned.optics4 ? 16 : PVO.profile.owned.optics ? 22 : 30;
    const targetFov = (state.onTurret && state.zoomed) ? zoomFov : PVO.profile.settings.fov;
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, dt * 12);
    camera.updateProjectionMatrix();

    state.shake = Math.max(0, state.shake - dt * 1.4);
    const shakeX = (Math.random() - 0.5) * state.shake * 0.06;
    const shakeY = (Math.random() - 0.5) * state.shake * 0.06;

    if (state.onTurret) {
      PVO.turretYaw.rotation.y = state.yaw + shakeX;
      PVO.turretPitch.rotation.x = state.pitch + shakeY;
      const zrkSight = PVO.isZRKSelected() && PVO.activeZRKLauncher
        ? PVO.activeZRKLauncher.sightGroup
        : null;
      const cameraMount = zrkSight || PVO.turretPitch;
      if (camera.parent !== cameraMount) cameraMount.add(camera);
      camera.position.copy(zrkSight ? zrkCamLocalPos : turretCamLocalPos);
      camera.rotation.set(0, 0, 0);
    } else {
      if (state.playing) {
        const speed = (keys['ShiftLeft'] || keys['ShiftRight']) ? 10.5 : 5.6;
        moveForward.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
        moveRight.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw));

        let fwd = 0, str = 0;
        if (keys['KeyW'] || keys['ArrowUp']) fwd += 1;
        if (keys['KeyS'] || keys['ArrowDown']) fwd -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) str += 1;
        if (keys['KeyA'] || keys['ArrowLeft']) str -= 1;

        if (fwd !== 0 || str !== 0) {
          const len = Math.hypot(fwd, str);
          fwd /= len; str /= len;
          state.walkPos.x += (moveForward.x * fwd + moveRight.x * str) * speed * dt;
          state.walkPos.z += (moveForward.z * fwd + moveRight.z * str) * speed * dt;
          state.walkPos.x = THREE.MathUtils.clamp(state.walkPos.x, -720, 720);
          state.walkPos.z = THREE.MathUtils.clamp(state.walkPos.z, -720, 720);
        }

        state.walkVelY -= 19.6 * dt;
        state.walkPos.y += state.walkVelY * dt;
        const groundEyeY = PVO.getTerrainHeight(state.walkPos.x, state.walkPos.z) + 1.75;
        if (state.walkPos.y <= groundEyeY) {
          state.walkPos.y = groundEyeY;
          state.walkVelY = 0;
          state.grounded = true;
        }

        const resolvePickupCollision = PVO.pickupGroup.userData.resolveCollision;
        if (typeof resolvePickupCollision === 'function') {
          pickupCollisionCenter.set(state.walkPos.x, state.walkPos.y - 0.85, state.walkPos.z);
          for (let i = 0; i < 4; i++) {
            const collision = resolvePickupCollision(pickupCollisionCenter, 0.42);
            if (!collision.hit) break;
            state.walkPos.set(
              pickupCollisionCenter.x,
              pickupCollisionCenter.y + 0.85,
              pickupCollisionCenter.z
            );
            if (collision.normal.y > 0.55) {
              state.walkVelY = 0;
              state.grounded = true;
            }
          }
        }
      }

      camera.position.set(state.walkPos.x + shakeX, state.walkPos.y + shakeY, state.walkPos.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = state.yaw;
      camera.rotation.x = state.pitch;
    }

    const hasBrowningEffects = PVO.activeWeaponId === 'browning' &&
      PVO.activeWeaponModel && typeof PVO.activeWeaponModel.updateEffects === 'function';
    if (hasBrowningEffects) {
      PVO.activeWeaponModel.updateEffects(dt);
    } else {
      PVO.muzzleLight.intensity = Math.max(0, PVO.muzzleLight.intensity - dt * 75);
    }
    for (let i = 0; i < PVO.barrelAssemblies.length; i++) {
      const ba = PVO.barrelAssemblies[i];
      if (!hasBrowningEffects) {
        ba.recoil = THREE.MathUtils.lerp(ba.recoil, 0, dt * 22);
        ba.group.position.z = ba.recoil;
      }
      const beltLink = PVO.ammoBeltLinks[i];
      if (beltLink) {
        beltLink.position.y = (state.onTurret && state.firing && state.ammo > 0 && !state.reloading && !state.overheated)
          ? Math.sin(PVO.windUniform.value * 55 + i) * 0.012 : 0;
      }
    }

    if (state.playing) {
      PVO.ui.tickHitmarker(dt);
      if (PVO.activeZRKLauncher && state.missionStarted) {
        const wasReloadingZRK = zrkMission.reloadRemaining > 0;
        if (wasReloadingZRK) {
          zrkMission.reloadRemaining = Math.max(0, zrkMission.reloadRemaining - dt);
        }
        if (wasReloadingZRK && zrkMission.reloadRemaining === 0) {
          const remainingRockets = zrkMission.freeRocketsRemaining +
            Math.max(0, PVO.profile.zrkRocketStock || 0);
          PVO.activeZRKLauncher.resetAll(Math.min(2, remainingRockets));
          zrkMission.reloadRequired = false;
        }
        PVO.activeZRKLauncher.updateFX(dt, {
          groundY: baseHeight,
          groundHeightAt: terrainGroundHeightAt
        });
        updateZRKTargeting(dt);
        updateZRKMissileImpacts();
        if (zrkMission.ammoOut && PVO.activeZRKLauncher.getActiveMissiles().length === 0) {
          PVO.endMission('ammo-empty');
          return;
        }
      } else {
        updateZRKTargeting(dt);
      }

      if (state.reloading) {
        state.reloadTimer -= dt;
        state.heat = Math.max(0, state.heat - dt * 65);
        if (state.reloadTimer <= 0) {
          state.reloading = false;
          const loaded = Math.min(state.maxAmmo - state.ammo, state.reserveAmmo);
          state.ammo += loaded;
          state.reserveAmmo -= loaded;
          state.overheated = false;
        }
      } else {
        const coolMult = PVO.profile.owned.coolingPro ? 2 : PVO.profile.owned.cooling ? 1.45 : 1.0;
        const coolRate = (state.firing ? 4.5 : (state.overheated ? 26 : 19)) * coolMult;
        state.heat = Math.max(0, state.heat - dt * coolRate);
        if (state.overheated && state.heat <= 25) state.overheated = false;
      }

      state.fireTimer -= dt;
      if (state.onTurret && state.firing && !PVO.isZRKSelected() && state.fireTimer <= 0) {
        fireShot();
        state.fireTimer = PVO.activeWeaponId === 'browning'
          ? (PVO.profile.owned.rapidFeed ? 0.092 : 0.109)
          : PVO.profile.owned.rapidFeed ? 0.075 : 0.092;
      }

      if (state.dronesToSpawn > 0) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          spawnDroneGroup();
          state.spawnTimer = Math.max(2.2, 5.2 - state.wave * 0.25) + Math.random() * 2.2;
        }
      } else if (drones.filter(d => d.alive).length === 0) {
        state.waveCooldown += dt;
        if (state.waveCooldown > 3.2) {
          state.waveCooldown = 0;
          startWave(state.wave + 1);
        }
      }

      for (let i = drones.length - 1; i >= 0; i--) {
        const d = drones[i];
        if (!d.alive) {
          scene.remove(d.mesh);
          drones.splice(i, 1);
          continue;
        }
        d.age += dt;
        d.prevPos.copy(d.pos);
        d.mesh.userData.prop.rotation.z += dt * 45;

        if (d.dying) {
          d.vel.y -= 16 * dt;
          d.pos.addScaledVector(d.vel, dt);
          d.mesh.position.copy(d.pos);
          d.mesh.rotation.z += d.spinRate * dt;
          d.mesh.rotation.x += 0.9 * dt;

          const buildingImpact = PVO.getHighriseImpactPoint(d.prevPos, d.pos);
          if (buildingImpact) {
            spawnExplosion(buildingImpact, false);
            createDroneBuildingImpactSite(buildingImpact);
            state.missed++;
            d.alive = false;
            continue;
          }

          d.smokeTimer -= dt;
          if (d.smokeTimer <= 0) {
            d.smokeTimer = 0.04;
            spawnParticle(d.pos, new THREE.Vector3((Math.random() - 0.5) * 4, 2, (Math.random() - 0.5) * 4), 0x262422, 1.4, 1.1, 1.5, true);
            spawnParticle(d.pos, new THREE.Vector3((Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3), 0xff6b1a, 0.9, 0.35, 1.0, true);
          }

          const groundY = PVO.getTerrainSurfaceHeight(d.pos.x, d.pos.z);
          const hitGround = d.pos.y <= groundY + 1.5;
          if (hitGround || d.age > 99) {
            spawnExplosion(d.pos, false);
            if (hitGround) createDroneImpactSite(d.pos.x, d.pos.z, groundY);
            d.alive = false;
          }
        } else {
          if (d.mode === 'weave') {
            const perp = new THREE.Vector3(-d.baseDir.z, 0, d.baseDir.x);
            const sway = Math.sin(d.age * 1.15 + d.phase) * 14;
            d.vel.copy(d.baseDir).multiplyScalar(d.speed).addScaledVector(perp, sway);
          } else if (d.mode === 'attack') {
            camera.getWorldPosition(droneAttackTarget);
            const desired = droneAttackTarget.clone().sub(d.pos).normalize().multiplyScalar(d.speed * 1.08);
            d.vel.lerp(desired, dt * 1.6);
          }

          d.pos.addScaledVector(d.vel, dt);
          d.mesh.position.copy(d.pos);
          d.mesh.lookAt(d.pos.clone().sub(d.vel));

          const buildingImpact = PVO.getHighriseImpactPoint(d.prevPos, d.pos);
          if (buildingImpact) {
            spawnExplosion(buildingImpact, false);
            createDroneBuildingImpactSite(buildingImpact);
            state.missed++;
            d.alive = false;
            continue;
          }

          if (d.hp < d.maxHp) {
            d.smokeTimer -= dt;
            if (d.smokeTimer <= 0) {
              d.smokeTimer = d.burning ? 0.22 : 0.4;
              if (d.burning) {
                const flameVelocity = new THREE.Vector3(
                  (Math.random() - 0.5) - d.vel.x * 0.06,
                  1.1 + Math.random() * 0.7,
                  (Math.random() - 0.5) - d.vel.z * 0.06
                );
                spawnParticle(d.pos, flameVelocity, 0xff6b14, 1.05, 0.48, 1.4, true, 0.88);
              } else {
                spawnParticle(d.pos, new THREE.Vector3(0, 1.5, 0), 0x3b3835, 0.9, 0.9, 1.0, true);
              }
            }
          }

          if (d.mode === 'attack') {
            camera.getWorldPosition(droneAttackTarget);
            const hitPlayer = d.pos.distanceTo(droneAttackTarget) < 9.5;
            const hitPickup = d.pos.distanceTo(PVO.pickupGroup.position) < 5.5;
            if (hitPlayer || hitPickup) {
              spawnExplosion(d.pos, true);
              if (hitPickup) damagePickup();
              if (hitPlayer) takeImpactDamage();
              else state.missed++;
              d.alive = false;
            } else if (d.pos.length() > 740 && d.age > 5) {
              state.missed++;
              d.alive = false;
            }
          } else if (d.pos.length() > 740 && d.age > 5) {
            state.missed++;
            d.alive = false;
          }
        }
      }

      for (const site of impactSites) {
        site.smokeRemaining = Math.max(0, site.smokeRemaining - dt);
        site.smokeTimer -= dt;
        if (site.light && site.smokeRemaining > 0) {
          site.fireTimer -= dt;
          site.light.intensity = 2.2 + (0.5 + 0.5 * Math.sin(performance.now() * 0.012 + site.phase)) * 1.1;
          if (site.fireTimer <= 0) {
            site.fireTimer = 0.12;
            const flamePos = site.position.clone();
            flamePos.x += (Math.random() - 0.5) * 1.4;
            flamePos.z += (Math.random() - 0.5) * 1.4;
            const flameVelocity = new THREE.Vector3(
              (Math.random() - 0.5) * 1.8,
              2.2 + Math.random() * 1.8,
              (Math.random() - 0.5) * 1.8
            );
            spawnParticle(
              flamePos,
              flameVelocity,
              Math.random() < 0.5 ? 0xff6b1a : 0xffc247,
              0.8 + Math.random() * 0.45,
              0.4 + Math.random() * 0.2,
              -2.5,
              true,
              0.95
            );
          }
        }

        if (site.smokeRemaining > 0 && site.smokeTimer <= 0) {
          const smokePos = site.position.clone();
          const spread = site.light ? 1.2 : 2.5;
          smokePos.x += (Math.random() - 0.5) * spread;
          smokePos.z += (Math.random() - 0.5) * spread;
          const smokeVelocity = new THREE.Vector3(
            (Math.random() - 0.5) * 3.5,
            1.8 + Math.random() * 1.2,
            (Math.random() - 0.5) * 3.5
          );
          spawnParticle(
            smokePos,
            smokeVelocity,
            0x777777,
            6.2 + Math.random() * 3.0,
            4.5 + Math.random() * 1.3,
            0.08,
            true,
            0.32
          );
          site.smokeTimer = site.light ? 0.34 : 0.42;
        }
        if (site.smokeRemaining <= 0 && site.light) {
          scene.remove(site.light);
          site.light = null;
        }
      }

      if (pickupFireRemaining > 0) {
        pickupFireRemaining = Math.max(0, pickupFireRemaining - dt);
        pickupFireTimer -= dt;
        if (pickupFireTimer <= 0) {
          pickupFireLocalPos.set(0, 1.25, -1.9);
          PVO.pickupGroup.localToWorld(pickupFireLocalPos);
          for (let i = 0; i < 2; i++) {
            const fireVelocity = new THREE.Vector3(
              (Math.random() - 0.5) * 1.2,
              1.2 + Math.random() * 1.2,
              (Math.random() - 0.5) * 1.2
            );
            const fireColor = i === 0 ? 0xff6b1a : 0xffc247;
            spawnParticle(
              pickupFireLocalPos,
              fireVelocity,
              fireColor,
              0.8 + Math.random() * 0.6,
              0.35 + Math.random() * 0.2,
              -2.2
            );
          }
          const smokeVelocity = new THREE.Vector3(
            (Math.random() - 0.5) * 0.8,
            1.3 + Math.random() * 0.7,
            (Math.random() - 0.5) * 0.8
          );
          spawnParticle(
            pickupFireLocalPos,
            smokeVelocity,
            0x393633,
            1.3 + Math.random() * 0.7,
            1.5 + Math.random() * 0.8,
            0.12,
            true,
            0.62
          );
          pickupFireTimer = 0.1;
        }
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.prevPos.copy(b.pos);
        b.vel.y -= 13.5 * dt;
        b.vel.multiplyScalar(1 - 0.04 * dt);
        b.pos.addScaledVector(b.vel, dt);
        b.life -= dt;

        b.mesh.position.copy(b.pos);
        b.mesh.lookAt(b.pos.clone().add(b.vel));

        let hit = false;
        for (const d of drones) {
          if (!d.alive) continue;
          if (segmentHitsSphere(b.prevPos, b.pos, d.pos, 3.3, bulletImpact)) {
            hit = true;
            d.hitsTaken++;
            const isLuckyHit = state.ammoType === '12-7x108' && d.hitsTaken <= 2 &&
              Math.random() < CRITICAL_12_7_HIT_CHANCE;
            if (isLuckyHit) d.hp = d.hitsTaken === 1 ? 1 : 0;
            else d.hp--;
            if (d.hp > 0 && !d.burning && Math.random() < DRONE_IGNITION_CHANCE) {
              d.burning = true;
              d.speed *= 0.65;
              d.vel.multiplyScalar(0.65);
            }
            for (let s = 0; s < 8; s++) {
              const sv = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
                .normalize().multiplyScalar(14 + Math.random() * 24);
              spawnParticle(bulletImpact, sv, 0xffe066, 0.7, 0.25 + Math.random() * 0.2, -12, false);
            }

            if (d.hp <= 0 && !d.dying) {
              registerDroneKill(d);
              if (Math.random() >= 0.65) {
                spawnExplosion(d.pos, true);
                spawnDroneDebris(d.pos, d.vel);
                d.alive = false;
              } else {
                d.dying = true;
                d.spinRate = (Math.random() < 0.5 ? -1 : 1) * (3.5 + Math.random() * 3.5);
                d.vel.multiplyScalar(0.65);
              }
            } else {
              PVO.ui.triggerHitmarker(false);
              sound.playHit(false);
            }
            break;
          }
        }

        if (hit || b.life <= 0 || b.pos.y < PVO.getTerrainHeight(b.pos.x, b.pos.z)) {
          scene.remove(b.mesh);
          bullets.splice(i, 1);
        }
      }

      for (let i = casings.length - 1; i >= 0; i--) {
        const c = casings[i];
        c.life -= dt;
        c.vel.y -= 9.8 * dt;
        c.mesh.position.addScaledVector(c.vel, dt);
        c.mesh.rotation.x += c.rotVel.x * dt;
        c.mesh.rotation.y += c.rotVel.y * dt;
        c.mesh.rotation.z += c.rotVel.z * dt;
        if (c.mesh.position.y < baseHeight + 0.98) {
          c.mesh.position.y = baseHeight + 0.98;
          c.vel.y *= -0.35;
          c.vel.x *= 0.6;
          c.vel.z *= 0.6;
        }
        if (c.life <= 0) {
          scene.remove(c.mesh);
          casings.splice(i, 1);
        }
      }

      for (let i = debrisPieces.length - 1; i >= 0; i--) {
        const piece = debrisPieces[i];
        piece.life -= dt;
        piece.velocity.y -= 16 * dt;
        piece.mesh.position.addScaledVector(piece.velocity, dt);
        piece.mesh.rotation.x += piece.rotation.x * dt;
        piece.mesh.rotation.y += piece.rotation.y * dt;
        piece.mesh.rotation.z += piece.rotation.z * dt;

        if (piece.life <= 0 || piece.mesh.position.y <= PVO.getTerrainHeight(piece.mesh.position.x, piece.mesh.position.z)) {
          scene.remove(piece.mesh);
          debrisPieces.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
          particlePool.push(p);
          particles.splice(i, 1);
          continue;
        }
        p.vel.y += p.gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        const frac = p.life / p.maxLife;
        p.mesh.material.opacity = frac * p.opacity;
        if (p.isSmoke) p.mesh.scale.setScalar(p.size * (1 + (1 - frac) * 1.8));
      }

      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const s = shockwaves[i];
        s.life -= dt;
        if (s.life <= 0) {
          scene.remove(s.mesh);
          s.mesh.material.dispose();
          shockwaves.splice(i, 1);
          continue;
        }
        const p = 1 - s.life / s.maxLife;
        s.mesh.scale.setScalar((1 + p * 28) * (s.sizeScale || 1));
        s.mesh.material.opacity = (1 - p) * 0.78;
      }

      PVO.ui.updateHUD(state, drones, getDistanceToTurret());
    }

    camera.getWorldPosition(listenerPos);
    listenerRight.set(1, 0, 0).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));
    sound.updateDrones(drones, listenerPos, listenerRight, !state.playing);

    renderer.render(scene, camera);
    if (menuShowcaseCanvas.offsetParent !== null &&
        (PVO.ui.overlay.classList.contains('has-menu-showcase') ||
        PVO.ui.overlay.classList.contains('has-garage-showcase') ||
        PVO.ui.overlay.classList.contains('has-armament-showcase')) &&
        !document.body.classList.contains('auth-pending')) {
      resizeMenuShowcase();
      if (menuShowcasePointerId === null) menuShowcaseVehicle.rotation.y += dt * 0.13;
      menuShowcasePlatform.rotation.y -= dt * 0.035;
      const showcaseNow = performance.now();
      if (!PVO.isTouchDevice || showcaseNow - lastMenuShowcaseRender >= 1000 / 30) {
        menuShowcaseRenderer.render(menuShowcaseScene, menuShowcaseCamera);
        lastMenuShowcaseRender = showcaseNow;
      }
    }
  }

  animate();
  PVO.ui.completeInitialLoad();
})(window.PVO);
