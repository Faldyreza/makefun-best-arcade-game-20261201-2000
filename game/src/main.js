// main.js — game loop, state machine, collisions, wave flow. Wires the modules.
import { createInput } from './input.js';
import { createScoring, awardKill, awardBombKill, awardWaveBonus, resetStreak, heatShot, updateHeat, saveBest } from './scoring.js';
import { createAudio } from './audio.js';
import { KINDS, makeEnemy, makeBullet, makeParticles, makePowerup, updateEnemy, updateBullet, updateParticles, updatePowerup, distToCenter, POWER_KINDS } from './entities.js';
import { buildQueue } from './waves.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  state: 'menu',
  now: 0,
  frozen: false,
  wave: 1,
  waveProgress: 0,
  lives: 3,
  bombs: 3,
  scoring: createScoring(),
  enemies: [],
  bullets: [],
  particles: [],
  powerups: [],
  spawnQueue: [],
  spawnTimer: 0,
  clearing: false,
  clearTimer: 0,
  waveCfg: null,
  cannonAngle: -Math.PI / 2,
  fireTimer: 0,
  spreadT: 0,
  rapidT: 0,
  shieldT: 0,
  banner: null,
  bannerT: 0,
  hintT: 0,
  shake: 0,
  bombFlash: 0,
  muted: false,
  input: null,
  audio: createAudio(),
};

function startWave(n) {
  game.wave = n;
  const { queue, cfg } = buildQueue(n);
  game.spawnQueue = queue;
  game.waveCfg = cfg;
  game.spawnTimer = queue.length > 0 ? queue[0].delay : 0;
  game.waveProgress = 0;
  game.banner = `WAVE ${n}`;
  game.bannerT = 1.4;
  game.hintT = n === 1 ? 6 : 0;
}

function resetRun() {
  game.scoring = createScoring();
  game.lives = 3;
  game.bombs = 3;
  game.enemies = [];
  game.bullets = [];
  game.particles = [];
  game.powerups = [];
  game.spawnQueue = [];
  game.clearing = false;
  game.clearTimer = 0;
  game.spreadT = 0;
  game.rapidT = 0;
  game.shieldT = 0;
  game.shake = 0;
  game.bombFlash = 0;
  game.banner = null;
  game.bannerT = 0;
  startWave(1);
}

function startGame() {
  if (game.state === 'playing') return;
  game.audio.unlock();
  game.audio.startMusic();
  resetRun();
  game.state = 'playing';
}

function endGame() {
  game.state = 'gameover';
  saveBest(game.scoring);
  game.audio.stopMusic();
  game.audio.gameOver();
  game.input.firing = false;
}

function emberHit(e) {
  if (game.shieldT > 0) {
    game.shieldT = 0;
    game.audio.hit();
    game.particles.push(...makeParticles(640, 360, '#7dff8a', 16));
    return;
  }
  const dmg = e.type === 'boss' ? 2 : 1;
  game.lives -= dmg;
  resetStreak(game.scoring);
  game.shake = 14;
  game.audio.alarm();
  game.particles.push(...makeParticles(640, 360, '#ff5d3c', 22));
  if (game.lives <= 0) {
    game.lives = 0;
    endGame();
  }
}

function killEnemy(idx, byBomb) {
  const e = game.enemies[idx];
  if (!e) return;
  const d = distToCenter(e);
  const k = KINDS[e.type] || KINDS.ember;
  if (byBomb) awardBombKill(game.scoring, k.score, d);
  else awardKill(game.scoring, k.score, d);
  game.particles.push(...makeParticles(e.x, e.y, e.color, e.type === 'boss' ? 40 : 12));
  game.audio.hit();
  // Bulwark splits into two embers.
  if (e.type === 'bulwark') {
    for (const off of [-0.5, 0.5]) {
      const child = makeEnemy('ember', Math.atan2(e.y - 360, e.x - 640) + off, game.waveCfg ? game.waveCfg.speedMul : 1, Math.max(120, d));
      game.enemies.push(child);
    }
  }
  // Boss sheds shards as it dies.
  if (e.type === 'boss') {
    game.particles.push(...makeParticles(e.x, e.y, '#ff3df0', 40));
  }
  // Power-up drop: 1 in 12 kills from shard-class enemies.
  if ((e.type === 'shard' || e.type === 'bulwark' || e.type === 'boss') && Math.random() < 0.09) {
    const kinds = Object.keys(POWER_KINDS);
    game.powerups.push(makePowerup(e.x, e.y, kinds[Math.floor(Math.random() * kinds.length)]));
  }
  game.enemies.splice(idx, 1);
}

