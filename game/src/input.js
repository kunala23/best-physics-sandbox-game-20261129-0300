// Mouse and keyboard input for the sandbox.
// Mouse: drag to grab a particle with a spring, click to shoot / place /
// delete depending on the active tool. Keys 1-9 pick a tool, U undoes,
// Space pauses, R restarts the level, 1/2/3 (with Shift) switch levels.
import { WORLD } from './config.js';

export const TOOL_KEYS = {
  Digit1: 'beam', Digit2: 'plank', Digit3: 'box', Digit4: 'rope',
  Digit5: 'ball', Digit6: 'wheel', Digit7: 'iron', Digit8: 'bomb', Digit9: 'erase',
};

export function createInput(canvas, hooks) {
  const state = {
    mouseX: 0, mouseY: 0,
    down: false,
    grabbed: null,
    tool: 'ball',
    dragStart: null,
  };

  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    const sx = WORLD.width / rect.width;
    const sy = WORLD.height / rect.height;
    return {
      x: (event.clientX - rect.left) * sx,
      y: (event.clientY - rect.top) * sy,
    };
  }

  function nearestParticle(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const p of hooks.particles()) {
      if (p.fixed) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  canvas.addEventListener('pointerdown', (event) => {
    const { x, y } = toWorld(event);
    state.mouseX = x;
    state.mouseY = y;
    state.down = true;
    hooks.unlockAudio();
    if (state.tool === 'ball') {
      hooks.shoot(x, y);
      return;
    }
    if (state.tool === 'bomb') {
      hooks.bomb(x, y);
      return;
    }
    if (state.tool === 'erase') {
      hooks.erase(x, y);
      return;
    }
    if (state.tool === 'plank' || state.tool === 'beam' || state.tool === 'box' ||
        state.tool === 'rope' || state.tool === 'wheel' || state.tool === 'iron') {
      state.dragStart = { x, y };
      return;
    }
    state.grabbed = nearestParticle(x, y, 46);
  });

  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = toWorld(event);
    state.mouseX = x;
    state.mouseY = y;
  });

  canvas.addEventListener('pointerup', (event) => {
    const { x, y } = toWorld(event);
    state.down = false;
    if (state.dragStart) {
      const dx = x - state.dragStart.x;
      const dy = y - state.dragStart.y;
      const angle = Math.atan2(dy, dx);
      const tool = state.tool;
      const mx = (state.dragStart.x + x) / 2;
      const my = (state.dragStart.y + y) / 2;
      if (tool === 'plank') hooks.place('plank', mx, my, angle);
      else if (tool === 'beam') hooks.place('beam', mx, my, angle);
      else if (tool === 'box') hooks.place('box', mx, my, 0);
      else if (tool === 'rope') hooks.place('rope', state.dragStart.x, state.dragStart.y, 0);
      else if (tool === 'wheel') hooks.place('wheel', mx, my, 0);
      else if (tool === 'iron') hooks.place('iron', mx, my, 0);
      state.dragStart = null;
      return;
    }
    state.grabbed = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.shiftKey && (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3')) {
      hooks.switchLevel(Number(event.code.slice(-1)) - 1);
      event.preventDefault();
      return;
    }
    if (TOOL_KEYS[event.code]) {
      state.tool = TOOL_KEYS[event.code];
      hooks.toolChanged(state.tool);
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyU' && !event.repeat) { hooks.undo(); return; }
    if (event.code === 'Space' && !event.repeat) { hooks.togglePause(); event.preventDefault(); return; }
    if (event.code === 'KeyR' && !event.repeat) { hooks.restart(); return; }
    if (event.code === 'KeyM' && !event.repeat) { hooks.toggleMute(); return; }
  });

  // The grab spring: pull the grabbed particle toward the mouse each tick.
  function applyGrab() {
    const g = state.grabbed;
    if (!g || !state.down) return;
    const k = 0.25;
    const vx = (state.mouseX - g.x) * k;
    const vy = (state.mouseY - g.y) * k;
    g.px = g.x - vx;
    g.py = g.y - vy;
  }

  return { state, applyGrab };
}
