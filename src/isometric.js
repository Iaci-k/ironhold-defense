// Isometric projection shared by rendering, camera controls and touch hit-testing.
export const ISO_COS = Math.SQRT1_2;
export const ISO_SIN = Math.SQRT1_2 * 0.5;
const ISO_INV_Y = Math.SQRT2;

export function worldToIso(x, y) {
  return { x: (x - y) * ISO_COS, y: (x + y) * ISO_SIN };
}

export function isoDeltaToWorld(x, y) {
  return {
    x: ISO_COS * x + ISO_INV_Y * y,
    y: -ISO_COS * x + ISO_INV_Y * y,
  };
}

export function screenDeltaToWorld(dx, dy, zoom = 1) {
  return isoDeltaToWorld(dx / zoom, dy / zoom);
}

export function applyIsometricCamera(ctx, game, width, height) {
  const cameraIso = worldToIso(game.camera.x, game.camera.y);
  ctx.translate(
    width / 2 + game.camera.shakeX - cameraIso.x * game.camera.zoom,
    height / 2 + game.camera.shakeY - cameraIso.y * game.camera.zoom
  );
  ctx.scale(game.camera.zoom, game.camera.zoom);
  ctx.transform(ISO_COS, ISO_SIN, -ISO_COS, ISO_SIN, 0, 0);
}
