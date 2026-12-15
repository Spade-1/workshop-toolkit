# Workshop Toolkit

Offline, ad-free workshop and handyman reference, built as an installable web app (PWA) for Android.

## Planned sections (v1)
- Drill and tap charts: metric coarse/fine, UNC/UNF, BSP/NPT, tap drill and clearance sizes
- Drill size conversions: fractional, number, letter, metric
- Thread reference: pitch, major/minor diameters, thread engagement
- Automotive table
- Welding settings: MIG, TIG, stick starting points

## Fiducial markers (added)
Workshop > Fiducial markers: size rule for a camera and altitude (presets for DJI Neo 2 and Galaxy S25 Ultra), true-size A3/A4/A5 sheets as PDF or SVG (AprilTag, ArUco, ChArUco, checkerboard, scale bar, stick gauge), a car layout, and `tools/marker_rectify.py` (OpenCV) to detect markers and correct perspective. Dictionaries are in `data/markers/dicts.json`, extracted from OpenCV 5.0. Auto mode takes a tag size (or a max block size) and picks the family, paper and QR; every sheet prints its settings and a QR of them (`js/views/qrcode.js` is the MIT-licensed qrcode-generator by Kazuhiko Arase). The layout tab suits any object (car presets from published specs in `data/markers/objects.json`): 4 tags, 2 ground, 1 top surface, 1 mid-height surface.

## V2 (planned)
- Cutting speed → RPM
- Bolt grades / identification, screw heads and drives
- Bar, tube and sheet metal weights
- Sheet metal gauges and bend allowance
- Counterbore / countersink sizes, drill point geometry
- Hardness conversion

## Data sources
Values are built from the relevant standards (ISO 261/724, ASME B1.1, BS EN 10226, ASME B1.20.1) and manufacturer data, cross-checked against reference charts. Discrepancies are flagged for review before inclusion.

## Structure (planned)
- `data/` – reference tables as plain JSON, separate from UI (portable to a native app later)
- `js/calc/` – pure calculation functions, no UI code
- `index.html`, `css/`, `js/` – plain HTML/CSS/JS, no framework

## Install
Open the GitHub Pages URL in Chrome on Android → menu → Install app.

## Adding a section
1. Add `js/views/<name>.js` (register with `WT.section`) and any `data/<folder>/*.json`.
2. Run `python3 tools/sync_assets.py`. It rewrites the offline file list in `sw.js` and the view `<script>` tags in `index.html` (only between the AUTO markers). `--check` reports without changing anything.
3. If one view needs another loaded first, add it to `LOAD_FIRST` in that script.
4. Register the tile in `js/app.js` (GROUPS and KW), then bump `VERSION` in `sw.js` last, after pulling and rebasing.
After a rebase conflict in `sw.js` or `index.html`, keep either side and rerun the script.
