// A small Verlet particle engine, written for this game.
// Particles carry a current and a previous position; constraints pull them
// back to their rest length; anything stretched past maxStrain snaps and
// reports itself so the game can flash, sound and score it.
import { WORLD } from './config.js';

export function makeParticle(x, y, radius, fixed = false, tag = '') {
  return {
    x, y, px: x, py: y,
    radius,
    fixed,
    tag,
    dead: false,
  };
}

export function makeLink(a, b, rest = null, breakable = true, surface = true) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  return {
    a, b,
    rest: rest ?? Math.max(1, len),
    breakable,
    broken: false,
    strain: 0,
    // A surface link is the outside of a part (a box edge, a beam): other
    // particles rest on it. A diagonal is interior structure and never
    // collides — it would wedge things apart like a ramp.
    surface,
  };
}

// One body is a bag of particles plus the links between them. Parts build
// bodies; the engine only ever sees particles and links.
export class Engine {
  constructor(onSnap) {
    this.particles = [];
    this.links = [];
    this.onSnap = onSnap || (() => {});
    this.shake = 0;
    this.particlesFx = [];
    // Adjacency: particle -> the particles it shares a link with. The
    // segment collision skips a particle linked to either end of the
    // segment, so a beam's own middle particle (which lies exactly on
    // its long link) is never shoved off it.
    this.adj = new Map();
  }

  addParticle(p) {
    this.particles.push(p);
    return p;
  }

  addLink(l) {
    this.links.push(l);
    if (!this.adj.has(l.a)) this.adj.set(l.a, new Set());
    if (!this.adj.has(l.b)) this.adj.set(l.b, new Set());
    this.adj.get(l.a).add(l.b);
    this.adj.get(l.b).add(l.a);
    return l;
  }

  removeBody(body) {
    for (const p of body.particles) p.dead = true;
    for (const l of body.links) l.broken = true;
    this.particles = this.particles.filter((p) => !p.dead);
    this.links = this.links.filter((l) => !l.broken);
  }

  // A radial blast: every loose particle near the centre gets a velocity
  // kick away from it. Fixed anchors do not move.
  blast(cx, cy, radius, power) {
    for (const p of this.particles) {
      if (p.fixed) continue;
      const dx = p.x - cx;
      const dy = p.y - cy;
      const d = Math.hypot(dx, dy) || 0.001;
      if (d > radius) continue;
      const fall = 1 - d / radius;
      const kick = power * fall;
      p.px -= (dx / d) * kick;
      p.py -= (dy / d) * kick - kick * 0.35;
    }
    this.shake = Math.max(this.shake, 14);
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 7;
      this.particlesFx.push({
        x: cx, y: cy,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2,
        life: 22 + Math.random() * 18,
        size: 2 + Math.random() * 4,
        kind: Math.random() < 0.5 ? 'fire' : 'smoke',
      });
    }
  }

  step() {
    const { gravity, airDrag, groundY, width } = WORLD;
    // Integrate.
    for (const p of this.particles) {
      if (p.fixed) continue;
      const vx = (p.x - p.px) * airDrag;
      const vy = (p.y - p.py) * airDrag;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + gravity;
    }
    // Solve constraints several times for stiffness.
    for (let pass = 0; pass < WORLD.constraintPasses; pass++) {
      for (const l of this.links) {
        if (l.broken) continue;
        const dx = l.b.x - l.a.x;
        const dy = l.b.y - l.a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const diff = (d - l.rest) / d;
        l.strain = Math.abs(d - l.rest) / l.rest;
        if (l.breakable && l.strain > WORLD.maxStrain) {
          l.broken = true;
          this.onSnap((l.a.x + l.b.x) / 2, (l.a.y + l.b.y) / 2);
          continue;
        }
        const offX = dx * 0.5 * diff;
        const offY = dy * 0.5 * diff;
        if (!l.a.fixed) { l.a.x += offX; l.a.y += offY; }
        if (!l.b.fixed) { l.b.x -= offX; l.b.y -= offY; }
      }
    }
    this.links = this.links.filter((l) => !l.broken);
    // Collisions: ground, walls, and particle against particle.
    for (const p of this.particles) {
      if (p.fixed) continue;
      if (p.y + p.radius > groundY) {
        p.y = groundY - p.radius;
        if (p.py > p.y) p.py = p.y + (p.y - p.py) * 0.3;
      }
      if (p.x - p.radius < 0) p.x = p.radius;
      if (p.x + p.radius > width) p.x = width - p.radius;
      if (p.y - p.radius < 0) p.y = p.radius;
    }
    for (let i = 0; i < this.particles.length; i++) {
      const a = this.particles[i];
      for (let j = i + 1; j < this.particles.length; j++) {
        const b = this.particles[j];
        const min = a.radius + b.radius;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) / d * 0.5;
        const ox = dx * push;
        const oy = dy * push;
        if (!a.fixed) { a.x -= ox; a.y -= oy; }
        if (!b.fixed) { b.x += ox; b.y += oy; }
      }
    }
    // Segment collision: a particle also rests on a link's segment, not
    // only on its endpoints. Without this a box falls through a beam it
    // should sit on, because the beam is only three particles with gaps
    // between them. The push goes back to the side the particle came
    // from (its previous position), so a particle that dips a hair below
    // the segment is pushed back up instead of through it.
    const SEG_R = 4;
    for (const l of this.links) {
      if (l.broken || !l.surface) continue;
      const ax = l.a.x, ay = l.a.y;
      const dx = l.b.x - ax, dy = l.b.y - ay;
      const len2 = dx * dx + dy * dy;
      if (len2 === 0) continue;
      for (const p of this.particles) {
        if (p.fixed || p === l.a || p === l.b) continue;
        // Part of the same body as this segment (linked to either end):
        // never collide with it — a beam's middle particle lies exactly
        // on its long link, and a box corner on its own diagonal.
        const neighbours = this.adj.get(p);
        if (neighbours && (neighbours.has(l.a) || neighbours.has(l.b))) continue;
        const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / len2));
        const cx = ax + dx * t;
        const cy = ay + dy * t;
        let ox = p.x - cx;
        let oy = p.y - cy;
        const dist = Math.hypot(ox, oy);
        const min = p.radius + SEG_R;
        if (dist >= min) continue;
        if (dist === 0) { ox = 0; oy = -1; }
        else {
          // Crossed the segment this step? Push back to the side it came from.
          const pvx = p.px - cx;
          const pvy = p.py - cy;
          if (ox * pvx + oy * pvy < 0) { ox = pvx; oy = pvy; }
          if (ox === 0 && oy === 0) { ox = 0; oy = -1; }
        }
        const len = Math.hypot(ox, oy) || 1;
        const push = (min - dist) / len;
        p.x += ox * push;
        p.y += oy * push;
      }
    }
    if (this.shake > 0) this.shake *= 0.86;
    // Dust and fire fade.
    for (const f of this.particlesFx) {
      f.x += f.vx;
      f.y += f.vy;
      f.vy += 0.08;
      f.life -= 1;
    }
    this.particlesFx = this.particlesFx.filter((f) => f.life > 0);
  }

  // A cheap impact estimate for thud sounds: how fast particles are moving.
  fastestSpeed() {
    let top = 0;
    for (const p of this.particles) {
      if (p.fixed) continue;
      const s = Math.abs(p.x - p.px) + Math.abs(p.y - p.py);
      if (s > top) top = s;
    }
    return top;
  }
}
