// entities.js — enemies, bullets, particles, power-ups and ambient motes.
// Enemies are plain objects so the play-test harness can inspect and inject
// them (x, y, hp, radius, speed, type are the fields the game reads).
export const CX = 640;
export const CY = 360;
export const EMBER_R = 26;
export const ARENA_R = 300;

export const ENEMY_DEFS = {
  ember:    { hp: 1, speed: 30, radius: 21, color: '#ff9a3c' },
  shard:    { hp: 1, speed: 62, radius: 18, color: '#ff5d8f' },
  bulwark:  { hp: 3, speed: 20, radius: 31, color: '#b06bff' },
  wisp:     { hp: 1, speed: 46, radius: 18, color: '#7ef0ff' },
  dancer:   { hp: 1, speed: 40, radius: 20, color: '#ffd23c' },
  mawshard: { hp: 1, speed: 78, radius: 13, color: '#ff5d5d' },
  maw:      { hp: 46, speed: 12, radius: 66, color: '#c724ff' },
};

export function polar(angleDeg, dist) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: CX + Math.cos(a) * dist, y: CY + Math.sin(a) * dist };
}

export function makeEnemy(type, angleDeg, dist, wave = 1) {
  const def = ENEMY_DEFS[type] || ENEMY_DEFS.ember;
  const p = polar(angleDeg, dist);
  const hp = type === 'maw' ? 40 + wave * 2 : def.hp;
  return {
    type, x: p.x, y: p.y, hp, maxHp: hp,
    speed: def.speed, radius: def.radius, color: def.color,
    t: 0, seed: Math.random() * 10,
    angle: angleDeg, orbitR: dist, orbitAngle: (angleDeg * Math.PI) / 180,
    orbitT: 0, jumpT: 2 + Math.random() * 1.5, spawnT: 2.5, flash: 0,
  };
}

export function makeBullet(x, y, angle) {
  return {
    x, y, px: x, py: y,
    vx: Math.cos(angle) * 760, vy: Math.sin(angle) * 760,
    life: 1.4, hit: false,
  };
}

export function makeBurst(x, y, color, n, speed = 260) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.35;
    const v = speed * (0.35 + 0.65 * ((i * 37) % 10) / 10);
    out.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + ((i * 13) % 10) / 22, maxLife: 0.9,
      size: 2 + ((i * 7) % 4), color,
    });
  }
  return out;
}

export function makeRing(x, y, maxR = 130) {
  return { x, y, r: 8, maxR, life: 0.55, maxLife: 0.55 };
}

export function makePowerup(type, x, y) {
  return { type, x, y, t: 0, life: 9 };
}

export function makeAmbient(seed = 7) {
  // Seeded drifting ember motes so the arena never looks empty.
  let s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const motes = [];
  for (let i = 0; i < 46; i++) {
    motes.push({
      angle: rnd() * Math.PI * 2,
      radius: 78 + rnd() * 225,
      speed: (0.02 + rnd() * 0.05) * (rnd() < 0.5 ? 1 : -1),
      size: 1.5 + rnd() * 2.2,
      phase: rnd() * Math.PI * 2,
      alpha: 0.1 + rnd() * 0.25,
    });
  }
  return motes;
}

function distToCenter(e) { return Math.hypot(e.x - CX, e.y - CY); }

