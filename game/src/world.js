// The world: one object holding everything about a run, and the fixed-step
// update that moves it forward. The loop in main.js and the screenshot stager
// in shots.js both drive the world through stepWorld, so a staged scene is
// exactly what a real game looks like after the same seconds of play.

import { FIELD, PLAYER, STEP } from './config.js';
import { makeRng } from './random.js';
import {
  EVENT_GAME_OVER,
  EVENT_PLAYER_HIT,
  fireNova,
  makePlayer,
  resolveCollisions,
  updateEffects,
  updateEmbers,
  updateEnemies,
  updatePlayer,
  updateProjectiles,
} from './entities.js';
import * as scoring from './scoring.js';
import { startWave, updateSpawns, waveIsClear } from './waves.js';

export function createWorld(seed) {
  return {
    rng: makeRng(seed),
    seed,
    time: 0,
    screen: 'title',
    attract: true,
    wave: 0,
    lives: PLAYER.startLives,
    nova: 2,
    best: 0,
    player: makePlayer(),
    enemies: [],
    bullets: [],
    enemyBullets: [],
    embers: [],
    particles: [],
    popups: [],
    spawnQueue: [],
    spawnClock: 0,
    waveState: 'idle',
    waveBreakTimer: 0,
    scoring: scoring.makeScoring(),
    bannerTimer: 0,
    bannerText: '',
    bannerSub: null,
    deathNote: null,
    deathNoteTimer: 0,
    shake: 0,
    events: freshEvents(),
  };
}

function freshEvents() {
  return {
    shot: false,
    kill: false,
    ember: false,
    dangerGrab: false,
    hurt: false,
    gameOver: false,
    dash: false,
    nova: false,
    waveStart: false,
    waveClear: false,
    deathCause: null,
  };
}

/** Rewind the random stream to the world's seed, so a staged replay deals identically. */
export function reseed(world) {
  world.rng = makeRng(world.seed);
}

/** A human line for what ended the run — every death gets its reason. */
export function deathCauseName(kind, wave) {
  const names = {
    drifter: 'a Drifter shard',
    chaser: 'a Chaser',
    spinner: 'a Spinner',
    splitter: 'a Splitter',
    mini: 'a Shardling',
    spitter: 'a Spitter',
    orb: "a Spitter's orb",
  };
  return `Shattered by ${names[kind] ?? 'a shard'} on Wave ${wave}`;
}

/** Reset everything for a fresh run and open Wave 1. */
export function resetRun(world) {
  world.attract = false;
  world.lives = PLAYER.startLives;
  world.nova = 2;
  world.wave = 0;
  world.player = makePlayer();
  world.enemies = [];
  world.bullets = [];
  world.enemyBullets = [];
  world.embers = [];
  world.particles = [];
  world.popups = [];
  world.spawnQueue = [];
  world.waveState = 'idle';
  world.waveBreakTimer = 0;
  world.scoring = scoring.makeScoring();
  world.scoring.best = world.best;
  world.bannerTimer = 0;
  world.deathNote = null;
  world.deathNoteTimer = 0;
  world.shake = 0;
  world.screen = 'playing';
  startWave(world, 1);
}

/**
 * Advance the world one fixed step. `move` is the held direction, `wantDash`
 * and `wantNova` are edge triggers. Returns the event flags for this step.
 */
export function stepWorld(world, dt, move, wantDash, wantNova) {
  world.events = freshEvents();
  world.time += dt;
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  if (world.deathNoteTimer > 0) world.deathNoteTimer -= dt;

  if (world.screen !== 'playing' && !world.attract) return world.events;
  if (world.attract) world.player.invulnTimer = 999;

  if (wantNova) {
    const fired = fireNova(world, scoring);
    if (fired) world.events.nova = true;
  }
  updatePlayer(world, dt, move, wantDash);
  updateEnemies(world, dt);
  updateSpawns(world, dt);
  updateProjectiles(world, dt);
  updateEmbers(world, dt);
  updateEffects(world, dt);
  scoring.updateCombo(world.scoring, dt);

  const hitFlags = resolveCollisions(world, scoring);
  if (hitFlags & EVENT_PLAYER_HIT) {
    world.events.hurt = true;
    world.deathNote = deathCauseName(world.events.deathCause ?? 'drifter', world.wave);
    world.deathNoteTimer = 2.5;
  }
  if (hitFlags & EVENT_GAME_OVER) {
    world.events.gameOver = true;
    world.screen = 'over';
    if (world.scoring.score > world.best) world.best = world.scoring.score;
    world.scoring.best = world.best;
  }

  // Wave cleared: pay the bonus, refill one nova, breathe, then the next wave.
  if (world.waveState === 'clear' || waveIsClear(world)) {
    if (world.waveState === 'clear') {
      scoring.waveClearBonus(world);
      world.nova = Math.min(PLAYER.maxNova, world.nova + 1);
      world.waveState = 'between';
      world.waveBreakTimer = 2.5;
      world.events.waveClear = true;
    }
  }
  if (world.waveState === 'between') {
    world.waveBreakTimer -= dt;
    if (world.waveBreakTimer <= 0) startWave(world, world.wave + 1);
  }
  return world.events;
}

export { STEP, FIELD };
