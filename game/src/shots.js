// shots.js — deterministic ?shot= scenes for screenshots. Never changes normal
// play: with no ?shot= parameter this file does nothing at all.
//   ?shot=menu      title screen
//   ?shot=wave1     wave 1, first shards closing in, controls hint on
//   ?shot=wave5     wave 5 mid-action, combo x3, spiral + bulwark + wisp
//   ?shot=boss      wave 10, the Void Maw boss, bomb flash, heat nearly full
//   ?shot=gameover  THE EMBER DIES with the final score
import { spawnEnemy, makeBullet, makeParticles } from './entities.js';

function place(g, type, angle, dist, seed) {
  const e = spawnEnemy(type, angle, dist, g.wave, seed);
  e.t = 1.2;
  g.enemies.push(e);
  return e;
}

export function applyShot(g, name) {
  g.frozen = true;
  g.time = 0;
  g.particles = [];
  g.bullets = [];
  g.powerups = [];
  g.enemies = [];
  const s = g.scoring;

  if (name === 'menu') {
    g.state = 'menu';
    return;
  }
  if (name === 'gameover') {
    g.state = 'gameover';
    s.score = 3120;
    s.kills = 86;
    s.combo = 0;
    s.best = 3120;
    g.wave = 7;
    g.lives = 0;
    g.bombs = 1;
    g.finalScore = 3120;
    g.finalWave = 7;
    g.finalKills = 86;
    return;
  }

  g.state = 'playing';
  if (name === 'wave1') {
    g.wave = 1;
    s.score = 120;
    s.combo = 3;
    s.kills = 9;
    s.best = 120;
    g.lives = 3;
    g.bombs = 3;
    s.heat = 12;
    g.hint = true;
    g.aimAngle = -0.9;
    place(g, 'ember', -0.9, 250, 0.1);
    place(g, 'ember', -0.4, 290, 0.3);
    place(g, 'ember', -1.5, 210, 0.6);
    g.bullets.push(makeBullet(640 + Math.cos(-0.9) * 120, 360 + Math.sin(-0.9) * 120, -0.9));
    return;
  }
  if (name === 'wave5') {
    g.wave = 5;
    s.score = 2480;
    s.combo = 12;
    s.kills = 47;
    s.best = 2480;
    g.lives = 3;
    g.bombs = 2;
    s.heat = 55;
    g.hint = false;
    g.aimAngle = -0.6;
    g.waveTotal = 16;
    g.spawnQueue = [{ at: 9 }, { at: 10 }, { at: 11 }, { at: 12 }, { at: 13 }, { at: 14 }];
    place(g, 'shard', -0.6, 150, 0.2);
    place(g, 'ember', -0.2, 190, 0.4);
    place(g, 'dancer', -1.1, 230, 0.1);
    place(g, 'dancer', 0.5, 260, 0.7);
    place(g, 'bulwark', 0.9, 280, 0.3);
    place(g, 'wisp', 2.2, 240, 0.5);
    place(g, 'shard', 2.8, 180, 0.9);
    place(g, 'ember', 3.6, 270, 0.2);
    place(g, 'shard', 4.4, 210, 0.6);
    place(g, 'ember', 5.3, 300, 0.8);
    g.bullets.push(makeBullet(640 + Math.cos(-0.6) * 140, 360 + Math.sin(-0.6) * 140, -0.6));
    g.bullets.push(makeBullet(640 + Math.cos(-0.55) * 100, 360 + Math.sin(-0.55) * 100, -0.55));
    g.particles.push(...makeParticles(640 + Math.cos(-0.6) * 150, 360 + Math.sin(-0.6) * 150, '#ffb347', 14, 200));
    return;
  }
  if (name === 'boss') {
    g.wave = 10;
    s.score = 5210;
    s.combo = 8;
    s.kills = 112;
    s.best = 5210;
    g.lives = 2;
    g.bombs = 1;
    s.heat = 82;
    g.hint = false;
    g.aimAngle = -2.2;
    g.waveTotal = 12;
    g.spawnQueue = [{ at: 9 }, { at: 10 }];
    const boss = spawnEnemy('boss', -2.2, 210, 10, 0.3);
    boss.t = 3;
    g.enemies.push(boss);
    place(g, 'shard', -2.6, 260, 0.1);
    place(g, 'shard', -1.8, 290, 0.5);
    place(g, 'ember', -3.4, 240, 0.8);
    place(g, 'dancer', 1.2, 250, 0.4);
    g.bullets.push(makeBullet(640 + Math.cos(-2.2) * 130, 360 + Math.sin(-2.2) * 130, -2.2));
    g.particles.push(...makeParticles(640 + Math.cos(-2.2) * 210, 360 + Math.sin(-2.2) * 210, '#ff5d73', 20, 260));
    return;
  }
  // Unknown shot name: fall back to the title screen.
  g.state = 'menu';
}
