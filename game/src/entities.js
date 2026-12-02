// The moving things: the ember-ship, its bullets, the shard swarm, enemy orbs,
// the embers they drop, and the sparks and floating numbers that sell every hit.
// Entities are plain objects; this file owns how each kind moves and collides.

import { COLORS, EMBER, ENEMY_KINDS, FIELD, KILL_POINTS, PLAYER, PLAY_MARGIN } from './config.js';
import { intRange, pick, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_PLAYER_HIT = 1;
export const EVENT_WAVE_CLEAR = 2;
export const EVENT_GAME_OVER = 4;

let nextId = 1;

export function makePlayer() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height - 130,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER.radius,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashX: 0,
    dashY: 0,
    invulnTimer: 0,
    alive: true,
    thrust: 0,
  };
}

/** A fresh enemy of `kind` entering from the given edge, scaled to the wave. */
export function spawnEnemy(rng, kind, wave, edge) {
  const spec = ENEMY_KINDS[kind];
  const speed = spec.speed * (1 + (wave - 1) * 0.07);
  const margin = 40;
  let x;
  let y;
  if (edge === 'top') { x = range(rng, margin, FIELD.width - margin); y = -spec.radius - 8; }
  else if (edge === 'left') { x = -spec.radius - 8; y = range(rng, 110, FIELD.height - margin); }
  else if (edge === 'right') { x = FIELD.width + spec.radius + 8; y = range(rng, 110, FIELD.height - margin); }
  else { x = range(rng, margin, FIELD.width - margin); y = FIELD.height + spec.radius + 8; }
  const angle = Math.atan2(FIELD.height / 2 - y, FIELD.width / 2 - x);
  return {
    id: nextId,
    kind,
    x,
    y,
    vx: Math.cos(angle) * speed * 0.4,
    vy: Math.sin(angle) * speed * 0.4,
    radius: spec.radius,
    hp: spec.hp + (wave >= 7 ? 1 : 0),
    maxHp: spec.hp + (wave >= 7 ? 1 : 0),
    speed,
    angle,
    spin: range(rng, -2.4, 2.4),
    phase: range(rng, 0, Math.PI * 2),
    sway: range(rng, 0.6, 1.6),
    fireTimer: range(rng, 1.2, 2.6),
    trail: 0,
  };
}

export function makeBullet(x, y, angle) {
  return {
    x,
    y,
    vx: Math.cos(angle) * PLAYER.bulletSpeed,
    vy: Math.sin(angle) * PLAYER.bulletSpeed,
    radius: PLAYER.bulletRadius,
    life: 1.1,
  };
}

export function makeEnemyOrb(x, y, angle) {
  return {
    x,
    y,
    vx: Math.cos(angle) * 185,
    vy: Math.sin(angle) * 185,
    radius: 8,
    life: 6,
  };
}

export function dropEmber(rng, x, y) {
  const angle = range(rng, 0, Math.PI * 2);
  const speed = range(rng, 30, 90);
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: EMBER.radius,
    life: EMBER.lifeSeconds,
    bob: range(rng, 0, Math.PI * 2),
  };
}

export function makeParticle(rng, x, y, color, count, speed, life = 0.6) {
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + rng() * 0.5;
    const v = speed * (0.4 + rng() * 0.8);
    parts.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, radius: 2 + rng() * 3, color, life: life * (0.6 + rng() * 0.7), maxLife: life });
  }
  return parts;
}

