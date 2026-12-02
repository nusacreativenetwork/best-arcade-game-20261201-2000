// The wave director: what each wave fields, in what shape, and when the next
// one starts. A wave is a queue of spawn events dealt in patterns — a line
// across the top, a ring around the centre, a stream from one edge, a scatter —
// and it ends when the queue is spent and the last shard is gone.

import { ENEMY_KINDS, FIELD, waveBudget } from './config.js';
import { intRange, pick, range } from './random.js';
import { spawnEnemy } from './entities.js';

const UNLOCK_LINES = {
  2: 'NEW THREAT: CHASER — it hunts you',
  3: 'NEW THREAT: SPINNER — fast, bounces off walls',
  4: 'NEW THREAT: SPLITTER — breaks into two',
  5: 'NEW THREAT: SPITTER — it shoots back',
};

/** The kinds a wave may field, in the order they unlock. */
export function availableKinds(wave) {
  return Object.keys(ENEMY_KINDS).filter((kind) => kind !== 'mini' && ENEMY_KINDS[kind].firstWave <= wave);
}

/** The banner line for a wave's new threat, if it introduces one. */
export function unlockLine(wave) {
  return UNLOCK_LINES[wave] ?? null;
}

/** Deal one wave's spawn queue: patterns of kinds, each with a delay. */
export function buildWaveQueue(rng, wave) {
  const kinds = availableKinds(wave);
  const budget = waveBudget(wave);
  const queue = [];
  let dealt = 0;
  let time = 0.4;
  while (dealt < budget) {
    const pattern = pick(rng, ['line', 'stream', 'ring', 'scatter']);
    const kind = pick(rng, kinds);
    if (pattern === 'line') {
      const count = Math.min(intRange(rng, 3, 5), budget - dealt);
      const y = -30;
      const startX = range(rng, 90, FIELD.width - 90 - count * 74);
      for (let i = 0; i < count; i += 1) {
        queue.push({ kind, time, x: startX + i * 74, y, edge: 'top' });
      }
      dealt += count;
      time += range(rng, 0.9, 1.4);
    } else if (pattern === 'stream') {
      const count = Math.min(intRange(rng, 3, 6), budget - dealt);
      const edge = pick(rng, ['left', 'right', 'top']);
      for (let i = 0; i < count; i += 1) {
        queue.push({ kind, time: time + i * 0.35, x: null, y: null, edge });
      }
      dealt += count;
      time += range(rng, 1.1, 1.7);
    } else if (pattern === 'ring') {
      const count = Math.min(intRange(rng, 5, 8), budget - dealt);
      const cx = FIELD.width / 2;
      const cy = 300;
      const radius = range(rng, 180, 260);
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2;
        queue.push({ kind, time, x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius, edge: 'top' });
      }
      dealt += count;
      time += range(rng, 1.2, 1.8);
    } else {
      const count = Math.min(intRange(rng, 2, 4), budget - dealt);
      for (let i = 0; i < count; i += 1) {
        queue.push({ kind, time: time + i * 0.25, x: null, y: null, edge: 'top' });
      }
      dealt += count;
      time += range(rng, 0.8, 1.3);
    }
  }
  return queue;
}

/** Start a wave: build its queue and reset the spawn clock. */
export function startWave(state, wave) {
  state.wave = wave;
  state.spawnQueue = buildWaveQueue(state.rng, wave);
  state.spawnClock = 0;
  state.waveState = 'spawning';
  state.bannerTimer = 2.4;
  state.bannerText = `WAVE ${wave}`;
  state.bannerSub = unlockLine(wave);
  state.events.waveStart = true;
}

/** Deal spawns whose time has come, from the queue's head. */
export function updateSpawns(state, dt) {
  if (state.waveState !== 'spawning') return;
  state.spawnClock += dt;
  while (state.spawnQueue.length > 0 && state.spawnQueue[0].time <= state.spawnClock) {
    const spawn = state.spawnQueue.shift();
    const enemy = spawnEnemy(state.rng, spawn.kind, state.wave, spawn.edge);
    if (spawn.x !== null && spawn.x !== undefined) enemy.x = spawn.x;
    if (spawn.y !== null && spawn.y !== undefined) enemy.y = spawn.y;
    state.enemies.push(enemy);
  }
  if (state.spawnQueue.length === 0 && state.enemies.length === 0) {
    state.waveState = 'clear';
  }
}

/** True once the wave's queue is spent and no shard remains. */
export function waveIsClear(state) {
  return state.waveState === 'clear';
}
