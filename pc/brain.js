// Matnni tushunish: internetga chiqmaydi, faqat buyruqni aniqlaydi.
const norm = s => String(s).toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/\s+/g, ' ').trim();

function calc(src) {
  const s = src.replace(/,/g, '.').replace(/[x×х]/g, '*').replace(/[:÷]/g, '/').replace(/\s+/g, '');
  let i = 0;
  const num = () => {
    if (s[i] === '-') { i++; return -num(); }
    if (s[i] === '+') { i++; return num(); }
    let v;
    if (s[i] === '(') { i++; v = add(); if (s[i++] !== ')') throw 0; }
    else { const m = /^\d+(\.\d+)?/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; v = +m[0]; }
    while (s[i] === '%') { i++; v /= 100; }
    return v;
  };
  const mul = () => { let v = num(); while (s[i] === '*' || s[i] === '/') { const o = s[i++]; const r = num(); v = o === '*' ? v * r : v / r; } return v; };
  const add = () => { let v = mul(); while (s[i] === '+' || s[i] === '-') { const o = s[i++]; const r = mul(); v = o === '+' ? v + r : v - r; } return v; };
  try { const v = add(); return i === s.length && Number.isFinite(v) ? Math.round(v * 1e8) / 1e8 : null; } catch { return null; }
}

