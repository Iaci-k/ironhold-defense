// PixelFX integration for IRONHOLD: keep effects local to each impact and draw them over the tactical world.
import { createFrame, clearFrame, composite, createFx } from 'https://esm.sh/pixelfx@0.3.1';

import * as smallExplosion from 'https://esm.sh/pixelfx@0.3.1/fx/explosions/small-explosion';
import * as bigExplosion from 'https://esm.sh/pixelfx@0.3.1/fx/explosions/big-explosion';
import * as bulletImpact from 'https://esm.sh/pixelfx@0.3.1/fx/impacts/bullet-impact';
import * as groundSlam from 'https://esm.sh/pixelfx@0.3.1/fx/impacts/ground-slam';
import * as iceSpikes from 'https://esm.sh/pixelfx@0.3.1/fx/ice/ice-spikes';
import * as zapHit from 'https://esm.sh/pixelfx@0.3.1/fx/lightning/zap-hit';

const EFFECTS = {
  smallExplosion,
  bigExplosion,
  bulletImpact,
  groundSlam,
  iceSpikes,
  zapHit,
};
const MAX_ACTIVE_EFFECTS = 10;

export function spawnPixelFx(game, id, x, y, options = {}) {
  const module = EFFECTS[id];
  if (!module || !module.meta) return;

  const [width, height] = module.meta.size;
  const [originX, originY] = module.meta.origin;
  const frameX = Math.round(x - originX);
  const frameY = Math.round(y - originY);
  const frame = createFrame(width, height, frameX, frameY);
  const fx = createFx(module, { ...options, x, y });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { alpha: true });
  if (!context) return;
  context.imageSmoothingEnabled = false;

  const image = context.createImageData(width, height);
  game.pixelEffects ??= [];
  game.pixelEffects.push({
    fx,
    frame,
    canvas,
    context,
    image,
    x: frameX,
    y: frameY,
  });

  // Keep combat readable on iPad: old one-shots are discarded before the list grows without bound.
  while (game.pixelEffects.length > MAX_ACTIVE_EFFECTS) game.pixelEffects.shift();
}

export function updatePixelFx(game, dt) {
  if (!game.pixelEffects?.length) return;
  for (let i = game.pixelEffects.length - 1; i >= 0; i--) {
    const item = game.pixelEffects[i];
    item.fx.update(dt);
    clearFrame(item.frame);
    item.fx.draw(item.frame);
    composite(item.frame, item.image.data, null);
    item.context.putImageData(item.image, 0, 0);
    if (item.fx.done()) game.pixelEffects.splice(i, 1);
  }
}

export function renderPixelFx(ctx, game) {
  if (!game.pixelEffects?.length) return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const item of game.pixelEffects) {
    ctx.drawImage(item.canvas, item.x, item.y);
  }
  ctx.restore();
}
