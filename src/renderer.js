import {
  GRID_COLS,
  GRID_ROWS,
  TILE_SIZE,
  WORLD_W,
  WORLD_H,
  CORE_RECT,
  CORE_CENTER,
  BREACH_GATES,
  TILE,
  STRUCTURES,
  ABILITIES,
} from './config.js';
import { traceGatePath } from './pathfinding.js';
import { renderRtsUnits } from './rts.js';
import { applyIsometricCamera } from './isometric.js';
import { renderKenneyParticles } from './kenney-vfx.js';
import { renderMintBattlefieldAssets } from './mint-assets.js';

// Polyfill roundRect for iPadOS Safari < 16.0 and older WebViews
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r = 0) {
    const rr = Math.min(Array.isArray(r) ? r[0] : r, Math.abs(w) / 2, Math.abs(h) / 2);
    this.moveTo(x + rr, y);
    this.lineTo(x + w - rr, y);
    this.quadraticCurveTo(x + w, y, x + w, y + rr);
    this.lineTo(x + w, y + h - rr);
    this.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    this.lineTo(x + rr, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - rr);
    this.lineTo(x, y + rr);
    this.quadraticCurveTo(x, y, x + rr, y);
    this.closePath();
    return this;
  };
}

export function renderGame(ctx, game, width, height) {
  ctx.save();
  // Warm slate outer backdrop beyond map cliffs
  ctx.fillStyle = '#201c19';
  ctx.fillRect(0, 0, width, height);

  // Isometric camera: world coordinates remain unchanged for pathfinding and combat.
  applyIsometricCamera(ctx, game, width, height);

  // 1. Baked textured desert canyon terrain, projected into a tactical diamond.
  ctx.drawImage(game.terrainCanvas, 0, 0);
  renderMintBattlefieldAssets(ctx, game);

  // Subtle tile bevels and tactical lane accents make the angled grid readable.
  renderIsometricGrid(ctx, game);

  // 2. Persistent blast craters & scorch decals
  ctx.drawImage(game.decalCanvas, 0, 0);

  // 3. Breach gate status beacons & animated route preview chevrons
  renderBreachGates(ctx, game);
  renderRouteGuides(ctx, game);

  // 4. Overdrive Relay synergy links (drawn beneath turrets)
  renderRelayLinks(ctx, game);

  // 5. Selected structure range / Hover placement preview
  renderRangesAndPreview(ctx, game);

  // 6. Command Citadel (3x3 center base)
  renderCommandCore(ctx, game);

  // 7. Placed Structures & Turrets (shadows first, then bodies for clean 2.5D overlap)
  for (const s of game.structureList) {
    renderStructureShadow(ctx, s);
  }
  for (const s of game.structureList) {
    renderStructureBody(ctx, s, game.time, game.overchargeTimer > 0);
  }

  // 7.5. Player-controlled RTS squads
  renderRtsUnits(ctx, game);

  // 8. Ground enemies (sorted slightly by y for natural depth)
  const groundEnemies = [];
  const airEnemies = [];
  for (const e of game.enemies) {
    if (e.flying) airEnemies.push(e);
    else groundEnemies.push(e);
  }
  groundEnemies.sort((a, b) => a.y - b.y);
  for (const e of groundEnemies) renderEnemy(ctx, e, game.time);

  // 9. Projectiles (bullets & mortar shadows/reticles)
  renderProjectiles(ctx, game);

  // 10. Air enemies float above turrets & ground units
  for (const e of airEnemies) renderEnemy(ctx, e, game.time);

  // 11. Beams, Tesla Lightning Arcs & Expanding Shockwave Rings
  renderVfx(ctx, game);

  // 11.5. PixelFX impact, explosion, frost and electric effects
  game.renderPixelEffects(ctx);
  renderKenneyParticles(ctx, game);

  // 12. Sweeping Airstrike Fighter Jets
  renderAirstrikes(ctx, game);

  // 13. Ambient canyon dust drifting across the map
  renderAmbientDust(ctx, game);

  // 14. Floating damage/reward numbers
  renderFloatTexts(ctx, game);

  // 15. Ability targeting reticle in world space
  if (game.selectedAbility) {
    renderAbilityCursor(ctx, game);
  }

  ctx.restore();

  // 16. Subtle dynamic time-of-day atmospheric tint (escalates gently with wave!)
  renderAtmosphere(ctx, game, width, height);
}

