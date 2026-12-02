// EMBERSTORM tuning: every number that shapes how the game feels lives here,
// so balance can be changed without touching the logic in the other files.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const HUD_TOP = 84;
export const PLAY_MARGIN = 26;

export const PLAYER = {
  radius: 16,
  accel: 2800,
  maxSpeed: 360,
  drag: 6.5,
  fireInterval: 0.15,
  bulletSpeed: 760,
  bulletRadius: 5,
  dashSpeed: 980,
  dashTime: 0.18,
  dashCooldown: 1.6,
  respawnInvuln: 2.2,
  startLives: 3,
  maxNova: 3,
  novaRadius: 270,
};

export const EMBER = {
  radius: 9,
  magnetRadius: 150,
  magnetPull: 900,
  driftSpeed: 42,
  lifeSeconds: 6,
  dangerRadius: 150,
  basePoints: 50,
};

export const COMBO = {
  perTier: 10,
  maxMultiplier: 5,
  windowSeconds: 3.5,
};

// Points per kill, before the combo multiplier is applied.
export const KILL_POINTS = {
  drifter: 100,
  chaser: 150,
  spinner: 150,
  splitter: 200,
  mini: 50,
  spitter: 250,
};

// Which wave first introduces each threat, and how its speed and health grow.
export const ENEMY_KINDS = {
  drifter: { firstWave: 1, radius: 17, speed: 68, hp: 1, color: '#ff4fd8', shape: 'diamond' },
  chaser: { firstWave: 2, radius: 16, speed: 142, hp: 2, color: '#ff9a3d', shape: 'arrow' },
  spinner: { firstWave: 3, radius: 15, speed: 232, hp: 1, color: '#ff3b4e', shape: 'hex' },
  splitter: { firstWave: 4, radius: 21, speed: 84, hp: 2, color: '#b46bff', shape: 'square' },
  spitter: { firstWave: 5, radius: 18, speed: 62, hp: 2, color: '#2ee6a8', shape: 'tri' },
  mini: { firstWave: 4, radius: 10, speed: 150, hp: 1, color: '#d08bff', shape: 'diamond' },
};

// How many enemies a wave fields, and how much faster they get per wave.
export function waveBudget(wave) {
  return 6 + wave * 4;
}
export function waveSpeedScale(wave) {
  return 1 + (wave - 1) * 0.07;
}
export function waveHpBonus(wave) {
  return wave >= 7 ? 1 : 0;
}

// The palette: one dark field, one bright threat colour per kind, gold for reward.
export const COLORS = {
  backgroundTop: '#0a0e24',
  backgroundBottom: '#141b3d',
  grid: 'rgba(120, 150, 255, 0.07)',
  star: 'rgba(220, 230, 255, 0.55)',
  player: '#37e6ff',
  playerCore: '#eafcff',
  bullet: '#ffe45e',
  ember: '#ffc93d',
  emberCore: '#fff3c4',
  enemyBullet: '#ff5d73',
  text: '#f2f5ff',
  textDim: '#9aa7d6',
  danger: '#ff3b4e',
  hudBar: 'rgba(6, 10, 28, 0.72)',
  banner: '#ffd94d',
};
