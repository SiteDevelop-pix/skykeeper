window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  function getOrCreateLightweightPickup4Textures() {
    if (PVO._pickup4LightweightTextures) {
      return PVO._pickup4LightweightTextures;
    }

    const TEX_SIZE = 256;
    const TILE = 64;

    function configureTex(canvas, repeatX, repeatY, isSRGB) {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 1, repeatY || 1);
      tex.anisotropy = 2;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      if (isSRGB && THREE.SRGBColorSpace) {
        tex.colorSpace = THREE.SRGBColorSpace;
      }
      tex.needsUpdate = true;
      return tex;
    }

    let seed = 884219;
    function rand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    // 1. Осколочный пустынно-такстический камуфляж (Coyote / Khaki / Slate-Grey)
    const paintDiffCanvas = document.createElement('canvas');
    paintDiffCanvas.width = TEX_SIZE;
    paintDiffCanvas.height = TEX_SIZE;
    const pCtx = paintDiffCanvas.getContext('2d');

    const paintBumpCanvas = document.createElement('canvas');
    paintBumpCanvas.width = TEX_SIZE;
    paintBumpCanvas.height = TEX_SIZE;
    const pbCtx = paintBumpCanvas.getContext('2d');

    const paintRoughCanvas = document.createElement('canvas');
    paintRoughCanvas.width = TEX_SIZE;
    paintRoughCanvas.height = TEX_SIZE;
    const prCtx = paintRoughCanvas.getContext('2d');

    pCtx.fillStyle = '#8b7e66';
    pCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    pbCtx.fillStyle = '#808080';
    pbCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    prCtx.fillStyle = '#b4b4b4';
    prCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

    const splinterPalette = ['#5b5a4d', '#3a3e3a', '#a6997e', '#6d624d', '#494c44'];
    for (let i = 0; i < 42; i++) {
      const cx = rand() * TEX_SIZE;
      const cy = rand() * TEX_SIZE;
      const rx = 18 + rand() * 44;
      const ry = 10 + rand() * 26;
      const rot = Math.floor(rand() * 8) * (Math.PI / 8);
      const col = splinterPalette[Math.floor(rand() * splinterPalette.length)];
      const verts = 4 + Math.floor(rand() * 3);
      const pts = [];
      for (let k = 0; k < verts; k++) {
        const a = (k / verts) * Math.PI * 2 + (rand() - 0.5) * 0.35;
        const m = 0.65 + rand() * 0.5;
        pts.push([Math.cos(a) * rx * m, Math.sin(a) * ry * m]);
      }

      for (let ox = -TEX_SIZE; ox <= TEX_SIZE; ox += TEX_SIZE) {
        for (let oy = -TEX_SIZE; oy <= TEX_SIZE; oy += TEX_SIZE) {
          if (cx + ox < -60 || cx + ox > TEX_SIZE + 60 || cy + oy < -60 || cy + oy > TEX_SIZE + 60) continue;
          pCtx.save();
          pCtx.translate(cx + ox, cy + oy);
          pCtx.rotate(rot);
          pCtx.beginPath();
          pts.forEach((pt, idx) => {
            if (idx === 0) pCtx.moveTo(pt[0], pt[1]);
            else pCtx.lineTo(pt[0], pt[1]);
          });
          pCtx.closePath();
          pCtx.fillStyle = col;
          pCtx.fill();
          pCtx.restore();
        }
      }
    }

    // Матовая зернистость порошкового покрытия
    const grainTile = document.createElement('canvas');
    grainTile.width = TILE;
    grainTile.height = TILE;
    const gCtx = grainTile.getContext('2d');
    const gImg = gCtx.createImageData(TILE, TILE);
    for (let i = 0; i < gImg.data.length; i += 4) {
      const v = 126 + Math.floor((rand() - 0.5) * 42);
      gImg.data[i] = v;
      gImg.data[i + 1] = v;
      gImg.data[i + 2] = v;
      gImg.data[i + 3] = 40;
    }
    gCtx.putImageData(gImg, 0, 0);
    const grainPattern = pCtx.createPattern(grainTile, 'repeat');
    pCtx.fillStyle = grainPattern;
    pCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    pbCtx.fillStyle = grainPattern;
    pbCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

    // Боевые потёртости и царапины до металла
    for (let i = 0; i < 64; i++) {
      const x1 = rand() * TEX_SIZE;
      const y1 = rand() * TEX_SIZE;
      const len = 4 + rand() * 16;
      const ang = (rand() - 0.5) * 0.45;
      const x2 = x1 + Math.cos(ang) * len;
      const y2 = y1 + Math.sin(ang) * len;

      pCtx.strokeStyle = rand() > 0.4 ? 'rgba(185, 178, 162, 0.25)' : 'rgba(35, 34, 30, 0.30)';
      pCtx.lineWidth = 0.9 + rand() * 1.1;
      pCtx.beginPath();
      pCtx.moveTo(x1, y1);
      pCtx.lineTo(x2, y2);
      pCtx.stroke();

      pbCtx.strokeStyle = 'rgba(42, 42, 42, 0.55)';
      pbCtx.lineWidth = 1.1;
      pbCtx.beginPath();
      pbCtx.moveTo(x1, y1);
      pbCtx.lineTo(x2, y2);
      pbCtx.stroke();

      prCtx.strokeStyle = 'rgba(65, 65, 65, 0.5)';
      prCtx.lineWidth = 1.3;
      prCtx.beginPath();
      prCtx.moveTo(x1, y1);
      prCtx.lineTo(x2, y2);
      prCtx.stroke();
    }

    // Швы бронепанелей и ряды заклёпок (горизонтальные + вертикальные)
    pCtx.strokeStyle = 'rgba(28, 26, 22, 0.38)';
    pCtx.lineWidth = 1.6;
    pbCtx.strokeStyle = 'rgba(32, 32, 32, 0.78)';
    pbCtx.lineWidth = 2.2;
    for (let g = 64; g < TEX_SIZE; g += 128) {
      pCtx.beginPath();
      pCtx.moveTo(g, 0);
      pCtx.lineTo(g, TEX_SIZE);
      pCtx.moveTo(0, g);
      pCtx.lineTo(TEX_SIZE, g);
      pCtx.stroke();

      pbCtx.beginPath();
      pbCtx.moveTo(g, 0);
      pbCtx.lineTo(g, TEX_SIZE);
      pbCtx.moveTo(0, g);
      pbCtx.lineTo(TEX_SIZE, g);
      pbCtx.stroke();

      for (let r = 10; r < TEX_SIZE; r += 20) {
        pbCtx.fillStyle = '#dcdcdc';
        pbCtx.beginPath();
        pbCtx.arc(g - 4, r, 1.35, 0, Math.PI * 2);
        pbCtx.arc(g + 4, r, 1.35, 0, Math.PI * 2);
        pbCtx.fill();
      }
    }

    // 2. Агрессивный V-образный грязевой протектор (Mud-Terrain Chevron)
    const tireDiffCanvas = document.createElement('canvas');
    tireDiffCanvas.width = TEX_SIZE;
    tireDiffCanvas.height = TEX_SIZE;
    const tdCtx = tireDiffCanvas.getContext('2d');

    const tireBumpCanvas = document.createElement('canvas');
    tireBumpCanvas.width = TEX_SIZE;
    tireBumpCanvas.height = TEX_SIZE;
    const tbCtx = tireBumpCanvas.getContext('2d');

    tdCtx.fillStyle = '#0c0d0f';
    tdCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    tbCtx.fillStyle = '#181818';
    tbCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

    const rows = 14;
    const rowH = TEX_SIZE / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 2) * 4;

      // Левые и правые V-образные грунтозацепы
      [
        { x0: 8, x1: 112, y0: y + 2, y1: y + rowH * 0.65 },
        { x0: 248, x1: 144, y0: y + 2, y1: y + rowH * 0.65 }
      ].forEach((lug) => {
        const thick = rowH * 0.58;
        [
          { ctx: tdCtx, col: '#1c1f22' },
          { ctx: tbCtx, col: '#f2f2f2' }
        ].forEach(({ ctx, col }) => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(lug.x0, lug.y0 + offset * 0.3);
          ctx.lineTo(lug.x1, lug.y1 + offset * 0.3);
          ctx.lineTo(lug.x1, lug.y1 + thick + offset * 0.3);
          ctx.lineTo(lug.x0, lug.y0 + thick + offset * 0.3);
          ctx.closePath();
          ctx.fill();
        });
      });

      // Центральные ромбовидные шашки
      const cx = 128;
      const cy = y + rowH * 0.5;
      [
        { ctx: tdCtx, col: '#1f2226' },
        { ctx: tbCtx, col: '#ffffff' }
      ].forEach(({ ctx, col }) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(cx, cy - rowH * 0.36);
        ctx.lineTo(cx + 14, cy);
        ctx.lineTo(cx, cy + rowH * 0.36);
        ctx.lineTo(cx - 14, cy);
        ctx.closePath();
        ctx.fill();
      });
    }

    // 3. Порошковый тёмный оружейный металл (Gunmetal)
    const metalDiffCanvas = document.createElement('canvas');
    metalDiffCanvas.width = TEX_SIZE;
    metalDiffCanvas.height = TEX_SIZE;
    const mdCtx = metalDiffCanvas.getContext('2d');

    const metalBumpCanvas = document.createElement('canvas');
    metalBumpCanvas.width = TEX_SIZE;
    metalBumpCanvas.height = TEX_SIZE;
    const mbCtx = metalBumpCanvas.getContext('2d');

    mdCtx.fillStyle = '#202428';
    mdCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    mbCtx.fillStyle = '#808080';
    mbCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

    for (let i = 0; i < 320; i++) {
      const x = rand() * TEX_SIZE;
      const y = rand() * TEX_SIZE;
      const r = 1 + rand() * 3.5;
      const bright = rand() > 0.5;
      mdCtx.fillStyle = bright ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
      mdCtx.fillRect(x, y, r * 3, 1.2);
      mbCtx.fillStyle = bright ? 'rgba(215,215,215,0.09)' : 'rgba(45,45,45,0.09)';
      mbCtx.fillRect(x, y, r * 3, 1.2);
    }

    // 4. Продольно-ребристое покрытие кузова (Heavy Ribbed Rhino-Liner)
    const bedDiffCanvas = document.createElement('canvas');
    bedDiffCanvas.width = TEX_SIZE;
    bedDiffCanvas.height = TEX_SIZE;
    const bdCtx = bedDiffCanvas.getContext('2d');

    const bedBumpCanvas = document.createElement('canvas');
    bedBumpCanvas.width = TEX_SIZE;
    bedBumpCanvas.height = TEX_SIZE;
    const bbCtx = bedBumpCanvas.getContext('2d');

    bdCtx.fillStyle = '#151719';
    bdCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    bbCtx.fillStyle = '#3c3c3c';
    bbCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

    const ribSpacing = 16;
    for (let x = 0; x < TEX_SIZE; x += ribSpacing) {
      bdCtx.fillStyle = '#23272b';
      bdCtx.fillRect(x + 3, 0, 8, TEX_SIZE);
      bdCtx.fillStyle = '#2d3237';
      bdCtx.fillRect(x + 4, 0, 2, TEX_SIZE);

      bbCtx.fillStyle = '#dcdcdc';
      bbCtx.fillRect(x + 3, 0, 8, TEX_SIZE);
      bbCtx.fillStyle = '#ffffff';
      bbCtx.fillRect(x + 5, 0, 4, TEX_SIZE);
    }

    // 5. Стёганая тактическая обивка салона (Diamond Cordura)
    const seatDiffCanvas = document.createElement('canvas');
    seatDiffCanvas.width = TEX_SIZE;
    seatDiffCanvas.height = TEX_SIZE;
    const sdCtx = seatDiffCanvas.getContext('2d');

    const seatBumpCanvas = document.createElement('canvas');
    seatBumpCanvas.width = TEX_SIZE;
    seatBumpCanvas.height = TEX_SIZE;
    const sbCtx = seatBumpCanvas.getContext('2d');

    sdCtx.fillStyle = '#282724';
    sdCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    sbCtx.fillStyle = '#909090';
    sbCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

    sdCtx.strokeStyle = '#171614';
    sdCtx.lineWidth = 2;
    sbCtx.strokeStyle = '#303030';
    sbCtx.lineWidth = 2.5;
    const qStep = 32;
    for (let i = -TEX_SIZE; i < TEX_SIZE * 2; i += qStep) {
      sdCtx.beginPath();
      sdCtx.moveTo(i, 0);
      sdCtx.lineTo(i + TEX_SIZE, TEX_SIZE);
      sdCtx.moveTo(i, TEX_SIZE);
      sdCtx.lineTo(i + TEX_SIZE, 0);
      sdCtx.stroke();

      sbCtx.beginPath();
      sbCtx.moveTo(i, 0);
      sbCtx.lineTo(i + TEX_SIZE, TEX_SIZE);
      sbCtx.moveTo(i, TEX_SIZE);
      sbCtx.lineTo(i + TEX_SIZE, 0);
      sbCtx.stroke();
    }

    // 6. Сотовая решётка радиатора (Honeycomb Mesh)
    const meshCanvas = document.createElement('canvas');
    meshCanvas.width = TEX_SIZE;
    meshCanvas.height = TEX_SIZE;
    const rCtx = meshCanvas.getContext('2d');
    rCtx.fillStyle = '#0c0d0f';
    rCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    rCtx.strokeStyle = '#2a2f34';
    rCtx.lineWidth = 2.6;
    const hexR = 12;
    const hexH = Math.sqrt(3) * hexR;
    for (let row = -1; row < TEX_SIZE / (hexH * 0.5) + 2; row++) {
      for (let col = -1; col < TEX_SIZE / (hexR * 1.5) + 2; col++) {
        const hx = col * hexR * 1.5;
        const hy = row * hexH + (col % 2 === 0 ? 0 : hexH * 0.5);
        rCtx.beginPath();
        for (let s = 0; s < 6; s++) {
          const a = (s * Math.PI) / 3;
          const px = hx + Math.cos(a) * hexR;
          const py = hy + Math.sin(a) * hexR;
          if (s === 0) rCtx.moveTo(px, py);
          else rCtx.lineTo(px, py);
        }
        rCtx.closePath();
        rCtx.stroke();
      }
    }

    // 7. Тактический ящик / кейс с маркировкой
    const crateDiffCanvas = document.createElement('canvas');
    crateDiffCanvas.width = TEX_SIZE;
    crateDiffCanvas.height = TEX_SIZE;
    const cdCtx = crateDiffCanvas.getContext('2d');

    cdCtx.fillStyle = '#3d392d';
    cdCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    cdCtx.strokeStyle = '#201e17';
    cdCtx.lineWidth = 5;
    cdCtx.strokeRect(6, 6, TEX_SIZE - 12, TEX_SIZE - 12);
    cdCtx.fillStyle = '#2b281f';
    cdCtx.fillRect(16, 20, TEX_SIZE - 32, 16);
    cdCtx.fillRect(16, TEX_SIZE - 36, TEX_SIZE - 32, 16);
    cdCtx.fillStyle = '#e0c97e';
    cdCtx.font = 'bold 20px monospace';
    cdCtx.textAlign = 'center';
    cdCtx.fillText('PVO // HEAVY 02', TEX_SIZE * 0.5, TEX_SIZE * 0.46);
    cdCtx.font = 'bold 14px monospace';
    cdCtx.fillText('AMMO & OPTICS CASE', TEX_SIZE * 0.5, TEX_SIZE * 0.62);

    PVO._pickup4LightweightTextures = {
      paintDiff: configureTex(paintDiffCanvas, 0.55, 0.55, true),
      paintBump: configureTex(paintBumpCanvas, 0.55, 0.55, false),
      paintRough: configureTex(paintRoughCanvas, 0.55, 0.55, false),
      tireDiff: configureTex(tireDiffCanvas, 1, 2, true),
      tireBump: configureTex(tireBumpCanvas, 1, 2, false),
      metalDiff: configureTex(metalDiffCanvas, 1, 1, true),
      metalBump: configureTex(metalBumpCanvas, 1, 1, false),
      bedDiff: configureTex(bedDiffCanvas, 3, 2, true),
      bedBump: configureTex(bedBumpCanvas, 3, 2, false),
      seatDiff: configureTex(seatDiffCanvas, 3, 3, true),
      seatBump: configureTex(seatBumpCanvas, 3, 3, false),
      grilleMeshDiff: configureTex(meshCanvas, 3, 1.4, true),
      crateDiff: configureTex(crateDiffCanvas, 1, 1, true)
    };

    return PVO._pickup4LightweightTextures;
  }

  PVO.createPickupModel4 = function (options) {
    const {
      scene,
      baseHeight = 0,
      pickupTextures: pTex = {}
    } = options || {};

    const texLite = getOrCreateLightweightPickup4Textures();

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

    function castsBoxShadow(w, h, d) {
      const width = Math.abs(w);
      const height = Math.abs(h);
      const depth = Math.abs(d);
      return Math.max(width, height, depth) >= 0.3 &&
        width * height + width * depth + height * depth >= 0.24;
    }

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
        bevelSegments: bevelSegs || 3
      });
      geo.center();

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
      mesh.castShadow = castsBoxShadow(w, h, d);
      mesh.receiveShadow = mesh.castShadow;
      parent.add(mesh);
      return mesh;
    }

    function addBentTube(parent, pts, radius, mat, tubularSegs, capEnds) {
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, tubularSegs || 24, radius, 10, false);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = radius >= 0.04 && 2 * Math.PI * radius * curve.getLength() >= 0.22;
      mesh.receiveShadow = mesh.castShadow;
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

    // Боковая панель с трапециевидной аркой (характерный стиль тяжёлого тактического пикапа)
    function createAngularSidePanel(cfg) {
      const {
        zStart,
        zEnd,
        yBottom,
        yTopFront,
        yTopRear,
        archZ,
        archHalfBottom = 0.56,
        archHalfTop = 0.34,
        archTopY = 1.04,
        thickness = 0.084,
        bevelSize = 0.016,
        bevelThickness = 0.020,
        chamferFront = false,
        chamferRear = false,
        mat
      } = cfg;

      const shape = new THREE.Shape();
      const fChamfer = chamferFront ? 0.06 : 0.015;
      const rChamfer = chamferRear ? 0.05 : 0.015;

      shape.moveTo(zStart + fChamfer, yBottom);

      const aL = archZ - archHalfBottom;
      const aLT = archZ - archHalfTop;
      const aRT = archZ + archHalfTop;
      const aR = archZ + archHalfBottom;

      if (aL > zStart + fChamfer) {
        shape.lineTo(aL, yBottom);
      }
      shape.lineTo(aLT, archTopY);
      shape.lineTo(aRT, archTopY);
      shape.lineTo(aR, yBottom);

      if (aR < zEnd - rChamfer) {
        shape.lineTo(zEnd - rChamfer, yBottom);
      }
      shape.lineTo(zEnd, yBottom + rChamfer);
      shape.lineTo(zEnd, yTopRear - rChamfer);
      shape.lineTo(zEnd - rChamfer, yTopRear);
      shape.lineTo(zStart + fChamfer, yTopFront);

      if (chamferFront) {
        shape.lineTo(zStart, yTopFront - fChamfer * 1.4);
        shape.lineTo(zStart, yBottom + fChamfer);
      } else {
        shape.lineTo(zStart, yBottom);
      }
      shape.closePath();

      const coreDepth = Math.max(0.01, thickness - bevelThickness * 1.2);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: coreDepth,
        bevelEnabled: true,
        bevelThickness,
        bevelSize,
        bevelSegments: 3
      });
      geo.rotateY(-Math.PI / 2);
      geo.translate(coreDepth * 0.5, 0, 0);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }

    // Трапециевидный болтовой расширитель арки
    function createBoltedFenderFlare(archZ, yBottom, archHalfBottom, archHalfTop, archTopY, sideSign, flareMat, boltMat) {
      const grp = new THREE.Group();
      const pad = 0.095;

      const shape = new THREE.Shape();
      // Внешний контур
      shape.moveTo(archZ - archHalfBottom - pad, yBottom);
      shape.lineTo(archZ - archHalfTop - pad * 0.8, archTopY + pad * 0.92);
      shape.lineTo(archZ + archHalfTop + pad * 0.8, archTopY + pad * 0.92);
      shape.lineTo(archZ + archHalfBottom + pad, yBottom);
      // Внутренний вырез
      shape.lineTo(archZ + archHalfBottom - 0.01, yBottom);
      shape.lineTo(archZ + archHalfTop - 0.005, archTopY - 0.005);
      shape.lineTo(archZ - archHalfTop + 0.005, archTopY - 0.005);
      shape.lineTo(archZ - archHalfBottom + 0.01, yBottom);
      shape.closePath();

      const depth = 0.092;
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.010,
        bevelSegments: 2
      });
      geo.rotateY(-Math.PI / 2);
      geo.translate(depth * 0.5, 0, 0);

      const flareMesh = new THREE.Mesh(geo, flareMat);
      flareMesh.castShadow = true;
      flareMesh.receiveShadow = true;
      grp.add(flareMesh);

      // Болты крепления расширителя по периметру
      const boltGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.016, 6);
      boltGeo.rotateZ(Math.PI / 2);
      const boltPts = [
        [archZ - archHalfBottom - 0.045, yBottom + 0.05],
        [archZ - (archHalfBottom + archHalfTop) * 0.5 - 0.042, (yBottom + archTopY) * 0.5 + 0.03],
        [archZ - archHalfTop - 0.025, archTopY + 0.048],
        [archZ, archTopY + 0.050],
        [archZ + archHalfTop + 0.025, archTopY + 0.048],
        [archZ + (archHalfBottom + archHalfTop) * 0.5 + 0.042, (yBottom + archTopY) * 0.5 + 0.03],
        [archZ + archHalfBottom + 0.045, yBottom + 0.05]
      ];
      boltPts.forEach(([bz, by]) => {
        const bolt = new THREE.Mesh(boltGeo, boltMat);
        bolt.position.set(sideSign * (depth * 0.5 + 0.010), by, bz);
        grp.add(bolt);
      });

      return grp;
    }

    // Тяжёлое 37" внедорожное колесо с 8-спицевым диском и бедлоком
    function createHeavyBeadlockWheel(
      tireMat,
      sidewallMat,
      rimMat,
      beadlockRingMat,
      boltMat,
      brakeDiscMat,
      caliperMat,
      isLeftSide
    ) {
      const g = new THREE.Group();
      const R = 0.45;
      const W = 0.32;

      const tireGeo = new THREE.CylinderGeometry(R, R, W, 38, 1, true);
      tireGeo.rotateZ(Math.PI / 2);
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      tire.receiveShadow = true;
      g.add(tire);

      const sidewallTor = new THREE.TorusGeometry(R * 0.77, 0.106, 16, 38);
      sidewallTor.rotateY(Math.PI / 2);
      [-W * 0.25, W * 0.25].forEach((xOff) => {
        const sw = new THREE.Mesh(sidewallTor, sidewallMat);
        sw.position.x = xOff;
        sw.scale.set(0.60, 1.0, 1.0);
        g.add(sw);
      });

      // Крупные боковые грунтозацепы на плече шины
      const lugGeo = new THREE.BoxGeometry(W * 0.36, 0.030, 0.052);
      const lugCount = 20;
      for (let i = 0; i < lugCount; i++) {
        const ang = (i / lugCount) * Math.PI * 2;
        [-1, 1].forEach((sideSign) => {
          const phase = sideSign > 0 ? 0 : Math.PI / lugCount;
          const a = ang + phase;
          const lug = new THREE.Mesh(lugGeo, sidewallMat);
          lug.position.set(
            sideSign * (W * 0.32),
            Math.cos(a) * (R - 0.004),
            Math.sin(a) * (R - 0.004)
          );
          lug.rotation.x = -a;
          g.add(lug);
        });
      }

      const rimRadius = R * 0.56;
      const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, W * 0.88, 32, 1, true);
      barrelGeo.rotateZ(Math.PI / 2);
      g.add(new THREE.Mesh(barrelGeo, rimMat));

      // Широкое внешнее кольцо бедлока
      const ringGeo = new THREE.TorusGeometry(rimRadius * 0.96, 0.025, 12, 36);
      ringGeo.rotateY(Math.PI / 2);
      const outerRing = new THREE.Mesh(ringGeo, beadlockRingMat);
      outerRing.position.x = W * 0.44;
      g.add(outerRing);

      // 16 болтов бедлока
      const beadBoltGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.018, 6);
      beadBoltGeo.rotateZ(Math.PI / 2);
      for (let b = 0; b < 16; b++) {
        const bang = (b / 16) * Math.PI * 2;
        const bBolt = new THREE.Mesh(beadBoltGeo, boltMat);
        bBolt.position.set(
          W * 0.465,
          Math.cos(bang) * (rimRadius * 0.96),
          Math.sin(bang) * (rimRadius * 0.96)
        );
        g.add(bBolt);
      }

      // Тормозной диск и массивный суппорт
      const brakeGeo = new THREE.CylinderGeometry(rimRadius * 0.82, rimRadius * 0.82, 0.028, 28);
      brakeGeo.rotateZ(Math.PI / 2);
      const brakeDisc = new THREE.Mesh(brakeGeo, brakeDiscMat);
      brakeDisc.position.x = -0.02;
      g.add(brakeDisc);
      addRoundedBox(g, 0.072, 0.135, 0.082, 0.014, caliperMat, -0.02, rimRadius * 0.54, 0.05, 0, 0, 0, 2);

      // 8 вогнутых спиц
      const spokeCount = 8;
      for (let i = 0; i < spokeCount; i++) {
        const ang = (i / spokeCount) * Math.PI * 2;
        addRoundedBox(
          g,
          0.036,
          rimRadius * 0.78,
          0.040,
          0.006,
          rimMat,
          W * 0.30,
          Math.cos(ang) * (rimRadius * 0.52),
          Math.sin(ang) * (rimRadius * 0.52),
          -ang,
          0,
          0,
          2
        );
      }

      // Глубокая тяжёлая ступица 8-lug (как у Super Duty)
      const hubGeo = new THREE.CylinderGeometry(0.076, 0.092, 0.11, 20);
      hubGeo.rotateZ(Math.PI / 2);
      const hub = new THREE.Mesh(hubGeo, rimMat);
      hub.position.x = W * 0.34;
      g.add(hub);

      const capGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.048, 16);
      capGeo.rotateZ(Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, beadlockRingMat);
      cap.position.x = W * 0.42;
      g.add(cap);

      const lugNutGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.032, 6);
      lugNutGeo.rotateZ(Math.PI / 2);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const nut = new THREE.Mesh(lugNutGeo, boltMat);
        nut.position.set(W * 0.40, Math.cos(ang) * 0.064, Math.sin(ang) * 0.064);
        g.add(nut);
      }

      if (isLeftSide) {
        g.rotation.y = Math.PI;
      }
      return g;
    }

    // 4-спицевый тактический руль со скошенным низом
    function createTacticalSteeringWheel(rimMat, spokeMat, hubMat, accentMat) {
      const swGroup = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 14, 34), rimMat);
      swGroup.add(ring);

      // Красная/янтарная нулевая метка сверху обода
      addRoundedBox(swGroup, 0.026, 0.046, 0.046, 0.005, accentMat, 0, 0.18, 0, 0, 0, 0, 2);

      addRoundedBox(swGroup, 0.115, 0.095, 0.036, 0.016, hubMat, 0, 0, 0, 0, 0, 0, 2);
      addRoundedBox(swGroup, 0.14, 0.028, 0.018, 0.005, spokeMat, -0.10, 0.01, 0, 0, 0, -0.10, 2);
      addRoundedBox(swGroup, 0.14, 0.028, 0.018, 0.005, spokeMat, 0.10, 0.01, 0, 0, 0, 0.10, 2);
      addRoundedBox(swGroup, 0.028, 0.135, 0.018, 0.005, spokeMat, -0.045, -0.10, 0, 0, 0, 0.18, 2);
      addRoundedBox(swGroup, 0.028, 0.135, 0.018, 0.005, spokeMat, 0.045, -0.10, 0, 0, 0, -0.18, 2);
      return swGroup;
    }

    function createTacticalSeat(fabricMat, bolsterMat, frameMat) {
      const seatGroup = new THREE.Group();

      addBox(seatGroup, 0.036, 0.05, 0.44, frameMat, -0.18, 0.025, 0);
      addBox(seatGroup, 0.036, 0.05, 0.44, frameMat, 0.18, 0.025, 0);

      addRoundedBox(seatGroup, 0.46, 0.092, 0.45, 0.022, bolsterMat, 0, 0.088, 0.01, 0, 0, 0, 3);
      addRoundedBox(seatGroup, 0.32, 0.052, 0.41, 0.014, fabricMat, 0, 0.118, 0.01, 0, 0, 0, 3);
      addRoundedBox(seatGroup, 0.078, 0.12, 0.44, 0.020, bolsterMat, -0.21, 0.12, 0.01, 0, 0, 0, 3);
      addRoundedBox(seatGroup, 0.078, 0.12, 0.44, 0.020, bolsterMat, 0.21, 0.12, 0.01, 0, 0, 0, 3);

      const backGroup = new THREE.Group();
      backGroup.position.set(0, 0.12, 0.21);
      backGroup.rotation.x = 0.16;
      seatGroup.add(backGroup);

      addRoundedBox(backGroup, 0.45, 0.52, 0.084, 0.022, bolsterMat, 0, 0.26, 0, 0, 0, 0, 3);
      addRoundedBox(backGroup, 0.30, 0.45, 0.046, 0.012, fabricMat, 0, 0.26, -0.026, 0, 0, 0, 3);
      addRoundedBox(backGroup, 0.078, 0.50, 0.11, 0.020, bolsterMat, -0.20, 0.26, -0.018, 0, 0, 0, 3);
      addRoundedBox(backGroup, 0.078, 0.50, 0.11, 0.020, bolsterMat, 0.20, 0.26, -0.018, 0, 0, 0, 3);

      addCyl(backGroup, 0.009, 0.009, 0.11, 8, frameMat, -0.09, 0.55, 0);
      addCyl(backGroup, 0.009, 0.009, 0.11, 8, frameMat, 0.09, 0.55, 0);
      addRoundedBox(backGroup, 0.26, 0.155, 0.082, 0.024, bolsterMat, 0, 0.64, -0.008, 0, 0, 0, 3);

      return seatGroup;
    }

    // Передняя дверь с двойным выносным буксировочным зеркалом
    function createFrontCrewDoor(outerMat, innerMat, trimMat, glassMat, handleMat, mirrorGlassMat, amberMat, sideSign) {
      const door = new THREE.Group();
      const w = 0.082;
      const hLower = 0.74;
      const d = 0.94;
      const zFront = -d * 0.5;
      const zBack = d * 0.5;

      addRoundedBox(door, w, hLower, d, 0.018, outerMat, 0, hLower * 0.5, 0, 0, 0, 0, 3);
      // Нижняя броненакладка двери
      addRoundedBox(door, 0.022, 0.16, d * 0.94, 0.008, trimMat, sideSign * (w * 0.52), 0.13, 0, 0, 0, 0, 2);
      // Ребро жёсткости по верхнему поясу
      addRoundedBox(door, 0.014, 0.032, d * 0.94, 0.005, outerMat, sideSign * (w * 0.54), 0.62, 0, 0, 0, 0, 2);

      // Внутренняя карта двери
      addRoundedBox(door, 0.024, hLower * 0.88, d * 0.90, 0.008, innerMat, -sideSign * (w * 0.48), hLower * 0.5, 0, 0, 0, 0, 2);
      addRoundedBox(door, 0.062, 0.060, d * 0.58, 0.016, innerMat, -sideSign * (w * 0.68), 0.45, 0.04, 0, 0, 0, 2);
      addRoundedBox(door, 0.024, 0.034, 0.12, 0.008, handleMat, -sideSign * (w * 0.62), 0.58, 0.22, 0, 0, 0, 2);

      // Наружная ручка
      addRoundedBox(door, 0.020, 0.072, 0.18, 0.008, trimMat, sideSign * (w * 0.50), 0.60, 0.29, 0, 0, 0, 2);
      addRoundedBox(door, 0.032, 0.030, 0.14, 0.008, handleMat, sideSign * (w * 0.66), 0.60, 0.29, 0, 0, 0, 2);

      // Оконная рамка с наклоном A-стойки
      addRoundedBox(door, w * 1.04, 0.028, d * 0.96, 0.006, trimMat, 0, hLower, 0, 0, 0, 0, 2);
      const yTop = 1.35;
      const zFrontTop = zFront + 0.29;
      const dz = zFrontTop - zFront;
      const dy = yTop - hLower;
      const slantLen = Math.hypot(dz, dy);
      const slantAng = Math.atan2(dz, dy);

      addRoundedBox(door, w * 0.72, slantLen, 0.052, 0.012, outerMat, 0, (hLower + yTop) * 0.5, (zFront + zFrontTop) * 0.5, slantAng, 0, 0, 2);
      addRoundedBox(door, w * 0.72, dy, 0.054, 0.012, outerMat, 0, (hLower + yTop) * 0.5, zBack - 0.024, 0, 0, 0, 2);
      addRoundedBox(door, w * 0.72, 0.046, zBack - zFrontTop, 0.012, outerMat, 0, yTop - 0.018, (zFrontTop + zBack) * 0.5, 0, 0, 0, 2);

      const glassShape = new THREE.Shape();
      glassShape.moveTo(zFront + 0.04, hLower + 0.01);
      glassShape.lineTo(zBack - 0.04, hLower + 0.01);
      glassShape.lineTo(zBack - 0.04, yTop - 0.035);
      glassShape.lineTo(zFrontTop + 0.025, yTop - 0.035);
      glassShape.closePath();

      const glassGeo = new THREE.ExtrudeGeometry(glassShape, { depth: 0.012, bevelEnabled: false });
      glassGeo.rotateY(-Math.PI / 2);
      glassGeo.translate(0.006, 0, 0);
      door.add(new THREE.Mesh(glassGeo, glassMat));

      // Двухрычажное тяжёлое буксировочное зеркало (Tow Mirror)
      addRoundedBox(door, 0.036, 0.14, 0.12, 0.008, trimMat, sideSign * (w * 0.36), hLower + 0.07, zFront + 0.10, 0, 0, 0, 2);
      [hLower + 0.03, hLower + 0.14].forEach((my) => {
        addCyl(door, 0.012, 0.012, 0.24, 10, trimMat, sideSign * 0.14, my, zFront + 0.10, 0, 0, Math.PI / 2);
      });
      addRoundedBox(door, 0.145, 0.24, 0.088, 0.022, trimMat, sideSign * 0.25, hLower + 0.095, zFront + 0.10, 0, 0, 0, 3);
      addRoundedBox(door, 0.118, 0.21, 0.010, 0.004, mirrorGlassMat, sideSign * 0.25, hLower + 0.095, zFront + 0.144, 0, 0, 0, 2);
      // Полоска повторителя поворота на торце зеркала
      addBox(door, 0.014, 0.09, 0.026, amberMat, sideSign * 0.324, hLower + 0.095, zFront + 0.085);

      return door;
    }

    // Задняя дверь Crew-Cab
    function createRearCrewDoor(outerMat, innerMat, trimMat, glassMat, handleMat, sideSign) {
      const door = new THREE.Group();
      const w = 0.082;
      const hLower = 0.74;
      const d = 0.68;
      const zFront = -d * 0.5;
      const zBack = d * 0.5;
      const yTop = 1.35;

      addRoundedBox(door, w, hLower, d, 0.018, outerMat, 0, hLower * 0.5, 0, 0, 0, 0, 3);
      addRoundedBox(door, 0.022, 0.16, d * 0.94, 0.008, trimMat, sideSign * (w * 0.52), 0.13, 0, 0, 0, 0, 2);
      addRoundedBox(door, 0.014, 0.032, d * 0.94, 0.005, outerMat, sideSign * (w * 0.54), 0.62, 0, 0, 0, 0, 2);

      addRoundedBox(door, 0.024, hLower * 0.88, d * 0.90, 0.008, innerMat, -sideSign * (w * 0.48), hLower * 0.5, 0, 0, 0, 0, 2);
      addRoundedBox(door, 0.054, 0.056, d * 0.56, 0.014, innerMat, -sideSign * (w * 0.64), 0.45, 0, 0, 0, 0, 2);

      addRoundedBox(door, 0.020, 0.072, 0.17, 0.008, trimMat, sideSign * (w * 0.50), 0.60, 0.17, 0, 0, 0, 2);
      addRoundedBox(door, 0.032, 0.030, 0.13, 0.008, handleMat, sideSign * (w * 0.66), 0.60, 0.17, 0, 0, 0, 2);

      addRoundedBox(door, w * 1.04, 0.028, d * 0.96, 0.006, trimMat, 0, hLower, 0, 0, 0, 0, 2);
      const dy = yTop - hLower;
      addRoundedBox(door, w * 0.72, dy, 0.052, 0.012, outerMat, 0, (hLower + yTop) * 0.5, zFront + 0.024, 0, 0, 0, 2);
      addRoundedBox(door, w * 0.72, dy, 0.058, 0.012, outerMat, 0, (hLower + yTop) * 0.5, zBack - 0.026, 0, 0, 0, 2);
      addRoundedBox(door, w * 0.72, 0.046, d, 0.012, outerMat, 0, yTop - 0.018, 0, 0, 0, 0, 2);

      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.012, dy - 0.05, d - 0.09), glassMat);
      pane.position.set(0, (hLower + yTop) * 0.5, 0);
      door.add(pane);

      return door;
    }

    // Массивная восьмигранная решётка радиатора с 3 янтарными LED-маркерами
    function createHeavyOctagonGrille(frameMat, meshMat, barMat, amberMat) {
      const grille = new THREE.Group();
      const hw = 0.61;
      const hh = 0.22;
      const cut = 0.075;

      const outer = new THREE.Shape();
      outer.moveTo(-hw + cut, -hh);
      outer.lineTo(hw - cut, -hh);
      outer.lineTo(hw, -hh + cut);
      outer.lineTo(hw, hh - cut);
      outer.lineTo(hw - cut, hh);
      outer.lineTo(-hw + cut, hh);
      outer.lineTo(-hw, hh - cut);
      outer.lineTo(-hw, -hh + cut);
      outer.closePath();

      const ihw = hw - 0.055;
      const ihh = hh - 0.048;
      const icut = 0.052;
      const hole = new THREE.Path();
      hole.moveTo(-ihw + icut, -ihh);
      hole.lineTo(ihw - icut, -ihh);
      hole.lineTo(ihw, -ihh + icut);
      hole.lineTo(ihw, ihh - icut);
      hole.lineTo(ihw - icut, ihh);
      hole.lineTo(-ihw + icut, ihh);
      hole.lineTo(-ihw, ihh - icut);
      hole.lineTo(-ihw, -ihh + icut);
      hole.closePath();
      outer.holes.push(hole);

      const frameGeo = new THREE.ExtrudeGeometry(outer, {
        depth: 0.058,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.012,
        bevelSegments: 2
      });
      frameGeo.center();
      const frameMesh = new THREE.Mesh(frameGeo, frameMat);
      frameMesh.castShadow = true;
      grille.add(frameMesh);

      const meshPlane = new THREE.Mesh(new THREE.PlaneGeometry(ihw * 2.02, ihh * 2.02), meshMat);
      meshPlane.rotation.y = Math.PI;
      meshPlane.position.set(0, 0, 0.008);
      grille.add(meshPlane);

      // Двойная силовая горизонтальная поперечина (Super Duty style)
      addRoundedBox(grille, ihw * 2.02, 0.046, 0.048, 0.008, barMat, 0, 0.045, -0.010, 0, 0, 0, 2);
      addRoundedBox(grille, ihw * 2.02, 0.046, 0.048, 0.008, barMat, 0, -0.045, -0.010, 0, 0, 0, 2);
      // Центральный бронещиток
      addRoundedBox(grille, 0.28, 0.145, 0.056, 0.010, frameMat, 0, 0, -0.016, 0, 0, 0, 2);

      // 3 янтарных LED-маркера в верхней кромке решётки
      [-0.22, 0, 0.22].forEach((ax) => {
        addBox(grille, 0.075, 0.020, 0.024, amberMat, ax, hh - 0.024, -0.036);
      });

      return grille;
    }

    // Коллизии (полная совместимость с интерфейсом PVO)
    function createPickupCollisionSystem(pickupGrp, turretYawGrp) {
      const raycastMat = new THREE.MeshBasicMaterial({ visible: false });

      const localBoxes = [
        { name: 'chassis_underbody', min: new THREE.Vector3(-0.98, 0.36, -3.02), max: new THREE.Vector3(0.98, 0.76, 2.62) },
        { name: 'front_bumper_bullbar', min: new THREE.Vector3(-1.04, 0.56, -3.14), max: new THREE.Vector3(1.04, 1.32, -2.76) },
        { name: 'front_hood_engine', min: new THREE.Vector3(-0.98, 0.74, -2.84), max: new THREE.Vector3(0.98, 1.54, -1.64) },
        { name: 'cabin_compartment', min: new THREE.Vector3(-0.96, 0.74, -1.64), max: new THREE.Vector3(0.96, 2.22, 0.08) },
        { name: 'bed_floor', min: new THREE.Vector3(-0.94, 0.74, 0.08), max: new THREE.Vector3(0.94, 0.88, 2.50) },
        { name: 'bed_wall_left', min: new THREE.Vector3(-0.98, 0.74, 0.08), max: new THREE.Vector3(-0.84, 1.50, 2.50) },
        { name: 'bed_wall_right', min: new THREE.Vector3(0.84, 0.74, 0.08), max: new THREE.Vector3(0.98, 1.50, 2.50) },
        { name: 'bed_tailgate', min: new THREE.Vector3(-0.96, 0.74, 2.38), max: new THREE.Vector3(0.96, 1.50, 2.52) },
        { name: 'rear_bumper', min: new THREE.Vector3(-1.04, 0.54, 2.48), max: new THREE.Vector3(1.04, 0.80, 2.72) },
        { name: 'rollbar_frame', min: new THREE.Vector3(-0.92, 1.48, 0.10), max: new THREE.Vector3(0.92, 2.20, 0.26) },
        { name: 'turret_pedestal', min: new THREE.Vector3(-0.24, 0.86, 0.48), max: new THREE.Vector3(0.24, 1.74, 0.96) }
      ];

      const localWheels = [
        { name: 'wheel_fl', center: new THREE.Vector3(-0.91, 0.45, -1.96), radius: 0.46, width: 0.33 },
        { name: 'wheel_fr', center: new THREE.Vector3(0.91, 0.45, -1.96), radius: 0.46, width: 0.33 },
        { name: 'wheel_rl', center: new THREE.Vector3(-0.91, 0.45, 1.50), radius: 0.46, width: 0.33 },
        { name: 'wheel_rr', center: new THREE.Vector3(0.91, 0.45, 1.50), radius: 0.46, width: 0.33 }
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

    // === ОСНОВНАЯ ГРУППА ПИКАПА ===
    const pickupGroup = new THREE.Group();
    pickupGroup.name = 'pvo_pickup_truck_heavy_tactical';
    pickupGroup.position.set(0, baseHeight, 0);
    if (scene) {
      scene.add(pickupGroup);
    }

    // === МАТЕРИАЛЫ ===
    const camoMat = new THREE.MeshStandardMaterial({
      map: texLite.paintDiff,
      bumpMap: texLite.paintBump,
      bumpScale: 0.014,
      roughnessMap: texLite.paintRough,
      roughness: 0.64,
      metalness: 0.22
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      map: texLite.metalDiff,
      bumpMap: texLite.metalBump,
      bumpScale: 0.009,
      color: 0x1e2226,
      roughness: 0.38,
      metalness: 0.82
    });
    const chassisSteelMat = new THREE.MeshStandardMaterial({
      map: texLite.metalDiff,
      color: 0x15181b,
      roughness: 0.56,
      metalness: 0.72
    });
    const alloyRimMat = new THREE.MeshStandardMaterial({
      map: texLite.metalDiff,
      bumpMap: texLite.metalBump,
      bumpScale: 0.006,
      color: 0x4b4235, // Тактическая матовая бронза / тёмный титан
      roughness: 0.36,
      metalness: 0.80
    });
    const beadlockRingMat = new THREE.MeshStandardMaterial({
      color: 0x181b1f,
      roughness: 0.32,
      metalness: 0.86
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xc5cdd2,
      roughness: 0.18,
      metalness: 0.94
    });
    const brakeDiscMat = new THREE.MeshStandardMaterial({
      color: 0x7b8186,
      roughness: 0.38,
      metalness: 0.88
    });
    const redAccentMat = new THREE.MeshStandardMaterial({
      color: 0xa82018,
      roughness: 0.38,
      metalness: 0.45
    });
    const shockGoldMat = new THREE.MeshStandardMaterial({
      color: 0xb58932,
      roughness: 0.28,
      metalness: 0.85
    });
    const tireTreadMat = new THREE.MeshStandardMaterial({
      map: texLite.tireDiff,
      bumpMap: texLite.tireBump,
      bumpScale: 0.036,
      color: 0x141618,
      roughness: 0.88,
      metalness: 0.05
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x101214,
      roughness: 0.84,
      metalness: 0.08
    });
    const interiorDarkMat = new THREE.MeshStandardMaterial({
      map: texLite.seatBump,
      bumpMap: texLite.seatBump,
      bumpScale: 0.006,
      color: 0x1b1c1d,
      roughness: 0.80,
      metalness: 0.10
    });
    const seatFabricMat = new THREE.MeshStandardMaterial({
      map: texLite.seatDiff,
      bumpMap: texLite.seatBump,
      bumpScale: 0.018,
      roughness: 0.88,
      metalness: 0.04
    });
    const dashGaugeMat = pTex.dashGaugeTex
      ? new THREE.MeshStandardMaterial({
          map: pTex.dashGaugeTex,
          emissiveMap: pTex.dashGaugeTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.45,
          roughness: 0.24,
          metalness: 0.1
        })
      : new THREE.MeshStandardMaterial({
          color: 0x11242c,
          emissive: 0x2ec4ff,
          emissiveIntensity: 0.40,
          roughness: 0.22
        });
    const bedLinerMat = new THREE.MeshStandardMaterial({
      map: texLite.bedDiff,
      bumpMap: texLite.bedBump,
      bumpScale: 0.026,
      roughness: 0.78,
      metalness: 0.24
    });
    const radiatorMeshMat = pTex.radiatorMeshTex
      ? new THREE.MeshStandardMaterial({ map: pTex.radiatorMeshTex, roughness: 0.60, metalness: 0.58 })
      : new THREE.MeshStandardMaterial({ map: texLite.grilleMeshDiff, roughness: 0.55, metalness: 0.65 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1d2b33,
      roughness: 0.05,
      metalness: 0.12,
      reflectivity: 0.95,
      transparent: true,
      opacity: 0.48,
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
          emissive: 0xeef6ff,
          emissiveIntensity: 0.62,
          roughness: 0.10,
          metalness: 0.20
        })
      : new THREE.MeshStandardMaterial({
          color: 0xf4f9ff,
          emissive: 0xdceeff,
          emissiveIntensity: 0.72,
          roughness: 0.08
        });
    const drlAmberMat = new THREE.MeshStandardMaterial({
      color: 0xffaa22,
      emissive: 0xff8c00,
      emissiveIntensity: 0.85,
      roughness: 0.16
    });
    const taillightMat = pTex.taillightTex
      ? new THREE.MeshStandardMaterial({
          map: pTex.taillightTex,
          emissiveMap: pTex.taillightTex,
          emissive: 0xff2818,
          emissiveIntensity: 0.34,
          roughness: 0.20,
          metalness: 0.20
        })
      : new THREE.MeshStandardMaterial({
          color: 0x8e1510,
          emissive: 0xff2416,
          emissiveIntensity: 0.42,
          roughness: 0.18
        });
    const plateMat = pTex.plateTex
      ? new THREE.MeshStandardMaterial({ map: pTex.plateTex, roughness: 0.45, metalness: 0.35 })
      : new THREE.MeshStandardMaterial({ color: 0xd8dcd6, roughness: 0.45, metalness: 0.30 });
    const crateMat = new THREE.MeshStandardMaterial({
      map: texLite.crateDiff,
      bumpMap: texLite.paintBump,
      bumpScale: 0.008,
      roughness: 0.72,
      metalness: 0.16
    });
    const recoveryBoardMat = new THREE.MeshStandardMaterial({
      color: 0xc7641e,
      roughness: 0.68,
      metalness: 0.08
    });

    // === 1. УСИЛЕННАЯ РАМА, МОСТЫ, ПОДВЕСКА И ВЫХЛОП ===
    addRoundedBox(pickupGroup, 0.11, 0.15, 5.26, 0.015, chassisSteelMat, -0.44, 0.54, -0.18, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.11, 0.15, 5.26, 0.015, chassisSteelMat, 0.44, 0.54, -0.18, 0, 0, 0, 2);
    [-2.62, -1.68, -0.52, 0.64, 1.88, 2.38].forEach((zCross) => {
      addRoundedBox(pickupGroup, 0.84, 0.11, 0.10, 0.012, chassisSteelMat, 0, 0.54, zCross, 0, 0, 0, 2);
    });

    // Передний и задний тяжёлые мосты + кардан
    addCyl(pickupGroup, 0.054, 0.054, 1.76, 16, chassisSteelMat, 0, 0.45, -1.96, 0, 0, Math.PI / 2);
    addCyl(pickupGroup, 0.058, 0.058, 1.76, 16, chassisSteelMat, 0, 0.45, 1.50, 0, 0, Math.PI / 2);
    addCyl(pickupGroup, 0.040, 0.040, 3.40, 14, chassisSteelMat, 0, 0.49, -0.23, Math.PI / 2, 0, 0);

    const diffGeo = new THREE.SphereGeometry(0.132, 16, 12);
    const frontDiff = new THREE.Mesh(diffGeo, chassisSteelMat);
    frontDiff.position.set(-0.14, 0.45, -1.96);
    pickupGroup.add(frontDiff);
    const rearDiff = new THREE.Mesh(diffGeo, chassisSteelMat);
    rearDiff.position.set(0, 0.45, 1.50);
    pickupGroup.add(rearDiff);

    // Пружинно-амортизационные стойки (золотые резервуары + красные пружины спереди)
    [
      [-0.60, -1.96, true],
      [0.60, -1.96, true],
      [-0.60, 1.50, false],
      [0.60, 1.50, false]
    ].forEach(([sx, sz, isFront]) => {
      addCyl(pickupGroup, 0.030, 0.030, 0.40, 12, shockGoldMat, sx, 0.66, sz);
      if (isFront) {
        for (let k = 0; k < 5; k++) {
          const coil = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.012, 8, 16), redAccentMat);
          coil.rotation.x = Math.PI / 2;
          coil.position.set(sx, 0.56 + k * 0.05, sz);
          pickupGroup.add(coil);
        }
      } else {
        addBentTube(
          pickupGroup,
          [
            new THREE.Vector3(sx, 0.56, 0.94),
            new THREE.Vector3(sx, 0.45, 1.50),
            new THREE.Vector3(sx, 0.56, 2.06)
          ],
          0.026,
          chassisSteelMat,
          14,
          false
        );
      }
    });

    // Бронированный топливный бак и передняя защита картера (Skid Plate)
    addRoundedBox(pickupGroup, 0.52, 0.24, 1.02, 0.035, chassisSteelMat, -0.20, 0.50, 0.22, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.96, 0.040, 0.74, 0.012, darkMetalMat, 0, 0.50, -2.56, -0.34, 0, 0, 2);

    // Запасное колесо снизу под кормой кузова (освобождает грузовой отсек!)
    const underSpare = createHeavyBeadlockWheel(
      tireTreadMat,
      rubberMat,
      alloyRimMat,
      beadlockRingMat,
      chromeMat,
      brakeDiscMat,
      redAccentMat,
      false
    );
    underSpare.position.set(0, 0.52, 2.06);
    underSpare.rotation.set(0, 0, Math.PI / 2);
    underSpare.scale.set(0.92, 0.92, 0.92);
    pickupGroup.add(underSpare);

    // Двойная выхлопная система с выводом под задним бампером по бокам
    addCyl(pickupGroup, 0.072, 0.072, 0.68, 14, chassisSteelMat, 0.24, 0.46, 0.34, Math.PI / 2, 0, 0);
    [-0.68, 0.68].forEach((ex) => {
      addBentTube(
        pickupGroup,
        [
          new THREE.Vector3(0.24, 0.46, 0.68),
          new THREE.Vector3(ex * 0.65, 0.54, 1.48),
          new THREE.Vector3(ex, 0.44, 2.38),
          new THREE.Vector3(ex * 1.05, 0.43, 2.60)
        ],
        0.032,
        darkMetalMat,
        20,
        false
      );
      addCyl(pickupGroup, 0.044, 0.042, 0.14, 14, chromeMat, ex * 1.05, 0.43, 2.63, Math.PI / 2, 0, 0);
    });

    // Силовые пороги-подножки (Rock Sliders) вдоль всей 4-дверной кабины
    [-0.99, 0.99].forEach((rx) => {
      const sign = rx < 0 ? -1 : 1;
      addRoundedBox(pickupGroup, 0.16, 0.055, 1.76, 0.012, darkMetalMat, rx, 0.56, -0.82, 0, 0, 0, 2);
      addRoundedBox(pickupGroup, 0.12, 0.020, 1.66, 0.006, bedLinerMat, rx + sign * 0.01, 0.595, -0.82, 0, 0, 0, 2);
      [-1.48, -0.82, -0.16].forEach((sz) => {
        addBox(pickupGroup, 0.24, 0.045, 0.06, chassisSteelMat, sign * 0.80, 0.55, sz);
      });
    });

    // === 2. КОЛЁСА, ТРАПЕЦИЕВИДНЫЕ РАСШИРИТЕЛИ АРОК И БРЫЗГОВИКИ ===
    const wheelGroups = [];
    const wheelSpecs = [
      { x: -0.91, y: 0.45, z: -1.96, left: true },
      { x: 0.91, y: 0.45, z: -1.96, left: false },
      { x: -0.91, y: 0.45, z: 1.50, left: true },
      { x: 0.91, y: 0.45, z: 1.50, left: false }
    ];

    wheelSpecs.forEach(({ x, y, z, left }) => {
      const wheel = createHeavyBeadlockWheel(
        tireTreadMat,
        rubberMat,
        alloyRimMat,
        beadlockRingMat,
        chromeMat,
        brakeDiscMat,
        redAccentMat,
        left
      );
      wheel.position.set(x, y, z);
      wheel.userData.suspension = {
        localX: x,
        localZ: z,
        restY: y,
        restSteeringY: wheel.rotation.y,
        radius: 0.45,
        front: z < 0,
        left: x < 0,
        maxDroop: z < 0 ? 0.24 : 0.30
      };
      pickupGroup.add(wheel);
      wheelGroups.push(wheel);

      const sideSign = left ? -1 : 1;

      // Болтовой трапециевидный расширитель арки
      const flare = createBoltedFenderFlare(z, 0.74, 0.56, 0.34, 1.04, sideSign, rubberMat, chromeMat);
      flare.position.x = sideSign * 0.965;
      pickupGroup.add(flare);

      // Подкрылок
      const linerGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.38, 20, 1, true, 0, Math.PI);
      linerGeo.rotateZ(Math.PI / 2);
      const liner = new THREE.Mesh(linerGeo, rubberMat);
      liner.position.set(sideSign * 0.78, y + 0.04, z);
      pickupGroup.add(liner);

      // Брызговик
      addRoundedBox(pickupGroup, 0.31, 0.30, 0.022, 0.006, rubberMat, sideSign * 0.90, 0.36, z + 0.55, 0, 0, 0, 2);
    });

    // === 3. ГРУЗОВОЙ КУЗОВ (OPEN BED, ЗОНА ТУРЕЛИ СВОБОДНА) ===
    addRoundedBox(pickupGroup, 1.80, 0.07, 2.40, 0.014, bedLinerMat, 0, 0.83, 1.28, 0, 0, 0, 2);

    const leftBedSide = createAngularSidePanel({
      zStart: 0.08,
      zEnd: 2.48,
      yBottom: 0.74,
      yTopFront: 1.48,
      yTopRear: 1.48,
      archZ: 1.50,
      archHalfBottom: 0.56,
      archHalfTop: 0.34,
      archTopY: 1.04,
      thickness: 0.086,
      chamferRear: true,
      mat: camoMat
    });
    leftBedSide.position.x = -0.92;
    pickupGroup.add(leftBedSide);

    const rightBedSide = createAngularSidePanel({
      zStart: 0.08,
      zEnd: 2.48,
      yBottom: 0.74,
      yTopFront: 1.48,
      yTopRear: 1.48,
      archZ: 1.50,
      archHalfBottom: 0.56,
      archHalfTop: 0.34,
      archTopY: 1.04,
      thickness: 0.086,
      chamferRear: true,
      mat: camoMat
    });
    rightBedSide.position.x = 0.92;
    pickupGroup.add(rightBedSide);

    // Лючок топливного бака справа (отличается от модели 1)
    addRoundedBox(pickupGroup, 0.018, 0.16, 0.17, 0.006, darkMetalMat, 0.968, 1.24, 0.66, 0, 0, 0, 2);

    // Внутренние стенки кузова и колёсные ниши
    addRoundedBox(pickupGroup, 0.030, 0.58, 2.34, 0.008, bedLinerMat, -0.875, 1.17, 1.28, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.030, 0.58, 2.34, 0.008, bedLinerMat, 0.875, 1.17, 1.28, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.25, 0.26, 0.96, 0.025, bedLinerMat, -0.76, 0.99, 1.50, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.25, 0.26, 0.96, 0.025, bedLinerMat, 0.76, 0.99, 1.50, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 1.82, 0.64, 0.06, 0.014, camoMat, 0, 1.16, 0.11, 0, 0, 0, 2);

    // Пластиковые накладки бортов кузова
    addRoundedBox(pickupGroup, 0.12, 0.038, 2.44, 0.012, rubberMat, -0.92, 1.495, 1.28, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.12, 0.038, 2.44, 0.012, rubberMat, 0.92, 1.495, 1.28, 0, 0, 0, 2);

    // Откидной рельефный задний борт (Tailgate)
    addRoundedBox(pickupGroup, 1.82, 0.68, 0.086, 0.018, camoMat, 0, 1.14, 2.45, 0, 0, 0, 3);
    addRoundedBox(pickupGroup, 1.84, 0.038, 0.098, 0.012, rubberMat, 0, 1.495, 2.45, 0, 0, 0, 2);
    // Штампованная чёрная декоративная панель поперёк борта
    addRoundedBox(pickupGroup, 1.56, 0.18, 0.024, 0.008, darkMetalMat, 0, 1.24, 2.495, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.26, 0.062, 0.032, 0.008, rubberMat, 0, 1.38, 2.498, 0, 0, 0, 2);

    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.105), plateMat);
    rearPlate.position.set(0, 0.95, 2.498);
    pickupGroup.add(rearPlate);

    // Вертикальные светодиодные задние фонари
    [-0.86, 0.86].forEach((lx) => {
      addRoundedBox(pickupGroup, 0.15, 0.42, 0.060, 0.016, darkMetalMat, lx, 1.20, 2.465, 0, 0, 0, 2);
      const tl = new THREE.Mesh(new THREE.PlaneGeometry(0.116, 0.365), taillightMat);
      tl.position.set(lx, 1.20, 2.50);
      pickupGroup.add(tl);
    });

    // Задний силовой бампер со ступеньками по углам и фаркопом
    addRoundedBox(pickupGroup, 2.02, 0.18, 0.20, 0.024, darkMetalMat, 0, 0.67, 2.58, 0, 0, 0, 3);
    addRoundedBox(pickupGroup, 0.78, 0.028, 0.15, 0.006, bedLinerMat, 0, 0.768, 2.58, 0, 0, 0, 2);
    [-0.86, 0.86].forEach((sx) => {
      addRoundedBox(pickupGroup, 0.22, 0.026, 0.15, 0.006, bedLinerMat, sx, 0.768, 2.58, 0, 0, 0, 2);
      // Красные задние буксировочные серьги
      addRoundedBox(pickupGroup, 0.048, 0.088, 0.092, 0.012, redAccentMat, sx * 0.62, 0.66, 2.69, 0, 0, 0, 2);
    });
    // Фаркоп Class-IV
    addRoundedBox(pickupGroup, 0.11, 0.10, 0.16, 0.012, chassisSteelMat, 0, 0.56, 2.66, 0, 0, 0, 2);

    // === 4. 4-ДВЕРНАЯ КАБИНА CREW-CAB (ИНТЕРЬЕР + ЭКСТЕРЬЕР) ===
    addBox(pickupGroup, 1.80, 0.06, 1.72, interiorDarkMat, 0, 0.74, -0.80);
    addBox(pickupGroup, 1.80, 0.74, 0.06, interiorDarkMat, 0, 1.11, -1.66);
    addRoundedBox(pickupGroup, 1.86, 0.74, 0.068, 0.016, camoMat, 0, 1.11, 0.04, 0, 0, 0, 2);
    addBox(pickupGroup, 1.76, 0.70, 0.02, interiorDarkMat, 0, 1.11, 0.005);

    // Педали
    [-0.58, -0.45, -0.34].forEach((px, i) => {
      addRoundedBox(pickupGroup, 0.046, 0.078, 0.015, 0.004, chromeMat, px, 0.89 - i * 0.01, -1.56, -0.35, 0, 0, 2);
    });

    // Передний ряд сидений
    const driverSeat = createTacticalSeat(seatFabricMat, interiorDarkMat, chassisSteelMat);
    driverSeat.position.set(-0.46, 0.77, -0.96);
    pickupGroup.add(driverSeat);

    const passSeat = createTacticalSeat(seatFabricMat, interiorDarkMat, chassisSteelMat);
    passSeat.position.set(0.46, 0.77, -0.96);
    pickupGroup.add(passSeat);

    // Задний диван (Crew-Cab 2-й ряд!)
    addRoundedBox(pickupGroup, 1.56, 0.12, 0.44, 0.024, seatFabricMat, 0, 0.90, -0.26, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 1.56, 0.48, 0.10, 0.022, seatFabricMat, 0, 1.18, -0.05, 0.14, 0, 0, 2);
    [-0.52, 0, 0.52].forEach((hx) => {
      addRoundedBox(pickupGroup, 0.24, 0.15, 0.078, 0.020, interiorDarkMat, hx, 1.49, -0.03, 0, 0, 0, 2);
    });

    // Массивная центральная консоль + селектор АКПП + раздатка
    addRoundedBox(pickupGroup, 0.28, 0.25, 0.88, 0.022, interiorDarkMat, 0, 0.89, -1.08, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.25, 0.06, 0.36, 0.016, seatFabricMat, 0, 1.04, -0.86, 0, 0, 0, 2);
    addCyl(pickupGroup, 0.013, 0.016, 0.22, 10, chromeMat, -0.04, 1.08, -1.24, 0.18, 0, 0);
    addRoundedBox(pickupGroup, 0.088, 0.036, 0.042, 0.010, darkMetalMat, -0.04, 1.19, -1.21, 0, 0, 0, 2);
    addCyl(pickupGroup, 0.010, 0.012, 0.15, 10, chromeMat, 0.07, 1.05, -1.26, 0.18, 0, 0);
    addCyl(pickupGroup, 0.020, 0.018, 0.036, 12, redAccentMat, 0.07, 1.13, -1.24);

    // Торпедо + цифровая приборка + тактический планшет навигации
    addRoundedBox(pickupGroup, 1.76, 0.32, 0.36, 0.026, interiorDarkMat, 0, 1.26, -1.48, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 1.76, 0.052, 0.38, 0.016, interiorDarkMat, 0, 1.44, -1.49, 0.04, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.48, 0.19, 0.14, 0.024, interiorDarkMat, -0.46, 1.41, -1.38, 0, 0, 0, 2);
    const gaugePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.145), dashGaugeMat);
    gaugePlane.position.set(-0.46, 1.39, -1.306);
    gaugePlane.rotation.x = -0.16;
    pickupGroup.add(gaugePlane);

    // Центральный защищённый тактический планшет
    addRoundedBox(pickupGroup, 0.30, 0.22, 0.032, 0.010, darkMetalMat, 0, 1.44, -1.30, -0.15, 0, 0, 2);
    const tabletScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.17), dashGaugeMat);
    tabletScreen.position.set(0, 1.44, -1.281);
    tabletScreen.rotation.x = -0.15;
    pickupGroup.add(tabletScreen);

    // Поручень перед пассажиром
    addRoundedBox(pickupGroup, 0.34, 0.032, 0.048, 0.010, darkMetalMat, 0.48, 1.34, -1.29, 0, 0, 0, 2);

    // Рулевая колонка и руль
    addCyl(pickupGroup, 0.030, 0.036, 0.26, 12, interiorDarkMat, -0.46, 1.29, -1.26, Math.PI / 2 + 0.34, 0, 0);
    const steeringWheel = createTacticalSteeringWheel(rubberMat, darkMetalMat, interiorDarkMat, redAccentMat);
    steeringWheel.position.set(-0.46, 1.32, -1.14);
    steeringWheel.rotation.x = 0.34;
    pickupGroup.add(steeringWheel);

    // Пороги кузова под дверями
    addRoundedBox(pickupGroup, 0.14, 0.12, 1.72, 0.022, camoMat, -0.90, 0.69, -0.80, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.14, 0.12, 1.72, 0.022, camoMat, 0.90, 0.69, -0.80, 0, 0, 0, 2);

    // Крыша кабины Crew-Cab + 5 янтарных габаритных огней (Heavy Duty Marker Lights)
    const roofGroup = new THREE.Group();
    roofGroup.position.set(0, 2.09, -0.66);
    pickupGroup.add(roofGroup);

    addRoundedBox(roofGroup, 1.76, 0.088, 1.44, 0.036, camoMat, 0, 0, 0, 0, 0, 0, 3);
    addRoundedBox(roofGroup, 1.62, 0.022, 1.28, 0.008, interiorDarkMat, 0, -0.045, 0, 0, 0, 0, 2);

    // 5 габаритных LED-огней на передней кромке крыши
    [-0.56, -0.22, 0, 0.22, 0.56].forEach((mx) => {
      addRoundedBox(roofGroup, 0.068, 0.024, 0.055, 0.008, darkMetalMat, mx, 0.050, -0.64, 0, 0, 0, 2);
      addBox(roofGroup, 0.050, 0.015, 0.014, drlAmberMat, mx, 0.050, -0.67);
    });

    // Низкопрофильный экспедиционный багажник на крышу + широкая LED-балка
    addRoundedBox(roofGroup, 1.56, 0.055, 0.045, 0.008, darkMetalMat, 0, 0.085, -0.56, 0, 0, 0, 2);
    addRoundedBox(roofGroup, 1.56, 0.055, 0.045, 0.008, darkMetalMat, 0, 0.085, 0.58, 0, 0, 0, 2);
    [-0.76, 0.76].forEach((rx) => {
      addRoundedBox(roofGroup, 0.042, 0.062, 1.18, 0.010, darkMetalMat, rx, 0.085, 0.01, 0, 0, 0, 2);
      [-0.46, 0.0, 0.46].forEach((fz) => {
        addBox(roofGroup, 0.045, 0.045, 0.08, darkMetalMat, rx, 0.048, fz);
      });
    });
    [-0.24, 0.04, 0.32].forEach((cz) => {
      addBox(roofGroup, 1.50, 0.020, 0.042, darkMetalMat, 0, 0.072, cz);
    });
    // Широкая LED-балка в переднем обтекателе багажника
    addRoundedBox(roofGroup, 1.16, 0.054, 0.065, 0.012, darkMetalMat, 0, 0.095, -0.60, 0, 0, 0, 2);
    const roofLed = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.036), headlightMat);
    roofLed.rotation.y = Math.PI;
    roofLed.position.set(0, 0.095, -0.635);
    roofGroup.add(roofLed);

    // Стойки (A, B, C) и лобовое стекло (более крутой бронированный наклон)
    const wsY0 = 1.48, wsZ0 = -1.66;
    const wsY1 = 2.09, wsZ1 = -1.36;
    const wsDz = wsZ1 - wsZ0;
    const wsDy = wsY1 - wsY0;
    const wsLen = Math.hypot(wsDz, wsDy);
    const wsAng = Math.atan2(wsDz, wsDy);
    const wsMidY = (wsY0 + wsY1) * 0.5;
    const wsMidZ = (wsZ0 + wsZ1) * 0.5;

    [-0.86, 0.86].forEach((px) => {
      // A-стойка
      addRoundedBox(pickupGroup, 0.082, wsLen + 0.03, 0.082, 0.020, camoMat, px, wsMidY, wsMidZ, wsAng, 0, 0, 3);
      // B-стойка между передней и задней дверью
      addRoundedBox(pickupGroup, 0.078, 0.65, 0.088, 0.016, darkMetalMat, px, 1.78, -0.68, 0, 0, 0, 2);
      // C-стойка
      addRoundedBox(pickupGroup, 0.086, 0.65, 0.105, 0.020, camoMat, px, 1.78, 0.03, 0, 0, 0, 3);
    });

    addRoundedBox(pickupGroup, 1.76, 0.058, 0.084, 0.018, camoMat, 0, wsY1, wsZ1, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 1.76, 0.058, 0.090, 0.018, camoMat, 0, wsY1, 0.03, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 1.74, 0.044, 0.14, 0.012, rubberMat, 0, 1.475, -1.70, 0, 0, 0, 2);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.66, wsLen - 0.03, 0.016), glassMat);
    windshield.position.set(0, wsMidY, wsMidZ);
    windshield.rotation.x = wsAng;
    pickupGroup.add(windshield);

    addBox(pickupGroup, 1.68, 0.024, 0.026, rubberMat, 0, wsY0 + 0.015, wsZ0 + 0.008, wsAng, 0, 0);
    addBox(pickupGroup, 1.68, 0.024, 0.026, rubberMat, 0, wsY1 - 0.015, wsZ1 - 0.008, wsAng, 0, 0);

    // Зеркало заднего вида и дворники
    addBox(pickupGroup, 0.02, 0.07, 0.02, rubberMat, 0, 1.99, -1.39);
    addRoundedBox(pickupGroup, 0.21, 0.054, 0.024, 0.008, rubberMat, 0, 1.95, -1.37, 0, 0, 0, 2);
    [-0.34, 0.24].forEach((wx) => {
      const wiper = addBox(pickupGroup, 0.46, 0.015, 0.015, rubberMat, wx + 0.12, 1.53, -1.665, 0, 0, 0.12);
      wiper.castShadow = false;
    });

    // Заднее окно кабины
    addRoundedBox(pickupGroup, 1.60, 0.54, 0.028, 0.010, rubberMat, 0, 1.78, 0.038, 0, 0, 0, 2);
    const rearWindow = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.48, 0.016), glassMat);
    rearWindow.position.set(0, 1.78, 0.038);
    pickupGroup.add(rearWindow);

    // 4 двери Crew-Cab
    const frontLeftDoor = createFrontCrewDoor(camoMat, interiorDarkMat, rubberMat, glassMat, darkMetalMat, mirrorGlassMat, drlAmberMat, -1);
    frontLeftDoor.position.set(-0.91, 0.74, -1.17);
    pickupGroup.add(frontLeftDoor);

    const frontRightDoor = createFrontCrewDoor(camoMat, interiorDarkMat, rubberMat, glassMat, darkMetalMat, mirrorGlassMat, drlAmberMat, 1);
    frontRightDoor.position.set(0.91, 0.74, -1.17);
    pickupGroup.add(frontRightDoor);

    const rearLeftDoor = createRearCrewDoor(camoMat, interiorDarkMat, rubberMat, glassMat, darkMetalMat, -1);
    rearLeftDoor.position.set(-0.91, 0.74, -0.32);
    pickupGroup.add(rearLeftDoor);

    const rearRightDoor = createRearCrewDoor(camoMat, interiorDarkMat, rubberMat, glassMat, darkMetalMat, 1);
    rearRightDoor.position.set(0.91, 0.74, -0.32);
    pickupGroup.add(rearRightDoor);

    // === 5. МОЩНАЯ ПЕРЕДНЯЯ ЧАСТЬ, КАПОТ С ЖАБРАМИ И СИЛОВОЙ БАМПЕР ===
    const leftFender = createAngularSidePanel({
      zStart: -2.84,
      zEnd: -1.64,
      yBottom: 0.74,
      yTopFront: 1.40,
      yTopRear: 1.48,
      archZ: -1.96,
      archHalfBottom: 0.56,
      archHalfTop: 0.34,
      archTopY: 1.04,
      thickness: 0.088,
      chamferFront: true,
      mat: camoMat
    });
    leftFender.position.x = -0.92;
    pickupGroup.add(leftFender);

    const rightFender = createAngularSidePanel({
      zStart: -2.84,
      zEnd: -1.64,
      yBottom: 0.74,
      yTopFront: 1.40,
      yTopRear: 1.48,
      archZ: -1.96,
      archHalfBottom: 0.56,
      archHalfTop: 0.34,
      archTopY: 1.04,
      thickness: 0.088,
      chamferFront: true,
      mat: camoMat
    });
    rightFender.position.x = 0.92;
    pickupGroup.add(rightFender);

    // Боковые вентиляционные решётки на передних крыльях
    [-0.968, 0.968].forEach((vx) => {
      addRoundedBox(pickupGroup, 0.020, 0.13, 0.24, 0.006, darkMetalMat, vx, 1.31, -1.78, 0, 0, 0, 2);
    });

    // Угловатый высокий капот
    const hoodShape = new THREE.Shape();
    hoodShape.moveTo(-2.83, 1.36);
    hoodShape.lineTo(-2.79, 1.42);
    hoodShape.lineTo(-1.66, 1.49);
    hoodShape.lineTo(-1.66, 1.40);
    hoodShape.lineTo(-2.83, 1.34);
    hoodShape.closePath();

    const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
      depth: 1.68,
      bevelEnabled: true,
      bevelThickness: 0.048,
      bevelSize: 0.036,
      bevelSegments: 3
    });
    hoodGeo.rotateY(-Math.PI / 2);
    hoodGeo.translate(0.84, 0, 0);
    const hoodMesh = new THREE.Mesh(hoodGeo, camoMat);
    hoodMesh.castShadow = true;
    hoodMesh.receiveShadow = true;
    pickupGroup.add(hoodMesh);

    // Силовой «горб» капота (Power Dome) + парные теплоотводящие жабры + внешние замки
    addRoundedBox(pickupGroup, 0.88, 0.056, 1.02, 0.016, camoMat, 0, 1.495, -2.22, 0.055, 0, 0, 3);
    [-0.56, 0.56].forEach((vx) => {
      addRoundedBox(pickupGroup, 0.24, 0.022, 0.34, 0.006, darkMetalMat, vx, 1.472, -2.14, 0.055, 0, 0, 2);
      // Внешние силовые замки капота спереди
      addRoundedBox(pickupGroup, 0.042, 0.068, 0.036, 0.006, rubberMat, vx * 1.68, 1.37, -2.74, 0, 0, 0, 2);
    });

    // Моторный отсек и передняя маска
    addBox(pickupGroup, 1.66, 0.58, 1.12, chassisSteelMat, 0, 1.10, -2.22);
    addRoundedBox(pickupGroup, 1.86, 0.60, 0.08, 0.018, camoMat, 0, 1.12, -2.80, 0, 0, 0, 2);

    // Восьмигранная решётка радиатора
    const grille = createHeavyOctagonGrille(darkMetalMat, radiatorMeshMat, chassisSteelMat, drlAmberMat);
    grille.position.set(0, 1.16, -2.845);
    pickupGroup.add(grille);

    // Двухъярусные прямоугольные LED-фары с янтарными С-образными ДХО
    [-0.77, 0.77].forEach((hx) => {
      const sign = hx < 0 ? -1 : 1;
      addRoundedBox(pickupGroup, 0.24, 0.34, 0.064, 0.016, darkMetalMat, hx, 1.16, -2.835, 0, 0, 0, 2);
      // Верхний и нижний LED-проекторы
      [1.23, 1.09].forEach((hy) => {
        const hl = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.10), headlightMat);
        hl.rotation.y = Math.PI;
        hl.position.set(hx - sign * 0.012, hy, -2.870);
        pickupGroup.add(hl);
      });
      // Внешняя вертикальная полоса янтарного ДХО
      addBox(pickupGroup, 0.026, 0.30, 0.014, drlAmberMat, hx + sign * 0.095, 1.16, -2.866);
    });

    // Гранёный силовой стальной бампер с лебёдкой и стингером
    addRoundedBox(pickupGroup, 1.26, 0.22, 0.26, 0.022, darkMetalMat, 0, 0.76, -2.95, 0, 0, 0, 3);
    // Скошенные боковые крылья бампера (увеличенный угол въезда)
    [-0.79, 0.79].forEach((wx) => {
      const sign = wx < 0 ? -1 : 1;
      addRoundedBox(pickupGroup, 0.46, 0.19, 0.22, 0.018, darkMetalMat, wx, 0.79, -2.88, 0, -sign * 0.28, sign * 0.08, 2);
      // Противотуманные квадратные LED-фары в крыльях
      addRoundedBox(pickupGroup, 0.12, 0.085, 0.04, 0.008, headlightMat, wx, 0.79, -2.98, 0, -sign * 0.28, 0, 2);
    });

    // Лебёдка, трос и красный крюк
    addCyl(pickupGroup, 0.050, 0.050, 0.28, 14, chassisSteelMat, 0, 0.80, -3.02, 0, 0, Math.PI / 2);
    addRoundedBox(pickupGroup, 0.22, 0.065, 0.036, 0.008, chromeMat, 0, 0.80, -3.08, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.048, 0.068, 0.036, 0.010, redAccentMat, 0, 0.78, -3.11, 0, 0, 0, 2);

    // Номерной знак
    const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.105), plateMat);
    frontPlate.rotation.y = Math.PI;
    frontPlate.position.set(0, 0.69, -3.085);
    pickupGroup.add(frontPlate);

    // Красные буксировочные серьги D-Ring спереди
    [-0.44, 0.44].forEach((bx) => {
      addRoundedBox(pickupGroup, 0.056, 0.095, 0.095, 0.012, redAccentMat, bx, 0.74, -3.10, 0, 0, 0, 2);
    });

    // Угловатая силовая дуга (Stinger Bull-Bar) + встроенная LED-балка
    addBentTube(
      pickupGroup,
      [
        new THREE.Vector3(-0.56, 0.86, -2.98),
        new THREE.Vector3(-0.46, 1.24, -3.06),
        new THREE.Vector3(0.46, 1.24, -3.06),
        new THREE.Vector3(0.56, 0.86, -2.98)
      ],
      0.028,
      darkMetalMat,
      24,
      false
    );
    addRoundedBox(pickupGroup, 0.56, 0.058, 0.062, 0.010, darkMetalMat, 0, 1.02, -3.04, 0, 0, 0, 2);
    const bumperLed = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.038), headlightMat);
    bumperLed.rotation.y = Math.PI;
    bumperLed.position.set(0, 1.02, -3.074);
    pickupGroup.add(bumperLed);

    // Прямоугольный тактический шноркель СЛЕВА (в отличие от круглого правого на модели 1)
    addRoundedBox(pickupGroup, 0.075, 0.10, 0.56, 0.014, rubberMat, -0.975, 1.38, -1.94, 0.08, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.076, wsLen + 0.08, 0.092, 0.014, rubberMat, -0.96, wsMidY + 0.02, wsMidZ, wsAng, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.105, 0.11, 0.16, 0.016, rubberMat, -0.96, 2.15, -1.35, 0, 0, 0, 2);
    addBox(pickupGroup, 0.075, 0.065, 0.014, darkMetalMat, -0.96, 2.15, -1.43);

    // === 6. СИЛОВАЯ ДУГА (CHASE RACK), MOLLE-ПАНЕЛИ И ТАКТИЧЕСКОЕ СНАРЯЖЕНИЕ ===
    // Защита заднего стекла (Headache Rack) + боковые опоры по бортам
    addBentTube(
      pickupGroup,
      [
        new THREE.Vector3(-0.90, 1.49, 0.16),
        new THREE.Vector3(-0.88, 2.12, 0.16),
        new THREE.Vector3(-0.78, 2.17, 0.16),
        new THREE.Vector3(0.78, 2.17, 0.16),
        new THREE.Vector3(0.88, 2.12, 0.16),
        new THREE.Vector3(0.90, 1.49, 0.16)
      ],
      0.036,
      darkMetalMat,
      32,
      false
    );

    // Горизонтальные защитные жалюзи позади стекла кабины
    for (let ry = 1.60; ry <= 2.04; ry += 0.11) {
      addBox(pickupGroup, 1.72, 0.018, 0.032, darkMetalMat, 0, ry, 0.16, 0.25, 0, 0);
    }

    // Рабочие прожекторы на верхней перекладине дуги
    [-0.58, 0.58].forEach((lx) => {
      addRoundedBox(pickupGroup, 0.14, 0.08, 0.065, 0.012, darkMetalMat, lx, 2.22, 0.16, 0, 0, 0, 2);
      const pod = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.054), headlightMat);
      pod.position.set(lx, 2.22, 0.195);
      pickupGroup.add(pod);
    });

    // Наклонные силовые рамы по верхним краям бортов с боковыми MOLLE-щитками
    [-0.90, 0.90].forEach((rx) => {
      addBentTube(
        pickupGroup,
        [
          new THREE.Vector3(rx, 2.10, 0.16),
          new THREE.Vector3(rx, 1.88, 0.72),
          new THREE.Vector3(rx, 1.50, 1.34)
        ],
        0.028,
        darkMetalMat,
        16,
        false
      );
      // Горизонтальный рейлинг кузова до самой кормы
      addCyl(pickupGroup, 0.022, 0.022, 2.16, 10, darkMetalMat, rx, 1.58, 1.28, Math.PI / 2, 0, 0);
      addCyl(pickupGroup, 0.022, 0.022, 0.10, 8, darkMetalMat, rx, 1.54, 2.34);
    });

    // Оранжевые сэндтраки (Recovery Boards) на левом борту рейлинга
    addRoundedBox(pickupGroup, 0.045, 0.26, 0.92, 0.010, recoveryBoardMat, -0.945, 1.70, 0.78, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.018, 0.24, 0.05, 0.004, darkMetalMat, -0.97, 1.70, 0.54, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.018, 0.24, 0.05, 0.004, darkMetalMat, -0.97, 1.70, 1.02, 0, 0, 0, 2);

    // Реечный домкрат Hi-Lift на правом борту рейлинга
    addRoundedBox(pickupGroup, 0.055, 0.075, 1.04, 0.008, redAccentMat, 0.945, 1.68, 0.82, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.075, 0.14, 0.14, 0.010, darkMetalMat, 0.945, 1.68, 0.42, 0, 0, 0, 2);
    addRoundedBox(pickupGroup, 0.085, 0.045, 0.15, 0.008, darkMetalMat, 0.945, 1.68, 1.32, 0, 0, 0, 2);

    // Парные задние гибкие тактические радиоантенны на углах кузова
    [-0.89, 0.89].forEach((ax) => {
      addCyl(pickupGroup, 0.018, 0.022, 0.09, 10, darkMetalMat, ax, 1.54, 2.40);
      addCyl(pickupGroup, 0.004, 0.010, 1.35, 8, darkMetalMat, ax, 2.22, 2.40, -0.06, 0, 0);
    });

    // Плоские экспедиционные канистры RotopaX у передней стенки кузова слева
    [-0.72, -0.52].forEach((jx, idx) => {
      const mat = idx === 0 ? redAccentMat : camoMat;
      addRoundedBox(pickupGroup, 0.12, 0.42, 0.34, 0.024, mat, jx, 1.08, 0.30, 0, 0, 0, 2);
      addRoundedBox(pickupGroup, 0.05, 0.055, 0.05, 0.008, darkMetalMat, jx, 1.31, 0.22, 0, 0, 0, 2);
    });

    // Защищённые кейсы и ящики боеприпасов у заднего борта (не мешают турели в центре!)
    addRoundedBox(pickupGroup, 0.62, 0.26, 0.38, 0.020, crateMat, -0.48, 0.99, 2.12, 0, 0.04, 0, 2);
    addRoundedBox(pickupGroup, 0.54, 0.22, 0.34, 0.020, crateMat, -0.46, 1.23, 2.14, 0, -0.05, 0, 2);
    addRoundedBox(pickupGroup, 0.60, 0.24, 0.36, 0.020, darkMetalMat, 0.48, 0.98, 2.14, 0, -0.08, 0, 2);
    // Замки-защёлки на чёрном Pelican-кейсе
    [0.32, 0.64].forEach((lx) => {
      addBox(pickupGroup, 0.04, 0.08, 0.02, redAccentMat, lx, 1.02, 1.96);
    });

    // === 7. ЭКСПОРТ МОДЕЛИ И ПОДКЛЮЧЕНИЕ ТУРЕЛИ ===
    const model = {
      group: pickupGroup,
      wheelGroups,
      maxSuspensionCompression: 0.11,
      suspensionWheelbase: 3.46,
      suspensionTrackWidth: 1.82,
      suspensionPitchDirection: -1,
      materials: {
        camoMat,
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