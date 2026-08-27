---
name: right-page-states
description: |
  Pattern for the open hardcover's right page (and any page-like surface with more than one
  arrangement): one component set driven by shelf state, spacing tokens, the shared zone-header
  device, one back-pocket card structure, status-pill collapse, quarter-star rating, and the
  live FLIP reflow between arrangements. Use when: editing `rightPage`/`leftPage` in
  `shared/engine.js`, changing the stage/backdrop, adding a zone or card to a page, or adding a
  new page state. Read before touching anything inside `.pg.printed`.
---

# Right page: one component set, two arrangements

The page is chosen by the book's shelf state — `store.get('status:' + b.id, b.status)`:

| | Off-shelf (status `null`; default from search, browse, shared link) | On-shelf (any of want / reading / finished / dnf / reread) |
|---|---|---|
| Order | running head → IN THE BACK POCKET → PUT IT ON YOUR SHELF → RATE IT (collapsed) → footer | running head → ON YOUR SHELF → YOUR RATING → IN THE BACK POCKET → footer |
| Status | one `+ Want to read` pill + `more ⌄` | only the active pill (filled) + `change ⌄` |
| Rating | collapsed header row, hint "when you've finished" | quarter-star control; expanded for finished/dnf/reread **or** when a rating already exists, collapsed otherwise |
| Pocket emphasis | BORROW IT + BUY IT LOCAL | want/reading: same as off-shelf. finished/reread/dnf: PASS IT ON + LISTEN TO IT first; buy demotes to "Gift a copy · $price" |

Everything is built by the same `buildStatus()`, `buildRate()`, `buildPocket()`, `layout()` in `rightPage(b, opts)`. **Never fork the markup for a state** — add a branch inside the builder and a line to `orderOf()`.

## Tokens and devices (do not invent new ones)
- `--sp-zone: 40px` between zones, `--sp-in: 16px` inside a zone, `--sp-card: 20px` card padding. Zones are `<section class="zone">`; `.zone + .zone` carries the 40.
- Zone header = `zoneHead(label, extra?)` → `.zh`: letterspaced small-caps label + `.zh-rule` hairline. Every zone uses it, including YOUR RATING. Hints go in the `extra` slot (`.zh-hint`, mono, 8px).
- Running head `.run-head`: Playfair small-caps title only — no folio, no author. Footer `.pg-foot`: REVIEWS → link left, folio right, nothing else.
- Type steps on the page: card headline `.pk-t` 14px/800 → pills `.pill` 12px/700 (one step smaller) → labels/mono 8–9.5px.

## Back-pocket cards
`card(key, label, title, sub, href)` → `.pk[data-k]` with exactly: `.pk-l` label → `.pk-rule` → `.pk-t` headline → `.pk-d` sub-line. Grid `grid-auto-rows: 1fr` keeps rows equal; labels are single-line (`Ex libris`, not `Bookplate · Ex libris`). One border treatment (solid 1.5px); emphasis is `.em` (olive border + 9% olive fill) on the first two of `order`. Home library lives *inside* BORROW IT as the sub-line `free at <name ⌄>` with an invisible `<select>` over the name. No prices except on the demoted "Gift a copy" card.

## Pills
`.status-row` holds the active/add pill + `.pill.ghost.disclose`. Hidden statuses render in `.status-more`, an absolutely-positioned popover with a 2×2 `.status-rest` grid — a pill must never sit alone on a row and the popover must not push the footer off the page. On-shelf the popover also carries the `.quiet-link` "Take it off the shelf" (`setStatus(null)`).

## Rating
`stars(v, true)` + `setStars`; value = `ceil(x * 20) / 4` on pointer, ±.25 on arrow keys, shown to 2 dp in `.rv`.

## Live transition
`setStatus(id)`:
1. Measure `pos(el)` (walk `offsetTop`/`offsetLeft` up to `pg` — plain `offsetTop` resolves against different offset parents and gives wrong deltas) for the four zones.
2. Rebuild + `layout()`.
3. Animate each zone `translate(delta) → none`, 700 ms × `--dur`, `cubic-bezier(.45, 0, .2, 1)` (the leaf's easing). Contents of changed zones and the `.pocket` fade in from 35% of the duration — cards do not FLIP individually (it read as cards swapping mid-air).
4. `sound.page()` when the book changes shelf state.

## Backdrop contract (stage)
- Backdrop owns title, author, aggregate rating, gold price. Pages own blurb + actions. The flap has no price.
- Scrim is dark and blurred (`.stage-scrim` + Night Study `!important` override) so what's behind is ambient, not readable.
- `fitScale()` scales the book by height **and** width; the panel is placed from the book's right edge via `--panel-left` / `--panel-w` (never right-anchored) so the spread can't clip the title block. Desktop model height is 640.
- "PRESS ESC TO CLOSE" is `.stage-esc`, anchored to the viewport bottom.
- Inside cover shows 11px cloth turn-ins (`.cover-in::after`); the flap sits flat between them.

## Height budget
The page is `overflow: hidden`; nothing scrolls. If a change pushes the footer off the page at 1440×900 the change is wrong — trim within the tokens (labels, hints, popover) rather than shrinking the tokens. Verify both arrangements plus the `more ⌄` / `change ⌄` open state and the mobile sheet's "Get it" tab (`.claude/skills/headless-verify`).
