// Lightweight RTS squad simulation for the existing Canvas game.
const MAX_SQUADS = 8;
const RECRUIT_COST = 80;
const GRID_W = 32;
const GRID_H = 20;
const TILE_SIZE = 48;

function findSquadPath(game, fromX, fromY, toX, toY) {
  const startX = Math.max(0, Math.min(GRID_W - 1, Math.floor(fromX / TILE_SIZE)));
  const startY = Math.max(0, Math.min(GRID_H - 1, Math.floor(fromY / TILE_SIZE)));
  let goalX = Math.max(0, Math.min(GRID_W - 1, Math.floor(toX / TILE_SIZE)));
  let goalY = Math.max(0, Math.min(GRID_H - 1, Math.floor(toY / TILE_SIZE)));
  const passable = (x, y) => {
    if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return false;
    const tile = game.mapData.tiles[y * GRID_W + x];
    return tile !== 1 && tile !== 6 && !game.structures.has(x + ',' + y);
  };
  if (!passable(goalX, goalY)) {
    let found = false;
    for (let radius = 1; radius <= 3 && !found; radius++) {
      for (let oy = -radius; oy <= radius && !found; oy++) {
        for (let ox = -radius; ox <= radius; ox++) {
          if (Math.abs(ox) !== radius && Math.abs(oy) !== radius) continue;
          if (passable(goalX + ox, goalY + oy)) { goalX += ox; goalY += oy; found = true; break; }
        }
      }
    }
    if (!found) return [];
  }
  const total = GRID_W * GRID_H;
  const previous = new Int16Array(total); previous.fill(-1);
  const queue = new Int16Array(total);
  let head = 0, tail = 0;
  const start = startY * GRID_W + startX, goal = goalY * GRID_W + goalX;
  queue[tail++] = start; previous[start] = start;
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  while (head < tail && previous[goal] === -1) {
    const current = queue[head++];
    const x = current % GRID_W, y = Math.floor(current / GRID_W);
    for (const [dx, dy] of dirs) {
      const nx = x + dx, ny = y + dy;
      if (!passable(nx, ny)) continue;
      const next = ny * GRID_W + nx;
      if (previous[next] !== -1) continue;
      previous[next] = current; queue[tail++] = next;
    }
  }
  if (previous[goal] === -1) return [];
  const route = []; let cursor = goal;
  while (cursor !== start) {
    route.push({ x: (cursor % GRID_W + 0.5) * TILE_SIZE, y: (Math.floor(cursor / GRID_W) + 0.5) * TILE_SIZE });
    cursor = previous[cursor];
  }
  route.reverse(); return route;
}

function makeSquad(game, index) {
  const spread = index - 1;
  return {
    id: game.nextId++,
    type: 'rifle-squad',
    x: 14 * 48 - 110 + (index % 2) * 24,
    y: 10 * 48 + spread * 58,
    angle: -Math.PI / 2,
    speed: 86,
    radius: 16,
    range: 205,
    damage: 13,
    fireRate: 0.92,
    cooldown: 0.25 + index * 0.12,
    hp: 180,
    maxHp: 180,
    totalDamage: 0,
    kills: 0,
    targetId: null,
    command: null,
    path: [],
    pathIndex: 0,
    pathTargetKey: '',
    selected: false,
  };
}

export function createRtsUnits(game) {
  game.units = [makeSquad(game, 0), makeSquad(game, 1)];
  game.selectedUnits = [];
}

export function recruitRtsSquad(game) {
  if (game.units.length >= MAX_SQUADS || game.scrap < RECRUIT_COST) return false;
  game.scrap -= RECRUIT_COST;
  const unit = makeSquad(game, game.units.length);
  unit.x += (game.units.length % 3) * 18;
  unit.y += (game.units.length - 1) * 22;
  game.units.push(unit);
  game.onUiEvent('state');
  return true;
}

export function selectAllRtsUnits(game) {
  game.selectedUnits = game.units.filter((unit) => unit.hp > 0);
  for (const unit of game.units) unit.selected = game.selectedUnits.includes(unit);
  game.selectedStructure = null;
  game.selectedBuild = null;
  game.selectedAbility = null;
  game.onUiEvent('selection');
}

