// Build two outputs from the same sources:
//   dist/<style>.html   — artifact variant: shared CSS/JS + assets inlined, document skeleton
//                         stripped (artifacts wrap the file in their own <html>/<head>/<body>).
//   dist/site/          — deployable static site (Vercel output dir): full HTML documents with
//                         shared CSS/JS inlined, assets served from dist/site/assets/, plus the
//                         landing page. Stage 1 of ARCHITECTURE.md; no dependencies.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, cpSync, rmSync } from 'node:fs';

const SITE = 'dist/site';
mkdirSync('dist', { recursive: true });
rmSync(SITE, { recursive: true, force: true });
mkdirSync(`${SITE}/styles`, { recursive: true });

const css = readFileSync('shared/engine.css', 'utf8');
const js = ['textures', 'data', 'engine'].map(n => readFileSync(`shared/${n}.js`, 'utf8')).join('\n');
const kb = s => Math.round(s.length / 1024) + 'kB';

const inlineShared = html => html
  .replace('<link rel="stylesheet" href="../shared/engine.css">', () => `<style>\n${css}\n</style>`)
  .replace(/<script src="\.\.\/shared\/textures\.js"><\/script>\s*<script src="\.\.\/shared\/data\.js"><\/script>\s*<script src="\.\.\/shared\/engine\.js"><\/script>/, () => `<script>\n${js}\n</script>`);

const inlineAssets = html => html.replace(/\.\.\/assets\/([\w.-]+\.(jpe?g|png|webp))/g, (m, name, ext) =>
  existsSync('assets/' + name) ? `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,` + readFileSync('assets/' + name).toString('base64') : m);

for (const f of readdirSync('styles').filter(f => f.endsWith('.html'))) {
  const page = inlineShared(readFileSync('styles/' + f, 'utf8'));

  // Site variant: a full document. `../assets/…` stays relative and resolves to dist/site/assets/.
  writeFileSync(`${SITE}/styles/${f}`, page);

  // Artifact variant: base64 assets, skeleton stripped.
  const body = inlineAssets(page).replace(/^[\s\S]*?<head>/, '').replace('</head>', '').replace(/<\/?body>|<\/html>|<!doctype html>|<html[^>]*>/gi, '');
  writeFileSync('dist/' + f, body.trim() + '\n');
  console.log('dist/' + f, kb(body), ' ', `${SITE}/styles/${f}`, kb(page));
}

cpSync('index.html', `${SITE}/index.html`);
cpSync('assets', `${SITE}/assets`, { recursive: true });
console.log(`${SITE}/index.html + ${SITE}/assets/ (${readdirSync('assets').length} files)`);
