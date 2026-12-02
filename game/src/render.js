// render.js — everything the player sees: arena, ember, cannon, enemies, HUD, overlays.
// v2 fix: ring labels (x2/x3) and the score sit behind a dark pill, and shot
// compositions keep enemies out of the top HUD band, so no sprite ever covers text.
import { CENTER_X, CENTER_Y, ARENA_R } from './waves.js';
import { mulberry32 } from './waves.js';
import { KINDS, POWER_KINDS } from './entities.js';

const W = 1280;
const H = 720;
const EMBER_R = 26;
const CANNON_R = 78;

const STARS = (() => {
  const rnd = mulberry32(20261201);
  const out = [];
  for (let i = 0; i < 110; i++) {
    out.push({ x: rnd() * W, y: rnd() * H, r: 0.5 + rnd() * 1.4, a: 0.25 + rnd() * 0.55 });
  }
  return out;
})();

function pill(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function polygon(ctx, x, y, radius, sides, rot) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function flame(ctx, x, y, s, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.bezierCurveTo(7, -4, 8, 3, 5, 8);
  ctx.bezierCurveTo(3, 12, -3, 12, -5, 8);
  ctx.bezierCurveTo(-8, 3, -7, -4, 0, -12);
  ctx.closePath();
  if (lit) {
    ctx.fillStyle = '#ff9a3c';
    ctx.shadowColor = '#ff7a00';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(0, 4, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(160,160,190,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function bombIcon(ctx, x, y, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  if (lit) {
    ctx.fillStyle = '#2c2c50';
    ctx.fill();
    ctx.strokeStyle = '#ffd94a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#ffd94a';
    ctx.beginPath();
    ctx.moveTo(6, -6);
    ctx.quadraticCurveTo(11, -11, 14, -8);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(160,160,190,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnemy(ctx, e, now) {
  const k = KINDS[e.type] || KINDS.ember;
  let alpha = 1;
  if (e.type === 'wisp') {
    // Wisp blinks out on a 2 s cycle once it is close to the ember.
    const cyc = ((e.blinkT || 0) % 2.0);
    if (cyc > 1.4) alpha = 0.18;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(e.x, e.y);
  ctx.fillStyle = k.color;
  ctx.strokeStyle = k.color;
  ctx.shadowColor = k.color;
  ctx.shadowBlur = 14;
  const pulse = 1 + Math.sin(now / 300 + (e.seed || 0)) * 0.06;
  const r = (e.radius || 14) * pulse;
  if (k.shape === 'orb') {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(-r * 0.3, -r * 0.3, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  } else if (k.shape === 'diamond') {
    polygon(ctx, 0, 0, r + 3, 4, Math.PI / 4 + (e.t || 0) * 1.2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    polygon(ctx, 0, 0, r * 0.4, 4, Math.PI / 4);
    ctx.fill();
  } else if (k.shape === 'pentagon' || k.shape === 'hex') {
    const sides = k.shape === 'hex' ? 6 : 5;
    polygon(ctx, 0, 0, r + 4, sides, (e.t || 0) * 0.7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(10,10,30,0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = k.color;
    for (const [dx, dy] of [[-0.2, -0.15], [0.22, -0.12], [0, 0.22]]) {
      ctx.beginPath();
      ctx.arc(dx * r, dy * r, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.type === 'boss' && e.maxHp > 1) {
      // Boss HP bar above the maw.
      const w = 110;
      const frac = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(10,10,30,0.85)';
      ctx.fillRect(-w / 2, -r - 26, w, 7);
      ctx.fillStyle = '#ff3df0';
      ctx.fillRect(-w / 2, -r - 26, w * frac, 7);
    }
  } else {
    // Wisp: bright core inside a dashed ring.
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if ((e.hp || 1) < (e.maxHp || 1) && e.type !== 'boss') {
    // Small HP pips for multi-hit enemies.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < e.hp; i++) {
      ctx.beginPath();
      ctx.arc(-((e.hp - 1) * 5) + i * 10, -r - 10, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawHud(ctx, g) {
  const s = g.scoring;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Lives, top-left.
  ctx.fillStyle = '#ffd94a';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('E M B E R', 28, 26);
  for (let i = 0; i < 3; i++) flame(ctx, 40 + i * 28, 50, 1, i < g.lives);
  // Bombs under the lives.
  ctx.fillText('B O M B S', 28, 92);
  for (let i = 0; i < 3; i++) bombIcon(ctx, 40 + i * 30, 114, i < g.bombs);

  // Score, top-centre, on a dark pill so sprites never touch the digits.
  ctx.textAlign = 'center';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd94a';
  ctx.fillText('S C O R E', CENTER_X, 30);
  const scoreText = String(s.score);
  ctx.font = '800 46px system-ui, sans-serif';
  const sw = ctx.measureText(scoreText).width;
  ctx.fillStyle = 'rgba(6,6,26,0.82)';
  pill(ctx, CENTER_X - sw / 2 - 14, 38, sw + 28, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(scoreText, CENTER_X, 78);
  // Combo under the score, only once a streak actually multiplies.
  if (s.streak >= 3) {
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffb347';
    ctx.fillText(`COMBO x${s.combo}  (${s.streak} streak)`, CENTER_X, 112);
  }

  // Wave, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(`WAVE ${String(g.wave).padStart(2, '0')}`, 1256, 42);
  const bw = 156;
  const bx = 1256 - bw;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(bx, 54, bw, 8);
  ctx.fillStyle = '#ff9a3c';
  ctx.fillRect(bx, 54, bw * Math.max(0, Math.min(1, g.waveProgress || 0)), 8);
  ctx.fillStyle = '#ffd94a';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('WAVE PROGRESS', 1256, 82);

  // Heat, bottom-centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = s.overheated ? '#ff5d5d' : '#ffd94a';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(s.overheated ? 'OVERHEAT!' : 'HEAT', CENTER_X, 682);
  const hw = 220;
  const hx = CENTER_X - hw / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(hx, 690, hw, 10);
  ctx.fillStyle = s.heat > 70 ? '#ff5d3c' : '#ffd94a';
  ctx.fillRect(hx, 690, hw * Math.max(0, Math.min(1, s.heat / 100)), 10);

  // Active power-up timers, bottom-left.
  ctx.textAlign = 'left';
  ctx.font = '700 14px system-ui, sans-serif';
  let py = 690;
  if (g.spreadT > 0) { ctx.fillStyle = '#ffd94a'; ctx.fillText(`SPREAD ${Math.ceil(g.spreadT)}s`, 28, py); py -= 20; }
  if (g.rapidT > 0) { ctx.fillStyle = '#59e3ff'; ctx.fillText(`RAPID ${Math.ceil(g.rapidT)}s`, 28, py); py -= 20; }
  if (g.shieldT > 0) { ctx.fillStyle = '#7dff8a'; ctx.fillText('SHIELD', 28, py); }
}

export function render(g, ctx) {
  const now = g.frozen ? 1000 : g.now;
  ctx.save();
  if (g.shake > 0) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  }
  // Background.
  ctx.fillStyle = '#0a0a24';
  ctx.fillRect(-20, -20, W + 40, H + 40);
  for (const st of STARS) {
    ctx.globalAlpha = st.a;
    ctx.fillStyle = '#cfd4ff';
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Arena rings.
  ctx.strokeStyle = '#8a5a2e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, ARENA_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([5, 9]);
  ctx.strokeStyle = 'rgba(150,150,220,0.4)';
  ctx.lineWidth = 1.5;
  for (const r of [205, 130]) {
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Ring labels with dark pills: readable even when a sprite passes behind.
  ctx.textAlign = 'center';
  ctx.font = '700 15px system-ui, sans-serif';
  for (const [r, label] of [[205, 'x2'], [130, 'x3']]) {
    const tw = ctx.measureText(label).width;
    const lx = CENTER_X - tw / 2 - 7;
    const ly = CENTER_Y - r - 11;
    ctx.fillStyle = 'rgba(6,6,26,0.85)';
    pill(ctx, lx, ly, tw + 14, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#b678ff';
    ctx.fillText(label, CENTER_X, CENTER_Y - r + 5);
  }

  // Ember: pulsing core + glow.
  const pulse = 1 + Math.sin(now / 280) * 0.08;
  const glow = ctx.createRadialGradient(CENTER_X, CENTER_Y, 4, CENTER_X, CENTER_Y, 110);
  glow.addColorStop(0, 'rgba(255,140,40,0.55)');
  glow.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, 110, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff8a2a';
  ctx.shadowColor = '#ff7a00';
  ctx.shadowBlur = 26;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, EMBER_R * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd94a';
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, EMBER_R * 0.55 * pulse, 0, Math.PI * 2);
  ctx.fill();
  if (g.shieldT > 0) {
    ctx.strokeStyle = 'rgba(125,255,138,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, EMBER_R + 14, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Aim guide + cannon.
  if (g.state === 'playing') {
    const ax = CENTER_X + Math.cos(g.cannonAngle) * 150;
    const ay = CENTER_Y + Math.sin(g.cannonAngle) * 150;
    ctx.strokeStyle = 'rgba(255,217,74,0.35)';
    ctx.setLineDash([3, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(CENTER_X + Math.cos(g.cannonAngle) * (CANNON_R + 12), CENTER_Y + Math.sin(g.cannonAngle) * (CANNON_R + 12));
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Cannon: only while a run is live (hidden on menu / game over).
  if (g.state === 'playing' || g.state === 'paused') {
    const cx = CENTER_X + Math.cos(g.cannonAngle) * CANNON_R;
    const cy = CENTER_Y + Math.sin(g.cannonAngle) * CANNON_R;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(g.cannonAngle);
    ctx.fillStyle = '#3a3a66';
    ctx.strokeStyle = '#ffd94a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd94a';
    ctx.fillRect(8, -4, 20, 8);
    ctx.restore();
  }

  // Power-ups.
  for (const p of g.powerups) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a0a24';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(POWER_KINDS[p.kind].label[0], 0, 4);
    ctx.restore();
  }

  // Enemies, farthest first so near ones draw on top.
  const sorted = [...g.enemies].sort((a, b) => {
    const da = Math.hypot(a.x - CENTER_X, a.y - CENTER_Y);
    const db = Math.hypot(b.x - CENTER_X, b.y - CENTER_Y);
    return db - da;
  });
  for (const e of sorted) drawEnemy(ctx, e, now);

  // Warning triangles on the rim for enemies just entering (r > 290).
  ctx.fillStyle = '#ff4d4d';
  for (const e of g.enemies) {
    const d = Math.hypot(e.x - CENTER_X, e.y - CENTER_Y);
    if (d < 290) continue;
    const a = Math.atan2(e.y - CENTER_Y, e.x - CENTER_X);
    const tx = CENTER_X + Math.cos(a) * (ARENA_R - 4);
    const ty = CENTER_Y + Math.sin(a) * (ARENA_R - 4);
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(7, 7);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Bullets.
  for (const b of g.bullets) {
    ctx.fillStyle = '#ffe27a';
    ctx.shadowColor = '#ffd94a';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  // Particles.
  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Bomb flash.
  if (g.bombFlash > 0) {
    ctx.fillStyle = `rgba(255,240,180,${g.bombFlash * 0.35})`;
    ctx.fillRect(-20, -20, W + 40, H + 40);
  }

  drawHud(ctx, g);

  // Wave banner.
  if (g.bannerT > 0 && g.banner) {
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, g.bannerT);
    ctx.fillStyle = '#ffd94a';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText(g.banner, CENTER_X, 300);
    ctx.globalAlpha = 1;
  }

  // Hint line on early waves.
  if (g.state === 'playing' && g.wave === 1 && g.hintT > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText('Mouse to aim  ·  Hold click to fire  ·  SPACE bomb  ·  P pause  ·  R restart', CENTER_X, 632);
  }

  // Overlays.
  if (g.state === 'menu') {
    ctx.fillStyle = 'rgba(5,5,20,0.66)';
    ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff9a3c';
    ctx.font = '800 84px system-ui, sans-serif';
    ctx.fillText('EMBER RING', CENTER_X, 300);
    ctx.fillStyle = '#ffd94a';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText('GUARD THE LAST EMBER', CENTER_X, 344);
    const blink = 0.6 + 0.4 * Math.sin(now / 300);
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText('CLICK TO START', CENTER_X, 420);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText('Mouse to aim  ·  Hold click to fire  ·  SPACE bomb  ·  P pause  ·  R restart', CENTER_X, 480);
    if (g.scoring.best > 0) {
      ctx.fillStyle = '#ffd94a';
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText(`BEST  ${g.scoring.best}`, CENTER_X, 522);
    }
  } else if (g.state === 'paused') {
    ctx.fillStyle = 'rgba(5,5,20,0.6)';
    ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', CENTER_X, 350);
    ctx.fillStyle = '#ffd94a';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Press P to resume', CENTER_X, 400);
  } else if (g.state === 'gameover') {
    ctx.fillStyle = 'rgba(5,5,20,0.72)';
    ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6a4d';
    ctx.font = '800 72px system-ui, sans-serif';
    ctx.fillText('THE EMBER DIES', CENTER_X, 250);
    ctx.fillStyle = '#ffd94a';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('F I N A L   S C O R E', CENTER_X, 320);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 84px system-ui, sans-serif';
    ctx.fillText(String(g.scoring.score), CENTER_X, 410);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(`WAVE ${g.wave}   ·   ${g.scoring.kills} KILLS   ·   BEST ${g.scoring.best}`, CENTER_X, 462);
    const blink = 0.6 + 0.4 * Math.sin(now / 300);
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ffd94a';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('PRESS R TO REIGNITE', CENTER_X, 530);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
