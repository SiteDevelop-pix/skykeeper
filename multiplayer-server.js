'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { WebSocketServer, WebSocket } = require('ws');

const ROOT = path.join(__dirname, 'www');
const HOST = process.env.HOST || process.env.MULTIPLAYER_HOST || '0.0.0.0';
const PORT = Number(process.env.PORT || process.env.MULTIPLAYER_PORT) || 8001;
const ROOM_CAPACITY = 2;
const PLAYER_TIMEOUT_MS = 8000;
const ROOM_EVENT_LIMIT = 512;
const rooms = new Map();
const roomSockets = new Map();

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.gltf': 'model/gltf+json',
  '.html': 'text/html; charset=utf-8',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp'
};

function sendJson(response, status, value) {
  response.writeHead(status, {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8'
  });
  response.end(JSON.stringify(value));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.setEncoding('utf8');
    request.on('data', chunk => {
      body += chunk;
      if (body.length > 65_536) {
        reject(new Error('Request body is too large.'));
        request.destroy();
      }
    });
    request.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch {
        reject(new Error('Request body must be valid JSON.'));
      }
    });
    request.on('error', reject);
  });
}

function createRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = Array.from(crypto.randomBytes(5), byte => alphabet[byte % alphabet.length]).join('');
  } while (rooms.has(code));
  return code;
}

function removePlayer(roomCode, playerId) {
  const room = rooms.get(roomCode);
  if (!room) return;
  room.players.delete(playerId);
  if (room.players.size === 0) {
    rooms.delete(roomCode);
    return;
  }
  if (room.hostId === playerId) {
    room.hostId = room.players.keys().next().value;
  }
  room.gameState = null;
  room.events.length = 0;
  room.startedAt = null;
  room.players.forEach(player => { player.ready = false; });
}

function getRoomPlayer(roomCode, playerId) {
  const room = rooms.get(roomCode);
  const player = room && room.players.get(playerId);
  if (!room || !player) return null;
  player.lastSeen = Date.now();
  return { room, player };
}

function cleanRoom(roomCode, room) {
  const now = Date.now();
  const previousSize = room.players.size;
  for (const [playerId, player] of room.players) {
    if (now - player.lastSeen > PLAYER_TIMEOUT_MS) {
      room.players.delete(playerId);
    }
  }
  if (room.players.size !== previousSize) {
    if (room.players.size && !room.players.has(room.hostId)) {
      room.hostId = room.players.keys().next().value;
    }
    room.gameState = null;
    room.events.length = 0;
    room.startedAt = null;
    room.players.forEach(player => { player.ready = false; });
  }
  if (room.players.size === 0) rooms.delete(roomCode);
}

function finiteValues(values, limit = 10_000) {
  return values.every(value => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit);
}

function normalizeRoomEvent(event) {
  if (!event || typeof event !== 'object' || !event.data || typeof event.data !== 'object') return null;
  const data = event.data;
  if (event.type === 'shot') {
    const values = ['x', 'y', 'z', 'dx', 'dy', 'dz'].map(key => data[key]);
    if (!finiteValues(values) || !['bullet', 's60-shell', 'missile'].includes(data.kind) ||
        typeof data.tracer !== 'boolean' || typeof data.ammoType !== 'string' ||
        !/^[a-z0-9-]{1,32}$/.test(data.ammoType)) return null;
    if (data.kind === 'missile' &&
        (typeof data.hit !== 'boolean' ||
         (data.hit && (!Number.isSafeInteger(data.targetId) || data.targetId < 1)))) return null;
    return {
      type: 'shot',
      data: {
        kind: data.kind,
        x: data.x, y: data.y, z: data.z,
        dx: data.dx, dy: data.dy, dz: data.dz,
        tracer: data.tracer,
        ammoType: data.ammoType,
        hit: data.kind === 'missile' && data.hit,
        targetId: data.kind === 'missile' && data.hit ? data.targetId : null
      }
    };
  }
  if (event.type === 'explosion') {
    if (!finiteValues([data.x, data.y, data.z]) || typeof data.midAir !== 'boolean') return null;
    return { type: 'explosion', data: { x: data.x, y: data.y, z: data.z, midAir: data.midAir } };
  }
  if (event.type === 'kill') {
    if (!Number.isSafeInteger(data.droneId) || data.droneId < 1 ||
        !finiteValues([data.x, data.y, data.z])) return null;
    return {
      type: 'kill',
      data: { droneId: data.droneId, x: data.x, y: data.y, z: data.z }
    };
  }
  return null;
}

