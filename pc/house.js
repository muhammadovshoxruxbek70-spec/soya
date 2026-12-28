// Personajning 3D uyi (shaharcha uslubida). Kun va tun kompyuter soatiga qarab almashadi.
(async () => {
const $ = i => document.getElementById(i), st = await api.state(), T = THREE, PI = Math.PI, R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
$('ttl').textContent = `${st.name}ning uyi`; document.title = `${st.name}ning uyi`;
const reminders = async () => { const r = await api.do('reminders'); $('rl').textContent = r.list && r.list.length ? r.list.map(x => { const d = new Date(x.at); return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')} ${d.toTimeString().slice(0, 5)} — ${x.text}`; }).join('\n') : "Hozircha yo'q."; };
reminders(); setInterval(reminders, 5000);
let ren; try { ren = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !!window.TEST }); } catch { $('st').textContent = "Videokarta 3D ni ochmadi. Drayverni yangilab ko'ring."; return; }
{ const g = ren.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); window.GLR = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '?'; }
ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; $('scene').append(ren.domElement);
const S = new T.Scene(), cam = new T.PerspectiveCamera(42, 1, .1, 400); cam.position.set(15, 14, 21);
const ctl = new T.OrbitControls(cam, ren.domElement); ctl.target.set(0, 1, 1); ctl.enableDamping = true; ctl.maxPolarAngle = 1.45; ctl.minDistance = 6; ctl.maxDistance = 60;
const size = () => { ren.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; size(); addEventListener('resize', size);
const hemi = new T.HemisphereLight(0xe3f0ff, 0x4d6b3c, .7), sun = new T.DirectionalLight(0xfff1d6, 1.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, far: 90 }); sun.shadow.bias = -.0008; S.add(hemi, sun); S.fog = new T.Fog(0x9fd0ff, 45, 130);
const mc = {}, M = (c, o) => { const k = c + JSON.stringify(o || ''); return mc[k] || (mc[k] = new T.MeshStandardMaterial({ color: c, roughness: .85, ...o })); };
const add = (g, m, x, y, z, p = S, sh = true) => { const o = new T.Mesh(g, typeof m === 'number' ? M(m) : m); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = true; p.add(o); return o; };
const B = (w, h, d, m, x, y, z, p, sh) => add(new T.BoxGeometry(w, h, d), m, x, y, z, p, sh), CY = (a, b, h, m, x, y, z, p, s = 18) => add(new T.CylinderGeometry(a, b, h, s), m, x, y, z, p), SP = (r, m, x, y, z, p) => add(new T.SphereGeometry(r, 22, 16), m, x, y, z, p);
const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };

// Hovli
const gt = tex(256, 256, g => { g.fillStyle = '#7cb36a'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { g.fillStyle = pick(['#74ab61', '#86bd72', '#6fa65d', '#8cc277']); g.fillRect(R(0, 256), R(0, 256), 2, 3); } }); gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(30, 30);
add(new T.PlaneGeometry(260, 260), new T.MeshStandardMaterial({ map: gt, roughness: 1 }), 0, 0, 0, S, false).rotation.x = -PI / 2;
for (let i = 0; i < 6; i++) B(1.5, .08, .75, 0xcfc6b4, 0, .04, 5.6 + i);
for (let x = -9; x <= 9; x++) { B(.16, 1, .08, 0xf3ead9, x, .5, -7.5); if (Math.abs(x) > 1) B(.16, 1, .08, 0xf3ead9, x, .5, 11.5); } for (let z = -7; z <= 11; z++) [-9.4, 9.4].forEach(x => B(.08, 1, .16, 0xf3ead9, x, .5, z));
[-7.5, 11.5].forEach(z => z < 0 ? B(18.8, .1, .06, 0xf3ead9, 0, .72, z) : [-5.4, 5.4].forEach(x => B(8, .1, .06, 0xf3ead9, x, .72, z))); [-9.4, 9.4].forEach(x => B(.06, .1, 19, 0xf3ead9, x, .72, 2));
const tree = (x, z, s, c) => { CY(.16 * s, .24 * s, 1.7 * s, 0x7a5230, x, .85 * s, z); [[0, 2.5, 0, 1.15], [.7, 2.1, .2, .8], [-.6, 2.2, -.3, .85]].forEach(q => add(new T.IcosahedronGeometry(q[3] * s, 1), M(c, { flatShading: true }), x + q[0] * s, q[1] * s, z + q[2] * s)); };
tree(-7.4, 8, 1.1, 0xf09ab5); tree(7.6, -5.6, 1.2, 0x4b9a47); tree(-7.8, -5.4, 1, 0x3f8a3d); for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2; tree(Math.cos(a) * R(17, 32), Math.sin(a) * R(17, 32) + 2, R(1, 1.9), pick([0x4b9a47, 0x3f8a3d, 0x5aa54f])); }
CY(1.5, 1.5, .1, 0xa8a29e, 6.4, .05, 8.6); CY(1.3, 1.3, .12, M(0x3d86c6, { roughness: .15 }), 6.4, .06, 8.6); [[5.1, 9.6], [7.8, 9.3], [7.4, 7.4]].forEach(p => add(new T.IcosahedronGeometry(.3, 0), M(0x9a9a98, { flatShading: true }), p[0], .15, p[1]));
CY(.14, .16, 1.9, 0x8a5a33, -5.2, .95, 8.4); CY(.3, .3, .5, 0xd8344f, -5.2, 1.5, 8.4); B(1.2, .1, .1, 0x8a5a33, -5.2, 1.2, 8.7); // mashq ustuni
B(.12, 1, .12, 0x6b4a2b, 1.6, .5, 11.2); B(.5, .34, .34, 0xd8344f, 1.6, 1.1, 11.2);

