# Book App

Web-first book library + bookstore with a staged hardcover open. One shared engine, one live style.

- `shared/engine.js` — views (library spines, store covers, fullscreen shelf), the stage (open / close / flip), and the page components. `shared/engine.css` — engine styles + tokens. `shared/data.js` — catalog, statuses, links, libraries. `shared/textures.js` — baked spine/cover art.
- `styles/03-night-study.html` — **the only maintained style** (Night Study). The other four style pages still build but are abandoned: never republish or extend them.
- `node build.mjs` inlines shared CSS/JS + `assets/` into standalone `dist/*.html` (what gets published as the Night Study artifact).
- `tools/cdp.mjs` — headless-Chrome verification driver. See `.claude/skills/headless-verify`.

Rules live in `.claude/rules/`. Skills in `.claude/skills/` (`right-page-states`, `headless-verify`) document the patterns established so far — read the relevant one before touching the open book or shipping a visual change.