function normalizeGameState(gameState) {
  if (!gameState || typeof gameState !== 'object' ||
      typeof gameState.missionStarted !== 'boolean' ||
      !Number.isSafeInteger(gameState.wave) || gameState.wave < 0 ||
      !Number.isSafeInteger(gameState.kills) || gameState.kills < 0 ||
      !Number.isSafeInteger(gameState.earnings) || gameState.earnings < 0 ||
      !Number.isSafeInteger(gameState.missed) || gameState.missed < 0 ||
      typeof gameState.health !== 'number' || !Number.isFinite(gameState.health) ||
      !Number.isSafeInteger(gameState.dronesToSpawn) || gameState.dronesToSpawn < 0 ||
      !Array.isArray(gameState.drones) || gameState.drones.length > 64) return null;

  const drones = [];
  for (const drone of gameState.drones) {
    if (!drone || !Number.isSafeInteger(drone.id) || drone.id < 1 ||
        !finiteValues([
          drone.x, drone.y, drone.z, drone.vx, drone.vy, drone.vz,
          drone.hp, drone.maxHp, drone.rotationX, drone.rotationY, drone.rotationZ,
          drone.spinRate, drone.speed, drone.phase
        ]) ||
        typeof drone.dying !== 'boolean' || typeof drone.burning !== 'boolean' ||
        !['flyby', 'weave', 'attack'].includes(drone.mode)) return null;
    drones.push({
      id: drone.id,
      x: drone.x, y: drone.y, z: drone.z,
      vx: drone.vx, vy: drone.vy, vz: drone.vz,
      hp: drone.hp, maxHp: drone.maxHp,
      rotationX: drone.rotationX, rotationY: drone.rotationY, rotationZ: drone.rotationZ,
      spinRate: drone.spinRate, speed: drone.speed, phase: drone.phase,
      dying: drone.dying, burning: drone.burning, mode: drone.mode
    });
  }

  return {
    missionStarted: gameState.missionStarted,
    wave: gameState.wave,
    kills: gameState.kills,
    earnings: gameState.earnings,
    missed: gameState.missed,
    health: Math.max(0, Math.min(100, gameState.health)),
    dronesToSpawn: gameState.dronesToSpawn,
    drones
  };
}

function broadcastRoom(roomCode, room) {
  const sockets = roomSockets.get(roomCode);
  if (!sockets) return;
  for (const [playerId, socket] of sockets) {
    if (socket.readyState !== WebSocket.OPEN) continue;
    socket.send(JSON.stringify({
      type: 'snapshot',
      snapshot: createRoomSnapshot(roomCode, room, playerId, 0)
    }));
  }
}

function validatePlayerState(state) {
  if (!state || typeof state !== 'object') return null;
  const values = ['x', 'y', 'z', 'yaw'].map(key => state[key]);
  if (values.some(value => typeof value !== 'number' || !Number.isFinite(value)) ||
      values.slice(0, 3).some(value => Math.abs(value) > 10_000)) return null;
  const pickup = state.pickup;
  if (!pickup || ['x', 'y', 'z', 'yaw'].some(key =>
      typeof pickup[key] !== 'number' || !Number.isFinite(pickup[key]) ||
      (key !== 'yaw' && Math.abs(pickup[key]) > 10_000))) return null;
  return {
    x: state.x,
    y: state.y,
    z: state.z,
    yaw: state.yaw,
    pickup: {
      x: pickup.x,
      y: pickup.y,
      z: pickup.z,
      yaw: pickup.yaw
    },
    mode: ['walking', 'turret', 'vehicle'].includes(state.mode) ? state.mode : 'walking',
    vehicle: typeof state.vehicle === 'string' && state.vehicle.length <= 32 ? state.vehicle : 'standard',
    weapon: typeof state.weapon === 'string' && state.weapon.length <= 32 ? state.weapon : 'machinegun',
    vx: typeof state.vx === 'number' && Number.isFinite(state.vx) ? state.vx : 0,
    vy: typeof state.vy === 'number' && Number.isFinite(state.vy) ? state.vy : 0,
    updatedAt: Date.now()
  };
}

