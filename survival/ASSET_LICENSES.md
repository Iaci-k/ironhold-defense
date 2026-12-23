# LAST FRONTIER: APOCALYPSE — Third-party assets and runtime libraries

This document records the upstream sources used by the optional survival-game asset and rendering systems.

## CC0 3D models

### Nature & Countryside Low Poly Models
- Source: https://github.com/kayquer/nature-countryside-low-poly-3d-models
- Creator: Kayque Rotondo
- License: CC0 1.0 Universal
- Runtime models used: `broadleaf_tree.glb`, `pine_tree_tall.glb`, `dead_tree.glb`, `bush_green.glb`, `rock_large.glb`, `country_cabin.glb`.
- The upstream catalogue describes the models as glTF 2.0 binary files with embedded textures and mobile-friendly low polygon counts.

### Shooter Asset Library
- Source: https://github.com/Touhid-HZ/shooter-asset-library
- Model sources credited upstream: Kenney (kenney.nl) and Quaternius (quaternius.com).
- Model license: CC0, as stated by the upstream asset library's `LICENSE` and per-model manifest.
- Runtime models used: `k-graveyard-character-zombie.glb`, `q-toonshooter-character-soldier.glb`, `k-survival-campfire-pit.glb`, `k-survival-tent.glb`, `k-survival-barrel.glb`, and `k-car-ambulance.glb`.
- Only these individual files are requested at runtime; the full 3,300+ model archive is not downloaded.

CC0 permits use, modification and redistribution without requiring attribution. Credits are retained here as a courtesy and for traceability.

## Runtime libraries

| Library | Version | License | Purpose |
|---|---:|---|---|
| Three.js | 0.184.0 | MIT | 3D rendering and GLTF support |
| Yuka | 0.7.8 | MIT | Enemy steering and behavior |
| postprocessing | 6.39.6 | Zlib | Bloom, vignette and tone mapping |
| NixieFX | 0.1.25 | MIT | Optional Three.js particle effects |
| PixelFX | Project-pinned source | MIT | Pixel-style combat and interaction effects |

The optional libraries and model files are loaded independently. If an upstream CDN request fails, the game keeps its procedural character/world fallback or the native Three.js renderer instead of blocking the start screen.

## Runtime and device notes

- 3D models are fetched individually from jsDelivr's GitHub mirror.
- Model loading is asynchronous and does not gate the start button.
- The postprocessing pipeline uses no MSAA and falls back to the native renderer if initialization or rendering fails.
- The game retains the original static HTML/CSS/JavaScript deployment architecture; no large asset archive or new server runtime is required.
