// Everything the eye sees: the starfield, the ships and shards, the embers,
// the sparks, and the HUD — score big at the top, ships counted in a corner,
// the wave number, and the game-over screen with the final score. All drawing
// is canvas vector art; there are no image files to load.

import { COLORS, COMBO, FIELD, HUD_TOP, PLAYER } from './config.js';
import { makeRng } from './random.js';
import { multiplierOf } from './scoring.js';

const STAR_COUNT = 110;
const stars = [];
{
  const rng = makeRng(20261201);
  for (let i = 0; i < STAR_COUNT; i += 1) {
    stars.push({ x: rng() * FIELD.width, y: rng() * FIELD.height, size: 0.6 + rng() * 1.8, twinkle: rng() * Math.PI * 2 });
  }
}

let backgroundGradient = null;
let vignetteGradient = null;

function getGradients(ctx) {
  if (!backgroundGradient) {
    backgroundGradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    backgroundGradient.addColorStop(0, COLORS.backgroundTop);
    backgroundGradient.addColorStop(1, COLORS.backgroundBottom);
    vignetteGradient = ctx.createRadialGradient(640, 360, 300, 640, 360, 780);
    vignetteGradient.addColorStop(0, 'rgba(0,0,0,0)');
    vignetteGradient.addColorStop(1, 'rgba(2,4,14,0.5)');
  }
  return { backgroundGradient, vignetteGradient };
}

function drawShape(ctx, shape, x, y, radius, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  if (shape === 'diamond') {
    ctx.moveTo(0, -radius);
    ctx.lineTo(radius * 0.85, 0);
    ctx.lineTo(0, radius);
    ctx.lineTo(-radius * 0.85, 0);
  } else if (shape === 'arrow' || shape === 'tri') {
    ctx.moveTo(radius * 1.15, 0);
    ctx.lineTo(-radius * 0.8, radius * 0.85);
    ctx.lineTo(-radius * 0.35, 0);
    ctx.lineTo(-radius * 0.8, -radius * 0.85);
  } else if (shape === 'hex') {
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
      else ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    }
  } else {
    // square
    ctx.rect(-radius * 0.85, -radius * 0.85, radius * 1.7, radius * 1.7);
  }
  ctx.closePath();
  ctx.restore();
}

function fillShape(ctx, shape, x, y, radius, angle, color, coreColor) {
  drawShape(ctx, shape, x, y, radius, angle);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, Math.max(2, radius * 0.28), 0, Math.PI * 2);
  ctx.fillStyle = coreColor;
  ctx.fill();
}

function drawBackground(ctx, time) {
  const { backgroundGradient, vignetteGradient } = getGradients(ctx);
  ctx.fillStyle = backgroundGradient;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 80; x < FIELD.width; x += 80) {
    ctx.moveTo(x, HUD_TOP);
    ctx.lineTo(x, FIELD.height);
  }
  for (let y = HUD_TOP + 60; y < FIELD.height; y += 80) {
    ctx.moveTo(0, y);
    ctx.lineTo(FIELD.width, y);
  }
  ctx.stroke();
  for (const star of stars) {
    const alpha = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(time * 1.7 + star.twinkle));
    ctx.fillStyle = `rgba(220, 230, 255, ${alpha.toFixed(3)})`;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.fillStyle = vignetteGradient;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function drawPlayer(ctx, player, time) {
  if (!player.alive) return;
  if (player.invulnTimer > 0 && Math.floor(time * 14) % 2 === 0) return; // blink while invulnerable
  const ctx2 = ctx;
  ctx2.save();
  ctx2.translate(player.x, player.y);
  ctx2.rotate(player.angle);
  // Engine flame while thrusting.
  if (player.thrust > 0.15) {
    const flame = 14 + Math.sin(time * 40) * 5 + player.thrust * 10;
    ctx2.beginPath();
    ctx2.moveTo(-14, 7);
    ctx2.lineTo(-14 - flame, 0);
    ctx2.lineTo(-14, -7);
    ctx2.closePath();
    ctx2.fillStyle = '#ff9a3d';
    ctx2.fill();
  }
  ctx2.beginPath();
  ctx2.moveTo(22, 0);
  ctx2.lineTo(-14, 13);
  ctx2.lineTo(-7, 0);
  ctx2.lineTo(-14, -13);
  ctx2.closePath();
  ctx2.fillStyle = COLORS.player;
  ctx2.fill();
  ctx2.lineWidth = 2;
  ctx2.strokeStyle = '#0b3d4d';
  ctx2.stroke();
  ctx2.beginPath();
  ctx2.arc(2, 0, 5, 0, Math.PI * 2);
  ctx2.fillStyle = COLORS.playerCore;
  ctx2.fill();
  // Dash ring while dashing.
  if (player.dashTimer > 0) {
    ctx2.beginPath();
    ctx2.arc(0, 0, 30, 0, Math.PI * 2);
    ctx2.strokeStyle = 'rgba(55, 230, 255, 0.7)';
    ctx2.lineWidth = 3;
    ctx2.stroke();
  }
  ctx2.restore();
}

