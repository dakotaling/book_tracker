# Book App — working rules

## Where things go
- Behaviour and components: `shared/engine.js`. Styles and tokens: `shared/engine.css`. Theme-only overrides (colors, fonts, radii, per-style tweaks): `styles/03-night-study.html`. Do not put layout or component structure in the style page.
- Night Study is the single deliverable. Other `styles/*.html` are abandoned — leave them building, never republish or improve them. Borrow ideas *into* Night Study only.
- Brass `--accent` is primary, olive `--accent-2` / `--paper-accent` is the balancing second accent. On paper pages use `--paper-ink` / `--paper-accent`; on dark surfaces (nav, mobile sheet) use `--ink` / `--accent-2`. Any new paper-page class needs a `.sheet …` override so it stays legible on the dark mobile sheet.

## Components, not layouts
- A UI surface that appears in several arrangements (e.g. the open book's right page: off-shelf vs on-shelf) is **one component set with state**, never two markups. Only order, emphasis and collapse may differ between arrangements. See `.claude/skills/right-page-states`.
- State changes reflow live with motion in the book's language (FLIP slide in the leaf easing `cubic-bezier(.45, 0, .2, 1)`, contents fading in behind the motion, `sound.page()`), never an instant reorder.
- Nothing on the pages may duplicate the backdrop: the backdrop owns title, author, aggregate rating and the gold price; pages own blurb + actions.

## Verify before you say it's done
- Every visual change to the shelf, store, stage or pages is verified headlessly with `tools/cdp.mjs` (`.claude/skills/headless-verify`): screenshot each state you changed, read the screenshots, and fix what you see. Overflowed footers, orphaned pills, clipped covers and invisible text on the sheet were all caught this way — not by reasoning about the CSS.
- Shelf or atmosphere changes (anything that runs per frame: parallax, dust, blur, shadows, nested 3D) also get the hover-sweep frame sample and, if it regressed, a trace. Target is 60 fps on the library like the store; a single hitch on open is what the user notices first.
- After changes: `node build.mjs`, then republish `dist/03-night-study.html` to the **existing** Night Study artifact URL (find it with the Artifact `list` action; never create a second one). Read the live version first when the tool asks — the diff should contain only your change.

## Don'ts
- No `new AudioContext()` or other heavy setup inside a pointer handler — create at idle, `resume()` on gesture.
- No full-screen `mix-blend-mode`, `backdrop-filter` or per-frame transforms on the whole 3D case outside the fullscreen scene / the open stage.
- Don't reintroduce the desk-row scene as a home view; it is only the fullscreen shelf mode.
