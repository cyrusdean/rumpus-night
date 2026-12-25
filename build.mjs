// Bundles for old smart-TV browsers (Chrome 63 and up) into docs/, which GitHub Pages serves.
import { build, transform } from 'esbuild';
import fs from 'node:fs';
const target = ['chrome63', 'safari12'], out = 'docs';
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out + '/tv', { recursive: true }); fs.mkdirSync(out + '/css'); fs.cpSync('fonts', out + '/fonts', { recursive: true }); fs.writeFileSync(out + '/.nojekyll', '');
const shim = `if(!Array.prototype.flat){Object.defineProperty(Array.prototype,'flat',{value:function(){return [].concat.apply([],this)}});Object.defineProperty(Array.prototype,'flatMap',{value:function(f){return [].concat.apply([],this.map(f))}})}if(typeof globalThis==='undefined')window.globalThis=window;if(typeof queueMicrotask!=='function')window.queueMicrotask=function(f){Promise.resolve().then(f)};`;
const v = Date.now().toString(36), define = { __BUILD__: JSON.stringify(v) };
const app = (await build({ entryPoints: ['js/app.js'], bundle: true, minify: true, write: false, format: 'iife', target, define })).outputFiles[0].text;
const min = async f => (await transform(fs.readFileSync(f, 'utf8'), { target, minify: true })).code;
const js = [shim, await min('vendor/mqtt.min.js'), await min('vendor/qrcode.js'), app].join('\n;');
fs.writeFileSync(out + '/app.js', js);
// The 3D waiting room is only loaded by the TV
await build({ entryPoints: ['js/world.js'], bundle: true, minify: true, outfile: out + '/world.js', format: 'iife', globalName: 'RumpusWorld', target });
fs.writeFileSync(out + '/css/style.css', (await transform(['base', 'shell', 'tv', 'phone'].map(f => fs.readFileSync(`css/${f}.css`, 'utf8')).join('\n'), { loader: 'css', target, minify: true })).code);
for (const f of ['index.html', 'tv/index.html']) fs.writeFileSync(out + '/' + f, fs.readFileSync(f, 'utf8').replace(/VERSION/g, v));
console.log('built', v, Math.round(js.length / 1024) + ' KB');
