'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { execFile, spawn } = require('node:child_process');
const { Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { promisify } = require('node:util');
const execFileAsync = promisify(execFile);
const { chromium } = require('playwright');
const ffmpegPath = require('ffmpeg-static');

const ROOT = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(ROOT, 'recordings');
const PORT = Number(process.env.SKY_KEEPER_PORT) || 8001;
const GAME_URL = `http://127.0.0.1:${PORT}`;
const MAX_UPLOAD_BYTES = 150 * 1024 * 1024;
const VEHICLES = ['standard', 'newYearPickup', 'armored', 'heavyTactical', 'landtrek', 'kraz6322'];
const WEAPONS = ['machinegun', 'machinegun2', 'browning'];
const DAY_PARTS = ['dawn', 'morning', 'noon', 'afternoon', 'sunset', 'dusk', 'night'];

function parseArgs(args) {
  const options = {
    count: 50,
    minSeconds: 8,
    maxSeconds: 50,
    seed: Date.now(),
    headless: false,
    preset: 'standard'
  };
  let countProvided = false;
  for (let index = 0; index < args.length; index++) {
    const [key, inlineValue] = args[index].split('=', 2);
    if (key === '--help' || key === '-h') {
      options.help = true;
      continue;
    }
    if (key === '--headless') {
      options.headless = true;
      continue;
    }
    const value = inlineValue === undefined ? args[++index] : inlineValue;
    if (!value) throw new Error(`Укажите значение для ${key}.`);
    if (key === '--count') {
      options.count = Number(value);
      countProvided = true;
    }
    else if (key === '--min-seconds') options.minSeconds = Number(value);
    else if (key === '--max-seconds') options.maxSeconds = Number(value);
    else if (key === '--seed') options.seed = Number(value);
    else if (key === '--preset') options.preset = value;
    else throw new Error(`Неизвестный параметр: ${key}`);
  }
  if (options.preset === 'followup20' && !countProvided) options.count = 20;
  if (options.preset === 'strela10-third' && !countProvided) options.count = 1;
  if (!options.help &&
      (!['standard', 'followup20', 'strela10-third'].includes(options.preset) ||
       (options.preset === 'followup20' && options.count !== 20) ||
       (options.preset === 'strela10-third' && options.count !== 1) ||
       !Number.isSafeInteger(options.count) || options.count < 1 || options.count > 500 ||
       !Number.isSafeInteger(options.minSeconds) || options.minSeconds < 1 ||
       !Number.isSafeInteger(options.maxSeconds) || options.maxSeconds < options.minSeconds ||
       options.maxSeconds > 300 || !Number.isSafeInteger(options.seed))) {
    throw new Error('Проверьте число роликов, длительность и seed.');
  }
  return options;
}

function createStrela10ThirdScenario(options) {
  const random = makeRandom(options.seed);
  const minimumDuration = Math.min(options.maxSeconds, Math.max(options.minSeconds, 18));
  const maximumDuration = Math.max(minimumDuration, Math.min(options.maxSeconds, 30));
  return [{
    seed: Math.floor(random() * 0xffffffff),
    vehicle: 'strela10',
    weapon: 'machinegun',
    location: 'outpost',
    dayPart: DAY_PARTS[Math.floor(random() * DAY_PARTS.length)],
    camera: 'thirdPerson',
    flightPattern: 'single',
    system: 'strela10',
    outcome: random() < 0.5 ? 'hit' : 'miss',
    duration: minimumDuration +
      Math.floor(random() * (maximumDuration - minimumDuration + 1))
  }];
}

function printHelp() {
  console.log([
    'Запись игрового видео Sky Keeper',
    '',
    '  npm run record:gameplay -- [параметры]',
    '',
    'Параметры:',
    '  --count N          число роликов (по умолчанию 50)',
    '  --min-seconds N    минимальная длина, секунды (по умолчанию 8)',
    '  --max-seconds N    максимальная длина, секунды (по умолчанию 50)',
    '  --seed N           повторяемое зерно генератора',
    '  --preset followup20  специальная партия: 9 пролётов, 3 пикирования, 8 сцен ЗРК',
    '  --preset strela10-third  один проверочный ролик «Стрелы-10» от третьего лица',
    '  --headless         запускать Chromium без окна',
    '',
    'Результат: recordings/*.mp4, 1280x720, 60 fps; 60% прицел, 20% 3-е лицо, 12% вспышки, 8% падения.'
  ].join('\n'));
}

function makeRandom(seed) {
  let value = seed >>> 0;
  return function () {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function shuffled(values, random) {
  const result = values.slice();
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function createScenarios(options) {
  const random = makeRandom(options.seed);
  const pools = {
    vehicles: shuffled(VEHICLES, random),
    weapons: shuffled(WEAPONS, random),
    dayParts: shuffled(DAY_PARTS, random)
  };
  const cameraCounts = {
    fall: Math.floor(options.count * 0.08),
    impact: Math.floor(options.count * 0.12),
    thirdPerson: Math.floor(options.count * 0.20)
  };
  cameraCounts.sight = options.count -
    cameraCounts.fall - cameraCounts.impact - cameraCounts.thirdPerson;
  const cameraModes = shuffled(Object.entries(cameraCounts)
    .flatMap(([camera, count]) => Array.from({ length: count }, () => camera)), random);
  const sightOutcomes = shuffled(
    Array.from({ length: options.count - cameraCounts.fall - cameraCounts.impact }, (_, index) =>
      index % 2 === 0 ? 'hit' : 'miss'
    ),
    random
  );
  let sightOutcomeIndex = 0;

  return Array.from({ length: options.count }, (_, index) => {
    const camera = cameraModes[index];
    const minimumDuration = camera === 'fall' || camera === 'impact'
      ? Math.min(options.maxSeconds, Math.max(options.minSeconds, 12))
      : options.minSeconds;
    return {
      seed: Math.floor(random() * 0xffffffff),
      vehicle: pools.vehicles[index % pools.vehicles.length],
      weapon: pools.weapons[index % pools.weapons.length],
      location: 'outpost',
      dayPart: pools.dayParts[index % pools.dayParts.length],
      camera,
      outcome: camera === 'fall' || camera === 'impact' ? 'hit' : sightOutcomes[sightOutcomeIndex++],
      duration: minimumDuration +
        Math.floor(random() * (options.maxSeconds - minimumDuration + 1))
    };
  });
}

function createFollowupScenarios(options) {
  const random = makeRandom(options.seed);
  const templates = [
    { flightPattern: 'single', camera: 'sight' },
    { flightPattern: 'single', camera: 'thirdPerson' },
    { flightPattern: 'single', camera: 'sight' },
    { flightPattern: 'group', camera: 'sight' },
    { flightPattern: 'group', camera: 'thirdPerson' },
    { flightPattern: 'group', camera: 'thirdPerson' },
    { flightPattern: 'snake', camera: 'sight' },
    { flightPattern: 'snake', camera: 'thirdPerson' },
    { flightPattern: 'snake', camera: 'thirdPerson' },
    { flightPattern: 'dive', camera: 'droneDive' },
    { flightPattern: 'dive', camera: 'droneDive' },
    { flightPattern: 'dive', camera: 'droneDive' },
    { system: 'zrk2m', flightPattern: 'single', camera: 'sight' },
    { system: 'zrk2m', flightPattern: 'single', camera: 'sight' },
    { system: 'zrk2m', flightPattern: 'single', camera: 'thirdPerson' },
    { system: 'zrk2m', flightPattern: 'single', camera: 'thirdPerson' },
    { system: 'strela10', flightPattern: 'single', camera: 'sight' },
    { system: 'strela10', flightPattern: 'single', camera: 'sight' },
    { system: 'strela10', flightPattern: 'single', camera: 'thirdPerson' },
    { system: 'strela10', flightPattern: 'single', camera: 'thirdPerson' }
  ];
  const shuffledTemplates = shuffled(templates, random);
  const pools = {
    vehicles: shuffled(VEHICLES, random),
    weapons: shuffled(WEAPONS, random),
    dayParts: shuffled(DAY_PARTS, random)
  };
  const plannedOutcomes = shuffled([
    ...Array.from({ length: 9 }, () => 'hit'),
    ...Array.from({ length: 8 }, () => 'miss')
  ], random);
  let outcomeIndex = 0;

  return shuffledTemplates.map((template, index) => {
    const system = template.system || null;
    const minimumDuration = Math.min(
      options.maxSeconds,
      Math.max(options.minSeconds, system ? 18 : 12)
    );
    const maximumDuration = Math.max(
      minimumDuration,
      Math.min(options.maxSeconds, system ? 30 : 22)
    );
    return {
      seed: Math.floor(random() * 0xffffffff),
      vehicle: system === 'strela10' ? 'strela10' : pools.vehicles[index % pools.vehicles.length],
      weapon: system === 'zrk2m'
        ? 'zrk2m'
        : system === 'strela10'
          ? 'machinegun'
          : pools.weapons[index % pools.weapons.length],
      location: 'outpost',
      dayPart: pools.dayParts[index % pools.dayParts.length],
      camera: template.camera,
      flightPattern: template.flightPattern,
      system,
      outcome: template.flightPattern === 'dive' ? 'hit' : plannedOutcomes[outcomeIndex++],
      duration: minimumDuration +
        Math.floor(random() * (maximumDuration - minimumDuration + 1))
    };
  });
}

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates = process.platform === 'win32'
    ? [
        path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe')
      ]
    : process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
        ]
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge'];
  return candidates.find(candidate => fs.existsSync(candidate));
}

async function waitForGameServer(child) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (child && child.exitCode !== null) {
      throw new Error('Локальный игровой сервер завершился до запуска записи.');
    }
    if (child && child.startupError) throw child.startupError;
    try {
      const response = await fetch(`${GAME_URL}/health`, { signal: AbortSignal.timeout(1500) });
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 400));
  }
  throw new Error(`Не удалось запустить игровой сервер на ${GAME_URL}.`);
}

