# Nookat-city — Nooqat Drive

An original browser-based driving simulator of Nookat, Kyrgyzstan, based on actual OpenStreetMap geometry. **Version 0.5** is the playable baseline for collaboration between ChatGPT and Claude Code.

## Run locally

No package installation or API keys are needed. Use Python 3:

```bash
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000/ in a modern browser. Do not open index.html directly from the filesystem, because ES modules and map loading require HTTP. Use a browser with WebGL for full 3D rendering; compatibility Canvas rendering is automatic otherwise.

- WASD / arrow keys: drive; Space: brake; C: switch among four cameras; V: cockpit; M: map; T: taxi; N: day/night; R: reset to road.
- Touch driving controls are available on mobile. Landscape is recommended.
- Taxi fares are virtual game money. Progress is saved in the browser.

## Project layout

- `dist/index.html`, `dist/style.css`: Uzbek UI.
- `dist/game.js`: map geometry, scenes, rendering, driving, navigation, taxicab missions.
- `dist/traffic.js`: vehicles, pedestrians and signal simulation.
- `dist/cockpit.js`: live photo-composite driver view, steering wheel, instruments, GPS and rearview mirror.
- `dist/nookat-map.json`: local-coordinate OSM-derived data (309 roads, 3,621 mapped building footprints, 64 named places).
- `dist/assets/`: photographic textures and original AI-generated assets; archival bazaar photo.
- `dist/three.module.js`, `dist/THREE-LICENSE.txt`: vendored Three.js r160 (MIT).
- `extract_map.py`, `enrich_map.py`: scripts used to prepare the map from /tmp/nookat.osm; do not run them casually over the curated dataset.

## Validate

```bash
node --check dist/game.js
node --check dist/traffic.js
node --check dist/cockpit.js
python3 -m json.tool dist/nookat-map.json > /dev/null
```

After changes, test startup, both rendering modes where available, all four cameras, movement, collisions, navigation, traffic, taxi pickup/drop-off and the mobile layout. There are no network dependencies at runtime other than the initial static file loads.

## Contributors and collaboration

Keep the main branch playable. Make features on separate branches and open pull requests. See AGENTS.md (shared project instructions) and CLAUDE.md (Claude Code instructions). The existing owner-private hosted prototype remains separate from this GitHub repository: GitHub commits do not automatically deploy to that site.

## Map and imagery attribution

- OpenStreetMap contributors, ODbL 1.0: https://www.openstreetmap.org/copyright
- Source map downloaded 2026-12-29: https://api.openstreetmap.org/api/0.6/map?bbox=72.602,40.252,72.634,40.28
- The derived map JSON is under ODbL 1.0. Estimated heights, appearances, additional crossings and traffic behavior are illustrative.
- Central market parcel is from OSM. The 2011 archival photograph of the market gate is by Betta27, public domain: https://commons.wikimedia.org/wiki/File:Nookat_the_bazar.JPG. Modern facade and market details are approximate, not a current architectural survey.
- Original generated cockpit, wheel, tree and texture atlas are not exact reproductions of a production vehicle or a proprietary game.
- Three.js r160: MIT license; see dist/THREE-LICENSE.txt.

## v0.6 — photographic-style graphics
- Original AI-generated visual atlases for vehicles, pedestrians, building facades, and mountain skyline. These are illustrative, not verified current photographs or surveyed models of specific locations.
- View-dependent sprites in Canvas; WebGL maintains near-field 3D actors and uses photo-style distant actors. Existing cockpit, taxi, actual OSM geometry, and pedestrian/traffic logic remain intact.
- WebP assets replace PNG loading at runtime without removing the original sources. Static decorative geometry is batched, and lane markings stop short of multi-road junctions.
- Physics and traffic logic (including collision and yielding issues from the v0.5 review) are separate work. Pedestrian sprites have limited poses and the mountain panorama is not geographically surveyed.

### v0.7 — mobile driving and collision update
- Multi-pointer driving, cancellation/blur recovery and iOS long-press selection suppression.
- Steering uses a wheelbase-based model with capped lateral acceleration; service braking is gradual, reverse engages after a short hold, shoulder deceleration is progressive.
- Player collision checks use the whole oriented car body against mapped building polygons, NPC bodies and pedestrians. Traffic has basic junction priority and stops with its front bumper behind the signal line.
- Very narrow roads remain accessible to the player but are excluded from NPC routes to avoid opposing traffic deadlock. Junction markings are trimmed more generously and the taxi panel can be collapsed without cancelling the fare.
- Regression tests: `node --test tests/physics.test.mjs` (8 tests). Canvas browser smoke-test: exterior, cockpit, keyboard acceleration, on-screen gas, taxi order and compact panel. Real iOS multi-touch and WebGL were not verified. This is still an approximate map-based simulator, not a geographically surveyed or AAA-quality scene.

### v0.8 — photographic streets and premium cabin
- Nine original photo-style facade tiles (plaster, brick, gates, shops, and two-story commercial/residential surfaces), selected deterministically by mapped category and approximate height. Existing named landmark models and the OSM footprint data are unchanged.
- New asphalt, block-paver, gravel and sparse-grass materials. Where OSM specifies compacted, sand or other unpaved surfaces, the simulated road finish now follows that tag. Decorative sidewalks, curbs and lamps on major streets are illustrative, leave junctions clear, and do not alter the driving graph.
- A premium leather/wood/metal cockpit option alongside the classic cabin; existing functional instrument dials, wheel, mirror and live navigation retained. The rearview illustration remains a simplified secondary rendering.
- A more detailed chase-view sedan image in Canvas; WebGL retains its volumetric car with reflective materials. All new photo-style content is AI-generated (not survey photos); specific real vehicle make/model is not asserted.
- Sources and geographic accuracy: original OpenStreetMap attribution and archived bazaar photo remain; shop facades and exact street furniture are not field-verified. No game or proprietary 3D assets were copied.
- Run regression suite: `node --test tests/*.test.mjs` (12 tests).

- GitHub stores the four new generated WebP assets as .webp.b64 because the connected GitHub client accepts UTF-8 text. The image loader falls back to decoding these assets directly when .webp is absent. The deployed build uses normal binary WebP files. For local materialization, run `python materialize_v08.py` from the repository root (optional).

### v0.9 — animated living streets
- Two original four-frame walking atlases with front, rear and side views. Walking phases follow traveled distance; pedestrians pause at red crossings or when blocked. Six photographed-style foliage types and shop/market imagery are illustrative, not verified current photos.
- Traffic turning indicators, wheel rotation in volumetric cars, driver-operated signals (Q/E/H or on-screen controls), and wind animation in Canvas. Toggle optional rain with B or Settings; the wet-road appearance, moving drops and cockpit wipers are visual effects, not a change to traction. Map, named landmarks, taxi and physics are retained.
- The existing photo-based scenery remains an approximation. The atlases are original generated images, not copied game assets. Run `node --test tests/*.test.mjs`.

- GitHub uses .webp.b64 for the four new assets. The game automatically loads them; optionally run `python materialize_v09.py` from the repository root.
- Verified 16 Node regression tests and Canvas browser driving/cockpit/rain/signals. WebGL and real iOS devices need additional testing.

### v0.10 — four model-specific vehicles
- Select a Daewoo Matiz M150, Nexia N150, Lexus RX 350 (2017), or Hyundai Palisade (2021) before driving or when stopped. Each has six original AI-generated exterior views, a dedicated dashboard, steering wheel, cabin instruments, and model-tuned dimensions, acceleration, braking, gears, wheelbase and suspension. The illustrations are approximations, not manufacturer CAD or surveyed photographs.
- Traffic uses these models as well as the existing generic minivan. Canvas utilizes view-dependent photo sprites and animated side wheels; WebGL uses photo-style chase/distant sprites and simplified near-field volumetric cars with turning wheels. Tachometer, speedometer, rear-view mirror, indicators and SUV navigation screens respond to play. The map, pedestrians, weather and taxi gameplay are retained.
- The browser can use compressed WebP directly or, for a UTF-8-only source transfer, decode the same .webp.b64 assets. Model parameters are game tuning, not verified manufacturer data. Run `node --test tests/*.test.mjs`.

### v0.11 — volumetric vehicle upgrade
- Model-specific original 3D body meshes for Matiz, Nexia, Lexus RX and Palisade, with orthographic front/side/rear texture projection. No camera-facing vehicle sprites in either renderer.
- Wheel arches, independent wheels with speed-driven rotation and front steering, body suspension, and contact shadows. Brake lights and turn indicators remain live.
- Continuous curved NPC lane transitions through junctions, tangent-aligned heading, smoother acceleration/deceleration, and speed-dependent player wheel angles.
- Canvas mobile rendering targets up to 30 fps and reduces pixel density on non-high quality.
- Existing cockpit images, map, taxi, night/rain and controls preserved. These are original approximations, not manufacturer CAD or scanned meshes; mobile framerate depends on device.

### v0.12 — curved model surfaces
- Four independently sculpted vehicle profiles use continuously curved longitudinal cross-sections, rounded plan corners, shaped wheel arches, crowned roofs and tapered cabins rather than flat rectangular panels.
- Realistic original roof, front/rear glass, bonnet and trunk panels have their own UV mappings. Smooth shared vertex normals are used in the WebGL renderer; the Canvas renderer uses the same geometry with distance-adaptive detail and texture-matched seams.
- Rounded tire shoulders, wheels positioned inside the fenders, and smaller curved mirrors improve the exterior silhouette. Existing driving physics, map, taxi and cockpit remain intact.
- These are custom game-quality approximations, not exact manufacturer CAD models.
