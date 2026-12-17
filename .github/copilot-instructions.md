# GitHub Copilot Instructions for 3DHomeBuildAndView

## Project Structure
- `StandaloneApp/HomeBuilderStandalone.csproj`: .NET 9 WPF desktop host application.
- `StandaloneApp/PdfCadParser.cs`: C# vector PDF parser extracting geometry, texts, layers and scale.
- `StandaloneApp/wwwroot/bim-recognition.js`: Auto-BIM recognition of walls, columns and openings (tested in `tests/`).
- `StandaloneApp/wwwroot/floors.js`: Storey outline, slab openings and alignment between storeys (tested in `tests/`).
- `StandaloneApp/wwwroot/roof.js`: Roof planes, joining roofs, roof windows, knee windows and dormers, wall tops and window shapes under slopes (tested in `tests/`).
- `StandaloneApp/wwwroot/furniture.js`: Furniture catalogue and models (tested in `tests/`).
- `StandaloneApp/wwwroot/furniture-recognition.js`: Reading furniture from CAD plans (tested in `tests/`).
- `StandaloneApp/wwwroot/stairs.js`: Stair treads and reading stairs from CAD plans (tested in `tests/`).
- `StandaloneApp/wwwroot/rooms.js`: Rooms from CAD plans and from closed wall layouts (tested in `tests/`).
- `StandaloneApp/wwwroot/stats.js`: House, storey and room statistics and their CSV export (tested in `tests/`).
- `StandaloneApp/wwwroot/walk.js`: Walkthrough collisions and start position (tested in `tests/`).
- `StandaloneApp/wwwroot/project-snapshot.js`: Light project snapshots for undo and autosave (tested in `tests/`).
- `StandaloneApp/wwwroot/render-quality.js`: Choice of render resolution (tested in `tests/`).
- `StandaloneApp/wwwroot/measure.js`: Measuring, snapping and dimension lines (tested in `tests/`).
- `StandaloneApp/wwwroot/sun.js`: Position of the sun, sunrise and sunset, sunlit hours (tested in `tests/`).
- `StandaloneApp/ProjectStore.cs`: Project files, backups and autosave on disk.
- `StandaloneApp/MainWindow.xaml.cs`: WebView2 host and asynchronous JSON bridge.
- `StandaloneApp/wwwroot/mep.js`: Kinds of installation points, plan symbols, floor heating fields, points report (tested in `tests/`).
- `StandaloneApp/wwwroot/section.js`: Vertical section: cutting solids with a plane, fills, room heights, levels (tested in `tests/`).
- `StandaloneApp/wwwroot/outdoor.js`: Level of the terrain, plinth, grass around a basement, ground line of a section (tested in `tests/`).
- `StandaloneApp/wwwroot/paving.js`: Shapes of paved and green areas, paths and the strip around the house, cutting out the house and overlaps, kerbs (tested in `tests/`).
- `StandaloneApp/wwwroot/terrace.js`: Terraces, outdoor steps, garage ramps, rails and covers, with limits from the building regulations (tested in `tests/`).
- `StandaloneApp/wwwroot/garden.js`: Garden equipment catalogue (hot tubs, saunas, garden furniture, car), their models from boxes, service strips and plan symbols (tested in `tests/`).
- `StandaloneApp/wwwroot/fence.js`: Fences: runs, posts, gate openings, models, gate leaves, plan symbols and totals (tested in `tests/`).
- `StandaloneApp/wwwroot/plants.js`: Plant catalogue (trees, shrubs, grasses, hedges), growth with age, models from boxes, plan symbols and winter shade (tested in `tests/`).
- `StandaloneApp/wwwroot/terrain.js`: Sloped terrain from spot levels: Delaunay triangles, height at a point, cutting polygons along the triangles, contours (tested in `tests/`).
- `StandaloneApp/wwwroot/plot.js`: Plot boundaries, distances to them, building line, share of built-up and green area, and their recognition from a PDF plan (tested in `tests/`).
- `StandaloneApp/wwwroot/materials.js`: Catalogue of finishes with real pattern sizes, splitting wall faces, totals per material (tested in `tests/`).
- `StandaloneApp/wwwroot/drawing.js`: Printing in scale: sheets, plan symbols, outer dimensions, hidden-line removal, SVG in millimetres (tested in `tests/`).
- `StandaloneApp/wwwroot/app.js`: Core 3D engine (Three.js r160), wall drawing, openings, sectional garage doors, furniture, MEP, FPP walkthrough, and Auto-BIM modal canvas.
- `StandaloneApp/wwwroot/index.html`: Ribbon UI, options bar, Auto-BIM modal, HUD controls.

## Development Rules
- Keep JavaScript pure vanilla ES6+ without external npm bundlers.
- Ensure all Auto-BIM walls maintain strict orthogonal axes (Horizontal walls have identical Z coordinates; Vertical walls have identical X coordinates).
- Plan recognition must never invent elements without evidence on the drawing; opening type comes from its symbol, not its width. Run `node --test "tests/*.test.mjs"` after changes.
- Openings in walls support `WINDOW`, `DOOR`, and `GARAGE_DOOR`.
- Always verify JavaScript syntax using `Get-Content -Raw StandaloneApp/wwwroot/app.js | node --input-type=module --check`.
- Target .NET 9.0 on Windows x64.
- Do not commit `bin/` or `obj/` directories.
