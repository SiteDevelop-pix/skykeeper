window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  // Генератор и кэш 4K (4096x4096) PBR-текстур для максимальной чёткости деталей вблизи
  function getOrCreate4KPickupTextures() {
    if (PVO._pickup4kTextures) {
      return PVO._pickup4kTextures;
    }

    const SIZE_4K = 4096;
    const TILE = 512;

    function configureTex(canvas, repeatX, repeatY, isSRGB) {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 1, repeatY || 1);
      tex.anisotropy = 16;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      if (isSRGB && THREE.SRGBColorSpace) {
        tex.colorSpace = THREE.SRGBColorSpace;
      }
      tex.needsUpdate = true;
      return tex;
    }

    // Детерминированный ГПСЧ для воспроизводимого рисунка камуфляжа и царапин
    let seed = 133742;
    function rand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    // 1. 4K Тактический камуфляж + микроцарапины и заклёпки (Diffuse + Bump + Roughness)
    const paintDiffCanvas = document.createElement('canvas');
    paintDiffCanvas.width = SIZE_4K;
    paintDiffCanvas.height = SIZE_4K;
    const pCtx = paintDiffCanvas.getContext('2d');

    const paintBumpCanvas = document.createElement('canvas');
    paintBumpCanvas.width = SIZE_4K;
    paintBumpCanvas.height = SIZE_4K;
    const pbCtx = paintBumpCanvas.getContext('2d');

    const paintRoughCanvas = document.createElement('canvas');
    paintRoughCanvas.width = SIZE_4K;
    paintRoughCanvas.height = SIZE_4K;
    const prCtx = paintRoughCanvas.getContext('2d');

    // Базовый оливково-хаки цвет
    pCtx.fillStyle = '#3f4a36';
    pCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    pbCtx.fillStyle = '#808080';
    pbCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    prCtx.fillStyle = '#9e9e9e';
    prCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    // Пятна многослойного камуфляжа
    const camoPalette = ['#2d3527', '#4e5940', '#232820', '#5a6149', '#353d2e'];
    for (let i = 0; i < 240; i++) {
      const cx = rand() * SIZE_4K;
      const cy = rand() * SIZE_4K;
      const rx = 140 + rand() * 380;
      const ry = 90 + rand() * 260;
      const rot = rand() * Math.PI * 2;
      const col = camoPalette[Math.floor(rand() * camoPalette.length)];

      // Рисуем с повторением на границах для бесшовности
      for (let ox = -SIZE_4K; ox <= SIZE_4K; ox += SIZE_4K) {
        for (let oy = -SIZE_4K; oy <= SIZE_4K; oy += SIZE_4K) {
          if (cx + ox < -600 || cx + ox > SIZE_4K + 600 || cy + oy < -600 || cy + oy > SIZE_4K + 600) continue;
          pCtx.save();
          pCtx.translate(cx + ox, cy + oy);
          pCtx.rotate(rot);
          pCtx.beginPath();
          const pts = 9;
          for (let k = 0; k < pts; k++) {
            const a = (k / pts) * Math.PI * 2;
            const rMod = 0.72 + 0.45 * Math.sin(k * 2.3 + i);
            const px = Math.cos(a) * rx * rMod;
            const py = Math.sin(a) * ry * rMod;
            if (k === 0) pCtx.moveTo(px, py);
            else pCtx.quadraticCurveTo(px * 0.9, py * 1.1, px, py);
          }
          pCtx.closePath();
          pCtx.fillStyle = col;
          pCtx.fill();
          pCtx.restore();
        }
      }
    }

    // Микрозерно краски через тайл 512x512
    const grainTile = document.createElement('canvas');
    grainTile.width = TILE;
    grainTile.height = TILE;
    const gCtx = grainTile.getContext('2d');
    const gImg = gCtx.createImageData(TILE, TILE);
    for (let i = 0; i < gImg.data.length; i += 4) {
      const v = 120 + Math.floor((rand() - 0.5) * 34);
      gImg.data[i] = v;
      gImg.data[i + 1] = v;
      gImg.data[i + 2] = v;
      gImg.data[i + 3] = 36;
    }
    gCtx.putImageData(gImg, 0, 0);
    const grainPattern = pCtx.createPattern(grainTile, 'repeat');
    pCtx.fillStyle = grainPattern;
    pCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    pbCtx.fillStyle = grainPattern;
    pbCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    // Боевые потёртости, царапины до металла и грязевые брызги
    for (let i = 0; i < 650; i++) {
      const x1 = rand() * SIZE_4K;
      const y1 = rand() * SIZE_4K;
      const len = 18 + rand() * 140;
      const ang = (rand() - 0.5) * 0.6;
      const x2 = x1 + Math.cos(ang) * len;
      const y2 = y1 + Math.sin(ang) * len;

      pCtx.strokeStyle = rand() > 0.35 ? 'rgba(135, 145, 138, 0.24)' : 'rgba(30, 34, 28, 0.32)';
      pCtx.lineWidth = 1.2 + rand() * 2.4;
      pCtx.beginPath();
      pCtx.moveTo(x1, y1);
      pCtx.lineTo(x2, y2);
      pCtx.stroke();

      pbCtx.strokeStyle = 'rgba(45, 45, 45, 0.55)';
      pbCtx.lineWidth = 2.0;
      pbCtx.beginPath();
      pbCtx.moveTo(x1, y1);
      pbCtx.lineTo(x2, y2);
      pbCtx.stroke();

      prCtx.strokeStyle = 'rgba(70, 70, 70, 0.5)';
      prCtx.lineWidth = 2.5;
      prCtx.beginPath();
      prCtx.moveTo(x1, y1);
      prCtx.lineTo(x2, y2);
      prCtx.stroke();
    }

    // Технологические швы и заклёпки
    pCtx.strokeStyle = 'rgba(20, 24, 18, 0.42)';
    pCtx.lineWidth = 4;
    pbCtx.strokeStyle = 'rgba(35, 35, 35, 0.75)';
    pbCtx.lineWidth = 5;
    for (let g = 512; g < SIZE_4K; g += 1024) {
      pCtx.beginPath();
      pCtx.moveTo(g, 0);
      pCtx.lineTo(g, SIZE_4K);
      pCtx.stroke();

      pbCtx.beginPath();
      pbCtx.moveTo(g, 0);
      pbCtx.lineTo(g, SIZE_4K);
      pbCtx.stroke();

      for (let r = 64; r < SIZE_4K; r += 128) {
        pbCtx.fillStyle = '#d4d4d4';
        pbCtx.beginPath();
        pbCtx.arc(g - 18, r, 5, 0, Math.PI * 2);
        pbCtx.arc(g + 18, r, 5, 0, Math.PI * 2);
        pbCtx.fill();
      }
    }

    // 2. 4K Глубокий чёрный внедорожный протектор (Mud-Terrain)
    const tireDiffCanvas = document.createElement('canvas');
    tireDiffCanvas.width = SIZE_4K;
    tireDiffCanvas.height = SIZE_4K;
    const tdCtx = tireDiffCanvas.getContext('2d');

    const tireBumpCanvas = document.createElement('canvas');
    tireBumpCanvas.width = SIZE_4K;
    tireBumpCanvas.height = SIZE_4K;
    const tbCtx = tireBumpCanvas.getContext('2d');

    tdCtx.fillStyle = '#0d0f11';
    tdCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    tbCtx.fillStyle = '#1e1e1e';
    tbCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    const rows = 32;
    const rowH = SIZE_4K / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const stagger = (r % 2) * (rowH * 0.45);

      // Левые и правые шашки протектора (ёлочка)
      [
        { x: 180, w: 1550, skew: 190 },
        { x: 2360, w: 1550, skew: -190 }
      ].forEach((side) => {
        tdCtx.fillStyle = '#181b1f';
        tbCtx.fillStyle = '#efefef';

        tdCtx.beginPath();
        tdCtx.moveTo(side.x, y + 14 + stagger * 0.2);
        tdCtx.lineTo(side.x + side.w, y + 14 + side.skew);
        tdCtx.lineTo(side.x + side.w, y + rowH - 18 + side.skew);
        tdCtx.lineTo(side.x, y + rowH - 18 + stagger * 0.2);
        tdCtx.closePath();
        tdCtx.fill();

        tbCtx.beginPath();
        tbCtx.moveTo(side.x, y + 14 + stagger * 0.2);
        tbCtx.lineTo(side.x + side.w, y + 14 + side.skew);
        tbCtx.lineTo(side.x + side.w, y + rowH - 18 + side.skew);
        tbCtx.lineTo(side.x, y + rowH - 18 + stagger * 0.2);
        tbCtx.closePath();
        tbCtx.fill();

        // Ламели (тонкие прорези на шашках)
        tbCtx.strokeStyle = '#3a3a3a';
        tbCtx.lineWidth = 6;
        tbCtx.beginPath();
        tbCtx.moveTo(side.x + 120, y + rowH * 0.5);
        tbCtx.lineTo(side.x + side.w - 120, y + rowH * 0.5 + side.skew * 0.85);
        tbCtx.stroke();
      });

      // Центральные грунтозацепы
      const cx = r % 2 === 0 ? 1790 : 1960;
      tdCtx.fillStyle = '#1a1d21';
      tdCtx.fillRect(cx, y + 16, 340, rowH - 30);
      tbCtx.fillStyle = '#f5f5f5';
      tbCtx.fillRect(cx, y + 16, 340, rowH - 30);
    }

    // 3. 4K Воронёный металл / сатиновый чёрный сплав (для дисков, бамперов, пулемёта)
    const metalDiffCanvas = document.createElement('canvas');
    metalDiffCanvas.width = SIZE_4K;
    metalDiffCanvas.height = SIZE_4K;
    const mdCtx = metalDiffCanvas.getContext('2d');

    const metalBumpCanvas = document.createElement('canvas');
    metalBumpCanvas.width = SIZE_4K;
    metalBumpCanvas.height = SIZE_4K;
    const mbCtx = metalBumpCanvas.getContext('2d');

    mdCtx.fillStyle = '#1f2327';
    mdCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    mbCtx.fillStyle = '#808080';
    mbCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    // Направленная шлифовка металла
    for (let i = 0; i < 3200; i++) {
      const y = rand() * SIZE_4K;
      const x = rand() * SIZE_4K;
      const w = 80 + rand() * 520;
      const bright = rand() > 0.5;
      mdCtx.fillStyle = bright ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
      mdCtx.fillRect(x, y, w, 2);
      mbCtx.fillStyle = bright ? 'rgba(210,210,210,0.08)' : 'rgba(50,50,50,0.08)';
      mbCtx.fillRect(x, y, w, 2);
    }

    // 4. 4K Защитное покрытие кузова (Raptor Liner + рифлёный алюминий)
    const bedDiffCanvas = document.createElement('canvas');
    bedDiffCanvas.width = SIZE_4K;
    bedDiffCanvas.height = SIZE_4K;
    const bdCtx = bedDiffCanvas.getContext('2d');

    const bedBumpCanvas = document.createElement('canvas');
    bedBumpCanvas.width = SIZE_4K;
    bedBumpCanvas.height = SIZE_4K;
    const bbCtx = bedBumpCanvas.getContext('2d');

    bdCtx.fillStyle = '#16181a';
    bdCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    bbCtx.fillStyle = '#606060';
    bbCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    const step = 64;
    for (let y = 0; y < SIZE_4K; y += step) {
      for (let x = 0; x < SIZE_4K; x += step) {
        const diag = ((x + y) / step) % 2 === 0;
        bdCtx.save();
        bdCtx.translate(x + step * 0.5, y + step * 0.5);
        bdCtx.rotate(diag ? Math.PI / 4 : -Math.PI / 4);
        bdCtx.fillStyle = '#24282c';
        bdCtx.fillRect(-18, -5, 36, 10);
        bdCtx.restore();

        bbCtx.save();
        bbCtx.translate(x + step * 0.5, y + step * 0.5);
        bbCtx.rotate(diag ? Math.PI / 4 : -Math.PI / 4);
        bbCtx.fillStyle = '#e6e6e6';
        bbCtx.fillRect(-18, -5, 36, 10);
        bbCtx.restore();
      }
    }

    // 5. 4K Ткань Cordura и перфорированная кожа салона
    const seatDiffCanvas = document.createElement('canvas');
    seatDiffCanvas.width = SIZE_4K;
    seatDiffCanvas.height = SIZE_4K;
    const sdCtx = seatDiffCanvas.getContext('2d');

    const seatBumpCanvas = document.createElement('canvas');
    seatBumpCanvas.width = SIZE_4K;
    seatBumpCanvas.height = SIZE_4K;
    const sbCtx = seatBumpCanvas.getContext('2d');

    sdCtx.fillStyle = '#25292b';
    sdCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    sbCtx.fillStyle = '#757575';
    sbCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    const weaveTile = document.createElement('canvas');
    weaveTile.width = 64;
    weaveTile.height = 64;
    const wCtx = weaveTile.getContext('2d');
    wCtx.fillStyle = '#2e3336';
    wCtx.fillRect(0, 0, 30, 30);
    wCtx.fillRect(32, 32, 30, 30);
    wCtx.fillStyle = '#1b1e20';
    wCtx.fillRect(32, 0, 30, 30);
    wCtx.fillRect(0, 32, 30, 30);

    const weavePat = sdCtx.createPattern(weaveTile, 'repeat');
    sdCtx.fillStyle = weavePat;
    sdCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    sbCtx.fillStyle = weavePat;
    sbCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);

    // 6. 4K Армейские патронные ящики со штампами 12.7x108
    const crateDiffCanvas = document.createElement('canvas');
    crateDiffCanvas.width = SIZE_4K;
    crateDiffCanvas.height = SIZE_4K;
    const cdCtx = crateDiffCanvas.getContext('2d');

    cdCtx.fillStyle = '#474f35';
    cdCtx.fillRect(0, 0, SIZE_4K, SIZE_4K);
    cdCtx.strokeStyle = '#272c1d';
    cdCtx.lineWidth = 28;
    cdCtx.strokeRect(40, 40, SIZE_4K - 80, SIZE_4K - 80);
    cdCtx.fillStyle = '#d6cf9e';
    cdCtx.font = 'bold 260px monospace';
    cdCtx.textAlign = 'center';
    cdCtx.fillText('12.7 x 108 MM', SIZE_4K * 0.5, SIZE_4K * 0.44);
    cdCtx.font = 'bold 170px monospace';
    cdCtx.fillText('API-T / PVO-DEFENSE', SIZE_4K * 0.5, SIZE_4K * 0.62);

    PVO._pickup4kTextures = {
      paintDiff: configureTex(paintDiffCanvas, 0.55, 0.55, true),
      paintBump: configureTex(paintBumpCanvas, 0.55, 0.55, false),
      paintRough: configureTex(paintRoughCanvas, 0.55, 0.55, false),
      tireDiff: configureTex(tireDiffCanvas, 1, 2, true),
      tireBump: configureTex(tireBumpCanvas, 1, 2, false),
      metalDiff: configureTex(metalDiffCanvas, 1, 1, true),
      metalBump: configureTex(metalBumpCanvas, 1, 1, false),
      bedDiff: configureTex(bedDiffCanvas, 2, 2, true),
      bedBump: configureTex(bedBumpCanvas, 2, 2, false),
      seatDiff: configureTex(seatDiffCanvas, 4, 4, true),
      seatBump: configureTex(seatBumpCanvas, 4, 4, false),
      crateDiff: configureTex(crateDiffCanvas, 1, 1, true)
    };

    return PVO._pickup4kTextures;
  }

  PVO.createPickupModel = function (options) {
    const {
      scene,
      baseHeight = 0,
      textures = {},
      pickupTextures: pTex = {}
    } = options || {};

    const tex4k = getOrCreate4KPickupTextures();

    // Безопасные хелперы размещения примитивов
    const addBox = options && options.addBox
      ? options.addBox
      : function (parent, w, h, d, mat, x, y, z, rx, ry, rz) {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
          mesh.position.set(x || 0, y || 0, z || 0);
          if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          parent.add(mesh);
          return mesh;
        };

    const addCyl = options && options.addCyl
      ? options.addCyl
      : function (parent, rt, rb, h, segs, mat, x, y, z, rx, ry, rz) {
          const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs || 16), mat);
          mesh.position.set(x || 0, y || 0, z || 0);
          if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          parent.add(mesh);
          return mesh;
        };

    // Скруглённый параллелепипед со снятыми фасками по всем 12 рёбрам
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
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }

    // Изогнутая металлическая труба по 3D-сплайну с закруглёнными торцами
    function addBentTube(parent, pts, radius, mat, tubularSegs, capEnds) {
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, tubularSegs || 28, radius, 12, false);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);

      if (capEnds) {
        const capGeo = new THREE.SphereGeometry(radius, 12, 10);
        [pts[0], pts[pts.length - 1]].forEach((p) => {
          const cap = new THREE.Mesh(capGeo, mat);
          cap.position.copy(p);
          parent.add(cap);
        });
      }
      return mesh;
    }

    // Скульптурная панель кузова (крыло или борт) с полукруглой аркой, плавной поясной линией и толстыми фасками
    function createSculptedSidePanel(cfg) {
      const {
        zStart,
        zEnd,
        yBottom,
        yTopFront,
        yTopRear,
        archZ,
        archY,
        archR,
        thickness,
        bevelSize = 0.022,
        bevelThickness = 0.026,
        roundFrontNose = false,
        roundRearCorner = false,
        mat
      } = cfg;

      const shape = new THREE.Shape();
      const frontR = roundFrontNose ? 0.09 : 0.02;
      const rearR = roundRearCorner ? 0.07 : 0.02;

      shape.moveTo(zStart + frontR, yBottom);

      const aLeft = archZ - archR;
      const aRight = archZ + archR;

      if (aLeft > zStart + frontR) {
        shape.lineTo(aLeft, yBottom);
      }

      // Плавная полукруглая колёсная арка (36 шагов)
      const steps = 36;
      for (let i = 0; i <= steps; i++) {
        const ang = Math.PI - (i / steps) * Math.PI;
        const pz = archZ + Math.cos(ang) * archR;
        const py = archY + Math.sin(ang) * archR;
        if (py >= yBottom) {
          shape.lineTo(pz, py);
        }
      }

      if (aRight < zEnd - rearR) {
        shape.lineTo(aRight, yBottom);
      }

      shape.lineTo(zEnd - rearR, yBottom);
      shape.quadraticCurveTo(zEnd, yBottom, zEnd, yBottom + rearR);
      shape.lineTo(zEnd, yTopRear - rearR);
      shape.quadraticCurveTo(zEnd, yTopRear, zEnd - rearR, yTopRear);

      // Плавная изогнутая верхняя линия крыла/борта
      const zMid = (zStart + zEnd) * 0.5;
      const yTopMid = (yTopFront + yTopRear) * 0.5 + 0.014;
      shape.quadraticCurveTo(zMid, yTopMid, zStart + frontR, yTopFront);

      if (roundFrontNose) {
        shape.quadraticCurveTo(zStart, yTopFront, zStart, yTopFront - frontR * 1.4);
        shape.lineTo(zStart, yBottom + frontR);
        shape.quadraticCurveTo(zStart, yBottom, zStart + frontR, yBottom);
      } else {
        shape.lineTo(zStart, yBottom);
      }
      shape.closePath();

      const coreDepth = Math.max(0.01, thickness - bevelThickness * 1.2);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: coreDepth,
        bevelEnabled: true,
        bevelThickness: bevelThickness,
        bevelSize: bevelSize,
        bevelSegments: 5
      });
      geo.rotateY(-Math.PI / 2);
      geo.translate(coreDepth * 0.5, 0, 0);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }

    // Детализированное ЧЁРНОЕ внедорожное колесо с матовой резиной, сатиновым чёрным диском и тормозами
    function createDetailedWheel(
      tireMat,
      sidewallMat,
      blackRimMat,
      darkBoltMat,
      brakeDiscMat,
      caliperMat,
      isLeftSide
    ) {
      const g = new THREE.Group();
      const R = 0.43;
      const W = 0.29;

      // 1. Чёрная внедорожная шина с 4K текстурой протектора
      const tireGeo = new THREE.CylinderGeometry(R, R, W, 40, 1, true);
      tireGeo.rotateZ(Math.PI / 2);
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      tire.receiveShadow = true;
      g.add(tire);

      // 2. Округлые чёрные боковины шины + силовые рёбра жёсткости
      const sidewallTor = new THREE.TorusGeometry(R * 0.78, 0.098, 18, 40);
      sidewallTor.rotateY(Math.PI / 2);
      [-W * 0.25, W * 0.25].forEach((xOff) => {
        const sw = new THREE.Mesh(sidewallTor, sidewallMat);
        sw.position.x = xOff;
        sw.scale.set(0.58, 1.0, 1.0);
        sw.castShadow = true;
        g.add(sw);
      });

      // 3. Боковые плечевые грунтозацепы (шахматный порядок)
      const lugCount = 24;
      for (let i = 0; i < lugCount; i++) {
        const ang = (i / lugCount) * Math.PI * 2;
        const sideSign = i % 2 === 0 ? 1 : -1;
        addRoundedBox(
          g,
          W * 0.44,
          0.024,
          0.044,
          0.006,
          sidewallMat,
          sideSign * (W * 0.25),
          Math.cos(ang) * (R + 0.004),
          Math.sin(ang) * (R + 0.004),
          -ang,
          0,
          0,
          2
        );
      }

      // 4. Чёрный кованый диск (обод + чёрный бэдлок + 6 сдвоенных спиц + ступица + чёрные гайки)
      const rimRadius = R * 0.57;
      const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, W * 0.88, 32, 1, true);
      barrelGeo.rotateZ(Math.PI / 2);
      const barrel = new THREE.Mesh(barrelGeo, blackRimMat);
      g.add(barrel);

      // Чёрный кант бэдлока по краю диска
      const lipGeo = new THREE.TorusGeometry(rimRadius, 0.020, 12, 36);
      lipGeo.rotateY(Math.PI / 2);
      const outerLip = new THREE.Mesh(lipGeo, darkBoltMat);
      outerLip.position.x = W * 0.44;
      g.add(outerLip);

      // Болты по окружности бэдлока
      const beadBoltGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.016, 6);
      beadBoltGeo.rotateZ(Math.PI / 2);
      for (let b = 0; b < 12; b++) {
        const bang = (b / 12) * Math.PI * 2;
        const bBolt = new THREE.Mesh(beadBoltGeo, darkBoltMat);
        bBolt.position.set(
          W * 0.46,
          Math.cos(bang) * rimRadius,
          Math.sin(bang) * rimRadius
        );
        g.add(bBolt);
      }

      // Вентилируемый тормозной диск и суппорт внутри чёрного колеса
      const brakeGeo = new THREE.CylinderGeometry(rimRadius * 0.80, rimRadius * 0.80, 0.024, 28);
      brakeGeo.rotateZ(Math.PI / 2);
      const brakeDisc = new THREE.Mesh(brakeGeo, brakeDiscMat);
      brakeDisc.position.x = -0.02;
      g.add(brakeDisc);

      addRoundedBox(g, 0.062, 0.115, 0.074, 0.012, caliperMat, -0.02, rimRadius * 0.56, 0.05, 0, 0, 0, 2);

      // 6 чёрных сдвоенных спиц диска
      const spokeCount = 6;
      for (let i = 0; i < spokeCount; i++) {
        const ang = (i / spokeCount) * Math.PI * 2;
        addRoundedBox(
          g,
          0.034,
          rimRadius * 0.78,
          0.050,
          0.008,
          blackRimMat,
          W * 0.34,
          Math.cos(ang) * (rimRadius * 0.52),
          Math.sin(ang) * (rimRadius * 0.52),
          -ang,
          0,
          0,
          2
        );
      }

      // Центральная чёрная ступица и 6 чёрных колёсных гаек
      const hubGeo = new THREE.CylinderGeometry(0.068, 0.084, 0.09, 20);
      hubGeo.rotateZ(Math.PI / 2);
      const hub = new THREE.Mesh(hubGeo, blackRimMat);
      hub.position.x = W * 0.36;
      g.add(hub);

      const capGeo = new THREE.CylinderGeometry(0.042, 0.046, 0.036, 18);
      capGeo.rotateZ(Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, darkBoltMat);
      cap.position.x = W * 0.42;
      g.add(cap);

      const lugNutGeo = new THREE.CylinderGeometry(0.010, 0.010, 0.028, 6);
      lugNutGeo.rotateZ(Math.PI / 2);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const nut = new THREE.Mesh(lugNutGeo, darkBoltMat);
        nut.position.set(W * 0.41, Math.cos(ang) * 0.056, Math.sin(ang) * 0.056);
        g.add(nut);
      }

      if (isLeftSide) {
        g.rotation.y = Math.PI;
      }

      return g;
    }

    function createSteeringWheel(rimMat, spokeMat, hubMat, chromeMat) {
      const swGroup = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.020, 16, 36), rimMat);
      swGroup.add(ring);

      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.032, 20), hubMat);
      pad.rotation.x = Math.PI / 2;
      swGroup.add(pad);

      const logo = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.036, 16), chromeMat);
      logo.rotation.x = Math.PI / 2;
      swGroup.add(logo);

      addRoundedBox(swGroup, 0.14, 0.026, 0.016, 0.005, spokeMat, -0.095, -0.015, 0, 0, 0, 0.14, 2);
      addRoundedBox(swGroup, 0.14, 0.026, 0.016, 0.005, spokeMat, 0.095, -0.015, 0, 0, 0, -0.14, 2);
      addRoundedBox(swGroup, 0.034, 0.135, 0.016, 0.005, spokeMat, 0, -0.095, 0, 0, 0, 0, 2);

      return swGroup;
    }

    function createDetailedSeat(fabricMat, bolsterMat, frameMat) {
      const seatGroup = new THREE.Group();

      addBox(seatGroup, 0.035, 0.045, 0.44, frameMat, -0.17, 0.022, 0);
      addBox(seatGroup, 0.035, 0.045, 0.44, frameMat, 0.17, 0.022, 0);

      // Закруглённая подушка сиденья с анатомической боковой поддержкой
      addRoundedBox(seatGroup, 0.44, 0.088, 0.44, 0.024, bolsterMat, 0, 0.085, 0.01, 0, 0, 0, 3);
      addRoundedBox(seatGroup, 0.31, 0.048, 0.40, 0.016, fabricMat, 0, 0.115, 0.01, 0, 0, 0, 3);
      addRoundedBox(seatGroup, 0.072, 0.11, 0.43, 0.022, bolsterMat, -0.20, 0.115, 0.01, 0, 0, 0, 3);
      addRoundedBox(seatGroup, 0.072, 0.11, 0.43, 0.022, bolsterMat, 0.20, 0.115, 0.01, 0, 0, 0, 3);

      const backGroup = new THREE.Group();
      backGroup.position.set(0, 0.12, 0.21);
      backGroup.rotation.x = 0.18;
      seatGroup.add(backGroup);

      addRoundedBox(backGroup, 0.43, 0.50, 0.080, 0.024, bolsterMat, 0, 0.25, 0, 0, 0, 0, 3);
      addRoundedBox(backGroup, 0.29, 0.44, 0.044, 0.014, fabricMat, 0, 0.25, -0.026, 0, 0, 0, 3);
      addRoundedBox(backGroup, 0.072, 0.48, 0.10, 0.022, bolsterMat, -0.195, 0.25, -0.015, 0, 0, 0, 3);
      addRoundedBox(backGroup, 0.072, 0.48, 0.10, 0.022, bolsterMat, 0.195, 0.25, -0.015, 0, 0, 0, 3);

      // Закруглённый подголовник
      addCyl(backGroup, 0.009, 0.009, 0.12, 10, frameMat, -0.09, 0.53, 0);
      addCyl(backGroup, 0.009, 0.009, 0.12, 10, frameMat, 0.09, 0.53, 0);
      addRoundedBox(backGroup, 0.25, 0.15, 0.078, 0.026, bolsterMat, 0, 0.62, -0.008, 0, 0, 0, 3);
      addRoundedBox(backGroup, 0.19, 0.11, 0.042, 0.014, fabricMat, 0, 0.62, -0.032, 0, 0, 0, 3);

      return seatGroup;
    }

    // Дверь со сглаженной штампованной панелью, округлыми зеркалами и трапециевидным стеклом
    function createDetailedDoor(outerMat, innerMat, trimMat, glassMat, handleMat, mirrorGlassMat, sideSign) {
      const door = new THREE.Group();
      const w = 0.074;
      const hLower = 0.70;
      const zFront = -0.63;
      const zBack = 0.63;
      const d = zBack - zFront;

      // Скруглённая наружная филёнка двери с объёмной фаской
      addRoundedBox(door, w, hLower, d, 0.022, outerMat, 0, hLower * 0.5, 0, 0, 0, 0, 4);

      // Аэродинамическая выштамповка и нижний защитный молдинг
      addRoundedBox(door, 0.016, 0.056, d * 0.94, 0.006, trimMat, sideSign * (w * 0.52), 0.18, 0, 0, 0, 0, 2);
      addRoundedBox(door, 0.012, 0.024, d * 0.92, 0.005, outerMat, sideSign * (w * 0.54), 0.52, 0, 0, 0, 0, 2);

      // Внутренняя карта двери и мягкий подлокотник
      addRoundedBox(door, 0.022, hLower * 0.88, d * 0.90, 0.008, innerMat, -sideSign * (w * 0.48), hLower * 0.5, 0, 0, 0, 0, 2);
      addRoundedBox(door, 0.056, 0.058, d * 0.54, 0.018, innerMat, -sideSign * (w * 0.68), 0.44, 0.04, 0, 0, 0, 3);
      addRoundedBox(door, 0.034, 0.12, d * 0.44, 0.010, trimMat, -sideSign * (w * 0.58), 0.18, -0.08, 0, 0, 0, 2);
      addRoundedBox(door, 0.022, 0.032, 0.13, 0.008, handleMat, -sideSign * (w * 0.62), 0.56, 0.24, 0, 0, 0, 2);

      // Наружная скруглённая ручка двери
      addRoundedBox(door, 0.018, 0.068, 0.19, 0.007, trimMat, sideSign * (w * 0.50), 0.57, 0.36, 0, 0, 0, 2);
      addRoundedBox(door, 0.028, 0.028, 0.15, 0.009, handleMat, sideSign * (w * 0.64), 0.57, 0.36, 0, 0, 0, 3);

      // Уплотнитель подоконной линии
      addRoundedBox(door, w * 1.04, 0.026, d * 0.96, 0.008, trimMat, 0, hLower, 0, 0, 0, 0, 2);

      // Верхняя скруглённая рамка окна
      const yTop = 1.32;
      const zFrontTop = -0.28;
      const dz = zFrontTop - zFront;
      const dy = yTop - hLower;
      const slantLen = Math.hypot(dz, dy);
      const slantAng = Math.atan2(dz, dy);

      addRoundedBox(
        door,
        w * 0.72,
        slantLen,
        0.050,
        0.014,
        outerMat,
        0,
        (hLower + yTop) * 0.5,
        (zFront + zFrontTop) * 0.5,
        slantAng,
        0,
        0,
        3
      );
      addRoundedBox(door, w * 0.72, dy, 0.058, 0.014, outerMat, 0, (hLower + yTop) * 0.5, zBack - 0.025, 0, 0, 0, 3);
      const topLen = zBack - zFrontTop;
      addRoundedBox(door, w * 0.72, 0.046, topLen, 0.014, outerMat, 0, yTop - 0.018, (zFrontTop + zBack) * 0.5, 0, 0, 0, 3);

      // Боковое стекло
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

      // Обтекаемое боковое зеркало заднего вида
      addRoundedBox(door, 0.034, 0.11, 0.11, 0.010, trimMat, sideSign * (w * 0.35), hLower + 0.06, zFront + 0.09, 0, 0, 0, 2);
      addBentTube(
        door,
        [
          new THREE.Vector3(sideSign * 0.03, hLower + 0.07, zFront + 0.09),
          new THREE.Vector3(sideSign * 0.11, hLower + 0.095, zFront + 0.10),
          new THREE.Vector3(sideSign * 0.18, hLower + 0.11, zFront + 0.09)
        ],
        0.017,
        trimMat,
        10,
        false
      );
      addRoundedBox(door, 0.15, 0.155, 0.092, 0.032, trimMat, sideSign * 0.215, hLower + 0.11, zFront + 0.09, 0, 0, 0, 4);
      addRoundedBox(door, 0.122, 0.126, 0.010, 0.004, mirrorGlassMat, sideSign * 0.215, hLower + 0.11, zFront + 0.136, 0, 0, 0, 2);

      return door;
    }

    function createRadiatorGrille(frameMat, meshMat, slatMat, emblemMat) {
      const grille = new THREE.Group();
      const w = 1.14;
      const h = 0.34;
      const t = 0.062;

      // Скруглённая рамка решётки радиатора (ExtrudeGeometry со скруглёнными углами)
      const outerShape = new THREE.Shape();
      const hw = w * 0.5;
      const hh = h * 0.5;
      const cr = 0.055;
      outerShape.moveTo(-hw + cr, -hh);
      outerShape.lineTo(hw - cr, -hh);
      outerShape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
      outerShape.lineTo(hw, hh - cr);
      outerShape.quadraticCurveTo(hw, hh, hw - cr, hh);
      outerShape.lineTo(-hw + cr, hh);
      outerShape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
      outerShape.lineTo(-hw, -hh + cr);
      outerShape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);

      const holePath = new THREE.Path();
      const ihw = hw - 0.044;
      const ihh = hh - 0.040;
      const icr = 0.036;
      holePath.moveTo(-ihw + icr, -ihh);
      holePath.lineTo(ihw - icr, -ihh);
      holePath.quadraticCurveTo(ihw, -ihh, ihw, -ihh + icr);
      holePath.lineTo(ihw, ihh - icr);
      holePath.quadraticCurveTo(ihw, ihh, ihw - icr, ihh);
      holePath.lineTo(-ihw + icr, ihh);
      holePath.quadraticCurveTo(-ihw, ihh, -ihw, ihh - icr);
      holePath.lineTo(-ihw, -ihh + icr);
      holePath.quadraticCurveTo(-ihw, -ihh, -ihw + icr, -ihh);
      outerShape.holes.push(holePath);

      const frameGeo = new THREE.ExtrudeGeometry(outerShape, {
        depth: t * 0.7,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.012,
        bevelSegments: 4
      });
      frameGeo.center();
      const frameMesh = new THREE.Mesh(frameGeo, frameMat);
      frameMesh.castShadow = true;
      grille.add(frameMesh);

      const meshPlane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.07), meshMat);
      meshPlane.rotation.y = Math.PI;
      meshPlane.position.set(0, 0, 0.008);
      grille.add(meshPlane);

      for (let i = 0; i < 4; i++) {
        const frac = (i + 0.5) / 4 - 0.5;
        addRoundedBox(grille, w - 0.09, 0.022, 0.036, 0.008, slatMat, 0, frac * (h - 0.09), -0.008, 0, 0, 0, 2);
      }

      addRoundedBox(grille, 0.028, h - 0.07, 0.034, 0.008, slatMat, 0, 0, -0.005, 0, 0, 0, 2);
      const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.022, 24), emblemMat);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(0, 0, -0.026);
      grille.add(badge);

      return grille;
    }

    // Одиночный крупнокалиберный пулемёт 12.7 мм (типа ДШКМ / НСВ «Утёс» / M2HB) на тумбовой турели
    function createSingleHMG127Turret(gunMetalMat, darkArmorMat, brassMat, ammoBoxMat, rubberMat, sightMat) {
      const turretBaseGroup = new THREE.Group();
      turretBaseGroup.name = 'pickup_turret_base';

      // 1. Опорная плита и тумба в центре кузова
      addCyl(turretBaseGroup, 0.25, 0.27, 0.032, 28, darkArmorMat, 0, 0.016, 0);
      for (let b = 0; b < 8; b++) {
        const ang = (b / 8) * Math.PI * 2;
        addCyl(turretBaseGroup, 0.011, 0.011, 0.024, 6, gunMetalMat, Math.cos(ang) * 0.21, 0.036, Math.sin(ang) * 0.21);
      }

      // Центральная стойка с 4 косынками жёсткости
      addCyl(turretBaseGroup, 0.075, 0.092, 0.78, 24, darkArmorMat, 0, 0.41, 0);
      for (let g = 0; g < 4; g++) {
        const ang = (g / 4) * Math.PI * 2 + Math.PI / 4;
        const gusset = addRoundedBox(turretBaseGroup, 0.018, 0.24, 0.14, 0.004, darkArmorMat, 0, 0.14, 0, 0, 0, 0, 2);
        gusset.position.set(Math.cos(ang) * 0.11, 0.14, Math.sin(ang) * 0.11);
        gusset.rotation.y = -ang + Math.PI / 2;
      }

      // Поворотный погон турели
      addCyl(turretBaseGroup, 0.135, 0.135, 0.045, 28, gunMetalMat, 0, 0.81, 0);
      addCyl(turretBaseGroup, 0.115, 0.115, 0.028, 28, darkArmorMat, 0, 0.845, 0);

      // 2. Поворотная люлька (азимут Y)
      const turretYawGroup = new THREE.Group();
      turretYawGroup.name = 'pickup_turret_yaw';
      turretYawGroup.position.set(0, 0.86, 0);
      turretBaseGroup.add(turretYawGroup);

      // U-образный вертлюг (вилка люльки)
      addRoundedBox(turretYawGroup, 0.24, 0.036, 0.16, 0.012, darkArmorMat, 0, 0.02, 0, 0, 0, 0, 3);
      addRoundedBox(turretYawGroup, 0.032, 0.24, 0.12, 0.012, darkArmorMat, -0.105, 0.14, 0, 0, 0, 0, 3);
      addRoundedBox(turretYawGroup, 0.032, 0.24, 0.12, 0.012, darkArmorMat, 0.105, 0.14, 0, 0, 0, 0, 3);
      // Цапфы оси возвышения
      addCyl(turretYawGroup, 0.024, 0.024, 0.26, 16, gunMetalMat, 0, 0.23, 0, 0, 0, Math.PI / 2);

      // Закруглённый бронещиток (ExtrudeGeometry с вырезом под пулемёт и прицел)
      const shieldShape = new THREE.Shape();
      shieldShape.moveTo(-0.32, -0.12);
      shieldShape.lineTo(-0.08, -0.12);
      shieldShape.lineTo(-0.08, 0.08);
      shieldShape.lineTo(0.08, 0.08);
      shieldShape.lineTo(0.08, -0.12);
      shieldShape.lineTo(0.32, -0.12);
      shieldShape.lineTo(0.36, 0.22);
      shieldShape.quadraticCurveTo(0.36, 0.36, 0.20, 0.38);
      shieldShape.lineTo(0.09, 0.38);
      shieldShape.lineTo(0.09, 0.25);
      shieldShape.lineTo(-0.09, 0.25);
      shieldShape.lineTo(-0.09, 0.38);
      shieldShape.lineTo(-0.20, 0.38);
      shieldShape.quadraticCurveTo(-0.36, 0.36, -0.36, 0.22);
      shieldShape.closePath();

      const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 3
      });
      shieldGeo.center();
      const shieldMesh = new THREE.Mesh(shieldGeo, darkArmorMat);
      shieldMesh.position.set(0, 0.26, -0.22);
      shieldMesh.rotation.x = -0.14;
      shieldMesh.castShadow = true;
      shieldMesh.receiveShadow = true;
      turretYawGroup.add(shieldMesh);

      // Кронштейн и короб с патронами 12.7 мм справа от люльки
      addRoundedBox(turretYawGroup, 0.16, 0.024, 0.24, 0.006, darkArmorMat, 0.21, 0.11, -0.02, 0, 0, 0, 2);
      addRoundedBox(turretYawGroup, 0.14, 0.22, 0.26, 0.014, ammoBoxMat, 0.22, 0.23, -0.02, 0, 0, 0, 3);
      addRoundedBox(turretYawGroup, 0.15, 0.026, 0.27, 0.008, darkArmorMat, 0.22, 0.345, -0.02, 0, 0, 0, 2);

      // 3. Качающаяся часть: ОДИНОЧНЫЙ пулемёт 12.7 мм (угол возвышения X)
      const turretPitchGroup = new THREE.Group();
      turretPitchGroup.name = 'pickup_turret_pitch';
      turretPitchGroup.position.set(0, 0.23, 0);
      turretYawGroup.add(turretPitchGroup);

      // Массивная ствольная коробка
      addRoundedBox(turretPitchGroup, 0.118, 0.145, 0.64, 0.018, gunMetalMat, 0, 0.02, 0.04, 0, 0, 0, 3);
      // Крышка ствольной коробки с рёбрами жёсткости
      addRoundedBox(turretPitchGroup, 0.106, 0.032, 0.56, 0.012, darkArmorMat, 0, 0.10, 0.03, 0, 0, 0, 3);
      for (let rib = -0.18; rib <= 0.22; rib += 0.08) {
        addRoundedBox(turretPitchGroup, 0.112, 0.012, 0.024, 0.004, gunMetalMat, 0, 0.116, rib, 0, 0, 0, 2);
      }

      // Рукоятка взведения затвора справа
      addCyl(turretPitchGroup, 0.010, 0.010, 0.09, 10, gunMetalMat, 0.09, 0.03, 0.12, 0, 0, Math.PI / 2);
      addCyl(turretPitchGroup, 0.020, 0.016, 0.042, 14, rubberMat, 0.135, 0.03, 0.12, 0, 0, Math.PI / 2);

      // ОДИНОЧНЫЙ тяжёлый ствол 12.7 мм (направлен строго вперёд по -Z)
      // Казённая муфта и перфорированный кожух охлаждения
      addCyl(turretPitchGroup, 0.038, 0.044, 0.28, 20, darkArmorMat, 0, 0.032, -0.40, Math.PI / 2, 0, 0);
      for (let ringZ = -0.30; ringZ >= -0.50; ringZ -= 0.04) {
        const fin = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 8, 20), gunMetalMat);
        fin.position.set(0, 0.032, ringZ);
        turretPitchGroup.add(fin);
      }

      // Основной длинный ствол 12.7 мм
      addCyl(turretPitchGroup, 0.022, 0.030, 0.86, 20, gunMetalMat, 0, 0.032, -0.94, Math.PI / 2, 0, 0);

      // Подствольная газоотводная трубка и газовая камора
      addCyl(turretPitchGroup, 0.015, 0.015, 0.56, 14, darkArmorMat, 0, -0.018, -0.66, Math.PI / 2, 0, 0);
      addRoundedBox(turretPitchGroup, 0.036, 0.056, 0.052, 0.008, gunMetalMat, 0, 0.005, -0.92, 0, 0, 0, 2);

      // Рукоятка быстрой смены ствола (сверху-справа под углом)
      addBentTube(
        turretPitchGroup,
        [
          new THREE.Vector3(0.02, 0.055, -0.44),
          new THREE.Vector3(0.085, 0.13, -0.44),
          new THREE.Vector3(0.085, 0.13, -0.58),
          new THREE.Vector3(0.02, 0.055, -0.58)
        ],
        0.010,
        rubberMat,
        16,
        false
      );

      // Массивный щелевой дульный тормоз-компенсатор (ДТК) на конце ствола
      addRoundedBox(turretPitchGroup, 0.058, 0.048, 0.14, 0.010, darkArmorMat, 0, 0.032, -1.42, 0, 0, 0, 3);
      addCyl(turretPitchGroup, 0.025, 0.025, 0.03, 16, gunMetalMat, 0, 0.032, -1.50, Math.PI / 2, 0, 0);

      // Точка дульного среза (для спавна трассеров и дульной вспышки в движке)
      const muzzlePoint = new THREE.Object3D();
      muzzlePoint.name = 'pickup_turret_muzzle';
      muzzlePoint.position.set(0, 0.032, -1.52);
      turretPitchGroup.add(muzzlePoint);

      // Изогнутая пулемётная лента с латунными патронами 12.7x108 мм от короба в приёмник
      const beltCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.20, 0.08, -0.02),
        new THREE.Vector3(0.16, 0.12, -0.02),
        new THREE.Vector3(0.11, 0.08, -0.02),
        new THREE.Vector3(0.06, 0.045, -0.02)
      ]);
      const cartridgeCount = 11;
      for (let c = 0; c < cartridgeCount; c++) {
        const t = c / (cartridgeCount - 1);
        const pt = beltCurve.getPoint(t);
        addCyl(turretPitchGroup, 0.0085, 0.0095, 0.105, 10, brassMat, pt.x, pt.y, pt.z, Math.PI / 2, 0, 0);
      }

      // Затыльник, двойные вертикальные рукоятки управления огнём и плечевой упор
      addRoundedBox(turretPitchGroup, 0.11, 0.13, 0.045, 0.012, darkArmorMat, 0, 0.02, 0.37, 0, 0, 0, 2);
      [-0.068, 0.068].forEach((gx) => {
        addCyl(turretPitchGroup, 0.015, 0.017, 0.15, 12, rubberMat, gx, -0.01, 0.42, 0.18, 0, 0);
      });
      // Гашетка между рукоятками
      addRoundedBox(turretPitchGroup, 0.068, 0.028, 0.016, 0.004, gunMetalMat, 0, 0.01, 0.41, 0, 0, 0, 2);
      // Плечевой упор
      addBentTube(
        turretPitchGroup,
        [
          new THREE.Vector3(0, 0.01, 0.39),
          new THREE.Vector3(0, -0.01, 0.54),
          new THREE.Vector3(0, -0.09, 0.56)
        ],
        0.013,
        darkArmorMat,
        14,
        true
      );
      addRoundedBox(turretPitchGroup, 0.048, 0.13, 0.032, 0.012, rubberMat, 0, -0.06, 0.57, 0, 0, 0, 3);

      // Зенитный кольцевой прицел (Spider Sight) для работы по БПЛА и воздушным целям
      addRoundedBox(turretPitchGroup, 0.024, 0.065, 0.032, 0.005, darkArmorMat, -0.045, 0.14, 0.12, 0, 0, 0, 2);
      const outerSightRing = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.0035, 8, 28), sightMat);
      outerSightRing.position.set(-0.045, 0.21, 0.12);
      turretPitchGroup.add(outerSightRing);
      const innerSightRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0025, 8, 24), sightMat);
      innerSightRing.position.set(-0.045, 0.21, 0.12);
      turretPitchGroup.add(innerSightRing);
      addBox(turretPitchGroup, 0.112, 0.003, 0.003, sightMat, -0.045, 0.21, 0.12);
      addBox(turretPitchGroup, 0.003, 0.112, 0.003, sightMat, -0.045, 0.21, 0.12);

      return {
        base: turretBaseGroup,
        yaw: turretYawGroup,
        pitch: turretPitchGroup,
        muzzle: muzzlePoint
      };
    }

    // Система коллизий пикапа: невидимые Raycast-меши + точный OBB-решатель в локальном пространстве
    function createPickupCollisionSystem(pickupGrp, turretYawGrp) {
      const raycastMat = new THREE.MeshBasicMaterial({
        visible: false // Не отрисовывается WebGLRenderer, но корректно перехватывается THREE.Raycaster
      });

      const localBoxes = [
        { name: 'chassis_underbody', min: new THREE.Vector3(-0.94, 0.34, -2.84), max: new THREE.Vector3(0.94, 0.76, 2.48) },
        { name: 'front_bumper_bullbar', min: new THREE.Vector3(-0.98, 0.56, -2.96), max: new THREE.Vector3(0.98, 1.24, -2.66) },
        { name: 'front_hood_engine', min: new THREE.Vector3(-0.94, 0.74, -2.68), max: new THREE.Vector3(0.94, 1.46, -1.50) },
        { name: 'cabin_compartment', min: new THREE.Vector3(-0.92, 0.74, -1.50), max: new THREE.Vector3(0.92, 2.13, -0.15) },
        { name: 'bed_floor', min: new THREE.Vector3(-0.90, 0.74, -0.15), max: new THREE.Vector3(0.90, 0.88, 2.40) },
        { name: 'bed_wall_left', min: new THREE.Vector3(-0.95, 0.74, -0.15), max: new THREE.Vector3(-0.82, 1.47, 2.40) },
        { name: 'bed_wall_right', min: new THREE.Vector3(0.82, 0.74, -0.15), max: new THREE.Vector3(0.95, 1.47, 2.40) },
        { name: 'bed_tailgate', min: new THREE.Vector3(-0.92, 0.74, 2.30), max: new THREE.Vector3(0.92, 1.47, 2.42) },
        { name: 'rear_bumper', min: new THREE.Vector3(-0.99, 0.54, 2.38), max: new THREE.Vector3(0.99, 0.77, 2.58) },
        { name: 'rollbar_frame', min: new THREE.Vector3(-0.88, 1.44, -0.10), max: new THREE.Vector3(0.88, 2.24, 0.04) },
        { name: 'turret_pedestal', min: new THREE.Vector3(-0.24, 0.86, 0.48), max: new THREE.Vector3(0.24, 1.74, 0.96) }
      ];

      const localWheels = [
        { name: 'wheel_fl', center: new THREE.Vector3(-0.86, 0.43, -1.78), radius: 0.44, width: 0.30 },
        { name: 'wheel_fr', center: new THREE.Vector3(0.86, 0.43, -1.78), radius: 0.44, width: 0.30 },
        { name: 'wheel_rl', center: new THREE.Vector3(-0.86, 0.43, 1.42), radius: 0.44, width: 0.30 },
        { name: 'wheel_rr', center: new THREE.Vector3(0.86, 0.43, 1.42), radius: 0.44, width: 0.30 }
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

      // Коллайдер щитка и ствола турели (привязан к поворотной люльке)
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

      // Точная проверка столкновения сферы с OBB-коллайдерами пикапа при любом повороте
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
              // Центр сферы внутри бокса — выталкиваем по ближайшей грани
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

      // Выталкивание позиции объекта из коллайдеров пикапа (скользящая коллизия)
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

    // ==================== МАТЕРИАЛЫ С 4K PBR-ТЕКСТУРАМИ ====================
    const camoMat = new THREE.MeshStandardMaterial({
      map: tex4k.paintDiff,
      bumpMap: tex4k.paintBump,
      bumpScale: 0.012,
      roughnessMap: tex4k.paintRough,
      roughness: 0.56,
      metalness: 0.28
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      map: tex4k.metalDiff,
      bumpMap: tex4k.metalBump,
      bumpScale: 0.008,
      color: 0x22262a,
      roughness: 0.34,
      metalness: 0.84
    });
    const chassisSteelMat = new THREE.MeshStandardMaterial({
      map: tex4k.metalDiff,
      color: 0x181b1e,
      roughness: 0.54,
      metalness: 0.72
    });
    // Чёрные кованые диски колёс
    const alloyRimMat = new THREE.MeshStandardMaterial({
      map: tex4k.metalDiff,
      bumpMap: tex4k.metalBump,
      bumpScale: 0.006,
      color: 0x15181c,
      roughness: 0.32,
      metalness: 0.86
    });
    const blackWheelBoltMat = new THREE.MeshStandardMaterial({
      color: 0x24282e,
      roughness: 0.26,
      metalness: 0.90
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xc8d0d4,
      roughness: 0.16,
      metalness: 0.94
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc99c3c,
      roughness: 0.26,
      metalness: 0.88
    });
    const brakeDiscMat = new THREE.MeshStandardMaterial({
      color: 0x767c80,
      roughness: 0.40,
      metalness: 0.88
    });
    const caliperMat = new THREE.MeshStandardMaterial({
      color: 0x6b231b,
      roughness: 0.42,
      metalness: 0.55
    });
    // Глубокий чёрный цвет шин и расширителей
    const tireTreadMat = new THREE.MeshStandardMaterial({
      map: tex4k.tireDiff,
      bumpMap: tex4k.tireBump,
      bumpScale: 0.032,
      color: 0x141619,
      roughness: 0.88,
      metalness: 0.06
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x0d0f11,
      roughness: 0.86,
      metalness: 0.06
    });
    const interiorDarkMat = new THREE.MeshStandardMaterial({
      map: tex4k.seatBump,
      bumpMap: tex4k.seatBump,
      bumpScale: 0.006,
      color: 0x1b1e20,
      roughness: 0.82,
      metalness: 0.10
    });
    const seatFabricMat = new THREE.MeshStandardMaterial({
      map: tex4k.seatDiff,
      bumpMap: tex4k.seatBump,
      bumpScale: 0.016,
      roughness: 0.90,
      metalness: 0.04
    });
    const dashGaugeMat = pTex.dashGaugeTex
      ? new THREE.MeshStandardMaterial({
          map: pTex.dashGaugeTex,
          emissiveMap: pTex.dashGaugeTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.45,
          roughness: 0.25,
          metalness: 0.1
        })
      : new THREE.MeshStandardMaterial({
          color: 0x122620,
          emissive: 0x24d18f,
          emissiveIntensity: 0.35,
          roughness: 0.25
        });
    const bedLinerMat = new THREE.MeshStandardMaterial({
      map: tex4k.bedDiff,
      bumpMap: tex4k.bedBump,
      bumpScale: 0.022,
      roughness: 0.76,
      metalness: 0.26
    });
    const radiatorMeshMat = pTex.radiatorMeshTex
      ? new THREE.MeshStandardMaterial({ map: pTex.radiatorMeshTex, roughness: 0.65, metalness: 0.55 })
      : new THREE.MeshStandardMaterial({ map: tex4k.bedDiff, color: 0x181a1c, roughness: 0.65, metalness: 0.6 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x243b45,
      roughness: 0.05,
      metalness: 0.10,
      reflectivity: 0.95,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide
    });
    const mirrorGlassMat = new THREE.MeshStandardMaterial({
      color: 0xd8e4ea,
      roughness: 0.05,
      metalness: 0.98
    });
    const headlightMat = pTex.headlightTex
      ? new THREE.MeshStandardMaterial({
          map: pTex.headlightTex,
          emissiveMap: pTex.headlightTex,
          emissive: 0xffe4aa,
          emissiveIntensity: 0.55,
          roughness: 0.12,
          metalness: 0.25
        })
      : new THREE.MeshStandardMaterial({
          color: 0xfff4d6,
          emissive: 0xffe099,
          emissiveIntensity: 0.65,
          roughness: 0.10
        });
    const taillightMat = pTex.taillightTex
      ? new THREE.MeshStandardMaterial({
          map: pTex.taillightTex,
          emissiveMap: pTex.taillightTex,
          emissive: 0xff3020,
          emissiveIntensity: 0.28,
          roughness: 0.22,
          metalness: 0.2
        })
      : new THREE.MeshStandardMaterial({
          color: 0x991812,
          emissive: 0xff2818,
          emissiveIntensity: 0.35,
          roughness: 0.20
        });
    const plateMat = pTex.plateTex
      ? new THREE.MeshStandardMaterial({ map: pTex.plateTex, roughness: 0.45, metalness: 0.35 })
      : new THREE.MeshStandardMaterial({ color: 0xd8dcd6, roughness: 0.45, metalness: 0.3 });
    const crateMat = new THREE.MeshStandardMaterial({
      map: tex4k.crateDiff,
      bumpMap: tex4k.paintBump,
      bumpScale: 0.008,
      roughness: 0.78,
      metalness: 0.15
    });
    const sightOpticMat = new THREE.MeshStandardMaterial({
      color: 0x202624,
      emissive: 0x35ff9a,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.8
    });

    // ==================== 1. РАМА, МОСТЫ, ПОДВЕСКА И ВЫХЛОП ====================
    addRoundedBox(pickupGroup, 0.09, 0.13, 4.90, 0.015, chassisSteelMat, -0.40, 0.52, -0.22, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.09, 0.13, 4.90, 0.015, chassisSteelMat, 0.40, 0.52, -0.22, 0, 0, 0, 2);
    [-2.45, -1.55, -0.35, 0.85, 2.05].forEach((zCross) => {
      addRoundedBox(pickupGroup, 0.76, 0.10, 0.09, 0.012, chassisSteelMat, 0, 0.52, zCross, 0, 0, 0, 2);
    });

    // Передний и задний мосты + карданный вал + дифференциалы
    addCyl(pickupGroup, 0.048, 0.048, 1.66, 16, chassisSteelMat, 0, 0.43, -1.78, 0, 0, Math.PI / 2);
    addCyl(pickupGroup, 0.052, 0.052, 1.66, 16, chassisSteelMat, 0, 0.43, 1.42, 0, 0, Math.PI / 2);
    addCyl(pickupGroup, 0.036, 0.036, 3.16, 14, chassisSteelMat, 0, 0.47, -0.18, Math.PI / 2, 0, 0);
    const diffGeo = new THREE.SphereGeometry(0.118, 18, 14);
    const frontDiff = new THREE.Mesh(diffGeo, chassisSteelMat);
    frontDiff.position.set(0.12, 0.43, -1.78);
    pickupGroup.add(frontDiff);
    const rearDiff = new THREE.Mesh(diffGeo, chassisSteelMat);
    rearDiff.position.set(0, 0.43, 1.42);
    pickupGroup.add(rearDiff);

    // Рессоры задней подвески (изогнутые дуги)
    [-0.56, 0.56].forEach((lx) => {
      addBentTube(
        pickupGroup,
        [
          new THREE.Vector3(lx, 0.52, 0.88),
          new THREE.Vector3(lx, 0.43, 1.42),
          new THREE.Vector3(lx, 0.52, 1.96)
        ],
        0.024,
        chassisSteelMat,
        16,
        false
      );
    });

    // Амортизаторы у колёс
    [
      [-0.58, -1.78],
      [0.58, -1.78],
      [-0.58, 1.42],
      [0.58, 1.42]
    ].forEach(([sx, sz]) => {
      addCyl(pickupGroup, 0.026, 0.026, 0.34, 12, darkMetalMat, sx, 0.62, sz);
      addCyl(pickupGroup, 0.042, 0.042, 0.18, 12, chassisSteelMat, sx, 0.65, sz);
    });

    // Топливный бак под днищем и закруглённая защита картера
    addRoundedBox(pickupGroup, 0.46, 0.22, 0.88, 0.045, chassisSteelMat, -0.22, 0.48, 0.36, 0, 0, 0, 3);
    addRoundedBox(pickupGroup, 0.88, 0.036, 0.68, 0.012, darkMetalMat, 0, 0.48, -2.38, -0.36, 0, 0, 3);

    // Изогнутый выхлопной тракт и глушитель
    addCyl(pickupGroup, 0.068, 0.068, 0.62, 16, chassisSteelMat, 0.24, 0.42, 0.55, Math.PI / 2, 0, 0);
    addBentTube(
      pickupGroup,
      [
        new THREE.Vector3(0.24, 0.42, 0.86),
        new THREE.Vector3(0.24, 0.56, 1.42),
        new THREE.Vector3(0.32, 0.41, 1.84),
        new THREE.Vector3(0.54, 0.39, 2.18)
      ],
      0.028,
      darkMetalMat,
      24,
      false
    );

    // Силовые трубчатые пороги-подножки под дверями
    [-0.93, 0.93].forEach((rx) => {
      const sign = rx < 0 ? -1 : 1;
      addBentTube(
        pickupGroup,
        [
          new THREE.Vector3(sign * 0.72, 0.54, -1.46),
          new THREE.Vector3(rx, 0.55, -1.32),
          new THREE.Vector3(rx, 0.55, -0.34),
          new THREE.Vector3(sign * 0.72, 0.54, -0.20)
        ],
        0.032,
        darkMetalMat,
        24,
        false
      );
      addRoundedBox(pickupGroup, 0.11, 0.024, 1.06, 0.008, bedLinerMat, rx, 0.575, -0.83, 0, 0, 0, 2);
    });

    // ==================== 2. ЧЁРНЫЕ КОЛЁСА, СКРУГЛЁННЫЕ АРКИ И БРЫЗГОВИКИ ====================
    const wheelSpecs = [
      { x: -0.86, y: 0.43, z: -1.78, left: true },
      { x: 0.86, y: 0.43, z: -1.78, left: false },
      { x: -0.86, y: 0.43, z: 1.42, left: true },
      { x: 0.86, y: 0.43, z: 1.42, left: false }
    ];

    wheelSpecs.forEach(({ x, y, z, left }) => {
      const wheel = createDetailedWheel(
        tireTreadMat,
        rubberMat,
        alloyRimMat,
        blackWheelBoltMat,
        brakeDiscMat,
        caliperMat,
        left
      );
      wheel.position.set(x, y, z);
      pickupGroup.add(wheel);

      const sideSign = left ? -1 : 1;

      // Широкий объёмный чёрный расширитель колёсной арки (32 сегмента)
      const flare = new THREE.Mesh(new THREE.TorusGeometry(0.515, 0.052, 14, 32, Math.PI), rubberMat);
      flare.rotation.y = Math.PI / 2;
      flare.scale.set(1.0, 1.0, 1.18);
      flare.position.set(sideSign * 0.935, y + 0.02, z);
      flare.castShadow = true;
      pickupGroup.add(flare);

      // Внутренний чёрный подкрылок
      const linerGeo = new THREE.CylinderGeometry(0.50, 0.50, 0.36, 24, 1, true, 0, Math.PI);
      linerGeo.rotateZ(Math.PI / 2);
      const liner = new THREE.Mesh(linerGeo, rubberMat);
      liner.position.set(sideSign * 0.75, y + 0.02, z);
      pickupGroup.add(liner);

      // Закруглённый брызговик
      addRoundedBox(pickupGroup, 0.28, 0.28, 0.020, 0.008, rubberMat, sideSign * 0.85, 0.34, z + 0.50, 0, 0, 0, 2);
    });

    // ==================== 3. КУЗОВ ПИКАПА СО СКРУГЛЁННЫМИ БОРТАМИ ====================
    addRoundedBox(pickupGroup, 1.72, 0.07, 2.46, 0.015, bedLinerMat, 0, 0.83, 1.14, 0, 0, 0, 2);

    // Скульптурные боковины кузова с плавной поясной линией и толстыми фасками
    const leftBedSide = createSculptedSidePanel({
      zStart: -0.10,
      zEnd: 2.38,
      yBottom: 0.72,
      yTopFront: 1.44,
      yTopRear: 1.44,
      archZ: 1.42,
      archY: 0.45,
      archR: 0.51,
      thickness: 0.078,
      bevelSize: 0.022,
      bevelThickness: 0.026,
      roundRearCorner: true,
      mat: camoMat
    });
    leftBedSide.position.x = -0.895;
    pickupGroup.add(leftBedSide);

    const rightBedSide = createSculptedSidePanel({
      zStart: -0.10,
      zEnd: 2.38,
      yBottom: 0.72,
      yTopFront: 1.44,
      yTopRear: 1.44,
      archZ: 1.42,
      archY: 0.45,
      archR: 0.51,
      thickness: 0.078,
      bevelSize: 0.022,
      bevelThickness: 0.026,
      roundRearCorner: true,
      mat: camoMat
    });
    rightBedSide.position.x = 0.895;
    pickupGroup.add(rightBedSide);

    // Лючок топливного бака слева на борту
    addRoundedBox(pickupGroup, 0.016, 0.14, 0.16, 0.006, darkMetalMat, -0.942, 1.24, 0.58, 0, 0, 0, 2);

    // Внутренние стенки кузова и колёсные ниши
    addRoundedBox(pickupGroup, 0.028, 0.56, 2.40, 0.008, bedLinerMat, -0.848, 1.15, 1.14, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.028, 0.56, 2.40, 0.008, bedLinerMat, 0.848, 1.15, 1.14, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.24, 0.24, 0.94, 0.035, bedLinerMat, -0.74, 0.98, 1.42, 0, 0, 0, 3);
    addRoundedBox(pickupGroup, 0.24, 0.24, 0.94, 0.035, bedLinerMat, 0.74, 0.98, 1.42, 0, 0, 0, 3);

    // Передняя стенка кузова
    addRoundedBox(pickupGroup, 1.76, 0.62, 0.06, 0.015, camoMat, 0, 1.13, -0.07, 0, 0, 0, 2);

    // Скруглённые защитные накладки на верхние кромки бортов
    addRoundedBox(pickupGroup, 0.112, 0.036, 2.50, 0.014, rubberMat, -0.895, 1.452, 1.14, 0, 0, 0, 3);
    addRoundedBox(pickupGroup, 0.112, 0.036, 2.50, 0.014, rubberMat, 0.895, 1.452, 1.14, 0, 0, 0, 3);

    // Скруглённый задний откидной борт с выштамповкой и фонарями
    addRoundedBox(pickupGroup, 1.76, 0.66, 0.080, 0.022, camoMat, 0, 1.11, 2.35, 0, 0, 0, 4);
    addRoundedBox(pickupGroup, 1.78, 0.036, 0.092, 0.014, rubberMat, 0, 1.452, 2.35, 0, 0, 0, 3);
    addRoundedBox(pickupGroup, 0.24, 0.058, 0.028, 0.010, rubberMat, 0, 1.32, 2.392, 0, 0, 0, 2);
    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.105), plateMat);
    rearPlate.position.set(0, 0.95, 2.395);
    pickupGroup.add(rearPlate);

    [-0.84, 0.84].forEach((lx) => {
      addRoundedBox(pickupGroup, 0.145, 0.35, 0.052, 0.018, darkMetalMat, lx, 1.16, 2.37, 0, 0, 0, 3);
      const tl = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.305), taillightMat);
      tl.position.set(lx, 1.16, 2.40);
      pickupGroup.add(tl);
    });

    // Скруглённый силовой задний бампер со ступенькой и фаркопом
    addRoundedBox(pickupGroup, 1.94, 0.16, 0.18, 0.036, darkMetalMat, 0, 0.66, 2.46, 0, 0, 0, 4);
    addRoundedBox(pickupGroup, 0.74, 0.028, 0.14, 0.008, bedLinerMat, 0, 0.748, 2.46, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.09, 0.09, 0.12, 0.015, chassisSteelMat, 0, 0.58, 2.53, 0, 0, 0, 2);

    // ==================== 4. ИНТЕРЬЕР КАБИНЫ ====================
    addBox(pickupGroup, 1.72, 0.06, 1.38, interiorDarkMat, 0, 0.74, -0.84);
    addBox(pickupGroup, 1.72, 0.70, 0.06, interiorDarkMat, 0, 1.09, -1.52);
    addRoundedBox(pickupGroup, 1.78, 0.72, 0.065, 0.018, camoMat, 0, 1.08, -0.17, 0, 0, 0, 3);
    addBox(pickupGroup, 1.70, 0.68, 0.02, interiorDarkMat, 0, 1.08, -0.205);

    [-0.56, -0.44, -0.33].forEach((px, i) => {
      addRoundedBox(pickupGroup, 0.045, 0.075, 0.015, 0.004, chromeMat, px, 0.88 - i * 0.01, -1.43, -0.35, 0, 0, 2);
    });

    const driverSeat = createDetailedSeat(seatFabricMat, interiorDarkMat, chassisSteelMat);
    driverSeat.position.set(-0.44, 0.77, -0.66);
    pickupGroup.add(driverSeat);

    const passSeat = createDetailedSeat(seatFabricMat, interiorDarkMat, chassisSteelMat);
    passSeat.position.set(0.44, 0.77, -0.66);
    pickupGroup.add(passSeat);

    addRoundedBox(pickupGroup, 0.25, 0.22, 0.96, 0.025, interiorDarkMat, 0, 0.88, -0.86, 0, 0, 0, 3);
    addRoundedBox(pickupGroup, 0.23, 0.058, 0.36, 0.018, seatFabricMat, 0, 1.02, -0.56, 0, 0, 0, 3);
    addCyl(pickupGroup, 0.012, 0.016, 0.24, 12, chromeMat, -0.02, 1.06, -1.04, 0.20, 0, 0);
    addCyl(pickupGroup, 0.028, 0.024, 0.048, 16, interiorDarkMat, -0.02, 1.18, -1.01);
    addCyl(pickupGroup, 0.010, 0.012, 0.16, 10, chromeMat, 0.06, 1.03, -1.06, 0.18, 0, 0);
    addCyl(pickupGroup, 0.020, 0.018, 0.036, 14, interiorDarkMat, 0.06, 1.11, -1.04);
    addRoundedBox(pickupGroup, 0.026, 0.026, 0.22, 0.008, rubberMat, -0.06, 1.02, -0.82, 0.35, 0, 0, 2);

    // Скруглённое торпедо и козырёк панели приборов
    addRoundedBox(pickupGroup, 1.70, 0.30, 0.34, 0.032, interiorDarkMat, 0, 1.24, -1.36, 0, 0, 0, 3);
    addRoundedBox(pickupGroup, 1.70, 0.050, 0.36, 0.018, interiorDarkMat, 0, 1.40, -1.37, 0.05, 0, 0, 3);
    addRoundedBox(pickupGroup, 0.44, 0.18, 0.14, 0.028, interiorDarkMat, -0.44, 1.38, -1.26, 0, 0, 0, 3);
    const gaugePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.14), dashGaugeMat);
    gaugePlane.position.set(-0.44, 1.36, -1.186);
    gaugePlane.rotation.x = -0.18;
    pickupGroup.add(gaugePlane);

    addRoundedBox(pickupGroup, 0.32, 0.24, 0.04, 0.012, darkMetalMat, 0, 1.28, -1.19, 0, 0, 0, 2);
    addBox(pickupGroup, 0.22, 0.11, 0.02, dashGaugeMat, 0, 1.32, -1.168);
    addRoundedBox(pickupGroup, 0.30, 0.030, 0.045, 0.012, rubberMat, 0.46, 1.32, -1.17, 0, 0, 0, 3);

    addCyl(pickupGroup, 0.028, 0.034, 0.26, 14, interiorDarkMat, -0.44, 1.26, -1.14, Math.PI / 2 + 0.36, 0, 0);
    addCyl(pickupGroup, 0.008, 0.008, 0.14, 8, rubberMat, -0.53, 1.28, -1.10, 0, 0, Math.PI / 2 - 0.15);
    addCyl(pickupGroup, 0.008, 0.008, 0.14, 8, rubberMat, -0.35, 1.28, -1.10, 0, 0, Math.PI / 2 + 0.15);

    const steeringWheel = createSteeringWheel(rubberMat, interiorDarkMat, darkMetalMat, chromeMat);
    steeringWheel.position.set(-0.44, 1.29, -1.02);
    steeringWheel.rotation.x = 0.36;
    pickupGroup.add(steeringWheel);

    // ==================== 5. ОБТЕКАЕМАЯ КАБИНА, СТОЙКИ, КРЫША И ДВЕРИ ====================
    addRoundedBox(pickupGroup, 0.13, 0.12, 1.36, 0.028, camoMat, -0.87, 0.68, -0.84, 0, 0, 0, 3);
    addRoundedBox(pickupGroup, 0.13, 0.12, 1.36, 0.028, camoMat, 0.87, 0.68, -0.84, 0, 0, 0, 3);

    // Аэродинамическая крыша с куполообразным профилем и плавными фасками (ExtrudeGeometry)
    const roofGroup = new THREE.Group();
    roofGroup.position.set(0, 2.09, -0.66);
    pickupGroup.add(roofGroup);

    const roofShape = new THREE.Shape();
    roofShape.moveTo(-0.52, -0.02);
    roofShape.lineTo(0.50, -0.02);
    roofShape.quadraticCurveTo(0.54, 0.03, 0.44, 0.042);
    roofShape.quadraticCurveTo(0.0, 0.062, -0.46, 0.035);
    roofShape.quadraticCurveTo(-0.55, 0.015, -0.52, -0.02);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: 1.54,
      bevelEnabled: true,
      bevelThickness: 0.065,
      bevelSize: 0.052,
      bevelSegments: 6
    });
    roofGeo.rotateY(-Math.PI / 2);
    roofGeo.center();
    const roofMesh = new THREE.Mesh(roofGeo, camoMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    roofGroup.add(roofMesh);

    addRoundedBox(roofGroup, 1.50, 0.022, 0.92, 0.008, interiorDarkMat, 0, -0.035, 0, 0, 0, 0, 2);
    // Аэродинамические рейлинги на крыше
    [-0.64, 0.64].forEach((rx) => {
      addBentTube(
        roofGroup,
        [
          new THREE.Vector3(rx, 0.032, -0.44),
          new THREE.Vector3(rx, 0.064, -0.34),
          new THREE.Vector3(rx, 0.064, 0.34),
          new THREE.Vector3(rx, 0.032, 0.44)
        ],
        0.017,
        darkMetalMat,
        20,
        false
      );
    });

    // Стойки А и B/C со скруглённым сечением
    const wsY0 = 1.44,
      wsZ0 = -1.52;
    const wsY1 = 2.08,
      wsZ1 = -1.16;
    const wsDz = wsZ1 - wsZ0;
    const wsDy = wsY1 - wsY0;
    const wsLen = Math.hypot(wsDz, wsDy);
    const wsAng = Math.atan2(wsDz, wsDy);
    const wsMidY = (wsY0 + wsY1) * 0.5;
    const wsMidZ = (wsZ0 + wsZ1) * 0.5;

    [-0.82, 0.82].forEach((px) => {
      addRoundedBox(pickupGroup, 0.072, wsLen + 0.03, 0.076, 0.024, camoMat, px, wsMidY, wsMidZ, wsAng, 0, 0, 4);
      addRoundedBox(pickupGroup, 0.080, 0.66, 0.098, 0.026, camoMat, px, 1.76, -0.18, 0, 0, 0, 4);
    });

    addRoundedBox(pickupGroup, 1.68, 0.056, 0.078, 0.020, camoMat, 0, wsY1, wsZ1, 0, 0, 0, 3);
    addRoundedBox(pickupGroup, 1.68, 0.056, 0.086, 0.020, camoMat, 0, wsY1, -0.18, 0, 0, 0, 3);
    addRoundedBox(pickupGroup, 1.66, 0.042, 0.14, 0.014, rubberMat, 0, 1.435, -1.56, 0, 0, 0, 3);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.58, wsLen - 0.03, 0.016), glassMat);
    windshield.position.set(0, wsMidY, wsMidZ);
    windshield.rotation.x = wsAng;
    pickupGroup.add(windshield);

    addBox(pickupGroup, 1.60, 0.022, 0.024, rubberMat, 0, wsY0 + 0.015, wsZ0 + 0.008, wsAng, 0, 0);
    addBox(pickupGroup, 1.60, 0.022, 0.024, rubberMat, 0, wsY1 - 0.015, wsZ1 - 0.008, wsAng, 0, 0);

    addBox(pickupGroup, 0.02, 0.07, 0.02, rubberMat, 0, 1.98, -1.20);
    addRoundedBox(pickupGroup, 0.20, 0.052, 0.024, 0.008, rubberMat, 0, 1.94, -1.18, 0, 0, 0, 2);

    [-0.32, 0.22].forEach((wx) => {
      const wiper = addBox(pickupGroup, 0.44, 0.014, 0.014, rubberMat, wx + 0.12, 1.49, -1.525, 0, 0, 0.12);
      wiper.castShadow = false;
    });

    addRoundedBox(pickupGroup, 1.54, 0.56, 0.026, 0.010, rubberMat, 0, 1.75, -0.175, 0, 0, 0, 2);
    const rearWindow = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.50, 0.016), glassMat);
    rearWindow.position.set(0, 1.75, -0.175);
    pickupGroup.add(rearWindow);

    const leftDoor = createDetailedDoor(camoMat, interiorDarkMat, rubberMat, glassMat, chromeMat, mirrorGlassMat, -1);
    leftDoor.position.set(-0.875, 0.74, -0.86);
    pickupGroup.add(leftDoor);

    const rightDoor = createDetailedDoor(camoMat, interiorDarkMat, rubberMat, glassMat, chromeMat, mirrorGlassMat, 1);
    rightDoor.position.set(0.875, 0.74, -0.86);
    pickupGroup.add(rightDoor);

    // ==================== 6. ОБТЕКАЕМЫЙ КАПОТ, КРЫЛЬЯ, РАДИАТОР И СИЛОВОЙ БАМПЕР ====================
    // Передние скульптурные крылья со скруглением к носовой части
    const leftFender = createSculptedSidePanel({
      zStart: -2.67,
      zEnd: -1.50,
      yBottom: 0.74,
      yTopFront: 1.32,
      yTopRear: 1.42,
      archZ: -1.78,
      archY: 0.45,
      archR: 0.51,
      thickness: 0.080,
      bevelSize: 0.024,
      bevelThickness: 0.028,
      roundFrontNose: true,
      mat: camoMat
    });
    leftFender.position.x = -0.892;
    pickupGroup.add(leftFender);

    const rightFender = createSculptedSidePanel({
      zStart: -2.67,
      zEnd: -1.50,
      yBottom: 0.74,
      yTopFront: 1.32,
      yTopRear: 1.42,
      archZ: -1.78,
      archY: 0.45,
      archR: 0.51,
      thickness: 0.080,
      bevelSize: 0.024,
      bevelThickness: 0.028,
      roundFrontNose: true,
      mat: camoMat
    });
    rightFender.position.x = 0.892;
    pickupGroup.add(rightFender);

    // Аэродинамический выпуклый капот (ExtrudeGeometry с плавной кривой Безье и глубокими фасками)
    const hoodShape = new THREE.Shape();
    hoodShape.moveTo(-2.66, 1.28);
    hoodShape.quadraticCurveTo(-2.67, 1.34, -2.56, 1.36);
    hoodShape.bezierCurveTo(-2.22, 1.42, -1.82, 1.44, -1.50, 1.44);
    hoodShape.lineTo(-1.50, 1.36);
    hoodShape.lineTo(-2.66, 1.26);
    hoodShape.closePath();

    const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
      depth: 1.62,
      bevelEnabled: true,
      bevelThickness: 0.062,
      bevelSize: 0.048,
      bevelSegments: 6
    });
    hoodGeo.rotateY(-Math.PI / 2);
    hoodGeo.translate(0.81, 0, 0);
    const hoodMesh = new THREE.Mesh(hoodGeo, camoMat);
    hoodMesh.castShadow = true;
    hoodMesh.receiveShadow = true;
    pickupGroup.add(hoodMesh);

    // Скруглённая выштамповка (Power Dome) и воздухозаборник интеркулера на капоте
    addRoundedBox(pickupGroup, 0.94, 0.044, 0.98, 0.020, camoMat, 0, 1.432, -2.07, 0.068, 0, 0, 4);
    addRoundedBox(pickupGroup, 0.46, 0.046, 0.25, 0.018, darkMetalMat, 0, 1.462, -2.14, 0.068, 0, 0, 4);
    addRoundedBox(pickupGroup, 0.40, 0.026, 0.02, 0.006, rubberMat, 0, 1.458, -2.265, 0, 0, 0, 2);

    // Моторный отсек и передняя панель
    addBox(pickupGroup, 1.56, 0.52, 1.08, chassisSteelMat, 0, 1.08, -2.08);
    addRoundedBox(pickupGroup, 1.78, 0.54, 0.08, 0.022, camoMat, 0, 1.08, -2.64, 0, 0, 0, 3);

    // Решётка радиатора
    const grille = createRadiatorGrille(darkMetalMat, radiatorMeshMat, chassisSteelMat, chromeMat);
    grille.position.set(0, 1.15, -2.688);
    pickupGroup.add(grille);

    // Скруглённые блок-фары
    [-0.71, 0.71].forEach((hx) => {
      addRoundedBox(pickupGroup, 0.29, 0.165, 0.056, 0.020, darkMetalMat, hx, 1.17, -2.675, 0, 0, 0, 3);
      const hlPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.13), headlightMat);
      hlPlane.rotation.y = Math.PI;
      hlPlane.position.set(hx, 1.17, -2.706);
      pickupGroup.add(hlPlane);
    });

    // Скруглённый силовой бампер с лебёдкой и цельногнутым кенгурятником
    addRoundedBox(pickupGroup, 1.94, 0.185, 0.23, 0.042, darkMetalMat, 0, 0.72, -2.78, 0, 0, 0, 4);
    addRoundedBox(pickupGroup, 1.86, 0.032, 0.16, 0.010, chassisSteelMat, 0, 0.822, -2.77, 0, 0, 0, 2);
    // Лебёдка по центру бампера
    addCyl(pickupGroup, 0.045, 0.045, 0.24, 16, chassisSteelMat, 0, 0.76, -2.86, 0, 0, Math.PI / 2);
    addRoundedBox(pickupGroup, 0.18, 0.055, 0.03, 0.008, chromeMat, 0, 0.76, -2.90, 0, 0, 0, 2);

    const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.105), plateMat);
    frontPlate.rotation.y = Math.PI;
    frontPlate.position.set(0, 0.67, -2.898);
    pickupGroup.add(frontPlate);

    // Цельногнутая трубчатая дуга кенгурятника (TubeGeometry)
    addBentTube(
      pickupGroup,
      [
        new THREE.Vector3(-0.46, 0.80, -2.82),
        new THREE.Vector3(-0.46, 1.14, -2.83),
        new THREE.Vector3(-0.38, 1.21, -2.83),
        new THREE.Vector3(0.38, 1.21, -2.83),
        new THREE.Vector3(0.46, 1.14, -2.83),
        new THREE.Vector3(0.46, 0.80, -2.82)
      ],
      0.025,
      darkMetalMat,
      36,
      false
    );
    addCyl(pickupGroup, 0.020, 0.020, 0.90, 12, darkMetalMat, 0, 0.98, -2.83, 0, 0, Math.PI / 2);

    [-0.56, 0.56].forEach((bx) => {
      addRoundedBox(pickupGroup, 0.055, 0.085, 0.09, 0.014, chromeMat, bx, 0.69, -2.91, 0, 0, 0, 2);
      addCyl(pickupGroup, 0.048, 0.048, 0.04, 16, headlightMat, bx * 1.32, 0.72, -2.885, Math.PI / 2, 0, 0);
    });

    // Плавно изогнутый тактический шноркель вдоль правой стойки А
    addBentTube(
      pickupGroup,
      [
        new THREE.Vector3(0.93, 1.24, -1.96),
        new THREE.Vector3(0.94, 1.36, -1.62),
        new THREE.Vector3(0.92, wsMidY, wsMidZ),
        new THREE.Vector3(0.92, 2.11, -1.14)
      ],
      0.037,
      rubberMat,
      28,
      false
    );
    addRoundedBox(pickupGroup, 0.098, 0.092, 0.135, 0.022, rubberMat, 0.92, 2.13, -1.14, 0, 0, 0, 3);

    // Радиоантенна с пружинным основанием
    addCyl(pickupGroup, 0.018, 0.022, 0.08, 12, darkMetalMat, -0.89, 1.44, -1.58);
    addCyl(pickupGroup, 0.005, 0.011, 1.45, 10, darkMetalMat, -0.89, 2.16, -1.58, 0.05, 0, 0);

    // ==================== 7. ЧЁРНАЯ ЗАПАСКА, 4K ЯЩИКИ И КАНИСТРЫ В КУЗОВЕ ====================
    const spareWheel = createDetailedWheel(
      tireTreadMat,
      rubberMat,
      alloyRimMat,
      blackWheelBoltMat,
      brakeDiscMat,
      caliperMat,
      false
    );
    spareWheel.position.set(0.56, 1.14, 0.34);
    spareWheel.rotation.set(0.0, Math.PI / 2, 0.20);
    pickupGroup.add(spareWheel);

    // Армейские ящики со скруглёнными краями и 4K маркировкой 12.7x108
    addRoundedBox(pickupGroup, 0.54, 0.26, 0.34, 0.018, crateMat, -0.50, 0.99, 1.98, 0, 0.06, 0, 3);
    addRoundedBox(pickupGroup, 0.54, 0.26, 0.34, 0.018, crateMat, -0.48, 1.25, 1.96, 0, -0.04, 0, 3);
    addRoundedBox(pickupGroup, 0.52, 0.24, 0.32, 0.018, crateMat, 0.48, 0.98, 2.02, 0, -0.14, 0, 3);

    const jerryMat1 = new THREE.MeshStandardMaterial({
      map: tex4k.paintBump,
      color: 0x3b4d2b,
      roughness: 0.52,
      metalness: 0.38
    });
    const jerryMat2 = new THREE.MeshStandardMaterial({
      map: tex4k.paintBump,
      color: 0x7a2b24,
      roughness: 0.48,
      metalness: 0.38
    });
    [-0.68, -0.46].forEach((jx, idx) => {
      const jMat = idx === 0 ? jerryMat1 : jerryMat2;
      addRoundedBox(pickupGroup, 0.17, 0.46, 0.32, 0.028, jMat, jx, 1.09, 0.22, 0, idx === 0 ? 0.05 : -0.04, 0, 3);
      addRoundedBox(pickupGroup, 0.055, 0.06, 0.055, 0.010, darkMetalMat, jx, 1.34, 0.14, 0, 0, 0, 2);
    });

    // ==================== 8. ЦЕЛЬНОГНУТАЯ ДУГА БЕЗОПАСНОСТИ (ROLLBAR) ====================
    addBentTube(
      pickupGroup,
      [
        new THREE.Vector3(-0.84, 1.44, -0.04),
        new THREE.Vector3(-0.84, 2.08, -0.04),
        new THREE.Vector3(-0.74, 2.16, -0.04),
        new THREE.Vector3(0.74, 2.16, -0.04),
        new THREE.Vector3(0.84, 2.08, -0.04),
        new THREE.Vector3(0.84, 1.44, -0.04)
      ],
      0.038,
      darkMetalMat,
      40,
      false
    );

    [-0.84, 0.84].forEach((x) => {
      addBentTube(
        pickupGroup,
        [
          new THREE.Vector3(x, 2.10, -0.04),
          new THREE.Vector3(x, 1.84, 0.28),
          new THREE.Vector3(x, 1.45, 0.68)
        ],
        0.032,
        darkMetalMat,
        20,
        false
      );
    });

    for (let x = -0.68; x <= 0.68; x += 0.17) {
      addBox(pickupGroup, 0.018, 0.68, 0.018, darkMetalMat, x, 1.81, -0.04);
    }

    // Скруглённые светодиодные прожекторы на дуге
    [-0.48, 0.48].forEach((lx) => {
      addRoundedBox(pickupGroup, 0.17, 0.085, 0.075, 0.018, darkMetalMat, lx, 2.22, -0.05, 0, 0, 0, 3);
      const pod = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.06), headlightMat);
      pod.rotation.y = Math.PI;
      pod.position.set(lx, 2.22, -0.09);
      pickupGroup.add(pod);
    });

    // ==================== 9. ОДИНОЧНЫЙ ПУЛЕМЁТ 12.7 ММ НА ТУРЕЛИ В КУЗОВЕ ====================
    const turret = createSingleHMG127Turret(
      darkMetalMat,
      chassisSteelMat,
      brassMat,
      crateMat,
      rubberMat,
      sightOpticMat
    );
    turret.base.position.set(0, 0.86, 0.72);
    pickupGroup.add(turret.base);

    function setTurretAim(yawRad, pitchRad) {
      if (typeof yawRad === 'number') {
        turret.yaw.rotation.y = yawRad;
      }
      if (typeof pitchRad === 'number') {
        // Ограничение углов возвышения от -15° до +65°
        turret.pitch.rotation.x = Math.max(-0.26, Math.min(1.14, pitchRad));
      }
    }

    // ==================== 10. ИНИЦИАЛИЗАЦИЯ СИСТЕМЫ КОЛЛИЗИЙ ====================
    const collisionSystem = createPickupCollisionSystem(pickupGroup, turret.yaw);

    pickupGroup.userData.turret = {
      base: turret.base,
      yaw: turret.yaw,
      pitch: turret.pitch,
      muzzle: turret.muzzle,
      setAim: setTurretAim
    };
    pickupGroup.userData.colliders = collisionSystem.colliders;
    pickupGroup.userData.colliderMeshes = collisionSystem.meshes;
    pickupGroup.userData.updateColliders = collisionSystem.update;
    pickupGroup.userData.checkSphereCollision = collisionSystem.checkSphere;
    pickupGroup.userData.checkBoxCollision = collisionSystem.checkBox;
    pickupGroup.userData.resolveCollision = collisionSystem.resolveSphere;

    return {
      group: pickupGroup,
      materials: {
        camoMat,
        darkMetalMat,
        rubberMat,
        alloyRimMat,
        glassMat
      },
      turret: pickupGroup.userData.turret,
      colliders: collisionSystem.colliders,
      colliderMeshes: collisionSystem.meshes,
      updateColliders: collisionSystem.update,
      checkSphereCollision: collisionSystem.checkSphere,
      checkBoxCollision: collisionSystem.checkBox,
      resolveCollision: collisionSystem.resolveSphere,
      getWorldBoundingBox: collisionSystem.getWorldBoundingBox
    };
  };
})(window.PVO);