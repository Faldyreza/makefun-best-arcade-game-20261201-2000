// main.js — EMBER RING game loop, state machine and wiring.
// States: menu -> playing <-> paused -> gameover -> (R / click) playing.
// The whole live state lives on G and is exposed as window.__emberRing so the
// play-test harness can read and drive it.
import { createScoring, awardKill, resetCombo, addHeat, updateHeat, saveBest, proximityMult } from './scoring.js';
import {
  CX, CY, EMBER_R, makeEnemy, makeBullet, makeBurst, makeRing, makePowerup,
  makeAmbient, updateEnemies, updateBullets, updateParticles, updatePowerups,
} from './entities.js';
import { buildWave, updateSpawner } from './waves.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { draw } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const G = {
  state: 'menu',
  time: 0,
  wave: 0,
  waveTotal: 1,
  lives: 3,
  bombs: 3,
  scoring: createScoring(),
  enemies: [],
  bullets: [],
  particles: [],
  rings: [],
  floaters: [],
  powerups: [],
  spawnQueue: [],
  spawnTimer: 0,
  spawnInterval: 0.8,
  boss: null,
  cannonAngle: -Math.PI / 2,
  power: { spread: 0, rapid: 0, shield: false },
  fireTimer: 0,
  muzzleT: 0,
  waveBanner: '',
  waveSub: '',
  waveBannerT: 0,
  waveTransition: 0,
  graceT: 0,
  shake: 0,
  flash: 0,
  showHint: false,
  frozen: false,
  shot: null,
  ambient: makeAmbient(7),
  input: null,
  audio: null,
};
window.__emberRing = G;

G.audio = createAudio();
G.input = createInput(canvas, {
  onPress: () => {
    if (G.shot) return;
    G.audio.unlock();
    if (G.state === 'menu' || G.state === 'gameover') startGame();
  },
  onBomb: () => {
    if (G.shot) return;
    G.audio.unlock();
    if (G.state === 'playing') fireBomb();
  },
  onPause: () => {
    if (G.shot) return;
    if (G.state === 'playing') G.state = 'paused';
    else if (G.state === 'paused') G.state = 'playing';
  },
  onRestart: () => {
    if (G.shot) return;
    if (G.state === 'gameover' || G.state === 'paused' || G.state === 'playing') startGame();
  },
  onMute: () => { G.audio.toggleMute(); },
  onStart: () => {
    if (G.shot) return;
    G.audio.unlock();
    if (G.state === 'menu' || G.state === 'gameover') startGame();
  },
});

function startGame() {
  const best = G.scoring.best;
  G.scoring = createScoring();
  G.scoring.best = best;
  G.enemies = [];
  G.bullets = [];
  G.particles = [];
  G.rings = [];
  G.floaters = [];
  G.powerups = [];
  G.spawnQueue = [];
  G.boss = null;
  G.lives = 3;
  G.bombs = 3;
  G.power = { spread: 0, rapid: 0, shield: false };
  G.fireTimer = 0;
  G.waveTransition = 0;
  G.graceT = 0;
  G.shake = 0;
  G.flash = 0;
  G.state = 'playing';
  startWave(1);
}

function startWave(n) {
  G.wave = n;
  const w = buildWave(n);
  G.spawnQueue = w.queue;
  G.spawnInterval = w.interval;
  G.spawnTimer = 0.35;
  G.waveTotal = Math.max(1, w.queue.length);
  G.waveBanner = 'WAVE ' + n;
  G.waveSub = w.boss ? 'THE VOID MAW AWAKENS' : '';
  G.waveBannerT = 2.2;
  G.showHint = n === 1;
  G.audio.wave();
}