function createRoomSnapshot(roomCode, room, playerId, afterEventId) {
  const players = Array.from(room.players.values())
    .filter(player => player.id !== playerId && player.state)
    .map(player => ({ id: player.id, name: player.name, state: player.state }));
  const eventCursor = Number.isSafeInteger(afterEventId) && afterEventId >= 0
    ? afterEventId
    : 0;
  const firstEventId = room.events.length
    ? room.events[0].id
    : room.eventSequence + 1;
  let gameState = room.gameState;
  if (room.startedAt && room.startedAt <= Date.now()) {
    gameState = {
      ...(gameState || {}),
      missionStarted: true,
      wave: Number.isSafeInteger(gameState && gameState.wave) ? gameState.wave : 1,
      kills: Number.isSafeInteger(gameState && gameState.kills) ? gameState.kills : 0,
      earnings: Number.isSafeInteger(gameState && gameState.earnings) ? gameState.earnings : 0,
      missed: Number.isSafeInteger(gameState && gameState.missed) ? gameState.missed : 0,
      health: typeof (gameState && gameState.health) === 'number' ? gameState.health : 100,
      dronesToSpawn: Number.isSafeInteger(gameState && gameState.dronesToSpawn)
        ? gameState.dronesToSpawn
        : 0,
      drones: Array.isArray(gameState && gameState.drones) ? gameState.drones : []
    };
  }
  return {
    room: roomCode,
    count: room.players.size,
    capacity: ROOM_CAPACITY,
    hostId: room.hostId,
    readyCount: Array.from(room.players.values()).filter(player => player.ready).length,
    startedAt: room.startedAt,
    gameState,
    events: room.events.filter(event => event.id > eventCursor),
    latestEventId: room.eventSequence,
    eventGap: eventCursor < firstEventId - 1,
    players
  };
}

