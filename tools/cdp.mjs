// Minimal CDP driver for headless verification. Run from the repo root with the
// static server up:  python3 -m http.server 8765  (serve the REPO dir, not a scratch dir)
//   SHOTS=<dir> node tools/cdp.mjs <url> <outPrefix> <steps-json>
// steps: {eval:"js"} {wait:ms} {shot:"name"} {viewport:[w,h]} {sweep:[x1,y,x2,ms]} {click:[x,y]} {traceStart:1} {traceStop:1}
// evals share one global scope — wrap in an IIFE. See .claude/skills/headless-verify/SKILL.md.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [,, url, prefix, stepsJson] = process.argv;
const steps = JSON.parse(stepsJson || '[]');
const port = 9333 + Math.floor(Math.random() * 500);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--window-size=1440,900', '--user-data-dir=/tmp/cdp-profile-' + port, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let target;
for (let i = 0; i < 40; i++) { try { const r = await fetch(`http://127.0.0.1:${port}/json`); const list = await r.json(); target = list.find(t => t.type === 'page'); if (target) break; } catch { } await sleep(250); }
if (!target) { chrome.kill(); throw new Error('no chrome'); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map(); const logs = []; const trace = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Tracing.dataCollected') trace.push(...m.params.value); else if (m.method === 'Tracing.tracingComplete') { traceDone && traceDone(); } else if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description).join(' ')); else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); };
let traceDone = null;
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send("Runtime.enable"); await send("Page.enable"); await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: process.env.SCHEME || "light" }] });
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(2500);
for (const s of steps) {
  if (s.viewport) await send('Emulation.setDeviceMetricsOverride', { width: s.viewport[0], height: s.viewport[1], deviceScaleFactor: 1, mobile: s.viewport[0] < 800 });
  if (s.eval) { const r = await send('Runtime.evaluate', { expression: s.eval, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) logs.push('EVAL EXC: ' + JSON.stringify(r.result.exceptionDetails.exception?.description)); else if (r.result?.result?.value !== undefined) logs.push('=> ' + JSON.stringify(r.result.result.value)); }
  if (s.sweep) { const [x1, y, x2, dur] = s.sweep; const n = Math.round(dur / 16); for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * (k / n); await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await sleep(16); } }
  if (s.click) { const [x, y] = s.click; await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); }
  if (s.traceStart) await send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline,blink.user_timing,v8.execute', options: 'sampling-frequency=10000' });
  if (s.traceStop) { const done = new Promise(r => traceDone = r); await send('Tracing.end'); await done;
    const ev = trace.filter(t => t.dur && t.tid && ['RunTask','Layout','UpdateLayoutTree','Paint','UpdateLayerTree','PrerasterizeImage','Decode Image','DecodeImage','ImageDecodeTask','FunctionCall','EventDispatch','HitTest','Animation','CompositeLayers','Rasterize','RasterTask','ScheduleStyleRecalculation','PaintImage','DrawFrame','Commit','Layerize','PrePaint'].includes(t.name));
    const byName = {}; for (const t of ev) { byName[t.name] = byName[t.name] || { n: 0, ms: 0, max: 0 }; byName[t.name].n++; byName[t.name].ms += t.dur / 1000; byName[t.name].max = Math.max(byName[t.name].max, t.dur / 1000); }
    const rows = Object.entries(byName).sort((a, b) => b[1].max - a[1].max).map(([k, v]) => `${k.padEnd(26)} n=${String(v.n).padStart(4)} total=${v.ms.toFixed(1).padStart(7)}ms max=${v.max.toFixed(1)}ms`);
    const longTasks = ev.filter(t => t.name === 'RunTask' && t.dur > 30000).map(t => `RunTask ${(t.dur/1000).toFixed(1)}ms @${((t.ts)/1000).toFixed(0)}`);
    logs.push('--- trace summary ---', ...rows, '--- long tasks ---', ...longTasks);
    // children of the longest task
    const lt = ev.filter(t => t.name === 'RunTask').sort((a, b) => b.dur - a.dur)[0];
    if (lt) { const kids = trace.filter(t => t.dur && t.ts >= lt.ts && t.ts + t.dur <= lt.ts + lt.dur && t.name !== 'RunTask').sort((a, b) => b.dur - a.dur).slice(0, 14).map(t => `  ${t.name.padEnd(28)} ${(t.dur/1000).toFixed(1)}ms ${t.args && t.args.data && (t.args.data.functionName || t.args.data.url || t.args.data.type) ? JSON.stringify(t.args.data.functionName || t.args.data.type || '').slice(0,60) : ''}`); logs.push(`--- inside longest task (${(lt.dur/1000).toFixed(1)}ms) ---`, ...kids); }
  }
  if (s.wait) await sleep(s.wait);
  if (s.shot) { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(`${process.env.SHOTS || "shots"}/${prefix}-${s.shot}.jpg`, Buffer.from(r.result.data, 'base64')); }
}
console.log(logs.join('\n'));
ws.close(); chrome.kill();
