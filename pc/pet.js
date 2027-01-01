const $ = i => document.getElementById(i), pet = $('pet');
let st = {}, mode = 'idle', busyUntil = 0, hideT, propT, game = null, asleep = false, weak = false, usedJ = {}, last = {};
const pick = a => a[Math.floor(Math.random() * a.length)];
const fresh = (a, k) => { usedJ[k] = (usedJ[k] ?? Math.floor(Math.random() * a.length)) + 1; return a[usedJ[k] % a.length]; };
const rest = () => weak ? 'weak' : asleep ? 'sleep' : 'idle';
function act(m, ms) { mode = m; Body.act(m); pet.className = 'hit ' + m; busyUntil = ms ? Date.now() + ms : 0; }
function prop(e, ms = 7000) { $('prop').textContent = ''; void $('prop').offsetWidth; $('prop').textContent = e || ''; clearTimeout(propT); if (e) propT = setTimeout(() => $('prop').textContent = '', ms); }
function fx(e, n = 8) { for (let i = 0; i < n; i++) setTimeout(() => { const s = document.createElement('i'); s.textContent = e; s.style.left = 60 + Math.random() * 210 + 'px'; s.style.bottom = 40 + Math.random() * 80 + 'px'; $('fx').append(s); setTimeout(() => s.remove(), 1700); }, i * 230); }
function say(text, { m = 'talk', ms, btns = [], keep, mute, voice: loud, aloud, ch } = {}) {
  $('chz').hidden = !ch; if (ch) { $('chz').src = CHIZ(ch); $('chz').onclick = () => api.do('katta', { png: $('chz').src }); } else $('chz').removeAttribute('src');
  if (((Talk.active && !keep) || loud) && !mute && st.hasVoice && st.voice) Talk.speak(aloud || text);
  ms = ms || Math.min(22000, 3500 + text.length * 65);
  $('text').textContent = text; $('text').className = text.length > 300 ? 'uzun' : ''; $('text').scrollTop = 0; $('btns').replaceChildren(...btns.map(([l, f]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = l; b.onclick = f; return b; }));
  $('bubble').hidden = true; void $('bubble').offsetWidth; $('bubble').hidden = false; Body.fit(); clearTimeout(hideT);
  if (!keep) hideT = setTimeout(hush, ms);
  act(m, Math.min(ms, m === 'talk' ? 3500 : 7000));
}
const hush = () => { $('bubble').hidden = true; };
const quiet = () => !$('panel').hidden || !$('setup').hidden || !$('sig').hidden || Talk.active;

const CHIPS = [["📈 Kanallarim", "Kanallarim qalay"], ["🎵 Qo'shiq", "Qo'shiq qo'y"], ["📊 Oltin analizi", "Oltinni analiz qil"], ["💵 Kurs", "Valyuta kursi"], ["🌤️ Ob-havo", "Ob-havo"], ["😄 Hazil", "Hazil ayt"], ["❓ Topishmoq", "Topishmoq"], ["🎮 O'yin", "O'yin"], ["⏰ Eslatma", "eslat"], ["🌐 Tarjima", "tarjima"]];
$('chips').append(...CHIPS.map(([l, q]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = l; b.onclick = () => run(q); return b; }));
// Yurishini bir bosishda o'chirib yoqadigan tugma: yozuvi bosilsa nima bo'lishini aytadi
const wb = document.createElement('button'); wb.type = 'button'; wb.id = 'yur'; $('chips').prepend(wb);
const wbSet = () => { wb.textContent = st.walk ? "🧍 Yurmasin" : "🚶 Yursin"; wb.title = st.walk ? "Bir joyda tursin" : "Ekranda yurib yursin"; };
async function yurish(on) { st = await api.set({ walk: on }); look(); say(on ? "Xo'p, ekranda yurib yuraman." : "Xo'p, shu yerda turaman. Boshqa joyga sudrab qo'ysangiz ham bo'ladi.", { m: on ? 'happy' : 'talk' }); }
wb.onclick = () => yurish(!st.walk);
function openPanel(greet = true) { asleep = false; $('setup').hidden = true; $('panel').hidden = false; Body.fit(); api.focus(); setTimeout(() => $('in').focus(), 60); if (greet && $('bubble').hidden) say('Eshitaman!', { ms: 4000 }); }
const closePanel = () => { $('sig').hidden = true; $('panel').hidden = true; $('setup').hidden = true; };
$('panel').onsubmit = e => { e.preventDefault(); const v = $('in').value; $('in').value = ''; run(v); };
addEventListener('keydown', e => { if (e.key === 'Escape') { closePanel(); hush(); game = null; } });
function fill(v) { openPanel(false); $('in').value = v; }

