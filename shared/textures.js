/* Procedural textures — wood, cloth, paper. Everything is generated on a canvas
   at runtime so the app has no image dependencies and each shelf style can be
   tuned by parameters rather than by swapping photographs. */
(function () {
  'use strict';

  // Deterministic value noise so textures are stable across reloads.
  function makeNoise(seed) {
    let s = seed >>> 0;
    const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const size = 256, grid = new Float32Array(size * size);
    for (let i = 0; i < grid.length; i++) grid[i] = rand();
    const lerp = (a, b, t) => a + (b - a) * t;
    const fade = t => t * t * (3 - 2 * t);
    return function noise(x, y) {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = fade(x - xi), yf = fade(y - yi);
      const g = (ix, iy) => grid[((iy & 255) * size) + (ix & 255)];
      const a = lerp(g(xi, yi), g(xi + 1, yi), xf);
      const b = lerp(g(xi, yi + 1), g(xi + 1, yi + 1), xf);
      return lerp(a, b, yf);
    };
  }
  function fbm(noise, x, y, oct) {
    let v = 0, amp = 0.5, f = 1;
    for (let i = 0; i < oct; i++) { v += amp * noise(x * f, y * f); amp *= 0.5; f *= 2; }
    return v;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function hexToRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const cache = new Map();

  /* Wood: rings are a sine of a warped coordinate; grain streaks run along x.
     opts: { base, dark, light, ringScale, streak, seed, size } */
  function wood(opts) {
    const key = 'wood:' + JSON.stringify(opts);
    if (cache.has(key)) return cache.get(key);
    const size = opts.size || 512;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const n = makeNoise(opts.seed || 7);
    const base = hexToRgb(opts.base), dark = hexToRgb(opts.dark), light = hexToRgb(opts.light);
    const rings = opts.ringScale || 7;             // growth rings crossing the tile vertically
    const streak = opts.streak == null ? 0.35 : opts.streak;
    const soft = opts.soft == null ? 0.45 : opts.soft; // 1 = almost figureless (painted / maple)
    const planks = opts.planks || 3;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      const plank = Math.floor(v * planks);
      const pv = v * planks - plank;                 // 0..1 inside the plank
      const seam = Math.min(pv, 1 - pv) * size / planks; // px from a seam
      const off = plank * 0.37 + (opts.seed || 7) * 0.01;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        // rings: gently drifting along the grain (x), spaced unevenly
        const drift = (fbm(n, u * 1.4 + off * 5, pv * 0.6 + off, 3) - 0.5) * 2.4;
        const spacing = 1 + (fbm(n, u * 0.3 + off, 7 + off, 2) - 0.5) * 0.6;
        const phase = (pv * rings * spacing + drift) * Math.PI * 2;
        const ring = 0.5 + 0.5 * Math.sin(phase);
        const late = Math.pow(ring, 3.2);              // thin dark latewood lines
        // fine longitudinal grain, stretched along x
        const grain = fbm(n, u * 7 + off, pv * 160 + off * 9, 3);
        const pores = fbm(n, u * 120, pv * 700, 2);
        let t = 0.62 - late * 0.55 * (1 - soft) + (grain - 0.5) * 0.7 * (1 - soft * 0.5) + (pores - 0.5) * streak * 0.35;
        // plank-to-plank tone shift and a dark seam
        t += ((seed01(plank + (opts.seed || 7)) - 0.5) * 0.18);
        if (seam < 1.2) t -= 0.35; else if (seam < 3) t += 0.06;
        t = clamp(t, 0, 1);
        const i = (y * size + x) * 4;
        for (let k = 0; k < 3; k++) {
          const m = t < 0.5 ? dark[k] + (base[k] - dark[k]) * (t * 2) : base[k] + (light[k] - base[k]) * ((t - 0.5) * 2);
          img.data[i + k] = clamp(m, 0, 255);
        }
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const url = c.toDataURL('image/jpeg', 0.88);
    cache.set(key, url);
    return url;
  }
  function seed01(k) { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  /* Cloth: a fine woven weave with a little slub. Rendered as a mostly transparent
     overlay so it works on any cover color. */
  function cloth(seed) {
    const key = 'cloth:' + seed;
    if (cache.has(key)) return cache.get(key);
    const size = 128, c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const n = makeNoise(seed || 3);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const weave = (Math.sin(x * Math.PI) * 0.5 + 0.5) * (Math.sin(y * Math.PI) * 0.5 + 0.5);
      const slub = fbm(n, x / 6, y / 6, 3);
      const v = (weave - 0.25) * 60 + (slub - 0.5) * 80;
      const i = (y * size + x) * 4;
      const l = v > 0 ? 255 : 0;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = l;
      img.data[i + 3] = clamp(Math.abs(v) * 0.5, 0, 22);
    }
    ctx.putImageData(img, 0, 0);
    const url = c.toDataURL();
    cache.set(key, url);
    return url;
  }

  /* Paper edge: stacked-page lines, used on the fore-edge and top of the block. */
  function pageEdge(vertical) {
    const key = 'edge:' + vertical;
    if (cache.has(key)) return cache.get(key);
    const w = vertical ? 64 : 4, h = vertical ? 4 : 64;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#efe6d3'; ctx.fillRect(0, 0, w, h);
    const n = makeNoise(11);
    for (let i = 0; i < (vertical ? w : h); i++) {
      const v = fbm(n, i * 1.3, 0.5, 2);
      ctx.fillStyle = v > 0.55 ? 'rgba(120,95,60,.35)' : v < 0.42 ? 'rgba(255,252,240,.7)' : 'rgba(150,130,100,.12)';
      if (vertical) ctx.fillRect(i, 0, 1, h); else ctx.fillRect(0, i, w, 1);
    }
    const url = c.toDataURL();
    cache.set(key, url);
    return url;
  }

  /* Named shelf materials. Each is a wood recipe plus trim choices used by the CSS. */
  const SHELF_STYLES = {
    walnut:   { label: 'Walnut',          wood: { base: '#5b3b25', dark: '#2c1a10', light: '#8b6141', ringScale: 6, streak: .35, seed: 21, soft: .4 }, edge: '#7a5236', trim: 'plain' },
    oak:      { label: 'White oak',       wood: { base: '#cfae7e', dark: '#a3825a', light: '#ead4ab', ringScale: 5, streak: .3, seed: 5,  soft: .6 }, edge: '#d9bb8b', trim: 'plain' },
    mahogany: { label: 'Mahogany',        wood: { base: '#6f301e', dark: '#38150b', light: '#a2583c', ringScale: 9, streak: .25, seed: 33, soft: .5 }, edge: '#8b4530', trim: 'crown' },
    pine:     { label: 'Knotty pine',     wood: { base: '#dcb57c', dark: '#a97b47', light: '#f2dcae', ringScale: 4, streak: .45, seed: 88, soft: .35, planks: 4 }, edge: '#e2bd84', trim: 'plank' },
    painted:  { label: 'Painted built-in',wood: { base: '#eeeae2', dark: '#dcd6ca', light: '#faf8f3', ringScale: 3, streak: .05, seed: 2,  soft: .97, planks: 1 }, edge: '#f4f1ea', trim: 'builtin' },
    ash:      { label: 'Black ash',       wood: { base: '#2c2723', dark: '#141110', light: '#4b413a', ringScale: 6, streak: .3, seed: 47, soft: .5 }, edge: '#3a322c', trim: 'plain' },
  };

  /* Photo wood: mirror-tile a photograph so it repeats without seams. Async; resolves a data URL. */
  function photoWood(src) {
    const key = 'photo:' + src.slice(0, 80);
    if (cache.has(key)) return Promise.resolve(cache.get(key));
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        const S = 512, c = document.createElement('canvas'); c.width = S * 2; c.height = S * 2;
        const x = c.getContext('2d');
        x.drawImage(img, 0, 0, S, S);
        x.save(); x.translate(S * 2, 0); x.scale(-1, 1); x.drawImage(img, 0, 0, S, S); x.restore();
        x.save(); x.translate(0, S * 2); x.scale(1, -1); x.drawImage(img, 0, 0, S, S); x.restore();
        x.save(); x.translate(S * 2, S * 2); x.scale(-1, -1); x.drawImage(img, 0, 0, S, S); x.restore();
        const url = c.toDataURL('image/jpeg', .86); cache.set(key, url); resolve(url);
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }
  /* Bake one spine (cloth, shading, foil title, author, mark, contact shadow) into a single image.
     One element per book on the shelf instead of a nested paint stack. */
  let clothImg = null, clothReady = false;
  function ensureCloth() { if (clothImg) return; clothImg = new Image(); clothImg.onload = () => { clothReady = true; }; clothImg.src = cloth(3); }
  const spineCache = new Map();
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  const INK = { gold: ['#f1dc9a', '#c9a24a', '#f3e2a8', '#b8933f'], cream: '#efe6d0', black: '#1a1612' };
  function bakeSpine(b, d, hgt, fonts) {
    ensureCloth();
    const key = [b.id, d, hgt, clothReady ? 1 : 0, fonts.display, fonts.ui].join('|');
    if (spineCache.has(key)) return spineCache.get(key);
    const SH = 16; // shadow band under the book
    const c = document.createElement('canvas');
    c.width = Math.round((d + 12) * DPR); c.height = Math.round((hgt + SH) * DPR);
    const x = c.getContext('2d');
    x.scale(DPR, DPR);
    // contact shadow (ellipse under the foot)
    const g0 = x.createRadialGradient(d / 2 + 6, hgt + 4, 1, d / 2 + 6, hgt + 4, d * .9 + 8);
    g0.addColorStop(0, 'rgba(0,0,0,.55)'); g0.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g0; x.fillRect(0, hgt - 6, d + 12, SH + 6);
    x.translate(6, 0);
    // cloth board
    x.fillStyle = b.color; x.fillRect(0, 0, d, hgt);
    if (clothReady) { x.globalAlpha = .9; x.fillStyle = x.createPattern(clothImg, 'repeat'); x.fillRect(0, 0, d, hgt); x.globalAlpha = 1; }
    // rounded-spine shading
    const g = x.createLinearGradient(0, 0, d, 0);
    g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(.22, 'rgba(255,255,255,.16)'); g.addColorStop(.5, 'rgba(255,255,255,.06)'); g.addColorStop(.8, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,.42)');
    x.fillStyle = g; x.fillRect(0, 0, d, hgt);
    // head & tail bands
    x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(0, 0, d, 1); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, hgt - 1, d, 1);
    // ink
    const ink = INK[b.ink] || INK.cream;
    const inkFill = () => { if (Array.isArray(ink)) { const gg = x.createLinearGradient(0, 0, 0, hgt); gg.addColorStop(0, ink[0]); gg.addColorStop(.45, ink[1]); gg.addColorStop(.6, ink[2]); gg.addColorStop(1, ink[3]); return gg; } return ink; };
    // title, running down the spine
    x.save(); x.translate(d / 2, 12); x.rotate(Math.PI / 2);
    x.textBaseline = 'middle'; x.textAlign = 'left';
    const size = Math.max(7, d * .42);
    x.font = `500 ${size}px ${fonts.display}`;
    if ('letterSpacing' in x) x.letterSpacing = '0.06em';
    let title = b.title.toUpperCase();
    const maxW = hgt * .66;
    while (x.measureText(title).width > maxW && title.length > 4) title = title.slice(0, -2).trimEnd() + '…';
    x.fillStyle = inkFill(); x.fillText(title, 0, 0);
    // author
    const a = b.author.split(' ').slice(-1)[0].toUpperCase();
    x.font = `500 ${Math.max(5, d * .26)}px ${fonts.ui}`;
    if ('letterSpacing' in x) x.letterSpacing = '0.08em';
    x.globalAlpha = .82; x.fillStyle = Array.isArray(ink) ? ink[1] : ink;
    x.textAlign = 'right'; x.fillText(a, hgt - 12 - d * .3 - 16, 0); x.globalAlpha = 1;
    x.restore();
    // publisher mark
    x.strokeStyle = Array.isArray(ink) ? ink[1] : ink; x.globalAlpha = .7; x.lineWidth = 1;
    x.beginPath(); x.arc(d / 2, hgt - 12, d * .15, 0, Math.PI * 2); x.stroke(); x.globalAlpha = 1;
    const url = c.toDataURL('image/png');
    spineCache.set(key, url);
    return url;
  }
  window.Textures = { wood, cloth, pageEdge, photoWood, bakeSpine, SHELF_STYLES, spineCache };
})();
