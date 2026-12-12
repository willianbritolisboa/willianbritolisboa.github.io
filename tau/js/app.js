// ===== Tau · app do painel (iPad) =====
const $ = s => document.querySelector(s);
const VERSION = 'v1.1';
// ---------------------------------------------------------------- estado salvo
const DEF = { srv: '', key: '', name: 'Willian', lang: 'pt', voice: true, wake: false, idle: 60, city: 1, speakReminders: false,
  tasks: [{ t: 'Estudar espanhol 15 min', d: false }, { t: 'Beber água', d: false }], notes: '', cityStart: 0, lastEra: 0, bonus: 0, pomoDone: 0, pomoDay: '', fxHist: {}, alarm: { time: '06:30', on: false }, preview: 0 };
let ST = (() => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem('tau.v1') || '{}')); } catch (e) { return Object.assign({}, DEF); } })();
function save() { try { localStorage.setItem('tau.v1', JSON.stringify(ST)); } catch (e) { } }
(function pairFromUrl() { const q = new URLSearchParams(location.search); if (q.get('srv') !== null && q.get('key')) { ST.srv = q.get('srv').replace(/\/$/, ''); ST.key = q.get('key'); save(); if (navigator.standalone) history.replaceState(null, '', location.pathname); } })();
if (!ST.cityStart) { ST.cityStart = Date.now(); save(); }
const ES = () => ST.lang === 'es';
const T = (pt, es) => ES() ? es : pt;

// ---------------------------------------------------------------- escala do palco
function fit() { const W = innerWidth, H = innerHeight, s = Math.min(W / 1080, H / 810); const st = $('#stage'); st.style.transform = `translate(${(W - 1080 * s) / 2}px,${(H - 810 * s) / 2}px) scale(${s})`; $('#rotate').style.display = H > W * 1.05 ? 'flex' : 'none'; }
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 300)); fit();

// ---------------------------------------------------------------- dados fixos
const CITIES = [{ n: 'Foz', full: 'Foz do Iguaçu', lat: -25.5163, lon: -54.5854 }, { n: 'CDE', full: 'Ciudad del Este', lat: -25.5097, lon: -54.6111 }, { n: 'Asunción', full: 'Asunción', lat: -25.2637, lon: -57.5759 }, { n: 'Campinas', full: 'Campinas', lat: -22.9099, lon: -47.0626 }, { n: 'São Paulo', full: 'São Paulo', lat: -23.5505, lon: -46.6333 }];
const WMO = c => c === 0 ? ['☀️', 'Céu limpo', 'Despejado'] : c <= 2 ? ['🌤️', 'Poucas nuvens', 'Poco nublado'] : c === 3 ? ['☁️', 'Nublado', 'Nublado'] : c <= 48 ? ['🌫️', 'Neblina', 'Niebla'] : c <= 57 ? ['🌦️', 'Garoa', 'Llovizna'] : c <= 67 ? ['🌧️', 'Chuva', 'Lluvia'] : c <= 77 ? ['🌨️', 'Neve', 'Nieve'] : c <= 82 ? ['🌧️', 'Pancadas', 'Chaparrones'] : ['⛈️', 'Tempestade', 'Tormenta'];
const GUARANI = [["Mba'éichapa", 'como vai?', '¿cómo estás?'], ['Aguyje', 'obrigado', 'gracias'], ['Jajotopata', 'até a próxima', 'nos vemos'], ['Kuarahy', 'sol', 'sol'], ['Jasy', 'lua', 'luna'], ['Mbyja', 'estrela', 'estrella'], ['Ama', 'chuva', 'lluvia'], ['Yvytu', 'vento', 'viento'], ['Y', 'água', 'agua'], ["Ka'aguy", 'mata, floresta', 'monte, bosque'], ["Tembi'u", 'comida', 'comida'], ['Mitã', 'criança', 'niño'], ['Óga', 'casa', 'casa'], ['Porã', 'bonito, bom', 'lindo, bueno'], ['Pyhare', 'noite', 'noche'], ["Ko'ẽ", 'amanhecer', 'amanecer'], ['Ára', 'dia, tempo', 'día, tiempo'], ['Yvoty', 'flor', 'flor'], ['Guyra', 'pássaro', 'pájaro'], ['Jagua', 'cachorro', 'perro'], ['Mborayhu', 'amor', 'amor'], ["Vy'a", 'alegria', 'alegría'], ['Jaha', 'vamos', 'vamos'], ['Ñandutí', 'teia de aranha (a renda!)', 'telaraña (¡el encaje!)']];
const FACTS = ['As Cataratas do Iguaçu têm cerca de 275 quedas d’água.', 'A Garganta do Diabo é a maior queda das Cataratas do Iguaçu.', 'O guarani é língua oficial do Paraguai, junto com o espanhol.', 'A Ponte da Amizade liga Foz do Iguaçu a Ciudad del Este.', 'A usina de Itaipu é binacional: metade do Brasil, metade do Paraguai.', 'O tereré é Patrimônio Cultural Imaterial da Humanidade pela UNESCO desde 2020.', 'O ñandutí, a renda que inspira o visual do Tau, é tradicional de Itauguá.', 'A Tríplice Fronteira junta Brasil, Paraguai e Argentina, onde o rio Iguaçu encontra o Paraná.', 'O nome Iguaçu vem do guarani e quer dizer “água grande”.', 'A chipa é um pão de queijo e polvilho muito querido no Paraguai.'];
const FAMINFO = [['Tau', 'Anfitrião e assistente de voz.', '#5b4bd6'], ['Keraná', 'Guardiã do sono e do despertador.', '#c96aa5'], ['Teju Jagua', 'Cuida das frutas e lembra o lanche.', '#2f9a6a'], ["Mbói Tu'ĩ", 'Espírito das águas: lembra de beber água.', '#1f8fa3'], ['Moñái', 'Colecionador curioso: curiosidades.', '#6a42b8'], ['Jasy Jatere', 'Dono da sesta: pausas e descanso.', '#d9a21f'], ['Kurupi', 'Guardião da mata: clima e natureza.', '#b0352b'], ['Ao Ao', 'O festeiro: comemora suas conquistas.', '#8a7a6a'], ['Luisõ', 'Vigia da noite e do modo noturno.', '#44465a']];

// ---------------------------------------------------------------- utilidades
const pad = n => String(n).padStart(2, '0');
const fmtN = n => n.toLocaleString(ES() ? 'es-PY' : 'pt-BR');
function dateStr(d) { return d.toLocaleDateString(ES() ? 'es-PY' : 'pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); }
function hourF(d) { return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; }
let toastT = 0; function toast(m) { const t = $('#toast'); t.textContent = m; t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => t.style.opacity = 0, 3200); }
function charCanvas(cv, name, mood) { const c = cv.getContext('2d'); c.clearRect(0, 0, 24, 24); withCtx(cv, () => drawChar(name, 12, 22, { mood })); }
function famCount(e) { return Math.min(9, Math.max(1, e)); }

// ---------------------------------------------------------------- som
let AC = null; function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
function chime(kind) { const a = ac(); if (!a) return; const notes = kind === 'alarm' ? [880, 660, 880, 660, 880, 660] : kind === 'done' ? [523, 659, 784, 1047] : [660, 880]; notes.forEach((f, i) => { const o = a.createOscillator(), gn = a.createGain(); o.type = 'sine'; o.frequency.value = f; gn.gain.setValueAtTime(0.0001, a.currentTime + i * 0.18); gn.gain.exponentialRampToValueAtTime(0.25, a.currentTime + i * 0.18 + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + i * 0.18 + 0.35); o.connect(gn).connect(a.destination); o.start(a.currentTime + i * 0.18); o.stop(a.currentTime + i * 0.18 + 0.4); }); }

// ---------------------------------------------------------------- voz do Tau (fala)
let VOICES = []; function loadVoices() { VOICES = speechSynthesis.getVoices(); } if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function pickVoice(lang) { const pref = lang === 'es' ? ['es-AR', 'es-MX', 'es-US', 'es-ES', 'es'] : ['pt-BR', 'pt']; for (const p of pref) { const v = VOICES.find(v => v.lang.replace('_', '-').startsWith(p)); if (v) return v; } return null; }
let speaking = false;
function say(text, lang) { if (!ST.voice || !('speechSynthesis' in window) || !text) return Promise.resolve(); return new Promise(res => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, '')); const v = pickVoice(lang); if (v) u.voice = v; u.lang = lang === 'es' ? (v ? v.lang : 'es-ES') : 'pt-BR'; u.rate = 1.04; u.pitch = 1.3; speaking = true; u.onend = u.onerror = () => { speaking = false; res(); }; speechSynthesis.speak(u); setTimeout(() => { speaking = false; res(); }, 20000); } catch (e) { speaking = false; res(); } }); }

