import {
  GRID_COLS,
  GRID_ROWS,
  TILE_SIZE,
  WORLD_W,
  WORLD_H,
  CORE_RECT,
  BREACH_GATES,
  TILE,
} from './config.js';
import { tileIndex, inBounds } from './pathfinding.js';

// Deterministic seeded PRNG for consistent rich terrain textures
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates the tactical canyon map layout with strategic rock outcrops,
 * concrete command apron, compacted gravel assault roads, and 4 perimeter breaches.
 */
export function createMapData() {
  const tiles = new Uint8Array(GRID_COLS * GRID_ROWS);
  tiles.fill(TILE.GROUND);

  // Outer perimeter cliff walls
  for (let x = 0; x < GRID_COLS; x++) {
    tiles[tileIndex(x, 0)] = TILE.ROCK;
    tiles[tileIndex(x, GRID_ROWS - 1)] = TILE.ROCK;
  }
  for (let y = 0; y < GRID_ROWS; y++) {
    tiles[tileIndex(0, y)] = TILE.ROCK;
    tiles[tileIndex(GRID_COLS - 1, y)] = TILE.ROCK;
  }

  // Symmetric strategic rock formations creating juicy choke-points while leaving vast maze space
  const rockClusters = [
    // East quadrant tactical pillars
    [23, 5], [24, 5], [23, 6],
    [23, 13], [23, 14], [24, 14],
    [27, 3], [28, 3],
    [27, 16], [28, 16],
    // West quadrant tactical pillars
    [7, 5], [8, 5], [8, 6],
    [7, 14], [8, 13], [8, 14],
    [3, 3], [4, 3],
    [3, 16], [4, 16],
    // North & South flanking ridges
    [11, 4], [12, 4],
    [19, 4], [20, 4],
    [11, 15], [12, 15],
    [19, 15], [20, 15],
  ];

  for (const [rx, ry] of rockClusters) {
    if (inBounds(rx, ry)) {
      tiles[tileIndex(rx, ry)] = TILE.ROCK;
    }
  }

  // Central concrete apron surrounding the Command Citadel
  for (let y = CORE_RECT.y - 2; y < CORE_RECT.y + CORE_RECT.h + 2; y++) {
    for (let x = CORE_RECT.x - 2; x < CORE_RECT.x + CORE_RECT.w + 2; x++) {
      if (inBounds(x, y)) tiles[tileIndex(x, y)] = TILE.CONCRETE;
    }
  }

  // Mark 4 assault gravel lanes leading from breaches to the Citadel
  for (let x = 1; x <= 30; x++) {
    tiles[tileIndex(x, 9)] = TILE.ROAD;
    tiles[tileIndex(x, 10)] = TILE.ROAD;
  }
  for (let y = 1; y <= 18; y++) {
    tiles[tileIndex(15, y)] = TILE.ROAD;
    tiles[tileIndex(16, y)] = TILE.ROAD;
  }

  // Re-apply central apron so concrete neatly frames the Citadel
  for (let y = CORE_RECT.y - 1; y < CORE_RECT.y + CORE_RECT.h + 1; y++) {
    for (let x = CORE_RECT.x - 1; x < CORE_RECT.x + CORE_RECT.w + 1; x++) {
      if (inBounds(x, y)) tiles[tileIndex(x, y)] = TILE.CONCRETE;
    }
  }

  // Command Citadel footprint
  for (let y = CORE_RECT.y; y < CORE_RECT.y + CORE_RECT.h; y++) {
    for (let x = CORE_RECT.x; x < CORE_RECT.x + CORE_RECT.w; x++) {
      tiles[tileIndex(x, y)] = TILE.CORE;
    }
  }

  // Carve the 4 Breach Gates into perimeter cliffs
  for (const gate of BREACH_GATES) {
    for (const t of gate.tiles) {
      tiles[tileIndex(t.x, t.y)] = TILE.SPAWN;
    }
  }

  // Generate decorative props (scrub bushes, pebbles, oil stains) safely on non-blocking ground
  const rng = mulberry32(42077);
  const props = [];
  for (let i = 0; i < 85; i++) {
    const px = rng() * WORLD_W;
    const py = rng() * WORLD_H;
    const tx = Math.floor(px / TILE_SIZE);
    const ty = Math.floor(py / TILE_SIZE);
    if (!inBounds(tx, ty)) continue;
    const t = tiles[tileIndex(tx, ty)];
    if (t === TILE.GROUND) {
      props.push({
        x: px,
        y: py,
        type: rng() < 0.35 ? 'bush' : 'pebble',
        r: 3 + rng() * 6,
        rot: rng() * Math.PI * 2,
        hue: rng(),
      });
    }
  }

  return { tiles, props };
}