async function startGameServerIfNeeded() {
  try {
    const response = await fetch(`${GAME_URL}/health`, { signal: AbortSignal.timeout(1000) });
    if (response.ok) return null;
  } catch {}

  const child = spawn(process.execPath, [path.join(ROOT, 'multiplayer-server.js')], {
    cwd: ROOT,
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.on('error', error => { child.startupError = error; });
  child.stdout.on('data', chunk => process.stdout.write(`[game] ${chunk}`));
  child.stderr.on('data', chunk => process.stderr.write(`[game] ${chunk}`));
  try {
    await waitForGameServer(child);
  } catch (error) {
    child.kill();
    throw error;
  }
  return child;
}

function createCaptureServer(token) {
  const allowedOrigin = GAME_URL;
  const server = http.createServer(async (request, response) => {
    response.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    response.setHeader('Vary', 'Origin');
    if (request.headers.origin !== allowedOrigin) {
      response.writeHead(403).end('Недопустимый источник запроса.');
      return;
    }
    if (request.method === 'OPTIONS') {
      response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      response.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Capture-Token, X-Capture-File');
      response.writeHead(204).end();
      return;
    }
    if (request.method !== 'POST' || request.url !== '/capture' ||
        request.headers['x-capture-token'] !== token ||
        !String(request.headers['content-type'] || '').startsWith('video/webm')) {
      response.writeHead(400).end('Некорректный запрос записи.');
      return;
    }

    const filename = request.headers['x-capture-file'];
    if (typeof filename !== 'string' ||
        !/^clip-\d{14}[a-f0-9]{4}-\d{3}-[a-zA-Z0-9-]+\.webm$/.test(filename)) {
      response.writeHead(400).end('Недопустимое имя файла.');
      return;
    }

    const targetPath = path.join(OUTPUT_DIR, filename);
    const temporaryPath = `${targetPath}.part`;
    let bytes = 0;
    const sizeGuard = new Transform({
      transform(chunk, encoding, callback) {
        bytes += chunk.length;
        if (bytes > MAX_UPLOAD_BYTES) {
          callback(new Error('Файл превышает лимит 150 МБ.'));
          return;
        }
        callback(null, chunk);
      }
    });

    try {
      await pipeline(
        request,
        sizeGuard,
        fs.createWriteStream(temporaryPath, { flags: 'wx' })
      );
      await fs.promises.rename(temporaryPath, targetPath);
      response.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' })
        .end(JSON.stringify({ file: filename, bytes }));
    } catch (error) {
      try {
        await fs.promises.unlink(temporaryPath);
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') console.error('Не удалось удалить временный файл:', cleanupError);
      }
      const status = bytes > MAX_UPLOAD_BYTES ? 413 : 500;
      response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' })
        .end(error.message || 'Не удалось сохранить файл.');
    }
  });
  return server;
}

function makeFilename(runId, index, scenario) {
  const action = scenario.system || scenario.flightPattern || 'random';
  return `clip-${runId}-${String(index + 1).padStart(3, '0')}-${scenario.location}-${scenario.vehicle}-${scenario.weapon}-${action}-${scenario.camera}-${scenario.outcome}.webm`;
}

async function transcodeClip(inputPath, outputPath) {
  if (!ffmpegPath) throw new Error('Пакет ffmpeg-static не содержит подходящий исполняемый файл.');
  const temporaryPath = `${outputPath}.part.mp4`;
  try {
    await execFileAsync(ffmpegPath, [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-i', inputPath,
      '-map', '0:v:0', '-map', '0:a:0',
      '-vf', 'fps=60', '-r', '60', '-fps_mode', 'cfr',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k',
      '-movflags', '+faststart',
      temporaryPath
    ], { windowsHide: true, maxBuffer: 10 * 1024 * 1024 });
    const stats = await fs.promises.stat(temporaryPath);
    if (stats.size < 1000) throw new Error('FFmpeg создал пустой MP4.');
    await fs.promises.rename(temporaryPath, outputPath);
    await fs.promises.unlink(inputPath);
    return stats.size;
  } catch (error) {
    try {
      await fs.promises.unlink(temporaryPath);
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') {
        console.error('Не удалось удалить временный MP4:', cleanupError);
      }
    }
    const details = error.stderr ? error.stderr.trim() : error.message;
    throw new Error(`Не удалось преобразовать клип в MP4 60 fps: ${details}`);
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  const executablePath = findChrome();
  if (!executablePath) {
    throw new Error('Не найден Chrome или Edge. Установите браузер или задайте CHROME_PATH.');
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  let gameServer = null;
  let captureServer = null;
  let browser;

  try {
    gameServer = await startGameServerIfNeeded();
    const token = crypto.randomBytes(24).toString('hex');
    const runId = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '') +
      crypto.randomBytes(2).toString('hex');
    captureServer = createCaptureServer(token);
    await new Promise((resolve, reject) => {
      captureServer.once('error', reject);
      captureServer.listen(0, '127.0.0.1', resolve);
    });
    const captureAddress = captureServer.address();
    const uploadUrl = `http://127.0.0.1:${captureAddress.port}/capture`;

    browser = await chromium.launch({
      executablePath,
      headless: options.headless,
      args: ['--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
    });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1
    });
    const page = await context.newPage();
    page.setDefaultTimeout(120000);
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    await page.goto(`${GAME_URL}/?record=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(
      () => window.PVO && window.PVO.recordingDirector && window.PVO.recordingDirector.ready,
      null,
      { timeout: 120000 }
    );
    await page.addScriptTag({ path: require.resolve('fix-webm-duration') });

    const scenarios = options.preset === 'followup20'
      ? createFollowupScenarios(options)
      : options.preset === 'strela10-third'
        ? createStrela10ThirdScenario(options)
        : createScenarios(options);
    const manifest = [];
    console.log(`Запускаю запись ${options.count} роликов в ${OUTPUT_DIR}`);
    for (let index = 0; index < scenarios.length; index++) {
      const scenario = scenarios[index];
      console.log(
        `[${index + 1}/${options.count}] ${scenario.system || scenario.weapon} · ` +
        `${scenario.vehicle} · ${scenario.camera} · ${scenario.duration} с`
      );
      const filename = makeFilename(runId, index, scenario);
      const started = Date.now();
      await page.bringToFront();
      await page.evaluate(
        ({ scenario, filename, uploadUrl, token }) => {
          window.PVO.recordingDirector.capture(
            scenario,
            scenario.duration,
            uploadUrl,
            token,
            filename
          ).catch(error => console.error('Ошибка записи клипа:', error));
        },
        { scenario, filename, uploadUrl, token }
      );
      await page.waitForFunction(
        () => ['complete', 'error'].includes(window.PVO.recordingDirector.status.phase),
        null,
        { timeout: (scenario.duration + 180) * 1000 }
      );
      const result = await page.evaluate(() => ({ ...window.PVO.recordingDirector.status }));
      if (result.phase !== 'complete') {
        throw new Error(`Клип ${index + 1}: ${result.error || 'неизвестная ошибка записи'}`);
      }
      if (!Number.isSafeInteger(result.bytes) || result.bytes < 1000) {
        throw new Error(`Клип ${index + 1}: браузер не передал данные видеопотока.`);
      }
      if (!Number.isFinite(result.fps) || result.fps <= 0) {
        throw new Error(`Клип ${index + 1}: не удалось измерить частоту исходной отрисовки.`);
      }
      const behaviorError = scenario.system && result.rocketShots < 1
        ? `${scenario.system} не выпустил ракету.`
        : scenario.flightPattern === 'dive' && result.targetImpacts < 1
          ? 'Пикирующий дрон не достиг штатной позиции машины.'
          : !scenario.system && scenario.flightPattern !== 'dive' && result.shotsFired < 1
            ? 'В сцене не было выстрелов из пулемёта.'
            : null;
      if (behaviorError) {
        await fs.promises.unlink(path.join(OUTPUT_DIR, filename));
        throw new Error(
          `Клип ${index + 1} (${scenario.system || scenario.weapon}, ` +
          `${scenario.vehicle}, ${scenario.camera}): ${behaviorError}`
        );
      }
      const outputFilename = filename.replace(/\.webm$/, '.mp4');
      const outputPath = path.join(OUTPUT_DIR, outputFilename);
      const outputBytes = await transcodeClip(path.join(OUTPUT_DIR, filename), outputPath);

      manifest.push({
        index: index + 1,
        file: outputFilename,
        seconds: scenario.duration,
        seed: scenario.seed,
        vehicle: scenario.vehicle,
        weapon: scenario.weapon,
        location: scenario.location,
        dayPart: scenario.dayPart,
        camera: scenario.camera,
        flightPattern: scenario.flightPattern || null,
        system: scenario.system || null,
        plannedOutcome: scenario.outcome,
        actualOutcome: result.kills > 0 || result.targetImpacts > 0 ? 'hit' : 'miss',
        kills: result.kills,
        targetImpacts: result.targetImpacts,
        shotsFired: result.shotsFired,
        rocketShots: result.rocketShots,
        fps: 60,
        sourceFps: result.fps,
        bytes: outputBytes,
        createdAt: new Date().toISOString()
      });
      await fs.promises.writeFile(
        path.join(OUTPUT_DIR, `manifest-${runId}.json`),
        JSON.stringify({ seed: options.seed, preset: options.preset, clips: manifest }, null, 2),
        'utf8'
      );
      console.log(
        `[${index + 1}/${options.count}] ${outputFilename} — ${scenario.duration} с, ` +
        `исходно ${result.fps} кадр/с, выстрелов ${result.shotsFired}, ` +
        `пусков ЗРК ${result.rocketShots}, сбито ${result.kills}, ` +
        `ударов по цели ${result.targetImpacts} ` +
        `(${Math.round((Date.now() - started) / 1000)} с)`
      );

      if (pageErrors.length) {
        console.warn(`В браузере появились ошибки: ${pageErrors.splice(0, 3).join(' | ')}`);
      }
    }
    await context.close();
    console.log(`Готово: ${manifest.length} роликов и manifest-${runId}.json в ${OUTPUT_DIR}`);
  } finally {
    if (browser) await browser.close();
    if (captureServer && captureServer.listening) {
      await new Promise(resolve => captureServer.close(resolve));
    }
    if (gameServer && gameServer.exitCode === null) gameServer.kill();
  }
}

main().catch(error => {
  console.error(error.message || error);
  process.exitCode = 1;
});