const ERR = { busy: "AI serveri hozir juda band, bir necha joydan so'rab ko'rdim. Bir daqiqadan keyin yana so'rang.", net: "Internetga ulana olmadim. Birozdan keyin yana urinib ko'ring.", key: 'AI kaliti ishlamadi. Sozlamalardan tekshiring.', limit: "Bugungi bepul AI limiti tugabdi. Birozdan keyin yana so'rang.", host: "Internet bor, lekin kerakli sayt ochilmadi. Birozdan keyin yana urinib ko'ring.", svc: "Xizmat hozir javob bermadi. Birozdan keyin yana urinib ko'ring." };
async function ask(t, a) { say("O'ylayapman…", { m: 'think', keep: true }); busyUntil = Date.now() + 60000; prop('💭', 60000); const r = await api.do(t, a); prop(''); if (r && r.error) { say(ERR[r.error] + (r.code && r.error === 'svc' ? ` (${r.code})` : '')); return null; } return r; }

async function run(raw) {
  if (game && /^\s*\d+\s*$/.test(raw)) return guess(+raw);
  const list = await api.parse(raw); await many(list);
}
const zz = ms => new Promise(r => setTimeout(r, ms));
const LOCAL = l => l.every(x => !['ask', 'empty', 'open', 'hello', 'thanks', 'joke', 'riddle', 'help'].includes(x.type));
// Ovozli savol: tayyor javob kelgan bo'lsa, o'shani aytadi
window.voiceReply = async (text, r) => { const l = await api.parse(text); if (!r || LOCAL(l) || game) return run(text); return aiReply(r); };
function aiReply(r) { if (r.text || r.actions.length) prop('💡'); if (r.actions.length) return many(r.actions.map(a => ({ ...a, ai: 1 })), r.text); if (!r.text && Talk.active) { Talk.skipped = true; return hush(); } say(r.text || "Tushunolmadim, boshqacha aytib ko'ring.", { ms: 30000 }); mood(r.text ? r.mood : 'shrug'); }
let moodT = 0;
function mood(m) { if (!m) return; const d = (Body.TR[m] || 1.9) * 1000; act(m, d); moodT = Date.now() + d; }
async function many(list, first) { if (first) { say(first); if (list.length) await zz(Math.min(2200, 500 + first.length * 22)); } for (let i = 0; i < list.length; i++) { await exec(list[i]); if (i < list.length - 1) await zz(1600); } }
let lastCmd = '';
async function exec(p) {
  lastCmd = p.type;
  let r;
  switch (p.type) {
    case 'empty': return;
    case 'hello': fx('👋', 3); say(pick([`Salom! Men ${st.name}. Nima qilay?`, 'Assalomu alaykum! Kelganingiz zo\'r bo\'ldi.', 'Salom-salom! Sizni kutib turgandim.', 'Salom! Bugun nima ish qilamiz?'])); return mood('wave');
    case 'trick': { const q = p.q === 'any' ? Body.any() : p.q; if (q === 'flip') { hush(); act('idle'); return Body.flip(); } say(pick(['Mana, qarang!', 'Hop!', 'Marhamat!', 'Buni bilaman!']), { ms: 2500 }); return mood(q); }
    case 'google': await api.do('google', p); return say(`Googledan qidirdim: ${p.q}`);
    case 'remember': await api.do('remember', p); fx('✨', 4); return;
    case 'open': r = await api.do('open', p); if (r && r.ok) { prop('🚀'); return say(`${r.ok} ochildi!`, { m: 'happy' }); } if (st.hasKey && !p.ai) return exec({ type: 'ask', q: p.q + ' ni och', ai: 1 }); return say(`"${p.q}" ni topolmadim.`, { btns: [['Googledan qidirish', () => api.do('google', p)]] });
    case 'thanks': fx('❤️', 5); say(pick(['Arzimaydi!', 'Doim xizmatingizdaman!', 'Sizga yordam bersam, xursandman.'])); return mood('bow');
    case 'help': return say("Kanallaringiz hisobotini beraman, dastur va papkalarni ochaman, qo'shiq qo'yaman, valyuta va ob-havoni aytaman, hisoblayman, tarjima qilaman, xaritadan joy topaman, eslataman, hazil va topishmoq aytaman, o'yin o'ynayman.\nMasalan: \"10 daqiqadan keyin choy ich deb eslat\".");
    case 'song': say("Hozir topaman…", { m: 'think', keep: true }); await api.do('song', p); prop('🎧', 30000); fx('🎵', 14); say("Qo'ydim, brauzerda ochildi!", { m: 'dance' }); busyUntil = Date.now() + 30000; return;
    case 'walk': return yurish(p.on);
    case 'dance': prop('🎧', 12000); fx('🎶', 14); say('Mana, qarang!', { m: 'dance' }); busyUntil = Date.now() + 12000; return;
    case 'currency': if (r = await ask('currency', p)) { prop('💵'); say(r.text); } return;
    case 'calc': prop('🧮'); return say(p.value === null ? "Nolga bo'lib bo'lmaydi." : (p.expr ? p.expr + ' = ' : 'Javob: ') + p.value.toLocaleString('ru-RU', { maximumFractionDigits: 8 }));
    case 'signal': if (p.k === 'setup') return sigset(); r = await ask('signal', p); if (!r) return; if (r.needTd) return say("Bozorni kuzatishim uchun bepul ma'lumot kaliti kerak.", { ms: 30000, btns: [['Sozlash', sigset]] }); prop('📊', 15000); if (p.k === 'tahlil' && !Talk.active) closePanel(); return say(r.text, { ms: 180000, aloud: r.aloud, ch: r.ch });
    case 'trade': r = await api.do('trade', p); if (!r || r.error) return say(ERR[(r && r.error) || 'svc']); prop('📊', 15000); return say(r.text, { ms: 60000 });
    case 'channels': r = await ask('channels', p); if (!r) return; if (r.needKey) return say("Kanallaringizni ko'rishim uchun YouTube kaliti kerak. Bu bepul.", { ms: 30000, btns: [['Kalit olish', () => api.do('ytpage')], ['Kalitni qo\'yish', settings]] }); prop('📈'); return say(r.text, { ms: 60000 });
    case 'weather': if (r = await ask('weather', p)) weather(r); return;
    case 'translateHelp': fill(' inglizchaga tarjima qil'); $('in').setSelectionRange(0, 0); return say("Gap boshiga matnni yozing. Ruscha, turkcha va boshqa tillarga ham bo'ladi.");
    case 'translate': if (r = await ask('translate', p)) { prop('🌐'); say(r.text, { ms: 25000 }); } return;
    case 'map': await api.do('map', p); prop('🗺️'); return say(`"${p.q}" xaritada ochildi.`);
    case 'joke': say(fresh(JOKES, 'j'), { btns: [['Yana', () => run('hazil')]] }); fx('😂', 5); return mood('laugh');
    case 'riddle': { const [q, a] = fresh(RIDDLES, 'r'); prop('❓', 20000); return say(q, { ms: 60000, btns: [['Javobi', () => { fx('💡', 3); say(a + '!', { m: 'happy', btns: [['Yana', () => run('topishmoq')]] }); }]] }); }
    case 'game': game = { n: 1 + Math.floor(Math.random() * 20), t: 0 }; prop('🎲'); openPanel(false); return say("1 dan 20 gacha son o'yladim. Toping-chi, raqamni yozing!", { ms: 60000 });
    case 'time': { const d = new Date(); return say(`Soat ${d.toTimeString().slice(0, 5)}. Bugun ${d.getDate()}-${['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'][d.getMonth()]}, ${['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'][d.getDay()]}.`); }
    case 'sleep': asleep = true; closePanel(); say('Xayrli tun…', { m: 'sleep', ms: 3000 }); return;
    case 'exercise': return exercise();
    case 'remindHelp': fill('10 daqiqadan keyin '); return say("Yozing: \"10 daqiqadan keyin choy ich deb eslat\" yoki \"soat 18:30 da dars bor deb eslat\".", { ms: 15000, btns: [["Ro'yxat", () => run("eslatmalar ro'yxati")]] });
    case 'remind': await api.do('remind', p); prop('⏰'); return say(`Xo'p! ${when(p.at)} eslataman: ${p.text}`, { m: 'happy' });
    case 'reminders': r = await api.do('reminders'); return say(r.list.length ? r.list.map(x => `${when(x.at)} — ${x.text}`).join('\n') : "Hozircha eslatma yo'q.");
    case 'ask':
      if (!(r = await ask('ask', p))) return;
      if (r.actions) return aiReply(r);
      if (r.none) { say("Bunga aniq javob topolmadim.", { ms: 15000, btns: [['Googledan qidirish', () => api.do('google', p)]] }); return mood('shrug'); }
      prop('💡'); fx('✨', 4); return say(r.text, { ms: 30000 });
  }
}
const when = t => { const d = new Date(t), h = d.toTimeString().slice(0, 5); return d.toDateString() === new Date().toDateString() ? `soat ${h} da` : `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')} ${h} da`; };
function weather(r) { if (r.icon) prop(r.icon, 12000); if (r.cold) fx('❄️', 10); say(r.text, { m: r.cold ? 'cold' : 'talk', ms: 15000 }); }
function exercise() { prop('🏋️', 9000); say('Qani, birga mashq qilamiz! Bir, ikki, bir, ikki!', { m: 'exercise', ms: 9000 }); busyUntil = Date.now() + 9000; }
function guess(n) {
  game.t++;
  if (n === game.n) { const t = game.t; game = null; fx('🎉', 14); const rec = !st.best || t < st.best; if (rec) api.set({ best: t }).then(s => st = s); return say(`Topdingiz! ${t} ta urinishda.${rec ? ' Bu yangi rekord!' : ` Rekord: ${st.best}.`}`, { m: 'happy', btns: [['Yana', () => run("o'yin")]] }); }
  say(n < game.n ? 'Kattaroq!' : 'Kichikroq!', { ms: 60000 });
}

