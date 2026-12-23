# LAST FRONTIER: APOCALYPSE — Asset & Library Credits

This project uses selected open-source runtime libraries and game assets. Assets are loaded on demand through the public jsDelivr CDN; the game keeps procedural fallbacks if an asset cannot load.

## 3D assets

### Shooter Asset Library
- Repository: https://github.com/Touhid-HZ/shooter-asset-library
- Gallery: https://touhid-hz.github.io/shooter-asset-library/
- Used categories: characters, enemies, buildings, nature, props, vehicles and weapons.
- The repository README and LICENSE state that the included GLB models and previews originate from CC0 packs by Kenney and Quaternius. CC0 1.0 permits reuse, modification and redistribution, including commercial use, without attribution; this project credits the source as a courtesy.
- Selected models currently used: soldier, zombie, skeleton, slime, campfire, tent, barrels, ambulance, industrial buildings, garbage/fire trucks, fence, food can and supply crates.

### Nature & Countryside Low Poly 3D Models
- Repository: https://github.com/kayquer/nature-countryside-low-poly-3d-models
- Author: Kayque Rotondo
- License: CC0 1.0 public domain.
- Selected models currently used: broadleaf/pine/dead trees, bushes, rocks and country cabins.

## Runtime libraries

- Three.js — https://github.com/mrdoob/three.js — MIT.
- Yuka — https://github.com/Mugen87/yuka — MIT; steering and game-AI behaviors with a lightweight fallback.
- postprocessing — https://github.com/pmndrs/postprocessing — Zlib; optional Bloom, Vignette and tone-mapping pipeline with native-renderer fallback.
- three-pathfinding — https://github.com/donmccurdy/three-pathfinding — MIT; researched as a future navmesh option, not currently included in the runtime.
- NixieFX — https://github.com/azakhary/nixie-fx — MIT; optional Three.js particle effects with fallback.
- PixelFX — https://github.com/8bit-games/pixelfx — MIT; optional 2D impact effects with fallback.

## Device/performance policy

- Only a curated subset of the asset catalog is requested; the full 3,309-model library is not downloaded.
- Optional imports and model loading fail gracefully so the game can still start on mobile Safari.
- The renderer uses capped pixel ratio and bounded particle counts for iPad-class devices.
- Asset availability and JavaScript syntax were checked during integration. A full interactive playtest on physical iPad hardware is still required.
