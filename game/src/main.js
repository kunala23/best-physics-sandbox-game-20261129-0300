// Boot and the one loop: input every frame, the world in fixed steps, the
// renderer paints what is there. A DOM toolbar above the canvas holds the
// nine tools and the level buttons, so the toolbar is visible in the
// screenshots too.
//
// ?seed=N fixes the random pattern. ?shot=collapse|build|flight|play (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { LEVELS, TOOL_NAMES, WORLD } from './config.js';
import { makeRng } from './random.js';
import { createGame } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { sfx, toggleMute, unlockAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;
void makeRng(seed);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const toolbar = document.getElementById('toolbar');
const api = createGame();
const renderer = createRenderer(canvas);

let tool = 'ball';
let paused = false;
let frozen = false;

function toolLabel(key) {
  const names = {
    beam: 'Balok', plank: 'Papan', box: 'Kotak', rope: 'Tali',
    ball: 'Bola', wheel: 'Roda', iron: 'Besi', bomb: 'Bom', erase: 'Hapus',
  };
  return names[key] ?? key;
}

function buildToolbar() {
  const tools = [
    ['beam', '1'], ['plank', '2'], ['box', '3'], ['rope', '4'],
    ['ball', '5'], ['wheel', '6'], ['iron', '7'], ['bomb', '8'], ['erase', '9'],
  ];
  for (const [key, digit] of tools) {
    const btn = document.createElement('button');
    btn.textContent = toolLabel(key);
    btn.dataset.tool = key;
    btn.title = TOOL_NAMES[Number(digit)];
    btn.addEventListener('click', () => {
      tool = key;
      markTool();
      unlockAudio();
      sfx.click();
    });
    toolbar.appendChild(btn);
  }
  const sep = document.createElement('span');
  sep.className = 'sep';
  toolbar.appendChild(sep);
  LEVELS.forEach((level, i) => {
    const btn = document.createElement('button');
    btn.textContent = `Level ${i + 1}: ${level.name}`;
    btn.addEventListener('click', () => {
      api.loadLevel(i);
      paused = false;
      announce(`${level.name}. ${level.goal}`);
      sfx.click();
    });
    toolbar.appendChild(btn);
  });
  const send = document.createElement('button');
  send.id = 'send-cart';
  send.textContent = 'Kirim Gerobak ▶';
  send.addEventListener('click', () => api.sendCart());
  toolbar.appendChild(send);
  const undoBtn = document.createElement('button');
  undoBtn.textContent = 'Urungkan (U)';
  undoBtn.addEventListener('click', () => api.undo());
  toolbar.appendChild(undoBtn);
  markTool();
}

function markTool() {
  for (const btn of toolbar.querySelectorAll('button[data-tool]')) {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  }
}

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  stageShot(name, api);
  frozen = true;
  let painted = 0;
  function paint() {
    renderer.draw(api, toolLabel(tool), false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  buildToolbar();
  const input = createInput(canvas, {
    particles: () => api.game.engine.particles,
    shoot: (x, y) => api.shootBall(x, y),
    bomb: (x, y) => api.dropBomb(x, y),
    erase: (x, y) => api.removeAt(x, y),
    place: (kind, x, y, angle) => api.placePart(kind, x, y, angle),
    undo: () => api.undo(),
    togglePause: () => { paused = !paused; },
    restart: () => api.loadLevel(api.game.levelIndex),
    toggleMute: () => toggleMute(),
    switchLevel: (i) => { api.loadLevel(i); paused = false; },
    toolChanged: (t) => { tool = t; markTool(); },
    unlockAudio: () => unlockAudio(),
  });
  announce('Tumbang! Pilih alat di toolbar, lalu klik di arena.');

  let last = performance.now();
  let accumulator = 0;
  let lastThud = 0;
  const STEP_MS = 1000 / 60;
  const MAX_FRAME = 0.25;

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    input.applyGrab();
    if (!paused && !frozen) {
      while (accumulator >= STEP_MS / 1000) {
        api.step();
        api.tickBombs();
        accumulator -= STEP_MS / 1000;
      }
    } else {
      accumulator = 0;
    }
    const speed = api.game.engine.fastestSpeed();
    if (!paused && speed > 14 && now - lastThud > 350) {
      lastThud = now;
      sfx.thud(Math.min(1, speed / 30));
    }
    renderer.draw(api, toolLabel(tool), paused);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) paused = true;
  });

  requestAnimationFrame(frame);
}

if (shot) {
  buildToolbar();
  runShot(shot);
} else {
  runGame();
}
