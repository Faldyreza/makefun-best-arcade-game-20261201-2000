// scoring.js — score, combo, proximity multiplier, wave bonus, best score, overheat.
// One rule pays for risk: a kill close to the ember is worth up to 3x, and a
// kill streak multiplies it again up to 5x. A miss or a leak resets the streak.
export const COMBO_STEP = 5;
export const ENEMY_BASE = { ember: 10, shard: 15, bulwark: 30, wisp: 25, dancer: 20, boss: 200 };

export function createScoring() {
  return {
    score: 0,
    combo: 0,
    kills: 0,
    best: loadBest(),
    heat: 0,
    overheated: false,
    overheatUntil: 0,
  };
}

export function loadBest() {
  try {
    const v = Number(localStorage.getItem('ember-ring-best') || 0);
    return Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}

export function saveBest(s) {
  if (s.score > s.best) {
    s.best = s.score;
    try {
      localStorage.setItem('ember-ring-best', String(s.best));
    } catch {
      // private mode: best score just lives for this session
    }
  }
}

/** Closer to the ember, richer the kill: x3 inside the inner ring, x2 mid, x1 far. */
export function proximityMult(dist) {
  return dist < 120 ? 3 : dist < 200 ? 2 : 1;
}

/** Streak multiplier: +1 every 5 straight kills, capped at x5. */
export function comboMult(combo) {
  return 1 + Math.min(4, Math.floor(combo / COMBO_STEP));
}

export function awardKill(s, type, dist) {
  s.combo += 1;
  s.kills += 1;
  const pts = (ENEMY_BASE[type] ?? 10) * proximityMult(dist) * comboMult(s.combo);
  s.score += pts;
  return pts;
}

export function resetCombo(s) {
  s.combo = 0;
}

export function waveBonus(s, wave, lives) {
  const b = 100 * wave + 50 * lives;
  s.score += b;
  return b;
}

// --- overheat: holding fire builds heat; at 100 the cannon locks for 1.5 s. ---
export function heatShot(s, now) {
  s.heat = Math.min(100, s.heat + 7);
  if (s.heat >= 100) {
    s.overheated = true;
    s.overheatUntil = now + 1500;
  }
}

export function coolHeat(s, dt, now) {
  if (s.overheated) {
    if (now >= s.overheatUntil) {
      s.overheated = false;
      s.heat = 0;
    } else {
      const started = s.overheatUntil - 1500;
      s.heat = Math.max(0, 100 * (1 - (now - started) / 1500));
    }
  } else if (s.heat > 0) {
    s.heat = Math.max(0, s.heat - 22 * dt);
  }
}
