// waves.js — wave composition, spawn patterns, boss waves, difficulty ramp.
// Every wave is one readable pattern: a ring from all sides, a spiral, or a
// rain from one flank. Waves 5, 10, 15... bring the Void Maw boss plus escorts.
export function bossWave(wave) {
  return wave % 5 === 0;
}

export function buildWave(wave) {
  const events = [];
  const push = (at, type, angle) => events.push({ at, type, angle });
  const ring = (n, types, startAt, gap) => {
    for (let i = 0; i < n; i++) push(startAt + i * gap, types[i % types.length], (i / n) * Math.PI * 2 + wave * 0.7);
  };
  const spiral = (n, types, startAt, gap) => {
    for (let i = 0; i < n; i++) push(startAt + i * gap, types[i % types.length], i * 0.55 + wave);
  };
  const rain = (n, types, startAt, gap, base) => {
    for (let i = 0; i < n; i++) push(startAt + i * gap, types[i % types.length], base + (i - n / 2) * 0.12);
  };

  if (bossWave(wave)) {
    push(0.5, 'boss', -Math.PI / 2);
    ring(4, ['ember', 'shard'], 2, 0.8);
    spiral(4, ['shard', 'dancer'], 6, 0.7);
    ring(4, ['wisp', 'ember'], 10, 0.7);
  } else {
    const pool = ['ember'];
    if (wave >= 2) pool.push('shard');
    if (wave >= 3) pool.push('bulwark');
    if (wave >= 4) pool.push('wisp');
    if (wave >= 5) pool.push('dancer');
    const count = 6 + wave * 2;
    const pattern = wave % 3;
    if (pattern === 0) ring(count, pool, 0.5, 0.55);
    else if (pattern === 1) spiral(count, pool, 0.5, 0.5);
    else rain(count, pool, 0.5, 0.45, wave * 1.3);
  }
  events.sort((a, b) => a.at - b.at);
  return events;
}

export function waveLabel(wave) {
  return 'WAVE ' + String(wave).padStart(2, '0');
}
