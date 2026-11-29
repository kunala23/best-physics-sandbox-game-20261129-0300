// Drawing only: the engine's state in, pixels out. The 1280x800 world is
// scaled to fit the window. Beams glow orange as their strain grows, bombs
// tick with a fuse spark, dust and fire particles drift, and the HUD shows
// the goal, the score and the remaining bombs, balls and budget.
import { PALETTE, WORLD } from './config.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / WORLD.width, canvas.height / WORLD.height);
    view.x = (canvas.width - WORLD.width * view.scale) / 2;
    view.y = (canvas.height - WORLD.height * view.scale) / 2;
  }

  function sky() {
    const g = ctx.createLinearGradient(0, 0, 0, WORLD.height);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    // Distant hills and a moon, drawn once per frame from constants.
    ctx.fillStyle = '#16223a';
    ctx.beginPath();
    ctx.moveTo(0, 620);
    ctx.quadraticCurveTo(320, 520, 640, 610);
    ctx.quadraticCurveTo(960, 690, 1280, 580);
    ctx.lineTo(1280, WORLD.groundY);
    ctx.lineTo(0, WORLD.groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f5eeda';
    ctx.beginPath();
    ctx.arc(1120, 210, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e3d9b8';
    ctx.beginPath();
    ctx.arc(1108, 200, 7, 0, Math.PI * 2);
    ctx.arc(1132, 222, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function ground() {
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, WORLD.groundY, WORLD.width, WORLD.height - WORLD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, WORLD.groundY, WORLD.width, 10);
    ctx.fillStyle = '#6b543a';
    for (let x = 20; x < WORLD.width; x += 90) {
      ctx.fillRect(x, WORLD.groundY + 24, 34, 5);
    }
  }

  function drawLink(l) {
    const a = l.a;
    const b = l.b;
    const strain = Math.min(1, l.strain / 0.22);
    ctx.strokeStyle = strain > 0.45
      ? `rgb(255, ${Math.round(160 - strain * 110)}, 40)`
      : PALETTE.wood;
    ctx.lineWidth = strain > 0.45 ? 7 : 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    if (strain > 0.45) {
      ctx.strokeStyle = `rgba(255, 120, 30, ${0.25 + strain * 0.4})`;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  function drawBody(b) {
    const ps = b.particles;
    if (b.kind === 'box') {
      const [tl, tr, br, bl] = ps;
      // A box whose links broke is debris: draw its corners as rubble,
      // never a giant quad through scattered particles.
      if (b.links.some((l) => l.broken)) {
        ctx.fillStyle = b.gold ? PALETTE.gold : PALETTE.crate;
        for (const p of ps) ctx.fillRect(p.x - 7, p.y - 7, 14, 14);
        return;
      }
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tr.x, tr.y);
      ctx.lineTo(br.x, br.y);
      ctx.lineTo(bl.x, bl.y);
      ctx.closePath();
      ctx.fillStyle = b.gold ? PALETTE.gold : PALETTE.crate;
      ctx.fill();
      ctx.strokeStyle = b.gold ? '#a8840f' : PALETTE.woodDark;
      ctx.lineWidth = 3;
      ctx.stroke();
      if (b.gold) {
        ctx.fillStyle = '#fff3b0';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const cx = (tl.x + br.x) / 2;
        const cy = (tl.y + br.y) / 2;
        ctx.fillText('★', cx, cy);
      }
      return;
    }
    if (b.kind === 'ball' || b.kind === 'iron') {
      const p = ps[0];
      ctx.fillStyle = b.kind === 'iron' ? '#5b6470' : PALETTE.ball;
      ctx.beginPath();
      ctx.arc(p.x, p.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(p.x - b.radius * 0.35, p.y - b.radius * 0.35, b.radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (b.kind === 'wheel') {
      const p = ps[0];
      ctx.fillStyle = PALETTE.wheel;
      ctx.beginPath();
      ctx.arc(p.x, p.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d8dee9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, b.radius - 6, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }
    if (b.kind === 'bomb') {
      const p = ps[0];
      ctx.fillStyle = PALETTE.bomb;
      ctx.beginPath();
      ctx.arc(p.x, p.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.bombFuse;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - b.radius);
      ctx.quadraticCurveTo(p.x + 8, p.y - b.radius - 12, p.x + 14, p.y - b.radius - 6);
      ctx.stroke();
      const flick = 0.5 + Math.random() * 0.5;
      ctx.fillStyle = `rgba(255, ${Math.round(150 * flick + 60)}, 40, 0.9)`;
      ctx.beginPath();
      ctx.arc(p.x + 14, p.y - b.radius - 6, 4, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (b.kind === 'anchor') {
      const p = ps[0];
      ctx.fillStyle = PALETTE.steel;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d8dee9';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (b.kind === 'rope') {
      ctx.strokeStyle = PALETTE.rope;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ps[0].x, ps[0].y);
      for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
      ctx.stroke();
      return;
    }
    if (b.kind === 'cart') {
      // Chassis: wood panels between the frame particles.
      const [, , c1, c2, c3, c4] = ps;
      ctx.fillStyle = PALETTE.wood;
      ctx.beginPath();
      ctx.moveTo(c1.x, c1.y);
      ctx.lineTo(c2.x, c2.y);
      ctx.lineTo(c4.x, c4.y);
      ctx.lineTo(c3.x, c3.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Wheels.
      for (const w of [ps[0], ps[1]]) {
        ctx.fillStyle = PALETTE.wheel;
        ctx.beginPath();
        ctx.arc(w.x, w.y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d8dee9';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(w.x, w.y, 13, 0, Math.PI * 2);
        ctx.stroke();
      }
      return;
    }
    // Beams and planks are drawn from their links; nothing extra here.
  }

  function drawFx(engine) {
    for (const f of engine.particlesFx) {
      const alpha = Math.max(0, f.life / 40);
      ctx.fillStyle = f.kind === 'fire'
        ? `rgba(255, ${Math.round(120 + alpha * 100)}, 30, ${alpha})`
        : `rgba(180, 170, 150, ${alpha * 0.7})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * (1 + (1 - alpha) * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHud(game, toolName) {
    const g = game.game;
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(10, 14, 24, 0.55)';
    ctx.fillRect(0, 0, WORLD.width, 96);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Tumbang! — ${g.level.name}`, 18, 12);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(g.level.goal, 18, 46);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`Skor ${g.score}`, WORLD.width - 18, 12);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '18px system-ui, sans-serif';
    const bits = [];
    if (g.level.bombs > 0) bits.push(`Bom ${g.bombsLeft}`);
    if (g.level.balls > 0) bits.push(`Bola ${g.ballsLeft}`);
    if (g.level.budget > 0) bits.push(`Anggaran ${g.budgetLeft}`);
    bits.push(`Patah ${g.broken}`);
    ctx.fillText(bits.join('   '), WORLD.width - 18, 44);
    // Tool line.
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Alat: ${toolName}  (1-9 ganti alat · U urungkan · Spasi jeda · R ulang level · M bisu)`, 18, 72);
    if (g.won) {
      ctx.fillStyle = 'rgba(10, 20, 12, 0.72)';
      ctx.fillRect(0, 300, WORLD.width, 110);
      ctx.fillStyle = PALETTE.accent;
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MENANG!', WORLD.width / 2, 318);
      ctx.fillStyle = PALETTE.text;
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText(g.winText, WORLD.width / 2, 362);
    }
  }

  function draw(game, toolName, paused) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0e1626';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const e = game.game.engine;
    const shakeX = (Math.random() - 0.5) * e.shake;
    const shakeY = (Math.random() - 0.5) * e.shake;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    sky();
    ground();
    // Chasm shading on the bridge level.
    if (game.game.levelIndex === 1) {
      ctx.fillStyle = '#05080f';
      ctx.fillRect(520, WORLD.groundY, 240, WORLD.height - WORLD.groundY);
      ctx.fillStyle = '#0e1626';
      ctx.fillRect(520, WORLD.groundY, 240, 8);
    }
    for (const l of e.links) drawLink(l);
    for (const b of game.game.bodies) drawBody(b);
    drawFx(e);
    drawHud(game, toolName);
    if (paused) {
      ctx.fillStyle = 'rgba(8, 10, 18, 0.6)';
      ctx.fillRect(0, 0, WORLD.width, WORLD.height);
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Jeda — tekan Spasi untuk lanjut', WORLD.width / 2, 380);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize };
}
