// waves.js — wave composition, spawn patterns, difficulty curve.
// v2: waves 2-4 are denser and faster than v1 so the escalation reads earlier.
// Wave 1 stays gentle (6 slow embers); each wave adds bodies, speed and new kinds.
export const ARENA_R = 300;
export const CENTER_X = 640;
export const CENTER_Y = 360;

// Seeded RNG so a wave's composition is the same every run.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One wave's recipe: how many of each kind, how fast they come, how fast they move.
export function waveConfig(n) {
  const boss = n % 5 === 0;
  if (boss) {
    return {
      boss: true, count: 6 + Math.floor(n / 5),
      interval: 1.1, speedMul: 1.3 + n * 0.01,
      mix: [['ember', 5], ['shard', 3], ['wisp', 1]],
      pattern: 'ring',
    };
  }
  const table = {
    1: { count: 6, interval: 1.4, speedMul: 1.0, mix: [['ember', 1]], pattern: 'drip' },
    2: { count: 10, interval: 1.15, speedMul: 1.12, mix: [['ember', 7], ['shard', 3]], pattern: 'drip' },
    3: { count: 13, interval: 1.0, speedMul: 1.22, mix: [['ember', 7], ['shard', 4], ['bulwark', 2]], pattern: 'fan' },
    4: { count: 16, interval: 0.9, speedMul: 1.32, mix: [['ember', 8], ['shard', 5], ['bulwark', 2], ['dancer', 1]], pattern: 'spiral' },
  };
  if (table[n]) return { boss: false, ...table[n] };
  const extra = n - 4;
  return {
    boss: false,
    count: 16 + extra * 2,
    interval: Math.max(0.55, 0.9 - extra * 0.04),
    speedMul: Math.min(1.9, 1.32 + extra * 0.05),
    mix: [['ember', 8], ['shard', 5], ['bulwark', 2], ['dancer', 2], ['wisp', 1 + Math.floor(extra / 3)]],
    pattern: ['drip', 'fan', 'spiral'][extra % 3],
  };
}

// Build the spawn queue for a wave: [{type, angle, delay}].
// Patterns: drip = one side at a time; fan = a spread from one side;
// spiral = angles walking around the ring; ring = even all-around (boss waves).
export function buildQueue(n) {
  const cfg = waveConfig(n);
  const rnd = mulberry32(n * 7919 + 13);
  const queue = [];
  const bag = [];
  for (const [type, w] of cfg.mix) for (let i = 0; i < w; i++) bag.push(type);
  // Shuffle the bag so kinds interleave instead of arriving in blocks.
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  let angle = rnd() * Math.PI * 2;
  const fanBase = rnd() * Math.PI * 2;
  for (let i = 0; i < cfg.count; i++) {
    const type = bag[i % bag.length];
    if (cfg.pattern === 'spiral') angle += (Math.PI * 2) / 7;
    else if (cfg.pattern === 'fan') angle = fanBase + (rnd() - 0.5) * 1.5;
    else if (cfg.pattern === 'ring') angle = (Math.PI * 2 * i) / cfg.count;
    else if (i % 3 === 0) angle = rnd() * Math.PI * 2;
    queue.push({ type, angle, delay: i === 0 ? 0.6 : cfg.interval });
  }
  if (cfg.boss) queue.unshift({ type: 'boss', angle: -Math.PI / 2, delay: 0.4 });
  return { queue, cfg };
}
