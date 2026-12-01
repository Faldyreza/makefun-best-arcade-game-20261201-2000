// entities.js — enemies, bullets, particles, power-ups: their shapes and motion.
// Five shard kinds plus the Void Maw boss. Every kind moves differently so the
// player can read the threat at a glance: straight, zig-zag, armoured, blinking,
// orbiting, and the boss that births more shards.
export const ARENA_R = 300;
export const EMBER_R = 26;
export const CX = 640;
export const CY = 360;

export const ENEMY_TYPES = {
  ember: { hp: 1, speed: 55, radius: 14, color: '#ff9a3c', label: 'Ember' },
  shard: { hp: 1, speed: 115, radius: 11, color: '#c77dff', label: 'Shard' },
  bulwark: { hp: 3, speed: 34, radius: 26, color: '#ff5d73', label: 'Bulwark' },
  wisp: { hp: 1, speed: 80, radius: 12, color: '#7ef0ff', label: 'Wisp' },
  dancer: { hp: 2, speed: 70, radius: 13, color: '#ffe14d', label: 'Dancer' },
  boss: { hp: 42, speed: 22, radius: 48, color: '#b5179e', label: 'Void Maw' },
};

export function spawnEnemy(type, angle, dist, wave, seed) {
  const t = ENEMY_TYPES[type];
  const hp = type === 'boss' ? t.hp + wave * 2 : t.hp;
  return {
    type,
    x: CX + Math.cos(angle) * dist,
    y: CY + Math.sin(angle) * dist,
    hp,
    maxHp: hp,
    speed: t.speed + Math.min(40, wave * 2),
    radius: t.radius,
    color: t.color,
    t: 0,
    seed: seed ?? Math.random() * Math.PI * 2,
    spawnTimer: 0,
  };
}

export function updateEnemy(e, dt) {
  e.t += dt;
  const dx = CX - e.x;
  const dy = CY - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;
  let sp = e.speed;
  // Spiral Dancer circles the ember for 2.5 s before it dives in.
  if (e.type === 'dancer' && e.t < 2.5) {
    e.x += -ny * sp * dt;
    e.y += nx * sp * dt;
    return;
  }
  // A Wisp hurries once it is close to the ember.
  if (e.type === 'wisp' && dist < 200) sp *= 1.6;
  let mx = nx * sp;
  let my = ny * sp;
  // Shards zig-zag across their approach line.
  if (e.type === 'shard') {
    const wob = Math.sin(e.t * 6 + e.seed) * 55;
    mx += -ny * wob;
    my += nx * wob;
  }
  e.x += mx * dt;
  e.y += my * dt;
}

/** A Wisp blinks out of sight for half a second in every 1.2 s — and cannot be shot then. */
export function isWispHidden(e) {
  return e.type === 'wisp' && e.t % 1.2 >= 0.7;
}

export function makeBullet(x, y, angle, speed = 950) {
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 4,
    life: 1.2,
    vol: 0,
  };
}

export function updateBullet(b, dt) {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.life -= dt;
}

export function makeParticles(x, y, color, n, speed = 180) {
  const ps = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.4 + Math.random() * 0.8);
    ps.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      color,
      size: 2 + Math.random() * 3,
    });
  }
  return ps;
}

export function updateParticle(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= 0.96;
  p.vy *= 0.96;
  p.life -= dt;
}

export const POWERUP_TYPES = ['spread', 'rapid', 'shield'];
export const POWERUP_COLORS = { spread: '#ffe14d', rapid: '#7ef0ff', shield: '#8affc1' };
export const POWERUP_LETTERS = { spread: 'S', rapid: 'R', shield: 'H' };

export function makePowerup(x, y, kind) {
  return { kind, x, y, t: 0, radius: 14 };
}

export function updatePowerup(p, dt) {
  p.t += dt;
}
