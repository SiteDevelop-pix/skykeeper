window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  function getOrCreateS60Textures() {
    if (PVO._s60Textures) return PVO._s60Textures;

    function makeCanvas(size) {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      return { canvas, ctx: canvas.getContext('2d') };
    }

    function configureTex(canvas, repeatX, repeatY, isSRGB) {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 1, repeatY || 1);
      tex.anisotropy = 4;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      if (isSRGB && THREE.sRGBEncoding !== undefined) {
        tex.encoding = THREE.sRGBEncoding;
      }
      tex.needsUpdate = true;
      return tex;
    }

    let seed = 576322;
    function rand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    // 1. Soviet 4BO Olive Paint (512x512 diffuse, 256x256 bump & roughness)
    const DIFF_SIZE = 512;
    const { canvas: oliveDiffC, ctx: oCtx } = makeCanvas(DIFF_SIZE);
    oCtx.fillStyle = '#535b3c';
    oCtx.fillRect(0, 0, DIFF_SIZE, DIFF_SIZE);

    for (let i = 0; i < 105; i++) {
      const cx = rand() * DIFF_SIZE;
      const cy = rand() * DIFF_SIZE;
      const r = 18 + rand() * 72;
      const g = oCtx.createRadialGradient(cx, cy, 2, cx, cy, r);
      g.addColorStop(0, rand() > 0.48 ? 'rgba(98, 108, 70, 0.17)' : 'rgba(40, 44, 28, 0.19)');
      g.addColorStop(1, 'rgba(83, 91, 60, 0)');
      oCtx.fillStyle = g;
      oCtx.beginPath();
      oCtx.arc(cx, cy, r, 0, Math.PI * 2);
      oCtx.fill();
    }
    for (let i = 0; i < 85; i++) {
      oCtx.fillStyle = rand() > 0.5 ? 'rgba(64, 58, 42, 0.13)' : 'rgba(130, 128, 102, 0.08)';
      oCtx.fillRect(rand() * DIFF_SIZE, rand() * DIFF_SIZE, 1 + rand() * 3, 22 + rand() * 88);
    }
    for (let i = 0; i < 260; i++) {
      const isEdge = rand() > 0.83;
      oCtx.fillStyle = isEdge ? 'rgba(154, 158, 148, 0.24)' : 'rgba(28, 32, 20, 0.15)';
      oCtx.fillRect(rand() * DIFF_SIZE, rand() * DIFF_SIZE, 6 + rand() * 38, isEdge ? 1.3 : 1.0);
    }

    const MAP_SIZE = 256;
    const { canvas: bumpC, ctx: bCtx } = makeCanvas(MAP_SIZE);
    const { canvas: roughC, ctx: rCtx } = makeCanvas(MAP_SIZE);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
    rCtx.fillStyle = '#a8a8a8';
    rCtx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
    for (let i = 0; i < 290; i++) {
      const x = rand() * MAP_SIZE, y = rand() * MAP_SIZE, len = 4 + rand() * 24;
      const worn = rand() > 0.82;
      bCtx.fillStyle = worn ? 'rgba(55, 55, 55, 0.36)' : 'rgba(165, 165, 165, 0.16)';
      bCtx.fillRect(x, y, len, 1.2);
      if (worn) {
        rCtx.fillStyle = 'rgba(72, 72, 72, 0.42)';
        rCtx.fillRect(x, y, len, 2);
      }
    }

    // 2. Dark Blued Steel
    const { canvas: darkDiffC, ctx: dCtx } = makeCanvas(MAP_SIZE);
    dCtx.fillStyle = '#252929';
    dCtx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
    for (let i = 0; i < 200; i++) {
      dCtx.fillStyle = rand() > 0.78 ? 'rgba(132, 138, 140, 0.19)' : 'rgba(14, 16, 16, 0.26)';
      dCtx.fillRect(rand() * MAP_SIZE, rand() * MAP_SIZE, 8 + rand() * 44, 1 + rand() * 2);
    }

    // 3. Stamped 57mm Ammo Crate Texture
    const { canvas: boxDiffC, ctx: bxCtx } = makeCanvas(MAP_SIZE);
    const { canvas: boxBumpC, ctx: bxbCtx } = makeCanvas(MAP_SIZE);
    bxCtx.fillStyle = '#4e5638';
    bxCtx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
    bxbCtx.fillStyle = '#808080';
    bxbCtx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
    bxCtx.strokeStyle = '#313822';
    bxCtx.lineWidth = 6;
    bxCtx.strokeRect(16, 20, MAP_SIZE - 32, MAP_SIZE - 40);
    bxbCtx.strokeStyle = '#d4d4d4';
    bxbCtx.lineWidth = 7;
    bxbCtx.strokeRect(16, 20, MAP_SIZE - 32, MAP_SIZE - 40);
    bxCtx.fillStyle = 'rgba(232, 224, 182, 0.86)';
    bxCtx.font = 'bold 26px monospace';
    bxCtx.textAlign = 'center';
    bxCtx.fillText('57-мм С-60', MAP_SIZE * 0.5, 118);
    bxCtx.font = 'bold 14px monospace';
    bxCtx.fillText('УОР-281У • ОЗТ • 4 ШТ', MAP_SIZE * 0.5, 144);

    // 4. Bakelite / Rubber
    const { canvas: padC, ctx: pCtx } = makeCanvas(128);
    pCtx.fillStyle = '#1b1d1c';
    pCtx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 220; i++) {
      pCtx.fillStyle = rand() > 0.5 ? 'rgba(65, 65, 60, 0.15)' : 'rgba(10, 10, 10, 0.28)';
      pCtx.fillRect(rand() * 128, rand() * 128, 2 + rand() * 4, 2 + rand() * 4);
    }

    // 5. Azimuth & Elevation Scale Dial
    const { canvas: dialC, ctx: dlCtx } = makeCanvas(256);
    dlCtx.fillStyle = '#1d201d';
    dlCtx.fillRect(0, 0, 256, 256);
    dlCtx.strokeStyle = '#ebe5cc';
    dlCtx.fillStyle = '#ebe5cc';
    dlCtx.lineWidth = 2;
    dlCtx.beginPath();
    dlCtx.arc(128, 128, 114, 0, Math.PI * 2);
    dlCtx.stroke();
    dlCtx.font = 'bold 14px monospace';
    dlCtx.textAlign = 'center';
    dlCtx.textBaseline = 'middle';
    for (let deg = 0; deg < 360; deg += 10) {
      const rad = (deg * Math.PI) / 180;
      const isMaj = deg % 30 === 0;
      dlCtx.beginPath();
      dlCtx.moveTo(128 + Math.cos(rad) * (isMaj ? 88 : 100), 128 + Math.sin(rad) * (isMaj ? 88 : 100));
      dlCtx.lineTo(128 + Math.cos(rad) * 114, 128 + Math.sin(rad) * 114);
      dlCtx.stroke();
      if (isMaj) dlCtx.fillText(String(deg), 128 + Math.cos(rad) * 70, 128 + Math.sin(rad) * 70);
    }

    // 6. Soft Smoke/Flash Puff
    const { canvas: flashC, ctx: fCtx } = makeCanvas(128);
    const fg = fCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
    fg.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    fg.addColorStop(0.32, 'rgba(245, 240, 224, 0.78)');
    fg.addColorStop(0.68, 'rgba(205, 200, 188, 0.25)');
    fg.addColorStop(1.0, 'rgba(180, 180, 175, 0.0)');
    fCtx.fillStyle = fg;
    fCtx.fillRect(0, 0, 128, 128);

    // 7. Glowing AA Sight Reticle Texture (transparent background!)
    const { canvas: retC, ctx: rtCtx } = makeCanvas(512);
    rtCtx.clearRect(0, 0, 512, 512);
    rtCtx.strokeStyle = '#ff9d32';
    rtCtx.fillStyle = '#ffc46b';
    rtCtx.lineWidth = 3;
    rtCtx.shadowColor = '#ff8b24';
    rtCtx.shadowBlur = 4;
    [196, 42].forEach(radius => {
      rtCtx.beginPath();
      rtCtx.arc(256, 256, radius, 0, Math.PI * 2);
      rtCtx.stroke();
    });
    rtCtx.shadowBlur = 0;
    rtCtx.lineWidth = 2.5;
    rtCtx.beginPath();
    rtCtx.moveTo(22, 256); rtCtx.lineTo(220, 256);
    rtCtx.moveTo(292, 256); rtCtx.lineTo(490, 256);
    rtCtx.moveTo(256, 22); rtCtx.lineTo(256, 220);
    rtCtx.moveTo(256, 292); rtCtx.lineTo(256, 490);
    rtCtx.stroke();
    for (let degree = 0; degree < 360; degree += 45) {
      const angle = degree * Math.PI / 180;
      const innerRadius = 202;
      const outerRadius = 228;
      rtCtx.beginPath();
      rtCtx.moveTo(256 + Math.cos(angle) * innerRadius, 256 + Math.sin(angle) * innerRadius);
      rtCtx.lineTo(256 + Math.cos(angle) * outerRadius, 256 + Math.sin(angle) * outerRadius);
      rtCtx.stroke();
    }
    rtCtx.lineWidth = 2.5;
    rtCtx.beginPath();
    rtCtx.arc(256, 256, 15, 0, Math.PI * 2);
    rtCtx.stroke();
    rtCtx.beginPath();
    rtCtx.arc(256, 256, 4, 0, Math.PI * 2);
    rtCtx.fill();

    // 8. Wooden Plank Texture for KrAZ Cargo Bed
    const { canvas: woodC, ctx: wCtx } = makeCanvas(256);
    wCtx.fillStyle = '#5a4d3a';
    wCtx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      wCtx.fillStyle = 'rgba(28, 24, 18, 0.65)';
      wCtx.fillRect(0, y, 256, 3);
      for (let i = 0; i < 20; i++) {
        wCtx.fillStyle = rand() > 0.5 ? 'rgba(110, 96, 72, 0.16)' : 'rgba(35, 30, 22, 0.18)';
        wCtx.fillRect(rand() * 256, y + 3 + rand() * 26, 24 + rand() * 70, 2);
      }
    }

    PVO._s60Textures = {
      oliveDiff: configureTex(oliveDiffC, 1, 1, true),
      steelBump: configureTex(bumpC, 1, 1, false),
      steelRough: configureTex(roughC, 1, 1, false),
      darkDiff: configureTex(darkDiffC, 1, 1, true),
      boxDiff: configureTex(boxDiffC, 1, 1, true),
      boxBump: configureTex(boxBumpC, 1, 1, false),
      padDiff: configureTex(padC, 1, 1, true),
      dialTex: configureTex(dialC, 1, 1, true),
      puffTex: configureTex(flashC, 1, 1, true),
      reticleTex: configureTex(retC, 1, 1, true),
      woodDiff: configureTex(woodC, 3, 4, true)
    };
    return PVO._s60Textures;
  }

  PVO.createS60Model = function (options) {
    const { parentGroup, onCasingBounce } = options || {};
    const tx = getOrCreateS60Textures();

    const mats = {
      olive: new THREE.MeshStandardMaterial({
        map: tx.oliveDiff, bumpMap: tx.steelBump, bumpScale: 0.011,
        roughnessMap: tx.steelRough, color: 0xffffff, roughness: 0.68, metalness: 0.25
      }),
      oliveDark: new THREE.MeshStandardMaterial({
        map: tx.oliveDiff, bumpMap: tx.steelBump, bumpScale: 0.012,
        color: 0xc2c6b6, roughness: 0.74, metalness: 0.28
      }),
      darkMetal: new THREE.MeshStandardMaterial({
        map: tx.darkDiff, bumpMap: tx.steelBump, bumpScale: 0.008,
        color: 0x3b4040, roughness: 0.42, metalness: 0.78
      }),
      wornSteel: new THREE.MeshStandardMaterial({
        map: tx.darkDiff, color: 0x868d90, roughness: 0.30, metalness: 0.90
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: 0xd8dfe2, roughness: 0.16, metalness: 0.96
      }),
      ammoBox: new THREE.MeshStandardMaterial({
        map: tx.boxDiff, bumpMap: tx.boxBump, bumpScale: 0.014, roughness: 0.66, metalness: 0.26
      }),
      pad: new THREE.MeshStandardMaterial({
        map: tx.padDiff, roughness: 0.90, metalness: 0.05
      }),
      dial: new THREE.MeshStandardMaterial({
        map: tx.dialTex, roughness: 0.45, metalness: 0.40
      }),
      brass: new THREE.MeshStandardMaterial({
        color: 0xd8aa46, roughness: 0.26, metalness: 0.88
      }),
      bronze: new THREE.MeshStandardMaterial({
        color: 0x9c7838, roughness: 0.36, metalness: 0.82
      }),
      copper: new THREE.MeshStandardMaterial({
        color: 0xb96c38, roughness: 0.32, metalness: 0.84
      }),
      redBand: new THREE.MeshStandardMaterial({
        color: 0xa6261d, roughness: 0.42, metalness: 0.22
      }),
      boreBlack: new THREE.MeshBasicMaterial({ color: 0x070808 })
    };

    function addBox(parent, w, h, d, mat, x, y, z, rx, ry, rz) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }

    function addCyl(parent, rt, rb, h, segs, mat, x, y, z, rx, ry, rz) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs || 16), mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }

    function addTube(parent, pts, radius, mat, segs) {
      const curve = new THREE.CatmullRomCurve3(pts);
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, segs || 14, radius, 8, false), mat);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }

    function addHandwheel(parent, radius, x, y, z, rx, ry, rz) {
      const hw = new THREE.Group();
      hw.position.set(x, y, z);
      hw.rotation.set(rx || 0, ry || 0, rz || 0);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.015, 10, 24), mats.darkMetal);
      rim.castShadow = true;
      hw.add(rim);
      addCyl(hw, 0.026, 0.026, 0.048, 12, mats.olive, 0, 0, 0, Math.PI / 2, 0, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        addCyl(hw, 0.009, 0.009, radius, 6, mats.oliveDark, Math.cos(a) * radius * 0.5, Math.sin(a) * radius * 0.5, 0, 0, 0, a - Math.PI / 2);
      }
      addCyl(hw, 0.012, 0.012, 0.075, 8, mats.pad, radius, 0, 0.038, Math.PI / 2, 0, 0);
      parent.add(hw);
      return hw;
    }

    // =====================================================================
    // 1. KrAZ CARGO-BED MOUNTING PLATFORM (NO WHEELS, NO AXLES, NO OUTRIGGERS!)
    // =====================================================================
    const turretBase = new THREE.Group();
    turretBase.name = 's60_turret_base';
    if (parentGroup) parentGroup.add(turretBase);

    // Welded Steel Channel/I-Beam Subframe (1.85m wide x 2.15m long — fits KrAZ 2.45m bed)
    [-0.86, 0.86].forEach((sx) => {
      addBox(turretBase, 0.14, 0.14, 2.15, mats.oliveDark, sx, 0.07, 0);
    });
    [-1.00, -0.45, 0.45, 1.00].forEach((sz) => {
      addBox(turretBase, 1.85, 0.12, 0.14, mats.olive, 0, 0.06, sz);
    });
    // Diagonal X-bracing & corner gusset plates with anchor U-bolts
    [-1, 1].forEach((sx) => {
      [-1, 1].forEach((sz) => {
        addBox(turretBase, 0.32, 0.03, 0.32, mats.darkMetal, sx * 0.78, 0.145, sz * 0.92);
        // 4 heavy anchor bolts per corner
        [-0.09, 0.09].forEach((bx) => {
          [-0.09, 0.09].forEach((bz) => {
            addCyl(turretBase, 0.016, 0.016, 0.055, 6, mats.wornSteel, sx * 0.78 + bx, 0.175, sz * 0.92 + bz);
          });
        });
      });
    });

    // Massive Central Pedestal & Ball-Bearing Turret Ring with 48 Exposed Gear Teeth
    addCyl(turretBase, 0.68, 0.78, 0.18, 28, mats.oliveDark, 0, 0.21, 0);
    addCyl(turretBase, 0.60, 0.65, 0.22, 24, mats.olive, 0, 0.40, 0);
    // 8 pedestal stiffening gussets
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const g = addBox(turretBase, 0.04, 0.24, 0.24, mats.oliveDark, Math.cos(a) * 0.64, 0.36, Math.sin(a) * 0.64);
      g.rotation.y = -a + Math.PI / 2;
    }
    // Exposed 48-Tooth Azimuth Gear Ring
    addCyl(turretBase, 0.64, 0.64, 0.075, 48, mats.wornSteel, 0, 0.54, 0);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const tooth = addBox(turretBase, 0.022, 0.070, 0.032, mats.darkMetal, Math.cos(a) * 0.652, 0.54, Math.sin(a) * 0.652);
      tooth.rotation.y = -a;
    }
    // Travel-lock lever on pedestal
    addCyl(turretBase, 0.014, 0.014, 0.24, 8, mats.wornSteel, 0.70, 0.44, 0.16, 0, 0, -0.5);
    addCyl(turretBase, 0.026, 0.026, 0.05, 10, mats.pad, 0.76, 0.54, 0.16, 0, 0, -0.5);

    // =====================================================================
    // 2. ROTATING UPPER CARRIAGE (turretYaw — FULL 360° TRAVERSE)
    // =====================================================================
    const turretYaw = new THREE.Group();
    turretYaw.name = 's60_turret_yaw';
    turretYaw.position.set(0, 0.58, 0);
    turretBase.add(turretYaw);

    // Turntable deck & compact gunner/loader platform
    addCyl(turretYaw, 0.68, 0.70, 0.08, 28, mats.oliveDark, 0, 0.04, 0);
    addBox(turretYaw, 1.82, 0.05, 1.56, mats.olive, 0, 0.08, 0.12);
    // Spinning Azimuth Drive Pinion Gear engaging the 48-tooth ring
    const pinionGear = addCyl(turretYaw, 0.085, 0.085, 0.09, 12, mats.wornSteel, 0.71, -0.04, 0.0);

    // Twin Massive Cast-Steel Side Cheeks (trunnion height 1.12m above yawGroup)
    const trunnionY = 1.12;
    [-0.41, 0.41].forEach((sx) => {
      addBox(turretYaw, 0.11, 1.12, 0.62, mats.olive, sx, 0.63, -0.05);
      addBox(turretYaw, 0.09, 0.84, 0.32, mats.oliveDark, sx, 0.47, -0.42, 0.38, 0, 0);
      addCyl(turretYaw, 0.145, 0.145, 0.16, 18, mats.oliveDark, sx, trunnionY, 0, 0, 0, Math.PI / 2);
      addCyl(turretYaw, 0.082, 0.082, 0.21, 16, mats.bronze, sx, trunnionY, 0, 0, 0, Math.PI / 2);
      addCyl(turretYaw, 0.046, 0.046, 0.25, 14, mats.wornSteel, sx, trunnionY, 0, 0, 0, Math.PI / 2);
    });

    // Front Armored Split Gun Shield (classic S-60 look)
    [-0.54, 0.54].forEach((sx) => {
      addBox(turretYaw, 0.48, 1.28, 0.042, mats.olive, sx, 0.84, -0.56, -0.14, 0, 0);
      addBox(turretYaw, 0.44, 0.38, 0.20, mats.oliveDark, sx, 0.32, -0.52);
    });

    // ESP-57 Electro-Hydraulic Drive Unit + Braided Hydraulic Hoses
    addCyl(turretYaw, 0.135, 0.135, 0.44, 18, mats.darkMetal, 0.30, 0.32, 0.66, 0, 0, Math.PI / 2);
    for (let f = -0.16; f <= 0.16; f += 0.045) {
      addCyl(turretYaw, 0.152, 0.152, 0.014, 16, mats.oliveDark, 0.30 + f, 0.32, 0.66, 0, 0, Math.PI / 2);
    }
    addBox(turretYaw, 0.22, 0.26, 0.26, mats.olive, 0.56, 0.35, 0.64);
    addCyl(turretYaw, 0.042, 0.042, 0.03, 12, mats.dial, 0.56, 0.41, 0.77, Math.PI / 2, 0, 0);
    addTube(turretYaw, [
      new THREE.Vector3(0.42, 0.42, 0.62),
      new THREE.Vector3(0.46, 0.68, 0.40),
      new THREE.Vector3(0.40, 0.78, 0.14)
    ], 0.017, mats.pad, 12);

    // Ready-Use Stenciled 57mm Ammo Crates on Rear Loader Platform
    addBox(turretYaw, 0.44, 0.30, 0.56, mats.ammoBox, -0.62, 0.26, 0.58);
    addBox(turretYaw, 0.46, 0.036, 0.58, mats.oliveDark, -0.62, 0.42, 0.58);

    // Dual Gunner Seats (Left: Elevation & Firing, Right: Azimuth)
    [-1, 1].forEach((side) => {
      const sg = new THREE.Group();
      sg.position.set(side * 0.74, 0.40, 0.22);
      addTube(turretYaw, [
        new THREE.Vector3(side * 0.50, 0.12, 0.22),
        new THREE.Vector3(side * 0.70, 0.18, 0.22),
        new THREE.Vector3(side * 0.74, 0.38, 0.22)
      ], 0.022, mats.oliveDark, 10);
      addCyl(sg, 0.18, 0.15, 0.038, 14, mats.olive, 0, 0.02, 0);
      addCyl(sg, 0.165, 0.165, 0.03, 14, mats.pad, 0, 0.046, 0);
      addTube(sg, [
        new THREE.Vector3(0, 0.02, 0.13),
        new THREE.Vector3(0, 0.18, 0.21),
        new THREE.Vector3(0, 0.34, 0.22)
      ], 0.015, mats.oliveDark, 8);
      addBox(sg, 0.24, 0.11, 0.028, mats.olive, 0, 0.32, 0.22);
      addBox(sg, 0.22, 0.095, 0.02, mats.pad, 0, 0.32, 0.20);
      turretYaw.add(sg);
    });

    // Elevation & Azimuth Handwheels + Dials + Firing Pedal
    addBox(turretYaw, 0.16, 0.20, 0.20, mats.oliveDark, -0.54, 0.70, 0.06);
    const elevHandwheel = addHandwheel(turretYaw, 0.145, -0.64, 0.72, 0.08, 0, Math.PI / 2, 0);
    addCyl(turretYaw, 0.088, 0.088, 0.038, 18, mats.dial, -0.54, 0.85, 0.06, 0, 0, Math.PI / 2);
    addBox(turretYaw, 0.12, 0.024, 0.22, mats.darkMetal, -0.70, 0.14, -0.18, 0.26, 0, 0);

    addBox(turretYaw, 0.16, 0.20, 0.20, mats.oliveDark, 0.54, 0.70, 0.06);
    const azimHandwheel = addHandwheel(turretYaw, 0.145, 0.64, 0.72, 0.08, 0, -Math.PI / 2, 0);
    addCyl(turretYaw, 0.088, 0.088, 0.038, 18, mats.dial, 0.54, 0.85, 0.06, 0, 0, Math.PI / 2);

    // =====================================================================
    // 3. WORKING AZP-57 AA SIGHT (LEFT SIDE, TRANSPARENT RETICLE + CLEAN ANCHOR!)
    // =====================================================================
    const sightPivot = new THREE.Group();
    sightPivot.position.set(-0.58, 1.08, -0.02);
    turretYaw.add(sightPivot);
    addBox(turretYaw, 0.075, 0.34, 0.075, mats.oliveDark, -0.58, 0.90, -0.02);

    const sightOptics = new THREE.Group();
    sightOptics.position.set(0, 0.16, 0);
    sightPivot.add(sightOptics);

    // Parts that could occlude first-person sight camera are grouped so we hide them cleanly in Sight Mode
    const sightOccludingParts = new THREE.Group();
    sightOptics.add(sightOccludingParts);
    addBox(sightOccludingParts, 0.20, 0.18, 0.24, mats.olive, 0, -0.06, 0.02);
    addCyl(sightOccludingParts, 0.044, 0.040, 0.36, 16, mats.darkMetal, 0, 0.02, -0.02, Math.PI / 2, 0, 0);
    addCyl(sightOccludingParts, 0.040, 0.034, 0.06, 14, mats.pad, 0, 0.02, 0.18, Math.PI / 2, 0, 0);

    // Open Collimator Ring Frame (hollow, never black!) + Glowing Additive Reticle
    const colFrame = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.009, 10, 24), mats.darkMetal);
    colFrame.position.set(0, 0.13, -0.10);
    sightOptics.add(colFrame);

    const reticleMat3D = new THREE.MeshBasicMaterial({
      map: tx.reticleTex,
      color: 0xffa43a,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide
    });
    const reticleMesh3D = new THREE.Mesh(new THREE.PlaneGeometry(0.145, 0.145), reticleMat3D);
    reticleMesh3D.position.set(0, 0.13, -0.10);
    sightOptics.add(reticleMesh3D);

    // Clean First-Person Sight Camera Anchor (positioned right in front of the lens, unobstructed!)
    const sightCameraAnchor = new THREE.Object3D();
    sightCameraAnchor.name = 's60_sight_camera_anchor';
    sightCameraAnchor.position.set(0, 0.13, 0.24);
    sightOptics.add(sightCameraAnchor);

    // Parallelogram linkage rod
    const linkageRod = addCyl(turretYaw, 0.011, 0.011, 0.52, 8, mats.wornSteel, -0.49, 1.12, -0.10, 0, 0, Math.PI / 2);

    // =====================================================================
    // 4. ELEVATING CRADLE, EQUILIBRATORS & 57mm BARREL (turretPitch)
    // =====================================================================
    const turretPitch = new THREE.Group();
    turretPitch.name = 's60_turret_pitch';
    turretPitch.position.set(0, trunnionY, 0);
    turretYaw.add(turretPitch);

    const gunGroup = new THREE.Group();
    gunGroup.name = 's60_gun_group';
    turretPitch.add(gunGroup);

    // Trunnion shaft & heavy trough cradle
    addCyl(gunGroup, 0.062, 0.062, 0.94, 16, mats.wornSteel, 0, 0, 0, 0, 0, Math.PI / 2);
    addBox(gunGroup, 0.42, 0.24, 1.62, mats.olive, 0, -0.06, -0.34);
    addBox(gunGroup, 0.46, 0.075, 1.66, mats.oliveDark, 0, -0.18, -0.34);
    [-0.19, 0.19].forEach((rx) => {
      addBox(gunGroup, 0.030, 0.042, 1.54, mats.brass, rx, 0.07, -0.34);
    });

    // Hydraulic Recoil Brake & Hydropneumatic Recuperator Cylinders
    [-0.13, 0.13].forEach((cx) => {
      addCyl(gunGroup, 0.074, 0.074, 1.46, 18, mats.olive, cx, -0.15, -0.42, Math.PI / 2, 0, 0);
      addCyl(gunGroup, 0.066, 0.066, 0.08, 14, mats.bronze, cx, -0.15, -1.16, Math.PI / 2, 0, 0);
      addCyl(gunGroup, 0.066, 0.066, 0.08, 14, mats.bronze, cx, -0.15, 0.32, Math.PI / 2, 0, 0);
    });

    // Twin Telescoping Push-Type Equilibrator Cylinders
    const equilibrators = [];
    [-0.30, 0.30].forEach((ex) => {
      const lowerAnchor = new THREE.Vector3(ex, 0.38, -0.40);
      const upperLocal = new THREE.Vector3(ex, 0.12, -0.56);
      const cylOuter = new THREE.Group();
      cylOuter.position.copy(lowerAnchor);
      addCyl(cylOuter, 0.056, 0.060, 0.60, 14, mats.oliveDark, 0, 0.30, 0);
      turretYaw.add(cylOuter);

      const pistonRod = new THREE.Group();
      pistonRod.position.copy(lowerAnchor);
      addCyl(pistonRod, 0.028, 0.028, 0.88, 12, mats.chrome, 0, 0.44, 0);
      turretYaw.add(pistonRod);

      equilibrators.push({ lowerAnchor, upperLocal, cylOuter, pistonRod });
    });

    // =====================================================================
    // 5. RECOILING 57mm BARREL (4.39m), PERFORATED BRAKE, BREECH & 4-RD CLIP
    // =====================================================================
    const recoilGroup = new THREE.Group();
    recoilGroup.name = 's60_recoil_group';
    recoilGroup.position.set(0, 0.09, 0);
    gunGroup.add(recoilGroup);

    // Breech Ring & Animated Vertical-Wedge Breechblock
    addBox(recoilGroup, 0.26, 0.28, 0.44, mats.darkMetal, 0, 0.02, 0.32);
    addBox(recoilGroup, 0.29, 0.06, 0.46, mats.oliveDark, 0, 0.16, 0.32);
    const breechWedge = addBox(recoilGroup, 0.16, 0.22, 0.14, mats.wornSteel, 0, 0.01, 0.46);

    // Rear Shell-Deflector Chute (гильзоотвод)
    addBox(recoilGroup, 0.24, 0.032, 0.72, mats.oliveDark, 0, -0.14, 0.84, 0.22, 0, 0);
    [-0.12, 0.12].forEach((cx) => {
      addBox(recoilGroup, 0.024, 0.14, 0.70, mats.olive, cx, -0.07, 0.84, 0.22, 0, 0);
    });

    // 4.39m Stepped & Tapered 57mm Barrel
    addCyl(recoilGroup, 0.068, 0.076, 0.95, 22, mats.olive, 0, 0, -0.38, Math.PI / 2, 0, 0);
    addCyl(recoilGroup, 0.074, 0.074, 0.14, 20, mats.oliveDark, 0, 0, -0.90, Math.PI / 2, 0, 0);
    addCyl(recoilGroup, 0.044, 0.062, 2.95, 22, mats.olive, 0, 0, -2.44, Math.PI / 2, 0, 0);
    addCyl(recoilGroup, 0.056, 0.048, 0.10, 18, mats.oliveDark, 0, 0, -3.95, Math.PI / 2, 0, 0);

    // 0.46m Perforated Cylindrical Muzzle Brake (32 staggered radial ports)
    const brakeGroup = new THREE.Group();
    brakeGroup.position.set(0, 0, -4.23);
    recoilGroup.add(brakeGroup);
    addCyl(brakeGroup, 0.072, 0.072, 0.46, 24, mats.darkMetal, 0, 0, 0, Math.PI / 2, 0, 0);
    addCyl(brakeGroup, 0.079, 0.079, 0.042, 24, mats.oliveDark, 0, 0, 0.21, Math.PI / 2, 0, 0);
    addCyl(brakeGroup, 0.079, 0.079, 0.042, 24, mats.oliveDark, 0, 0, -0.21, Math.PI / 2, 0, 0);
    addCyl(brakeGroup, 0.032, 0.032, 0.06, 16, mats.boreBlack, 0, 0, -0.22, Math.PI / 2, 0, 0);
    for (let row = 0; row < 4; row++) {
      const pz = 0.13 - row * 0.085;
      const phase = (row % 2) * (Math.PI / 8);
      for (let p = 0; p < 8; p++) {
        const a = (p / 8) * Math.PI * 2 + phase;
        const port = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 8), mats.boreBlack);
        port.position.set(Math.cos(a) * 0.068, Math.sin(a) * 0.068, pz);
        port.rotation.z = a - Math.PI / 2;
        brakeGroup.add(port);
      }
    }

    // Left-Side Angled Automatic Loading Tray & 4-Round 57x348mm Clip
    const trayGroup = new THREE.Group();
    trayGroup.position.set(-0.34, 0.22, 0.24);
    trayGroup.rotation.z = -0.32;
    recoilGroup.add(trayGroup);
    addBox(trayGroup, 0.46, 0.045, 0.56, mats.ammoBox, 0, -0.05, 0);
    addBox(trayGroup, 0.46, 0.08, 0.035, mats.oliveDark, 0, 0.0, -0.28);
    addBox(trayGroup, 0.46, 0.08, 0.035, mats.oliveDark, 0, 0.0, 0.28);

    const clipGroup = new THREE.Group();
    clipGroup.position.set(0, 0.04, 0);
    trayGroup.add(clipGroup);
    const clipStrip = addBox(clipGroup, 0.34, 0.035, 0.055, mats.darkMetal, 0, 0.0, 0.24);
    const clipRounds = [];
    for (let r = 0; r < 4; r++) {
      const round = new THREE.Group();
      round.position.set(0.12 - r * 0.08, 0.02, 0.02);
      addCyl(round, 0.029, 0.035, 0.35, 12, mats.brass, 0, 0, 0.06, Math.PI / 2, 0, 0);
      addCyl(round, 0.039, 0.039, 0.014, 12, mats.brass, 0, 0, 0.235, Math.PI / 2, 0, 0);
      addCyl(round, 0.029, 0.029, 0.024, 12, mats.copper, 0, 0, -0.12, Math.PI / 2, 0, 0);
      addCyl(round, 0.018, 0.0285, 0.14, 12, mats.oliveDark, 0, 0, -0.19, Math.PI / 2, 0, 0);
      addCyl(round, 0.008, 0.018, 0.045, 10, mats.redBand, 0, 0, -0.275, Math.PI / 2, 0, 0);
      addCyl(round, 0.002, 0.008, 0.024, 8, mats.wornSteel, 0, 0, -0.308, Math.PI / 2, 0, 0);
      clipGroup.add(round);
      clipRounds.push(round);
    }

    // Multi-Directional Muzzle Brake Flash (forward + side-back brake jets)
    const flashGroup = new THREE.Group();
    flashGroup.position.set(0, 0, -4.40);
    recoilGroup.add(flashGroup);
    const flashJetMat = new THREE.MeshBasicMaterial({
      color: 0xffc852, transparent: true, opacity: 0.94,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const fwdJetGeo = new THREE.PlaneGeometry(1.75, 0.62);
    fwdJetGeo.rotateY(Math.PI / 2);
    for (let p = 0; p < 3; p++) {
      const jet = new THREE.Mesh(fwdJetGeo, flashJetMat);
      jet.rotation.z = (p * Math.PI) / 3;
      jet.position.z = -0.78;
      flashGroup.add(jet);
    }
    const sideJetGeo = new THREE.PlaneGeometry(1.45, 0.40);
    for (let a = 0; a < 6; a++) {
      const ang = (a / 6) * Math.PI * 2;
      const sj = new THREE.Mesh(sideJetGeo, flashJetMat);
      sj.position.set(Math.cos(ang) * 0.52, Math.sin(ang) * 0.52, 0.16);
      sj.rotation.z = ang;
      sj.rotation.y = Math.cos(ang) * 0.25;
      flashGroup.add(sj);
    }
    const flashHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tx.puffTex, color: 0xffa638, transparent: true, opacity: 0.92,
        blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    flashHalo.scale.set(2.3, 2.3, 1);
    flashGroup.add(flashHalo);
    flashGroup.visible = false;

    const muzzleLight = new THREE.PointLight(0xffaa3b, 0, 32, 1.5);
    muzzleLight.position.set(0, 0.15, -4.46);
    recoilGroup.add(muzzleLight);

    // =====================================================================
    // 6. INTERNAL EFFECTS (RECOIL, BREECH, CASINGS, EQUILIBRATORS)
    // =====================================================================
    let recoilOffset = 0;
    let flashTimer = 0;
    const shellCasings = [];
    const casingGeo = new THREE.CylinderGeometry(0.029, 0.035, 0.35, 10);
    casingGeo.rotateX(Math.PI / 2);

    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const tmpUp = new THREE.Vector3(0, 1, 0);
    let lastYaw = turretYaw.rotation.y;
    let lastPitch = turretPitch.rotation.x;

    function setAmmo(count) {
      const loaded = THREE.MathUtils.clamp(Math.floor(count), 0, 4);
      clipRounds.forEach((round, index) => { round.visible = index < loaded; });
      clipStrip.visible = loaded > 0;
      clipGroup.position.x = (4 - loaded) * 0.08;
    }

    function setReloadProgress(progress) {
      const normalized = THREE.MathUtils.clamp(progress, 0, 1);
      clipGroup.position.y = 0.04 + (1 - normalized) * 0.42;
    }

    function getMuzzleWorldPositionAndDir() {
      recoilGroup.updateWorldMatrix(true, false);
      const quaternion = recoilGroup.getWorldQuaternion(new THREE.Quaternion());
      return {
        pos: new THREE.Vector3(0, 0, -4.46).applyMatrix4(recoilGroup.matrixWorld),
        dir: new THREE.Vector3(0, 0, -1).applyQuaternion(quaternion).normalize()
      };
    }

    function spawnShellCasing() {
      turretBase.updateWorldMatrix(true, false);
      recoilGroup.updateWorldMatrix(true, false);
      const ejectWorld = new THREE.Vector3(0, -0.06, 0.78).applyMatrix4(recoilGroup.matrixWorld);
      const localPos = turretBase.worldToLocal(ejectWorld);

      const casing = new THREE.Mesh(casingGeo, mats.brass);
      casing.position.copy(localPos);
      casing.castShadow = true;
      turretBase.add(casing);

      const q = recoilGroup.getWorldQuaternion(new THREE.Quaternion());
      const invBaseQ = turretBase.getWorldQuaternion(new THREE.Quaternion()).invert();
      const outVel = new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.45 + Math.random() * 0.4, 2.3 + Math.random() * 0.7)
        .applyQuaternion(q).applyQuaternion(invBaseQ);

      shellCasings.push({
        mesh: casing, vel: outVel,
        ang: new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10),
        age: 0, life: 6.5, bounces: 0
      });
    }

    function triggerShot() {
      recoilOffset = 0.34;
      flashTimer = 0.075;
      flashGroup.visible = true;
      flashGroup.rotation.z = Math.random() * Math.PI * 2;
      const sc = 0.92 + Math.random() * 0.28;
      flashGroup.scale.set(sc, sc, 0.95 + Math.random() * 0.35);
      muzzleLight.intensity = 16.0;
      setTimeout(() => spawnShellCasing(), 160);
    }

    function updateEffects(dt, dYaw, dPitch) {
      const step = Math.min(dt || 0.016, 0.05);
      const yawDelta = Number.isFinite(dYaw) ? dYaw : turretYaw.rotation.y - lastYaw;
      const pitchDelta = Number.isFinite(dPitch) ? dPitch : turretPitch.rotation.x - lastPitch;
      lastYaw = turretYaw.rotation.y;
      lastPitch = turretPitch.rotation.x;

      // Spin handwheels & pinion gear
      if (yawDelta) {
        azimHandwheel.rotation.z += yawDelta * 0.16;
        pinionGear.rotation.y -= yawDelta * 0.13;
      }
      if (pitchDelta) {
        elevHandwheel.rotation.z += pitchDelta * 0.22;
      }

      // Sync sight & linkage
      sightOptics.rotation.x = turretPitch.rotation.x;
      linkageRod.rotation.x = turretPitch.rotation.x * 0.65;

      // Dynamically telescope equilibrators
      turretPitch.updateMatrix();
      for (let i = 0; i < equilibrators.length; i++) {
        const eq = equilibrators[i];
        tmpA.copy(eq.upperLocal).applyMatrix4(turretPitch.matrix);
        tmpB.subVectors(tmpA, eq.lowerAnchor);
        const dist = tmpB.length();
        tmpB.normalize();
        eq.cylOuter.quaternion.setFromUnitVectors(tmpUp, tmpB);
        eq.pistonRod.quaternion.setFromUnitVectors(tmpUp, tmpB);
        eq.pistonRod.scale.y = dist / 0.88;
      }

      // Barrel recoil & vertical breechblock drop
      if (recoilOffset > 0.0005) recoilOffset *= Math.exp(-9.5 * step);
      else recoilOffset = 0;
      recoilGroup.position.z = recoilOffset;
      breechWedge.position.y = 0.01 - Math.min(0.14, recoilOffset * 0.65);

      // Flash decay
      if (flashTimer > 0) {
        flashTimer -= step;
        if (flashTimer <= 0) flashGroup.visible = false;
      }
      if (muzzleLight.intensity > 0.05) muzzleLight.intensity *= Math.exp(-22 * step);
      else muzzleLight.intensity = 0;

      // 57mm brass casings bouncing on KrAZ bed floor (local y = 0.036)
      for (let i = shellCasings.length - 1; i >= 0; i--) {
        const c = shellCasings[i];
        c.age += step;
        if (c.age >= c.life) {
          turretBase.remove(c.mesh);
          shellCasings.splice(i, 1);
          continue;
        }
        c.vel.y -= 9.8 * step;
        c.mesh.position.addScaledVector(c.vel, step);
        if (c.mesh.position.y < 0.036) {
          c.mesh.position.y = 0.036;
          if (Math.abs(c.vel.y) > 0.65 && c.bounces < 3) {
            if (onCasingBounce) onCasingBounce(Math.abs(c.vel.y) / 4.0);
            c.bounces++;
          }
          c.vel.y *= -0.34;
          c.vel.x *= 0.64;
          c.vel.z *= 0.64;
          c.ang.multiplyScalar(0.55);
        }
        c.mesh.rotation.x += c.ang.x * step;
        c.mesh.rotation.y += c.ang.y * step;
        c.mesh.rotation.z += c.ang.z * step;
      }
    }

    return {
      turretBase, turretYaw, turretPitch, gunGroup, recoilGroup,
      sightCameraAnchor, sightOccludingParts, reticleMat3D,
      clipGroup, clipRounds, clipStrip,
      muzzleLight, mats, tx, triggerShot, updateEffects,
      setAmmo, setReloadProgress, getMuzzleWorldPositionAndDir
    };
  };
})(window.PVO);