export function makePopup(x, y, text, color) {
  return { x, y, text, color, life: 1.1, maxLife: 1.1 };
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest living enemy to the player, or null. Auto-fire aims at it. */
export function nearestEnemy(state) {
  let best = null;
  let bestDist = Infinity;
  for (const enemy of state.enemies) {
    const d = distance(enemy.x, enemy.y, state.player.x, state.player.y);
    if (d < bestDist) { bestDist = d; best = enemy; }
  }
  return best;
}

/** Move the player from the held keys, fire, dash, and count the timers down. */
export function updatePlayer(state, dt, move, wantDash) {
  const p = state.player;
  if (!p.alive) return;
  if (p.invulnTimer > 0) p.invulnTimer -= dt;
  if (p.dashCooldown > 0) p.dashCooldown -= dt;
  if (p.fireTimer > 0) p.fireTimer -= dt;

  if (wantDash && p.dashCooldown <= 0 && p.dashTimer <= 0) {
    const dir = (move.x === 0 && move.y === 0)
      ? { x: Math.cos(p.angle), y: Math.sin(p.angle) }
      : move;
    p.dashX = dir.x;
    p.dashY = dir.y;
    p.dashTimer = PLAYER.dashTime;
    p.dashCooldown = PLAYER.dashCooldown;
    p.invulnTimer = Math.max(p.invulnTimer, PLAYER.dashTime + 0.1);
    state.events.dash = true;
  }

  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.vx = p.dashX * PLAYER.dashSpeed;
    p.vy = p.dashY * PLAYER.dashSpeed;
    p.thrust = 1;
  } else {
    p.vx += move.x * PLAYER.accel * dt;
    p.vy += move.y * PLAYER.accel * dt;
    const drag = Math.exp(-PLAYER.drag * dt);
    p.vx *= drag;
    p.vy *= drag;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > PLAYER.maxSpeed) {
      p.vx = (p.vx / speed) * PLAYER.maxSpeed;
      p.vy = (p.vy / speed) * PLAYER.maxSpeed;
    }
    p.thrust = Math.min(1, speed / PLAYER.maxSpeed);
  }
  p.x = Math.min(FIELD.width - PLAY_MARGIN, Math.max(PLAY_MARGIN, p.x + p.vx * dt));
  p.y = Math.min(FIELD.height - PLAY_MARGIN, Math.max(84 + PLAY_MARGIN, p.y + p.vy * dt));

  const target = nearestEnemy(state);
  if (target) {
    p.angle = Math.atan2(target.y - p.y, target.x - p.x);
    if (p.fireTimer <= 0) {
      p.fireTimer = PLAYER.fireInterval;
      const noseX = p.x + Math.cos(p.angle) * (p.radius + 6);
      const noseY = p.y + Math.sin(p.angle) * (p.radius + 6);
      state.bullets.push(makeBullet(noseX, noseY, p.angle));
      state.events.shot = true;
    }
  } else if (Math.hypot(p.vx, p.vy) > 40) {
    p.angle = Math.atan2(p.vy, p.vx);
  }
}

/** Each kind steers its own way: drifters sway down, chasers hunt, spinners ricochet, spitters shoot. */
export function updateEnemies(state, dt) {
  const p = state.player;
  for (const enemy of state.enemies) {
    enemy.phase += dt;
    if (enemy.kind === 'drifter' || enemy.kind === 'mini') {
      enemy.vy = enemy.speed * 0.55;
      enemy.vx = Math.sin(enemy.phase * enemy.sway) * 60;
      enemy.angle += enemy.spin * dt;
    } else if (enemy.kind === 'chaser') {
      const dx = p.x - enemy.x;
      const dy = p.y - enemy.y;
      const d = Math.hypot(dx, dy) || 1;
      enemy.vx += (dx / d) * enemy.speed * 2.4 * dt;
      enemy.vy += (dy / d) * enemy.speed * 2.4 * dt;
      const speed = Math.hypot(enemy.vx, enemy.vy);
      if (speed > enemy.speed) {
        enemy.vx = (enemy.vx / speed) * enemy.speed;
        enemy.vy = (enemy.vy / speed) * enemy.speed;
      }
      enemy.angle = Math.atan2(dy, dx);
    } else if (enemy.kind === 'spinner') {
      enemy.angle += enemy.spin * dt * 2;
      if (enemy.x < enemy.radius + 8 || enemy.x > FIELD.width - enemy.radius - 8) enemy.vx *= -1;
      if (enemy.y < 96 || enemy.y > FIELD.height - enemy.radius - 8) enemy.vy *= -1;
    } else if (enemy.kind === 'splitter') {
      enemy.vy = enemy.speed * 0.5;
      enemy.vx = Math.sin(enemy.phase * 0.9) * 46;
      enemy.angle += enemy.spin * dt * 0.5;
    } else if (enemy.kind === 'spitter') {
      enemy.vy = enemy.speed * 0.45;
      enemy.vx = Math.sin(enemy.phase * 0.7) * 40;
      enemy.angle = Math.atan2(p.y - enemy.y, p.x - enemy.x);
      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0 && p.alive) {
        enemy.fireTimer = 2.4;
        state.enemyBullets.push(makeEnemyOrb(enemy.x, enemy.y, enemy.angle));
      }
    }
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    // Drifters that fall off the bottom wrap to the top: the swarm never thins by luck.
    if (enemy.kind === 'drifter' || enemy.kind === 'mini' || enemy.kind === 'splitter' || enemy.kind === 'spitter') {
      if (enemy.y > FIELD.height + 40) {
        enemy.y = -30;
        enemy.x = Math.min(FIELD.width - 40, Math.max(40, enemy.x));
      }
    }
    if (enemy.x < -80 || enemy.x > FIELD.width + 80) enemy.x = Math.min(FIELD.width + 60, Math.max(-60, enemy.x));
  }
}

