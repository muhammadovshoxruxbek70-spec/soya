// "Soya" so'zini eshitish: hammasi shu kompyuterda hisoblanadi, ovoz hech qayerga yuborilmaydi va saqlanmaydi.
// Tovush xususiyatlari modeli: Google speech_embedding (Apache 2.0).
class Wake {
  constructor(ab) {
    const v = new DataView(ab); let p = 0; const f = n => { const a = new Float32Array(n); for (let i = 0; i < n; i++, p += 4) a[i] = v.getFloat32(p, true); return a; }, i32 = () => (p += 4, v.getInt32(p - 4, true));
    this.win = f(512); this.mel = f(257 * 32); this.mu = f(96); this.P = f(9216); const n = i32(); this.floor = f(1)[0]; this.ops = []; let ch = 1;
    for (let k = 0; k < n; k++) { const ty = i32(), kt = i32(), kf = i32(), x = i32(), act = i32(); if (ty) { this.ops.push({ pool: 1, kt, kf, ch, p: null }); continue; } const oc = x & 65535, ic = x >> 16, b = f(oc), s = f(1)[0] / 32767, w = new Float32Array(oc * kt * kf * ic); for (let o = 0; o < oc; o++) for (let i = 0; i < ic; i++) for (let t = 0; t < kt; t++) for (let q = 0; q < kf; q++, p += 2) w[((o * kt + t) * kf + q) * ic + i] = v.getInt16(p, true) * s; ch = oc; this.ops.push({ kt, kf, oc, ic, act, b, w, q: [] }); }
    this.buf = new Float32Array(512); this.reset();
  }
  reset() { for (const o of this.ops) { o.p = null; o.q = []; } this.last = []; this.nb = 0; this.got = 0; this.top = -100; }
  row(r, i) {
    if (i === this.ops.length) { this.got++; const y = new Float32Array(96); let z = 0; for (let a = 0; a < 96; a++) { let s = 0; for (let b = 0; b < 96; b++) s += this.P[a * 96 + b] * (r[b] - this.mu[b]); y[a] = s; z += s * s; } z = Math.sqrt(z) + 1e-6; for (let a = 0; a < 96; a++) y[a] /= z; this.last.push(y); if (this.last.length > 3) this.last.shift(); return; }
    const o = this.ops[i];
    if (o.pool) { const F = r.length / o.ch, G = F / o.kf | 0, y = new Float32Array(G * o.ch); for (let g = 0; g < G; g++) for (let c = 0; c < o.ch; c++) { let m = -1e9; for (let k = 0; k < o.kf; k++) m = Math.max(m, r[(g * o.kf + k) * o.ch + c]); y[g * o.ch + c] = m; } if (o.kt === 1) return this.row(y, i + 1); if (!o.p) { o.p = y; return; } for (let k = 0; k < y.length; k++) y[k] = Math.max(y[k], o.p[k]); o.p = null; return this.row(y, i + 1); }
    o.q.push(r); if (o.q.length < o.kt) return; const { kt, kf, ic, oc, b, w } = o, F = r.length / ic, pd = kf >> 1, y = new Float32Array(F * oc);
    for (let f = 0; f < F; f++) for (let c = 0; c < oc; c++) { let s = b[c]; for (let t = 0; t < kt; t++) { const R = o.q[t]; for (let k = 0; k < kf; k++) { const g = f + k - pd; if (g < 0 || g >= F) continue; const wi = ((c * kt + t) * kf + k) * ic, ri = g * ic; for (let q = 0; q < ic; q++) s += R[ri + q] * w[wi + q]; } } if (o.act) { if (s < 0) s *= .2; if (s < this.floor) s = this.floor; } y[f * oc + c] = s; }
    o.q.shift(); this.row(y, i + 1);
  }
  static fft(r, m) { const n = r.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = r[i]; r[i] = r[j]; r[j] = t; } } for (let l = 2; l <= n; l <<= 1) { const a = -2 * Math.PI / l; for (let k = 0; k < l / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k); for (let i = k; i < n; i += l) { const q = i + l / 2, x = r[q] * c - m[q] * s, y = r[q] * s + m[q] * c; r[q] = r[i] - x; m[q] = m[i] - y; r[i] += x; m[i] += y; } } } }
  feed(x) { // 16 kHz, int16 kattalikda
    const g = this.got; for (let i = 0; i < x.length; i++) { this.buf[this.nb++] = x[i]; if (this.nb < 512) continue; const re = new Float32Array(512), im = new Float32Array(512); for (let k = 0; k < 512; k++) re[k] = this.buf[k] * this.win[k]; Wake.fft(re, im); for (let k = 0; k < 257; k++) re[k] = re[k] * re[k] + im[k] * im[k]; const r = new Float32Array(32); let mx = -100; for (let m = 0; m < 32; m++) { let s = 0; for (let k = 0; k < 257; k++) { const w = this.mel[m * 257 + k]; if (w) s += w * re[k]; } r[m] = 10 * Math.log10(Math.max(s, 1e-10)); mx = Math.max(mx, r[m]); } this.top = Math.max(mx, this.top - .1); for (let m = 0; m < 32; m++) r[m] = Math.max(r[m], this.top - 80) / 10 + 2; this.buf.copyWithin(0, 160, 512); this.nb = 352; this.row(r, 0); } return this.got > g;
  }
  vec() { if (this.last.length < 3) return null; const v = new Float32Array(288); this.last.forEach((a, i) => { for (let k = 0; k < 96; k++) v[i * 96 + k] = a[k] / Math.sqrt(3); }); return v; }
  static dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  /** Ism alohida aytilganini tekshiradi: oldidan va keyin jimlik bo'lsa va qisqa bo'lsa */
  static gate(th) { let quiet = 9, burst = 0, age = 0, best = 0; return { get best() { return best; }, step(loud, s) { if (loud) { if (quiet >= 3) { burst = 0; best = 0; } quiet = 0; } else quiet++; burst++; if (s > th && burst <= 17 && s > best) { best = s; if (!age) age = 1; } if (best > 0) { if (quiet >= 3 && burst - quiet >= 2 && burst - quiet <= 14) { best = age = 0; return true; } if (++age > 13) { best = age = 0; burst = 99; } } else age = 0; return false; } }; }
  static score(v, pos, neg) { if (!v || pos.length < 3) return 0; const s = pos.map(p => Wake.dot(v, p)).sort((a, b) => b - a), r = (s[0] + s[1] + s[2]) / 3; return neg.some(q => Wake.dot(v, q) > r + .05) ? 0 : r; }
  sample(x) {
    const H = 160, n = x.length / H | 0, e = []; for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < H; k++) s += x[i * H + k] ** 2; e.push(Math.sqrt(s / H)); } const z = [...e].sort((a, b) => a - b), lo = z[n / 5 | 0], hi = z[n - 1 - (n / 50 | 0)]; if (hi < 250 || hi < lo * 4) return null;
    const th = Math.max(lo * 2.5, hi * .12); let pk = e.indexOf(Math.max(...e)), a = pk, b = pk, gap = 0; for (let i = pk; i >= 0 && gap < 14; i--) if (e[i] > th) { a = i; gap = 0; } else gap++; gap = 0; for (let i = pk; i < n && gap < 14; i++) if (e[i] > th) { b = i; gap = 0; } else gap++; if (b - a < 15 || b - a > 110) return null;
    const end = (b + 1) * H, pre = 14000, st = Math.max(0, a * H - 1600), y = new Float32Array(pre + end - st + 9000), am = Math.max(8, Math.min(60, lo)); for (let i = 0; i < y.length; i++) { const s = st + i - pre; y[i] = i < pre || s >= x.length ? (Math.random() + Math.random() + Math.random() - 1.5) * 2 * am : x[s]; }
    const idx = Math.max(0, (pre + end - st - 12400) / 1280 | 0); this.reset(); let out = null; for (let i = 0; i + 160 <= y.length; i += 160) if (this.feed(y.subarray(i, i + 160)) && this.got === idx + 3) { out = this.vec(); break; } this.reset(); return out;
  }
}
if (typeof module !== 'undefined') module.exports = Wake;
