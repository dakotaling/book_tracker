/* App engine: library (spine-out bookcase), bookstore (cover-out display),
   fullscreen shelf (desk scene), and the staged open / close / page-flip.
   Style pages call Engine.mount(config). */
(function () {
  'use strict';
  const { LIBRARY, STORE, GENRES, STATUSES, REVIEW_SOURCES, LINKS, LIBRARIES, findLibraries } = window.Catalog;
  const T = window.Textures;
  const $ = (s, r = document) => r.querySelector(s);
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v != null) el.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k != null) el.append(k.nodeType ? k : document.createTextNode(k));
    return el;
  };
  const ICONS = {
    search: '<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    user: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
    bag: '<svg class="i" viewBox="0 0 24 24"><path d="M6 8h12l1 13H5z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    expand: '<svg class="i" viewBox="0 0 24 24" style="width:12px;height:12px"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    sound: '<svg class="i" viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6L8 10z"/><path class="wave" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
    arrow: '<svg class="i" viewBox="0 0 24 24" style="width:14px;height:14px"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    check: '<svg class="i" viewBox="0 0 24 24" style="width:14px;height:14px"><path d="m5 12 5 5L20 7"/></svg>',
  };
  const html = (tag, markup) => { const e = document.createElement(tag); e.innerHTML = markup; return e; };
  const svg = s => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstChild; };
  const seed = id => { let x = 0; for (const c of id) x = (x * 31 + c.charCodeAt(0)) >>> 0; return (x % 1000) / 1000; };
  const store = {
    get(k, d) { try { const v = localStorage.getItem('bookapp:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('bookapp:' + k, JSON.stringify(v)); } catch { } },
  };
  const fmtCount = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n);
  const money = n => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ms = x => reduced ? x * .25 : x;
  const isMobile = () => matchMedia('(max-width: 720px)').matches;

  // ---------- stars ----------
  const STAR = 'M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.8L12 17.7 6 21l1.3-6.8-5-4.7 6.8-.8z';
  function stars(value, big) {
    const wrap = h('div', { class: 'stars' + (big ? ' lg' : ''), role: 'img', 'aria-label': value.toFixed(2) + ' out of 5' });
    for (let i = 0; i < 5; i++) {
      const f = Math.max(0, Math.min(1, value - i));
      const s = svg(`<svg viewBox="0 0 24 24"><path class="s" d="${STAR}"/><path class="f" d="${STAR}" style="clip-path:inset(0 ${(1 - f) * 100}% 0 0)"/></svg>`);
      wrap.append(s);
    }
    wrap.dataset.value = value;
    return wrap;
  }
  function setStars(wrap, v) { [...wrap.children].forEach((s, i) => { const f = Math.max(0, Math.min(1, v - i)); s.querySelector('.f').style.clipPath = `inset(0 ${(1 - f) * 100}% 0 0)`; }); wrap.dataset.value = v; wrap.setAttribute('aria-label', v.toFixed(2) + ' out of 5'); }

  // ---------- book element ----------
  function bookEl(b, size, opts = {}) {
    const el = h('div', { class: 'book', 'data-ink': b.ink, 'data-design': b.design, tabindex: opts.tabbable === false ? null : '0', role: 'button', 'aria-label': `${b.title} by ${b.author}` });
    el.style.setProperty('--w', size.w + 'px');
    el.style.setProperty('--h', size.h + 'px');
    el.style.setProperty('--d', size.d + 'px');
    el.style.setProperty('--cover', b.color);
    const cover = h('div', { class: 'cover' },
      h('div', { class: 'cover-out' }, h('div', { class: 'art' }, h('div', { class: 'p' }, opts.imprint || 'Hardcover'), h('div', { class: 't' }, b.title), h('div', { class: 'a' }, b.author), h('div', { class: 'q' }, String(b.year)))),
      h('div', { class: 'cover-in' }, opts.pages ? leftPage(b) : null));
    const pages = h('div', { class: 'pages' },
      h('div', { class: 'pg-top' }), h('div', { class: 'pg-bottom' }), h('div', { class: 'pg-fore' }),
      h('div', { class: 'under' }, opts.pages ? reviewsPage(b, 'right') : null),
      h('div', { class: 'leaf' }, h('div', { class: 'leaf-front' }, opts.pages ? rightPage(b, opts) : null), h('div', { class: 'leaf-back' }, opts.pages ? reviewsPage(b, 'left', opts) : null)));
    el.append(h('div', { class: 'back' }), h('div', { class: 'spine' }, h('div', { class: 'st' }, b.title), h('div', { class: 'sa' }, b.author.split(' ').slice(-1)[0]), h('div', { class: 'sm' })), pages, cover);
    return el;
  }

  function fillPages(el, b, opts) {
    el.querySelector('.cover-in').append(leftPage(b));
    el.querySelector('.under').append(reviewsPage(b, 'right'));
    el.querySelector('.leaf-front').append(rightPage(b, opts));
    el.querySelector('.leaf-back').append(reviewsPage(b, 'left', opts));
  }
  // ---------- page contents ----------
  function leftPage(b) {
    // jacket flap: hook + blurb only (price lives on the backdrop)
    return h('div', { class: 'flap pg-content' },
      h('div', { class: 'flap-hook' }, b.quote.replace(/[“”"]/g, '')),
      h('p', { class: 'flap-body' }, b.blurb),
      h('p', { class: 'flap-body' }, `${b.author.split(' ').slice(-1)[0]}’s ${b.genre.toLowerCase()} ${b.year < 2000 ? 'classic' : 'hardcover'} arrives in a lamplit edition: cloth boards, ribbon marker, and a jacket that has already been read on the train once or twice.`),
      h('div', { class: 'flap-foot' }, h('span', {}, `${b.genre} · ${b.year}`), h('span', {}, 'Jacket · Night Study')));
  }
  /* The right page is ONE component set with two arrangements chosen by the
     book's shelf state: off-shelf (no status) and on-shelf (any status).
     Only order, emphasis and pill collapse differ; a status change reflows the
     page live with a FLIP pass in the leaf's own easing. */
  const DONE = new Set(['finished', 'dnf', 'reread']);
  const zoneHead = (label, extra) => h('div', { class: 'zh' }, h('span', { class: 'zh-l' }, label), h('i', { class: 'zh-rule' }), extra);
  function rightPage(b, opts) {
    const S = { st: store.get('status:' + b.id, b.status), my: store.get('rating:' + b.id, b.myRating || 0), lib: store.get('lib', null), more: false };
    const pg = h('div', { class: 'pg pg-content printed' });
    const runHead = h('div', { class: 'run-head' }, b.title);
    const zStatus = h('section', { class: 'zone z-status', 'aria-label': 'Reading status' });
    const zRate = h('section', { class: 'zone z-rate', 'aria-label': 'Your rating' });
    const zPocket = h('section', { class: 'zone z-pocket', 'aria-label': 'Where to get it' });
    const foot = h('div', { class: 'pg-foot' },
      h('button', { class: 'flip-link', onclick: () => opts.onFlip && opts.onFlip(true) }, 'Reviews', svg(ICONS.arrow)),
      h('div', { class: 'folio' }, '1'));
    const byId = id => STATUSES.find(s => s.id === id);
    const pill = (s, on, extraCls) => h('button', { class: 'pill' + (on ? ' on' : '') + (extraCls ? ' ' + extraCls : ''), 'aria-pressed': String(!!on), onclick: () => setStatus(s.id) }, s.label);
    // --- status zone: active pill + disclosure; the rest live behind it ---
    function buildStatus() {
      zStatus.innerHTML = '';
      const onShelf = !!S.st;
      const rest = STATUSES.filter(s => s.id !== (S.st || 'want'));
      const more = h('button', { class: 'pill ghost disclose', 'aria-expanded': String(S.more), onclick: () => { S.more = !S.more; more.setAttribute('aria-expanded', String(S.more)); zStatus.classList.toggle('more-open', S.more); } }, onShelf ? 'change' : 'more', h('i', { class: 'chev' }));
      const row = h('div', { class: 'status-row' }, onShelf ? pill(byId(S.st), true) : pill(byId('want'), false, 'add'), more);
      const restGrid = h('div', { class: 'status-rest' }, rest.map(s => pill(s, false)));
      const off = onShelf ? h('button', { class: 'quiet-link', onclick: () => setStatus(null) }, 'Take it off the shelf') : null;
      zStatus.classList.toggle('more-open', S.more);
      zStatus.append(zoneHead(onShelf ? 'On your shelf' : 'Put it on your shelf'), row, h('div', { class: 'status-more', role: 'group', 'aria-label': 'Other statuses' }, restGrid, off));
    }
    // --- rating zone: collapsed row until the book is finished (or already rated) ---
    function buildRate() {
      zRate.innerHTML = '';
      const open = DONE.has(S.st) || S.my > 0;
      zRate.classList.toggle('collapsed', !open);
      const rv = h('span', { class: 'rv' }, S.my ? S.my.toFixed(2) : '—');
      if (!open) { zRate.append(zoneHead('Rate it', h('span', { class: 'zh-hint' }, 'when you’ve finished'))); return; }
      const sw = stars(S.my, true);
      const valueAt = e => { const r = sw.getBoundingClientRect(); const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); return Math.max(.25, Math.ceil(x * 20) / 4); };
      const commit = v => { S.my = v; store.set('rating:' + b.id, v); setStars(sw, v); rv.textContent = v ? v.toFixed(2) : '—'; };
      sw.addEventListener('pointermove', e => { const v = valueAt(e); setStars(sw, v); rv.textContent = v.toFixed(2); });
      sw.addEventListener('pointerleave', () => { setStars(sw, S.my); rv.textContent = S.my ? S.my.toFixed(2) : '—'; });
      sw.addEventListener('click', e => commit(valueAt(e)));
      sw.setAttribute('tabindex', '0'); sw.setAttribute('aria-label', 'Your rating, quarter-star steps');
      sw.addEventListener('keydown', e => { let v = S.my; if (e.key === 'ArrowRight') v = Math.min(5, v + .25); else if (e.key === 'ArrowLeft') v = Math.max(0, v - .25); else return; e.preventDefault(); commit(v); });
      zRate.append(zoneHead(S.st ? 'Your rating' : 'Rate it'), h('div', { class: 'rate' }, sw, rv, h('span', { class: 'rate-hint' }, 'quarter stars')));
    }
    // --- back pocket: four cards, one structure, ranked by status ---
    function buildPocket() {
      zPocket.innerHTML = '';
      const done = DONE.has(S.st);
      const libSel = h('select', { class: 'lib-sel', 'aria-label': 'Home library', onclick: e => e.preventDefault(), onchange: e => { S.lib = e.target.value; store.set('lib', S.lib); cards.borrow.href = LINKS.borrow(b, S.lib); } },
        LIBRARIES.map(l => h('option', { value: l.id, selected: l.id === S.lib ? '' : null }, l.label)));
      const card = (key, label, title, sub, href) => h('a', { class: 'pk', 'data-k': key, href, target: '_blank', rel: 'noopener' },
        h('div', { class: 'pk-l' }, label), h('i', { class: 'pk-rule' }), h('div', { class: 'pk-t' }, title), h('div', { class: 'pk-d' }, sub));
      const home = LIBRARIES.find(l => l.id === S.lib);
      // no home library yet: the Borrow deep link is hidden; the card routes to the picker instead
      const setLib = card('borrow', 'Checkout card', 'Set a library', 'pick a home library to borrow it free', '#');
      setLib.classList.add('unset'); setLib.removeAttribute('target');
      setLib.addEventListener('click', e => { e.preventDefault(); closeBook(); setView('onboard'); });
      const cards = {
        borrow: home ? card('borrow', 'Checkout card', 'Borrow it', h('span', { class: 'lib-pick' }, 'free at ', h('span', { class: 'lib-name' }, home.label, h('i', { class: 'chev' }), libSel)), LINKS.borrow(b, S.lib)) : setLib,
        buy: done ? card('buy', 'Receipt', 'Gift a copy', `Bookshop.org · ${money(b.price)}`, LINKS.buy(b)) : card('buy', 'Receipt', 'Buy it local', 'Bookshop.org · indie stores', LINKS.buy(b)),
        listen: card('listen', 'Cassette · Side A', 'Listen to it', 'audiobook on Libro.fm', LINKS.audio(b)),
        pass: card('pass', 'Ex libris', 'Pass it on', 'sell or swap when done', LINKS.sell(b)),
      };
      const order = done ? ['pass', 'listen', 'borrow', 'buy'] : ['borrow', 'buy', 'listen', 'pass'];
      order.forEach((k, i) => cards[k].classList.toggle('em', i < 2));
      zPocket.append(zoneHead('In the back pocket'), h('div', { class: 'pocket' }, order.map(k => cards[k])));
    }
    const orderOf = () => S.st ? [runHead, zStatus, zRate, zPocket, foot] : [runHead, zPocket, zStatus, zRate, foot];
    function layout() { pg.dataset.shelf = S.st ? 'on' : 'off'; orderOf().forEach(z => pg.append(z)); }
    function setStatus(id) {
      if (id === S.st) return;
      const wasOn = !!S.st;
      S.st = id; S.more = false;
      store.set('status:' + b.id, id);
      // FLIP: remember where everything sat, rebuild, then let it settle in the leaf's own easing
      const tracked = [zStatus, zRate, zPocket, foot];
      const pos = el => { let top = 0, left = 0; for (let e = el; e && e !== pg; e = e.offsetParent) { top += e.offsetTop; left += e.offsetLeft; } return { top, left }; };
      const before = new Map(tracked.map(el => [el.dataset.k || el, pos(el)]));
      buildStatus(); buildRate(); buildPocket(); layout();
      const after = [zStatus, zRate, zPocket, foot];
      const ease = 'cubic-bezier(.45, 0, .2, 1)', dur = ms(700);
      const delta = el => { const b0 = before.get(el.dataset.k || el); if (!b0) return null; const a0 = pos(el); return { y: b0.top - a0.top, x: b0.left - a0.left }; };
      after.forEach(el => {
        const d = delta(el); if (!d || (!d.y && !d.x)) return;
        el.animate([{ transform: `translate(${d.x}px, ${d.y}px)` }, { transform: 'none' }], { duration: dur, easing: ease });
      });
      // zones slide; their re-ranked contents settle in behind the motion rather than swapping mid-air
      [zStatus, zRate, zPocket.querySelector('.pocket')].forEach(z => z.animate([{ opacity: 0 }, { opacity: 0, offset: .35 }, { opacity: 1 }], { duration: dur, easing: 'ease-out' }));
      if (wasOn !== !!id) sound.page();
      if (opts.onStatus) opts.onStatus(id);
    }
    buildStatus(); buildRate(); buildPocket(); layout();
    return pg;
  }
  function reviewsPage(b, side, opts = {}) {
    // deterministic 3–5 cards per title, split across the spread
    const n = 3 + Math.floor(seed(b.id) * 3);
    const order = [...REVIEW_SOURCES].sort((x, y) => seed(b.id + x.name) - seed(b.id + y.name)).slice(0, n);
    const mine = side === 'left' ? order.slice(0, Math.ceil(n / 2)) : order.slice(Math.ceil(n / 2));
    const cards = mine.map(s => h('a', { class: 'rcard', 'data-kind': s.kind, href: s.url(b.title), target: '_blank', rel: 'noopener' },
      h('div', { class: 'ico' }, s.kind === 'reddit' ? 'r/' : s.kind === 'booktok' ? 'TT' : s.kind === 'youtube' ? '▶' : s.name.split(' ').map(w => w[0]).join('').slice(0, 3)),
      h('div', {}, h('div', { class: 'rs' }, h('span', {}, s.name), h('span', {}, s.domain)), h('p', { class: 'rh' }, s.headline(b.title)), h('div', { class: 'rm' }, s.meta + ' · opens in ' + s.domain))));
    return h('div', { class: 'pg pg-content printed' },
      h('div', { class: 'run-head' }, h('span', {}, side === 'left' ? b.author : b.title), h('span', {}, side === 'left' ? '2' : '3')),
      h('div', { class: 'eyebrow' }, side === 'left' ? 'What people are saying' : 'More coverage'),
      h('div', { class: 'reviews' }, cards),
      side === 'left' ? h('button', { class: 'flip-link', style: 'align-self:flex-start', onclick: () => opts.onFlip && opts.onFlip(false) }, '← Back') : h('div', { class: 'foot' }, 'External links · no ratings are collected here'));
  }

  // ---------- sizes ----------
  const SIZE = {
    library: b => ({ h: Math.round(b.h * 2.35), w: Math.round(b.h * 2.35 * .66), d: Math.round(b.pages * 1.25) }),
    store: b => ({ h: Math.round(b.h * 2.5), w: Math.round(b.h * 2.5 * .66), d: Math.round(b.pages * 1.2) }),
    scene: b => ({ h: Math.round(b.h * 2.9), w: Math.round(b.h * 2.9 * .66), d: Math.round(b.pages * 1.3) }),
    stage: b => { const H = isMobile() ? 300 : 640; return { h: H, w: Math.round(H * .68), d: Math.round(b.pages * (isMobile() ? 1 : 1.6)) }; },
  };

  // ---------- app ----------
  const App = { cfg: null, view: 'library', genre: 'All', q: '', shelfStyle: 'walnut', scene: null, stage: null };

  function applyWood(styleId) {
    const s = T.SHELF_STYLES[styleId] || T.SHELF_STYLES.walnut;
    const url = T.wood(s.wood);
    document.documentElement.style.setProperty('--wood', `url(${url})`);
    const photo = App.cfg.assets && App.cfg.assets.wood && App.cfg.assets.wood[styleId];
    if (photo) T.photoWood(photo).then(u => { if (u && App.shelfStyle === styleId) document.documentElement.style.setProperty('--wood', `url(${u})`); });
    document.documentElement.style.setProperty('--wood-edge', s.edge);
    document.querySelectorAll('.case').forEach(c => c.dataset.trim = s.trim);
    App.shelfStyle = styleId; store.set('shelf', styleId);
  }

  function mount(cfg) {
    if (!document.body) { document.addEventListener('DOMContentLoaded', () => mount(cfg)); return; }
    App.cfg = cfg;
    App.shelfStyle = store.get('shelf', cfg.defaultShelf || 'walnut');
    document.documentElement.style.setProperty('--cloth', `url(${T.cloth(3)})`);
    document.documentElement.style.setProperty('--edge-v', `url(${T.pageEdge(true)})`);
    document.documentElement.style.setProperty('--edge-h', `url(${T.pageEdge(false)})`);
    document.body.dataset.view = 'library';
    if (cfg.assets) {
      document.body.append(h('div', { class: 'backdrop', id: 'backdrop' }, h('div', { class: 'bd-layer', id: 'bd-a' }), h('div', { class: 'bd-layer', id: 'bd-b' }), h('div', { class: 'lampglow' })));
      if (cfg.assets.scene) document.documentElement.style.setProperty('--scene-photo', `url(${cfg.assets.scene})`);
      for (const k of ['shelf', 'display', 'crown', 'endpaper', 'page', 'stock', 'desk']) if (cfg.assets[k]) document.documentElement.style.setProperty('--' + k + '-photo', `url(${cfg.assets[k]})`);
      if (cfg.assets.shelf) document.body.classList.add('photo-shelves');
      if (cfg.assets.page) document.body.classList.add('photo-pages');
      document.body.classList.add('has-photos');
    }
    document.body.append(nav(), libraryView(), storeView(), deskView(), sceneView(), stageEl(), h('canvas', { class: 'dust', id: 'dust', 'aria-hidden': 'true' }));
    applyWood(App.shelfStyle);
    setBackdrop('library');
    // first run: the one-time library picker (skippable) sits where the library will be
    if (!store.get('onboarded', false)) { document.body.dataset.view = 'onboard'; renderOnboard(); syncTabs('onboard'); }
    App.fresh = true;
    renderLibrary(); renderStore();
    App.fresh = false;
    document.body.classList.add('intro');
    setTimeout(() => document.body.classList.remove('intro'), ms(2600));
    dust(); parallax(); sound.init();
    (window.requestIdleCallback || (f => setTimeout(f, 1200)))(() => { if (sound.on) sound.create(); });
    addEventListener('pointerdown', () => { sound.create(); sound.ensure(); }, { once: true, passive: true });
    if (cfg.assets) for (const k of ['endpaper', 'page']) if (cfg.assets[k]) { const im = new Image(); im.src = cfg.assets[k]; im.decode && im.decode().catch(() => {}); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { T.spineCache.clear(); renderLibrary(); });
    addEventListener('resize', debounce(() => { renderLibrary(); renderStore(); if (App.scene) renderScene(App.scene); }, 200));
    addEventListener('keydown', e => { if (e.key === 'Escape') { if (App.stage) closeBook(); else if (document.body.dataset.view === 'shelf') exitScene(); } });
  }
  function debounce(f, t) { let id; return () => { clearTimeout(id); id = setTimeout(f, t); }; }

  // ---------- atmosphere ----------
  function setBackdrop(view) {
    const a = App.cfg.assets; if (!a) return;
    const src = view === 'store' ? a.scene : a.wall; if (!src) return;
    const A = $('#bd-a'), B = $('#bd-b');
    const show = A.classList.contains('on') ? B : A, hide = show === A ? B : A;
    show.style.backgroundImage = `url(${src})`; show.classList.add('on'); hide.classList.remove('on');
  }
  function dust() {
    const c = $('#dust'); if (!c || reduced) { if (c) c.remove(); return; }
    const x = c.getContext('2d'); let w, hgt, P = [];
    const size = () => { w = c.width = innerWidth; hgt = c.height = innerHeight; P = Array.from({ length: Math.round(w / 22) }, () => ({ x: Math.random() * w, y: Math.random() * hgt, r: .6 + Math.random() * 1.6, vx: (Math.random() - .5) * .12, vy: -.04 - Math.random() * .1, a: .15 + Math.random() * .35, t: Math.random() * 6.28 })); };
    size(); addEventListener('resize', size);
    let last = 0;
    const tick = now => {
      if (document.hidden || document.body.dataset.view !== 'shelf') { c.style.display = 'none'; setTimeout(() => requestAnimationFrame(tick), 250); return; }
      c.style.display = '';
      const dt = Math.min(40, now - last) / 16; last = now;
      x.clearRect(0, 0, w, hgt);
      const warm = getComputedStyle(document.body).getPropertyValue('--dust-color').trim() || '255,220,160';
      for (const p of P) {
        p.t += .01 * dt; p.x += (p.vx + Math.sin(p.t) * .08) * dt; p.y += p.vy * dt;
        if (p.y < -4) { p.y = hgt + 4; p.x = Math.random() * w; } if (p.x < -4) p.x = w + 4; if (p.x > w + 4) p.x = -4;
        x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fillStyle = `rgba(${warm},${(p.a * (0.6 + 0.4 * Math.sin(p.t * 2))).toFixed(3)})`; x.fill();
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  function parallax() {
    if (reduced || matchMedia('(hover: none)').matches) return;
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const apply = () => { cx += (tx - cx) * .08; cy += (ty - cy) * .08; document.documentElement.style.setProperty('--px', cx.toFixed(3)); document.documentElement.style.setProperty('--py', cy.toFixed(3)); if (Math.abs(tx - cx) > .001 || Math.abs(ty - cy) > .001) raf = requestAnimationFrame(apply); else raf = 0; };
    addEventListener('pointermove', e => { if (document.body.dataset.view !== 'shelf') return; tx = (e.clientX / innerWidth - .5) * 2; ty = (e.clientY / innerHeight - .5) * 2; if (!raf) raf = requestAnimationFrame(apply); });
  }
  const sound = {
    ctx: null, on: store.get('sound', true),
    init() { const b = $('#sound-btn'); if (b) b.setAttribute('aria-pressed', String(this.on)); },
    toggle() { this.on = !this.on; store.set('sound', this.on); if (this.on) this.create(); const b = $('#sound-btn'); if (b) b.setAttribute('aria-pressed', String(this.on)); if (this.on) this.bell(); },
    // Creating an AudioContext is expensive (100ms+ on some machines); do it at idle after load, not inside a click.
    create() { if (this.ctx) return; try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { } },
    ensure() { if (!this.ctx) return null; if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return this.ctx; },
    tone(f, t0, dur, gain, type) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + .01); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur); o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + dur + .05); },
    bell() { if (!this.on || !this.ensure()) return; const t = this.ctx.currentTime; [[2093, .9, .09], [2637, 1.4, .05], [3520, 1.1, .03], [1568, 1.2, .04]].forEach(([f, d, g], i) => this.tone(f, t + i * .004, d, g)); [[2217, .8, .06], [2794, 1.2, .035]].forEach(([f, d, g]) => this.tone(f, t + .13, d, g)); },
    thump() { if (!this.on || !this.ensure()) return; const t = this.ctx.currentTime; this.tone(90, t, .16, .18, 'triangle'); this.tone(160, t, .08, .06); },
    page() { if (!this.on || !this.ensure()) return; const c = this.ctx, t = c.currentTime, n = c.createBufferSource(), buf = c.createBuffer(1, c.sampleRate * .25, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.5); n.buffer = buf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = .6; const g = c.createGain(); g.gain.value = .12; n.connect(f).connect(g).connect(c.destination); n.start(t); },
  };

  function nav() {
    const cfg = App.cfg;
    const tabs = h('div', { class: 'tabs', role: 'tablist' },
      h('button', { role: 'tab', 'aria-selected': 'true', onclick: () => setView('library') }, 'My library'),
      h('button', { role: 'tab', 'aria-selected': 'false', onclick: () => setView('store') }, 'Bookstore'),
      h('button', { role: 'tab', 'aria-selected': 'false', 'data-view': 'card', onclick: () => setView('card') }, 'My card'));
    const input = h('input', { type: 'search', placeholder: cfg.searchPlaceholder || 'Search titles, authors', 'aria-label': 'Search', oninput: e => { App.q = e.target.value.trim().toLowerCase(); if (App.q && document.body.dataset.view === 'library') setView('store'); renderStore(); renderLibrary(); } });
    input.addEventListener('focus', () => { if (cfg.searchGoesToStore !== false && document.body.dataset.view === 'library' && App.q) setView('store'); });
    return h('header', { class: 'nav' },
      h('a', { class: 'brand', href: '#' }, cfg.name, h('small', {}, cfg.tag)),
      tabs,
      h('div', { class: 'nav-right' }, h('label', { class: 'search' }, svg(ICONS.search), input), h('button', { class: 'icon-btn', id: 'sound-btn', 'aria-label': 'Shop sounds', 'aria-pressed': 'true', title: 'Shop sounds', onclick: () => sound.toggle() }, svg(ICONS.sound)), h('button', { class: 'icon-btn', 'aria-label': 'Your library card', onclick: () => setView('card') }, svg(ICONS.user)), h('button', { class: 'icon-btn', 'aria-label': 'Bag' }, svg(ICONS.bag))));
  }
  const DESK = new Set(['onboard', 'card']);
  function setView(v, opts = {}) {
    const was = document.body.dataset.view;
    document.body.dataset.view = v;
    if (v !== was) {
      if (v === 'store') { renderStore(); if (was !== 'shelf') sound.bell(); } if (v === 'library') renderLibrary();
      if (v === 'onboard') renderOnboard(); if (v === 'card' && !opts.handoff) renderCard();
      setBackdrop(v === 'shelf' ? 'store' : v);
      // the two desk views share one sheet of paper: entering it from elsewhere steps through the door, moving between them does not
      const sec = DESK.has(v) ? (DESK.has(was) ? null : $('#view-desk')) : $('#view-' + v);
      if (sec) { sec.classList.remove('enter'); void sec.offsetWidth; sec.classList.add('enter'); }
    }
    syncTabs(v);
    scrollTo({ top: 0 });
  }
  function syncTabs(v) {
    const map = ['library', 'store', 'card'];
    document.querySelectorAll('.tabs [role=tab]').forEach((t, i) => t.setAttribute('aria-selected', String(map[i] === v)));
  }

  // ---------- LIBRARY ----------
  function libraryView() {
    const cfg = App.cfg;
    return h('section', { id: 'view-library', class: 'view' },
      h('div', { class: 'page-head' }, h('div', {}, h('div', { class: 'eyebrow' }, cfg.libraryEyebrow || 'Personal library'), html('h1', cfg.libraryTitle || 'Your shelves'), h('p', {}, cfg.libraryLede || 'Pull a book to open it. Choose a shelf style, or expand one shelf to browse it full-screen.')), h('div', { class: 'stat-row', id: 'lib-stats' })),
      h('div', { class: 'library' }, h('div', { class: 'bookcase' }, h('div', { class: 'case', id: 'case' })), h('aside', { class: 'filters', id: 'lib-filters' })));
  }
  function renderLibrary() {
    const caseEl = $('#case'); caseEl.innerHTML = '';
    const order = g => GENRES.indexOf(g);
    const books = LIBRARY.filter(b => (App.genre === 'All' || b.genre === App.genre) && (!App.q || (b.title + ' ' + b.author).toLowerCase().includes(App.q))).sort((a, b) => order(a.genre) - order(b.genre));
    const inner = Math.max(300, (caseEl.clientWidth || Math.min(940, innerWidth - 400)) - 36 - 20);
    const mobile = isMobile();
    // pack spines onto shelves in genre order; a shelf is labelled with the genres it holds
    const rows = []; let row = [], used = 0;
    for (const b of books) { const sz = SIZE.library(b); if ((!mobile && used + sz.d + 1 > inner && row.length) || (mobile && row.length >= 8)) { rows.push(row); row = []; used = 0; } row.push(b); used += sz.d + 1; }
    if (row.length) rows.push(row);
    rows.forEach(r => { const gs = [...new Set(r.map(b => b.genre))]; caseEl.append(shelfRow(r, gs.length > 1 ? gs[0] + ' & more' : gs[0], gs.join(' · '), 'library')); });
    if (!books.length) caseEl.append(h('div', { class: 'shelf' }, h('div', { class: 'shelf-back' }), h('div', { class: 'shelf-board' }), h('div', { class: 'shelf-lip' }), h('div', { class: 'shelf-empty' }, 'Nothing on this shelf yet.')));
    frame(caseEl);
    caseEl.dataset.trim = (T.SHELF_STYLES[App.shelfStyle] || {}).trim || 'plain';
    renderFilters();
    const st = $('#lib-stats'); st.innerHTML = '';
    const count = s => LIBRARY.filter(b => store.get('status:' + b.id, b.status) === s).length;
    st.append(h('span', {}, h('b', {}, String(LIBRARY.length)), ' books'), h('span', {}, h('b', {}, String(count('reading'))), ' reading'), h('span', {}, h('b', {}, String(count('want'))), ' to read'));
  }
  function fontsOf() { const cs = getComputedStyle(document.documentElement); return { display: cs.getPropertyValue('--font-display').trim() || 'serif', ui: cs.getPropertyValue('--font-ui').trim() || 'sans-serif' }; }
  function spineEl(b, size) {
    const el = h('div', { class: 'spine-img', tabindex: '0', role: 'button', 'aria-label': `${b.title} by ${b.author}` });
    el.style.width = (size.d + 12) + 'px'; el.style.height = (size.h + 16) + 'px';
    el.style.backgroundImage = `url(${T.bakeSpine(b, size.d, size.h, fontsOf())})`;
    return el;
  }
  function shelfRow(list, genre, label, mode) {
    const books = h('div', { class: 'shelf-books' });
    const baked = mode === 'library' && !isMobile();
    let i = 0;
    for (const b of list) {
      const size = SIZE[mode](b);
      const slot = h('div', { class: 'slot' + (App.fresh ? ' fresh' : '') + (baked ? ' baked' : '') });
      slot.style.setProperty('--i', String(i++));
      slot.style.setProperty('--d', size.d + 'px'); slot.style.setProperty('--h', size.h + 'px'); slot.style.setProperty('--w', size.w + 'px');
      const el = baked ? spineEl(b, size) : bookEl(b, size, { imprint: App.cfg.imprint });
      const lean = (seed(b.id) - .5) * (mode === 'library' ? 3 : 4);
      el.style.setProperty('--lean', lean.toFixed(2) + 'deg');
      el.addEventListener('click', () => openBook(el, b, slot, books, mode));
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openBook(el, b, slot, books, mode); } });
      slot.append(el); books.append(slot);
    }
    const lbl = h('div', { class: 'shelf-label' }, h('span', { class: 'tag' }, label));
    lbl.append(h('button', { class: 'full', onclick: () => enterScene(label, list, mode === 'store' ? 'store' : 'library') }, svg(ICONS.expand), 'Full screen'));
    return h('div', { class: 'shelf', 'data-genre': genre }, h('div', { class: 'shelf-back' }), h('div', { class: 'shelf-top' }), h('div', { class: 'shelf-side l' }), h('div', { class: 'shelf-side r' }), h('div', { class: 'shelf-board' }), books, h('div', { class: 'shelf-lip' }), lbl);
  }
  function renderFilters() {
    const f = $('#lib-filters'); f.innerHTML = '';
    const counts = g => LIBRARY.filter(b => g === 'All' || b.genre === g).length;
    const list = h('div', { class: 'filter-list' }, ['All', ...GENRES.filter(g => counts(g))].map(g => h('button', { 'aria-pressed': String(App.genre === g), onclick: () => { App.genre = g; renderLibrary(); } }, g === 'All' ? 'All shelves' : g, h('span', {}, String(counts(g))))));
    const sw = h('div', { class: 'swatches' }, Object.entries(T.SHELF_STYLES).map(([id, s]) => { const i = h('i'); i.style.backgroundImage = `url(${T.wood(Object.assign({}, s.wood, { size: 128 }))})`; return h('button', { class: 'swatch', 'aria-pressed': String(App.shelfStyle === id), onclick: () => { applyWood(id); renderFilters(); } }, i, s.label); }));
    f.append(h('div', {}, h('h3', {}, 'Shelves'), list), h('div', {}, h('h3', {}, 'Bookcase'), sw));
  }

  // ---------- STORE ----------
  function storeView() {
    const cfg = App.cfg;
    return h('section', { id: 'view-store', class: 'view' },
      h('div', { class: 'page-head' }, h('div', {}, h('div', { class: 'eyebrow' }, cfg.storeEyebrow || 'Bookstore'), html('h1', cfg.storeTitle || 'New on the table'), h('p', {}, cfg.storeLede || 'Browse the front tables. Lift a book to read the flap and decide where to get it.'))),
      h('div', { class: 'store' }, h('div', { class: 'chips', id: 'store-chips' }), h('div', { class: 'display' }, h('div', { class: 'case', id: 'display-case' }))));
  }
  function renderStore() {
    const chips = $('#store-chips'); chips.innerHTML = '';
    ['All', ...GENRES.filter(g => STORE.some(b => b.genre === g))].forEach(g => chips.append(h('button', { 'aria-pressed': String((App.storeGenre || 'All') === g), onclick: () => { App.storeGenre = g; renderStore(); } }, g)));
    const caseEl = $('#display-case'); caseEl.innerHTML = '';
    const q = App.q;
    const books = STORE.filter(b => ((App.storeGenre || 'All') === 'All' || b.genre === App.storeGenre) && (!q || (b.title + ' ' + b.author + ' ' + b.genre).toLowerCase().includes(q)));
    if (!books.length) { caseEl.append(h('div', { class: 'store-empty' }, `Nothing on the tables for “${App.q}”. Try an author or a genre.`)); return; }
    const inner = Math.max(300, (caseEl.clientWidth || innerWidth - 100) - 60);
    const per = isMobile() ? 6 : Math.max(2, Math.min(6, Math.floor(inner / 215)));
    const labels = App.cfg.tableLabels || ['Staff picks', 'New this month', 'Bestsellers', 'Worth a second look', 'Back in stock'];
    for (let i = 0; i < books.length; i += per) {
      const chunk = books.slice(i, i + per);
      const row = shelfRow(chunk, 'store', labels[(i / per) % labels.length], 'store');
      if (App.cfg.staffNotes && i / per === 0) row.append(h('div', { class: 'staff-note' }, App.cfg.staffNotes));
      caseEl.append(row);
      const cards = h('div', { class: 'card-row' });
      cards.style.gridTemplateColumns = `repeat(${chunk.length}, 1fr)`;
      chunk.forEach(b => cards.append(h('div', { class: 'card' }, h('div', { class: 'ct' }, b.title), h('div', { class: 'ca' }, b.author), h('div', { class: 'cr' }, stars(b.rating), h('span', {}, `(${fmtCount(b.reviewCount)})`)), h('div', { class: 'cp' }, money(b.price)))));
      caseEl.append(cards);
    }
    frame(caseEl);
    caseEl.dataset.trim = (T.SHELF_STYLES[App.shelfStyle] || {}).trim || 'plain';
  }
  function frame(c) { c.append(h('div', { class: 'case-shadow' }), h('div', { class: 'frame l' }), h('div', { class: 'frame r' }), h('div', { class: 'frame top' }), h('div', { class: 'frame bottom' })); }

  // ---------- THE DESK: home-library picker + library card, one sheet of paper ----------
  /* Both are paper pages laid on the desk. They share one sheet so the picker's
     confirmation and the issued card are one continuous moment: the sheet stays,
     the card rises out of the confirmation and slides into its place. */
  function deskView() {
    return h('section', { id: 'view-desk', class: 'view' },
      h('div', { class: 'paper' }, h('div', { class: 'pane pane-onboard', id: 'pane-onboard' }), h('div', { class: 'pane pane-card', id: 'pane-card' })));
  }
  const homeLib = () => LIBRARIES.find(l => l.id === store.get('lib', null)) || null;
  const fmtDate = ts => new Date(ts).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  const fmtMonth = ts => new Date(ts).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const paneHead = (eyebrow, title, lede) => h('div', { class: 'pane-head' }, h('div', { class: 'eyebrow' }, eyebrow), html('h1', title), lede ? h('p', {}, lede) : null);
  const EASE = 'cubic-bezier(.45, 0, .2, 1)';
  /* pos() relative to the paper so FLIP deltas survive scrolling */
  const rectOf = el => el.getBoundingClientRect();

  function renderOnboard() {
    const pane = $('#pane-onboard'); pane.innerHTML = '';
    const current = homeLib();
    const O = { q: '', pick: null };
    const head = paneHead('One-time setup', 'Find your <em>local</em> library', 'Pick your home library system and every Borrow button will point straight at it. We only make links — nothing here checks hours, holdings or availability.');
    const input = h('input', { class: 'find', type: 'search', placeholder: 'ZIP code or library name', 'aria-label': 'ZIP code or library name', autocomplete: 'off', spellcheck: 'false', oninput: e => { O.q = e.target.value; buildResults(); } });
    const findWrap = h('div', { class: 'find-wrap' }, svg(ICONS.search), input);
    const results = h('div', { class: 'results', role: 'listbox', 'aria-label': 'Library systems' });
    const confirm = h('div', { class: 'confirm', hidden: '' });
    const skip = h('div', { class: 'skip' },
      h('button', { class: 'quiet-link', onclick: () => finish(null) }, 'Skip for now'),
      h('span', { class: 'skip-hint' }, 'Borrow buttons will be hidden until you pick a library.'));
    const row = (l, extra) => h('button', { class: 'lib-row', role: 'option', 'data-id': l.id, onclick: () => choose(l) },
      h('span', { class: 'lr-name' }, l.label, l.id === (current && current.id) ? h('span', { class: 'lr-tag' }, 'current') : null),
      h('span', { class: 'lr-place' }, l.place),
      h('span', { class: 'lr-note' }, 'Connects to Libby'),
      svg(ICONS.arrow));
    function buildResults() {
      results.innerHTML = '';
      const q = O.q.trim(), list = findLibraries(q);
      const label = !q ? 'Common systems' : list.length ? `${list.length} matching system${list.length === 1 ? '' : 's'}` : 'No match';
      results.append(zoneHead(label, !q ? h('span', { class: 'zh-hint' }, 'or type a ZIP') : null));
      if (!list.length) { results.append(h('p', { class: 'no-match' }, `Nothing matches “${q}”. Try the town, or the system’s name.`)); return; }
      list.forEach((l, i) => { const r = row(l); r.style.setProperty('--i', String(i)); results.append(r); });
    }
    /* select: the chosen row slides up into the confirmation while the rest of the list fades away (FLIP, leaf easing) */
    function choose(l) {
      O.pick = l;
      const from = rectOf(results.querySelector(`[data-id="${l.id}"]`));
      buildConfirm(l);
      findWrap.classList.add('gone'); results.classList.add('gone'); confirm.hidden = false;
      const chosen = confirm.querySelector('.chosen');
      const to = rectOf(chosen);
      const dur = ms(700);
      chosen.animate([{ transform: `translateY(${from.top - to.top}px)` }, { transform: 'none' }], { duration: dur, easing: EASE });
      [...confirm.children].filter(c => c !== chosen).forEach(c => c.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 0, transform: 'translateY(10px)', offset: .35 }, { opacity: 1, transform: 'none' }], { duration: dur, easing: 'ease-out' }));
      const stamp = confirm.querySelector('.stamp');
      stamp.animate([{ opacity: 0, transform: 'rotate(-9deg) scale(1.35)' }, { opacity: .9, transform: 'rotate(-9deg) scale(1)' }], { duration: ms(260), delay: ms(420), easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'both' });
      setTimeout(() => sound.thump(), ms(430));
      sound.page();
      setTimeout(() => confirm.querySelector('.name-in').focus({ preventScroll: true }), dur);
    }
    function unchoose() {
      O.pick = null; confirm.hidden = true; findWrap.classList.remove('gone'); results.classList.remove('gone');
      results.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms(400) }); input.focus();
    }
    function buildConfirm(l) {
      confirm.innerHTML = '';
      const card = store.get('card', null);
      const name = h('input', { class: 'name-in', type: 'text', placeholder: 'Your name', 'aria-label': 'Name on the card', autocomplete: 'name', maxlength: '40', value: card ? card.name : '' });
      name.addEventListener('keydown', e => { if (e.key === 'Enter') issue(); });
      const issue = () => finish(l, name.value.trim());
      confirm.append(
        zoneHead('Your home library'),
        h('div', { class: 'lib-row chosen' }, h('span', { class: 'lr-name' }, l.label), h('span', { class: 'lr-place' }, l.place), h('span', { class: 'lr-note' }, 'Connects to Libby'), stampEl('Home library', 'Set', Date.now())),
        h('label', { class: 'field' }, h('span', { class: 'field-l' }, 'Name on the card'), name, h('span', { class: 'field-hint' }, 'optional · it’s a keepsake, not ID')),
        h('div', { class: 'issue-row' }, h('button', { class: 'btn-brass', onclick: issue }, 'Issue my card', svg(ICONS.arrow)), h('button', { class: 'quiet-link', onclick: unchoose }, 'Not this one')));
    }
    /* finish: null = skipped. Issuing hands off to the card page as one motion. */
    function finish(l, name) {
      store.set('onboarded', true);
      if (!l) { setView('library'); return; }
      store.set('lib', l.id);
      const prev = store.get('card', null);
      store.set('card', { name: name || '', issued: prev && prev.lib === l.id ? prev.issued : Date.now(), lib: l.id });
      handoffToCard(confirm.querySelector('.chosen'));
    }
    pane.append(head, skip, findWrap, results, confirm);
    buildResults();
    setTimeout(() => { if (document.body.dataset.view === 'onboard') input.focus({ preventScroll: true }); }, ms(900));
  }

  /* the issued card rises out of the confirmation and settles into its place on the card page;
     the rest of the card page fades in behind the motion */
  function handoffToCard(fromEl) {
    const from = rectOf(fromEl);
    renderCard();
    setView('card', { handoff: true });
    const pane = $('#pane-card'), card = pane.querySelector('.lcard');
    const to = rectOf(card);
    const dur = ms(1000);
    const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top - to.top;
    card.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(.72)`, opacity: 0 },
      { opacity: 1, offset: .3 },
      { transform: 'none', opacity: 1 }], { duration: dur, easing: EASE });
    [...pane.querySelectorAll('.pane-head, .card-side')].forEach(el => el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 0, transform: 'translateY(10px)', offset: .35 }, { opacity: 1, transform: 'none' }], { duration: dur, easing: 'ease-out' }));
    sound.page();
    setTimeout(() => sound.thump(), dur * .85);
  }

  let uid = 0;
  function stampEl(ring, word, ts) {
    const id = 'sp' + (++uid);
    return svg(`<svg class="stamp" viewBox="0 0 100 100" aria-hidden="true"><defs><path id="${id}" d="M50,50 m-36,0 a36,36 0 1,1 72,0 a36,36 0 1,1 -72,0"/></defs><circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="50" cy="50" r="29" fill="none" stroke="currentColor" stroke-width="1"/><text font-size="8.6" letter-spacing="1.9" font-weight="700"><textPath href="#${id}">${ring.toUpperCase()} · NIGHT STUDY · </textPath></text><text x="50" y="48" text-anchor="middle" font-size="10" font-weight="800" letter-spacing="1.5">${word.toUpperCase()}</text><text x="50" y="59" text-anchor="middle" font-size="5.8" letter-spacing=".8" class="mono">${fmtDate(ts).toUpperCase()}</text></svg>`);
  }
  /* the card: front = keepsake, back = checkout slip. Turns on the left hinge like the cover. */
  function cardEl(card, lib) {
    const front = h('div', { class: 'lc lc-front' },
      h('div', { class: 'lc-spine' }),
      h('div', { class: 'lc-top' }, h('span', { class: 'lc-mark' }, App.cfg.name), h('span', { class: 'lc-tag' }, App.cfg.tag)),
      h('div', { class: 'lc-mid' }, h('div', { class: 'lc-l' }, 'Member'), h('div', { class: 'lc-name' }, card.name || 'Reader after hours'), h('div', { class: 'lc-l' }, 'Home library'), h('div', { class: 'lc-lib' }, lib.label)),
      h('div', { class: 'lc-bot' }, h('span', { class: 'lc-since' }, 'Member since ', fmtMonth(card.issued)), stampEl('Home library', 'Issued', card.issued)));
    const slip = h('div', { class: 'slip' }, h('div', { class: 'slip-h' }, h('span', {}, 'Date due'), h('span', {}, 'Ex libris')),
      ...Array.from({ length: 5 }, (_, i) => h('div', { class: 'slip-r' }, i === 0 ? h('span', { class: 'slip-stamp' }, fmtDate(card.issued)) : null)));
    const back = h('div', { class: 'lc lc-back' }, slip, h('p', { class: 'lc-note' }, `A keepsake from ${App.cfg.name}, not a library card. It opens links to ${lib.label}’s catalogue — it won’t work at the desk.`));
    const el = h('div', { class: 'lcard', role: 'button', tabindex: '0', 'aria-label': 'Your library card. Activate to turn it over.' }, front, back);
    const turn = () => { el.classList.toggle('turned'); sound.page(); };
    el.addEventListener('click', turn);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); turn(); } });
    return el;
  }
  function renderCard() {
    const pane = $('#pane-card'); pane.innerHTML = '';
    const lib = homeLib(), card = store.get('card', null);
    const link = (label, title, sub, href) => h('a', { class: 'pk', href, target: '_blank', rel: 'noopener' }, h('div', { class: 'pk-l' }, label), h('i', { class: 'pk-rule' }), h('div', { class: 'pk-t' }, title), h('div', { class: 'pk-d' }, sub));
    const route = (label, title, sub) => { const a = h('a', { class: 'pk', href: '#' }, h('div', { class: 'pk-l' }, label), h('i', { class: 'pk-rule' }), h('div', { class: 'pk-t' }, title), h('div', { class: 'pk-d' }, sub)); a.addEventListener('click', e => { e.preventDefault(); setView('onboard'); }); return a; };
    if (lib) {
      const c = card && card.lib === lib.id ? card : { name: card ? card.name : '', issued: Date.now(), lib: lib.id };
      const el = cardEl(c, lib);
      const libby = link('Checkout card', 'Open in Libby', lib.label + ' on Libby', LINKS.libby(lib)); libby.classList.add('em');
      pane.append(
        paneHead('Your card', 'Issued <em>after hours</em>', 'Keep it in the back pocket. It points every Borrow button at your library — it doesn’t replace the card in your wallet.'),
        h('div', { class: 'card-grid' },
          h('div', { class: 'card-well' }, el, h('button', { class: 'quiet-link turn-link', onclick: () => el.click() }, 'Turn it over')),
          h('div', { class: 'card-side' },
            h('section', { class: 'zone' }, zoneHead('Home library'), h('div', { class: 'lib-row static' }, h('span', { class: 'lr-name' }, lib.label), h('span', { class: 'lr-place' }, lib.place), h('span', { class: 'lr-note' }, 'Connects to Libby'))),
            h('section', { class: 'zone' }, zoneHead('In the back pocket'), h('div', { class: 'pocket list' }, libby, link('Catalogue', 'Search WorldCat', 'find it on a shelf near you', LINKS.worldcat(lib)), route('Ex libris', 'Change my library', 'back to the picker'))))));
    } else {
      const ghost = h('button', { class: 'lcard ghost', onclick: () => setView('onboard') }, h('span', { class: 'ghost-l' }, 'Add your library'), h('span', { class: 'ghost-t' }, 'to get your card'), h('span', { class: 'btn-brass' }, 'Find my library', svg(ICONS.arrow)));
      pane.append(
        paneHead('Your card', 'Nothing <em>issued</em> yet', 'Pick a home library and we’ll print you one. Until then, Borrow buttons stay hidden.'),
        h('div', { class: 'card-grid' },
          h('div', { class: 'card-well' }, ghost),
          h('div', { class: 'card-side' },
            h('section', { class: 'zone' }, zoneHead('Home library'), h('p', { class: 'side-empty' }, 'None yet. It takes one search — a ZIP code or a name.')),
            h('section', { class: 'zone' }, zoneHead('In the back pocket'), h('div', { class: 'pocket list' }, (() => { const r = route('Checkout card', 'Find my library', 'ZIP code or library name'); r.classList.add('em'); return r; })())))));
    }
  }

  // ---------- FULLSCREEN SCENE ----------
  function sceneView() {
    return h('section', { id: 'view-shelf', class: 'view' },
      h('div', { class: 'scene' }, h('div', { class: 'scene-bg' }), h('div', { class: 'desk' }), h('div', { class: 'desk-front' }),
        h('div', { class: 'scene-head' }, h('h1', { id: 'scene-title' }), h('p', { id: 'scene-lede' }), h('div', { class: 'sub', id: 'scene-sub' })),
        h('div', { class: 'row', id: 'scene-row' }),
        h('div', { class: 'scene-hint' }, 'Hover a spine to turn it · click to open · Esc to leave')),
      h('button', { class: 'scene-exit', onclick: exitScene }, 'Back to library'));
  }
  function enterScene(genre, list, mode = 'library') {
    App.scene = { genre, list, mode, featured: list[Math.floor(list.length / 2)].id };
    renderScene(App.scene);
    setView('shelf');
    if (mode === 'store') sound.bell();
  }
  function exitScene() { const back = App.scene && App.scene.mode === 'store' ? 'store' : 'library'; App.scene = null; setView(back); }
  function renderScene(sc) {
    const cfg = App.cfg;
    $('#scene-title').innerHTML = cfg.sceneTitle ? cfg.sceneTitle(sc.genre) : `The <em>${sc.genre}</em> shelf`;
    $('#scene-lede').textContent = sc.mode === 'store' ? `${sc.list.length} books on the table — lift one to read the flap.` : `${sc.list.length} books — pulled from the shelf, the lamp’s on.`;
    const row = $('#scene-row'); row.innerHTML = ''; row.classList.toggle('covers', sc.mode === 'store');
    $('#view-shelf .scene-hint').textContent = sc.mode === 'store' ? 'Click a cover to open · Esc to leave' : 'Hover a spine to turn it · click to open · Esc to leave';
    const setSub = b => { $('#scene-sub').textContent = `${b.title} · ${b.author}`; };
    for (const b of sc.list) {
      const size = SIZE.scene(b);
      const slot = h('div', { class: 'slot' + (b.id === sc.featured || sc.mode === 'store' ? ' featured' : '') });
      slot.style.setProperty('--d', size.d + 'px'); slot.style.setProperty('--h', size.h + 'px'); slot.style.setProperty('--w', size.w + 'px');
      const el = bookEl(b, size, { imprint: cfg.imprint });
      el.style.setProperty('--lean', ((seed(b.id) - .5) * 5).toFixed(2) + 'deg');
      const feature = () => { if (sc.mode === 'store') { setSub(b); return; } if (sc.featured === b.id) return; sc.featured = b.id; row.querySelectorAll('.slot').forEach(s => s.classList.remove('featured')); slot.classList.add('featured'); setSub(b); };
      slot.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') feature(); });
      el.addEventListener('click', () => { if (sc.mode !== 'store' && sc.featured !== b.id && matchMedia('(hover: none)').matches) { feature(); return; } openBook(el, b, slot, row, 'scene'); });
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); feature(); openBook(el, b, slot, row, 'scene'); } });
      el.addEventListener('focus', feature);
      slot.append(el); row.append(slot);
      if (b.id === sc.featured) setSub(b);
    }
  }

  // ---------- STAGE: open / close / flip ----------
  function stageEl() {
    return h('div', { class: 'stage', id: 'stage', hidden: '' }, h('div', { class: 'stage-scrim', onclick: closeBook }), h('div', { class: 'stage-book', id: 'stage-book' }), h('div', { class: 'stage-panel', id: 'stage-panel' }), h('div', { class: 'stage-esc' }, 'Press Esc to close'), h('div', { class: 'sheet', id: 'sheet' }));
  }
  function yawOf(slot, mode) {
    if (mode === 'store') return 0;
    if (mode === 'scene') return slot.classList.contains('featured') ? (slot.parentElement.classList.contains('covers') ? 0 : -6) : 90;
    return isMobile() ? 0 : 90;
  }
  // the open spread (cover swung to -158°, pages, gap, ≥300px title block, margins) must fit the viewport width
  const PANEL_GAP = 56;
  function fitScale(size, vw, vh) {
    if (isMobile()) return Math.min(1, vh * .34 / size.h);
    const byH = vh * .72 / size.h;
    const byW = (vw - PANEL_GAP - 300 - 40 - 28) / (size.w * 2.18);
    return Math.min(1, byH, byW);
  }
  function openBook(originEl, b, slot, container, mode) {
    if (App.stage) return;
    const stage = $('#stage'), sb = $('#stage-book'), panel = $('#stage-panel'), sheet = $('#sheet');
    const rect = originEl.getBoundingClientRect();
    const size = SIZE.stage(b);
    const yaw = yawOf(slot, mode);
    const opts = { pages: false, tabbable: false, imprint: App.cfg.imprint, onFlip: v => { stage.classList.toggle('flipped', v); sound.page(); } };
    const el = bookEl(b, size, opts);
    sb.innerHTML = ''; sb.append(el);
    // page contents are heavy; attach them after the lift has started so the click frame stays cheap
    setTimeout(() => { if (App.stage && App.stage.el === el) fillPages(el, b, opts); }, ms(160));
    // start exactly where the shelf copy is
    const k = rect.height / size.h;
    sb.style.transition = 'none';
    sb.style.transform = `translate(${rect.left}px, ${rect.top}px) scale(${k}) rotateY(${yaw}deg)`;
    stage.hidden = false;
    App.stage = { el, b, slot, container, mode, originEl };
    container.classList.add('ghosting'); slot.classList.add('is-origin'); document.body.classList.add('is-open');
    // panel
    panel.innerHTML = '';
    const owned = LIBRARY.includes(b);
    panel.append(
      h('div', { class: 'eyebrow' }, h('span', {}, `Hardcover · ${b.author.split(' ').slice(-1)[0]}`), h('button', { class: 'close-x', onclick: closeBook }, 'Close ×')),
      h('h2', {}, b.title), h('div', { class: 'by' }, 'by ' + b.author),
      h('div', { class: 'meta' }, stars(b.rating), h('span', {}, `${b.rating.toFixed(2)} · ${fmtCount(b.reviewCount)} ratings`)),
      h('div', { class: 'price' }, money(b.price)));
    // mobile sheet
    sheet.innerHTML = '';
    if (isMobile()) {
      const panes = [['About', leftPage(b)], ['Get it', rightPage(b, {})], ['Reviews', h('div', {}, reviewsPage(b, 'left', {}), reviewsPage(b, 'right'))]];
      const bar = h('div', { class: 'tabbar', role: 'tablist' }), pn = h('div', { class: 'tabpanes' });
      panes.forEach(([n, p], i) => { p.classList.add('pg-content'); p.querySelectorAll('.flip-link').forEach(x => x.remove()); const pane = h('div', { class: i ? '' : 'on' }, p); pn.append(pane); const tab = h('button', { role: 'tab', 'aria-selected': String(!i), onclick: () => { bar.querySelectorAll('[role=tab]').forEach(c => c.setAttribute('aria-selected', 'false')); [...pn.children].forEach(c => c.classList.remove('on')); tab.setAttribute('aria-selected', 'true'); pane.classList.add('on'); } }, n); bar.append(tab); });
      bar.prepend(h('button', { class: 'close-x', style: 'margin-right:auto', onclick: closeBook }, '× Close'));
      sheet.append(bar, pn);
      let sx = 0; pn.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true });
      pn.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) < 50) return; const tabs = [...bar.querySelectorAll('[role=tab]')]; const cur = tabs.findIndex(c => c.getAttribute('aria-selected') === 'true'); const nx = Math.max(0, Math.min(tabs.length - 1, cur + (dx < 0 ? 1 : -1))); tabs[nx].click(); });
    }
    // phase 1 — lift to centre (closed)
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const vw = innerWidth, vh = innerHeight;
      const s = fitScale(size, vw, vh);
      const cx = vw / 2 - size.w * s / 2, cy = isMobile() ? vh * .03 : vh / 2 - size.h * s / 2;
      sb.style.transition = '';
      stage.classList.add('lift');
      stage.style.setProperty('--sx', (cx + size.w * s / 2) + 'px'); stage.style.setProperty('--sy', (cy + size.h * s / 2) + 'px');
      sb.style.transform = `translate(${cx}px, ${cy}px) scale(${s}) rotateY(-4deg)`;
      setTimeout(() => sound.thump(), 40);
      // phase 2 — slide left and swing the cover
      setTimeout(() => {
        if (!App.stage) return;
        if (!isMobile()) {
          const left = Math.max(vw * .3, size.w * s * 1.18 + 28);
          sb.style.transform = `translate(${left}px, ${cy}px) scale(${s}) rotateY(-4deg)`;
          stage.style.setProperty('--sx', (left + size.w * s * .3) + 'px');
          const pl = left + size.w * s + PANEL_GAP;
          stage.style.setProperty('--panel-left', pl + 'px');
          stage.style.setProperty('--panel-w', Math.min(380, vw - pl - 40) + 'px');
        }
        stage.classList.add('open');
        setTimeout(() => sound.page(), ms(120));
      }, ms(520));
    }));
  }
  function closeBook() {
    const st = App.stage; if (!st) return;
    const stage = $('#stage'), sb = $('#stage-book');
    stage.classList.remove('open', 'flipped');
    sound.page();
    const size = SIZE.stage(st.b);
    const vw = innerWidth, vh = innerHeight;
    const s = fitScale(size, vw, vh);
    const cx = vw / 2 - size.w * s / 2, cy = isMobile() ? vh * .03 : vh / 2 - size.h * s / 2;
    // cover shuts while the book drifts back to centre
    setTimeout(() => { sb.style.transform = `translate(${cx}px, ${cy}px) scale(${s}) rotateY(-4deg)`; }, ms(120));
    setTimeout(() => {
      const rect = st.originEl.getBoundingClientRect();
      const k = rect.height / size.h;
      stage.classList.remove('lift');
      st.container.classList.remove('ghosting'); document.body.classList.remove('is-open');
      sb.style.transform = `translate(${rect.left}px, ${rect.top}px) scale(${k}) rotateY(${yawOf(st.slot, st.mode)}deg)`;
    }, ms(620));
    setTimeout(() => {
      st.slot.classList.remove('is-origin');
      stage.hidden = true; sb.innerHTML = '';
      App.stage = null;
      st.originEl.focus({ preventScroll: true });
    }, ms(1200));
  }

  window.Engine = { mount, setView, applyWood, openBook, closeBook, renderOnboard, renderCard };
})();