/** Bullets fly straight and die off-screen; orbs drift and fade. */
export function updateProjectiles(state, dt) {
  for (const bullet of state.bullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
  }
  state.bullets = state.bullets.filter((b) => b.life > 0 && b.x > -20 && b.x < FIELD.width + 20 && b.y > -20 && b.y < FIELD.height + 20);
  for (const orb of state.enemyBullets) {
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
    orb.life -= dt;
  }
  state.enemyBullets = state.enemyBullets.filter((o) => o.life > 0 && o.x > -20 && o.x < FIELD.width + 20 && o.y > -20 && o.y < FIELD.height + 20);
}

/** Embers drift, get pulled toward the ship inside the magnet radius, and blink out. */
export function updateEmbers(state, dt) {
  const p = state.player;
  for (const ember of state.embers) {
    ember.life -= dt;
    ember.bob += dt * 4;
    const dx = p.x - ember.x;
    const dy = p.y - ember.y;
    const d = Math.hypot(dx, dy) || 1;
    if (p.alive && d < EMBER.magnetRadius) {
      ember.vx += (dx / d) * EMBER.magnetPull * dt;
      ember.vy += (dy / d) * EMBER.magnetPull * dt;
    } else {
      ember.vx *= Math.exp(-1.2 * dt);
      ember.vy *= Math.exp(-1.2 * dt);
      ember.vy += EMBER.driftSpeed * 0.2 * dt;
    }
    const speed = Math.hypot(ember.vx, ember.vy);
    if (speed > 620) {
      ember.vx = (ember.vx / speed) * 620;
      ember.vy = (ember.vy / speed) * 620;
    }
    ember.x += ember.vx * dt;
    ember.y += ember.vy * dt;
  }
  state.embers = state.embers.filter((e) => e.life > 0);
}

/** Sparks fly and fade; floating numbers rise and fade. */
export function updateEffects(state, dt) {
  for (const part of state.particles) {
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.vx *= Math.exp(-2.4 * dt);
    part.vy *= Math.exp(-2.4 * dt);
    part.life -= dt;
  }
  state.particles = state.particles.filter((part) => part.life > 0);
  for (const popup of state.popups) {
    popup.y -= 42 * dt;
    popup.life -= dt;
  }
  state.popups = state.popups.filter((popup) => popup.life > 0);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
}

/**
 * Resolve every collision for the step and return the events it caused.
 * Kills pay the scorer; a touch that is not a dash costs a life.
 */
