// The screenshot scenes behind ?shot=collapse|build|flight|play. Each one
// plays the real rules forward from a fresh level for a fixed number of
// steps, so the frame is what real play looks like, and the same seed
// always gives the same frame. The scene then freezes and the main loop
// paints it twice and sets window.__shotReady.
import { WORLD } from './config.js';
import { makeBeam } from './parts.js';
import { makeLink, makeParticle } from './physics.js';

function runSteps(api, count) {
  for (let i = 0; i < count; i++) {
    api.step();
    api.tickBombs();
  }
}

// A suspension bridge across the chasm, built from the same parts the
// player uses: beams chained end to end, their ends tied to the rim
// anchors, and a rope from each high anchor down to the deck. With
// full=false only the left half is rigged: a bridge under construction.
// The rigged deck's links are unbreakable so the scene holds its shape.
function rigBridge(api, full = true) {
  const { game } = api;
  const e = game.engine;
  const gy = WORLD.groundY;
  const deckY = gy - 10;
  const xs = full ? [500, 565, 630, 695, 780] : [500, 565, 630];
  const beams = [];
  let prevEnd = null;
  for (let i = 0; i < xs.length - 1; i++) {
    const beam = makeBeam(e, xs[i], deckY, xs[i + 1], deckY, 6);
    for (const l of beam.links) l.breakable = false;
    game.bodies.push(beam);
    beams.push(beam);
    if (prevEnd) e.addLink(makeLink(prevEnd, beam.particles[0], 2, false));
    prevEnd = beam.particles[beam.particles.length - 1];
  }
  const anchors = game.bodies.filter((b) => b.kind === 'anchor');
  const rim = (x) => anchors.find((a) => a.particles[0].x === x);
  const leftRim = rim(500);
  const rightRim = rim(780);
  if (leftRim) e.addLink(makeLink(leftRim.particles[0], beams[0].particles[0], 8, false));
  if (full && rightRim) e.addLink(makeLink(rightRim.particles[0], prevEnd, 8, false));
  // Suspension ropes: high anchor -> midpoint -> deck particle.
  const ropePairs = full ? [[460, 630], [820, 695]] : [[460, 565]];
  for (const [ax, deckX] of ropePairs) {
    const top = rim(ax);
    if (!top) continue;
    const deckParticle = e.particles.find(
      (p) => Math.abs(p.x - deckX) < 4 && Math.abs(p.y - deckY) < 4 && !p.fixed,
    );
    if (!deckParticle) continue;
    const mid = e.addParticle(makeParticle((ax + deckX) / 2, (gy - 90 + deckY) / 2, 3, false, 'rope'));
    e.addLink(makeLink(top.particles[0], mid, null, false));
    e.addLink(makeLink(mid, deckParticle, null, false));
  }
}

export function stageShot(name, api) {
  const { game } = api;
  if (name === 'collapse') {
    api.loadLevel(0);
    api.shootBall(640, 560);
    const bomb = api.dropBomb(560, 620);
    if (bomb) bomb.fuse = 40;
    runSteps(api, 170);
    return;
  }
  if (name === 'build') {
    api.loadLevel(1);
    // Half a bridge rigged from the left rim, with spare parts on the bank.
    rigBridge(api, false);
    const gy = WORLD.groundY;
    // Spare parts stacked on the bank, clear of the waiting cart.
    api.placePart('plank', 170, gy - 40, 0.15);
    api.placePart('plank', 220, gy - 80, -0.3);
    api.placePart('box', 140, gy - 60, 0);
    api.placePart('ball', 90, gy - 30, 0);
    runSteps(api, 90);
    return;
  }
  if (name === 'flight') {
    api.loadLevel(1);
    rigBridge(api);
    game.cart.rolling = true;
    runSteps(api, 420);
    return;
  }
  // play: the free level, swing swinging and toys scattered.
  api.loadLevel(2);
  api.placePart('ball', 700, 300, 0);
  const bomb = api.dropBomb(1020, 690);
  if (bomb) bomb.fuse = 400;
  runSteps(api, 150);
}