export function handleRtsClick(game, world) {
  const unit = game.units.find((candidate) => {
    const dx = candidate.x - world.x;
    const dy = candidate.y - world.y;
    return dx * dx + dy * dy <= 34 * 34;
  });

  if (unit) {
    game.selectedUnits = [unit];
    for (const candidate of game.units) candidate.selected = candidate === unit;
    game.selectedStructure = null;
    game.onUiEvent('selection');
    return true;
  }

  if (!game.selectedUnits.length) return false;

  const tileX = Math.floor(world.x / TILE_SIZE);
  const tileY = Math.floor(world.y / TILE_SIZE);
  if (game.structures.has(tileX + ',' + tileY)) return false;

  const enemy = game.enemies.reduce((best, candidate) => {
    const dx = candidate.x - world.x;
    const dy = candidate.y - world.y;
    const limit = Math.max(28, candidate.radius + 18);
    if (dx * dx + dy * dy > limit * limit) return best;
    if (!best || Math.hypot(candidate.x - world.x, candidate.y - world.y) <
      Math.hypot(best.x - world.x, best.y - world.y)) return candidate;
    return best;
  }, null);

  if (enemy) {
    for (const selected of game.selectedUnits) {
      selected.targetId = enemy.id;
      selected.command = null;
      selected.path = [];
      selected.pathIndex = 0;
      selected.pathTargetKey = '';
    }
  } else {
    const x = Math.max(36, Math.min(1500, world.x));
    const y = Math.max(36, Math.min(924, world.y));
    const count = game.selectedUnits.length;
    game.selectedUnits.forEach((selected, index) => {
      const angle = (Math.PI * 2 * index) / Math.max(1, count);
      selected.command = {
        x: x + Math.cos(angle) * Math.min(22, count * 5),
        y: y + Math.sin(angle) * Math.min(22, count * 5),
      };
      selected.targetId = null;
    });
  }
  game.onUiEvent('selection');
  return true;
}

export function updateRtsUnits(game, dt) {
  for (const unit of game.units) {
    if (unit.hp <= 0) continue;
    unit.cooldown = Math.max(0, unit.cooldown - dt);

    let target = unit.targetId
      ? game.enemies.find((enemy) => enemy.id === unit.targetId) || null
      : null;
    if (!target && unit.targetId) unit.targetId = null;

    if (!target && !unit.command) {
      let nearest = null;
      let nearestSq = unit.range * unit.range;
      for (const enemy of game.enemies) {
        const dx = enemy.x - unit.x;
        const dy = enemy.y - unit.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < nearestSq) {
          nearest = enemy;
          nearestSq = dSq;
        }
      }
      target = nearest;
    }

    let destination = unit.command;
    if (target) {
      const dx = target.x - unit.x;
      const dy = target.y - unit.y;
      const distance = Math.hypot(dx, dy) || 1;
      unit.angle = Math.atan2(dy, dx);
      if (distance > unit.range * 0.82) {
        destination = { x: target.x, y: target.y };
        const targetKey = Math.floor(target.x / TILE_SIZE) + ',' + Math.floor(target.y / TILE_SIZE);
        if (unit.pathTargetKey !== targetKey || unit.pathIndex >= unit.path.length) {
          unit.path = findSquadPath(game, unit.x, unit.y, target.x, target.y);
          unit.pathIndex = 0; unit.pathTargetKey = targetKey;
        }
      } else {
        destination = null; unit.path = []; unit.pathIndex = 0;
        if (unit.cooldown <= 0) {
          game._dealDamage(target, unit.damage, unit);
          unit.cooldown = unit.fireRate;
        }
      }
    }

    if (destination) {
      let waypoint = unit.path[unit.pathIndex] || destination;
      let dx = waypoint.x - unit.x, dy = waypoint.y - unit.y;
      let distance = Math.hypot(dx, dy);
      if (distance < 9 && unit.pathIndex < unit.path.length) {
        unit.pathIndex += 1;
        waypoint = unit.path[unit.pathIndex] || destination;
        dx = waypoint.x - unit.x; dy = waypoint.y - unit.y;
        distance = Math.hypot(dx, dy);
      }
      if (distance < 9) {
        unit.command = null;
        if (!target) { unit.path = []; unit.pathIndex = 0; }
      } else {
        unit.angle = Math.atan2(dy, dx);
        const step = Math.min(distance, unit.speed * dt);
        const nx = unit.x + (dx / distance) * step, ny = unit.y + (dy / distance) * step;
        if (!game._isBlockedForGround(nx, unit.y)) unit.x = nx;
        if (!game._isBlockedForGround(unit.x, ny)) unit.y = ny;
      }
    }
  }
}

export function renderRtsUnits(ctx, game) {
  for (const unit of game.units) {
    if (unit.hp <= 0) continue;
    ctx.save();
    ctx.translate(unit.x, unit.y);
    if (unit.selected) {
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 2, 25, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(56,189,248,0.10)';
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(20,24,27,0.48)';
    ctx.beginPath();
    ctx.ellipse(1, 8, 19, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    const offsets = [[-10,-5],[2,-8],[11,2],[-4,7]];
    for (const [ox, oy] of offsets) {
      ctx.fillStyle = '#26343b';
      ctx.beginPath();
      ctx.arc(ox, oy + 2, 5.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d7c6a4';
      ctx.beginPath();
      ctx.arc(ox, oy - 2, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d6a53c';
      ctx.beginPath();
      ctx.arc(ox, oy - 4, 4.4, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(unit.angle);
    ctx.fillStyle = '#202a30';
    ctx.fillRect(1, -2, 15, 4);
    ctx.restore();

    ctx.fillStyle = 'rgba(15,20,24,0.82)';
    ctx.fillRect(unit.x - 17, unit.y - 22, 34, 4);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(unit.x - 17, unit.y - 22, 34 * Math.max(0, unit.hp / unit.maxHp), 4);
  }
}