// ---------------------------------------------------------------- balão do Tau
let bubbleUntil = 0;
function bubble(who, text, mood, heard, ms) { $('#tWho').textContent = who; $('#tTxt').textContent = text; charCanvas($('#tauPic'), who, mood || 'happy'); const h = $('#tHeard'); if (heard) { h.textContent = '“' + heard + '”'; h.classList.remove('hidden'); } else h.classList.add('hidden'); bubbleUntil = Date.now() + (ms || 45000); }
function showFix(c) { const f = $('#fix'); if (!c) { f.classList.add('hidden'); return; } f.innerHTML = `<div class="ttl">${T('Professor de Portunhol', 'Profe de Portuñol')}</div><div class="l">❌ <s>${esc(c.wrong || '')}</s></div><div class="l">✅ <span class="ok">${esc(c.right || '')}</span></div><div class="tip">💡 ${esc(c.tip || '')}</div>`; f.classList.remove('hidden'); setTimeout(() => f.classList.add('hidden'), 30000); }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// ---------------------------------------------------------------- clima e câmbio
let WX = null, FX = null;
async function loadWx() {
  try {
    const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + CITIES.map(c => c.lat).join(',') + '&longitude=' + CITIES.map(c => c.lon).join(',') + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day&hourly=temperature_2m,weather_code&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=3';
    const r = await fetch(u); const j = await r.json(); WX = Array.isArray(j) ? j : [j]; City.weather.code = WX[1].current.weather_code; renderWx();
  } catch (e) { console.warn('clima', e); }
}
async function loadFx() {
  try { const r = await fetch('https://open.er-api.com/v6/latest/USD'); const j = await r.json(); if (j.result !== 'success') return; FX = { BRL: j.rates.BRL, PYG: j.rates.PYG, t: j.time_last_update_unix * 1000 }; const day = new Date().toISOString().slice(0, 10); ST.fxHist[day] = { BRL: FX.BRL, PYG: FX.PYG }; const ks = Object.keys(ST.fxHist).sort(); while (ks.length > 30) delete ST.fxHist[ks.shift()]; save(); renderFx(); } catch (e) { console.warn('câmbio', e); }
}

// ---------------------------------------------------------------- feriados
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g2 = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g2 + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(y, mo - 1, da); }
const HOLCACHE = {};
function holidays(y) {
  if (HOLCACHE[y]) return HOLCACHE[y]; const H = {}, add = (d, c, n) => { const k = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); (H[k] = H[k] || []).push([c, n]); }, D = (m, d) => new Date(y, m - 1, d), E = easter(y), rel = n => new Date(E.getFullYear(), E.getMonth(), E.getDate() + n);
  [[1, 1, 'Confraternização Universal'], [4, 21, 'Tiradentes'], [5, 1, 'Dia do Trabalho'], [9, 7, 'Independência'], [10, 12, 'N. Sra. Aparecida'], [11, 2, 'Finados'], [11, 15, 'Proclamação da República'], [11, 20, 'Consciência Negra'], [12, 25, 'Natal']].forEach(([m, d, n]) => add(D(m, d), 'BR', n));
  add(rel(-48), 'BR', 'Carnaval'); add(rel(-47), 'BR', 'Carnaval'); add(rel(-2), 'BR', 'Sexta-feira Santa'); add(rel(60), 'BR', 'Corpus Christi');
  [[1, 1, 'Año Nuevo'], [3, 1, 'Día de los Héroes'], [5, 1, 'Día del Trabajador'], [5, 14, 'Independencia'], [5, 15, 'Independencia / Día de la Madre'], [6, 12, 'Paz del Chaco'], [8, 15, 'Fundación de Asunción'], [9, 29, 'Victoria de Boquerón'], [12, 8, 'Virgen de Caacupé'], [12, 25, 'Navidad']].forEach(([m, d, n]) => add(D(m, d), 'PY', n));
  add(rel(-3), 'PY', 'Jueves Santo'); add(rel(-2), 'PY', 'Viernes Santo');
  return HOLCACHE[y] = H;
}

// ---------------------------------------------------------------- foco: pomodoro, timer, alarme
const FOCUS = { tab: 'pomo', pomo: { mode: 'focus', end: 0, left: 25 * 60, run: false }, timer: { end: 0, left: 5 * 60, run: false }, alarmFired: '' };
function fmtMS(s) { s = Math.max(0, Math.round(s)); return pad(Math.floor(s / 60)) + ':' + pad(s % 60); }
function pomoStart() { const p = FOCUS.pomo; p.run = true; p.end = Date.now() + p.left * 1000; renderFocus(); }
function pomoStop() { const p = FOCUS.pomo; if (p.run) p.left = Math.max(0, (p.end - Date.now()) / 1000); p.run = false; renderFocus(); }
function timerSet(min) { FOCUS.timer.left = min * 60; FOCUS.timer.run = true; FOCUS.timer.end = Date.now() + min * 60000; FOCUS.tab = 'timer'; renderFocus(); }
function tickFocus() {
  const now = Date.now(), p = FOCUS.pomo, tm = FOCUS.timer;
  if (p.run && now >= p.end) { p.run = false; chime('done'); if (p.mode === 'focus') { ST.pomoDone++; ST.bonus += 0.5; const day = new Date().toDateString(); if (ST.pomoDay !== day) { ST.pomoDay = day; } save(); say(T('Pomodoro concluído! Hora de uma pausa.', '¡Pomodoro terminado! Hora de un descanso.'), ST.lang); speakFam('Ao Ao', T('Uhuuul! Mais um pomodoro! A cidade ganhou moradores 🎉', '¡Bieeen! ¡Otro pomodoro! La ciudad ganó vecinos 🎉'), 'proud'); p.mode = 'break'; p.left = 5 * 60; } else { p.mode = 'focus'; p.left = 25 * 60; speakFam('Jasy Jatere', T('Pausa terminada! Bora focar de novo? 💪', '¡Se acabó la pausa! ¿Volvemos? 💪'), 'happy'); } }
  if (tm.run && now >= tm.end) { tm.run = false; chime('alarm'); say(T('O temporizador terminou!', '¡El temporizador terminó!'), ST.lang); bubble('Tau', T('⏰ O temporizador terminou!', '⏰ ¡El temporizador terminó!'), 'curious'); }
  const d = new Date(), hm = pad(d.getHours()) + ':' + pad(d.getMinutes()), key = d.toDateString() + hm;
  if (ST.alarm.on && hm === ST.alarm.time && FOCUS.alarmFired !== key) { FOCUS.alarmFired = key; chime('alarm'); setTimeout(() => chime('alarm'), 1500); const msg = T(`Bom dia, ${ST.name}! Já são ${hm}. ${wxLine()}`, `¡Buen día, ${ST.name}! Ya son las ${hm}. ${wxLine()}`); speakFam(famCount(curEra()) >= 2 ? 'Keraná' : 'Tau', msg, 'happy'); say(msg, ST.lang); goAmbient(); }
}

