// EMBERSTORM — the entry point. It owns the canvas, the fixed-step loop, the
// screen state machine (title / playing / paused / over), the sound triggers,
// and the ?shot= staging hook the screenshots are taken through. The rules
// live in world.js and the files it pulls in; this file only wires them up.

import { FIELD, STEP } from './config.js';
import { consume, makeInput, moveVector } from './input.js';
import { render } from './render.js';
import { autopilot, stageShot } from './shots.js';
import { createWorld, resetRun, stepWorld } from './world.js';
import { sfx, toggleMute, unlockAudio } from './audio.js';
import { startWave } from './waves.js';

const BEST_KEY = 'emberstorm-best-v1';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shotName = params.get('shot');
const input = makeInput(canvas);
const statusLine = document.getElementById('status');

canvas.width = FIELD.width;
canvas.height = FIELD.height;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Best score is a nicety; a browser that refuses storage still plays.
  }
}

const world = createWorld(seed);
world.best = loadBest();
world.scoring.best = world.best;
let screen = 'title';

if (shotName) {
  // A staged screenshot: play the real game forward from the seed, then hold
  // the frame. No loop runs; the shot is the first paint.
  screen = stageShot(shotName, world).screen;
  render(ctx, world, screen);
  document.title = `EMBERSTORM — ${shotName}`;
} else {
  // Title attract mode: a wave drifts behind the title while the ship idles.
  startWave(world, 1);
}

function playSounds(events) {
  if (events.shot) sfx.shoot();
  if (events.kill) sfx.kill();
  if (events.ember) sfx.ember();
  if (events.dangerGrab) sfx.dangerGrab();
  if (events.dash) sfx.dash();
  if (events.nova) sfx.nova();
  if (events.hurt) sfx.hurt();
  if (events.waveClear) sfx.waveClear();
  if (events.waveStart) sfx.waveStart();
  if (events.gameOver) sfx.gameOver();
}

/** Start a fresh run from the title or the game-over screen. */
function startGame() {
  unlockAudio();
  resetRun(world);
  screen = 'playing';
}

function togglePause() {
  if (screen === 'playing') screen = 'paused';
  else if (screen === 'paused') screen = 'playing';
}

canvas.addEventListener('mousedown', unlockAudio);
window.addEventListener('keydown', unlockAudio, { once: true });

let lastTime = performance.now();
let accumulator = 0;

function frame(now) {
  const elapsed = Math.min(0.25, (now - lastTime) / 1000);
  lastTime = now;

  if (consume(input, 'mutePressed')) toggleMute();
  if (consume(input, 'pausePressed')) togglePause();

  if (screen === 'title') {
    if (consume(input, 'confirmPressed') || consume(input, 'clicked')) startGame();
    // The attract backdrop drifts under the autopilot's steering.
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const { move } = autopilot(world, 120);
      stepWorld(world, STEP, move, false, false);
    }
  } else if (screen === 'playing') {
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      accumulator -= STEP;
      steps += 1;
      const move = moveVector(input);
      const wantDash = consume(input, 'dashPressed');
      const wantNova = consume(input, 'novaPressed');
      const events = stepWorld(world, STEP, move, wantDash, wantNova);
      playSounds(events);
      if (world.screen === 'over') {
        screen = 'over';
        saveBest(world.best);
        break;
      }
    }
    if (steps === 5) accumulator = 0;
  } else if (screen === 'over') {
    if (consume(input, 'confirmPressed') || consume(input, 'clicked')) startGame();
  }
  // Paused: the world holds still and only the overlay draws.

  render(ctx, world, screen);
  statusLine.textContent =
    screen === 'over'
      ? `Game over. Final score ${world.scoring.score}, wave ${world.wave}. Press Enter to restart.`
      : `Score ${world.scoring.score}, wave ${world.wave}, ships ${world.lives}.`;
  requestAnimationFrame(frame);
}

if (!shotName) requestAnimationFrame(frame);
