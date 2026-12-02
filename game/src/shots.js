// shots.js — deterministic staged scenes for the four screenshots, reached
// with ?shot=wave1 | wave5 | boss | gameover. These scenes are frozen renders
// of moments that really happen in play (same enemies, same HUD, same rules);
// they never change normal gameplay, which runs with no ?shot= parameter.
import { CX, CY, makeEnemy, makeBullet, makeBurst, makeRing, makePowerup, polar } from './entities.js';

function placeEnemy(G, type, angleDeg, dist, hp = null) {
  const e = makeEnemy(type, angleDeg, dist, G.wave);
  if (hp !== null) { e.hp = hp; e.maxHp = hp; }
  e.t = 0.6;
  G.enemies.push(e);
  return e;
}

function tracer(G, angle, dist, len = 42) {
  const x = CX + Math.cos(angle) * dist;
  const y = CY + Math.sin(angle) * dist;
  const b = makeBullet(x, y, angle);
  b.px = CX + Math.cos(angle) * (dist - len);
  b.py = CY + Math.sin(angle) * (dist - len);
  G.bullets.push(b);
  return b;
}

function burstAt(G, x, y, color, n) {
  // Pre-spread the burst ~0.3 s along each spark's velocity: a frozen shot
  // frame must show an expanded cloud, not one bright dot.
  for (const p of makeBurst(x, y, color, n, 300)) {
    p.x += p.vx * 0.3;
    p.y += p.vy * 0.3;
    p.life = 0.7;
    p.maxLife = 0.9;
    G.particles.push(p);
  }
}

export function applyShot(G, name) {
  G.shot = name;
  G.frozen = true;
  G.showHint = false;
  G.waveBannerT = 0;
  G.state = 'playing';
  const S = G.scoring;

  if (name === 'wave1') {
    // Early: clean first wave, control hint, one tracer mid-flight.
    G.wave = 1;
    G.waveTotal = 12;
    S.score = 150; S.combo = 0; S.kills = 2; S.heat = 12;
    G.lives = 3; G.bombs = 3;
    G.showHint = true;
    placeEnemy(G, 'ember', 25, 250);
    placeEnemy(G, 'ember', 55, 250);
    placeEnemy(G, 'ember', 125, 230);
    placeEnemy(G, 'ember', 205, 270);
    placeEnemy(G, 'ember', 335, 240);
    G.input.mouseX = 830; G.input.mouseY = 190;
    G.cannonAngle = Math.atan2(190 - CY, 830 - CX);
    tracer(G, G.cannonAngle, 190);
  } else if (name === 'wave5') {
    // Cover: dense wave 6 — spiral arc up top, fan cluster lower right,
    // spread fire fanning out, one power-up, combo x5, a kill bursting.
    G.wave = 6;
    G.waveTotal = 29;
    S.score = 2450; S.combo = 5; S.kills = 31; S.heat = 35;
    G.lives = 3; G.bombs = 2;
    G.power.spread = 8;
    const spiral = [
      ['ember', -165, 280], ['shard', -140, 260], ['dancer', -115, 240],
      ['bulwark', -90, 240], ['wisp', -65, 250], ['shard', -40, 270], ['ember', -15, 290],
    ];
    for (const [t, a, d] of spiral) placeEnemy(G, t, a, d);
    const fan = [
      ['ember', 30, 200], ['shard', 42, 230], ['ember', 55, 190],
      ['dancer', 68, 240], ['shard', 80, 210], ['bulwark', 25, 260],
    ];
    for (const [t, a, d] of fan) placeEnemy(G, t, a, d);
    G.powerups.push(makePowerup('shield', 310, 540));
    G.input.mouseX = 900; G.input.mouseY = 180;
    G.cannonAngle = Math.atan2(180 - CY, 900 - CX);
    for (const off of [-0.14, 0, 0.14]) tracer(G, G.cannonAngle + off, 210);
    burstAt(G, 820, 300, '#ff9a3c', 26);
    G.floaters.push({ x: 830, y: 272, text: '+240', life: 0.9, color: '#ffd23c' });
  } else if (name === 'boss') {
    // Late: Void Maw with a full escort ring, a bomb going off on the right,
    // heat bar nearly full, two lives left.
    G.wave = 10;
    G.waveTotal = 17;
    S.score = 8900; S.combo = 3; S.kills = 74; S.heat = 78;
    G.lives = 2; G.bombs = 1;
    G.power.rapid = 4;
    const boss = placeEnemy(G, 'maw', -140, 200, 18);
    boss.maxHp = 46;
    boss.hp = 18;
    G.boss = boss;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const e = makeEnemy(i % 2 ? 'shard' : 'ember', 0, 0, G.wave);
      e.x = boss.x + Math.cos(a) * 120;
      e.y = boss.y + Math.sin(a) * 120;
      e.t = 0.6;
      G.enemies.push(e);
    }
    burstAt(G, 880, 430, '#ff7a1a', 42);
    burstAt(G, 880, 430, '#ffd23c', 20);
    const ring = makeRing(880, 430, 150);
    ring.r = 95;
    G.rings.push(ring);
    G.flash = 0.12;
    G.input.mouseX = 560; G.input.mouseY = 300;
    G.cannonAngle = Math.atan2(300 - CY, 560 - CX);
    tracer(G, G.cannonAngle - 0.1, 200);
    tracer(G, G.cannonAngle + 0.08, 230);
    G.floaters.push({ x: 880, y: 392, text: '+480', life: 0.9, color: '#ffd23c' });
  } else if (name === 'gameover') {
    // Game over: the ember is dead, final score big and centred.
    G.state = 'gameover';
    G.wave = 8;
    G.waveTotal = 34;
    S.score = 12480; S.kills = 96; S.heat = 0; S.combo = 0;
    S.best = Math.max(S.best, 12480);
    G.lives = 0; G.bombs = 1;
    burstAt(G, CX, CY, '#ff5d5d', 30);
  }
}