// Uy: orqa va chap devor doim turadi, tom bilan old devorlar ko'tariladi
const wood = tex(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = ['#c99a63', '#c2925b', '#d0a26c', '#bd8c56'][i % 4]; g.fillRect(0, i * 64, w, 63); g.fillStyle = '#a87744'; g.fillRect((i * 173) % w, i * 64, 3, 63); } });
B(12.6, .3, 9.6, 0x9aa0a8, 0, .06, 0); add(new T.PlaneGeometry(12, 9), new T.MeshStandardMaterial({ map: wood }), 0, .22, 0, S, false).rotation.x = -PI / 2;
const wall = 0xf5e6cf, trim = 0x5a3b28, glow = new T.MeshStandardMaterial({ color: 0xbfe2f5, emissive: 0xffcf7a, emissiveIntensity: 0 });
const win = (x, y, z, ry, p) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; (p || S).add(g); B(1.7, 1.3, .3, trim, 0, 0, 0, g); B(1.45, 1.05, .34, glow, 0, 0, 0, g, false); B(.07, 1.05, .38, trim, 0, 0, 0, g); B(1.45, .07, .38, trim, 0, 0, 0, g); };
B(12.2, 3.4, .22, wall, 0, 1.9, -4.5); B(.22, 3.4, 9, wall, -6, 1.9, 0); B(12.24, .3, .26, trim, 0, .35, -4.5); B(.26, .3, 9, trim, -6, .35, 0); win(-3.6, 2.3, -4.5, 0); win(3.4, 2.4, -4.5, 0); win(-6, 2.3, 1.6, PI / 2);
const shell = new T.Group(); S.add(shell);
[[-3.5, 5], [3.5, 5]].forEach(([x, w]) => B(w, 3.4, .22, wall, x, 1.9, 4.5, shell)); B(2, .8, .22, wall, 0, 3.2, 4.5, shell); B(.22, 3.4, 9, wall, 6, 1.9, 0, shell); win(-3.5, 2.2, 4.5, 0, shell); win(3.5, 2.2, 4.5, 0, shell); win(6, 2.2, 0, PI / 2, shell);
B(1.7, 2.6, .14, 0xd8344f, 0, 1.5, 4.5, shell); SP(.08, 0xf6c945, .6, 1.5, 4.62, shell); B(2.4, .14, 1.2, 0x23263a, 0, 2.95, 5.1, shell);
const rg = new T.Shape([[-6.9, 0], [-7.5, .5], [0, 3.5], [7.5, .5], [6.9, 0], [0, 2.9]].map(p => new T.Vector2(...p))), gable = new T.Shape([[-6.1, 0], [0, 2.75], [6.1, 0]].map(p => new T.Vector2(...p)));
const roof = add(new T.ExtrudeGeometry(rg, { depth: 10.6, bevelEnabled: false }), 0x2f3550, 0, 3.6, -5.3, shell); B(.4, .4, 10.8, 0xd8344f, 0, 7.05, 0, shell); [-4.55, 4.4].forEach(z => add(new T.ExtrudeGeometry(gable, { depth: .15, bevelEnabled: false }), wall, 0, 3.6, z, shell)); B(1, 2.4, 1, 0x9a4f3a, 3.4, 5.9, -2, shell);
const label = tex(512, 128, (g, w, h) => { g.fillStyle = '#23263a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc94d'; g.font = '800 74px "Segoe UI",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(st.name.toUpperCase(), w / 2, h / 2 + 4, w - 40); });
add(new T.PlaneGeometry(3, .75), new T.MeshBasicMaterial({ map: label }), 0, 4.6, 4.58, shell, false);
// Yotoq
B(2.2, .45, 3.1, 0x6b4a33, -4.5, .45, -2.8); B(2, .25, 2.9, 0xf8fafc, -4.5, .78, -2.8); B(2.06, .16, 1.9, 0xd8344f, -4.5, .9, -2.25); B(1.3, .22, .6, 0xffffff, -4.5, 1, -3.85); B(2.2, 1.3, .16, 0x5a3b28, -4.5, .9, -4.3); B(.8, .7, .7, 0x6b4a33, -2.8, .57, -3.9); CY(.12, .18, .35, 0xf6c945, -2.8, 1.1, -3.9); const lampM = new T.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffc860, emissiveIntensity: .2 }); CY(.2, .34, .36, lampM, -2.8, 1.42, -3.9);
// Oshxona
B(4, 1.1, .9, 0xe9eef5, 3.4, .77, -3.9); B(4.1, .1, 1, 0x4b5563, 3.4, 1.36, -3.9); B(.6, .7, .5, 0x23263a, 2.1, 1.75, -3.9); B(1.1, 2.6, .9, 0xc8d3e0, 5.2, 1.5, -3.9); B(.06, .7, .06, 0x64748b, 4.75, 1.8, -3.42); CY(.13, .1, .24, 0xd8344f, 3.2, 1.52, -3.8); CY(.13, .1, .24, 0x1fa79a, 3.7, 1.52, -3.8);
CY(.85, .85, .1, 0xc08a52, 3.3, 1, -1.2); CY(.1, .3, .8, 0x6b4a33, 3.3, .6, -1.2); CY(.38, .38, .12, 0xd8344f, 4.6, .62, -1.2); CY(.08, .2, .4, 0x4b5563, 4.6, .4, -1.2); CY(.38, .38, .12, 0xd8344f, 2, .62, -1.2); CY(.08, .2, .4, 0x4b5563, 2, .4, -1.2);
// Ish stoli
B(.95, .1, 2.6, 0xc08a52, -5.2, 1.1, 1.7); [[-5.55, .5], [-5.55, 2.9], [-4.85, .5], [-4.85, 2.9]].forEach(p => B(.08, .9, .08, 0x4b5563, p[0], .65, p[1]));
const scrC = document.createElement('canvas'); scrC.width = 256; scrC.height = 144; const scrT = new T.CanvasTexture(scrC); B(.08, .95, 1.6, 0x111827, -5.45, 1.85, 1.7); B(.2, .3, .2, 0x374151, -5.45, 1.3, 1.7); const scr = add(new T.PlaneGeometry(1.5, .85), new T.MeshBasicMaterial({ map: scrT }), -5.4, 1.85, 1.7, S, false); scr.rotation.y = PI / 2; B(.3, .04, .8, 0x23263a, -5, 1.17, 1.7);
CY(.4, .4, .14, 0x23263a, -4, .72, 1.7); CY(.07, .3, .45, 0x64748b, -4, .45, 1.7); B(.1, .9, .75, 0x23263a, -3.62, 1.2, 1.7);
// Divan, gilam, kolonka, gantellar
CY(1.75, 1.75, .04, 0x8e2f48, 1.3, .25, 2, S, 40); CY(1.35, 1.35, .05, 0xf0c56a, 1.3, .25, 2, S, 40); CY(.95, .95, .06, 0x2f4a86, 1.3, .25, 2, S, 40); B(1.1, .5, 2.4, 0x2f6f8f, 5.1, .5, 1.6); B(.3, 1, 2.4, 0x28607c, 5.6, .85, 1.6); [.3, 2.9].forEach(z => B(1.1, .75, .25, 0x28607c, 5.1, .6, z)); B(.7, 1.5, .6, 0x1b1e2e, -1.2, .97, -4); [.7, 1.25].forEach(y => { const c = CY(.22, .22, .05, 0xd8344f, -1.2, y, -3.68); c.rotation.x = PI / 2; });
const dumb = (x, z) => { const g = new T.Group(); g.position.set(x, .4, z); S.add(g); const a = CY(.05, .05, .6, 0x94a3b8, 0, 0, 0, g); a.rotation.z = PI / 2; [-.3, .3].forEach(q => { const c = CY(.18, .18, .14, 0x23263a, q, 0, 0, g); c.rotation.z = PI / 2; }); }; dumb(-2.2, 3.4); dumb(-1.4, 3.6);
[[-1.6, .5], [-.4, .7]].forEach(([x, w]) => { }); B(1.4, .9, .06, 0xf6c945, .7, 2.5, -4.36); B(1.25, .75, .07, 0x2f4a86, .7, 2.5, -4.35); const katana = B(1.6, .07, .07, 0x15172a, .7, 1.75, -4.3); B(.3, .1, .1, 0xd8344f, .15, 1.75, -4.3); CY(.25, .2, .4, 0xffffff, 1.7, .42, -4); add(new T.IcosahedronGeometry(.5, 1), M(0x3f8f46, { flatShading: true }), 1.7, 1, -4);
const pl = [[-3, 2.9, -2], [3, 3, -1], [0, 3, 2.5]].map(p => { const l = new T.PointLight(0xffd59a, 0, 12, 1.5); l.position.set(...p); S.add(l); return l; });

