// Internet xizmatlari. getJson/getText tashqaridan beriladi (test uchun ham qulay).
const { norm, clean } = require('./brain');
const enc = encodeURIComponent;
const fmt = n => { const [a, b] = String(Math.round(n * 100) / 100).split('.'); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (b ? ',' + b : ''); };
const WMO = c => c === 0 ? ['☀️', 'ochiq'] : c <= 2 ? ['🌤️', 'biroz bulutli'] : c === 3 ? ['☁️', 'bulutli'] : c <= 48 ? ['🌫️', 'tuman'] : c <= 67 || (c >= 80 && c <= 82) ? ['🌧️', 'yomg\'ir'] : c <= 77 || c === 85 || c === 86 ? ['❄️', 'qor'] : ['⛈️', 'momaqaldiroq'];

const K = require('./kanal'), TR = require('./treyding');
module.exports = ({ getJson, getText, postJson, postRaw, settings }) => {
  const S = {};
  let rates = null, ratesAt = 0, src = '';
  S.currency = async ({ code, amount, reverse, mult = 1 }) => {
    if (!rates || Date.now() - ratesAt > 36e5) { try { rates = await getJson('https://cbu.uz/uz/arkhiv-kursov-valyut/json/', 6000); src = 'Markaziy bank'; } catch { const e = await getJson('https://open.er-api.com/v6/latest/USD'); rates = Object.keys(e.rates).map(k => ({ Ccy: k, Rate: e.rates.UZS / e.rates[k], Nominal: 1, Date: new Date(e.time_last_update_unix * 1000).toLocaleDateString('ru-RU') })); src = 'bozor kursi, taxminiy'; } ratesAt = Date.now(); }
    const one = c => { const r = rates.find(x => x.Ccy === c); return { v: +r.Rate / (+r.Nominal || 1), date: r.Date }; };
    if (!code && !amount) return ['USD', 'EUR', 'RUB'].map(c => `1 ${c} = ${fmt(one(c).v)} so'm`).join('\n') + `\n(${src}, ${one('USD').date})`;
    const c = code || 'USD', r = one(c), n = (amount || 1) * mult;
    return (reverse ? `${fmt(n)} so'm = ${fmt(n / r.v)} ${c}` : `${fmt(n)} ${c} = ${fmt(n * r.v)} so'm`) + `\n(${src}, ${r.date})`;
  };
  S.weather = async city => {
    let name = city || settings().city || 'Qo\'qon', lat = 40.5286, lon = 70.9425;
    if (!/^qo'qon$/.test(norm(name))) {
      const alias = { toshkent: 'Tashkent', "farg'ona": 'Fergana', samarqand: 'Samarkand', buxoro: 'Bukhara', andijon: 'Andijan', xiva: 'Khiva', nukus: 'Nukus', namangan: 'Namangan', urganch: 'Urgench', qarshi: 'Qarshi', termiz: 'Termez', jizzax: 'Jizzakh', navoiy: 'Navoiy', guliston: 'Guliston' }[norm(name)] || name;
      const g = await getJson(`https://geocoding-api.open-meteo.com/v1/search?count=10&name=${enc(alias)}`);
      const p = g.results && (g.results.find(x => x.country_code === 'UZ') || g.results[0]);
      if (!p) return { text: `"${name}" degan joyni topolmadim.` };
      lat = p.latitude; lon = p.longitude;
    }
    const w = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1`);
    const c = w.current, d = w.daily, [icon, word] = WMO(c.weather_code), t = Math.round(c.temperature_2m);
    const rain = d.precipitation_probability_max[0] || 0;
    const tip = t <= 5 ? 'Issiq kiyinib oling!' : rain >= 60 ? 'Soyabon oling!' : t >= 33 ? 'Suv ichishni unutmang!' : '';
    name = name[0].toUpperCase() + name.slice(1);
    return { icon, temp: t, cold: t <= 5, text: `${name}: ${t}°, ${word}.\nBugun ${Math.round(d.temperature_2m_min[0])}° … ${Math.round(d.temperature_2m_max[0])}°, yog'in ehtimoli ${rain}%.${tip ? '\n' + tip : ''}` };
  };
  S.song = async q => {
    const page = 'https://www.youtube.com/results?search_query=' + enc(q);
    try { const m = /"videoRenderer":\{"videoId":"([\w-]{11})"/.exec(await getText(page)); if (m) return 'https://www.youtube.com/watch?v=' + m[1]; } catch { }
    return page;
  };
  // Miya: Claude kaliti bo'lsa Claude, bo'lmasa Gemini
  // Server band bo'lsa (503, 429) yoki aloqa uzilsa, keyingi modelga o'tib, qayta urinadi
  const MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-3.1-flash-lite'], THINK = { 'gemini-3.6-flash': 'minimal', 'gemini-flash-latest': 'low' }; let good = 0, goodAt = 0;
  const codeOf = e => +(/HTTP (\d+)/.exec(e.message) || [])[1] || 0, perm = c => [400, 401, 403].includes(c);
  // Birinchi model kechiksa, kutib o'tirmay ikkinchisidan ham so'raydi: kim oldin javob bersa, o'shaniki olinadi
  const retry = async (list, go, hedge = 2500) => {
    const t0 = Date.now(), dead = {}; for (let r = 0; ; r++) { try { return await new Promise((ok, no) => { let i = 0, live = 0, done = false, last, tm; const end = (f, v) => { if (!done) { done = true; clearTimeout(tm); f(v); } }; const next = () => { if (done) return; clearTimeout(tm); while (i < list.length && dead[list[i]]) i++; if (i >= list.length) { if (!live) end(no, last || new Error('HTTP 404 googleapis')); return; } const m = list[i++]; live++; tm = setTimeout(next, hedge); go(m).then(v => end(ok, v), e => { live--; const c = codeOf(e); if (perm(c)) return end(no, e); if (c === 404) dead[m] = 1; if (!last || c !== 404) last = e; next(); }); }; next(); }); } catch (e) { if (perm(codeOf(e)) || r >= 2 || Date.now() - t0 > 40000) throw e; await new Promise(k => setTimeout(k, 700 << r)); } }
  };
  const viaClaude = (sys, msgs) => retry(['claude-haiku-5-5'], async m => {
    const r = await postJson('https://api.anthropic.com/v1/messages', { model: m, max_tokens: 1200, ...(sys ? { system: sys } : {}), messages: msgs }, { 'x-api-key': settings().ckey, 'anthropic-version': '2023-06-01' }, 20000);
    const out = (r.content || []).filter(p => p.type === 'text').map(p => p.text).join('').trim(); if (!out) throw new Error('bo\'sh javob'); return out;
  });
  // Claude javob bermasa va Gemini kaliti ham bo'lsa, Gemini javob beradi
  const claude = async (sys, msgs) => { try { return await viaClaude(sys, msgs); } catch (e) { if (!settings().key) throw e; return call({ ...(sys ? { systemInstruction: { parts: [{ text: sys }] } } : {}), contents: msgs.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] })) }); } };
  const call = async body => {
    if (Date.now() - goodAt > 6e5) good = 0;
    return retry([...MODELS.slice(good), ...MODELS.slice(0, good)], async m => { const send = b => postJson(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, b, { 'x-goog-api-key': settings().key }, 20000); let r; if (THINK[m]) try { r = await send({ ...body, generationConfig: { ...body.generationConfig, thinkingConfig: { thinkingLevel: THINK[m] } } }); } catch (e) { if (codeOf(e) !== 400) throw e; r = await send(body); delete THINK[m]; } else r = await send(body); const out = (r.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim(); if (!out) throw new Error('bo\'sh javob'); good = MODELS.indexOf(m); goodAt = Date.now(); return out; });
  };
  S.gemini = async parts => (await call({ contents: [{ parts }] })).replace(/\*\*/g, '');
  // Yosh, jarangdor bola ovozi
  let ttsOff = 0;
  S.tts = async text => {
    if (!settings().key || Date.now() < ttsOff) return '';
    const go = m => postJson('https://generativelanguage.googleapis.com/v1beta/interactions', { model: m, store: false, input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: 'a cheerful young boy speaking Uzbek, sweet, bright, ringing and lively voice, natural conversation' }] }] }], response_format: { type: 'audio' }, generation_config: { speech_config: [{ voice: 'Puck' }] } }, { 'x-goog-api-key': settings().key });
    const find = o => { if (!o || typeof o !== 'object') return ''; if (typeof o.data === 'string' && o.data.length > 1000) return o.data; for (const v of Object.values(o)) { const d = find(v); if (d) return d; } return ''; };
    let r; try { r = await go('gemini-3.8-flash-lite-tts'); } catch { try { r = await go('gemini-3.8-flash-tts'); } catch (e) { ttsOff = Date.now() + (/HTTP 4/.test(e.message) ? 3e5 : 2e4); throw e; } } const d = find(r); if (!d) return ''; const b = Buffer.from(d, 'base64'); if (b.toString('latin1', 0, 4) === 'RIFF') return d;
    const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + b.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(b.length, 40); return Buffer.concat([h, b]).toString('base64');
  };
  // Erkin suhbat: javob va bajariladigan ishlar ro'yxati
  S.chat = async (q, { history, facts, reminders, name, extra = '', next }, wav) => {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const sys = `Sen ${name} — foydalanuvchining kompyuter ekranida yashaydigan aqlli, samimiy yordamchisan. O'zbek tilida (lotin), sizlab, xuddi yaqin do'stdek jonli va samimiy suhbatlash. Javobing ovoz chiqarib o'qilishi mumkin: qisqa (1-3 gap), og'zaki tilda, emoji, qavs va ro'yxatlarsiz yoz. Javobni savol bilan tugatma. Agar gap aniq senga aytilmagan bo'lsa (televizor, yonidagilarning suhbati), reply ni bo'sh qoldir, actions ham bo'sh bo'lsin. Gap ovozdan yozib olingan bo'lishi mumkin: xato so'zlarning ma'nosini o'zing tushun. Bilmasang yoki ma'lumot eskirgan bo'lishi mumkin bo'lsa, ochiq ayt, to'qima. Markdown ishlatma.
Hozir: ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}, shahar: ${settings().city}.
Foydalanuvchi haqida eslab qolganlaring: ${facts.length ? facts.join('; ') : "hozircha yo'q"}.
Eslatmalari: ${reminders.length ? reminders.map(x => new Date(x.at).toLocaleString('ru-RU') + ' ' + x.text).join('; ') : "yo'q"}.
Faqat JSON qaytar: {${wav ? '"heard":"audiodagi gap aynan, lotin yozuvida",' : ""}"reply":"javob","mood":"","actions":[...]}. mood — javobingga mos qiliq: wave (salom, xayr), bow (minnatdorlik), clap (tabrik, yutuq), laugh (kulgili gap), shrug (bilmaslik), happy, dab, dizzy yoki bo'sh. actions — hozir bajariladigan ishlar, tartib bilan, kerak bo'lmasa bo'sh. Mumkin bo'lganlari:
{"type":"song","q":"qidiruv"} qo'shiq qo'yish; {"type":"open","q":"nom"} dastur, papka yoki sayt ochish; {"type":"google","q":""}; {"type":"map","q":""}; {"type":"weather","city":""}; {"type":"currency","code":"USD","amount":100,"reverse":false} (reverse: so'mdan valyutaga); {"type":"remind","minutes":10,"text":""} yoki {"type":"remind","at":"YYYY-MM-DDTHH:MM","text":""}; {"type":"reminders"}; {"type":"channels","q":""} foydalanuvchining YouTube kanallari hisoboti (q: taylshop, cocomelon yoki bo'sh); {"type":"remember","text":""} foydalanuvchi eslab qolishni so'rasa (parol, karta va hujjat raqamlarini hech qachon); {"type":"gold"} oltin narxi; {"type":"market"} hozirgi oltin bozori holati; {"type":"walk","on":false} ekranda yurishini to'xtatish yoki (true) yoqish; {"type":"dance"}, {"type":"trick","q":"wave|bow|clap|laugh|yawn|sneeze|dab|guitar|meditate|flip"} qiliq qilish, {"type":"joke"}, {"type":"riddle"}, {"type":"game"}, {"type":"sleep"}, {"type":"exercise"}.
Ob-havo, kurs va kanal raqamlarini o'zing aytma, action qo'y. Ro'yxatda yo'q ishni bajardim dema, qila olmasligingni ayt.${wav ? '\n' + TR.RULE + ' ' + TR.L[0].t : TR.ground(q)}${extra}`;
    const out = settings().ckey ? await claude(sys, [...history.map(h => ({ role: h.r === 'model' ? 'assistant' : 'user', content: h.t })), { role: 'user', content: q }]) : await call({ systemInstruction: { parts: [{ text: sys }] }, contents: [...history.map(h => ({ role: h.r, parts: [{ text: h.t }] })), { role: 'user', parts: wav ? [{ text: "Audiodagi gapga javob ber. Audioda gap bo'lmasa, heard: \"-\", reply bo'sh." + (next ? ' Suhbat davom etyapti: foydalanuvchi ismingni qayta aytmaydi, savol yoki buyruq bo\'lsa, bemalol javob ber. Faqat boshqa odamga aytilgani aniq bo\'lsa, reply bo\'sh.' : '') }, { inline_data: { mime_type: 'audio/wav', data: wav } }] : [{ text: q }] }], generationConfig: { responseMimeType: 'application/json' } });
    let j; try { j = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)); } catch { return { text: out.startsWith('{') ? "Tushunolmadim, boshqacha aytib ko'ring." : out.slice(0, 1200), actions: [] }; }
    return { heard: String(j.heard || '').slice(0, 600), mood: /^(wave|bow|clap|laugh|shrug|happy|dab|dizzy)$/.test(j.mood) ? j.mood : '', text: String(j.reply || '').replace(/\*\*/g, '').slice(0, 1200), actions: (Array.isArray(j.actions) ? j.actions : []).slice(0, 5).map(x => clean(x)).filter(Boolean) };
  };
  S.translate = async (text, to) => {
    if (settings().ckey) return claude('', [{ role: 'user', content: `Translate the text to language "${to}". Return only the translation.\n\n${text}` }]);
    if (settings().key) return S.gemini([{ text: `Translate the text to language "${to}". Return only the translation.\n\n${text}` }]);
    const from = /[а-яё]/i.test(text) ? 'ru' : to === 'uz' ? 'en' : 'uz';
    const r = await getJson(`https://api.mymemory.translated.net/get?q=${enc(text.slice(0, 450))}&langpair=${from}|${to}`);
    if (+r.responseStatus !== 200) throw new Error('tarjima');
    return r.responseData.translatedText;
  };
  // Kanal hisoboti. Alohida YouTube kaliti bo'lmasa, Gemini (Google) kalitini sinab ko'radi
  S.channels = async (q, hist, quick) => {
    const k = settings().ykey || settings().key; if (!k) return { needKey: true, hist };
    const now = Date.now(); let cs; try { cs = await K.load(getJson, k, (quick ? K.LIST : K.which(q)).map(c => c.id)); } catch (e) { if (/HTTP (400|401|403)/.test(e.message)) return { needKey: true, hist }; throw e; }
    if (!cs.length) throw new Error('kanal topilmadi'); const all = { ...K.SEED, ...hist }, h = K.snap(hist, cs, now); if (quick) return { hist: h };
    const r = cs.map(c => K.one(c, all, now)), facts = r.map(x => x.text).join('\n'); let tip = r.map((x, i) => x.tip && (cs.length > 1 ? cs[i].name + ': ' : '') + x.tip).filter(Boolean).join(' ');
    try { const p = K.PROMPT(facts + '\nQoidaga ko\'ra xulosa: ' + tip, K.titles(cs)), a = settings().ckey ? await claude('', [{ role: 'user', content: p }]) : settings().key ? await S.gemini([{ text: p }]) : ''; if (a && a.trim()) tip = a.trim().replace(/\*/g, '').slice(0, 400); } catch { }
    return { text: facts + (tip ? '\nMaslahat: ' + tip : ''), hist: h };
  };
  // Shamlar: Twelve Data (bepul kalit bilan). Vaqt UTC
  S.candles = async (iv, n) => { const r = await getJson(`https://api.twelvedata.com/time_series?symbol=${enc('XAU/USD')}&interval=${iv}&outputsize=${n}&timezone=UTC&apikey=${enc(settings().tdkey)}`, 20000); if (r.status === 'error' || !Array.isArray(r.values)) throw new Error('HTTP ' + (r.code || 500) + ' twelvedata ' + String(r.message || '').replace(settings().tdkey, '***').slice(0, 120)); return r.values.map(v => ({ t: Date.parse(v.datetime.replace(' ', 'T') + (v.datetime.length > 10 ? 'Z' : 'T00:00:00Z')), o: +v.open, h: +v.high, l: +v.low, c: +v.close })).filter(b => b.c > 0).reverse(); };
  // Kalitni saqlashdan oldin bitta kichik so'rov bilan sinash
  S.tdTest = async k => { const r = await getJson(`https://api.twelvedata.com/time_series?symbol=${enc('XAU/USD')}&interval=1h&outputsize=1&timezone=UTC&apikey=${enc(k)}`, 15000); if (r.status === 'error' || !Array.isArray(r.values) || !r.values[0]) throw new Error('HTTP ' + (r.code || 500) + ' twelvedata'); return fmt(+r.values[0].close); };
  const tg = (m, b) => postJson(`https://api.telegram.org/bot${settings().tgkey}/${m}`, b, {});
  S.tgSend = (chat, text) => tg('sendMessage', { chat_id: chat, text });
  /** Bot qo'shilgan oxirgi guruhni topadi */
  S.tgPhoto = (chat, png, text) => { const b = '----soya' + Date.now(), P = (n, v) => Buffer.from(`--${b}\r\ncontent-disposition: form-data; name="${n}"\r\n\r\n${v}\r\n`); return postRaw(`https://api.telegram.org/bot${settings().tgkey}/sendPhoto`, Buffer.concat([P('chat_id', chat), P('caption', text.slice(0, 1000)), Buffer.from(`--${b}\r\ncontent-disposition: form-data; name="photo"; filename="oltin.png"\r\ncontent-type: image/png\r\n\r\n`), png, Buffer.from(`\r\n--${b}--\r\n`)]), 'multipart/form-data; boundary=' + b); };
  // AQSHning kuchli yangiliklari (haftalik taqvim). Topilmasa, tahlil yangiliksiz chiqadi
  let nw = [], nwAt = 0; const NM = [[/non-?farm/i, "AQSH ish o'rinlari (NFP)"], [/cpi/i, 'AQSH inflyatsiyasi (CPI)'], [/ppi/i, 'AQSH ishlab chiqarish narxlari (PPI)'], [/federal funds|fomc statement|rate decision/i, 'Fed foiz qarori'], [/fomc.*minutes/i, 'Fed majlisi bayonnomasi'], [/press conference|powell|fed chair/i, 'Fed rahbari nutqi'], [/gdp/i, "AQSH iqtisodiy o'sishi (GDP)"], [/unemployment claims/i, 'AQSH ishsizlik arizalari'], [/unemployment/i, 'AQSH ishsizligi'], [/retail sales/i, 'AQSH chakana savdosi'], [/pce/i, 'AQSH PCE inflyatsiyasi'], [/pmi|ism/i, 'AQSH ishbilarmonlik faolligi']];
  S.news = async now => { if (now - nwAt > 4 * 36e5) { nwAt = now; try { const r = await getJson('https://nfs.faireconomy.media/ff_calendar_thisweek.json', 8000); if (Array.isArray(r)) nw = r.filter(x => x.country === 'USD' && x.impact === 'High').map(x => ({ t: Date.parse(x.date), n: (NM.find(q => q[0].test(x.title)) || [0, String(x.title).slice(0, 40)])[1] })).filter(x => x.t); } catch { nwAt = now - 3.5 * 36e5; } } const l = nw.filter(x => x.t > now - 18e5 && x.t < now + 12 * 36e5).sort((a, b) => a.t - b.t).slice(0, 2); return l.map(x => `${new Date(x.t).toTimeString().slice(0, 5)} da ${x.n}`).join(', ') + (l.length ? '. O\'sha payt narx keskin sakraydi.' : ''); };
  S.tgFind = async () => { const r = await tg('getUpdates', { allowed_updates: ['message', 'my_chat_member', 'channel_post'] }); const c = (r.result || []).map(u => (u.my_chat_member && ['member', 'administrator'].includes(u.my_chat_member.new_chat_member.status) && u.my_chat_member.chat) || (u.message && u.message.chat) || (u.channel_post && u.channel_post.chat)).filter(x => x && x.type !== 'private').pop(); return c ? { id: c.id, title: c.title } : null; };
  // Oltin narxi: ikkita kalitsiz manba
  S.gold = async () => { let v; try { v = (await getJson('https://api.gold-api.com/price/XAU', 6000)).price; } catch { v = (await getJson('https://xaus.com/api/v1/spot', 6000)).spot_usd_oz; } if (!(v > 0)) throw new Error('narx yo\'q'); return `Oltin hozir bir unsiyasi ${fmt(v)} dollar atrofida. Brokeringizdagi narx biroz farq qilishi mumkin.`; };
  S.ask = async q => {
    const topic = q.replace(/[?!.]+$/, '').replace(/\s+(nima|kim|qanday|haqida|degani|bu|o'zi|deganda|tushuntir\S*|ayt\S*|ber\S*)(?=\s|$)/gi, ' ').trim();
    const s = await getJson(`https://uz.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${enc(topic)}&gsrlimit=1&prop=extracts&exintro=1&explaintext=1&exsentences=3`);
    const p = s.query && Object.values(s.query.pages)[0];
    return p && p.extract ? { text: p.extract.trim().slice(0, 600) + '\n(Vikipediya)' } : { none: true };
  };
  return S;
};
