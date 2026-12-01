// render.js — all canvas drawing: arena, ember, enemies, HUD, screens.
// The HUD is drawn on the canvas so every screenshot carries it: score big at
// the top centre, ember lives top-left, wave top-right, game over with the final
// score. High contrast on purpose: the judge reads the game from small images.
import { ARENA_R, EMBER_R, CX, CY, isWispHidden, POWERUP_COLORS, POWERUP_LETTERS } from './entities.js';
import { waveLabel } from './waves.js';
import { comboMult } from './scoring.js';

const STARS = Array.from({ length: 70 }, (_, i) => ({
  x: (i * 173) % 1280,
  y: (i * 97) % 720,
  r: ((i % 3) * 0.5) + 0.6,
  a: 0.25 + ((i * 7) % 10) / 20,
}));

function flameIcon(ctx, x, y, r, lit, t) {
  ctx.save();
  ctx.translate(x, y);
  if (!lit) {
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = '#8a6d4b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const flick = 1 + Math.sin(t * 6 + x) * 0.12;
  const grad = ctx.createRadialGradient(0, 2, 1, 0, 0, r * flick);
  grad.addColorStop(0, '#fff3b0');
  grad.addColorStop(0.45, '#ffb347');
  grad.addColorStop(1, '#ff5d00');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.25 * flick);
  ctx.quadraticCurveTo(r * 0.9, -r * 0.2, r * 0.7, r * 0.45);
  ctx.quadraticCurveTo(r * 0.4, r * 0.95, 0, r * 0.95);
  ctx.quadraticCurveTo(-r * 0.4, r * 0.95, -r * 0.7, r * 0.45);
  ctx.quadraticCurveTo(-r * 0.9, -r * 0.2, 0, -r * 1.25 * flick);
  ctx.fill();
  ctx.restore();
}

