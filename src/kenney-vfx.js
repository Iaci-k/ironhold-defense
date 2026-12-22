// Kenney Particle Pack integration for IRONHOLD.
// Textures are loaded on demand from the upstream CC0 mirror; procedural particles remain as fallback.
const CDN = 'https://cdn.jsdelivr.net/gh/Calinou/kenney-particle-pack@master/addons/kenney_particle_pack';
const SPRITES = {
  smoke: 'smoke_03.png',
  spark: 'spark_07.png',
  muzzle: 'muzzle_01.png',
};
const cache = Object.create(null);

function sprite(name) {
  if (cache[name]) return cache[name];
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.decoding = 'async';
  image.src = `${CDN}/${SPRITES[name]}`;
  cache[name] = image;
  return image;
}

function drawSprite(ctx, image, x, y, size, alpha, rotation = 0, tint = null) {
  if (!image.complete || !image.naturalWidth) return false;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  if (tint) {
    const offscreen = null;
    // Use the original texture without per-frame pixel processing on iPad.
  }
  ctx.drawImage(image, -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
}

export function renderKenneyParticles(ctx, game) {
  if (!game.particles?.length) return;
  const smoke = sprite('smoke');
  const spark = sprite('spark');
  const muzzle = sprite('muzzle');

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const pt of game.particles) {
    const life = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    if (pt.glow && pt.life <= 0.09) {
      drawSprite(ctx, muzzle, pt.x, pt.y, Math.max(18, pt.r * 3.4), life * 0.9, Math.atan2(pt.vy || 0, pt.vx || 1));
    } else if (pt.glow) {
      drawSprite(ctx, spark, pt.x, pt.y, Math.max(12, pt.r * 3.2), life * 0.82, game.time * 1.8);
    }
  }
  ctx.restore();

  ctx.save();
  for (const pt of game.particles) {
    if (pt.color !== '#3a322d' && pt.color !== '#3f3f46') continue;
    const life = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    const size = Math.max(18, pt.r * 4.2);
    drawSprite(ctx, smoke, pt.x, pt.y, size, life * 0.64, game.time * 0.45 + pt.x * 0.01);
  }
  ctx.restore();
}
