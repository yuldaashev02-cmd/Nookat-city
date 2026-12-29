# Nookat-city shared development instructions

Nookat-city / Nooqat Drive is an original driving simulator for Nookat, Kyrgyzstan. The owner wants recognizable local streets and shops, realistic graphical fidelity, usable mobile controls and taxi simulation. Preserve the mapped road network and existing gameplay.

- Keep work on focused feature branches; avoid concurrent work in the same files. Use a PR, clearly list changes, checks and remaining flaws. Do not overwrite other contributors' work or force-push main.
- Preserve the existing OSM attribution and archival photo source. Distinguish verified geometry from estimated facades and other simulated details. Do not invent confirmed landmarks or copy proprietary game assets.
- Keep the buildless browser app functional. No network/API credentials are required. Never commit secrets, account credentials, internal hosting config, or user private data.
- Start with README.md, then inspect dist/game.js (scene, navigation, spawn, vehicle, taxi), dist/traffic.js (NPCs and lights) and dist/cockpit.js (driver camera). Test the requested feature and regression-check the main flows.
- Test both keyboard and touch controls. Validate JS syntax and map JSON. Use WebGL when available; preserve the Canvas compatibility fallback. Report if either renderer could not be tested.
- UI language: Uzbek (Latin), with original mapped local street and place names. Keep the owner-private hosted game separate; deployment requires an explicit publishing step.