// Ochiq oynaga qarab gapirish: har mavzuda 45 daqiqada bir marta
const once = (k, min) => { const n = Date.now(); if (last[k] && n - last[k] < min * 6e4) return false; last[k] = n; return true; };
const TIPS = ['Birinchi 3 soniyada eng kuchli kadrni qo\'ying.', 'Ortiqcha pauzalarni qirqib tashlang.', 'Musiqa ovozdan baland bo\'lib ketmasin.', 'Eksportdan oldin boshidan oxirigacha bir ko\'rib chiqing.', 'Loyihani saqlab qo\'ydingizmi?'];
api.on('context', c => {
  if (quiet() || asleep || !$('bubble').hidden || Date.now() < busyUntil || (last.any && Date.now() - last.any < 5 * 6e4) || !once(c, 45)) return;
  last.any = Date.now();
  if (c === 'movie') { prop('🍿', 15000); say("Kino ko'ryapsizmi? Popkorndan menga ham bering!", { m: 'happy' }); }
  if (c === 'instagram') { prop('❤️'); fx('❤️'); say("Layklar soni qancha bo'ldi?"); }
  if (c === 'studio') { prop('📈'); say("Videolar qalay, ko'rishlar o'syaptimi?"); }
  if (c === 'edit') { prop('🎬'); say('Maslahat: ' + fresh(TIPS, 't')); }
  if (c === 'game') { prop('👾', 9000); fx('💥'); say('Birga jang qilamiz!', { m: 'fight' }); }
  if (c === 'trade') { prop('📊'); say('Stop-loss qo\'yilganmi? Shoshilmang.'); }
});
api.on('rest', () => { prop('☕', 15000); say("Bir soatdan beri ishlayapsiz. Biroz dam oling, ko'zingiz ham dam olsin!", { ms: 15000 }); });
api.on('reminder', r => { asleep = false; prop('⏰', 60000); fx('🔔', 8); say('Eslatma: ' + r.text, { m: 'happy', keep: true, btns: [['Bo\'ldi', () => { hush(); prop(''); }], ['10 daqiqadan keyin yana', () => { api.do('remind', { at: Date.now() + 6e5, text: r.text }); hush(); prop(''); }]] }); beep(); });
function beep() { const c = new AudioContext(); [0, .25, .5].forEach((t, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 660 + i * 170; g.gain.setValueAtTime(.12, c.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + t + .22); o.connect(g).connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + .23); }); setTimeout(() => c.close(), 1200); }
api.on('open', () => openPanel()); api.on('settings', settings); api.on('say', t => say(t)); api.on('voice', voice);
api.on('geo', g => Body.set(g)); api.on('cursor', c => Body.cursor(c)); api.geo().then(g => Body.set(g));
api.on('hotkey', k => { $('mic').title = `Gapirish (${k})`; });
api.on('state', s => { st = s; look(); });
const look = () => { wbSet(); Talk.sync(); Body.walk(st.walk); Body.look(st.char === 'ninja' && !st.image); if ($('bars').dataset.c !== st.char) { $('bars').innerHTML = CHAR(st.char).svg; $('bars').dataset.c = st.char; } $('custom').hidden = !st.image; $('bars').style.display = st.image ? 'none' : ''; if (st.image) $('custom').src = st.image; };

