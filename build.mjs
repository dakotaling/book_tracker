// Inline shared CSS/JS into standalone pages under dist/ (for publishing).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
mkdirSync('dist', { recursive: true });
const css = readFileSync('shared/engine.css', 'utf8');
const js = ['textures', 'data', 'engine'].map(n => readFileSync(`shared/${n}.js`, 'utf8')).join('\n');
for (const f of readdirSync('styles').filter(f => f.endsWith('.html'))) {
  let html = readFileSync('styles/' + f, 'utf8');
  html = html.replace('<link rel="stylesheet" href="../shared/engine.css">', () => `<style>\n${css}\n</style>`);
  html = html.replace(/<script src="\.\.\/shared\/textures\.js"><\/script>\s*<script src="\.\.\/shared\/data\.js"><\/script>\s*<script src="\.\.\/shared\/engine\.js"><\/script>/, () => `<script>\n${js}\n</script>`);
  html = html.replace(/\.\.\/assets\/([\w.-]+\.(jpe?g|png|webp))/g, (m, name, ext) => existsSync('assets/' + name) ? `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,` + readFileSync('assets/' + name).toString('base64') : m);
  // artifacts wrap the file in their own document skeleton
  const body = html.replace(/^[\s\S]*?<head>/, '').replace('</head>', '').replace(/<\/?body>|<\/html>|<!doctype html>|<html[^>]*>/gi, '');
  writeFileSync('dist/' + f, body.trim() + '\n');
  console.log('dist/' + f, Math.round(body.length / 1024) + 'kB');
}