function fireBomb() {
  if (G.bombs <= 0) return;
  G.bombs -= 1;
  G.flash = 0.3;
  G.shake = 14;
  G.rings.push(makeRing(CX, CY, 320));
  G.audio.bomb();
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    const dist = Math.hypot(e.x - CX, e.y - CY);
    if (e.type === 'maw') {
      e.hp -= 15;
      e.flash = 0.2;
      G.particles.push(...makeBurst(e.x, e.y, '#c724ff', 24, 320));
      if (e.hp <= 0) killEnemy(e, i, false);
      continue;
    }
    awardKill(G.scoring, e.type, dist, true);
    G.particles.push(...makeBurst(e.x, e.y, e.color, 14, 280));
    G.enemies.splice(i, 1);
  }
  G.boss = G.enemies.find((e) => e.type === 'maw') || null;
}

function killEnemy(e, index, dropRoll = true) {
  const dist = Math.hypot(e.x - CX, e.y - CY);
  const pts = awardKill(G.scoring, e.type, dist, false);
  G.particles.push(...makeBurst(e.x, e.y, e.color, e.type === 'maw' ? 60 : 18, e.type === 'maw' ? 420 : 300));
  G.floaters.push({ x: e.x, y: e.y - 18, text: '+' + pts, life: 0.9, color: '#ffd23c' });
  G.audio.kill();
  if (e.type === 'bulwark') {
    for (const off of [-24, 24]) {
      const kid = makeEnemy('ember', 0, 0, G.wave);
      kid.x = e.x + off;
      kid.y = e.y;
      G.enemies.push(kid);
    }
  }
  if (e.type === 'maw') {
    G.boss = null;
    G.rings.push(makeRing(e.x, e.y, 220));
    G.shake = 18;
  }
  G.enemies.splice(index, 1);
  if (dropRoll && Math.random() < 0.12 && e.type !== 'mawshard') {
    // Tutorial waves drop firepower only; the Shield joins from wave 3, so
    // the first two waves always teach the same breach rule.
    const pool = G.wave >= 3 ? ['spread', 'rapid', 'shield'] : ['spread', 'rapid'];
    G.powerups.push(makePowerup(pool[Math.floor(Math.random() * pool.length)], e.x, e.y));
  }
}

function collectPowerup(p, index) {
  G.powerups.splice(index, 1);
  if (p.type === 'spread') G.power.spread = 12;
  else if (p.type === 'rapid') G.power.rapid = 10;
  else if (p.type === 'shield') G.power.shield = true;
  G.audio.power();
  G.floaters.push({ x: p.x, y: p.y - 24, text: p.type.toUpperCase() + '!', life: 1, color: '#7dff8a' });
}

function gameOver() {
  G.state = 'gameover';
  saveBest(G.scoring);
  G.particles.push(...makeBurst(CX, CY, '#ff5d5d', 46, 380));
  G.particles.push(...makeBurst(CX, CY, '#ffb347', 30, 260));
  G.audio.alarm();
}