function settings() { $('panel').hidden = true; hush(); $('setup').hidden = false; Body.fit(); $('sName').value = st.name; $('sCity').value = st.city; $('sKey').value = ''; $('sKey').placeholder = st.hasKey ? 'saqlangan' : 'ixtiyoriy'; $('sYt').value = ''; $('sYt').placeholder = st.hasYt ? 'saqlangan' : 'ixtiyoriy'; $('delKey').hidden = !st.hasKey && !st.hasYt; api.focus(); }
$('setup').onsubmit = async e => { e.preventDefault(); for (const k of ['sKey', 'sYt']) { const v = toza($(k).value); $(k).value = v; if (['td', 'tg'].includes(kimniki(v))) { $(k).value = ''; sigset(); $(kimniki(v) === 'td' ? 'sTd' : 'sTg').value = v; return sgMsg('Bu kalitning joyi shu yer ekan, o\'tkazib qo\'ydim. "Saqlash"ni bosing.'); } } try { st = await api.set({ name: $('sName').value, city: $('sCity').value, key: $('sKey').value, ykey: $('sYt').value }); closePanel(); say('Saqladim!', { m: 'happy' }); } catch { say('Kalitni saqlab bo\'lmadi.'); } };
$('sNo').onclick = closePanel; $('getKey').onclick = e => { e.preventDefault(); api.do('keypage'); };
$('getYt').onclick = e => { e.preventDefault(); api.do('ytpage'); };
$('delKey').onclick = async e => { e.preventDefault(); st = await api.set({ removeKey: true }); closePanel(); say('Kalit o\'chirildi.'); };

