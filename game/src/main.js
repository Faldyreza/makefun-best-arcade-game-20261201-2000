// main.js — game loop, state machine, wiring. One frame of input, one update,
// one draw. The cannon answers in the same frame; restart is instant.
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawGame } from './render.js';
import {
  spawnEnemy,
  makeBullet,
  makeParticles,
  makePowerup,
  updateEnemy,
  updateBullet,
  updateParticle,
  updatePowerup,
  isWispHidden,
  ARENA_R,
  EMBER_R,
  CX,
  CY,
  POWERUP_TYPES,
} from './entities.js';
import { buildWave, waveLabel, bossWave } from './waves.js';
import {
  createScoring,
  awardKill,
  resetCombo,
  waveBonus,
  heatShot,
  coolHeat,
  saveBest,
} from './scoring.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = createInput(canvas);
const audio = createAudio();
const g = {
  state: 'menu', // menu | playing | paused | gameover
  time: 0,
  frozen: false,
  wave: 1,
  lives: 3,
  bombs: 3,
  shield: false,
  enemies: [],
  bullets: [],
  particles: [],
  powerups: [],
  spawnQueue: [],
  waveTime: 0,
  waveSpawned: 0,
  waveTotal: 0,
  clearTimer: 0,
  fireTimer: 0,
  shake: 0,
  banner: '',
  bannerT: 0,
  aimAngle: -Math.PI / 2,
  hint: false,
  spreadUntil: 0,
  rapidUntil: 0,
  volleyId: 0,
  volleys: new Map(),
  finalScore: 0,
  finalWave: 0,
  finalKills: 0,
  scoring: createScoring(),
  input,
  audio,
};
window.__emberRing = g; // debug handle for playtests

function distToEmber(e) {
  return Math.hypot(e.x - CX, e.y - CY);
}

function showBanner(text, dur) {
  g.banner = text;
  g.bannerT = dur;
}

function startWave(n) {
  g.wave = n;
  g.spawnQueue = buildWave(n);
  g.waveTime = 0;
  g.waveSpawned = 0;
  g.waveTotal = g.spawnQueue.length;
  g.hint = n === 1;
}

function startGame() {
  g.scoring.score = 0;
  g.scoring.combo = 0;
  g.scoring.kills = 0;
  g.scoring.heat = 0;
  g.scoring.overheated = false;
  g.wave = 1;
  g.lives = 3;
  g.bombs = 3;
  g.shield = false;
  g.enemies = [];
  g.bullets = [];
  g.particles = [];
  g.powerups = [];
  g.volleys.clear();
  g.spreadUntil = 0;
  g.rapidUntil = 0;
  g.clearTimer = 0;
  g.shake = 0;
  startWave(1);
  g.state = 'playing';
  audio.ensure();
  audio.startMusic();
  showBanner('WAVE 1', 1.6);
}

function killEnemy(e, scoreScale = 1) {
  const idx = g.enemies.indexOf(e);
  if (idx >= 0) g.enemies.splice(idx, 1);
  const d = distToEmber(e);
  let pts = awardKill(g.scoring, e.type, d);
  if (scoreScale !== 1) {
    const adj = Math.round(pts * scoreScale);
    g.scoring.score += adj - pts;
    pts = adj;
  }
  g.particles.push(...makeParticles(e.x, e.y, e.color, e.type === 'boss' ? 40 : 12, e.type === 'boss' ? 320 : 200));
  audio.hit();
  // A Bulwark splits into two Embers when it breaks.
  if (e.type === 'bulwark') {
    for (const off of [-0.5, 0.5]) {
      const a = Math.atan2(e.y - CY, e.x - CX) + off;
      const m = spawnEnemy('ember', a, Math.max(60, d - 10), g.wave);
      m.x = e.x + Math.cos(a) * 20;
      m.y = e.y + Math.sin(a) * 20;
      g.enemies.push(m);
    }
  }
  if (e.type === 'boss') {
    showBanner('VOID MAW DESTROYED  +' + pts, 1.8);
    audio.fanfare();
  }
  if (Math.random() < 0.12 && e.type !== 'boss') {
    const kind = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    g.powerups.push(makePowerup(e.x, e.y, kind));
  }
}

