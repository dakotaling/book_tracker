---
name: headless-verify
description: |
  Verify visual and motion changes to the book app headlessly with `tools/cdp.mjs` (Chrome
  DevTools Protocol): open a book, drive states, screenshot, sample frame times, trace hotspots,
  and compose a side-by-side for review. Use when: any change to the shelf, store, stage, pages
  or mobile sheet, before republishing the Night Study artifact, or when asked to "show me" a
  state. No browser extension is available — this is the only way to see the app.
---

# Headless verification

## Setup
```bash
(python3 -m http.server 8765 > /dev/null 2>&1 &)      # from the REPO ROOT — serving elsewhere gives 404s and fake-perfect numbers
mkdir -p "$SCRATCH/shots"; export SHOTS="$SCRATCH/shots"
node tools/cdp.mjs http://127.0.0.1:8765/styles/03-night-study.html <prefix> '<steps json>'
```
Steps: `{eval}`, `{wait:ms}`, `{shot:"name"}`, `{viewport:[w,h]}` (<800 wide = mobile), `{sweep:[x1,y,x2,ms]}`, `{click:[x,y]}`, `{traceStart:1}` / `{traceStop:1}`. Evals share one global scope — wrap in an IIFE. Always start with `localStorage.clear()` and wait for `document.fonts.ready`. Then **Read every screenshot** — the point is to look.

## Selectors that work
- Library spines: `#view-library .spine-img[aria-label="Title by Author"]` (baked canvases). Store books: `#view-store .book`. `Engine.setView('store'|'library')`, `Engine.closeBook()`.
- Open book right page: `#stage .leaf-front .pg` (plain `.pg.printed` also matches the reviews page underneath). Pills: `.pill`, disclosure: `.disclose`. Rating: `.rate .stars`.
- Mobile sheet tabs: `#sheet [role=tab]` ("About", "Get it", "Reviews").
- Desk views (`#view-desk`, one sheet, two panes): picker input `.find`, rows `.lib-row[data-id=<lib>]`, confirmation `.confirm` (`.chosen`, `.name-in`, `.btn-brass`), card `#pane-card .lcard` (click = turn), empty state `.lcard.ghost`. `Engine.setView('onboard'|'card')`.
- **First run lands on the picker**: after `localStorage.clear()` the view is `onboard`, not `library`. `Engine.setView('store'|'library')` still works from there; to start with a library set, `localStorage.setItem('bookapp:onboarded','true'); localStorage.setItem('bookapp:lib','"brooklyn"')` before reload. With no `bookapp:lib` the pocket's Borrow card is the dashed `.pk.unset` "Set a library".

## Recipes
Off-shelf → set status → on-shelf (one run, ~2.8 s per open):
```json
[{"eval":"localStorage.clear(); document.fonts.ready.then(()=>1)"},{"wait":1200},
 {"eval":"Engine.setView('store');1"},{"wait":1200},
 {"eval":"document.querySelector('#view-store .book').click();1"},{"wait":2800},{"shot":"off"},
 {"eval":"(()=>{document.querySelector('#stage .leaf-front .pg .disclose').click();return 1})()"},{"wait":500},{"shot":"off-more"},
 {"eval":"(()=>{[...document.querySelectorAll('#stage .leaf-front .pg .pill')].find(x=>x.textContent.trim()==='Finished').click();return 1})()"},
 {"wait":300},{"shot":"mid"},{"wait":800},{"shot":"on"}]
```
Frame-time sample during an open (report avg / max / frames over 20 ms; anything over ~25 ms max or several over 20 is a regression):
```js
window.__fr=[]; window.__t=performance.now(); const f=()=>{const n=performance.now(); __fr.push(n-__t); __t=n; if(__fr.length<150) requestAnimationFrame(f)}; requestAnimationFrame(f); /* then click the book */
// later: (()=>{const a=__fr.slice(2); return {frames:a.length, max:Math.max(...a), over20:a.filter(x=>x>20).length, avg:a.reduce((p,c)=>p+c,0)/a.length}})()
```
Hover sweep on the library: `{"sweep":[200,520,1240,5000]}` with the same sampler; add `traceStart`/`traceStop` around it to get the per-category summary and the longest task's children.

Side-by-side for review: write a small HTML page with the two shots in a 2-column grid, then `node tools/cdp.mjs file://…/compare.html cmp '[{"viewport":[2000,680]},{"wait":800},{"shot":"side-by-side"}]'` and send it with SendUserFile. No ImageMagick/PIL on this machine.

Picker → card handoff (one run):
```json
[{"eval":"localStorage.clear(); location.reload(); 1"},{"wait":2500},{"eval":"document.fonts.ready.then(()=>1)"},{"wait":1200},{"shot":"onboard"},
 {"eval":"(()=>{document.querySelector('.lib-row[data-id=brooklyn]').click();return 1})()"},{"wait":1100},{"shot":"confirm"},
 {"eval":"(()=>{document.querySelector('.name-in').value='Reader';document.querySelector('.btn-brass').click();return 1})()"},{"wait":450},{"shot":"handoff-mid"},{"wait":900},{"shot":"card"},
 {"eval":"(()=>{document.querySelector('.lcard').click();return 1})()"},{"wait":800},{"shot":"card-back"}]
```

## Checklist before republishing
- [ ] Picker (empty, a ZIP, a name), confirmation, handoff mid-frame, card front/back, empty card state — at 1440×900 and 390×844
- [ ] Both page arrangements + their open popover, at 1440×900
- [ ] Mobile sheet "Get it" tab at 390×844 (new paper-page classes need `.sheet` overrides)
- [ ] Footer / folio still on the page; cover not clipped at the viewport edge; panel clear of the book
- [ ] Frame sample on open (and sweep if the shelf changed)
- [ ] `node build.mjs`, publish `dist/03-night-study.html` to the existing artifact URL
