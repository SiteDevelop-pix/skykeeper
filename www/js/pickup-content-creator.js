window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  PVO.createPickupModelCreator = function (options) {
    const { scene, baseHeight = 0 } = options || {};
    const textureCache = PVO._pickupModelCreatorV2Textures || (PVO._pickupModelCreatorV2Textures = {});
    const textureScale = PVO.isTouchDevice ? 0.5 : 1;
    const detailScale = PVO.isTouchDevice ? 0.25 : 1;

    function mkCanvas(w, h) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * textureScale));
      c.height = Math.max(1, Math.round(h * textureScale));
      const ctx = c.getContext('2d');
      if (textureScale !== 1) ctx.scale(textureScale, textureScale);
      return { c, ctx };
    }

    function markTextureSRGB(texture) {
      if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
      else if (THREE.sRGBEncoding !== undefined) texture.encoding = THREE.sRGBEncoding;
      return texture;
    }

    // Deterministic PRNG for clean, repeatable camo layout
    function mulberry32(seed) {
      let a = seed >>> 0;
      return function () {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    // Vibrant modern creator camo wrap (non-military: electric cyan, cobalt, coral-orange, vivid yellow-lime, crisp white)
    function createCamoTextures() {
      const size = 1024;
      const { c: dC, ctx: d } = mkCanvas(size, size);
      const { c: rC, ctx: r } = mkCanvas(size, size);
      const { c: bC, ctx: b } = mkCanvas(size, size);
      const rand = mulberry32(9042026);

      // Rich vivid cobalt-blue base coat (bright, energetic, non-military)
      d.fillStyle = '#1b5fd9';
      d.fillRect(0, 0, size, size);
      r.fillStyle = '#525252';
      r.fillRect(0, 0, size, size);
      b.fillStyle = '#808080';
      b.fillRect(0, 0, size, size);

      // Multi-layered bright street/creator camo blobs
      const layers = [
        { count: 15, rx: [100, 200], ry: [58, 128], color: '#00c8ff', rough: '#464646', bump: '#888888', pts: 9, wobble: 0.62 },
        { count: 14, rx: [82, 172],  ry: [46, 108], color: '#11255e', rough: '#5c5c5c', bump: '#787878', pts: 8, wobble: 0.60 },
        { count: 14, rx: [68, 148],  ry: [38, 90],  color: '#ff5a1f', rough: '#444444', bump: '#8c8c8c', pts: 8, wobble: 0.58 },
        { count: 13, rx: [54, 118],  ry: [30, 72],  color: '#ffd400', rough: '#404040', bump: '#909090', pts: 8, wobble: 0.56 },
        { count: 16, rx: [32, 78],   ry: [18, 46],  color: '#f4f9ff', rough: '#3a3a3a', bump: '#8a8a8a', pts: 7, wobble: 0.52 },
        { count: 15, rx: [28, 66],   ry: [16, 38],  color: '#00e6b8', rough: '#444444', bump: '#868686', pts: 7, wobble: 0.54 },
        { count: 12, rx: [22, 52],   ry: [12, 30],  color: '#ff2e7e', rough: '#484848', bump: '#848484', pts: 7, wobble: 0.56 }
      ];

      layers.forEach((layer) => {
        for (let i = 0; i < layer.count; i++) {
          const cx = rand() * size;
          const cy = rand() * size;
          const rx = layer.rx[0] + rand() * (layer.rx[1] - layer.rx[0]);
          const ry = layer.ry[0] + rand() * (layer.ry[1] - layer.ry[0]);
          const rot = rand() * Math.PI * 2;
          const subRand = mulberry32(Math.floor(rand() * 1e9));

          const pts = [];
          for (let p = 0; p < layer.pts; p++) {
            const ang = (p / layer.pts) * Math.PI * 2;
            const radScale = 1 + (subRand() - 0.5) * layer.wobble;
            const px = Math.cos(ang) * rx * radScale;
            const py = Math.sin(ang) * ry * radScale;
            const cosR = Math.cos(rot);
            const sinR = Math.sin(rot);
            pts.push({
              x: px * cosR - py * sinR,
              y: px * sinR + py * cosR
            });
          }

          const paintShape = (ctx, fill) => {
            for (let dx = -size; dx <= size; dx += size) {
              for (let dy = -size; dy <= size; dy += size) {
                const ox = cx + dx;
                const oy = cy + dy;
                if (ox < -rx * 1.8 || ox > size + rx * 1.8 || oy < -ry * 1.8 || oy > size + ry * 1.8) continue;
                ctx.beginPath();
                const last = pts[pts.length - 1];
                ctx.moveTo((last.x + pts[0].x) * 0.5 + ox, (last.y + pts[0].y) * 0.5 + oy);
                for (let k = 0; k < pts.length; k++) {
                  const curr = pts[k];
                  const next = pts[(k + 1) % pts.length];
                  ctx.quadraticCurveTo(curr.x + ox, curr.y + oy, (curr.x + next.x) * 0.5 + ox, (curr.y + next.y) * 0.5 + oy);
                }
                ctx.closePath();
                ctx.fillStyle = fill;
                ctx.fill();
              }
            }
          };

          paintShape(d, layer.color);
          paintShape(r, layer.rough);
          paintShape(b, layer.bump);
        }
      });

      // Dynamic graphic creator-wrap accent stripes (subtle diagonal energy slashes)
      const slashColors = ['rgba(255, 255, 255, 0.55)', 'rgba(0, 230, 255, 0.45)', 'rgba(255, 212, 0, 0.45)'];
      for (let i = 0; i < 28; i++) {
        const cx = rand() * size;
        const cy = rand() * size;
        const w = 26 + rand() * 68;
        const h = 6 + rand() * 14;
        const ang = (Math.floor(rand() * 2) === 0 ? 1 : -1) * (Math.PI / 6);
        const col = slashColors[i % slashColors.length];
        for (let dx = -size; dx <= size; dx += size) {
          for (let dy = -size; dy <= size; dy += size) {
            const ox = cx + dx;
            const oy = cy + dy;
            if (ox < -90 || ox > size + 90 || oy < -90 || oy > size + 90) continue;
            d.save();
            d.translate(ox, oy);
            d.rotate(ang);
            d.fillStyle = col;
            d.fillRect(-w * 0.5, -h * 0.5, w, h);
            d.restore();
          }
        }
      }

      // Subtle glossy metallic vinyl flake
      const flakeCount = Math.round(9000 * detailScale);
      for (let i = 0; i < flakeCount; i++) {
        const x = rand() * size;
        const y = rand() * size;
        d.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(12,24,64,0.035)';
        d.fillRect(x, y, 2, 2);
      }

      const map = new THREE.CanvasTexture(dC);
      markTextureSRGB(map);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(2.0, 2.0);

      const rough = new THREE.CanvasTexture(rC);
      rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
      rough.repeat.set(2.0, 2.0);

      const bump = new THREE.CanvasTexture(bC);
      bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
      bump.repeat.set(2.0, 2.0);

      return { map, rough, bump };
    }

    // Crisp single inscription "SKY KEEPER" for the hood
    function createHoodTextTexture() {
      const { c, ctx } = mkCanvas(1024, 256);
      ctx.clearRect(0, 0, 1024, 256);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 108px "Arial Black", "Impact", "Segoe UI", sans-serif';

      // High-contrast dark navy-black outline so white lettering reads cleanly on bright camo
      ctx.save();
      ctx.shadowColor = 'rgba(6, 14, 34, 0.85)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 5;
      ctx.lineWidth = 14;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0b1630';
      ctx.strokeText('SKY KEEPER', 512, 128);
      ctx.restore();

      const grad = ctx.createLinearGradient(0, 70, 0, 184);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.65, '#eef8ff');
      grad.addColorStop(1, '#c8f0ff');
      ctx.fillStyle = grad;
      ctx.fillText('SKY KEEPER', 512, 128);

      // Vibrant cyan-to-orange accent bar beneath the lettering
      const barGrad = ctx.createLinearGradient(142, 0, 882, 0);
      barGrad.addColorStop(0, '#00e5ff');
      barGrad.addColorStop(0.5, '#ffd400');
      barGrad.addColorStop(1, '#ff5a1f');
      ctx.fillStyle = '#0b1630';
      ctx.fillRect(138, 192, 748, 13);
      ctx.fillStyle = barGrad;
      ctx.fillRect(142, 195, 740, 7);

      const tex = new THREE.CanvasTexture(c);
      markTextureSRGB(tex);
      tex.anisotropy = 4;
      return tex;
    }

    // Clean modern tire texture
    function createTireTextures() {
      const { c: dC, ctx: d } = mkCanvas(512, 256);
      const { c: bC, ctx: b } = mkCanvas(512, 256);

      d.fillStyle = '#1b1f26';
      d.fillRect(0, 0, 512, 256);
      b.fillStyle = '#404040';
      b.fillRect(0, 0, 512, 256);

      const cols = 32;
      const cw = 512 / cols;
      const bands = [
        { y: 68, h: 26, skew: 4 },
        { y: 100, h: 26, skew: -3 },
        { y: 132, h: 26, skew: 3 },
        { y: 164, h: 26, skew: -4 }
      ];
      for (let i = 0; i < cols; i++) {
        const x = i * cw;
        bands.forEach((bd) => {
          const drawLug = (ctx, fill) => {
            ctx.fillStyle = fill;
            ctx.beginPath();
            ctx.moveTo(x + 2, bd.y);
            ctx.lineTo(x + cw - 2, bd.y + bd.skew);
            ctx.lineTo(x + cw - 2, bd.y + bd.h + bd.skew);
            ctx.lineTo(x + 2, bd.y + bd.h);
            ctx.closePath();
            ctx.fill();
          };
          drawLug(d, '#282e38');
          drawLug(b, '#dedede');
        });
      }

      const map = new THREE.CanvasTexture(dC);
      markTextureSRGB(map);
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.ClampToEdgeWrapping;

      const bump = new THREE.CanvasTexture(bC);
      bump.wrapS = THREE.RepeatWrapping;
      bump.wrapT = THREE.ClampToEdgeWrapping;

      return { map, bump };
    }

    function createBedlinerTexture() {
      const { c, ctx } = mkCanvas(256, 256);
      ctx.fillStyle = '#1b2028';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#272f3a';
      for (let x = 0; x < 256; x += 18) {
        ctx.fillRect(x + 3, 0, 9, 256);
      }
      const map = new THREE.CanvasTexture(c);
      markTextureSRGB(map);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      return map;
    }

    // Digital instrument cluster texture (bright cyan/orange gauges)
    function createClusterTexture() {
      const { c, ctx } = mkCanvas(512, 192);
      ctx.fillStyle = '#09111f';
      ctx.fillRect(0, 0, 512, 192);

      // Left speedometer ring
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#1b3556';
      ctx.beginPath();
      ctx.arc(118, 108, 66, Math.PI * 0.78, Math.PI * 2.22);
      ctx.stroke();

      ctx.strokeStyle = '#00d8ff';
      ctx.beginPath();
      ctx.arc(118, 108, 66, Math.PI * 0.78, Math.PI * 1.65);
      ctx.stroke();

      // Right tachometer ring
      ctx.strokeStyle = '#1b3556';
      ctx.beginPath();
      ctx.arc(394, 108, 66, Math.PI * 0.78, Math.PI * 2.22);
      ctx.stroke();

      ctx.strokeStyle = '#ff6b22';
      ctx.beginPath();
      ctx.arc(394, 108, 66, Math.PI * 0.78, Math.PI * 1.52);
      ctx.stroke();

      // Center digital readout & battery/fuel bars
      ctx.fillStyle = '#10223b';
      ctx.fillRect(206, 36, 100, 120);
      ctx.strokeStyle = '#00c8ff';
      ctx.lineWidth = 3;
      ctx.strokeRect(206, 36, 100, 120);

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 42px "Segoe UI", sans-serif';
      ctx.fillText('0', 256, 86);
      ctx.fillStyle = '#00e6b8';
      ctx.font = 'bold 18px "Segoe UI", sans-serif';
      ctx.fillText('D', 256, 132);

      const tex = new THREE.CanvasTexture(c);
      markTextureSRGB(tex);
      return tex;
    }

    // Bright center infotainment display (creator live-feed & telemetry UI)
    function createInfotainmentTexture() {
      const { c, ctx } = mkCanvas(384, 224);
      const bg = ctx.createLinearGradient(0, 0, 384, 224);
      bg.addColorStop(0, '#0c1b36');
      bg.addColorStop(1, '#12325c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 384, 224);

      // Left stylized route map panel
      ctx.fillStyle = '#102a4a';
      ctx.fillRect(16, 18, 210, 188);
      ctx.strokeStyle = 'rgba(0, 216, 255, 0.28)';
      ctx.lineWidth = 2;
      for (let gx = 40; gx < 220; gx += 32) {
        ctx.beginPath(); ctx.moveTo(gx, 18); ctx.lineTo(gx, 206); ctx.stroke();
      }
      for (let gy = 42; gy < 200; gy += 32) {
        ctx.beginPath(); ctx.moveTo(16, gy); ctx.lineTo(226, gy); ctx.stroke();
      }
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(46, 186);
      ctx.quadraticCurveTo(100, 130, 128, 96);
      ctx.quadraticCurveTo(155, 62, 198, 42);
      ctx.stroke();

      // Right camera / audio widget cards
      ctx.fillStyle = '#183a66';
      ctx.fillRect(242, 18, 126, 86);
      ctx.fillStyle = '#ff3248';
      ctx.beginPath(); ctx.arc(262, 40, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8f6ff';
      ctx.fillRect(278, 36, 68, 8);
      ctx.fillStyle = '#00e6b8';
      ctx.fillRect(256, 64, 96, 22);

      // Audio equalizer bars
      ctx.fillStyle = '#183a66';
      ctx.fillRect(242, 118, 126, 88);
      const eqColors = ['#00d8ff', '#00e6b8', '#ffd400', '#ff5a1f', '#ff2e7e'];
      const heights = [30, 52, 42, 60, 36];
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = eqColors[i];
        ctx.fillRect(256 + i * 21, 194 - heights[i], 14, heights[i]);
      }

      const tex = new THREE.CanvasTexture(c);
      markTextureSRGB(tex);
      return tex;
    }

    // Viewfinder framing graphic for roof camera preview monitor
    function createCameraScreenTexture() {
      const { c, ctx } = mkCanvas(128, 80);
      ctx.fillStyle = '#0b182a';
      ctx.fillRect(0, 0, 128, 80);
      ctx.strokeStyle = 'rgba(0, 230, 255, 0.85)';
      ctx.lineWidth = 2;
      const m = 10, l = 14;
      ctx.beginPath();
      ctx.moveTo(m, m + l); ctx.lineTo(m, m); ctx.lineTo(m + l, m);
      ctx.moveTo(128 - m - l, m); ctx.lineTo(128 - m, m); ctx.lineTo(128 - m, m + l);
      ctx.moveTo(m, 80 - m - l); ctx.lineTo(m, 80 - m); ctx.lineTo(m + l, 80 - m);
      ctx.moveTo(128 - m - l, 80 - m); ctx.lineTo(128 - m, 80 - m); ctx.lineTo(128 - m, 80 - m - l);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(56, 40); ctx.lineTo(72, 40);
      ctx.moveTo(64, 32); ctx.lineTo(64, 48);
      ctx.stroke();
      ctx.fillStyle = '#ff2a3c';
      ctx.beginPath();
      ctx.arc(22, 22, 4, 0, Math.PI * 2);
      ctx.fill();

      const tex = new THREE.CanvasTexture(c);
      markTextureSRGB(tex);
      return tex;
    }

    // =========================================================================
    // MATERIALS (BRIGHT MODERN CREATOR PALETTE)
    // =========================================================================
    const camoTex = textureCache.camo || (textureCache.camo = createCamoTextures());
    const camoMat = new THREE.MeshPhysicalMaterial({
      map: camoTex.map,
      roughnessMap: camoTex.rough,
      bumpMap: camoTex.bump,
      bumpScale: 0.005,
      color: 0xffffff,
      metalness: 0.16,
      roughness: 0.34,
      clearcoat: 0.58,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.05,
      side: THREE.DoubleSide
    });

    const hoodTextTex = textureCache.hoodText || (textureCache.hoodText = createHoodTextTexture());
    const hoodDecalMat = new THREE.MeshStandardMaterial({
      map: hoodTextTex,
      transparent: true,
      roughness: 0.30,
      metalness: 0.10,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });

    const blackTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1c222c,
      metalness: 0.22,
      roughness: 0.48,
      side: THREE.DoubleSide
    });

    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x303947,
      metalness: 0.74,
      roughness: 0.30
    });

    const alloyRimMat = new THREE.MeshStandardMaterial({
      color: 0xdce4ee,
      metalness: 0.84,
      roughness: 0.20
    });

    const accentCyanMat = new THREE.MeshStandardMaterial({
      color: 0x00d4ff,
      metalness: 0.35,
      roughness: 0.28
    });

    const accentOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xff5a1f,
      metalness: 0.30,
      roughness: 0.32
    });

    const chromeAccentMat = new THREE.MeshStandardMaterial({
      color: 0xe6edf5,
      metalness: 0.88,
      roughness: 0.16
    });

    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x1a1e24,
      metalness: 0.05,
      roughness: 0.86
    });

    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x151a22,
      metalness: 0.32,
      roughness: 0.76
    });

    // Clearer modern tinted glass so the detailed interior is clearly visible
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x183044,
      metalness: 0.10,
      roughness: 0.05,
      transparent: true,
      opacity: 0.52,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.35,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    // Interior materials (bright modern two-tone charcoal + light slate + cyan/orange sport accents)
    const interiorDarkMat = new THREE.MeshStandardMaterial({
      color: 0x222934,
      roughness: 0.76,
      metalness: 0.08
    });

    const interiorMidMat = new THREE.MeshStandardMaterial({
      color: 0x354050,
      roughness: 0.70,
      metalness: 0.08
    });

    const seatLeatherMat = new THREE.MeshStandardMaterial({
      color: 0x273140,
      roughness: 0.58,
      metalness: 0.06
    });

    const seatInsertMat = new THREE.MeshStandardMaterial({
      color: 0xd8e4f2,
      roughness: 0.64,
      metalness: 0.04
    });

    const carpetMat = new THREE.MeshStandardMaterial({
      color: 0x1b212b,
      roughness: 0.94,
      metalness: 0.02
    });

    const headlinerMat = new THREE.MeshStandardMaterial({
      color: 0xd4dde8,
      roughness: 0.88,
      metalness: 0.02
    });

    const clusterTex = textureCache.cluster || (textureCache.cluster = createClusterTexture());
    const clusterMat = new THREE.MeshStandardMaterial({
      map: clusterTex,
      emissiveMap: clusterTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.95,
      roughness: 0.16
    });

    const infoTex = textureCache.infotainment || (textureCache.infotainment = createInfotainmentTexture());
    const infoScreenMat = new THREE.MeshStandardMaterial({
      map: infoTex,
      emissiveMap: infoTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.9,
      roughness: 0.14
    });

    const bedTex = textureCache.bedliner || (textureCache.bedliner = createBedlinerTexture());
    const bedlinerMat = new THREE.MeshStandardMaterial({
      map: bedTex,
      roughness: 0.74,
      metalness: 0.08
    });

    const tireTex = textureCache.tires || (textureCache.tires = createTireTextures());
    const tireMat = new THREE.MeshStandardMaterial({
      map: tireTex.map,
      bumpMap: tireTex.bump,
      bumpScale: 0.025,
      roughness: 0.84,
      metalness: 0.04
    });

    const headHousingMat = new THREE.MeshStandardMaterial({
      color: 0x121822,
      metalness: 0.45,
      roughness: 0.25,
      side: THREE.DoubleSide
    });

    const drlMat = new THREE.MeshStandardMaterial({
      color: 0xf4fbff,
      emissive: 0xd8f4ff,
      emissiveIntensity: 1.5,
      roughness: 0.14
    });

    const tailRedMat = new THREE.MeshStandardMaterial({
      color: 0xcc1824,
      emissive: 0x990b16,
      emissiveIntensity: 1.05,
      roughness: 0.16,
      side: THREE.DoubleSide
    });

    const cameraBodyMat = new THREE.MeshStandardMaterial({
      color: 0x222832,
      metalness: 0.56,
      roughness: 0.30
    });

    const cameraAccentMat = new THREE.MeshStandardMaterial({
      color: 0x455060,
      metalness: 0.72,
      roughness: 0.26
    });

    const lensGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x14457a,
      emissive: 0x0b2a4d,
      emissiveIntensity: 0.42,
      metalness: 0.24,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03
    });

    const recLedMat = new THREE.MeshStandardMaterial({
      color: 0xff2a3c,
      emissive: 0xff1628,
      emissiveIntensity: 1.85,
      roughness: 0.15
    });

    const camScreenTex = textureCache.camScreen || (textureCache.camScreen = createCameraScreenTexture());
    const camScreenMat = new THREE.MeshStandardMaterial({
      map: camScreenTex,
      emissiveMap: camScreenTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.85,
      roughness: 0.16
    });

    // =========================================================================
    // ROOT & BODY DIMENSIONS (COMPATIBLE WITH PVO VEHICLE SYSTEM)
    // =========================================================================
    const truckRoot = new THREE.Group();
    truckRoot.name = 'pickup_creator';
    truckRoot.position.set(0, baseHeight, 0);
    truckRoot.rotation.y = Math.PI / 2;
    if (scene) scene.add(truckRoot);

    const FRONT_AXLE_X = 1.64;
    const REAR_AXLE_X = -1.54;
    const WHEEL_Y = 0.405;
    const WHEEL_R = 0.405;
    const ARCH_R = 0.488;
    const TRACK_Z = 0.825;

    function smoothstep(e0, e1, x) {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    }

    function beltlineY(x) {
      if (x >= 1.06) {
        const t = Math.max(0, Math.min(1, (x - 1.06) / (2.52 - 1.06)));
        return 1.255 - 0.045 * t - 0.14 * Math.pow(t, 2.7);
      }
      const t = Math.max(0, Math.min(1, (1.06 - x) / (1.06 - (-2.46))));
      return 1.255 + 0.032 * t;
    }

    function bottomEdgeY(x) {
      if (x > 2.05) return 0.40 + 0.09 * smoothstep(2.05, 2.58, x);
      if (x < -2.02) return 0.42 + 0.11 * smoothstep(-2.02, -2.48, x);
      return 0.39;
    }

    function planHalfWidth(x) {
      let w = 0.925;
      if (x > 1.85) {
        const t = Math.max(0, Math.min(1, (x - 1.85) / (2.58 - 1.85)));
        w -= 0.19 * Math.pow(t, 2.15);
      }
      if (x < -1.98) {
        const t = Math.max(0, Math.min(1, (-1.98 - x) / (2.48 - 1.98)));
        w -= 0.075 * Math.pow(t, 2.0);
      }
      return w;
    }

    function evalBodyZ(x, y) {
      let z = planHalfWidth(x);
      const yBelt = beltlineY(x);
      const yBot = bottomEdgeY(x);

      const tLow = smoothstep(yBot, yBot + 0.20, y);
      z -= (1 - tLow) * 0.095;

      const midClamped = Math.max(0, Math.min(1, (y - (yBot + 0.16)) / Math.max(0.1, (yBelt - (yBot + 0.16)))));
      z += Math.sin(midClamped * Math.PI) * 0.036;

      const shoulderRoll = smoothstep(yBelt - 0.14, yBelt, y);
      z -= shoulderRoll * 0.036;

      [FRONT_AXLE_X, REAR_AXLE_X].forEach((ax) => {
        const r = Math.hypot(x - ax, y - WHEEL_Y);
        if (r > ARCH_R - 0.03 && r < ARCH_R + 0.15 && y - WHEEL_Y > -0.04) {
          const u = Math.max(0, Math.min(1, (r - (ARCH_R - 0.01)) / 0.16));
          z += Math.pow(Math.sin(u * Math.PI), 0.85) * smoothstep(-0.04, 0.08, y - WHEEL_Y) * 0.042;
        }
      });

      if (y > yBelt) {
        const ghT = Math.max(0, Math.min(1, (y - yBelt) / (1.84 - yBelt)));
        z -= 0.195 * Math.pow(ghT, 1.48);
        if (x > 0.45) z -= 0.035 * smoothstep(0.45, 1.02, x) * ghT;
        if (x < -0.45) z -= 0.022 * smoothstep(-0.45, -0.72, x) * ghT;
      }
      return z;
    }

    function frontTopY(u) {
      const edgeMask = 1 - Math.pow(Math.abs(u), 2.4);
      return beltlineY(2.50) + (1 - u * u) * 0.048 - 0.042 * edgeMask;
    }

    function frontBotY(u) {
      return bottomEdgeY(2.50) - (1 - u * u) * 0.025;
    }

    function evalFrontX(y, z) {
      const zMax = Math.max(0.001, evalBodyZ(2.50, y));
      const u = Math.max(-1, Math.min(1, z / zMax));
      const yB = frontBotY(u);
      const yT = frontTopY(u);
      const tv = Math.max(0, Math.min(1, (y - yB) / Math.max(0.001, yT - yB)));
      const edgeFade = 1 - Math.pow(Math.abs(u), 2.25);
      const bumperLip = Math.exp(-Math.pow((tv - 0.24) / 0.24, 2)) * 0.058;
      return 2.50 + edgeFade * (0.15 + bumperLip - tv * 0.032);
    }

    function evalHoodPoint(tx, u) {
      const xBase = 1.06 + (2.50 - 1.06) * tx;
      const yEdge = beltlineY(xBase);
      const zEdge = evalBodyZ(xBase, yEdge);
      const absU = Math.abs(u);
      const z = u * zEdge;
      const edgeMask = 1 - Math.pow(absU, 2.4);
      const crown = (1 - u * u) * (0.072 - 0.024 * tx);
      const powerDome = Math.exp(-Math.pow(absU / 0.42, 4)) * 0.022 * Math.sin(tx * Math.PI * 0.92);
      const noseDrop = Math.pow(Math.max(0, (tx - 0.72) / 0.28), 2.1) * 0.042 * edgeMask;
      const xBulge = Math.pow(tx, 1.8) * edgeMask * 0.125;
      const y = yEdge + crown + powerDome - noseDrop;
      return new THREE.Vector3(xBase + xBulge, y, z);
    }

    function roofCenterY(x) {
      const t = Math.max(0, Math.min(1, (x - (-0.60)) / (0.58 - (-0.60))));
      return 1.825 + Math.sin(t * Math.PI) * 0.036 - (1 - t) * 0.006;
    }

    function buildGridMesh(grid, material, flipWinding = false, uScale = 1, vScale = 1) {
      const rows = grid.length;
      const cols = grid[0].length;
      const positions = [];
      const uvs = [];
      const indices = [];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p = grid[r][c];
          positions.push(p.x, p.y, p.z);
          uvs.push((c / (cols - 1)) * uScale, (r / (rows - 1)) * vScale);
        }
      }
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          const a = r * cols + c;
          const b = a + 1;
          const d = (r + 1) * cols + c;
          const e = d + 1;
          if (!flipWinding) {
            indices.push(a, d, b, b, d, e);
          } else {
            indices.push(a, b, d, b, e, d);
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }

    // =========================================================================
    // LIGHTWEIGHT SCULPTED BRIGHT CAMO BODY SHELL
    // =========================================================================
    function buildBodySide(sideSign) {
      const xs = [];
      const segments = [
        [-2.48, -2.06, 4],
        [-2.06, REAR_AXLE_X - ARCH_R - 0.02, 2],
        [REAR_AXLE_X - ARCH_R - 0.02, REAR_AXLE_X + ARCH_R + 0.02, 10],
        [REAR_AXLE_X + ARCH_R + 0.02, FRONT_AXLE_X - ARCH_R - 0.02, 8],
        [FRONT_AXLE_X - ARCH_R - 0.02, FRONT_AXLE_X + ARCH_R + 0.02, 10],
        [FRONT_AXLE_X + ARCH_R + 0.02, 2.50, 4]
      ];
      segments.forEach(([x0, x1, n], idx) => {
        for (let i = (idx === 0 ? 0 : 1); i <= n; i++) {
          xs.push(x0 + (x1 - x0) * (i / n));
        }
      });

      const vSteps = 6;
      const grid = [];
      for (let v = 0; v <= vSteps; v++) {
        const row = [];
        const tv = v / vSteps;
        for (let i = 0; i < xs.length; i++) {
          const x = xs[i];
          let yLow = bottomEdgeY(x);
          [FRONT_AXLE_X, REAR_AXLE_X].forEach((ax) => {
            const dx = x - ax;
            if (Math.abs(dx) < ARCH_R) {
              const archY = WHEEL_Y + Math.sqrt(Math.max(0, ARCH_R * ARCH_R - dx * dx));
              if (archY > yLow) yLow = archY;
            }
          });
          const yTop = beltlineY(x);
          const y = yLow + (yTop - yLow) * tv;
          row.push(new THREE.Vector3(x, y, sideSign * evalBodyZ(x, y)));
        }
        grid.push(row);
      }
      truckRoot.add(buildGridMesh(grid, camoMat, sideSign > 0, 2.4, 0.85));

      [FRONT_AXLE_X, REAR_AXLE_X].forEach((ax) => {
        const well = new THREE.Mesh(
          new THREE.CylinderGeometry(ARCH_R - 0.015, ARCH_R - 0.015, 0.36, 14, 1, true, 0, Math.PI),
          chassisMat
        );
        well.rotation.x = Math.PI / 2;
        well.rotation.y = Math.PI / 2;
        well.position.set(ax, WHEEL_Y, sideSign * 0.72);
        truckRoot.add(well);

        const archPts = [];
        for (let j = 0; j <= 10; j++) {
          const ang = Math.PI - (j / 10) * Math.PI;
          const x = ax + Math.cos(ang) * (ARCH_R + 0.012);
          const y = Math.max(bottomEdgeY(x), WHEEL_Y + Math.sin(ang) * (ARCH_R + 0.012));
          archPts.push(new THREE.Vector3(x, y, sideSign * (evalBodyZ(x, y) + 0.008)));
        }
        truckRoot.add(new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 14, 0.022, 6, false),
          blackTrimMat
        ));
      });
    }

    buildBodySide(1);
    buildBodySide(-1);

    // Hood
    const hoodGrid = [];
    const hRows = 10, hCols = 12;
    for (let r = 0; r <= hRows; r++) {
      const tx = r / hRows;
      const row = [];
      for (let c = 0; c <= hCols; c++) {
        const u = (c / hCols) * 2 - 1;
        row.push(evalHoodPoint(tx, u));
      }
      hoodGrid.push(row);
    }
    truckRoot.add(buildGridMesh(hoodGrid, camoMat, false, 1.15, 1.15));

    // Single crisp "SKY KEEPER" inscription conformed to the hood
    const decalGrid = [];
    const dRows = 6, dCols = 10;
    const txFront = 0.68;
    const txRear = 0.34;
    const uSpan = 0.74;
    for (let r = 0; r <= dRows; r++) {
      const tv = r / dRows;
      const tx = txFront + (txRear - txFront) * tv;
      const row = [];
      for (let c = 0; c <= dCols; c++) {
        const tu = c / dCols;
        const uBody = (1 - 2 * tu) * uSpan;
        const p = evalHoodPoint(tx, uBody);
        p.y += 0.004;
        row.push(p);
      }
      decalGrid.push(row);
    }
    const hoodDecalMesh = buildGridMesh(decalGrid, hoodDecalMat, true, 1, 1);
    hoodDecalMesh.castShadow = false;
    hoodDecalMesh.receiveShadow = true;
    hoodDecalMesh.renderOrder = 2;
    truckRoot.add(hoodDecalMesh);

    // Front fascia
    const frontGrid = [];
    const fRows = 7, fCols = 14;
    for (let r = 0; r <= fRows; r++) {
      const tv = r / fRows;
      const row = [];
      for (let c = 0; c <= fCols; c++) {
        const u = (c / fCols) * 2 - 1;
        const y = frontBotY(u) + (frontTopY(u) - 0.002 - frontBotY(u)) * tv;
        const z = u * evalBodyZ(2.50, y);
        row.push(new THREE.Vector3(evalFrontX(y, z), y, z));
      }
      frontGrid.push(row);
    }
    truckRoot.add(buildGridMesh(frontGrid, camoMat, true, 1.0, 0.8));

    // Clean sport grille + 3 horizontal slats with bright cyan center accent
    const grilleGrid = [];
    for (let r = 0; r <= 4; r++) {
      const tv = r / 4;
      const row = [];
      const halfW = 0.36 + 0.095 * tv;
      const y = 0.72 + tv * 0.34;
      for (let c = 0; c <= 8; c++) {
        const u = (c / 8) * 2 - 1;
        const z = u * halfW;
        row.push(new THREE.Vector3(evalFrontX(y, z) + 0.010, y, z));
      }
      grilleGrid.push(row);
    }
    truckRoot.add(buildGridMesh(grilleGrid, blackTrimMat, true));

    [0.79, 0.89, 0.99].forEach((gy, idx) => {
      const halfW = 0.355 + idx * 0.036;
      const slatMat = idx === 1 ? accentCyanMat : darkMetalMat;
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, halfW * 2), slatMat);
      slat.position.set(evalFrontX(gy, 0) + 0.004, gy, 0);
      truckRoot.add(slat);
    });

    const frontBumperBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.28), blackTrimMat);
    frontBumperBar.position.set(2.57, 0.56, 0);
    const frontSkid = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.78), alloyRimMat);
    frontSkid.position.set(2.57, 0.45, 0);
    frontSkid.rotation.z = 0.28;
    truckRoot.add(frontBumperBar, frontSkid);

    // Simplified modern LED headlights
    [-1, 1].forEach((side) => {
      const hY = 1.005;
      const hZ = side * 0.62;
      const hX = evalFrontX(hY, Math.abs(hZ)) + 0.005;

      const headGroup = new THREE.Group();
      headGroup.position.set(hX, hY, hZ);
      headGroup.rotation.y = side * -0.26;

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.115, 0.30), headHousingMat);
      const drlBar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.022, 0.27), drlMat);
      drlBar.position.set(0.034, 0.036, 0);
      const proj = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.044, 0.10), drlMat);
      proj.position.set(0.032, -0.012, side * -0.04);

      headGroup.add(housing, drlBar, proj);
      truckRoot.add(headGroup);
    });

    // =========================================================================
    // CABIN ROOF, WINDOWS, PILLARS & MIRRORS
    // =========================================================================
    const roofGrid = [];
    const rRows = 6, rCols = 10;
    for (let r = 0; r <= rRows; r++) {
      const tx = r / rRows;
      const x = -0.60 + (0.58 - (-0.60)) * tx;
      const yMid = roofCenterY(x);
      const zSide = evalBodyZ(x, 1.82);
      const row = [];
      for (let c = 0; c <= rCols; c++) {
        const u = (c / rCols) * 2 - 1;
        const z = u * zSide;
        const y = yMid - Math.pow(Math.abs(u), 2.3) * 0.055;
        row.push(new THREE.Vector3(x + tx * (1 - u * u) * 0.07, y, z));
      }
      roofGrid.push(row);
    }
    truckRoot.add(buildGridMesh(roofGrid, camoMat, false, 1.1, 1.0));

    // Windshield
    const wsGrid = [];
    for (let r = 0; r <= 4; r++) {
      const tv = r / 4;
      const row = [];
      for (let c = 0; c <= 8; c++) {
        const u = (c / 8) * 2 - 1;
        const xBase = 1.08 + (0.58 - 1.08) * tv;
        const yBase = 1.26 + (1.81 - 1.26) * tv;
        const z = u * (evalBodyZ(xBase, yBase) - 0.025);
        row.push(new THREE.Vector3(xBase + (1 - u * u) * (0.105 - 0.035 * tv), yBase + (1 - u * u) * 0.02 * tv, z));
      }
      wsGrid.push(row);
    }
    const windshield = buildGridMesh(wsGrid, glassMat, true);
    windshield.castShadow = false;
    truckRoot.add(windshield);

    [-1, 1].forEach((side) => {
      const xFrontEdge = (tv) => 1.07 + (0.58 - 1.07) * tv;
      const xRearEdge = (tv) => -0.71 + (-0.59 - (-0.71)) * tv;

      const winGrid = [];
      for (let r = 0; r <= 4; r++) {
        const tv = r / 4;
        const row = [];
        const x0 = xRearEdge(tv) + 0.145;
        const x1 = xFrontEdge(tv) - 0.065;
        for (let c = 0; c <= 6; c++) {
          const x = x0 + (x1 - x0) * (c / 6);
          const yB = beltlineY(x) + 0.015;
          const yT = roofCenterY(Math.max(-0.60, Math.min(0.58, x))) - 0.062;
          const y = yB + (yT - yB) * tv;
          row.push(new THREE.Vector3(x, y, side * (evalBodyZ(x, y) - 0.010)));
        }
        winGrid.push(row);
      }
      const sideGlass = buildGridMesh(winGrid, glassMat, side > 0);
      sideGlass.castShadow = false;
      truckRoot.add(sideGlass);

      // A-pillar
      const aPts = [0, 0.5, 1].map((tv) => {
        const x = xFrontEdge(tv);
        const y = 1.25 + (1.805 - 1.25) * tv;
        return new THREE.Vector3(x, y, side * (evalBodyZ(x, y) - 0.008));
      });
      truckRoot.add(new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(aPts), 8, 0.044, 6, false),
        camoMat
      ));

      // Roof cant rail
      const cantPts = [0, 0.5, 1].map((tx) => {
        const x = 0.58 + (-0.60 - 0.58) * tx;
        const y = roofCenterY(x) - 0.042;
        return new THREE.Vector3(x, y, side * (evalBodyZ(x, y) - 0.005));
      });
      truckRoot.add(new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cantPts), 8, 0.046, 6, false),
        camoMat
      ));

      // B-pillar
      const bGrid = [];
      for (let r = 0; r <= 3; r++) {
        const y = 1.26 + (1.80 - 1.26) * (r / 3);
        bGrid.push([
          new THREE.Vector3(0.075, y, side * (evalBodyZ(0.075, y) - 0.003)),
          new THREE.Vector3(0.185, y, side * (evalBodyZ(0.185, y) - 0.003))
        ]);
      }
      truckRoot.add(buildGridMesh(bGrid, blackTrimMat, side > 0));

      // C-pillar
      const cGrid = [];
      for (let r = 0; r <= 4; r++) {
        const tv = r / 4;
        const y = 1.26 + (1.805 - 1.26) * tv;
        const xBack = xRearEdge(tv);
        const xFront = xBack + 0.165 + (1 - tv) * 0.035;
        cGrid.push([
          new THREE.Vector3(xBack, y, side * (evalBodyZ(xBack, y) + 0.002)),
          new THREE.Vector3(xFront, y, side * (evalBodyZ(xFront, y) + 0.002))
        ]);
      }
      truckRoot.add(buildGridMesh(cGrid, camoMat, side > 0));

      // Door handles
      [0.34, -0.42].forEach((hx) => {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.028, 0.032), blackTrimMat);
        handle.position.set(hx, 1.095, side * (evalBodyZ(hx, 1.095) + 0.012));
        truckRoot.add(handle);
      });

      // Side mirror with subtle bright accent strip
      const mZ = evalBodyZ(0.90, 1.29);
      const mirStalk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.036, 0.14), blackTrimMat);
      mirStalk.position.set(0.90, 1.29, side * (mZ + 0.06));
      const mirCap = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.11, 0.17), blackTrimMat);
      mirCap.position.set(0.88, 1.33, side * (mZ + 0.16));
      const mirStrip = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.022, 0.14), accentOrangeMat);
      mirStrip.position.set(0.932, 1.33, side * (mZ + 0.16));
      truckRoot.add(mirStalk, mirCap, mirStrip);

      // Side rocker step bar
      const rocker = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.055, 0.08), blackTrimMat);
      rocker.position.set(0.05, 0.40, side * 0.87);
      truckRoot.add(rocker);
    });

    // Cab rear bulkhead + rear window
    const cabBackGrid = [];
    for (let r = 0; r <= 5; r++) {
      const tv = r / 5;
      const y = 0.78 + tv * (1.82 - 0.78);
      const x = y < 1.26 ? -0.71 : (-0.71 + ((-0.60) - (-0.71)) * ((y - 1.26) / (1.82 - 1.26)));
      const zW = evalBodyZ(x, y) - 0.004;
      cabBackGrid.push([
        new THREE.Vector3(x, y, -zW),
        new THREE.Vector3(x - 0.015, y, 0),
        new THREE.Vector3(x, y, zW)
      ]);
    }
    truckRoot.add(buildGridMesh(cabBackGrid, camoMat, false));

    const rearWinGrid = [];
    for (let r = 0; r <= 2; r++) {
      const tv = r / 2;
      const y = 1.33 + tv * (1.75 - 1.33);
      const x = -0.71 + ((-0.60) - (-0.71)) * ((y - 1.26) / (1.82 - 1.26)) - 0.018;
      const zW = evalBodyZ(x, y) - 0.12;
      rearWinGrid.push([
        new THREE.Vector3(x, y, -zW),
        new THREE.Vector3(x - 0.012, y, 0),
        new THREE.Vector3(x, y, zW)
      ]);
    }
    const rearWin = buildGridMesh(rearWinGrid, glassMat, false);
    rearWin.castShadow = false;
    truckRoot.add(rearWin);

    // =========================================================================
    // DETAILED CABIN INTERIOR (PROPERLY CONNECTED DASH, STEERING COLUMN, SEATS)
    // =========================================================================
    const cabinInterior = new THREE.Group();
    cabinInterior.name = 'cabin_interior';
    truckRoot.add(cabinInterior);

    // 1. Floor pan, front firewall, and interior headliner
    const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 1.56), carpetMat);
    cabFloor.position.set(0.18, 0.65, 0);
    const firewall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 1.56), carpetMat);
    firewall.position.set(1.04, 0.96, 0);
    const rearInnerWall = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.64, 1.56), interiorDarkMat);
    rearInnerWall.position.set(-0.68, 0.98, 0);
    const headliner = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.024, 1.34), headlinerMat);
    headliner.position.set(-0.02, 1.78, 0);
    cabinInterior.add(cabFloor, firewall, rearInnerWall, headliner);

    // 2. Sculpted Full-Width Dashboard
    const dashGroup = new THREE.Group();
    cabinInterior.add(dashGroup);

    const dashLower = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 1.56), interiorDarkMat);
    dashLower.position.set(0.86, 1.00, 0);
    const dashUpper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 1.56), interiorMidMat);
    dashUpper.position.set(0.84, 1.18, 0);
    const dashAccentStrip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 1.50), accentCyanMat);
    dashAccentStrip.position.set(0.662, 1.125, 0);
    dashGroup.add(dashLower, dashUpper, dashAccentStrip);

    // Driver Instrument Cluster Binnacle & Glowing Digital Screen (z = -0.36)
    const clusterHood = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.42), interiorDarkMat);
    clusterHood.position.set(0.74, 1.24, -0.36);
    const clusterBezel = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.115, 0.37), blackTrimMat);
    clusterBezel.position.set(0.635, 1.225, -0.36);
    clusterBezel.rotation.z = -0.14;
    const clusterScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.102), clusterMat);
    clusterScreen.rotation.order = 'ZYX';
    clusterScreen.rotation.y = -Math.PI / 2;
    clusterScreen.rotation.z = -0.14;
    clusterScreen.position.set(0.620, 1.225, -0.36);
    dashGroup.add(clusterHood, clusterBezel, clusterScreen);

    // Center Infotainment Touchscreen (floating tablet style mounted on solid dash pedestal)
    const screenPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.16), darkMetalMat);
    screenPedestal.position.set(0.68, 1.22, 0);
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.175, 0.29), blackTrimMat);
    screenFrame.position.set(0.65, 1.28, 0);
    screenFrame.rotation.z = -0.12;
    const infoScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.268, 0.154), infoScreenMat);
    infoScreen.rotation.order = 'ZYX';
    infoScreen.rotation.y = -Math.PI / 2;
    infoScreen.rotation.z = -0.12;
    infoScreen.position.set(0.634, 1.28, 0);
    dashGroup.add(screenPedestal, screenFrame, infoScreen);

    // Climate Control Knobs & Air Vents
    [-0.64, -0.11, 0.11, 0.64].forEach((vz) => {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.055, 0.10), blackTrimMat);
      vent.position.set(0.662, 1.075, vz);
      const ventTrim = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.088), chromeAccentMat);
      ventTrim.position.set(0.648, 1.075, vz);
      dashGroup.add(vent, ventTrim);
    });
    [-0.065, 0, 0.065].forEach((kz) => {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.024, 12), chromeAccentMat);
      knob.rotation.z = Math.PI / 2;
      knob.position.set(0.658, 0.99, kz);
      dashGroup.add(knob);
    });

    // Passenger Glovebox + Grab Handle (z = +0.40)
    const gloveDoor = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.44), interiorMidMat);
    gloveDoor.position.set(0.665, 0.99, 0.40);
    const gloveHandle = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.022, 0.11), chromeAccentMat);
    gloveHandle.position.set(0.65, 1.04, 0.34);
    const grabBar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.026, 0.30), darkMetalMat);
    grabBar.position.set(0.625, 1.155, 0.42);
    [-0.12, 0.12].forEach((gz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.026, 0.024), darkMetalMat);
      post.position.set(0.65, 1.155, 0.42 + gz);
      dashGroup.add(post);
    });
    dashGroup.add(gloveDoor, gloveHandle, grabBar);

    // 3. Connected Steering Column & Detailed Steering Wheel (anchored solidly into dash!)
    const steeringAssembly = new THREE.Group();
    steeringAssembly.position.set(0.76, 1.09, -0.36); // Anchor deep inside the dashboard
    steeringAssembly.rotation.z = -0.36; // Local -X tilts rearward & upward toward driver
    cabinInterior.add(steeringAssembly);

    // Lower column shaft anchored into firewall/dash + outer steering column shroud
    const colWallMount = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.13), interiorDarkMat);
    colWallMount.position.set(0.02, 0, 0);
    const colShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.054, 0.24, 14), interiorDarkMat);
    colShroud.rotation.z = Math.PI / 2;
    colShroud.position.set(-0.09, 0, 0);
    const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.10, 12), darkMetalMat);
    colShaft.rotation.z = Math.PI / 2;
    colShaft.position.set(-0.21, 0, 0);

    // Turn-signal & wiper stalks attached to the column shroud
    [-1, 1].forEach((sSign) => {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.12, 8), blackTrimMat);
      stalk.rotation.x = Math.PI / 2;
      stalk.position.set(-0.175, 0.012, sSign * 0.085);
      steeringAssembly.add(stalk);
    });
    steeringAssembly.add(colWallMount, colShroud, colShaft);

    // Steering Wheel Group (rotatable around local X if steering animation is ever added)
    const steeringWheelGroup = new THREE.Group();
    steeringWheelGroup.position.set(-0.25, 0, 0);
    steeringAssembly.add(steeringWheelGroup);

    const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.019, 10, 28), blackTrimMat);
    swRim.rotation.y = Math.PI / 2;
    // Bright orange 12-o'clock sport marker on top of steering wheel
    const swTopMarker = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.022, 0.022), accentOrangeMat);
    swTopMarker.position.set(0, 0.165, 0);
    // Central airbag boss connected cleanly to the shaft
    const swBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.048, 16), interiorDarkMat);
    swBoss.rotation.z = Math.PI / 2;
    swBoss.position.set(0.014, 0, 0);
    const swEmblemRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 16), accentCyanMat);
    swEmblemRing.rotation.y = Math.PI / 2;
    swEmblemRing.position.set(-0.012, 0, 0);
    // 3 solid spokes connecting boss to rim (left, right, bottom)
    const spokeLeft = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.032, 0.12), alloyRimMat);
    spokeLeft.position.set(0.005, -0.012, -0.10);
    const spokeRight = spokeLeft.clone();
    spokeRight.position.z = 0.10;
    const spokeBottom = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.12, 0.040), alloyRimMat);
    spokeBottom.position.set(0.005, -0.10, 0);

    steeringWheelGroup.add(swRim, swTopMarker, swBoss, swEmblemRing, spokeLeft, spokeRight, spokeBottom);

    // Driver footwell pedals (mounted on lower firewall)
    [
      { z: -0.24, w: 0.052, h: 0.095, mat: alloyRimMat }, // Gas
      { z: -0.35, w: 0.072, h: 0.065, mat: blackTrimMat }, // Brake
      { z: -0.49, w: 0.058, h: 0.10, mat: darkMetalMat }   // Footrest
    ].forEach((pd) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.12, 0.016), darkMetalMat);
      arm.position.set(0.95, 0.82, pd.z);
      arm.rotation.z = 0.25;
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.018, pd.h, pd.w), pd.mat);
      pad.position.set(0.92, 0.76, pd.z);
      pad.rotation.z = -0.35;
      cabinInterior.add(arm, pad);
    });

    // 4. Full Center Console, Gear Shifter, Cupholders & Armrest (connects floor to dash)
    const centerTunnel = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.24, 0.28), interiorDarkMat);
    centerTunnel.position.set(0.14, 0.79, 0);
    const consoleDashBridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.26), interiorDarkMat);
    consoleDashBridge.position.set(0.68, 0.89, 0);
    consoleDashBridge.rotation.z = -0.42;
    const consoleTopPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.024, 0.24), interiorMidMat);
    consoleTopPlate.position.set(0.32, 0.92, 0);
    const consoleArmrest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.10, 0.27), seatLeatherMat);
    consoleArmrest.position.set(-0.14, 0.96, 0);
    const consoleTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.016, 0.016), accentCyanMat);
    consoleTrimL.position.set(0.18, 0.915, -0.132);
    const consoleTrimR = consoleTrimL.clone();
    consoleTrimR.position.z = 0.132;
    cabinInterior.add(centerTunnel, consoleDashBridge, consoleTopPlate, consoleArmrest, consoleTrimL, consoleTrimR);

    // Gear Shifter & Handbrake
    const shifterBase = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.056, 0.04, 12), blackTrimMat);
    shifterBase.position.set(0.42, 0.945, -0.02);
    const shifterRod = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.12, 10), chromeAccentMat);
    shifterRod.position.set(0.425, 1.01, -0.02);
    shifterRod.rotation.z = -0.12;
    const shifterKnob = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.058, 0.044), blackTrimMat);
    shifterKnob.position.set(0.432, 1.075, -0.02);
    const shifterCap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.014, 0.036), accentOrangeMat);
    shifterCap.position.set(0.432, 1.106, -0.02);
    const handbrake = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.032), blackTrimMat);
    handbrake.position.set(0.24, 0.955, 0.075);
    handbrake.rotation.z = 0.26;
    cabinInterior.add(shifterBase, shifterRod, shifterKnob, shifterCap, handbrake);

    // Cupholders
    [0.24, 0.14].forEach((cx) => {
      const cupRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 6, 14), chromeAccentMat);
      cupRing.rotation.x = Math.PI / 2;
      cupRing.position.set(cx, 0.934, -0.045);
      cabinInterior.add(cupRing);
    });

    // 5. Sculpted Sport Front Seats (with floor rails, side bolsters, bright inserts & headrests)
    function createFrontSeat(sz) {
      const sg = new THREE.Group();
      sg.position.set(0.16, 0.68, sz);

      // Floor mount rails & pedestal (firmly on cab floor)
      [-0.17, 0.17].forEach((rz) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.035, 0.042), darkMetalMat);
        rail.position.set(0.0, 0.018, rz);
        const riser = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.036), darkMetalMat);
        riser.position.set(0.0, 0.085, rz);
        sg.add(rail, riser);
      });

      // Lower cushion + light center insert + sculpted side bolsters
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.44), seatLeatherMat);
      cushion.position.set(0.02, 0.17, 0);
      const cushionInsert = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.025, 0.25), seatInsertMat);
      cushionInsert.position.set(0.02, 0.222, 0);
      [-0.195, 0.195].forEach((bz) => {
        const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.085), seatLeatherMat);
        bolster.position.set(0.02, 0.22, bz);
        sg.add(bolster);
      });
      sg.add(cushion, cushionInsert);

      // Reclined Backrest Group
      const backGroup = new THREE.Group();
      backGroup.position.set(-0.18, 0.21, 0);
      backGroup.rotation.z = 0.21;
      sg.add(backGroup);

      const backCore = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.60, 0.42), seatLeatherMat);
      backCore.position.set(0, 0.30, 0);
      const backInsert = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.44, 0.24), seatInsertMat);
      backInsert.position.set(0.052, 0.31, 0);
      const backStripe = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.042, 0.25), accentOrangeMat);
      backStripe.position.set(0.054, 0.49, 0);
      [-0.185, 0.185].forEach((bz) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.50, 0.075), seatLeatherMat);
        wing.position.set(0.025, 0.28, bz);
        backGroup.add(wing);
      });

      // Headrest rods + contoured headrest
      [-0.065, 0.065].forEach((hz) => {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.10, 8), chromeAccentMat);
        rod.position.set(0.01, 0.63, hz);
        backGroup.add(rod);
      });
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.17, 0.23), seatLeatherMat);
      headrest.position.set(0.015, 0.72, 0);
      const hrAccent = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.11, 0.15), seatInsertMat);
      hrAccent.position.set(0.058, 0.72, 0);

      backGroup.add(backCore, backInsert, backStripe, headrest, hrAccent);
      return sg;
    }

    cabinInterior.add(createFrontSeat(-0.42));
    cabinInterior.add(createFrontSeat(0.42));

    // 6. Crew-Cab Rear Bench Seat (solidly resting on cab floor against rear wall)
    const rearSeatBase = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.15, 1.38), interiorDarkMat);
    rearSeatBase.position.set(-0.44, 0.755, 0);
    const rearCushion = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 1.40), seatLeatherMat);
    rearCushion.position.set(-0.42, 0.875, 0);
    const rearBack = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.54, 1.40), seatLeatherMat);
    rearBack.position.set(-0.61, 1.18, 0);
    rearBack.rotation.z = 0.12;
    cabinInterior.add(rearSeatBase, rearCushion, rearBack);

    [-0.44, 0, 0.44].forEach((rz) => {
      const rInsert = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.38, 0.30), seatInsertMat);
      rInsert.position.set(-0.555, 1.19, rz);
      rInsert.rotation.z = 0.12;
      const rHead = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.15, 0.22), seatLeatherMat);
      rHead.position.set(-0.60, 1.52, rz);
      cabinInterior.add(rInsert, rHead);
    });

    // 7. Interior Door Cards, Armrests, Sun Visors & Rearview Mirror
    [-1, 1].forEach((side) => {
      const doorCard = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.46, 0.05), interiorDarkMat);
      doorCard.position.set(0.12, 0.98, side * 0.785);
      const doorArm = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.055, 0.075), interiorMidMat);
      doorArm.position.set(0.10, 1.04, side * 0.755);
      const doorAccent = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.018, 0.018), accentCyanMat);
      doorAccent.position.set(0.12, 1.155, side * 0.765);
      cabinInterior.add(doorCard, doorArm, doorAccent);

      // Sun visor under front roof header
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.40), headlinerMat);
      visor.position.set(0.55, 1.745, side * 0.36);
      visor.rotation.z = 0.38;
      cabinInterior.add(visor);
    });

    // Interior Rearview Mirror mounted to upper windshield header
    const rvStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 8), blackTrimMat);
    rvStalk.position.set(0.62, 1.72, 0);
    rvStalk.rotation.z = -0.35;
    const rvBody = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.058, 0.20), blackTrimMat);
    rvBody.position.set(0.60, 1.675, 0);
    const rvGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.185, 0.046), chromeAccentMat);
    rvGlass.rotation.y = -Math.PI / 2;
    rvGlass.position.set(0.585, 1.675, 0);
    cabinInterior.add(rvStalk, rvBody, rvGlass);

    // =========================================================================
    // BED, TAILLIGHTS, REAR BUMPER & FUNCTIONAL TAILGATE
    // =========================================================================
    const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.08, 1.54), bedlinerMat);
    bedFloor.position.set(-1.58, 0.78, 0);
    bedFloor.receiveShadow = true;
    const bedFrontWall = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.50, 1.54), bedlinerMat);
    bedFrontWall.position.set(-0.74, 1.04, 0);
    const rearValance = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.21, 1.56), camoMat);
    rearValance.position.set(-2.455, 0.70, 0);
    truckRoot.add(bedFloor, bedFrontWall, rearValance);

    [-1, 1].forEach((side) => {
      const innerSide = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.50, 0.06), bedlinerMat);
      innerSide.position.set(-1.58, 1.04, side * 0.75);
      const bedCap = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.04, 0.10), blackTrimMat);
      bedCap.position.set(-1.60, 1.29, side * 0.81);
      truckRoot.add(innerSide, bedCap);

      const rcGrid = [];
      for (let r = 0; r <= 4; r++) {
        const tv = r / 4;
        const y = bottomEdgeY(-2.48) + tv * (beltlineY(-2.48) - bottomEdgeY(-2.48));
        const zOut = evalBodyZ(-2.48, y);
        rcGrid.push([
          new THREE.Vector3(-2.48, y, side * zOut),
          new THREE.Vector3(-2.484, y, side * 0.768)
        ]);
      }
      truckRoot.add(buildGridMesh(rcGrid, camoMat, side < 0));

      const tlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.40, 0.14), headHousingMat);
      tlHousing.position.set(-2.46, 1.03, side * 0.825);
      const tlLed = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.34, 0.09), tailRedMat);
      tlLed.position.set(-2.498, 1.03, side * 0.825);
      truckRoot.add(tlHousing, tlLed);
    });

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 1.76), blackTrimMat);
    rearBumper.position.set(-2.53, 0.62, 0);
    rearBumper.castShadow = true;
    truckRoot.add(rearBumper);

    const tailgatePivot = new THREE.Group();
    tailgatePivot.position.set(-2.432, 0.80, 0);
    truckRoot.add(tailgatePivot);

    const tgCore = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 1.525), camoMat);
    tgCore.position.set(-0.028, 0.24, 0);
    tgCore.castShadow = true;
    const tgLiner = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.45, 1.46), bedlinerMat);
    tgLiner.position.set(0.008, 0.24, 0);
    const tgCap = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.032, 1.53), blackTrimMat);
    tgCap.position.set(-0.026, 0.488, 0);
    const tgHandle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.055, 0.18), blackTrimMat);
    tgHandle.position.set(-0.064, 0.40, 0);
    tailgatePivot.add(tgCore, tgLiner, tgCap, tgHandle);

    const cableGeo = new THREE.CylinderGeometry(0.007, 0.007, 1.0, 5);
    const leftCable = new THREE.Mesh(cableGeo, darkMetalMat);
    const rightCable = new THREE.Mesh(cableGeo, darkMetalMat);
    truckRoot.add(leftCable, rightCable);

    // =========================================================================
    // CONTENT CREATOR ROOF RACK & STABILIZED CINEMA CAMERA RIG
    // =========================================================================
    const creatorRigGroup = new THREE.Group();
    creatorRigGroup.name = 'creator_camera_rig';
    truckRoot.add(creatorRigGroup);

    [-0.58, 0.58].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.032, 0.04), blackTrimMat);
      rail.position.set(-0.02, 1.855, rz);
      creatorRigGroup.add(rail);
    });
    [0.24, -0.26].forEach((rx) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.026, 1.20), darkMetalMat);
      bar.position.set(rx, 1.872, 0);
      creatorRigGroup.add(bar);
    });

    const rigBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.045, 12), darkMetalMat);
    rigBase.position.set(0.24, 1.905, 0);
    const rigRing = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.008, 6, 18), accentCyanMat);
    rigRing.rotation.x = Math.PI / 2;
    rigRing.position.set(0.24, 1.926, 0);
    creatorRigGroup.add(rigBase, rigRing);

    const cameraYawPivot = new THREE.Group();
    cameraYawPivot.position.set(0.24, 1.93, 0);
    creatorRigGroup.add(cameraYawPivot);

    const gimbalStem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.10, 10), blackTrimMat);
    gimbalStem.position.y = 0.05;
    const gimbalArmBase = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.026, 0.24), darkMetalMat);
    gimbalArmBase.position.y = 0.10;
    [-0.11, 0.11].forEach((gz) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.024), darkMetalMat);
      arm.position.set(0, 0.18, gz);
      cameraYawPivot.add(arm);
    });
    cameraYawPivot.add(gimbalStem, gimbalArmBase);

    const cameraPitchPivot = new THREE.Group();
    cameraPitchPivot.position.set(0, 0.21, 0);
    cameraYawPivot.add(cameraPitchPivot);

    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.145, 0.145), cameraBodyMat);
    camBody.castShadow = true;
    cameraPitchPivot.add(camBody);

    const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.032), cameraAccentMat);
    handleBar.position.set(0.01, 0.115, 0);
    const handlePostF = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.045, 0.030), cameraAccentMat);
    handlePostF.position.set(0.075, 0.09, 0);
    const handlePostR = handlePostF.clone();
    handlePostR.position.x = -0.055;
    cameraPitchPivot.add(handleBar, handlePostF, handlePostR);

    const lensBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.13, 16), cameraBodyMat);
    lensBarrel.rotation.z = Math.PI / 2;
    lensBarrel.position.set(0.17, -0.005, 0);
    const focusRing = new THREE.Mesh(new THREE.CylinderGeometry(0.057, 0.057, 0.026, 16), accentOrangeMat);
    focusRing.rotation.z = Math.PI / 2;
    focusRing.position.set(0.175, -0.005, 0);
    const matteBox = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.135, 0.175), blackTrimMat);
    matteBox.position.set(0.245, -0.005, 0);
    const lensGlass = new THREE.Mesh(new THREE.CircleGeometry(0.048, 16), lensGlassMat);
    lensGlass.rotation.y = Math.PI / 2;
    lensGlass.position.set(0.279, -0.005, 0);
    cameraPitchPivot.add(lensBarrel, focusRing, matteBox, lensGlass);

    const cameraLensAnchor = new THREE.Object3D();
    cameraLensAnchor.name = 'creator_camera_lens_anchor';
    cameraLensAnchor.position.set(0.29, -0.005, 0);
    cameraPitchPivot.add(cameraLensAnchor);

    const micBody = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 10), rubberMat);
    micBody.rotation.z = Math.PI / 2;
    micBody.position.set(0.07, 0.155, 0);
    const micMount = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.032, 8), darkMetalMat);
    micMount.position.set(0.04, 0.135, 0);
    cameraPitchPivot.add(micBody, micMount);

    const monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.088, 0.132), blackTrimMat);
    monitorFrame.position.set(-0.04, 0.02, -0.145);
    monitorFrame.rotation.y = -0.35;
    const monitorScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.074), camScreenMat);
    monitorScreen.rotation.y = -Math.PI / 2;
    monitorScreen.position.set(-0.01, 0, 0);
    monitorFrame.add(monitorScreen);
    cameraPitchPivot.add(monitorFrame);

    const recLed = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), recLedMat);
    recLed.position.set(0.122, 0.058, 0.052);
    cameraPitchPivot.add(recLed);

    // =========================================================================
    // LIGHTWEIGHT CHASSIS & BRIGHT ALLOY WHEELS
    // =========================================================================
    const underFrame = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 1.18), chassisMat);
    underFrame.position.set(0.04, 0.46, 0);
    const rearAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 1.56, 10), chassisMat);
    rearAxle.rotation.x = Math.PI / 2;
    rearAxle.position.set(REAR_AXLE_X, WHEEL_Y, 0);
    const spareWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.21, 14), rubberMat);
    spareWheel.position.set(-1.98, 0.39, 0);
    truckRoot.add(underFrame, rearAxle, spareWheel);

    const tireProfile = [];
    const halfW = 0.132;
    const rimR = 0.232;
    [
      [rimR, -halfW * 0.85],
      [rimR + 0.08, -halfW * 1.02],
      [WHEEL_R - 0.015, -halfW * 0.90],
      [WHEEL_R, -halfW * 0.45],
      [WHEEL_R, halfW * 0.45],
      [WHEEL_R - 0.015, halfW * 0.90],
      [rimR + 0.08, halfW * 1.02],
      [rimR, halfW * 0.85]
    ].forEach(([r, y]) => tireProfile.push(new THREE.Vector2(r, y)));
    const tireGeo = new THREE.LatheGeometry(tireProfile, 26);
    tireGeo.rotateX(Math.PI / 2);

    const rimBarrelGeo = new THREE.CylinderGeometry(rimR + 0.003, rimR + 0.003, halfW * 1.62, 20);
    rimBarrelGeo.rotateX(Math.PI / 2);
    const rimLipGeo = new THREE.TorusGeometry(rimR - 0.006, 0.012, 6, 20);
    const rimAccentGeo = new THREE.TorusGeometry(rimR - 0.022, 0.006, 6, 20);
    const spokeGeo = new THREE.BoxGeometry(0.042, 0.18, 0.026);
    const hubGeo = new THREE.CylinderGeometry(0.048, 0.054, 0.036, 12);
    hubGeo.rotateX(Math.PI / 2);

    function createCreatorWheel() {
      const wg = new THREE.Group();

      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      tire.receiveShadow = true;
      wg.add(tire);

      const rimBarrel = new THREE.Mesh(rimBarrelGeo, blackTrimMat);
      const rimLip = new THREE.Mesh(rimLipGeo, alloyRimMat);
      rimLip.position.z = halfW * 0.80;
      const rimAccent = new THREE.Mesh(rimAccentGeo, accentCyanMat);
      rimAccent.position.z = halfW * 0.82;
      wg.add(rimBarrel, rimLip, rimAccent);

      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spoke = new THREE.Mesh(spokeGeo, alloyRimMat);
        spoke.position.set(Math.cos(a) * 0.132, Math.sin(a) * 0.132, halfW * 0.72);
        spoke.rotation.z = a - Math.PI / 2;
        wg.add(spoke);
      }

      const hub = new THREE.Mesh(hubGeo, accentOrangeMat);
      hub.position.z = halfW * 0.74;
      wg.add(hub);

      return wg;
    }

    const wheelGroups = [];
    [
      { x: FRONT_AXLE_X, z: TRACK_Z, rotY: 0, front: true },
      { x: FRONT_AXLE_X, z: -TRACK_Z, rotY: Math.PI, front: true },
      { x: REAR_AXLE_X, z: TRACK_Z, rotY: 0, front: false },
      { x: REAR_AXLE_X, z: -TRACK_Z, rotY: Math.PI, front: false }
    ].forEach((wc) => {
      const pv = new THREE.Group();
      pv.position.set(wc.x, WHEEL_Y, wc.z);
      const w = createCreatorWheel();
      w.rotation.y = wc.rotY;
      pv.add(w);
      pv.userData.suspension = {
        localX: wc.x,
        localZ: wc.z,
        restY: WHEEL_Y,
        restSteeringY: pv.rotation.y,
        radius: WHEEL_R,
        front: wc.front,
        left: wc.z < 0,
        spinGroup: w,
        spinAxis: 'z'
      };
      truckRoot.add(pv);
      wheelGroups.push(pv);
    });

    // Tailgate open indicator icon (bright cyan/navy palette)
    const tailgateIconCanvas = document.createElement('canvas');
    tailgateIconCanvas.width = 128;
    tailgateIconCanvas.height = 128;
    const tCtx = tailgateIconCanvas.getContext('2d');
    tCtx.fillStyle = 'rgba(11, 24, 52, 0.88)';
    tCtx.beginPath();
    tCtx.arc(64, 64, 55, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.strokeStyle = '#00e5ff';
    tCtx.lineWidth = 7;
    tCtx.beginPath();
    tCtx.arc(64, 64, 51, 0, Math.PI * 2);
    tCtx.stroke();
    tCtx.lineWidth = 9;
    tCtx.lineCap = 'round';
    tCtx.lineJoin = 'round';
    tCtx.beginPath();
    tCtx.moveTo(64, 31);
    tCtx.lineTo(64, 78);
    tCtx.moveTo(43, 62);
    tCtx.lineTo(64, 82);
    tCtx.lineTo(85, 62);
    tCtx.stroke();
    const tailgateIcon = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.18),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(tailgateIconCanvas), transparent: true, depthWrite: false })
    );
    tailgateIcon.rotation.y = -Math.PI / 2;
    tailgateIcon.position.set(-0.08, 0.36, 0.61);
    tailgateIcon.renderOrder = 2;
    tailgateIcon.userData.isPickupTailgateIcon = true;
    tailgatePivot.add(tailgateIcon);

    function updateCable(mesh, p1, p2) {
      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      mesh.position.copy(mid);
      mesh.scale.set(1, p1.distanceTo(p2), 1);
      mesh.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3().subVectors(p2, p1).normalize()
      );
    }

    let tailgateOpen = false;
    function setTailgateOpen(open) {
      tailgateOpen = open;
      const angle = open ? Math.PI / 2 : 0;
      tailgatePivot.rotation.z = angle;
      const px = -2.432, py = 0.80, arm = 0.34;
      const cableX = px - Math.sin(angle) * arm;
      const cableY = py + Math.cos(angle) * arm;
      updateCable(leftCable, new THREE.Vector3(-2.38, 1.18, 0.745), new THREE.Vector3(cableX, cableY, 0.745));
      updateCable(rightCable, new THREE.Vector3(-2.38, 1.18, -0.745), new THREE.Vector3(cableX, cableY, -0.745));
      tailgateIcon.visible = !open;
    }

    function setCameraAim(yawRad, pitchRad) {
      if (typeof yawRad === 'number') cameraYawPivot.rotation.y = yawRad;
      if (typeof pitchRad === 'number') {
        cameraPitchPivot.rotation.z = Math.max(-0.55, Math.min(0.55, pitchRad));
      }
    }

    function setSteeringWheelAngle(angleRad) {
      if (typeof angleRad === 'number') steeringWheelGroup.rotation.x = angleRad;
    }

    function updateCreatorLights(timeSec) {
      const t = typeof timeSec === 'number' ? timeSec : 0;
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.5);
      recLedMat.emissiveIntensity = 0.5 + 1.8 * pulse;
    }

    const model = {
      group: truckRoot,
      wheelGroups,
      suspensionAxes: { pitch: 'z', roll: 'x' },
      driveHeadingOffset: -Math.PI / 2,
      materials: {
        darkMetalMat,
        rubberMat,
        camoMat,
        alloyRimMat,
        glassMat
      },
      tailgatePivot,
      steeringWheelGroup,
      cameraRig: creatorRigGroup,
      cameraYawPivot,
      cameraPitchPivot,
      cameraLensAnchor,
      setCameraAim,
      setSteeringWheelAngle,
      updateCreatorLights,
      toggleTailgate() { setTailgateOpen(!tailgateOpen); },
      setTailgateOpen
    };

    truckRoot.userData.tailgatePivot = tailgatePivot;
    truckRoot.userData.toggleTailgate = model.toggleTailgate;
    truckRoot.userData.steeringWheelGroup = steeringWheelGroup;
    truckRoot.userData.setSteeringWheelAngle = setSteeringWheelAngle;
    truckRoot.userData.cameraRig = creatorRigGroup;
    truckRoot.userData.cameraLensAnchor = cameraLensAnchor;
    truckRoot.userData.setCameraAim = setCameraAim;
    truckRoot.userData.updateCreatorLights = updateCreatorLights;
    setTailgateOpen(false);

    model.attachMachineGun = function (machineGun) {
      if (model.turret) return model;
      machineGun.turretBase.position.set(-1.45, 0.87, 0);
      machineGun.turretBase.rotation.y = -Math.PI / 2;
      const turret = {
        base: machineGun.turretBase,
        yaw: machineGun.turretYaw,
        pitch: machineGun.turretPitch,
        muzzle: machineGun.muzzleFlashMeshes[0],
        setAim(yawRad, pitchRad) {
          if (typeof yawRad === 'number') turret.yaw.rotation.y = yawRad;
          if (typeof pitchRad === 'number') {
            turret.pitch.rotation.x = Math.max(-0.26, Math.min(1.14, pitchRad));
          }
        }
      };
      truckRoot.userData.turret = turret;
      model.turret = turret;

      const localMinX = -2.82, localMaxX = 2.76;
      const localMinZ = -1.08, localMaxZ = 1.08;
      const localMinY = 0.12, localMaxY = 2.9;
      const localPoint = new THREE.Vector3();
      const localClosest = new THREE.Vector3();
      const localNormal = new THREE.Vector3();
      const worldQuaternion = new THREE.Quaternion();
      const resolveCollision = (position, radius) => {
        truckRoot.updateMatrixWorld(true);
        localPoint.copy(position);
        truckRoot.worldToLocal(localPoint);
        if (localPoint.y < localMinY - radius || localPoint.y > localMaxY + radius) {
          return { hit: false, normal: new THREE.Vector3() };
        }
        localClosest.set(
          THREE.MathUtils.clamp(localPoint.x, localMinX, localMaxX),
          localPoint.y,
          THREE.MathUtils.clamp(localPoint.z, localMinZ, localMaxZ)
        );
        localNormal.subVectors(localPoint, localClosest);
        let distance = localNormal.length();
        if (distance >= radius) return { hit: false, normal: new THREE.Vector3() };
        if (distance < 1e-6) {
          const toMinX = localPoint.x - localMinX;
          const toMaxX = localMaxX - localPoint.x;
          const toMinZ = localPoint.z - localMinZ;
          const toMaxZ = localMaxZ - localPoint.z;
          const nearest = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);
          if (nearest === toMinX) localNormal.set(-1, 0, 0);
          else if (nearest === toMaxX) localNormal.set(1, 0, 0);
          else if (nearest === toMinZ) localNormal.set(0, 0, -1);
          else localNormal.set(0, 0, 1);
          distance = -nearest;
        } else {
          localNormal.normalize();
        }
        localPoint.addScaledVector(localNormal, radius - distance + 0.001);
        truckRoot.localToWorld(localPoint);
        position.copy(localPoint);
        truckRoot.getWorldQuaternion(worldQuaternion);
        const worldNormal = localNormal.clone().applyQuaternion(worldQuaternion).normalize();
        return { hit: true, normal: worldNormal };
      };

      truckRoot.userData.resolveCollision = resolveCollision;
      model.resolveCollision = resolveCollision;
      return model;
    };

    return model;
  };

  PVO.createPickupContentCreator = PVO.createPickupModelCreator;
  if (!PVO.createPickupModel1) PVO.createPickupModel1 = PVO.createPickupModelCreator;
})(window.PVO);