function emberHit(e) {
  const idx = g.enemies.indexOf(e);
  if (idx >= 0) g.enemies.splice(idx, 1);
  resetCombo(g.scoring);
  g.particles.push(...makeParticles(CX, CY, '#ff5d73', 24, 260));
  g.shake = 12;
  if (g.shield) {
    g.shield = false;
    showBanner('SHIELD ABSORBED THE HIT', 1.4);
    return;
  }
  g.lives -= e.type === 'boss' ? 2 : 1;
  audio.alarm();
  if (g.lives <= 0) {
    g.lives = 0;
    gameOver();
  }
}

function gameOver() {
  g.state = 'gameover';
  g.finalScore = g.scoring.score;
  g.finalWave = g.wave;
  g.finalKills = g.scoring.kills;
  saveBest(g.scoring);
  audio.stopMusic();
  audio.gameover();
}

function fireBullet(now) {
  const s = g.scoring;
  if (s.overheated) return;
  const spread = now < g.spreadUntil;
  const angles = spread ? [-0.21, 0, 0.21] : [0];
  const vol = ++g.volleyId;
  g.volleys.set(vol, { alive: angles.length, hit: false });
  for (const off of angles) {
    const a = g.aimAngle + off;
    const bx = CX + Math.cos(a) * 78;
    const by = CY + Math.sin(a) * 78;
    const b = makeBullet(bx, by, a);
    b.vol = vol;
    g.bullets.push(b);
  }
  heatShot(s, now);
  audio.shoot();
  g.particles.push(...makeParticles(CX + Math.cos(g.aimAngle) * 84, CY + Math.sin(g.aimAngle) * 84, '#ffd166', 3, 90));
}

function retireBullet(b, hit) {
  const idx = g.bullets.indexOf(b);
  if (idx >= 0) g.bullets.splice(idx, 1);
  const v = g.volleys.get(b.vol);
  if (!v) return;
  if (hit) v.hit = true;
  v.alive -= 1;
  // A whole volley that hit nothing is a miss: the streak resets.
  if (v.alive <= 0) {
    if (!v.hit) resetCombo(g.scoring);
    g.volleys.delete(b.vol);
  }
}

function detonateBomb() {
  if (g.bombs <= 0 || g.state !== 'playing') return;
  g.bombs--;
  audio.boom();
  g.shake = 14;
  g.particles.push({ x: CX, y: CY, vx: 0, vy: 0, life: 0.4, maxLife: 0.4, color: '#ffffff', size: 320 });
  for (const e of [...g.enemies]) {
    if (e.type === 'boss') {
      e.hp -= 15;
      if (e.hp <= 0) killEnemy(e, 0.5);
      continue;
    }
    killEnemy(e, 0.5);
  }
}

function collectPowerup(p, now) {
  const idx = g.powerups.indexOf(p);
  if (idx >= 0) g.powerups.splice(idx, 1);
  if (p.kind === 'spread') g.spreadUntil = now + 12000;
  if (p.kind === 'rapid') g.rapidUntil = now + 10000;
  if (p.kind === 'shield') g.shield = true;
  audio.powerup();
  showBanner(p.kind.toUpperCase() + '!', 1.0);
}

function handleKeys(now) {
  const clicked = input.consumeClick();
  if (input.pressed.size > 0 || clicked) audio.ensure();
  if (input.pressed.has('Enter') || (clicked && (g.state === 'menu' || g.state === 'gameover'))) {
    if (g.state === 'menu' || g.state === 'gameover') startGame();
  }
  if (input.pressed.has('KeyR') && g.state !== 'menu') startGame();
  if (input.pressed.has('KeyP') && (g.state === 'playing' || g.state === 'paused')) {
    g.state = g.state === 'playing' ? 'paused' : 'playing';
  }
  if (input.pressed.has('KeyM')) {
    const m = audio.toggleMute();
    showBanner(m ? 'MUTED' : 'SOUND ON', 0.8);
  }
  if (input.pressed.has('Space')) detonateBomb();
  input.endFrame();
}

