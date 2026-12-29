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