async function handleApi(request, response, url) {
  if (request.method !== 'POST') {
    sendJson(response, 405, { error: 'Use POST for multiplayer actions.' });
    return;
  }

  let body;
  try {
    body = await readJson(request);
  } catch (error) {
    sendJson(response, 400, { error: error.message });
    return;
  }

  if (url.pathname === '/api/create') {
    const code = createRoomCode();
    const playerId = crypto.randomUUID();
    rooms.set(code, {
      hostId: playerId,
      startedAt: null,
      eventSequence: 0,
      events: [],
      gameState: null,
      players: new Map([[playerId, {
        id: playerId,
        name: 'Игрок 1',
        lastSeen: Date.now(),
        ready: false,
        state: null
      }]])
    });
    sendJson(response, 201, {
      room: code,
      playerId,
      hostId: playerId,
      latestEventId: 0,
      capacity: ROOM_CAPACITY
    });
    return;
  }

  const code = typeof body.room === 'string' ? body.room.trim().toUpperCase() : '';
  if (!/^[A-HJ-NP-Z2-9]{5}$/.test(code)) {
    sendJson(response, 400, { error: 'Неверный код комнаты.' });
    return;
  }

  if (url.pathname === '/api/join') {
    const room = rooms.get(code);
    if (!room) {
      sendJson(response, 404, { error: 'Комната не найдена или уже закрыта.' });
      return;
    }
    cleanRoom(code, room);
    if (room.gameState && room.gameState.missionStarted) {
      sendJson(response, 409, { error: 'Смена уже началась. Дождитесь следующей комнаты.' });
      return;
    }
    if (room.players.size >= ROOM_CAPACITY) {
      sendJson(response, 409, { error: 'В комнате уже два игрока.' });
      return;
    }
    room.events.length = 0;
    room.gameState = null;
    room.startedAt = null;
    room.players.forEach(player => { player.ready = false; });
    const playerId = crypto.randomUUID();
    room.players.set(playerId, {
      id: playerId,
      name: 'Игрок 2',
      lastSeen: Date.now(),
      ready: false,
      state: null
    });
    broadcastRoom(code, room);
    sendJson(response, 201, {
      room: code,
      playerId,
      hostId: room.hostId,
      latestEventId: room.eventSequence,
      capacity: ROOM_CAPACITY
    });
    return;
  }

  const playerId = typeof body.playerId === 'string' ? body.playerId : '';
  const membership = getRoomPlayer(code, playerId);
  if (!membership) {
    sendJson(response, 404, { error: 'Игрок больше не подключён к этой комнате.' });
    return;
  }

  if (url.pathname === '/api/update') {
    const state = body.state;
    const values = state && ['x', 'y', 'z', 'yaw'].map(key => state[key]);
    const pickup = state && state.pickup;
    const pickupValues = pickup && ['x', 'y', 'z', 'yaw'].map(key => pickup[key]);
    if (!values || values.some(value => typeof value !== 'number' || !Number.isFinite(value)) ||
        values.slice(0, 3).some(value => Math.abs(value) > 10_000) ||
        !pickupValues || pickupValues.some(value => typeof value !== 'number' || !Number.isFinite(value)) ||
        pickupValues.slice(0, 3).some(value => Math.abs(value) > 10_000)) {
      sendJson(response, 400, { error: 'Некорректная позиция игрока.' });
      return;
    }
    membership.player.state = {
      x: state.x,
      y: state.y,
      z: state.z,
      yaw: state.yaw,
      pickup: {
        x: pickup.x,
        y: pickup.y,
        z: pickup.z,
        yaw: pickup.yaw
      },
      mode: ['walking', 'turret', 'vehicle'].includes(state.mode) ? state.mode : 'walking',
      updatedAt: Date.now()
    };
    if (Object.prototype.hasOwnProperty.call(body, 'game')) {
      if (playerId !== membership.room.hostId) {
        sendJson(response, 403, { error: 'Только ведущий отправляет состояние общей игры.' });
        return;
      }
      const gameState = body.game === null ? null : normalizeGameState(body.game);
      if (body.game !== null && !gameState) {
        sendJson(response, 400, { error: 'Некорректное состояние общей игры.' });
        return;
      }
      membership.room.gameState = gameState;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'events')) {
      if (!Array.isArray(body.events) || body.events.length > 32) {
        sendJson(response, 400, { error: 'Некорректный список игровых событий.' });
        return;
      }
      const events = body.events.map(normalizeRoomEvent);
      if (events.some(event => !event)) {
        sendJson(response, 400, { error: 'Некорректное игровое событие.' });
        return;
      }
      for (const event of events) {
        membership.room.events.push({
          id: ++membership.room.eventSequence,
          playerId,
          playerName: membership.player.name,
          type: event.type,
          data: event.data,
          createdAt: Date.now()
        });
      }
      if (membership.room.events.length > ROOM_EVENT_LIMIT) {
        membership.room.events.splice(0, membership.room.events.length - ROOM_EVENT_LIMIT);
      }
    }
    sendJson(response, 200, createRoomSnapshot(
      code,
      membership.room,
      playerId,
      body.afterEventId
    ));
    return;
  }

  if (url.pathname === '/api/status') {
    cleanRoom(code, membership.room);
    sendJson(response, 200, createRoomSnapshot(code, membership.room, playerId, 0));
    return;
  }

  if (url.pathname === '/api/ready') {
    cleanRoom(code, membership.room);
    if (membership.room.players.size !== ROOM_CAPACITY) {
      sendJson(response, 409, { error: 'Подключите второго игрока перед совместным запуском.' });
      return;
    }
    if (membership.room.hostId !== playerId) {
      sendJson(response, 403, { error: 'Запуск доступен только создателю комнаты.' });
      return;
    }
    membership.player.ready = true;
    membership.room.startedAt = Date.now() + 1200;
    broadcastRoom(code, membership.room);
    sendJson(response, 200, {
      readyCount: Array.from(membership.room.players.values()).filter(player => player.ready).length,
      startedAt: membership.room.startedAt
    });
    return;
  }

  if (url.pathname === '/api/state') {
    cleanRoom(code, membership.room);
    sendJson(response, 200, createRoomSnapshot(
      code,
      membership.room,
      playerId,
      body.afterEventId
    ));
    return;
  }

  if (url.pathname === '/api/leave') {
    removePlayer(code, playerId);
    sendJson(response, 200, { ok: true });
    return;
  }

  sendJson(response, 404, { error: 'Unknown multiplayer endpoint.' });
}

function serveStatic(request, response, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    sendJson(response, 400, { error: 'Invalid URL path.' });
    return;
  }
  const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const filePath = path.resolve(ROOT, relativePath);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== path.join(ROOT, 'index.html')) {
    sendJson(response, 403, { error: 'Path is outside the website directory.' });
    return;
  }
  fs.stat(filePath, (statError, stats) => {
    if (statError || !stats.isFile()) {
      sendJson(response, 404, { error: 'File not found.' });
      return;
    }
    response.writeHead(200, {
      'Cache-Control': 'no-cache',
      'Content-Length': stats.size,
      'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream'
    });
    fs.createReadStream(filePath).pipe(response);
  });
}

