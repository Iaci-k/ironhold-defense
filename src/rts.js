// Lightweight RTS squad simulation for the existing Canvas game.
const MAX_SQUADS = 8;
const RECRUIT_COST = 80;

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
        destination = { x: target.x - (dx / distance) * unit.range * 0.72,
          y: target.y - (dy / distance) * unit.range * 0.72 };
      } else {
        destination = null;
        if (unit.cooldown <= 0) {
          game._dealDamage(target, unit.damage, unit);
          unit.cooldown = unit.fireRate;
        }
      }
    }

    if (destination) {
      const dx = destination.x - unit.x;
      const dy = destination.y - unit.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 8) {
        unit.command = null;
      } else {
        unit.angle = Math.atan2(dy, dx);
        const step = Math.min(distance, unit.speed * dt);
        const nx = unit.x + (dx / distance) * step;
        const ny = unit.y + (dy / distance) * step;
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