function renderIsometricGrid(ctx, game) {
  const tiles = game.mapData.tiles;
  ctx.save();
  ctx.lineWidth = 1;
  ctx.lineJoin = 'round';
  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      const tile = tiles[y * GRID_COLS + x];
      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;
      ctx.beginPath();
      ctx.moveTo(px + TILE_SIZE / 2, py + 1);
      ctx.lineTo(px + TILE_SIZE - 1, py + TILE_SIZE / 2);
      ctx.lineTo(px + TILE_SIZE / 2, py + TILE_SIZE - 1);
      ctx.lineTo(px + 1, py + TILE_SIZE / 2);
      ctx.closePath();
      if (tile === TILE.ROAD) {
        ctx.fillStyle = 'rgba(225, 174, 112, 0.035)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 220, 168, 0.105)';
      } else if (tile === TILE.CONCRETE || tile === TILE.CORE) {
        ctx.strokeStyle = 'rgba(205, 224, 230, 0.15)';
      } else if (tile === TILE.ROCK) {
        ctx.strokeStyle = 'rgba(255, 218, 165, 0.19)';
      } else {
        ctx.strokeStyle = 'rgba(255, 238, 210, 0.055)';
      }
      ctx.stroke();
    }
  }

  // Moving tactical sweep glides over the arena without adding expensive blur layers.
  const sweepX = ((game.time * 34) % (WORLD_W + 420)) - 210;
  ctx.strokeStyle = 'rgba(91, 204, 222, 0.085)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sweepX, 0);
  ctx.lineTo(sweepX - 180, WORLD_H);
  ctx.stroke();
  ctx.restore();
}