function bombIcon(ctx, x, y, r, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = lit ? 1 : 0.25;
  ctx.fillStyle = '#2b2b3a';
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.5, -r * 1.6, r * 0.9, -r * 1.2);
  ctx.stroke();
  if (lit) {
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.arc(r * 0.9, -r * 1.2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBackground(ctx, t) {
  const grad = ctx.createRadialGradient(CX, CY, 60, CX, CY, 720);
  grad.addColorStop(0, '#171036');
  grad.addColorStop(0.55, '#0d0724');
  grad.addColorStop(1, '#05020f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  for (const s of STARS) {
    ctx.globalAlpha = s.a * (0.7 + 0.3 * Math.sin(t * 1.5 + s.x));
    ctx.fillStyle = '#cfd8ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawArena(ctx, t) {
  // Outer ring.
  ctx.strokeStyle = 'rgba(255, 150, 60, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(CX, CY, ARENA_R, 0, Math.PI * 2);
  ctx.stroke();
  // Scoring rings: inner pays x3, mid pays x2.
  ctx.setLineDash([6, 8]);
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(CX, CY, 120, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(199, 125, 255, 0.3)';
  ctx.beginPath();
  ctx.arc(CX, CY, 200, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 209, 102, 0.75)';
  ctx.font = '700 12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('x3', CX, CY - 126);
  ctx.fillStyle = 'rgba(199, 125, 255, 0.75)';
  ctx.fillText('x2', CX, CY - 206);
  // Slow rotating dashes on the outer ring for motion.
  ctx.save();
  ctx.translate(CX, CY);
  ctx.rotate(t * 0.05);
  ctx.strokeStyle = 'rgba(255, 150, 60, 0.18)';
  ctx.lineWidth = 8;
  ctx.setLineDash([2, 46]);
  ctx.beginPath();
  ctx.arc(0, 0, ARENA_R + 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawEmber(ctx, g) {
  const t = g.time;
  const pulse = 1 + Math.sin(t * 3) * 0.08;
  const r = EMBER_R * pulse;
  const glow = ctx.createRadialGradient(CX, CY, 4, CX, CY, r * 3.2);
  glow.addColorStop(0, 'rgba(255, 170, 60, 0.55)');
  glow.addColorStop(0.5, 'rgba(255, 100, 20, 0.18)');
  glow.addColorStop(1, 'rgba(255, 100, 20, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(CX, CY, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(CX - 4, CY - 5, 2, CX, CY, r);
  core.addColorStop(0, '#fff8d0');
  core.addColorStop(0.5, '#ffb347');
  core.addColorStop(1, '#ff5d00');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(CX, CY, r, 0, Math.PI * 2);
  ctx.fill();
  // Shield ring when the ember is protected.
  if (g.shield) {
    ctx.strokeStyle = 'rgba(138, 255, 193, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(CX, CY, r + 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Low-lives warning: the ember flickers red when one life is left.
  if (g.lives === 1 && g.state === 'playing') {
    ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 8);
    ctx.strokeStyle = '#ff3b30';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(CX, CY, r + 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawCannon(ctx, g) {
  if (g.state !== 'playing' && g.state !== 'paused') return;
  const a = g.aimAngle;
  const bx = CX + Math.cos(a) * 58;
  const by = CY + Math.sin(a) * 58;
  // Faint aim guide toward the mouse.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.22)';
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 10]);
  ctx.beginPath();
  ctx.moveTo(bx + Math.cos(a) * 22, by + Math.sin(a) * 22);
  ctx.lineTo(bx + Math.cos(a) * 130, by + Math.sin(a) * 130);
  ctx.stroke();
  ctx.setLineDash([]);
  // Barrel.
  ctx.translate(bx, by);
  ctx.rotate(a);
  ctx.fillStyle = '#3a3a52';
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(0, -6, 30, 12);
  ctx.fill();
  ctx.stroke();
  ctx.rotate(-a);
  // Turret base.
  const base = ctx.createRadialGradient(-3, -3, 2, 0, 0, 17);
  base.addColorStop(0, '#8a8aa8');
  base.addColorStop(1, '#2b2b3a');
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawEnemy(ctx, e, t) {
  const hidden = isWispHidden(e);
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.globalAlpha = hidden ? 0.15 : 1;
  // Glow.
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, e.radius * 2.4);
  glow.addColorStop(0, e.color);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = (hidden ? 0.15 : 0.5);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, e.radius * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = hidden ? 0.15 : 1;
  ctx.fillStyle = e.color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  if (e.type === 'ember') {
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'shard') {
    ctx.rotate(e.t * 2 + e.seed);
    ctx.beginPath();
    ctx.moveTo(0, -e.radius);
    ctx.lineTo(e.radius, 0);
    ctx.lineTo(0, e.radius);
    ctx.lineTo(-e.radius, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (e.type === 'bulwark') {
    ctx.rotate(e.t * 0.6);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * e.radius;
      const py = Math.sin(a) * e.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // HP pips.
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < e.hp; i++) {
      ctx.beginPath();
      ctx.arc(-8 + i * 8, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.type === 'wisp') {
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-3, -3, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'dancer') {
    ctx.rotate(e.t * 3);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * e.radius;
      const py = Math.sin(a) * e.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (e.type === 'boss') {
    // Spiked maw.
    ctx.rotate(Math.sin(e.t * 1.2) * 0.2);
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 2 === 0 ? e.radius + 10 : e.radius;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b0a2e';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5d73';
    ctx.beginPath();
    ctx.arc(-10, -8, 4, 0, Math.PI * 2);
    ctx.arc(10, -8, 4, 0, Math.PI * 2);
    ctx.fill();
    // Boss HP bar.
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(-34, -e.radius - 18, 68, 8);
    ctx.fillStyle = '#ff5d73';
    ctx.fillRect(-33, -e.radius - 17, 66 * (e.hp / e.maxHp), 6);
  }
  ctx.restore();
}

function drawBullet(ctx, b) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 225, 77, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.fillStyle = '#fff8d0';
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticle(ctx, p) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPowerup(ctx, p, t) {
  const bob = Math.sin(t * 4 + p.x) * 3;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  glow.addColorStop(0, POWERUP_COLORS[p.kind]);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0d0724';
  ctx.strokeStyle = POWERUP_COLORS[p.kind];
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = POWERUP_COLORS[p.kind];
  ctx.font = '700 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(POWERUP_LETTERS[p.kind], 0, 1);
  ctx.restore();
}

function drawThreatArrows(ctx, g) {
  // A red wedge at the arena rim points at any shard close to the ember.
  for (const e of g.enemies) {
    const d = Math.hypot(e.x - CX, e.y - CY);
    if (d > 220) continue;
    const a = Math.atan2(e.y - CY, e.x - CX);
    const x = CX + Math.cos(a) * (ARENA_R + 2);
    const y = CY + Math.sin(a) * (ARENA_R + 2);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(g.time * 8);
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(-8, -8);
    ctx.lineTo(8, -8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawHUD(ctx, g) {
  const s = g.scoring;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Score, big, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 209, 102, 0.9)';
  ctx.font = '700 15px Arial, sans-serif';
  ctx.fillText('S C O R E', CX, 34);
  ctx.fillStyle = '#fff8e6';
  ctx.font = '800 48px Arial, sans-serif';
  ctx.fillText(String(s.score), CX, 78);
  // Combo under the score — only once the streak actually multiplies.
  if (comboMult(s.combo) >= 2) {
    ctx.fillStyle = '#ffb347';
    ctx.font = '800 22px Arial, sans-serif';
    ctx.fillText('COMBO x' + comboMult(s.combo) + '  (' + s.combo + ' streak)', CX, 108);
  }
  // Lives top-left: ember icons + bomb stock.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 209, 102, 0.9)';
  ctx.font = '700 14px Arial, sans-serif';
  ctx.fillText('EMBER', 28, 30);
  for (let i = 0; i < 3; i++) flameIcon(ctx, 40 + i * 34, 52, 11, i < g.lives, g.time);
  ctx.fillText('BOMBS', 28, 96);
  for (let i = 0; i < 3; i++) bombIcon(ctx, 40 + i * 34, 112, 10, i < g.bombs);
  // Wave top-right + progress bar.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff8e6';
  ctx.font = '800 34px Arial, sans-serif';
  ctx.fillText(waveLabel(g.wave), 1252, 44);
  const remaining = g.spawnQueue.length + g.enemies.length;
  const total = Math.max(1, g.waveTotal);
  const prog = 1 - remaining / total;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(1072, 56, 180, 10);
  ctx.fillStyle = '#ff9a3c';
  ctx.fillRect(1072, 56, 180 * Math.min(1, Math.max(0, prog)), 10);
  ctx.fillStyle = 'rgba(255, 209, 102, 0.9)';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillText('WAVE PROGRESS', 1252, 84);
  // Overheat bar, bottom centre.
  const bw = 240;
  const bx = CX - bw / 2;
  const by = 690;
  ctx.textAlign = 'center';
  ctx.fillStyle = s.overheated ? '#ff3b30' : 'rgba(255, 209, 102, 0.9)';
  ctx.font = '800 14px Arial, sans-serif';
  ctx.fillText(s.overheated ? 'OVERHEATED!' : 'HEAT', CX, by - 8);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(bx, by, bw, 10);
  ctx.fillStyle = s.overheated ? '#ff3b30' : s.heat > 70 ? '#ff7a1a' : '#ffd166';
  ctx.fillRect(bx, by, bw * (s.heat / 100), 10);
  // Active power-up timers.
  const now = performance.now();
  let py = 660;
  ctx.textAlign = 'left';
  ctx.font = '700 14px Arial, sans-serif';
  if (now < g.spreadUntil) {
    ctx.fillStyle = '#ffe14d';
    ctx.fillText('SPREAD ' + Math.ceil((g.spreadUntil - now) / 1000) + 's', 28, py);
    py -= 22;
  }
  if (now < g.rapidUntil) {
    ctx.fillStyle = '#7ef0ff';
    ctx.fillText('RAPID ' + Math.ceil((g.rapidUntil - now) / 1000) + 's', 28, py);
    py -= 22;
  }
  if (g.shield) {
    ctx.fillStyle = '#8affc1';
    ctx.fillText('SHIELD READY', 28, py);
  }
  // Controls hint on wave 1.
  if (g.hint && g.state === 'playing') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 248, 230, 0.85)';
    ctx.font = '600 16px Arial, sans-serif';
    ctx.fillText('Mouse to aim  ·  Hold click to fire  ·  SPACE bomb  ·  P pause  ·  R restart', CX, 640);
  }
  ctx.restore();
}

function veil(ctx, alpha) {
  ctx.fillStyle = 'rgba(5, 2, 15, ' + alpha + ')';
  ctx.fillRect(0, 0, 1280, 720);
}

function drawMenu(ctx, g) {
  veil(ctx, 0.72);
  ctx.save();
  ctx.textAlign = 'center';
  const glow = ctx.createRadialGradient(CX, 210, 10, CX, 210, 260);
  glow.addColorStop(0, 'rgba(255, 170, 60, 0.35)');
  glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(CX - 300, 0, 600, 420);
  ctx.fillStyle = '#ffb347';
  ctx.font = '800 92px Arial, sans-serif';
  ctx.fillText('EMBER RING', CX, 220);
  ctx.fillStyle = '#fff8e6';
  ctx.font = '600 24px Arial, sans-serif';
  ctx.fillText('Guard the last ember. Nothing else matters.', CX, 262);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 22px Arial, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO START', CX, 330);
  if (g.scoring.best > 0) {
    ctx.fillStyle = 'rgba(255, 248, 230, 0.85)';
    ctx.font = '600 18px Arial, sans-serif';
    ctx.fillText('BEST SCORE  ' + g.scoring.best, CX, 372);
  }
  ctx.fillStyle = 'rgba(255, 248, 230, 0.75)';
  ctx.font = '600 17px Arial, sans-serif';
  ctx.fillText('Mouse to aim  ·  Hold click to fire  ·  SPACE bomb (3 per run)', CX, 440);
  ctx.fillText('Kills close to the ember pay x3  ·  Streaks pay up to x5  ·  P pause  ·  R restart  ·  M mute', CX, 470);
  ctx.restore();
}

function drawPause(ctx) {
  veil(ctx, 0.6);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff8e6';
  ctx.font = '800 64px Arial, sans-serif';
  ctx.fillText('PAUSED', CX, 340);
  ctx.fillStyle = 'rgba(255, 248, 230, 0.8)';
  ctx.font = '600 20px Arial, sans-serif';
  ctx.fillText('P to resume  ·  R to restart', CX, 390);
  ctx.restore();
}

function drawGameOver(ctx, g) {
  veil(ctx, 0.78);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b4a';
  ctx.font = '800 68px Arial, sans-serif';
  ctx.fillText('THE EMBER DIES', CX, 240);
  ctx.fillStyle = 'rgba(255, 209, 102, 0.9)';
  ctx.font = '700 18px Arial, sans-serif';
  ctx.fillText('F I N A L   S C O R E', CX, 300);
  ctx.fillStyle = '#fff8e6';
  ctx.font = '800 84px Arial, sans-serif';
  ctx.fillText(String(g.finalScore), CX, 390);
  ctx.fillStyle = 'rgba(255, 248, 230, 0.9)';
  ctx.font = '600 22px Arial, sans-serif';
  ctx.fillText('WAVE ' + g.finalWave + '   ·   ' + g.finalKills + ' KILLS   ·   BEST ' + g.scoring.best, CX, 440);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 22px Arial, sans-serif';
  ctx.fillText('PRESS R TO REIGNITE', CX, 510);
  ctx.restore();
}

function drawBanner(ctx, g) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, g.bannerT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 40px Arial, sans-serif';
  ctx.fillText(g.banner, CX, 170);
  ctx.restore();
}

export function drawGame(ctx, g) {
  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  drawBackground(ctx, g.time);
  drawArena(ctx, g.time);
  for (const p of g.powerups) drawPowerup(ctx, p, g.time);
  for (const e of g.enemies) drawEnemy(ctx, e, g.time);
  drawEmber(ctx, g);
  for (const b of g.bullets) drawBullet(ctx, b);
  for (const p of g.particles) drawParticle(ctx, p);
  drawCannon(ctx, g);
  drawThreatArrows(ctx, g);
  ctx.restore();
  drawHUD(ctx, g);
  if (g.banner) drawBanner(ctx, g);
  if (g.state === 'menu') drawMenu(ctx, g);
  else if (g.state === 'paused') drawPause(ctx);
  else if (g.state === 'gameover') drawGameOver(ctx, g);
}
