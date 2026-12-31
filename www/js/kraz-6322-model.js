    window.PVO = window.PVO || {};

    (function (PVO) {
      'use strict';

      function seededRand(seed) {
        let v = seed >>> 0;
        return () => {
          v = (v * 1664525 + 1013904223) >>> 0;
          return v / 4294967296;
        };
      }

      function setSrgb(tex) {
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        else if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      // Утилита объединения BufferGeometry (для 3D-протектора шин)
      function mergeGeometries(geos) {
        const nonIndexed = geos.map(g => (g.index ? g.toNonIndexed() : g.clone()));
        let total = 0;
        nonIndexed.forEach(g => { total += g.attributes.position.count; });
        const pos = new Float32Array(total * 3);
        const norm = new Float32Array(total * 3);
        const uv = new Float32Array(total * 2);
        let off = 0;
        nonIndexed.forEach(g => {
          const c = g.attributes.position.count;
          pos.set(g.attributes.position.array, off * 3);
          if (g.attributes.normal) norm.set(g.attributes.normal.array, off * 3);
          if (g.attributes.uv) uv.set(g.attributes.uv.array, off * 2);
          off += c;
          g.dispose();
        });
        const merged = new THREE.BufferGeometry();
        merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
        merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        return merged;
      }

      function mergeIndexedGeometries(geos) {
        const vertexCount = geos.reduce((sum, geometry) =>
          sum + geometry.attributes.position.count, 0);
        const indexCount = geos.reduce((sum, geometry) =>
          sum + (geometry.index ? geometry.index.count : geometry.attributes.position.count), 0);
        const positions = new Float32Array(vertexCount * 3);
        const normals = new Float32Array(vertexCount * 3);
        const uvs = new Float32Array(vertexCount * 2);
        const IndexArray = vertexCount > 65535 ? Uint32Array : Uint16Array;
        const indices = new IndexArray(indexCount);
        let vertexOffset = 0;
        let indexOffset = 0;

        geos.forEach(geometry => {
          const position = geometry.attributes.position;
          const normal = geometry.attributes.normal;
          const uv = geometry.attributes.uv;
          positions.set(position.array, vertexOffset * 3);
          if (normal) normals.set(normal.array, vertexOffset * 3);
          if (uv) uvs.set(uv.array, vertexOffset * 2);

          if (geometry.index) {
            for (let i = 0; i < geometry.index.count; i++) {
              indices[indexOffset + i] = vertexOffset + geometry.index.array[i];
            }
            indexOffset += geometry.index.count;
          } else {
            for (let i = 0; i < position.count; i++) {
              indices[indexOffset + i] = vertexOffset + i;
            }
            indexOffset += position.count;
          }
          vertexOffset += position.count;
        });

        const merged = new THREE.BufferGeometry();
        merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        merged.setIndex(new THREE.BufferAttribute(indices, 1));
        merged.computeBoundingSphere();
        return merged;
      }

      function batchStaticMeshes(parent) {
        const batches = new Map();
        const children = parent.children.slice();
        children.forEach(child => {
          if (child.isMesh) {
            const material = child.material;
            if (child.userData.skipStaticBatch || child.isSkinnedMesh ||
                Array.isArray(material) || !material || material.transparent ||
                material.depthWrite === false || child.morphTargetInfluences) return;

            const key = [
              material.uuid,
              child.castShadow ? 1 : 0,
              child.receiveShadow ? 1 : 0
            ].join(':');
            let batch = batches.get(key);
            if (!batch) {
              batch = {
                material,
                castShadow: child.castShadow,
                receiveShadow: child.receiveShadow,
                geometries: []
              };
              batches.set(key, batch);
            }

            child.updateMatrix();
            const geometry = child.geometry.clone();
            geometry.applyMatrix4(child.matrix);
            batch.geometries.push(geometry);
            parent.remove(child);
          } else if (!child.userData.skipStaticBatch && child.children.length) {
            batchStaticMeshes(child);
          }
        });

        batches.forEach(batch => {
          const geometry = mergeIndexedGeometries(batch.geometries);
          batch.geometries.forEach(source => source.dispose());
          const mesh = new THREE.Mesh(geometry, batch.material);
          mesh.castShadow = batch.castShadow;
          mesh.receiveShadow = batch.receiveShadow;
          mesh.name = 'kraz_static_batch';
          parent.add(mesh);
        });
      }

      // Процедурные PBR-текстуры (в стиле strela10-model.js)
      function createKrazTextures() {
        function makeCanvas(w, h) {
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h || w;
          return { c, ctx: c.getContext('2d') };
        }
        const rand = seededRand(632201);

        // 1. Военная краска 4БО (цвет + bump со швами, заклёпками, потёртостями)
        const { c: oliveC, ctx: oCtx } = makeCanvas(512);
        const { c: bumpC, ctx: bCtx } = makeCanvas(256);
        oCtx.fillStyle = '#4e583b';
        oCtx.fillRect(0, 0, 512, 512);
        bCtx.fillStyle = '#808080';
        bCtx.fillRect(0, 0, 256, 256);

        for (let i = 0; i < 220; i++) {
          const x = rand() * 512, y = rand() * 512, r = 12 + rand() * 48;
          const g = oCtx.createRadialGradient(x, y, 2, x, y, r);
          g.addColorStop(0, rand() > 0.5 ? 'rgba(98,108,72,0.12)' : 'rgba(36,42,26,0.14)');
          g.addColorStop(1, 'rgba(78,88,59,0)');
          oCtx.fillStyle = g;
          oCtx.beginPath(); oCtx.arc(x, y, r, 0, Math.PI * 2); oCtx.fill();
        }
        for (let i = 0; i < 110; i++) {
          oCtx.fillStyle = rand() > 0.45 ? 'rgba(60,54,40,0.12)' : 'rgba(134,130,104,0.08)';
          oCtx.fillRect(rand() * 512, rand() * 512, 1 + rand() * 3, 16 + rand() * 72);
        }
        oCtx.strokeStyle = 'rgba(26,30,20,0.34)';
        oCtx.lineWidth = 2;
        oCtx.strokeRect(3, 3, 506, 506);
        bCtx.strokeStyle = '#444444';
        bCtx.lineWidth = 2;
        bCtx.strokeRect(2, 2, 252, 252);

        for (let i = 24; i < 512; i += 48) {
          [[i, 12], [i, 500], [12, i], [500, i]].forEach(([x, y]) => {
            oCtx.fillStyle = 'rgba(28,32,20,0.5)';
            oCtx.beginPath(); oCtx.arc(x + 1, y + 1, 2.4, 0, Math.PI * 2); oCtx.fill();
            oCtx.fillStyle = 'rgba(106,116,78,0.65)';
            oCtx.beginPath(); oCtx.arc(x, y, 2.1, 0, Math.PI * 2); oCtx.fill();
            bCtx.fillStyle = '#d0d0d0';
            bCtx.beginPath(); bCtx.arc(x * 0.5, y * 0.5, 1.8, 0, Math.PI * 2); bCtx.fill();
          });
        }
        for (let i = 0; i < 150; i++) {
          const x = rand() * 512, y = rand() * 512, len = 6 + rand() * 28;
          oCtx.fillStyle = rand() > 0.8 ? 'rgba(158,164,148,0.22)' : 'rgba(28,32,20,0.16)';
          oCtx.fillRect(x, y, len, 1.1);
          bCtx.fillStyle = '#a8a8a8';
          bCtx.fillRect(x * 0.5, y * 0.5, len * 0.5, 1);
        }
        const oliveMap = setSrgb(new THREE.CanvasTexture(oliveC));
        oliveMap.wrapS = oliveMap.wrapT = THREE.RepeatWrapping;
        oliveMap.repeat.set(2, 2);
        const oliveBump = new THREE.CanvasTexture(bumpC);
        oliveBump.wrapS = oliveBump.wrapT = THREE.RepeatWrapping;
        oliveBump.repeat.set(2, 2);

        // 2. Тёмная ходовая / рама с грязью
        const { c: chC, ctx: chCtx } = makeCanvas(256);
        const cg = chCtx.createLinearGradient(0, 0, 0, 256);
        cg.addColorStop(0, '#2e332c');
        cg.addColorStop(0.6, '#242823');
        cg.addColorStop(1, '#363228');
        chCtx.fillStyle = cg;
        chCtx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 360; i++) {
          chCtx.fillStyle = rand() > 0.5 ? 'rgba(94,88,68,0.15)' : 'rgba(14,16,12,0.24)';
          chCtx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 9, 2 + rand() * 11);
        }
        const chassisMap = setSrgb(new THREE.CanvasTexture(chC));
        chassisMap.wrapS = chassisMap.wrapT = THREE.RepeatWrapping;

        // 3. Резина шин ВИ-3 с пылью и микрозерном
        const { c: rC, ctx: rCtx } = makeCanvas(256);
        rCtx.fillStyle = '#1d1f1e';
        rCtx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 850; i++) {
          rCtx.fillStyle = rand() > 0.45 ? 'rgba(84,78,64,0.15)' : 'rgba(10,10,10,0.34)';
          rCtx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 5, 2 + rand() * 5);
        }
        const tireMap = setSrgb(new THREE.CanvasTexture(rC));
        tireMap.wrapS = tireMap.wrapT = THREE.RepeatWrapping;

        // 4. Тонированное стекло кабины с диагональным бликом
        const { c: gC, ctx: gCtx } = makeCanvas(128);
        const gg = gCtx.createLinearGradient(0, 0, 128, 128);
        gg.addColorStop(0, '#3a4a50');
        gg.addColorStop(0.45, '#192226');
        gg.addColorStop(0.64, '#3d4d54');
        gg.addColorStop(1, '#101619');
        gCtx.fillStyle = gg;
        gCtx.fillRect(0, 0, 128, 128);
        gCtx.strokeStyle = 'rgba(215,238,248,0.26)';
        gCtx.lineWidth = 7;
        gCtx.beginPath(); gCtx.moveTo(10, 118); gCtx.lineTo(104, 10); gCtx.stroke();
        const glassMap = setSrgb(new THREE.CanvasTexture(gC));

        // 5. Дощатый пол кузова + тактическая разметка поста ПВО
        const { c: flC, ctx: fCtx } = makeCanvas(512, 512);
        fCtx.fillStyle = '#3b422e';
        fCtx.fillRect(0, 0, 512, 512);
        const plankW = 512 / 14;
        for (let i = 0; i < 14; i++) {
          fCtx.fillStyle = i % 2 === 0 ? '#414833' : '#383f2b';
          fCtx.fillRect(i * plankW + 2, 0, plankW - 3, 512);
          fCtx.fillStyle = 'rgba(18,20,14,0.6)';
          fCtx.fillRect(i * plankW, 0, 2, 512);
          // Гвозди/болты крепления досок
          for (let y = 32; y < 512; y += 64) {
            fCtx.fillStyle = 'rgba(25,28,22,0.55)';
            fCtx.beginPath(); fCtx.arc(i * plankW + plankW * 0.5, y, 2, 0, Math.PI * 2); fCtx.fill();
          }
          if (i % 3 === 1) {
            fCtx.fillStyle = 'rgba(118,124,116,0.34)';
            fCtx.fillRect(i * plankW + plankW * 0.42, 0, 4, 512);
          }
        }
        for (let i = 0; i < 650; i++) {
          fCtx.fillStyle = rand() > 0.5 ? 'rgba(95,88,68,0.14)' : 'rgba(22,24,16,0.18)';
          fCtx.fillRect(rand() * 512, rand() * 512, 3 + rand() * 14, 3 + rand() * 22);
        }
        // Жёлто-белая тактическая разметка сектора огня вокруг Z = -2.15
        fCtx.strokeStyle = 'rgba(242, 212, 76, 0.72)';
        fCtx.lineWidth = 4;
        fCtx.setLineDash([14, 8]);
        fCtx.strokeRect(102, 162, 308, 224);
        fCtx.setLineDash([]);
        fCtx.fillStyle = 'rgba(245, 238, 195, 0.85)';
        fCtx.font = 'bold 16px monospace';
        fCtx.textAlign = 'center';
        fCtx.fillText('ПОСТ ПВО • КРЕПЛЕНИЕ КПВТ / ЗУ-23', 256, 188);
        fCtx.font = 'bold 13px monospace';
        fCtx.fillText('СЕКТОР ОБСТРЕЛА 360° • НАГРУЗКА ДО 1200 КГ', 256, 372);
        const bedFloorMap = setSrgb(new THREE.CanvasTexture(flC));

        // 6. Ящики БК с трафаретом
        const { c: bxC, ctx: bxCtx } = makeCanvas(256, 128);
        bxCtx.fillStyle = '#475034';
        bxCtx.fillRect(0, 0, 256, 128);
        bxCtx.strokeStyle = '#2d3320';
        bxCtx.lineWidth = 6;
        bxCtx.strokeRect(6, 6, 244, 116);
        bxCtx.fillStyle = 'rgba(235, 228, 186, 0.82)';
        bxCtx.font = 'bold 20px monospace';
        bxCtx.textAlign = 'center';
        bxCtx.fillText('БОЕПРИПАСЫ', 128, 60);
        bxCtx.font = 'bold 14px monospace';
        bxCtx.fillText('ЗАПАС ПОСТА ПВО', 128, 86);
        const ammoBoxMap = setSrgb(new THREE.CanvasTexture(bxC));

        // 7. Рифлёная линза фары
        const { c: hlC, ctx: hCtx } = makeCanvas(128);
        const hg = hCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
        hg.addColorStop(0, '#fff9e6');
        hg.addColorStop(0.7, '#d8d2bc');
        hg.addColorStop(1, '#8c8878');
        hCtx.fillStyle = hg;
        hCtx.fillRect(0, 0, 128, 128);
        hCtx.strokeStyle = 'rgba(80,80,75,0.28)';
        hCtx.lineWidth = 2;
        for (let x = 8; x < 128; x += 10) {
          hCtx.beginPath(); hCtx.moveTo(x, 0); hCtx.lineTo(x, 128); hCtx.stroke();
        }
        const headlightMap = setSrgb(new THREE.CanvasTexture(hlC));

        return { oliveMap, oliveBump, chassisMap, tireMap, glassMap, bedFloorMap, ammoBoxMap, headlightMap };
      }

      PVO.createKraz6322Model = function (options) {
        const { baseHeight = 0, textures, pickupTextures } = options || {};
        const tx = PVO._kraz6322Textures || (PVO._kraz6322Textures = createKrazTextures());
        const paintMap = pickupTextures && pickupTextures.paintDiff
          ? setSrgb(pickupTextures.paintDiff.clone())
          : tx.oliveMap;
        const treadMap = pickupTextures && pickupTextures.tireTreadDiff
          ? setSrgb(pickupTextures.tireTreadDiff.clone())
          : tx.tireMap;
        paintMap.needsUpdate = true;
        treadMap.needsUpdate = true;
        const paintBump = pickupTextures && pickupTextures.paintBump || tx.oliveBump;
        const treadBump = pickupTextures && pickupTextures.tireTreadBump || tx.tireMap;
        const bedMap = pickupTextures && pickupTextures.bedLinerDiff || tx.bedFloorMap;
        const bedBump = pickupTextures && pickupTextures.bedLinerBump || tx.oliveBump;
        const metalMap = textures && textures.metalDiff || tx.chassisMap;
        const metalNormal = textures && textures.metalNormal;
        const metalNormalOptions = metalNormal ? { normalMap: metalNormal } : {};

        const mats = {
          olive: new THREE.MeshStandardMaterial({
            map: paintMap, bumpMap: paintBump, bumpScale: 0.012, roughness: 0.72, metalness: 0.28
          }),
          oliveDark: new THREE.MeshStandardMaterial({
            color: 0x8c957d, map: paintMap, bumpMap: paintBump, bumpScale: 0.012, roughness: 0.78, metalness: 0.22
          }),
          chassis: new THREE.MeshStandardMaterial({
            color: 0x353a38, map: metalMap, ...metalNormalOptions, roughness: 0.72, metalness: 0.58
          }),
          steel: new THREE.MeshStandardMaterial({
            color: 0x454a4a, map: metalMap, ...metalNormalOptions, roughness: 0.46, metalness: 0.78
          }),
          steelBright: new THREE.MeshStandardMaterial({
            color: 0x909698, map: metalMap, ...metalNormalOptions, roughness: 0.30, metalness: 0.88
          }),
          rim: new THREE.MeshStandardMaterial({
            color: 0x454b4d, map: metalMap, ...metalNormalOptions, roughness: 0.40, metalness: 0.82
          }),
          brass: new THREE.MeshStandardMaterial({ color: 0xd4a644, roughness: 0.30, metalness: 0.86 }),
          blackMetal: new THREE.MeshStandardMaterial({ color: 0x1c1f1e, roughness: 0.54, metalness: 0.65 }),
          rubber: new THREE.MeshStandardMaterial({
            color: 0x17191b, map: treadMap, bumpMap: treadBump, bumpScale: 0.032, roughness: 0.88, metalness: 0.06
          }),
          glass: new THREE.MeshStandardMaterial({
            map: tx.glassMap, roughness: 0.12, metalness: 0.65, transparent: true, opacity: 0.90
          }),
          bedFloor: new THREE.MeshStandardMaterial({
            color: 0x778065, map: bedMap, bumpMap: bedBump, bumpScale: 0.012, roughness: 0.84, metalness: 0.12
          }),
          ammoBox: new THREE.MeshStandardMaterial({
            color: 0x778065, map: pickupTextures && pickupTextures.paintDiff || tx.ammoBoxMap,
            bumpMap: paintBump, bumpScale: 0.01, roughness: 0.74, metalness: 0.22
          }),
          headlight: new THREE.MeshStandardMaterial({
            map: tx.headlightMap, color: 0xf4eed8, emissive: 0xffe4a0, emissiveIntensity: 0.12, roughness: 0.18
          }),
          amberLight: new THREE.MeshStandardMaterial({
            color: 0xd97706, emissive: 0xff8c00, emissiveIntensity: 0.15, roughness: 0.24
          }),
          tailLight: new THREE.MeshStandardMaterial({
            color: 0x991b1b, emissive: 0xef4444, emissiveIntensity: 0.12, roughness: 0.28
          }),
          mirror: new THREE.MeshStandardMaterial({ color: 0xb8c8d0, roughness: 0.08, metalness: 0.95 })
        };
        mats.camoMat = mats.olive;

        function addBox(parent, w, h, d, x, y, z, mat, rx, ry, rz) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
          m.position.set(x || 0, y || 0, z || 0);
          if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
          m.castShadow = true;
          m.receiveShadow = true;
          parent.add(m);
          return m;
        }
        function addCyl(parent, rt, rb, h, segs, x, y, z, mat, rx, ry, rz) {
          const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs || 16), mat);
          m.position.set(x || 0, y || 0, z || 0);
          if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
          m.castShadow = true;
          m.receiveShadow = true;
          parent.add(m);
          return m;
        }
        // Профильное выдавливание по плоскости (Z, Y) с вытягиванием по X (как в strela10-model.js)
        function addSideProfile(parent, pointsZY, widthX, xCenter, mat, bevelT, bevelS) {
          const shape = new THREE.Shape();
          pointsZY.forEach((pt, i) => {
            if (i === 0) shape.moveTo(pt[0], pt[1]);
            else shape.lineTo(pt[0], pt[1]);
          });
          shape.closePath();
          const geo = new THREE.ExtrudeGeometry(shape, {
            depth: widthX,
            bevelEnabled: true,
            bevelThickness: bevelT !== undefined ? bevelT : 0.025,
            bevelSize: bevelS !== undefined ? bevelS : 0.02,
            bevelSegments: 2
          });
          geo.translate(0, 0, -widthX / 2);
          // Поворот так, чтобы X профиля -> +Z модели, Y профиля -> +Y модели, depth -> X модели
          geo.rotateY(-Math.PI / 2);
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.x = xCenter || 0;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          parent.add(mesh);
          return mesh;
        }

        // ---------------------------------------------------------------------
        // 1. ТОЧНОЕ КОЛЕСО ВИ-3 (1300×530-533): R = 0.65, W = 0.52
        // ---------------------------------------------------------------------
        const R = 0.65;
        const W = 0.52;
        const AXLE_Y = 0.645;

        // Каркас шины (LatheGeometry с 14 точками профиля)
        const tirePts = [
          new THREE.Vector2(0.305, -0.22),
          new THREE.Vector2(0.340, -0.245),
          new THREE.Vector2(0.420, -0.265),
          new THREE.Vector2(0.515, -0.268),
          new THREE.Vector2(0.585, -0.252),
          new THREE.Vector2(0.625, -0.215),
          new THREE.Vector2(0.638, -0.140),
          new THREE.Vector2(0.642,  0.000),
          new THREE.Vector2(0.638,  0.140),
          new THREE.Vector2(0.625,  0.215),
          new THREE.Vector2(0.585,  0.252),
          new THREE.Vector2(0.515,  0.268),
          new THREE.Vector2(0.420,  0.265),
          new THREE.Vector2(0.340,  0.245),
          new THREE.Vector2(0.305,  0.22)
        ];
        const tireBodyGeo = new THREE.LatheGeometry(tirePts, 24);
        tireBodyGeo.rotateZ(Math.PI / 2);

        // Глубокий штампованный военный диск (LatheGeometry)
        const rimPts = [
          new THREE.Vector2(0.11, -0.18),
          new THREE.Vector2(0.28, -0.18),
          new THREE.Vector2(0.315, -0.21),
          new THREE.Vector2(0.325, -0.21),
          new THREE.Vector2(0.325,  0.21),
          new THREE.Vector2(0.305,  0.21),
          new THREE.Vector2(0.285,  0.14),
          new THREE.Vector2(0.210,  0.06),
          new THREE.Vector2(0.110,  0.06)
        ];
        const rimGeo = new THREE.LatheGeometry(rimPts, 20);
        rimGeo.rotateZ(Math.PI / 2);

        // 14 пар объёмных 3D-грунтозацепов «ёлочка» (единый BufferGeometry)
        const lugGeos = [];
        const lugPairs = 14;
        for (let i = 0; i < lugPairs; i++) {
          const baseAng = (i / lugPairs) * Math.PI * 2;
          [-1, 1].forEach(side => {
            const ang = baseAng + (side > 0 ? Math.PI / lugPairs : 0);
            // Основной скошенный грунтозацеп
            const g = new THREE.BoxGeometry(0.25, 0.044, 0.064);
            const m = new THREE.Matrix4();
            const qTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side * 0.44, 0));
            const qWrap = new THREE.Quaternion().setFromEuler(new THREE.Euler(ang, 0, 0));
            const p = new THREE.Vector3(
              side * 0.118,
              Math.cos(ang) * (R - 0.012),
              Math.sin(ang) * (R - 0.012)
            );
            m.compose(p, qWrap.multiply(qTilt), new THREE.Vector3(1, 1, 1));
            g.applyMatrix4(m);
            lugGeos.push(g);

            // Плечевой боковой зацеп
            const sg = new THREE.BoxGeometry(0.06, 0.056, 0.054);
            const sm = new THREE.Matrix4();
            const sp = new THREE.Vector3(
              side * 0.236,
              Math.cos(ang) * (R - 0.038),
              Math.sin(ang) * (R - 0.038)
            );
            sm.compose(sp, new THREE.Quaternion().setFromEuler(new THREE.Euler(ang, 0, 0)), new THREE.Vector3(1, 1, 1));
            sg.applyMatrix4(sm);
            lugGeos.push(sg);
          });
        }
        const mergedLugsGeo = mergeGeometries(lugGeos);

        function createKrazWheel(side) {
          const w = new THREE.Group();
          const s = side || 1; // +1 правая сторона (+X), -1 левая (-X)

          const tireMesh = new THREE.Mesh(tireBodyGeo, mats.rubber);
          tireMesh.castShadow = true; tireMesh.receiveShadow = true;
          w.add(tireMesh);

          const lugsMesh = new THREE.Mesh(mergedLugsGeo, mats.rubber);
          lugsMesh.castShadow = true; lugsMesh.receiveShadow = true;
          w.add(lugsMesh);

          const rimMesh = new THREE.Mesh(rimGeo, mats.rim);
          if (s < 0) rimMesh.rotation.y = Math.PI;
          rimMesh.castShadow = true; rimMesh.receiveShadow = true;
          w.add(rimMesh);

          // Внешнее бортовое кольцо с 8 болтами разборного обода
          const lockRing = new THREE.Mesh(new THREE.TorusGeometry(0.302, 0.020, 8, 28), mats.blackMetal);
          lockRing.position.x = s * 0.205;
          lockRing.rotation.y = Math.PI / 2;
          w.add(lockRing);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            addCyl(w, 0.011, 0.011, 0.025, 6, s * 0.215, Math.sin(a) * 0.275, Math.cos(a) * 0.275, mats.steelBright, 0, 0, Math.PI / 2);
          }

          // Тёмная ступица редуктора + 10 гаек крепления колеса
          addCyl(w, 0.115, 0.125, 0.15, 16, s * 0.11, 0, 0, mats.blackMetal, 0, 0, Math.PI / 2);
          addCyl(w, 0.072, 0.072, 0.18, 12, s * 0.13, 0, 0, mats.oliveDark, 0, 0, Math.PI / 2);
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            addCyl(w, 0.013, 0.013, 0.04, 6, s * 0.145, Math.sin(a) * 0.165, Math.cos(a) * 0.165, mats.steelBright, 0, 0, Math.PI / 2);
          }

          // Защитная дуга и латунный кран подкачки шин (CTIS)
          const ctisArc = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.011, 6, 14, Math.PI), mats.steel);
          ctisArc.position.x = s * 0.215;
          ctisArc.rotation.y = Math.PI / 2;
          w.add(ctisArc);
          addCyl(w, 0.016, 0.016, 0.045, 8, s * 0.22, 0, 0, mats.brass, 0, 0, Math.PI / 2);

          return w;
        }

        // ---------------------------------------------------------------------
        // КОРНЕВАЯ ГРУППА КрАЗ-6322 (Нос +Z, Корма -Z, Грунт Y = 0)
        // ---------------------------------------------------------------------
        const root = new THREE.Group();
        root.name = 'kraz6322_vehicle';
        root.position.y = baseHeight;

        // 2. ГЛАВНАЯ СТАЛЬНАЯ РАМА (X = ±0.43, Y = 0.96..1.24, Z = +4.42..-4.25)
        const frameGroup = new THREE.Group();
        root.add(frameGroup);

        [-0.43, 0.43].forEach(x => {
          addBox(frameGroup, 0.11, 0.28, 8.67, x, 1.10, 0.085, mats.chassis);
        });
        [4.32, 2.85, 1.25, 0.25, -1.05, -2.45, -4.18].forEach(z => {
          addBox(frameGroup, 0.80, 0.18, 0.12, 0, 1.10, z, mats.chassis);
        });

        // 3. ТРИ МОСТА, ПОДВЕСКА И КАРДАНЫ (физически связывают раму и мосты)
        const axleZs = [2.85, -1.75, -3.15];
        const wheels = [];
        const frontSteerPivots = [];
        const driveshafts = [];

        axleZs.forEach((az, idx) => {
          // Балка моста от левой до правой ступицы
          addCyl(frameGroup, 0.082, 0.082, 1.90, 14, 0, AXLE_Y, az, mats.blackMetal, 0, 0, Math.PI / 2);
          // Картер редуктора с фланцем
          const diff = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 14), mats.blackMetal);
          diff.position.set(0.06, AXLE_Y, az);
          diff.castShadow = true;
          frameGroup.add(diff);
          addCyl(frameGroup, 0.085, 0.085, 0.14, 12, 0.06, AXLE_Y + 0.04, az + (idx === 0 ? -0.15 : 0.15), mats.steel, Math.PI / 2);

          if (idx === 0) {
            // Передние рессоры + кронштейны к раме + стремянки + амортизаторы
            [-0.45, 0.45].forEach(sx => {
              // Кронштейны рессор к раме
              addBox(frameGroup, 0.10, 0.18, 0.14, sx, 0.90, az + 0.66, mats.chassis);
              addBox(frameGroup, 0.10, 0.18, 0.14, sx, 0.90, az - 0.66, mats.chassis);
              // Пакет рессор (изогнутый профиль)
              addSideProfile(frameGroup, [
                [az - 0.68, 0.84], [az, 0.71], [az + 0.68, 0.84],
                [az + 0.68, 0.90], [az, 0.78], [az - 0.68, 0.90]
              ], 0.085, sx, mats.steel, 0.006, 0.006);
              // Стремянки (U-bolts) крепления к мосту
              [-0.06, 0.06].forEach(dz => {
                addBox(frameGroup, 0.12, 0.16, 0.022, sx, 0.70, az + dz, mats.steelBright);
              });
              // Амортизатор от моста к раме
              addCyl(frameGroup, 0.032, 0.032, 0.44, 10, sx + (sx > 0 ? 0.12 : -0.12), 0.88, az - 0.14, mats.blackMetal, 0.18);
            });
            // Рулевая тяга
            addCyl(frameGroup, 0.022, 0.022, 1.72, 8, 0, AXLE_Y - 0.05, az - 0.18, mats.steel, 0, 0, Math.PI / 2);
          }

          // Колёса (X = ±1.02)
          [-1, 1].forEach(side => {
            const pivot = new THREE.Group();
            pivot.position.set(side * 1.02, AXLE_Y, az);
            root.add(pivot);
            if (idx === 0) {
              // Поворотный кулак на переднем мосту
              addCyl(pivot, 0.075, 0.075, 0.22, 10, -side * 0.14, 0, 0, mats.steel);
              frontSteerPivots.push(pivot);
            }
            const spinGroup = new THREE.Group();
            pivot.add(spinGroup);
            spinGroup.add(createKrazWheel(side));
            pivot.userData.suspension = {
              localX: side * 1.02,
              localZ: az,
              restY: AXLE_Y,
              restSteeringY: 0,
              radius: R,
              maxDroop: 0.30,
              front: idx === 0,
              left: side < 0,
              spinGroup,
              spinAxis: 'x'
            };
            wheels.push(pivot);
          });
        });

        // Задняя балансирная тележка (между Z = -1.75 и Z = -3.15, центр Z = -2.45)
        [-0.48, 0.48].forEach(sx => {
          // Центральный балансир, прикрученный к раме
          addBox(frameGroup, 0.14, 0.28, 0.34, sx, 0.90, -2.45, mats.chassis);
          addCyl(frameGroup, 0.085, 0.085, 0.22, 12, sx, 0.78, -2.45, mats.steel, 0, 0, Math.PI / 2);
          // Перевёрнутая рессора от среднего к заднему мосту
          addSideProfile(frameGroup, [
            [-3.18, 0.71], [-2.45, 0.84], [-1.72, 0.71],
            [-1.72, 0.78], [-2.45, 0.92], [-3.18, 0.78]
          ], 0.10, sx, mats.steel, 0.008, 0.008);
          // 4 реактивные штанги (нижние и верхние)
          addCyl(frameGroup, 0.028, 0.028, 0.72, 8, sx, 0.62, -2.10, mats.blackMetal, Math.PI / 2);
          addCyl(frameGroup, 0.028, 0.028, 0.72, 8, sx, 0.62, -2.80, mats.blackMetal, Math.PI / 2);
        });

        // Раздаточная коробка (Z = +0.55, Y = 0.88) + вращающиеся карданы
        addBox(frameGroup, 0.54, 0.44, 0.62, 0, 0.92, 0.55, mats.chassis);
        function addDriveshaft(p1, p2) {
          const dir = new THREE.Vector3().subVectors(p2, p1);
          const len = dir.length();
          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, len, 10), mats.steel);
          shaft.position.copy(p1).addScaledVector(dir, 0.5);
          shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          shaft.castShadow = true;
          shaft.userData.skipStaticBatch = true;
          frameGroup.add(shaft);
          driveshafts.push(shaft);
        }
        addDriveshaft(new THREE.Vector3(0.06, 0.84, 0.82), new THREE.Vector3(0.06, AXLE_Y + 0.04, 2.70));
        addDriveshaft(new THREE.Vector3(0.06, 0.84, 0.28), new THREE.Vector3(0.06, AXLE_Y + 0.04, -1.60));
        addDriveshaft(new THREE.Vector3(0.06, AXLE_Y + 0.04, -1.90), new THREE.Vector3(0.06, AXLE_Y + 0.04, -3.00));

        // 4. ПЕРЕДНИЙ СИЛОВОЙ БАМПЕР (Z = +4.24..+4.52, Y = 0.86..1.18)
        const bumperGroup = new THREE.Group();
        root.add(bumperGroup);
        // Мощные кронштейны к раме
        [-0.43, 0.43].forEach(x => {
          addBox(bumperGroup, 0.14, 0.24, 0.22, x, 1.04, 4.32, mats.chassis);
        });
        // Профильный бампер со скошенными краями
        addBox(bumperGroup, 2.02, 0.32, 0.20, 0, 1.02, 4.42, mats.blackMetal);
        [-1.12, 1.12].forEach(x => {
          addBox(bumperGroup, 0.36, 0.32, 0.18, x, 1.02, 4.35, mats.blackMetal, 0, x > 0 ? -0.32 : 0.32, 0);
        });
        // Буксирные крюки и защита картера снизу
        [-0.50, 0.50].forEach(x => {
          addBox(bumperGroup, 0.08, 0.10, 0.14, x, 1.00, 4.55, mats.steel);
          const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 14, Math.PI * 1.35), mats.steelBright);
          shackle.position.set(x, 0.97, 4.62);
          shackle.rotation.set(0.3, Math.PI / 2, 0.6);
          bumperGroup.add(shackle);
        });
        addBox(bumperGroup, 0.96, 0.04, 0.65, 0, 0.82, 4.02, mats.chassis, 0.28);

        // 5. КАПОТ (ExtrudeGeometry со скруглённым профилем, Z = +2.46..+4.16, Y = 1.24..2.06)
        const hoodGroup = new THREE.Group();
        root.add(hoodGroup);
        addSideProfile(hoodGroup, [
          [2.46, 1.24], [4.16, 1.24], [4.16, 1.88], [4.04, 1.93], [2.46, 2.06]
        ], 1.22, 0, mats.olive, 0.035, 0.03);
        // Воздухозаборник на крышке капота
        addSideProfile(hoodGroup, [
          [2.60, 2.02], [3.22, 1.98], [3.18, 2.11], [2.62, 2.13]
        ], 0.52, 0, mats.oliveDark, 0.015, 0.015);

        // Решётка радиатора (Z = +4.18)
        addBox(hoodGroup, 0.96, 0.56, 0.06, 0, 1.56, 4.18, mats.blackMetal);
        for (let i = 0; i < 6; i++) {
          addBox(hoodGroup, 0.92, 0.036, 0.08, 0, 1.35 + i * 0.082, 4.20, mats.olive);
        }
        [-0.24, 0, 0.24].forEach(vx => {
          addBox(hoodGroup, 0.025, 0.54, 0.07, vx, 1.56, 4.19, mats.oliveDark);
        });
        // Эмблема КрАЗ
        addCyl(hoodGroup, 0.065, 0.065, 0.03, 16, 0, 1.88, 4.20, mats.steelBright, Math.PI / 2);

        // Боковые вентиляционные жабры капота и замки
        [-0.64, 0.64].forEach(sx => {
          for (let i = 0; i < 10; i++) {
            addBox(hoodGroup, 0.022, 0.16, 0.036, sx, 1.84, 2.66 + i * 0.11, mats.blackMetal);
          }
          addBox(hoodGroup, 0.03, 0.12, 0.03, sx, 1.36, 3.85, mats.steel);
        });

        // 6. СКУЛЬПТУРНЫЕ ПЕРЕДНИЕ КРЫЛЬЯ (ExtrudeGeometry по арке над Z = +2.85)
        const headlightSpotLights = [];
        [-1, 1].forEach(side => {
          const fx = side * 0.92;
          // Точная арка крыла: от бампера (+4.22) над колесом (+2.85, клиренс 0.14м) до ступеньки (+2.08)
          addSideProfile(hoodGroup, [
            [4.22, 1.18], [4.18, 1.46], [3.55, 1.54], [2.42, 1.54], [2.06, 1.24],
            [2.16, 1.20], [2.48, 1.44], [3.48, 1.44], [4.08, 1.36], [4.12, 1.18]
          ], 0.60, fx, mats.olive, 0.018, 0.015);
          // Внутренний брызговик, соединяющий крыло с рамой/капотом
          addBox(hoodGroup, 0.04, 0.34, 1.50, side * 0.62, 1.34, 3.10, mats.oliveDark);

          // Угловой корпус фары на передней кромке крыла + защитная дуга + габарит
          const hlX = side * 0.94;
          addBox(hoodGroup, 0.28, 0.20, 0.16, hlX, 1.34, 4.18, mats.oliveDark);
          addCyl(hoodGroup, 0.072, 0.072, 0.04, 16, hlX, 1.34, 4.26, mats.headlight, Math.PI / 2);
          // Тонкие прутки защиты фары
          [-0.04, 0, 0.04].forEach(dy => {
            addBox(hoodGroup, 0.26, 0.012, 0.012, hlX, 1.34 + dy, 4.29, mats.blackMetal);
          });
          // Верхний габарит/поворотник
          addCyl(hoodGroup, 0.032, 0.036, 0.06, 10, hlX, 1.52, 3.98, mats.amberLight);

          // Реальный SpotLight для режима фар (H)
          const spot = new THREE.SpotLight(0xfff2cc, 0, 48, Math.PI / 5.5, 0.45, 1.2);
          spot.position.set(hlX, 1.34, 4.30);
          spot.target.position.set(hlX * 0.8, 0.0, 20.0);
          root.add(spot);
          root.add(spot.target);
          headlightSpotLights.push(spot);
        });

        // Большой воздушный фильтр с циклоном (LatheGeometry) на правом крыле (-X)
        const afPts = [
          new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.14, 0.0),
          new THREE.Vector2(0.145, 0.42), new THREE.Vector2(0.16, 0.44),
          new THREE.Vector2(0.16, 0.52), new THREE.Vector2(0.08, 0.56),
          new THREE.Vector2(0.0, 0.56)
        ];
        const afMesh = new THREE.Mesh(new THREE.LatheGeometry(afPts, 20), mats.blackMetal);
        afMesh.position.set(-0.88, 1.54, 2.72);
        afMesh.castShadow = true;
        hoodGroup.add(afMesh);
        // Гофрированный патрубок от фильтра прямо в боковину капота
        addCyl(hoodGroup, 0.052, 0.052, 0.34, 12, -0.72, 1.82, 2.72, mats.rubber, 0, 0, Math.PI / 2);

        // 7. КАБИНА КрАЗ-6322 (ExtrudeGeometry, Z = +1.00..+2.48, W = 2.22, Y = 1.24..2.92)
        const cabGroup = new THREE.Group();
        root.add(cabGroup);

        addSideProfile(cabGroup, [
          [1.00, 1.24], [2.48, 1.24], [2.48, 2.06],
          [2.38, 2.86], [2.28, 2.92], [1.08, 2.92], [1.00, 2.84]
        ], 2.18, 0, mats.olive, 0.032, 0.028);

        // Козырёк, 3 автопоездных огня, лючок и фара-искатель на крыше
        addBox(cabGroup, 2.12, 0.045, 0.24, 0, 2.89, 2.48, mats.oliveDark, 0.14);
        [-0.26, 0, 0.26].forEach(x => {
          addCyl(cabGroup, 0.032, 0.042, 0.055, 10, x, 2.96, 2.30, mats.amberLight);
        });
        addBox(cabGroup, 0.52, 0.045, 0.42, 0, 2.95, 1.65, mats.oliveDark);
        // Фара-искатель
        addCyl(cabGroup, 0.024, 0.028, 0.14, 8, 0, 3.01, 2.20, mats.blackMetal);
        addCyl(cabGroup, 0.082, 0.072, 0.09, 14, 0, 3.10, 2.22, mats.blackMetal, Math.PI / 2);
        addCyl(cabGroup, 0.068, 0.068, 0.02, 14, 0, 3.10, 2.27, mats.headlight, Math.PI / 2);

        // Покатое двустворчатое лобовое стекло + стойка + дворники
        const wsTilt = -Math.atan2(0.10, 0.80);
        const wsGrp = new THREE.Group();
        wsGrp.position.set(0, 2.46, 2.44);
        wsGrp.rotation.x = wsTilt;
        cabGroup.add(wsGrp);
        addBox(wsGrp, 1.98, 0.62, 0.04, 0, 0, 0, mats.blackMetal);
        [-0.48, 0.48].forEach(wx => {
          addBox(wsGrp, 0.88, 0.54, 0.05, wx, 0, 0.008, mats.glass);
          addBox(wsGrp, 0.34, 0.018, 0.02, wx + 0.06, -0.18, 0.045, mats.blackMetal, 0, 0, 0.22);
        });
        addBox(wsGrp, 0.075, 0.62, 0.055, 0, 0, 0.01, mats.olive);

        // Двери, окна, зеркала на кронштейнах и 2-ступенчатые подножки
        [-1, 1].forEach(side => {
          const dx = side * 1.11;
          addBox(cabGroup, 0.035, 0.56, 0.96, dx, 2.46, 1.72, mats.blackMetal);
          addBox(cabGroup, 0.045, 0.48, 0.88, dx, 2.46, 1.72, mats.glass);
          addBox(cabGroup, 0.04, 0.50, 0.025, dx, 2.46, 1.98, mats.blackMetal); // форточка
          addBox(cabGroup, 0.04, 0.032, 0.13, dx + side * 0.02, 1.96, 1.32, mats.blackMetal); // ручка
          addCyl(cabGroup, 0.013, 0.013, 0.56, 8, dx + side * 0.04, 2.02, 1.06, mats.blackMetal); // поручень

          // Зеркала заднего вида (трубки крепятся к стойкам кабины)
          const mx = side * 1.34;
          addBox(cabGroup, 0.05, 0.38, 0.18, mx, 2.48, 2.18, mats.blackMetal);
          addBox(cabGroup, 0.02, 0.34, 0.15, mx, 2.48, 2.16, mats.mirror);
          addCyl(cabGroup, 0.012, 0.012, 0.26, 6, side * 1.22, 2.66, 2.16, mats.blackMetal, 0, 0, Math.PI / 2);
          addCyl(cabGroup, 0.012, 0.012, 0.26, 6, side * 1.22, 2.30, 2.16, mats.blackMetal, 0, 0, Math.PI / 2);

          // Двухступенчатые металлические подножки, приваренные к раме/крылу
          addBox(cabGroup, 0.38, 0.04, 0.82, side * 0.98, 1.16, 1.66, mats.blackMetal);
          addBox(cabGroup, 0.38, 0.04, 0.82, side * 0.98, 0.86, 1.66, mats.blackMetal);
          addBox(cabGroup, 0.03, 0.36, 0.05, side * 0.82, 1.02, 1.32, mats.chassis);
          addBox(cabGroup, 0.03, 0.36, 0.05, side * 0.82, 1.02, 2.00, mats.chassis);
        });

        // Заднее окно кабины с защитной решёткой
        addBox(cabGroup, 1.12, 0.40, 0.04, 0, 2.44, 0.99, mats.glass);
        for (let i = -0.44; i <= 0.44; i += 0.175) {
          addBox(cabGroup, 0.018, 0.42, 0.02, i, 2.44, 0.96, mats.blackMetal);
        }

        // 8. ОБОРУДОВАНИЕ НА РАМЕ (ЗАПАСКА ВИ-3, ВЫХЛОП, БАКИ 250Л, АКБ, РЕСИВЕРЫ)
        // Подрамник запаски за кабиной (Z = +0.26..+0.96, строго на раме Y = 1.24)
        const spareGroup = new THREE.Group();
        root.add(spareGroup);
        addBox(spareGroup, 1.12, 0.10, 0.62, 0, 1.29, 0.62, mats.chassis);
        addBox(spareGroup, 0.12, 0.95, 0.12, -0.32, 1.76, 0.86, mats.chassis);
        addBox(spareGroup, 0.12, 0.95, 0.12,  0.32, 1.76, 0.86, mats.chassis);
        const spareWheel = createKrazWheel(1);
        spareWheel.position.set(0.24, 1.94, 0.60);
        spareWheel.rotation.set(0, Math.PI / 2, -0.08);
        spareGroup.add(spareWheel);

        // Вертикальная выхлопная труба с теплозащитой слева за кабиной
        addCyl(spareGroup, 0.052, 0.052, 1.88, 12, 0.96, 2.10, 0.84, mats.blackMetal);
        addCyl(spareGroup, 0.075, 0.075, 0.95, 14, 0.96, 2.05, 0.84, mats.steel);
        addBox(spareGroup, 0.52, 0.05, 0.05, 0.70, 1.26, 0.84, mats.chassis); // кронштейн к раме

        // Два топливных бака 250 л по бокам рамы (Z = -0.85..+0.20)
        [-1, 1].forEach(side => {
          const txPos = side * 0.88;
          // Кронштейны к лонжерону рамы
          [-0.65, -0.05].forEach(tz => {
            addBox(frameGroup, 0.44, 0.08, 0.08, side * 0.66, 1.16, tz, mats.chassis);
            addBox(frameGroup, 0.44, 0.08, 0.08, side * 0.66, 0.78, tz, mats.chassis);
          });
          addBox(frameGroup, 0.50, 0.44, 0.94, txPos, 0.98, -0.35, mats.blackMetal);
          [-0.28, 0.28].forEach(dz => {
            addBox(frameGroup, 0.52, 0.46, 0.035, txPos, 0.98, -0.35 + dz, mats.steel);
          });
          addCyl(frameGroup, 0.04, 0.04, 0.07, 10, txPos, 1.22, -0.22, mats.steelBright);
        });
        // Ресиверы пневмосистемы и ящик АКБ
        addCyl(frameGroup, 0.10, 0.10, 0.68, 12, -0.78, 0.86, -1.10, mats.blackMetal, Math.PI / 2);
        addBox(frameGroup, 0.42, 0.32, 0.48, 0.78, 0.92, -1.10, mats.chassis);

        // 9. ОТКРЫТЫЙ КУЗОВ (Z = +0.20..-4.22, ПОЛ Y = 1.44..1.50, БОРТА ДО Y = 2.36)
        const bedGroup = new THREE.Group();
        root.add(bedGroup);

        const bedFrontZ = 0.20;
        const bedRearZ = -4.22;
        const bedLen = bedFrontZ - bedRearZ; // 4.42м
        const bedCenterZ = (bedFrontZ + bedRearZ) / 2; // -2.01м
        const bedW = 2.50;
        const floorY = 1.50;

        // Подрамник строго поверх рамы (Y = 1.24..1.44)
        [-0.43, 0.43].forEach(x => {
          addBox(bedGroup, 0.12, 0.20, bedLen, x, 1.34, bedCenterZ, mats.oliveDark);
        });
        for (let i = 0; i < 8; i++) {
          const bz = bedRearZ + 0.12 + (i / 7) * (bedLen - 0.24);
          addBox(bedGroup, bedW - 0.06, 0.12, 0.09, 0, 1.38, bz, mats.oliveDark);
        }

        // Настил пола кузова (Y = 1.44..1.50)
        addBox(bedGroup, bedW, 0.06, bedLen, 0, 1.47, bedCenterZ, mats.oliveDark);
        const floorPlane = new THREE.Mesh(new THREE.PlaneGeometry(bedW - 0.12, bedLen - 0.12), mats.bedFloor);
        floorPlane.rotation.x = -Math.PI / 2;
        floorPlane.position.set(0, floorY + 0.004, bedCenterZ);
        floorPlane.receiveShadow = true;
        bedGroup.add(floorPlane);

        // Задние щитки/брызговики над задней тележкой (Z = -1.00..-3.90, на кронштейнах от подрамника)
        [-1, 1].forEach(side => {
          addBox(bedGroup, 0.56, 0.04, 2.90, side * 1.02, 1.35, -2.45, mats.chassis);
          addBox(bedGroup, 0.56, 0.42, 0.03, side * 1.02, 0.92, -3.90, mats.rubber);
        });

        // Передний усиленный борт (Y = 1.50..2.52)
        addBox(bedGroup, bedW, 1.02, 0.08, 0, floorY + 0.51, bedFrontZ - 0.04, mats.olive);
        [-0.95, -0.32, 0.32, 0.95].forEach(x => {
          addBox(bedGroup, 0.065, 1.04, 0.11, x, floorY + 0.51, bedFrontZ - 0.04, mats.oliveDark);
        });

        // Левый и правый борта (Y = 1.50..2.36) + 6 рёбер жёсткости + сложенные лавки
        [-1, 1].forEach(side => {
          const bx = side * (bedW / 2 - 0.04);
          addBox(bedGroup, 0.08, 0.86, bedLen, bx, floorY + 0.43, bedCenterZ, mats.olive);
          addBox(bedGroup, 0.10, 0.06, bedLen, bx, floorY + 0.87, bedCenterZ, mats.oliveDark);
          for (let i = 0; i < 6; i++) {
            const rz = bedRearZ + 0.25 + (i / 5) * (bedLen - 0.50);
            addBox(bedGroup, 0.045, 0.88, 0.065, bx + side * 0.04, floorY + 0.43, rz, mats.oliveDark);
            // Нижняя петля
            addCyl(bedGroup, 0.022, 0.022, 0.08, 8, bx + side * 0.04, floorY - 0.02, rz, mats.steel, Math.PI / 2);
          }
          // Сложенная десантная лавка вдоль борта (компактно поднята)
          addBox(bedGroup, 0.05, 0.34, bedLen - 0.50, bx - side * 0.07, floorY + 0.48, bedCenterZ, mats.oliveDark);
        });

        // Задние фонари со светомаскировкой и фаркоп на заднем торце рамы
        [-0.92, 0.92].forEach(x => {
          addBox(bedGroup, 0.26, 0.10, 0.06, x, 1.16, bedRearZ + 0.04, mats.blackMetal);
          addBox(bedGroup, 0.20, 0.06, 0.04, x, 1.16, bedRearZ + 0.01, mats.tailLight);
          // Угловой клык-бампер
          addBox(bedGroup, 0.22, 0.18, 0.14, x * 1.18, 1.12, bedRearZ + 0.06, mats.chassis);
        });
        // Буксирный крюк-фаркоп в центре
        addBox(frameGroup, 0.16, 0.16, 0.18, 0, 1.08, bedRearZ - 0.08, mats.steel);
        const pintle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.02, 8, 14, Math.PI * 1.4), mats.steelBright);
        pintle.position.set(0, 1.08, bedRearZ - 0.19);
        pintle.rotation.set(0, Math.PI / 2, 0.5);
        frameGroup.add(pintle);

        // 10. ВЫДЕЛЕННОЕ МЕСТО ПОД КРУПНОКАЛИБЕРНЫЙ ПУЛЕМЁТ (Z = -2.15, Y = 1.50)
        const weaponMountPoint = new THREE.Group();
        weaponMountPoint.name = 'kraz6322_weapon_mount';
        weaponMountPoint.position.set(0, floorY, -2.15);
        bedGroup.add(weaponMountPoint);

        // Восьмиугольная стальная опорная плита (12 болтов)
        addCyl(weaponMountPoint, 0.72, 0.74, 0.035, 8, 0, 0.018, 0, mats.chassis, 0, Math.PI / 8, 0);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          addCyl(weaponMountPoint, 0.014, 0.014, 0.025, 6, Math.cos(a) * 0.62, 0.04, Math.sin(a) * 0.62, mats.steelBright);
        }
        // Выступающий стальной фланец под тумбу КПВТ / ЗУ-23-2 (8 монтажных шпилек)
        addCyl(weaponMountPoint, 0.36, 0.38, 0.05, 24, 0, 0.06, 0, mats.steel);
        addCyl(weaponMountPoint, 0.26, 0.28, 0.02, 20, 0, 0.09, 0, mats.oliveDark);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          addCyl(weaponMountPoint, 0.015, 0.015, 0.055, 6, Math.cos(a) * 0.30, 0.10, Math.sin(a) * 0.30, mats.steelBright);
        }

        // 4 армейских ящика БК с трафаретом, притянутые ремнями вдоль бортов
        [-0.86, 0.86].forEach(ax => {
          [-0.36, 0.36].forEach(az => {
            addBox(weaponMountPoint, 0.32, 0.24, 0.56, ax, 0.12, az, mats.ammoBox);
            addBox(weaponMountPoint, 0.34, 0.26, 0.04, ax, 0.12, az, mats.blackMetal); // ремень крепления
          });
        });

        // 11. ОТКИДНОЙ ЗАДНИЙ БОРТ (Z = -4.22, Y = 1.47) + ЦЕПИ
        const tailgatePivot = new THREE.Group();
        tailgatePivot.userData.isPickupTailgate = true;
        tailgatePivot.position.set(0, 1.47, bedRearZ);
        bedGroup.add(tailgatePivot);

        addBox(tailgatePivot, bedW - 0.14, 0.86, 0.08, 0, 0.46, 0.04, mats.olive);
        addBox(tailgatePivot, bedW - 0.14, 0.06, 0.10, 0, 0.90, 0.04, mats.oliveDark);
        [-0.92, -0.32, 0.32, 0.92].forEach(hx => {
          addBox(tailgatePivot, 0.06, 0.86, 0.04, hx, 0.46, -0.01, mats.oliveDark);
          addCyl(tailgatePivot, 0.032, 0.032, 0.11, 10, hx, 0, 0, mats.steel, 0, 0, Math.PI / 2);
        });

        // Динамические цепи заднего борта
        const chains = [-1, 1].map(side => {
          const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), mats.steelBright);
          m.userData.skipStaticBatch = true;
          bedGroup.add(m);
          return { side, mesh: m };
        });

        function updateChains(openAngle) {
          const wallPt = new THREE.Vector3(0, floorY + 0.82, bedRearZ + 0.08);
          const gateLocal = new THREE.Vector3(0, 0.84, 0.04);
          gateLocal.applyAxisAngle(new THREE.Vector3(1, 0, 0), -openAngle);
          const gatePt = new THREE.Vector3(0, 1.47 + gateLocal.y, bedRearZ + gateLocal.z);

          chains.forEach(({ side, mesh }) => {
            const x = side * (bedW / 2 - 0.09);
            const p1 = wallPt.clone().setX(x);
            const p2 = gatePt.clone().setX(x);
            const dir = new THREE.Vector3().subVectors(p2, p1);
            const len = Math.max(0.05, dir.length());
            mesh.position.copy(p1).addScaledVector(dir, 0.5);
            mesh.scale.set(1, len, 1);
            mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          });
        }
        updateChains(0);

        let tailgateTarget = 0;
        let tailgateProgress = 0;
        let steerTarget = 0;
        let steerCurrent = 0;
        let driveBounce = 0;

        const model = {
          group: root,
          wheels,
          wheelGroups: wheels,
          frontSteerPivots,
          driveshafts,
          tailgatePivot,
          weaponMountPoint,
          maxSuspensionCompression: 0.14,
          suspensionPitchDirection: 1,
          driveHeadingOffset: Math.PI,
          setTailgateOpen(isOpen) { tailgateTarget = isOpen ? 1 : 0; },
          getTailgateProgress() { return tailgateProgress; },
          toggleTailgate() { tailgateTarget = tailgateTarget ? 0 : 1; },
          setSteerAngle(rad) { steerTarget = THREE.MathUtils.clamp(rad, -0.58, 0.58); },
          advanceDrive(distance, dt) {
            const rot = distance / R;
            wheels.forEach(w => { w.userData.suspension.spinGroup.rotation.x += rot; });
            driveshafts.forEach(s => { s.rotation.y += rot * 2.5; });
            driveBounce += dt * 11;
            frameGroup.position.y = Math.sin(driveBounce) * 0.008;
            cabGroup.position.y = Math.sin(driveBounce - 0.4) * 0.010;
            hoodGroup.position.y = Math.sin(driveBounce - 0.2) * 0.009;
            bedGroup.position.y = Math.sin(driveBounce - 0.6) * 0.009;
          },
          resetBounce() {
            frameGroup.position.y = 0;
            cabGroup.position.y = 0;
            hoodGroup.position.y = 0;
            bedGroup.position.y = 0;
          },
          setLightsOn(on) {
            mats.headlight.emissiveIntensity = on ? 1.9 : 0.12;
            mats.amberLight.emissiveIntensity = on ? 1.5 : 0.15;
            mats.tailLight.emissiveIntensity = on ? 1.7 : 0.12;
            headlightSpotLights.forEach(l => { l.intensity = on ? 3.2 : 0; });
          },
          update(dt) {
            const step = Math.min(dt || 0.016, 0.05);
            if (Math.abs(tailgateTarget - tailgateProgress) > 0.0005) {
              const spd = 1.65;
              tailgateProgress = tailgateProgress < tailgateTarget
                ? Math.min(tailgateTarget, tailgateProgress + spd * step)
                : Math.max(tailgateTarget, tailgateProgress - spd * step);
              const ease = tailgateProgress * tailgateProgress * (3 - 2 * tailgateProgress);
              const openAngle = ease * (Math.PI * 0.64); // 115°
              tailgatePivot.rotation.x = -openAngle;
              updateChains(openAngle);
            }
            steerCurrent += (steerTarget - steerCurrent) * Math.min(1, step * 10);
            frontSteerPivots.forEach(p => { p.rotation.y = steerCurrent; });
          }
        };

        model.materials = mats;
        batchStaticMeshes(root);
        root.userData.tailgatePivot = tailgatePivot;
        root.userData.toggleTailgate = model.toggleTailgate;
        model.attachMachineGun = function (weapon) {
          if (model.turret) return model;
          const turretBase = weapon.turretBase;
          weaponMountPoint.add(turretBase);
          turretBase.position.set(0, 0, 0);
          turretBase.rotation.set(0, 0, 0);
          model.turret = {
            base: turretBase,
            yaw: weapon.turretYaw,
            pitch: weapon.turretPitch,
            muzzle: weapon.muzzleFlashMeshes[0],
            setAim(yawRad, pitchRad) {
              if (typeof yawRad === 'number') model.turret.yaw.rotation.y = yawRad;
              if (typeof pitchRad === 'number') {
                model.turret.pitch.rotation.x = THREE.MathUtils.clamp(pitchRad, -0.26, 1.14);
              }
            }
          };
          root.userData.turret = model.turret;

          const collisionBoxes = [
            { minX: -0.58, maxX: 0.58, minY: 0.72, maxY: 1.42, minZ: -4.25, maxZ: 4.25 },
            { minX: -0.98, maxX: 0.98, minY: 0.75, maxY: 2.82, minZ: 0.82, maxZ: 2.48 }
          ];
          const localPoint = new THREE.Vector3();
          const closestPoint = new THREE.Vector3();
          const localNormal = new THREE.Vector3();
          const worldNormal = new THREE.Vector3();
          const resolveCollision = (position, radius) => {
            root.updateMatrixWorld(true);
            localPoint.copy(position);
            root.worldToLocal(localPoint);
            for (const box of collisionBoxes) {
              closestPoint.set(
                THREE.MathUtils.clamp(localPoint.x, box.minX, box.maxX),
                THREE.MathUtils.clamp(localPoint.y, box.minY, box.maxY),
                THREE.MathUtils.clamp(localPoint.z, box.minZ, box.maxZ)
              );
              localNormal.subVectors(localPoint, closestPoint);
              let distance = localNormal.length();
              if (distance >= radius) continue;
              if (distance < 1e-6) {
                const faces = [
                  { distance: localPoint.x - box.minX, normal: [-1, 0, 0] },
                  { distance: box.maxX - localPoint.x, normal: [1, 0, 0] },
                  { distance: localPoint.y - box.minY, normal: [0, -1, 0] },
                  { distance: box.maxY - localPoint.y, normal: [0, 1, 0] },
                  { distance: localPoint.z - box.minZ, normal: [0, 0, -1] },
                  { distance: box.maxZ - localPoint.z, normal: [0, 0, 1] }
                ];
                const face = faces.reduce((nearest, candidate) =>
                  candidate.distance < nearest.distance ? candidate : nearest);
                localNormal.set(face.normal[0], face.normal[1], face.normal[2]);
                distance = -face.distance;
              } else {
                localNormal.normalize();
              }
              worldNormal.copy(localNormal).transformDirection(root.matrixWorld);
              position.addScaledVector(worldNormal, radius - distance + 0.001);
              return { hit: true, normal: worldNormal.clone() };
            }
            return { hit: false, normal: new THREE.Vector3() };
          };
          model.resolveCollision = resolveCollision;
          root.userData.resolveCollision = resolveCollision;
          return model;
        };
        return model;
      };
    })(window.PVO);
