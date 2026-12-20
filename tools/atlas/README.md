# Rebuilding the Momo art kit

The [finished kit](../../swag/README.md) is self-contained. The build reads the JSON, artwork, reference cutouts and fonts beside this file. It runs without a game server, browser or sibling game checkout. From the repository root, use Python 3.10+ with ReportLab 4.

```sh
python3 -m pip install 'reportlab>=4,<5'
python3 tools/build_art.py
python3 tools/build_art.py --list
python3 tools/build_art.py --out review --sheets meadow jungle home bond
python3 tools/build_art.py --out individual --separate
python3 tools/make_world_map.py --preview map.png
python3 tools/make_world_map.py --tabloid
```

The default destination is `swag/`. A custom selection becomes `selection.pdf` in the requested order. Only the optional map PNG preview uses Poppler’s `pdftoppm`.

## Art direction

- Edit `boards.json` to change titles, notes, labels, six proposed RGB colors or routes. The keys match the game level IDs. Keep 15 studies in binder order for the 3 × 5 color script. Artwork in `art/` consists of original concept studies generated with the project’s Momo designs. Each panorama is a 1254 × 415 JPEG. Replace a painting under the same name and rebuild.
- `team.py` lays out the binder and wall sheet. `chart.py` draws the map around the 4 × 4 miniature plate. For a route change, edit both the board destinations and trail geometry. A dotted path means a playable secret exit. Ice World and Ruby Mine have one each. The custom Lava Run and Deep Sea scripts only emit normal wins even though the older data still has extra destinations.
- The two playtest bookends use the design from `first-steps-meadow` at `1d0f465` and `leaf-day-homecoming` at `bd6fc85`. Game cutouts in `refs/` are a pinned snapshot. To refresh them after sprite changes, run `node tools/atlas/refresh.cjs` with Node 20+ and Sharp available. It prefers the working tree, then reads the two commits for absent bookend sheets. A shallow checkout needs those commits locally for this optional step. The shipped kit and ordinary build need neither.
- `studio.html` is the browser template. The build embeds the panoramas, routes, Fraunces font and its license in the standalone HTML. The PDF faces are Fraunces (54 pt optical size, weight 780, softness 60, wonky axis on) and Adobe Source Sans 3. See the OFL notices in `fonts/`.
- Run `node tools/check_art.cjs` with Playwright and Chromium after building. Pass an alternate output folder as the first argument. Set `CHROMIUM_PATH` for a system Chromium. This checks the route graph against the level data and tests printing and reopening a custom selection offline.