// Move enemies one step. Returns events the main loop must apply:
//   { kind: 'ember-hit', enemy, damage } — a shard reached the ember.
//   { kind: 'boss-spawn', enemies: [...] } — the Void Maw sheds shards.
export function updateEnemies(G, dt) {
  const events = [];
  for (const e of G.enemies) {
    e.t += dt;
    if (e.flash > 0) e.flash -= dt;
    const d = distToCenter(e);
    const dx = (CX - e.x) / (d || 1);
    const dy = (CY - e.y) / (d || 1);
    if (e.type === 'shard') {
      const perp = Math.sin(e.t * 6 + e.seed) * 34;
      e.x += (dx * e.speed - dy * perp) * dt;
      e.y += (dy * e.speed + dx * perp) * dt;
    } else if (e.type === 'wisp') {
      e.x += dx * e.speed * dt;
      e.y += dy * e.speed * dt;
      e.jumpT -= dt;
      if (e.jumpT <= 0) {
        e.x += dx * 55;
        e.y += dy * 55;
        e.jumpT = 3;
      }
    } else if (e.type === 'dancer') {
      if (e.orbitT < 2.6) {
        e.orbitT += dt;
        e.orbitAngle += 1.5 * dt;
        e.orbitR = Math.max(120, e.orbitR - 7 * dt);
        e.x = CX + Math.cos(e.orbitAngle) * e.orbitR;
        e.y = CY + Math.sin(e.orbitAngle) * e.orbitR;
      } else {
        e.x += dx * e.speed * 1.6 * dt;
        e.y += dy * e.speed * 1.6 * dt;
      }
    } else if (e.type === 'maw') {
      if (d > 175) {
        e.x += dx * e.speed * dt;
        e.y += dy * e.speed * dt;
      } else {
        e.orbitAngle += 0.12 * dt;
        e.x = CX + Math.cos(e.orbitAngle) * 175;
        e.y = CY + Math.sin(e.orbitAngle) * 175;
      }
      e.spawnT -= dt;
      if (e.spawnT <= 0 && d < 300) {
        e.spawnT = 2.5;
        const kids = [];
        for (let k = -1; k <= 1; k++) {
          const a = Math.atan2(CY - e.y, CX - e.x) + k * 0.5;
          kids.push({
            type: 'mawshard', x: e.x + Math.cos(a) * 60, y: e.y + Math.sin(a) * 60,
            hp: 1, maxHp: 1, speed: 78, radius: 13, color: '#ff5d5d',
            t: 0, seed: Math.random() * 10, angle: 0, orbitR: 0,
            orbitAngle: 0, orbitT: 0, jumpT: 3, spawnT: 0, flash: 0,
          });
        }
        events.push({ kind: 'boss-spawn', enemies: kids });
      }
    } else {
      e.x += dx * e.speed * dt;
      e.y += dy * e.speed * dt;
    }
    const nd = distToCenter(e);
    const touch = EMBER_R + (e.radius || 16) * 0.55;
    if (nd < touch) {
      events.push({ kind: 'ember-hit', enemy: e, damage: e.type === 'maw' ? 2 : 1 });
    }
  }
  return events;
}

// Move bullets. Returns how many bullets left the arena without hitting
// anything (each one resets the combo).
export function updateBullets(G, dt) {
  let misses = 0;
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    b.px = b.x; b.py = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    const d = Math.hypot(b.x - CX, b.y - CY);
    if (b.life <= 0 || d > ARENA_R + 45) {
      if (!b.hit) misses += 1;
      G.bullets.splice(i, 1);
    }
  }
  return misses;
}

export function updateParticles(G, dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96; p.vy *= 0.96;
    p.life -= dt;
    if (p.life <= 0) G.particles.splice(i, 1);
  }
  for (let i = G.rings.length - 1; i >= 0; i--) {
    const r = G.rings[i];
    r.r += (r.maxR - r.r) * 6 * dt;
    r.life -= dt;
    if (r.life <= 0) G.rings.splice(i, 1);
  }
  for (let i = G.floaters.length - 1; i >= 0; i--) {
    const f = G.floaters[i];
    f.y -= 34 * dt;
    f.life -= dt;
    if (f.life <= 0) G.floaters.splice(i, 1);
  }
}

export function updatePowerups(G, dt) {
  for (let i = G.powerups.length - 1; i >= 0; i--) {
    const p = G.powerups[i];
    p.t += dt;
    p.life -= dt;
    const d = Math.hypot(p.x - CX, p.y - CY);
    if (d > 70) { p.x += ((CX - p.x) / d) * 8 * dt; p.y += ((CY - p.y) / d) * 8 * dt; }
    if (p.life <= 0) G.powerups.splice(i, 1);
  }
}
