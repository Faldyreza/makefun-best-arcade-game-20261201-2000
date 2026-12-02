// shots.js — deterministic screenshot states via ?shot=.
// Frozen compositions: the game does not advance, so the frame is identical
// every load. Keep-out: no enemy, bullet or particle inside the top HUD band
// (y < 140) or within 55 px of the x2/x3 ring labels at (640,155) and (640,230),
// so text is never covered — the two v1 cosmetic overlaps, fixed by placement.
import { makeEnemy, makeBullet, makeParticles, makePowerup } from './entities.js';

function atAngle(type, angleDeg, dist, speedMul) {
  const a = (angleDeg * Math.PI) / 180;
  const e = makeEnemy(type, a, speedMul || 1, dist);
  return e;
}

function base(g, opts) {
  g.state = 'playing';
  g.wave = opts.wave;
  g.waveProgress = opts.progress || 0;
  g.scoring.score = opts.score;
  g.scoring.streak = opts.streak || 0;
  g.scoring.combo = opts.streak >= 12 ? 4 : opts.streak >= 7 ? 3 : opts.streak >= 3 ? 2 : 1;
  g.scoring.kills = opts.kills || 0;
  g.scoring.heat = opts.heat || 0;
  g.scoring.overheated = false;
  g.lives = opts.lives;
  g.bombs = opts.bombs;
  g.enemies = [];
  g.bullets = [];
  g.particles = [];
  g.powerups = [];
  g.spawnQueue = [];
  g.cannonAngle = opts.aim === undefined ? -Math.PI / 3 : opts.aim;
  g.frozen = true;
  g.banner = null;
  g.bannerT = 0;
  g.hintT = 0;
}

export function applyShot(g, name) {
  if (name === 'wave1') {
    base(g, { wave: 1, score: 120, streak: 0, kills: 3, lives: 3, bombs: 3, heat: 12, aim: -Math.PI / 3 });
    // Three embers closing in from the lower half and the right — none near
    // the score, the combo line, or the ring labels.
    g.enemies.push(atAngle('ember', 55, 250));
    g.enemies.push(atAngle('ember', 15, 285));
    g.enemies.push(atAngle('ember', 125, 265));
    g.hintT = 999;
    return true;
  }
  if (name === 'wave5') {
    base(g, { wave: 5, score: 2480, streak: 12, kills: 41, lives: 3, bombs: 2, heat: 55, progress: 0.55, aim: -Math.PI / 4 });
    // A busy mid-game ring: shards, a bulwark, a wisp and a dancer, all kept
    // below the HUD band and clear of the label points.
    g.enemies.push(atAngle('ember', 160, 250));
    g.enemies.push(atAngle('shard', 200, 215));
    g.enemies.push(atAngle('shard', 330, 240));
    g.enemies.push(atAngle('bulwark', 210, 275));
    g.enemies.push(atAngle('wisp', 105, 250));
    g.enemies.push(atAngle('dancer', 55, 230));
    g.enemies.push(atAngle('ember', 225, 290));
    g.enemies.push(atAngle('shard', 140, 285));
    g.bullets.push(makeBullet(640 + Math.cos(-Math.PI / 4) * 150, 360 + Math.sin(-Math.PI / 4) * 150, -Math.PI / 4));
    g.particles.push(...makeParticles(760, 250, '#ff9a3c', 8));
    g.powerups.push(makePowerup(520, 560, 'spread'));
    return true;
  }
  if (name === 'boss') {
    base(g, { wave: 10, score: 5210, streak: 8, kills: 74, lives: 2, bombs: 1, heat: 78, progress: 0.4, aim: -Math.PI / 2.4 });
    // Void Maw parked upper-left with its HP bar; escorts low and left.
    // Nothing above y=140: the score digits stay clear (v1's purple diamond
    // touched the "0" — that placement is gone).
    const boss = makeEnemy('boss', 0, 1, 0);
    boss.x = 465;
    boss.y = 205;
    boss.hp = 22;
    g.enemies.push(boss);
    g.enemies.push(atAngle('shard', 195, 270));
    g.enemies.push(atAngle('ember', 180, 270));
    g.enemies.push(atAngle('ember', 205, 270));
    g.enemies.push(atAngle('dancer', 315, 265));
    g.enemies.push(atAngle('shard', 95, 290));
    g.particles.push(...makeParticles(560, 330, '#ff3df0', 10));
    g.bombFlash = 0.4;
    return true;
  }
  if (name === 'gameover') {
    g.state = 'gameover';
    g.wave = 7;
    g.waveProgress = 0.8;
    g.scoring.score = 3120;
    g.scoring.streak = 0;
    g.scoring.combo = 1;
    g.scoring.kills = 86;
    g.scoring.best = 3120;
    g.scoring.heat = 0;
    g.lives = 0;
    g.bombs = 0;
    g.enemies = [];
    g.bullets = [];
    g.particles = [];
    g.powerups = [];
    g.spawnQueue = [];
    g.frozen = true;
    g.banner = null;
    g.bannerT = 0;
    g.hintT = 0;
    return true;
  }
  return false;
}
