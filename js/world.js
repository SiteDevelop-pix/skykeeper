window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  PVO.getTerrainHeight = function (x, z) {
    const dist = Math.hypot(x, z);
    const hill =
      Math.sin(x * 0.0065) * Math.cos(z * 0.0065) * 14 +
      Math.sin(x * 0.017 + 1.4) * Math.sin(z * 0.015 - 0.8) * 5.5 +
      Math.cos((x + z) * 0.0035) * 11;
    const ridge = Math.exp(-(dist * dist) / (110 * 110)) * 8.5;
    const flatten = THREE.MathUtils.smoothstep(dist, 9, 34);
    return ridge + hill * flatten;
  };

  // ==================== ПРОЦЕДУРНЫЕ ТЕКСТУРЫ ОКРУЖЕНИЯ ====================
  function makeWorldTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    return tex;
  }

  function createWorldTextures() {
    // 1. Кора дерева (диффуз + рельеф)
    const barkDiff = makeWorldTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#3b2b1e';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const x = Math.random() * w;
        const bw = 2 + Math.random() * 6;
        ctx.fillStyle = Math.random() > 0.5 ? '#261b12' : '#4f3a29';
        ctx.fillRect(x, 0, bw, h);
      }
      for (let i = 0; i < 1800; i++) {
        const g = Math.random() > 0.5 ? 255 : 0;
        ctx.fillStyle = `rgba(${g},${g},${g},0.05)`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 6);
      }
    }, 1, 2);

    const barkBump = makeWorldTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const x = Math.random() * w;
        const bw = 2 + Math.random() * 6;
        ctx.fillStyle = Math.random() > 0.5 ? '#353535' : '#c8c8c8';
        ctx.fillRect(x, 0, bw, h);
      }
    }, 1, 2);

    // 2. Текстура хвои / листвы для крон и кустов
    const foliageDiff = makeWorldTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#364d26';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 650; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = 3 + Math.random() * 8;
        const shades = ['#24381c', '#3c5729', '#4f6b32', '#2d4420', '#607838'];
        ctx.fillStyle = shades[Math.floor(Math.random() * shades.length)];
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.55, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 2, 2);

    const foliageBump = makeWorldTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#606060';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 650; i++) {
        const g = 70 + Math.floor(Math.random() * 140);
        ctx.fillStyle = `rgb(${g},${g},${g})`;
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 3 + Math.random() * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 2, 2);

    // 3. Текстура камня / валунов со мхом
    const rockDiff = makeWorldTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#5e5d58';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 400; i++) {
        const v = 65 + Math.floor(Math.random() * 55);
        ctx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.45)`;
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 4 + Math.random() * 18, 0, Math.PI * 2);
        ctx.fill();
      }
      // Пятна мха
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = 'rgba(72, 92, 48, 0.35)';
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 6 + Math.random() * 14, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 1, 1);

    // 4. Мешковина для мешков с песком
    const burlapDiff = makeWorldTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#8b7b5b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(55, 45, 30, 0.25)';
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += 5) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let x = 0; x < w; x += 5) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let i = 0; i < 800; i++) {
        const v = 90 + Math.floor(Math.random() * 60);
        ctx.fillStyle = `rgba(${v},${v - 10},${v - 25},0.18)`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
      }
    }, 1, 1);

    return { barkDiff, barkBump, foliageDiff, foliageBump, rockDiff, burlapDiff };
  }

  PVO.initWorld = function () {
    const canvas = document.getElementById('game-canvas');
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !PVO.isTouchDevice,
      powerPreference: 'high-performance'
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PVO.isTouchDevice ? 1.25 : 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xc48f68, 0.00095);

    const textures = PVO.buildProceduralTextures();
    const wTex = createWorldTextures();
    PVO.textures = textures;
    PVO.worldTextures = wTex;
    PVO.canvas = canvas;
    PVO.renderer = renderer;
    PVO.scene = scene;

    // ==================== 1. УЛУЧШЕННОЕ АТМОСФЕРНОЕ НЕБО (GLSL) ====================
    const sunDir = new THREE.Vector3(-280, 118, -240).normalize();
    const skyUniforms = {
      uSunDir: { value: sunDir },
      uTime: { value: 0 }
    };
    PVO.skyUniforms = skyUniforms;

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform float uTime;
        varying vec3 vDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 5; i++) {
            v += a * noise(p);
            p = rot * p * 2.03;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 d = normalize(vDir);
          vec3 sunD = normalize(uSunDir);
          float h = clamp(d.y, 0.0, 1.0);

          // Градиент неба на закате (золотой час)
          vec3 zenithCol  = vec3(0.07, 0.17, 0.36);
          vec3 midSkyCol  = vec3(0.28, 0.45, 0.64);
          vec3 horizonCol = vec3(0.92, 0.59, 0.37);
          vec3 groundCol  = vec3(0.28, 0.25, 0.21);

          vec3 col = mix(horizonCol, midSkyCol, smoothstep(0.0, 0.26, h));
          col = mix(col, zenithCol, smoothstep(0.20, 0.82, h));

          // Тёплое свечение горизонта со стороны солнца
          float sunAzimuth = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(sunD.x, 0.0, sunD.z))), 0.0);
          col += vec3(0.35, 0.15, 0.04) * pow(sunAzimuth, 3.0) * (1.0 - smoothstep(0.0, 0.32, h));

          if (d.y < 0.0) {
            col = mix(horizonCol * 0.82, groundCol, smoothstep(0.0, -0.22, d.y));
          }

          // Солнце и рассеяние Ми
          float sunDot = max(dot(d, sunD), 0.0);
          float sunHalo = pow(sunDot, 6.0) * 0.32 + pow(sunDot, 36.0) * 0.48 + pow(sunDot, 220.0) * 0.65;
          float sunDisc = smoothstep(0.9986, 0.9994, sunDot);
          col += vec3(1.0, 0.66, 0.34) * sunHalo;
          col += vec3(1.0, 0.96, 0.84) * sunDisc * 1.6;

          // Двухслойные облака: высокие перистые + объёмные кучевые с закатной подсветкой
          if (d.y > 0.015) {
            vec2 baseUV = d.xz / (d.y + 0.20);

            // Слой 1: Высокие перистые облака
            vec2 cirrusUV = baseUV * 0.65 + vec2(uTime * 0.004, -uTime * 0.002);
            float cirrus = fbm(cirrusUV * vec2(1.8, 0.7));
            float cirrusMask = smoothstep(0.56, 0.82, cirrus) * smoothstep(0.04, 0.22, d.y);
            vec3 cirrusCol = mix(vec3(0.92, 0.84, 0.78), vec3(1.0, 0.78, 0.55), pow(sunDot, 2.0));
            col = mix(col, cirrusCol, cirrusMask * 0.34);

            // Слой 2: Основные кучевые облака с тенью и золотым краем
            vec2 cloudUV = baseUV * 1.18 + vec2(uTime * 0.009, uTime * 0.003);
            float c = fbm(cloudUV);
            float cLitSample = fbm(cloudUV + sunD.xz * 0.08);
            float cloudMask = smoothstep(0.47, 0.76, c) * smoothstep(0.015, 0.16, d.y);
            float edgeLight = clamp((c - cLitSample) * 2.4 + 0.5, 0.0, 1.0);
            vec3 cloudLit = mix(vec3(0.92, 0.85, 0.80), vec3(1.0, 0.74, 0.46), pow(sunDot, 2.5));
            vec3 cloudShadow = vec3(0.36, 0.36, 0.42);
            vec3 cloudCol = mix(cloudShadow, cloudLit, smoothstep(0.25, 0.88, edgeLight));
            col = mix(col, cloudCol, cloudMask * 0.72);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 24), skyMat);
    scene.add(skyDome);

    // ==================== 2. ОСВЕЩЕНИЕ ====================
    const hemiLight = new THREE.HemisphereLight(0xffd2a6, 0x3b4a33, 0.78);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffb56b, 2.35);
    sunLight.position.copy(sunDir).multiplyScalar(380);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 750;
    const dShadow = 58;
    sunLight.shadow.camera.left = -dShadow;
    sunLight.shadow.camera.right = dShadow;
    sunLight.shadow.camera.top = dShadow;
    sunLight.shadow.camera.bottom = -dShadow;
    sunLight.shadow.bias = -0.00045;
    scene.add(sunLight);

    // Мягкий холодный контровой свет с противоположной от солнца стороны (подчёркивает объём пикапа)
    const rimLight = new THREE.DirectionalLight(0x7ca2cc, 0.38);
    rimLight.position.set(220, 90, 200);
    scene.add(rimLight);

    PVO.applyGraphicsSettings = function () {
      const presets = {
        low: { pixelRatio: 1, shadows: false, shadowMapSize: 512 },
        medium: { pixelRatio: 1.25, shadows: true, shadowMapSize: 1024 },
        high: { pixelRatio: 2, shadows: true, shadowMapSize: 2048 }
      };
      const preset = presets[PVO.profile.settings.quality] || presets.high;
      const pixelRatioCap = PVO.isTouchDevice ? 1.25 : preset.pixelRatio;
      const shadowMapSize = PVO.isTouchDevice ? Math.min(preset.shadowMapSize, 1024) : preset.shadowMapSize;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio, pixelRatioCap));
      renderer.shadowMap.enabled = preset.shadows;
      if (sunLight.shadow.mapSize.x !== shadowMapSize) {
        if (sunLight.shadow.map) {
          sunLight.shadow.map.dispose();
          sunLight.shadow.map = null;
        }
        sunLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
      }
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    PVO.applyGraphicsSettings();

    // ==================== 3. РЕЛЬЕФ С ВЕРШИННОЙ ОКРАСКОЙ (ДОРОГА, ПОЛЯНА, ХОЛМЫ) ====================
    const terrainGeo = new THREE.PlaneGeometry(1800, 1800, 180, 180);
    terrainGeo.rotateX(-Math.PI / 2);
    const tPos = terrainGeo.attributes.position;
    const tColors = new Float32Array(tPos.count * 3);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < tPos.count; i++) {
      const x = tPos.getX(i);
      const z = tPos.getZ(i);
      const y = PVO.getTerrainHeight(x, z);
      tPos.setY(i, y);

      const dist = Math.hypot(x, z);
      // Грунтовая площадка под пикапом + грунтовая колея, уходящая назад-вправо
      const padFactor = 1.0 - THREE.MathUtils.smoothstep(dist, 5.5, 13.5);
      const roadCurveX = Math.sin(z * 0.018) * 10.0;
      const roadDist = Math.abs(x - roadCurveX);
      const roadFactor = z > 3 ? (1.0 - THREE.MathUtils.smoothstep(roadDist, 2.2, 5.2)) * (1.0 - THREE.MathUtils.smoothstep(dist, 220, 320)) : 0;
      const dirtMix = Math.min(1.0, Math.max(padFactor * 0.92, roadFactor * 0.82));

      // Базовый цвет травы меняется с высотой (низины темнее/сочнее, вершины суше)
      const elev = THREE.MathUtils.clamp((y + 10) / 30, 0, 1);
      const grassR = THREE.MathUtils.lerp(0.76, 0.96, elev);
      const grassG = THREE.MathUtils.lerp(0.84, 0.92, elev);
      const grassB = THREE.MathUtils.lerp(0.68, 0.72, elev);

      // Цвет утоптанного грунта / гравия
      const dirtR = 0.82;
      const dirtG = 0.70;
      const dirtB = 0.56;

      tmpCol.setRGB(
        THREE.MathUtils.lerp(grassR, dirtR, dirtMix),
        THREE.MathUtils.lerp(grassG, dirtG, dirtMix),
        THREE.MathUtils.lerp(grassB, dirtB, dirtMix)
      );
      tColors[i * 3] = tmpCol.r;
      tColors[i * 3 + 1] = tmpCol.g;
      tColors[i * 3 + 2] = tmpCol.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      map: textures.terrainDiff,
      normalMap: textures.terrainNormal,
      normalScale: new THREE.Vector2(1.45, 1.45),
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    scene.add(terrain);

    PVO.windUniform = { value: 0 };

    // ==================== 4. НАПОЛНЕНИЕ МИРА ====================
    createFiringPosition(scene, wTex, textures);
    createGrassAndBushes(scene, wTex);
    createRocks(scene, wTex);
    createForest(scene, wTex);
  };

  // ==================== УКРЕПЛЁННАЯ ПОЗИЦИЯ МВГ (МЕШКИ С ПЕСКОМ, ЯЩИКИ, МАЧТА) ====================
  function createFiringPosition(scene, wTex, textures) {
    const bagMat = new THREE.MeshStandardMaterial({
      map: wTex.burlapDiff,
      bumpMap: wTex.burlapDiff,
      bumpScale: 0.02,
      roughness: 0.94,
      metalness: 0.02
    });

    // Полукруглый бруствер из мешков с песком на безопасной дистанции (r = 8.4 м, не мешает пикапу и обзору)
    const bagGeo = new THREE.BoxGeometry(0.72, 0.24, 0.38);
    const bags = [];
    const arcs = [
      { start: -Math.PI * 0.72, end: -Math.PI * 0.28, r: 8.4 },
      { start:  Math.PI * 0.28, end:  Math.PI * 0.72, r: 8.6 }
    ];
    arcs.forEach((arc) => {
      for (let row = 0; row < 3; row++) {
        const steps = 12 - row;
        for (let i = 0; i < steps; i++) {
          const t = steps > 1 ? i / (steps - 1) : 0.5;
          const ang = THREE.MathUtils.lerp(arc.start, arc.end, t) + (row % 2) * 0.022;
          const x = Math.cos(ang) * arc.r;
          const z = Math.sin(ang) * arc.r;
          const y = PVO.getTerrainHeight(x, z) + 0.11 + row * 0.21;
          bags.push({ x, y, z, ry: -ang + Math.PI / 2 + (Math.random() - 0.5) * 0.08 });
        }
      }
    });

    const bagInst = new THREE.InstancedMesh(bagGeo, bagMat, bags.length);
    bagInst.castShadow = true;
    bagInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    bags.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.ry, (Math.random() - 0.5) * 0.04);
      dummy.scale.set(0.95 + Math.random() * 0.12, 0.92 + Math.random() * 0.16, 0.95 + Math.random() * 0.12);
      dummy.updateMatrix();
      bagInst.setMatrixAt(i, dummy.matrix);
    });
    bagInst.instanceMatrix.needsUpdate = true;
    scene.add(bagInst);

    // Боеприпасные ящики и бочка с топливом у правого бруствера
    const crateMat = new THREE.MeshStandardMaterial({
      map: textures.crateDiff,
      roughness: 0.85,
      metalness: 0.08
    });
    const cratePositions = [
      { x: 6.4, z: -2.2, w: 0.95, h: 0.48, d: 0.55, ry: 0.32 },
      { x: 6.5, z: -2.15, w: 0.88, h: 0.44, d: 0.50, ry: 0.18, yOff: 0.46 },
      { x: 6.9, z: -1.35, w: 0.78, h: 0.42, d: 0.46, ry: -0.45 }
    ];
    cratePositions.forEach((c) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), crateMat);
      const y = PVO.getTerrainHeight(c.x, c.z) + c.h * 0.5 + (c.yOff || 0);
      m.position.set(c.x, y, c.z);
      m.rotation.y = c.ry;
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
    });

    // Пара металлических бочек (200 л)
    const drumMat = new THREE.MeshStandardMaterial({ color: 0x35452e, roughness: 0.55, metalness: 0.45 });
    const drumGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.88, 16);
    [[5.9, -3.1], [6.55, -3.25]].forEach(([dx, dz]) => {
      const drum = new THREE.Mesh(drumGeo, drumMat);
      drum.position.set(dx, PVO.getTerrainHeight(dx, dz) + 0.44, dz);
      drum.castShadow = true;
      drum.receiveShadow = true;
      scene.add(drum);
    });

    // Деревянные столбики ограждения вдоль грунтовой дороги
    const postGeo = new THREE.CylinderGeometry(0.06, 0.075, 1.15, 7);
    const postMat = new THREE.MeshStandardMaterial({ map: wTex.barkDiff, roughness: 0.95 });
    const postPositions = [];
    for (let z = 12; z <= 92; z += 10) {
      const cx = Math.sin(z * 0.018) * 10.0;
      postPositions.push([cx - 4.6, z], [cx + 4.6, z]);
    }
    const postInst = new THREE.InstancedMesh(postGeo, postMat, postPositions.length);
    postInst.castShadow = true;
    postInst.receiveShadow = true;
    postPositions.forEach(([px, pz], i) => {
      dummy.position.set(px, PVO.getTerrainHeight(px, pz) + 0.52, pz);
      dummy.rotation.set((Math.random() - 0.5) * 0.12, Math.random() * Math.PI, (Math.random() - 0.5) * 0.12);
      dummy.scale.set(1, 0.9 + Math.random() * 0.2, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);
    });
    postInst.instanceMatrix.needsUpdate = true;
    scene.add(postInst);

    // Дальняя радиомачта / вышка связи на холме (для ощущения масштаба)
    const towerX = 165, towerZ = -195;
    const towerY = PVO.getTerrainHeight(towerX, towerZ);
    const towerGroup = new THREE.Group();
    towerGroup.position.set(towerX, towerY, towerZ);
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x5c6064, roughness: 0.6, metalness: 0.7 });
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.85, 34, 4), towerMat);
    mast.position.y = 17;
    towerGroup.add(mast);
    // Красный сигнальный огонь на вершине вышки
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2a1a })
    );
    beacon.position.y = 34.4;
    towerGroup.add(beacon);
    scene.add(towerGroup);
  }

  // ==================== ТРАВА (3-ПЛОСКОСТНАЯ) И КУСТЫ С ТЕКСТУРОЙ ====================
  function createGrassAndBushes(scene, wTex) {
    // 3 пересекающиеся плоскости под 60° — трава выглядит объёмно с любого ракурса
    const basePlane = new THREE.PlaneGeometry(1.18, 0.88, 1, 2);
    basePlane.translate(0, 0.44, 0);
    const planes = [0, Math.PI / 3, (2 * Math.PI) / 3].map((ang) => {
      const g = basePlane.clone();
      g.rotateY(ang);
      return g;
    });

    const vPerPlane = planes[0].attributes.position.count;
    const iPerPlane = planes[0].index.array.length;
    const posArr = new Float32Array(vPerPlane * 3 * 3);
    const normArr = new Float32Array(vPerPlane * 3 * 3);
    const uvArr = new Float32Array(vPerPlane * 2 * 3);
    const idxArr = new Uint16Array(iPerPlane * 3);

    planes.forEach((g, pIdx) => {
      posArr.set(g.attributes.position.array, pIdx * vPerPlane * 3);
      normArr.set(g.attributes.normal.array, pIdx * vPerPlane * 3);
      uvArr.set(g.attributes.uv.array, pIdx * vPerPlane * 2);
      const srcIdx = g.index.array;
      const vOff = pIdx * vPerPlane;
      for (let i = 0; i < iPerPlane; i++) {
        idxArr[pIdx * iPerPlane + i] = srcIdx[i] + vOff;
      }
    });

    const mergedGrassGeo = new THREE.BufferGeometry();
    mergedGrassGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    mergedGrassGeo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    mergedGrassGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    mergedGrassGeo.setIndex(new THREE.BufferAttribute(idxArr, 1));

    const grassTex = PVO.createCanvasTex(128, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < 20; i++) {
        const bx = 10 + (i / 19) * (w - 20) + (Math.random() - 0.5) * 8;
        const bh = 52 + Math.random() * 72;
        const lean = (Math.random() - 0.5) * 30;
        const grad = ctx.createLinearGradient(bx, h, bx + lean, h - bh);
        grad.addColorStop(0, '#27381a');
        grad.addColorStop(0.55, '#566f30');
        grad.addColorStop(1, '#b5b864');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 3.5 + Math.random() * 3;
        ctx.beginPath();
        ctx.moveTo(bx, h);
        ctx.quadraticCurveTo(bx + lean * 0.45, h - bh * 0.55, bx + lean, h - bh);
        ctx.stroke();
      }
    }, 1, 1, true).tex;

    const grassMat = new THREE.MeshLambertMaterial({ map: grassTex, alphaTest: 0.30, side: THREE.DoubleSide });
    grassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = PVO.windUniform;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float sway = sin(uTime * 2.1 + instanceMatrix[3][0] * 0.18 + instanceMatrix[3][2] * 0.14) * 0.19;
         transformed.x += sway * position.y * position.y;
         transformed.z += sway * 0.5 * position.y * position.y;`
      );
    };

    const count = 4800;
    const grassMesh = new THREE.InstancedMesh(mergedGrassGeo, grassMat, count);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    let placed = 0;
    for (let i = 0; i < count * 2.5 && placed < count; i++) {
      const r = 7.2 + Math.pow(Math.random(), 0.72) * 175;
      const a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      // Не сажаем высокую траву прямо на грунтовой дороге
      if (z > 4 && Math.abs(x - Math.sin(z * 0.018) * 10.0) < 3.4) continue;
      const y = PVO.getTerrainHeight(x, z);
      dummy.position.set(x, y - 0.06, z);
      dummy.rotation.set(0, Math.random() * Math.PI, 0);
      const s = 0.65 + Math.random() * 1.15;
      dummy.scale.set(s, s * (0.78 + Math.random() * 0.52), s);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(placed, dummy.matrix);
      col.setHSL(0.21 + (Math.random() - 0.5) * 0.07, 0.36, 0.34 + Math.random() * 0.18);
      grassMesh.setColorAt(placed, col);
      placed++;
    }
    grassMesh.count = placed;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    scene.add(grassMesh);

    // Кусты с текстурой листвы и рельефом
    const bushGeo = new THREE.DodecahedronGeometry(1.15, 1);
    const bushMat = new THREE.MeshStandardMaterial({
      map: wTex.foliageDiff,
      bumpMap: wTex.foliageBump,
      bumpScale: 0.08,
      roughness: 0.90
    });
    const bushCount = 280;
    const bushMesh = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    bushMesh.castShadow = true;
    bushMesh.receiveShadow = true;
    let bPlaced = 0;
    for (let i = 0; i < bushCount * 2 && bPlaced < bushCount; i++) {
      const r = 14 + Math.random() * 250;
      const a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (z > 4 && Math.abs(x - Math.sin(z * 0.018) * 10.0) < 5.0) continue;
      const y = PVO.getTerrainHeight(x, z);
      dummy.position.set(x, y + 0.42, z);
      dummy.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
      const sx = 0.8 + Math.random() * 1.5;
      const sy = 0.55 + Math.random() * 0.75;
      dummy.scale.set(sx, sy, sx * (0.8 + Math.random() * 0.4));
      dummy.updateMatrix();
      bushMesh.setMatrixAt(bPlaced, dummy.matrix);
      col.setHSL(0.24 + (Math.random() - 0.5) * 0.06, 0.32, 0.42 + Math.random() * 0.18);
      bushMesh.setColorAt(bPlaced, col);
      bPlaced++;
    }
    bushMesh.count = bPlaced;
    bushMesh.instanceMatrix.needsUpdate = true;
    if (bushMesh.instanceColor) bushMesh.instanceColor.needsUpdate = true;
    scene.add(bushMesh);
  }

  // ==================== КАМНИ И ВАЛУНЫ НА СКЛОНАХ ====================
  function createRocks(scene, wTex) {
    const rockGeo = new THREE.DodecahedronGeometry(0.9, 1);
    const rPos = rockGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i), vy = rPos.getY(i), vz = rPos.getZ(i);
      const n = 0.82 + 0.32 * Math.sin(vx * 3.7 + vy * 2.3) * Math.cos(vz * 4.1);
      rPos.setXYZ(i, vx * n, vy * n * 0.72, vz * n);
    }
    rockGeo.computeVertexNormals();

    const rockMat = new THREE.MeshStandardMaterial({
      map: wTex.rockDiff,
      bumpMap: wTex.rockDiff,
      bumpScale: 0.05,
      roughness: 0.92,
      metalness: 0.05
    });

    const rockCount = 140;
    const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rockMesh.castShadow = true;
    rockMesh.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    let placed = 0;
    for (let i = 0; i < rockCount * 2 && placed < rockCount; i++) {
      const r = 13 + Math.pow(Math.random(), 0.8) * 260;
      const a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (z > 4 && Math.abs(x - Math.sin(z * 0.018) * 10.0) < 5.0) continue;
      const y = PVO.getTerrainHeight(x, z);
      const s = 0.55 + Math.random() * 1.9;
      dummy.position.set(x, y + s * 0.22, z);
      dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      dummy.scale.set(s, s * (0.65 + Math.random() * 0.45), s * (0.8 + Math.random() * 0.4));
      dummy.updateMatrix();
      rockMesh.setMatrixAt(placed, dummy.matrix);
      const shade = 0.72 + Math.random() * 0.35;
      col.setRGB(shade, shade * 0.98, shade * 0.94);
      rockMesh.setColorAt(placed, col);
      placed++;
    }
    rockMesh.count = placed;
    rockMesh.instanceMatrix.needsUpdate = true;
    if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
    scene.add(rockMesh);
  }

  // ==================== ЛЕС (СОСНЫ И ДУБЫ С ТЕКСТУРОЙ КОРЫ И ЛИСТВЫ) ====================
  function createForest(scene, wTex) {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    const trunkMat = new THREE.MeshStandardMaterial({
      map: wTex.barkDiff,
      bumpMap: wTex.barkBump,
      bumpScale: 0.06,
      roughness: 0.94
    });

    const pineLeafMat = new THREE.MeshStandardMaterial({
      map: wTex.foliageDiff,
      bumpMap: wTex.foliageBump,
      bumpScale: 0.07,
      color: 0x5c7d52,
      roughness: 0.88
    });

    const oakLeafMat = new THREE.MeshStandardMaterial({
      map: wTex.foliageDiff,
      bumpMap: wTex.foliageBump,
      bumpScale: 0.08,
      color: 0x8da858,
      roughness: 0.86
    });

    // Сосны
    const pineCount = 260;
    const trunkGeo = new THREE.CylinderGeometry(0.26, 0.48, 5.2, 8);
    trunkGeo.translate(0, 2.6, 0);
    const cone1Geo = new THREE.ConeGeometry(3.0, 6.4, 9); cone1Geo.translate(0, 6.0, 0);
    const cone2Geo = new THREE.ConeGeometry(2.25, 5.3, 9); cone2Geo.translate(0, 9.3, 0);
    const cone3Geo = new THREE.ConeGeometry(1.42, 4.1, 9); cone3Geo.translate(0, 12.1, 0);

    const pTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
    const pC1 = new THREE.InstancedMesh(cone1Geo, pineLeafMat, pineCount);
    const pC2 = new THREE.InstancedMesh(cone2Geo, pineLeafMat, pineCount);
    const pC3 = new THREE.InstancedMesh(cone3Geo, pineLeafMat, pineCount);
    [pTrunks, pC1, pC2, pC3].forEach(m => { m.castShadow = true; m.receiveShadow = true; });

    let pPlaced = 0;
    for (let i = 0; i < pineCount * 2 && pPlaced < pineCount; i++) {
      const r = 34 + Math.pow(Math.random(), 0.78) * 530;
      const a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (z > 4 && Math.abs(x - Math.sin(z * 0.018) * 10.0) < 7.5) continue;
      const y = PVO.getTerrainHeight(x, z);
      const s = 0.75 + Math.random() * 1.18;
      dummy.position.set(x, y - 0.35, z);
      dummy.rotation.set((Math.random() - 0.5) * 0.06, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.06);
      dummy.scale.set(s, s * (0.85 + Math.random() * 0.35), s);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(pPlaced, dummy.matrix);
      pC1.setMatrixAt(pPlaced, dummy.matrix);
      pC2.setMatrixAt(pPlaced, dummy.matrix);
      pC3.setMatrixAt(pPlaced, dummy.matrix);

      col.setHSL(0.30 + (Math.random() - 0.5) * 0.05, 0.30, 0.38 + Math.random() * 0.16);
      pC1.setColorAt(pPlaced, col); pC2.setColorAt(pPlaced, col); pC3.setColorAt(pPlaced, col);
      pPlaced++;
    }
    [pTrunks, pC1, pC2, pC3].forEach(m => {
      m.count = pPlaced;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      scene.add(m);
    });

    // Дубы / лиственные деревья
    const oakCount = 210;
    const oakTrunkGeo = new THREE.CylinderGeometry(0.32, 0.56, 5.3, 8);
    oakTrunkGeo.translate(0, 2.65, 0);
    const crownMainGeo = new THREE.IcosahedronGeometry(3.45, 1); crownMainGeo.translate(0, 7.6, 0);
    const crownSideGeo = new THREE.IcosahedronGeometry(2.35, 1); crownSideGeo.translate(1.85, 6.4, 0.9);

    const oTrunks = new THREE.InstancedMesh(oakTrunkGeo, trunkMat, oakCount);
    const oCrown1 = new THREE.InstancedMesh(crownMainGeo, oakLeafMat, oakCount);
    const oCrown2 = new THREE.InstancedMesh(crownSideGeo, oakLeafMat, oakCount);
    [oTrunks, oCrown1, oCrown2].forEach(m => { m.castShadow = true; m.receiveShadow = true; });

    let oPlaced = 0;
    for (let i = 0; i < oakCount * 2 && oPlaced < oakCount; i++) {
      const r = 38 + Math.pow(Math.random(), 0.78) * 510;
      const a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (z > 4 && Math.abs(x - Math.sin(z * 0.018) * 10.0) < 7.5) continue;
      const y = PVO.getTerrainHeight(x, z);
      const s = 0.8 + Math.random() * 1.12;
      dummy.position.set(x, y - 0.35, z);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      dummy.scale.set(s, s * (0.9 + Math.random() * 0.25), s);
      dummy.updateMatrix();
      oTrunks.setMatrixAt(oPlaced, dummy.matrix);
      oCrown1.setMatrixAt(oPlaced, dummy.matrix);
      oCrown2.setMatrixAt(oPlaced, dummy.matrix);

      col.setHSL(0.20 + (Math.random() - 0.5) * 0.09, 0.38, 0.44 + Math.random() * 0.18);
      oCrown1.setColorAt(oPlaced, col);
      oCrown2.setColorAt(oPlaced, col);
      oPlaced++;
    }
    [oTrunks, oCrown1, oCrown2].forEach(m => {
      m.count = oPlaced;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      scene.add(m);
    });
  }
})(window.PVO);