function findCalc(t) {
  const n = (t.match(/\d+(?:[.,]\d+)?/g) || []).map(x => +x.replace(',', '.'));
  if (n.length === 2) {
    const [a, b] = n;
    const r = v => ({ expr: '', value: Number.isFinite(v) ? Math.round(v * 1e8) / 1e8 : null });
    if (/foiz/.test(t)) return /ning \d+([.,]\d+)? ?foiz|dan \d+([.,]\d+)? ?foiz/.test(t) ? r(a * b / 100) : r(b * a / 100);
    if (/ko'pay/.test(t)) return r(a * b);
    if (/bo'l(sa|ing|gin|ib|$| )/.test(t)) return r(a / b);
    if (/qo'sh/.test(t)) return r(a + b);
    if (/ayir/.test(t)) return r(a - b);
  }
  const m = t.match(/[-(]?\s*\d[\d\s.,+\-*/x×х:÷()%]*[\d)%]/);
  if (m && /\d\s*[+\-*/x×х:÷]\s*\(?\s*-?\d/.test(m[0])) { const v = calc(m[0]); if (v !== null) return { expr: m[0].trim(), value: v }; }
  return null;
}

const CUR = [['USD', /dollar|usd|\$/], ['EUR', /yevro|evro|euro|eur\b|€/], ['RUB', /rubl|rub\b/], ['KZT', /tenge/], ['GBP', /funt/], ['CNY', /yuan/], ['TRY', /lira/], ['JPY', /iyena|iena/], ['KRW', /\bvon\b|\bvona/]];
const LANG = [['en', /ingliz/], ['ru', /\brus/], ['tr', /turk/], ['ko', /koreys/], ['de', /nemis/], ['ar', /arab/], ['fr', /fransuz/], ['es', /ispan/], ['ja', /yapon/], ['zh-CN', /xitoy/], ['uz', /o'zbek/]];

function parseReminder(t, now = new Date()) {
  let at = null, rest = t, m;
  if ((m = t.match(/(\d+|bir|yarim)\s*(soniya|sekund|daqiqa|minut|soat)(dan)?\s*(keyin|so'ng)/))) {
    const n = m[1] === 'bir' ? 1 : m[1] === 'yarim' ? .5 : +m[1];
    at = new Date(+now + n * ({ soniya: 1e3, sekund: 1e3, daqiqa: 6e4, minut: 6e4, soat: 36e5 })[m[2]]);
    rest = t.replace(m[0], ' ');
  } else if ((m = t.match(/(ertaga\s*)?(?:soat\s*)?(\d{1,2})[:.](\d{2})\s*(?:da|ga)?(?=\s|$)/) || t.match(/(ertaga\s*)?soat\s*(\d{1,2})()\s*(?:da|ga)?(?=\s|$)/))) {
    const h = +m[2], mi = +(m[3] || 0);
    if (h > 23 || mi > 59) return null;
    at = new Date(now); at.setHours(h, mi, 0, 0);
    if (m[1]) at.setDate(at.getDate() + 1); else if (at <= now) at.setDate(at.getDate() + 1);
    rest = t.replace(m[0], ' ');
  }
  if (!at) return null;
  rest = rest.replace(/\b(menga|iltimos)\b/g, ' ').replace(/(deb\s*)?(eslatib\s*(qo'y\S*|yubor\S*)?|eslat\S*)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,.]+|[\s,.]+$/g, '');
  return { at: +at, text: rest || 'vaqt bo\'ldi' };
}

const TRICK = [['wave', /qo'l\S*\s*silki|xayrlash|salomlash/], ['bow', /ta'zim/], ['clap', /qarsak|chapak/], ['laugh', /\bkul(gin|ib ber|ib yubor)?$/], ['yawn', /esna/], ['sneeze', /aksir/], ['shrug', /yelka\S*\s*qis/], ['dab', /\bdab\b/], ['guitar', /gitara chal/], ['dizzy', /bosh\S*\s*aylan/], ['meditate', /meditatsiya/], ['flip', /salto|\bsakra/], ['any', /qiliq|hunar\S*\s*ko'rsat|nimadir ko'rsat/]];
function parse(raw, now) {
  const t = norm(raw);
  if (!t) return { type: 'empty' };
  if (/^(salom|assalom|hayrli|xayrli)/.test(t) && t.length < 30) return { type: 'hello' };
  if (/^(rahmat|raxmat)/.test(t)) return { type: 'thanks' };
  // Ekranda yurishini to'xtatish / yoqish
  if (t.length < 60 && !/nega|nimaga|qachon|qanday/.test(t)) {
    if (/\byurma(?!y)|yurish\S*\s*(ni\s*)?(o'chir|to'xtat|bas)|joyingda\s*(tur|qol)|bir joyda tur|qimirlama(?!y)|yurmay tur/.test(t)) return { type: 'walk', on: false };
    if (/^(soya[,\s]+)?(ekranda\s+)?(bemalol\s+)?(yur|yuraver|yurgin|yuraqol)$|yurish\S*\s*(ni\s*)?yoq|ekranda\s+(bemalol\s+)?(yur|yuraver|yurgin|aylanib yur)$/.test(t)) return { type: 'walk', on: true };
  }
  if (require('./kanal').isAsk(t)) return { type: 'channels', q: t };
  if (/eslat/.test(t)) {
    if (/(ro'yxat|qanday|bormi)/.test(t)) return { type: 'reminders' };
    const r = parseReminder(t, now); return r ? { type: 'remind', ...r } : { type: 'remindHelp' };
  }
  if (/tarjima|o'gir/.test(t)) {
    const l = LANG.find(([, r]) => r.test(t));
    const text = raw.replace(/[‘’ʻʼ`´]/g, "'").replace(/\S*(ingliz|rus|turk|koreys|nemis|arab|fransuz|ispan|yapon|xitoy|o'zbek)\S*(chaga|cha|\s+tiliga)?/i, ' ')
      .replace(/(tarjima\s*(qil\S*)?(\s*ber\S*)?|o'gir\S*(\s*ber\S*)?)/i, ' ').replace(/^[\s:,.-]+|[\s:,-]+$/g, '').replace(/\s+/g, ' ');
    return text ? { type: 'translate', text, to: l ? l[0] : 'en' } : { type: 'translateHelp' };
  }
  if (/(qo'shi[qg]|musiqa|muzika|music)/.test(t)) {
    const q = t.replace(/(qo'shi[qg]\S*|musiqa\S*|muzika\S*|\bqo'y\S*|\bber\S*|\bchal\S*|\bmenga\b|\bbitta\b|\bbiror\b|\biltimos\b|\btopib\b)/g, ' ').replace(/\s+/g, ' ').trim();
    return { type: 'song', q: q || 'o\'zbek qo\'shiqlari' };
  }
  const tr = TRICK.find(([, r]) => r.test(t)); if (tr) return { type: 'trick', q: tr[0] };
  if (/raqs|o'yinga tush/.test(t)) return { type: 'dance' };
  if (/ob-?\s?havo|harorat|yomg'ir|necha gradus/.test(t)) {
    const m = t.match(/([a-z']{3,}?)(da|ning)\s+ob-?\s?havo/);
    return { type: 'weather', city: m && !/^(bugun|erta|hozir)/.test(m[1]) ? m[1] : null };
  }
  const sg = require('./signal').detect(t); if (sg) return { type: 'signal', k: sg };
  const td = require('./treyding').detect(t); if (td) return { type: 'trade', d: td, q: t };
  const cur = CUR.find(([, r]) => r.test(t));
  if (cur || /valyuta|\bkurs/.test(t)) {
    const a = t.replace(/(\d)\s(?=\d{3}\b)/g, '$1').match(/\d+(?:[.,]\d+)?/);
    return { type: 'currency', code: cur ? cur[0] : null, amount: a ? +a[0].replace(',', '.') : null, reverse: /\d\s*(ming|mln|million)?\s*so'm/.test(t), mult: /million|mln/.test(t) ? 1e6 : /\bming\b/.test(t) ? 1e3 : 1 };
  }
  const c = findCalc(t);
  if (c) return { type: 'calc', ...c };
  if (/xarita|qayerda joylashgan|manzil|yo'l ko'rsat|\bkarta/.test(t)) {
    const q = t.replace(/(xarita\S*|\bkarta\S*|\btop\S*|ko'rsat\S*|qayerda joylashgan|manzil\S*|yo'l|\bber\b|\bmenga\b)/g, ' ').replace(/\s+/g, ' ').trim();
    return { type: 'map', q: q || 'Qo\'qon' };
  }
  if (/hazil|latifa|kuldir/.test(t)) return { type: 'joke' };
  if (/topishmoq/.test(t)) return { type: 'riddle' };
  if (/o'yin|o'ynay/.test(t)) return { type: 'game' };
  if (/soat necha|soat nechchi|bugun qaysi kun|bugun necha|sana/.test(t)) return { type: 'time' };
  if (/uxla/.test(t)) return { type: 'sleep' };
  if (/mashq|zaryadka qil/.test(t)) return { type: 'exercise' };
  const op = t.match(/^(.*?)\s*\b(?:och(?:ib)?|kir(?:ib)?|ishga tushir|ishlat)(?:gin|sang|ing|ish|vor|ber)?(?: ber\S*| qo'y\S*| yubor\S*)?$/);
  if (op && op[1]) return { type: 'open', q: op[1].replace(/\b(menga|iltimos|bir|hozir|darrov)\b/g, ' ').replace(/\s*(ilova|dastur|papka)(si|sini|siga|ni|ga)?$/, '').replace(/\s+/g, ' ').trim() };
  if (/nima qila olasan|nimalar qila|yordam|buyruqlar/.test(t)) return { type: 'help' };
  return { type: 'ask', q: raw.trim() };
}

// Ochiq turgan oynaga qarab nima deyish
function context(title, proc) {
  const t = norm(title), p = norm(proc);
  if (/capcut|premiere|afterfx|resolve|filmora|vegas|davinci/.test(p)) return 'edit';
  if (/^(steam|cs2|csgo|dota2|gta\S*|robloxplayerbeta|valorant\S*|fortnite\S*|pubg\S*|tslgame|minecraft\S*|javaw|leagueclient\S*|efootball|fc2\d)$/.test(p)) return 'game';
  if (/instagram/.test(t)) return 'instagram';
  if (/youtube studio/.test(t)) return 'studio';
  if (/tradingview|xauusd/.test(t) || /terminal64|metatrader/.test(p)) return 'trade';
  if (/\bkino\b|netflix|movie|\bfilm\b|serial/.test(t) || /^(vlc|mpc-hc\S*|potplayer\S*|kmplayer\S*)$/.test(p)) return 'movie';
  return null;
}
// "Telegramni och va hazil ayt" -> ikkita buyruq (har bo'lagi tushunarli bo'lsagina)
function parseAll(raw, now) {
  const parts = String(raw).split(/\s+(?:va|hamda)\s+|,\s+/i).filter(x => x.trim());
  if (parts.length > 1 && parts.length < 6) { const l = parts.map(p => parse(p, now)); if (l.every(x => !['ask', 'empty', 'help', 'remindHelp', 'translateHelp'].includes(x.type) && !(x.type === 'open' && !x.q))) return l; }
  return [parse(raw, now)];
}
const key = s => norm(s).replace(/[^a-z0-9а-я]/g, '');
const ALIAS = { yutub: 'youtube', yutyub: 'youtube', vatsap: 'whatsapp', insta: 'instagram', teligram: 'telegram', xrom: 'chrome', brauzer: 'chrome', kapkut: 'capcut', klod: 'claude', vord: 'word', eksel: 'excel', potpleyer: 'potplayer' };
const SITES = { youtube: 'https://www.youtube.com', youtubestudio: 'https://studio.youtube.com', instagram: 'https://www.instagram.com', telegram: 'https://web.telegram.org', whatsapp: 'https://web.whatsapp.com', gmail: 'https://mail.google.com', tiktok: 'https://www.tiktok.com', facebook: 'https://www.facebook.com', tradingview: 'https://www.tradingview.com', gemini: 'https://gemini.google.com', chatgpt: 'https://chatgpt.com', claude: 'https://claude.ai', google: 'https://www.google.com' };
const forms = q => { q = norm(q); const s = q.replace(/(ning|ni|dan|da|ga|ka|qa)$/, '').trim(); return (s.length > 1 && s !== q ? [s, q] : [q]).map(key).map(k => ALIAS[k] || k); };
function best(q, names) {
  let bi = -1, bs = 0;
  for (const k of forms(q)) { if (k.length < 2) continue; names.forEach((n, i) => { const l = key(n); if (!l) return; const s = l === k ? 10 : k.length > 2 && l.startsWith(k) ? 7 - (l.length - k.length) * .05 : k.length > 3 && l.includes(k) ? 5 - (l.length - k.length) * .05 : 0; if (s > bs) { bs = s; bi = i; } }); }
  return bi;
}
const site = q => forms(q).map(k => SITES[k]).find(Boolean) || null;
// AI qaytargan ishlar: faqat ro'yxatdagi turlar va to'g'ri qiymatlar o'tadi
const S = (x, n = 200) => typeof x === 'string' ? x.trim().slice(0, n) : '';
function clean(a, now = Date.now()) {
  if (!a || typeof a !== 'object') return null;
  switch (a.type) {
    case 'song': return { type: 'song', q: S(a.q) || "o'zbek qo'shiqlari" };
    case 'map': case 'google': case 'open': return S(a.q) ? { type: a.type, q: S(a.q) } : null;
    case 'weather': return { type: 'weather', city: S(a.city, 40) || null };
    case 'currency': return { type: 'currency', code: /^[A-Z]{3}$/.test(a.code) ? a.code : null, amount: a.amount > 0 ? +a.amount : null, reverse: a.reverse === true, mult: 1 };
    case 'remind': {
      let at = 0; if (+a.minutes > 0 && +a.minutes < 525600) at = now + a.minutes * 6e4;
      else { const m = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)/.exec(a.at || ''); if (m) at = +new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]); }
      return at > now && S(a.text) ? { type: 'remind', at, text: S(a.text) } : null;
    }
    case 'trick': return TRICK.some(x => x[0] === a.q) ? { type: 'trick', q: a.q } : null;
    case 'walk': return typeof a.on === 'boolean' ? { type: 'walk', on: a.on } : null;
    case 'market': return { type: 'signal', k: 'tahlil' };
    case 'gold': return { type: 'trade', d: { k: 'gold' }, q: '' };
    case 'channels': return { type: 'channels', q: S(a.q) };
    case 'remember': return S(a.text) ? { type: 'remember', text: S(a.text) } : null;
    case 'dance': case 'joke': case 'riddle': case 'game': case 'sleep': case 'exercise': case 'reminders': return { type: a.type };
  }
  return null;
}
module.exports = { parseAll, best, site, clean, parse, calc, context, parseReminder, norm };