// Signal sozlamalari
const toza = s => { const x = String(s || '').replace(/[\s"'`\u200b-\u200d\ufeff\u00a0]/g, '').replace(/^.*?(?:api_?key|token)[=:]/i, ''); return x; };
/** Kalitning shakliga qarab kimniki ekanini aytadi */
const kimniki = s => /^[0-9a-f]{32}$/i.test(s) ? 'td' : /^\d{6,}:[\w-]{30,}$/.test(s) ? 'tg' : /^(AIza|AQ\.)/.test(s) ? 'gemini' : /^sk-ant-/.test(s) ? 'claude' : '';
const sgMsg = (t, c = '') => { $('sgMsg').textContent = t; $('sgMsg').className = c; Body.fit(); };
// Yozilgan, lekin hali saqlanmagan kalit oyna qayta ochilganda ham joyida turadi
function sigset() { closePanel(); hush(); $('sig').hidden = false; $('sTd').placeholder = st.hasTd ? 'saqlangan' : 'kalit'; $('sTg').placeholder = st.hasTg ? 'saqlangan' : 'ixtiyoriy'; $('tgNow').textContent = st.tg ? 'Ulangan: ' + st.tg : ''; sgMsg(''); api.focus(); }
api.on('sigset', sigset); $('gNo').onclick = () => { $('sTd').value = $('sTg').value = ''; closePanel(); }; $('getTd').onclick = e => { e.preventDefault(); api.do('tdpage'); }; $('getTg').onclick = e => { e.preventDefault(); api.do('tgpage'); };
for (const b of document.querySelectorAll('.qoy')) b.onclick = async e => { e.preventDefault(); const r = await api.do('nusxa'), v = toza(r.t); if (!v || v.length > 300) return sgMsg("Avval kalitni saytdan nusxalang, keyin shu tugmani bosing.", 'bad'); $(b.dataset.to).value = v; joyla(); sgMsg('Qo\'yildi. Endi "Saqlash"ni bosing.'); };
/** Adashib boshqa maydonga qo'yilgan kalitni o'z joyiga o'tkazadi */
function joyla() { let a = toza($('sTd').value), b = toza($('sTg').value); if (kimniki(a) === 'tg' && !b) { b = a; a = ''; } else if (kimniki(b) === 'td' && !a) { a = b; b = ''; } else if (kimniki(a) === 'tg' && kimniki(b) === 'td') [a, b] = [b, a]; $('sTd').value = a; $('sTg').value = b; return [a, b]; }
let sinash = false;
/** Avval kalitni haqiqiy so'rov bilan sinaydi, ishlasa saqlaydi. Xabar matnini yoki null qaytaradi */
async function sigSave() {
  if (sinash) return null; const [td, tg] = joyla(); let ok = '';
  if (['gemini', 'claude'].includes(kimniki(td))) { sgMsg("Bu AI kaliti ekan. Bu yerga twelvedata.com saytidan olingan kalit kerak.", 'bad'); return null; }
  if (tg && kimniki(tg) !== 'tg') { sgMsg("Telegram tokeni bunday bo'lmaydi. BotFather bergan tokenni to'liq nusxalang yoki maydonni bo'sh qoldiring.", 'bad'); return null; }
  sinash = true;
  try {
    if (td) {
      sgMsg('Kalitni tekshiryapman…'); const r = await api.do('tdtest', { key: td });
      if (r.error && [400, 401, 403].includes(r.code)) { sgMsg("Twelve Data bu kalitni tanimadi. Saytda API Keys bo'limidan kalitni to'liq nusxalab, qaytadan qo'ying.", 'bad'); return null; }
      if (r.error && r.code === 404) { sgMsg("Kalit to'g'ri, lekin tarifida oltin ochiq emas ekan.", 'bad'); return null; }
      ok = r.price ? `Kalit ishladi, oltin hozir ${r.price} dollar.` : r.code === 429 ? "Kalitni saqladim. Hozir bir daqiqalik limit to'lgan, birozdan keyin ishlaydi." : r.error === 'net' ? "Kalitni saqladim, lekin internet yo'qligi uchun tekshirolmadim." : "Kalitni saqladim, lekin Twelve Data hozir javob bermadi, tekshirolmadim.";
    }
    st = await api.set({ tdkey: td, tgkey: tg }); if ((td && !st.hasTd) || (tg && !st.hasTg)) throw 0; $('sTd').value = $('sTg').value = ''; return ok || (tg ? 'Telegram tokenini saqladim.' : '');
  } catch { sgMsg("Saqlab bo'lmadi. Soyani qayta ishga tushirib ko'ring.", 'bad'); return null; } finally { sinash = false; }
}
$('sig').onsubmit = async e => { e.preventDefault(); if (!$('sTd').value.trim() && !$('sTg').value.trim()) return sgMsg("Hali kalit qo'yilmagan. Saytdan nusxalab, \"Qo'yish\"ni bosing.", 'bad'); const t = await sigSave(); if (t === null) return; closePanel(); say(t + (st.hasTd ? ' Grafikni o\'qib, tahlilini hozir aytaman.' : ''), { m: 'happy', ms: 15000 }); };
$('tgGo').onclick = async () => { if (await sigSave() === null) return; sgMsg('Guruhni qidiryapman…'); const r = await api.do('tgfind'); if (r.title) { closePanel(); st.tg = r.title; say(`"${r.title}" guruhiga ulandim, sinov xabarini yubordim.`, { m: 'happy' }); mood('clap'); } else sgMsg(r.no === 'token' ? 'Avval bot tokenini qo\'ying.' : r.no === 'guruh' ? 'Guruhni topolmadim. Botni guruhga qo\'shib, guruhga bitta xabar yozing va qaytadan bosing.' : 'Telegram javob bermadi. Tokenni tekshiring.', 'bad'); };
api.on('signal', t => { asleep = false; prop('📊', 60000); beep(); const o = typeof t === 'string' ? { text: t } : t; if (o.text.length > 300 && !$('in').value) closePanel(); say(o.text, { ms: 180000, voice: true, aloud: o.aloud, ch: o.ch }); });

// Ovoz: bir marta bosilsa yozadi, yana bosilsa yuboradi
$('mic').onclick = voice;
function voice() { if (!st.hasVoice) { openPanel(false); return say("Ovozingizni tushunishim uchun bepul Gemini kaliti kerak. Hozircha yozib gaplashsak bo'ladi.", { ms: 12000, btns: [['Kalit qo\'yish', settings]] }); } Talk.press(); }
api.on('enroll', () => st.hasVoice ? Talk.enroll() : voice());

// Sichqoncha: bo'sh joy bosilsa, ortidagi oynaga o'tadi
let clicks = [], over = null, down = null, dragging = false;
addEventListener('mousemove', e => {
  const h = !!(e.target.closest && e.target.closest('.hit')) || !!down;
  if (h !== over) { over = h; api.mouse(h); }
  if (down && !dragging && Math.hypot(e.screenX - down.x, e.screenY - down.y) > 5) { dragging = true; api.drag(true); hush(); if ($('setup').hidden && $('sig').hidden) closePanel(); act('jump'); Body.hold(true); }
});
pet.addEventListener('pointerdown', e => { if (e.button) return; down = { x: e.screenX, y: e.screenY }; pet.setPointerCapture(e.pointerId); });
const release = click => { if (!down) return; down = null; if (dragging) { dragging = false; api.drag(false); act(rest()); api.geo().then(g => { Body.set(g); Body.hold(false); }); } else if (click && (!$('setup').hidden || !$('sig').hidden)) api.focus(); else if (click) { const n = Date.now(); clicks = [...clicks.filter(c => n - c < 2200), n]; if (clicks.length >= 4) { clicks = []; closePanel(); say(pick(["Voy, qitig'im keldi!", 'Ha-ha, bo\'ldi-bo\'ldi!', 'Hoy, kulib yubordim-ku!']), { ms: 2800 }); mood('laugh'); } else if ($('panel').hidden) { fx('✨', 3); openPanel(); } else { closePanel(); hush(); } } };
pet.addEventListener('pointerup', () => release(true)); pet.addEventListener('pointercancel', () => release(false)); addEventListener('blur', () => release(false));
addEventListener('contextmenu', e => { if (e.target.closest('input')) return; e.preventDefault(); if (e.target.closest('#pet')) api.menu(); });

setInterval(() => {
  if (busyUntil && Date.now() > busyUntil) act(rest());
  if (busyUntil || dragging) return;
  const h = new Date().getHours(), night = h >= 23 || h < 6;
  if (!quiet() && $('bubble').hidden) {
    if (night && !asleep && once('night', 60)) { asleep = true; prop('🌙', 20000); return say("Uyqum kelyapti… Siz ham dam oling.", { m: 'sleep' }); }
    if (!night && asleep && h === 6) asleep = false;
    if (h >= 6 && h < 10 && once('morning' + new Date().toDateString(), 1e5)) return exercise();
    if (!asleep && once('w' + new Date().toDateString() + (h < 14 ? 'a' : 'b'), 1e5)) return api.do('weather', {}).then(r => { if (r && r.icon && $('bubble').hidden) weather(r); });
  }
  if (rest() !== mode) act(rest());
  if (mode === 'sleep' && Math.random() < .3) fx('💤', 1);
}, 1000);
setInterval(() => { if (['idle', 'talk', 'walk'].includes(mode)) { pet.classList.add('blink'); setTimeout(() => pet.classList.remove('blink'), 130); } }, 3700);

if (navigator.getBattery) navigator.getBattery().then(b => {
  const f = () => { const low = !b.charging && b.level <= .2; if (low && !weak) { weak = true; prop('🪫', 15000); say(`Zaryad ${Math.round(b.level * 100)}% qoldi. Kuchim tugayapti…`, { m: 'weak', ms: 10000 }); } if (!low && weak) { weak = false; prop('⚡'); fx('⚡'); say('Kuchim qaytdi!', { m: 'happy' }); } };
  b.onlevelchange = b.onchargingchange = f; f();
});
api.templates().then(t => Talk.load(t)); api.state().then(s => { st = s; look(); last.w0 = 1; fx('✨', 6); say(`Salom, men ${st.name}! Ustimga bossangiz, gaplashamiz.`, { m: 'happy', ms: 9000 }); });
