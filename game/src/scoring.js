// scoring.js — score, combo, proximity multipliers, overheat, best score.
// Kills pay more the closer to the ember they happen: x1 outside the middle
// ring, x2 between the rings, x3 inside the inner ring. Combo multiplies up
// to x5 and resets on a miss or a breach.
const BEST_KEY = 'ember-ring-best';

export const BASE_POINTS = {
  ember: 50, shard: 80, bulwark: 150, wisp: 120,
  dancer: 100, mawshard: 30, maw: 1000,
};

export function createScoring() {
  return {
    score: 0, combo: 0, kills: 0,
    heat: 0, overheated: false, overheatTimer: 0,
    best: readBest(),
  };
}

export function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}

export function saveBest(scoring) {
  if (scoring.score > scoring.best) {
    scoring.best = scoring.score;
    try { localStorage.setItem(BEST_KEY, String(scoring.best)); } catch { /* storage unavailable */ }
  }
}

export function proximityMult(dist) {
  if (dist < 150) return 3;
  if (dist < 225) return 2;
  return 1;
}

export function comboMult(combo) {
  return Math.min(5, 1 + Math.floor(combo / 4));
}

// Award one kill. Returns the points gained.
export function awardKill(scoring, type, dist, half = false) {
  const base = BASE_POINTS[type] || 50;
  scoring.combo += 1;
  scoring.kills += 1;
  let pts = Math.round(base * proximityMult(dist) * comboMult(scoring.combo));
  if (half) pts = Math.max(5, Math.floor(pts / 2));
  scoring.score += pts;
  return pts;
}

export function resetCombo(scoring) { scoring.combo = 0; }

export function addHeat(scoring, amount) {
  scoring.heat = Math.min(100, scoring.heat + amount);
  if (scoring.heat >= 100 && !scoring.overheated) {
    scoring.overheated = true;
    scoring.overheatTimer = 1.5;
  }
}

export function updateHeat(scoring, dt, firing) {
  if (scoring.overheated) {
    scoring.overheatTimer -= dt;
    scoring.heat = Math.max(0, scoring.heat - 34 * dt);
    if (scoring.overheatTimer <= 0) {
      scoring.overheated = false;
      scoring.heat = Math.min(scoring.heat, 55);
    }
  } else if (!firing) {
    scoring.heat = Math.max(0, scoring.heat - 9 * dt);
  } else {
    scoring.heat = Math.max(0, scoring.heat - 4 * dt);
  }
}