const server = http.createServer((request, response) => {
  let url;
  try {
    url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  } catch {
    sendJson(response, 400, { error: 'Invalid request URL.' });
    return;
  }
  if (url.pathname === '/health' && request.method === 'GET') {
    sendJson(response, 200, { status: 'ok' });
    return;
  }
  if (url.pathname.startsWith('/api/')) {
    handleApi(request, response, url).catch(error => {
      console.error('Multiplayer request failed:', error);
      if (!response.headersSent) sendJson(response, 500, { error: 'Internal multiplayer server error.' });
    });
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    sendJson(response, 405, { error: 'Use GET to load game files.' });
    return;
  }
  serveStatic(request, response, url);
});

server.listen(PORT, HOST, () => {
  console.log(`Sky Keeper multiplayer test server: http://${HOST}:${PORT}/`);
  console.log('Rooms are temporary and allow up to two players.');
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });

wss.on('connection', socket => {
  let session = null;

  socket.on('message', raw => {
    let message;
    try {
      message = JSON.parse(raw.toString());
    } catch {
      socket.send(JSON.stringify({ type: 'error', error: 'Некорректное сообщение.' }));
      return;
    }

    if (message.type === 'join') {
      const code = typeof message.room === 'string' ? message.room.trim().toUpperCase() : '';
      const playerId = typeof message.playerId === 'string' ? message.playerId : '';
      const room = rooms.get(code);
      const player = room && room.players.get(playerId);
      if (!room || !player) {
        socket.send(JSON.stringify({ type: 'error', error: 'Игрок не подключён к комнате.' }));
        socket.close();
        return;
      }
      session = { roomCode: code, playerId };
      player.lastSeen = Date.now();
      if (!roomSockets.has(code)) roomSockets.set(code, new Map());
      roomSockets.get(code).set(playerId, socket);
      socket.send(JSON.stringify({ type: 'connected', snapshot: createRoomSnapshot(code, room, playerId, 0) }));
      broadcastRoom(code, room);
      return;
    }

    if (!session) {
      socket.send(JSON.stringify({ type: 'error', error: 'Сначала подключитесь к комнате.' }));
      return;
    }

    const room = rooms.get(session.roomCode);
    const player = room && room.players.get(session.playerId);
    if (!room || !player) return;

    if (message.type === 'sync') {
      player.lastSeen = Date.now();
      const state = validatePlayerState(message.state);
      if (!state) {
        socket.send(JSON.stringify({ type: 'error', error: 'Некорректная позиция игрока.' }));
        return;
      }
      player.state = state;

      if (session.playerId === room.hostId && Object.prototype.hasOwnProperty.call(message, 'game')) {
        const gameState = message.game === null ? null : normalizeGameState(message.game);
        if (message.game !== null && !gameState) return;
        room.gameState = gameState;
      }

      if (Array.isArray(message.events) && message.events.length <= 32) {
        const events = message.events.map(normalizeRoomEvent);
        if (!events.some(event => !event)) {
          for (const event of events) {
            room.events.push({
              id: ++room.eventSequence,
              playerId: session.playerId,
              playerName: player.name,
              type: event.type,
              data: event.data,
              createdAt: Date.now()
            });
          }
          if (room.events.length > ROOM_EVENT_LIMIT) {
            room.events.splice(0, room.events.length - ROOM_EVENT_LIMIT);
          }
        }
      }
      broadcastRoom(session.roomCode, room);
    }

    if (message.type === 'ready') {
      cleanRoom(session.roomCode, room);
      if (room.players.size === ROOM_CAPACITY && room.hostId === session.playerId) {
        player.ready = true;
        room.startedAt = Date.now() + 1200;
        broadcastRoom(session.roomCode, room);
      }
    }
  });

  socket.on('close', () => {
    if (!session) return;
    const sockets = roomSockets.get(session.roomCode);
    if (sockets) {
      if (sockets.get(session.playerId) === socket) sockets.delete(session.playerId);
      if (!sockets.size) roomSockets.delete(session.roomCode);
    }
  });
});
