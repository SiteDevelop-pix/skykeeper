window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  PVO.createMachineGunModel = function (options) {
    const { pickupGroup, materials, textures, addBox } = options;
    const { camoMat, darkMetalMat, rubberMat } = materials;
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a843, roughness: 0.28, metalness: 0.88 });

    // Спаренная турель 12.7мм
    const turretBase = new THREE.Group();
    turretBase.position.set(0, 0.87, 0.92);
    pickupGroup.add(turretBase);

    const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 14), darkMetalMat);
    pedBase.position.y = 0.04;
    turretBase.add(pedBase);

    const pedPost = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 1.34, 14), darkMetalMat);
    pedPost.position.y = 0.71;
    pedPost.castShadow = true;
    turretBase.add(pedPost);

    const turretYaw = new THREE.Group();
    turretYaw.position.y = 1.40;
    turretBase.add(turretYaw);

    addBox(turretYaw, 0.46, 0.07, 0.22, darkMetalMat, 0, 0.035, 0);
    addBox(turretYaw, 0.055, 0.28, 0.18, darkMetalMat, -0.21, 0.17, 0);
    addBox(turretYaw, 0.055, 0.28, 0.18, darkMetalMat,  0.21, 0.17, 0);

    const turretPitch = new THREE.Group();
    turretPitch.position.set(0, 0.28, 0);
    turretYaw.add(turretPitch);

    const gunGroup = new THREE.Group();
    turretPitch.add(gunGroup);

    addBox(gunGroup, 0.44, 0.06, 0.14, darkMetalMat, 0, 0, 0);
    addBox(gunGroup, 0.42, 0.06, 0.07, darkMetalMat, 0, -0.05, 0.24);
    [-0.14, 0.14].forEach((x) => {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 10), rubberMat);
      grip.position.set(x, 0.01, 0.33);
      grip.rotation.x = 0.24;
      gunGroup.add(grip);
    });

    const barrelAssemblies = [];
    const muzzleFlashMeshes = [];
    const muzzleLocalPositions = [new THREE.Vector3(-0.15, 0.0, -1.92), new THREE.Vector3(0.15, 0.0, -1.92)];
    const ammoBeltLinks = [];

    [-0.15, 0.15].forEach((xOff, idx) => {
      const bGroup = new THREE.Group();
      bGroup.position.set(xOff, 0.0, 0);
      gunGroup.add(bGroup);

      addBox(bGroup, 0.11, 0.13, 0.68, darkMetalMat, 0, 0, -0.14);
      addBox(bGroup, 0.10, 0.035, 0.42, camoMat, 0, 0.08, -0.12);

      const barrelGeo = new THREE.CylinderGeometry(0.022, 0.030, 1.38, 14);
      barrelGeo.rotateX(Math.PI / 2);
      const barrel = new THREE.Mesh(barrelGeo, darkMetalMat);
      barrel.position.set(0, 0.0, -1.14);
      barrel.castShadow = true;
      bGroup.add(barrel);

      const shroudGeo = new THREE.CylinderGeometry(0.038, 0.040, 0.52, 14);
      shroudGeo.rotateX(Math.PI / 2);
      const shroud = new THREE.Mesh(shroudGeo, darkMetalMat);
      shroud.position.set(0, 0.0, -0.74);
      bGroup.add(shroud);

      const fhGeo = new THREE.CylinderGeometry(0.042, 0.024, 0.16, 12, 1, true);
      fhGeo.rotateX(Math.PI / 2);
      const fh = new THREE.Mesh(fhGeo, darkMetalMat);
      fh.position.set(0, 0.0, -1.86);
      bGroup.add(fh);

      const sideSign = idx === 0 ? -1 : 1;
      addBox(gunGroup, 0.15, 0.22, 0.24, camoMat, xOff + sideSign * 0.18, -0.07, -0.16);

      const beltGroup = new THREE.Group();
      for (let k = 0; k < 6; k++) {
        const round = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.08, 6), brassMat);
        round.rotation.x = Math.PI / 2;
        const t = k / 5;
        round.position.set(xOff + sideSign * (0.055 + t * 0.115), 0.03 - t * 0.05, -0.15);
        beltGroup.add(round);
      }
      gunGroup.add(beltGroup);
      ammoBeltLinks.push(beltGroup);

      const flashGroup = new THREE.Group();
      flashGroup.position.set(0, 0.0, -1.96);
      const flashMat = new THREE.MeshBasicMaterial({
        color: 0xffd275,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      for (let p = 0; p < 3; p++) {
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.18), flashMat);
        plane.rotation.z = (p * Math.PI) / 3;
        flashGroup.add(plane);
      }
      flashGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), flashMat));
      flashGroup.visible = false;
      bGroup.add(flashGroup);

      barrelAssemblies.push({ group: bGroup, recoil: 0 });
      muzzleFlashMeshes.push(flashGroup);
    });

    // Коллиматорный прицел
    addBox(gunGroup, 0.05, 0.11, 0.08, darkMetalMat, 0, 0.10, -0.18);
    const sightGroup = new THREE.Group();
    sightGroup.position.set(0, 0.20, -0.18);
    gunGroup.add(sightGroup);

    addBox(sightGroup, 0.15, 0.018, 0.11, darkMetalMat, 0, -0.055, 0);
    addBox(sightGroup, 0.15, 0.014, 0.06, darkMetalMat, 0,  0.055, 0);
    addBox(sightGroup, 0.014, 0.11, 0.06, darkMetalMat, -0.068, 0, 0);
    addBox(sightGroup, 0.014, 0.11, 0.06, darkMetalMat,  0.068, 0, 0);

    sightGroup.add(new THREE.Mesh(
      new THREE.PlaneGeometry(0.122, 0.098),
      new THREE.MeshBasicMaterial({ color: 0x386e5c, transparent: true, opacity: 0.11, depthWrite: false })
    ));

    const reticleMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.092, 0.092),
      new THREE.MeshBasicMaterial({
        map: textures.reticleTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    reticleMesh.position.z = 0.002;
    sightGroup.add(reticleMesh);

    const muzzleLight = new THREE.PointLight(0xffaa44, 0, 14, 1.8);
    muzzleLight.position.set(0, 0.15, -1.9);
    gunGroup.add(muzzleLight);

    // Экспорт ссылок для main.js

    return {
      turretBase,
      turretYaw,
      turretPitch,
      gunGroup,
      barrelAssemblies,
      muzzleFlashMeshes,
      muzzleLocalPositions,
      ammoBeltLinks,
      muzzleLight,
      brassMat
    };
  };
})(window.PVO);