function drawEnemies(ctx, enemies, time) {
  for (const enemy of enemies) {
    const specColor = enemyColor(enemy.kind);
    const shape = enemyShape(enemy.kind);
    fillShape(ctx, shape, enemy.x, enemy.y, enemy.radius, enemy.angle, specColor, '#ffffff');
    if (enemy.maxHp > 1) {
      // Health pips above tough shards, so a two-hit kill is never a surprise.
      for (let i = 0; i < enemy.maxHp; i += 1) {
        ctx.beginPath();
        ctx.arc(enemy.x - (enemy.maxHp - 1) * 6 + i * 12, enemy.y - enemy.radius - 10, 3, 0, Math.PI * 2);
        ctx.fillStyle = i < enemy.hp ? '#ffffff' : 'rgba(255,255,255,0.25)';
        ctx.fill();
      }
    }
    if (enemy.kind === 'spitter') {
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, enemy.radius + 4 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(46, 230, 168, 0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function enemyColor(kind) {
  if (kind === 'drifter') return '#ff4fd8';
  if (kind === 'chaser') return '#ff9a3d';
  if (kind === 'spinner') return '#ff3b4e';
  if (kind === 'splitter') return '#b46bff';
  if (kind === 'spitter') return '#2ee6a8';
  return '#d08bff';
}

function enemyShape(kind) {
  if (kind === 'drifter' || kind === 'mini') return 'diamond';
  if (kind === 'chaser') return 'arrow';
  if (kind === 'spinner') return 'hex';
  if (kind === 'splitter') return 'square';
  return 'tri';
}

function drawBullets(ctx, bullets) {
  ctx.lineCap = 'round';
  for (const bullet of bullets) {
    const len = 16;
    const nx = bullet.vx / 760;
    const ny = bullet.vy / 760;
    ctx.beginPath();
    ctx.moveTo(bullet.x - nx * len, bullet.y - ny * len);
    ctx.lineTo(bullet.x, bullet.y);
    ctx.strokeStyle = COLORS.bullet;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#fffbe0';
    ctx.fill();
  }
}

function drawEnemyBullets(ctx, orbs, time) {
  for (const orb of orbs) {
    const pulse = 6 + Math.sin(time * 8) * 1.5;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius + pulse * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 93, 115, 0.35)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.enemyBullet;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd7dc';
    ctx.fill();
  }
}

function drawEmbers(ctx, embers, time) {
  for (const ember of embers) {
    const blink = ember.life < 1.5 ? (Math.floor(time * 8) % 2 === 0 ? 0.35 : 1) : 1;
    const radius = ember.radius + Math.sin(ember.bob) * 1.5;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.beginPath();
    ctx.arc(ember.x, ember.y, radius + 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 201, 61, 0.22)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ember.x, ember.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.ember;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ember.x, ember.y, radius * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.emberCore;
    ctx.fill();
    ctx.restore();
  }
}

function drawEffects(ctx, state) {
  for (const part of state.particles) {
    ctx.globalAlpha = Math.max(0, part.life / part.maxLife);
    ctx.beginPath();
    ctx.arc(part.x, part.y, part.radius, 0, Math.PI * 2);
    ctx.fillStyle = part.color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
  for (const popup of state.popups) {
    ctx.globalAlpha = Math.max(0, popup.life / popup.maxLife);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, popup.x, Math.max(popup.y, 102));
  }
  ctx.globalAlpha = 1;
}

/** The HUD: score big at the top centre, ships top-left, wave top-right. */
function drawHud(ctx, state) {
  const scoring = state.scoring;
  ctx.fillStyle = COLORS.hudBar;
  ctx.fillRect(0, 0, FIELD.width, HUD_TOP);
  ctx.fillStyle = 'rgba(120, 150, 255, 0.25)';
  ctx.fillRect(0, HUD_TOP, FIELD.width, 2);

  // Ships (lives) top-left.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SHIPS', 24, 24);
  for (let i = 0; i < PLAYER.startLives; i += 1) {
    const x = 34 + i * 30;
    const y = 48;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-9, 8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-9, -8);
    ctx.closePath();
    ctx.fillStyle = i < state.lives ? COLORS.player : 'rgba(154, 167, 214, 0.25)';
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`x ${Math.max(0, state.lives)}`, 24 + PLAYER.startLives * 30 + 8, 53);

  // Score, big, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SCORE', 640, 22);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 46px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(scoring.score).padStart(6, '0'), 640, 64);
  if (state.lives === 1) {
    ctx.fillStyle = '#ff5d73';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('LAST SHIP', 640, 82 - 4);
  }

  // Wave number top-right, best score beneath it.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WAVE', 1256, 24);
  ctx.fillStyle = COLORS.banner;
  ctx.font = 'bold 40px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(state.wave).padStart(2, '0'), 1256, 62);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`BEST ${scoring.best}`, 1256, 80 - 4);

  // Bottom-left: combo meter.
  const mult = multiplierOf(scoring);
  ctx.textAlign = 'left';
  ctx.fillStyle = mult > 1 ? '#ffd94d' : COLORS.textDim;
  ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(mult > 1 ? `COMBO x${mult}  (${scoring.combo})` : 'COMBO x1', 24, FIELD.height - 44);
  ctx.fillStyle = 'rgba(154, 167, 214, 0.3)';
  ctx.fillRect(24, FIELD.height - 34, 180, 8);
  if (scoring.combo > 0) {
    ctx.fillStyle = mult > 1 ? '#ffd94d' : COLORS.player;
    ctx.fillRect(24, FIELD.height - 34, 180 * Math.max(0, scoring.comboTimer / COMBO.windowSeconds), 8);
  }

  // Bottom-centre: shards remaining in this wave.
  const remaining = state.enemies.length + state.spawnQueue.length;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`SHARDS LEFT ${remaining}`, 640, FIELD.height - 18);

  // Bottom-right: dash cooldown and nova charges.
  ctx.textAlign = 'right';
  const dashReady = state.player.dashCooldown <= 0;
  ctx.fillStyle = dashReady ? COLORS.player : COLORS.textDim;
  ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(dashReady ? 'DASH [SPACE] READY' : 'DASH [SPACE] RECHARGING', 1256, FIELD.height - 44);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  const novaLabel = `NOVA [CLICK] x ${state.nova}`;
  const novaWidth = ctx.measureText(novaLabel).width;
  ctx.fillText(novaLabel, 1256, FIELD.height - 22);
  for (let i = 0; i < PLAYER.maxNova; i += 1) {
    ctx.beginPath();
    ctx.arc(1256 - novaWidth - 16 - (PLAYER.maxNova - 1 - i) * 18, FIELD.height - 26, 5, 0, Math.PI * 2);
    ctx.fillStyle = i < state.nova ? '#ff9a3d' : 'rgba(154, 167, 214, 0.25)';
    ctx.fill();
  }
}

function drawBanner(ctx, state) {
  if (state.bannerTimer <= 0) return;
  const alpha = Math.min(1, state.bannerTimer / 0.8);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.banner;
  ctx.font = 'bold 64px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(state.bannerText, 640, 300);
  if (state.bannerSub) {
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(state.bannerSub, 640, 336);
  }
  ctx.restore();
}

function drawDeathNote(ctx, state) {
  if (state.deathNoteTimer <= 0 || !state.deathNote) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.deathNoteTimer);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d73';
  ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(state.deathNote, 640, 150);
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4, 7, 20, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 96px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('EMBERSTORM', 640, 240);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('BLAST THE SHARD SWARM  ·  GRAB THE EMBERS  ·  DANGER PAYS DOUBLE', 640, 288);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '19px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WASD / ARROWS — fly     SPACE — dash through shards     CLICK — nova blast', 640, 350);
  ctx.fillText('Auto-fire is on. Embers grabbed close to a live shard pay double.', 640, 382);
  ctx.fillText('Survive the waves. Three ships. No mercy.', 640, 414);
  if (state.scoring.best > 0) {
    ctx.fillStyle = COLORS.banner;
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`BEST SCORE  ${state.scoring.best}`, 640, 470);
  }
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER OR CLICK TO START', 640, 540);
  ctx.globalAlpha = 1;
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(8, 4, 10, 0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff3b4e';
  ctx.font = 'bold 88px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('GAME OVER', 640, 220);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', 640, 290);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 72px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(state.scoring.score), 640, 366);
  ctx.fillStyle = COLORS.text;
  ctx.font = '21px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    `WAVE REACHED ${state.wave}    ·    KILLS ${state.scoring.kills}    ·    EMBERS ${state.scoring.embersCollected}    ·    DANGER GRABS ${state.scoring.dangerGrabs}`,
    640, 420,
  );
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '19px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(state.deathNote ?? '', 640, 458);
  if (state.scoring.score >= state.scoring.best && state.scoring.score > 0) {
    ctx.fillStyle = COLORS.banner;
    ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('NEW BEST SCORE!', 640, 500);
  } else {
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '19px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`BEST ${state.scoring.best}`, 640, 500);
  }
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS ENTER — INSTANT RESTART', 640, 566);
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4, 7, 20, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 48px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PAUSED', 640, 350);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press P to resume', 640, 392);
}

/** Draw the whole frame for the given screen. */
export function render(ctx, state, screen) {
  ctx.save();
  if (state.shake > 0.5) {
    const ox = Math.sin(state.time * 71) * state.shake * 0.6;
    const oy = Math.cos(state.time * 89) * state.shake * 0.6;
    ctx.translate(ox, oy);
  }
  drawBackground(ctx, state.time);
  drawEmbers(ctx, state.embers, state.time);
  drawEnemies(ctx, state.enemies, state.time);
  drawBullets(ctx, state.bullets);
  drawEnemyBullets(ctx, state.enemyBullets, state.time);
  drawPlayer(ctx, state.player, state.time);
  drawEffects(ctx, state);
  ctx.restore();
  drawHud(ctx, state);
  drawBanner(ctx, state);
  if (screen === 'playing') drawDeathNote(ctx, state);
  if (screen === 'title') drawTitle(ctx, state);
  else if (screen === 'over') drawGameOver(ctx, state);
  else if (screen === 'paused') drawPaused(ctx);
}
