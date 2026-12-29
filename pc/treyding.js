// Treyding bilimi: strategiyalar, ularning tarixiy sinovi, lot hisobi, oltin narxi. Savdo ochmaydi, "hozir sot/ol" demaydi.
const fs = require('fs'), path = require('path');
const L = fs.readFileSync(path.join(__dirname, 'treyding.tsv'), 'utf8').trim().split('\n').map(l => { const [n, k, t, s] = l.split('\t'); return { n, re: new RegExp(k), t, s: s || '' }; });
const STRONG = /\bsnr\b|esenar|\bfvg\b|order ?blo|choch|fibo|\brsi\b|macd|bol+in|\batr\b|pin ?bar|engulf|donchian|ichimoku|stoxast|vwap|\borb\b|skalp|likvid|diverg|retest|fakeout|\bema\b|trend ?chiz|trend ?lin|trent ?lin/, CTX = /treyd|trading|strateg|savdo|oltin/;
const fix = t => t.replace(/esenar|es en ar|s n r/g, 'snr').replace(/tren[dt] ?lini?ya|tren[dt] ?layn/g, 'trend chiz');
const isCtx = t => { t = fix(t); return STRONG.test(t) || CTX.test(t); };
const find = t => L.find(x => x.re.test(t));
/** Gapni taniydi: {k:'gold'|'lot'|'list'|'rand'|'card'} yoki null */
function detect(raw) {
  const t = fix(raw); if (/eslat|\boch|\bkir\b|qo'shi[qg]/.test(t)) return null;
  if (/oltin\S*\s*(narx|kurs|qancha|necha|bugun)|\bxau/.test(t) && !/strateg/.test(t)) return { k: 'gold' };
  if (/\blot/.test(t)) return { k: 'lot' };
  if (/strategiyalar/.test(t) && !/eng |qaysi|yaxshi|ishla|sinov/.test(t)) return { k: 'list' };
  if (/strategiya\S*\s*(ayt|ber|o'rgat|ko'rsat)|(bitta|biror) strategiya/.test(t) && !STRONG.test(t) && !/eng |yaxshi/.test(t)) return { k: 'rand' };
  const i = isCtx(t) && t.split(' ').length <= 7 ? L.findIndex(x => x.re.test(t)) : -1; return i >= 0 ? { k: 'card', i } : null;
}
const num = s => +s.replace(',', '.'), f = n => String(Math.round(n * 100) / 100).replace('.', ',');
function lot(t) {
  t = t.replace(/(\d)\s(?=\d{3}\b)/g, '$1'); const p = /(\d+(?:[.,]\d+)?)\s*(?:foiz|%)/.exec(t), s = /stop\D{0,12}(\d+(?:[.,]\d+)?)\s*(pips|pip|punkt)?/.exec(t) || /(\d+(?:[.,]\d+)?)\s*(pips|pip|punkt|dollar\S*)?\s*stop/.exec(t); const all = (t.match(/\d+(?:[.,]\d+)?/g) || []).map(num), used = [p && num(p[1]), s && num(s[1])], bal = Math.max(0, ...all.filter(x => !used.includes(x)));
  if (!p || !s || !bal) return "Oltinda lot hisoblash uchun shunday ayting: hisobim 1000 dollar, risk 1 foiz, stop 5 dollar, lot hisobla.";
  const pip = /^p/.test(s[2] || ''), st = num(s[1]) * (pip ? .1 : 1), risk = bal * num(p[1]) / 100, v = Math.floor(risk / (st * 100) * 100 + 1e-9) / 100, note = pip ? ' 1 pipsni 0,1 dollar deb oldim.' : '';
  return v >= .01 ? `Oltinda ${f(v)} lot. Stop ishlasa, zarar taxminan ${f(v * 100 * st)} dollar, spredsiz.${note}` : `Eng kichik 0,01 lotda ham zarar ${f(st)} dollar, ya'ni hisobning ${f(st / bal * 100)} foizi bo'ladi. Bu siz aytgan riskdan ko'p, stopni yaqinroq joydan izlang yoki o'tkazib yuboring.${note}`;
}
const card = i => `${L[i].n}. ${L[i].t}${L[i].s ? ' ' + L[i].s : ''}`; let last = -1;
const strat = () => L.findIndex(x => x.n.startsWith('Risk bosh'));
function say(d, t) {
  if (d.k === 'lot') return lot(t); if (d.k === 'card') return card(d.i);
  if (d.k === 'rand') { last = last < 0 ? 1 + Math.random() * (strat() - 1) | 0 : 1 + last % (strat() - 1); return card(last); }
  return `Menda ${strat() - 1} ta strategiya bor: ${L.slice(1, strat()).map(x => x.n.replace(/\s*\(.*\)/, '')).join(', ')}. Birini ayting, tushuntiraman.`;
}
/** AI uchun tayanch: mavzuga mos yozuvlar */
const RULE = "Treyding bo'yicha: quyidagi bilim va sinov natijalariga tayan, raqam to'qima, foyda va'da qilma, 'hozir sotib ol' yoki 'hozir sot' deb buyurma, shart va xavfni ayt.";
const ground = q => { const t = fix(q); if (!isCtx(t)) return ''; const h = L.filter(x => x.re.test(t)).slice(0, 3); return `\n${RULE}\n` + [L[0], ...h.filter(x => x !== L[0])].map(x => `- ${x.n}. ${x.t} ${x.s}`).join('\n'); };
if (typeof module !== 'undefined') module.exports = { detect, say, ground, RULE, L };
