# Book App

Web-first book library + bookstore with a staged hardcover open. A zero-dependency static prototype: one shared engine (`shared/`), one maintained style (`styles/03-night-study.html`). See `CLAUDE.md` for conventions and `ARCHITECTURE.md` for the stack and staging plan.

## Deploy

**How the build works.** `node build.mjs` (Node 18+, no npm install) reads `styles/*.html` and inlines `shared/engine.css` and the three `shared/*.js` files into each page. It writes two outputs:

- `dist/*.html` — artifact pages: assets base64-inlined and the document skeleton stripped, for embedding as a Claude artifact. These stay committed.
- `dist/site/` — the deployable site: `index.html` (landing page, links Night Study only), `styles/*.html` as full standalone documents, and a copy of `assets/` that the pages reference relatively. Git-ignored; rebuilt on every deploy.

**Run it locally.**

```bash
node build.mjs
open dist/site/index.html            # works straight from the filesystem
# or serve it: python3 -m http.server 8765 -d dist/site
```

Note: opened straight from `file://`, Chrome treats the images as cross-origin and blocks the canvas that mirror-tiles the wood photo (a console `SecurityError`); the shelf falls back to the procedural wood. Served over HTTP (the local server above, or Vercel) it works as designed.

For development you can also serve the repo root and open `styles/03-night-study.html` directly — no build needed.

**Vercel.** `vercel.json` sets the build command (`node build.mjs`), the output directory (`dist/site`) and no framework preset. The one manual step is connecting this repo to a Vercel project in the dashboard (Add New → Project → import the repo; the settings are read from `vercel.json`). After that, every push to `main` deploys to production and every pull request gets a preview URL.
