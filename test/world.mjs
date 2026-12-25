// Looks at the 3D waiting room and winners' podium on their own.
import { chromium } from 'playwright-core'; import fs from 'node:fs';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
await p.setContent('<body style="margin:0;background:#0B4A3B"><canvas id="c" style="width:100vw;height:100vh;display:block"></canvas>'); await p.addScriptTag({ path: '/tmp/w/world.js' });
await p.evaluate(() => { window.ev = {}; window.w = RumpusWorld.createWorld(document.getElementById('c'), { festive: true, onEvent: t => { ev[t] = (ev[t] || 0) + 1; }, onFail: () => { window.failed = 1; } }); w.mode('lobby'); w.players(['Grandma', 'Uncle Bob', 'Priya', 'Max', 'Theo', 'Ana', 'Jo', 'Sam', 'Beep', 'Chip'].map((name, i) => ({ id: 'p' + i, name, av: i, bot: i > 2, on: true }))); });
await p.waitForTimeout(2500); await p.screenshot({ path: 'test/shots/world-lobby.png' });
await p.evaluate(() => { w.input('p0', { x: 1, y: 0 }); w.input('p1', { x: -1, y: -.5, j: 1 }); }); await p.waitForTimeout(500); await p.screenshot({ path: 'test/shots/world-run.png' }); await p.waitForTimeout(9000);
console.log(JSON.stringify(await p.evaluate(() => ({ ev, st: w.stats(), failed: window.failed })))); await p.evaluate(() => w.mode('podium', ['p3', 'p0', 'p6', 'p1'])); await p.waitForTimeout(700); await p.screenshot({ path: 'test/shots/world-podium.png' });
console.log('errors', [...new Set(errs)]); await b.close();
