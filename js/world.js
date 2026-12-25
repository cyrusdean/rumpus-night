// The waiting room: every player is a little 3D character they can run around with from their phone.
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { C, B, F, AV_COUNT } from './avatars.js';
const INK = 0x1C1A17, MID = 5, rnd = (a, b) => a + Math.random() * (b - a);
const toon = c => new THREE.MeshLambertMaterial({ color: c }), ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const geos = {};
function bodyGeo(i) {
  if (geos[i]) return geos[i];
  const svg = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg">${B[i]}</svg>`), shapes = svg.paths.reduce((a, p) => a.concat(SVGLoader.createShapes(p)), []);
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 26, bevelEnabled: true, bevelThickness: 7, bevelSize: 4, bevelSegments: 3, curveSegments: 10 });
  g.translate(-50, -50, -13); g.scale(.017, -.017, .017); g.computeBoundingBox();
  const ix = g.index; if (ix) { const a = ix.array; for (let k = 0; k < a.length; k += 3) { const t = a[k]; a[k] = a[k + 1]; a[k + 1] = t; } } else for (const n of ['position', 'normal', 'uv']) { const at = g.attributes[n], s = at.itemSize, a = at.array; for (let v = 0; v < at.count; v += 3) for (let c = 0; c < s; c++) { const x = v * s + c, t = a[x]; a[x] = a[x + s]; a[x + s] = t; } }
  g.computeVertexNormals(); return (geos[i] = g);
}
function face(i) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const t = new THREE.CanvasTexture(c), im = new Image(); t.colorSpace = THREE.SRGBColorSpace;
  im.onload = () => { c.getContext('2d').drawImage(im, 0, 0, 256, 256); t.needsUpdate = true; };
  im.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 100 100"><g fill="#1C1A17">${F[i]}</g></svg>`); return t;
}
function tag(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.font = '800 52px Figtree, sans-serif'; const w = Math.min(500, x.measureText(text).width + 48);
  x.fillStyle = '#FFFDF7'; x.strokeStyle = '#1C1A17'; x.lineWidth = 8; const l = 256 - w / 2, r = 34; x.beginPath(); x.moveTo(l + r, 10); x.arcTo(l + w, 10, l + w, 86, r); x.arcTo(l + w, 86, l, 86, r); x.arcTo(l, 86, l, 10, r); x.arcTo(l, 10, l + w, 10, r); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = '#1C1A17'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 50, 460); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const outlined = (geo, mat, k = 1.06) => { const g = new THREE.Group(), m = new THREE.Mesh(geo, mat), o = new THREE.Mesh(geo, ink); m.castShadow = true; o.scale.setScalar(k); g.add(m, o); return g; };

