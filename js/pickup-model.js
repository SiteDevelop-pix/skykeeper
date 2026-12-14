window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  PVO.createPickupModel = function (options) {
    const { scene, baseHeight, textures, pickupTextures: pTex, addBox, addCyl } = options;
    // Панель боковины с ровным полукруглым вырезом под колёсную арку
    function createPanelWithArch(zStart, zEnd, yBottom, yTop, archZ, archY, archR, thickness, mat) {
      const shape = new THREE.Shape();
      shape.moveTo(zStart, yBottom);

      const aLeft = archZ - archR;
      const aRight = archZ + archR;

      if (aLeft > zStart) {
        shape.lineTo(aLeft, yBottom);
      }

      // Полукруглая арка (идём от aLeft через верх до aRight)
      const steps = 20;
      for (let i = 0; i <= steps; i++) {
        const ang = Math.PI - (i / steps) * Math.PI;
        const pz = archZ + Math.cos(ang) * archR;
        const py = archY + Math.sin(ang) * archR;
        if (py >= yBottom) {
          shape.lineTo(pz, py);
        }
      }

      if (aRight < zEnd) {
        shape.lineTo(aRight, yBottom);
      }
      shape.lineTo(zEnd, yBottom);
      shape.lineTo(zEnd, yTop);
      shape.lineTo(zStart, yTop);
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 2
      });
      // Shape был в (X=z, Y=y), глубина по +Z. Повернём так, чтобы X_shape -> +Z, Z_extrude -> +X
      geo.rotateY(-Math.PI / 2);
      // После rotateY(-PI/2): (x, y, z) -> (-z, y, x). Сдвинем по X чтобы центрировать толщину
      geo.translate(thickness * 0.5, 0, 0);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }

    // Детализированное внедорожное колесо с диском, тормозным диском, суппортом, спицами и болтами
    function createDetailedWheel(tireMat, sidewallMat, rimMat, chromeMat, brakeDiscMat, caliperMat, isLeftSide) {
      const g = new THREE.Group();
      const R = 0.43;
      const W = 0.28;

      // 1. Основная шина с текстурой протектора
      const tireGeo = new THREE.CylinderGeometry(R, R, W, 32, 1, true);
      tireGeo.rotateZ(Math.PI / 2);
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      tire.receiveShadow = true;
      g.add(tire);

      // 2. Боковины шины (скруглённые торы + кольца)
      const sidewallTor = new THREE.TorusGeometry(R * 0.78, 0.095, 14, 32);
      sidewallTor.rotateY(Math.PI / 2);
      [-W * 0.25, W * 0.25].forEach((xOff) => {
        const sw = new THREE.Mesh(sidewallTor, sidewallMat);
        sw.position.x = xOff;
        sw.scale.set(0.55, 1.0, 1.0);
        sw.castShadow = true;
        g.add(sw);
      });

      // 3. Рельефные боковые грунтозацепы
      const lugCount = 20;
      const lugGeo = new THREE.BoxGeometry(W * 0.96, 0.024, 0.042);
      for (let i = 0; i < lugCount; i++) {
        const ang = (i / lugCount) * Math.PI * 2;
        const lug = new THREE.Mesh(lugGeo, sidewallMat);
        lug.position.set(0, Math.cos(ang) * (R + 0.005), Math.sin(ang) * (R + 0.005));
        lug.rotation.x = -ang;
        lug.castShadow = true;
        g.add(lug);
      }

      // 4. Литой диск (внутренний обод + полка + 6 двойных спиц + ступица + 6 гаек)
      const rimRadius = R * 0.57;
      const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, W * 0.88, 28, 1, true);
      barrelGeo.rotateZ(Math.PI / 2);
      const barrel = new THREE.Mesh(barrelGeo, rimMat);
      g.add(barrel);

      // Внешний кант обода (beadlock ring)
      const lipGeo = new THREE.TorusGeometry(rimRadius, 0.018, 10, 28);
      lipGeo.rotateY(Math.PI / 2);
      const outerLip = new THREE.Mesh(lipGeo, chromeMat);
      outerLip.position.x = W * 0.44;
      g.add(outerLip);

      // Тормозной диск и суппорт внутри колеса
      const brakeGeo = new THREE.CylinderGeometry(rimRadius * 0.78, rimRadius * 0.78, 0.024, 24);
      brakeGeo.rotateZ(Math.PI / 2);
      const brakeDisc = new THREE.Mesh(brakeGeo, brakeDiscMat);
      brakeDisc.position.x = -0.02;
      g.add(brakeDisc);

      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.07), caliperMat);
      caliper.position.set(-0.02, rimRadius * 0.56, 0.05);
      g.add(caliper);

      // 6 массивных спиц диска (на лицевой стороне +X, для левой стороны повернём всё колесо на PI)
      const spokeCount = 6;
      const spokeGeo = new THREE.BoxGeometry(0.032, rimRadius * 0.76, 0.052);
      for (let i = 0; i < spokeCount; i++) {
        const ang = (i / spokeCount) * Math.PI * 2;
        const spoke = new THREE.Mesh(spokeGeo, rimMat);
        spoke.position.set(
          W * 0.34,
          Math.cos(ang) * (rimRadius * 0.52),
          Math.sin(ang) * (rimRadius * 0.52)
        );
        spoke.rotation.x = -ang;
        spoke.castShadow = true;
        g.add(spoke);
      }

      // Центральная ступица и 6 колёсных гаек
      const hubGeo = new THREE.CylinderGeometry(0.068, 0.082, 0.09, 18);
      hubGeo.rotateZ(Math.PI / 2);
      const hub = new THREE.Mesh(hubGeo, rimMat);
      hub.position.x = W * 0.36;
      g.add(hub);

      const capGeo = new THREE.CylinderGeometry(0.042, 0.046, 0.035, 16);
      capGeo.rotateZ(Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, chromeMat);
      cap.position.x = W * 0.42;
      g.add(cap);

      const lugNutGeo = new THREE.CylinderGeometry(0.010, 0.010, 0.028, 6);
      lugNutGeo.rotateZ(Math.PI / 2);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const nut = new THREE.Mesh(lugNutGeo, chromeMat);
        nut.position.set(W * 0.41, Math.cos(ang) * 0.056, Math.sin(ang) * 0.056);
        g.add(nut);
      }

      // Если колесо слева — разворачиваем лицевой стороной диска наружу (-X)
      if (isLeftSide) {
        g.rotation.y = Math.PI;
      }

      return g;
    }

    function createSteeringWheel(rimMat, spokeMat, hubMat, chromeMat) {
      const swGroup = new THREE.Group();

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.019, 14, 32), rimMat);
      swGroup.add(ring);

      // Подушка / центральный сигнал
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.032, 18), hubMat);
      pad.rotation.x = Math.PI / 2;
      swGroup.add(pad);

      const logo = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.036, 14), chromeMat);
      logo.rotation.x = Math.PI / 2;
      swGroup.add(logo);

      // 3 спицы
      addBox(swGroup, 0.14, 0.026, 0.016, spokeMat, -0.095, -0.015, 0, 0, 0, 0.14);
      addBox(swGroup, 0.14, 0.026, 0.016, spokeMat,  0.095, -0.015, 0, 0, 0, -0.14);
      addBox(swGroup, 0.034, 0.135, 0.016, spokeMat, 0, -0.095, 0);

      return swGroup;
    }

    function createDetailedSeat(fabricMat, bolsterMat, frameMat) {
      const seatGroup = new THREE.Group();

      // Салазки крепления к полу
      addBox(seatGroup, 0.035, 0.045, 0.44, frameMat, -0.17, 0.022, 0);
      addBox(seatGroup, 0.035, 0.045, 0.44, frameMat,  0.17, 0.022, 0);

      // Нижняя подушка с боковой поддержкой
      addBox(seatGroup, 0.44, 0.085, 0.44, bolsterMat, 0, 0.085, 0.01);
      addBox(seatGroup, 0.32, 0.045, 0.40, fabricMat, 0, 0.115, 0.01);
      addBox(seatGroup, 0.068, 0.105, 0.43, bolsterMat, -0.20, 0.115, 0.01);
      addBox(seatGroup, 0.068, 0.105, 0.43, bolsterMat,  0.20, 0.115, 0.01);

      // Спинка (наклонена назад к +Z)
      const backGroup = new THREE.Group();
      backGroup.position.set(0, 0.12, 0.21);
      backGroup.rotation.x = 0.18;
      seatGroup.add(backGroup);

      addBox(backGroup, 0.43, 0.50, 0.075, bolsterMat, 0, 0.25, 0);
      addBox(backGroup, 0.30, 0.45, 0.04, fabricMat, 0, 0.25, -0.026);
      addBox(backGroup, 0.068, 0.48, 0.098, bolsterMat, -0.195, 0.25, -0.015);
      addBox(backGroup, 0.068, 0.48, 0.098, bolsterMat,  0.195, 0.25, -0.015);

      // Подголовник на 2 штырях
      addCyl(backGroup, 0.009, 0.009, 0.12, 8, frameMat, -0.09, 0.53, 0);
      addCyl(backGroup, 0.009, 0.009, 0.12, 8, frameMat,  0.09, 0.53, 0);
      addBox(backGroup, 0.25, 0.15, 0.075, bolsterMat, 0, 0.62, -0.008);
      addBox(backGroup, 0.20, 0.11, 0.04, fabricMat, 0, 0.62, -0.032);

      return seatGroup;
    }

    // Детализированная дверь с трапециевидным стеклом, идеально повторяющим наклон стойки А
    function createDetailedDoor(outerMat, innerMat, trimMat, glassMat, handleMat, mirrorGlassMat, sideSign) {
      const door = new THREE.Group();
      // Локальные координаты двери:
      // y = 0 соответствует низу двери (y_world = 0.74), y = 0.70 — линия остекления (y_world = 1.44),
      // y = 1.32 — верх рамки окна (y_world = 2.06).
      // z = -0.63 — передний край (z_world = -1.49), z = +0.63 — задний край (z_world = -0.23).
      const w = 0.068;
      const hLower = 0.70;
      const zFront = -0.63;
      const zBack = 0.63;
      const d = zBack - zFront; // 1.26

      // Нижняя металлическая панель двери
      addBox(door, w, hLower, d, outerMat, 0, hLower * 0.5, 0);
      // Выштамповка / ребро жёсткости и защитный нижний молдинг
      addBox(door, 0.014, 0.055, d * 0.96, trimMat, sideSign * (w * 0.52), 0.18, 0);
      // Тонкий уплотнительный контур зазора двери
      addBox(door, w * 0.92, 0.012, d + 0.01, trimMat, 0, 0.006, 0);
      addBox(door, w * 0.92, hLower, 0.012, trimMat, 0, hLower * 0.5, zBack + 0.004);
      addBox(door, w * 0.92, hLower, 0.012, trimMat, 0, hLower * 0.5, zFront - 0.004);

      // Внутренняя карта двери, подлокотник, карман и ручка
      addBox(door, 0.018, hLower * 0.90, d * 0.92, innerMat, -sideSign * (w * 0.48), hLower * 0.5, 0);
      addBox(door, 0.052, 0.055, d * 0.56, innerMat, -sideSign * (w * 0.68), 0.44, 0.04);
      addBox(door, 0.032, 0.12, d * 0.46, trimMat, -sideSign * (w * 0.58), 0.18, -0.08);
      addBox(door, 0.022, 0.034, 0.13, handleMat, -sideSign * (w * 0.62), 0.56, 0.24);

      // Наружная ручка двери в нише
      addBox(door, 0.016, 0.068, 0.19, trimMat, sideSign * (w * 0.50), 0.57, 0.36);
      addBox(door, 0.026, 0.028, 0.15, handleMat, sideSign * (w * 0.64), 0.57, 0.36);

      // Резиновый уплотнитель линии стекла
      addBox(door, w * 1.05, 0.026, d * 0.98, trimMat, 0, hLower, 0);

      // Верхняя рамка окна (строго повторяет наклон лобового: z_front_top = -0.28 при y = 1.32)
      const yTop = 1.32;
      const zFrontTop = -0.28;
      const dz = zFrontTop - zFront; // +0.35
      const dy = yTop - hLower;      // +0.62
      const slantLen = Math.hypot(dz, dy);
      const slantAng = Math.atan2(dz, dy);

      // Передняя наклонная рамка двери
      addBox(
        door,
        w * 0.72,
        slantLen,
        0.048,
        outerMat,
        0,
        (hLower + yTop) * 0.5,
        (zFront + zFrontTop) * 0.5,
        slantAng,
        0,
        0
      );
      // Задняя вертикальная рамка двери
      addBox(door, w * 0.72, dy, 0.058, outerMat, 0, (hLower + yTop) * 0.5, zBack - 0.025);
      // Верхняя горизонтальная рамка двери
      const topLen = zBack - zFrontTop;
      addBox(door, w * 0.72, 0.045, topLen, outerMat, 0, yTop - 0.018, (zFrontTop + zBack) * 0.5);

      // Трапециевидное боковое стекло (идеально вписано в рамку без зазоров)
      const glassShape = new THREE.Shape();
      glassShape.moveTo(zFront + 0.035, hLower + 0.01);
      glassShape.lineTo(zBack - 0.045, hLower + 0.01);
      glassShape.lineTo(zBack - 0.045, yTop - 0.035);
      glassShape.lineTo(zFrontTop + 0.025, yTop - 0.035);
      glassShape.closePath();

      const glassGeo = new THREE.ExtrudeGeometry(glassShape, { depth: 0.012, bevelEnabled: false });
      glassGeo.rotateY(-Math.PI / 2);
      glassGeo.translate(0.006, 0, 0);
      const pane = new THREE.Mesh(glassGeo, glassMat);
      door.add(pane);

      // Треугольная накладка и боковое зеркало заднего вида
      addBox(door, 0.032, 0.11, 0.11, trimMat, sideSign * (w * 0.35), hLower + 0.06, zFront + 0.09);
      const arm = addBox(door, 0.14, 0.028, 0.036, trimMat, sideSign * 0.10, hLower + 0.09, zFront + 0.10);
      arm.rotation.z = sideSign * 0.12;
      addBox(door, 0.14, 0.15, 0.085, trimMat, sideSign * 0.21, hLower + 0.11, zFront + 0.09);
      addBox(door, 0.118, 0.124, 0.010, mirrorGlassMat, sideSign * 0.21, hLower + 0.11, zFront + 0.135);

      return door;
    }

    function createRadiatorGrille(frameMat, meshMat, slatMat, emblemMat) {
      const grille = new THREE.Group();
      const w = 1.12;
      const h = 0.34;
      const t = 0.055;

      // Внешняя рамка решётки
      addBox(grille, w, 0.038, t, frameMat, 0, h * 0.5 - 0.019, 0);
      addBox(grille, w, 0.038, t, frameMat, 0, -h * 0.5 + 0.019, 0);
      addBox(grille, 0.045, h, t, frameMat, -w * 0.5 + 0.022, 0, 0);
      addBox(grille, 0.045, h, t, frameMat,  w * 0.5 - 0.022, 0, 0);

      // Задняя сетка радиатора с текстурой сот
      const meshPlane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.07), meshMat);
      meshPlane.rotation.y = Math.PI; // смотрит в -Z (вперёд)
      meshPlane.position.set(0, 0, 0.008);
      grille.add(meshPlane);

      // 4 горизонтальные силовые ламели
      for (let i = 0; i < 4; i++) {
        const frac = (i + 0.5) / 4 - 0.5;
        addBox(grille, w - 0.09, 0.020, 0.036, slatMat, 0, frac * (h - 0.09), -0.006);
      }

      // Центральная вертикальная перемычка и эмблема
      addBox(grille, 0.024, h - 0.07, 0.032, slatMat, 0, 0, -0.004);
      const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.022, 20), emblemMat);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(0, 0, -0.024);
      grille.add(badge);

      return grille;
    }


    const pickupGroup = new THREE.Group();
    pickupGroup.position.set(0, baseHeight, 0);
    scene.add(pickupGroup);

    // Материалы пикапа
    const camoMat = new THREE.MeshStandardMaterial({
      map: pTex.paintDiff,
      bumpMap: pTex.paintBump,
      bumpScale: 0.008,
      roughness: 0.64,
      metalness: 0.24
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      map: textures.metalDiff,
      normalMap: textures.metalNormal,
      roughness: 0.36,
      metalness: 0.84
    });
    const chassisSteelMat = new THREE.MeshStandardMaterial({
      color: 0x1f2325,
      roughness: 0.58,
      metalness: 0.68
    });
    const alloyRimMat = new THREE.MeshStandardMaterial({
      color: 0x3b4044,
      roughness: 0.30,
      metalness: 0.86
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xc8d0d4,
      roughness: 0.16,
      metalness: 0.94
    });
    const brakeDiscMat = new THREE.MeshStandardMaterial({
      color: 0x7e8386,
      roughness: 0.42,
      metalness: 0.88
    });
    const caliperMat = new THREE.MeshStandardMaterial({
      color: 0x5c241d,
      roughness: 0.45,
      metalness: 0.5
    });
    const tireTreadMat = new THREE.MeshStandardMaterial({
      map: pTex.tireTreadDiff,
      bumpMap: pTex.tireTreadBump,
      bumpScale: 0.025,
      roughness: 0.90,
      metalness: 0.05
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x161819,
      roughness: 0.88,
      metalness: 0.06
    });
    const interiorDarkMat = new THREE.MeshStandardMaterial({
      color: 0x1e2122,
      roughness: 0.84,
      metalness: 0.10
    });
    const seatFabricMat = new THREE.MeshStandardMaterial({
      map: pTex.seatFabricDiff,
      bumpMap: pTex.seatFabricBump,
      bumpScale: 0.015,
      roughness: 0.92,
      metalness: 0.04
    });
    const dashGaugeMat = new THREE.MeshStandardMaterial({
      map: pTex.dashGaugeTex,
      emissiveMap: pTex.dashGaugeTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.1
    });
    const bedLinerMat = new THREE.MeshStandardMaterial({
      map: pTex.bedLinerDiff,
      bumpMap: pTex.bedLinerBump,
      bumpScale: 0.018,
      roughness: 0.78,
      metalness: 0.25
    });
    const radiatorMeshMat = new THREE.MeshStandardMaterial({
      map: pTex.radiatorMeshTex,
      roughness: 0.65,
      metalness: 0.55
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x2a404a,
      roughness: 0.05,
      metalness: 0.10,
      reflectivity: 0.95,
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide
    });
    const mirrorGlassMat = new THREE.MeshStandardMaterial({
      color: 0xd8e4ea,
      roughness: 0.05,
      metalness: 0.98
    });
    const headlightMat = new THREE.MeshStandardMaterial({
      map: pTex.headlightTex,
      emissiveMap: pTex.headlightTex,
      emissive: 0xffe4aa,
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.25
    });
    const taillightMat = new THREE.MeshStandardMaterial({
      map: pTex.taillightTex,
      emissiveMap: pTex.taillightTex,
      emissive: 0xff3020,
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.2
    });
    const plateMat = new THREE.MeshStandardMaterial({
      map: pTex.plateTex,
      roughness: 0.45,
      metalness: 0.35
    });
    const crateMat = new THREE.MeshStandardMaterial({ map: textures.crateDiff, roughness: 0.82, metalness: 0.1 });

    // ==================== 1. РАМА, МОСТЫ, ПОДВЕСКА И ВЫХЛОП ====================
    // Лонжероны рамы
    addBox(pickupGroup, 0.09, 0.13, 4.90, chassisSteelMat, -0.40, 0.52, -0.22);
    addBox(pickupGroup, 0.09, 0.13, 4.90, chassisSteelMat,  0.40, 0.52, -0.22);
    [-2.45, -1.55, -0.35, 0.85, 2.05].forEach((zCross) => {
      addBox(pickupGroup, 0.76, 0.10, 0.09, chassisSteelMat, 0, 0.52, zCross);
    });

    // Передний и задний мосты + карданный вал + дифференциалы
    addCyl(pickupGroup, 0.048, 0.048, 1.66, 12, chassisSteelMat, 0, 0.43, -1.78, 0, 0, Math.PI / 2);
    addCyl(pickupGroup, 0.052, 0.052, 1.66, 12, chassisSteelMat, 0, 0.43,  1.42, 0, 0, Math.PI / 2);
    addCyl(pickupGroup, 0.036, 0.036, 3.16, 10, chassisSteelMat, 0, 0.47, -0.18, Math.PI / 2, 0, 0);
    const diffGeo = new THREE.SphereGeometry(0.115, 14, 12);
    const frontDiff = new THREE.Mesh(diffGeo, chassisSteelMat);
    frontDiff.position.set(0.12, 0.43, -1.78);
    pickupGroup.add(frontDiff);
    const rearDiff = new THREE.Mesh(diffGeo, chassisSteelMat);
    rearDiff.position.set(0, 0.43, 1.42);
    pickupGroup.add(rearDiff);

    // Амортизаторы у колёс
    [[-0.58, -1.78], [0.58, -1.78], [-0.58, 1.42], [0.58, 1.42]].forEach(([sx, sz]) => {
      addCyl(pickupGroup, 0.026, 0.026, 0.34, 10, darkMetalMat, sx, 0.62, sz);
      addCyl(pickupGroup, 0.042, 0.042, 0.18, 10, chassisSteelMat, sx, 0.65, sz);
    });

    // Защита картера спереди (skid plate)
    addBox(pickupGroup, 0.88, 0.035, 0.68, darkMetalMat, 0, 0.48, -2.38, -0.36, 0, 0);

    // Выхлопная труба и глушитель справа под днищем
    addCyl(pickupGroup, 0.068, 0.068, 0.62, 12, chassisSteelMat, 0.24, 0.42, 0.55, Math.PI / 2, 0, 0);
    addCyl(pickupGroup, 0.026, 0.026, 1.15, 10, chassisSteelMat, 0.24, 0.42, 1.38, Math.PI / 2, 0, 0);
    addCyl(pickupGroup, 0.028, 0.028, 0.42, 10, chromeMat, 0.46, 0.40, 2.02, Math.PI / 2, 0.45, 0);

    // Пороги / силовые подножки под дверями
    [-0.93, 0.93].forEach((rx) => {
      addBox(pickupGroup, 0.13, 0.045, 1.38, darkMetalMat, rx, 0.56, -0.84);
      addBox(pickupGroup, 0.16, 0.03, 0.05, chassisSteelMat, rx * 0.72, 0.54, -1.25);
      addBox(pickupGroup, 0.16, 0.03, 0.05, chassisSteelMat, rx * 0.72, 0.54, -0.42);
    });

    // ==================== 2. КОЛЁСА, АРКИ И БРЫЗГОВИКИ ====================
    const wheelSpecs = [
      { x: -0.86, y: 0.43, z: -1.78, left: true },
      { x:  0.86, y: 0.43, z: -1.78, left: false },
      { x: -0.86, y: 0.43, z:  1.42, left: true },
      { x:  0.86, y: 0.43, z:  1.42, left: false }
    ];

    wheelSpecs.forEach(({ x, y, z, left }) => {
      const wheel = createDetailedWheel(
        tireTreadMat, rubberMat, alloyRimMat, chromeMat, brakeDiscMat, caliperMat, left
      );
      wheel.position.set(x, y, z);
      pickupGroup.add(wheel);

      const sideSign = left ? -1 : 1;

      // Расширитель колёсной арки строго по контуру выреза (радиус 0.51)
      const flare = new THREE.Mesh(
        new THREE.TorusGeometry(0.51, 0.044, 10, 24, Math.PI),
        rubberMat
      );
      flare.rotation.y = Math.PI / 2;
      flare.position.set(sideSign * 0.93, y + 0.02, z);
      flare.castShadow = true;
      pickupGroup.add(flare);

      // Внутренний подкрылок (чтобы не было сквозного просвета под крыльями)
      const linerGeo = new THREE.CylinderGeometry(0.50, 0.50, 0.36, 20, 1, true, 0, Math.PI);
      linerGeo.rotateZ(Math.PI / 2);
      const liner = new THREE.Mesh(linerGeo, rubberMat);
      liner.position.set(sideSign * 0.75, y + 0.02, z);
      pickupGroup.add(liner);

      // Брызговик за каждым колесом
      addBox(pickupGroup, 0.28, 0.28, 0.018, rubberMat, sideSign * 0.85, 0.34, z + 0.50);
    });

    // ==================== 3. КУЗОВ ПИКАПА (С РЕАЛЬНЫМИ ВЫРЕЗАМИ АРОК) ====================
    // Пол кузова с текстурой антискользящего рифления
    addBox(pickupGroup, 1.72, 0.07, 2.46, bedLinerMat, 0, 0.83, 1.14);

    // Боковые стенки кузова с полукруглыми вырезами под задние колёса (z от -0.10 до +2.38, y от 0.72 до 1.44)
    const leftBedSide = createPanelWithArch(-0.10, 2.38, 0.72, 1.44, 1.42, 0.45, 0.51, 0.07, camoMat);
    leftBedSide.position.x = -0.895;
    pickupGroup.add(leftBedSide);

    const rightBedSide = createPanelWithArch(-0.10, 2.38, 0.72, 1.44, 1.42, 0.45, 0.51, 0.07, camoMat);
    rightBedSide.position.x = 0.895;
    pickupGroup.add(rightBedSide);

    // Внутренние стенки кузова и колёсные ниши внутри кузова
    addBox(pickupGroup, 0.025, 0.56, 2.40, bedLinerMat, -0.848, 1.15, 1.14);
    addBox(pickupGroup, 0.025, 0.56, 2.40, bedLinerMat,  0.848, 1.15, 1.14);
    addBox(pickupGroup, 0.24, 0.24, 0.94, bedLinerMat, -0.74, 0.98, 1.42);
    addBox(pickupGroup, 0.24, 0.24, 0.94, bedLinerMat,  0.74, 0.98, 1.42);

    // Передняя стенка кузова (за кабиной)
    addBox(pickupGroup, 1.76, 0.62, 0.06, camoMat, 0, 1.13, -0.07);

    // Верхние чёрные защитные накладки на бортах кузова
    addBox(pickupGroup, 0.105, 0.032, 2.50, rubberMat, -0.895, 1.445, 1.14);
    addBox(pickupGroup, 0.105, 0.032, 2.50, rubberMat,  0.895, 1.445, 1.14);

    // Задний откидной борт с ручкой, номерным знаком и фонарями
    addBox(pickupGroup, 1.76, 0.66, 0.075, camoMat, 0, 1.11, 2.35);
    addBox(pickupGroup, 1.78, 0.032, 0.088, rubberMat, 0, 1.445, 2.35);
    addBox(pickupGroup, 0.22, 0.055, 0.025, rubberMat, 0, 1.32, 2.39);
    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.105), plateMat);
    rearPlate.position.set(0, 0.95, 2.392);
    pickupGroup.add(rearPlate);

    // Задние трёхсекционные фонари в углах бортов
    [-0.84, 0.84].forEach((lx) => {
      addBox(pickupGroup, 0.14, 0.34, 0.045, darkMetalMat, lx, 1.16, 2.37);
      const tl = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.305), taillightMat);
      tl.position.set(lx, 1.16, 2.396);
      pickupGroup.add(tl);
    });

    // Задний силовой бампер со ступенькой и фаркопом
    addBox(pickupGroup, 1.94, 0.15, 0.16, darkMetalMat, 0, 0.66, 2.46);
    addBox(pickupGroup, 0.72, 0.025, 0.13, rubberMat, 0, 0.745, 2.46);
    addBox(pickupGroup, 0.09, 0.09, 0.12, chassisSteelMat, 0, 0.58, 2.52);

    // ==================== 4. ИНТЕРЬЕР КАБИНЫ (БЕЗ ПЕРЕСЕЧЕНИЙ) ====================
    // Пол кабины, пороги и моторный щит
    addBox(pickupGroup, 1.72, 0.06, 1.38, interiorDarkMat, 0, 0.74, -0.84);
    addBox(pickupGroup, 1.72, 0.70, 0.06, interiorDarkMat, 0, 1.09, -1.52);
    // Задняя стенка кабины (нижняя часть)
    addBox(pickupGroup, 1.78, 0.72, 0.06, camoMat, 0, 1.08, -0.17);
    addBox(pickupGroup, 1.70, 0.68, 0.02, interiorDarkMat, 0, 1.08, -0.205);

    // Педальный узел (сцепление, тормоз, газ)
    [-0.56, -0.44, -0.33].forEach((px, i) => {
      addBox(pickupGroup, 0.045, 0.075, 0.015, chromeMat, px, 0.88 - i * 0.01, -1.43, -0.35, 0, 0);
    });

    // Два детализированных сиденья с тканевой текстурой
    const driverSeat = createDetailedSeat(seatFabricMat, interiorDarkMat, chassisSteelMat);
    driverSeat.position.set(-0.44, 0.77, -0.66);
    pickupGroup.add(driverSeat);

    const passSeat = createDetailedSeat(seatFabricMat, interiorDarkMat, chassisSteelMat);
    passSeat.position.set(0.44, 0.77, -0.66);
    pickupGroup.add(passSeat);

    // Центральный тоннель, подлокотник, рычаги КПП и ручника
    addBox(pickupGroup, 0.25, 0.22, 0.96, interiorDarkMat, 0, 0.88, -0.86);
    addBox(pickupGroup, 0.23, 0.055, 0.36, seatFabricMat, 0, 1.02, -0.56);
    // КПП
    addCyl(pickupGroup, 0.012, 0.016, 0.24, 10, chromeMat, -0.02, 1.06, -1.04, 0.20, 0, 0);
    addCyl(pickupGroup, 0.028, 0.024, 0.048, 14, interiorDarkMat, -0.02, 1.18, -1.01);
    // Рычаг раздатки 4WD
    addCyl(pickupGroup, 0.010, 0.012, 0.16, 8, chromeMat, 0.06, 1.03, -1.06, 0.18, 0, 0);
    addCyl(pickupGroup, 0.020, 0.018, 0.036, 12, interiorDarkMat, 0.06, 1.11, -1.04);
    // Ручник
    addBox(pickupGroup, 0.026, 0.026, 0.22, rubberMat, -0.06, 1.02, -0.82, 0.35, 0, 0);

    // Торпедо и приборная панель с подсветкой приборов
    addBox(pickupGroup, 1.70, 0.30, 0.34, interiorDarkMat, 0, 1.24, -1.36);
    addBox(pickupGroup, 1.70, 0.045, 0.36, interiorDarkMat, 0, 1.40, -1.37, 0.05, 0, 0);
    // Козырёк приборки водителя
    addBox(pickupGroup, 0.44, 0.18, 0.14, interiorDarkMat, -0.44, 1.38, -1.26);
    const gaugePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.14), dashGaugeMat);
    gaugePlane.position.set(-0.44, 1.36, -1.186);
    gaugePlane.rotation.x = -0.18;
    pickupGroup.add(gaugePlane);

    // Центральный блок (мультимедиа/рация + дефлекторы)
    addBox(pickupGroup, 0.32, 0.24, 0.04, darkMetalMat, 0, 1.28, -1.19);
    addBox(pickupGroup, 0.22, 0.11, 0.02, dashGaugeMat, 0, 1.32, -1.168);
    // Поручень пассажира
    addBox(pickupGroup, 0.30, 0.028, 0.045, rubberMat, 0.46, 1.32, -1.17);

    // Рулевая колонка, подрулевые переключатели и руль
    addCyl(pickupGroup, 0.028, 0.034, 0.26, 12, interiorDarkMat, -0.44, 1.26, -1.14, Math.PI / 2 + 0.36, 0, 0);
    addCyl(pickupGroup, 0.008, 0.008, 0.14, 6, rubberMat, -0.53, 1.28, -1.10, 0, 0, Math.PI / 2 - 0.15);
    addCyl(pickupGroup, 0.008, 0.008, 0.14, 6, rubberMat, -0.35, 1.28, -1.10, 0, 0, Math.PI / 2 + 0.15);

    const steeringWheel = createSteeringWheel(rubberMat, interiorDarkMat, darkMetalMat, chromeMat);
    steeringWheel.position.set(-0.44, 1.29, -1.02);
    steeringWheel.rotation.x = 0.36;
    pickupGroup.add(steeringWheel);

    // ==================== 5. КАБИНА, СТОЙКИ, КРЫША, ЛОБОВОЕ И ДВЕРИ ====================
    // Нижние пороги кузова под дверями (не пересекаются с дверями, т.к. ниже y=0.74)
    addBox(pickupGroup, 0.12, 0.12, 1.36, camoMat, -0.87, 0.68, -0.84);
    addBox(pickupGroup, 0.12, 0.12, 1.36, camoMat,  0.87, 0.68, -0.84);

    // Крыша кабины (плавно стыкуется со стойками А и B)
    const roofGroup = new THREE.Group();
    roofGroup.position.set(0, 2.09, -0.66);
    pickupGroup.add(roofGroup);
    addBox(roofGroup, 1.66, 0.055, 1.04, camoMat, 0, 0, 0);
    addBox(roofGroup, 1.54, 0.022, 0.94, interiorDarkMat, 0, -0.032, 0);
    // Продольные рейлинги на крыше
    [-0.64, 0.64].forEach((rx) => {
      addBox(roofGroup, 0.036, 0.032, 0.92, darkMetalMat, rx, 0.04, 0);
    });

    // Стойки А (передние, строго по углу наклона лобового стекла!)
    // Нижняя точка: (y = 1.44, z = -1.52), Верхняя точка: (y = 2.08, z = -1.16)
    const wsY0 = 1.44, wsZ0 = -1.52;
    const wsY1 = 2.08, wsZ1 = -1.16;
    const wsDz = wsZ1 - wsZ0; // +0.36
    const wsDy = wsY1 - wsY0; // +0.64
    const wsLen = Math.hypot(wsDz, wsDy); // 0.734
    const wsAng = Math.atan2(wsDz, wsDy); // +0.512 rad (верх наклонён НАЗАД, к +Z!)
    const wsMidY = (wsY0 + wsY1) * 0.5;   // 1.76
    const wsMidZ = (wsZ0 + wsZ1) * 0.5;   // -1.34

    [-0.82, 0.82].forEach((px) => {
      // Стойка A
      addBox(pickupGroup, 0.068, wsLen + 0.02, 0.072, camoMat, px, wsMidY, wsMidZ, wsAng, 0, 0);
      // Задняя стойка B/C (вертикальная, стыкуется с крышей и задней стенкой)
      addBox(pickupGroup, 0.076, 0.66, 0.095, camoMat, px, 1.76, -0.18);
    });

    // Верхняя и нижняя рамки лобового стекла
    addBox(pickupGroup, 1.70, 0.055, 0.075, camoMat, 0, wsY1, wsZ1);
    addBox(pickupGroup, 1.70, 0.055, 0.085, camoMat, 0, wsY1, -0.18);
    // Жабо (пластиковая панель под лобовым стеклом)
    addBox(pickupGroup, 1.66, 0.04, 0.14, rubberMat, 0, 1.435, -1.56);

    // Лобовое стекло (идеально вписано между стойками A и рамками)
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.58, wsLen - 0.03, 0.016), glassMat);
    windshield.position.set(0, wsMidY, wsMidZ);
    windshield.rotation.x = wsAng;
    pickupGroup.add(windshield);

    // Резиновый уплотнитель лобового стекла по периметру
    addBox(pickupGroup, 1.60, 0.022, 0.024, rubberMat, 0, wsY0 + 0.015, wsZ0 + 0.008, wsAng, 0, 0);
    addBox(pickupGroup, 1.60, 0.022, 0.024, rubberMat, 0, wsY1 - 0.015, wsZ1 - 0.008, wsAng, 0, 0);

    // Салонное зеркало заднего вида
    addBox(pickupGroup, 0.02, 0.07, 0.02, rubberMat, 0, 1.98, -1.20);
    addBox(pickupGroup, 0.20, 0.052, 0.024, rubberMat, 0, 1.94, -1.18);

    // Стеклоочистители (дворники) на лобовом стекле
    [-0.32, 0.22].forEach((wx) => {
      const wiper = addBox(pickupGroup, 0.44, 0.014, 0.014, rubberMat, wx + 0.12, 1.49, -1.525, 0, 0, 0.12);
      wiper.castShadow = false;
    });

    // Заднее стекло кабины с уплотнителем
    addBox(pickupGroup, 1.54, 0.56, 0.025, rubberMat, 0, 1.75, -0.175);
    const rearWindow = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.50, 0.016), glassMat);
    rearWindow.position.set(0, 1.75, -0.175);
    pickupGroup.add(rearWindow);

    // Детализированные двери (левая и правая, без дублирующих стенок!)
    const leftDoor = createDetailedDoor(camoMat, interiorDarkMat, rubberMat, glassMat, chromeMat, mirrorGlassMat, -1);
    leftDoor.position.set(-0.875, 0.74, -0.86);
    pickupGroup.add(leftDoor);

    const rightDoor = createDetailedDoor(camoMat, interiorDarkMat, rubberMat, glassMat, chromeMat, mirrorGlassMat, 1);
    rightDoor.position.set(0.875, 0.74, -0.86);
    pickupGroup.add(rightDoor);

    // ==================== 6. КАПОТ, КРЫЛЬЯ С ВЫРЕЗАМИ, РАДИАТОР, ФАРЫ И БАМПЕР ====================
    // Передние крылья с реальными полукруглыми вырезами под передние колёса (z от -2.66 до -1.50)
    const leftFender = createPanelWithArch(-2.66, -1.50, 0.74, 1.40, -1.78, 0.45, 0.51, 0.075, camoMat);
    leftFender.position.x = -0.892;
    pickupGroup.add(leftFender);

    const rightFender = createPanelWithArch(-2.66, -1.50, 0.74, 1.40, -1.78, 0.45, 0.51, 0.075, camoMat);
    rightFender.position.x = 0.892;
    pickupGroup.add(rightFender);

    // Верхние полки крыльев + наклонный капот с выштамповкой и воздухозаборником
    addBox(pickupGroup, 1.74, 0.06, 1.14, camoMat, 0, 1.39, -2.09, 0.055, 0, 0);
    // Центральная объёмная выштамповка (power dome)
    addBox(pickupGroup, 0.96, 0.036, 1.04, camoMat, 0, 1.43, -2.07, 0.055, 0, 0);
    // Тактический воздухозаборник интеркулера на капоте
    addBox(pickupGroup, 0.46, 0.042, 0.24, darkMetalMat, 0, 1.455, -2.14, 0.055, 0, 0);
    addBox(pickupGroup, 0.40, 0.025, 0.02, rubberMat, 0, 1.452, -2.26);

    // Внутренний моторный отсек (закрывает щели под капотом)
    addBox(pickupGroup, 1.56, 0.52, 1.08, chassisSteelMat, 0, 1.08, -2.08);

    // Передняя маска (под решётку и фары)
    addBox(pickupGroup, 1.78, 0.54, 0.07, camoMat, 0, 1.08, -2.64);

    // Решётка радиатора с текстурой сот и ламелями
    const grille = createRadiatorGrille(darkMetalMat, radiatorMeshMat, chassisSteelMat, chromeMat);
    grille.position.set(0, 1.15, -2.685);
    pickupGroup.add(grille);

    // Передние фары с реалистичной текстурой линз и поворотников
    [-0.71, 0.71].forEach((hx) => {
      addBox(pickupGroup, 0.28, 0.16, 0.05, darkMetalMat, hx, 1.17, -2.675);
      const hlPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.13), headlightMat);
      hlPlane.rotation.y = Math.PI; // смотрит вперёд (-Z)
      hlPlane.position.set(hx, 1.17, -2.703);
      pickupGroup.add(hlPlane);
    });

    // Передний силовой бампер (bullbar) с лебёдкой, противотуманками и буксировочными проушинами
    addBox(pickupGroup, 1.92, 0.18, 0.22, darkMetalMat, 0, 0.72, -2.78);
    addBox(pickupGroup, 1.86, 0.03, 0.16, chassisSteelMat, 0, 0.82, -2.77);
    // Номерной знак спереди
    const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.105), plateMat);
    frontPlate.rotation.y = Math.PI;
    frontPlate.position.set(0, 0.71, -2.893);
    pickupGroup.add(frontPlate);
    // Кенгурятник (защитная дуга спереди)
    addCyl(pickupGroup, 0.024, 0.024, 0.42, 10, darkMetalMat, -0.44, 0.99, -2.82);
    addCyl(pickupGroup, 0.024, 0.024, 0.42, 10, darkMetalMat,  0.44, 0.99, -2.82);
    addCyl(pickupGroup, 0.024, 0.024, 0.92, 10, darkMetalMat, 0, 1.19, -2.82, 0, 0, Math.PI / 2);
    addCyl(pickupGroup, 0.020, 0.020, 0.90, 10, darkMetalMat, 0, 0.96, -2.82, 0, 0, Math.PI / 2);
    // Буксировочные проушины и противотуманные фары
    [-0.56, 0.56].forEach((bx) => {
      addBox(pickupGroup, 0.055, 0.085, 0.09, chromeMat, bx, 0.69, -2.91);
      addCyl(pickupGroup, 0.048, 0.048, 0.04, 14, headlightMat, bx * 1.32, 0.72, -2.88, Math.PI / 2, 0, 0);
    });

    // Тактический шноркель вдоль правой стойки А
    addCyl(pickupGroup, 0.038, 0.038, 0.52, 10, rubberMat, 0.94, 1.32, -1.78, Math.PI / 2, 0, 0);
    addCyl(pickupGroup, 0.036, 0.036, 0.74, 10, rubberMat, 0.92, wsMidY, wsMidZ, wsAng, 0, 0);
    addBox(pickupGroup, 0.095, 0.09, 0.13, rubberMat, 0.92, 2.12, -1.14);

    // Радиоантенна на левом крыле
    addCyl(pickupGroup, 0.005, 0.012, 1.45, 8, darkMetalMat, -0.89, 2.12, -1.58, 0.05, 0, 0);

    // ==================== 7. ЗАПАСКА, ЯЩИКИ И КАНИСТРЫ В КУЗОВЕ ====================
    const spareWheel = createDetailedWheel(
      tireTreadMat, rubberMat, alloyRimMat, chromeMat, brakeDiscMat, caliperMat, false
    );
    spareWheel.position.set(0.56, 1.14, 0.34);
    spareWheel.rotation.set(0.0, Math.PI / 2, 0.20);
    pickupGroup.add(spareWheel);

    addBox(pickupGroup, 0.54, 0.26, 0.34, crateMat, -0.50, 0.99, 1.98, 0, 0.06, 0);
    addBox(pickupGroup, 0.54, 0.26, 0.34, crateMat, -0.48, 1.25, 1.96, 0, -0.04, 0);
    addBox(pickupGroup, 0.52, 0.24, 0.32, crateMat,  0.48, 0.98, 2.02, 0, -0.14, 0);

    const jerryMat1 = new THREE.MeshStandardMaterial({ color: 0x3b4d2b, roughness: 0.55, metalness: 0.35 });
    const jerryMat2 = new THREE.MeshStandardMaterial({ color: 0x7a2b24, roughness: 0.50, metalness: 0.35 });
    [-0.68, -0.46].forEach((jx, idx) => {
      const jMat = idx === 0 ? jerryMat1 : jerryMat2;
      addBox(pickupGroup, 0.17, 0.46, 0.32, jMat, jx, 1.09, 0.22, 0, idx === 0 ? 0.05 : -0.04, 0);
      addBox(pickupGroup, 0.055, 0.06, 0.055, darkMetalMat, jx, 1.34, 0.14);
    });

    // ==================== 8. ДУГА БЕЗОПАСНОСТИ (ROLLBAR) И СПАРЕННАЯ ТУРЕЛЬ 12.7ММ ====================
    const barGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.72, 12);
    const topBarGeo = new THREE.CylinderGeometry(0.036, 0.036, 1.72, 12);
    topBarGeo.rotateZ(Math.PI / 2);
    const diagGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.96, 12);
    [-0.84, 0.84].forEach((x) => {
      const post = new THREE.Mesh(barGeo, darkMetalMat);
      post.position.set(x, 1.80, -0.04);
      post.castShadow = true;
      pickupGroup.add(post);

      const diag = new THREE.Mesh(diagGeo, darkMetalMat);
      diag.position.set(x, 1.78, 0.34);
      diag.rotation.x = 0.78;
      diag.castShadow = true;
      pickupGroup.add(diag);
    });
    const topBar = new THREE.Mesh(topBarGeo, darkMetalMat);
    topBar.position.set(0, 2.15, -0.04);
    topBar.castShadow = true;
    pickupGroup.add(topBar);
    for (let x = -0.68; x <= 0.68; x += 0.17) {
      addBox(pickupGroup, 0.018, 0.66, 0.018, darkMetalMat, x, 1.82, -0.04);
    }
    // Два светодиодных прожектора на дуге
    [-0.48, 0.48].forEach((lx) => {
      addBox(pickupGroup, 0.16, 0.08, 0.07, darkMetalMat, lx, 2.21, -0.05);
      const pod = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.06), headlightMat);
      pod.rotation.y = Math.PI;
      pod.position.set(lx, 2.21, -0.087);
      pickupGroup.add(pod);
    });


    return {
      group: pickupGroup,
      materials: { camoMat, darkMetalMat, rubberMat }
    };
  };
})(window.PVO);
