import { TILE_SIZE } from './config.js';

// Mint free 3D model library — CC0 1.0 transparent renders.
// The PNG cut-outs are rendered from the source GLBs and loaded on demand.
// Remote images are decorative only: the game continues to render normally if Mint is offline.
const MINT_PNG = 'https://mint.gg/free-3d-models/png/';

const DEFINITIONS = [
  { id: 'bunker', slug: 'concrete-bunker', version: '2026-12-09', x: 7.55, y: 5.48, size: 150, layer: 1, label: 'Concrete Bunker' },
  { id: 'base', slug: 'army-base', version: '2026-12-09', x: 23.55, y: 5.45, size: 158, layer: 1, label: 'Army Base' },
  { id: 'checkpoint', slug: 'military-checkpoint', version: '2026-12-18', x: 3.55, y: 3.48, size: 132, layer: 1, label: 'Military Checkpoint' },
  { id: 'sandbags', slug: 'sandbag-wall-barricade', version: '2026-12-18', x: 27.55, y: 16.45, size: 128, layer: 1, label: 'Sandbag Wall Barricade' },
  { id: 'tank', slug: 'low-poly-tank', version: '2026-12-09', x: 4.55, y: 16.45, size: 112, layer: 1, label: 'Low Poly Tank' },
  { id: 'truck', slug: 'low-poly-army-truck', version: '2026-12-09', x: 27.55, y: 3.45, size: 112, layer: 1, label: 'Low Poly Army Truck' },
  { id: 'helicopter', slug: 'attack-helicopter', version: '2026-12-09', x: 11.55, y: 4.48, size: 112, layer: 2, label: 'Attack Helicopter' },
  { id: 'drone', slug: 'military-surveillance-drone', version: '2026-12-09', x: 19.55, y: 4.48, size: 92, layer: 2, label: 'Military Surveillance Drone' },
];

const imageCache = new Map();

function getImage(slug, version) {
  let image = imageCache.get(slug);
  if (image) return image;
  image = new Image();
  image.decoding = 'async';
  image.src = `${MINT_PNG}${slug}.png?v=${version}`;
  imageCache.set(slug, image);
  return image;
}

function drawGroundShadow(ctx, x, y, size, alpha = 0.2) {
  ctx.save();
  ctx.fillStyle = `rgba(25, 20, 15, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x + size * 0.04, y + size * 0.27, size * 0.36, size * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draw a small curated set of Mint CC0 3D renders as 2.5D battlefield set dressing.
 * Positions sit on existing non-walkable rock outcrops, so pathfinding/collision are unchanged.
 */
export function renderMintBattlefieldAssets(ctx, game) {
  for (const asset of DEFINITIONS) {
    const x = asset.x * TILE_SIZE;
    const y = asset.y * TILE_SIZE;
    const image = getImage(asset.slug, asset.version);
    if (!image.complete || !image.naturalWidth) continue;

    const size = asset.size;
    const bob = asset.id === 'drone' ? Math.sin(game.time * 1.7) * 5 : 0;
    const drawY = y + bob;
    drawGroundShadow(ctx, x, y + size * 0.12, size, asset.layer === 2 ? 0.12 : 0.2);

    ctx.save();
    if (asset.layer === 2) ctx.globalAlpha = 0.92;
    ctx.drawImage(image, x - size / 2, drawY - size / 2, size, size);
    ctx.restore();
  }
}

export const MINT_ASSET_CREDITS = DEFINITIONS.map(({ label, slug }) => ({
  name: label,
  source: `https://mint.gg/free-3d-models/${slug}`,
  png: `https://mint.gg/free-3d-models/png/${slug}.png`,
  license: 'CC0 1.0 Universal',
}));