function fireBullet() {
  const gx = 640 + Math.cos(game.cannonAngle) * (78 + 16);
  const gy = 360 + Math.sin(game.cannonAngle) * (78 + 16);
  const angles = game.spreadT > 0 ? [-0.22, 0, 0.22] : [0];
  for (const off of angles) {
    game.bullets.push(makeBullet(gx, gy, game.cannonAngle + off));
  }
  heatShot(game.scoring);
  game.audio.shoot();
}

function dropBomb() {
  if (game.state !== 'playing' || game.bombs <= 0) return;
  game.bombs -= 1;
  game.bombFlash = 1;
  game.audio.boom();
  // Every shard on screen bursts at half pay; the boss takes a heavy hit.
  for (let i = game.enemies.length - 1; i >= 0; i--) {
    const e = game.enemies[i];
    if (e.type === 'boss') {
      e.hp -= 15;
      game.particles.push(...makeParticles(e.x, e.y, '#ff3df0', 20));
      if (e.hp <= 0) killEnemy(i, true);
      continue;
    }
    killEnemy(i, true);
  }
}

function collectPowerup(p) {
  if (p.kind === 'spread') game.spreadT = 12;
  else if (p.kind === 'rapid') game.rapidT = 10;
  else if (p.kind === 'shield') game.shieldT = 999;
  game.audio.power();
  game.particles.push(...makeParticles(p.x, p.y, p.color, 10));
}

