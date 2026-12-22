# Ironhold Defense — Agent Instructions

## Game development skills
For any game-development task, load the `router` skill first and follow the skill it points to.

Installed GameDev Agent Skills are stored in `.agents/skills/`. The project uses HTML5 Canvas, vanilla JavaScript and CSS; preserve that stack unless the user explicitly asks to change it.

## Project safety
- Read the relevant source files before editing.
- Preserve existing gameplay, controls, save data and visual direction unless the requested change requires otherwise.
- Keep changes focused and mobile-friendly; test touch input and responsive layout.
- After gameplay changes, run a browser playtest where tooling permits and report what was actually verified.

## External asset catalog
- Consult `assets/catalog/free-game-dev-assets.json` and `docs/ASSET_SOURCES.md` before adding third-party game art, audio, fonts or VFX.
- The TMHSDigital catalog is a link-and-licence index; it does not contain the linked asset binaries. Never describe a source index as an installed asset pack.
- Verify the original creator's current licence before importing files; keep source and attribution notices with imported assets.
- Match camera projection and sprite grid to the isometric 2.5D renderer; do not mix top-down and isometric art without an explicit conversion.
- Prefer lightweight PNG atlases and compressed OGG audio for the iPad 9 target.
