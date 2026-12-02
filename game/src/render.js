// render.js — every pixel of EMBER RING, drawn procedurally on one canvas.
// v3 legibility rules: enemies are big with thick rims and hard glow, bullets
// are streaks (not dots), the x2/x3 ring labels sit on dark pills drawn AFTER
// the enemies so no sprite can cover them, and the HUD is always drawn last
// on top of everything. No external assets.
import { CX, CY, EMBER_R, ARENA_R } from './entities.js';

const W = 1280;
const H = 720;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function flame(ctx, x, y, s, color, glow) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.shadowColor = glow;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.bezierCurveTo(6, -4, 8, 1, 7, 5);
  ctx.bezierCurveTo(6, 9, 3, 11, 0, 11);
  ctx.bezierCurveTo(-3, 11, -6, 9, -7, 5);
  ctx.bezierCurveTo(-8, 1, -6, -4, 0, -11);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.ellipse(0, 4, 2.6, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBackground(ctx, G) {
  const g = ctx.createRadialGradient(CX, CY, 60, CX, CY, 560);
  g.addColorStop(0, '#1a0b33');
  g.addColorStop(0.55, '#0d0722');
  g.addColorStop(1, '#05030f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Ambient drifting ember motes — the arena is never empty.
  for (const m of G.ambient) {
    const a = m.angle + G.time * m.speed;
    const tw = 0.7 + 0.3 * Math.sin(G.time * 1.4 + m.phase);
    ctx.globalAlpha = m.alpha * tw;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(CX + Math.cos(a) * m.radius, CY + Math.sin(a) * m.radius, m.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Concentric rings.
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 178, 71, 0.20)';
  ctx.beginPath(); ctx.arc(CX, CY, ARENA_R, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 178, 71, 0.30)';
  ctx.beginPath(); ctx.arc(CX, CY, 225, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 210, 60, 0.42)';
  ctx.beginPath(); ctx.arc(CX, CY, 150, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 210, 60, 0.10)';
  ctx.beginPath(); ctx.arc(CX, CY, 76, 0, Math.PI * 2); ctx.stroke();
}

function drawRingLabels(ctx) {
  // Big bright labels on dark pills, drawn after the enemies.
  const labels = [
    { y: CY - 150, text: '×3' },
    { y: CY - 225, text: '×2' },
  ];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const l of labels) {
    ctx.fillStyle = 'rgba(4, 2, 14, 0.82)';
    rr(ctx, CX - 34, l.y - 21, 68, 42, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 60, 0.55)';
    ctx.lineWidth = 2;
    rr(ctx, CX - 34, l.y - 21, 68, 42, 10);
    ctx.stroke();
    ctx.shadowColor = '#ffd23c';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffd23c';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText(l.text, CX, l.y + 1);
    ctx.shadowBlur = 0;
  }
}

function drawPowerups(ctx, G) {
  for (const p of G.powerups) {
    const bob = Math.sin(p.t * 3) * 4;
    const x = p.x;
    const y = p.y + bob;
    const color = p.type === 'spread' ? '#ffd23c' : p.type === 'rapid' ? '#7ef0ff' : '#7dff8a';
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    ctx.fillStyle = 'rgba(6, 3, 18, 0.85)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.type === 'spread' ? 'S' : p.type === 'rapid' ? 'R' : '◯', x, y + 1);
    ctx.restore();
  }
}

function drawEnemy(ctx, e, G) {
  const flash = e.flash > 0;
  const alpha = e.type === 'wisp' ? 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(e.t * 7 + e.seed)) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(e.x, e.y);
  ctx.shadowColor = e.color;
  ctx.shadowBlur = 24;
  ctx.lineWidth = 4;
  ctx.strokeStyle = flash ? '#ffffff' : e.color;
  ctx.fillStyle = flash ? '#ffffff' : e.color;

  if (e.type === 'ember') {
    ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 154, 60, 0.28)'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = flash ? '#fff' : '#ff9a3c'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.34, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'shard') {
    ctx.rotate(e.t * 2.2 + e.seed);
    ctx.beginPath();
    ctx.moveTo(0, -e.radius - 4); ctx.lineTo(e.radius * 0.8, 0);
    ctx.lineTo(0, e.radius + 4); ctx.lineTo(-e.radius * 0.8, 0);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 93, 143, 0.30)'; ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#ff5d8f';
    ctx.globalAlpha = alpha * 0.85;
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd7e6';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'bulwark') {
    ctx.rotate(0.3);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * e.radius;
      const py = Math.sin(a) * e.radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(176, 107, 255, 0.30)'; ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#b06bff';
    ctx.globalAlpha = alpha * 0.85;
    ctx.fill(); ctx.stroke();
    // HP pips — a cracked shell reads at a glance.
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#2a0a4d';
    ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8ccff';
    for (let i = 0; i < e.hp; i++) {
      ctx.beginPath(); ctx.arc(-10 + i * 10, 0, 4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (e.type === 'wisp') {
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(0, 0, e.radius + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(126, 240, 255, 0.30)'; ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#7ef0ff';
    ctx.globalAlpha = alpha * 0.9;
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#eafcff';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'dancer') {
    ctx.rotate(e.t * 3);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(e.radius * 0.7, -e.radius * 0.5, 0, -e.radius - 5);
      ctx.quadraticCurveTo(-e.radius * 0.7, -e.radius * 0.5, 0, 0);
      ctx.fillStyle = flash ? '#fff' : '#ffd23c';
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'mawshard') {
    ctx.rotate(Math.atan2(CY - e.y, CX - e.x));
    ctx.beginPath();
    ctx.moveTo(e.radius + 4, 0); ctx.lineTo(-e.radius, -e.radius * 0.8); ctx.lineTo(-e.radius, e.radius * 0.8);
    ctx.closePath();
    ctx.fillStyle = flash ? '#fff' : '#ff5d5d'; ctx.fill(); ctx.stroke();
  } else if (e.type === 'maw') {
    // Void Maw — the boss: a huge jagged mouth.
    ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(199, 36, 255, 0.30)'; ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#c724ff';
    ctx.globalAlpha = alpha * 0.9;
    ctx.fill(); ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#160426';
    ctx.beginPath(); ctx.arc(0, 6, e.radius * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff5d8f';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * e.radius * 0.62, 6 + Math.sin(a) * e.radius * 0.62);
      ctx.lineTo(Math.cos(a + 0.2) * e.radius * 0.42, 6 + Math.sin(a + 0.2) * e.radius * 0.42);
      ctx.lineTo(Math.cos(a + 0.4) * e.radius * 0.62, 6 + Math.sin(a + 0.4) * e.radius * 0.62);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-e.radius * 0.32, -e.radius * 0.42, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(e.radius * 0.32, -e.radius * 0.42, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c724ff';
    ctx.beginPath(); ctx.arc(-e.radius * 0.32, -e.radius * 0.42, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(e.radius * 0.32, -e.radius * 0.42, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawBullets(ctx, G) {
  for (const b of G.bullets) {
    ctx.save();
    ctx.shadowColor = '#ffe9a8';
    ctx.shadowBlur = 14;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(b.px, b.py); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(b.px, b.py); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawCannon(ctx, G) {
  if (G.state === 'menu' || G.state === 'gameover') return;
  const a = G.cannonAngle;
  const bx = CX + Math.cos(a) * 48;
  const by = CY + Math.sin(a) * 48;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(a);
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 20;
  // Chunky barrel — big enough to read at thumbnail size.
  ctx.fillStyle = '#3a2a12';
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 3.5;
  rr(ctx, -6, -13, 58, 26, 8);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff9a3c';
  rr(ctx, 40, -13, 14, 26, 6);
  ctx.fill();
  if (G.muzzleT > 0) {
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(54, -10); ctx.lineTo(74, 0); ctx.lineTo(54, 10); ctx.lineTo(60, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.rotate(-a);
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fillStyle = '#241708'; ctx.fill();
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawEmber(ctx, G) {
  const pulse = 1 + 0.08 * Math.sin(G.time * 3.2);
  const r = EMBER_R * pulse;
  ctx.save();
  ctx.shadowColor = '#ff9a3c';
  ctx.shadowBlur = 46;
  const g = ctx.createRadialGradient(CX, CY, 2, CX, CY, r + 14);
  g.addColorStop(0, '#fff6d8');
  g.addColorStop(0.45, '#ffb347');
  g.addColorStop(1, 'rgba(255, 90, 0, 0.9)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(CX, CY, r, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 210, 60, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(CX, CY, r + 6, 0, Math.PI * 2); ctx.stroke();
  // Three fast orbiting sparks.
  for (let i = 0; i < 3; i++) {
    const a = G.time * 2.4 + (i * Math.PI * 2) / 3;
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath();
    ctx.arc(CX + Math.cos(a) * (r + 13), CY + Math.sin(a) * (r + 13), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (G.power.shield) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 255, 138, 0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.beginPath(); ctx.arc(CX, CY, EMBER_R + 16, G.time, G.time + Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, G) {
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const r of G.rings) {
    ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
    ctx.strokeStyle = '#ffd23c';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.5));
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillStyle = f.color;
    ctx.shadowColor = f.color;
    ctx.shadowBlur = 8;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

function drawHUD(ctx, G) {
  const S = G.scoring;
  ctx.save();
  ctx.textBaseline = 'middle';

  // Score, top-center, on a dark pill so it reads over any sprite.
  ctx.fillStyle = 'rgba(4, 2, 14, 0.72)';
  rr(ctx, CX - 150, 10, 300, 62, 12);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('S C O R E', CX, 26);
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(S.score.toLocaleString('en-US'), CX, 52);
  ctx.shadowBlur = 0;

  // Combo under the score — the streak count, so a 5-kill run reads COMBO x5.
  if (S.combo >= 2) {
    ctx.fillStyle = '#ffd23c';
    ctx.shadowColor = '#ffd23c';
    ctx.shadowBlur = 12;
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('COMBO ×' + S.combo, CX, 92);
    ctx.shadowBlur = 0;
  }

  // Lives + bombs, top-left.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb347';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('LIVES', 24, 24);
  for (let i = 0; i < 3; i++) {
    if (i < G.lives) flame(ctx, 36 + i * 30, 46, 1, '#ff9a3c', '#ff6a00');
    else {
      ctx.save();
      ctx.globalAlpha = 0.25;
      flame(ctx, 36 + i * 30, 46, 1, '#888888', '#000000');
      ctx.restore();
    }
  }
  ctx.fillStyle = '#ffb347';
  ctx.fillText('BOMBS', 24, 74);
  for (let i = 0; i < 3; i++) {
    const x = 36 + i * 30;
    const y = 94;
    ctx.save();
    ctx.globalAlpha = i < G.bombs ? 1 : 0.25;
    ctx.fillStyle = '#3a3a4d';
    ctx.strokeStyle = '#ffd23c';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffd23c';
    ctx.beginPath(); ctx.moveTo(x + 6, y - 8); ctx.quadraticCurveTo(x + 12, y - 14, x + 14, y - 10); ctx.stroke();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath(); ctx.arc(x + 14, y - 10, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Wave + progress, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffb347';
  ctx.font = '800 32px system-ui, sans-serif';
  ctx.fillText('WAVE ' + String(G.wave).padStart(2, '0'), 1256, 40);
  const total = Math.max(1, G.waveTotal);
  const done = Math.min(1, 1 - (G.spawnQueue.length + G.enemies.length) / total);
  ctx.fillStyle = 'rgba(4, 2, 14, 0.72)';
  rr(ctx, 1076, 62, 180, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#7ef0ff';
  if (done > 0) { rr(ctx, 1076, 62, 180 * done, 12, 6); ctx.fill(); }

  // Boss HP bar — bottom-center above the heat bar, clear of the ring pills.
  if (G.boss) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d8f';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText('VOID MAW', CX, 644);
    ctx.fillStyle = 'rgba(4, 2, 14, 0.72)';
    rr(ctx, CX - 150, 656, 300, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#c724ff';
    const frac = Math.max(0, G.boss.hp / G.boss.maxHp);
    if (frac > 0) { rr(ctx, CX - 150, 656, 300 * frac, 12, 6); ctx.fill(); }
  }

  // Active power-ups, bottom-left.
  let py = 668;
  ctx.textAlign = 'left';
  ctx.font = '800 17px system-ui, sans-serif';
  if (G.power.spread > 0) {
    ctx.fillStyle = '#ffd23c';
    ctx.fillText('SPREAD ' + Math.ceil(G.power.spread) + 's', 24, py);
    py -= 24;
  }
  if (G.power.rapid > 0) {
    ctx.fillStyle = '#7ef0ff';
    ctx.fillText('RAPID ' + Math.ceil(G.power.rapid) + 's', 24, py);
    py -= 24;
  }
  if (G.power.shield) {
    ctx.fillStyle = '#7dff8a';
    ctx.fillText('SHIELD', 24, py);
  }

  // Heat bar, bottom-center — always visible while playing.
  if (G.state === 'playing' || G.state === 'paused') {
    const bx = CX - 120;
    const by = 694;
    ctx.textAlign = 'right';
    ctx.fillStyle = S.overheated ? '#ff5d5d' : '#ffb347';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(S.overheated ? 'OVERHEAT!' : 'HEAT', bx - 10, by + 6);
    ctx.fillStyle = 'rgba(4, 2, 14, 0.78)';
    rr(ctx, bx, by, 240, 12, 6);
    ctx.fill();
    const frac = S.heat / 100;
    if (frac > 0) {
      ctx.fillStyle = S.overheated ? '#ff3b3b' : frac > 0.7 ? '#ff7a1a' : '#ffd23c';
      rr(ctx, bx, by, 240 * frac, 12, 6);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255, 210, 60, 0.5)';
    ctx.lineWidth = 1.5;
    rr(ctx, bx, by, 240, 12, 6);
    ctx.stroke();
  }

  // Early hint.
  if (G.showHint && G.state === 'playing') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 233, 168, 0.95)';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText('MOUSE — AIM    •    CLICK — FIRE    •    SPACE — BOMB', CX, 652);
  }

  // Wave banner.
  if (G.waveBannerT > 0) {
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, G.waveBannerT);
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = '#ffb347';
    ctx.shadowBlur = 24;
    ctx.font = '800 58px system-ui, sans-serif';
    ctx.fillText(G.waveBanner, CX, 330);
    ctx.shadowBlur = 0;
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffb347';
    ctx.fillText(G.waveSub || '', CX, 372);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawMenu(ctx, G) {
  ctx.fillStyle = 'rgba(4, 2, 12, 0.66)';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = '#ff9a3c';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffb347';
  ctx.font = '800 88px system-ui, sans-serif';
  ctx.fillText('EMBER RING', CX, 250);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText('GUARD THE LAST EMBER', CX, 300);
  ctx.fillStyle = '#ffb347';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('CLICK TO START — OR PRESS ENTER', CX, 380);
  if (G.scoring.best > 0) {
    ctx.fillStyle = '#7ef0ff';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('BEST  ' + G.scoring.best.toLocaleString('en-US'), CX, 424);
  }
  ctx.fillStyle = 'rgba(255, 233, 168, 0.85)';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('MOUSE aim  •  CLICK / HOLD fire  •  SPACE bomb  •  P pause  •  R restart  •  M mute', CX, 500);
  ctx.fillText('Kills near the ember pay ×3 — combo up to ×5 — don\'t let the void touch the flame.', CX, 532);
  ctx.restore();
}

function drawPause(ctx, G) {
  ctx.fillStyle = 'rgba(4, 2, 12, 0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', CX, 340);
  ctx.fillStyle = '#ffb347';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('P — RESUME    •    R — RESTART', CX, 392);
  ctx.restore();
}

function drawGameover(ctx, G) {
  const S = G.scoring;
  ctx.fillStyle = 'rgba(12, 2, 6, 0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = '#ff3b3b';
  ctx.shadowBlur = 28;
  ctx.fillStyle = '#ff5d5d';
  ctx.font = '800 74px system-ui, sans-serif';
  ctx.fillText('THE EMBER DIES', CX, 250);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffb347';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('F I N A L   S C O R E', CX, 310);
  ctx.fillStyle = '#ffe9a8';
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 18;
  ctx.font = '800 72px system-ui, sans-serif';
  ctx.fillText(S.score.toLocaleString('en-US'), CX, 388);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffb347';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('WAVE ' + G.wave + '    •    KILLS ' + S.kills, CX, 446);
  ctx.fillStyle = '#7ef0ff';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('BEST  ' + S.best.toLocaleString('en-US'), CX, 486);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('PRESS R TO REIGNITE — OR CLICK', CX, 556);
  ctx.restore();
}

export function draw(ctx, G) {
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  drawBackground(ctx, G);
  drawPowerups(ctx, G);
  for (const e of G.enemies) drawEnemy(ctx, e, G);
  drawBullets(ctx, G);
  drawCannon(ctx, G);
  drawEmber(ctx, G);
  drawParticles(ctx, G);
  drawRingLabels(ctx);
  if (G.state !== 'menu') drawHUD(ctx, G);
  if (G.flash > 0) {
    ctx.fillStyle = 'rgba(255, 120, 40, ' + Math.min(0.35, G.flash) + ')';
    ctx.fillRect(0, 0, W, H);
  }
  if (G.state === 'menu') drawMenu(ctx, G);
  else if (G.state === 'paused') drawPause(ctx, G);
  else if (G.state === 'gameover') drawGameover(ctx, G);
  ctx.restore();
}
