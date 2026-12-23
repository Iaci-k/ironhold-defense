import * as THREE from 'three';

const VFX_ROOT = 'https://raw.githubusercontent.com/azakhary/nixie-fx/339c1eca1e3c414c133934dfbddc09ec192952a8/examples/threejs/public/vfx/';

async function fetchJson(path) {
  const response = await fetch(new URL(path, VFX_ROOT));
  if (!response.ok) throw new Error('NixieFX asset failed: ' + path + ' (' + response.status + ')');
  return response.json();
}

/**
 * NixieFX Three.js runtime integration.
 * Uses the real exported "Digit Embers" particle definition from the
 * game-vfx-effects resource pack, but supplies a procedural cone as the
 * emission surface so the effect reads as rising campfire embers in-world.
 */
export async function createNixieVfx(scene, camera) {
  // Load the optional VFX runtime lazily. If a CDN/import-map request fails
  // (especially on mobile Safari), the main game remains fully playable.
  const [{ loadVfxExportBundle, parseVfxExportManifest }, { ThreeVfxRenderer }] = await Promise.all([
    import('nixie-fx/export'),
    import('nixie-fx/three'),
  ]);
  const rawManifest = await fetchJson('manifest.json');
  const manifest = parseVfxExportManifest(rawManifest);
  const effectsByPath = Object.fromEntries(await Promise.all(
    manifest.effects.map(async entry => [entry.path, await fetchJson(entry.path)])
  ));
  const bundle = loadVfxExportBundle(
    { manifest: rawManifest, effectsByPath },
    { requiredBackend: 'three3d', requiredEffectIds: ['digit-embers'] }
  );
  const original = bundle.effectsById.get('digit-embers');
  if (!original) throw new Error('NixieFX bundle is missing digit-embers.');

  // This sample is a one-shot burst. Remove its editor-authored initial burst
  // schedule because the game triggers each burst at an actual world event.
  const effect = JSON.parse(JSON.stringify(original));
  effect.timeline.duration = 120;
  effect.timeline.loop.enabled = false;
  for (const emitter of effect.emitters) {
    emitter.duration = 120;
    emitter.spawn.rate = 0;
    emitter.spawn.rateOverDistance = 0;
    emitter.spawn.bursts = [];
    emitter.maxParticles = Math.min(emitter.maxParticles || 320, 320);
  }

  const emberTexture = await new THREE.TextureLoader().loadAsync(new URL('textures/glow.png', VFX_ROOT).toString());
  emberTexture.colorSpace = THREE.SRGBColorSpace;
  const textureProvider = {
    getTexture() { return emberTexture; },
  };
  const vfx = new ThreeVfxRenderer({
    scene,
    camera,
    textureProvider,
    captureDebugTransforms: false,
  });
  const emissionGeometry = new THREE.ConeGeometry(.42, .78, 8, 1, false);
  const active = [];
  let seed = 0x41f20a;

  function spawn(position, count = 28) {
    if (!position || active.length >= 5) {
      if (active.length >= 5) {
        const oldest = active.shift();
        vfx.removeEffect(oldest.instance, true);
      }
      if (!position) return;
    }
    const instance = vfx.createEffect(effect, {
      autoStart: false,
      seed: (seed = (seed * 1664525 + 1013904223) >>> 0),
      position: [position.x, position.y, position.z],
    });
    instance.setEmissionGeometry('embers', emissionGeometry);
    instance.setTransform({ position: [position.x, position.y, position.z] });
    instance.emitBurst('embers', { count: Math.max(6, Math.min(64, count)) });
    active.push({ instance, life: 2.8 });
  }

  function update(dt) {
    vfx.update(dt);
    for (let i = active.length - 1; i >= 0; i--) {
      active[i].life -= dt;
      if (active[i].life <= 0 || !active[i].instance.isActive) {
        vfx.removeEffect(active[i].instance, true);
        active.splice(i, 1);
      }
    }
  }

  function destroy() {
    for (const item of active) vfx.removeEffect(item.instance, true);
    active.length = 0;
    vfx.destroy();
    emissionGeometry.dispose();
    emberTexture.dispose();
  }

  return { spawn, update, destroy, get stats() { return vfx.stats; } };
}
