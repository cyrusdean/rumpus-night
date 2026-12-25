import { chromium } from 'playwright-core'; import fs from 'node:fs'; import path from 'node:path';
const [out, w, cols, ...pats] = process.argv.slice(2); const fsx = fs.readdirSync('test/shots').filter(f => pats.some(p => f.startsWith(p)) && !f.startsWith('sheet'));
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: w * cols + 20, height: 600 } });
await p.setContent(`<body style="margin:0;font:12px sans-serif;display:flex;flex-wrap:wrap">` + fsx.map(f => `<div style="width:${w}px"><div>${f}</div><img width="${w - 6}" src="data:image/png;base64,${fs.readFileSync(path.join('test/shots', f)).toString('base64')}"></div>`).join('')); await p.screenshot({ path: 'test/shots/sheet-' + out + '.png', fullPage: true }); await b.close();