function update(dt, now) {
  g.time += dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - 40 * dt);
  if (g.bannerT > 0) {
    g.bannerT -= dt;
    if (g.bannerT <= 0) g.banner = '';
  }
  coolHeat(g.scoring, dt, now);
  audio.tickMusic(now);
  if (g.state !== 'playing') return;

  input.updateAim();
  g.aimAngle = input.aimAngle;

  // Firing while the mouse is held.
  const rate = now < g.rapidUntil ? 0.0625 : 0.125;
  g.fireTimer -= dt;
  if (input.firing && g.fireTimer <= 0 && !g.scoring.overheated) {
    fireBullet(now);
    g.fireTimer = rate;
  }

  // Spawn director.
  g.waveTime += dt;
  while (g.spawnQueue.length > 0 && g.spawnQueue[0].at <= g.waveTime) {
    const ev = g.spawnQueue.shift();
    g.enemies.push(spawnEnemy(ev.type, ev.angle, ARENA_R + 24, g.wave));
    g.waveSpawned++;
  }

  // Enemies advance; the boss births shards.
  for (const e of [...g.enemies]) {
    updateEnemy(e, dt);
    if (e.type === 'boss') {
      e.spawnTimer += dt;
      if (e.spawnTimer >= 2.5) {
        e.spawnTimer = 0;
        const a = Math.atan2(e.y - CY, e.x - CX);
        g.enemies.push(spawnEnemy('shard', a, Math.max(80, distToEmber(e)), g.wave));
      }
    }
    if (distToEmber(e) < EMBER_R + e.radius - 2) emberHit(e);
  }

  // Bullets fly, hit, or leave the arena.
  for (const b of [...g.bullets]) {
    updateBullet(b, dt);
    let dead = b.life <= 0;
    let hit = false;
    if (!dead) {
      if (Math.hypot(b.x - CX, b.y - CY) > ARENA_R + 140 || b.x < -20 || b.x > 1300 || b.y < -20 || b.y > 740) {
        dead = true;
      } else {
        for (const e of [...g.enemies]) {
          if (isWispHidden(e)) continue;
          if (Math.hypot(b.x - e.x, b.y - e.y) < b.radius + e.radius) {
            dead = true;
            hit = true;
            e.hp -= 1;
            g.particles.push(...makeParticles(b.x, b.y, '#ffe14d', 4, 120));
            if (e.hp <= 0) killEnemy(e);
            break;
          }
        }
      }
    }
    if (dead) retireBullet(b, hit);
  }

  for (const p of [...g.particles]) {
    updateParticle(p, dt);
    if (p.life <= 0) {
      const idx = g.particles.indexOf(p);
      if (idx >= 0) g.particles.splice(idx, 1);
    }
  }

  // Power-ups drift toward the ember; the cannon collects them on contact.
  const cxp = CX + Math.cos(g.aimAngle) * 58;
  const cyp = CY + Math.sin(g.aimAngle) * 58;
  for (const p of [...g.powerups]) {
    updatePowerup(p, dt);
    const d = Math.hypot(p.x - CX, p.y - CY);
    if (d > 90) {
      p.x += ((CX - p.x) / d) * 14 * dt;
      p.y += ((CY - p.y) / d) * 14 * dt;
    }
    if (Math.hypot(p.x - cxp, p.y - cyp) < 36) collectPowerup(p, now);
    else if (p.t > 14) {
      const idx = g.powerups.indexOf(p);
      if (idx >= 0) g.powerups.splice(idx, 1);
    }
  }

  // Wave clear: queue spent, arena empty.
  if (g.spawnQueue.length === 0 && g.enemies.length === 0) {
    if (g.clearTimer === 0) {
      const bonus = waveBonus(g.scoring, g.wave, g.lives);
      showBanner('WAVE CLEAR  +' + bonus, 1.6);
      audio.fanfare();
      if (g.wave % 3 === 0 && g.bombs < 3) g.bombs++;
      g.clearTimer = 1.6;
    }
  }
  if (g.clearTimer > 0) {
    g.clearTimer -= dt;
    if (g.clearTimer <= 0) {
      startWave(g.wave + 1);
      showBanner(waveLabel(g.wave), 1.4);
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
  last = now;
  handleKeys(now);
  if (!g.frozen) update(dt, now);
  drawGame(ctx, g);
  requestAnimationFrame(frame);
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) applyShot(g, shot);
requestAnimationFrame(frame);