export function resolveCollisions(state, scoring) {
  let events = EVENT_NONE;
  const p = state.player;

  // Player bullets against enemies.
  for (let bi = state.bullets.length - 1; bi >= 0; bi -= 1) {
    const bullet = state.bullets[bi];
    for (let ei = state.enemies.length - 1; ei >= 0; ei -= 1) {
      const enemy = state.enemies[ei];
      if (distance(bullet.x, bullet.y, enemy.x, enemy.y) < bullet.radius + enemy.radius) {
        state.bullets.splice(bi, 1);
        enemy.hp -= 1;
        state.particles.push(...makeParticle(state.rng, bullet.x, bullet.y, '#ffe45e', 4, 160, 0.3));
        if (enemy.hp <= 0) killEnemy(state, scoring, enemy, ei, false);
        break;
      }
    }
  }

  // Dashing through an enemy shatters it.
  if (p.alive && p.dashTimer > 0) {
    for (let ei = state.enemies.length - 1; ei >= 0; ei -= 1) {
      const enemy = state.enemies[ei];
      if (distance(p.x, p.y, enemy.x, enemy.y) < p.radius + enemy.radius + 6) {
        killEnemy(state, scoring, enemy, ei, true);
      }
    }
  }

  // Embers the player touches.
  if (p.alive) {
    for (let i = state.embers.length - 1; i >= 0; i -= 1) {
      const ember = state.embers[i];
      if (distance(p.x, p.y, ember.x, ember.y) < p.radius + ember.radius + 6) {
        state.embers.splice(i, 1);
        const nearThreat = state.enemies.some((e) => distance(p.x, p.y, e.x, e.y) < EMBER.dangerRadius);
        scoring.collectEmber(state, nearThreat, ember.x, ember.y);
      }
    }
  }

  // Enemy touches and orbs: the one way to die, unless invulnerable or dashing.
  if (p.alive && p.invulnTimer <= 0) {
    let killer = null;
    for (const enemy of state.enemies) {
      if (distance(p.x, p.y, enemy.x, enemy.y) < p.radius + enemy.radius - 4) {
        killer = enemy.kind;
        break;
      }
    }
    if (!killer) {
      for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
        const orb = state.enemyBullets[i];
        if (distance(p.x, p.y, orb.x, orb.y) < p.radius + orb.radius - 2) {
          state.enemyBullets.splice(i, 1);
          killer = 'orb';
          break;
        }
      }
    }
    if (killer) {
      events |= EVENT_PLAYER_HIT;
      state.events.deathCause = killer;
      hurtPlayer(state);
      if (state.lives <= 0) events |= EVENT_GAME_OVER;
    }
  }
  return events;
}

/** Pay for a kill, burst it into sparks, drop its embers, split a splitter. */
export function killEnemy(state, scoring, enemy, index, byDash) {
  state.enemies.splice(index, 1);
  const spec = ENEMY_KINDS[enemy.kind];
  state.particles.push(...makeParticle(state.rng, enemy.x, enemy.y, spec.color, enemy.kind === 'splitter' ? 22 : 14, 260, 0.7));
  scoring.addKill(state, enemy.kind, enemy.x, enemy.y, byDash);
  const emberCount = enemy.kind === 'splitter' ? 3 : enemy.kind === 'spitter' ? 2 : 1;
  for (let i = 0; i < emberCount; i += 1) state.embers.push(dropEmber(state.rng, enemy.x, enemy.y));
  if (enemy.kind === 'splitter') {
    for (let i = 0; i < 2; i += 1) {
      const mini = spawnEnemy(state.rng, 'mini', state.wave, 'top');
      mini.x = enemy.x + (i === 0 ? -24 : 24);
      mini.y = enemy.y;
      state.enemies.push(mini);
    }
  }
  state.events.kill = true;
}

/** Lose a life with a shake and a burst; the last one ends the run. */
export function hurtPlayer(state) {
  const p = state.player;
  state.lives -= 1;
  state.shake = 14;
  state.particles.push(...makeParticle(state.rng, p.x, p.y, COLORS.player, 30, 380, 0.9));
  state.particles.push(...makeParticle(state.rng, p.x, p.y, '#ffffff', 12, 200, 0.5));
  state.events.hurt = true;
  if (state.lives <= 0) {
    p.alive = false;
    state.events.gameOver = true;
  } else {
    p.x = FIELD.width / 2;
    p.y = FIELD.height - 130;
    p.vx = 0;
    p.vy = 0;
    p.invulnTimer = PLAYER.respawnInvuln;
    state.enemyBullets.length = 0;
  }
}

/** The nova: a shockwave that shatters every shard in range, at half pay and no embers. */
export function fireNova(state, scoring) {
  const p = state.player;
  if (!p.alive || state.nova <= 0) return false;
  state.nova -= 1;
  state.shake = 10;
  state.events.nova = true;
  for (let ei = state.enemies.length - 1; ei >= 0; ei -= 1) {
    const enemy = state.enemies[ei];
    if (distance(p.x, p.y, enemy.x, enemy.y) < PLAYER.novaRadius + enemy.radius) {
      state.enemies.splice(ei, 1);
      const spec = ENEMY_KINDS[enemy.kind];
      state.particles.push(...makeParticle(state.rng, enemy.x, enemy.y, spec.color, 10, 220, 0.6));
      scoring.addKill(state, enemy.kind, enemy.x, enemy.y, false, true);
    }
  }
  return true;
}

export { KILL_POINTS };