/**
 * Bakes high-craft textured terrain onto an offscreen canvas for blazing 60fps rendering.
 */
export function bakeTerrainCanvas(mapData) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(90210);

  // 1. Base warm sunlit desert sandstone gradient
  const bg = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  bg.addColorStop(0, '#c8a87e');
  bg.addColorStop(0.5, '#ba9569');
  bg.addColorStop(1, '#a98155');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // 2. Organic wind-swept dune contours & surface grit
  ctx.save();
  for (let i = 0; i < 140; i++) {
    const x = rng() * WORLD_W;
    const y = rng() * WORLD_H;
    const rx = 60 + rng() * 140;
    const ry = 20 + rng() * 60;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(235, 206, 165, 0.14)' : 'rgba(120, 82, 46, 0.11)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, -0.25 + rng() * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine sand grain speckles
  for (let i = 0; i < 4200; i++) {
    const x = rng() * WORLD_W;
    const y = rng() * WORLD_H;
    const s = 1 + rng() * 2;
    ctx.fillStyle = rng() < 0.55 ? 'rgba(92, 62, 34, 0.14)' : 'rgba(255, 240, 212, 0.18)';
    ctx.fillRect(x, y, s, s);
  }
  ctx.restore();

  // 3. Tile pass: subtle roads, concrete apron, tactical grid marks
  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      const t = mapData.tiles[tileIndex(x, y)];
      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;

      if (t === TILE.ROAD) {
        ctx.fillStyle = 'rgba(122, 92, 61, 0.42)';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        // Subtle compacted tire tracks
        ctx.fillStyle = 'rgba(78, 56, 35, 0.18)';
        if (x > 1 && x < 30 && (y === 9 || y === 10)) {
          ctx.fillRect(px, py + 11, TILE_SIZE, 5);
          ctx.fillRect(px, py + 32, TILE_SIZE, 5);
        }
        if (y > 1 && y < 18 && (x === 15 || x === 16)) {
          ctx.fillRect(px + 11, py, 5, TILE_SIZE);
          ctx.fillRect(px + 32, py, 5, TILE_SIZE);
        }
      } else if (t === TILE.CONCRETE || t === TILE.CORE) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#797d78' : '#707570';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        // Concrete expansion joints
        ctx.strokeStyle = 'rgba(42, 46, 44, 0.48)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 0.5, py + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        // Corner rivets
        ctx.fillStyle = 'rgba(220, 224, 218, 0.22)';
        ctx.fillRect(px + 4, py + 4, 2, 2);
        ctx.fillRect(px + TILE_SIZE - 6, py + 4, 2, 2);
        ctx.fillRect(px + 4, py + TILE_SIZE - 6, 2, 2);
        ctx.fillRect(px + TILE_SIZE - 6, py + TILE_SIZE - 6, 2, 2);
      } else if (t === TILE.SPAWN) {
        ctx.fillStyle = '#4c4640';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        drawHazardStripes(ctx, px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4, '#d97706', '#292524');
      } else if (t === TILE.GROUND) {
        // Very subtle tactical corner tick marks (clean, non-distracting)
        ctx.fillStyle = 'rgba(72, 52, 34, 0.16)';
        ctx.fillRect(px, py, 3, 1);
        ctx.fillRect(px, py, 1, 3);
      }
    }
  }

  // 4. Outer concrete apron border bevel & warning stripes around Command Citadel
  const cx = (CORE_RECT.x - 1) * TILE_SIZE;
  const cy = (CORE_RECT.y - 1) * TILE_SIZE;
  const cw = (CORE_RECT.w + 2) * TILE_SIZE;
  const ch = (CORE_RECT.h + 2) * TILE_SIZE;
  ctx.save();
  ctx.strokeStyle = 'rgba(30, 34, 36, 0.65)';
  ctx.lineWidth = 4;
  ctx.strokeRect(cx, cy, cw, ch);
  ctx.strokeStyle = 'rgba(240, 165, 0, 0.45)';
  ctx.setLineDash([12, 10]);
  ctx.lineWidth = 2;
  ctx.strokeRect(cx + 6, cy + 6, cw - 12, ch - 12);
  ctx.restore();

  // 5. Decorative pebbles & desert scrub bushes
  for (const prop of mapData.props) {
    ctx.save();
    ctx.translate(prop.x, prop.y);
    ctx.rotate(prop.rot);
    if (prop.type === 'pebble') {
      ctx.fillStyle = 'rgba(55, 38, 22, 0.25)';
      ctx.beginPath();
      ctx.ellipse(2, 2, prop.r, prop.r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = prop.hue > 0.5 ? '#8e7355' : '#7a644b';
      ctx.beginPath();
      ctx.ellipse(0, 0, prop.r, prop.r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(42, 34, 22, 0.22)';
      ctx.beginPath();
      ctx.arc(3, 3, prop.r * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5e6b46';
      ctx.beginPath();
      ctx.arc(0, 0, prop.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#738254';
      ctx.beginPath();
      ctx.arc(-prop.r * 0.3, -prop.r * 0.25, prop.r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 6. Cast directional late-afternoon shadows for ALL rock tiles FIRST
  ctx.fillStyle = 'rgba(34, 24, 16, 0.36)';
  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      if (mapData.tiles[tileIndex(x, y)] === TILE.ROCK) {
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;
        ctx.fillRect(px + 9, py + 11, TILE_SIZE, TILE_SIZE);
      }
    }
  }

  // 7. Render sculpted 2.5D mesa cliff plateaus on top of shadows
  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      if (mapData.tiles[tileIndex(x, y)] !== TILE.ROCK) continue;
      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;

      const hasTop = y > 0 && mapData.tiles[tileIndex(x, y - 1)] === TILE.ROCK;
      const hasBottom = y < GRID_ROWS - 1 && mapData.tiles[tileIndex(x, y + 1)] === TILE.ROCK;
      const hasLeft = x > 0 && mapData.tiles[tileIndex(x - 1, y)] === TILE.ROCK;
      const hasRight = x < GRID_COLS - 1 && mapData.tiles[tileIndex(x + 1, y)] === TILE.ROCK;

      // Cliff face base (darker terracotta strata)
      ctx.fillStyle = '#6d4b34';
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

      // Raised sunlit mesa cap
      const padT = hasTop ? 0 : 4;
      const padB = hasBottom ? 0 : 8;
      const padL = hasLeft ? 0 : 4;
      const padR = hasRight ? 0 : 4;

      const shade = 148 + Math.floor(rng() * 18);
      ctx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.72)}, ${Math.floor(shade * 0.51)})`;
      ctx.fillRect(px + padL, py + padT, TILE_SIZE - padL - padR, TILE_SIZE - padT - padB);

      // Highlight bevel on sunward top-left edges
      ctx.fillStyle = 'rgba(255, 224, 182, 0.25)';
      if (!hasTop) ctx.fillRect(px + padL, py + padT, TILE_SIZE - padL - padR, 3);
      if (!hasLeft) ctx.fillRect(px + padL, py + padT, 3, TILE_SIZE - padT - padB);

      // Layered cliff strata on bottom edge
      if (!hasBottom) {
        ctx.fillStyle = '#533825';
        ctx.fillRect(px, py + TILE_SIZE - 8, TILE_SIZE, 8);
        ctx.fillStyle = '#7e593e';
        ctx.fillRect(px + 2, py + TILE_SIZE - 6, TILE_SIZE - 4, 2);
      }

      // Cracks / surface texture on rock tops
      if (rng() < 0.45) {
        ctx.strokeStyle = 'rgba(72, 48, 30, 0.28)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px + 10 + rng() * 10, py + 8 + rng() * 10);
        ctx.lineTo(px + 20 + rng() * 16, py + 18 + rng() * 16);
        ctx.stroke();
      }
    }
  }

  // 8. Sector stenciled ground markings (subtle RTS flavor)
  ctx.save();
  ctx.font = '700 18px "Chakra Petch", sans-serif';
  ctx.fillStyle = 'rgba(241, 236, 225, 0.22)';
  ctx.textAlign = 'center';
  ctx.fillText('SECTOR 07 // IRONHOLD', CORE_RECT.x * TILE_SIZE + 72, (CORE_RECT.y + 4.45) * TILE_SIZE);
  ctx.restore();

  return canvas;
}

function drawHazardStripes(ctx, x, y, w, h, c1, c2) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = c2;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = c1;
  ctx.globalAlpha = 0.55;
  for (let i = -h; i < w + h; i += 14) {
    ctx.beginPath();
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i + 7, y);
    ctx.lineTo(x + i + 7 - h, y + h);
    ctx.lineTo(x + i - h, y + h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Creates a transparent persistent decal canvas for craters, scorch marks & blast rings.
 */
export function createDecalCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
  return canvas;
}

export function stampCrater(decalCanvas, x, y, radius, alpha = 0.55) {
  const ctx = decalCanvas.getContext('2d');
  ctx.save();
  ctx.translate(x, y);
  // Outer soot ring
  const grad = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius);
  grad.addColorStop(0, `rgba(22, 18, 16, ${alpha})`);
  grad.addColorStop(0.55, `rgba(42, 30, 22, ${alpha * 0.65})`);
  grad.addColorStop(1, 'rgba(42, 30, 22, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
