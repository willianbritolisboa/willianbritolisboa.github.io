// ===== Tau · núcleo: desenho em pixel e personagens =====
let g = null;
const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const P = (x, y, c) => R(x, y, 1, 1, c);
function D(cx, cy, r, c) { cx = Math.round(cx); cy = Math.round(cy); for (let y = -r; y <= r; y++) { const h = Math.floor(Math.sqrt(r * r - y * y) + 0.35); R(cx - h, cy + y, 2 * h + 1, 1, c); } }
function EL(cx, cy, rx, ry, c, half) { cx = Math.round(cx); cy = Math.round(cy); for (let y = -ry; y <= ry; y++) { if (half === 'top' && y > 0) continue; if (half === 'bottom' && y < 0) continue; const h = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))) + 0.35); R(cx - h, cy + y, 2 * h + 1, 1, c); } }
function POLY(pts, c) {
  let minY = 1e9, maxY = -1e9; pts.forEach(p => { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const sy = y + 0.5, xs = [];
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= sy && b[1] > sy) || (b[1] <= sy && a[1] > sy)) xs.push(a[0] + (sy - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) { const x0 = Math.round(xs[i]), x1 = Math.round(xs[i + 1]); if (x1 > x0) R(x0, y, x1 - x0, 1, c); }
  }
}
function LINE(x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let i = 0; i <= n; i++) P(x0 + (x1 - x0) * i / (n || 1), y0 + (y1 - y0) * i / (n || 1), c); }
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hex2rgb(h) { h = h.replace('#', ''); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
function mix(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')'; }
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function withCtx(c, fn) { const prev = g; g = c.getContext('2d'); fn(); g = prev; }
function glow(x, y, r, col, a) { g.fillStyle = col; for (let i = 3; i >= 1; i--) { g.globalAlpha = a / i; D(x, y, Math.round(r * i / 3), col); } g.globalAlpha = 1; }

// ===== Personagens (originais, fofos) =====
const CH = {
  Tau(x, y, o) {
    const body = '#5b4bd6', dark = '#3c2fa8', bel = '#8f80ff', ink = '#1b1030';
    R(x - 4, y - 1, 3, 1, dark); R(x + 2, y - 1, 3, 1, dark);
    D(x, y - 7, 7, body); EL(x, y - 4, 4, 3, bel);
    P(x, y - 5, '#ffd34d'); P(x - 1, y - 4, '#ffd34d'); P(x + 1, y - 4, '#ffd34d'); P(x, y - 3, '#ffd34d'); P(x - 2, y - 5, '#ffe9a0'); P(x + 2, y - 5, '#ffe9a0'); P(x, y - 4, '#fff6d6');
    R(x - 9, y - 7, 2, 2, body); R(x + 8, y - 7, 2, 2, body);
    R(x, y - 16, 1, 3, '#2f9e57'); R(x - 3, y - 17, 3, 2, '#47c46e'); R(x + 1, y - 18, 3, 2, '#47c46e');
    const m = o.mood || 'happy';
    if (m === 'sleep') { R(x - 4, y - 10, 3, 1, ink); R(x + 2, y - 10, 3, 1, ink); }
    else { R(x - 4, y - 11, 3, 3, '#fff'); R(x + 2, y - 11, 3, 3, '#fff'); R(x - 3, y - 10, 2, 2, ink); R(x + 3, y - 10, 2, 2, ink); P(x - 3, y - 10, '#fff'); P(x + 3, y - 10, '#fff'); }
    if (m === 'angry') {
      P(x - 5, y - 13, ink); P(x - 4, y - 13, ink); P(x - 3, y - 12, ink); P(x + 5, y - 13, ink); P(x + 4, y - 13, ink); P(x + 3, y - 12, ink);
      R(x - 6, y - 8, 2, 2, '#ff6b8a'); R(x + 5, y - 8, 2, 2, '#ff6b8a'); R(x - 1, y - 7, 3, 1, ink); P(x - 2, y - 6, ink); P(x + 2, y - 6, ink);
      D(x - 8, y - 17, 1, '#ffffff'); D(x + 9, y - 19, 1, '#ffffff'); P(x + 8, y - 21, '#ffffff');
    } else {
      P(x - 6, y - 8, '#ff8fb1'); P(x + 6, y - 8, '#ff8fb1');
      P(x - 1, y - 7, ink); P(x, y - 6, ink); P(x + 1, y - 7, ink);
    }
    if (o.umbrella) { R(x + 3, y - 19, 1, 12, '#5a3a22'); EL(x + 3, y - 20, 10, 5, '#e0a526', 'top'); for (let i = -9; i <= 9; i += 6) R(x + 3 + i, y - 22, 2, 2, '#c4572e'); R(x - 7, y - 20, 21, 1, '#b8841a'); }
  },
  'Keraná'(x, y, o) {
    EL(x, y - 9, 7, 9, '#3a1d4f');
    EL(x, y - 3, 6, 3, '#e58fc2'); R(x - 5, y - 1, 11, 1, '#c96aa5'); P(x - 2, y - 3, '#fff'); P(x + 2, y - 3, '#fff'); P(x, y - 2, '#fff');
    D(x, y - 11, 5, '#c98b5e');
    R(x - 5, y - 16, 11, 3, '#3a1d4f'); P(x - 5, y - 13, '#3a1d4f'); P(x + 5, y - 13, '#3a1d4f');
    P(x - 3, y - 11, '#2a1530'); P(x - 2, y - 12, '#2a1530'); P(x - 1, y - 11, '#2a1530'); P(x + 1, y - 11, '#2a1530'); P(x + 2, y - 12, '#2a1530'); P(x + 3, y - 11, '#2a1530');
    P(x - 4, y - 9, '#ff8fb1'); P(x + 4, y - 9, '#ff8fb1'); P(x, y - 8, '#8a3a3a');
    R(x + 5, y - 17, 2, 1, '#ffd34d'); P(x + 7, y - 16, '#ffd34d'); P(x + 7, y - 15, '#ffd34d'); P(x + 6, y - 14, '#ffd34d');
    if (o.mood === 'sleep') { P(x + 9, y - 20, '#cfd8ff'); R(x + 10, y - 22, 2, 1, '#cfd8ff'); }
  },
  'Teju Jagua'(x, y, o) {
    R(x + 5, y - 3, 4, 2, '#2f9a6a'); R(x + 8, y - 5, 2, 2, '#2f9a6a');
    EL(x, y - 4, 6, 4, '#3fb27f'); EL(x, y - 3, 3, 2, '#9be3b8');
    D(x, y - 11, 5, '#4fc98f');
    for (let i = -3; i <= 3; i++) { P(x + i * 1.6, y - 16 - (Math.abs(i) < 2 ? 1 : 0), '#b8f07a'); }
    R(x - 3, y - 12, 2, 2, '#ff9a1f'); R(x + 2, y - 12, 2, 2, '#ff9a1f'); P(x - 3, y - 12, '#3a1a00'); P(x + 3, y - 12, '#3a1a00');
    P(x - 1, y - 9, '#1d5a3a'); P(x, y - 8, '#1d5a3a'); P(x + 1, y - 9, '#1d5a3a');
    D(x - 7, y - 5, 2, '#e8453c'); P(x - 7, y - 8, '#47c46e'); P(x - 6, y - 8, '#47c46e');
    R(x - 4, y - 1, 2, 1, '#2f9a6a'); R(x + 2, y - 1, 2, 1, '#2f9a6a');
  },
  "Mbói Tu'ĩ"(x, y, o) {
    EL(x, y - 2, 7, 2, '#1f8fa3'); EL(x - 1, y - 5, 5, 2, '#2aa3b8'); EL(x, y - 7, 3, 1, '#33bcd1');
    R(x + 1, y - 11, 3, 4, '#33bcd1');
    D(x + 2, y - 13, 3, '#e8453c'); R(x, y - 17, 2, 2, '#47c46e'); P(x + 2, y - 17, '#47c46e');
    P(x + 5, y - 13, '#ffd34d'); P(x + 5, y - 12, '#ffd34d'); P(x + 6, y - 12, '#e0a526');
    P(x + 2, y - 14, '#fff'); P(x + 3, y - 14, '#1b1030');
    P(x - 1, y - 3, '#9fe8ff'); P(x + 3, y - 2, '#9fe8ff');
    D(x - 8, y - 4, 1, '#5fc4ff'); P(x - 8, y - 6, '#5fc4ff');
  },
  'Moñái'(x, y, o) {
    EL(x, y - 2, 7, 2, '#6a42b8'); EL(x + 1, y - 5, 5, 2, '#8a5cd6'); R(x - 1, y - 11, 4, 5, '#9a6ce6');
    D(x, y - 12, 3, '#9a6ce6');
    LINE(x - 2, y - 15, x - 4, y - 20, '#ff6fb5'); LINE(x + 2, y - 15, x + 4, y - 20, '#ffd34d');
    P(x - 4, y - 21, '#ff2f8f'); P(x + 4, y - 21, '#ffb800'); P(x - 5, y - 21, '#7af0ff'); P(x + 5, y - 21, '#7af0ff');
    P(x - 1, y - 13, '#fff'); P(x + 1, y - 13, '#fff'); P(x - 1, y - 12, '#1b1030'); P(x + 1, y - 12, '#1b1030'); P(x, y - 10, '#3a1a5a');
    D(x + 8, y - 4, 1, '#ffe066'); P(x + 8, y - 4, '#fff');
  },
  'Jasy Jatere'(x, y, o) {
    R(x - 2, y - 3, 1, 3, '#c98b5e'); R(x + 1, y - 3, 1, 3, '#c98b5e');
    EL(x, y - 5, 4, 3, '#f4f1e8');
    D(x, y - 12, 5, '#f2c94c'); D(x, y - 11, 4, '#e8b48a'); R(x - 4, y - 16, 9, 2, '#f2c94c');
    P(x - 2, y - 11, '#1b1030'); P(x + 2, y - 11, '#1b1030'); P(x - 3, y - 9, '#ff9fb1'); P(x + 3, y - 9, '#ff9fb1'); P(x, y - 9, '#a0504a');
    R(x + 6, y - 15, 1, 15, '#d9a21f'); P(x + 6, y - 17, '#ffe066'); P(x + 5, y - 16, '#ffe066'); P(x + 7, y - 16, '#ffe066'); P(x + 6, y - 15, '#fff6c0');
  },
  'Kurupi'(x, y, o) {
    R(x - 3, y - 2, 2, 2, '#5a3a22'); R(x + 2, y - 2, 2, 2, '#5a3a22');
    EL(x, y - 5, 5, 4, '#8a5a3c'); R(x - 4, y - 7, 9, 2, '#47c46e');
    D(x, y - 10, 4, '#b07a52');
    EL(x, y - 13, 8, 5, '#d9483b', 'top'); R(x - 8, y - 13, 17, 1, '#b0352b');
    P(x - 4, y - 16, '#fff'); P(x + 2, y - 17, '#fff'); P(x + 5, y - 14, '#fff'); P(x - 1, y - 15, '#fff');
    P(x - 2, y - 10, '#1b1030'); P(x + 2, y - 10, '#1b1030'); P(x, y - 8, '#5a2a1a'); P(x - 3, y - 9, '#ff9fb1'); P(x + 3, y - 9, '#ff9fb1');
  },
  'Ao Ao'(x, y, o) {
    R(x - 3, y - 2, 1, 2, '#3b2b2b'); R(x + 3, y - 2, 1, 2, '#3b2b2b');
    [[-4, -6], [4, -6], [0, -9], [-3, -10], [3, -10], [0, -5]].forEach(p => D(x + p[0], y + p[1], 3, '#f4f1ea'));
    D(x, y - 8, 3, '#3b2b2b');
    P(x - 1, y - 9, '#fff'); P(x + 1, y - 9, '#fff'); P(x, y - 7, '#ff8fb1');
    P(x - 4, y - 12, '#c9a25a'); P(x - 5, y - 11, '#c9a25a'); P(x + 4, y - 12, '#c9a25a'); P(x + 5, y - 11, '#c9a25a');
    P(x - 7, y - 13, '#ff6fb5'); P(x + 7, y - 14, '#ffd34d');
  },
  'Luisõ'(x, y, o) {
    R(x + 5, y - 6, 3, 1, '#5d5f73'); P(x + 8, y - 7, '#5d5f73');
    EL(x, y - 4, 5, 4, '#5d5f73'); R(x - 3, y - 1, 2, 1, '#3d3f53'); R(x + 2, y - 1, 2, 1, '#3d3f53');
    D(x, y - 10, 5, '#6e7088');
    POLY([[x - 5, y - 12], [x - 3, y - 18], [x - 1, y - 13]], '#44465a'); POLY([[x + 1, y - 13], [x + 3, y - 18], [x + 5, y - 12]], '#44465a');
    EL(x, y - 8, 2, 2, '#a9abc0'); P(x, y - 9, '#1b1030');
    R(x - 3, y - 12, 2, 2, '#ffd34d'); R(x + 2, y - 12, 2, 2, '#ffd34d'); P(x - 3, y - 12, '#fff'); P(x + 2, y - 12, '#fff');
    R(x - 3, y - 6, 7, 1, '#e0a526'); P(x, y - 5, '#ffd34d');
  }
};
const FAMILY = ['Tau', 'Keraná', 'Teju Jagua', "Mbói Tu'ĩ", 'Moñái', 'Jasy Jatere', 'Kurupi', 'Ao Ao', 'Luisõ'];
function drawChar(name, x, y, o) { o = o || {}; CH[name](x, y, o); if (o.helmet) { g.globalAlpha = 0.18; D(x, y - 9, 10, '#bff3ff'); g.globalAlpha = 1; for (let a = 0; a < 360; a += 4) { const rr = a * Math.PI / 180; P(x + Math.cos(rr) * 10, y - 9 + Math.sin(rr) * 10, a > 200 && a < 300 ? '#ffffff' : '#9fe8ff'); } R(x - 6, y, 13, 1, '#9fb0c8'); } }
function avatar(name, locked, size, bg) {
  const c = makeCanvas(24, 24);
  withCtx(c, () => { if (bg) { D(12, 12, 11, bg); } drawChar(name, 12, 22, {}); if (locked) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(30,25,60,0.92)'; g.fillRect(0, 0, 24, 24); g.globalCompositeOperation = 'source-over'; } });
  c.style.width = size + 'px'; c.style.height = size + 'px'; c.style.imageRendering = 'pixelated'; return c;
}

function cloud(x, y, s, c) { D(x, y, 4 * s, c); D(x + 6 * s, y - 2 * s, 5 * s, c); D(x + 12 * s, y, 4 * s, c); R(x - 2 * s, y, 18 * s, 4 * s, c); }
function nanduti(size, color, op, petals) {
  petals = petals || 16; const c = size / 2; let s = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="opacity:${op}" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="${color}" stroke-width="${Math.max(1, size / 160)}">`;
  for (let i = 0; i < petals * 2; i++) { const a = i * Math.PI / petals; s += `<line x1="${c}" y1="${c}" x2="${c + Math.cos(a) * c * 0.94}" y2="${c + Math.sin(a) * c * 0.94}"/>`; }
  [0.12, 0.24, 0.5, 0.72, 0.9].forEach(k => s += `<circle cx="${c}" cy="${c}" r="${c * k}"/>`);
  for (let i = 0; i < petals; i++) { const a = i * 2 * Math.PI / petals, px = c + Math.cos(a) * c * 0.37, py = c + Math.sin(a) * c * 0.37; s += `<ellipse cx="${px}" cy="${py}" rx="${c * 0.12}" ry="${c * 0.05}" transform="rotate(${a * 180 / Math.PI} ${px} ${py})"/>`; }
  for (let i = 0; i < petals * 2; i++) { const a = (i + 0.5) * Math.PI / petals, px = c + Math.cos(a) * c * 0.81, py = c + Math.sin(a) * c * 0.81; s += `<circle cx="${px}" cy="${py}" r="${c * 0.06}"/>`; }
  s += `<circle cx="${c}" cy="${c}" r="${c * 0.05}" fill="${color}"/></g></svg>`; return s;
}