function update(dt) {
  game.now += dt * 1000;
  if (game.bannerT > 0) game.bannerT -= dt;
  if (game.hintT > 0) game.hintT -= dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);
  if (game.bombFlash > 0) game.bombFlash = Math.max(0, game.bombFlash - dt * 2.2);
  if (game.spreadT > 0) game.spreadT -= dt;
  if (game.rapidT > 0) game.rapidT -= dt;
  game.cannonAngle = game.input.aimAngle;
  updateHeat(game.scoring, game.input.firing, dt);

  // Spawning: one item per gap, in queue order.
  if (game.spawnQueue.length > 0) {
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) {
      const next = game.spawnQueue.shift();
      const mul = game.waveCfg ? game.waveCfg.speedMul : 1;
      game.enemies.push(makeEnemy(next.type, next.angle, mul));
      game.spawnTimer = game.spawnQueue.length > 0 ? game.spawnQueue[0].delay : 0;
    }
  }

  // Boss sheds a shard every 2.5 s while parked.
  for (const e of game.enemies) {
    if (e.type === 'boss' && (e.spawnTimer || 0) <= 0 && Math.hypot(e.x - 640, e.y - 360) < 200) {
      e.spawnTimer = 2.5;
      game.enemies.push(makeEnemy('shard', Math.random() * Math.PI * 2, 1, 170));
    }
  }

  // Enemies walk in.
  for (let i = game.enemies.length - 1; i >= 0; i--) {
    const hit = updateEnemy(game.enemies[i], dt);
    if (hit === 'ember') {
      const e = game.enemies[i];
      game.enemies.splice(i, 1);
      emberHit(e);
      if (game.state !== 'playing') return;
    }
  }

  // Firing.
  game.fireTimer -= dt;
  const rate = game.rapidT > 0 ? 0.055 : 0.11;
  if (game.input.firing && !game.scoring.overheated && game.fireTimer <= 0) {
    fireBullet();
    game.fireTimer = rate;
  }

  // Bullets fly and hit.
  for (let i = game.bullets.length - 1; i >= 0; i--) {
    const b = game.bullets[i];
    updateBullet(b, dt);
    if (b.dead) { resetStreak(game.scoring); game.bullets.splice(i, 1); continue; }
    let consumed = false;
    for (let j = game.enemies.length - 1; j >= 0; j--) {
      const e = game.enemies[j];
      const rr = (e.radius || 14) + b.radius;
      if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < rr * rr) {
        e.hp -= 1;
        game.particles.push(...makeParticles(b.x, b.y, '#ffe27a', 4));
        if (e.hp <= 0) killEnemy(j, false);
        consumed = true;
        break;
      }
    }
    if (consumed) { game.bullets.splice(i, 1); continue; }
    // Bullets can grab power-ups too.
    for (let j = game.powerups.length - 1; j >= 0; j--) {
      const p = game.powerups[j];
      const rr = p.radius + b.radius;
      if ((p.x - b.x) ** 2 + (p.y - b.y) ** 2 < rr * rr) {
        collectPowerup(p);
        game.powerups.splice(j, 1);
        consumed = true;
        break;
      }
    }
    if (consumed) game.bullets.splice(i, 1);
  }

  // Power-ups drift in; the cannon collects them on contact.
  const cannonX = 640 + Math.cos(game.cannonAngle) * 78;
  const cannonY = 360 + Math.sin(game.cannonAngle) * 78;
  for (let i = game.powerups.length - 1; i >= 0; i--) {
    const p = game.powerups[i];
    const reached = updatePowerup(p, dt);
    const grabbed = Math.hypot(p.x - cannonX, p.y - cannonY) < 26;
    if (grabbed) { collectPowerup(p); game.powerups.splice(i, 1); }
    else if (reached || p.t > 14) game.powerups.splice(i, 1);
  }

  updateParticles(game.particles, dt);

  // Wave clear: queue dry and field empty. Banner shows, next wave starts
  // after a 1.2 s breather.
  if (!game.clearing && game.spawnQueue.length === 0 && game.enemies.length === 0 && game.state === 'playing') {
    const bonus = awardWaveBonus(game.scoring, game.wave, game.lives);
    game.banner = `WAVE CLEAR  +${bonus}`;
    game.bannerT = 1.2;
    game.audio.waveClear();
    if (game.wave % 3 === 0 && game.bombs < 3) game.bombs += 1;
    game.clearing = true;
    game.clearTimer = 1.2;
  }
  if (game.clearing) {
    game.clearTimer -= dt;
    if (game.clearTimer <= 0) {
      game.clearing = false;
      startWave(game.wave + 1);
      return;
    }
  }

  // Wave progress for the HUD bar.
  const total = (game.waveCfg ? game.waveCfg.count : 1) + (game.waveCfg && game.waveCfg.boss ? 1 : 0);
  game.waveProgress = Math.max(0, Math.min(1, 1 - (game.spawnQueue.length + game.enemies.length) / Math.max(1, total)));
}

let last = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
  last = ts;
  if (!game.frozen && game.state === 'playing') update(dt);
  else if (!game.frozen) game.now += dt * 1000;
  render(game, ctx);
}

game.input = createInput(canvas, {
  onPress: () => {
    game.audio.unlock();
    if (game.state === 'menu') startGame();
    else if (game.state === 'gameover') startGame();
  },
  onBomb: () => dropBomb(),
  onPause: () => {
    if (game.state === 'playing') { game.state = 'paused'; game.input.firing = false; }
    else if (game.state === 'paused') game.state = 'playing';
  },
  onRestart: () => {
    if (game.state !== 'menu') startGame();
  },
  onMute: () => {
    game.muted = game.audio.toggleMute();
  },
  onStart: () => {
    if (game.state === 'menu' || game.state === 'gameover') startGame();
  },
});

// Deterministic screenshot states: ?shot=wave1|wave5|boss|gameover
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  applyShot(game, shot);
}

// Playtest + debugging handle: the same shape the driver reads.
window.__emberRing = game;
requestAnimationFrame(frame);
