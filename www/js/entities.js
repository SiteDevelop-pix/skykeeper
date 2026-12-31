window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  function makeCanvasTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
    const c = document.createElement('canvas');
    const scale = PVO.lightGraphics ? 0.5 : 1;
    c.width = Math.max(1, Math.round(w * scale));
    c.height = Math.max(1, Math.round(h * scale));
    const ctx = c.getContext('2d');
    if (scale !== 1) ctx.scale(scale, scale);
    drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = PVO.lightGraphics ? 1 : 8;
    return tex;
  }

  function createPickupTextures(baseTextures) {
    const detailScale = PVO.lightGraphics ? 0.25 : 1;

    const paintDiff = makeCanvasTex(512, 512, (ctx, w, h) => {
      if (baseTextures && baseTextures.camoDiff && baseTextures.camoDiff.image) {
        ctx.drawImage(baseTextures.camoDiff.image, 0, 0, w, h);
        ctx.fillStyle = 'rgba(42, 52, 36, 0.25)';
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.fillStyle = '#3c4734';
        ctx.fillRect(0, 0, w, h);
        const patches = [
          { col: '#2d3627', x: 60, y: 80, rx: 120, ry: 70 },
          { col: '#4e5840', x: 320, y: 140, rx: 130, ry: 85 },
          { col: '#272c22', x: 180, y: 340, rx: 140, ry: 75 },
          { col: '#4a4a38', x: 420, y: 390, rx: 110, ry: 90 }
        ];
        patches.forEach((p) => {
          ctx.fillStyle = p.col;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.rx, p.ry, 0.4, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      for (let i = 0; i < 4500 * detailScale; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const v = Math.random() > 0.5 ? 255 : 0;
        ctx.fillStyle = `rgba(${v},${v},${v},${0.015 + Math.random() * 0.03})`;
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.strokeStyle = 'rgba(180, 185, 170, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 35; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (Math.random() - 0.5) * 45, y + (Math.random() - 0.5) * 14);
        ctx.stroke();
      }

      for (let i = 0; i < 160; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = 1 + Math.random() * 4;
        ctx.fillStyle = `rgba(92, 80, 62, ${0.06 + Math.random() * 0.09})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    const paintBump = makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 3000 * detailScale; i++) {
        const g = 112 + Math.floor(Math.random() * 32);
        ctx.fillStyle = `rgb(${g},${g},${g})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
    }, 2, 2);

    const tireTreadDiff = makeCanvasTex(256, 512, (ctx, w, h) => {
      ctx.fillStyle = '#181a1b';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#2d2822';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#141617';
      const rows = 16;
      const rowH = h / rows;
      for (let i = 0; i < rows; i++) {
        const y = i * rowH;

        ctx.fillRect(6, y + 3, 56, rowH * 0.68);
        ctx.fillRect(w - 62, y + rowH * 0.22, 56, rowH * 0.68);

        ctx.fillRect(72, y + 4, 48, rowH * 0.62);
        ctx.fillRect(136, y + rowH * 0.28, 48, rowH * 0.62);
      }

      for (let i = 0; i < 2000 * detailScale; i++) {
        const v = 16 + Math.floor(Math.random() * 18);
        ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
    }, 1, 2);

    const tireTreadBump = makeCanvasTex(256, 512, (ctx, w, h) => {
      ctx.fillStyle = '#252525';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#e8e8e8';
      const rows = 16;
      const rowH = h / rows;
      for (let i = 0; i < rows; i++) {
        const y = i * rowH;
        ctx.fillRect(6, y + 3, 56, rowH * 0.68);
        ctx.fillRect(w - 62, y + rowH * 0.22, 56, rowH * 0.68);
        ctx.fillRect(72, y + 4, 48, rowH * 0.62);
        ctx.fillRect(136, y + rowH * 0.28, 48, rowH * 0.62);
      }
    }, 1, 2);

    const seatFabricDiff = makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#2c3029';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      for (let y = 0; y < h; y += 4) {
        for (let x = (y % 8 === 0 ? 0 : 2); x < w; x += 4) {
          ctx.fillRect(x, y, 2, 2);
        }
      }

      ctx.strokeStyle = 'rgba(12, 14, 12, 0.55)';
      ctx.lineWidth = 3;
      for (let y = 24; y < h; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(130, 140, 118, 0.22)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y + 3);
        ctx.lineTo(w, y + 3);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(12, 14, 12, 0.55)';
        ctx.lineWidth = 3;
      }
    }, 1, 1);

    const seatFabricBump = makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#909090';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#303030';
      for (let y = 24; y < h; y += 36) {
        ctx.fillRect(0, y - 2, w, 4);
      }
    }, 1, 1);

    const dashGaugeTex = makeCanvasTex(512, 192, (ctx, w, h) => {
      ctx.fillStyle = '#0c0f11';
      ctx.fillRect(0, 0, w, h);

      const drawDial = (cx, cy, r, maxLabel, needleAng) => {
        ctx.strokeStyle = '#3b454c';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#111619';
        ctx.beginPath();
        ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i <= 12; i++) {
          const a = Math.PI * 0.78 + (i / 12) * Math.PI * 1.44;
          const x1 = cx + Math.cos(a) * (r - 14);
          const y1 = cy + Math.sin(a) * (r - 14);
          const x2 = cx + Math.cos(a) * (r - 5);
          const y2 = cy + Math.sin(a) * (r - 5);
          ctx.strokeStyle = i >= 10 ? '#e04838' : '#b8e0c8';
          ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }

        ctx.strokeStyle = '#ff5a36';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(needleAng) * (r - 18), cy + Math.sin(needleAng) * (r - 18));
        ctx.stroke();

        ctx.fillStyle = '#606c72';
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#78d4a0';
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(maxLabel, cx, cy + r * 0.55);
      };

      drawDial(118, 96, 72, 'RPM x1000', Math.PI * 1.05);
      drawDial(394, 96, 72, 'KM/H', Math.PI * 0.85);

      ctx.fillStyle = '#13241c';
      ctx.fillRect(212, 34, 88, 124);
      ctx.strokeStyle = '#2d4f3d';
      ctx.lineWidth = 2;
      ctx.strokeRect(212, 34, 88, 124);

      ctx.fillStyle = '#5ee89c';
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('4x4 H', 256, 62);
      ctx.font = '12px monospace';
      ctx.fillText('FUEL 82%', 256, 94);
      ctx.fillText('TEMP 88C', 256, 118);
      ctx.fillStyle = '#f0b840';
      ctx.fillText('PTO RDY', 256, 144);
    });

    const bedLinerDiff = makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#202325';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 24) {
        ctx.fillStyle = '#2a2e31';
        ctx.fillRect(x + 3, 0, 12, h);
        ctx.fillStyle = '#151718';
        ctx.fillRect(x + 15, 0, 3, h);
      }
      for (let i = 0; i < 1800 * detailScale; i++) {
        const g = 25 + Math.floor(Math.random() * 25);
        ctx.fillStyle = `rgba(${g},${g},${g},0.4)`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
    }, 3, 3);

    const bedLinerBump = makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#404040';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#d0d0d0';
      for (let x = 0; x < w; x += 24) {
        ctx.fillRect(x + 3, 0, 12, h);
      }
    }, 3, 3);

    const radiatorMeshTex = makeCanvasTex(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#0d0f10';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#2b3033';
      ctx.lineWidth = 2;
      for (let y = 0; y < h; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let x = 0; x < w; x += 10) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
    }, 2, 1);

    const headlightTex = makeCanvasTex(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#1d2226';
      ctx.fillRect(0, 0, w, h);

      const grad = ctx.createRadialGradient(104, 64, 8, 104, 64, 60);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, '#fff0c8');
      grad.addColorStop(0.75, '#9ea8b0');
      grad.addColorStop(1, '#343b40');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(104, 64, 56, 0, Math.PI * 2);
      ctx.fill();

      const amb = ctx.createRadialGradient(212, 64, 6, 212, 64, 34);
      amb.addColorStop(0, '#ffcb52');
      amb.addColorStop(0.7, '#d97b16');
      amb.addColorStop(1, '#4a2606');
      ctx.fillStyle = amb;
      ctx.fillRect(178, 22, 62, 84);

      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 2;
      for (let x = 12; x < w; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, 8);
        ctx.lineTo(x, h - 8);
        ctx.stroke();
      }
      ctx.strokeStyle = '#5a646a';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, w - 6, h - 6);
    });

    const taillightTex = makeCanvasTex(128, 256, (ctx, w, h) => {
      ctx.fillStyle = '#181818';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#a81814';
      ctx.fillRect(10, 10, w - 20, 110);

      ctx.fillStyle = '#cf7a12';
      ctx.fillRect(10, 126, w - 20, 58);

      ctx.fillStyle = '#cfd6da';
      ctx.fillRect(10, 190, w - 20, 56);

      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 2;
      for (let y = 16; y < h - 10; y += 10) {
        ctx.beginPath();
        ctx.moveTo(10, y);
        ctx.lineTo(w - 10, y);
        ctx.stroke();
      }
    });

    const plateTex = makeCanvasTex(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#141715';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d2d8cc';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#e2e6dc';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('МВГ-127', w / 2, h / 2 + 2);
    });

    return {
      paintDiff,
      paintBump,
      tireTreadDiff,
      tireTreadBump,
      seatFabricDiff,
      seatFabricBump,
      dashGaugeTex,
      bedLinerDiff,
      bedLinerBump,
      radiatorMeshTex,
      headlightTex,
      taillightTex,
      plateTex
    };
  }

  function castsBoxShadow(w, h, d) {
    const width = Math.abs(w);
    const height = Math.abs(h);
    const depth = Math.abs(d);
    return Math.max(width, height, depth) >= 0.3 &&
      width * height + width * depth + height * depth >= 0.24;
  }

  function castsCylinderShadow(rTop, rBottom, height) {
    const radius = Math.max(Math.abs(rTop), Math.abs(rBottom));
    const length = Math.abs(height);
    return Math.max(radius * 2, length) >= 0.3 &&
      Math.PI * radius * (radius + length) >= 0.18;
  }

  function addBox(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = castsBoxShadow(w, h, d);
    m.receiveShadow = m.castShadow;
    parent.add(m);
    return m;
  }

  function addCyl(parent, rTop, rBot, h, segs, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = castsCylinderShadow(rTop, rBot, h);
    m.receiveShadow = m.castShadow;
    parent.add(m);
    return m;
  }

  PVO.initEntities = function () {
    const scene = PVO.scene;
    const textures = PVO.textures;
    const baseHeight = PVO.getTerrainHeight(0, 0);
    PVO.baseHeight = baseHeight;

    const pTex = createPickupTextures(textures);
    const vehicleModels = new Map();
    let scheduledPreload = null;
    let preloadTicket = 0;
    let standardPickupVisualPromise = null;

    function loadStandardPickupVisual() {
      if (standardPickupVisualPromise) return standardPickupVisualPromise;
      if (!THREE.GLTFLoader) {
        console.error('GLTFLoader недоступен; используется стандартная модель пикапа.');
        return Promise.resolve(null);
      }

      const loader = new THREE.GLTFLoader();
      standardPickupVisualPromise = new Promise((resolve, reject) => {
        loader.load('Pickup-Lite.glb?v=20261229-pickup-lite', resolve, undefined, reject);
      }).catch(error => {
        console.error('Не удалось загрузить Pickup-Lite.glb; используется стандартная модель пикапа:', error);
        return null;
      });
      return standardPickupVisualPromise;
    }

    function replaceStandardPickupVisual(pickupModel, gltf) {
      const group = pickupModel.group;
      const visual = gltf.scene.clone(true);
      const wheelDefinitions = [
        { pivot: 'Steer_FL', wheel: 'Wheel_FL', front: true },
        { pivot: 'Steer_FR', wheel: 'Wheel_FR', front: true },
        { pivot: 'Axle_RL', wheel: 'Wheel_RL', front: false },
        { pivot: 'Axle_RR', wheel: 'Wheel_RR', front: false }
      ];
      const wheelGroups = wheelDefinitions.map(definition => {
        const pivot = visual.getObjectByName(definition.pivot);
        const wheel = visual.getObjectByName(definition.wheel);
        if (!pivot || !wheel) return null;
        pivot.userData.suspension = {
          localX: pivot.position.z,
          localZ: -pivot.position.x,
          restY: pivot.position.y,
          restSteeringY: pivot.rotation.y,
          radius: 0.385,
          front: definition.front,
          left: pivot.position.z < 0,
          spinGroup: wheel,
          spinAxis: 'z'
        };
        return pivot;
      });
      if (wheelGroups.some(wheel => !wheel)) {
        console.error('В Pickup-Lite.glb отсутствуют узлы колёс; сохраняется стандартная модель пикапа.');
        return;
      }

      let camouflageMaterial = null;
      visual.traverse(object => {
        if (!object.isMesh) return;
        object.castShadow = true;
        object.receiveShadow = true;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        const oliveMaterial = materials.find(material => material && material.name === 'Olive');
        if (oliveMaterial) {
          // Object3D.clone shares materials. A fitting in the menu must not repaint the live pickup.
          if (!camouflageMaterial) camouflageMaterial = oliveMaterial.clone();
          object.material = Array.isArray(object.material)
            ? materials.map(mat => mat === oliveMaterial ? camouflageMaterial : mat)
            : camouflageMaterial;
        }
      });
      if (!camouflageMaterial) {
        console.error('В Pickup-Lite.glb не найден материал Olive; сохраняется стандартная модель пикапа.');
        return;
      }

      // The GLB faces +X while the game vehicle faces -Z.
      visual.rotation.y = Math.PI / 2;
      // Sample the unparented asset in pickup coordinates before adding gear or colliders.
      const mount = pickupModel.turret?.base;
      if (mount) {
        visual.updateMatrixWorld(true);
        const probe = new THREE.Raycaster(
          new THREE.Vector3(mount.position.x, 1.1, mount.position.z),
          new THREE.Vector3(0, -1, 0), 0, 0.48
        );
        const floor = probe.intersectObject(visual, true).find(hit => hit.face && hit.object.isMesh);
        mount.position.y = (floor ? floor.point.y : 0.752) - 0.005;
        pickupModel.updateColliders?.();
      }
      const preservedChildren = new Set(
        (pickupModel.colliderMeshes || [])
          .filter(mesh => mesh.parent === group)
      );
      group.children.forEach(child => {
        if (child.userData.isOutfit) preservedChildren.add(child);
      });
      if (pickupModel.turret && pickupModel.turret.base &&
          pickupModel.turret.base.parent === group) {
        preservedChildren.add(pickupModel.turret.base);
      }

      const retainedMaterials = new Set(Object.values(pickupModel.materials || {}));
      preservedChildren.forEach(child => {
        child.traverse(object => {
          if (!object.isMesh) return;
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach(material => retainedMaterials.add(material));
        });
      });

      const removedChildren = group.children.filter(child => !preservedChildren.has(child));
      const geometriesToDispose = new Set();
      const materialsToDispose = new Set();
      removedChildren.forEach(child => {
        child.traverse(object => {
          if (!object.isMesh) return;
          if (object.geometry) geometriesToDispose.add(object.geometry);
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach(material => {
            if (material && !retainedMaterials.has(material)) materialsToDispose.add(material);
          });
        });
        group.remove(child);
      });
      geometriesToDispose.forEach(geometry => geometry.dispose());
      materialsToDispose.forEach(material => material.dispose());

      group.add(visual);
      // Pickup-Lite's Olive material uses an authored texture atlas and TEXCOORD_0.
      // Keep its UVs and sampler intact when switching back to factory paint.
      pickupModel.wheelGroups = wheelGroups;
      pickupModel.materials.camoMat = camouflageMaterial;
      group.userData.camouflageMaterial = camouflageMaterial;
      if (PVO.camouflages) {
        if (pickupModel.peerLook) PVO.camouflages.applyPeer(pickupModel,pickupModel.peerLook);
        else if (group.userData.previewVehicleId) PVO.camouflages.applyToGroup(group);
        else if (PVO.activePickupModel === pickupModel) PVO.camouflages.applyToModel(pickupModel);
      }
    }

    function useStandardPickupVisual(pickupModel) {
      loadStandardPickupVisual().then(gltf => {
        if (gltf) replaceStandardPickupVisual(pickupModel, gltf);
      });
    }

    function alignStandardPickupWeapon(pickupModel) {
      const turretBase = pickupModel.turret && pickupModel.turret.base;
      if (!turretBase) return;
      turretBase.position.set(0, 0.747, 1.15);
      if (pickupModel.updateColliders) pickupModel.updateColliders();
    }

    function getPickupModelFactory(vehicleId) {
      if (vehicleId === 'tauron4x4') return PVO.createTauron4x4Model;
      if (vehicleId === 'newYearPickup') return PVO.createPickupModelNewYear;
      if (vehicleId === 'armored') return PVO.createPickupModel2;
      if (vehicleId === 'heavyTactical') return PVO.createPickupModel4;
      if (vehicleId === 'landtrek') return PVO.createPickupModel3;
      if (vehicleId === 'contentCreator') return PVO.createPickupContentCreator;
      return PVO.createPickupModel1;
    }

    function cancelScheduledPreload() {
      preloadTicket++;
      if (!scheduledPreload) return;
      if (scheduledPreload.kind === 'idle' && window.cancelIdleCallback) {
        window.cancelIdleCallback(scheduledPreload.handle);
      } else {
        window.clearTimeout(scheduledPreload.handle);
      }
      scheduledPreload = null;
    }

    function createVehicleModel(vehicleId, weaponId) {
      let pickupModel;
      let weapon;
      if (vehicleId === 'strela10') {
        weapon = PVO.createStrela10Model({ baseHeight });
        pickupModel = {
          group: weapon.group,
          materials: weapon.materials,
          driveHeadingOffset: weapon.driveHeadingOffset,
          updateTracks: weapon.updateTracks,
          advanceTracks: weapon.advanceTracks,
          updateSuspension: weapon.updateSuspension
        };
      } else {
        if (vehicleId === 'kraz6322') {
          pickupModel = PVO.createKraz6322Model({
            baseHeight,
            textures,
            pickupTextures: pTex
          });
          pickupModel.group.rotation.y = Math.PI;
        } else {
          const factory = getPickupModelFactory(vehicleId);
          if (typeof factory !== 'function') {
            throw new Error(`Pickup model factory is unavailable for vehicle "${vehicleId}".`);
          }
          pickupModel = factory({
            baseHeight,
            textures,
            pickupTextures: pTex,
            glbPickupBase: vehicleId === 'standard',
            addBox,
            addCyl
          });
        }
        const usesS60 = vehicleId === 'kraz6322' && weaponId === 's60';
        weapon = usesS60
          ? PVO.createS60Model({
            parentGroup: pickupModel.weaponMountPoint,
            onCasingBounce: intensity => PVO.sound.playS60CasingBounce(intensity)
          })
          : weaponId === 'zrk2m'
            ? PVO.createZRKLauncherModel({
              pickupGroup: pickupModel.group,
              materials: pickupModel.materials,
              textures,
              addBox,
              addCyl,
              variant: 'compact'
            })
            : weaponId === 'machinegun2'
              ? PVO.createMachineGun2Model({
                pickupGroup: pickupModel.group,
                materials: pickupModel.materials,
                textures,
                addBox
              })
              : weaponId === 'browning'
                ? PVO.createBrowningM2Model({ pickupGroup: pickupModel.group })
                : PVO.createMachineGunModel({
                  pickupGroup: pickupModel.group,
                  materials: pickupModel.materials,
                  textures,
                  addBox,
                  pedestalHeight: vehicleId === 'standard' ? 0.75 : undefined
                });
        if (!usesS60) pickupModel.attachMachineGun(weapon);
        if (vehicleId === 'standard') alignStandardPickupWeapon(pickupModel);
      }
      pickupModel.group.userData.lookVehicleId = vehicleId;
      if (vehicleId === 'standard') useStandardPickupVisual(pickupModel);
      else PVO.mapBodyPaint(pickupModel.group,pickupModel.materials);
      return { pickupModel, weapon };
    }

    PVO.prepareCoopVehicle=()=>{
      cancelScheduledPreload();
      const id=PVO.profile.selectedVehicle,weapon=PVO.getSelectedWeaponId();
      const key=id+':'+weapon;
      const prev=vehicleModels.get(key);
      if(!prev || prev.pickupModel.group===PVO.pickupGroup)
        vehicleModels.set(key,createVehicleModel(id,weapon));
      return key;
    };
    PVO.preloadVehicleModel = function (vehicleId, weaponId) {
      const selectedWeaponId = weaponId ||
        (PVO.getSelectedWeaponId ? PVO.getSelectedWeaponId() : 'machinegun');
      const modelKey = `${vehicleId}:${selectedWeaponId}`;
      if (vehicleModels.has(modelKey)) return;

      cancelScheduledPreload();
      const ticket = preloadTicket;
      const preload = () => {
        if (ticket !== preloadTicket || vehicleModels.has(modelKey)) return;
        scheduledPreload = null;
        vehicleModels.set(modelKey, createVehicleModel(vehicleId, selectedWeaponId));
      };
      if (window.requestIdleCallback) {
        scheduledPreload = {
          kind: 'idle',
          handle: window.requestIdleCallback(preload, { timeout: 800 })
        };
      } else {
        scheduledPreload = {
          kind: 'timeout',
          handle: window.setTimeout(preload, 200)
        };
      }
    };

    PVO.createMultiplayerVehicleVisual = function (vehicleId, weaponId, look) {
      if (!['standard', 'tauron4x4', 'newYearPickup', 'armored',
        'heavyTactical', 'landtrek', 'contentCreator', 'kraz6322', 'strela10'].includes(vehicleId)) {
        vehicleId = 'standard';
      }
      const safeWeaponId = typeof weaponId === 'string' ? weaponId : 'machinegun';
      const vehicle=createVehicleModel(vehicleId,safeWeaponId);
      vehicle.pickupModel.peerLook=look;
      PVO.camouflages.applyPeer(vehicle.pickupModel,look);
      PVO.kits.apply(vehicle.pickupModel.group,vehicleId,look);
      return vehicle;
    };

    PVO.applySelectedVehicle = function (forceRebuild = false) {
      cancelScheduledPreload();
      if (PVO.camera) {
        if (PVO.camera.parent) PVO.camera.parent.remove(PVO.camera);
      }
      if (PVO.pickupGroup) scene.remove(PVO.pickupGroup);
      const vehicleId = PVO.profile.selectedVehicle || 'standard';
      const weaponId = PVO.getSelectedWeaponId ? PVO.getSelectedWeaponId() : 'machinegun';
      const modelKey = `${vehicleId}:${weaponId}`;
      if (forceRebuild) {
        const cached = vehicleModels.get(modelKey);
        if (cached && cached.pickupModel && cached.pickupModel.group) {
          scene.remove(cached.pickupModel.group);
        }
        vehicleModels.delete(modelKey);
      }
      let vehicle = vehicleModels.get(modelKey);
      if (!vehicle) {
        vehicle = createVehicleModel(vehicleId, weaponId);
        vehicleModels.set(modelKey, vehicle);
      }
      scene.add(vehicle.pickupModel.group);

      const pickupGroup = vehicle.pickupModel.group;
      const weaponModel = vehicle.weapon;
      PVO.activePickupModel = vehicle.pickupModel;
      if (PVO.camouflages) PVO.camouflages.applyToModel(vehicle.pickupModel);
      PVO.kits.apply(pickupGroup, vehicleId, PVO.getLook(vehicleId));
      PVO.pickupGroup = pickupGroup;
      PVO.activeVehicleId = vehicleId;
      PVO.activeWeaponId = weaponId;
      PVO.activeWeaponModel = weaponModel;
      PVO.activeS60 = weaponId === 's60' ? weaponModel : null;
      PVO.activeBrowning = weaponId === 'browning' ? weaponModel : null;
      PVO.activeZRKLauncher = vehicleId === 'strela10' || weaponId === 'zrk2m' ? weaponModel : null;
      PVO.turretBase = weaponModel.turretBase;
      PVO.turretYaw = weaponModel.turretYaw;
      PVO.turretPitch = weaponModel.turretPitch;
      PVO.gunGroup = weaponModel.gunGroup;
      PVO.barrelAssemblies = weaponModel.barrelAssemblies || [];
      PVO.muzzleFlashMeshes = weaponModel.muzzleFlashMeshes || [];
      PVO.muzzleLocalPositions = weaponModel.muzzleLocalPositions || [];
      PVO.ammoBeltLinks = weaponModel.ammoBeltLinks || [];
      PVO.muzzleLight = weaponModel.muzzleLight || null;
      PVO.brassMat = weaponModel.brassMat || null;
      if (PVO.camera && PVO.state && PVO.state.onTurret) {
        if (PVO.attachCameraToTurret) {
          PVO.attachCameraToTurret();
        } else {
          PVO.turretPitch.add(PVO.camera);
          PVO.camera.position.set(0, 0.20, 0.36);
          PVO.camera.rotation.set(0, 0, 0);
        }
      } else if (PVO.camera) {
        scene.add(PVO.camera);
      }
    };

    PVO.createMenuPickupPreview = function (vehicleId, selectedWeaponId) {
      if (vehicleId === 'strela10') {
        const preview = PVO.createStrela10Model({ baseHeight: 0.05, preview: true });
        PVO.mapBodyPaint(preview.group,preview.materials);
        preview.group.userData.camouflageMaterial = preview.materials.camoMat;
        preview.group.scale.setScalar(0.78);
        return preview.group;
      }
      if (vehicleId === 'kraz6322') {
        const preview = PVO.createKraz6322Model({
          baseHeight: 0,
          preview: true,
          textures,
          pickupTextures: pTex
        });
        preview.group.userData.camouflageMaterial = preview.materials.camoMat;
        PVO.mapBodyPaint(preview.group,preview.materials);
        preview.group.scale.setScalar(1);
        const weaponId = selectedWeaponId || (PVO.getSelectedWeaponId ? PVO.getSelectedWeaponId() : 'machinegun');
        const usesS60 = weaponId === 's60';
        const weapon = usesS60
          ? PVO.createS60Model({ parentGroup: preview.weaponMountPoint })
          : weaponId === 'zrk2m'
            ? PVO.createZRKLauncherModel({
              pickupGroup: preview.group,
              materials: preview.materials,
              textures,
              addBox,
              addCyl,
              variant: 'compact'
            })
            : weaponId === 'machinegun2'
              ? PVO.createMachineGun2Model({
                pickupGroup: preview.group,
                materials: preview.materials,
                textures,
                addBox
              })
              : weaponId === 'browning'
                ? PVO.createBrowningM2Model({ pickupGroup: preview.group })
                : PVO.createMachineGunModel({
                  pickupGroup: preview.group,
                  materials: preview.materials,
                  textures,
                  addBox
                });
        if (!usesS60) preview.attachMachineGun(weapon);
        return preview.group;
      }
      const factory = getPickupModelFactory(vehicleId);
      if (typeof factory !== 'function') {
        throw new Error(`Pickup preview factory is unavailable for vehicle "${vehicleId}".`);
      }
      const pickupModel = factory({
        baseHeight: 0,
        textures,
        pickupTextures: pTex,
        glbPickupBase: vehicleId === 'standard',
        addBox,
        addCyl
      });
      pickupModel.group.userData.camouflageMaterial = pickupModel.materials.camoMat;
      if(vehicleId!=='standard') PVO.mapBodyPaint(pickupModel.group,pickupModel.materials);
      const weaponId = selectedWeaponId || (PVO.getSelectedWeaponId ? PVO.getSelectedWeaponId() : 'machinegun');
      const weapon = weaponId === 'zrk2m'
        ? PVO.createZRKLauncherModel({
          pickupGroup: pickupModel.group,
          materials: pickupModel.materials,
          textures,
          addBox,
          addCyl,
          variant: 'compact'
        })
        : weaponId === 'machinegun2'
          ? PVO.createMachineGun2Model({
            pickupGroup: pickupModel.group,
            materials: pickupModel.materials,
            textures,
            addBox
          })
          : weaponId === 'browning'
            ? PVO.createBrowningM2Model({ pickupGroup: pickupModel.group })
            : PVO.createMachineGunModel({
              pickupGroup: pickupModel.group,
              materials: pickupModel.materials,
              textures,
              addBox,
              pedestalHeight: vehicleId === 'standard' ? 0.75 : undefined
            });
      pickupModel.attachMachineGun(weapon);
      if (vehicleId === 'standard') alignStandardPickupWeapon(pickupModel);
      if (vehicleId === 'standard') useStandardPickupVisual(pickupModel);
      return pickupModel.group;
    };

    PVO.applySelectedVehicle();

    const droneMat = new THREE.MeshStandardMaterial({ map: textures.droneDiff, roughness: 0.62, metalness: 0.24 });
    const wingTipMat = new THREE.MeshStandardMaterial({ color: 0x222526, roughness: 0.7 });
    const propMat = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55, side: THREE.DoubleSide });

    function createFallbackGeran2() {
      const g = new THREE.Group();
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 1.9);
      wingShape.lineTo(1.35, -1.45);
      wingShape.lineTo(0.28, -1.35);
      wingShape.lineTo(0, -1.55);
      wingShape.lineTo(-0.28, -1.35);
      wingShape.lineTo(-1.35, -1.45);
      wingShape.closePath();

      const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2
      });
      wingGeo.rotateX(-Math.PI / 2);
      wingGeo.translate(0, -0.07, 0);
      const wing = new THREE.Mesh(wingGeo, droneMat);
      wing.castShadow = true;
      g.add(wing);

      const fuseGeo = new THREE.CylinderGeometry(0.14, 0.22, 3.1, 10);
      fuseGeo.rotateX(Math.PI / 2);
      const fuse = new THREE.Mesh(fuseGeo, droneMat);
      fuse.position.set(0, 0.06, -0.1);
      g.add(fuse);

      const noseGeo = new THREE.ConeGeometry(0.14, 0.55, 10);
      noseGeo.rotateX(-Math.PI / 2);
      const nose = new THREE.Mesh(noseGeo, droneMat);
      nose.position.set(0, 0.06, -1.9);
      g.add(nose);

      const finGeo = new THREE.BoxGeometry(0.05, 0.52, 0.62);
      [-1.34, 1.34].forEach((x) => {
        const fin = new THREE.Mesh(finGeo, wingTipMat);
        fin.position.set(x, 0.06, 1.25);
        g.add(fin);
      });

      const prop = new THREE.Group();
      prop.position.set(0, 0.05, 1.62);
      prop.add(
        new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.02), propMat),
        new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.66, 0.02), propMat)
      );
      g.add(prop);

      g.scale.setScalar(1.35);
      g.userData.prop = prop;
      return g;
    }

    let customDroneTemplate = null;
    let droneTemplatePromise = null;

    PVO.preloadGeran2 = function () {
      if (customDroneTemplate) return Promise.resolve(true);
      if (droneTemplatePromise) return droneTemplatePromise;
      if (!THREE.GLTFLoader) return Promise.resolve(false);

      const gltfLoader = new THREE.GLTFLoader();
      droneTemplatePromise = new Promise((resolve, reject) => {
        gltfLoader.load(
          'geran-2.glb?v=20261221-blank-studio3',
          (gltf) => {
            const model = gltf.scene;
            model.scale.setScalar(0.001);
            model.updateMatrixWorld(true);
            const bounds = new THREE.Box3().setFromObject(model);
            if (!bounds.isEmpty()) {
              model.position.sub(bounds.getCenter(new THREE.Vector3()));
              model.updateMatrixWorld(true);
            }
            model.traverse((child) => {
              if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
              }
            });
            customDroneTemplate = model;
            console.log('geran-2.glb успешно загружен');
            resolve(true);
          },
          undefined,
          reject
        );
      }).catch((err) => {
        droneTemplatePromise = null;
        console.warn('Не удалось загрузить geran-2.glb, используется упрощённая модель:', err);
        return false;
      });

      return droneTemplatePromise;
    };

    PVO.createGeran2Mesh = function () {
      if (customDroneTemplate) {
        const g = new THREE.Group();
        g.add(customDroneTemplate.clone());
        g.userData.prop = new THREE.Object3D();
        return g;
      }
      return createFallbackGeran2();
    };

    let customGeran4Template = null;
    let geran4TemplatePromise = null;

    PVO.preloadGeran4 = function () {
      if (customGeran4Template) return Promise.resolve(true);
      if (geran4TemplatePromise) return geran4TemplatePromise;
      if (!THREE.GLTFLoader) return Promise.resolve(false);

      const gltfLoader = new THREE.GLTFLoader();
      geran4TemplatePromise = new Promise((resolve, reject) => {
        gltfLoader.load(
          'js/geran-4.glb?v=20261221-wave',
          (gltf) => {
            const model = gltf.scene;
            model.scale.setScalar(1.0);
            model.updateMatrixWorld(true);
            const bounds = new THREE.Box3().setFromObject(model);
            if (!bounds.isEmpty()) {
              model.position.sub(bounds.getCenter(new THREE.Vector3()));
              model.updateMatrixWorld(true);
            }
            model.traverse((child) => {
              if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
              }
            });
            customGeran4Template = model;
            console.log('geran-4.glb успешно загружен');
            resolve(true);
          },
          undefined,
          reject
        );
      }).catch((err) => {
        geran4TemplatePromise = null;
        console.warn('Не удалось загрузить geran-4.glb; в волну войдут только Geran-2:', err);
        return false;
      });

      return geran4TemplatePromise;
    };

    PVO.createGeran4Mesh = function () {
      if (!customGeran4Template) {
        console.warn('Geran-4 requested before its model finished loading; using Geran-2.');
        return PVO.createGeran2Mesh();
      }
      const g = new THREE.Group();
      g.add(customGeran4Template.clone());
      g.userData.prop = new THREE.Object3D();
      return g;
    };
  };
})(window.PVO);
