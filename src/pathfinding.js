import { GRID_COLS, GRID_ROWS, CORE_RECT, BREACH_GATES, TILE } from './config.js';

const INF = 1e9;
const DIRS = [
  { x: 1, y: 0, c: 1 },
  { x: -1, y: 0, c: 1 },
  { x: 0, y: 1, c: 1 },
  { x: 0, y: -1, c: 1 },
];

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < GRID_COLS && y < GRID_ROWS;
}

export function tileIndex(x, y) {
  return y * GRID_COLS + x;
}

/**
 * Computes BFS distance field radiating outwards from the 3x3 Command Citadel.
 * All ground enemies follow the steepest descent to reach the Citadel smoothly.
 */
export function computeFlowField(tiles, structuresMap, tempBlockKey = null) {
  const dist = new Float32Array(GRID_COLS * GRID_ROWS);
  dist.fill(INF);

  const qx = new Int16Array(GRID_COLS * GRID_ROWS);
  const qy = new Int16Array(GRID_COLS * GRID_ROWS);
  let head = 0;
  let tail = 0;

  for (let y = CORE_RECT.y; y < CORE_RECT.y + CORE_RECT.h; y++) {
    for (let x = CORE_RECT.x; x < CORE_RECT.x + CORE_RECT.w; x++) {
      const idx = tileIndex(x, y);
      dist[idx] = 0;
      qx[tail] = x;
      qy[tail] = y;
      tail++;
    }
  }

  while (head < tail) {
    const cx = qx[head];
    const cy = qy[head];
    head++;
    const cd = dist[tileIndex(cx, cy)];

    for (let i = 0; i < DIRS.length; i++) {
      const nx = cx + DIRS[i].x;
      const ny = cy + DIRS[i].y;
      if (!inBounds(nx, ny)) continue;
      const nIdx = tileIndex(nx, ny);
      if (dist[nIdx] !== INF) continue;

      const t = tiles[nIdx];
      if (t === TILE.ROCK || t === TILE.BLOCKED) continue;

      const key = `${nx},${ny}`;
      if (tempBlockKey === key) continue;
      if (structuresMap && structuresMap.has(key)) continue;

      dist[nIdx] = cd + 1;
      qx[tail] = nx;
      qy[tail] = ny;
      tail++;
    }
  }

  return dist;
}

/**
 * Returns true if every breach gate (even locked future ones!) still has a valid path to the Citadel.
 * Prevents players from sealing gates shut before they open.
 */
export function allGatesReachable(dist) {
  for (const gate of BREACH_GATES) {
    let ok = false;
    for (const tile of gate.tiles) {
      if (dist[tileIndex(tile.x, tile.y)] < INF) {
        ok = true;
        break;
      }
    }
    if (!ok) return false;
  }
  return true;
}

/**
 * Returns normalized steering vector toward lowest distance neighbor (with corner-cut prevention).
 */
export function sampleFlowVector(dist, tx, ty) {
  if (!inBounds(tx, ty)) return { x: 0, y: 0 };
  const current = dist[tileIndex(tx, ty)];

  let bestX = 0;
  let bestY = 0;
  let bestVal = current < INF ? current : INF;

  // Cardinal directions
  for (let i = 0; i < 4; i++) {
    const nx = tx + DIRS[i].x;
    const ny = ty + DIRS[i].y;
    if (!inBounds(nx, ny)) continue;
    const val = dist[tileIndex(nx, ny)];
    if (val < bestVal) {
      bestVal = val;
      bestX = DIRS[i].x;
      bestY = DIRS[i].y;
    }
  }

  // Allow smooth diagonals only if both adjacent cardinal tiles are open
  const diags = [
    { x: 1, y: 1 },
    { x: -1, y: 1 },
    { x: 1, y: -1 },
    { x: -1, y: -1 },
  ];
  for (const d of diags) {
    const nx = tx + d.x;
    const ny = ty + d.y;
    if (!inBounds(nx, ny)) continue;
    const adj1 = dist[tileIndex(tx + d.x, ty)];
    const adj2 = dist[tileIndex(tx, ty + d.y)];
    if (adj1 >= INF || adj2 >= INF) continue;
    const val = dist[tileIndex(nx, ny)];
    if (val + 0.05 < bestVal) {
      bestVal = val;
      bestX = d.x;
      bestY = d.y;
    }
  }

  const len = Math.hypot(bestX, bestY);
  if (len === 0) return { x: 0, y: 0 };
  return { x: bestX / len, y: bestY / len };
}

/**
 * Traces a clean polyline route from a breach gate to the core (for tactical path preview).
 */
export function traceGatePath(dist, gate, maxSteps = 120) {
  const start = gate.tiles[0];
  const points = [];
  let cx = start.x;
  let cy = start.y;

  if (!inBounds(cx, cy) || dist[tileIndex(cx, cy)] >= INF) return points;
  points.push({ x: cx, y: cy });

  const visited = new Set([`${cx},${cy}`]);
  for (let step = 0; step < maxSteps; step++) {
    if (dist[tileIndex(cx, cy)] === 0) break;
    let best = dist[tileIndex(cx, cy)];
    let bx = cx;
    let by = cy;

    for (const d of DIRS) {
      const nx = cx + d.x;
      const ny = cy + d.y;
      if (!inBounds(nx, ny)) continue;
      const v = dist[tileIndex(nx, ny)];
      if (v < best) {
        best = v;
        bx = nx;
        by = ny;
      }
    }
    const key = `${bx},${by}`;
    if (visited.has(key)) break;
    visited.add(key);
    cx = bx;
    cy = by;
    points.push({ x: cx, y: cy });
  }
  return points;
}
