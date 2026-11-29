// The three levels of Tumbang!, their goals, budgets and win checks.
// No drawing here and no browser: step() runs the engine and answers what
// happened, so the caller can play sounds and banners without the world
// knowing about screens.
import { LEVELS, WORLD } from './config.js';
import { Engine, makeLink } from './physics.js';
import {
  makeAnchor, makeBall, makeBeam, makeBomb, makeBox, makeCart,
  makePlank, makeRectBox, makeRope, driveCart,
} from './parts.js';
import { sfx } from './audio.js';

export const EVENT_SNAP = 1;
export const EVENT_WIN = 2;
export const EVENT_BOMB = 4;

export function createGame() {
  const engine = new Engine((x, y) => {
    sfx.snap();
    game.broken += 1;
    game.score += 5;
    game.events |= EVENT_SNAP;
  });
  const game = {
    engine,
    bodies: [],
    levelIndex: 0,
    level: LEVELS[0],
    score: 0,
    broken: 0,
    bombsLeft: LEVELS[0].bombs,
    ballsLeft: LEVELS[0].balls,
    budgetLeft: LEVELS[0].budget,
    won: false,
    winText: '',
    events: 0,
    goldBlocks: [],
    cart: null,
    cartGoalX: 0,
    undoStack: [],
    time: 0,
  };

  function clear() {
    game.engine = new Engine((x, y) => {
      sfx.snap();
      game.broken += 1;
      game.score += 5;
      game.events |= EVENT_SNAP;
    });
    game.bodies = [];
    game.goldBlocks = [];
    game.cart = null;
    game.undoStack = [];
    game.won = false;
    game.winText = '';
    game.time = 0;
  }

  function addBody(b) {
    game.bodies.push(b);
    return b;
  }

  function ground() {
    // The floor is a row of fixed particles the engine collides against
    // through its ground plane; nothing to add here.
  }

  // Level 1 — Menara Runtuh: a stepped pyramid of wide boxes with two
  // gold blocks balanced on top. Knock both gold blocks off. Wide boxes
  // rest on the full top edge of the box below, so the stack stands; the
  // earlier two-box-per-floor tower rocked on point contacts and toppled
  // by itself. Every tower piece is rigid (its links never snap under
  // the stack's own weight); pieces still topple and scatter as whole
  // units when a ball or bomb hits them.
  function buildTower() {
    const e = game.engine;
    const cx = 640;
    const baseY = WORLD.groundY;
    // Pedestal: two fixed anchor blocks the tower rests on.
    addBody(makeAnchor(e, cx - 120, baseY - 10));
    addBody(makeAnchor(e, cx + 120, baseY - 10));
    // Stepped pyramid, each floor resting on the full top edge below.
    // The floors are welded into one lattice with unbreakable links, so
    // the stack cannot settle or topple by itself; a ball or bomb can
    // still tip the whole tower over. The gold blocks are pinned to the
    // top floor with breakable links: they sit still at rest, and a hit
    // snaps the pins and throws them off.
    const f0 = addBody(makeRectBox(e, cx, baseY - 30, 190, 46, false, true));
    const f1 = addBody(makeRectBox(e, cx, baseY - 87, 170, 46, false, true));
    const f2 = addBody(makeRectBox(e, cx, baseY - 144, 150, 46, false, true));
    for (const [upper, lower] of [[f1, f0], [f2, f1]]) {
      e.addLink(makeLink(upper.particles[3], lower.particles[0], null, false));
      e.addLink(makeLink(upper.particles[2], lower.particles[1], null, false));
    }
    // Gold blocks balanced on the tower's top (11 px rest gap above it).
    const g1 = addBody(makeBox(e, cx - 52, baseY - 200, 44, true, true));
    const g2 = addBody(makeBox(e, cx + 52, baseY - 200, 44, true, true));
    // Pins are unbreakable: the short rest lengths make breakable pins
    // snap from the tower's own settle (a 2 px shift is 20% strain on an
    // 11 px link). The tower still falls as one piece when a bomb or a
    // volley of balls tips it, and the gold — pinned to it — comes down
    // with it, which is exactly the win condition.
    e.addLink(makeLink(g1.particles[3], f2.particles[0], null, false));
    e.addLink(makeLink(g1.particles[2], f2.particles[0], null, false));
    e.addLink(makeLink(g2.particles[3], f2.particles[1], null, false));
    e.addLink(makeLink(g2.particles[2], f2.particles[1], null, false));
    game.goldBlocks = [g1, g2];
    // A few loose balls on the ground to play with.
    addBody(makeBall(e, 220, baseY - 20, 18));
    addBody(makeBall(e, 1060, baseY - 20, 18));
  }

  // Level 2 — Jembatan: a chasm in the middle of the floor. The player
  // builds across it from the rim anchors, then drives the cart over.
  function buildBridge() {
    const e = game.engine;
    const gy = WORLD.groundY;
    // Rim anchors on both lips of the chasm (chasm: x 520..760).
    addBody(makeAnchor(e, 500, gy - 6));
    addBody(makeAnchor(e, 780, gy - 6));
    addBody(makeAnchor(e, 460, gy - 90));
    addBody(makeAnchor(e, 820, gy - 90));
    // Starter planks so the scene is not empty.
    const p1 = addBody(makePlank(e, 500, gy - 30, -0.5, 80));
    const p2 = addBody(makePlank(e, 780, gy - 30, 0.5, 80));
    void p1;
    void p2;
    // The cart waits on the left bank until the player sends it.
    game.cart = addBody(makeCart(e, 330, gy - 20));
    game.cart.rolling = false;
    game.cartGoalX = 980;
  }

  // Level 3 — Bebas: a crate house with a pinned roof and a rope swing.
  function buildFree() {
    const e = game.engine;
    const gy = WORLD.groundY;
    // Crate house: two boxes well apart (their corner particles must not
    // overlap) with a roof beam resting on them, pinned to two anchors.
    addBody(makeBox(e, 400, gy - 24, 48));
    addBody(makeBox(e, 488, gy - 24, 48));
    const roof = addBody(makeBeam(e, 368, gy - 52, 520, gy - 52, 6));
    const anchorL = addBody(makeAnchor(e, 368, gy - 52));
    const anchorR = addBody(makeAnchor(e, 520, gy - 52));
    // Pin the roof beam to its anchors so the house stands until it is hit.
    e.addLink(makeLink(anchorL.particles[0], roof.particles[0], 2, false));
    e.addLink(makeLink(anchorR.particles[0], roof.particles[roof.particles.length - 1], 2, false));
    // Rope swing with a ball at its end.
    const rope = addBody(makeRope(e, 880, 120, 170, 7));
    void rope;
    const end = rope.particles[rope.particles.length - 1];
    const swingBall = makeBall(e, end.x, end.y + 16, 20);
    addBody(swingBall);
    game.engine.addLink({ a: end, b: swingBall.particles[0], rest: 22, breakable: false, broken: false, strain: 0 });
    // Loose toys.
    addBody(makeBall(e, 200, gy - 18, 16));
    addBody(makeBall(e, 1080, gy - 18, 16, true));
    addBody(makeBox(e, 1020, gy - 24, 44));
  }

  function loadLevel(index) {
    clear();
    game.levelIndex = index;
    game.level = LEVELS[index];
    game.bombsLeft = game.level.bombs;
    game.ballsLeft = game.level.balls;
    game.budgetLeft = game.level.budget;
    ground();
    if (index === 0) buildTower();
    else if (index === 1) buildBridge();
    else buildFree();
  }

  function goldOffPedestal() {
    // A gold block counts as knocked off once it has fallen near the
    // ground or drifted away from the centre column.
    return game.goldBlocks.filter((g) => {
      const cx = (g.particles[0].x + g.particles[2].x) / 2;
      const cy = (g.particles[0].y + g.particles[2].y) / 2;
      return cy > WORLD.groundY - 60 || Math.abs(cx - 640) > 170;
    }).length;
  }

  function checkWin() {
    if (game.won) return;
    if (game.levelIndex === 0) {
      const off = goldOffPedestal();
      if (off >= 2) {
        game.won = true;
        game.winText = 'Menara runtuh! Kedua balok emas jatuh. +500';
        game.score += 500;
        game.events |= EVENT_WIN;
        sfx.win();
      }
    } else if (game.levelIndex === 1 && game.cart) {
      const cx = (game.cart.particles[0].x + game.cart.particles[1].x) / 2;
      if (cx > game.cartGoalX) {
        game.won = true;
        game.winText = 'Gerobak sampai di seberang! +500';
        game.score += 500;
        game.events |= EVENT_WIN;
        sfx.win();
      }
    }
  }

  function step() {
    game.events = 0;
    game.time += 1;
    for (let s = 0; s < WORLD.substeps; s++) {
      if (game.cart && game.cart.rolling) driveCart(game.cart, game.engine);
      game.engine.step();
    }
    checkWin();
    return game.events;
  }

  // Player actions -------------------------------------------------------
  function shootBall(x, y) {
    if (game.ballsLeft <= 0) return null;
    game.ballsLeft -= 1;
    const b = addBody(makeBall(game.engine, 90, 130, 16));
    const p = b.particles[0];
    const dx = x - p.x;
    const dy = y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = 26;
    p.px = p.x - (dx / d) * speed;
    p.py = p.y - (dy / d) * speed;
    sfx.shoot();
    game.undoStack.push(b);
    return b;
  }

  function dropBomb(x, y) {
    if (game.bombsLeft <= 0) return null;
    game.bombsLeft -= 1;
    const b = addBody(makeBomb(game.engine, x, y));
    b.fuse = 45;
    game.undoStack.push(b);
    sfx.place();
    return b;
  }

  function detonate(bomb) {
    const p = bomb.particles[0];
    game.engine.blast(p.x, p.y, 190, 16);
    game.engine.removeBody(bomb);
    game.bodies = game.bodies.filter((b) => b !== bomb);
    game.score += 10;
    game.events |= EVENT_BOMB;
    sfx.boom();
  }

  function sendCart() {
    if (game.cart) {
      game.cart.rolling = true;
      sfx.click();
    }
  }

  function tickBombs() {
    for (const b of [...game.bodies]) {
      if (b.kind !== 'bomb') continue;
      b.fuse -= 1;
      if (b.fuse <= 0) detonate(b);
    }
  }

  function spendBudget(cost) {
    if (game.budgetLeft < cost) return false;
    game.budgetLeft -= cost;
    return true;
  }

  function placePart(kind, x, y, angle = 0) {
    const e = game.engine;
    let b = null;
    if (kind === 'beam') {
      if (!spendBudget(3)) return null;
      b = addBody(makeBeam(e, x - 55, y, x + 55, y, 5));
    } else if (kind === 'plank') {
      if (!spendBudget(2)) return null;
      b = addBody(makePlank(e, x, y, angle, 90));
    } else if (kind === 'box') {
      if (!spendBudget(4)) return null;
      b = addBody(makeBox(e, x, y, 46));
    } else if (kind === 'rope') {
      if (!spendBudget(2)) return null;
      b = addBody(makeRope(e, x, y, 110, 6));
    } else if (kind === 'wheel') {
      if (!spendBudget(5)) return null;
      b = addBody(makeBall(e, x, y, 20));
      b.kind = 'wheel';
    } else if (kind === 'iron') {
      if (!spendBudget(3)) return null;
      b = addBody(makeBall(e, x, y, 18, true));
    }
    if (b) {
      game.undoStack.push(b);
      sfx.place();
    }
    return b;
  }

  function undo() {
    const b = game.undoStack.pop();
    if (!b) return;
    game.engine.removeBody(b);
    game.bodies = game.bodies.filter((x) => x !== b);
  }

  function removeAt(x, y) {
    let best = null;
    let bestD = 60;
    for (const b of game.bodies) {
      if (b.kind === 'anchor') continue;
      for (const p of b.particles) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = b; }
      }
    }
    if (best) {
      game.engine.removeBody(best);
      game.bodies = game.bodies.filter((b) => b !== best);
      sfx.click();
    }
  }

  loadLevel(0);
  return {
    game, loadLevel, step, shootBall, dropBomb, detonate, tickBombs,
    placePart, undo, removeAt, goldOffPedestal, sendCart,
  };
}
