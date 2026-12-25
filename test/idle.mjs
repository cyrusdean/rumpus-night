// People's characters must only move when their own phone says so: still when left alone, and stopping if a "let go" message is lost.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.setContent('<body style="margin:0"><canvas id="c" style="width:100vw;height:100vh;display:block"></canvas>'); await p.addScriptTag({ path: 'docs/world.js' });
await p.evaluate(() => { window.w = RumpusWorld.createWorld(document.getElementById('c'), { festive: true, onEvent() { }, onFail() { window.failed = 1; } }); w.mode('lobby'); w.players(['Ann', 'Ben', 'Cat'].map((name, i) => ({ id: 'p' + i, name, av: i, bot: false, on: true }))); });
const pos = () => p.evaluate(() => w.stats().pos), far = (a, c) => a.map((x, i) => Math.hypot(x[1] - c[i][1], x[3] - c[i][3])), bad = [];
await p.waitForTimeout(3500); const a = await pos(); await p.waitForTimeout(25000); const c = await pos(); console.log('left alone 25 s', JSON.stringify(a), JSON.stringify(c)); if (far(a, c).some(d => d > .3)) bad.push('moved when left alone');
const left = c[0][1] > 0; await p.evaluate(x => w.input('p0', { x, y: 0 }), left ? -1 : 1); await p.waitForTimeout(3500); const d = await pos(); await p.waitForTimeout(3000); const e = await pos(); console.log('stop message lost', JSON.stringify(d[0]), JSON.stringify(e[0])); if (Math.abs(d[0][1] - c[0][1]) < 1) bad.push('did not run'); if (Math.abs(e[0][1] - d[0][1]) > .1) bad.push('kept running');
console.log("problems", bad, "failed", await p.evaluate(() => window.failed)); await b.close(); process.exit(bad.length ? 1 : 0);
