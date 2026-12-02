// The score, the combo, and the risk that pays for it. One rule: everything
// that scores refreshes the combo clock; a kill or an ember grabbed while a
// shard is close pays double and shows it. The multiplier climbs one step
// every ten combo and caps at five.

import { COMBO, EMBER, KILL_POINTS } from './config.js';
import { makePopup } from './entities.js';

export function makeScoring() {
  return {
    score: 0,
    combo: 0,
    comboTimer: 0,
    best: 0,
    kills: 0,
    embersCollected: 0,
    dangerGrabs: 0,
  };
}

export function multiplierOf(scoring) {
  return Math.min(1 + Math.floor(scoring.combo / COMBO.perTier), COMBO.maxMultiplier);
}

/** Refresh the combo clock; called by anything that scores. */
function touchCombo(scoring) {
  scoring.combo += 1;
  scoring.comboTimer = COMBO.windowSeconds;
}

/** Points for a kill, with the combo multiplier; a nova kill pays half, no embers. */
export function addKill(state, kind, x, y, byDash, byNova = false) {
  const scoring = state.scoring;
  touchCombo(scoring);
  scoring.kills += 1;
  let points = KILL_POINTS[kind] ?? 100;
  if (byDash) points += 50;
  if (byNova) points = Math.floor(points / 2);
  points *= multiplierOf(scoring);
  scoring.score += points;
  const spread = ((state.popups.length % 5) - 2) * 18;
  state.popups.push(makePopup(x + spread, y - 18, `+${points}`, byNova ? '#9aa7d6' : '#ffe45e'));
}

/** An ember's points; doubled when a live shard is close — the risk premium. */
export function collectEmber(state, nearThreat, x, y) {
  const scoring = state.scoring;
  touchCombo(scoring);
  scoring.embersCollected += 1;
  let points = EMBER.basePoints * multiplierOf(scoring);
  if (nearThreat) {
    points *= 2;
    scoring.dangerGrabs += 1;
    state.popups.push(makePopup(x, y - 14, `DANGER +${points}`, '#ff9a3d'));
    state.events.dangerGrab = true;
  } else {
    const spread = ((state.popups.length % 5) - 2) * 18;
    state.popups.push(makePopup(x + spread, y - 14, `+${points}`, '#ffc93d'));
    state.events.ember = true;
  }
  scoring.score += points;
}

/** The wave-clear bonus: the wave number times a hundred, plus a life bonus. */
export function waveClearBonus(state) {
  const scoring = state.scoring;
  const bonus = state.wave * 100 + state.lives * 25;
  scoring.score += bonus;
  state.popups.push(makePopup(640, 240, `WAVE BONUS +${bonus}`, '#ffd94d'));
  return bonus;
}

/** Let the combo clock run down; when it lapses the combo is gone. */
export function updateCombo(scoring, dt) {
  if (scoring.comboTimer > 0) {
    scoring.comboTimer -= dt;
    if (scoring.comboTimer <= 0) scoring.combo = 0;
  }
}