export function createWorld(canvas, { festive, onEvent, onFail }) {
  const ren = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); ren.setClearColor(0, 0); ren.shadowMap.enabled = true;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 16 / 9, .1, 100); let q = 1, W = 0, H = 0, mode = '', raf = 0, dead = false;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9b79a, 2.1)); const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-6, 14, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 14, bottom: -14 }); scene.add(sun);
  // ---- the room
  const room = new THREE.Group(), solids = []; scene.add(room);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(170, 130), toon(festive ? 0x1F7F63 : 0x4FAE6A)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; room.add(ground); // fills the whole screen, so there is no edge to fall off
  if (festive) [[-13, 7.5, 3], [13.5, 7, 2.6], [15, -8, 4], [-4, -13, 5], [8, -15, 6], [-20, -14, 6], [24, -20, 8], [-1, 8.5, 1.6]].forEach(([x, z, r]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), toon(0xF6F8FF)); m.rotation.x = -Math.PI / 2; m.scale.y = .7; m.position.set(x, .006, z); m.receiveShadow = true; room.add(m); });
  [[5.2, 0xE5383B], [4.5, 0xFFF8E9], [3.8, 0x22C1A8]].forEach(([r, c], i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), toon(c)); m.rotation.x = -Math.PI / 2; m.position.set(MID, .012 * (i + 1), 0); m.receiveShadow = true; room.add(m); });
  const gift = (x, z, w, h, c, rc) => { const g = outlined(new THREE.BoxGeometry(w, h, w), toon(c), 1.04), a = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, h * 1.02, w * .2), toon(rc)), b = new THREE.Mesh(new THREE.BoxGeometry(w * .2, h * 1.02, w * 1.02), toon(rc)); g.add(a, b); g.position.set(x, h / 2, z); g.children[0].receiveShadow = true; room.add(g); solids.push({ x, z, r: w / 2, h }); };
  gift(-1.6, -3, 2, 1.5, 0xFF6B47, 0xFFF8E9); gift(0, -4.4, 1.7, 2.9, 0x2E86DE, 0xFFD447); gift(11.6, 2.4, 1.8, 1.3, 0x7B4FD0, 0xF580B5); gift(12.2, .2, 1.5, 2.6, 0x2FA866, 0xE5383B);
  const tramp = outlined(new THREE.CylinderGeometry(1.35, 1.35, .45, 28), toon(0x2E86DE), 1.04), mat = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, .47, 28), toon(INK)); tramp.add(mat); tramp.position.set(9.4, .22, -4.4); room.add(tramp); solids.push({ x: 9.4, z: -4.4, r: 1.2, h: .45, bounce: 15 });
  if (festive) { const t = new THREE.Group(); [[1.9, 2.1, 1.5], [1.5, 1.9, 2.7], [1, 1.6, 3.8]].forEach(([r, h, y]) => { const c = outlined(new THREE.ConeGeometry(r, h, 18), toon(0x2FA866), 1.04); c.position.y = y; t.add(c); }); const tr = new THREE.Mesh(new THREE.CylinderGeometry(.3, .35, .8, 10), toon(0x8A5A33)); tr.position.y = .4; t.add(tr); for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 1 + i * .2, m = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 8), new THREE.MeshBasicMaterial({ color: [0xFFD447, 0xE5383B, 0x5BC8F5, 0xFF8FB1][i % 4] })), rr = 1.75 - i * .1; m.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr); t.add(m); } t.position.set(MID, 0, -7); room.add(t); solids.push({ x: MID, z: -7, r: 1.1, h: 9 }); }
  const starGeo = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? .24 : .52; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .14, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }); g.translate(0, 0, -.07); return g; })();
  const starMat = new THREE.MeshLambertMaterial({ color: 0xFFD447, emissive: 0x7a5a00 }), bigMat = new THREE.MeshLambertMaterial({ color: 0xFF8FB1, emissive: 0x8a1f45 }), stars = Array.from({ length: 14 }, (_, i) => { const m = outlined(starGeo, i ? starMat : bigMat, 1.14); m.big = !i; m.wait = 0; if (m.big) m.scale.setScalar(1.7); room.add(m); return m; }); // the first one is big and worth 3
  const ball = { m: outlined(new THREE.SphereGeometry(.62, 20, 16), toon(0xFF8FB1), 1.05), p: new THREE.Vector3(MID + 1.5, 2, 1), v: new THREE.Vector3() }; const band = new THREE.Mesh(new THREE.TorusGeometry(.61, .09, 8, 28), toon(0xFFF8E9)); ball.m.add(band); room.add(ball.m);
  const snow = festive ? new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 660 }, (_, i) => (i % 3 === 1 ? rnd(-3, 13) : i % 3 === 2 ? rnd(-15, 7) : rnd(-20, 17))), 3)), new THREE.PointsMaterial({ color: 0xffffff, size: .13 })) : null; if (snow) scene.add(snow);
  // ---- where people can go: the part of the ground that shows on screen, minus the corner with the join card
  let sign = [.31, .64], area = { l: [-14, 0], r: [14, 0], k: [-5, 0], far: -8, near: 8, below: 5 };
  const ray = new THREE.Vector3(), onGround = (sx, sy) => { ray.set(sx * 2 - 1, 1 - sy * 2, .5).unproject(cam).sub(cam.position); const k = -cam.position.y / ray.y; return [cam.position.x + ray.x * k, cam.position.z + ray.z * k]; };
  const edge = sx => { const a = onGround(sx, .4), b = onGround(sx, .85), m = (b[0] - a[0]) / (b[1] - a[1]); return [a[0] - m * a[1], m]; }; // x = start + slope * z
  function survey() { cam.updateMatrixWorld(); area = { l: edge(.045), r: edge(.955), k: edge(sign[0] + .04), far: onGround(.5, .4)[1], near: onGround(.5, .87)[1], below: Math.min(onGround(.5, .86)[1], onGround(.5, sign[1] + .2)[1]) }; for (const s of stars) if (!inside(s.position.x, s.position.z)) moveStar(s); }
  const at = (e, z) => e[0] + e[1] * z, inside = (x, z) => z > area.far && z < area.near && x < at(area.r, z) && x > at(z < area.below ? area.k : area.l, z);
  // Returns 1 for a side wall and 2 for the front or back
  function keepIn(p, m) {
    let hit = 0; if (p.z < area.far + m) { p.z = area.far + m; hit = 2; } if (p.z > area.near - m * .3) { p.z = area.near - m * .3; hit = 2; } const R0 = at(area.r, p.z) - m, L0 = at(area.l, p.z) + m, K0 = at(area.k, p.z) + m;
    if (p.x > R0) { p.x = R0; hit |= 1; } if (p.x < L0) { p.x = L0; hit |= 1; }
    if (p.z < area.below && p.x < K0) { if (K0 - p.x < area.below - p.z) { p.x = K0; hit |= 1; } else { p.z = area.below; hit |= 2; } } return hit;
  }
  function spot(m) { for (let i = 0; i < 40; i++) { const z = rnd(area.far + m, area.near - m * .3), x = rnd(at(area.l, z) + m, at(area.r, z) - m); if (inside(x - m, z) && !solids.some(s => Math.abs(s.x - x) < s.r + .8 && Math.abs(s.z - z) < s.r + .8)) return [x, z]; } return [MID, 1]; }
  function moveStar(s) { const top = Math.random() < .2 ? solids[Math.floor(Math.random() * 4)] : null, a = spot(1); s.position.set(top ? top.x : a[0], s.base = top ? top.h + .9 : s.big ? 1.15 : .95, top ? top.z : a[1]); }
  stars.forEach(moveStar);
  // ---- podium blocks
  const blocks = new THREE.Group(); scene.add(blocks); const STEP = [[0, 2.3, 0xFFD447], [-2.5, 1.5, 0xE4E9F2], [2.5, .9, 0xE8935A]];
  STEP.forEach(([x, h, c]) => { const b = outlined(new THREE.BoxGeometry(2.3, h, 2.1), toon(c), 1.03); b.position.set(x, h / 2, 0); blocks.add(b); });
  // ---- the floor used during games
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(60, 5), new THREE.ShadowMaterial({ opacity: .22 })); deck.rotation.x = -Math.PI / 2; deck.receiveShadow = true; deck.visible = false; scene.add(deck);
  // ---- players
  const P = {}, row = { state: {}, was: {} }, vec = new THREE.Vector3();
  function make(p) {
    const g = new THREE.Group(), body = new THREE.Group(), geo = bodyGeo(p.av % AV_COUNT), bb = geo.boundingBox, skin = toon(new THREE.Color(C[p.av % AV_COUNT]));
    body.add(outlined(geo, skin, 1.045)); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: face(p.av % AV_COUNT), transparent: true, depthWrite: false })); f.position.z = bb.max.z + .012; body.add(f); body.position.y = .42 - bb.min.y;
    if (festive) { const h = new THREE.Group(), k = outlined(new THREE.ConeGeometry(.42, .85, 16), toon(0xE5383B), 1.08); k.position.y = .42; const br = new THREE.Mesh(new THREE.TorusGeometry(.4, .13, 8, 18), toon(0xffffff)); br.rotation.x = Math.PI / 2; const pm = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), toon(0xffffff)); pm.position.y = .9; h.add(k, br, pm); h.position.y = bb.max.y - .1; h.rotation.z = -.16; body.add(h); }
    const limb = (x, y, z, r, m) => { const l = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m); l.position.set(x, y, z); l.castShadow = true; return l; };
    const lf = limb(-.3, .18, .05, .2, toon(INK)), rf = limb(.3, .18, .05, .2, toon(INK)), lh = limb(bb.min.x - .12, .95, .1, .17, skin), rh = limb(bb.max.x + .12, .95, .1, .17, skin); lf.scale.z = rf.scale.z = 1.4;
    g.add(body, lf, rf, lh, rh); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tag(p.name), depthTest: false })); s.scale.set(2.9, .54, 1); s.position.y = 2.75 + (festive ? .5 : 0); s.renderOrder = 5; g.add(s); scene.add(g);
    const at = spot(1); return { top: body.position.y + bb.max.y + (festive ? 1.05 : .15), tagY: s.position.y, id: p.id, name: p.name, av: p.av, bot: p.bot, g, body, by: body.position.y, lf, rf, lh, rh, s, hy: 1, hx: [lh.position.x, rh.position.x], p: new THREE.Vector3(at[0], 9, at[1]), v: new THREE.Vector3(), in: { x: 0, y: 0 }, dir: 0, jumps: 0, sq: 0, t: rnd(0, 9), idle: 0, stars: 0, air: true };
  }
  const drop = k => { scene.remove(P[k].g); P[k].s.material.map.dispose(); delete P[k]; };
  const jump = o => { if (o.jumps < 2) { o.v.y = o.jumps ? 8.4 : 9.6; o.jumps++; o.air = true; o.sq = -.25; onEvent('jump', o.id); } };
  function sim(o, dt, list) {
    o.idle += dt;
    if (!o.bot && o.idle > 1.5) o.in = { x: 0, y: 0 }; // a held stick repeats several times a second, so silence means let go
    if (o.bot) { o.think = (o.think || 0) - dt; if (o.think < 0) { o.think = rnd(.7, 2.4); const go = Math.random() < .65, home = Math.hypot(o.p.x - MID, o.p.z) > 9, goal = stars[Math.floor(Math.random() * stars.length)].position, a = home ? Math.atan2(-o.p.z, MID - o.p.x) : Math.random() < .3 ? Math.atan2(goal.z - o.p.z, goal.x - o.p.x) : rnd(0, 6.28); o.in = go ? { x: Math.cos(a) * .7, y: Math.sin(a) * .7 } : { x: 0, y: 0 }; if (Math.random() < .3) jump(o); } }
    const k = Math.min(1, dt * (o.air ? 5 : 11)); o.v.x += (o.in.x * 6.6 - o.v.x) * k; o.v.z += (o.in.y * 6.6 - o.v.z) * k; o.v.y -= 24 * dt; const py = o.p.y; o.p.addScaledVector(o.v, dt);
    let floor = 0, pad = null; keepIn(o.p, .6);
    for (const s of solids) { const dx = o.p.x - s.x, dz = o.p.z - s.z, m = s.r + .5; if (Math.abs(dx) < m && Math.abs(dz) < m) { if (py >= s.h - .25) { if (Math.abs(dx) < s.r + .25 && Math.abs(dz) < s.r + .25) { floor = s.h; pad = s; } } else if (Math.abs(dx) > Math.abs(dz)) { o.p.x = s.x + Math.sign(dx) * m; } else o.p.z = s.z + Math.sign(dz) * m; } }
    for (const e of list) { if (e === o) continue; const dx = o.p.x - e.p.x, dz = o.p.z - e.p.z, d = Math.hypot(dx, dz) || .01, dy = o.p.y - e.p.y; if (d < 1.15 && Math.abs(dy) < 1.7) { if (dy > 1 && o.v.y < 0) { o.v.y = 9.5; e.sq = .5; o.jumps = 1; onEvent('bonk', o.id); } else { const push = (1.15 - d) / 2; o.p.x += dx / d * push; o.p.z += dz / d * push; e.p.x -= dx / d * push; e.p.z -= dz / d * push; } } }
    if (o.p.y <= floor && py >= floor - .6 && o.v.y <= 0) { o.p.y = floor; if (o.air && o.v.y < -4) o.sq = .3; o.v.y = pad && pad.bounce ? pad.bounce : 0; o.air = !!(pad && pad.bounce); if (o.air) { o.sq = .4; onEvent('boing', o.id); } o.jumps = o.air ? 1 : 0; } else if (o.p.y > floor + .05) { o.air = true; if (!o.jumps) o.jumps = 1; }
    const bx = ball.p.x - o.p.x, bz = ball.p.z - o.p.z, bd = Math.hypot(bx, bz) || .01; if (bd < 1.25 && Math.abs(ball.p.y - o.p.y - .7) < 1.4) { ball.p.x = o.p.x + bx / bd * 1.25; ball.p.z = o.p.z + bz / bd * 1.25; const s = Math.max(3, Math.hypot(o.v.x, o.v.z) * 1.35); ball.v.set(bx / bd * s, Math.max(ball.v.y, 3.2), bz / bd * s); }
    for (const s of stars) if (s.visible && s.position.distanceTo(vec.set(o.p.x, o.p.y + .9, o.p.z)) < (s.big ? 1.5 : 1.15)) { o.stars += s.big ? 3 : 1; api.label(o.id, `${o.name}  ★${o.stars}`); onEvent(s.big ? 'bigstar' : 'star', o.id); s.visible = false; s.wait = s.big ? 5 : rnd(.4, 1.6); }
  }
  function pose(o, dt, dance) {
    const sp = Math.hypot(o.v.x, o.v.z); o.t += dt * (dance ? 7 : 4 + sp * 2); o.sq += (0 - o.sq) * Math.min(1, dt * 9);
    if (sp > .6 && !dance) { let want = Math.atan2(o.v.x, o.v.z), d = want - o.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); o.dir += d * Math.min(1, dt * 10); } else o.dir += Math.atan2(Math.sin(-o.dir), Math.cos(-o.dir)) * Math.min(1, dt * 2);
    const w = Math.sin(o.t), m = dance ? .7 : Math.min(1, sp / 5), up = o.air && !dance;
    o.g.position.copy(o.p); if (mode === 'row') o.g.position.y += (o.g.scale.y - 1) * .5; o.g.rotation.y = o.dir; o.body.scale.set(1 + o.sq * .5, 1 - o.sq * .7, 1 + o.sq * .5); o.body.position.y = o.by - o.sq * .5 + Math.abs(w) * .12 * m; o.body.rotation.z = w * (dance ? .2 : .09 * m); o.body.rotation.x = m * (dance ? 0 : .12);
    o.lf.position.set(-.3, .18 + Math.max(0, w) * .28 * m + (up ? .1 : 0), .05 + Math.cos(o.t) * .34 * m); o.rf.position.set(.3, .18 + Math.max(0, -w) * .28 * m, .05 - Math.cos(o.t) * .34 * m);
    const hy = up || dance ? 1.75 + (dance ? w * .25 : 0) : .95; o.lh.position.y += (hy - o.lh.position.y) * .3; o.rh.position.y += ((dance ? 1.75 - w * .25 : hy) - o.rh.position.y) * .3; o.lh.position.z = -Math.cos(o.t) * .3 * m; o.rh.position.z = Math.cos(o.t) * .3 * m;
  }
  // Emotes: 0 wave, 1 dance, 2 flip, 3 laugh, 4 love, 5 nap. Drawn on top of the normal pose, so people can keep running.
  const LONG = [1.8, 3, .8, 1.8, 1.8, 5];
  function act(o, dt) {
    const b = o.body, m = o.em; b.rotation.y = 0; o.rh.position.x = o.hx[1]; o.lh.position.x = o.hx[0]; if (!m) return; const t = m.t += dt;
    if (t > LONG[m.k] || (m.k === 5 && (o.in.x || o.in.y || o.air))) { o.em = null; return; } // moving wakes you up
    if (m.k === 0) { o.rh.position.y = 1.9; o.rh.position.x = o.hx[1] + .05 + Math.sin(t * 15) * .24; b.rotation.z = -.1; }
    else if (m.k === 1) { const k = (t % 1.5) / 1.5; if (k > .55) b.rotation.y = (k - .55) / .45 * 6.283; }
    else if (m.k === 2) { const k = t / LONG[2]; b.rotation.x = -6.283 * k * k * (3 - 2 * k); }
    else if (m.k === 3) { const k = Math.sin(t * 27); b.scale.y *= 1 + k * .09; b.position.y += Math.abs(k) * .1; b.rotation.x = -.2; }
    else if (m.k === 4) { b.rotation.z = Math.sin(t * 7) * .2; o.lh.position.set(o.hx[0] + .3, 1.15, .75); o.rh.position.set(o.hx[1] - .3, 1.15, .75); }
    else { const k = Math.min(1, t * 4, (LONG[5] - t) * 4); b.rotation.z = 1.4 * k; b.position.y += Math.sin(t * 2.4) * .04 - .12 * k; o.lf.position.set(-.3 + 1.2 * k, .18 + .3 * k, .05); o.rf.position.set(.3 + .6 * k, .18 + .75 * k, .05); o.lh.position.y = o.rh.position.y = .95 - .5 * k; }
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; const many = Object.keys(P).length > 10; if (!w || !h) return false; if (w === W && h === H && size.q === q && size.m === mode && size.c === many) return true; size.c = many; W = w; H = h; size.q = q; size.m = mode;
    const s = q * Math.min(1, 1600 / w); ren.setPixelRatio(1); ren.setSize(Math.round(w * s), Math.round(h * s), false); cam.aspect = w / h;
    if (mode === 'row') { cam.position.set(0, 2.8, 23); cam.lookAt(0, 1.2, 0); cam.setViewOffset(w, h, 0, -h * (many ? .275 : .32), w, h); } else if (mode === 'podium') { cam.position.set(0, 3.6, 16.5); cam.lookAt(0, 2.5, 0); cam.setViewOffset(w, h, w * .262, 0, w, h); } else { cam.position.set(0, 15, 25.5); cam.lookAt(0, 0, 0); cam.setViewOffset(w, h, 0, 0, w, h); } cam.updateProjectionMatrix(); if (mode === 'lobby') survey(); return true;
  }
  let last = 0, slow = 0, frames = 0, t0 = 0;
  function frame(now) {
    if (dead) return; raf = requestAnimationFrame(frame); if (!mode || !size()) { last = now; t0 = 0; return; }
    const gap = now - last; last = now; let dt = Math.min(.06, gap / 1000);
    if (!t0 || gap > 1000) { t0 = now; frames = 0; } else if (++frames && now - t0 > 3000) { const fps = frames / (now - t0) * 1000; t0 = now; frames = 0; if (fps < 22 && document.visibilityState === 'visible') { slow++; if (slow === 1) { q = .6; ren.shadowMap.enabled = false; sun.castShadow = false; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); } else if (slow === 2) q = .4; else if (fps < 11) return stop(true); } }
    const list = Object.values(P);
    if (mode === 'lobby') {
      for (const o of list) { const n = dt > .034 ? 2 : 1; for (let i = 0; i < n; i++) sim(o, dt / n, list); pose(o, dt, !!o.em && o.em.k === 1); act(o, dt); }
      ball.v.y -= 20 * dt; ball.v.x *= 1 - dt * .7; ball.v.z *= 1 - dt * .7; ball.p.addScaledVector(ball.v, dt); const hit = keepIn(ball.p, .7); if (hit & 1) ball.v.x *= -.8; if (hit & 2) ball.v.z *= -.8;
      for (const s of solids) { const dx = ball.p.x - s.x, dz = ball.p.z - s.z, m = s.r + .6; if (Math.abs(dx) < m && Math.abs(dz) < m && ball.p.y < s.h + .5) { if (ball.p.y > s.h + .1) { ball.p.y = s.h + .62; ball.v.y = Math.abs(ball.v.y) * .6 + 2; ball.v.x += rnd(-1, 1); } else if (Math.abs(dx) > Math.abs(dz)) { ball.p.x = s.x + Math.sign(dx) * m; ball.v.x *= -.8; } else { ball.p.z = s.z + Math.sign(dz) * m; ball.v.z *= -.8; } } }
      if (ball.p.y < .62) { ball.p.y = .62; ball.v.y = Math.abs(ball.v.y) > 1.5 ? Math.abs(ball.v.y) * .62 : 0; }
      ball.m.position.copy(ball.p); ball.m.rotation.x += ball.v.z * dt * 1.6; ball.m.rotation.z -= ball.v.x * dt * 1.6; for (let i = 0; i < stars.length; i++) { const s = stars[i]; if (!s.visible) { s.wait -= dt; if (s.wait > 0) continue; moveStar(s); s.visible = true; } s.rotation.y += dt * 3; s.position.y = s.base + Math.sin(now / 300 + i) * .12; }
    } else if (mode === 'row') {
      const n = list.length, gap = Math.min(3, (n > 10 ? 25 : 24) / n), base = n > 10 ? .8 : 1; // a big crowd stands closer together, with name tags at two heights
      list.forEach((o, i) => {
        const st = row.state[o.id] || '', x = (i - (n - 1) / 2) * gap, big = base * (st === 'talk' ? 1.25 : 1); o.s.scale.set(2.9 / base, .54 / base, 1); o.s.position.y = n > 10 && i % 2 ? -1.12 : n > 10 ? -.48 : -.38; o.v.y -= 24 * dt; o.p.y += o.v.y * dt; if (o.p.y <= 0) { o.p.y = 0; if (o.air) o.sq = .25; o.v.y = 0; o.air = false; o.jumps = 0; }
        const dx = x - o.p.x; o.p.x += dx * Math.min(1, dt * 6); o.v.x = Math.abs(dx) > .1 ? dx * 5 : 0; o.v.z = 0; o.p.z += (0 - o.p.z) * Math.min(1, dt * 5);
        if (row.was[o.id] !== st) { if (st === 'done' || st === 'win') { o.v.y = 8; o.air = true; } row.was[o.id] = st; }
        pose(o, dt, st === 'talk' || st === 'win'); if (st === 'todo') { o.body.rotation.z = Math.sin(now / 420 + i) * .1; o.rh.position.y = 1.5 + Math.sin(now / 210 + i) * .06; o.rh.position.x = o.hx[1] - .35; } else o.rh.position.x = o.hx[1]; const k = o.g.scale.x + (big - o.g.scale.x) * .15; o.g.scale.setScalar(k);
      });
    } else for (const o of list) { if (o.rank < 3) pose(o, dt, true); }
    if (snow) { const a = snow.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * 1.3; if (y < -4) y = 13; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(now / 900 + i) * .004); } a.needsUpdate = true; }
    ren.render(scene, cam);
  }
  const stop = failed => { dead = true; cancelAnimationFrame(raf); try { ren.dispose(); } catch (e) { } if (failed) onFail(); };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead) stop(true); });
  raf = requestAnimationFrame(frame);
  const api = {
    players(list) { const on = list.filter(p => p.on !== false); for (const k in P) if (!on.some(p => p.id === k && p.av === P[k].av && p.name === P[k].name)) drop(k); for (const p of on) if (!P[p.id]) { P[p.id] = make(p); if (mode === 'podium') P[p.id].g.visible = false; } },
    input(id, m) { const o = P[id]; if (!o || (mode !== 'lobby' && mode !== 'row')) return; if (mode === 'row') { if (m.j) jump(o); return; } const c = v => Math.max(-1, Math.min(1, +v || 0)); o.idle = 0; o.in = { x: c(m.x), y: c(m.y) }; if (m.j) jump(o); },
    // Where the join card sits (right and bottom edge, as shares of the screen), so nobody can hide behind it
    sign(r, b) { if (Math.abs(sign[0] - r) + Math.abs(sign[1] - b) < .004) return; sign = [r, b]; if (mode === 'lobby') survey(); },
    emote(id, k) { const o = P[id]; if (!o || mode !== 'lobby' || !(LONG[k] > 0)) return; o.em = { k, t: 0 }; if (k === 2 && !o.air) { o.v.y = 9.6; o.jumps = 1; o.air = true; o.sq = -.25; } },
    mode(m, order = []) {
      const key = m + (m === 'podium' ? order.join() : ''); if (key === this.key) return; this.key = key; const was = mode; mode = m; canvas.style.display = m ? 'block' : 'none'; room.visible = m === 'lobby'; blocks.visible = m === 'podium'; if (snow) snow.visible = m !== 'row'; deck.visible = m === 'row';
      for (const o of Object.values(P)) { o.rank = order.indexOf(o.id); if (o.rank < 0) o.rank = 99; if (m === 'lobby' && was !== 'lobby') { o.txt = null; this.label(o.id, o.stars ? `${o.name}  ★${o.stars}` : o.name); } if (m === 'podium') this.label(o.id, o.name); o.g.visible = m !== 'podium' || o.rank < 3; o.v.set(0, 0, 0); o.in = { x: 0, y: 0 }; o.em = null; o.body.rotation.y = 0; o.rh.position.x = o.hx[1]; o.lh.position.x = o.hx[0]; o.g.scale.setScalar(1); o.s.scale.set(2.9, .54, 1); o.s.position.y = m === 'row' ? -.38 : o.tagY; if (m === 'row') { o.p.set(o.p.x * .4, was === 'row' ? 0 : rnd(3, 7), 0); o.dir = 0; o.air = true; } if (m === 'podium' && o.rank < 3) { o.p.set(STEP[o.rank][0], STEP[o.rank][1], 0); o.dir = 0; } else if (m === 'lobby' && was !== 'lobby') { const at = spot(1); o.p.set(at[0], rnd(6, 12), at[1]); o.air = true; } }
    },
    // What each player is doing during a game: 'todo', 'done', 'talk' or 'win'
    states(m) { row.state = m; },
    label(id, text) { const o = P[id]; if (!o || o.txt === text) return; o.txt = text; o.s.material.map.dispose(); o.s.material.map = tag(text); },
    // Where to put a speech bubble, as a share of the screen
    head(id) { const o = P[id]; if (!o || !o.g.visible || !mode) return null; vec.set(o.p.x, o.p.y + (mode === 'row' ? o.top : o.s.position.y + .3) * o.g.scale.y, o.p.z).project(cam); return [(vec.x + 1) / 2, (1 - vec.y) / 2]; },
    stats: () => ({ q, slow, mode, n: Object.keys(P).length, pos: Object.values(P).map(o => [o.name, +o.p.x.toFixed(1), +o.p.y.toFixed(1), +o.p.z.toFixed(1), o.stars]), em: Object.values(P).filter(o => o.em).map(o => [o.name, o.em.k]) }), stop,
  };
  return api;
}
