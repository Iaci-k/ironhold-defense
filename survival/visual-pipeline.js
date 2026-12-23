export async function createCinematicPipeline(renderer, scene, camera, THREE) {
  const previousToneMapping = renderer.toneMapping;
  try {
    const fx = await import('postprocessing');
    const composer = new fx.EffectComposer(renderer, { multisampling: 0 });
    const renderPass = new fx.RenderPass(scene, camera);
    const bloom = new fx.BloomEffect({
      intensity: 0.82,
      luminanceThreshold: 0.72,
      luminanceSmoothing: 0.16,
      mipmapBlur: true,
      levels: 5,
      radius: 0.68
    });
    const vignette = new fx.VignetteEffect({ offset: 0.42, darkness: 0.34 });
    const tone = new fx.ToneMappingEffect({ mode: fx.ToneMappingMode.ACES_FILMIC });
    const effectPass = new fx.EffectPass(camera, bloom, vignette, tone);

    composer.addPass(renderPass);
    composer.addPass(effectPass);
    renderer.toneMapping = THREE.NoToneMapping;
    composer.setSize(window.innerWidth, window.innerHeight);

    return {
      render(delta) { composer.render(delta); },
      resize(width, height) { composer.setSize(width, height); },
      dispose() {
        try { composer.dispose(); } catch {}
        renderer.toneMapping = previousToneMapping;
      },
      name: 'Bloom + Vignette + ACES'
    };
  } catch (error) {
    renderer.toneMapping = previousToneMapping;
    console.warn('[Survival visuals] Postprocessing unavailable; native renderer retained.', error);
    throw error;
  }
}