// Personaj
const me = new T.Group(); S.add(me); let P = null, sprite = null;
if (st.char === 'ninja' && !st.image) {
  P = makeNinja(T); me.add(P.root); P.root.scale.setScalar(.98);
} else {
  const im = new Image(), c = CHAR(st.char); im.src = st.image || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(c.svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace('width="170" height="170">', 'width="512" height="512"><style>.shut,.joy,.m2{visibility:hidden}</style>'));
  await im.decode().catch(() => { }); const t = tex(512, 512, g => { const k = Math.min(512 / (im.width || 512), 512 / (im.height || 512)), w = (im.width || 512) * k, h = (im.height || 512) * k; try { g.drawImage(im, (512 - w) / 2, 512 - h, w, h); } catch { } });
  sprite = new T.Sprite(new T.SpriteMaterial({ map: t, alphaTest: .1 })); sprite.scale.set(2.1, 2.1, 1); sprite.center.set(.5, .06); me.add(sprite);
}
// Mashg'ulotlar: yo'l har doim xona o'rtasidan o'tadi, hovliga eshikdan chiqadi
const ACT = {
  sleep: { b: '🛏️ Uxla', s: 'Uxlayapti', at: [-3, -2.4], to: [-4.5, -3.1], y: 1.0, say: ['Zzz…'], p: 'sleep' },
  work: { b: '💻 Ishla', s: 'Kompyuterda ishlayapti', at: [-3.1, 1.7], to: [-4, 1.7], y: .42, r: -PI / 2, say: ['Yangi video tayyorlayapman', 'Render ketyapti…', "Prevyu chiroyli chiqdi"], p: 'type' },
  coffee: { b: '☕ Choy ich', s: 'Choy ichyapti', at: [2, -.2], to: [2, -1.2], y: .33, r: PI / 2, say: ["Ko'k choy — eng zo'ri", 'Siz ham bir piyola iching'], p: 'drink' },
  train: { b: "🥷 Mashq", s: 'Hovlida mashq qilyapti', out: 1, at: [-4.2, 8.4], r: -PI / 2, say: ['Ha! Ha! Yah!', 'Tezlik — kuch!'], p: 'punch' },
  dance: { b: '🎵 Raqs', s: 'Raqsga tushyapti', at: [1.3, 2], say: ['🎶 🎶 🎶', 'Qo\'shilasizmi?'], p: 'dance' },
  rest: { b: '🛋️ Dam ol', s: 'Divanda dam olyapti', at: [4, 1.6], to: [5, 1.6], y: .35, r: -PI / 2, say: ['Biroz dam olay', 'Bugun yaxshi ishladik'], p: 'sit' },
  pond: { b: '🌿 Hovli', s: 'Hovlida sayr qilyapti', out: 1, at: [4.6, 8.4], r: PI / 2, say: ['Havo zo\'r ekan', 'Hovuzda baliq ko\'rdim!'], p: 'look' },
};
let cur = null, path = [], until = 0, sayT = 0, inside = true, pose = 'stand', phase = 0; me.position.set(0, .22, 1);
function go(k, sec) {
  const a = ACT[k]; if (cur && ACT[cur].to && !path.length) { me.position.x = ACT[cur].at[0]; me.position.z = ACT[cur].at[1]; }
  path = []; if (inside) path.push([0, .5]); if (inside && a.out) path.push([0, 4], [0, 6.4]); if (!inside && !a.out) path.push([0, 6.4], [0, 4], [0, .5]); if (!inside && a.out) path.push([0, 6.6]);
  path.push(a.at); cur = k; until = performance.now() + (sec || R(25, 50)) * 1000; $('st').textContent = 'Ketyapti…'; $('tag').hidden = true;
}
const next = () => { const h = new Date().getHours(); if (h >= 23 || h < 6) return go('sleep', 600); go(pick(Object.keys(ACT).filter(k => k !== cur && k !== 'sleep' && (k !== 'work' || h >= 8)))); };
function speak(t) { $('tag').textContent = t; $('tag').hidden = false; sayT = performance.now() + 3800; }
Object.keys(ACT).forEach(k => { const b = document.createElement('button'); b.textContent = ACT[k].b; b.onclick = () => go(k, 60); $('bar').append(b); });
let open = 0, want = 0; const rb = document.createElement('button'); rb.onclick = () => { want = want ? 0 : 1; rt(); }; const rt = () => rb.textContent = want ? '🏠 Tomini yop' : '🏠 Ichini ko\'rsat'; rt(); $('bar').append(rb);
const cb = document.createElement('button'); cb.className = 'main'; cb.textContent = '🖥️ Ekranga chaqir'; cb.onclick = () => api.callOut(); $('bar').append(cb);
setTimeout(() => { if (!want) { want = 1; rt(); } }, 2600); next();
const sky = new T.Color(), day = new T.Color(0x9fd0ff), dusk = new T.Color(0xf2a36b), nightC = new T.Color(0x0b1430); S.background = sky; let last = performance.now(), v = new T.Vector3(), sd = 0;
function light() { const d = new Date(), h = window.TESTH ?? d.getHours() + d.getMinutes() / 60, el = Math.sin((h - 6) / 12 * PI), D = Math.max(0, Math.min(1, (el + .12) / .45)), k = h > 4 && h < 20.5 ? Math.max(0, 1 - Math.abs(el) / .3) : 0; sun.position.set(Math.cos((h - 6) / 12 * PI) * 22 + 6, Math.max(el, .15) * 26 + 6, 16); sun.intensity = .14 + D * .72; hemi.intensity = .3 + .3 * D; sky.copy(nightC).lerp(day, D).lerp(dusk, k * .5); S.fog.color.copy(sky); glow.emissiveIntensity = (1 - D) * 1.2; lampM.emissiveIntensity = .2 + (1 - D) * 1.3; pl.forEach(l => l.intensity = .12 + (1 - D) * .9); }
function screen_(t) { const g = scrC.getContext('2d'); g.fillStyle = '#0b1220'; g.fillRect(0, 0, 256, 144); ['#3b82f6', '#8b5cf6', '#f59e0b', '#22c55e'].forEach((c, i) => { g.fillStyle = c; g.fillRect(12 + i * 26, 78 + i * 15, 120 - i * 14, 11); }); g.fillStyle = '#1e3a5f'; g.fillRect(12, 10, 110, 60); g.fillStyle = '#d8344f'; g.beginPath(); g.arc(67, 40, 14, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(12 + (t * 18) % 230, 74, 2, 64); scrT.needsUpdate = true; }
function doPose(p, t) {
  if (sprite) { sprite.position.y = p === 'walk' ? Math.abs(Math.sin(t * 9)) * .12 : p === 'dance' || p === 'punch' ? Math.abs(Math.sin(t * 6)) * .3 : Math.sin(t * 2) * .015; sprite.material.rotation = p === 'sleep' ? PI / 2 : p === 'dance' ? Math.sin(t * 6) * .16 : 0; return; }
  const gone = t - (doPose.t || t), dt = Math.min(.05, gone); doPose.t = t; P.update(p, t, dt, { speed: 1, dphase: p === 'walk' ? dt * 1.45 / .98 / P.stride(false) * 2 * PI : 0, seatH: ['sit', 'type', 'drink'].includes(p) ? .43 : null, wind: { x: 0, y: 0, z: p === 'walk' ? -6 : 0 } });
}
function frame(now) {
  requestAnimationFrame(frame); window.FR = (window.FR || 0) + 1; const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now;
  if (path.length) { const [x, z] = path[0], dx = x - me.position.x, dz = z - me.position.z, d = Math.hypot(dx, dz), s = (P ? 1.45 : 2.3) * dt; pose = 'walk'; const q = Math.atan2(dx, dz); let df = ((q - me.rotation.y + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; me.rotation.y += df * Math.min(1, dt * 10); if (d <= s) { me.position.x = x; me.position.z = z; path.shift(); if (!path.length) { const a = ACT[cur]; pose = a.p; if (a.to) { me.position.x = a.to[0]; me.position.z = a.to[1]; } me.rotation.y = a.r ?? 0; $('st').textContent = a.s; speak(pick(a.say)); } } else { me.position.x += dx / d * s; me.position.z += dz / d * s; } inside = me.position.z < 4.6; }
  else { if (now > until) next(); else if (now > sayT + 9000) speak(pick(ACT[cur].say)); }
  const a = ACT[cur]; me.position.y = path.length ? (inside ? .22 : .04) : a.y != null ? a.y + (a.p === 'sleep' ? 0 : .0) : inside ? .22 : .04; doPose(pose, t);
  open += (want - open) * Math.min(1, dt * 3); shell.position.y = open * 16; shell.visible = open < .93; 
  if (now > sayT) $('tag').hidden = true; if (!$('tag').hidden) { v.set(me.position.x, me.position.y + (pose === 'sleep' ? 1.2 : 2.35), me.position.z).project(cam); $('tag').style.left = (v.x + 1) / 2 * innerWidth + 'px'; $('tag').style.top = (1 - v.y) / 2 * innerHeight + 'px'; if (open < .5 && inside) $('tag').hidden = true; }
  if (now - sd > 200) { sd = now; light(); screen_(t); } ctl.update(); ren.render(S, cam);
}
requestAnimationFrame(frame); window.H = { go, skip: () => { while (path.length) { const p = path.shift(); me.position.x = p[0]; me.position.z = p[1]; inside = me.position.z < 4.6; } path.push([me.position.x + .01, me.position.z]); }, cam, ctl };
})();
