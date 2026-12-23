import * as THREE from 'three';
import { loadVfxExportBundle, parseVfxExportManifest } from 'nixie-fx/export';
import { ThreeVfxRenderer } from 'nixie-fx/three';

const VFX_ROOT = 'https://raw.githubusercontent.com/azakhary/nixie-fx/main/examples/threejs/public/vfx/';

async function fetchJson(path) {
  const response = await fetch(new URL(path, VFX_ROOT));
  if (!response.ok) throw new Error('NixieFX asset failed: ' + path + ' (' + response.status + ')');
  return response.json();
}

function makeEmberTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  gradient.addColorStop(0, 'rgba(255,255,245,1)');
  gradient.addColorStop(.16, 'rgba(255,224,150,.98)');
  gradient.addColorStop(.42, 'rgba(255,139,54,.72)');
  gradient.addColorStop(.72, 'rgba(244,69,28,.2)');
  gradient.addColorStop(1, 'rgba(220,35,15,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/**
 * NixieFX Three.js runtime integration.
 * Uses the real exported "Digit Embers" particle definition from the
 * game-vfx-effects resource pack, but supplies a procedural cone as the
 * emission surface so the effect reads as rising campfire embers in-world.
 */
export async function createNixieVfx(scene, camera) {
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
  const effect = structuredClone(original);
  effect.timeline.duration = 120;
  effect.timeline.loop.enabled = false;
  for (const emitter of effect.emitters) {
    emitter.duration = 120;
    emitter.spawn.rate = 0;
    emitter.spawn.rateOverDistance = 0;
    emitter.spawn.bursts = [];
    emitter.maxParticles = Math.min(emitter.maxParticles || 320, 320);
  }

  const emberTexture = makeEmberTexture();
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
