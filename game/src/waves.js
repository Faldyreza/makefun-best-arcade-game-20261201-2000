// waves.js — wave composition, spawn patterns, boss waves, escalation.
// Every wave mixes two readable patterns: a spiral (golden-angle ring) and a
// fan (a tight cluster from one side). Waves 5, 10, 15... are Void Maw boss
// waves. From wave 5 on the field is honestly denser: +30% enemies and a
// tighter spawn interval, so the late game really does look crowded.
export function isBossWave(n) { return n % 5 === 0; }

function pickType(n, i) {
  if (n === 1) return 'ember';
  if (i % 7 === 6 && n >= 6) return 'bulwark';
  if (i % 5 === 4 && n >= 4) return 'wisp';
  if (i % 4 === 3 && n >= 3) return 'dancer';
  if (i % 3 === 2 && n >= 2) return 'shard';
  return 'ember';
}

export function buildWave(n) {
  const interval = Math.max(0.34, 0.95 - n * 0.04) * (n >= 5 ? 0.85 : 1);
  const queue = [];
  const push = (type, angle, dist = 330) => queue.push({ type, angle, dist });

  if (isBossWave(n)) {
    push('maw', -90, 330);
    const escorts = 6 + n;
    for (let i = 0; i < escorts; i++) {
      push(i % 2 ? 'shard' : 'ember', -90 + (i - escorts / 2) * 14, 330);
    }
    return { queue, interval, boss: true };
  }

  const count = Math.round((10 + n * 2) * (n >= 5 ? 1.3 : 1));
  const half = Math.ceil(count / 2);
  const baseAngle = (n * 47) % 360;
  for (let i = 0; i < half; i++) {
    push(pickType(n, i), baseAngle + i * 137.5, 330);
  }
  for (let i = half; i < count; i++) {
    push(pickType(n, i), baseAngle + 140 + (i - half) * 9 - 40, 330);
  }
  return { queue, interval, boss: false };
}

// Pop the next spawn off the queue when the timer expires.
export function updateSpawner(G, dt) {
  if (!G.spawnQueue.length) return;
  G.spawnTimer -= dt;
  if (G.spawnTimer > 0) return;
  G.spawnTimer = G.spawnInterval;
  const next = G.spawnQueue.shift();
  return next;
}
