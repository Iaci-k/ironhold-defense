# Free 3D Model Library

This project now tracks Mint's free 3D model library as an approved asset source.

- Upstream: https://github.com/mintdotgg/free-3d-models
- Live catalog: https://mint.gg/free-3d-models/catalog.json
- Browser library: https://mint.gg/free-3d-models
- License: CC0 1.0 Universal for the catalogued models and catalog data. See the upstream LICENSE before importing any asset.

## How to use it in IRONHOLD: Sector 7

IRONHOLD currently renders its tactical 2.5D battlefield with HTML Canvas. The library's models are static GLB/glTF assets, so they are **not automatically rendered by the current game** and this reference does not add a 3D runtime or change gameplay.

1. Browse the catalog and choose only the models needed for a specific game feature (for example: ruined buildings, barriers, vehicles, crates, rocks, or terrain props).
2. Download the selected GLB from its Mint model page.
3. Keep selected files under `public/assets/models/` (or the project's existing public asset directory) and record the model name, source URL, and license in `assets/credits/ASSET_CREDITS.md`.
4. For the existing Canvas renderer, render the GLB to transparent PNG sprite sheets at the required isometric camera angle (prefer Blender) and place the resulting images in the game's sprite directory. This preserves the current renderer and avoids adding a heavy 3D dependency.
5. If a future feature needs live 3D objects, evaluate a small Three.js/glTF loader separately and lazy-load only the models used in that scene.

## Performance rules

- Do not download or bundle the entire catalog.
- Prefer low-poly assets and check triangle count, texture size, and file size before importing.
- Reuse materials and textures where possible; compress textures and create sprite atlases for Canvas use.
- Keep large GLB files out of the initial game load; load assets only when their scene or build menu needs them.

## License note

The upstream project states that its listed models and catalog data are dedicated under CC0 1.0. Verify the model's catalog entry and upstream license when selecting assets. Mint's website/application code is not included in the CC0 dedication.
