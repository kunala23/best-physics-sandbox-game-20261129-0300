// Factories for every buildable part. Each part returns a body:
// { kind, particles, links, ... } that the engine simulates and the
// renderer draws. The player and the scripted levels share them, so what
// you see in a level is exactly what you can build.
import { makeParticle, makeLink } from './physics.js';

function body(kind, particles, links, extra = {}) {
  return { kind, particles, links, ...extra };
}

// A beam is two end particles joined by a stiff link, plus a middle particle
// so it can bend a little before it snaps.
export function makeBeam(engine, x1, y1, x2, y2, radius = 5, rigid = false) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const a = engine.addParticle(makeParticle(x1, y1, radius, false, 'beam'));
  const m = engine.addParticle(makeParticle(mx, my, radius, false, 'beam'));
  const b = engine.addParticle(makeParticle(x2, y2, radius, false, 'beam'));
  const links = [
    engine.addLink(makeLink(a, m, null, !rigid)),
    engine.addLink(makeLink(m, b, null, !rigid)),
    engine.addLink(makeLink(a, b, null, !rigid)),
  ];
  return body('beam', [a, m, b], links, { x1, y1, x2, y2 });
}

// A plank: a short beam, the basic bridge piece.
export function makePlank(engine, x, y, angle = 0, len = 90) {
  const dx = Math.cos(angle) * len / 2;
  const dy = Math.sin(angle) * len / 2;
  return makeBeam(engine, x - dx, y - dy, x + dx, y + dy, 6);
}

// A rectangular box: four corner particles with edge links and both
// diagonals, so it holds its shape, stacks and rests. `rigid` makes its
// links unbreakable.
export function makeRectBox(engine, cx, cy, w, h, gold = false, rigid = false) {
  const hw = w / 2;
  const hh = h / 2;
  const r = 7;
  const tl = engine.addParticle(makeParticle(cx - hw, cy - hh, r, false, 'box'));
  const tr = engine.addParticle(makeParticle(cx + hw, cy - hh, r, false, 'box'));
  const br = engine.addParticle(makeParticle(cx + hw, cy + hh, r, false, 'box'));
  const bl = engine.addParticle(makeParticle(cx - hw, cy + hh, r, false, 'box'));
  const corners = [tl, tr, br, bl];
  const links = [
    engine.addLink(makeLink(tl, tr, null, !rigid)),
    engine.addLink(makeLink(tr, br, null, !rigid)),
    engine.addLink(makeLink(br, bl, null, !rigid)),
    engine.addLink(makeLink(bl, tl, null, !rigid)),
    engine.addLink(makeLink(tl, br, null, !rigid, false)),
    engine.addLink(makeLink(tr, bl, null, !rigid, false)),
  ];
  return body('box', corners, links, { cx, cy, size: w, gold });
}

// A box is four corner particles with edge links and both diagonals, so it
// holds its shape, stacks and rests instead of collapsing flat.
export function makeBox(engine, cx, cy, size = 46, gold = false, rigid = false) {
  const h = size / 2;
  const r = 7;
  const tl = engine.addParticle(makeParticle(cx - h, cy - h, r, false, 'box'));
  const tr = engine.addParticle(makeParticle(cx + h, cy - h, r, false, 'box'));
  const br = engine.addParticle(makeParticle(cx + h, cy + h, r, false, 'box'));
  const bl = engine.addParticle(makeParticle(cx - h, cy + h, r, false, 'box'));
  const corners = [tl, tr, br, bl];
  const links = [
    engine.addLink(makeLink(tl, tr, null, !rigid)),
    engine.addLink(makeLink(tr, br, null, !rigid)),
    engine.addLink(makeLink(br, bl, null, !rigid)),
    engine.addLink(makeLink(bl, tl, null, !rigid)),
    engine.addLink(makeLink(tl, br, null, !rigid, false)),
    engine.addLink(makeLink(tr, bl, null, !rigid, false)),
  ];
  return body('box', corners, links, { cx, cy, size, gold });
}

export function makeBall(engine, x, y, radius = 16, heavy = false) {
  const p = engine.addParticle(makeParticle(x, y, radius, false, heavy ? 'iron' : 'ball'));
  return body(heavy ? 'iron' : 'ball', [p], [], { radius, heavy });
}

// A motor wheel: one particle that rolls, with a slow spin the cart uses.
export function makeWheel(engine, x, y, radius = 20) {
  const p = engine.addParticle(makeParticle(x, y, radius, false, 'wheel'));
  return body('wheel', [p], [], { radius, spin: 0 });
}

// A rope hangs from a fixed anchor point down to a free end. Its links are
// short so the rope drapes instead of stretching straight.
export function makeRope(engine, ax, ay, length = 110, segments = 6) {
  const anchor = engine.addParticle(makeParticle(ax, ay, 3, true, 'anchor'));
  const pts = [anchor];
  const links = [];
  const step = length / segments;
  let prev = anchor;
  for (let i = 1; i <= segments; i++) {
    const p = engine.addParticle(makeParticle(ax, ay + step * i, 3, false, 'rope'));
    links.push(engine.addLink(makeLink(prev, p, step, false)));
    pts.push(p);
    prev = p;
  }
  return body('rope', pts, links, { anchorX: ax, anchorY: ay, length });
}

// A bomb: a heavy ball with a fuse. Detonate it and the engine blasts.
export function makeBomb(engine, x, y) {
  const p = engine.addParticle(makeParticle(x, y, 13, false, 'bomb'));
  return body('bomb', [p], [], { radius: 13, fuse: 0 });
}

// A fixed anchor point the player can tie ropes and beams to.
export function makeAnchor(engine, x, y) {
  const p = engine.addParticle(makeParticle(x, y, 6, true, 'anchor'));
  return body('anchor', [p], [], { x, y });
}

// The bridge cart: two motor wheels under a triangulated wooden chassis.
// Diagonals keep the frame from flopping under the wheels.
export function makeCart(engine, x, y) {
  const wheelR = 20;
  const w1 = engine.addParticle(makeParticle(x - 34, y, wheelR, false, 'wheel'));
  const w2 = engine.addParticle(makeParticle(x + 34, y, wheelR, false, 'wheel'));
  const c1 = engine.addParticle(makeParticle(x - 40, y - 34, 5, false, 'cart'));
  const c2 = engine.addParticle(makeParticle(x + 40, y - 34, 5, false, 'cart'));
  const c3 = engine.addParticle(makeParticle(x - 40, y - 58, 5, false, 'cart'));
  const c4 = engine.addParticle(makeParticle(x + 40, y - 58, 5, false, 'cart'));
  const links = [
    engine.addLink(makeLink(w1, c1)),
    engine.addLink(makeLink(w2, c2)),
    engine.addLink(makeLink(c1, c2)),
    engine.addLink(makeLink(c3, c4)),
    engine.addLink(makeLink(c1, c3)),
    engine.addLink(makeLink(c2, c4)),
    engine.addLink(makeLink(c1, c4)),
    engine.addLink(makeLink(c2, c3)),
    engine.addLink(makeLink(w1, w2, 68, false)),
  ];
  return body('cart', [w1, w2, c1, c2, c3, c4], links, {
    wheels: [w1, w2],
    speed: 0,
    targetSpeed: 2.6,
  });
}

// Drive the cart: ease its wheels toward a steady rolling speed.
export function driveCart(cart, engine) {
  cart.speed += (cart.targetSpeed - cart.speed) * 0.04;
  for (const w of cart.wheels) {
    if (w.fixed) continue;
    w.px -= cart.speed * 0.22;
  }
}
