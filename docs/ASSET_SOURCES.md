# Free Game Dev Assets — IRONHOLD integration

This project now includes a curated local index of the **TMHSDigital/Free-Game-Dev-Assets** catalog at `assets/catalog/free-game-dev-assets.json`.

Upstream:
- Repository: https://github.com/TMHSDigital/Free-Game-Dev-Assets
- Browser catalog: https://tmhsdigital.github.io/Free-Game-Dev-Assets/
- Catalog metadata licence: CC0-1.0

## Important: this is a catalog, not an asset bundle

The upstream project explicitly links to creators' download pages and does not rehost third-party PNG, WAV, OGG, GLB or other asset files. This integration therefore installs a curated source index and licence/projection notes, **not the binary packs themselves**. Download each pack from its creator page before adding its files to the game.

## Shortlist for this game

| Source | Use | Projection / format | Licence |
| --- | --- | --- | --- |
| [Kenney Tiny Town](https://kenney.nl/assets/tiny-town) | Isometric environment dressing | isometric 3/4, 16×16 PNG | CC0 |
| [Ninja Adventure](https://pixel-boy.itch.io/ninja-adventure-asset-pack) | Isometric sprite/tileset reference; filter for style | isometric 3/4, 16×16 PNG/WAV | CC0 |
| [Urizen 1Bit](https://vurmux.itch.io/urizen-onebit-tileset) | Isometric tile reference; monochrome style | isometric 3/4, 12×12 PNG | CC0 |
| [Kenney UI Pack](https://kenney.nl/assets/ui-pack) | HUD and interface pieces | flat 2D PNG | CC0 |
| [Kenney Particle Pack](https://kenney.nl/assets/particle-pack) | Sparks, glows and impact particles | PNG | CC0 |
| [Kenney Smoke Particles](https://kenney.nl/assets/smoke-particles) | Smoke and explosion frames | PNG | CC0 |
| [Kenney Sci-fi Sounds](https://kenney.nl/assets/sci-fi-sounds) | Weapon/engine/electronic SFX | OGG/WAV | CC0 |
| [Kenney Impact Sounds](https://kenney.nl/assets/impact-sounds) | Combat impacts | OGG/WAV | CC0 |
| [Kenney UI Audio](https://kenney.nl/assets/ui-audio) | UI feedback | OGG/WAV | CC0 |
| [Kenney Tiny Battle](https://kenney.nl/assets/tiny-battle) | Tactical marker reference only | top-down 16×16 PNG | CC0 |

## Imported assets currently used in-game

- **Kenney Particle Pack 1.1** — `smoke_03.png`, `spark_07.png`, `muzzle_01.png` are loaded from the upstream mirror through jsDelivr at runtime by `src/kenney-vfx.js`. The renderer keeps its existing procedural particles as a fallback if the CDN is unavailable. Source: https://github.com/Calinou/kenney-particle-pack/tree/master/addons/kenney_particle_pack. Licence: CC0-1.0; the original licence text is preserved at `assets/credits/KENNEY_PARTICLE_PACK.txt`. This is a runtime CDN integration, not a vendored local binary copy.

- **Kenney Sci-fi Sounds** — selected OGG samples for bullet, cryo, electric/rail shots and explosions are loaded after the first user gesture by `src/audio.js`. The procedural Web Audio synthesizer remains the fallback, and the selected samples are throttled to avoid audio overload on iPad. Source mirror: https://github.com/GeorgeQLe/assets-sfx-combat/tree/main/assets/kenney/sci-fi-sounds/Audio. Pack licence: CC0-1.0; original creator is Kenney. The notice is preserved at `assets/credits/KENNEY_SCI_FI_SOUNDS.txt`.

## Import rules

1. Keep the existing Canvas renderer and touch-first controls. Do not add a new game engine for these assets.
2. Match `isometric_3_4` art with the isometric battlefield. Do not place `top_down` or `side_scroller` sprites directly into the angled world without a deliberate reprojection or a separate UI/minimap use.
3. Preserve source pack folders and include the source's licence/credits file alongside imported assets.
4. Keep a per-file provenance note in the asset manifest. A catalog-level CC0 licence applies only to the catalog metadata, not automatically to linked art.
5. For CC-BY or other attribution licences, add the exact creator credit and licence notice before using the asset. Re-check the creator's live terms at download time.
6. Optimize large sheets for iPad 9: atlas related sprites, avoid oversized textures, preload only needed assets, and use Canvas draw calls efficiently.
7. Do not overwrite existing procedural terrain, combat effects or UI until the imported replacement has been visually checked in-game.

## Suggested next import order

1. Smoke and particle textures for combat readability.
2. Impact/weapon/UI sound packs.
3. Isometric environment props that match the current military art direction.
4. HUD artwork only after confirming it improves readability on iPad.

The upstream catalogue's starter stacks are recommendations for different game genres/engines; they are not a drop-in install for this HTML5 Canvas project. Always read the linked entry and the source's current licence before shipping.

## Optional live catalogue MCP

The repository root includes `.mcp.json`, which exposes the upstream `free-game-dev-assets` MCP server to MCP-compatible coding clients. It provides catalogue search, entry lookup, licence checks and starter-stack lookup. It is a development-time assistant integration; it does not download or bundle third-party assets into the deployed game.
