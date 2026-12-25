window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function mergeColoredGeos(parts) {
    let totalVerts = 0;
    const normalized = parts.map((part) => {
      const source = part.geo;
      const geometry = source.index ? source.toNonIndexed() : source.clone();
      if (!geometry.attributes.normal) geometry.computeVertexNormals();
      const count = geometry.attributes.position.count;
      totalVerts += count;
      return {
        source,
        geometry,
        count,
        color: part.color !== undefined && part.color !== null ? new THREE.Color(part.color) : null,
        colorFn: part.colorFn || null
      };
    });

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const colors = new Float32Array(totalVerts * 3);
    const tmpColor = new THREE.Color();
    let offset = 0;

    normalized.forEach(({ source, geometry, count, color, colorFn }) => {
      const posAttr = geometry.attributes.position;
      positions.set(posAttr.array, offset * 3);
      normals.set(geometry.attributes.normal.array, offset * 3);

      for (let vertex = 0; vertex < count; vertex++) {
        const index = (offset + vertex) * 3;
        if (colorFn) {
          colorFn(posAttr.getX(vertex), posAttr.getY(vertex), posAttr.getZ(vertex), tmpColor);
          colors[index] = tmpColor.r;
          colors[index + 1] = tmpColor.g;
          colors[index + 2] = tmpColor.b;
        } else if (color) {
          colors[index] = color.r;
          colors[index + 1] = color.g;
          colors[index + 2] = color.b;
        } else {
          colors[index] = 1;
          colors[index + 1] = 1;
          colors[index + 2] = 1;
        }
      }
      offset += count;
      geometry.dispose();
      source.dispose();
    });

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return merged;
  }

  function makeBox(w, h, d, x, y, z, rx, ry, rz) {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    if (rz) geo.rotateZ(rz);
    if (x || y || z) geo.translate(x || 0, y || 0, z || 0);
    return geo;
  }

  function makeCyl(rt, rb, h, segs, x, y, z, rx, ry, rz) {
    const geo = new THREE.CylinderGeometry(rt, rb, h, segs || 10);
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    if (rz) geo.rotateZ(rz);
    if (x || y || z) geo.translate(x || 0, y || 0, z || 0);
    return geo;
  }

  function makeStrut(p1, p2, rTop, rBot, segs) {
    const a = new THREE.Vector3(p1[0], p1[1], p1[2]);
    const b = new THREE.Vector3(p2[0], p2[1], p2[2]);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(rTop, rBot !== undefined ? rBot : rTop, len, segs || 6);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    geo.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(quat));
    const mid = a.add(b).multiplyScalar(0.5);
    geo.translate(mid.x, mid.y, mid.z);
    return geo;
  }

  // Симметричный лофт по полусечениям от +X к X=0 (порядок рядов от +Z к -Z => flipWinding=true даёт внешнюю нормаль +Y/+Z/-Z)
  function createSymmetricLoft(halfSections, flipWinding) {
    const sections = halfSections.map((half) => {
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
    const indices = [];

    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const p = sections[i][j];
        positions.push(p[0], p[1], p[2]);
      }
    }

    for (let i = 0; i < rows - 1; i++) {
      for (let j = 0; j < cols - 1; j++) {
        const a = i * cols + j;
        const b = i * cols + (j + 1);
        const c = (i + 1) * cols + (j + 1);
        const d = (i + 1) * cols + j;
        if (flipWinding) {
          indices.push(a, c, b, a, d, c);
        } else {
          indices.push(a, b, c, a, c, d);
        }
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }

  // Лента квадов для боковых стёкол (ringA — нижний край от +Z к -Z, ringB — верхний край от +Z к -Z)
  function createQuadStrip(ringA, ringB, flipWinding) {
    const n = ringA.length;
    const positions = [];
    const indices = [];
    for (let i = 0; i < n; i++) positions.push(ringA[i][0], ringA[i][1], ringA[i][2]);
    for (let i = 0; i < n; i++) positions.push(ringB[i][0], ringB[i][1], ringB[i][2]);
    for (let i = 0; i < n - 1; i++) {
      const a = i;
      const b = i + 1;
      const c = n + i + 1;
      const d = n + i;
      if (flipWinding) indices.push(a, c, b, a, d, c);
      else indices.push(a, b, c, a, c, d);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }

  // Колесо средней детализации: профилированная шина + утопленный 5-спицевый легкосплавный диск
  function appendWheelParts(parts, positions, radius, width, spokeCount) {
    const hw = width * 0.5;
    const rimR = radius * 0.58;
    const tireProfile = [
      new THREE.Vector2(rimR * 0.96, -hw * 0.88),
      new THREE.Vector2(radius * 0.78, -hw),
      new THREE.Vector2(radius * 0.97, -hw * 0.90),
      new THREE.Vector2(radius, -hw * 0.56),
      new THREE.Vector2(radius, hw * 0.56),
      new THREE.Vector2(radius * 0.97, hw * 0.90),
      new THREE.Vector2(radius * 0.78, hw),
      new THREE.Vector2(rimR * 0.96, hw * 0.88)
    ];

    const spokes = spokeCount || 5;
    positions.forEach(([x, y, z]) => {
      const side = x < 0 ? -1 : 1;

      const tireGeo = new THREE.LatheGeometry(tireProfile, 14);
      tireGeo.rotateZ(Math.PI * 0.5);
      tireGeo.translate(x, y, z);
      parts.push({ geo: tireGeo, color: 0x1b1e23 });

      // Обод диска и тёмная внутренняя чашка
      parts.push({
        geo: makeCyl(rimR * 1.01, rimR * 1.01, width * 0.74, 12, x, y, z, 0, 0, Math.PI * 0.5),
        color: 0x9aa4b0
      });
      parts.push({
        geo: makeCyl(rimR * 0.84, rimR * 0.84, width * 0.78, 10, x, y, z, 0, 0, Math.PI * 0.5),
        color: 0x252a31
      });

      // Наружные спицы диска
      const faceX = x + side * (hw * 0.76);
      for (let i = 0; i < spokes; i++) {
        const ang = (i / spokes) * Math.PI * 2;
        const sr = rimR * 0.44;
        parts.push({
          geo: makeBox(
            width * 0.14,
            rimR * 0.21,
            rimR * 0.86,
            faceX,
            y + Math.sin(ang) * sr,
            z + Math.cos(ang) * sr,
            -ang,
            0,
            0
          ),
          color: 0xcbd3dc
        });
      }

      // Центральная ступица
      parts.push({
        geo: makeCyl(rimR * 0.25, rimR * 0.27, width * 0.18, 8, x + side * (hw * 0.78), y, z, 0, 0, Math.PI * 0.5),
        color: 0x3b424c
      });
    });
  }

  // ==================== 1. ЛЕГКОВАЯ МАШИНА (СОВРЕМЕННЫЙ ГОРОДСКОЙ СЕДАН) ====================
  const CAR_FRONT_AXLE = 1.28;
  const CAR_REAR_AXLE = -1.26;
  const CAR_WHEEL_R = 0.335;
  const CAR_HULL_DEPTH = 1.62;
  const CAR_BEVEL_THICK = 0.095;
  const CAR_MAX_HW = CAR_HULL_DEPTH * 0.5 + CAR_BEVEL_THICK; // 0.905

  function carSurfaceX(y, z, rawHalfW) {
    const ax = rawHalfW !== undefined ? rawHalfW : CAR_MAX_HW;
    const xFrac = clamp(ax / CAR_MAX_HW, 0, 1);

    let planScale = 1.0;
    if (z > 1.30) {
      const t = clamp((z - 1.30) / 0.92, 0, 1);
      planScale -= t * t * 0.155;
    } else if (z < -1.30) {
      const t = clamp((-1.30 - z) / 0.90, 0, 1);
      planScale -= t * t * 0.115;
    }

    const yNorm = clamp((y - 0.22) / 0.74, 0, 1);
    const belly = Math.sin(yNorm * Math.PI) * 0.036;
    const lowerTuck = Math.pow(clamp((0.28 - yNorm) / 0.28, 0, 1), 1.8) * 0.052;
    const upperTuck = Math.pow(clamp((yNorm - 0.68) / 0.32, 0, 1), 1.6) * 0.046;

    const df = (z - CAR_FRONT_AXLE) / 0.42;
    const dr = (z - CAR_REAR_AXLE) / 0.42;
    const archBump = (Math.exp(-df * df * 1.4) + Math.exp(-dr * dr * 1.4)) *
      0.028 * clamp(1 - Math.abs(y - 0.56) / 0.34, 0, 1);

    return ax * planScale + (belly - lowerTuck - upperTuck + archBump) * xFrac;
  }

  function deformCarHull(geo) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      const z = pos.getZ(i);
      const sign = x < 0 ? -1 : 1;
      const ax = Math.abs(x);
      const xFrac = clamp(ax / CAR_MAX_HW, 0, 1);

      x = sign * carSurfaceX(y, z, ax);

      // Лёгкий поперечный купол капота и крышки багажника
      if (y > 0.72) {
        y += Math.cos(xFrac * Math.PI * 0.5) * 0.030;
      }

      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function createCarBodyGeo() {
    const parts = [];
    const archR = 0.395;
    const archDrop = Math.asin((0.24 - 0.34) / archR); // точный стык арки с линией порога y=0.24

    // Скульптурный нижний кузов с настоящими круглыми вырезами под колёса
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-2.04, 0.25);
    hullShape.lineTo(CAR_REAR_AXLE - archR * Math.cos(archDrop), 0.24);
    hullShape.absarc(CAR_REAR_AXLE, 0.34, archR, Math.PI - archDrop, archDrop, true);
    hullShape.lineTo(CAR_FRONT_AXLE - archR * Math.cos(archDrop), 0.24);
    hullShape.absarc(CAR_FRONT_AXLE, 0.34, archR, Math.PI - archDrop, archDrop, true);
    hullShape.lineTo(2.04, 0.25);
    hullShape.quadraticCurveTo(2.17, 0.34, 2.17, 0.52);
    hullShape.quadraticCurveTo(2.15, 0.70, 1.98, 0.77);
    hullShape.quadraticCurveTo(1.50, 0.86, 0.88, 0.90);
    hullShape.lineTo(-1.38, 0.94);
    hullShape.quadraticCurveTo(-1.88, 0.93, -2.08, 0.85);
    hullShape.quadraticCurveTo(-2.16, 0.72, -2.15, 0.48);
    hullShape.quadraticCurveTo(-2.13, 0.30, -2.04, 0.25);

    const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: CAR_HULL_DEPTH,
      bevelEnabled: true,
      bevelThickness: CAR_BEVEL_THICK,
      bevelSize: 0.042,
      bevelSegments: 2,
      curveSegments: 10
    });
    hullGeo.translate(0, 0, -CAR_HULL_DEPTH * 0.5);
    hullGeo.rotateY(-Math.PI * 0.5);
    deformCarHull(hullGeo);

    parts.push({
      geo: hullGeo,
      colorFn: (x, y, z, out) => {
        const shade = y < 0.38 ? 0.90 + (y - 0.20) * 0.5 : 1.0;
        const s = clamp(shade, 0.88, 1.0);
        out.setRGB(s, s, s);
      }
    });

    // Выпуклая крыша (внешняя нормаль строго вверх +Y)
    const roofGeo = createSymmetricLoft([
      [[0.625, 1.39, 0.34], [0.42, 1.43, 0.365], [0.0, 1.445, 0.38]],
      [[0.635, 1.415, -0.18], [0.43, 1.455, -0.18], [0.0, 1.47, -0.18]],
      [[0.615, 1.385, -0.78], [0.41, 1.425, -0.795], [0.0, 1.44, -0.805]],
      [[0.595, 1.35, -0.84], [0.39, 1.385, -0.855], [0.0, 1.40, -0.865]]
    ], true);
    parts.push({ geo: roofGeo, color: 0xffffff });

    // Подложка крыши (закрывает толщину и стыки с остеклением)
    parts.push({
      geo: makeBox(1.22, 0.048, 1.16, 0, 1.385, -0.24),
      color: 0xf4f6f8
    });

    // Окрашенные стойки крыши (A-стойки, продольные дуги, широкие C-стойки) и колпаки зеркал
    [-1, 1].forEach((side) => {
      parts.push({
        geo: makeStrut(
          [side * 0.79, 0.90, 0.89],
          [side * 0.62, 1.40, 0.34],
          0.036,
          0.044,
          6
        ),
        color: 0xffffff
      });
      parts.push({
        geo: makeStrut(
          [side * 0.62, 1.40, 0.34],
          [side * 0.615, 1.385, -0.78],
          0.036,
          0.036,
          6
        ),
        color: 0xffffff
      });
      parts.push({
        geo: makeStrut(
          [side * 0.61, 1.38, -0.77],
          [side * 0.775, 0.94, -1.36],
          0.058,
          0.048,
          6
        ),
        color: 0xffffff
      });
      parts.push({
        geo: makeStrut(
          [side * 0.615, 1.36, -0.66],
          [side * 0.79, 0.94, -1.21],
          0.048,
          0.042,
          6
        ),
        color: 0xffffff
      });

      // Окрашенный колпак бокового зеркала
      parts.push({
        geo: makeBox(0.18, 0.092, 0.115, side * 0.965, 1.035, 0.61, 0, side * -0.18, 0),
        color: 0xffffff
      });
    });

    // Плавник-антенна на крыше
    parts.push({
      geo: makeBox(0.038, 0.062, 0.16, 0, 1.462, -0.64, -0.24, 0, 0),
      color: 0xf4f6f8
    });

    return mergeColoredGeos(parts);
  }

  function createCarCabinGeo() {
    // Цельный обтекаемый стеклянный колпак (лобовое, боковые и заднее стекло)
    const parts = [];
    const glassShade = (x, y, z, out) => {
      const t = clamp((y - 0.90) / 0.52, 0, 1);
      out.setRGB(
        0.11 + t * 0.08,
        0.16 + t * 0.11,
        0.22 + t * 0.13
      );
    };

    // Лобовое стекло (слегка выгнутое)
    parts.push({
      geo: createSymmetricLoft([
        [[0.77, 0.895, 0.89], [0.45, 0.92, 0.955], [0.0, 0.93, 0.975]],
        [[0.61, 1.39, 0.35], [0.38, 1.42, 0.38], [0.0, 1.435, 0.395]]
      ], true),
      colorFn: glassShade
    });

    // Заднее стекло
    parts.push({
      geo: createSymmetricLoft([
        [[0.59, 1.375, -0.80], [0.36, 1.405, -0.82], [0.0, 1.42, -0.83]],
        [[0.75, 0.945, -1.38], [0.43, 0.965, -1.425], [0.0, 0.975, -1.44]]
      ], true),
      colorFn: glassShade
    });

    // Боковые стёкла (левое и правое, плавный завал внутрь)
    [-1, 1].forEach((side) => {
      const bot = [
        [side * 0.80, 0.91, 0.84],
        [side * 0.815, 0.925, -0.14],
        [side * 0.795, 0.945, -1.16]
      ];
      const top = [
        [side * 0.62, 1.385, 0.34],
        [side * 0.635, 1.405, -0.18],
        [side * 0.615, 1.375, -0.74]
      ];
      parts.push({
        geo: createQuadStrip(bot, top, side < 0),
        colorFn: glassShade
      });
    });

    return mergeColoredGeos(parts);
  }

  function createCarWheelsGeo() {
    const parts = [];
    appendWheelParts(parts, [
      [-0.815, CAR_WHEEL_R, CAR_FRONT_AXLE],
      [0.815, CAR_WHEEL_R, CAR_FRONT_AXLE],
      [-0.815, CAR_WHEEL_R, CAR_REAR_AXLE],
      [0.815, CAR_WHEEL_R, CAR_REAR_AXLE]
    ], CAR_WHEEL_R, 0.225, 5);
    return mergeColoredGeos(parts);
  }

  function createCarTrimGeo() {
    const parts = [];
    // Реальные передняя и задняя кромки кузова с учётом фаски bevelSize = 0.042:
    // передний бампер ~ +2.212, задний бампер ~ -2.192

    // Тёмное днище и закрытые колёсные ниши (убирают просветы за колёсами)
    parts.push({ geo: makeBox(1.14, 0.18, 3.82, 0, 0.30, 0.0), color: 0x171a1f });
    parts.push({ geo: makeBox(1.48, 0.44, 0.94, 0, 0.48, CAR_FRONT_AXLE), color: 0x14171c });
    parts.push({ geo: makeBox(1.48, 0.44, 0.94, 0, 0.48, CAR_REAR_AXLE), color: 0x14171c });

    // Минимальный тёмный силуэт салона (торпедо + 2 спинки, почти без геометрии)
    parts.push({ geo: makeBox(1.22, 0.20, 0.32, 0, 0.95, 0.62), color: 0x1a1e24 });
    parts.push({ geo: makeBox(0.38, 0.40, 0.13, -0.33, 1.07, -0.06, -0.18), color: 0x1f242b });
    parts.push({ geo: makeBox(0.38, 0.40, 0.13, 0.33, 1.07, -0.06, -0.18), color: 0x1f242b });

    // Передняя решётка радиатора, хромированные планки, нижний воздухозаборник и сплиттер
    parts.push({ geo: makeBox(0.90, 0.20, 0.08, 0, 0.59, 2.205), color: 0x171b21 });
    parts.push({ geo: makeBox(0.94, 0.025, 0.08, 0, 0.69, 2.212), color: 0xb8c2cc });
    parts.push({ geo: makeBox(0.82, 0.022, 0.08, 0, 0.59, 2.218), color: 0x9aa4b0 });
    parts.push({ geo: makeBox(0.11, 0.08, 0.045, 0, 0.605, 2.24), color: 0xd0d8e0 });
    parts.push({ geo: makeBox(1.22, 0.13, 0.09, 0, 0.34, 2.18), color: 0x1a1f25 });
    parts.push({ geo: makeBox(1.52, 0.055, 0.13, 0, 0.23, 2.135), color: 0x22272e });

    // Передний и задний номерные знаки
    parts.push({ geo: makeBox(0.46, 0.11, 0.03, 0, 0.44, 2.238), color: 0xe2e7ec });
    parts.push({ geo: makeBox(0.46, 0.11, 0.03, 0, 0.49, -2.212), color: 0xd8dfe6 });

    // Задний чёрный диффузор и выхлопная труба
    parts.push({ geo: makeBox(1.48, 0.18, 0.11, 0, 0.32, -2.165), color: 0x20252b });
    parts.push({ geo: makeCyl(0.038, 0.042, 0.14, 8, 0.50, 0.27, -2.215, Math.PI * 0.5), color: 0xa4aeb8 });

    // Оптика, боковые стойки, зеркала, ручки и пороги
    [-1, 1].forEach((side) => {
      // Современная скошенная фара (корпус + тёплый ближний + LED ДХО + янтарный поворотник)
      parts.push({
        geo: makeBox(0.38, 0.13, 0.13, side * 0.62, 0.67, 2.125, 0, side * -0.27, 0),
        color: 0x22272f
      });
      parts.push({
        geo: makeBox(0.32, 0.09, 0.06, side * 0.625, 0.665, 2.17, 0, side * -0.27, 0),
        color: 0xfff3d4
      });
      parts.push({
        geo: makeBox(0.34, 0.022, 0.065, side * 0.625, 0.72, 2.165, 0, side * -0.27, 0),
        color: 0xf0f8ff
      });
      parts.push({
        geo: makeBox(0.065, 0.08, 0.065, side * 0.78, 0.665, 2.115, 0, side * -0.34, 0),
        color: 0xf29f2e
      });

      // Противотуманка в нижней нише бампера
      parts.push({
        geo: makeBox(0.19, 0.075, 0.07, side * 0.65, 0.385, 2.145, 0, side * -0.26, 0),
        color: 0x1a1e24
      });
      parts.push({
        geo: makeBox(0.10, 0.042, 0.045, side * 0.65, 0.385, 2.172, 0, side * -0.26, 0),
        color: 0xeef3f8
      });

      // Задний LED-фонарь (рубиновый + яркая полоса стопа + секция заднего хода)
      parts.push({
        geo: makeBox(0.46, 0.14, 0.11, side * 0.59, 0.75, -2.145, 0, side * 0.19, 0),
        color: 0xc92222
      });
      parts.push({
        geo: makeBox(0.35, 0.034, 0.045, side * 0.605, 0.775, -2.192, 0, side * 0.19, 0),
        color: 0xff3b30
      });
      parts.push({
        geo: makeBox(0.13, 0.042, 0.045, side * 0.47, 0.72, -2.196, 0, side * 0.15, 0),
        color: 0xe6edf4
      });
      parts.push({
        geo: makeBox(0.17, 0.03, 0.04, side * 0.64, 0.43, -2.18, 0, side * 0.19, 0),
        color: 0xb52424
      });

      // Чёрная центральная B-стойка и подоконный молдинг
      parts.push({
        geo: makeStrut(
          [side * 0.822, 0.92, -0.14],
          [side * 0.642, 1.405, -0.16],
          0.036,
          0.042,
          6
        ),
        color: 0x1c2128
      });
      parts.push({
        geo: makeBox(0.032, 0.03, 2.02, side * 0.818, 0.925, -0.14, -0.02, 0, 0),
        color: 0x272d35
      });

      // Ножка и зеркальный элемент бокового зеркала
      parts.push({
        geo: makeStrut(
          [side * 0.81, 0.96, 0.66],
          [side * 0.935, 1.015, 0.61],
          0.022,
          0.026,
          6
        ),
        color: 0x20252b
      });
      parts.push({
        geo: makeBox(0.15, 0.072, 0.025, side * 0.965, 1.03, 0.555, 0, side * -0.18, 0),
        color: 0x8ea0b2
      });

      // Пороги, дверные ручки и вертикальный шов дверей (точно по кривизне борта carSurfaceX)
      const rockerX = carSurfaceX(0.25, 0.0) + 0.008;
      const frontHandleX = carSurfaceX(0.80, 0.06) + 0.012;
      const rearHandleX = carSurfaceX(0.82, -0.78) + 0.012;
      const seamX = carSurfaceX(0.60, -0.14) + 0.004;

      parts.push({ geo: makeBox(0.06, 0.08, 1.66, side * rockerX, 0.25, 0.01), color: 0x22272e });
      parts.push({ geo: makeBox(0.038, 0.038, 0.16, side * frontHandleX, 0.80, 0.06), color: 0x2d333b });
      parts.push({ geo: makeBox(0.038, 0.038, 0.16, side * rearHandleX, 0.82, -0.78), color: 0x2d333b });
      parts.push({ geo: makeBox(0.018, 0.54, 0.016, side * seamX, 0.60, -0.14), color: 0x2c323a });
    });

    return mergeColoredGeos(parts);
  }

  // ==================== 2. КОММЕРЧЕСКИЙ ФУРГОН (СОВРЕМЕННЫЙ SPRINTER / TRANSIT) ====================
  const VAN_FRONT_AXLE = 1.66;
  const VAN_REAR_AXLE = -1.68;
  const VAN_WHEEL_R = 0.38;
  const VAN_HULL_DEPTH = 1.84;
  const VAN_BEVEL_THICK = 0.095;
  const VAN_MAX_HW = VAN_HULL_DEPTH * 0.5 + VAN_BEVEL_THICK; // 1.015

  function vanSurfaceX(y, z, rawHalfW) {
    const ax = rawHalfW !== undefined ? rawHalfW : VAN_MAX_HW;
    const xFrac = clamp(ax / VAN_MAX_HW, 0, 1);

    let planScale = 1.0;
    if (z > 1.76) {
      const t = clamp((z - 1.76) / 0.84, 0, 1);
      planScale -= t * t * 0.145;
    } else if (z < -2.22) {
      const t = clamp((-2.22 - z) / 0.40, 0, 1);
      planScale -= t * t * 0.04;
    }

    // Плавный завал бортов к крыше (tumblehome) убирает вид «коробки»
    const upperT = clamp((y - 1.18) / 1.18, 0, 1);
    const upperTuck = Math.pow(upperT, 1.35) * 0.145;
    const lowerTuck = Math.pow(clamp((0.46 - y) / 0.24, 0, 1), 1.6) * 0.048;
    const midBelly = Math.sin(clamp((y - 0.35) / 1.05, 0, 1) * Math.PI) * 0.026;

    return ax * planScale + (midBelly - upperTuck - lowerTuck) * xFrac;
  }

  function deformVanHull(geo) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      const z = pos.getZ(i);
      const sign = x < 0 ? -1 : 1;
      const ax = Math.abs(x);
      const xFrac = clamp(ax / VAN_MAX_HW, 0, 1);

      x = sign * vanSurfaceX(y, z, ax);

      // Купол крыши и полукапота
      if (y > 2.20 || (z > 1.92 && y > 0.95)) {
        y += Math.cos(xFrac * Math.PI * 0.5) * 0.036;
      }

      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function createVanBodyGeo() {
    const parts = [];
    const archR = 0.445;
    const archDrop = Math.asin((0.33 - 0.39) / archR); // плавный стык с порогом y=0.33

    // Единый аэродинамичный силуэт современного высокого фургона с круглыми арками
    const vanShape = new THREE.Shape();
    vanShape.moveTo(-2.46, 0.34);
    vanShape.lineTo(VAN_REAR_AXLE - archR * Math.cos(archDrop), 0.33);
    vanShape.absarc(VAN_REAR_AXLE, 0.39, archR, Math.PI - archDrop, archDrop, true);
    vanShape.lineTo(VAN_FRONT_AXLE - archR * Math.cos(archDrop), 0.33);
    vanShape.absarc(VAN_FRONT_AXLE, 0.39, archR, Math.PI - archDrop, archDrop, true);
    vanShape.lineTo(2.40, 0.34);
    vanShape.quadraticCurveTo(2.54, 0.45, 2.53, 0.72);
    vanShape.quadraticCurveTo(2.50, 1.02, 2.34, 1.14); // короткий полукапот
    vanShape.lineTo(1.98, 1.27);                        // основание лобового
    vanShape.lineTo(1.38, 2.10);                        // заваленная передняя стойка
    vanShape.quadraticCurveTo(1.20, 2.32, 0.86, 2.34);  // переход на высокую крышу
    vanShape.lineTo(-2.34, 2.34);
    vanShape.quadraticCurveTo(-2.51, 2.33, -2.53, 2.16);
    vanShape.lineTo(-2.55, 0.56);
    vanShape.quadraticCurveTo(-2.54, 0.38, -2.46, 0.34);

    const vanGeo = new THREE.ExtrudeGeometry(vanShape, {
      depth: VAN_HULL_DEPTH,
      bevelEnabled: true,
      bevelThickness: VAN_BEVEL_THICK,
      bevelSize: 0.045,
      bevelSegments: 2,
      curveSegments: 10
    });
    vanGeo.translate(0, 0, -VAN_HULL_DEPTH * 0.5);
    vanGeo.rotateY(-Math.PI * 0.5);
    deformVanHull(vanGeo);

    parts.push({
      geo: vanGeo,
      colorFn: (x, y, z, out) => {
        const shade = y < 0.52 ? 0.90 + (y - 0.30) * 0.4 : 1.0;
        const s = clamp(shade, 0.88, 1.0);
        out.setRGB(s, s, s);
      }
    });

    // Продольные рёбра жёсткости на крыше
    [-0.48, -0.16, 0.16, 0.48].forEach((rx) => {
      parts.push({
        geo: makeBox(0.075, 0.026, 3.00, rx, 2.415, -0.78),
        color: 0xf2f5f8
      });
    });

    return mergeColoredGeos(parts);
  }

  function createVanCabinGeo() {
    // Стёкла кабины + светотехника (полная совместимость с оригинальным van.cabin)
    const parts = [];
    const glassShade = (x, y, z, out) => {
      const t = clamp((y - 1.28) / 0.84, 0, 1);
      out.setRGB(
        0.10 + t * 0.07,
        0.15 + t * 0.10,
        0.21 + t * 0.12
      );
    };

    // Лобовое стекло — точно вынесено на +2 см перед плоскостью кузова с фаской (dz=+0.036, dy=+0.026)
    const wBotX = vanSurfaceX(1.32, 2.02) - 0.135;
    const wTopX = vanSurfaceX(2.08, 1.46) - 0.125;
    parts.push({
      geo: createSymmetricLoft([
        [[wBotX, 1.325, 2.015], [wBotX * 0.55, 1.335, 2.055], [0.0, 1.34, 2.068]],
        [[wTopX, 2.075, 1.475], [wTopX * 0.55, 2.095, 1.505], [0.0, 2.10, 1.515]]
      ], true),
      colorFn: glassShade
    });

    // Боковые стёкла передних дверей — посажены ровно на +1.4 см поверх криволинейного борта
    [-1, 1].forEach((side) => {
      const pad = 0.014;
      const bot = [
        [side * (vanSurfaceX(1.22, 1.88) + pad), 1.22, 1.88],
        [side * (vanSurfaceX(1.31, 1.54) + pad), 1.31, 1.54],
        [side * (vanSurfaceX(1.32, 1.02) + pad), 1.32, 1.02]
      ];
      const top = [
        [side * (vanSurfaceX(1.98, 1.50) + pad), 1.98, 1.50],
        [side * (vanSurfaceX(2.04, 1.30) + pad), 2.04, 1.30],
        [side * (vanSurfaceX(2.04, 1.02) + pad), 2.04, 1.02]
      ];
      parts.push({
        geo: createQuadStrip(bot, top, side < 0),
        colorFn: glassShade
      });

      // Крупные современные фары (поверх переднего скоса z ~ 2.57)
      parts.push({
        geo: makeBox(0.35, 0.20, 0.09, side * 0.70, 0.87, 2.525, 0, side * -0.26, 0),
        color: 0xfff3d4
      });
      parts.push({
        geo: makeBox(0.35, 0.03, 0.095, side * 0.70, 0.96, 2.52, 0, side * -0.26, 0),
        color: 0xf2f8ff
      });
      parts.push({
        geo: makeBox(0.08, 0.095, 0.095, side * 0.84, 0.85, 2.47, 0, side * -0.34, 0),
        color: 0xf09c2b
      });

      // Вертикальные задние фонари (вынесены на внешнюю грань кормы z ~ -2.60)
      parts.push({
        geo: makeBox(0.14, 0.44, 0.08, side * 0.86, 0.99, -2.595, 0, side * 0.14, 0),
        color: 0xd92b2b
      });
      parts.push({
        geo: makeBox(0.12, 0.12, 0.085, side * 0.865, 0.87, -2.60, 0, side * 0.14, 0),
        color: 0xf09a28
      });
      parts.push({
        geo: makeBox(0.12, 0.08, 0.085, side * 0.865, 0.77, -2.60, 0, side * 0.14, 0),
        color: 0xeef4fa
      });
    });

    // Верхний центральный стоп-сигнал
    parts.push({
      geo: makeBox(0.30, 0.055, 0.05, 0, 2.27, -2.58),
      color: 0xd92b2b
    });

    return mergeColoredGeos(parts);
  }

  function createVanWheelsGeo() {
    const parts = [];
    appendWheelParts(parts, [
      [-0.915, VAN_WHEEL_R, VAN_FRONT_AXLE],
      [0.915, VAN_WHEEL_R, VAN_FRONT_AXLE],
      [-0.915, VAN_WHEEL_R, VAN_REAR_AXLE],
      [0.915, VAN_WHEEL_R, VAN_REAR_AXLE]
    ], VAN_WHEEL_R, 0.255, 5);
    return mergeColoredGeos(parts);
  }

  function createVanTrimGeo() {
    const parts = [];
    // Реальные передняя и задняя кромки кузова с фаской: +2.575 спереди, -2.595 сзади

    // Тёмное днище и закрытые колёсные ниши
    parts.push({ geo: makeBox(1.32, 0.22, 4.72, 0, 0.36, 0.0), color: 0x16191e });
    parts.push({ geo: makeBox(1.68, 0.50, 1.06, 0, 0.54, VAN_FRONT_AXLE), color: 0x14171c });
    parts.push({ geo: makeBox(1.68, 0.50, 1.06, 0, 0.54, VAN_REAR_AXLE), color: 0x14171c });

    // Передний силовой пластиковый бампер с центральным вырезом-ступенькой и противотуманками
    parts.push({ geo: makeBox(1.82, 0.34, 0.20, 0, 0.46, 2.55), color: 0x252a31 });
    parts.push({ geo: makeBox(1.06, 0.14, 0.09, 0, 0.37, 2.615), color: 0x191d23 });
    [-1, 1].forEach((side) => {
      parts.push({
        geo: makeBox(0.32, 0.33, 0.22, side * 0.87, 0.46, 2.41, 0, side * -0.46, 0),
        color: 0x252a31
      });
      parts.push({
        geo: makeBox(0.14, 0.08, 0.055, side * 0.72, 0.46, 2.605, 0, side * -0.22, 0),
        color: 0x181c21
      });
    });

    // Широкая решётка радиатора (выступает поверх передней грани +2.575)
    parts.push({ geo: makeBox(1.02, 0.34, 0.08, 0, 0.87, 2.565), color: 0x181d23 });
    [0.76, 0.84, 0.92, 1.00].forEach((gy) => {
      parts.push({ geo: makeBox(0.94, 0.025, 0.045, 0, gy, 2.598), color: 0x7e8893 });
    });
    parts.push({ geo: makeCyl(0.066, 0.066, 0.04, 10, 0, 0.88, 2.612, Math.PI * 0.5), color: 0xc2cbd4 });

    // Задний силовой бампер + погрузочная ступенька + выхлопная труба
    parts.push({ geo: makeBox(2.00, 0.28, 0.20, 0, 0.46, -2.595), color: 0x252a31 });
    parts.push({ geo: makeBox(1.22, 0.06, 0.14, 0, 0.56, -2.69), color: 0x383f48 });
    parts.push({ geo: makeCyl(0.042, 0.046, 0.18, 8, 0.60, 0.30, -2.63, Math.PI * 0.5), color: 0x8c96a0 });

    // Номера спереди и сзади
    parts.push({ geo: makeBox(0.48, 0.115, 0.03, 0, 0.51, 2.66), color: 0xe2e7ec });
    parts.push({ geo: makeBox(0.48, 0.115, 0.03, -0.44, 0.78, -2.612), color: 0xd8dfe6 });

    // Задние распашные двери (вертикальный шов, ручка, наружные петли)
    parts.push({ geo: makeBox(0.028, 1.56, 0.03, 0, 1.40, -2.602), color: 0x2d333b });
    parts.push({ geo: makeBox(0.055, 0.14, 0.05, -0.10, 1.12, -2.618), color: 0x20252c });
    [-1, 1].forEach((side) => {
      parts.push({ geo: makeBox(0.055, 0.08, 0.05, side * 0.94, 1.88, -2.585), color: 0x262c34 });
      parts.push({ geo: makeBox(0.055, 0.08, 0.05, side * 0.96, 0.86, -2.595), color: 0x262c34 });
    });

    // Бортовые элементы — все X-координаты вычисляются точно по vanSurfaceX
    [-1, 1].forEach((side) => {
      const moldX = vanSurfaceX(0.50, -0.02) + 0.012;
      const rearMoldX = vanSurfaceX(0.50, -2.32) + 0.012;
      const doorSeamX = vanSurfaceX(1.24, 0.98) + 0.006;
      const handleX = vanSurfaceX(1.08, 1.08) + 0.012;

      // Широкий защитный пластиковый молдинг по низу кузова
      parts.push({ geo: makeBox(0.05, 0.24, 2.38, side * moldX, 0.50, -0.01), color: 0x282d35 });
      parts.push({ geo: makeBox(0.05, 0.22, 0.40, side * rearMoldX, 0.50, -2.32), color: 0x282d35 });

      // Пластиковые расширители колёсных арок (5 сегментов по дуге)
      [VAN_FRONT_AXLE, VAN_REAR_AXLE].forEach((az) => {
        const segs = 5;
        for (let k = 0; k < segs; k++) {
          const a0 = 0.16 + (k / segs) * (Math.PI - 0.32);
          const a1 = 0.16 + ((k + 1) / segs) * (Math.PI - 0.32);
          const am = (a0 + a1) * 0.5;
          const r = 0.465;
          const ay = 0.39 + Math.sin(am) * r;
          const azPos = az + Math.cos(am) * r;
          const axPos = vanSurfaceX(ay, azPos) + 0.012;
          parts.push({
            geo: makeBox(0.075, 0.072, 0.24, side * axPos, ay, azPos, am - Math.PI * 0.5, 0, 0),
            color: 0x262b32
          });
        }
      });

      // Высокое коммерческое зеркало на двойных кронштейнах
      const mirrorBaseX = vanSurfaceX(1.42, 1.72);
      parts.push({
        geo: makeStrut([side * mirrorBaseX, 1.48, 1.70], [side * (mirrorBaseX + 0.18), 1.56, 1.74], 0.018, 0.020, 6),
        color: 0x22272e
      });
      parts.push({
        geo: makeStrut([side * (mirrorBaseX + 0.01), 1.32, 1.74], [side * (mirrorBaseX + 0.18), 1.38, 1.74], 0.018, 0.020, 6),
        color: 0x22272e
      });
      parts.push({
        geo: makeBox(0.11, 0.32, 0.14, side * (mirrorBaseX + 0.19), 1.48, 1.74, 0, side * -0.10, 0),
        color: 0x232830
      });
      parts.push({
        geo: makeBox(0.085, 0.27, 0.02, side * (mirrorBaseX + 0.19), 1.48, 1.67, 0, side * -0.10, 0),
        color: 0x8ea0b2
      });

      // Шов двери кабины, ручка, боковой маркер
      parts.push({ geo: makeBox(0.02, 1.46, 0.02, side * doorSeamX, 1.24, 0.98), color: 0x353c45 });
      parts.push({ geo: makeBox(0.04, 0.13, 0.055, side * handleX, 1.08, 1.08), color: 0x20252c });
      parts.push({ geo: makeBox(0.03, 0.045, 0.11, side * (moldX + 0.015), 0.52, 0.12), color: 0xeb9b2d });
    });

    // Направляющая сдвижной грузовой двери и её ручка (по правому борту)
    const railX = vanSurfaceX(1.22, -0.78) + 0.010;
    const slideSeamX = vanSurfaceX(1.24, -0.22) + 0.006;
    const slideHandleX = vanSurfaceX(1.08, 0.84) + 0.012;
    parts.push({ geo: makeBox(0.032, 0.045, 1.76, -railX, 1.22, -0.78), color: 0x2d343d });
    parts.push({ geo: makeBox(0.02, 1.44, 0.02, -slideSeamX, 1.24, -0.22), color: 0x353c45 });
    parts.push({ geo: makeBox(0.04, 0.13, 0.055, -slideHandleX, 1.08, 0.84), color: 0x20252c });

    // 3 янтарных габаритных огня на лбу высокой крыши
    [-0.42, 0, 0.42].forEach((gx) => {
      parts.push({ geo: makeBox(0.08, 0.032, 0.045, gx, 2.26, 1.32), color: 0xf2a134 });
    });

    return mergeColoredGeos(parts);
  }

  PVO.createCityVehicleModels = function () {
    return {
      carPalette: [
        0xdce2e8, 0x9aa4b0, 0x49525c, 0x272c34, 0x294c78,
        0x8c2b30, 0x2e5742, 0xc7b9a2, 0xd9a83b, 0x587694, 0xb03a34
      ],
      vanPalette: [0xe8edf2, 0x3b6790, 0x3a6e54, 0xd8a846, 0xb84c3a],
      car: {
        body: createCarBodyGeo(),
        cabin: createCarCabinGeo(),
        wheels: createCarWheelsGeo(),
        trim: createCarTrimGeo()
      },
      van: {
        body: createVanBodyGeo(),
        cabin: createVanCabinGeo(),
        wheels: createVanWheelsGeo(),
        trim: createVanTrimGeo()
      }
    };
  };
})(window.PVO);