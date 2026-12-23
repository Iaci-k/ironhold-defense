# LAST FRONTIER: APOCALYPSE

A touch-first, isometric 3D open-world survival game served at `/survival/` from the existing Vercel project.

## Play
Open the Vercel preview or production site's `/survival/` path. No install is required.

## Controls
- iPad / touch: left joystick to move; Attack, Gather, Build actions; bottom bar for inventory, crafting, building, food, water and save.
- Keyboard: WASD or arrow keys to move, Space to attack, E to gather, I for inventory, C for crafting.
- Tap the ground to walk to a point. Tap a resource to select it, then Gather or walk close enough.
- Choose a structure in the Build menu, then tap an open spot in the world to place it.

## Survival loop
Explore a large procedural wilderness, collect wood, stone, scrap and meteor crystals, craft supplies, build a campfire/shelter/barricades, manage hunger and thirst, and fight mutants that emerge after dark. The day/night cycle and weather change while you play. Progress auto-saves locally and can also be saved from the HUD.

## Runtime
- Three.js via an import map, with an orthographic isometric camera.
- Existing project PixelFX adapter (`../src/pixel-vfx.js`) is lazy-loaded for pixel-art combat and collection effects. A lightweight canvas particle fallback remains active if the CDN is unavailable.
- World props and characters are lightweight procedural meshes; the game avoids bundling unverified model archives.
- The existing IRONHOLD homepage and game remain intact; this survival mode is an isolated route.

## Asset / compatibility notes
- The repository's Free Game Dev Assets file is a catalogue of third-party sources, not a binary asset pack. No linked art was copied into this page.
- The uploaded RevoltFX package targets PixiJS, while this route uses Three.js, so it is not mixed into the renderer.
- The TsubuNova upload could not be reliably extracted from its multipart ZIP in this workspace, so no unverified files from it are shipped here.
- Codixel's guide is an authoring workflow for reference-based pixel art; it is not a browser runtime. PixelFX is the runtime effect library used here.
