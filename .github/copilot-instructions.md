# GitHub Copilot Instructions for 3DHomeBuildAndView

A Windows CAD/BIM app: a thin .NET 9 WPF host with WebView2 running a Three.js r160 engine (`StandaloneApp/wwwroot/`).

**Read [`CLAUDE.md`](../CLAUDE.md) before changing code.** It is the only up-to-date description of the modules, the host–JS bridge, the state model and the Auto-BIM pipeline. Working rules are in [`AGENTS.md`](../AGENTS.md).

## Development Rules
- Keep JavaScript pure vanilla ES6+ without npm packages or bundlers.
- Auto-BIM walls are strictly orthogonal (horizontal walls have equal Z coordinates, vertical walls equal X); hand-drawn walls may have any angle.
- Plan recognition must never invent elements without evidence on the drawing; the opening type comes from its symbol, not its width.
- Never hardcode CAD layer names from a specific drawing.
- UI labels, log messages and documentation are in Polish.
- After changes run `node --test "tests/*.test.mjs"`, and check `app.js` with `Get-Content -Raw StandaloneApp/wwwroot/app.js | node --input-type=module --check`.
- Do not commit `bin/` or `obj/` directories.