function update(dt) {
  const S = G.scoring;
  const inp = G.input;

  // Cannon follows the mouse, same frame.
  G.cannonAngle = Math.atan2(inp.mouseY - CY, inp.mouseX - CX);
  if (G.muzzleT > 0) G.muzzleT -= dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - 30 * dt);
  if (G.flash > 0) G.flash = Math.max(0, G.flash - 0.9 * dt);
  if (G.waveBannerT > 0) G.waveBannerT -= dt;
  if (G.graceT > 0) G.graceT -= dt;
  if (G.power.spread > 0) G.power.spread -= dt;
  if (G.power.rapid > 0) G.power.rapid -= dt;

  // Firing.
  const firing = inp.firing && !S.overheated;
  if (firing) {
    G.fireTimer -= dt;
    if (G.fireTimer <= 0) {
      G.fireTimer = G.power.rapid > 0 ? 1 / 14 : 1 / 7;
      const bx = CX + Math.cos(G.cannonAngle) * 78;
      const by = CY + Math.sin(G.cannonAngle) * 78;
      const dirs = G.power.spread > 0 ? [-0.14, 0, 0.14] : [0];
      for (const off of dirs) G.bullets.push(makeBullet(bx, by, G.cannonAngle + off));
      addHeat(S, 2.2);
      G.muzzleT = 0.06;
      G.audio.shoot();
    }
  }
  updateHeat(S, dt, inp.firing);

  // Spawning.
  const next = updateSpawner(G, dt);
  if (next) {
    const e = makeEnemy(next.type, next.angle, next.dist, G.wave);
    G.enemies.push(e);
    if (e.type === 'maw') G.boss = e;
  }

  // Enemies move; a breach costs a life.
  const events = updateEnemies(G, dt);
  for (const ev of events) {
    if (ev.kind === 'boss-spawn') {
      for (const kid of ev.enemies) G.enemies.push(kid);
    } else if (ev.kind === 'ember-hit') {
      const idx = G.enemies.indexOf(ev.enemy);
      if (idx >= 0) G.enemies.splice(idx, 1);
      if (G.graceT > 0) continue;
      if (G.power.shield) {
        G.power.shield = false;
        G.waveBanner = 'SHIELD HELD';
        G.waveSub = '';
        G.waveBannerT = 1.2;
        G.audio.power();
        continue;
      }
      G.lives -= ev.damage;
      resetCombo(S);
      G.shake = 16;
      G.flash = 0.25;
      G.graceT = 1;
      G.audio.alarm();
      if (G.lives <= 0) {
        G.lives = 0;
        gameOver();
        return;
      }
    }
  }

  // Bullets vs enemies / power-ups.
  for (let bi = G.bullets.length - 1; bi >= 0; bi--) {
    const b = G.bullets[bi];
    let spent = false;
    for (let ei = G.enemies.length - 1; ei >= 0; ei--) {
      const e = G.enemies[ei];
      const r = (e.radius || 16) + 8;
      if (Math.hypot(b.x - e.x, b.y - e.y) < r) {
        b.hit = true;
        e.hp -= 1;
        e.flash = 0.09;
        G.particles.push(...makeBurst(b.x, b.y, e.color, 5, 140));
        if (e.hp <= 0) killEnemy(e, ei);
        G.bullets.splice(bi, 1);
        spent = true;
        break;
      }
    }
    if (spent) continue;
    for (let pi = G.powerups.length - 1; pi >= 0; pi--) {
      const p = G.powerups[pi];
      if (Math.hypot(b.x - p.x, b.y - p.y) < 28) {
        b.hit = true;
        G.bullets.splice(bi, 1);
        collectPowerup(p, pi);
        spent = true;
        break;
      }
    }
    void spent;
  }
  const misses = updateBullets(G, dt);
  if (misses > 0) resetCombo(S);

  // Power-ups drift in; the cannon ring catches them.
  updatePowerups(G, dt);
  const cannonX = CX + Math.cos(G.cannonAngle) * 48;
  const cannonY = CY + Math.sin(G.cannonAngle) * 48;
  for (let pi = G.powerups.length - 1; pi >= 0; pi--) {
    const p = G.powerups[pi];
    if (Math.hypot(p.x - cannonX, p.y - cannonY) < 38) collectPowerup(p, pi);
  }

  updateParticles(G, dt);
  G.audio.music(dt);

  // Wave clear: queue empty, field empty — bonus, then the next wave.
  if (G.waveTransition > 0) {
    G.waveTransition -= dt;
    if (G.waveTransition <= 0) {
      const cleared = G.wave;
      S.score += 100 * cleared + 50 * G.lives;
      if (cleared % 3 === 0 && G.bombs < 3) G.bombs += 1;
      startWave(cleared + 1);
    }
  } else if (G.spawnQueue.length === 0 && G.enemies.length === 0) {
    G.waveTransition = 1.2;
    G.waveBanner = 'WAVE CLEAR';
    G.waveSub = '+' + (100 * G.wave + 50 * G.lives) + ' BONUS';
    G.waveBannerT = 1.2;
  }
}

let last = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
  last = ts;
  G.time += dt;
  if (!G.frozen && G.state === 'playing') update(dt);
  draw(ctx, G);
}
requestAnimationFrame(loop);

// Deterministic screenshot states (?shot=wave1|wave5|boss|gameover).
const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(G, shot);