function renderBreachGates(ctx, game) {
  const pulse = 0.55 + Math.sin(game.time * 4.5) * 0.45;
  for (const gate of BREACH_GATES) {
    const unlocked = gate.unlockWave <= Math.max(1, game.wave);
    const soon = !unlocked && gate.unlockWave === game.wave + 1;

    const minX = Math.min(...gate.tiles.map((t) => t.x)) * TILE_SIZE;
    const minY = Math.min(...gate.tiles.map((t) => t.y)) * TILE_SIZE;
    const w = (Math.max(...gate.tiles.map((t) => t.x)) - Math.min(...gate.tiles.map((t) => t.x)) + 1) * TILE_SIZE;
    const h = (Math.max(...gate.tiles.map((t) => t.y)) - Math.min(...gate.tiles.map((t) => t.y)) + 1) * TILE_SIZE;
    const cx = minX + w / 2;
    const cy = minY + h / 2;

    ctx.save();
    if (unlocked) {
      ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + pulse * 0.22})`;
      ctx.fillRect(minX, minY, w, h);
      // Directional chevron arrow pointing inward
      const ang = Math.atan2(gate.dir.y, gate.dir.x);
      ctx.translate(cx + gate.dir.x * 34, cy + gate.dir.y * 34);
      ctx.rotate(ang);
      ctx.strokeStyle = `rgba(255, 118, 87, ${0.55 + pulse * 0.4})`;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-7, -10);
      ctx.lineTo(5, 0);
      ctx.lineTo(-7, 10);
      ctx.stroke();
    } else if (soon) {
      ctx.fillStyle = `rgba(245, 158, 11, ${0.15 + pulse * 0.2})`;
      ctx.fillRect(minX, minY, w, h);
      ctx.fillStyle = '#fde047';
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`NEXT W${gate.unlockWave}`, cx + gate.dir.x * 48, cy + gate.dir.y * 38 + 4);
    } else {
      ctx.fillStyle = 'rgba(30, 30, 32, 0.52)';
      ctx.fillRect(minX, minY, w, h);
      ctx.fillStyle = 'rgba(241, 236, 225, 0.5)';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`W${gate.unlockWave}`, cx + gate.dir.x * 32, cy + gate.dir.y * 32 + 4);
    }
    ctx.restore();
  }
}

function renderRouteGuides(ctx, game) {
  const showPreview = game.hoverValidation && game.hoverValidation.valid && game.hoverValidation.previewField;
  const activeWave = Math.max(1, game.wave);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const gate of BREACH_GATES) {
    if (gate.unlockWave > activeWave && !showPreview) continue;
    if (gate.unlockWave > activeWave + 1) continue;

    const pts = showPreview
      ? traceGatePath(game.hoverValidation.previewField, gate)
      : game.gatePaths[gate.id];
    if (!pts || pts.length < 2) continue;

    const isLockedSoon = gate.unlockWave > activeWave;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      const px = (p.x + 0.5) * TILE_SIZE;
      const py = (p.y + 0.5) * TILE_SIZE;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });

    if (showPreview) {
      ctx.strokeStyle = isLockedSoon ? 'rgba(250, 204, 21, 0.35)' : 'rgba(255, 225, 130, 0.52)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 10]);
      ctx.lineDashOffset = -game.time * 42;
      ctx.stroke();
    } else if (!game.waveActive) {
      ctx.strokeStyle = isLockedSoon ? 'rgba(250, 204, 21, 0.28)' : 'rgba(239, 98, 72, 0.42)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 13]);
      ctx.lineDashOffset = -game.time * 36;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function renderRelayLinks(ctx, game) {
  ctx.save();
  for (const s of game.structureList) {
    if (!s.linkedRelays || s.linkedRelays.length === 0) continue;
    for (const relay of s.linkedRelays) {
      const highlight = game.selectedStructure === s || game.selectedStructure === relay;
      ctx.strokeStyle = highlight ? 'rgba(74, 222, 128, 0.72)' : 'rgba(74, 222, 128, 0.22)';
      ctx.lineWidth = highlight ? 2.2 : 1.3;
      ctx.setLineDash([5, 6]);
      ctx.lineDashOffset = -game.time * 22;
      ctx.beginPath();
      ctx.moveTo(relay.x, relay.y);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function renderRangesAndPreview(ctx, game) {
  // 1. Selected placed structure range ring & highlight frame
  if (game.selectedStructure) {
    const s = game.selectedStructure;
    const spec = STRUCTURES[s.type];
    const lvl = spec.levels[s.level];
    if (lvl.range) {
      const effRange = lvl.range * s.rangeMult;
      ctx.save();
      ctx.fillStyle = s.type === 'relay' ? 'rgba(74, 222, 128, 0.08)' : 'rgba(240, 165, 0, 0.08)';
      ctx.strokeStyle = s.type === 'relay' ? 'rgba(74, 222, 128, 0.65)' : 'rgba(240, 165, 0, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.arc(s.x, s.y, effRange, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (spec.minRange) {
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
        ctx.fillStyle = 'rgba(248, 113, 113, 0.08)';
        ctx.beginPath();
        ctx.arc(s.x, s.y, spec.minRange, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Crisp corner bracket selection box
    const px = s.tx * TILE_SIZE;
    const py = s.ty * TILE_SIZE;
    ctx.save();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    drawCornerBrackets(ctx, px - 2, py - 2, TILE_SIZE + 4, TILE_SIZE + 4, 11);
    ctx.restore();
  }

  // 2. Placement ghost & range preview when hovering with a build tool
  if (game.selectedBuild && game.hoverTile.x >= 0 && game.hoverTile.y >= 0) {
    const tx = game.hoverTile.x;
    const ty = game.hoverTile.y;
    const px = tx * TILE_SIZE;
    const py = ty * TILE_SIZE;
    const cx = px + TILE_SIZE / 2;
    const cy = py + TILE_SIZE / 2;
    const spec = STRUCTURES[game.selectedBuild];
    const valid = game.hoverValidation ? game.hoverValidation.valid : false;

    ctx.save();
    // Draw subtle range circle on hover
    const lvl0 = spec.levels[0];
    if (lvl0.range) {
      ctx.fillStyle = valid ? 'rgba(74, 222, 128, 0.08)' : 'rgba(248, 113, 113, 0.09)';
      ctx.strokeStyle = valid ? 'rgba(74, 222, 128, 0.65)' : 'rgba(248, 113, 113, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, lvl0.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (spec.minRange) {
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.5)';
        ctx.beginPath();
        ctx.arc(cx, cy, spec.minRange, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Tile footprint fill
    ctx.fillStyle = valid ? 'rgba(74, 222, 128, 0.28)' : 'rgba(248, 113, 113, 0.34)';
    ctx.strokeStyle = valid ? '#4ade80' : '#f87171';
    ctx.lineWidth = 2;
    ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
    ctx.strokeRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);

    // Translucent turret silhouette
    ctx.globalAlpha = 0.78;
    renderStructureBody(
      ctx,
      { type: game.selectedBuild, x: cx, y: cy, level: 0, angle: -Math.PI / 4, recoil: 0, pulse: 0, buildPop: 0 },
      game.time,
      false
    );
    ctx.globalAlpha = 1;

    if (!valid && game.hoverValidation && game.hoverValidation.reason) {
      ctx.font = '700 12px "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#18181b';
      ctx.fillText(game.hoverValidation.reason, cx + 1, py - 6);
      ctx.fillStyle = '#fca5a5';
      ctx.fillText(game.hoverValidation.reason, cx, py - 7);
    }
    ctx.restore();
  }
}

function renderCommandCore(ctx, game) {
  const cx = CORE_CENTER.x;
  const cy = CORE_CENTER.y;
  const hpRatio = game.coreHp / game.coreMaxHp;
  const lowHp = hpRatio < 0.35;
  const pulse = 0.5 + Math.sin(game.time * (lowHp ? 9 : 3.2)) * 0.5;

  ctx.save();
  ctx.translate(cx, cy);

  // Heavy directional shadow
  ctx.fillStyle = 'rgba(24, 18, 14, 0.42)';
  ctx.beginPath();
  ctx.roundRect(-60, -56, 132, 132, 16);
  ctx.fill();

  // Outer armored steel plinth
  ctx.fillStyle = '#262e34';
  ctx.strokeStyle = '#13171a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-66, -66, 132, 132, 14);
  ctx.fill();
  ctx.stroke();

  // Sloped olive-steel plating
  ctx.fillStyle = '#3b4852';
  ctx.beginPath();
  ctx.roundRect(-56, -56, 112, 112, 12);
  ctx.fill();

  // Corner hazard amber bumpers
  const corners = [[-58, -58], [40, -58], [-58, 40], [40, 40]];
  ctx.fillStyle = '#d99518';
  for (const [bx, by] of corners) {
    ctx.fillRect(bx, by, 18, 18);
  }
  ctx.fillStyle = '#2c353d';
  ctx.beginPath();
  ctx.roundRect(-48, -48, 96, 96, 10);
  ctx.fill();

  // Diegetic Citadel HP arc around reactor
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = hpRatio > 0.5 ? '#38bdf8' : hpRatio > 0.28 ? '#facc15' : '#ef4444';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpRatio);
  ctx.stroke();

  // Central reactor core glow
  const coreColor = lowHp || game.coreHitFlash > 0.2 ? '#ef4444' : game.overchargeTimer > 0 ? '#4ade80' : '#38bdf8';
  const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 32 + pulse * 6);
  grad.addColorStop(0, '#f0f9ff');
  grad.addColorStop(0.45, coreColor);
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  // Octagonal reactor cap
  ctx.fillStyle = '#1f2933';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating radar sweep dish on top
  const sweepAng = game.time * 1.15;
  ctx.save();
  ctx.rotate(sweepAng);
  const coneGrad = ctx.createLinearGradient(0, 0, 105, 0);
  coneGrad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
  coneGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 105, -0.22, 0.22);
  ctx.closePath();
  ctx.fill();

  // Dish bar
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-3, -15, 6, 30);
  ctx.fillStyle = coreColor;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Hit flash overlay
  if (game.coreHitFlash > 0.05) {
    ctx.fillStyle = `rgba(239, 68, 68, ${game.coreHitFlash * 0.45})`;
    ctx.beginPath();
    ctx.roundRect(-66, -66, 132, 132, 14);
    ctx.fill();
  }

  ctx.restore();
}

function renderStructureShadow(ctx, s) {
  ctx.save();
  ctx.fillStyle = 'rgba(26, 20, 16, 0.34)';
  ctx.beginPath();
  ctx.roundRect(s.x - 16, s.y - 14, 38, 38, s.type === 'wall' ? 5 : 9);
  ctx.fill();
  ctx.restore();
}

export function renderStructureBody(ctx, s, time = 0, overcharged = false) {
  const lvl = s.level || 0;
  const popScale = s.buildPop > 0 ? 1 + Math.sin(s.buildPop * Math.PI) * 0.16 : 1;

  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(popScale, popScale);

  // Subtle green surge aura during Repair Surge
  if (overcharged && s.type !== 'wall') {
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + Math.sin(time * 12) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (s.type === 'wall') {
    // Reinforced Bastion barricade
    ctx.fillStyle = '#333b42';
    ctx.strokeStyle = '#181c20';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-21, -21, 42, 42, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = lvl === 0 ? '#69757d' : lvl === 1 ? '#7d8a94' : '#94a3b0';
    ctx.fillRect(-17, -17, 34, 34);

    // X-bracing cross plates
    ctx.strokeStyle = '#3f4952';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.lineTo(14, 14);
    ctx.moveTo(14, -14);
    ctx.lineTo(-14, 14);
    ctx.stroke();

    // Top armor cap & amber edge
    ctx.fillStyle = '#47525c';
    ctx.fillRect(-10, -10, 20, 20);
    if (lvl >= 1) {
      ctx.strokeStyle = lvl >= 2 ? '#ffd166' : '#d99518';
      ctx.lineWidth = 2;
      ctx.strokeRect(-15, -15, 30, 30);
    }
    if (lvl >= 2) {
      ctx.fillStyle = '#f0a500';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Shared concrete/steel turret mounting pad
    ctx.fillStyle = '#323a40';
    ctx.strokeStyle = '#181d21';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-20, -20, 40, 40, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4f5a63';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#252c31';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (s.type === 'autocannon') {
      ctx.save();
      ctx.rotate(s.angle);
      const kick = (s.recoil || 0) * 5;
      // Twin / Quad barrels
      ctx.fillStyle = '#242b30';
      if (lvl >= 2) {
        for (const oy of [-9, -3.5, 3.5, 9]) {
          ctx.fillRect(3 - kick, oy - 1.6, 20, 3.2);
        }
      } else {
        ctx.fillRect(2 - kick, -7.5, 19 + lvl * 2, 4.2);
        ctx.fillRect(2 - kick, 3.3, 19 + lvl * 2, 4.2);
      }
      // Turret housing
      ctx.fillStyle = '#46545e';
      ctx.strokeStyle = '#1a2024';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12, -11, 22, 22, 5);
      ctx.fill();
      ctx.stroke();
      // Hazard stripe trim
      ctx.fillStyle = lvl >= 2 ? '#ffd166' : '#f0a500';
      ctx.fillRect(-9, -8, 5, 16);
      ctx.restore();
    } else if (s.type === 'cryo') {
      const spin = time * (1.2 + lvl * 0.45);
      const pulseR = 1 + (s.pulse || 0) * 0.25;
      ctx.save();
      ctx.rotate(spin);
      ctx.fillStyle = '#2b4754';
      for (let i = 0; i < 3 + lvl; i++) {
        ctx.rotate((Math.PI * 2) / (3 + lvl));
        ctx.fillRect(-3, -18, 6, 9);
      }
      ctx.restore();

      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 14 * pulseR);
      g.addColorStop(0, '#ecfeff');
      g.addColorStop(0.6, '#22d3ee');
      g.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 14 * pulseR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#a5f3fc';
      ctx.strokeStyle = '#0e7490';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(9, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (s.type === 'mortar') {
      ctx.save();
      ctx.rotate(s.angle);
      const kick = (s.recoil || 0) * 6;
      // Heavy wide howitzer barrel
      ctx.fillStyle = '#272c26';
      ctx.strokeStyle = '#151814';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-4 - kick, -8, 24 + lvl * 2, 16);
      ctx.strokeRect(-4 - kick, -8, 24 + lvl * 2, 16);
      // Muzzle ring
      ctx.fillStyle = '#f97316';
      ctx.fillRect(15 + lvl * 2 - kick, -8.5, 4, 17);
      // Armored olive breach
      ctx.fillStyle = '#535e48';
      ctx.beginPath();
      ctx.arc(-4, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d99518';
      ctx.fillRect(-10, -4, 6, 8);
      ctx.restore();
    } else if (s.type === 'tesla') {
      // Copper coil rings
      ctx.fillStyle = '#2c3d52';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();

      if (lvl >= 1) {
        ctx.strokeStyle = '#93c5fd';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      const glow = 0.7 + Math.sin(time * 9) * 0.3;
      const g = ctx.createRadialGradient(0, -1, 1, 0, -1, 12);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, `rgba(96, 165, 250, ${glow})`);
      g.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -1, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#dbeafe';
      ctx.beginPath();
      ctx.arc(0, -1, 6 + lvl * 0.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.type === 'railgun') {
      ctx.save();
      ctx.rotate(s.angle);
      const kick = (s.recoil || 0) * 6;
      // Twin sleek rail prongs
      ctx.fillStyle = '#22282d';
      ctx.fillRect(-2 - kick, -7, 30 + lvl * 3, 4.5);
      ctx.fillRect(-2 - kick, 2.5, 30 + lvl * 3, 4.5);
      // glowing inner accelerator strip
      ctx.fillStyle = lvl >= 2 ? '#fef08a' : '#facc15';
      ctx.fillRect(0 - kick, -2, 24 + lvl * 3, 4);
      // Angular sniper turret sled
      ctx.fillStyle = '#3d4a54';
      ctx.strokeStyle = '#14191d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, -10);
      ctx.lineTo(10, -8);
      ctx.lineTo(14, 0);
      ctx.lineTo(10, 8);
      ctx.lineTo(-14, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-10, -5, 6, 10);
      ctx.restore();
    } else if (s.type === 'relay') {
      const pulse = 0.5 + Math.sin(time * 4) * 0.5;
      ctx.fillStyle = '#283d39';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(time * 0.9);
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, -0.7, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 12, Math.PI - 0.7, Math.PI + 0.7);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = `rgba(74, 222, 128, ${0.55 + pulse * 0.45})`;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dcfce7';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Upgrade level chevrons at bottom rim of structure
  if (lvl > 0) {
    for (let i = 0; i < lvl; i++) {
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 1;
      const ox = -((lvl - 1) * 4.5) + i * 9;
      ctx.beginPath();
      ctx.arc(ox, 17, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function renderEnemy(ctx, e, time) {
  ctx.save();
  ctx.translate(e.x, e.y);

  // Ground drop shadow (flying drones cast a distant offset shadow for crisp altitude feel!)
  ctx.fillStyle = e.flying ? 'rgba(20, 16, 12, 0.25)' : 'rgba(20, 14, 12, 0.34)';
  const shOff = e.flying ? 18 : 4;
  ctx.beginPath();
  ctx.ellipse(shOff * 0.7, shOff, e.radius * (e.flying ? 0.85 : 1), e.radius * (e.flying ? 0.55 : 0.78), 0, 0, Math.PI * 2);
  ctx.fill();

  const hoverY = e.flying ? Math.sin(e.bobPhase) * 3 : 0;
  ctx.translate(0, hoverY);

  ctx.save();
  ctx.rotate(e.angle);

  const hull = e.hitFlash > 0.2 ? '#fff4e6' : e.slowTimer > 0 ? blendFrost(e.color) : e.color;

  if (e.isBoss) {
    // Massive Dreadnought Boss tank
    ctx.fillStyle = '#211818';
    ctx.fillRect(-26, -24, 52, 10);
    ctx.fillRect(-26, 14, 52, 10);
    ctx.fillStyle = hull;
    ctx.strokeStyle = '#1a1212';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-24, -18, 48, 36, 7);
    ctx.fill();
    ctx.stroke();
    // Dual front cannons & core vents
    ctx.fillStyle = '#2c2222';
    ctx.fillRect(10, -13, 22, 7);
    ctx.fillRect(10, 6, 22, 7);
    ctx.fillStyle = '#ff9f43';
    ctx.fillRect(-16, -6, 12, 12);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-2, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'juggernaut') {
    ctx.fillStyle = '#241a18';
    ctx.fillRect(-16, -15, 32, 7);
    ctx.fillRect(-16, 8, 32, 7);
    ctx.fillStyle = hull;
    ctx.strokeStyle = '#1a1212';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-15, -11, 30, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#332422';
    ctx.fillRect(6, -4, 15, 8);
    ctx.fillStyle = '#ff6b4a';
    ctx.beginPath();
    ctx.arc(-2, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'drone') {
    // Sleek tri-wing airborne drone
    ctx.fillStyle = '#2b2525';
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-9, -11);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-9, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    // Spinning rotor glow
    ctx.fillStyle = 'rgba(255, 190, 90, 0.75)';
    ctx.beginPath();
    ctx.arc(-6, 0, 3 + Math.sin(time * 28) * 1, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'crawler' || e.type === 'vanguard') {
    ctx.fillStyle = '#231d1d';
    ctx.fillRect(-11, -11, 22, 5);
    ctx.fillRect(-11, 6, 22, 5);
    ctx.fillStyle = hull;
    ctx.strokeStyle = '#1a1414';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-11, -8, 22, 16, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = e.type === 'vanguard' ? '#7dd3fc' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(2, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'scout') {
    ctx.fillStyle = hull;
    ctx.strokeStyle = '#1f1614';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-9, -8);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-9, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(0, -2.5, 5, 5);
  } else if (e.type === 'splitter') {
    ctx.fillStyle = hull;
    ctx.strokeStyle = '#1f1614';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI * 2 * k) / 6;
      const px = Math.cos(a) * e.radius;
      const py = Math.sin(a) * e.radius;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Swarm / Mini
    ctx.fillStyle = hull;
    ctx.strokeStyle = '#1d1414';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(e.radius * 0.35, 0, e.radius * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Energy Shield bubble overlay
  if (e.shield > 0) {
    ctx.strokeStyle = `rgba(76, 201, 240, ${0.45 + 0.35 * (e.shield / e.maxShield)})`;
    ctx.fillStyle = 'rgba(76, 201, 240, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // EMP Stun electric ring indicator
  if (e.stunTimer > 0) {
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 3, time * 8, time * 8 + Math.PI * 1.2);
    ctx.stroke();
  }

  // Crisp micro HP + Shield bar (only shown when damaged or boss)
  if (e.hp < e.maxHp || e.shield < e.maxShield || e.isBoss) {
    const bw = e.isBoss ? 54 : Math.max(18, e.radius * 2.1);
    const bh = e.isBoss ? 5 : 3.5;
    const by = -e.radius - (e.shield > 0 ? 11 : 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, bh + 2);
    const r = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = r > 0.5 ? '#22c55e' : r > 0.25 ? '#facc15' : '#ef4444';
    ctx.fillRect(-bw / 2, by, bw * r, bh);
    if (e.maxShield > 0 && e.shield > 0) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-bw / 2, by - 3, bw * Math.max(0, e.shield / e.maxShield), 2.2);
    }
  }

  ctx.restore();
}

function renderProjectiles(ctx, game) {
  for (const p of game.projectiles) {
    if (p.type === 'bullet') {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.save();
      ctx.strokeStyle = '#ffe58a';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - Math.cos(ang) * 14, p.y - Math.sin(ang) * 14);
      ctx.stroke();
      ctx.restore();
    } else if (p.type === 'shell') {
      const t = Math.min(1, p.elapsed / p.duration);
      const arcH = Math.sin(t * Math.PI) * 78;

      // Ground target reticle warning
      ctx.save();
      ctx.strokeStyle = `rgba(249, 115, 22, ${0.28 + t * 0.48})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(p.targetX, p.targetY, p.splash * (0.28 + t * 0.14), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Shell ground shadow
      ctx.fillStyle = 'rgba(20, 14, 10, 0.28)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Elevated ballistic shell
      ctx.fillStyle = '#1f2428';
      ctx.beginPath();
      ctx.arc(p.x, p.y - arcH, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(p.x, p.y - arcH, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function renderVfx(ctx, game) {
  // Shockwave / Cryo / EMP rings
  for (const r of game.rings) {
    const a = Math.max(0, r.life / r.maxLife);
    ctx.save();
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = a * 0.85;
    ctx.lineWidth = r.width * (0.5 + 0.5 * a);
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Railgun ionized beams
  for (const b of game.beams) {
    const a = Math.max(0, b.life / b.maxLife);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalAlpha = a * 0.45;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = b.width * 3.1;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();

    ctx.globalAlpha = a;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = b.width * 0.85;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
    ctx.restore();
  }

  // Tesla jagged lightning arcs
  for (const arc of game.arcs) {
    const a = Math.max(0, arc.life / arc.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = arc.width * 1.9;
    drawLightning(ctx, arc.x1, arc.y1, arc.x2, arc.y2, 5, 11);
    ctx.strokeStyle = '#eff6ff';
    ctx.lineWidth = arc.width * 0.8;
    drawLightning(ctx, arc.x1, arc.y1, arc.x2, arc.y2, 5, 8);
    ctx.restore();
  }

  // Particles
  for (const pt of game.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r * (pt.glow ? a * 1.1 : 0.65 + (1 - a) * 0.9), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function renderAirstrikes(ctx, game) {
  for (const strike of game.airstrikes) {
    // Target markers for unexploded bombs
    for (const b of strike.bombs) {
      if (b.exploded) continue;
      ctx.save();
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Sweeping fighter jet silhouette + ground shadow
    const ang = Math.atan2(strike.vy, strike.vx);
    ctx.save();
    ctx.translate(strike.jetX + 35, strike.jetY + 60);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(15, 12, 10, 0.28)';
    drawJetShape(ctx, 1.0);
    ctx.restore();

    ctx.save();
    ctx.translate(strike.jetX, strike.jetY);
    ctx.rotate(ang);
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    drawJetShape(ctx, 1.05);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-16, -2, 8, 4);
    ctx.restore();
  }
}

function drawJetShape(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(28 * s, 0);
  ctx.lineTo(6 * s, -8 * s);
  ctx.lineTo(-10 * s, -28 * s);
  ctx.lineTo(-16 * s, -24 * s);
  ctx.lineTo(-8 * s, -6 * s);
  ctx.lineTo(-22 * s, -12 * s);
  ctx.lineTo(-24 * s, 0);
  ctx.lineTo(-22 * s, 12 * s);
  ctx.lineTo(-8 * s, 6 * s);
  ctx.lineTo(-16 * s, 24 * s);
  ctx.lineTo(-10 * s, 28 * s);
  ctx.lineTo(6 * s, 8 * s);
  ctx.closePath();
  ctx.fill();
}

function renderAmbientDust(ctx, game) {
  ctx.save();
  for (const d of game.ambientDust) {
    ctx.fillStyle = `rgba(255, 232, 195, ${d.a})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderFloatTexts(ctx, game) {
  ctx.save();
  ctx.textAlign = 'center';
  for (const ft of game.floatTexts) {
    const a = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
    ctx.globalAlpha = a;
    ctx.font = `700 ${Math.round(13 * ft.scale)}px "Chakra Petch", "Noto Sans Thai", sans-serif`;
    ctx.fillStyle = 'rgba(15, 18, 22, 0.85)';
    ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();
}

function renderAbilityCursor(ctx, game) {
  const ab = ABILITIES[game.selectedAbility];
  if (!ab) return;
  const wx = game.pointerWorld.x;
  const wy = game.pointerWorld.y;

  ctx.save();
  ctx.fillStyle = ab.id === 'emp' ? 'rgba(56, 189, 248, 0.16)' : 'rgba(249, 115, 22, 0.18)';
  ctx.strokeStyle = ab.color;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -game.time * 40;
  ctx.beginPath();
  ctx.arc(wx, wy, ab.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (ab.id === 'airstrike') {
    ctx.setLineDash([]);
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx - 115, wy + 34);
    ctx.lineTo(wx + 115, wy - 34);
    ctx.stroke();
  }
  ctx.restore();
}

function renderAtmosphere(ctx, game, width, height) {
  // Subtle time-of-day shift as endless waves intensify (golden afternoon -> sunset -> tense dusk)
  const w = Math.max(0, game.wave);
  let tint = 'rgba(255, 185, 90, 0.04)';
  if (w >= 4 && w < 7) tint = 'rgba(235, 125, 55, 0.08)';
  else if (w >= 7 && w < 10) tint = 'rgba(32, 42, 62, 0.14)';
  else if (w >= 10) tint = 'rgba(24, 30, 48, 0.22)';

  ctx.save();
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, width, height);

  // Clean subtle edge vignette framing the battlefield
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.36,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(14, 16, 20, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/**
 * Draws the live tactical minimap canvas.
 */
export function renderMinimap(ctx, game, mw, mh) {
  const sx = mw / WORLD_W;
  const sy = mh / WORLD_H;

  ctx.fillStyle = '#2b241e';
  ctx.fillRect(0, 0, mw, mh);

  // Rocks & roads
  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      const t = game.mapData.tiles[y * GRID_COLS + x];
      if (t === TILE.ROCK) ctx.fillStyle = '#6f5038';
      else if (t === TILE.ROAD) ctx.fillStyle = '#8b6e4e';
      else if (t === TILE.CONCRETE) ctx.fillStyle = '#6e736e';
      else if (t === TILE.SPAWN) ctx.fillStyle = '#d97706';
      else if (t === TILE.CORE) ctx.fillStyle = '#38bdf8';
      else continue;
      ctx.fillRect(x * TILE_SIZE * sx, y * TILE_SIZE * sy, TILE_SIZE * sx + 0.5, TILE_SIZE * sy + 0.5);
    }
  }

  // Placed structures
  for (const s of game.structureList) {
    ctx.fillStyle = s.type === 'wall' ? '#94a3b8' : s.type === 'relay' ? '#4ade80' : '#f0a500';
    ctx.fillRect(s.tx * TILE_SIZE * sx, s.ty * TILE_SIZE * sy, TILE_SIZE * sx, TILE_SIZE * sy);
  }

  // Enemies
  for (const e of game.enemies) {
    ctx.fillStyle = e.isBoss ? '#fef08a' : '#ff4d4d';
    const r = e.isBoss ? 3.2 : 1.9;
    ctx.beginPath();
    ctx.arc(e.x * sx, e.y * sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Project the actual isometric camera footprint onto the top-down radar.
  const viewCorners = [
    game.screenToWorld(0, 0),
    game.screenToWorld(game.viewport.w, 0),
    game.screenToWorld(game.viewport.w, game.viewport.h),
    game.screenToWorld(0, game.viewport.h),
  ];
  ctx.strokeStyle = 'rgba(125, 226, 235, 0.92)';
  ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  viewCorners.forEach((p, i) => {
    const px = p.x * sx;
    const py = p.y * sy;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/**
 * Draws crisp miniature turret thumbnail for the bottom build dock.
 */
export function renderStructureIcon(canvas, typeId) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(w / 52, h / 52);
  ctx.translate(-26, -26);
  renderStructureBody(
    ctx,
    { type: typeId, x: 26, y: 26, level: 0, angle: -0.55, recoil: 0, pulse: 0, buildPop: 0 },
    0.8,
    false
  );
  ctx.restore();
}

function drawLightning(ctx, x1, y1, x2, y2, segments, jitter) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const bx = x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter;
    const by = y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter;
    ctx.lineTo(bx, by);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawCornerBrackets(ctx, x, y, w, h, len) {
  ctx.beginPath();
  ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y);
  ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len);
  ctx.moveTo(x + w, y + h - len); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - len, y + h);
  ctx.moveTo(x + len, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - len);
  ctx.stroke();
}

function blendFrost(hex) {
  // Subtle icy tint when slowed by Cryo Pylon
  if (hex.startsWith('#') && hex.length === 7) {
    const r = Math.min(255, Math.round(parseInt(hex.slice(1, 3), 16) * 0.5 + 100));
    const g = Math.min(255, Math.round(parseInt(hex.slice(3, 5), 16) * 0.5 + 165));
    const b = Math.min(255, Math.round(parseInt(hex.slice(5, 7), 16) * 0.5 + 215));
    return `rgb(${r},${g},${b})`;
  }
  return '#67e8f9';
}
