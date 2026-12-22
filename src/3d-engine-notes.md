# IRONHOLD 3D rebuild

- Rendering: Three.js r180 from jsDelivr ES module CDN.
- Target: touch-first iPad and mobile browsers; capped pixel ratio, no realtime shadows, low-poly procedural geometry.
- 3D battlefield: orthographic tactical camera, 3D terrain, bunker/checkpoint dressing, procedural turrets, soldiers, vehicles, projectiles, and combat particles.
- Mint CC0 cut-outs are retained as perimeter scene dressing. The source integration supplies transparent PNG renders, not local GLB binaries. Playable turrets, squads, vehicles and the command citadel are native 3D meshes.
- Kenney Particle Pack textures are used for smoke and sparks when available; procedural particles remain the fallback.
- PixelFX effects are loaded dynamically and fall back cleanly if unavailable.
- Existing Canvas renderer, pathfinding and game simulation files are preserved for rollback/history; the new entry point is src/main.js.
