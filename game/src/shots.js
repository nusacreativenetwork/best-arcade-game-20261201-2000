// The screenshot scenes behind ?shot=start|play|surge|end. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by a
// simple autopilot, so the frame is what a short game really looks like and
// the same seed always deals the same frame: gameplay (score, waves, deaths)
// is fully seeded, and only the spark particles vary cosmetically.

import { FIELD, STEP } from './config.js';
import { resetRun, reseed, stepWorld } from './world.js';
import { startWave } from './waves.js';

const SAMPLE = STEP;
const START_SECONDS = 5;
const PLAY_WINDOW_SECONDS = 40;
const SURGE_WAVE = 5;
const SURGE_HOLD_SECONDS = 7;
const END_LIMIT_SECONDS = 600;

/** A staged best score for a screenshot, so BEST reads as a previous run's mark. */
function stageBest(world, fraction) {
  const staged = Math.max(5000, Math.floor(world.scoring.score * fraction));
  world.best = staged;
  world.scoring.best = staged;
}

/** The pilot's senses: the nearest threat, the nearest ember, the nearest orb. */
function senses(world) {
  const p = world.player;
  let threat = null;
  let threatDist = Infinity;
  for (const enemy of world.enemies) {
    const d = Math.hypot(enemy.x - p.x, enemy.y - p.y);
    if (d < threatDist) { threatDist = d; threat = enemy; }
  }
  let ember = null;
  let emberDist = Infinity;
  for (const e of world.embers) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < emberDist) { emberDist = d; ember = e; }
  }
  let orb = null;
  let orbDist = Infinity;
  for (const o of world.enemyBullets) {
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d < orbDist) { orbDist = d; orb = o; }
  }
  return { threat, threatDist, ember, emberDist, orb, orbDist };
}

/**
 * Steer the ship: flee anything close, chase the nearest ember when it is
 * safe, otherwise hold near the middle of the arena. `caution` is how far
 * away a threat must be before the pilot stops fleeing — a short caution is
 * how a hurried player gets caught. With `reckless` the pilot chases every
 * ember, flees only at the last moment, and never dashes: that is how a
 * careless player dies, and how the end scene earns its game over.
 */
export function autopilot(world, caution, reckless = false) {
  const p = world.player;
  const { threat, threatDist, ember, emberDist, orb, orbDist } = senses(world);
  let x = 0;
  let y = 0;
  const fleeRadius = reckless ? 60 : caution * 2.2;
  if (threat && threatDist < fleeRadius) {
    const d = threatDist || 1;
    const weight = (fleeRadius - threatDist) / fleeRadius;
    x += ((p.x - threat.x) / d) * weight * 2;
    y += ((p.y - threat.y) / d) * weight * 2;
  }
  if (orb && orbDist < (reckless ? 90 : 170)) {
    const d = orbDist || 1;
    x += ((p.x - orb.x) / d) * 1.6;
    y += ((p.y - orb.y) / d) * 1.6;
  }
  if (ember && emberDist < 420 && (reckless || !threat || threatDist > 110)) {
    const d = emberDist || 1;
    x += ((ember.x - p.x) / d) * 0.9;
    y += ((ember.y - p.y) / d) * 0.9;
  }
  // Drift back toward the middle when nothing pulls either way.
  if (Math.hypot(x, y) < 0.2) {
    x += (FIELD.width / 2 - p.x) / 400;
    y += (FIELD.height * 0.62 - p.y) / 400;
  }
  const length = Math.hypot(x, y) || 1;
  const move = { x: x / length, y: y / length };
  const wantDash = !reckless && Boolean(threat && threatDist < 70 && p.dashCooldown <= 0);
  const wantNova = !reckless && world.nova > 0 && world.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 190).length >= 4;
  return { move, wantDash, wantNova };
}

/** One fixed step of the world under the autopilot. */
function pilotStep(world, caution, reckless = false) {
  const { move, wantDash, wantNova } = autopilot(world, caution, reckless);
  return stepWorld(world, SAMPLE, move, wantDash, wantNova);
}

/**
 * Set `world` to the named scene (start, play, surge or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play' || name === 'surge' || name === 'end') {
    resetRun(world);
  } else {
    world.attract = true;
    world.screen = 'title';
    startWave(world, 1);
  }
  if (name === 'play') {
    // Find the busiest frame of the first 40 seconds, then replay to it
    // exactly (the world is reseeded, so the replay deals identically).
    let bestStep = 0;
    let bestBusy = -1;
    for (let i = 0; i < PLAY_WINDOW_SECONDS / SAMPLE; i += 1) {
      pilotStep(world, 120);
      // Threats weigh most: the cover should show the swarm, not just embers.
      const busy = world.enemies.length * 5 + world.bullets.length * 2 + world.embers.length;
      if (busy > bestBusy && world.screen === 'playing') {
        bestBusy = busy;
        bestStep = i + 1;
      }
      if (world.screen === 'over') break;
    }
    reseed(world);
    resetRun(world);
    for (let i = 0; i < bestStep; i += 1) pilotStep(world, 120);
    stageBest(world, 0.6);
    return { screen: world.screen === 'over' ? 'over' : 'playing' };
  }
  if (name === 'surge') {
    let held = 0;
    for (let i = 0; i < 600 / SAMPLE; i += 1) {
      pilotStep(world, 120);
      if (world.screen === 'over') break;
      if (world.wave >= SURGE_WAVE) {
        held += SAMPLE;
        if (held >= SURGE_HOLD_SECONDS) break;
      }
    }
    stageBest(world, 0.6);
    return { screen: world.screen === 'over' ? 'over' : 'playing' };
  }
  if (name === 'end') {
    for (let i = 0; i < END_LIMIT_SECONDS / SAMPLE; i += 1) {
      pilotStep(world, 55, true);
      if (world.screen === 'over') break;
    }
    return { screen: world.screen === 'over' ? 'over' : 'playing' };
  }
  for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) pilotStep(world, 120);
  world.best = 12500;
  world.scoring.best = 12500;
  return { screen: 'title' };
}