// ---------------------------------------------------------------- era / cidade
function curEF() { return ST.preview ? ST.preview + 0.5 : 1 + (Date.now() - ST.cityStart) / (2 * 86400000); }
function curEra() { return Math.floor(curEF()); }
let SNOW = null;
function updateEra(force) {
  const ef = curEF(), S = City.setEra(ef), e = S.e;
  if (!ST.preview && e > ST.lastEra) { if (ST.lastEra) eraUp(e); ST.lastEra = e; save(); }
  SNOW = S;
  $('#eBadge').textContent = 'ERA ' + e; $('#eBadge').className = 'badge' + (S.fut ? ' fut' : ''); $('#eName').textContent = S.name + (ST.preview ? ' (prévia)' : '');
  const pop = Math.round(popOf(ef) * (1 + ST.bonus / 100));
  $('#ePop').textContent = fmtN(pop) + ' ' + T('habitantes', 'habitantes') + (S.proc ? T(' · era criada automaticamente', ' · era creada sola') : '');
  const frac = ef - e, mins = Math.round((1 - frac) * 48 * 60), nm = eraName(e + 1);
  $('#eNext').textContent = T('Próxima: ', 'Próxima: ') + nm + ' · ' + (mins >= 60 ? Math.floor(mins / 60) + 'h ' : '') + (mins % 60) + 'min';
  $('#ePct').textContent = Math.round(frac * 100) + '%'; $('#eBar').style.width = (frac * 100).toFixed(1) + '%';
  const fam = $('#eFam'); if (fam.childElementCount !== 9 || force) { fam.innerHTML = ''; FAMILY.forEach(n => { const c = document.createElement('canvas'); c.width = 24; c.height = 24; fam.appendChild(c); }); }
  const n = famCount(e); [...fam.children].forEach((c, k) => { const ctx = c.getContext('2d'); ctx.clearRect(0, 0, 24, 24); withCtx(c, () => { drawChar(FAMILY[k], 12, 22, {}); if (k >= n) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(30,25,60,0.92)'; g.fillRect(0, 0, 24, 24); g.globalCompositeOperation = 'source-over'; } }); });
}
function eraUp(e) {
  const S = eraStyle(e + 0.01); goAmbient();
  const w = document.createElement('div'); w.id = 'wave'; $('#stage').appendChild(w); setTimeout(() => w.remove(), 2400);
  const b = document.createElement('div'); b.id = 'banner'; const nf = famCount(e), newMember = e <= 9 && e >= 2 ? FAMILY[nf - 1] : null;
  b.innerHTML = '✨ ' + T('Nova era: ', '¡Nueva era: ') + S.name + (ES() ? '!' : '!') + (newMember ? `<small>${newMember} ${T('chegou para morar na cidade 💜', 'llegó a vivir en la ciudad 💜')}</small>` : `<small>${T('A cidade evoluiu!', '¡La ciudad evolucionó!')}</small>`);
  $('#stage').appendChild(b); setTimeout(() => b.remove(), 9000); chime('done');
  const msg = newMember ? T(`UAU! Começou a era ${S.name}! E olha quem chegou: ${newMember}!`, `¡GUAU! ¡Empezó la era ${S.name}! ¡Y mirá quién llegó: ${newMember}!`) : T(`UAU! Começou a era ${S.name}!`, `¡GUAU! ¡Empezó la era ${S.name}!`);
  bubble(newMember || 'Tau', msg, 'proud'); say(msg, ST.lang);
}

// ---------------------------------------------------------------- falas espontâneas da família
let lastSpont = 0, spontIdx = 0;
function speakFam(who, text, mood) { bubble(who, text, mood); if (ST.speakReminders) say(text, ST.lang); }
function wxLine() { if (!WX) return ''; const c = WX[ST.city].current; return T(`Em ${CITIES[ST.city].full} faz ${Math.round(c.temperature_2m)}° e ${WMO(c.weather_code)[1].toLowerCase()}.`, `En ${CITIES[ST.city].full} hace ${Math.round(c.temperature_2m)}° y ${WMO(c.weather_code)[2].toLowerCase()}.`); }
function spontaneous() {
  if (Date.now() < bubbleUntil) return; const d = new Date(), h = d.getHours(), n = famCount(curEra()), has = k => n > k, pend = ST.tasks.filter(t => !t.d).length, opts = [];
  const gw = GUARANI[Math.floor(Date.now() / 864e5) % GUARANI.length];
  opts.push(['Tau', T(`Palavra guarani do dia: ${gw[0]}, que quer dizer “${gw[1]}”.`, `Palabra guaraní del día: ${gw[0]}, que significa “${gw[2]}”.`), 'happy']);
  if (h >= 5 && h < 11) opts.push(['Tau', T(`Bom dia, ${ST.name}! ${wxLine()}`, `¡Buen día, ${ST.name}! ${wxLine()}`), 'happy']);
  if (h >= 22 || h < 5) opts.push([has(1) ? 'Keraná' : 'Tau', T('Já está tarde… que tal descansar? A cidade cuida de si 💤', 'Ya es tarde… ¿y si descansás? La ciudad se cuida sola 💤'), 'sleep']);
  if (has(3) && h >= 8 && h <= 21) opts.push(["Mbói Tu'ĩ", T('Ei! Bebeu água nas últimas horas? 💧', '¡Ey! ¿Tomaste agua en las últimas horas? 💧'), 'happy']);
  if (has(2) && h >= 15 && h <= 17) opts.push(['Teju Jagua', T('Hora do lanche! Uma fruta cai bem 🍎', '¡Hora de la merienda! Una fruta viene bien 🍎'), 'happy']);
  if (has(5) && h >= 12 && h <= 14) opts.push(['Jasy Jatere', T('Depois do almoço, uma pausinha faz bem… a sesta é sagrada 😴', 'Después del almuerzo, una pausita… la siesta es sagrada 😴'), 'sleep']);
  if (has(4)) opts.push(['Moñái', T('Curiosidade: ', 'Curiosidad: ') + FACTS[Math.floor(Date.now() / 3.6e6) % FACTS.length], 'curious']);
  if (has(6) && WX) { const wc = WX[ST.city].current.weather_code; opts.push(['Kurupi', wc >= 51 ? T('Está chovendo lá fora. As plantas da mata agradecem 🌧️', 'Está lloviendo afuera. Las plantas del monte agradecen 🌧️') : T('Dia bom pra regar as plantas e respirar um ar puro 🌿', 'Buen día para regar las plantas y respirar aire puro 🌿'), 'happy']); }
  if (has(8) && (h >= 20 || h < 6)) opts.push(['Luisõ', T('Estou de vigia esta noite. Pode ficar tranquilo 🌙', 'Esta noche estoy de guardia. Quedate tranquilo 🌙'), 'happy']);
  if (pend) opts.push(['Tau', T(`Você tem ${pend} tarefa${pend > 1 ? 's' : ''} pendente${pend > 1 ? 's' : ''}. Quer que eu te lembre de alguma?`, `Tenés ${pend} tarea${pend > 1 ? 's' : ''} pendiente${pend > 1 ? 's' : ''}. ¿Te recuerdo alguna?`), 'curious']);
  if (SNOW) opts.push(['Tau', T(`Nossa cidade já tem ${fmtN(Math.round(popOf(curEF())))} moradores. Olha lá embaixo! 🏙️`, `Nuestra ciudad ya tiene ${fmtN(Math.round(popOf(curEF())))} vecinos. ¡Mirá abajo! 🏙️`), 'proud']);
  const o = opts[spontIdx++ % opts.length]; speakFam(o[0], o[1], o[2]);
}

// ---------------------------------------------------------------- cérebro (servidor no PC) + respostas locais
let BRAIN = { ok: false, claude: false };
async function health() { if (!ST.srv || !ST.key) { BRAIN.ok = false; renderBrain(); return; } try { const r = await fetch(ST.srv + '/health', { headers: { 'x-tau-key': ST.key } }); const j = await r.json(); BRAIN = { ok: !!j.ok, claude: j.claude, ollama: j.ollama }; } catch (e) { BRAIN = { ok: false }; } renderBrain(); }
function renderBrain() { const d = $('#brainDot'); if (!d) return; d.className = 'dot' + (BRAIN.ok ? (BRAIN.claude ? ' on' : ' mid') : ''); }
function ctx() { const d = new Date(), c = WX ? WX[ST.city].current : null; return { hora: pad(d.getHours()) + ':' + pad(d.getMinutes()), data: d.toDateString(), cidade: CITIES[ST.city].full, clima: c ? `${Math.round(c.temperature_2m)}° ${WMO(c.weather_code)[1]}` : null, dolar_real: FX ? FX.BRL.toFixed(2) : null, dolar_guarani: FX ? Math.round(FX.PYG) : null, era: SNOW ? SNOW.name : null, era_n: curEra(), tarefas_pendentes: ST.tasks.filter(t => !t.d).map(t => t.t).slice(0, 8), idioma_preferido: ST.lang }; }
function localBrain(text) {
  const t = text.toLowerCase(), es = /\b(qué|que hora|cuánto|clima|hola|tiempo|gracias|por favor|dólar|temporizador)\b/.test(t) && !/\b(você|voce|obrigad)\b/.test(t), L = es ? 'es' : ST.lang;
  const tt = (p, s) => L === 'es' ? s : p; let m;
  if (/hora/.test(t)) { const d = new Date(); return { reply: tt(`Agora são ${d.getHours()} e ${pad(d.getMinutes())}.`, `Son las ${d.getHours()} y ${pad(d.getMinutes())}.`), lang: L, mood: 'happy' }; }
  if (/clima|tempo|chuva|lluvia|temperatura/.test(t)) return { reply: wxLine() || tt('Ainda estou buscando o clima.', 'Todavía estoy buscando el clima.'), lang: L, mood: 'happy', action: { type: 'show', what: 'weather' } };
  if (/d[oó]lar|c[aâ]mbio|guaran[ií]|real/.test(t) && FX) return { reply: tt(`O dólar está ${FX.BRL.toFixed(2)} reais e ${fmtN(Math.round(FX.PYG))} guaranis.`, `El dólar está a ${FX.BRL.toFixed(2)} reales y ${fmtN(Math.round(FX.PYG))} guaraníes.`), lang: L, mood: 'happy', action: { type: 'show', what: 'fx' } };
  if ((m = t.match(/(\d+)\s*(min|minuto)/))) return { reply: tt(`Timer de ${m[1]} minutos ligado!`, `¡Temporizador de ${m[1]} minutos listo!`), lang: L, mood: 'happy', action: { type: 'timer', minutes: +m[1] } };
  if (/pomodoro/.test(t)) return { reply: tt('Pomodoro começando! Foco total.', '¡Arranca el pomodoro! A concentrarse.'), lang: L, mood: 'happy', action: { type: 'pomodoro', cmd: 'start' } };
  if ((m = text.match(/(?:tarefa|tarea|lembrar de|recordar)\s*:?\s*(.+)/i))) return { reply: tt('Anotei na sua lista!', '¡Lo anoté en tu lista!'), lang: L, mood: 'happy', action: { type: 'task_add', text: m[1] } };
  return { reply: tt('Meu cérebro do PC está desligado agora, então só entendo comandos simples: hora, clima, dólar, timer e tarefas.', 'Mi cerebro de la PC está apagado ahora, así que solo entiendo comandos simples: hora, clima, dólar, temporizador y tareas.'), lang: L, mood: 'sleepy' };
}
async function askText(text) {
  let d; if (BRAIN.ok) { try { const r = await fetch(ST.srv + '/ask', { method: 'POST', headers: { 'x-tau-key': ST.key, 'content-type': 'application/json' }, body: JSON.stringify({ text, ctx: ctx() }) }); d = await r.json(); } catch (e) { d = null; } }
  if (!d || !d.reply) d = localBrain(text); handleReply(d, text); return d;
}
function handleReply(d, heard) {
  if (!d || !d.reply) return; bubble('Tau', d.reply, d.mood === 'angry' ? 'angry' : d.mood === 'sleepy' ? 'sleep' : 'happy', heard, 60000);
  showFix(d.correction); chatPush('me', heard); chatPush('tau', d.reply, d.mood);
  if (d.action) doAction(d.action);
  return say(d.reply, d.lang || ST.lang);
}
function doAction(a) {
  try {
    if (a.type === 'timer' && a.minutes) timerSet(+a.minutes);
    else if (a.type === 'pomodoro') { FOCUS.tab = 'pomo'; a.cmd === 'stop' ? pomoStop() : pomoStart(); }
    else if (a.type === 'task_add' && a.text) { ST.tasks.unshift({ t: a.text, d: false }); save(); renderTasks(); toast('📝 ' + a.text); }
    else if (a.type === 'note_add' && a.text) { ST.notes = (ST.notes ? ST.notes + '\n' : '') + '• ' + a.text; save(); toast('🗒️ ' + T('Anotado', 'Anotado')); }
    else if (a.type === 'alarm' && a.time) { ST.alarm = { time: a.time, on: true }; save(); renderFocus(); toast('⏰ ' + a.time); }
    else if (a.type === 'show') { if (a.what === 'family') openFamily(); else if (a.what === 'city') goAmbient(); else openPanel(); }
  } catch (e) { }
}

// ---------------------------------------------------------------- microfone: aperte para falar e escuta “Oi Tau”
const MIC = { stream: null, rec: null, busy: false, an: null, buf: null, mode: 'idle', chunks: [], segStart: 0, lastVoice: 0, wakeLoop: 0 };
async function getStream() { if (MIC.stream && MIC.stream.active) return MIC.stream; MIC.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); const a = ac(); const src = a.createMediaStreamSource(MIC.stream); MIC.an = a.createAnalyser(); MIC.an.fftSize = 1024; MIC.buf = new Float32Array(MIC.an.fftSize); src.connect(MIC.an); return MIC.stream; }
function level() { if (!MIC.an) return 0; MIC.an.getFloatTimeDomainData(MIC.buf); let s = 0; for (let i = 0; i < MIC.buf.length; i++) s += MIC.buf[i] * MIC.buf[i]; return Math.sqrt(s / MIC.buf.length); }
function mime() { for (const m of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']) if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m; return ''; }
function startRec() { const m = mime(); MIC.chunks = []; MIC.rec = new MediaRecorder(MIC.stream, m ? { mimeType: m } : undefined); MIC.rec.ondataavailable = e => e.data.size && MIC.chunks.push(e.data); MIC.rec.start(); MIC.segStart = Date.now(); MIC.lastVoice = Date.now(); }
function stopRec() { return new Promise(res => { if (!MIC.rec || MIC.rec.state === 'inactive') return res(null); MIC.rec.onstop = () => res(new Blob(MIC.chunks, { type: MIC.rec.mimeType || 'audio/mp4' })); MIC.rec.stop(); }); }
async function sendAudio(blob, wake) {
  if (!BRAIN.ok) { toast(T('🧠 O cérebro do PC não está conectado', '🧠 El cerebro de la PC no está conectado')); return null; }
  const fd = new FormData(); fd.append('audio', blob, blob.type.includes('webm') ? 'a.webm' : 'a.m4a'); fd.append('wake', wake ? '1' : '0'); fd.append('ctx', JSON.stringify(ctx()));
  const r = await fetch(ST.srv + '/talk', { method: 'POST', headers: { 'x-tau-key': ST.key }, body: fd }); let d = null; try { d = await r.json(); } catch (e) { } if (!r.ok || !d) throw new Error('HTTP ' + r.status); if (d.error) console.warn('Tau:', d.error, d.detail); return d;
}
async function pushToTalk() {
  ac(); unlockTTS(); if (MIC.busy) return; if (MIC.mode === 'ptt') { MIC.mode = 'stopping'; return; }
  if (!BRAIN.ok) { const t = prompt(T('O cérebro do PC está desligado. Escreva para o Tau:', 'El cerebro de la PC está apagado. Escribile al Tau:')); if (t) askText(t); return; }
  try { await getStream(); } catch (e) { toast(T('Permita o microfone nas configurações do iPad', 'Permití el micrófono en los ajustes del iPad')); return; }
  MIC.mode = 'ptt'; $('#mic').className = 'round rec'; bubble('Tau', T('Tô ouvindo… pode falar!', 'Te escucho… ¡hablá!'), 'curious'); startRec();
  let spoke = false; const t0 = Date.now();
  await new Promise(res => { const iv = setInterval(() => { const lv = level(); if (lv > 0.025) { spoke = true; MIC.lastVoice = Date.now(); } const silent = Date.now() - MIC.lastVoice; if (MIC.mode === 'stopping' || (spoke && silent > 1300) || Date.now() - t0 > 15000 || (!spoke && Date.now() - t0 > 6000)) { clearInterval(iv); res(); } }, 80); });
  const blob = await stopRec(); MIC.mode = 'idle'; $('#mic').className = 'round busy'; MIC.busy = true;
  try { if (blob && spoke) { bubble('Tau', T('Hmm, deixa eu pensar…', 'Mmm, dejame pensar…'), 'curious'); const d = await sendAudio(blob, false); if (d && !d.ignored) await handleReply(d, d.heard); else bubble('Tau', T('Não ouvi nada… tenta de novo?', 'No escuché nada… ¿probás de nuevo?'), 'curious'); } else bubble('Tau', T('Não ouvi nada… tenta de novo?', 'No escuché nada… ¿probás de nuevo?'), 'curious'); }
  catch (e) { bubble('Tau', T('Ops, não consegui falar com o cérebro do PC.', 'Uy, no pude hablar con el cerebro de la PC.') + ' (' + (e && e.message ? e.message : 'rede') + ')', 'sleep'); }
  MIC.busy = false; $('#mic').className = 'round';
}
async function wakeStart() {
  try { await getStream(); } catch (e) { toast(T('Permita o microfone', 'Permití el micrófono')); ST.wake = false; save(); return; }
  $('#wakeDot').classList.remove('hidden'); let inSeg = false, voiceMs = 0;
  clearInterval(MIC.wakeLoop);
  MIC.wakeLoop = setInterval(async () => {
    if (!ST.wake) { clearInterval(MIC.wakeLoop); $('#wakeDot').classList.add('hidden'); return; }
    if (MIC.busy || MIC.mode !== 'idle' || speaking || !BRAIN.ok) return;
    const lv = level(), now = Date.now();
    if (!inSeg) { if (lv > 0.03) { voiceMs += 80; if (voiceMs > 160) { inSeg = true; startRec(); } } else voiceMs = 0; return; }
    if (lv > 0.022) MIC.lastVoice = now;
    if (now - MIC.lastVoice > 900 || now - MIC.segStart > 9000) {
      inSeg = false; voiceMs = 0; const dur = now - MIC.segStart; const blob = await stopRec(); if (dur < 600) return;
      MIC.busy = true; try { const d = await sendAudio(blob, true); if (d && !d.ignored) { if (d.wake && !d.heard.replace(/^(oi|ola|olá|hola|ei)?[\s,]*t[aá]u[\s,!.]*/i, '').trim()) { bubble('Tau', d.reply, 'curious'); await say(d.reply, d.lang); MIC.busy = false; pushToTalk(); return; } await handleReply(d, d.heard); } } catch (e) { } MIC.busy = false;
    }
  }, 80);
}
let ttsUnlocked = false; function unlockTTS() { if (ttsUnlocked || !('speechSynthesis' in window)) return; ttsUnlocked = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { } }

// ---------------------------------------------------------------- telas
function goAmbient() { $('#panel').classList.add('hidden'); $('#sheet').classList.add('hidden'); $('#amb').classList.remove('hidden'); }
function openPanel() { $('#amb').classList.add('hidden'); $('#panel').classList.remove('hidden'); renderAll(); }
function renderAll() { renderClock(); renderWx(); renderFx(); renderFocus(); renderTasks(); renderCal(); renderBrain(); $('#pLang').innerHTML = ES() ? 'PT | <b>ES</b>' : '<b>PT</b> | ES'; }
function renderClock() {
  const d = new Date(), h = d.getHours(), gw = GUARANI[Math.floor(Date.now() / 864e5) % GUARANI.length];
  $('#aTime').textContent = pad(h) + ':' + pad(d.getMinutes()); $('#aDate').textContent = dateStr(d);
  if ($('#panel').classList.contains('hidden')) return;
  $('#cGreet').textContent = (h < 12 ? T('Bom dia', 'Buen día') : h < 19 ? T('Boa tarde', 'Buenas tardes') : T('Boa noite', 'Buenas noches')) + ', ' + ST.name + '!';
  $('#cTime').textContent = pad(h) + ':' + pad(d.getMinutes()); $('#cDate').textContent = dateStr(d);
  $('#cWord').innerHTML = `<span>${T('Palavra guarani do dia', 'Palabra guaraní del día')}</span><b>${gw[0]}</b> &nbsp;= ${ES() ? gw[2] : gw[1]}`;
}
function renderWx() {
  if (!WX) return; const ci = ST.city, c = WX[ci].current, w = WMO(c.weather_code), day = WX[ci].daily;
  $('#aWx').textContent = `${c.is_day ? w[0] : (c.weather_code <= 1 ? '🌙' : w[0])} ${Math.round(c.temperature_2m)}° ${CITIES[ci].full}`;
  if ($('#panel').classList.contains('hidden')) return;
  const hrs = WX[ci].hourly, nowI = hrs.time.findIndex(t => new Date(t) > new Date()), H = [];
  for (let k = 0; k < 6; k++) { const i = nowI + k * 2; if (i < 0 || i >= hrs.time.length) continue; H.push(`<div>${new Date(hrs.time[i]).getHours()}h<i>${WMO(hrs.weather_code[i])[0]}</i>${Math.round(hrs.temperature_2m[i])}°</div>`); }
  const sun = t => t ? t.slice(11, 16) : '';
  $('#cWx').innerHTML = `<div class="ttl"><span>${T('Clima agora', 'Clima ahora')}</span><span>${T('máx', 'máx')} ${Math.round(day.temperature_2m_max[0])}° · ${T('mín', 'mín')} ${Math.round(day.temperature_2m_min[0])}°</span></div>
   <div class="wNow"><div class="ico">${w[0]}</div><div class="big">${Math.round(c.temperature_2m)}°</div><div class="meta"><b>${CITIES[ci].full}</b>${ES() ? w[2] : w[1]} · ${T('sensação', 'sensación')} ${Math.round(c.apparent_temperature)}°<br>💧 ${c.relative_humidity_2m}% · 🌅 ${sun(day.sunrise[0])} · 🌇 ${sun(day.sunset[0])}</div></div>
   <div class="hours">${H.join('')}</div><div class="cities">${CITIES.map((cc, k) => `<div data-ci="${k}" class="${k === ci ? 'sel' : ''}">${cc.n}<b>${Math.round(WX[k].current.temperature_2m)}°</b>${WMO(WX[k].current.weather_code)[0]}</div>`).join('')}</div>`;
  $('#cWx').querySelectorAll('[data-ci]').forEach(el => el.onclick = () => { ST.city = +el.dataset.ci; save(); City.weather.code = WX[ST.city].current.weather_code; renderWx(); });
}
function spark(vals, col) { if (vals.length < 2) return ''; const w = 80, h = 26, mx = Math.max(...vals), mn = Math.min(...vals); return `<svg width="${w}" height="${h}"><polyline fill="none" stroke="${col}" stroke-width="2.5" stroke-linecap="round" points="${vals.map((v, i) => `${(i * w / (vals.length - 1)).toFixed(1)},${(h - 3 - (v - mn) / (mx - mn || 1) * (h - 6)).toFixed(1)}`).join(' ')}"/></svg>`; }
let convMode = 'BRL-PYG', convAmt = 100;
function renderFx() {
  if ($('#panel').classList.contains('hidden') || !FX) { if (!FX && !$('#panel').classList.contains('hidden')) $('#cFx').innerHTML = `<div class="ttl"><span>${T('Câmbio', 'Cambio')}</span></div>⏳`; return; }
  const ks = Object.keys(ST.fxHist).sort(), hist = ks.map(k => ST.fxHist[k]), row = (pair, val, arr, dec) => { const ch = arr.length > 1 ? (arr[arr.length - 1] / arr[arr.length - 2] - 1) * 100 : 0; return `<div class="fxrow"><div><div class="pair">${pair}</div><div class="val">${val}</div></div><div style="text-align:right">${spark(arr, ch >= 0 ? '#6be38a' : '#ff8a7a')}<div class="chg ${ch >= 0 ? 'up' : 'dn'}">${arr.length > 1 ? (ch >= 0 ? '▲ ' : '▼ ') + Math.abs(ch).toFixed(2) + '%' : T('hoje', 'hoy')}</div></div></div>`; };
  const rates = { USD: 1, BRL: FX.BRL, PYG: FX.PYG }, [a, b] = convMode.split('-'), out = convAmt / rates[a] * rates[b], sym = { USD: 'US$', BRL: 'R$', PYG: '₲' };
  $('#cFx').innerHTML = `<div class="ttl"><span>${T('Câmbio', 'Cambio')}</span><a href="https://www.exchangerate-api.com" target="_blank" style="color:#fff;opacity:.6;font-size:10px">ExchangeRate-API</a></div>
   ${row('USD → BRL', FX.BRL.toFixed(2).replace('.', ','), hist.map(x => x.BRL))}${row('USD → PYG', fmtN(Math.round(FX.PYG)), hist.map(x => x.PYG))}${row('BRL → PYG', fmtN(Math.round(FX.PYG / FX.BRL)), hist.map(x => x.PYG / x.BRL))}
   <div class="conv"><select id="cvSel">${['BRL-PYG', 'PYG-BRL', 'USD-BRL', 'USD-PYG', 'BRL-USD', 'PYG-USD'].map(m => `<option ${m === convMode ? 'selected' : ''}>${m.replace('-', ' → ')}</option>`).join('')}</select><input id="cvIn" inputmode="decimal" value="${convAmt}"><b>${sym[b]} ${fmtN(Math.round(out * (b === 'PYG' ? 1 : 100)) / (b === 'PYG' ? 1 : 100))}</b></div>`;
  $('#cvSel').onchange = e => { convMode = e.target.value.replace(' → ', '-'); renderFx(); }; $('#cvIn').onchange = e => { convAmt = parseFloat(e.target.value.replace(/\./g, '').replace(',', '.')) || 0; renderFx(); };
}
function renderFocus() {
  if ($('#panel').classList.contains('hidden')) return; const el = $('#cFocus'), tab = FOCUS.tab, p = FOCUS.pomo, tm = FOCUS.timer;
  const tabs = `<div class="tabs"><button data-t="pomo" class="${tab === 'pomo' ? 'on' : ''}">🍅 Pomodoro</button><button data-t="timer" class="${tab === 'timer' ? 'on' : ''}">⏱️ Timer</button><button data-t="alarm" class="${tab === 'alarm' ? 'on' : ''}">⏰ ${T('Alarme', 'Alarma')}</button></div>`;
  let body = '';
  if (tab === 'pomo') { const left = p.run ? (p.end - Date.now()) / 1000 : p.left, tot = p.mode === 'focus' ? 1500 : 300, frac = 1 - left / tot; body = `<svg class="ring" width="190" height="190" viewBox="0 0 200 200"><circle cx="100" cy="100" r="84" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="15"/><circle cx="100" cy="100" r="84" fill="none" stroke="${p.mode === 'focus' ? '#ff8a4c' : '#4bd37a'}" stroke-width="15" stroke-linecap="round" stroke-dasharray="528" stroke-dashoffset="${(528 * (1 - frac)).toFixed(0)}" transform="rotate(-90 100 100)"/><text x="100" y="108" text-anchor="middle" font-family="Archivo Black" font-size="42" fill="#fff" id="fT">${fmtMS(left)}</text><text x="100" y="136" text-anchor="middle" font-family="DM Sans" font-weight="800" font-size="14" fill="#ffd34d">${p.mode === 'focus' ? T('FOCO', 'ENFOQUE') : T('PAUSA', 'PAUSA')}</text></svg><div style="display:flex;gap:8px;justify-content:center;margin-top:6px"><button class="btn warm" id="fGo">${p.run ? '⏸ ' + T('Pausar', 'Pausar') : '▶ ' + T('Iniciar', 'Iniciar')}</button><button class="btn alt" id="fRs">↺</button></div><div style="text-align:center;font-size:13px;opacity:.7;margin-top:8px">🍅 ${ST.pomoDone} ${T('concluídos · cada um traz moradores', 'hechos · cada uno trae vecinos')}</div>`; }
  if (tab === 'timer') { const left = tm.run ? (tm.end - Date.now()) / 1000 : tm.left; body = `<div style="text-align:center;font:72px 'Archivo Black';margin:22px 0 14px" id="fT">${fmtMS(left)}</div><div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap">${[1, 5, 10, 15, 30].map(m => `<button class="btn alt sm" data-m="${m}">+${m}m</button>`).join('')}</div><div style="display:flex;gap:8px;justify-content:center;margin-top:14px"><button class="btn warm" id="tGo">${tm.run ? '⏸' : '▶'}</button><button class="btn alt" id="tRs">↺</button></div>`; }
  if (tab === 'alarm') body = `<div style="text-align:center;margin-top:20px"><input type="time" id="alT" value="${ST.alarm.time}" style="font:56px 'Archivo Black';border:0;border-radius:16px;padding:6px 12px;width:260px;text-align:center"><div style="display:flex;justify-content:center;align-items:center;gap:12px;margin-top:18px;font-weight:800">${T('Despertador ligado', 'Alarma activada')}<div class="sw ${ST.alarm.on ? 'on' : ''}" id="alSw"></div></div><p style="font-size:14px;opacity:.75;margin-top:16px">${famCount(curEra()) >= 2 ? '🌙 Keraná' : '🌙 Tau'} ${T('te acorda com o clima do dia. Deixe o app aberto.', 'te despierta con el clima del día. Dejá la app abierta.')}</p></div>`;
  el.innerHTML = `<div class="ttl"><span>${T('Foco', 'Enfoque')}</span></div>` + tabs + body;
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { FOCUS.tab = b.dataset.t; renderFocus(); });
  if ($('#fGo')) { $('#fGo').onclick = () => p.run ? pomoStop() : pomoStart(); $('#fRs').onclick = () => { p.run = false; p.mode = 'focus'; p.left = 1500; renderFocus(); }; }
  if ($('#tGo')) { el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const add = +b.dataset.m * 60; if (tm.run) tm.end += add * 1000; else tm.left += add; renderFocus(); }); $('#tGo').onclick = () => { if (tm.run) { tm.left = (tm.end - Date.now()) / 1000; tm.run = false; } else if (tm.left > 0) { tm.run = true; tm.end = Date.now() + tm.left * 1000; } renderFocus(); }; $('#tRs').onclick = () => { tm.run = false; tm.left = 300; renderFocus(); }; }
  if ($('#alT')) { $('#alT').onchange = e => { ST.alarm.time = e.target.value; save(); }; $('#alSw').onclick = () => { ST.alarm.on = !ST.alarm.on; save(); renderFocus(); }; }
}
let taskTab = 'tasks';
function renderTasks() {
  if ($('#panel').classList.contains('hidden')) return; const el = $('#cTasks');
  const tabs = `<div class="tabs"><button data-k="tasks" class="${taskTab === 'tasks' ? 'on' : ''}">✅ ${T('Tarefas', 'Tareas')} (${ST.tasks.filter(t => !t.d).length})</button><button data-k="notes" class="${taskTab === 'notes' ? 'on' : ''}">🗒️ ${T('Notas', 'Notas')}</button></div>`;
  if (taskTab === 'tasks') el.innerHTML = `<div class="ttl"><span>${T('Sua lista', 'Tu lista')}</span></div>${tabs}<div class="addrow"><input id="tIn" placeholder="${T('Nova tarefa…', 'Nueva tarea…')}"><button class="btn" id="tAdd">+</button></div><div style="max-height:216px;overflow:auto;margin-top:6px">${ST.tasks.map((t, i) => `<div class="task ${t.d ? 'done' : ''}" data-i="${i}"><i></i><span>${esc(t.t)}</span><em data-x="${i}">×</em></div>`).join('') || `<p style="opacity:.6">${T('Nada pendente 🎉', 'Nada pendiente 🎉')}</p>`}</div>`;
  else el.innerHTML = `<div class="ttl"><span>${T('Notas rápidas', 'Notas rápidas')}</span></div>${tabs}<textarea id="nIn" placeholder="${T('Escreva aqui…', 'Escribí acá…')}">${esc(ST.notes)}</textarea>`;
  el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { taskTab = b.dataset.k; renderTasks(); });
  if ($('#tAdd')) { const add = () => { const v = $('#tIn').value.trim(); if (v) { ST.tasks.unshift({ t: v, d: false }); save(); renderTasks(); } }; $('#tAdd').onclick = add; $('#tIn').onkeydown = e => { if (e.key === 'Enter') add(); };
    el.querySelectorAll('.task').forEach(r => r.onclick = e => { const i = +r.dataset.i; if (e.target.dataset.x !== undefined) { ST.tasks.splice(i, 1); } else { ST.tasks[i].d = !ST.tasks[i].d; if (ST.tasks[i].d) { ST.bonus += 0.2; chime('ok'); speakFam(famCount(curEra()) >= 8 ? 'Ao Ao' : 'Tau', T('Tarefa feita! Mandou bem! 🎉', '¡Tarea hecha! ¡Bien ahí! 🎉'), 'proud'); } } save(); renderTasks(); }); }
  if ($('#nIn')) $('#nIn').oninput = e => { ST.notes = e.target.value; save(); };
}
let calOff = 0, calSel = null;
function renderCal() {
  if ($('#panel').classList.contains('hidden')) return; const now = new Date(), base = new Date(now.getFullYear(), now.getMonth() + calOff, 1), y = base.getFullYear(), m = base.getMonth(), H = holidays(y), first = base.getDay(), days = new Date(y, m + 1, 0).getDate();
  const mon = base.toLocaleDateString(ES() ? 'es-PY' : 'pt-BR', { month: 'long', year: 'numeric' });
  let cells = (ES() ? ['D', 'L', 'M', 'M', 'J', 'V', 'S'] : ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']).map(x => `<div class="h">${x}</div>`).join('');
  for (let k = 0; k < first; k++) cells += '<div class="o"></div>';
  const list = [];
  for (let d = 1; d <= days; d++) { const key = y + '-' + pad(m + 1) + '-' + pad(d), hs = H[key] || [], br = hs.some(h => h[0] === 'BR'), py = hs.some(h => h[0] === 'PY'), today = calOff === 0 && d === now.getDate(); cells += `<div class="${today ? 't' : ''} ${br ? 'br' : ''} ${py ? 'py' : ''}">${d}</div>`; hs.forEach(h => list.push(`${h[0] === 'BR' ? '🇧🇷' : '🇵🇾'} <b>${d}</b> · ${h[1]}`)); }
  $('#cCal').innerHTML = `<div class="ttl"><span>${mon}</span><span><button class="btn alt sm" id="cp">‹</button> <button class="btn alt sm" id="cn">›</button></span></div><div class="cal">${cells}</div><div class="hol">${list.join('<br>') || T('Sem feriados neste mês', 'Sin feriados este mes')}</div>`;
  $('#cp').onclick = () => { calOff--; renderCal(); }; $('#cn').onclick = () => { calOff++; renderCal(); };
}

// ---------------------------------------------------------------- folhas: família, conversa, configurações
function openSheet(html) { $('#sBody').innerHTML = html; $('#sheet').classList.remove('hidden'); }
$('#sClose').onclick = () => $('#sheet').classList.add('hidden');
function openFamily() {
  const n = famCount(curEra());
  openSheet(`<h2>${T('A família do Tau', 'La familia de Tau')}</h2><p style="opacity:.75;margin-top:-4px">${T('Personagens da mitologia guarani reinventados como fofos e bonzinhos. Cada era traz um novo morador.', 'Personajes de la mitología guaraní reinventados como tiernos y buenitos. Cada era trae un nuevo vecino.')}</p><div class="gal">${FAMINFO.map((f, k) => `<div class="gcard ${k >= n ? 'lock' : ''}"><canvas width="24" height="24" data-f="${k}" style="background:radial-gradient(circle,${f[2]},${f[2]}66)"></canvas><div><h3>${f[0]}</h3><p>${f[1]}</p><span class="tag">${k === 0 ? T('Desde o dia 1', 'Desde el día 1') : (k < n ? T('Mora na cidade ✓', 'Vive en la ciudad ✓') : T('Chega na Era ', 'Llega en la Era ') + (k + 1))}</span></div></div>`).join('')}</div>`);
  document.querySelectorAll('[data-f]').forEach(c => { const k = +c.dataset.f; withCtx(c, () => { drawChar(FAMILY[k], 12, 22, {}); if (k >= n) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(20,18,50,0.85)'; g.fillRect(0, 0, 24, 24); g.globalCompositeOperation = 'source-over'; } }); });
}
const CHAT = [];
function chatPush(who, text, mood) { if (!text) return; CHAT.push([who, text, mood]); while (CHAT.length > 40) CHAT.shift(); const box = $('#chatBox'); if (box) renderChat(); }
function renderChat() { const box = $('#chatBox'); if (!box) return; box.innerHTML = CHAT.map(([w, t, m]) => `<div class="msg ${w === 'me' ? 'me' : 'tau'} ${m === 'angry' ? 'angry' : ''}"><small>${w === 'me' ? T('Você', 'Vos') : 'Tau'}</small>${esc(t)}</div>`).join('') || `<p style="opacity:.6">${T('Fale ou escreva com o Tau. Em espanhol, ele responde em espanhol e te corrige com carinho!', 'Hablá o escribile al Tau. En español te responde en español y te corrige con cariño.')}</p>`; box.scrollTop = 1e6; }
function openChat() { openSheet(`<h2>💬 ${T('Conversa com o Tau', 'Charla con Tau')}</h2><div class="chat" id="chatBox"></div><div class="addrow"><input id="chIn" placeholder="${T('Escreva para o Tau…', 'Escribile al Tau…')}"><button class="btn" id="chGo">${T('Enviar', 'Enviar')}</button><button class="btn warm" id="chMic">🎙️</button></div>`); renderChat(); const go = () => { const v = $('#chIn').value.trim(); if (!v) return; $('#chIn').value = ''; unlockTTS(); askText(v); }; $('#chGo').onclick = go; $('#chIn').onkeydown = e => { if (e.key === 'Enter') go(); }; $('#chMic').onclick = () => { $('#sheet').classList.add('hidden'); goAmbient(); pushToTalk(); }; }
function openCfg() {
  const sw = (id, on) => `<div class="sw ${on ? 'on' : ''}" id="${id}"></div>`;
  openSheet(`<h2>⚙️ ${T('Configurações', 'Ajustes')}</h2>
  <div class="row"><div>🧠 ${T('Cérebro do Tau (PC)', 'Cerebro de Tau (PC)')}<small>${BRAIN.ok ? T('Conectado', 'Conectado') + (BRAIN.claude ? ' · Claude ✓' : '') + (BRAIN.ollama ? ' · Ollama ✓' : '') : T('Desconectado. Pareie pelo QR code no PC (http://127.0.0.1:8765/pair).', 'Desconectado. Emparejá con el QR en la PC.')}</small></div><button class="btn sm" id="cfTest">${T('Testar', 'Probar')}</button></div>
  <div class="row"><div>${T('Endereço do servidor', 'Dirección del servidor')}<small>${T('Preenchido pelo QR code', 'Se completa con el QR')}</small></div><input type="text" id="cfSrv" value="${esc(ST.srv)}" placeholder="https://seu-pc.ts.net"></div>
  <div class="row"><div>${T('Chave do servidor', 'Clave del servidor')}</div><input type="text" id="cfKey" value="${ST.key ? '••••••••' + ST.key.slice(-4) : ''}"></div>
  <div class="row"><div>🗣️ ${T('Tau fala em voz alta', 'Tau habla en voz alta')}</div>${sw('cfVoice', ST.voice)}</div>
  <div class="row"><div>👂 ${T('Escuta “Oi Tau” / “Hola Tau”', 'Escucha “Hola Tau”')}<small>${T('O microfone fica ligado; o áudio vai só para o seu PC.', 'El micrófono queda prendido; el audio va solo a tu PC.')}</small></div>${sw('cfWake', ST.wake)}</div>
  <div class="row"><div>🔔 ${T('Lembretes da família em voz alta', 'Recordatorios en voz alta')}</div>${sw('cfRem', ST.speakReminders)}</div>
  <div class="row"><div>🏙️ ${T('Voltar para a cidade depois de', 'Volver a la ciudad después de')}</div><select id="cfIdle">${[30, 60, 120, 300].map(s => `<option value="${s}" ${ST.idle === s ? 'selected' : ''}>${s < 60 ? s + 's' : s / 60 + ' min'}</option>`).join('')}</select></div>
  <div class="row"><div>🌤️ ${T('Cidade do clima', 'Ciudad del clima')}</div><select id="cfCity">${CITIES.map((c, k) => `<option value="${k}" ${ST.city === k ? 'selected' : ''}>${c.full}</option>`).join('')}</select></div>
  <div class="row"><div>🙂 ${T('Seu nome', 'Tu nombre')}</div><input type="text" id="cfName" value="${esc(ST.name)}" style="width:200px"></div>
  <div class="row"><div>🔭 ${T('Prévia das eras', 'Vista previa de las eras')}<small>${T('Só para olhar: não muda o tempo real da cidade.', 'Solo para mirar: no cambia el tiempo real.')}</small></div><div><select id="cfPrev"><option value="0">${T('Tempo real', 'Tiempo real')}</option>${Array.from({ length: 16 }, (_, k) => `<option value="${k + 1}" ${ST.preview === k + 1 ? 'selected' : ''}>Era ${k + 1} · ${eraName(k + 1)}</option>`).join('')}</select></div></div>
  <p style="opacity:.5;font-size:12px;margin-top:14px">Tau ${VERSION} · ${T('cidade iniciada em', 'ciudad iniciada el')} ${new Date(ST.cityStart).toLocaleDateString('pt-BR')} · ${T('clima: Open-Meteo · câmbio: ExchangeRate-API', 'clima: Open-Meteo · cambio: ExchangeRate-API')}</p>`);
  $('#cfTest').onclick = async () => { await health(); toast(BRAIN.ok ? '✅ ' + T('Cérebro conectado!', '¡Cerebro conectado!') : '❌ ' + T('Sem conexão com o PC', 'Sin conexión con la PC')); openCfg(); };
  $('#cfSrv').onchange = e => { ST.srv = e.target.value.trim().replace(/\/$/, ''); save(); health(); };
  $('#cfKey').onchange = e => { if (!e.target.value.startsWith('••')) { ST.key = e.target.value.trim(); save(); health(); } };
  $('#cfVoice').onclick = () => { ST.voice = !ST.voice; save(); openCfg(); };
  $('#cfWake').onclick = () => { ST.wake = !ST.wake; save(); if (ST.wake) wakeStart(); openCfg(); };
  $('#cfRem').onclick = () => { ST.speakReminders = !ST.speakReminders; save(); openCfg(); };
  $('#cfIdle').onchange = e => { ST.idle = +e.target.value; save(); };
  $('#cfCity').onchange = e => { ST.city = +e.target.value; save(); if (WX) City.weather.code = WX[ST.city].current.weather_code; renderWx(); };
  $('#cfName').onchange = e => { ST.name = e.target.value.trim() || 'Willian'; save(); };
  $('#cfPrev').onchange = e => { ST.preview = +e.target.value; save(); updateEra(true); };
}

// ---------------------------------------------------------------- eventos
let lastTouch = Date.now();
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { lastTouch = Date.now(); ac(); wakeLock(); }, { passive: true }));
$('#city').onclick = () => openPanel();
$('#talk').onclick = () => openChat();
$('#openPanel').onclick = () => openPanel();
$('#mic').onclick = () => pushToTalk();
$('#pClose').onclick = () => goAmbient(); $('#pFam').onclick = () => openFamily(); $('#pCfg').onclick = () => openCfg(); $('#pChat').onclick = () => openChat(); $('#pBrain').onclick = () => openCfg();
$('#pLang').onclick = () => { ST.lang = ES() ? 'pt' : 'es'; save(); renderAll(); updateEra(); };
$('#era').onclick = () => openFamily();
let WL = null; async function wakeLock() { try { if ('wakeLock' in navigator && (!WL || WL.released)) WL = await navigator.wakeLock.request('screen'); } catch (e) { } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { wakeLock(); loadWx(); health(); updateEra(); } });

// ---------------------------------------------------------------- laço principal
$('#logo').innerHTML = nanduti(40, '#ffd34d', 1, 12) + '<b>Tau</b><span>painel de mesa</span>';
City.init($('#city'));
updateEra(true);
charCanvas($('#tauPic'), 'Tau', 'happy');
bubble('Tau', ST.srv ? T(`Oi, ${ST.name}! Toque na cidade para abrir o painel, ou no microfone para falar comigo.`, `¡Hola, ${ST.name}! Tocá la ciudad para abrir el panel, o el micrófono para hablar conmigo.`) : T('Oi! Eu sou o Tau 💜 Para eu conversar de verdade, pareie com o PC pelo QR code (⚙️).', '¡Hola! Soy Tau 💜 Para charlar de verdad, emparejame con la PC por el QR (⚙️).'), 'happy', null, 20000);
loadWx(); loadFx(); health();
setInterval(loadWx, 15 * 60000); setInterval(loadFx, 3 * 3600000); setInterval(health, 60000); setInterval(() => updateEra(), 60000); setInterval(spontaneous, 50000);
setInterval(() => { renderClock(); tickFocus(); if (!$('#panel').classList.contains('hidden')) { const fT = $('#fT'); if (fT) { const p = FOCUS.pomo, tm = FOCUS.timer; if (FOCUS.tab === 'pomo' && p.run) renderFocus(); if (FOCUS.tab === 'timer' && tm.run) fT.textContent = fmtMS((tm.end - Date.now()) / 1000); } if (Date.now() - lastTouch > ST.idle * 1000 && $('#sheet').classList.contains('hidden')) goAmbient(); } }, 1000);
if (ST.wake) wakeStart();
const T0 = performance.now(); let lastF = 0;
function loop(ts) { requestAnimationFrame(loop); if (document.hidden || ts - lastF < 33) return; lastF = ts; const d = new Date(); City.frame((ts - T0) / 1000 + 1000, hourF(d)); }
requestAnimationFrame(loop);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
