window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  function getOrCreatePickupModel2Textures() {
    if (PVO._pickupModel2Textures) {
      return PVO._pickupModel2Textures;
    }

    const SIZE_4K = 4096;
    const TEXTURE_SIZE = PVO.isTouchDevice ? 256 : 512;
    const TEXTURE_SCALE = TEXTURE_SIZE / SIZE_4K;
    const detailScale = PVO.isTouchDevice ? 0.15 : 0.45;
    const TILE = 128;

    function createTextureCanvas() {
      const canvas = document.createElement('canvas');
      canvas.width = TEXTURE_SIZE;
      canvas.height = TEXTURE_SIZE;
      const context = canvas.getContext('2d');
      context.scale(TEXTURE_SCALE, TEXTURE_SCALE);
      return { canvas, context };
    }

    function configureTex(canvas, repeatX, repeatY, isSRGB) {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 1, repeatY || 1);
      tex.anisotropy = PVO.isTouchDevice ? 1 : 4;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      if (isSRGB) tex.encoding=THREE.sRGBEncoding;
      tex.needsUpdate = true;
      return tex;
    }

    let seed = 369201;
    function rand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    // 1. Тактическая матовая краска кузова (Raptor / CARC)
    const { canvas: paintDiffCanvas, context: pCtx } = createTextureCanvas();
    const { canvas: paintBumpCanvas, context: pbCtx } = createTextureCanvas();
    const { canvas: paintRoughCanvas, context: prCtx } = createTextureCanvas();

    pCtx.fillStyle = '#58655b';
    pCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    pbCtx.fillStyle = '#808080';
    pbCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    prCtx.fillStyle = '#b4b4b4';
    prCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    for (let i = 0; i < 180; i++) {
      const cx = rand() * SIZE_4K;
      const cy = rand() * SIZE_4K;
      const rad = 160 + rand() * 560;
      const g = pCtx.createRadialGradient(cx, cy, rad * 0.06, cx, cy, rad);
      const isLight = rand() > 0.48;
      g.addColorStop(0, isLight ? 'rgba(104, 114, 98, 0.14)' : 'rgba(34, 39, 34, 0.16)');
      g.addColorStop(1, 'rgba(71, 80, 70, 0)');
      pCtx.fillStyle = g;
      pCtx.beginPath();
      pCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      pCtx.fill();

      const rg = prCtx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
      rg.addColorStop(0, rand() > 0.5 ? 'rgba(215,215,215,0.14)' : 'rgba(120,120,120,0.12)');
      rg.addColorStop(1, 'rgba(180,180,180,0)');
      prCtx.fillStyle = rg;
      prCtx.beginPath();
      prCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      prCtx.fill();
    }

    const grainTile = document.createElement('canvas');
    grainTile.width = TILE;
    grainTile.height = TILE;
    const gCtx = grainTile.getContext('2d');
    const gImg = gCtx.createImageData(TILE, TILE);
    for (let i = 0; i < gImg.data.length; i += 4) {
      const flake = rand() > 0.94 ? (rand() > 0.5 ? 72 : -58) : (rand() - 0.5) * 44;
      const v = Math.max(0, Math.min(255, 128 + Math.floor(flake)));
      gImg.data[i] = v;
      gImg.data[i + 1] = v;
      gImg.data[i + 2] = v;
      gImg.data[i + 3] = 56;
    }
    gCtx.putImageData(gImg, 0, 0);
    const grainPattern = pCtx.createPattern(grainTile, 'repeat');
    pCtx.fillStyle = grainPattern;
    pCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    pbCtx.fillStyle = grainPattern;
    pbCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    // Мелкие тактические царапины и потертости
    for (let i = 0; i < 420 * detailScale; i++) {
      const sx = rand() * SIZE_4K;
      const sy = rand() * SIZE_4K;
      const len = 25 + rand() * 140;
      const ang = (rand() - 0.5) * 0.7;
      pCtx.strokeStyle = rand() > 0.5 ? 'rgba(155, 162, 150, 0.14)' : 'rgba(20, 24, 20, 0.18)';
      pCtx.lineWidth = 2 + rand() * 3;
      pCtx.beginPath();
      pCtx.moveTo(sx, sy);
      pCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      pCtx.stroke();
    }

    // 2. Текстура катаной бронестали (RHA) с шероховатостью и потёртостями
    const { canvas: armorDiffCanvas, context: adCtx } = createTextureCanvas();
    const { canvas: armorBumpCanvas, context: abCtx } = createTextureCanvas();
    const { canvas: armorRoughCanvas, context: arCtx } = createTextureCanvas();

    adCtx.fillStyle = '#2f3530';
    adCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    abCtx.fillStyle = '#808080';
    abCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    arCtx.fillStyle = '#a0a0a0';
    arCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    for (let i = 0; i < 200; i++) {
      const cx = rand() * SIZE_4K;
      const cy = rand() * SIZE_4K;
      const rad = 120 + rand() * 440;
      const g = adCtx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
      const lighter = rand() > 0.45;
      g.addColorStop(0, lighter ? 'rgba(84, 92, 86, 0.18)' : 'rgba(18, 22, 20, 0.22)');
      g.addColorStop(1, 'rgba(47, 53, 48, 0)');
      adCtx.fillStyle = g;
      adCtx.beginPath();
      adCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      adCtx.fill();

      const rg = arCtx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
      rg.addColorStop(0, lighter ? 'rgba(120,120,120,0.22)' : 'rgba(210,210,210,0.20)');
      rg.addColorStop(1, 'rgba(160,160,160,0)');
      arCtx.fillStyle = rg;
      arCtx.beginPath();
      arCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      arCtx.fill();
    }

    adCtx.fillStyle = grainPattern;
    adCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    abCtx.fillStyle = grainPattern;
    abCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    // Прокатные штрихи и сколы металла на бронеплитах
    for (let i = 0; i < 900 * detailScale; i++) {
      const x = rand() * SIZE_4K;
      const y = rand() * SIZE_4K;
      const w = 40 + rand() * 240;
      const h = 2 + rand() * 4;
      const bright = rand() > 0.65;
      adCtx.fillStyle = bright ? 'rgba(148, 156, 152, 0.09)' : 'rgba(12, 15, 14, 0.12)';
      adCtx.fillRect(x, y, w, h);
      abCtx.fillStyle = bright ? 'rgba(215, 215, 215, 0.14)' : 'rgba(40, 40, 40, 0.16)';
      abCtx.fillRect(x, y, w, h);
    }

    // 3. Внедорожный протектор шин (Mud-Terrain)
    const { canvas: tireDiffCanvas, context: tdCtx } = createTextureCanvas();
    const { canvas: tireBumpCanvas, context: tbCtx } = createTextureCanvas();

    tdCtx.fillStyle = '#0e1012';
    tdCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    tbCtx.fillStyle = '#181818';
    tbCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    [820, 1520, 2570, 3270].forEach((gx) => {
      tdCtx.fillStyle = '#060708';
      tdCtx.fillRect(gx - 46, 0, 92, SIZE_4K);
      tbCtx.fillStyle = '#0a0a0a';
      tbCtx.fillRect(gx - 50, 0, 100, SIZE_4K);
    });

    const rows = 42;
    const rowH = SIZE_4K / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const shift = (r % 2) * 38;

      [
        { x: 110, w: 670 },
        { x: 865, w: 615 },
        { x: 1565, w: 965 },
        { x: 2615, w: 615 },
        { x: 3315, w: 670 }
      ].forEach((rib) => {
        tdCtx.fillStyle = '#1c1f24';
        tbCtx.fillStyle = '#f4f4f4';
        tdCtx.fillRect(rib.x, y + 7 + shift * 0.16, rib.w, rowH - 14);
        tbCtx.fillRect(rib.x, y + 7 + shift * 0.16, rib.w, rowH - 14);

        tbCtx.strokeStyle = '#202020';
        tbCtx.lineWidth = 6;
        tbCtx.beginPath();
        tbCtx.moveTo(rib.x + 20, y + rowH * 0.5);
        tbCtx.lineTo(rib.x + rib.w - 20, y + rowH * 0.5);
        tbCtx.stroke();
      });
    }

    for (let i = 0; i < 6500 * detailScale; i++) {
      const rx = rand() * SIZE_4K;
      const ry = rand() * SIZE_4K;
      const rw = 6 + rand() * 26;
      const rh = 3 + rand() * 10;
      tdCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.07)';
      tdCtx.fillRect(rx, ry, rw, rh);
      tbCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.09)';
      tbCtx.fillRect(rx, ry, rw, rh);
    }

    // 4. Стальной диск
    const { canvas: steelWheelDiffCanvas, context: swdCtx } = createTextureCanvas();
    const { canvas: steelWheelBumpCanvas, context: swbCtx } = createTextureCanvas();

    swdCtx.fillStyle = '#383e42';
    swdCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    swbCtx.fillStyle = '#808080';
    swbCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    for (let i = 0; i < 3600 * detailScale; i++) {
      const y = rand() * SIZE_4K;
      const x = rand() * SIZE_4K;
      const w = 140 + rand() * 780;
      const light = rand() > 0.5;
      swdCtx.fillStyle = light ? 'rgba(255,255,255,0.045)' : 'rgba(12,16,20,0.08)';
      swdCtx.fillRect(x, y, w, 2 + rand() * 2);
      swbCtx.fillStyle = light ? 'rgba(220,220,220,0.09)' : 'rgba(45,45,45,0.09)';
      swbCtx.fillRect(x, y, w, 2);
    }

    // 5. Рифлёное покрытие кузова
    const { canvas: bedDiffCanvas, context: bdCtx } = createTextureCanvas();
    const { canvas: bedBumpCanvas, context: bbCtx } = createTextureCanvas();

    bdCtx.fillStyle = '#171a1d';
    bdCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    bbCtx.fillStyle = '#606060';
    bbCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    for (let x = 128; x < SIZE_4K; x += 256) {
      bdCtx.fillStyle = '#252a30';
      bdCtx.fillRect(x - 42, 0, 84, SIZE_4K);
      bbCtx.fillStyle = '#e0e0e0';
      bbCtx.fillRect(x - 42, 0, 84, SIZE_4K);
    }

    for (let i = 0; i < 12000 * detailScale; i++) {
      const gx = rand() * SIZE_4K;
      const gy = rand() * SIZE_4K;
      const gs = 2 + rand() * 5;
      const bright = rand() > 0.5;
      bdCtx.fillStyle = bright ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
      bdCtx.fillRect(gx, gy, gs, gs);
      bbCtx.fillStyle = bright ? 'rgba(255,255,255,0.16)' : 'rgba(15,15,15,0.16)';
      bbCtx.fillRect(gx, gy, gs, gs);
    }

    // 6. Обивка сидений
    const { canvas: seatDiffCanvas, context: sdCtx } = createTextureCanvas();
    const { canvas: seatBumpCanvas, context: sbCtx } = createTextureCanvas();

    sdCtx.fillStyle = '#202428';
    sdCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    sbCtx.fillStyle = '#787878';
    sbCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    const weaveStep = 16;
    for (let y = 0; y < SIZE_4K; y += weaveStep) {
      for (let x = 0; x < SIZE_4K; x += weaveStep) {
        const alt = ((x + y) / weaveStep) % 2 === 0;
        sdCtx.fillStyle = alt ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
        sdCtx.fillRect(x, y, weaveStep * 0.5, weaveStep * 0.5);
        sbCtx.fillStyle = alt ? '#9a9a9a' : '#585858';
        sbCtx.fillRect(x, y, weaveStep * 0.5, weaveStep * 0.5);
      }
    }

    // 7. Декаль и номер
    PVO._pickupModel2Textures = {
      paintDiff: configureTex(paintDiffCanvas, 0.5, 0.5, true),
      paintBump: configureTex(paintBumpCanvas, 0.5, 0.5, false),
      paintRough: configureTex(paintRoughCanvas, 0.5, 0.5, false),
      armorDiff: configureTex(armorDiffCanvas, 0.8, 0.8, true),
      armorBump: configureTex(armorBumpCanvas, 0.8, 0.8, false),
      armorRough: configureTex(armorRoughCanvas, 0.8, 0.8, false),
      tireDiff: configureTex(tireDiffCanvas, 1, 2, true),
      tireBump: configureTex(tireBumpCanvas, 1, 2, false),
      steelWheelDiff: configureTex(steelWheelDiffCanvas, 1, 1, true),
      steelWheelBump: configureTex(steelWheelBumpCanvas, 1, 1, false),
      bedDiff: configureTex(bedDiffCanvas, 2, 2, true),
      bedBump: configureTex(bedBumpCanvas, 2, 2, false),
      seatDiff: configureTex(seatDiffCanvas, 6, 6, true),
      seatBump: configureTex(seatBumpCanvas, 6, 6, false)
    };

    return PVO._pickupModel2Textures;
  }

  function applyBoxProjectedUVs(geometry, scale) {
    if (!geometry || !geometry.attributes || !geometry.attributes.position) return geometry;
    const s = scale || 1.0;
    const pos = geometry.attributes.position;
    const norm = geometry.attributes.normal;
    const uv = new Float32Array(pos.count * 2);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);

      let nx = 0, ny = 1, nz = 0;
      if (norm) {
        nx = Math.abs(norm.getX(i));
        ny = Math.abs(norm.getY(i));
        nz = Math.abs(norm.getZ(i));
      }

      let u = 0, v = 0;
      if (nx >= ny && nx >= nz) {
        u = z * s;
        v = y * s;
      } else if (ny >= nx && ny >= nz) {
        u = x * s;
        v = z * s;
      } else {
        u = x * s;
        v = y * s;
      }
      uv[i * 2] = u;
      uv[i * 2 + 1] = v;
    }

    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.attributes.uv.needsUpdate = true;
    return geometry;
  }

  PVO.createPickupModel2 = function (options) {
    const {
      scene,
      baseHeight = 0,
      pickupTextures: pTex = {}
    } = options || {};

    const textures = getOrCreatePickupModel2Textures();
    const shadowSize = new THREE.Vector3();

    function finalizeMesh(mesh, uvScale) {
      if (mesh && mesh.geometry) {
        applyBoxProjectedUVs(mesh.geometry, uvScale || 0.75);
      }
      if (mesh) {
        if (mesh.geometry && !mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const bounds = mesh.geometry && mesh.geometry.boundingBox;
        if (bounds) {
          bounds.getSize(shadowSize);
          const { x, y, z } = shadowSize;
          mesh.castShadow = Math.max(x, y, z) >= 0.3 &&
            x * y + x * z + y * z >= 0.24;
        } else {
          mesh.castShadow = false;
        }
        mesh.receiveShadow = mesh.castShadow;
      }
      return mesh;
    }

    const addBox = options && options.addBox
      ? options.addBox
      : function (parent, w, h, d, mat, x, y, z, rx, ry, rz) {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
          mesh.position.set(x || 0, y || 0, z || 0);
          if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
          finalizeMesh(mesh, 0.8);
          parent.add(mesh);
          return mesh;
        };

    const addCyl = options && options.addCyl
      ? options.addCyl
      : function (parent, rt, rb, h, segs, mat, x, y, z, rx, ry, rz) {
          const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs || 16), mat);
          mesh.position.set(x || 0, y || 0, z || 0);
          if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
          finalizeMesh(mesh, 1.0);
          parent.add(mesh);
          return mesh;
        };

    function addRoundedBox(parent, w, h, d, radius, mat, x, y, z, rx, ry, rz, bevelSegs) {
      const r = Math.min(radius, w * 0.42, h * 0.42, d * 0.42);
      const iw = Math.max(0.002, w - 2 * r);
      const ih = Math.max(0.002, h - 2 * r);
      const id = Math.max(0.002, d - 2 * r);

      const shape = new THREE.Shape();
      const hw = iw * 0.5;
      const hh = ih * 0.5;
      shape.moveTo(-hw, -hh);
      shape.lineTo(hw, -hh);
      shape.lineTo(hw, hh);
      shape.lineTo(-hw, hh);
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: id,
        bevelEnabled: true,
        bevelThickness: r,
        bevelSize: r,
        bevelSegments: bevelSegs || 4
      });
      geo.center();

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
      finalizeMesh(mesh, 0.8);
      parent.add(mesh);
      return mesh;
    }

    // Скошенная (фасонная) бронеплита для реалистичного индустриального вида
    function addBeveledArmorPlate(parent, w, h, d, mat, x, y, z, rx, ry, rz) {
      return addRoundedBox(parent, w, h, d, Math.min(0.008, w * 0.22, h * 0.22, d * 0.35), mat, x, y, z, rx, ry, rz, 1);
    }

    // Пакетная расстановка 3D шестигранных болтов (1 draw call на контейнер)
    function createBoltBatch(parent, mat) {
      const items = [];
      return {
        add(x, y, z, rx, ry, rz, scale) {
          items.push({
            x,
            y,
            z,
            rx: rx || 0,
            ry: ry || 0,
            rz: rz || 0,
            s: scale || 1
          });
        },
        addLine(x0, y0, z0, x1, y1, z1, count, rx, ry, rz, scale) {
          const n = Math.max(2, count);
          for (let i = 0; i < n; i++) {
            const t = i / (n - 1);
            items.push({
              x: x0 + (x1 - x0) * t,
              y: y0 + (y1 - y0) * t,
              z: z0 + (z1 - z0) * t,
              rx: rx || 0,
              ry: ry || 0,
              rz: rz || 0,
              s: scale || 1
            });
          }
        },
        build() {
          if (!items.length) return null;
          const geo = new THREE.CylinderGeometry(0.011, 0.012, 0.011, 6);
          const inst = new THREE.InstancedMesh(geo, mat, items.length);
          const dummy = new THREE.Object3D();
          for (let i = 0; i < items.length; i++) {
            const it = items[i];
            dummy.position.set(it.x, it.y, it.z);
            dummy.rotation.set(it.rx, it.ry, it.rz);
            dummy.scale.setScalar(it.s);
            dummy.updateMatrix();
            inst.setMatrixAt(i, dummy.matrix);
          }
          inst.instanceMatrix.needsUpdate = true;
          inst.castShadow = false;
          inst.receiveShadow = true;
          parent.add(inst);
          return inst;
        }
      };
    }

    function addBentTube(parent, pts, radius, mat, tubularSegs, capEnds) {
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, tubularSegs || 24, radius, 12, false);
      const mesh = new THREE.Mesh(geo, mat);
      finalizeMesh(mesh, 1.2);
      parent.add(mesh);

      if (capEnds) {
        const capGeo = new THREE.SphereGeometry(radius, 10, 8);
        [pts[0], pts[pts.length - 1]].forEach((p) => {
          const cap = new THREE.Mesh(capGeo, mat);
          cap.position.copy(p);
          parent.add(cap);
        });
      }
      return mesh;
    }

    function createTacticalBeadlockWheel(
      tireMat,
      sidewallMat,
      steelRimMat,
      darkMetalMat,
      boltMat,
      isLeftSide
    ) {
      const g = new THREE.Group();
      const R = 0.415;
      const W = 0.27;

      const tireGeo = new THREE.CylinderGeometry(R, R, W, 44, 1, true);
      tireGeo.rotateZ(Math.PI / 2);
      const tire = new THREE.Mesh(tireGeo, tireMat);
      finalizeMesh(tire, 1.5);
      g.add(tire);

      const sidewallTor = new THREE.TorusGeometry(R * 0.76, 0.098, 20, 44);
      sidewallTor.rotateY(Math.PI / 2);
      [-W * 0.24, W * 0.24].forEach((xOff) => {
        const sw = new THREE.Mesh(sidewallTor, sidewallMat);
        sw.position.x = xOff;
        sw.scale.set(0.64, 1.0, 1.0);
        finalizeMesh(sw, 1.4);
        g.add(sw);
      });

      const rimRadius = R * 0.54;
      const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, W * 0.86, 36, 1, true);
      barrelGeo.rotateZ(Math.PI / 2);
      const barrel = new THREE.Mesh(barrelGeo, darkMetalMat);
      finalizeMesh(barrel, 1.6);
      g.add(barrel);

      // Массивное внешнее бедлочное кольцо
      const beadlockRing = new THREE.Mesh(new THREE.TorusGeometry(rimRadius * 0.96, 0.022, 12, 36), steelRimMat);
      beadlockRing.rotation.y = Math.PI / 2;
      beadlockRing.position.x = W * 0.42;
      finalizeMesh(beadlockRing, 1.8);
      g.add(beadlockRing);

      // Заглублённый бронедиск
      const faceDiscGeo = new THREE.CylinderGeometry(rimRadius * 0.90, rimRadius * 0.78, 0.036, 32);
      faceDiscGeo.rotateZ(Math.PI / 2);
      const faceDisc = new THREE.Mesh(faceDiscGeo, steelRimMat);
      faceDisc.position.x = W * 0.31;
      finalizeMesh(faceDisc, 1.8);
      g.add(faceDisc);

      // Вентиляционные отверстия диска
      const ventCount = 8;
      for (let i = 0; i < ventCount; i++) {
        const ang = (i / ventCount) * Math.PI * 2;
        addRoundedBox(
          g,
          0.026,
          0.034,
          0.052,
          0.006,
          darkMetalMat,
          W * 0.335,
          Math.cos(ang) * (rimRadius * 0.64),
          Math.sin(ang) * (rimRadius * 0.64),
          -ang,
          0,
          0,
          2
        );
      }

      // Болты бедлока и ступицы (InstancedMesh)
      const wheelBolts = createBoltBatch(g, boltMat);
      const beadlockCount = 16;
      for (let i = 0; i < beadlockCount; i++) {
        const ang = (i / beadlockCount) * Math.PI * 2;
        wheelBolts.add(
          W * 0.44,
          Math.cos(ang) * (rimRadius * 0.95),
          Math.sin(ang) * (rimRadius * 0.95),
          0,
          0,
          Math.PI / 2,
          0.85
        );
      }
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        wheelBolts.add(
          W * 0.355,
          Math.cos(ang) * 0.082,
          Math.sin(ang) * 0.082,
          0,
          0,
          Math.PI / 2,
          1.1
        );
      }
      wheelBolts.build();

      // Усиленный колпак ступицы (хаб)
      const capGeo = new THREE.CylinderGeometry(0.054, 0.068, 0.068, 12);
      capGeo.rotateZ(Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, darkMetalMat);
      cap.position.x = W * 0.37;
      finalizeMesh(cap, 2.0);
      g.add(cap);

      if (isLeftSide) {
        g.rotation.y = Math.PI;
      }

      return g;
    }

    function createSteeringWheel(rimMat, spokeMat, hubMat, chromeMat) {
      const swGroup = new THREE.Group();

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.019, 18, 40), rimMat);
      finalizeMesh(ring, 1.5);
      swGroup.add(ring);

      [-0.17, 0.17].forEach((gx) => {
        addRoundedBox(swGroup, 0.026, 0.072, 0.026, 0.008, rimMat, gx, 0.01, 0, 0, 0, 0, 3);
      });

      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.032, 24), hubMat);
      pad.rotation.x = Math.PI / 2;
      swGroup.add(pad);

      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.005, 10, 28), chromeMat);
      bezel.position.z = 0.014;
      swGroup.add(bezel);

      [-0.095, 0.095].forEach((bx) => {
        addRoundedBox(swGroup, 0.034, 0.018, 0.014, 0.004, chromeMat, bx, -0.005, 0.009, 0, 0, 0, 2);
        addRoundedBox(swGroup, 0.024, 0.014, 0.014, 0.004, hubMat, bx * 0.85, -0.025, 0.009, 0, 0, 0, 2);
      });

      addRoundedBox(swGroup, 0.135, 0.024, 0.015, 0.005, spokeMat, -0.09, -0.015, 0, 0, 0, 0.14, 2);
      addRoundedBox(swGroup, 0.135, 0.024, 0.015, 0.005, spokeMat, 0.09, -0.015, 0, 0, 0, -0.14, 2);
      addRoundedBox(swGroup, 0.032, 0.13, 0.015, 0.005, spokeMat, 0, -0.09, 0, 0, 0, 0, 2);

      addRoundedBox(swGroup, 0.096, 0.086, 0.24, 0.022, hubMat, 0, -0.028, -0.12, 0, 0, 0, 3);
      addRoundedBox(swGroup, 0.084, 0.024, 0.22, 0.008, spokeMat, 0, -0.068, -0.12, 0, 0, 0, 2);

      addBentTube(
        swGroup,
        [
          new THREE.Vector3(-0.042, -0.012, -0.055),
          new THREE.Vector3(-0.115, -0.018, -0.045),
          new THREE.Vector3(-0.155, -0.024, -0.012)
        ],
        0.006,
        hubMat,
        12,
        true
      );
      addBentTube(
        swGroup,
        [
          new THREE.Vector3(0.042, -0.012, -0.055),
          new THREE.Vector3(0.115, -0.018, -0.045),
          new THREE.Vector3(0.155, -0.024, -0.012)
        ],
        0.006,
        hubMat,
        12,
        true
      );

      addCyl(swGroup, 0.014, 0.014, 0.026, 16, chromeMat, 0.062, -0.016, -0.055, Math.PI / 2, 0, 0);

      return swGroup;
    }

    function createDetailedSeat(fabricMat, bolsterMat, frameMat, chromeMat) {
      const seatGroup = new THREE.Group();
      addBox(seatGroup, 0.035, 0.04, 0.42, frameMat, -0.16, 0.02, 0);
      addBox(seatGroup, 0.035, 0.04, 0.42, frameMat, 0.16, 0.02, 0);

      addRoundedBox(seatGroup, 0.43, 0.084, 0.43, 0.024, bolsterMat, 0, 0.082, 0.01, 0, 0, 0, 3);
      addRoundedBox(seatGroup, 0.30, 0.044, 0.39, 0.016, fabricMat, 0, 0.11, 0.01, 0, 0, 0, 3);
      [-0.075, 0.075].forEach((vx) => {
        addRoundedBox(seatGroup, 0.064, 0.016, 0.36, 0.007, fabricMat, vx, 0.134, 0.01, 0, 0, 0, 2);
      });
      addRoundedBox(seatGroup, 0.068, 0.105, 0.42, 0.022, bolsterMat, -0.195, 0.11, 0.01, 0, 0, 0, 3);
      addRoundedBox(seatGroup, 0.068, 0.105, 0.42, 0.022, bolsterMat, 0.195, 0.11, 0.01, 0, 0, 0, 3);

      if (chromeMat) {
        addCyl(seatGroup, 0.022, 0.022, 0.018, 16, chromeMat, -0.235, 0.095, 0.16, 0, 0, Math.PI / 2);
      }

      const backGroup = new THREE.Group();
      backGroup.position.set(0, 0.12, 0.20);
      backGroup.rotation.x = 0.18;
      seatGroup.add(backGroup);

      addRoundedBox(backGroup, 0.42, 0.48, 0.076, 0.024, bolsterMat, 0, 0.24, 0, 0, 0, 0, 3);
      addRoundedBox(backGroup, 0.28, 0.42, 0.042, 0.014, fabricMat, 0, 0.24, -0.024, 0, 0, 0, 3);
      [-0.07, 0.07].forEach((vx) => {
        addRoundedBox(backGroup, 0.062, 0.39, 0.016, 0.007, fabricMat, vx, 0.24, -0.044, 0, 0, 0, 2);
      });
      addRoundedBox(backGroup, 0.068, 0.46, 0.095, 0.022, bolsterMat, -0.19, 0.24, -0.014, 0, 0, 0, 3);
      addRoundedBox(backGroup, 0.068, 0.46, 0.095, 0.022, bolsterMat, 0.19, 0.24, -0.014, 0, 0, 0, 3);

      addCyl(backGroup, 0.009, 0.009, 0.11, 10, frameMat, -0.088, 0.51, 0);
      addCyl(backGroup, 0.009, 0.009, 0.11, 10, frameMat, 0.088, 0.51, 0);
      addRoundedBox(backGroup, 0.24, 0.145, 0.074, 0.026, bolsterMat, 0, 0.60, -0.008, 0, 0, 0, 3);

      return seatGroup;
    }

    // Бронированная дверь с накладной стальной плитой, внешними петлями и бронерамкой стекла
    function createPickupCollisionSystem(pickupGrp, turretYawGrp) {
      const raycastMat = new THREE.MeshBasicMaterial({ visible: false });

      const localBoxes = [
        { name: 'chassis_underbody', min: new THREE.Vector3(-0.96, 0.32, -2.84), max: new THREE.Vector3(0.96, 0.74, 2.52) },
        { name: 'front_bumper_bullbar', min: new THREE.Vector3(-0.98, 0.52, -2.98), max: new THREE.Vector3(0.98, 1.32, -2.54) },
        { name: 'front_hood_engine', min: new THREE.Vector3(-0.95, 0.72, -2.56), max: new THREE.Vector3(0.95, 1.46, -1.46) },
        { name: 'cabin_compartment', min: new THREE.Vector3(-0.94, 0.72, -1.46), max: new THREE.Vector3(0.94, 2.06, 0.11) },
        { name: 'bed_floor', min: new THREE.Vector3(-0.88, 0.72, 0.15), max: new THREE.Vector3(0.88, 0.86, 2.38) },
        { name: 'bed_wall_left', min: new THREE.Vector3(-0.96, 0.72, 0.15), max: new THREE.Vector3(-0.80, 1.44, 2.38) },
        { name: 'bed_wall_right', min: new THREE.Vector3(0.80, 0.72, 0.15), max: new THREE.Vector3(0.96, 1.44, 2.38) },
        { name: 'bed_tailgate', min: new THREE.Vector3(-0.92, 0.72, 2.28), max: new THREE.Vector3(0.92, 1.44, 2.44) },
        { name: 'rear_bumper', min: new THREE.Vector3(-0.98, 0.50, 2.36), max: new THREE.Vector3(0.98, 0.76, 2.58) },
        { name: 'turret_pedestal', min: new THREE.Vector3(-0.24, 0.84, 0.48), max: new THREE.Vector3(0.24, 1.72, 0.96) }
      ];

      const localWheels = [
        { name: 'wheel_fl', center: new THREE.Vector3(-0.84, 0.415, -1.72), radius: 0.425, width: 0.28 },
        { name: 'wheel_fr', center: new THREE.Vector3(0.84, 0.415, -1.72), radius: 0.425, width: 0.28 },
        { name: 'wheel_rl', center: new THREE.Vector3(-0.84, 0.415, 1.42), radius: 0.425, width: 0.28 },
        { name: 'wheel_rr', center: new THREE.Vector3(0.84, 0.415, 1.42), radius: 0.425, width: 0.28 }
      ];

      const colliderMeshes = [];
      const colliders = [];

      localBoxes.forEach((def) => {
        const size = new THREE.Vector3().subVectors(def.max, def.min);
        const center = new THREE.Vector3().addVectors(def.min, def.max).multiplyScalar(0.5);
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), raycastMat);
        mesh.position.copy(center);
        mesh.name = 'collider_' + def.name;
        mesh.userData = { isCollider: true, colliderPart: def.name, rootGroup: pickupGrp };
        pickupGrp.add(mesh);
        colliderMeshes.push(mesh);

        colliders.push({
          name: def.name,
          type: 'obb',
          localMin: def.min.clone(),
          localMax: def.max.clone(),
          worldBox: new THREE.Box3(),
          mesh
        });
      });

      localWheels.forEach((wDef) => {
        const cylGeo = new THREE.CylinderGeometry(wDef.radius, wDef.radius, wDef.width, 16);
        cylGeo.rotateZ(Math.PI / 2);
        const mesh = new THREE.Mesh(cylGeo, raycastMat);
        mesh.position.copy(wDef.center);
        mesh.name = 'collider_' + wDef.name;
        mesh.userData = { isCollider: true, colliderPart: wDef.name, rootGroup: pickupGrp };
        pickupGrp.add(mesh);
        colliderMeshes.push(mesh);

        const half = new THREE.Vector3(wDef.width * 0.5, wDef.radius, wDef.radius);
        colliders.push({
          name: wDef.name,
          type: 'wheel',
          localCenter: wDef.center.clone(),
          radius: wDef.radius,
          localMin: wDef.center.clone().sub(half),
          localMax: wDef.center.clone().add(half),
          worldBox: new THREE.Box3(),
          mesh
        });
      });

      if (turretYawGrp) {
        const gunColMesh = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.52, 1.85), raycastMat);
        gunColMesh.position.set(0, 0.22, -0.55);
        gunColMesh.name = 'collider_turret_gun';
        gunColMesh.userData = { isCollider: true, colliderPart: 'turret_gun', rootGroup: pickupGrp };
        turretYawGrp.add(gunColMesh);
        colliderMeshes.push(gunColMesh);
      }

      const overallWorldBox = new THREE.Box3();
      const tmpLocal = new THREE.Vector3();
      const tmpClosest = new THREE.Vector3();
      const tmpDelta = new THREE.Vector3();
      const tmpNormal = new THREE.Vector3();
      const worldQuat = new THREE.Quaternion();

      function update() {
        pickupGrp.updateMatrixWorld(true);
        overallWorldBox.makeEmpty();
        for (let i = 0; i < colliders.length; i++) {
          const c = colliders[i];
          c.worldBox.setFromObject(c.mesh);
          overallWorldBox.union(c.worldBox);
        }
      }

      function checkSphere(worldCenter, radius) {
        pickupGrp.updateMatrixWorld(true);
        tmpLocal.copy(worldCenter);
        pickupGrp.worldToLocal(tmpLocal);

        let deepestHit = null;

        for (let i = 0; i < colliders.length; i++) {
          const c = colliders[i];
          tmpClosest.set(
            Math.max(c.localMin.x, Math.min(tmpLocal.x, c.localMax.x)),
            Math.max(c.localMin.y, Math.min(tmpLocal.y, c.localMax.y)),
            Math.max(c.localMin.z, Math.min(tmpLocal.z, c.localMax.z))
          );

          tmpDelta.subVectors(tmpLocal, tmpClosest);
          const distSq = tmpDelta.lengthSq();

          if (distSq < radius * radius) {
            const dist = Math.sqrt(distSq);
            let penetration = radius - dist;

            if (dist > 1e-6) {
              tmpNormal.copy(tmpDelta).divideScalar(dist);
            } else {
              const dxMin = Math.abs(tmpLocal.x - c.localMin.x);
              const dxMax = Math.abs(c.localMax.x - tmpLocal.x);
              const dyMin = Math.abs(tmpLocal.y - c.localMin.y);
              const dyMax = Math.abs(c.localMax.y - tmpLocal.y);
              const dzMin = Math.abs(tmpLocal.z - c.localMin.z);
              const dzMax = Math.abs(c.localMax.z - tmpLocal.z);
              const minFace = Math.min(dxMin, dxMax, dyMin, dyMax, dzMin, dzMax);

              if (minFace === dxMin) tmpNormal.set(-1, 0, 0);
              else if (minFace === dxMax) tmpNormal.set(1, 0, 0);
              else if (minFace === dyMin) tmpNormal.set(0, -1, 0);
              else if (minFace === dyMax) tmpNormal.set(0, 1, 0);
              else if (minFace === dzMin) tmpNormal.set(0, 0, -1);
              else tmpNormal.set(0, 0, 1);

              penetration = radius + minFace;
            }

            if (!deepestHit || penetration > deepestHit.penetration) {
              pickupGrp.getWorldQuaternion(worldQuat);
              const worldNormal = tmpNormal.clone().applyQuaternion(worldQuat).normalize();
              deepestHit = {
                hit: true,
                part: c.name,
                penetration,
                normal: worldNormal
              };
            }
          }
        }

        return deepestHit || { hit: false, part: null, penetration: 0, normal: new THREE.Vector3() };
      }

      function checkBox(worldBox3) {
        update();
        if (!overallWorldBox.intersectsBox(worldBox3)) {
          return { hit: false, part: null };
        }
        for (let i = 0; i < colliders.length; i++) {
          if (colliders[i].worldBox.intersectsBox(worldBox3)) {
            return { hit: true, part: colliders[i].name };
          }
        }
        return { hit: false, part: null };
      }

      function resolveSphere(worldPosition, radius) {
        const res = checkSphere(worldPosition, radius);
        if (res.hit) {
          worldPosition.addScaledVector(res.normal, res.penetration);
        }
        return res;
      }

      update();

      return {
        colliders,
        meshes: colliderMeshes,
        update,
        checkSphere,
        checkBox,
        resolveSphere,
        getWorldBoundingBox: () => {
          update();
          return overallWorldBox.clone();
        }
      };
    }

    const pickupGroup = new THREE.Group();
    pickupGroup.name = 'pvo_pickup_truck';
    pickupGroup.position.set(0, baseHeight, 0);
    if (scene) {
      scene.add(pickupGroup);
    }

    // === МАТЕРИАЛЫ ===
    const camoMat = new THREE.MeshStandardMaterial({
      map: textures.paintDiff,
      bumpMap: textures.paintBump,
      bumpScale: .006,
      roughnessMap: textures.paintRough,
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.34
    });

    const armorPlateMat = new THREE.MeshStandardMaterial({
      map: textures.armorDiff,
      bumpMap: textures.armorBump,
      bumpScale: 0.024,
      roughnessMap: textures.armorRough,
      color: 0xb6beb8,
      roughness: 0.58,
      metalness: 0.74
    });

    const darkMetalMat = new THREE.MeshStandardMaterial({
      map: textures.bedDiff,
      bumpMap: textures.bedBump,
      bumpScale: 0.012,
      color: 0x20252a,
      roughness: 0.48,
      metalness: 0.78
    });

    const chassisSteelMat = new THREE.MeshStandardMaterial({
      map: textures.bedBump,
      bumpMap: textures.bedBump,
      bumpScale: 0.012,
      color: 0x181c20,
      roughness: 0.56,
      metalness: 0.76
    });

    const boltSteelMat = new THREE.MeshStandardMaterial({
      color: 0x767f86,
      roughness: 0.34,
      metalness: 0.90
    });

    const alloyRimMat = new THREE.MeshStandardMaterial({
      map: pTex.rimMap || textures.steelWheelDiff,
      bumpMap: pTex.rimBump || textures.steelWheelBump,
      bumpScale: 0.020,
      color: 0x7a8288,
      roughness: 0.42,
      metalness: 0.82
    });

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xd8e0e6,
      roughness: 0.18,
      metalness: 0.94
    });

    const tireTreadMat = new THREE.MeshStandardMaterial({
      map: pTex.tireMap || textures.tireDiff,
      bumpMap: pTex.tireBump || textures.tireBump,
      bumpScale: 0.048,
      color: 0x16191d,
      roughness: 0.82,
      metalness: 0.08
    });

    const rubberMat = new THREE.MeshStandardMaterial({
      map: textures.tireBump,
      bumpMap: textures.tireBump,
      bumpScale: 0.014,
      color: 0x111417,
      roughness: 0.80,
      metalness: 0.08
    });

    const interiorDarkMat = new THREE.MeshStandardMaterial({
      map: textures.seatDiff,
      bumpMap: textures.seatBump,
      bumpScale: 0.012,
      color: 0x1e2227,
      roughness: 0.78,
      metalness: 0.14
    });

    const seatFabricMat = new THREE.MeshStandardMaterial({
      map: pTex.seatMap || textures.seatDiff,
      bumpMap: pTex.seatBump || textures.seatBump,
      bumpScale: 0.024,
      color: 0x32383e,
      roughness: 0.86,
      metalness: 0.06
    });

    const dashGaugeMat = pTex.dashGaugeTex
      ? new THREE.MeshStandardMaterial({
          map: pTex.dashGaugeTex,
          emissiveMap: pTex.dashGaugeTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.4,
          roughness: 0.25,
          metalness: 0.1
        })
      : new THREE.MeshStandardMaterial({
          color: 0x142228,
          emissive: 0x45c488,
          emissiveIntensity: 0.32,
          roughness: 0.22
        });

    const bedLinerMat = new THREE.MeshStandardMaterial({
      map: pTex.bedMap || textures.bedDiff,
      bumpMap: pTex.bedBump || textures.bedBump,
      bumpScale: 0.032,
      color: 0x22272c,
      roughness: 0.76,
      metalness: 0.26
    });

    // Толстое бронестекло (характерный бутылочно-зелёный оттенок многослойного триплекса)
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1c352d,
      roughness: 0.06,
      metalness: 0.22,
      reflectivity: 0.96,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide
    });

    const mirrorGlassMat = new THREE.MeshStandardMaterial({
      color: 0xdbe7ee,
      roughness: 0.05,
      metalness: 0.96
    });

    const bodyBolts = createBoltBatch(pickupGroup, boltSteelMat);

    // === УСИЛЕННАЯ РАМА, МОСТЫ И СИЛОВЫЕ ПОРОГИ ===
    addRoundedBox(pickupGroup, 0.10, 0.13, 4.92, 0.015, chassisSteelMat, -0.40, 0.50, -0.18, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.10, 0.13, 4.92, 0.015, chassisSteelMat, 0.40, 0.50, -0.18, 0, 0, 0, 2);
    [-2.40, -1.50, -0.35, 0.85, 2.04].forEach((zCross) => {
      addRoundedBox(pickupGroup, 0.78, 0.11, 0.10, 0.012, chassisSteelMat, 0, 0.50, zCross, 0, 0, 0, 2);
    });

    addCyl(pickupGroup, 0.050, 0.050, 1.64, 16, chassisSteelMat, 0, 0.415, -1.72, 0, 0, Math.PI / 2);
    addCyl(pickupGroup, 0.054, 0.054, 1.64, 16, chassisSteelMat, 0, 0.415, 1.42, 0, 0, Math.PI / 2);
    addCyl(pickupGroup, 0.036, 0.036, 3.10, 14, chassisSteelMat, 0, 0.45, -0.15, Math.PI / 2, 0, 0);

    // Дифференциалы мостов
    const frontDiff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), chassisSteelMat);
    frontDiff.position.set(0.14, 0.415, -1.72);
    pickupGroup.add(frontDiff);
    const rearDiff = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), chassisSteelMat);
    rearDiff.position.set(0, 0.415, 1.42);
    pickupGroup.add(rearDiff);

    // Передняя наклонная бронезащита днища / картера (skid plate)
    addBeveledArmorPlate(pickupGroup, 1.24, 0.032, 0.72, armorPlateMat, 0, 0.49, -2.42, 0.34, 0, 0);
    [-0.42, 0, 0.42].forEach((rx) => {
      addBox(pickupGroup, 0.024, 0.036, 0.62, darkMetalMat, rx, 0.47, -2.42, 0.34, 0, 0);
    });
    bodyBolts.addLine(-0.52, 0.56, -2.68, 0.52, 0.56, -2.68, 5, Math.PI / 2 - 0.34, 0, 0, 1.0);

    // Силовые стальные пороги (Rock Sliders) с трубами защиты
    [-1, 1].forEach((sideSign) => {
      addBeveledArmorPlate(pickupGroup, 0.14, 0.065, 1.18, darkMetalMat, sideSign * 0.94, 0.62, -0.52, 0, 0, 0);
      addBentTube(
        pickupGroup,
        [
          new THREE.Vector3(sideSign * 0.90, 0.61, -1.11),
          new THREE.Vector3(sideSign * 1.03, 0.61, -1.02),
          new THREE.Vector3(sideSign * 1.03, 0.61, -0.10),
          new THREE.Vector3(sideSign * 0.90, 0.61, 0.035)
        ],
        0.026,
        armorPlateMat,
        16,
        false
      );
      [-.963, -.164].forEach((bz) => {
        addBox(pickupGroup, 0.44, 0.045, 0.055, chassisSteelMat, sideSign * 0.68, 0.56, bz);
      });
    });

    // Выхлопная труба (усиленная)
    addBentTube(
      pickupGroup,
      [
        new THREE.Vector3(0.46, 0.46, 1.40),
        new THREE.Vector3(0.54, 0.48, 2.02),
        new THREE.Vector3(0.62, 0.46, 2.48)
      ],
      0.032,
      chassisSteelMat,
      14,
      false
    );

    // === КОЛЁСА И БРОНИРОВАННЫЕ РАСШИРИТЕЛИ АРОК ===
    const wheelGroups = [];
    const wheelSpecs = [
      { x: -0.84, y: 0.415, z: -1.72, left: true },
      { x: 0.84, y: 0.415, z: -1.72, left: false },
      { x: -0.84, y: 0.415, z: 1.42, left: true },
      { x: 0.84, y: 0.415, z: 1.42, left: false }
    ];

    wheelSpecs.forEach(({ x, y, z, left }) => {
      const wheel = createTacticalBeadlockWheel(
        tireTreadMat,
        rubberMat,
        alloyRimMat,
        darkMetalMat,
        boltSteelMat,
        left
      );
      wheel.position.set(x, y, z);
      wheel.userData.suspension = {
        localX: x,
        localZ: z,
        restY: y,
        restSteeringY: wheel.rotation.y,
        radius: 0.415,
        front: z < 0,
        left: x < 0
      };
      pickupGroup.add(wheel);
      wheelGroups.push(wheel);

      addRoundedBox(pickupGroup,.29,.23,.023,.006,rubberMat,x,.363,z+.51,0,0,0,2);
    });
    bodyBolts.build();

    // === САЛОН И ИНТЕРЬЕР ===
    [-0.43, 0.43].forEach((fx) => {
      addRoundedBox(pickupGroup, 0.52, 0.014, 0.56, 0.005, rubberMat, fx, 0.755, -1.04, 0, 0, 0, 2);
    });

    addRoundedBox(pickupGroup, 0.075, 0.014, 0.055, 0.004, chromeMat, -0.46, 0.79, -1.32, 0.35, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.042, 0.014, 0.11, 0.004, rubberMat, -0.37, 0.80, -1.31, 0.25, 0, 0, 2);

    addBox(pickupGroup,1.14,.68,.06,interiorDarkMat,0,1.06,-1.48);
    addBox(pickupGroup,1.627,.64,.044,interiorDarkMat,0,1.057,.085);

    const driverSeat = createDetailedSeat(seatFabricMat, interiorDarkMat, chassisSteelMat, chromeMat);
    driverSeat.position.set(-0.43, 0.75, -0.64);
    pickupGroup.add(driverSeat);

    const passSeat = createDetailedSeat(seatFabricMat, interiorDarkMat, chassisSteelMat, chromeMat);
    passSeat.position.set(0.43, 0.75, -0.64);
    pickupGroup.add(passSeat);

    addRoundedBox(pickupGroup, 1.56, 0.11, 0.44, 0.024, interiorDarkMat, 0, 0.80, -0.26, 0, 0, 0, 3);
    addRoundedBox(pickupGroup, 1.48, 0.05, 0.40, 0.014, seatFabricMat, 0, 0.85, -0.26, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 1.56, 0.34, 0.09, 0.022, interiorDarkMat, 0, 0.98, -0.13, 0.12, 0, 0, 3);
    [-0.45, 0.45].forEach((hrx) => {
      addRoundedBox(pickupGroup, 0.20, 0.11, 0.06, 0.020, interiorDarkMat, hrx, 1.18, -0.14, 0, 0, 0, 2);
    });

    addRoundedBox(pickupGroup, 0.24, 0.20, 0.94, 0.024, interiorDarkMat, 0, 0.85, -0.84, 0, 0, 0, 3);
    addRoundedBox(pickupGroup, 0.22, 0.055, 0.28, 0.018, seatFabricMat, 0, 0.97, -0.52, 0, 0, 0, 3);

    addCyl(pickupGroup, 0.032, 0.054, 0.075, 16, rubberMat, 0, 0.97, -0.96, 0, 0, 0);
    addCyl(pickupGroup, 0.012, 0.014, 0.11, 12, chromeMat, 0, 1.03, -0.96, -0.12, 0, 0);
    addRoundedBox(pickupGroup, 0.046, 0.062, 0.056, 0.016, interiorDarkMat, 0, 1.09, -0.955, 0, 0, 0, 3);

    addBentTube(
      pickupGroup,
      [
        new THREE.Vector3(-0.14, 0.94, -0.78),
        new THREE.Vector3(-0.15, 0.99, -0.66),
        new THREE.Vector3(-0.16, 1.03, -0.54)
      ],
      0.014,
      rubberMat,
      10,
      true
    );

    addRoundedBox(pickupGroup, 1.66, 0.28, 0.34, 0.032, interiorDarkMat, 0, 1.22, -1.34, 0, 0, 0, 4);
    addRoundedBox(pickupGroup, 0.44, 0.08, 0.18, 0.020, interiorDarkMat, -0.43, 1.37, -1.24, 0.12, 0, 0, 3);

    addRoundedBox(pickupGroup, 0.28, 0.24, 0.14, 0.018, darkMetalMat, 0, 1.18, -1.22, -0.14, 0, 0, 3);
    addRoundedBox(pickupGroup, 0.22, 0.11, 0.016, 0.005, dashGaugeMat, 0, 1.23, -1.155, -0.14, 0, 0, 2);
    [-0.075, 0.075].forEach((kx) => {
      addCyl(pickupGroup, 0.018, 0.018, 0.022, 16, chromeMat, kx, 1.12, -1.165, Math.PI / 2 - 0.14, 0, 0);
    });

    [-0.68, -0.18, 0.18, 0.68].forEach((vx) => {
      addRoundedBox(pickupGroup, 0.10, 0.046, 0.024, 0.008, darkMetalMat, vx, 1.31, -1.21, -0.12, 0, 0, 2);
    });

    const gaugePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.13), dashGaugeMat);
    gaugePlane.position.set(-0.43, 1.33, -1.175);
    gaugePlane.rotation.x = -0.18;
    pickupGroup.add(gaugePlane);

    const steeringWheel = createSteeringWheel(rubberMat, interiorDarkMat, darkMetalMat, chromeMat);
    steeringWheel.position.set(-0.43, 1.25, -1.04);
    steeringWheel.rotation.x = 0.34;
    pickupGroup.add(steeringWheel);
    PVO.fleetBody(pickupGroup,false,{
      paint:camoMat,black:darkMetalMat,glass:glassMat,liner:bedLinerMat,mirror:mirrorGlassMat
    },wheelGroups);

    const model = {
      group: pickupGroup,
      wheelGroups,
      suspensionAxes: { pitch: 'x', roll: 'z' },
      materials: {
        camoMat,
        armorPlateMat,
        darkMetalMat,
        rubberMat,
        alloyRimMat,
        glassMat
      }
    };

    model.attachMachineGun = function (machineGun) {
      if (model.turret) return model;

      const turret = {
        base: machineGun.turretBase,
        yaw: machineGun.turretYaw,
        pitch: machineGun.turretPitch,
        muzzle: machineGun.muzzleFlashMeshes[0],
        setAim(yawRad, pitchRad) {
          if (typeof yawRad === 'number') {
            turret.yaw.rotation.y = yawRad;
          }
          if (typeof pitchRad === 'number') {
            turret.pitch.rotation.x = Math.max(-0.26, Math.min(1.14, pitchRad));
          }
        }
      };
      const collisionSystem = createPickupCollisionSystem(pickupGroup, turret.yaw);

      pickupGroup.userData.turret = turret;
      pickupGroup.userData.colliders = collisionSystem.colliders;
      pickupGroup.userData.colliderMeshes = collisionSystem.meshes;
      pickupGroup.userData.updateColliders = collisionSystem.update;
      pickupGroup.userData.checkSphereCollision = collisionSystem.checkSphere;
      pickupGroup.userData.checkBoxCollision = collisionSystem.checkBox;
      pickupGroup.userData.resolveCollision = collisionSystem.resolveSphere;

      model.turret = turret;
      model.colliders = collisionSystem.colliders;
      model.colliderMeshes = collisionSystem.meshes;
      model.updateColliders = collisionSystem.update;
      model.checkSphereCollision = collisionSystem.checkSphere;
      model.checkBoxCollision = collisionSystem.checkBox;
      model.resolveCollision = collisionSystem.resolveSphere;
      model.getWorldBoundingBox = collisionSystem.getWorldBoundingBox;
      return model;
    };

    return model;
  };
})(window.PVO);
