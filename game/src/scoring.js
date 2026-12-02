// scoring.js — score, combo, heat/overheat, best score. One job: the numbers.
export const COMBO_STEPS = [
  { streak: 20, mult: 5 },
  { streak: 12, mult: 4 },
  { streak: 7, mult: 3 },
  { streak: 3, mult: 2 },
];

export function comboMult(streak) {
  for (const s of COMBO_STEPS) if (streak >= s.streak) return s.mult;
  return 1;
}

// Proximity pay: kills closer to the ember pay more. Rings at r=130 (x3) and r=205 (x2).
export function proximityMult(distFromCenter) {
  if (distFromCenter < 130) return 3;
  if (distFromCenter < 205) return 2;
  return 1;
}

export function createScoring() {
  return {
    score: 0,
    streak: 0,
    combo: 1,
    kills: 0,
    best: loadBest(),
    heat: 0,
    overheated: false,
    overheatT: 0,
  };
}

export function loadBest() {
  try {
    const v = Number(localStorage.getItem('ember-ring-best'));
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  } catch {
    return 0;
  }
}

export function saveBest(scoring) {
  if (scoring.score > scoring.best) scoring.best = scoring.score;
  try {
    localStorage.setItem('ember-ring-best', String(scoring.best));
  } catch { /* storage unavailable: best lives only in memory */ }
}

// A kill: base x proximity x combo. Streak grows, combo follows it.
export function awardKill(scoring, base, distFromCenter) {
  scoring.streak += 1;
  scoring.combo = comboMult(scoring.streak);
  const pts = base * proximityMult(distFromCenter) * scoring.combo;
  scoring.score += pts;
  scoring.kills += 1;
  return pts;
}

// A bomb kill pays half, without touching the streak.
export function awardBombKill(scoring, base, distFromCenter) {
  const pts = Math.floor((base * proximityMult(distFromCenter)) / 2);
  scoring.score += pts;
  scoring.kills += 1;
  return pts;
}

export function awardWaveBonus(scoring, wave, lives) {
  const pts = 100 * wave + 50 * lives;
  scoring.score += pts;
  return pts;
}

export function resetStreak(scoring) {
  scoring.streak = 0;
  scoring.combo = 1;
}

const HEAT_PER_SHOT = 7;
const HEAT_COOL_PER_S = 24;
const OVERHEAT_LOCK_S = 1.5;

export function heatShot(scoring) {
  if (scoring.overheated) return;
  scoring.heat += HEAT_PER_SHOT;
  if (scoring.heat >= 100) {
    scoring.heat = 100;
    scoring.overheated = true;
    scoring.overheatT = OVERHEAT_LOCK_S;
  }
}

export function updateHeat(scoring, firing, dt) {
  if (scoring.overheated) {
    scoring.overheatT -= dt;
    scoring.heat = Math.max(0, scoring.heat - 40 * dt);
    if (scoring.overheatT <= 0) scoring.overheated = false;
    return;
  }
  if (!firing) scoring.heat = Math.max(0, scoring.heat - HEAT_COOL_PER_S * dt);
}
