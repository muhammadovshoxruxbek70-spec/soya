const { app, BrowserWindow, Tray, Menu, ipcMain, screen, shell, net, globalShortcut, powerMonitor, nativeImage, dialog, safeStorage, session, clipboard } = require('electron');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const { context, parseAll, best, site } = require('./brain');
const W = 340, H = 640; let HOTKEY = '';
const CHARS = require('./chars');
let house, win, tray, watcher, data, file, drag = null, quitting = false;

if (!app.requestSingleInstanceLock()) app.exit(0);
app.on('second-instance', (e, argv) => { if (!win) return; if (argv.includes('--uy')) openHouse(); else { win.showInactive(); send('open'); } });
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion'); // ustida boshqa shaffof oyna bo'lsa ham uy chizilaversin
app.commandLine.appendSwitch('enable-unsafe-swiftshader'); // videokarta 3D ni eplamasa, protsessorda chizadi
app.commandLine.appendSwitch('ignore-gpu-blocklist'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Nosozlik daftari: faqat ish stolidagi Yordamchi papkasida, internetga chiqmaydi
const note = (...a) => { try { const d = path.join(app.getPath('desktop'), 'Yordamchi'); if (fs.existsSync(d)) { const f = path.join(d, 'holat.txt'); if (fs.existsSync(f) && fs.statSync(f).size > 2e5) fs.unlinkSync(f); fs.appendFileSync(f, new Date().toLocaleTimeString() + ' ' + a.join(' ') + '\n'); } } catch { } };
// Kutilmagan xato oyna bo'lib chiqib, qayta ochilishni to'sib qo'ymasin
process.on('uncaughtException', e => note('kutilmagan', String(e && e.stack || e).slice(0, 400)));
app.on('child-process-gone', (e, d) => note('jarayon', JSON.stringify(d)));

const send = (ch, x) => win && !win.isDestroyed() && win.webContents.send(ch, x);
const load = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
const save = () => { try { fs.writeFileSync(file + '.tmp', JSON.stringify(data)); fs.renameSync(file + '.tmp', file); } catch (e) { console.error(e.message); } };
const dec = k => { try { return data[k] ? safeStorage.decryptString(Buffer.from(data[k], 'base64')) : ''; } catch { return ''; } }, key = () => dec('key');
const http = async (url, o = {}, again = true) => {
  let r, bad; try { r = await net.fetch(url, { ...o, signal: AbortSignal.timeout(o.ms || 25000) }); } catch (e) { bad = e; }
  if (again && (bad || r.status >= 500)) { await new Promise(k => setTimeout(k, 1200)); return http(url, o, false); }
  if (bad) throw new Error('ULANISH ' + new URL(url).host + ' ' + bad.message);
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + new URL(url).host); return r;
};
const svc = require('./services')({
  getJson: async (u, ms) => (await http(u, ms ? { ms } : {}, !ms)).json(), getText: async u => (await http(u)).text(),
  postJson: async (u, b, h, ms) => (await http(u, { ms, method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) }, !ms)).json(),
  postRaw: async (u, b, type) => (await http(u, { ms: 40000, method: 'POST', headers: { 'content-type': type }, body: b }, false)).json(),
  settings: () => ({ city: data.city, key: key(), ckey: dec('ckey'), ykey: dec('ykey'), tdkey: dec('tdkey'), tgkey: dec('tgkey') }),
});
// Ish stoli va Pusk menyusidagi nomlar bo'yicha ochadi, topilmasa mashhur saytni ochadi
async function openThing(q) {
  const items = [], walk = (d, deep) => { let l = []; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const f of l) { const p = path.join(d, f.name); if (/\.(lnk|url)$/i.test(f.name)) { if (!/uninstall|удал|o'chirish/i.test(f.name)) items.push([f.name.replace(/\.\w+$/, ''), p]); } else if (deep > 0 && f.isDirectory()) walk(p, deep - 1); else if (deep === 0 && !f.isFile()) items.push([f.name, p]); } };
  walk(app.getPath('desktop'), 0);
  if (process.platform === 'win32') for (const b of [process.env.APPDATA, process.env.ProgramData]) if (b) walk(path.join(b, 'Microsoft', 'Windows', 'Start Menu', 'Programs'), 3);
  const i = best(q, items.map(x => x[0]));
  if (i >= 0 && !(await shell.openPath(items[i][1]))) return items[i][0];
  const u = site(q); if (u) { open(u); return u.replace('https://', '').replace('www.', ''); }
  return null;
}
const open = u => { if (/^https:\/\//.test(u)) shell.openExternal(u); };

// Oyna ekrandan chiqib turishi mumkin (ko'rinmas qismi), personajning o'zi esa doim ekranda: buni body.js hisoblaydi
const place = (x, y) => { if (Number.isFinite(x) && Number.isFinite(y)) win.setBounds({ x: Math.round(x), y: Math.round(y), width: W, height: H }); };
const geo = () => { const b = win.getBounds(), c = drag || !win.isVisible() ? screen.getCursorScreenPoint() : { x: b.x + W / 2, y: b.y + H / 2 }; return { x: b.x, y: b.y, area: screen.getDisplayNearestPoint({ x: Math.round(c.x), y: Math.round(c.y) }).workArea }; };

const publicState = () => ({ name: data.name, char: data.char, city: data.city, hasKey: !!(data.key || data.ckey), hasVoice: !!data.key, hasYt: !!data.ykey, hasTd: !!data.tdkey, hasTg: !!data.tgkey, tg: data.tg ? data.tg.title : '', wake: data.wake !== false, wth: data.wth || .53, cont: !!data.cont, voice: data.voice !== false, walk: data.walk, watch: data.watch, image: data.image || null, best: data.best || 0 });

// Kunlik raqamlarni jimgina yozib boradi: farqni solishtirish uchun
async function kanalYoz() { try { const r = await svc.channels('', data.kanal || {}, true); if (!r.needKey) { data.kanal = r.hist; save(); } } catch (e) { note('kanal', e.message); } }
setTimeout(kanalYoz, 60e3); setInterval(kanalYoz, 3 * 36e5);
// ——— Signal kuzatuvchi ———
const SG = require('./signal'), sg = { m5: [], h1: [], m: null, err: '', job: null };
const merge = (a, b, n) => { const m = new Map(a.map(x => [x.t, x])); for (const x of b) m.set(x.t, x); return [...m.values()].sort((x, y) => x.t - y.t).slice(-n); };
const rasm = async ch => Buffer.from((await win.webContents.executeJavaScript('CHIZ(' + JSON.stringify(ch) + ')')).split(',')[1], 'base64');
async function tgGa(text, ch) { if (!ch) return svc.tgSend(data.tg.id, text); let png; try { png = await rasm(ch); } catch (e) { note('grafik', e.message); return svc.tgSend(data.tg.id, text); } return svc.tgPhoto(data.tg.id, png, text); }
async function yubor(text, say = true, aloud, ch) { if (say && data.sigOn !== false) send('signal', { text, aloud, ch }); if (data.tg && data.tgkey) try { await tgGa(text, ch); } catch (e) { note('telegram', e.message); } }
// Yuklanish ketayotgan bo'lsa, ikkinchi so'rov o'shani kutadi
const kuzat = force => sg.job || (sg.job = kuzatish(force === true).finally(() => { sg.job = null; }));
/** yangi: foydalanuvchiga ko'rsatiladigan tahlil. Oldingi rejani tekshiradi va yangisini yozib qo'yadi */
const TH = async yangi => { const now = Date.now(), old = data.reja && sg.m5.length && data.reja.at >= sg.m5[0].t ? SG.sinov(data.reja, sg.m5, now, sg.h1) : '', x = SG.tahlil(sg.m, old, await svc.news(now)); if (now - sg.m.t > 36e5) { x.text = 'Bozor hozir yopiq, oxirgi holat.\n' + x.text; x.aloud = 'Bozor hozir yopiq. ' + x.aloud; } if (yangi && !['ochiq', 'kutyapti'].includes(old)) { data.reja = SG.reja(sg.m); save(); } else if (yangi && old === 'kutyapti' && (sg.m.d !== data.reja.d)) { data.reja = SG.reja(sg.m); save(); } return { ...x, ch: SG.chizma(sg.m, sg.m5) }; };
async function kuzatish(force) {
  if (!data.tdkey || (data.sigOn === false && !force)) return; const now = Date.now(), d = new Date(now), wd = d.getUTCDay(), h = d.getUTCHours(); if (sg.m && (wd === 6 || (wd === 5 && h >= 22) || (wd === 0 && h < 22))) return;
  try {
    const lh = sg.h1.length ? sg.h1[sg.h1.length - 1].t : 0; if (now - lh >= SG.HR) sg.h1 = merge(sg.h1, await svc.candles('1h', lh ? 60 : 5000), 5200); const l5 = sg.m5.length ? sg.m5[sg.m5.length - 1].t : 0; sg.m5 = merge(sg.m5, await svc.candles('5min', l5 && now - l5 < 6e6 ? 30 : 900), 900); sg.err = '';
    const m = SG.look(sg.m5, sg.h1, now); if (!m) { sg.err = 'kam'; note('bozor', 'shamlar yetmadi', sg.m5.length, sg.h1.length); return; } if (!sg.m) note('bozor', 'tahlil tayyor', sg.m5.length, sg.h1.length); sg.m = m; if (data.sigOn === false) return; data.sig = data.sig || [];
    for (const s of SG.track(data.sig, sg.m5, now)) await yubor(`Oldingi signal (${SG.HIST[s.k].n}, ${s.d > 0 ? 'yuqoriga' : 'pastga'}): ${SG.res(s)}.`);
    for (const s of m.sig) { if (now - s.at > 15 * 6e4 || data.sig.some(q => q.k === s.k && (q.r === undefined || q.at === s.at))) continue; await yubor(SG.msg(s, data.sig), true, undefined, SG.chizma(m, sg.m5)); data.sig.push(s); } data.sig = data.sig.slice(-200); save();
    // O'zi tahlil aytadi: birinchi marta darrov, keyin ish kunlari 13:00 va 17:00 da
    const L = new Date(now), hh = L.getHours(), id = L.toDateString() + ' ' + hh; if (now - m.t < 3 * 36e5 && (!data.th || ([13, 17].includes(hh) && wd > 0 && wd < 6 && data.th !== id))) { data.th = id; save(); const x = await TH(true); await yubor(x.text, true, x.aloud, x.ch); }
  } catch (e) { sg.err = e.message; note('signal', e.message); }
}
/** Har 5 daqiqalik sham yopilgach, 8 soniyadan keyin */
(function navbat() { setTimeout(() => { kuzat(); navbat(); }, SG.M5 - (Date.now() % SG.M5) + 8000); })(); setTimeout(kuzat, 20000);
const sgText = async k => { if (!data.tdkey) return { needTd: true }; if (k === 'why') return { text: SG.why((data.sig || []).slice(-1)[0]) }; if (k === 'stats') return { text: SG.stats(data.sig || []) }; if (!sg.m || Date.now() - sg.m.t > 7 * 6e4) await kuzat(true); if (sg.m) return TH(true); return { text: !sg.m && sg.err ? (/HTTP (401|403)/.test(sg.err) ? "Bozor ma'lumoti kaliti ishlamadi yoki bepul tarifida oltin ochiq emas." : /HTTP 429/.test(sg.err) ? "Bepul ma'lumot limiti tugadi, birozdan keyin so'rang." : /ULANISH/.test(sg.err) ? "Internetga ulanolmadim, bozor ma'lumoti kelmadi." : "Bozor ma'lumotini ololmadim, birozdan keyin so'rang.") : SG.state(sg.m) }; };
const sgExtra = async q => sg.m && /bozor|oltin|signal|trend|savdo|narx|stop|kirish|anali|tahlil/i.test(q) ? `\nHozirgi bozor (faqat shunga tayan): ${(await TH()).text}\nOxirgi signal: ${SG.why((data.sig || []).slice(-1)[0])}` : '';
function menu() {
  const t = (label, k) => ({ label, type: 'checkbox', checked: !!data[k], click: () => { data[k] = !data[k]; save(); if (k === 'watch') watch(); if (k === 'noShot') win.setContentProtection(!!data.noShot); send('state', publicState()); menu(); } });
  const m = Menu.buildFromTemplate([
    { label: 'Uyini ochish', click: () => openHouse() },
    t('Ekranda yursin', 'walk'),
    { label: 'Gaplashish', click: () => { win.showInactive(); send('open'); } },
    { label: `Ovoz bilan gapirish${HOTKEY ? ' (' + HOTKEY.replace('Control', 'Ctrl').replace('Space', 'Probel') + ')' : ''}`, click: () => { win.showInactive(); send('voice'); } },
    { label: 'Signal sozlamalari', click: () => { win.showInactive(); send('sigset'); } },
    { label: 'Signallarni kuzatsin', type: 'checkbox', checked: data.sigOn !== false, click: i => { data.sigOn = i.checked; save(); if (i.checked) kuzat(); } },
    { label: 'Sozlamalar', click: () => { win.showInactive(); send('settings'); } },
    { type: 'separator' },
    { label: 'Ismini o\'rgatish (ovozingizni taniydi)', click: () => { win.showInactive(); send('enroll'); } },
    t('Ismini aytsam eshitsin', 'wake'), t('Suhbat davom etsin (ismini qayta aytmasdan)', 'cont'), t('Ovoz chiqarib gapirsin', 'voice'), t('Skrinshotda ko\'rinmasin', 'noShot'),
    t('Nima qilayotganimga qarab gapirsin', 'watch'),
    { label: 'Kompyuter yonganda o\'zi chiqsin', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: i => app.setLoginItemSettings({ openAtLogin: i.checked }) },
    { type: 'separator' },
    { label: 'Qiyofasi', submenu: CHARS.map(c => ({ label: `${c.name} (${c.about})`, type: 'radio', checked: !data.image && data.char === c.id, click: () => { if (CHARS.some(x => x.name === data.name)) data.name = c.name; data.char = c.id; delete data.image; save(); send('state', publicState()); if (house) house.reload(); menu(); } })) },
    { label: 'Suhbat xotirasini tozalash', enabled: true, click: () => { data.history = []; data.facts = []; save(); send('say', 'Suhbat xotirasi tozalandi.'); } },
    { label: 'O\'z personajimni qo\'yish (PNG)…', click: pickImage },
    { type: 'separator' },
    { label: 'Yashirish / ko\'rsatish', click: () => win.isVisible() ? win.hide() : win.showInactive() },
    { label: 'Chiqish', click: () => app.quit() },
  ]);
  if (tray) tray.setContextMenu(m);
  return m;
}
// Uy ochilsa personaj ichkariga kiradi, yopilsa ekranga qaytadi
function openHouse() {
  if (house) { house.show(); house.focus(); return; }
  house = new BrowserWindow({ width: 1120, height: 740, minWidth: 720, minHeight: 520, autoHideMenuBar: true, backgroundColor: '#0b1220', title: data.name + 'ning uyi', icon: path.join(__dirname, 'house.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false } });
  const hw = house.webContents; note('uy ochildi', JSON.stringify(app.getGPUFeatureStatus()));
  hw.on('console-message', (e, l, t) => { if (l >= 2) note('uy:', t.slice(0, 400)); }); hw.on('render-process-gone', (e, d) => note('uy yiqildi', JSON.stringify(d))); hw.on('did-fail-load', (e, c, d) => note('yuklanmadi', c, d)); hw.on('unresponsive', () => note('uy qotdi'));
  setTimeout(() => { if (house) hw.executeJavaScript('JSON.stringify({v:document.visibilityState,w:innerWidth,st:document.getElementById("st").textContent,f:window.FR||0,gl:window.GLR||""})').then(s => note('10 soniya', s), e => note('javob yo\'q', e.message)); }, 10000);
  house.removeMenu(); house.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); house.webContents.on('will-navigate', e => e.preventDefault());
  house.loadFile(path.join(__dirname, 'house.html')); win.hide();
  house.on('closed', () => { house = null; if (!quitting) win.showInactive(); });
}
async function pickImage() {
  const r = await dialog.showOpenDialog({ title: 'Personaj rasmi (foni shaffof PNG)', filters: [{ name: 'Rasm', extensions: ['png', 'webp', 'gif'] }], properties: ['openFile'] });
  if (r.canceled) return;
  const f = r.filePaths[0];
  if (fs.statSync(f).size > 8e6) return send('say', 'Rasm juda katta, 8 MB dan kichigini tanlang.');
  data.image = `data:image/${path.extname(f).slice(1).toLowerCase()};base64,` + fs.readFileSync(f).toString('base64');
  save(); send('state', publicState()); menu();
}

function watch() {
  if (watcher) { watcher.kill(); watcher = null; }
  if (!data.watch || process.platform !== 'win32') return;
  watcher = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'watch.ps1'), '-ParentId', String(process.pid)], { windowsHide: true });
  let buf = ''; watcher.stdout.setEncoding('utf8');
  watcher.stdout.on('data', d => {
    buf += d; const l = buf.split(/\r?\n/); buf = l.pop();
    for (const s of l) { const i = s.indexOf('\t'); const c = i >= 0 && context(s.slice(i + 1), s.slice(0, i)); if (c) send('context', c); }
  });
  watcher.on('error', () => { });
}

function reminders() {
  const now = Date.now(), due = data.reminders.filter(r => r.at <= now);
  if (!due.length) return;
  data.reminders = data.reminders.filter(r => r.at > now); save();
  win.showInactive(); due.forEach(r => send('reminder', r));
}

const yopil = () => { quitting = true; clearInterval(drag); app.relaunch({ args: [] }); app.exit(0); };
// O'zini yangilash: ish stolidagi Yordamchi/app papkasiga yangi versiya to'liq tushsa, nusxalab, qayta ochiladi
function selfUpdate() {
  try {
    const src = path.join(app.getPath('desktop'), 'Yordamchi', 'app'), mf = path.join(src, 'versiya.json'), mine = path.join(__dirname, 'versiya.json');
    if (!app.isPackaged && !process.env.SOYA_TEST) return; if (!fs.existsSync(mf)) return;
    const n = JSON.parse(fs.readFileSync(mf, 'utf8')); let o = { v: 0 }; try { o = JSON.parse(fs.readFileSync(mine, 'utf8')); } catch { }
    if (!(n.v > o.v)) return; const names = Object.keys(n.files);
    if (!names.length || names.some(f => f !== path.basename(f))) return;
    const buf = names.map(f => fs.readFileSync(path.join(src, f))); if (names.some((f, i) => require('crypto').createHash('sha256').update(buf[i]).digest('hex') !== n.files[f])) return; // hali to'liq tushmagan
    names.forEach((f, i) => fs.writeFileSync(path.join(__dirname, f), buf[i])); fs.writeFileSync(mine, JSON.stringify(n)); data.updated = n.v; save(); note('yangilandi', n.v); yopil();
  } catch (e) { note('yangilanmadi', e.message); }
}
// Claude ilovasi yopiq bo'lsa ham: yangi versiyani GitHub'dan oladi
const RAW = 'https://raw.githubusercontent.com/muhammadovshoxruxbek70-spec/soya/main/pc/';
async function netUpdate() {
  try {
    if (!app.isPackaged && !process.env.SOYA_TEST) return; const mine = path.join(__dirname, 'versiya.json'); let o = { v: 0 }; try { o = JSON.parse(fs.readFileSync(mine, 'utf8')); } catch { }
    const n = JSON.parse(await (await http(RAW + 'versiya.json?t=' + Math.floor(Date.now() / 6e4))).text()); if (!(n.v > o.v)) return; const names = Object.keys(n.files); if (!names.length || names.some(f => f !== path.basename(f))) return;
    const buf = []; for (const f of names) { const b = Buffer.from(await (await http(RAW + f + '?v=' + n.v)).arrayBuffer()); if (require('crypto').createHash('sha256').update(b).digest('hex') !== n.files[f]) return note('yangilanish: fayl mos emas', f); buf.push(b); }
    names.forEach((f, i) => fs.writeFileSync(path.join(__dirname, f), buf[i])); fs.writeFileSync(mine, JSON.stringify(n)); data.updated = n.v; save(); note('internetdan yangilandi', n.v); yopil();
  } catch (e) { note('internetdan yangilanmadi', e.message); }
}
app.whenReady().then(() => {
  file = path.join(app.getPath('userData'), 'data.json');
  data = { name: 'Soya', char: 'ninja', city: 'Qo\'qon', walk: true, watch: true, wake: true, cont: true, voice: true, noShot: true, reminders: [], history: [], facts: [], ...load() };
  if (data.name === 'Barsbek' && data.char === 'ninja') data.name = 'Soya';
  // Birinchi ishga tushishda avtomatik yonishni yoqadi; menyudan o'chirsa, qayta yoqilmaydi
  if (process.platform === 'win32' && !data.autoSet) { app.setLoginItemSettings({ openAtLogin: true }); data.autoSet = true; save(); }
  session.defaultSession.setPermissionRequestHandler((wc, p, cb) => cb(p === 'media'));
  const a = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    width: W, height: H, x: a.x + a.width - W - 40, y: a.y + a.height - H, transparent: true, frame: false, resizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: true, hasShadow: false, show: false, icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  win.setAlwaysOnTop(true, 'screen-saver'); win.setContentProtection(!!data.noShot); // skrinshot va ekran yozuviga tushmaydi
  win.setIgnoreMouseEvents(true, { forward: true });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.on('close', e => { if (!quitting) { e.preventDefault(); win.hide(); } });
  win.loadFile(path.join(__dirname, 'pet.html')); win.once('ready-to-show', () => { if (process.argv.includes('--uy')) openHouse(); else win.showInactive(); });
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 32, height: 32 }));
  tray.setToolTip('Yordamchi'); tray.on('click', () => { win.showInactive(); send('open'); });
  menu(); watch();
  // Birinchi bo'sh tugmalar birikmasini oladi (ba'zilari boshqa dasturlarda band bo'ladi)
  HOTKEY = ['Control+Alt+Space', 'Control+Shift+Space', 'Alt+Shift+S', 'Control+Alt+F9'].find(k => { try { return globalShortcut.register(k, () => { win.showInactive(); send('voice'); }); } catch { return false; } }) || '';
  note('ovoz tugmasi', HOTKEY || 'yoq'); menu(); const hk = HOTKEY.replace('Control', 'Ctrl').replace('Space', 'Probel'); win.webContents.once('did-finish-load', () => send('hotkey', hk)); send('hotkey', hk);
  setInterval(() => { if (!win.isDestroyed() && win.isVisible()) send('cursor', screen.getCursorScreenPoint()); }, 70);
  setInterval(reminders, 1000); setTimeout(selfUpdate, 4000); setInterval(selfUpdate, 15000); setTimeout(netUpdate, 25000); setInterval(netUpdate, 36e5);
  if (data.updated) { delete data.updated; save(); setTimeout(() => send('say', 'Yangilandim! Yangi narsalarni sinab ko\'ring.'), 5000); }
  let busy = 0; // tinimsiz ishlangan daqiqa
  setInterval(() => { const idle = powerMonitor.getSystemIdleTime(); busy = idle > 300 ? 0 : busy + 1; if (busy >= 60) { busy = 0; send('rest'); } }, 6e4);
  screen.on('display-metrics-changed', () => send('geo', geo()));
});
app.on('before-quit', () => { quitting = true; if (watcher) watcher.kill(); });
app.on('will-quit', () => globalShortcut.unregisterAll());

ipcMain.handle('parse', (e, t) => parseAll(String(t).slice(0, 600)));
ipcMain.handle('state', publicState);
ipcMain.handle('set', (e, s) => {
  for (const k of ['name', 'city']) if (typeof s[k] === 'string' && s[k].trim()) data[k] = s[k].trim().slice(0, 40);
  if (typeof s.wake === 'boolean') data.wake = s.wake; if (typeof s.walk === 'boolean') { data.walk = s.walk; setTimeout(menu, 0); } for (const k of ['wpos', 'wneg']) if (Array.isArray(s[k]) && s[k].length <= 30 && s[k].every(x => typeof x === 'string' && x.length < 2000)) data[k] = s[k];
  if (typeof s.wth === 'number' && s.wth > .4 && s.wth < .7) data.wth = s.wth;
  if (typeof s.best === 'number') data.best = s.best;
  if (typeof s.key === 'string' && s.key.trim()) { if (!safeStorage.isEncryptionAvailable()) throw new Error('shifrlash yo\'q'); data[s.key.trim().startsWith('sk-ant-') ? 'ckey' : 'key'] = safeStorage.encryptString(s.key.trim()).toString('base64'); }
  if (typeof s.ykey === 'string' && s.ykey.trim()) { if (!safeStorage.isEncryptionAvailable()) throw new Error('shifrlash yo\'q'); data.ykey = safeStorage.encryptString(s.ykey.trim()).toString('base64'); setTimeout(kanalYoz, 1500); }
  for (const k of ['tdkey', 'tgkey']) if (typeof s[k] === 'string' && s[k].trim()) { if (!safeStorage.isEncryptionAvailable()) throw new Error('shifrlash yo\'q'); data[k] = safeStorage.encryptString(s[k].trim()).toString('base64'); if (k === 'tgkey') delete data.tg; if (k === 'tdkey') { sg.h1 = []; setTimeout(kuzat, 500); } }
  if (s.removeKey) { delete data.ykey; delete data.key; delete data.ckey; }
  save(); return publicState();
});
ipcMain.on('pos', (e, x, y) => { if (!drag) place(x, y); });
ipcMain.handle('templates', () => ({ wpos: data.wpos || [], wneg: data.wneg || [] }));
ipcMain.handle('geo', geo);
ipcMain.on('mouse', (e, on) => win.setIgnoreMouseEvents(!on, { forward: true }));
ipcMain.on('callOut', () => { if (house) house.close(); });
ipcMain.on('focus', () => win.focus());
ipcMain.on('menu', () => menu().popup({ window: win }));
ipcMain.on('drag', (e, on) => {
  clearInterval(drag); drag = null; if (!on) return;
  const c = screen.getCursorScreenPoint(), b = win.getBounds(), ox = c.x - b.x, oy = c.y - b.y;
  drag = setInterval(() => { const q = screen.getCursorScreenPoint(); place(q.x - ox, q.y - oy); }, 16);
});
app.on('web-contents-created', (e, w) => w.on('context-menu', (e, p) => { if (p.isEditable) Menu.buildFromTemplate([{ label: "Qo'yish", role: 'paste' }, { label: 'Nusxalash', role: 'copy', enabled: p.editFlags.canCopy }, { label: 'Hammasini belgilash', role: 'selectAll' }]).popup(); }));
ipcMain.handle('do', async (e, type, a) => {
  try {
    switch (type) {
      case 'currency': return { text: await svc.currency(a) };
      case 'weather': return await svc.weather(a.city);
      case 'translate': return { text: await svc.translate(a.text, a.to) };
      case 'ask': {
        if (!data.key && !data.ckey) return await svc.ask(a.q);
        let r; try { r = await svc.chat(a.q, { extra: await sgExtra(a.q), history: data.history, facts: data.facts, reminders: data.reminders, name: data.name }); } catch (e) { note('xato ask', e.message); if (!/HTTP (400|401|403)/.test(e.message) && /\b(nima|kim|haqida|degani|qayerda|qachon)\b/i.test(a.q)) { const w = await svc.ask(a.q).catch(() => null); if (w && w.text) return { text: 'AI hozir band ekan, Vikipediyada shunday yozilgan: ' + w.text }; } throw e; }
        data.history.push({ r: 'user', t: a.q }, { r: 'model', t: JSON.stringify({ reply: r.text, actions: r.actions }) }); data.history = data.history.slice(-16); save();
        return r;
      }
      case 'signal': return await sgText(a.k);
      case 'tgfind': { if (!data.tgkey) return { no: 'token' }; const c = await svc.tgFind(); if (!c) return { no: 'guruh' }; data.tg = c; save(); await svc.tgSend(c.id, 'Salom! Men Soya. Oltin bo\'yicha shart bajarilsa, shu yerga yozaman. Bu ta\'lim uchun xabar, savdo maslahati emas.'); if (sg.m) { const x = await TH(); await tgGa(x.text, x.ch); } return { title: c.title }; }
      case 'nusxa': return { t: clipboard.readText().slice(0, 400) };
      case 'katta': { const p = path.join(app.getPath('userData'), 'tahlil.png'); fs.writeFileSync(p, Buffer.from(String(a.png).split(',')[1], 'base64')); await shell.openPath(p); return {}; }
      case 'tdtest': { const p = await svc.tdTest(String(a.key)); note('bozor kaliti', 'ishladi'); return { price: p }; }
      case 'tdpage': open('https://twelvedata.com/register'); return {};
      case 'tgpage': open('https://t.me/BotFather'); return {};
      case 'trade': return { text: a.d && a.d.k === 'gold' ? await svc.gold() : require('./treyding').say(a.d, a.q) };
      case 'channels': { const r = await svc.channels(a.q, data.kanal || {}); if (r.needKey) return { needKey: true }; data.kanal = r.hist; data.history.push({ r: 'user', t: a.q || 'Kanallarim hisoboti' }, { r: 'model', t: JSON.stringify({ reply: r.text, actions: [] }) }); data.history = data.history.slice(-24); save(); return { text: r.text }; }
      case 'ytpage': open('https://console.cloud.google.com/apis/library/youtube.googleapis.com'); return {};
      case 'remember': data.facts = [...data.facts.filter(x => x !== a.text), String(a.text).slice(0, 200)].slice(-40); save(); return {};
      case 'open': return { ok: await openThing(String(a.q)) };
      case 'song': open(await svc.song(a.q)); return {};
      case 'map': open('https://www.google.com/maps/search/' + encodeURIComponent(a.q)); return {};
      case 'google': open('https://www.google.com/search?q=' + encodeURIComponent(a.q)); return {};
      case 'keypage': open('https://aistudio.google.com/apikey'); return {};
      case 'remind': data.reminders.push({ at: +a.at, text: String(a.text).slice(0, 200) }); save(); return {};
      case 'reminders': return { list: [...data.reminders].sort((x, y) => x.at - y.at) };
      case 'wakebin': return { b: fs.readFileSync(path.join(__dirname, 'wake.bin')).toString('base64') };
      case 'tts': return { b: await svc.tts(a.text) };
      // Ovoz bir marta yuboriladi: bitta so'rovda ham eshitadi, ham javob beradi
      case 'voice': { if (data.ckey) return { heard: (await svc.gemini([{ text: 'Audiodagi o\'zbekcha gapni lotin yozuvida aynan yozib ber. Faqat matn. Gap bo\'lmasa: -' }, { inline_data: { mime_type: 'audio/wav', data: a.wav } }])).trim() }; const t0 = Date.now(), r = await svc.chat('', { next: a.next, extra: await sgExtra('bozor'), history: data.history, facts: data.facts, reminders: data.reminders, name: data.name }, a.wav); note('javob', Date.now() - t0 + ' ms'); if (r.heard && r.heard !== '-') { data.history.push({ r: 'user', t: r.heard }, { r: 'model', t: JSON.stringify({ reply: r.text, actions: r.actions }) }); data.history = data.history.slice(-16); save(); } return { heard: r.heard, r }; }
      case 'hear': return { text: await svc.gemini([{ text: 'Audiodagi o\'zbekcha gapni lotin yozuvida aynan yozib ber. Faqat matn. Gap bo\'lmasa: -' }, { inline_data: { mime_type: 'audio/wav', data: a.wav } }]) };
    }
  } catch (err) {
    note('xato', type, err.message); const x = err.message, h = +(/HTTP (\d+)/.exec(x) || [])[1] || 0, ai = /generativelanguage|anthropic/.test(x);
    return { error: /ULANISH/.test(x) ? (net.isOnline() ? 'host' : 'net') : ai && [400, 401, 403].includes(h) ? 'key' : ai && h === 429 ? 'limit' : ai && h >= 500 ? 'busy' : 'svc', code: h };
  }
});
