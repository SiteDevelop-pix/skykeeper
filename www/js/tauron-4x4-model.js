window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  PVO.createTauron4x4Model = function (options) {
    const opts = options || {};

    function seededRand(seed) {
      let value = seed >>> 0;
      return () => {
        value = (value * 1664525 + 1013904223) >>> 0;
        return value / 4294967296;
      };
    }

    function setSrgb(texture) {
      if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
      else if (THREE.sRGBEncoding !== undefined) texture.encoding = THREE.sRGBEncoding;
      return texture;
    }

    function createCanvasTexture(size, draw) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      draw(ctx, size);
      return setSrgb(new THREE.CanvasTexture(canvas));
    }

    function createBodyTextures() {
      const size = 256;
      const colorCanvas = document.createElement('canvas');
      colorCanvas.width = colorCanvas.height = size;
      const cCtx = colorCanvas.getContext('2d');
      const bumpCanvas = document.createElement('canvas');
      bumpCanvas.width = bumpCanvas.height = size;
      const bCtx = bumpCanvas.getContext('2d');

      cCtx.fillStyle = '#4e573b';
      cCtx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#808080';
      bCtx.fillRect(0, 0, size, size);

      const rand = seededRand(512);
      for (let i = 0; i < 360; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 8 + rand() * 28;
        cCtx.fillStyle = rand() > 0.48
          ? 'rgba(94, 104, 70, 0.085)'
          : 'rgba(42, 47, 32, 0.10)';
        cCtx.beginPath();
        cCtx.arc(x, y, r, 0, Math.PI * 2);
        cCtx.fill();
      }
      for (let i = 0; i < 75; i++) {
        cCtx.fillStyle = rand() > 0.5
          ? 'rgba(72, 63, 46, 0.10)'
          : 'rgba(135, 130, 106, 0.07)';
        cCtx.fillRect(rand() * size, rand() * size, 1 + rand() * 2.5, 12 + rand() * 44);
      }
      for (let i = 0; i < 65; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const dx = (rand() - 0.5) * 20;
        const dy = (rand() - 0.5) * 6;
        cCtx.strokeStyle = 'rgba(155, 162, 140, 0.18)';
        cCtx.lineWidth = 0.7;
        cCtx.beginPath();
        cCtx.moveTo(x, y);
        cCtx.lineTo(x + dx, y + dy);
        cCtx.stroke();
        bCtx.strokeStyle = '#999999';
        bCtx.beginPath();
        bCtx.moveTo(x, y);
        bCtx.lineTo(x + dx, y + dy);
        bCtx.stroke();
      }
      for (let i = 0; i < 1800; i++) {
        const x = rand() * size;
        const y = rand() * size;
        cCtx.fillStyle = rand() > 0.5
          ? 'rgba(255,255,240,0.03)'
          : 'rgba(14,16,10,0.045)';
        cCtx.fillRect(x, y, 2, 2);
        bCtx.fillStyle = rand() > 0.5
          ? 'rgba(255,255,255,0.055)'
          : 'rgba(0,0,0,0.055)';
        bCtx.fillRect(x, y, 2, 2);
      }

      const map = setSrgb(new THREE.CanvasTexture(colorCanvas));
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(2, 2);
      const bumpMap = new THREE.CanvasTexture(bumpCanvas);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
      bumpMap.repeat.set(2, 2);
      return { map, bumpMap };
    }

    function createPickupMaterials() {
      const bodyTex = createBodyTextures();

      const darkOliveTex = createCanvasTexture(256, (ctx, size) => {
        const g = ctx.createLinearGradient(0, 0, 0, size);
        g.addColorStop(0, '#444c35');
        g.addColorStop(0.6, '#3d4430');
        g.addColorStop(1, '#36342a');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
        const rand = seededRand(202);
        for (let i = 0; i < 420; i++) {
          ctx.fillStyle = rand() > 0.5
            ? 'rgba(88, 78, 58, 0.13)'
            : 'rgba(22, 24, 18, 0.16)';
          ctx.fillRect(rand() * size, rand() * size, 3 + rand() * 8, 5 + rand() * 16);
        }
      });
      darkOliveTex.wrapS = darkOliveTex.wrapT = THREE.RepeatWrapping;

      const rubberTex = createCanvasTexture(128, (ctx, size) => {
        ctx.fillStyle = '#1b1d1c';
        ctx.fillRect(0, 0, size, size);
        const rand = seededRand(91);
        for (let i = 0; i < 420; i++) {
          ctx.fillStyle = rand() > 0.55
            ? 'rgba(84, 76, 62, 0.18)'
            : 'rgba(8, 8, 8, 0.35)';
          ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 5, 2 + rand() * 5);
        }
      });
      rubberTex.wrapS = rubberTex.wrapT = THREE.RepeatWrapping;

      const glassTex = createCanvasTexture(128, (ctx, size) => {
        const g = ctx.createLinearGradient(0, 0, size, size);
        g.addColorStop(0, '#38464d');
        g.addColorStop(0.42, '#171f24');
        g.addColorStop(0.62, '#3b4950');
        g.addColorStop(1, '#0f1417');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
        ctx.strokeStyle = 'rgba(210, 232, 245, 0.22)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(10, 118);
        ctx.lineTo(104, 10);
        ctx.stroke();
      });

      const gaugeTex = createCanvasTexture(256, (ctx) => {
        ctx.fillStyle = '#101412';
        ctx.fillRect(0, 0, 256, 256);
        [72, 184].forEach(cx => {
          ctx.strokeStyle = '#6d8a62';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(cx, 128, 44, Math.PI * 0.75, Math.PI * 2.25);
          ctx.stroke();
          ctx.strokeStyle = '#e06438';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(cx, 128);
          ctx.lineTo(cx - 22, 102);
          ctx.stroke();
        });
        ctx.fillStyle = '#294836';
        ctx.fillRect(114, 104, 28, 48);
      });

      return {
        olive: new THREE.MeshStandardMaterial({
          map: bodyTex.map,
          bumpMap: bodyTex.bumpMap,
          bumpScale: 0.012,
          roughness: 0.62,
          metalness: 0.20
        }),
        oliveDark: new THREE.MeshStandardMaterial({
          map: darkOliveTex,
          bumpMap: bodyTex.bumpMap,
          bumpScale: 0.014,
          roughness: 0.72,
          metalness: 0.24
        }),
        oliveLight: new THREE.MeshStandardMaterial({
          color: '#646f4a',
          map: bodyTex.map,
          roughness: 0.58,
          metalness: 0.18
        }),
        trimBlack: new THREE.MeshStandardMaterial({
          color: '#1e211f',
          roughness: 0.78,
          metalness: 0.16
        }),
        interior: new THREE.MeshStandardMaterial({
          color: '#262926',
          roughness: 0.88,
          metalness: 0.06
        }),
        seatFabric: new THREE.MeshStandardMaterial({
          color: '#313530',
          roughness: 0.92,
          metalness: 0.04
        }),
        gauges: new THREE.MeshStandardMaterial({
          map: gaugeTex,
          emissive: '#4d7850',
          emissiveMap: gaugeTex,
          emissiveIntensity: 0.55,
          roughness: 0.3
        }),
        steel: new THREE.MeshStandardMaterial({
          color: '#525757',
          roughness: 0.44,
          metalness: 0.76
        }),
        steelBright: new THREE.MeshStandardMaterial({
          color: '#99a0a0',
          roughness: 0.30,
          metalness: 0.88
        }),
        gunmetal: new THREE.MeshStandardMaterial({
          color: '#282c2b',
          roughness: 0.42,
          metalness: 0.82
        }),
        rubber: new THREE.MeshStandardMaterial({
          map: rubberTex,
          roughness: 0.90,
          metalness: 0.05
        }),
        rim: new THREE.MeshStandardMaterial({
          color: '#2c302c',
          roughness: 0.46,
          metalness: 0.65
        }),
        caliper: new THREE.MeshStandardMaterial({
          color: '#7a251d',
          roughness: 0.48,
          metalness: 0.45
        }),
        towRed: new THREE.MeshStandardMaterial({
          color: '#9e281b',
          roughness: 0.45,
          metalness: 0.35
        }),
        glass: new THREE.MeshStandardMaterial({
          map: glassTex,
          roughness: 0.10,
          metalness: 0.62,
          transparent: true,
          opacity: 0.56,
          side: THREE.DoubleSide
        }),
        mirrorGlass: new THREE.MeshStandardMaterial({
          color: '#a8bbc4',
          roughness: 0.08,
          metalness: 0.92
        }),
        lamp: new THREE.MeshStandardMaterial({
          color: '#f5f2e6',
          emissive: '#ffe9b8',
          emissiveIntensity: 0.75,
          roughness: 0.12,
          metalness: 0.18
        }),
        drl: new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: '#d8f0ff',
          emissiveIntensity: 0.95,
          roughness: 0.15
        }),
        amber: new THREE.MeshStandardMaterial({
          color: '#d97a16',
          emissive: '#a84d06',
          emissiveIntensity: 0.42,
          roughness: 0.25
        }),
        tailLight: new THREE.MeshStandardMaterial({
          color: '#a81f14',
          emissive: '#8f1208',
          emissiveIntensity: 0.6,
          roughness: 0.22
        })
      };
    }

    const materials = PVO._pickupPvoMaterials ||
      (PVO._pickupPvoMaterials = createPickupMaterials());

    function addBox(parent, w, h, d, x, y, z, mat, rx, ry, rz) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x || 0, y || 0, z || 0);
      mesh.rotation.set(rx || 0, ry || 0, rz || 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }

    function addCylinder(parent, top, bottom, height, segs, x, y, z, mat, rx, ry, rz) {
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(top, bottom, height, segs || 16),
        mat
      );
      mesh.position.set(x || 0, y || 0, z || 0);
      mesh.rotation.set(rx || 0, ry || 0, rz || 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }

    // Точная цилиндрическая тяга/стойка от точки A до точки B (исключает висящие в воздухе элементы)
    const _upVec = new THREE.Vector3(0, 1, 0);
    function addStrut(parent, p1, p2, rTop, rBot, segs, mat) {
      const a = new THREE.Vector3(p1[0], p1[1], p1[2]);
      const b = new THREE.Vector3(p2[0], p2[1], p2[2]);
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      if (len < 1e-5) return null;
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot === undefined ? rTop : rBot, len, segs || 10),
        mat
      );
      mesh.position.copy(a).addScaledVector(dir, 0.5);
      mesh.quaternion.setFromUnitVectors(_upVec, dir.normalize());
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }

    function addTube(parent, pts, radius, tubularSegs, radialSegs, mat) {
      const curve = new THREE.CatmullRomCurve3(
        pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))
      );
      const geom = new THREE.TubeGeometry(curve, tubularSegs || 20, radius, radialSegs || 8, false);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return { mesh, curve };
    }

    function mergeSimpleGeometries(geometries) {
      const nonIndexed = geometries.map(g => (g.index ? g.toNonIndexed() : g.clone()));
      let totalVerts = 0;
      nonIndexed.forEach(g => { totalVerts += g.attributes.position.count; });
      const positions = new Float32Array(totalVerts * 3);
      const normals = new Float32Array(totalVerts * 3);
      const uvs = new Float32Array(totalVerts * 2);
      let offset = 0;
      nonIndexed.forEach(g => {
        const count = g.attributes.position.count;
        positions.set(g.attributes.position.array, offset * 3);
        if (g.attributes.normal) normals.set(g.attributes.normal.array, offset * 3);
        if (g.attributes.uv) uvs.set(g.attributes.uv.array, offset * 2);
        offset += count;
        g.dispose();
      });
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      return merged;
    }

    function createSymmetricLoft(halfSections, cfg) {
      const c = cfg || {};
      const uvScale = c.uvScale || 0.55;
      const sections = halfSections.map(half => {
        const full = [];
        for (let i = 0; i < half.length; i++) {
          full.push([half[i][0], half[i][1], half[i][2]]);
        }
        for (let i = half.length - 2; i >= 0; i--) {
          full.push([-half[i][0], half[i][1], half[i][2]]);
        }
        return full;
      });

      const rows = sections.length;
      const cols = sections[0].length;
      const positions = [];
      const uvs = [];
      const indices = [];

      for (let i = 0; i < rows; i++) {
        let arc = 0;
        for (let j = 0; j < cols; j++) {
          const p = sections[i][j];
          if (j > 0) {
            const prev = sections[i][j - 1];
            arc += Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
          }
          positions.push(p[0], p[1], p[2]);
          uvs.push(arc * uvScale, p[2] * uvScale);
        }
      }

      for (let i = 0; i < rows - 1; i++) {
        for (let j = 0; j < cols - 1; j++) {
          const a = i * cols + j;
          const b = i * cols + (j + 1);
          const cc = (i + 1) * cols + (j + 1);
          const d = (i + 1) * cols + j;
          indices.push(a, b, cc, a, cc, d);
        }
      }

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geom.setIndex(indices);
      geom.computeVertexNormals();
      return geom;
    }

    function addLoftMesh(parent, halfSections, mat, cfg) {
      const mesh = new THREE.Mesh(createSymmetricLoft(halfSections, cfg), mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }

    // ==================== КОРНЕВАЯ ГРУППА ====================
    const root = new THREE.Group();
    root.name = 'pickup_pvo_vehicle';
    root.position.y = Number(opts.baseHeight) || 0;
    root.scale.setScalar(1.08);
    root.rotation.y = Math.PI;

    const chassis = new THREE.Group();
    chassis.name = 'pickup_pvo_chassis';
    root.add(chassis);

    // Основные габаритные константы
    const frontAxleZ = 1.54;
    const rearAxleZ = -1.52;
    const wheelRadius = 0.415; // нижняя кромка грунтозацепов точно на Y = 0
    const wheelTrackX = 0.84;

    // ==================== 1. РАМА, ТРАНСМИССИЯ И ХОДОВАЯ (ВСЁ СОЕДИНЕНО) ====================
    // Продольные лонжероны рамы от переднего до заднего бампера
    [-0.40, 0.40].forEach(x => {
      addBox(chassis, 0.10, 0.14, 5.10, x, 0.46, 0.0, materials.trimBlack);
    });
    // Поперечины рамы
    [2.50, 1.54, 0.58, -0.45, -1.52, -2.50].forEach(z => {
      addBox(chassis, 0.86, 0.09, 0.10, 0, 0.45, z, materials.trimBlack);
    });

    // Защита картера и двигателя (с кронштейнами к раме)
    addBox(chassis, 0.86, 0.036, 0.68, 0, 0.43, 2.22, materials.steelBright, 0.34);
    addBox(chassis, 0.84, 0.036, 0.72, 0, 0.33, 1.60, materials.steel);
    [-0.40, 0.40].forEach(x => {
      addStrut(chassis, [x, 0.44, 1.88], [x, 0.33, 1.88], 0.024, 0.024, 6, materials.trimBlack);
      addStrut(chassis, [x, 0.44, 1.32], [x, 0.33, 1.32], 0.024, 0.024, 6, materials.trimBlack);
    });

    // Двигатель (поддон), КПП, раздатка, топливный бак
    addBox(chassis, 0.50, 0.24, 0.70, 0, 0.48, 1.56, materials.gunmetal);
    addBox(chassis, 0.38, 0.24, 0.90, 0, 0.46, 0.62, materials.gunmetal);
    addBox(chassis, 0.42, 0.24, 0.92, -0.18, 0.48, -0.52, materials.trimBlack);
    // Крепления бака к раме
    [-0.25, -0.78].forEach(bz => {
      addBox(chassis, 0.44, 0.025, 0.05, -0.18, 0.355, bz, materials.steel);
    });

    // Задний неразрезной мост + дифференциал + кардан (от раздатки точно в редуктор)
    addCylinder(chassis, 0.055, 0.055, 1.58, 14, 0, wheelRadius, rearAxleZ, materials.trimBlack, 0, 0, Math.PI / 2);
    const rearDiff = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), materials.gunmetal);
    rearDiff.position.set(0.04, wheelRadius, rearAxleZ);
    rearDiff.castShadow = true;
    chassis.add(rearDiff);
    addStrut(chassis, [0, 0.45, 0.20], [0.04, wheelRadius, rearAxleZ + 0.10], 0.038, 0.038, 10, materials.gunmetal);

    // Передний редуктор + передний кардан + приводы (ШРУСы) к обоим передним колёсам
    const frontDiff = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), materials.gunmetal);
    frontDiff.position.set(-0.08, wheelRadius + 0.02, frontAxleZ);
    frontDiff.castShadow = true;
    chassis.add(frontDiff);
    addStrut(chassis, [-0.08, 0.44, 0.72], [-0.08, wheelRadius + 0.02, frontAxleZ - 0.08], 0.032, 0.032, 8, materials.gunmetal);
    addStrut(chassis, [-0.08, wheelRadius + 0.02, frontAxleZ], [-0.74, wheelRadius, frontAxleZ], 0.026, 0.026, 8, materials.steel);
    addStrut(chassis, [-0.08, wheelRadius + 0.02, frontAxleZ], [0.74, wheelRadius, frontAxleZ], 0.026, 0.026, 8, materials.steel);

    // Выхлопная система: сплошная труба от двигателя через глушитель до заднего свеса + подвесы
    addTube(chassis, [
      [0.24, 0.46, 1.25],
      [0.28, 0.42, 0.40],
      [0.28, 0.41, -0.35],
      [0.28, 0.41, -1.05],
      [0.34, 0.53, -1.52],
      [0.44, 0.40, -2.12],
      [0.58, 0.37, -2.56]
    ], 0.030, 32, 8, materials.steelBright);
    addCylinder(chassis, 0.082, 0.082, 0.62, 12, 0.28, 0.41, -0.68, materials.steel, Math.PI / 2);
    // Кронштейны подвеса выхлопа к раме
    addStrut(chassis, [0.40, 0.46, -0.68], [0.28, 0.45, -0.68], 0.014, 0.014, 6, materials.trimBlack);
    addStrut(chassis, [0.40, 0.46, -2.15], [0.44, 0.40, -2.15], 0.014, 0.014, 6, materials.trimBlack);

    [-1, 1].forEach(side => {
      // --- Задние листовые рессоры (на серьгах к раме) и амортизаторы ---
      addBox(chassis, 0.06, 0.12, 0.08, side * 0.48, 0.47, rearAxleZ + 0.56, materials.trimBlack);
      addBox(chassis, 0.06, 0.12, 0.08, side * 0.48, 0.47, rearAxleZ - 0.56, materials.trimBlack);
      addTube(chassis, [
        [side * 0.48, 0.47, rearAxleZ + 0.56],
        [side * 0.48, 0.36, rearAxleZ],
        [side * 0.48, 0.47, rearAxleZ - 0.56]
      ], 0.025, 16, 6, materials.steel);
      addBox(chassis, 0.09, 0.09, 0.10, side * 0.48, 0.39, rearAxleZ, materials.gunmetal); // стремянки
      // Задний амортизатор: точно от моста до кронштейна на раме
      addBox(chassis, 0.08, 0.14, 0.08, side * 0.42, 0.56, rearAxleZ - 0.12, materials.trimBlack);
      addStrut(chassis, [side * 0.56, 0.40, rearAxleZ - 0.08], [side * 0.44, 0.60, rearAxleZ - 0.14], 0.028, 0.024, 10, materials.oliveDark);

      // --- Передняя двухрычажная подвеска (все рычаги и стойки соединены в узлах!) ---
      // Стакан стойки на раме
      addBox(chassis, 0.14, 0.24, 0.20, side * 0.46, 0.60, frontAxleZ, materials.trimBlack);
      // Поворотный кулак (вертикальная стойка ступицы за тормозным диском)
      addBox(chassis, 0.08, 0.28, 0.13, side * 0.72, wheelRadius + 0.01, frontAxleZ, materials.gunmetal);
      // Нижний A-образный рычаг (от рамы к нижней шаровой кулака)
      addStrut(chassis, [side * 0.40, 0.41, frontAxleZ + 0.18], [side * 0.72, 0.30, frontAxleZ], 0.026, 0.026, 8, materials.trimBlack);
      addStrut(chassis, [side * 0.40, 0.41, frontAxleZ - 0.18], [side * 0.72, 0.30, frontAxleZ], 0.026, 0.026, 8, materials.trimBlack);
      // Верхний A-образный рычаг (от стакана рамы к верхней шаровой кулака)
      addStrut(chassis, [side * 0.45, 0.59, frontAxleZ + 0.13], [side * 0.72, 0.54, frontAxleZ], 0.020, 0.020, 8, materials.trimBlack);
      addStrut(chassis, [side * 0.45, 0.59, frontAxleZ - 0.13], [side * 0.72, 0.54, frontAxleZ], 0.020, 0.020, 8, materials.trimBlack);
      // Пружинная стойка (от нижнего рычага в стакан рамы)
      addStrut(chassis, [side * 0.58, 0.35, frontAxleZ], [side * 0.47, 0.70, frontAxleZ], 0.022, 0.022, 10, materials.steelBright);
      addStrut(chassis, [side * 0.55, 0.43, frontAxleZ], [side * 0.49, 0.66, frontAxleZ], 0.052, 0.052, 12, materials.caliper);
      // Рулевая тяга
      addStrut(chassis, [side * 0.36, 0.40, frontAxleZ - 0.12], [side * 0.72, 0.38, frontAxleZ - 0.08], 0.015, 0.015, 8, materials.steel);
    });

    // ==================== 2. СКУЛЬПТУРНЫЙ НЕ-КВАДРАТНЫЙ КУЗОВ ====================
    // Сплошная силовая ванна днища, моторный щит и подкапотное ядро (убирает любые просветы)
    addBox(chassis, 1.38, 0.36, 1.88, 0, 0.67, 0.06, materials.trimBlack);   // пол кабины
    addBox(chassis, 1.18, 0.54, 1.44, 0, 0.84, 1.72, materials.trimBlack);   // моторный отсек
    addBox(chassis, 1.54, 0.50, 0.08, 0, 1.01, 0.99, materials.trimBlack);   // моторный щит (firewall)
    addBox(chassis, 1.54, 0.74, 0.08, 0, 0.87, -0.86, materials.oliveDark);  // нижняя задняя стенка кабины
    addBox(chassis, 1.38, 0.30, 1.54, 0, 0.65, -1.71, materials.trimBlack);  // основание кузова

    // Единая функция рельефа боковины (чтобы ручки, швы и детали точно прилегали к кузову)
    function flankOffsetX(y, z, isBed) {
      const yNorm = THREE.MathUtils.clamp((y - 0.48) / 0.76, 0, 1);
      const belly = Math.sin(yNorm * Math.PI) * 0.044;
      const upperTuck = Math.pow(Math.max(0, yNorm - 0.62) / 0.38, 2) * 0.052;
      const lowerTuck = Math.pow(Math.max(0, 0.22 - yNorm) / 0.22, 2) * 0.038;
      let taper = 0;
      if (!isBed) {
        const noseT = THREE.MathUtils.clamp((z - 1.85) / 0.68, 0, 1);
        taper = noseT * noseT * 0.11;
      } else {
        const rearT = THREE.MathUtils.clamp((-2.25 - z) / 0.28, 0, 1);
        taper = rearT * rearT * 0.05;
      }
      return belly - upperTuck - lowerTuck - taper;
    }

    function getFlankOuterX(y, z, isBed) {
      // Базовая наружная плоскость: 0.78 + 0.11 (half depth) + 0.052 (bevel) = 0.942
      return 0.942 + flankOffsetX(y, z, isBed);
    }

    // --- 2А. Профильные боковины передка и кабины с круглой колёсной аркой ---
    function createFrontBodyFlank(side) {
      const shape = new THREE.Shape();
      shape.moveTo(-0.88, 0.48);
      shape.lineTo(1.01, 0.48);
      shape.absarc(frontAxleZ, 0.43, 0.525, Math.PI - 0.09, 0.16, true);
      shape.lineTo(2.38, 0.57);
      shape.quadraticCurveTo(2.50, 0.72, 2.46, 0.97);
      shape.quadraticCurveTo(2.34, 1.09, 1.98, 1.15);
      shape.quadraticCurveTo(1.52, 1.20, 1.08, 1.21);
      shape.lineTo(-0.86, 1.24);
      shape.lineTo(-0.88, 0.48);

      const depth = 0.22;
      const geom = new THREE.ExtrudeGeometry(shape, {
        depth: depth,
        bevelEnabled: true,
        bevelThickness: 0.052,
        bevelSize: 0.036,
        bevelSegments: 4,
        curveSegments: 24
      });
      geom.translate(0, 0, -depth / 2);
      geom.rotateY(-Math.PI / 2);

      const pos = geom.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const off = flankOffsetX(y, z, false);
        pos.setX(i, x + (side > 0 ? off : -off));
      }
      geom.computeVertexNormals();

      const mesh = new THREE.Mesh(geom, materials.olive);
      mesh.position.x = side * 0.78;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      chassis.add(mesh);
      return mesh;
    }

    // --- 2Б. Профильные борта грузового кузова с задней колёсной аркой ---
    function createBedFlank(side) {
      const shape = new THREE.Shape();
      shape.moveTo(-2.48, 0.56);
      shape.lineTo(-2.05, 0.50);
      shape.absarc(rearAxleZ, 0.43, 0.525, Math.PI - 0.14, 0.09, true);
      shape.lineTo(-0.92, 0.49);
      shape.lineTo(-0.92, 1.24);
      shape.lineTo(-2.44, 1.25);
      shape.quadraticCurveTo(-2.51, 1.22, -2.51, 1.10);
      shape.lineTo(-2.48, 0.56);

      const depth = 0.22;
      const geom = new THREE.ExtrudeGeometry(shape, {
        depth: depth,
        bevelEnabled: true,
        bevelThickness: 0.052,
        bevelSize: 0.036,
        bevelSegments: 4,
        curveSegments: 24
      });
      geom.translate(0, 0, -depth / 2);
      geom.rotateY(-Math.PI / 2);

      const pos = geom.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const off = flankOffsetX(y, z, true);
        pos.setX(i, x + (side > 0 ? off : -off));
      }
      geom.computeVertexNormals();

      const mesh = new THREE.Mesh(geom, materials.olive);
      mesh.position.x = side * 0.78;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      chassis.add(mesh);
      return mesh;
    }

    // --- 2В. Внутренние подкрылки и накладные расширители арок ---
    function createWheelArchDetails(side, axleZ) {
      // Подкрылок
      const linerGeom = new THREE.CylinderGeometry(0.50, 0.50, 0.42, 22, 1, true, 0, Math.PI);
      const liner = new THREE.Mesh(linerGeom, materials.trimBlack);
      liner.rotation.z = Math.PI / 2;
      liner.rotation.x = Math.PI / 2;
      liner.position.set(side * 0.77, 0.43, axleZ);
      chassis.add(liner);

      // Внутренняя стенка арки (закрывает вид в моторный отсек/кузов за колесом)
      const innerWall = new THREE.Mesh(
        new THREE.CircleGeometry(0.50, 22, 0, Math.PI),
        materials.trimBlack
      );
      innerWall.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      innerWall.position.set(side * 0.58, 0.43, axleZ);
      chassis.add(innerWall);

      // Накладной пластиковый расширитель (глубоко заходит в крыло без щелей)
      const flareShape = new THREE.Shape();
      flareShape.absarc(0, 0, 0.59, -0.04, Math.PI + 0.04, false);
      flareShape.absarc(0, 0, 0.495, Math.PI + 0.04, -0.04, true);
      flareShape.closePath();

      const flareGeom = new THREE.ExtrudeGeometry(flareShape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.020,
        bevelSegments: 3,
        curveSegments: 24
      });
      flareGeom.translate(0, 0, -0.07);
      flareGeom.rotateY(-Math.PI / 2);

      const flare = new THREE.Mesh(flareGeom, materials.trimBlack);
      flare.position.set(side * 0.925, 0.43, axleZ);
      flare.castShadow = true;
      flare.receiveShadow = true;
      chassis.add(flare);

      // Болты расширителя (вплотную к наружной поверхности расширителя)
      for (let i = 0; i <= 7; i++) {
        const ang = 0.16 + (i / 7) * (Math.PI - 0.32);
        const bz = axleZ + Math.cos(ang) * 0.545;
        const by = 0.43 + Math.sin(ang) * 0.545;
        addCylinder(chassis, 0.009, 0.009, 0.024, 6, side * 1.012, by, bz, materials.steelBright, 0, 0, Math.PI / 2);
      }
    }

    [-1, 1].forEach(side => {
      createFrontBodyFlank(side);
      createBedFlank(side);
      createWheelArchDetails(side, frontAxleZ);
      createWheelArchDetails(side, rearAxleZ);

      // Ручки передней и задней дверей (точно по поверхности рельефа борта)
      [0.19, -0.64].forEach(hz => {
        const hx = getFlankOuterX(1.07, hz, false);
        addBox(chassis, 0.045, 0.042, 0.16, side * (hx + 0.008), 1.07, hz, materials.trimBlack);
      });

      // Силовые трубчатые пороги (рок-слайдеры) с 3 кронштейнами прямо к лонжерону рамы!
      addTube(chassis, [
        [side * 0.80, 0.41, 0.94],
        [side * 0.96, 0.41, 0.84],
        [side * 0.96, 0.41, -0.82],
        [side * 0.80, 0.41, -0.92]
      ], 0.034, 20, 8, materials.trimBlack);
      [0.72, 0.0, -0.72].forEach(oz => {
        addStrut(chassis, [side * 0.40, 0.45, oz], [side * 0.95, 0.41, oz], 0.026, 0.026, 8, materials.trimBlack);
      });
      addBox(chassis, 0.16, 0.022, 1.62, side * 0.88, 0.43, 0.01, materials.gunmetal);

      // Брызговики (верхний край Y = 0.52 плотно прикручен к низу крыла и арки!)
      addBox(chassis, 0.28, 0.30, 0.024, side * 0.84, 0.37, frontAxleZ - 0.535, materials.rubber, 0.08);
      addBox(chassis, 0.28, 0.30, 0.024, side * 0.84, 0.37, rearAxleZ - 0.535, materials.rubber, 0.08);
    });

    // --- 2Г. Изогнутый лофтовый капот с центральной выштамповкой ---
    addLoftMesh(chassis, [
      [[0.84, 1.20, 1.04], [0.76, 1.24, 1.06], [0.46, 1.26, 1.07], [0.24, 1.29, 1.07], [0.0, 1.295, 1.07]],
      [[0.85, 1.17, 1.48], [0.76, 1.22, 1.49], [0.44, 1.24, 1.50], [0.22, 1.275, 1.50], [0.0, 1.28, 1.50]],
      [[0.83, 1.12, 1.94], [0.73, 1.17, 1.96], [0.40, 1.195, 1.98], [0.19, 1.225, 1.98], [0.0, 1.23, 1.98]],
      [[0.77, 1.04, 2.34], [0.65, 1.09, 2.38], [0.34, 1.12, 2.41], [0.15, 1.14, 2.42], [0.0, 1.145, 2.42]],
      [[0.70, 0.96, 2.48], [0.56, 1.01, 2.53], [0.28, 1.04, 2.56], [0.12, 1.05, 2.57], [0.0, 1.055, 2.57]]
    ], materials.olive, { uvScale: 0.5 });

    // Заглушка-жабо между капотом и лобовым стеклом + дворники на поводках
    addLoftMesh(chassis, [
      [[0.83, 1.21, 0.95], [0.50, 1.25, 0.97], [0.0, 1.26, 0.98]],
      [[0.84, 1.20, 1.08], [0.50, 1.25, 1.10], [0.0, 1.26, 1.11]]
    ], materials.trimBlack);
    // Дворники: ось на жабо -> поводок -> щётка, прижатая к лобовому стеклу
    [
      { pivot: [-0.46, 1.24, 1.03], mid: [-0.26, 1.32, 1.01], tip: [0.04, 1.33, 1.02] },
      { pivot: [0.04, 1.26, 1.05], mid: [0.28, 1.33, 1.00], tip: [0.56, 1.33, 0.96] }
    ].forEach(w => {
      addCylinder(chassis, 0.018, 0.022, 0.04, 8, w.pivot[0], w.pivot[1], w.pivot[2], materials.trimBlack);
      addStrut(chassis, [w.pivot[0], w.pivot[1] + 0.015, w.pivot[2]], w.mid, 0.008, 0.008, 6, materials.trimBlack);
      addStrut(chassis, w.mid, w.tip, 0.010, 0.010, 6, materials.rubber);
    });

    // --- 2Д. Кабина (Double Cab) с плавным завалом стоек и выпуклой крышей ---
    // Выпуклая крыша
    addLoftMesh(chassis, [
      [[0.71, 1.79, -0.78], [0.58, 1.845, -0.78], [0.28, 1.87, -0.78], [0.0, 1.878, -0.78]],
      [[0.72, 1.80, -0.20], [0.59, 1.855, -0.20], [0.28, 1.882, -0.20], [0.0, 1.89, -0.20]],
      [[0.71, 1.78, 0.36], [0.57, 1.835, 0.38], [0.26, 1.86, 0.40], [0.0, 1.868, 0.41]],
      [[0.68, 1.74, 0.50], [0.53, 1.79, 0.53], [0.24, 1.815, 0.55], [0.0, 1.822, 0.56]]
    ], materials.olive, { uvScale: 0.55 });

    // Задняя верхняя стенка кабины (двусторонняя/сплошная)
    const rearWallMat = materials.oliveDark.clone();
    rearWallMat.side = THREE.DoubleSide;
    addLoftMesh(chassis, [
      [[0.85, 1.22, -0.88], [0.66, 1.24, -0.89], [0.0, 1.24, -0.89]],
      [[0.72, 1.80, -0.78], [0.56, 1.84, -0.79], [0.0, 1.87, -0.79]]
    ], rearWallMat);

    // Изогнутое лобовое стекло
    addLoftMesh(chassis, [
      [[0.66, 1.75, 0.50], [0.36, 1.80, 0.54], [0.0, 1.815, 0.56]],
      [[0.78, 1.24, 1.01], [0.42, 1.27, 1.09], [0.0, 1.28, 1.11]]
    ], materials.glass, { uvScale: 0.7 });

    // Заднее стекло кабины (плотно встроено в заднюю стенку)
    addBox(chassis, 1.24, 0.46, 0.04, 0, 1.54, -0.84, materials.trimBlack, -0.17);
    addBox(chassis, 1.16, 0.40, 0.048, 0, 1.54, -0.84, materials.glass, -0.17);

    // Стойки кабины, боковые стёкла и зеркала
    [-1, 1].forEach(side => {
      // A-стойка
      addTube(chassis, [
        [side * 0.81, 1.21, 0.99],
        [side * 0.75, 1.50, 0.73],
        [side * 0.69, 1.76, 0.48]
      ], 0.048, 10, 8, materials.olive);

      // Верхняя продольная дуга крыши
      addTube(chassis, [
        [side * 0.69, 1.76, 0.48],
        [side * 0.71, 1.80, -0.15],
        [side * 0.71, 1.79, -0.77]
      ], 0.046, 12, 8, materials.olive);

      // B-стойка
      addTube(chassis, [
        [side * 0.84, 1.22, 0.05],
        [side * 0.77, 1.52, 0.04],
        [side * 0.71, 1.79, 0.02]
      ], 0.036, 8, 6, materials.trimBlack);

      // C-стойка (задняя наклонная)
      const cPillarShape = new THREE.Shape();
      cPillarShape.moveTo(-0.88, 1.21);
      cPillarShape.lineTo(-0.62, 1.22);
      cPillarShape.lineTo(-0.56, 1.79);
      cPillarShape.lineTo(-0.79, 1.80);
      cPillarShape.closePath();
      const cGeom = new THREE.ExtrudeGeometry(cPillarShape, {
        depth: 0.07,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 2
      });
      cGeom.translate(0, 0, -0.035);
      cGeom.rotateY(-Math.PI / 2);
      const cp = cGeom.attributes.position;
      for (let i = 0; i < cp.count; i++) {
        const y = cp.getY(i);
        const t = THREE.MathUtils.clamp((y - 1.21) / 0.59, 0, 1);
        cp.setX(i, cp.getX(i) + side * (0.84 - t * 0.13));
      }
      cGeom.computeVertexNormals();
      const cMesh = new THREE.Mesh(cGeom, materials.olive);
      cMesh.castShadow = true;
      cMesh.receiveShadow = true;
      chassis.add(cMesh);

      // Боковые стёкла
      const winShape = new THREE.Shape();
      winShape.moveTo(-0.62, 1.24);
      winShape.lineTo(0.95, 1.22);
      winShape.lineTo(0.47, 1.76);
      winShape.lineTo(-0.56, 1.77);
      winShape.closePath();
      const wGeom = new THREE.ShapeGeometry(winShape);
      wGeom.rotateY(-Math.PI / 2);
      const wp = wGeom.attributes.position;
      for (let i = 0; i < wp.count; i++) {
        const y = wp.getY(i);
        const t = THREE.MathUtils.clamp((y - 1.22) / 0.55, 0, 1);
        wp.setX(i, side * (0.82 - t * 0.12));
      }
      wGeom.computeVertexNormals();
      chassis.add(new THREE.Mesh(wGeom, materials.glass));

      // Наружные зеркала: треугольный уголок на двери -> ножка -> корпус зеркала (без зазоров)
      addBox(chassis, 0.06, 0.12, 0.12, side * 0.82, 1.27, 0.78, materials.trimBlack);
      addStrut(chassis, [side * 0.83, 1.27, 0.77], [side * 1.00, 1.32, 0.72], 0.022, 0.026, 8, materials.trimBlack);
      const mirrorCap = new THREE.Mesh(new THREE.SphereGeometry(0.092, 14, 10), materials.oliveDark);
      mirrorCap.scale.set(1.12, 0.82, 0.65);
      mirrorCap.position.set(side * 1.03, 1.33, 0.72);
      mirrorCap.castShadow = true;
      chassis.add(mirrorCap);
      addBox(chassis, 0.15, 0.105, 0.014, side * 1.03, 1.33, 0.668, materials.mirrorGlass);
      addBox(chassis, 0.11, 0.016, 0.016, side * 1.04, 1.33, 0.778, materials.amber);
    });

    // ==================== 2Е. ИНТЕРЬЕР САЛОНА (РУЛЬ НА КОЛОНКЕ, КОНСОЛЬ, СИДЕНЬЯ НА ПОЛУ) ====================
    // Пол салона, центральный тоннель и консоль, уходящая в торпедо
    addBox(chassis, 1.48, 0.04, 1.80, 0, 0.84, 0.06, materials.interior);
    addBox(chassis, 0.28, 0.16, 1.72, 0, 0.92, 0.06, materials.interior);      // центральный тоннель
    addBox(chassis, 0.30, 0.30, 0.56, 0, 1.02, 0.48, materials.trimBlack);     // передняя часть консоли к торпедо
    addBox(chassis, 0.28, 0.24, 0.50, 0, 1.04, -0.02, materials.interior);     // подлокотник между сиденьями
    // Рычаг КПП и ручник (закреплены в консоли)
    addCylinder(chassis, 0.032, 0.055, 0.06, 10, 0.02, 1.18, 0.42, materials.trimBlack);
    addStrut(chassis, [0.02, 1.18, 0.42], [0.02, 1.30, 0.39], 0.009, 0.011, 8, materials.steelBright);
    const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), materials.trimBlack);
    shiftKnob.position.set(0.02, 1.31, 0.388);
    chassis.add(shiftKnob);
    addStrut(chassis, [-0.08, 1.15, 0.22], [-0.08, 1.23, 0.36], 0.012, 0.014, 8, materials.trimBlack);

    // Торпедо (во всю ширину салона, плотно примыкает к моторному щиту и стойкам)
    addBox(chassis, 1.56, 0.24, 0.44, 0, 1.18, 0.78, materials.interior);
    addBox(chassis, 1.54, 0.18, 0.32, 0, 1.00, 0.84, materials.trimBlack);     // нижняя панель под торпедо
    // Козырёк приборной панели и шкалы приборов (перед водителем, +X)
    addBox(chassis, 0.42, 0.14, 0.26, 0.36, 1.30, 0.74, materials.trimBlack);
    addBox(chassis, 0.34, 0.10, 0.02, 0.36, 1.29, 0.61, materials.gauges);
    // Центральный тактический дисплей на торпедо
    addBox(chassis, 0.26, 0.16, 0.03, 0, 1.25, 0.58, materials.trimBlack, -0.18);
    addBox(chassis, 0.23, 0.13, 0.01, 0, 1.25, 0.565, materials.gauges, -0.18);
    // Салонное зеркало заднего вида (на ножке от верхней кромки лобового)
    addStrut(chassis, [0, 1.81, 0.56], [0, 1.71, 0.58], 0.008, 0.008, 6, materials.trimBlack);
    addBox(chassis, 0.20, 0.055, 0.025, 0, 1.70, 0.58, materials.trimBlack);

    // РУЛЕВАЯ КОЛОНКА И РУЛЬ (единый узел: кожух уходит глубоко в торпедо + вал + ступица + 3 спицы + обод!)
    const steeringColumnGroup = new THREE.Group();
    steeringColumnGroup.position.set(0.36, 1.24, 0.55);
    // +X наклон: локальный +Z уходит вперёд и вниз внутрь торпедо (0.36, 1.15, 0.79)
    steeringColumnGroup.rotation.x = 0.36;
    chassis.add(steeringColumnGroup);

    // Кожух рулевой колонки (входит в торпедо на 22 см — висит НЕ в воздухе!)
    addCylinder(steeringColumnGroup, 0.052, 0.058, 0.28, 12, 0, 0, 0.14, materials.trimBlack, Math.PI / 2);
    // Подрулевые переключатели на кожухе
    addStrut(steeringColumnGroup, [0.04, 0.01, 0.02], [0.13, 0.02, 0.00], 0.007, 0.009, 6, materials.trimBlack);
    addStrut(steeringColumnGroup, [-0.04, 0.01, 0.02], [-0.13, 0.02, 0.00], 0.007, 0.009, 6, materials.trimBlack);
    // Металлический вал от кожуха к ступице руля
    addCylinder(steeringColumnGroup, 0.024, 0.028, 0.12, 10, 0, 0, -0.04, materials.steel, Math.PI / 2);

    // Вращающееся рулевое колесо (крутится синхронно с передними колёсами!)
    const steeringWheelGroup = new THREE.Group();
    steeringWheelGroup.position.set(0, 0, -0.09);
    steeringColumnGroup.add(steeringWheelGroup);

    // Центральная ступица / подушка безопасности
    addCylinder(steeringWheelGroup, 0.056, 0.052, 0.048, 16, 0, 0, 0, materials.trimBlack, Math.PI / 2);
    addCylinder(steeringWheelGroup, 0.036, 0.036, 0.012, 12, 0, 0, -0.024, materials.gunmetal, Math.PI / 2);
    // Обод руля
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.019, 10, 24), materials.trimBlack);
    wheelRim.castShadow = true;
    steeringWheelGroup.add(wheelRim);
    // 3 прочные спицы, соединяющие ступицу с ободом
    [-Math.PI * 0.12, Math.PI + Math.PI * 0.12, -Math.PI * 0.5].forEach(ang => {
      addStrut(
        steeringWheelGroup,
        [Math.cos(ang) * 0.042, Math.sin(ang) * 0.042, 0.005],
        [Math.cos(ang) * 0.162, Math.sin(ang) * 0.162, 0.0],
        0.013, 0.016, 8, materials.gunmetal
      );
    });

    // Передние сиденья (на металлических салазках прямо на полу, с двумя штырями подголовников)
    [-0.39, 0.39].forEach(sx => {
      // Салазки / тумба к полу (y = 0.84..0.94)
      addBox(chassis, 0.36, 0.09, 0.42, sx, 0.89, 0.14, materials.trimBlack);
      // Подушка сиденья
      addBox(chassis, 0.46, 0.14, 0.48, sx, 0.99, 0.16, materials.seatFabric);
      // Спинка (плотно примыкает к подушке)
      addBox(chassis, 0.44, 0.56, 0.13, sx, 1.28, -0.05, materials.seatFabric, -0.20);
      // 2 хромированных штыря подголовника (соединяют спинку и подголовник!)
      [-0.06, 0.06].forEach(rx => {
        addStrut(chassis, [sx + rx, 1.50, -0.095], [sx + rx, 1.62, -0.115], 0.008, 0.008, 6, materials.steelBright);
      });
      // Подголовник
      addBox(chassis, 0.23, 0.17, 0.10, sx, 1.64, -0.115, materials.seatFabric, -0.12);
    });

    // Задний диван (на сплошном основании на полу + 2 подголовника на штырях)
    addBox(chassis, 1.34, 0.14, 0.42, 0, 0.91, -0.50, materials.trimBlack);
    addBox(chassis, 1.36, 0.15, 0.46, 0, 1.02, -0.49, materials.seatFabric);
    addBox(chassis, 1.36, 0.52, 0.13, 0, 1.31, -0.73, materials.seatFabric, -0.16);
    [-0.42, 0.42].forEach(hx => {
      [-0.055, 0.055].forEach(rx => {
        addStrut(chassis, [hx + rx, 1.52, -0.77], [hx + rx, 1.63, -0.785], 0.007, 0.007, 6, materials.steelBright);
      });
      addBox(chassis, 0.22, 0.15, 0.09, hx, 1.64, -0.785, materials.seatFabric, -0.10);
    });

    // ==================== 3. СПЛОШНАЯ ПЕРЕДНЯЯ МАСКА, РЕШЁТКА, ФАРЫ, БАМПЕР, КЕНГУРЯТНИК ====================
    // Сплошная передняя панель носа (закрывает всё пространство между капотом, крыльями и бампером)
    addBox(chassis, 1.44, 0.42, 0.24, 0, 0.85, 2.38, materials.trimBlack);
    // Слегка скруглённая накладка радиаторной решётки (закрытая подложка + рамка + рёбра)
    addBox(chassis, 1.08, 0.36, 0.08, 0, 0.86, 2.50, materials.trimBlack);
    addBox(chassis, 1.12, 0.045, 0.10, 0, 1.03, 2.51, materials.oliveDark); // верхняя планка рамки
    addBox(chassis, 1.06, 0.04, 0.10, 0, 0.68, 2.51, materials.oliveDark);  // нижняя планка рамки
    [-0.54, 0.54].forEach(gx => {
      addBox(chassis, 0.055, 0.38, 0.10, gx, 0.86, 2.50, materials.oliveDark, 0, 0, gx > 0 ? 0.08 : -0.08);
    });
    [0.75, 0.85, 0.95].forEach(gy => {
      addBox(chassis, 1.04, 0.032, 0.06, 0, gy, 2.53, materials.gunmetal);
    });
    // Вертикальные перемычки решётки + эмблема
    [-0.32, 0, 0.32].forEach(gx => {
      addBox(chassis, 0.026, 0.34, 0.04, gx, 0.85, 2.52, materials.trimBlack);
    });
    addBox(chassis, 0.22, 0.075, 0.05, 0, 0.86, 2.55, materials.oliveDark);

    // Скошенные фары (глубоко утоплены в переднюю маску и крылья — ничего не торчит в пустоте)
    const headlightLenses = [];
    const drlStrips = [];
    const fogLenses = [];
    [-1, 1].forEach(side => {
      const hl = new THREE.Group();
      hl.position.set(side * 0.67, 0.93, 2.40);
      hl.rotation.y = side * -0.30;
      addBox(hl, 0.34, 0.19, 0.24, 0, 0, -0.05, materials.trimBlack);
      headlightLenses.push(
        addCylinder(hl, 0.052, 0.052, 0.04, 14, side * -0.06, -0.01, 0.055, materials.lamp, Math.PI / 2),
        addCylinder(hl, 0.046, 0.046, 0.04, 14, side * 0.05, 0.0, 0.05, materials.lamp, Math.PI / 2)
      );
      addBox(hl, 0.06, 0.09, 0.03, side * 0.13, 0.01, 0.045, materials.amber);
      drlStrips.push(
        addBox(hl, 0.30, 0.022, 0.03, 0, 0.072, 0.06, materials.drl)
      );
      addBox(hl, 0.35, 0.195, 0.02, 0, 0, 0.072, materials.glass);
      chassis.add(hl);
    });

    // СПЛОШНОЙ ЗАМКНУТЫЙ СИЛОВОЙ БАМПЕР (без пустот — объёмный клин + скошенные крылья)
    const bumperCenterShape = new THREE.Shape();
    bumperCenterShape.moveTo(2.36, 0.46);
    bumperCenterShape.lineTo(2.60, 0.46);
    bumperCenterShape.lineTo(2.70, 0.56);
    bumperCenterShape.lineTo(2.66, 0.67);
    bumperCenterShape.lineTo(2.36, 0.67);
    bumperCenterShape.closePath();
    const bumperCenterGeom = new THREE.ExtrudeGeometry(bumperCenterShape, {
      depth: 1.06,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.018,
      bevelSegments: 2
    });
    bumperCenterGeom.translate(0, 0, -0.53);
    bumperCenterGeom.rotateY(-Math.PI / 2);
    const bumperCenter = new THREE.Mesh(bumperCenterGeom, materials.trimBlack);
    bumperCenter.castShadow = true;
    bumperCenter.receiveShadow = true;
    chassis.add(bumperCenter);

    // Скошенные боковые крылья силового бампера (соединяются с центром и уходят к аркам)
    [-1, 1].forEach(side => {
      const wing = addBox(chassis, 0.52, 0.21, 0.26, side * 0.72, 0.57, 2.44, materials.trimBlack, 0, side * -0.44);
      wing.castShadow = true;
      // ПТФ, встроенная в скошенное крыло бампера
      fogLenses.push(
        addCylinder(chassis, 0.046, 0.046, 0.06, 12, side * 0.68, 0.57, 2.56, materials.lamp, Math.PI / 2, side * -0.44)
      );
    });

    // Лебёдка в центре бампера + клюз + проушины на сварных ушах
    addBox(chassis, 0.44, 0.14, 0.18, 0, 0.57, 2.61, materials.gunmetal);
    addCylinder(chassis, 0.048, 0.048, 0.28, 12, 0, 0.57, 2.63, materials.steelBright, 0, 0, Math.PI / 2);
    addBox(chassis, 0.26, 0.065, 0.04, 0, 0.57, 2.70, materials.steel);
    [-0.36, 0.36].forEach(sx => {
      // Сварное ухо, уходящее глубоко внутрь бампера
      addBox(chassis, 0.036, 0.08, 0.14, sx, 0.55, 2.67, materials.gunmetal);
      // Красная шакла, продетая через ухо
      const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.015, 8, 14), materials.towRed);
      shackle.position.set(sx, 0.51, 2.72);
      shackle.rotation.y = Math.PI / 2;
      chassis.add(shackle);
    });

    // Кенгурятник (все ноги утоплены внутрь верхнего листа силового бампера!)
    addTube(chassis, [
      [-0.44, 0.61, 2.61],
      [-0.43, 1.03, 2.62],
      [-0.33, 1.11, 2.59],
      [0.33, 1.11, 2.59],
      [0.43, 1.03, 2.62],
      [0.44, 0.61, 2.61]
    ], 0.027, 26, 8, materials.trimBlack);
    addStrut(chassis, [-0.43, 0.84, 2.62], [0.43, 0.84, 2.62], 0.020, 0.020, 8, materials.trimBlack);
    [-1, 1].forEach(side => {
      addTube(chassis, [
        [side * 0.43, 1.00, 2.60],
        [side * 0.77, 1.00, 2.52],
        [side * 0.89, 0.88, 2.38],
        [side * 0.85, 0.60, 2.38]
      ], 0.019, 16, 8, materials.trimBlack);
    });

    // Шноркель по правой стойке (-X): фланец в крыле + труба + 2 хомута к A-стойке + воздухозаборник
    addCylinder(chassis, 0.062, 0.062, 0.04, 12, -0.92, 1.04, 1.48, materials.trimBlack, 0, 0, Math.PI / 2);
    addTube(chassis, [
      [-0.90, 1.04, 1.48],
      [-0.95, 1.12, 1.14],
      [-0.86, 1.28, 0.96],
      [-0.76, 1.72, 0.54],
      [-0.74, 1.88, 0.47]
    ], 0.042, 24, 8, materials.trimBlack);
    // Крепёжные хомуты к A-стойке
    addStrut(chassis, [-0.76, 1.48, 0.74], [-0.81, 1.48, 0.76], 0.014, 0.014, 6, materials.steel);
    addStrut(chassis, [-0.71, 1.70, 0.54], [-0.76, 1.70, 0.54], 0.014, 0.014, 6, materials.steel);
    // Насадка шноркеля (плотно насажена на верх трубы)
    addBox(chassis, 0.11, 0.11, 0.16, -0.74, 1.91, 0.51, materials.trimBlack);
    addBox(chassis, 0.09, 0.08, 0.02, -0.74, 1.91, 0.59, materials.gunmetal);

    // ==================== 4. ГРУЗОВОЙ КУЗОВ, БАГАЖНИК, ДУГА, МОНТАЖНАЯ ПЛИТА ====================
    // Пол кузова с продольными рёбрами жёсткости
    addBox(chassis, 1.48, 0.06, 1.56, 0, 0.79, -1.70, materials.trimBlack);
    for (let rx = -0.58; rx <= 0.58; rx += 0.145) {
      addBox(chassis, 0.04, 0.018, 1.46, rx, 0.825, -1.70, materials.gunmetal);
    }
    // Сплошная передняя стенка кузова и внутренние обшивки бортов + кожухи арок
    addBox(chassis, 1.54, 0.48, 0.07, 0, 1.02, -0.94, materials.oliveDark);
    [-1, 1].forEach(side => {
      addBox(chassis, 0.05, 0.46, 1.54, side * 0.72, 1.02, -1.70, materials.trimBlack);
      addBox(chassis, 0.24, 0.24, 0.72, side * 0.62, 0.90, rearAxleZ, materials.trimBlack);
      addBox(chassis, 0.13, 0.036, 1.58, side * 0.82, 1.255, -1.70, materials.trimBlack);
    });

    // Задний откидной борт + угловые стойки + фонари
    addBox(chassis, 1.56, 0.54, 0.09, 0, 0.99, -2.49, materials.olive);
    addBox(chassis, 1.22, 0.24, 0.03, 0, 1.02, -2.535, materials.oliveDark);
    addBox(chassis, 0.20, 0.065, 0.04, 0, 1.18, -2.54, materials.trimBlack);
    const tailLightLenses = [];
    [-1, 1].forEach(side => {
      addBox(chassis, 0.15, 0.52, 0.14, side * 0.82, 0.98, -2.45, materials.oliveDark);
      addBox(chassis, 0.11, 0.34, 0.08, side * 0.83, 1.04, -2.50, materials.trimBlack);
      tailLightLenses.push(
        addBox(chassis, 0.09, 0.20, 0.03, side * 0.84, 1.09, -2.535, materials.tailLight)
      );
      addBox(chassis, 0.09, 0.08, 0.03, side * 0.84, 0.94, -2.535, materials.amber);
    });

    // Задний силовой бампер (прикручен к раме) + фаркоп на ножке
    addBox(chassis, 1.80, 0.18, 0.24, 0, 0.56, -2.56, materials.trimBlack);
    addBox(chassis, 0.86, 0.032, 0.18, 0, 0.655, -2.58, materials.steel);
    [-0.40, 0.40].forEach(bx => {
      addBox(chassis, 0.10, 0.14, 0.16, bx, 0.51, -2.48, materials.trimBlack);
    });
    addBox(chassis, 0.12, 0.09, 0.16, 0, 0.48, -2.65, materials.gunmetal);
    addStrut(chassis, [0, 0.48, -2.72], [0, 0.53, -2.75], 0.016, 0.020, 8, materials.steel);
    const hitchBall = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), materials.steelBright);
    hitchBall.position.set(0, 0.55, -2.75);
    chassis.add(hitchBall);

    // Дуга безопасности за кабиной (прямые сварные сегменты + фланцы прямо на бортах кузова!)
    [-1, 1].forEach(side => {
      // Опорные фланцы на верхних полках бортов (Y = 1.27)
      addBox(chassis, 0.11, 0.024, 0.66, side * 0.81, 1.275, -1.28, materials.gunmetal);
      // Нижняя продольная труба по борту
      addStrut(chassis, [side * 0.81, 1.30, -1.56], [side * 0.81, 1.30, -1.00], 0.032, 0.032, 10, materials.trimBlack);
      // Вертикальная стойка дуги
      addStrut(chassis, [side * 0.81, 1.28, -1.01], [side * 0.72, 1.90, -0.96], 0.034, 0.034, 10, materials.trimBlack);
      // Угловой шарнир/колено
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), materials.trimBlack);
      knee.position.set(side * 0.72, 1.90, -0.96);
      chassis.add(knee);
      // Диагональный укос назад к борту
      addStrut(chassis, [side * 0.73, 1.83, -0.97], [side * 0.81, 1.29, -1.52], 0.028, 0.028, 10, materials.trimBlack);
    });
    // Горизонтальная верхняя перекладина дуги (ровная на Y = 1.90, Z = -0.96)
    addStrut(chassis, [-0.72, 1.90, -0.96], [0.72, 1.90, -0.96], 0.034, 0.034, 10, materials.trimBlack);

    // Две гибкие радиоантенны (приварены через кронштейны ТОЧНО на верхнюю перекладину дуги!)
    [-0.58, 0.58].forEach((ax, idx) => {
      addBox(chassis, 0.06, 0.04, 0.07, ax, 1.92, -0.96, materials.gunmetal);
      addCylinder(chassis, 0.020, 0.026, 0.09, 8, ax, 1.97, -0.96, materials.gunmetal);
      addTube(chassis, [
        [ax, 2.00, -0.96],
        [ax + (idx ? 0.03 : -0.03), 2.52, -1.04],
        [ax + (idx ? 0.08 : -0.08), 3.12, -1.22]
      ], 0.007, 14, 5, materials.steel);
    });

    // Экспедиционный багажник на крыше (6 ножек уходят в жёлоб крыши без зазора + кронштейны LED-балки!)
    const rackY = 1.94;
    [-0.58, 0.58].forEach(rx => {
      // 3 прочные опоры на сторону (от y = 1.80 внутри крыши до y = 1.94)
      [0.24, -0.22, -0.68].forEach(rz => {
        addBox(chassis, 0.045, 0.14, 0.07, rx, 1.87, rz, materials.trimBlack);
      });
      // Продольные трубы багажника
      addStrut(chassis, [rx, rackY, 0.32], [rx, rackY, -0.74], 0.019, 0.019, 8, materials.trimBlack);
    });
    // Передняя, задняя и промежуточные поперечины
    [0.32, 0.06, -0.22, -0.48, -0.74].forEach(rz => {
      addStrut(chassis, [-0.58, rackY, rz], [0.58, rackY, rz], 0.018, 0.018, 8, materials.gunmetal);
    });
    // LED-балка на крыше с двумя стальными кронштейнами прямо к передним углам багажника!
    addBox(chassis, 0.94, 0.062, 0.078, 0, 1.965, 0.37, materials.trimBlack);
    const roofBarLens = addBox(chassis, 0.88, 0.040, 0.02, 0, 1.965, 0.412, materials.drl);
    [-0.49, 0.49].forEach(bx => {
      addStrut(chassis, [bx, rackY, 0.32], [bx, 1.965, 0.37], 0.014, 0.014, 6, materials.steel);
    });

    // Универсальная низкопрофильная монтажная плита в центре кузова под ваш пулемёт / турель
    const turretBase = new THREE.Group();
    turretBase.name = 'pickup_turret_base';
    turretBase.position.set(0, 0.82, -1.68);
    chassis.add(turretBase);

    // Приболченная стальная опорная плита (лежит ровно на полу кузова)
    addCylinder(turretBase, 0.35, 0.38, 0.026, 24, 0, 0.013, 0, materials.gunmetal);
    const mountRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.014, 8, 24), materials.steel);
    mountRing.rotation.x = Math.PI / 2;
    mountRing.position.y = 0.028;
    turretBase.add(mountRing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addCylinder(turretBase, 0.013, 0.013, 0.024, 6, Math.cos(a) * 0.31, 0.026, Math.sin(a) * 0.31, materials.steelBright);
    }

    // Чистая точка крепления для вашей собственной турели: pickup.turretMount.add(myTurret)
    const turretMount = new THREE.Group();
    turretMount.name = 'pickup_turret_mount';
    turretMount.position.set(0, 0.028, 0);
    turretBase.add(turretMount);

    // ==================== 5. ДЕТАЛИЗИРОВАННЫЕ ВНЕДОРОЖНЫЕ КОЛЁСА ====================
    function createOffroadWheelGeometry() {
      const profile = [
        new THREE.Vector2(0.225, -0.132),
        new THREE.Vector2(0.260, -0.145),
        new THREE.Vector2(0.325, -0.150),
        new THREE.Vector2(0.378, -0.140),
        new THREE.Vector2(0.398, -0.112),
        new THREE.Vector2(0.405, -0.055),
        new THREE.Vector2(0.405, 0.055),
        new THREE.Vector2(0.398, 0.112),
        new THREE.Vector2(0.378, 0.140),
        new THREE.Vector2(0.325, 0.150),
        new THREE.Vector2(0.260, 0.145),
        new THREE.Vector2(0.225, 0.132)
      ];
      const tireGeom = new THREE.LatheGeometry(profile, 32);
      tireGeom.rotateZ(Math.PI / 2);

      const lugGeoms = [];
      const lugCount = 24;
      for (let i = 0; i < lugCount; i++) {
        const ang = (i / lugCount) * Math.PI * 2;
        const stagger = (i % 2 === 0 ? 1 : -1);
        [-1, 1].forEach(s => {
          const lug = new THREE.BoxGeometry(0.088, 0.024, 0.056);
          lug.rotateY(s * 0.26);
          lug.translate(s * 0.082, 0.403, 0);
          lug.rotateX(ang + (s > 0 ? 0 : 0.12));
          lugGeoms.push(lug);
        });
        const centerLug = new THREE.BoxGeometry(0.068, 0.022, 0.048);
        centerLug.rotateY(stagger * 0.35);
        centerLug.translate(stagger * 0.014, 0.404, 0);
        centerLug.rotateX(ang + 0.06);
        lugGeoms.push(centerLug);
      }
      const treadsGeom = mergeSimpleGeometries(lugGeoms);
      return { tireGeom, treadsGeom };
    }

    const sharedWheelGeoms = createOffroadWheelGeometry();

    function createWheelAssembly(side, isFront) {
      const hubGroup = new THREE.Group();
      const steerPivot = new THREE.Group();
      hubGroup.add(steerPivot);

      // Неподвижный тормозной суппорт + кожух ступицы
      addBox(steerPivot, 0.06, 0.12, 0.085, side * -0.058, 0.02, isFront ? -0.11 : 0.11, materials.caliper);
      addCylinder(steerPivot, 0.085, 0.095, 0.08, 12, side * -0.09, 0, 0, materials.gunmetal, 0, 0, Math.PI / 2);

      const spinGroup = new THREE.Group();
      steerPivot.add(spinGroup);

      const tire = new THREE.Mesh(sharedWheelGeoms.tireGeom, materials.rubber);
      tire.castShadow = true;
      tire.receiveShadow = true;
      spinGroup.add(tire);

      const treads = new THREE.Mesh(sharedWheelGeoms.treadsGeom, materials.rubber);
      treads.castShadow = true;
      treads.receiveShadow = true;
      spinGroup.add(treads);

      // Диск + бэдлок + тормозной диск + спицы + гайки
      addCylinder(spinGroup, 0.232, 0.232, 0.22, 24, 0, 0, 0, materials.rim, 0, 0, Math.PI / 2);
      const beadlock = new THREE.Mesh(new THREE.TorusGeometry(0.224, 0.017, 8, 26), materials.oliveDark);
      beadlock.position.x = side * 0.106;
      beadlock.rotation.y = Math.PI / 2;
      spinGroup.add(beadlock);

      addCylinder(spinGroup, 0.165, 0.165, 0.024, 20, side * -0.058, 0, 0, materials.steelBright, 0, 0, Math.PI / 2);

      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const spoke = addBox(
          spinGroup, 0.034, 0.048, 0.16,
          side * 0.072, Math.sin(ang) * 0.125, Math.cos(ang) * 0.125,
          materials.rim, -ang
        );
        spoke.castShadow = false;
      }
      addCylinder(spinGroup, 0.068, 0.078, 0.07, 14, side * 0.088, 0, 0, materials.gunmetal, 0, 0, Math.PI / 2);
      addCylinder(spinGroup, 0.042, 0.045, 0.082, 10, side * 0.10, 0, 0, materials.oliveDark, 0, 0, Math.PI / 2);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
        addCylinder(
          spinGroup, 0.010, 0.010, 0.026, 6,
          side * 0.105, Math.sin(ang) * 0.055, Math.cos(ang) * 0.055,
          materials.steelBright, 0, 0, Math.PI / 2
        );
      }

      return { hubGroup, steerPivot, spinGroup };
    }

    const wheelConfigs = [
      { side: -1, z: frontAxleZ, isFront: true },
      { side: 1, z: frontAxleZ, isFront: true },
      { side: -1, z: rearAxleZ, isFront: false },
      { side: 1, z: rearAxleZ, isFront: false }
    ];

    const wheels = [];
    const frontSteerPivots = [];
    wheelConfigs.forEach(cfg => {
      const w = createWheelAssembly(cfg.side, cfg.isFront);
      w.hubGroup.position.set(cfg.side * wheelTrackX, wheelRadius, cfg.z);
      chassis.add(w.hubGroup);
      const entry = {
        hub: w.hubGroup,
        steerPivot: w.steerPivot,
        spinGroup: w.spinGroup,
        localX: cfg.side * wheelTrackX,
        localZ: cfg.z,
        restY: wheelRadius,
        radius: wheelRadius,
        isFront: cfg.isFront
      };
      wheels.push(entry);
      if (cfg.isFront) frontSteerPivots.push(w.steerPivot);
    });

    // ==================== 6. УПРАВЛЕНИЕ, СВЕТ, ПОДВЕСКА И КОЛЛИЗИЯ ====================
    function setLightsEnabled(enabled) {
      const on = !!enabled;
      materials.lamp.emissiveIntensity = on ? 0.85 : 0.0;
      materials.drl.emissiveIntensity = on ? 1.05 : 0.0;
      materials.tailLight.emissiveIntensity = on ? 0.65 : 0.05;
      roofBarLens.material = on ? materials.drl : materials.glass;
      headlightLenses.forEach(m => { m.material = on ? materials.lamp : materials.glass; });
      fogLenses.forEach(m => { m.material = on ? materials.lamp : materials.glass; });
      drlStrips.forEach(m => { m.material = on ? materials.drl : materials.glass; });
      tailLightLenses.forEach(m => { m.material = on ? materials.tailLight : materials.caliper; });
    }
    setLightsEnabled(true);

    function advanceWheels(distance) {
      wheels.forEach(w => {
        w.spinGroup.rotation.x += distance / (w.radius * root.scale.x);
      });
    }

    function setSteerAngle(radians) {
      const clamped = THREE.MathUtils.clamp(radians || 0, -0.58, 0.58);
      frontSteerPivots.forEach(p => { p.rotation.y = clamped; });
      // Синхронный поворот руля в салоне!
      steeringWheelGroup.rotation.z = -clamped * 2.4;
    }

    function updateSuspension(getSurfaceHeight, delta) {
      root.rotation.order = 'YXZ';
      const yawCos = Math.cos(root.rotation.y);
      const yawSin = Math.sin(root.rotation.y);
      const scaleX = root.scale.x || 1;
      const scaleZ = root.scale.z || 1;
      const heights = [];
      let avg = 0;

      wheels.forEach(w => {
        const wx = root.position.x + yawCos * w.localX * scaleX + yawSin * w.localZ * scaleZ;
        const wz = root.position.z - yawSin * w.localX * scaleX + yawCos * w.localZ * scaleZ;
        const gy = getSurfaceHeight(wx, wz);
        heights.push(gy);
        avg += gy;
      });
      avg /= wheels.length;

      const frontAvg = (heights[0] + heights[1]) * 0.5;
      const rearAvg = (heights[2] + heights[3]) * 0.5;
      const leftAvg = (heights[0] + heights[2]) * 0.5;
      const rightAvg = (heights[1] + heights[3]) * 0.5;

      const targetPitch = -Math.atan2(
        frontAvg - rearAvg,
        (frontAxleZ - rearAxleZ) * scaleZ
      );
      const targetRoll = Math.atan2(rightAvg - leftAvg, wheelTrackX * 2 * scaleX);

      const alphaPos = 1 - Math.exp(-11 * delta);
      const alphaRot = 1 - Math.exp(-8 * delta);
      root.position.y += (avg - root.position.y) * alphaPos;
      root.rotation.x += (THREE.MathUtils.clamp(targetPitch, -0.25, 0.25) - root.rotation.x) * alphaRot;
      root.rotation.z += (THREE.MathUtils.clamp(targetRoll, -0.22, 0.22) - root.rotation.z) * alphaRot;

      wheels.forEach((w, idx) => {
        const offset = THREE.MathUtils.clamp(heights[idx] - avg, -0.14, 0.14);
        w.hub.position.y = w.restY + offset;
      });
    }

    const colMin = new THREE.Vector3(-1.02, 0, -2.68);
    const colMax = new THREE.Vector3(1.02, 1.98, 2.72);
    const localP = new THREE.Vector3();
    const closestP = new THREE.Vector3();
    const deltaP = new THREE.Vector3();
    const colQuat = new THREE.Quaternion();

    function resolveCollision(position, radius) {
      root.updateMatrixWorld(true);
      localP.copy(position);
      root.worldToLocal(localP);
      closestP.set(
        THREE.MathUtils.clamp(localP.x, colMin.x, colMax.x),
        THREE.MathUtils.clamp(localP.y, colMin.y, colMax.y),
        THREE.MathUtils.clamp(localP.z, colMin.z, colMax.z)
      );
      deltaP.subVectors(localP, closestP);
      const dist = deltaP.length();
      if (dist >= radius) {
        return { hit: false, part: null, penetration: 0, normal: new THREE.Vector3() };
      }
      const pen = radius - dist;
      if (dist > 1e-6) deltaP.divideScalar(dist);
      else deltaP.set(0, 1, 0);
      root.getWorldQuaternion(colQuat);
      const normal = deltaP.clone().applyQuaternion(colQuat).normalize();
      position.addScaledVector(normal, pen);
      return { hit: true, part: 'chassis', penetration: pen, normal };
    }

    root.userData.resolveCollision = resolveCollision;
    root.userData.turretMount = turretMount;

    const model = {
      group: root,
      chassis,
      materials,
      driveHeadingOffset: Math.PI,
      turretBase,
      turretMount,
      steeringWheelGroup,
      wheels,
      advanceWheels,
      advanceTracks: advanceWheels,
      setSteerAngle,
      setLightsEnabled,
      updateSuspension,
      resolveCollision
    };

    model.attachMachineGun = function (machineGun) {
      if (model.turret) return model;
      if (!machineGun || !machineGun.turretBase ||
          !machineGun.turretYaw || !machineGun.turretPitch) {
        throw new Error('Tauron weapon is missing its turret mount points.');
      }

      const weaponBase = machineGun.turretBase;
      if (weaponBase.parent) weaponBase.parent.remove(weaponBase);
      turretMount.add(weaponBase);
      weaponBase.position.set(0, 0, 0);
      weaponBase.rotation.set(0, Math.PI, 0);
      weaponBase.scale.set(1, 1, 1);

      const turret = {
        base: weaponBase,
        yaw: machineGun.turretYaw,
        pitch: machineGun.turretPitch,
        muzzle: machineGun.muzzleFlashMeshes && machineGun.muzzleFlashMeshes[0],
        setAim(yawRad, pitchRad) {
          if (typeof yawRad === 'number') turret.yaw.rotation.y = yawRad;
          if (typeof pitchRad === 'number') {
            turret.pitch.rotation.x = THREE.MathUtils.clamp(pitchRad, -0.26, 1.14);
          }
        }
      };
      model.turret = turret;
      root.userData.turret = turret;
      return model;
    };

    return model;
  };
})(window.PVO);
