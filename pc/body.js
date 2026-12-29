// Ekranda erkin yurish: maqsad tanlaydi, sekin tezlashadi, burilib yuradi, yuguradi, uzoq joyga sakraydi. Koordinata: oyoq turgan nuqta (ekran pikseli).
const Body = (() => {
  const W = 340, H = 640, SH = 260, FOOT = 14, PX = 92, KY = .56, PI = Math.PI, R = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  let ninja = null, ren, S, cam, blob, x = 600, y = 600, area = { x: 0, y: 0, width: 1366, height: 728 }, under = false, vx = 0, vy = 0, yaw = 0, goal = null, jump = null, plan = [], pose = 'stand', poseEnd = 0, held = false, cur = { x: 0, y: 0 }, lastSent = '', walkOn = true, rest = 0, hp = null, side = 0, ready = false, spin = 0;
  const B = { mode: 'idle', get moving() { return !!(goal || jump); }, get is3d() { return !!ninja; } };
  function start3d() {
    if (ninja) return true;
    try {
      ren = new THREE.WebGLRenderer({ canvas: document.getElementById('cv'), alpha: true, antialias: true, powerPreference: 'low-power' }); ren.setPixelRatio(Math.min(2, Math.max(1.25, devicePixelRatio))); ren.setSize(W, SH, false); ren.setClearColor(0, 0);
      S = new THREE.Scene(); cam = new THREE.PerspectiveCamera(16, W / SH, .1, 60); const d = SH / PX / 2 / Math.tan(8 * PI / 180), pitch = 17 * PI / 180, cy = (SH / 2 - FOOT) / PX; cam.position.set(0, cy + Math.sin(pitch) * d, Math.cos(pitch) * d); cam.lookAt(0, cy, 0);
      S.add(new THREE.HemisphereLight(0xffffff, 0x6a6f8c, .82)); const l = new THREE.DirectionalLight(0xfff0dc, .95); l.position.set(-2.5, 4, 4); S.add(l); const b = new THREE.DirectionalLight(0x9fc4ff, .55); b.position.set(3, 3, -4); S.add(b);
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(0,0,0,.55)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
      blob = new THREE.Mesh(new THREE.PlaneGeometry(1, .8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); blob.rotation.x = -PI / 2; S.add(blob); ninja = makeNinja(THREE); S.add(ninja.root);
      ren.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); ninja = null; ren = null; B.lost = true; document.body.classList.remove('d3'); });
      return true;
    } catch (e) { ninja = null; return false; }
  }
  B.look = is => { if (is && !B.lost && start3d()) document.body.classList.add('d3'); else document.body.classList.remove('d3'); };
  const on3d = () => ninja && document.body.classList.contains('d3');
  const minY = () => area.y + (on3d() ? 185 : 180), maxY = () => area.y + area.height - 4, minX = () => area.x + 48, maxX = () => area.x + area.width - 48;
  B.set = g => { area = g.area; x = g.x + W / 2; y = g.y + (under ? SH : H) - FOOT; if (!ready) { ready = true; y = maxY(); } x = cl(x, minX(), maxX()); y = cl(y, minY(), maxY()); push(); };
  function push() { const s = Math.round(x - W / 2) + ',' + Math.round(y - (under ? SH : H) + FOOT); if (s !== lastSent) { lastSent = s; const [a, b] = s.split(',').map(Number); api.pos(a, b); } }
  // Gap pufagi yoki oyna sig'adigan tomonni tanlaydi
  B.fit = () => {
    const h = document.getElementById('top').offsetHeight; if (!h) return; const need = h + 10, up = y - 184 - area.y, dn = area.y + area.height - y - 12; let u = under;
    if (up >= need) u = false; else if (dn >= need) u = true; else { u = false; goal = null; jump = { x0: x, y0: y, x1: x, y1: cl(area.y + 184 + need, minY(), maxY()), t: 0, T: .45, h: 25 }; }
    if (u !== under) { under = u; document.body.classList.toggle('under', u); lastSent = ''; }
    const nx = cl(x, area.x + W / 2, area.x + area.width - W / 2); if (Math.abs(nx - x) > 2 && !jump) jump = { x0: x, y0: y, x1: nx, y1: y, t: 0, T: .4, h: 20 }; else if (jump) jump.x1 = nx; push();
  };
  B.act = (m, ms) => { B.mode = m; if (!['idle', 'walk'].includes(m)) { goal = null; plan = []; poseEnd = 0; } };
  B.stop = () => { goal = null; plan = []; };
  B.hold = v => { held = v; goal = null; jump = null; plan = []; if (!v) { poseEnd = performance.now() + 900; pose = 'land'; if (ninja) ninja.st.mode = ''; if (shake > 2600) { plan = [ps('dizzy', TR.dizzy)]; rest = performance.now() + 5500; poseEnd = performance.now() + 450; } } shake = 0; hp = null; };
  B.cursor = c => { cur = c; }; B.walk = v => { walkOn = v; if (!v) B.stop(); };
  const to = (gx, gy, run) => ({ k: 'go', x: cl(gx, minX(), maxX()), y: cl(gy, minY(), maxY()), run }), any = () => [R(minX(), maxX()), R(minY(), maxY())];
  const leap = (gx, gy) => ({ k: 'jump', x: cl(gx, minX(), maxX()), y: cl(gy, minY(), maxY()) }), ps = (p, s) => ({ k: 'pose', p, s });
  // Bo'sh vaqtda nima qilishni o'zi tanlaydi
  function think() {
    const r = Math.random(), [ax, ay] = any(), ang = R(0, 2 * PI);
    if (!on3d()) return [to(ax, ay)];
    if (r < .24) return [trick()]; if (r < .44) return [to(ax, ay), Math.random() < .3 ? trick() : ps('stand', R(1, 3))]; if (r < .52) return [to(ax, ay, true), ps('land', .5), ps('look', 3)]; if (r < .64) return [leap(x + Math.cos(ang) * R(140, 320), y + Math.sin(ang) * R(110, 300)), ps('stand', 1.5)];
    if (r < .7) return [leap(x + R(-220, 220), y - R(100, 260)), leap(ax, ay), ps('look', 3)]; if (r < .75) return [ps('look', 4)]; if (r < .82) return [ps('stretch', 3.4)]; if (r < .91) return [ps('sit', R(6, 14))]; if (r < .97) return [ps('punch', 5.4)]; return [ps('exercise', 11)];
  }
  // Qiliqlar va davomiyligi (soniya)
  const TR = { wave: 2.2, bow: 2.2, clap: 2, laugh: 2.6, sneeze: 2.2, yawn: 3.3, scratch: 1.9, shrug: 2, dab: 2.2, guitar: 5, dizzy: 4.2, meditate: 9 }, FX = { sneeze: ['💨', 4], guitar: ['🎵', 9], dizzy: ['💫', 6], meditate: ['✨', 5], yawn: ['💤', 2], laugh: ['😄', 3], clap: ['👏', 3] }; let shake = 0, greet = 0, lastTr = '';
  B.TR = TR; const trick = () => { const n = new Date().getHours(), k = Object.keys(TR).filter(q => q !== lastTr && q !== 'dizzy' && q !== 'shrug'); lastTr = n >= 21 && Math.random() < .5 ? 'yawn' : k[Math.random() * k.length | 0]; return ps(lastTr, TR[lastTr]); };
  B.any = () => { const k = Object.keys(TR).filter(q => q !== 'shrug'); return k[Math.random() * k.length | 0]; };
  B.flip = () => { goal = null; plan = []; poseEnd = 0; if (!jump) jump = { x0: x, y0: y, x1: x, y1: y, t: 0, pre: .4, T: .78, h: 95, flip: true, z: 0 }; };
  const face = (a, dt, k = 9) => { let d = ((a - yaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; yaw += cl(d * k, -8, 8) * dt; return Math.abs(d); };
  const still0 = () => B.mode === 'idle' && document.getElementById('bubble').hidden && !quiet();
  let last = performance.now(), skip = 0, lt = 0;
  function frame(now) {
    requestAnimationFrame(frame); const calm = !goal && !jump && !held && ['idle', 'sleep', 'weak'].includes(B.mode); if (calm && (skip = !skip)) return; const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now; if (!ready || document.hidden) return;
    const near = !held && Math.abs(cur.x - x) < 95 && cur.y > y - 215 && cur.y < y + 45; if (near && goal && !jump) { goal = null; plan = []; } if (near) { rest = Math.max(rest, now + 1800); if (on3d() && now - greet > 6e5 && still0() && poseEnd <= now && !jump) { greet = now; pose = 'wave'; poseEnd = now + 2000; } } // sichqoncha yaqinlashsa to'xtab kutadi
    const ui = quiet(), bub = !document.getElementById('bubble').hidden; let m = B.mode, dist = 0, o = {}, still = m === 'idle' || m === 'walk', ppx = x, ppy = y;
    if (held) { m = 'hang'; if (hp) shake += Math.hypot(cur.x - hp.x, cur.y - hp.y); if (hp) side += (cl((cur.x - hp.x) / dt / 900, -1, 1) - side) * Math.min(1, dt * 8); hp = { ...cur }; o.side = side; o.swing = Math.sin(t * 6) * .4; face(0, dt); }
    else if (jump) { const j = jump; j.t += dt; const pre = j.pre || 0, q = cl((j.t - pre) / j.T, 0, 1); if (j.t < pre) { m = 'crouch'; if (j.a != null) face(j.a, dt, 14); } else { m = 'air'; o.air = q; o.flip = j.flip; x = j.x0 + (j.x1 - j.x0) * q; y = j.y0 + (j.y1 - j.y0) * q; j.z = 4 * q * (1 - q) * j.h; if (j.flip) spin = q > .12 ? (3 * ((q - .12) / .8) ** 2 - 2 * ((q - .12) / .8) ** 3) * 2 * PI : 0; if (q >= .92 && j.flip) spin = 0; } if (q >= 1) { jump = null; spin = 0; if (still) { pose = 'land'; poseEnd = now + 650; if (ninja) ninja.st.mode = ''; } } }
    else if (still) {
      if (goal && !ui && !bub) {
        const dx = goal.x - x, dy = (goal.y - y) / KY, d = Math.hypot(dx, dy), a = Math.atan2(dx, dy), off = face(a, dt, 6), top = goal.run ? 285 : 92, sp = Math.hypot(vx, vy), want = Math.min(top, Math.sqrt(2 * (goal.run ? 420 : 170) * d)) * Math.max(0, Math.cos(Math.min(PI / 2, off))), ns = sp + cl(want - sp, -520 * dt, (goal.run ? 340 : 170) * dt);
        vx = Math.sin(yaw) * ns; vy = Math.cos(yaw) * ns; dist = ns * dt; if (d < 5 || (d < 40 && off > 1.4 && sp < 12)) { goal = null; vx = vy = 0; } else { x += vx * dt; y += vy * dt * KY; } m = ns > 150 ? 'run' : ns > 6 || off > .4 ? 'walk' : 'stand'; if (off > .4 && ns < 20) dist = Math.max(dist, 34 * dt); o.speed = ns / 92;
      } else {
        vx = vy = 0; m = poseEnd > now ? pose : 'stand'; if (ui || bub) { goal = null; plan = []; if (m !== 'land') m = 'stand'; }
        else if (poseEnd <= now) { if (plan.length) { const s = plan.shift(); if (s.k === 'go') goal = s; else if (s.k === 'pose') { pose = s.p; poseEnd = now + s.s * 1000; if (ninja) ninja.st.mode = ''; if (FX[pose]) fx(...FX[pose]); } else { const dx = s.x - x, dy = s.y - y, L = Math.hypot(dx, dy); if (L > 60) jump = { x0: x, y0: y, x1: s.x, y1: s.y, t: 0, pre: .42, T: .5 + L / 900, h: 45 + L * .12, a: Math.atan2(dx, dy / KY), flip: L > 170 && Math.random() < .5, z: 0 }; } } else if (now > rest) { rest = now + R(1200, 5200); if (walkOn) plan = think(); } }
        if (!jump && m !== 'land') face(m === 'punch' || m === 'exercise' ? .75 : cl((cur.x - x) / 700, -.6, .6), dt, 4);
      }
    } else { vx = vy = 0; face(m === 'exercise' || m === 'fight' ? .75 : m === 'sleep' ? PI / 2 : 0, dt, 4); }
    x = cl(x, minX(), maxX()); y = cl(y, minY(), maxY()); if (!held) push();
    B.pose = m; if (!on3d()) { const e = document.getElementById('pet'), w = m === 'walk' || m === 'run' || m === 'air'; if (still && !held) { e.classList.toggle('walk', w); document.getElementById('flip').className = w && Math.sin(yaw) < -.2 ? 'left' : ''; } return; }
    const k = Math.max(dt, .008), sx = (x - ppx) / k, sy = (y - ppy) / k, c = Math.cos(yaw), s = Math.sin(yaw), wx = -sx / 30, wz = -sy / 30; o.wind = { x: wx * c - wz * s, y: jump && jump.z ? 2 : 0, z: wx * s + wz * c }; o.dphase = dist / PX / ninja.stride(m === 'run') * 2 * PI; o.look = { x: cl((cur.x - x) / 420, -1, 1), y: cl((y - 140 - cur.y) / 380, -1, 1) };
    const z = jump && jump.z ? jump.z / PX : 0; ninja.root.rotation.set(0, yaw, 0); ninja.root.position.set(m === 'sleep' ? -.05 : 0, z, 0);
    if (spin) { ninja.root.rotation.order = 'YXZ'; ninja.root.rotation.x = spin; const h = .75; ninja.root.position.y = z + h - h * Math.cos(spin); ninja.root.position.z = -h * Math.sin(spin) * Math.cos(yaw); ninja.root.position.x = -h * Math.sin(spin) * Math.sin(yaw); }
    ninja.update(m, t, dt, o); const f = 1 / (1 + z * 1.6); blob.visible = !held; blob.scale.set((m === 'sleep' ? 2 : .95) * f, m === 'sleep' ? 1 : .95 * f, 1); blob.material.opacity = f; ren.render(S, cam);
  }
  requestAnimationFrame(frame); B.pos = () => ({ x, y, under, area }); B.go = (a, b, r) => { plan = []; jump = null; goal = to(a, b, r); poseEnd = 0; }; B.leap = (a, b) => { goal = null; poseEnd = 0; plan = [leap(a, b)]; }; return B;
})();
