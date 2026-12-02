// entities.js — enemies, bullets, particles, power-ups: shapes, motion, collisions.
// Every enemy walks the arena from the rim toward the ember at the centre.
import { ARENA_R, CENTER_X, CENTER_Y } from './waves.js';

export const KINDS = {
  ember:   { hp: 1, speed: 42, radius: 14, color: '#ff9a3c', score: 40, shape: 'orb' },
  shard:   { hp: 1, speed: 78, radius: 13, color: '#b678ff', score: 60, shape: 'diamond' },
  bulwark: { hp: 3, speed: 30, radius: 20, color: '#ff5d73', score: 100, shape: 'pentagon' },
  wisp:    { hp: 1, speed: 60, radius: 12, color: '#59e3ff', score: 80, shape: 'wisp' },
  dancer:  { hp: 2, speed: 52, radius: 14, color: '#ffd94a', score: 90, shape: 'pentagon' },
  boss:    { hp: 40, speed: 24, radius: 52, color: '#ff3df0', score: 600, shape: 'hex' },
};

export function makeEnemy(type, angle, speedMul, radiusOverride) {
  const k = KINDS[type] || KINDS.ember;
  const r = radiusOverride !== undefined ? radiusOverride : ARENA_R;
  return {
    type,
    x: CENTER_X + Math.cos(angle) * r,
    y: CENTER_Y + Math.sin(angle) * r,
    hp: k.hp,
    maxHp: k.hp,
    speed: k.speed * (speedMul || 1),
    radius: k.radius,
    color: k.color,
    t: 0,
    seed: Math.random() * Math.PI * 2,
    angle,
    orbitT: type === 'dancer' ? 2.0 : 0,
    blinkT: 0,
    spawnTimer: 0,
  };
}

export function distToCenter(e) {
  return Math.hypot(e.x - CENTER_X, e.y - CENTER_Y);
}

// Move one enemy one step. Returns 'ember' when it touches the ember.
export function updateEnemy(e, dt) {
  const k = KINDS[e.type] || KINDS.ember;
  e.t = (e.t || 0) + dt;
  const dx = CENTER_X - e.x;
  const dy = CENTER_Y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d;
  const ny = dy / d;

  if (e.type === 'dancer' && (e.orbitT || 0) > 0) {
    // Spiral Dancer circles the ember first, so its attack can be read.
    e.orbitT -= dt;
    const ang = Math.atan2(e.y - CENTER_Y, e.x - CENTER_X) + dt * 1.6;
    const rr = Math.max(150, d - 6 * dt);
    e.x = CENTER_X + Math.cos(ang) * rr;
    e.y = CENTER_Y + Math.sin(ang) * rr;
    return null;
  }
  if (e.type === 'boss' && d < 190) {
    // Void Maw parks off-centre and sheds shards instead of diving in.
    e.spawnTimer = (e.spawnTimer || 0) - dt;
    return null;
  }
  let vx = nx;
  let vy = ny;
  if (e.type === 'shard') {
    // Zig-zag: a sideways sine so the path is readable but not straight.
    const s = Math.sin((e.t || 0) * 5 + (e.seed || 0)) * 0.55;
    vx = nx - ny * s;
    vy = ny + nx * s;
  }
  if (e.type === 'wisp') {
    e.blinkT = (e.blinkT || 0) + dt;
  }
  const sp = e.speed || k.speed;
  e.x += vx * sp * dt;
  e.y += vy * sp * dt;
  if (Math.hypot(e.x - CENTER_X, e.y - CENTER_Y) < 26 + (e.radius || 14)) return 'ember';
  return null;
}

export function makeBullet(x, y, angle) {
  return { x, y, vx: Math.cos(angle) * 920, vy: Math.sin(angle) * 920, radius: 5, dead: false };
}

export function updateBullet(b, dt) {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (Math.hypot(b.x - CENTER_X, b.y - CENTER_Y) > ARENA_R + 40) b.dead = true;
}

export function makeParticles(x, y, color, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 180;
    out.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.3, t: 0, color, radius: 2 + Math.random() * 3 });
  }
  return out;
}

export function updateParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    if (p.t >= p.life) list.splice(i, 1);
  }
}

export const POWER_KINDS = {
  spread: { color: '#ffd94a', label: 'SPREAD' },
  rapid: { color: '#59e3ff', label: 'RAPID' },
  shield: { color: '#7dff8a', label: 'SHIELD' },
};

export function makePowerup(x, y, kind) {
  return { x, y, kind, t: 0, radius: 13, color: POWER_KINDS[kind].color };
}

export function updatePowerup(p, dt) {
  p.t += dt;
  // Drift slowly toward the ember; the cannon grabs it on the way in.
  const dx = CENTER_X - p.x;
  const dy = CENTER_Y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  p.x += (dx / d) * 26 * dt;
  p.y += (dy / d) * 26 * dt;
  return d < 26 + p.radius; // reached the ember: fizzle out
}
