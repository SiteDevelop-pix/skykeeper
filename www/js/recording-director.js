window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  if (!PVO.recordingMode) return;

  const locations = {
    outpost: { label: 'ШТАТНАЯ ПОЗИЦИЯ' }
  };
  const vehicleNames = {
    standard: 'ТАКТИЧЕСКИЙ ПИКАП',
    newYearPickup: 'НОВОГОДНИЙ ПИКАП',
    armored: 'БРОНЕПИКАП',
    heavyTactical: 'ТЯЖЁЛЫЙ ПИКАП',
    landtrek: 'LANDTREK',
    kraz6322: 'КрАЗ-6322',
    strela10: 'ЗРК «СТРЕЛА-10»'
  };
  const weaponNames = {
    machinegun: 'ПУЛЕМЁТ',
    machinegun2: 'СПАРЕННАЯ УСТАНОВКА',
    browning: 'BROWNING M2',
    zrk2m: 'ЗРК-2М'
  };
  const cameraNames = {
    sight: 'КАМЕРА ОТ ПРИЦЕЛА',
    thirdPerson: 'КАМЕРА ОТ ТРЕТЬЕГО ЛИЦА',
    impact: 'ВСПЫШКА ПОПАДАНИЯ',
    fall: 'СЛЕЖЕНИЕ ЗА ПАДЕНИЕМ ЦЕЛИ',
    droneDive: 'КАМЕРА ПИКИРУЮЩЕГО ДРОНА'
  };
  const systemNames = {
    zrk2m: 'ЗРК-2М',
    strela10: 'ЗРК «СТРЕЛА-10»'
  };
  const dayParts = {
    dawn: { label: 'РАССВЕТ', time: 0.23 },
    morning: { label: 'УТРО', time: 0.32 },
    noon: { label: 'ДЕНЬ', time: 0.50 },
    afternoon: { label: 'ПОСЛЕ ПОЛУДНЯ', time: 0.61 },
    sunset: { label: 'ЗАКАТ', time: 0.73 },
    dusk: { label: 'СУМЕРКИ', time: 0.81 },
    night: { label: 'НОЧЬ', time: 0.94 }
  };
  const allowedVehicles = Object.keys(vehicleNames);
  const allowedWeapons = Object.keys(weaponNames);
  const cameraLookAt = new THREE.Vector3();
  const truckPosition = new THREE.Vector3();
  const targetPosition = new THREE.Vector3();
  const aimOrigin = new THREE.Vector3();
  const localOrigin = new THREE.Vector3();
  const localAim = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  let currentScenario = null;
  let clipStartedAt = 0;

  const status = {
    phase: 'ready',
    error: null,
    file: null,
    kills: 0,
    targetImpacts: 0,
    rocketShots: 0,
    shotsFired: 0
  };

  function keepCameraAboveTerrain(position, clearance) {
    const groundY = PVO.getTerrainSurfaceHeight(position.x, position.z);
    if (Number.isFinite(groundY)) position.y = Math.max(position.y, groundY + clearance);
    return position;
  }

  function localPoint(position) {
    const aimFrame = PVO.turretBase || PVO.pickupGroup;
    return aimFrame.worldToLocal(position.clone());
  }

  function getNearestTarget() {
    const targets = PVO.getRecordingDrones ? PVO.getRecordingDrones() : [];
    if (!targets.length || !PVO.pickupGroup) return null;
    PVO.pickupGroup.getWorldPosition(truckPosition);
    let nearest = null;
    let nearestDistance = Infinity;
    targets.filter(target => !target.dying).forEach(target => {
      const distance = target.pos.distanceToSquared(truckPosition);
      if (distance < nearestDistance) {
        nearest = target;
        nearestDistance = distance;
      }
    });
    return nearest;
  }

  function aimAtTarget(target, elapsed) {
    const state = PVO.state;
    if (!target || !PVO.pickupGroup || !PVO.turretYaw || !PVO.turretPitch) {
      state.firing = false;
      return;
    }

    PVO.pickupGroup.getWorldPosition(truckPosition);
    const zrkSelected = PVO.isZRKSelected();
    if (zrkSelected) {
      targetPosition.copy(target.pos);
    } else {
      const distance = target.pos.distanceTo(truckPosition);
      const flightTime = Math.min(1, distance / 430);
      targetPosition.copy(target.pos).addScaledVector(target.vel, flightTime);
      targetPosition.y += 6.75 * flightTime * flightTime;
    }

    if (currentScenario.outcome === 'miss' && !zrkSelected) {
      const missSide = new THREE.Vector3(-target.vel.z, 0, target.vel.x).normalize();
      targetPosition.addScaledVector(missSide, 18);
    }

    PVO.turretYaw.getWorldPosition(aimOrigin);
    localOrigin.copy(localPoint(aimOrigin));
    localAim.copy(localPoint(targetPosition)).sub(localOrigin);
    const strelaSelected = PVO.activeVehicleId === 'strela10';
    const yaw = strelaSelected
      ? Math.atan2(localAim.x, localAim.z)
      : Math.atan2(-localAim.x, -localAim.z);
    const leveledAim = localAim.clone().applyAxisAngle(up, -yaw);
    state.targetYaw = yaw;
    state.targetPitch = Math.atan2(leveledAim.y, strelaSelected ? leveledAim.z : -leveledAim.z);
    state.firing = !zrkSelected && currentScenario.camera !== 'droneDive' &&
      elapsed % 4.2 < 2.4;
  }

  function updateCamera(dt, target, elapsed) {
    const camera = PVO.camera;
    const pickup = PVO.pickupGroup;
    if (!camera || !pickup) return;

    if (currentScenario.camera === 'sight') return;
    if (currentScenario.camera === 'fall') {
      const drones = PVO.getRecordingDrones ? PVO.getRecordingDrones() : [];
      const falling = drones.find(drone => drone.dying) ||
        (currentScenario.fallingDrone && currentScenario.fallingDrone.alive
          ? currentScenario.fallingDrone
          : null);
      if (!falling) {
        if (currentScenario.fallingDrone) {
          currentScenario.fallingDrone = null;
          PVO.attachCameraToTurret();
          PVO.state.zoomed = true;
        }
        return;
      }

      currentScenario.fallingDrone = falling;
      if (camera.parent !== PVO.scene) {
        if (camera.parent) camera.parent.remove(camera);
        PVO.scene.add(camera);
      }
      const direction = falling.vel.clone().normalize();
      const side = new THREE.Vector3().crossVectors(up, direction).normalize();
      const followPosition = falling.pos.clone()
        .addScaledVector(direction, -7)
        .addScaledVector(side, 2.2)
        .addScaledVector(up, 2.8);
      camera.position.lerp(followPosition, 1 - Math.exp(-4 * dt));
      keepCameraAboveTerrain(camera.position, 6);
      camera.lookAt(falling.pos);
      camera.fov = THREE.MathUtils.lerp(camera.fov, 58, 1 - Math.exp(-3 * dt));
      camera.updateProjectionMatrix();
      return;
    }

    pickup.getWorldPosition(truckPosition);
    if (currentScenario.camera === 'droneDive') {
      const drones = PVO.getRecordingDrones ? PVO.getRecordingDrones() : [];
      const impactAge = currentScenario.lastTargetImpact
        ? (performance.now() - currentScenario.lastTargetImpact.time) / 1000
        : Infinity;
      if (impactAge < 2.8) {
        const impactPosition = currentScenario.lastTargetImpact.position;
        const impactViewPosition = impactPosition.clone().add(new THREE.Vector3(0, 20, 12));
        camera.position.copy(keepCameraAboveTerrain(impactViewPosition, 7));
        camera.lookAt(impactPosition);
      } else {
        const attacker = drones.find(drone => drone.alive && drone.mode === 'attack');
        if (attacker) {
          const direction = attacker.vel.clone().normalize();
          const followPosition = attacker.pos.clone()
            .addScaledVector(direction, -10)
            .add(new THREE.Vector3(0, 20, 0));
          keepCameraAboveTerrain(followPosition, 7);
          camera.position.lerp(followPosition, 1 - Math.exp(-4 * dt));
          cameraLookAt.copy(truckPosition).add(new THREE.Vector3(0, 2, 0));
          camera.lookAt(cameraLookAt);
        } else {
          const overviewPosition = truckPosition.clone().add(new THREE.Vector3(0, 55, 24));
          keepCameraAboveTerrain(overviewPosition, 12);
          camera.position.lerp(overviewPosition, 1 - Math.exp(-2.2 * dt));
          cameraLookAt.copy(truckPosition).add(new THREE.Vector3(0, 2, 0));
          camera.lookAt(cameraLookAt);
        }
      }
      keepCameraAboveTerrain(camera.position, 6);
      camera.fov = 65;
      camera.updateProjectionMatrix();
      return;
    }

    const heading = new THREE.Vector3(0, 0, 1)
      .applyQuaternion(pickup.getWorldQuaternion(new THREE.Quaternion()));
    const side = new THREE.Vector3(1, 0, 0)
      .applyQuaternion(pickup.getWorldQuaternion(new THREE.Quaternion()));
    if (currentScenario.system && currentScenario.camera === 'thirdPerson') {
      if (target) {
        const direction = target.pos.clone().sub(truckPosition).normalize();
        const thirdPersonPosition = truckPosition.clone()
          .addScaledVector(direction, -18)
          .addScaledVector(side, 12)
          .add(new THREE.Vector3(0, 10, 0));
        keepCameraAboveTerrain(thirdPersonPosition, 6);
        camera.position.lerp(thirdPersonPosition, 1 - Math.exp(-2.6 * dt));
        cameraLookAt.copy(target.pos);
      } else {
        const thirdPersonPosition = truckPosition.clone()
          .addScaledVector(heading, 14)
          .addScaledVector(side, 12)
          .add(new THREE.Vector3(0, 10, 0));
        keepCameraAboveTerrain(thirdPersonPosition, 6);
        camera.position.lerp(thirdPersonPosition, 1 - Math.exp(-2.6 * dt));
        cameraLookAt.copy(truckPosition).add(new THREE.Vector3(0, 2, 0));
      }
      keepCameraAboveTerrain(camera.position, 5);
      camera.lookAt(cameraLookAt);
      camera.fov = 52;
      camera.updateProjectionMatrix();
      return;
    }
    const impactAge = currentScenario.lastKill
      ? (performance.now() - currentScenario.lastKill.time) / 1000
      : Infinity;
    if (currentScenario.camera === 'impact' && impactAge < 2.8) {
      const impactPosition = currentScenario.lastKill.position;
      const direction = impactPosition.clone().sub(truckPosition).normalize();
      const impactViewPosition = impactPosition.clone()
        .addScaledVector(direction, -8)
        .addScaledVector(side, 12)
        .add(new THREE.Vector3(0, 8, 0));
      camera.position.copy(keepCameraAboveTerrain(impactViewPosition, 6));
      camera.lookAt(impactPosition);
      camera.fov = 52;
      camera.updateProjectionMatrix();
      return;
    }

    let desiredPosition;

    if (elapsed < 6 || !target) {
      desiredPosition = truckPosition.clone()
        .addScaledVector(heading, 18)
        .addScaledVector(side, 10)
        .add(new THREE.Vector3(0, 8, 0));
      cameraLookAt.copy(truckPosition).add(new THREE.Vector3(0, 2.2, 0));
    } else {
      const direction = target.pos.clone().sub(truckPosition).normalize();
      const cameraDistance = elapsed < 15 ? 24 : 15;
      desiredPosition = truckPosition.clone()
        .addScaledVector(direction, -cameraDistance)
        .addScaledVector(side, 12)
        .add(new THREE.Vector3(0, 9, 0));
      cameraLookAt.copy(target.pos).lerp(truckPosition, elapsed < 15 ? 0.18 : 0.08);
    }

    const blend = 1 - Math.exp(-1.8 * dt);
    keepCameraAboveTerrain(desiredPosition, 5);
    camera.position.lerp(desiredPosition, blend);
    keepCameraAboveTerrain(camera.position, 5);
    camera.lookAt(cameraLookAt);
    camera.fov = THREE.MathUtils.lerp(camera.fov, 52, blend);
    camera.updateProjectionMatrix();
  }

  function prepareScenario(scenario) {
    const validSystem = !scenario || !scenario.system ||
      (scenario.system === 'zrk2m' && scenario.weapon === 'zrk2m' && scenario.vehicle !== 'strela10') ||
      (scenario.system === 'strela10' && scenario.vehicle === 'strela10');
    if (!scenario || !locations[scenario.location] || !dayParts[scenario.dayPart] ||
        !allowedVehicles.includes(scenario.vehicle) || !allowedWeapons.includes(scenario.weapon) ||
        !['hit', 'miss'].includes(scenario.outcome) ||
        !Object.prototype.hasOwnProperty.call(cameraNames, scenario.camera) || !validSystem) {
      throw new Error('Сценарий записи содержит неподдерживаемые параметры.');
    }
    if (!PVO.profile || !PVO.state || !PVO.scene || !PVO.pickupGroup) {
      throw new Error('Игровая сцена ещё не готова к записи.');
    }

    if (PVO.state.missionStarted) {
      PVO.state.dead = false;
      PVO.endMission('recording-reset');
    }
    PVO.state.dead = false;
    PVO.state.missionStarted = false;
    PVO.state.playing = false;
    PVO.state.firing = false;
    PVO.state.zoomed = false;
    PVO.saveProfile = function () {};

    PVO.profile.ownedVehicles = allowedVehicles.slice();
    PVO.profile.ownedWeapons = allowedWeapons.slice();
    PVO.profile.selectedVehicle = scenario.vehicle;
    PVO.profile.selectedWeapon = scenario.weapon;
    PVO.profile.selectedAmmoType = '12-7x108';
    PVO.profile.ammoStock = { '12-7x108': 100000 };
    PVO.profile.zrkRocketStock = 100;
    PVO.profile.strela10RocketStock = 100;
    PVO.profile.settings.difficulty = 'hard';
    PVO.profile.settings.volume = 100;

    if (PVO.ui.hideShiftResults) PVO.ui.hideShiftResults();
    PVO.applySelectedVehicle(true);

    PVO.dayNight.setEnabled(true);
    PVO.dayNight.setPaused(true);
    PVO.dayNight.setTime(dayParts[scenario.dayPart].time);

    PVO.profile.settings.quality = 'high';
    PVO.profile.settings.drawDistance = 'far';
    if (PVO.applyGraphicsSettings) PVO.applyGraphicsSettings();
    PVO.renderer.setPixelRatio(1);
    PVO.renderer.setSize(1280, 720, false);

    currentScenario = {
      ...scenario,
      locationLabel: location.label,
      dayPartLabel: dayParts[scenario.dayPart].label,
      vehicleLabel: vehicleNames[scenario.vehicle],
      weaponLabel: weaponNames[scenario.weapon],
      systemLabel: scenario.system ? systemNames[scenario.system] : null,
      cameraLabel: cameraNames[scenario.camera],
      fallingDrone: null,
      lastKill: null,
      lastTargetImpact: null,
      zrkFired: false
    };
  }

  async function beginScenario(scenario) {
    prepareScenario(scenario);
    if (PVO.sound && PVO.sound.init) PVO.sound.init();
    await Promise.all([
      PVO.preloadGeran2 ? PVO.preloadGeran2() : Promise.resolve(),
      PVO.preloadGeran4 ? PVO.preloadGeran4() : Promise.resolve()
    ]);

    if (!PVO.startMission('hard', '12-7x108')) {
      throw new Error('Не удалось запустить игровую смену для записи.');
    }
    PVO.state.playing = true;
    PVO.state.firing = false;
    PVO.state.zoomed = true;
    PVO.ui.overlay.style.display = 'none';
    PVO.ui.hud.style.display = 'block';

    if (scenario.camera !== 'sight' && scenario.camera !== 'fall') {
      if (PVO.camera.parent) PVO.camera.parent.remove(PVO.camera);
      PVO.scene.add(PVO.camera);
      PVO.camera.position.copy(PVO.pickupGroup.position).add(new THREE.Vector3(0, 8, 20));
      keepCameraAboveTerrain(PVO.camera.position, 6);
      PVO.camera.lookAt(PVO.pickupGroup.position);
      PVO.camera.fov = 52;
      PVO.camera.updateProjectionMatrix();
    }

    status.phase = 'recording';
    status.error = null;
    status.file = null;
    status.kills = 0;
    status.targetImpacts = 0;
    status.rocketShots = 0;
    status.shotsFired = 0;
    clipStartedAt = performance.now();
    PVO.recordingDirector.cameraMode = scenario.camera;
    PVO.recordingDirector.flightPattern = scenario.flightPattern || 'single';
    PVO.recordingDirector.active = true;
  }

  function drawOverlay(context, width, height, elapsed) {
    context.fillStyle = 'rgba(5, 10, 14, 0.76)';
    context.fillRect(0, 0, width, 76);
    context.fillStyle = '#e7edf2';
    context.font = 'bold 16px Segoe UI, sans-serif';
    context.fillText('SKY KEEPER  /  РЕЖИССЁРСКАЯ ЗАПИСЬ', 32, 31);
    context.font = '12px Segoe UI, sans-serif';
    context.fillStyle = '#b7c5cf';
    context.fillText(
      `${currentScenario.vehicleLabel}  ·  ${currentScenario.systemLabel || currentScenario.weaponLabel}  ·  ${currentScenario.locationLabel}  ·  ${currentScenario.dayPartLabel}  ·  ${currentScenario.cameraLabel}`,
      32,
      55
    );

    if (currentScenario.camera === 'sight' ||
        (currentScenario.camera === 'fall' && !currentScenario.fallingDrone)) {
      context.strokeStyle = 'rgba(232, 241, 247, 0.72)';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(width / 2 - 9, height / 2);
      context.lineTo(width / 2 + 9, height / 2);
      context.moveTo(width / 2, height / 2 - 9);
      context.lineTo(width / 2, height / 2 + 9);
      context.stroke();
    }

    context.fillStyle = 'rgba(5, 10, 14, 0.72)';
    context.fillRect(32, height - 48, 280, 28);
    context.fillStyle = '#e7edf2';
    context.font = '12px Segoe UI, sans-serif';
    const outcomeText = PVO.state.kills > 0 || status.targetImpacts > 0
      ? 'ЦЕЛЬ ПОРАЖЕНА'
      : currentScenario.outcome === 'hit' ? 'ЦЕЛЬ НЕ ПОРАЖЕНА' : 'ПРОМАХ / ПРОЛЁТ';
    context.fillText(
      `${outcomeText}  ·  СБИТО: ${PVO.state.kills}  ·  УДАРОВ ПО ЦЕЛИ: ${status.targetImpacts}  ·  ${elapsed.toFixed(1)} сек`,
      44,
      height - 29
    );
    context.fillStyle = 'rgba(255,255,255,0.22)';
    context.fillRect(0, height - 4, width, 4);
    context.fillStyle = '#d5a649';
    context.fillRect(0, height - 4, width * Math.min(1, elapsed / currentScenario.duration), 4);
  }

  async function capture(scenario, duration, uploadUrl, token, filename) {
    status.phase = 'starting';
    status.error = null;
    try {
      await beginScenario(scenario);
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const context = canvas.getContext('2d', { alpha: false });
      if (!context || !canvas.captureStream || !window.MediaRecorder) {
        throw new Error('Браузер не поддерживает запись WebM из Canvas.');
      }

      const mimeType = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm'
      ].find(type => MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw new Error('В этом браузере нет подходящего WebM-кодека.');

      const videoStream = canvas.captureStream(60);
      const videoTrack = videoStream.getVideoTracks()[0];
      const frameRate = videoTrack && videoTrack.getSettings().frameRate;
      if (frameRate && frameRate < 59) {
        throw new Error(`Браузер выдал ${frameRate} кадр/с вместо 60.`);
      }
      if (!PVO.sound || !PVO.sound.getRecordingStream) {
        throw new Error('В игре недоступен аудиопоток для записи.');
      }
      const audioStream = PVO.sound.getRecordingStream();
      const audioTracks = audioStream ? audioStream.getAudioTracks() : [];
      if (!audioTracks.length) throw new Error('Аудиодорожка игры не создана.');
      const stream = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...audioTracks
      ]);
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 16000000
      });
      const chunks = [];
      const stopped = new Promise((resolve, reject) => {
        recorder.addEventListener('dataavailable', event => {
          if (event.data && event.data.size) chunks.push(event.data);
        });
        recorder.addEventListener('error', event => {
          reject(event.error || new Error('Ошибка записи браузера.'));
        }, { once: true });
        recorder.addEventListener('stop', () => resolve(new Blob(chunks, { type: mimeType })), { once: true });
      });

      let lastFrameAt = 0;
      let capturedFrames = 0;
      const draw = now => {
        if (recorder.state !== 'recording') return;
        if (now - lastFrameAt >= 1000 / 60) {
          context.drawImage(PVO.canvas, 0, 0, canvas.width, canvas.height);
          drawOverlay(context, canvas.width, canvas.height, (performance.now() - clipStartedAt) / 1000);
          lastFrameAt = now;
          capturedFrames++;
        }
        requestAnimationFrame(draw);
      };
      context.drawImage(PVO.canvas, 0, 0, canvas.width, canvas.height);
      drawOverlay(context, canvas.width, canvas.height, 0);
      const recordingStartedAt = performance.now();
      recorder.start(1000);
      requestAnimationFrame(draw);
      await new Promise(resolve => window.setTimeout(resolve, duration * 1000));
      recorder.stop();
      const rawBlob = await stopped;
      const captureDurationMs = performance.now() - recordingStartedAt;
      videoStream.getTracks().forEach(track => track.stop());
      if (rawBlob.size < 1000) throw new Error('Браузер создал пустой видеопоток.');
      if (!window.ysFixWebmDuration) {
        throw new Error('Не загружен модуль исправления длительности WebM.');
      }
      const blob = await window.ysFixWebmDuration(
        rawBlob,
        captureDurationMs,
        { logger: false }
      );
      if (blob.size < 1000) throw new Error('Не удалось финализировать WebM.');
      const actualFrameRate = capturedFrames * 1000 / captureDurationMs;
      status.fps = Math.round(actualFrameRate * 10) / 10;

      const response = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'Content-Type': mimeType,
          'X-Capture-Token': token,
          'X-Capture-File': filename
        },
        body: blob
      });
      if (!response.ok) {
        const message = await response.text();
        throw new Error(`Сервер не сохранил ролик: ${message || response.status}`);
      }

      status.phase = 'complete';
      status.file = filename;
      status.kills = PVO.state.kills;
      status.shotsFired = PVO.state.shotCounter;
      status.bytes = blob.size;
      return {
        file: filename,
        kills: status.kills,
        targetImpacts: status.targetImpacts,
        rocketShots: status.rocketShots,
        shotsFired: PVO.state.shotCounter,
        bytes: blob.size
      };
    } catch (error) {
      status.phase = 'error';
      status.error = error && error.message ? error.message : String(error);
      throw error;
    } finally {
      PVO.recordingDirector.active = false;
      PVO.state.firing = false;
      if (PVO.sound && PVO.sound.stopAll) PVO.sound.stopAll();
      if (PVO.state.missionStarted && !PVO.state.dead) PVO.endMission('recording-finished');
    }
  }

  PVO.recordingDirector = {
    active: false,
    status,
    cameraMode: 'sight',
    flightPattern: 'single',
    noteDroneKill(drone) {
      if (!this.active || !currentScenario || !drone || !drone.pos) return;
      currentScenario.lastKill = {
        position: drone.pos.clone(),
        time: performance.now()
      };
    },
    noteDroneTargetImpact(drone) {
      if (!this.active || !currentScenario || !drone || !drone.pos) return;
      currentScenario.lastTargetImpact = {
        position: drone.pos.clone(),
        time: performance.now()
      };
      status.targetImpacts++;
    },
    update(dt) {
      if (!currentScenario || status.phase !== 'recording') return;
      const elapsed = (performance.now() - clipStartedAt) / 1000;
      if (PVO.state.wave > 0 && PVO.state.dronesToSpawn > 0 &&
          (!PVO.getRecordingDrones || !PVO.getRecordingDrones().length) &&
          PVO.state.spawnTimer > 0.35) {
        PVO.state.spawnTimer = 0.35;
      }
      const target = getNearestTarget();
      aimAtTarget(target, elapsed);
      if (currentScenario.system && !currentScenario.zrkFired && elapsed > 1.5 &&
          PVO.zrkMission && PVO.zrkMission.lockedTarget && PVO.fireZRK) {
        currentScenario.zrkFired = PVO.fireZRK();
        if (currentScenario.zrkFired) status.rocketShots++;
      }
      updateCamera(dt, target, elapsed);
    },
    capture,
    ready: true
  };
})(window.PVO);
