// ===== Tau · cidade isométrica estilo SimCity que evolui por eras (tempo real) =====
const N = 40, EXT = 9, HW = 20, HH = 10, PH = 22, OX = (N + EXT) * HW + 40, OY = 300, MW = 2 * OX, MH = OY + (N + EXT) * 2 * HH + 40;
function PJ(i, j, z) { return [OX + (i - j) * HW, OY + (i + j) * HH - (z || 0)]; }
function Q(i0, j0, i1, j1, c, z) { POLY([PJ(i0, j0, z), PJ(i1, j0, z), PJ(i1, j1, z), PJ(i0, j1, z)], c); }
function sh(col, f) { const c = col[0] === '#' ? hex2rgb(col) : col.match(/\d+/g).map(Number); return 'rgb(' + c.slice(0, 3).map(v => Math.max(0, Math.min(255, Math.round(v * f)))).join(',') + ')'; }
function hueShift(hex, deg) {
  let [r, g2, b] = hex2rgb(hex).map(v => v / 255); const mx = Math.max(r, g2, b), mn = Math.min(r, g2, b); let h = 0, s = 0, l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g2 - b) / d + (g2 < b ? 6 : 0) : mx === g2 ? (b - r) / d + 2 : (r - g2) / d + 4; h /= 6; }
  h = (h + deg / 360) % 1; if (h < 0) h += 1; s = Math.min(1, s * 1.25 + 0.12);
  const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  return '#' + [f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------- mapa fixo
const WI = [2, 6, 10, 14, 18, 22], WJ = [3, 7, 11, 15, 19, 23, 27, 31, 35], EI = [32, 36], EJ = [19, 23, 27, 31, 35], AVE_I = [14, 22], AVE_J = [19], BR = [19, 31];
const FOUND = [13, 17];
const inPark = (i, j) => i >= 7 && i <= 13 && j >= 4 && j <= 10;
const inAir = (i, j) => i >= 29 && j <= 16 && j >= 2;
function ttype(i, j) {
  if (i < 0 || j < 0 || i >= N || j >= N) return 'out';
  if (j <= 1) return (i >= 24 && i <= 27) ? 'pwater' : 'plateau';
  if (i >= 24 && i <= 27) return BR.includes(j) ? 'bridge' : 'water';
  if ((i === 23 || i === 28) && BR.includes(j)) return 'road';
  if (i === 23) return 'prom';
  if (i === 28) return (j >= 22 && j <= 34) ? 'dock' : 'prom';
  if (i === 0) return 'forest';
  if (inPark(i, j)) return 'park';
  if (inAir(i, j)) return 'air';
  if (i < 23 && (WI.includes(i) || WJ.includes(j))) return 'road';
  if (i > 28 && (EI.includes(i) || EJ.includes(j))) return 'road';
  if (i >= 15 && i <= 17 && j >= 24 && j <= 26) return 'stadium';
  return 'lot';
}
const isRoadT = (i, j) => ['road', 'bridge'].includes(ttype(i, j));
function zone(i, j) { if (i > 28) return 'I'; const dc = Math.hypot(i - 13, j - 17); if (dc < 6.5) return 'C'; if ((i < 10 && j >= 22) || i < 5) return 'R'; if (dc < 10.5) return 'M'; return 'R'; }
const rankOf = (i, j, noise) => Math.min(1, Math.hypot(i + 0.5 - FOUND[0], (j + 0.5 - FOUND[1]) * 0.95) / 27 + noise);

const PLAN = (function () {
  const r = rng(2026), used = {}, LOTS = [], k = (i, j) => i + ',' + j, ROADRANK = {}, WILD = {};
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const t = ttype(i, j);
    if (t === 'road' || t === 'bridge') ROADRANK[k(i, j)] = rankOf(i, j, (r() - 0.5) * 0.04);
    if (t !== 'lot' || used[k(i, j)]) continue;
    const z = zone(i, j); let w = 1, d = 1;
    const can2 = ttype(i + 1, j) === 'lot' && ttype(i, j + 1) === 'lot' && ttype(i + 1, j + 1) === 'lot' && !used[k(i + 1, j)] && !used[k(i, j + 1)] && !used[k(i + 1, j + 1)] && zone(i + 1, j + 1) === z;
    if (can2 && ((z === 'C' && r() < 0.35) || (z === 'I' && r() < 0.6) || (z === 'M' && r() < 0.2))) { w = 2; d = 2; }
    for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) used[k(i + a, j + b)] = 1;
    const dc = Math.hypot(i + w / 2 - 13, j + d / 2 - 17);
    LOTS.push({ i, j, w, d, z, seed: Math.floor(r() * 1e9), q: r(), q2: r(), pool: r() < 0.28, rank: rankOf(i + w / 2 - 0.5, j + d / 2 - 0.5, (r() - 0.5) * 0.08), dc,
      hBase: 40 + r() * 170 * Math.max(0.2, 1 - dc / 8), h2f: 0.25 + r() * 0.2,
      col: ['#d9d2c5', '#c7cdd6', '#aebdcc', '#e6dfd2', '#b9967a', '#cfc6b6', '#d98c6a', '#e8c38a', '#9fb8a0', '#c46a52'][Math.floor(r() * 10)],
      glass: ['#5b7fb0', '#6f93b8', '#4f6f98', '#5f8fa8', '#7a9ab8'][Math.floor(r() * 5)],
      fut: ['#eef3f8', '#dfe9f3', '#d8f0e8', '#e6dcf5', '#f5e1d8', '#cfe8f5', '#bfe8dc', '#f2d6e8'][Math.floor(r() * 8)],
      wall: ['#efe6d6', '#e8dccb', '#f2efe8', '#d9cbb5', '#e6e0d0', '#f0dcc8'][Math.floor(r() * 6)],
      rc: ['#a8432a', '#7a5a4a', '#5a6a7a', '#8a4a3a', '#b9673a', '#6a6f78', '#9a5a3a'][Math.floor(r() * 7)],
      brick: ['#8a3b2c', '#9a4a34', '#7a3226', '#a0583c'][Math.floor(r() * 4)] });
  }
  LOTS.forEach(l => { const t = []; const rr = rng(l.seed + 3); for (let q = 0; q < 2 + l.w * 2; q++) t.push([l.i + 0.1 + rr() * (l.w - 0.2), l.j + 0.1 + rr() * (l.d - 0.2), 3 + Math.floor(rr() * 3), rr()]); WILD[k(l.i, l.j)] = t; });
  let best = null; LOTS.forEach(l => { if (l.w === 1 && l.z === 'C' && (!best || l.dc < best.dc)) best = l; }); best.landmark = true;
  LOTS.sort((a, b) => a.rank - b.rank);
  return { LOTS, ROADRANK, WILD };
})();

// ---------------------------------------------------------------- eras
const ERA_NAMES = ['Acampamento', 'Aldeia', 'Vila', 'Burgo', 'Cidade Colonial', 'Era do Vapor', 'Cidade Moderna', 'Metrópole Digital', 'Cidade do Futuro', 'Porto Orbital', 'Frota Estelar', 'Contato Galáctico'];
const POP = [38, 220, 1100, 3200, 6400, 52000, 280000, 1300000, 4800000, 18000000, 240000000, 2100000000];
function eraName(n) {
  if (n <= ERA_NAMES.length) return ERA_NAMES[n - 1];
  const r = rng(n * 7919);
  const nouns = [['Cristais', 'os', 'm'], ['Marés de Luz', 'as', 'f'], ['Nebulosa', 'a', 'f'], ['Sóis Gêmeos', 'os', 'm'], ['Jardins Flutuantes', 'os', 'm'], ['Auroras', 'as', 'f'], ['Cometas', 'os', 'm'], ['Torres de Vidro', 'as', 'f'], ['Ecos Estelares', 'os', 'm'], ['Luas de Jasy', 'as', 'f'], ['Rios de Plasma', 'os', 'm'], ['Constelações', 'as', 'f'], ['Portais', 'os', 'm'], ['Florestas de Neon', 'as', 'f']];
  const adjM = ['Cantantes', 'Eternos', 'Dourados', 'Sonhadores', 'Infinitos', 'Silenciosos', 'Dançantes', 'Ancestrais'], adjF = ['Cantantes', 'Eternas', 'Douradas', 'Sonhadoras', 'Infinitas', 'Silenciosas', 'Dançantes', 'Ancestrais'];
  const nn = nouns[Math.floor(r() * nouns.length)], plural = nn[1].length === 2;
  let adj = (nn[2] === 'm' ? adjM : adjF)[Math.floor(r() * 8)]; if (!plural) adj = adj.replace(/s$/, '').replace(/ntea$/, 'nte');
  return 'Era d' + nn[1] + ' ' + nn[0] + ' ' + adj;
}
function popOf(ef) { const n = Math.floor(ef), t = ef - n; const p = k => k <= POP.length ? POP[k - 1] : POP[POP.length - 1] * Math.pow(1.7, k - POP.length); return Math.round(p(n) * Math.pow(p(n + 1) / p(n), t)); }
function eraStyle(ef) {
  const e = Math.floor(ef), dev = Math.min(0.985, 0.05 + 0.085 * (ef - 1));
  return { e, ef, dev, name: eraName(e), road: e <= 2 ? 'dirt' : e <= 5 ? 'cobble' : e <= 8 ? 'asphalt' : 'fut', bridge: e >= 4 ? (e <= 5 ? 1 : 2) : 0,
    rail: e >= 6, port: e >= 6, cranes: e >= 7, stadium: e >= 7, airport: e >= 8, marina: e >= 7, parkLvl: e >= 7 ? 3 : e >= 5 ? 2 : e >= 3 ? 1 : 0, lamps: e >= 6,
    fut: e >= 9, hmul: e <= 6 ? 1 : e === 7 ? 0.55 : e === 8 ? 1 : e === 9 ? 1.3 : e === 10 ? 1.45 : 1.6, orbital: e >= 10, fleet: e >= 11, alien: e >= 12, proc: e >= 13, hue: e >= 13 ? (e * 47) % 360 : 0 };
}
function btype(l, S) {
  const e = S.e, q = l.q;
  if (e <= 2 && l.landmark) return 'camp';
  if (e <= 1) return l.z === 'I' ? 'field' : 'oca';
  if (e === 2) return l.z === 'I' ? 'field' : (q < 0.5 ? 'oca' : 'cabin');
  if (e === 3) return l.z === 'I' ? (q < 0.3 ? 'barn' : 'field') : l.landmark ? 'church' : 'cottage';
  if (e <= 5) return l.z === 'I' ? (q < 0.5 ? 'workshop' : 'field') : l.landmark ? 'church' : (l.z === 'R' ? 'cottage' : 'colonial');
  if (e === 6) return l.z === 'I' ? (q < 0.45 ? 'factory' : 'warehouse') : l.landmark ? 'clocktower' : (l.z === 'R' ? 'cottage' : 'brick');
  if (l.z === 'R') return 'house';
  if (l.z === 'M') return q < 0.12 ? 'parking' : q < 0.3 ? 'shop' : 'apt';
  if (l.z === 'C') { if (l.landmark || (q < 0.08 && l.w === 1)) return 'plaza'; if (S.proc && l.q2 < 0.35) return 'spire'; return l.w === 2 && l.q2 < 0.3 ? 'cyl' : (l.hBase > 90 && l.q2 < 0.55 ? 'setback' : 'tower'); }
  return q < 0.55 ? 'warehouse' : q < 0.66 ? 'factory' : q < 0.8 ? 'tanks' : 'containers';
}

// ---------------------------------------------------------------- primitivas
let LIGHT = null;
function lt(st, fn) { if (!LIGHT) return; const p = g; g = LIGHT[st]; fn(); g = p; }
function box3(i, j, w, d, z0, h, cl, cr, ct) {
  const T = PJ(i, j, z0), Rr = PJ(i + w, j, z0), Bp = PJ(i + w, j + d, z0), Lp = PJ(i, j + d, z0);
  POLY([Lp, Bp, [Bp[0], Bp[1] - h], [Lp[0], Lp[1] - h]], cl); POLY([Bp, Rr, [Rr[0], Rr[1] - h], [Bp[0], Bp[1] - h]], cr);
  POLY([[T[0], T[1] - h], [Rr[0], Rr[1] - h], [Bp[0], Bp[1] - h], [Lp[0], Lp[1] - h]], ct);
  return { T, Rr, Bp, Lp };
}
function pal(col) { return { cl: sh(col, 0.7), cr: sh(col, 0.88), ct: sh(col, 1.06), hi: sh(col, 1.15) }; }
function hipRoof(i, j, w, d, z, rise, rc) { const a = PJ(i, j + d, z), b = PJ(i + w, j + d, z), c = PJ(i + w, j, z), t = PJ(i, j, z); const lng = w >= d; const ap1 = lng ? PJ(i + Math.min(w, d) / 2, j + d / 2, z + rise) : PJ(i + w / 2, j + Math.min(w, d) / 2, z + rise), ap2 = lng ? PJ(i + w - Math.min(w, d) / 2, j + d / 2, z + rise) : PJ(i + w / 2, j + d - Math.min(w, d) / 2, z + rise); POLY([t, c, ap2, ap1], sh(rc, 1.1)); POLY([a, b, ap2, ap1], sh(rc, 0.8)); POLY([b, c, ap2], sh(rc, 1.0)); POLY([t, a, ap1], sh(rc, 0.9)); LINE(ap1[0], ap1[1], ap2[0], ap2[1], sh(rc, 1.25)); }
function wins(A, B, z0, h, r, lit, step, wcol) {
  const len = B[0] - A[0], sl = (B[1] - A[1]) / len, dz = step || 4;
  for (let kx = 2; kx < Math.abs(len) - 1; kx += 3) for (let z = 5; z < h - 3; z += dz) {
    const x = A[0] + kx * Math.sign(len), y = Math.round(A[1] + kx * Math.sign(len) * sl) - z - z0, v = r();
    R(x, y - 1, 1, 2, wcol || 'rgba(30,30,45,0.45)');
    if (v < lit) { const st = v < lit * 0.4 ? 0 : v < lit * 0.75 ? 1 : 2, c = ['#ffd98a', '#fff1c4', '#ffe0a0', '#bfe6ff'][(kx + z) & 3]; lt(st, () => R(x, y - 1, 1, 1, c)); }
  }
}
function bands(A, B, z0, h) { for (let z = 12; z < h - 4; z += 14) { const zz = z + z0; LINE(A[0], A[1] - zz, B[0], B[1] - zz, '#7fe3ee'); lt(0, () => LINE(A[0], A[1] - zz, B[0], B[1] - zz, '#7ff8ff')); } }
function tree(x, y, s, c) { R(x, y - 4, 1, 4, '#5a3a22'); D(x, y - 6 - s, s + 1, sh(c, 0.8)); D(x - 1, y - 7 - s, s, c); D(x - 1, y - 8 - s, Math.max(1, s - 2), sh(c, 1.2)); }
function palm(x, y) { R(x, y - 10, 1, 10, '#7a5a3a'); [[-5, 1], [-3, -1], [3, -1], [5, 1], [0, -2]].forEach(([dx, dy]) => LINE(x, y - 10, x + dx, y - 9 + dy, '#3f9a4e')); P(x, y - 11, '#5fc46a'); }
const GRASS = ['#7f9f55', '#7a9a50'], FOREST = ['#5f8a45', '#5a8542'];

// ---------------------------------------------------------------- prédios
function drawLot(l, S, ctype, cprog) {
  const r = rng(l.seed), { i, j, w, d } = l, H = S.hmul;
  const C = c => S.proc ? hueShift(c, S.hue) : c;
  const gcol = { R: GRASS[0], M: '#b8b0a2', C: '#c9c2b4', I: '#a7a296' }[l.z];
  const T = ctype || btype(l, S);
  const early = S.e <= 5;
  if (T === 'construction') {
    Q(i, j, i + w, j + d, '#a8865a'); const f = PJ(i, j + d), b2 = PJ(i + w, j + d), c2 = PJ(i + w, j); LINE(f[0], f[1] - 2, b2[0], b2[1] - 2, '#e0a526'); LINE(b2[0], b2[1] - 2, c2[0], c2[1] - 2, '#e0a526');
    const h = Math.max(3, (l.hBase * H * (S.e >= 7 && l.z === 'C' ? 1 : 0.3)) * cprog); const P0 = pal('#b8b8b0'); const fb = box3(i + 0.15, j + 0.15, w - 0.3, d - 0.3, 0, h, P0.cl, P0.cr, '#9a9a92');
    for (let z = 6; z < h; z += 6) { LINE(fb.Lp[0], fb.Lp[1] - z, fb.Bp[0], fb.Bp[1] - z, '#e0a526'); LINE(fb.Bp[0], fb.Bp[1] - z, fb.Rr[0], fb.Rr[1] - z, '#e0a526'); }
    return { crane: [i + 0.1, j + d - 0.1, h] };
  }
  if (T === 'oca' || T === 'cabin') {
    Q(i, j, i + w, j + d, early ? '#8aa75e' : GRASS[1]);
    const c = PJ(i + 0.5, j + 0.5);
    if (T === 'oca') { for (let y = -11; y <= 0; y++) { const hw = Math.floor(10 * Math.sqrt(1 - (y * y) / 121)); R(c[0] - hw, c[1] + y, hw * 2 + 1, 1, (y + 11) % 3 === 0 ? '#a7803f' : '#c9a25a'); } R(c[0] - 2, c[1] - 5, 4, 5, '#3a2410'); }
    else { const P0 = pal('#8a6a48'); box3(i + 0.25, j + 0.25, 0.5, 0.5, 0, 7, P0.cl, P0.cr, P0.ct); hipRoof(i + 0.2, j + 0.2, 0.6, 0.6, 7, 6, '#b8a070'); }
    if (l.q2 < 0.4) { const p = PJ(i + 0.8, j + 0.8); lt(0, () => glow(p[0], p[1] - 2, 6, '#ffb347', 0.5)); R(p[0] - 2, p[1] - 1, 4, 1, '#5a3a22'); P(p[0], p[1] - 2, '#ff7a1a'); }
    const rr = rng(l.seed + 9); tree(...PJ(i + 0.15, j + 0.8), 3, '#4f8a3f');
    return {};
  }
  if (T === 'camp') { Q(i, j, i + w, j + d, '#b39a74'); const c = PJ(i + 0.5, j + 0.5); for (let a = 0; a < 6.28; a += 0.7) R(c[0] + Math.cos(a) * 7, c[1] + Math.sin(a) * 3.5 - 1, 2, 2, '#8a8a80'); R(c[0] - 4, c[1] - 1, 8, 2, '#5a3a22'); D(c[0], c[1] - 3, 3, '#ff7a1a'); D(c[0], c[1] - 4, 2, '#ffc93c'); lt(0, () => glow(c[0], c[1] - 3, 14, '#ffb347', 0.5)); [[-9, 3], [8, 2], [-2, 7], [5, -4]].forEach(([dx, dy], k) => { R(c[0] + dx, c[1] + dy - 3, 1, 2, ['#c4572e', '#e0a526', '#8a5a3c', '#2f9e57'][k]); P(c[0] + dx, c[1] + dy - 4, '#c98b5e'); }); return { smoke: [c[0], c[1] - 6] }; }
  if (T === 'field') { Q(i, j, i + w, j + d, '#a89048'); for (let a = 0.1; a < w; a += 0.15) { const p1 = PJ(i + a, j + 0.05), p2 = PJ(i + a, j + d - 0.05); LINE(p1[0], p1[1], p2[0], p2[1], l.q2 < 0.5 ? '#7a9a3a' : '#c9b060'); } return {}; }
  if (T === 'barn' || T === 'workshop') { Q(i, j, i + w, j + d, T === 'barn' ? '#8aa75e' : '#a7a296'); const P0 = pal(T === 'barn' ? '#a0442a' : '#8a6a48'); box3(i + 0.15, j + 0.15, w - 0.3, d - 0.3, 0, 10, P0.cl, P0.cr, P0.ct); hipRoof(i + 0.1, j + 0.1, w - 0.2, d - 0.2, 10, 7, T === 'barn' ? '#6a4a3a' : '#7a6a5a'); return {}; }
  if (T === 'cottage') {
    Q(i, j, i + w, j + d, GRASS[0]); const P0 = pal(l.wall); const f = box3(i + 0.2, j + 0.15, 0.5, 0.55, 0, 8, P0.cl, P0.cr, P0.ct); hipRoof(i + 0.16, j + 0.11, 0.58, 0.63, 8, 7, l.rc);
    const dw = PJ(i + 0.45, j + 0.7); R(dw[0] - 1, dw[1] - 5, 2, 4, '#6b4a32'); R(dw[0] + 4, dw[1] - 7, 2, 2, '#3a4a5a'); lt(1, () => { if (r() < 0.7) R(dw[0] + 4, dw[1] - 7, 2, 2, '#ffd98a'); });
    tree(...PJ(i + 0.85, j + 0.2), 2, l.q2 < 0.25 ? '#d6609a' : '#5a9a45'); return {};
  }
  if (T === 'colonial' || T === 'church' || T === 'clocktower') {
    Q(i, j, i + w, j + d, '#c9bfa8');
    if (T === 'church') { const P0 = pal('#f2ede2'); box3(i + 0.15, j + 0.2, 0.6, 0.65, 0, 16, P0.cl, P0.cr, P0.ct); hipRoof(i + 0.12, j + 0.17, 0.66, 0.71, 16, 8, '#b9502f'); const tw = box3(i + 0.62, j + 0.15, 0.25, 0.25, 0, 34, P0.cl, P0.cr, P0.ct); const tp = PJ(i + 0.745, j + 0.275, 34); EL(tp[0], tp[1], 5, 3, '#c45c38', 'top'); R(tp[0] - 1, tp[1] - 10, 1, 5, '#8a6a4a'); const bl = PJ(i + 0.87, j + 0.27, 26); R(bl[0] - 1, bl[1], 3, 4, '#3a2a1a'); P(bl[0], bl[1] + 2, '#e0a526'); const dr = PJ(i + 0.45, j + 0.85); R(dr[0] - 2, dr[1] - 8, 4, 8, '#6b3d22'); lt(0, () => glow(dr[0], dr[1] - 10, 6, '#ffd98a', 0.4)); return {}; }
    if (T === 'clocktower') { const P0 = pal('#9a8a7a'); box3(i + 0.3, j + 0.3, 0.4, 0.4, 0, 56, P0.cl, P0.cr, P0.ct); const tp = PJ(i + 0.5, j + 0.5, 56); POLY([[tp[0] - 8, tp[1]], [tp[0], tp[1] - 12], [tp[0] + 8, tp[1]]], '#5a4a4a'); const ck = PJ(i + 0.7, j + 0.5, 46); D(ck[0], ck[1], 3, '#f4efe2'); P(ck[0], ck[1] - 1, '#3a2a2a'); lt(0, () => { glow(ck[0], ck[1], 6, '#fff3c0', 0.4); D(ck[0], ck[1], 3, '#fff3d6'); }); return {}; }
    const h = 14 + l.q2 * 8, P0 = pal(l.wall), f = box3(i + 0.1, j + 0.1, w - 0.2, d - 0.2, 0, h, P0.cl, P0.cr, P0.ct);
    hipRoof(i + 0.06, j + 0.06, w - 0.12, d - 0.12, h, 8, l.rc);
    for (let a = 0.18; a < w - 0.15; a += 0.2) { const p = PJ(i + a, j + d - 0.1); R(p[0] - 1, p[1] - 6, 3, 6, 'rgba(60,40,30,0.55)'); }
    wins(f.Lp, f.Bp, 7, h - 7, r, 0.5, 6, '#3a5a6a'); wins(f.Bp, f.Rr, 7, h - 7, r, 0.5, 6, '#3a5a6a'); return {};
  }
  if (T === 'brick') { Q(i, j, i + w, j + d, '#a7a296'); const h = 22 + l.q2 * 22, P0 = pal(l.brick), f = box3(i + 0.1, j + 0.1, w - 0.2, d - 0.2, 0, h, P0.cl, P0.cr, '#5a4a48'); for (let z = 3; z < h; z += 3) { LINE(f.Lp[0], f.Lp[1] - z, f.Bp[0], f.Bp[1] - z, sh(l.brick, 0.62)); } wins(f.Lp, f.Bp, 0, h, r, 0.6, 5, '#2a2020'); wins(f.Bp, f.Rr, 0, h, r, 0.6, 5, '#2a2020'); const c = PJ(i + 0.3, j + 0.3, h); R(c[0], c[1] - 8, 3, 8, '#5a3a32'); return {}; }
  // ---- moderno em diante
  Q(i, j, i + w, j + d, S.fut ? '#b4c4d2' : gcol);
  if (T === 'house') {
    if (l.pool) { Q(i + 0.52, j + 0.66, i + 0.92, j + 0.94, '#f0f0ea'); Q(i + 0.56, j + 0.7, i + 0.88, j + 0.9, S.fut ? '#7ff0ff' : '#4ec0e6'); }
    Q(i + 0.62, j + 0.1, i + 0.95, j + 0.32, '#b8b2a6');
    const wall = S.fut ? '#f4f6fa' : C(l.wall), P0 = pal(wall); box3(i + 0.18, j + 0.12, 0.48, 0.5, 0, 8, P0.cl, P0.cr, P0.ct);
    if (S.fut) { const c = PJ(i + 0.42, j + 0.37, 8); EL(c[0], c[1], 9, 5, '#cfeefa', 'top'); lt(1, () => R(c[0] - 3, c[1] + 2, 6, 1, '#7ff8ff')); }
    else hipRoof(i + 0.15, j + 0.09, 0.54, 0.56, 8, 7, C(l.rc));
    const dw = PJ(i + 0.42, j + 0.62); R(dw[0] - 1, dw[1] - 5, 2, 4, '#6b4a32'); R(dw[0] - 6, dw[1] - 6, 2, 2, '#3a4a5a'); R(dw[0] + 4, dw[1] - 7, 2, 2, '#3a4a5a');
    lt(1, () => { if (r() < 0.6) R(dw[0] - 6, dw[1] - 6, 2, 2, '#ffd98a'); if (r() < 0.5) R(dw[0] + 4, dw[1] - 7, 2, 2, '#ffe0a0'); });
    if (l.q2 < 0.55) { const cp = PJ(i + 0.78, j + 0.2); R(cp[0] - 3, cp[1] - 3, 6, 3, ['#d9483b', '#2f6fd6', '#f2f2f2', '#3a3a44', '#e0a526'][Math.floor(l.q2 * 10) % 5]); }
    tree(...PJ(i + 0.2, j + 0.82), 3, l.q2 < 0.2 ? '#d6609a' : '#4f8a3f'); return {};
  }
  if (T === 'parking') { Q(i + 0.05, j + 0.05, i + 0.95, j + 0.95, '#6a6a6e'); for (let a = 0.12; a < 0.9; a += 0.13) { [[0.1, 0.45, 0.28], [0.55, 0.9, 0.72]].forEach(([u, v, m]) => { const p1 = PJ(i + a, j + u), p2 = PJ(i + a, j + v); LINE(p1[0], p1[1], p2[0], p2[1], '#d8d8d0'); if (r() < 0.65) { const c = PJ(i + a + 0.06, j + m); R(c[0] - 2, c[1] - 2, 4, 3, ['#d9483b', '#f2f2f2', '#2f6fd6', '#e0a526', '#3a3a44', '#9aa0a8'][Math.floor(r() * 6)]); } }); } return {}; }
  if (T === 'plaza') { Q(i + 0.05, j + 0.05, i + 0.95, j + 0.95, S.fut ? '#e6edf5' : '#d8cfbd'); const c = PJ(i + 0.5, j + 0.5); EL(c[0], c[1], 8, 4, '#bdb3a0'); EL(c[0], c[1] - 1, 6, 3, '#5ab0e0'); R(c[0], c[1] - 7, 1, 6, '#dff3ff'); lt(0, () => glow(c[0], c[1] - 2, 7, '#7fd0ff', 0.35)); [[0.15, 0.15], [0.85, 0.85], [0.15, 0.85]].forEach(([a, b]) => tree(...PJ(i + a, j + b), 2, '#d6609a')); return { fountain: [c[0], c[1] - 7] }; }
  if (T === 'shop') {
    const h = 14 + l.q2 * 6, col = S.fut ? l.fut : C(l.col), P0 = pal(col), f = box3(i + 0.08, j + 0.08, w - 0.16, d - 0.16, 0, h, P0.cl, P0.cr, P0.ct), aw = ['#d9483b', '#2f7fd6', '#e0a526', '#2f9e57', '#8a5cd6'][Math.floor(l.q2 * 5)];
    POLY([f.Lp, f.Bp, [f.Bp[0], f.Bp[1] - 6], [f.Lp[0], f.Lp[1] - 6]], 'rgba(40,50,70,0.5)'); LINE(f.Lp[0], f.Lp[1] - 7, f.Bp[0], f.Bp[1] - 7, aw); LINE(f.Lp[0], f.Lp[1] - 8, f.Bp[0], f.Bp[1] - 8, aw);
    wins(f.Lp, f.Bp, 10, h - 10, r, 0.5); wins(f.Bp, f.Rr, 10, h - 10, r, 0.5);
    const s = PJ(i + 0.5, j + 0.5, h); R(s[0] - 5, s[1] - 6, 10, 4, aw); R(s[0] - 4, s[1] - 5, 8, 2, '#ffffff');
    lt(0, () => { glow(s[0], s[1] - 4, 6, aw, 0.4); R(s[0] - 4, s[1] - 5, 8, 2, '#ffffff'); POLY([f.Lp, f.Bp, [f.Bp[0], f.Bp[1] - 6], [f.Lp[0], f.Lp[1] - 6]], 'rgba(255,220,150,0.7)'); }); return {};
  }
  if (T === 'apt') {
    const h = (26 + l.q2 * 40) * Math.max(1, H * 0.9), col = S.fut ? l.fut : C(l.col), P0 = pal(col), f = box3(i + 0.1, j + 0.1, w - 0.2, d - 0.2, 0, h, P0.cl, P0.cr, P0.ct);
    wins(f.Lp, f.Bp, 0, h, r, 0.45); wins(f.Bp, f.Rr, 0, h, r, 0.45);
    if (S.fut) { bands(f.Lp, f.Bp, 0, h); bands(f.Bp, f.Rr, 0, h); } else for (let z = 8; z < h - 2; z += 6) { LINE(f.Lp[0], f.Lp[1] - z, f.Bp[0], f.Bp[1] - z, P0.hi); LINE(f.Bp[0], f.Bp[1] - z, f.Rr[0], f.Rr[1] - z, P0.hi); }
    if (l.q < 0.5) box3(i + 0.4, j + 0.4, 0.18, 0.18, h, 4, '#7a8088', '#8a9098', '#9aa0a8'); else if (l.q > 0.8) Q(i + 0.15, j + 0.15, i + w - 0.15, j + d - 0.15, '#6aa84f', h); return {};
  }
  if (T === 'spire') {
    const h = l.hBase * H, cA = hueShift('#5fe0ff', S.hue), cB = hueShift('#2aa8d8', S.hue), c = PJ(i + w / 2, j + d / 2), wd = w * 14;
    POLY([[c[0] - wd, c[1]], [c[0] - wd * 0.6, c[1] - h * 0.7], [c[0], c[1] - h], [c[0] + wd * 0.6, c[1] - h * 0.7], [c[0] + wd, c[1]], [c[0], c[1] + wd * 0.5]], cB);
    POLY([[c[0] - wd * 0.6, c[1] - h * 0.7], [c[0], c[1] - h], [c[0], c[1] + wd * 0.5], [c[0] - wd, c[1]]], cA);
    lt(0, () => { glow(c[0], c[1] - h, 7, cA, 0.6); P(c[0], c[1] - h, '#ffffff'); for (let k = 0; k < 5; k++) P(c[0] - 4 + r() * 8, c[1] - 10 - r() * h * 0.7, '#ffffff'); }); return {};
  }
  if (T === 'tower' || T === 'setback' || T === 'cyl') {
    const isGlass = l.hBase > 80 && l.q2 < 0.6, col = S.fut ? (isGlass ? '#a9d2ee' : l.fut) : C(isGlass ? l.glass : l.col), P0 = pal(col), h = l.hBase * H;
    if (T === 'cyl') {
      const c = PJ(i + w / 2, j + d / 2), rx = Math.round(w * HW * 0.8), ry = Math.round(rx / 2);
      for (let x = -rx; x <= rx; x++) { const yo = Math.round(ry * Math.sqrt(1 - (x * x) / (rx * rx))); R(c[0] + x, c[1] + yo - h, 1, h, sh(col, 0.62 + 0.4 * (x + rx) / (2 * rx))); for (let z = 6; z < h - 3; z += 4) { if ((x + rx) % 3) continue; R(c[0] + x, c[1] + yo - z - 1, 1, 2, 'rgba(20,40,70,0.35)'); const v = r(); if (v < 0.4) { const xx = c[0] + x, yy = c[1] + yo - z - 1, st = v < 0.15 ? 0 : v < 0.3 ? 1 : 2; lt(st, () => R(xx, yy, 1, 1, '#ffe0a0')); } } if (S.fut) for (let z = 12; z < h - 4; z += 14) { const xx = c[0] + x, yy = c[1] + yo - z; P(xx, yy, '#7fe3ee'); lt(0, () => P(xx, yy, '#7ff8ff')); } }
      EL(c[0], c[1] - h, rx, ry, P0.ct); EL(c[0], c[1] - h, rx - 4, ry - 2, sh(col, 0.95)); if (S.fut) EL(c[0], c[1] - h - 2, rx - 4, ry - 1, '#cfeefa', 'top'); return { top: [c[0], c[1] - h] };
    }
    const f = box3(i + 0.1, j + 0.1, w - 0.2, d - 0.2, 0, h, P0.cl, P0.cr, P0.ct);
    wins(f.Lp, f.Bp, 0, h, r, 0.4, isGlass ? 3 : 4, isGlass ? 'rgba(20,40,70,0.35)' : null); wins(f.Bp, f.Rr, 0, h, r, 0.4, isGlass ? 3 : 4, isGlass ? 'rgba(20,40,70,0.35)' : null);
    if (S.fut) { bands(f.Lp, f.Bp, 0, h); bands(f.Bp, f.Rr, 0, h); }
    R(f.Bp[0], f.Bp[1] - h, 1, h, P0.hi);
    let top = h;
    if (T === 'setback') { const s = 0.24 * Math.min(w, d), h2 = h * l.h2f, f2 = box3(i + 0.1 + s, j + 0.1 + s, w - 0.2 - 2 * s, d - 0.2 - 2 * s, h, h2, P0.cl, P0.cr, P0.ct); wins(f2.Lp, f2.Bp, h, h2, r, 0.4); wins(f2.Bp, f2.Rr, h, h2, r, 0.4); top += h2; }
    const c = PJ(i + w / 2, j + d / 2, top);
    if (w === 2 && l.q < 0.35 && T !== 'setback') { EL(c[0], c[1], 9, 5, '#5a5f66'); EL(c[0], c[1], 7, 3, '#6a6f76'); R(c[0] - 2, c[1] - 1, 1, 3, '#e8e8e0'); R(c[0] + 2, c[1] - 1, 1, 3, '#e8e8e0'); R(c[0] - 1, c[1], 3, 1, '#e8e8e0'); }
    else if (l.q < 0.6) box3(i + w / 2 - 0.12, j + d / 2 - 0.12, 0.24, 0.24, top, 5, '#7a8088', '#8a9098', '#a0a6ae'); else if (l.q > 0.85) Q(i + 0.2, j + 0.2, i + w - 0.2, j + d - 0.2, '#6aa84f', top);
    if (top > 120) { R(c[0], c[1] - 18, 1, 18, S.fut ? '#dfe9f3' : '#6a6f78'); lt(0, () => { glow(c[0], c[1] - 18, 3, S.fut ? '#7ff8ff' : '#ff4b4b', 0.6); P(c[0], c[1] - 18, '#ffffff'); }); }
    return { top: [c[0], c[1] - top] };
  }
  const col = S.fut ? '#e6edf3' : C(l.col), P0 = pal(col);
  if (T === 'warehouse') { box3(i + 0.08, j + 0.08, w - 0.16, d - 0.16, 0, 16, P0.cl, P0.cr, S.fut ? '#dfe9f3' : '#9aa0a8'); for (let a = 0.2; a < w - 0.1; a += 0.25) { const p1 = PJ(i + a, j + 0.1, 16), p2 = PJ(i + a, j + d - 0.1, 16); LINE(p1[0], p1[1], p2[0], p2[1], '#c8ccd0'); LINE(p1[0] + 1, p1[1] + 1, p2[0] + 1, p2[1] + 1, '#7a8088'); } for (let a = 0.2; a < w; a += 0.35) { const p = PJ(i + 0.08 + a, j + d - 0.08); R(p[0] - 2, p[1] - 7, 4, 6, '#6a6a70'); } lt(0, () => { const p = PJ(i + w / 2, j + d - 0.08); glow(p[0], p[1] - 9, 5, '#ffd98a', 0.5); }); return {}; }
  if (T === 'factory') { const f = box3(i + 0.08, j + 0.08, w - 0.16, d - 0.16, 0, 18, P0.cl, P0.cr, P0.ct); wins(f.Lp, f.Bp, 0, 18, r, 0.5); const c = PJ(i + 0.3, j + 0.3, 18); for (let x = -3; x <= 3; x++) R(c[0] + x, c[1] - 34, 1, 34, sh(S.e === 6 ? '#8a3b2c' : '#8a7a6a', 0.75 + 0.06 * x)); R(c[0] - 3, c[1] - 30, 7, 2, '#c4572e'); EL(c[0], c[1] - 34, 3, 1, '#3a2a2a'); return { smoke: [c[0], c[1] - 36] }; }
  if (T === 'tanks') { [[0.3, 0.3], [0.7, 0.65], [0.3, 0.75], [0.72, 0.25]].slice(0, w === 2 ? 4 : 2).forEach(([a, c2]) => { const c = PJ(i + a * w, j + c2 * d), rx = 8 * (w === 2 ? 1.4 : 1), h = 16; for (let x = -rx; x <= rx; x++) { const yo = Math.round(rx / 2 * Math.sqrt(1 - (x * x) / (rx * rx))); R(c[0] + x, c[1] + yo - h, 1, h, sh('#e8e8e4', 0.7 + 0.3 * (x + rx) / (2 * rx))); } EL(c[0], c[1] - h, rx, rx / 2, '#f4f4f0'); EL(c[0], c[1] - h, rx - 2, rx / 2 - 1, '#dcdcd6'); }); return {}; }
  if (T === 'containers') { const cc = ['#d9483b', '#2f6fd6', '#e0a526', '#2f9e57', '#8a5cd6', '#e86a2a', '#3a8aa0']; for (let a = 0.1; a < w - 0.2; a += 0.3) for (let c2 = 0.1; c2 < d - 0.2; c2 += 0.18) { const n = 1 + Math.floor(r() * 3); for (let s = 0; s < n; s++) { const col2 = cc[Math.floor(r() * cc.length)]; box3(i + a, j + c2, 0.26, 0.14, s * 4, 4, sh(col2, 0.75), sh(col2, 0.9), sh(col2, 1.05)); } } return {}; }
  return {};
}

// ---------------------------------------------------------------- chão e estruturas
function groundPass(S, vis) {
  const dirt = S.road === 'dirt', cob = S.road === 'cobble', fut = S.road === 'fut';
  for (let i = 0; i < N + EXT; i++) for (let j = 0; j < N + EXT; j++) { if (i < N && j < N) continue; const riv = i >= 24 && i <= 27 && j >= N; Q(i, j, i + 1, j + 1, riv ? ((i + j) & 1 ? '#3d6f94' : '#3a6a8f') : ((i + j) & 1 ? '#557f3f' : '#517a3c'), j < 2 ? PH : 0); }
  for (let j = 0; j < 2; j++) { const A = PJ(N + EXT, j + 1), B = PJ(N + EXT, j); }
  for (let s = 0; s < 2 * N; s++) for (let i = 0; i < N; i++) {
    const j = s - i; if (j < 0 || j >= N) continue;
    const t = ttype(i, j), raised = (t === 'plateau' || t === 'pwater') ? PH : 0, alt = (i + j) & 1;
    let c = GRASS[alt];
    if (t === 'water' || t === 'bridge') c = alt ? '#3d6f94' : '#3a6a8f';
    else if (t === 'pwater') c = '#4a86b0';
    else if (t === 'plateau' || t === 'forest') c = FOREST[alt];
    else if (t === 'prom') c = S.e >= 6 ? '#cbbfa6' : '#b9a878';
    else if (t === 'dock') c = S.port ? (S.e >= 7 ? '#9a948a' : '#9a7a52') : '#b9a878';
    else if (t === 'air') c = S.airport ? (alt ? '#8fae66' : '#8aa962') : GRASS[alt];
    else if (t === 'park') c = alt ? '#78a84f' : '#74a34c';
    else if (t === 'road' && vis.road[i + ',' + j]) c = dirt ? GRASS[alt] : cob ? '#a8a296' : '#a8a8a0';
    Q(i, j, i + 1, j + 1, c, raised);
    if (t === 'road' && vis.road[i + ',' + j]) {
      const ri = (i < 23 ? WI : EI).includes(i), rj = (i < 23 ? WJ : EJ).includes(j) || ((i === 23 || i === 28) && BR.includes(j));
      if (dirt) { if (ri) Q(i + 0.38, j, i + 0.62, j + 1, '#b39a74'); if (rj) Q(i, j + 0.38, i + 1, j + 0.62, '#b39a74'); continue; }
      const sw = 0.14; let i0 = i, i1 = i + 1, j0 = j, j1 = j + 1;
      if (!isRoadT(i - 1, j)) i0 += sw; if (!isRoadT(i + 1, j)) i1 -= sw; if (!isRoadT(i, j - 1)) j0 += sw; if (!isRoadT(i, j + 1)) j1 -= sw;
      Q(i0, j0, i1, j1, cob ? '#8f887c' : fut ? '#3a4656' : '#55575e');
      if (cob) { for (let q = 0; q < 6; q++) { const p = PJ(i0 + ((q * 37) % 10) / 10 * (i1 - i0), j0 + ((q * 61) % 10) / 10 * (j1 - j0)); P(p[0], p[1], '#a8a296'); } continue; }
      const ave = (AVE_I.includes(i) && ri && !rj) || (AVE_J.includes(j) && rj && !ri), lc = fut ? '#7ff8ff' : ave ? '#e0b030' : '#d8d8d0';
      if (ri && !rj) { const a = PJ(i + 0.5, j + 0.15), b = PJ(i + 0.5, j + 0.55); LINE(a[0], a[1], b[0], b[1], lc); }
      if (rj && !ri) { const a = PJ(i + 0.15, j + 0.5), b = PJ(i + 0.55, j + 0.5); LINE(a[0], a[1], b[0], b[1], lc); }
      if (ri && rj && !fut) for (let q = 0.2; q < 0.85; q += 0.12) { const a = PJ(i + q, j + 0.04), b = PJ(i + q, j + 0.14); LINE(a[0], a[1], b[0], b[1], '#e8e8e0'); const a3 = PJ(i + 0.04, j + q), b4 = PJ(i + 0.14, j + q); LINE(a3[0], a3[1], b4[0], b4[1], '#e8e8e0'); }
    }
    if (t === 'water' && ((i * 7 + j * 13) % 4 === 0)) { const p = PJ(i + 0.5, j + 0.5); R(p[0] - 3, p[1], 6, 1, '#5a8cb0'); }
    if (t === 'prom' && S.e >= 7) { const a = PJ(i + 0.55, j), b = PJ(i + 0.55, j + 1); LINE(a[0], a[1], b[0], b[1], '#c46a52'); }
  }
  // paredão + cataratas no topo do rio
  for (let i = 0; i < N; i++) { const A = PJ(i, 2), B = PJ(i + 1, 2), w = i >= 24 && i <= 27; POLY([A, B, [B[0], B[1] - PH], [A[0], A[1] - PH]], w ? '#d9eef9' : '#7a6650'); if (!w) for (let z = 6; z < PH; z += 7) LINE(A[0], A[1] - z, B[0], B[1] - z, '#6a5642'); }
    for (let i = N; i < N + EXT; i++) { const A = PJ(i, 2), B = PJ(i + 1, 2); POLY([A, B, [B[0], B[1] - PH], [A[0], A[1] - PH]], '#7a6650'); }
  // margens
  for (let j = 2; j < N; j++) { if (BR.includes(j)) continue; const a = PJ(24, j), b = PJ(24, j + 1); LINE(a[0], a[1], b[0], b[1], '#c9bfa0'); const a2 = PJ(28, j), b2 = PJ(28, j + 1); LINE(a2[0] - 1, a2[1], b2[0] - 1, b2[1], '#c9bfa0'); }
  // pontes
  BR.forEach(j => { if (!S.bridge || (j === 31 && S.e < 7)) return; const wood = S.bridge === 1; const a = PJ(23.9, j + 0.88), b = PJ(28.1, j + 0.88); POLY([a, b, [b[0], b[1] + 5], [a[0], a[1] + 5]], wood ? '#6a4a2a' : '#5a5a60'); for (let q = 24.5; q < 28; q += 1) { const p = PJ(q, j + 0.88); R(p[0], p[1] + 5, 2, 6, wood ? '#5a3a22' : '#6a6a70'); } Q(23.9, j + 0.12, 28.1, j + 0.88, wood ? '#9a7a52' : S.fut ? '#dfe6ee' : '#5c5e66'); const e1 = PJ(23.9, j + 0.12), e2 = PJ(28.1, j + 0.12); LINE(e1[0], e1[1] - 1, e2[0], e2[1] - 1, S.fut ? '#7ff8ff' : '#c8c8c0'); LINE(a[0], a[1] - 1, b[0], b[1] - 1, S.fut ? '#7ff8ff' : '#c8c8c0'); if (!wood) for (let q = 24; q < 28; q += 0.5) { const p1 = PJ(q, j + 0.5), p2 = PJ(q + 0.25, j + 0.5); LINE(p1[0], p1[1], p2[0], p2[1], '#e0b030'); } });
  // parque
  const pc = PJ(10, 6.5); EL(pc[0], pc[1], 46, 20, S.parkLvl ? '#c9bfa0' : '#6f9a48'); EL(pc[0], pc[1], 43, 18, '#3f7fa8'); EL(pc[0] - 8, pc[1] - 4, 16, 6, '#4a8ab2'); EL(pc[0] + 20, pc[1] + 4, 4, 2, '#6aa84f');
  if (S.parkLvl >= 1) [[7, 4.5, 13.9, 4.5], [13.5, 4, 13.5, 11], [7, 10.5, 13.9, 10.5], [7.5, 4, 7.5, 11]].forEach(([a, b, c2, d2]) => { const p1 = PJ(a, b), p2 = PJ(c2, d2); for (let q = 0; q < 3; q++) LINE(p1[0], p1[1] + q - 1, p2[0], p2[1] + q - 1, '#d8cbaa'); });
  if (S.parkLvl >= 3) {
    Q(7.8, 8.2, 9.8, 10.2, '#5fa040'); for (let q = 0; q < 4; q++) Q(7.8 + q * 0.5, 8.2, 8.05 + q * 0.5, 10.2, '#68aa48'); const fl = [[7.85, 8.25], [9.75, 8.25], [9.75, 10.15], [7.85, 10.15]].map(p => PJ(p[0], p[1])); for (let q = 0; q < 4; q++) LINE(fl[q][0], fl[q][1], fl[(q + 1) % 4][0], fl[(q + 1) % 4][1], '#f0f0e8'); const m1 = PJ(8.8, 8.25), m2 = PJ(8.8, 10.15); LINE(m1[0], m1[1], m2[0], m2[1], '#f0f0e8');
    [[11.9, 8.3], [11.9, 9.4]].forEach(([a, b]) => { Q(a, b, a + 1.6, b + 0.9, '#3f7fb0'); Q(a + 0.1, b + 0.1, a + 1.5, b + 0.8, '#4f9a5a'); const n1 = PJ(a + 0.8, b + 0.1), n2 = PJ(a + 0.8, b + 0.8); LINE(n1[0], n1[1], n2[0], n2[1], '#f0f0e8'); });
    Q(12.2, 5.2, 13.2, 6.2, '#e8c38a'); [[12.4, 5.4, '#d9483b'], [12.9, 5.5, '#2f6fd6'], [12.5, 5.9, '#e0a526'], [12.95, 5.95, '#2f9e57']].forEach(([a, b, c]) => { const p = PJ(a, b); R(p[0] - 2, p[1] - 3, 4, 3, c); });
  }
  if (S.airport) {
    Q(33.6, 2.6, 35.4, 16, '#4a4b50'); for (let jj = 3.2; jj < 15.6; jj += 0.9) { const a = PJ(34.5, jj), b = PJ(34.5, jj + 0.45); LINE(a[0], a[1], b[0], b[1], '#f0f0e8'); }
    for (let q = 33.8; q < 35.3; q += 0.2) { const a = PJ(q, 2.75), b = PJ(q, 3.1); LINE(a[0], a[1], b[0], b[1], '#f0f0e8'); const a2 = PJ(q, 15.5), b2 = PJ(q, 15.85); LINE(a2[0], a2[1], b2[0], b2[1], '#f0f0e8'); }
    Q(32.5, 3, 33.1, 15, '#5a5b60'); { const a = PJ(32.8, 3), b = PJ(32.8, 15); LINE(a[0], a[1], b[0], b[1], '#e0b030'); }
    Q(30.6, 6, 32.5, 14, '#8a8a8e'); for (let jj = 6.5; jj < 14; jj += 1.6) { const a = PJ(30.8, jj), b = PJ(32.3, jj); LINE(a[0], a[1], b[0], b[1], '#e0b030'); }
    if (S.orbital) { const p = PJ(37.5, 9); EL(p[0], p[1], 24, 12, '#9aa0a8'); EL(p[0], p[1], 18, 9, '#5a5f66'); }
  }
  if (S.port) for (let jj = 22.5; jj < 34; jj += 1.5) { const p = PJ(28.1, jj); R(p[0], p[1] - 1, 2, 2, '#e0b030'); }
  if (S.marina) for (let jj = 34; jj <= 38; jj += 1) Q(24, jj + 0.45, 25.4, jj + 0.55, '#a07a52');
}
function stadiumObj(S) { const c = PJ(16.5, 25.5); EL(c[0], c[1], 54, 27, S.fut ? '#c8d4e0' : '#8f949c'); EL(c[0], c[1] - 9, 54, 27, S.fut ? '#f4f7fb' : '#e4dfd4'); EL(c[0], c[1] - 9, 44, 22, '#c9c3b5'); EL(c[0], c[1] - 9, 36, 18, '#4f9e3f'); for (let k = -32; k <= 32; k += 9) { const h = Math.round(18 * Math.sqrt(1 - (k * k) / (36 * 36))); R(c[0] + k, c[1] - 9 - h, 4, 2 * h, 'rgba(110,190,90,0.45)'); } LINE(c[0] - 16, c[1] - 17, c[0] + 16, c[1] - 1, '#f0f0e8'); if (S.fut) { g.globalAlpha = 0.28; EL(c[0], c[1] - 12, 52, 34, '#bff3ff', 'top'); g.globalAlpha = 1; } [[-52, 0], [52, 0], [0, -26], [0, 26]].forEach(([dx, dy]) => { R(c[0] + dx, c[1] + dy - 30, 1, 30, '#555a64'); R(c[0] + dx - 2, c[1] + dy - 32, 5, 2, '#d8d8d8'); lt(0, () => { glow(c[0] + dx, c[1] + dy - 31, 8, '#fff6d0', 0.6); R(c[0] + dx - 2, c[1] + dy - 32, 5, 2, '#ffffff'); }); }); }
function plane3(ci, cj, z, ax, s, lights, shadow, fut) {
  const L = 0.62 * s, W = 0.6 * s, F = 0.06 * s;
  const fus = (a0, b0, a1, b1, zz, h, c1, c2, c3) => ax === 'j' ? box3(ci + a0, cj + b0, a1, b1, zz, h, c1, c2, c3) : box3(ci + b0, cj + a0, b1, a1, zz, h, c1, c2, c3);
  const flat = (a0, b0, a1, b1, zz, c) => ax === 'j' ? Q(ci + a0, cj + b0, ci + a1, cj + b1, c, zz) : Q(ci + b0, cj + a0, ci + b1, cj + a1, c, zz);
  if (shadow) { g.globalAlpha = 0.2; flat(-F, -L, F, L, 0, '#000'); flat(-W, -0.08 * s, W, 0.1 * s, 0, '#000'); g.globalAlpha = 1; if (shadow === 'only') return; }
  flat(-W, -0.08 * s, W, 0.1 * s, z + 2, '#d8dce2'); fus(-F, -L, 2 * F, 2 * L, z, 4 * s, '#c8ccd2', '#e8ecf0', '#ffffff'); flat(-0.22 * s, L - 0.14 * s, 0.22 * s, L - 0.04 * s, z + 3, '#d8dce2');
  fus(-0.015, L - 0.16 * s, 0.03, 0.14 * s, z + 4 * s, 6 * s, fut ? '#4ff0ff' : '#2f6fd6', fut ? '#7ff8ff' : '#3f7fe6', fut ? '#bff8ff' : '#4f8ff6');
  if (lights) { const a = ax === 'j' ? PJ(ci - W, cj, z + 2) : PJ(ci, cj - W, z + 2), b = ax === 'j' ? PJ(ci + W, cj, z + 2) : PJ(ci, cj + W, z + 2); glow(a[0], a[1], 3, '#ff4b4b', 0.9); glow(b[0], b[1], 3, '#4bff7a', 0.9); }
}

// ---------------------------------------------------------------- construção das camadas
function buildCity(S) {
  const G = makeCanvas(MW, MH), O = makeCanvas(MW, MH), L = [makeCanvas(MW, MH), makeCanvas(MW, MH), makeCanvas(MW, MH)];
  LIGHT = L.map(c => c.getContext('2d'));
  const vis = { road: {} }, info = { smoke: [], cranes: [], fountains: [], tops: [], devLots: [] };
  for (const key in PLAN.ROADRANK) if (PLAN.ROADRANK[key] < S.dev + (S.e <= 2 ? 0.03 : 0.1)) vis.road[key] = 1;
  BR.forEach(j => { for (let i = 23; i <= 28; i++) if (S.bridge && !(j === 31 && S.e < 7)) vis.road[i + ',' + j] = 1; else delete vis.road[i + ',' + j]; });
  const CB = 0.014;
  withCtx(G, () => {
    groundPass(S, vis);
    g.fillStyle = 'rgba(25,30,50,0.2)';
    PLAN.LOTS.forEach(l => { if (l.rank >= S.dev) return; const T = btype(l, S); const h = ({ tower: l.hBase, setback: l.hBase * (1 + l.h2f), cyl: l.hBase, spire: l.hBase * 0.6, apt: 50, brick: 30, colonial: 18, church: 30, clocktower: 50 }[T] || 0) * S.hmul; if (h < 10) return; const dj = Math.min(4, h / 26), pts = [PJ(l.i, l.j), PJ(l.i + l.w, l.j), PJ(l.i + l.w, l.j + dj), PJ(l.i + l.w, l.j + l.d + dj), PJ(l.i, l.j + l.d + dj), PJ(l.i, l.j + l.d)]; g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); });
  });
  const list = [];
  PLAN.LOTS.forEach(l => {
    const d = l.i + l.w / 2 + l.j + l.d / 2;
    if (l.rank < S.dev) { info.devLots.push(l); list.push({ d, f: () => { const o = drawLot(l, S); if (o.smoke) info.smoke.push(o.smoke); if (o.fountain) info.fountains.push(o.fountain); if (o.top) info.tops.push(o.top); } }); }
    else if (l.rank < S.dev + CB && S.e >= 3) list.push({ d, f: () => { const o = drawLot(l, S, 'construction', 1 - (l.rank - S.dev) / CB); info.cranes.push(o.crane); } });
    else { const trees = PLAN.WILD[l.i + ',' + l.j]; const dense = S.e < 7; trees.forEach((t, k) => { if (!dense && k > 1) return; list.push({ d: t[0] + t[1], f: () => tree(...PJ(t[0], t[1]), t[2], t[3] < 0.05 ? '#d6609a' : t[3] < 0.5 ? '#4f7a3a' : '#5a8a42') }); }); }
  });
  // árvores: bordas, planalto, parque, orla, terrenos sem rua
  const r = rng(77);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const t = ttype(i, j);
    if (t === 'plateau' || t === 'forest') for (let q = 0; q < 3; q++) { const a = i + r(), b = j + r(), z = t === 'plateau' ? PH : 0, s = 3 + Math.floor(r() * 3), c = r() < 0.04 ? '#d6609a' : r() < 0.5 ? '#3f6f35' : '#4a7a3a'; list.push({ d: a + b - (z ? 30 : 0), f: () => { const p = PJ(a, b, z); tree(p[0], p[1], s, c); } }); }
    if (t === 'road' && !vis.road[i + ',' + j] && r() < 0.6) { const a = i + 0.2 + r() * 0.6, b = j + 0.2 + r() * 0.6, s = 3 + Math.floor(r() * 2); list.push({ d: a + b, f: () => tree(...PJ(a, b), s, '#4f7a3a') }); }
    if (t === 'air' && !S.airport && r() < 0.35) { const a = i + r(), b = j + r(); list.push({ d: a + b, f: () => tree(...PJ(a, b), 3, '#5a8a42') }); }
    if (t === 'stadium' && !S.stadium && r() < 0.7) { const a = i + r(), b = j + r(); list.push({ d: a + b, f: () => tree(...PJ(a, b), 4, '#4f7a3a') }); }
    if (t === 'prom' && j % 2 === 0) { const a = i + 0.25, b = j + 0.5; list.push({ d: a + b, f: () => (S.e >= 6 ? tree(...PJ(a, b), 3, j % 6 === 0 ? '#d6609a' : '#4f8a3f') : palm(...PJ(a, b))) }); }
  }
  const orr = rng(91); for (let i = 0; i < N + EXT; i++) for (let j = 0; j < N + EXT; j++) { if ((i < N && j < N) || (i >= 24 && i <= 27 && j >= N)) continue; for (let q = 0; q < 3; q++) { const a = i + orr(), b = j + orr(), z = j < 2 ? PH : 0, sz = 3 + Math.floor(orr() * 3), c = orr() < 0.04 ? '#d6609a' : orr() < 0.5 ? '#3f6f35' : '#4a7a3a'; list.push({ d: a + b - (z ? 30 : 0), f: () => { const p = PJ(a, b, z); tree(p[0], p[1], sz, c); } }); } }
  const pr = rng(5); for (let q = 0; q < 70; q++) { const a = pr() * 6.28, rr = 1.6 + pr() * 1.9, ii = 10 + Math.cos(a) * rr * 1.5, jj = 7 + Math.sin(a) * rr; if (ii > 7.2 && ii < 13.8 && jj > 4.2 && jj < 10.8 && !(S.parkLvl >= 3 && ((ii > 7.5 && ii < 10 && jj > 8 && jj < 10.6) || (ii > 11.6 && jj > 8)))) { const s = 3 + Math.floor(pr() * 2), c = pr() < 0.25 ? '#d6609a' : (pr() < 0.5 ? '#4f8a3f' : '#5a9a45'); list.push({ d: ii + jj, f: () => tree(...PJ(ii, jj), s, c) }); } }
  if (S.stadium) list.push({ d: 42, f: () => stadiumObj(S) });
  if (S.airport) {
    list.push({ d: 39.9, f: () => { const P0 = pal(S.fut ? '#f2f6fa' : '#d8dce2'); const f = box3(29.3, 7, 1.2, 6, 0, 14, P0.cl, P0.cr, '#f2f4f6'); POLY([f.Bp, f.Rr, [f.Rr[0], f.Rr[1] - 10], [f.Bp[0], f.Bp[1] - 10]], 'rgba(60,110,160,0.75)'); lt(0, () => POLY([f.Bp, f.Rr, [f.Rr[0], f.Rr[1] - 10], [f.Bp[0], f.Bp[1] - 10]], 'rgba(255,225,160,0.6)')); } });
    list.push({ d: 45.1, f: () => { const c = PJ(29.6, 15.5); for (let x = -3; x <= 3; x++) R(c[0] + x, c[1] - 52, 1, 52, sh('#e8e8e4', 0.75 + 0.05 * x)); EL(c[0], c[1] - 54, 7, 4, '#3a5a7a'); EL(c[0], c[1] - 58, 7, 3, '#e8e8e4'); lt(0, () => { EL(c[0], c[1] - 54, 7, 3, 'rgba(160,230,255,0.8)'); glow(c[0], c[1] - 62, 3, '#ff4b4b', 0.7); }); } });
    [[31.7, 7.2], [31.7, 9.6], [31.7, 12.0]].forEach(([a, b]) => list.push({ d: a + b, f: () => plane3(a, b, 1, 'i', 1, false, false, S.fut) }));
    if (S.orbital) list.push({ d: 46.5, f: () => { const p = PJ(37.5, 9); for (let x = -3; x <= 3; x++) R(p[0] + x, p[1] - 70, 1, 62, sh('#f2f4f8', 0.75 + 0.06 * x)); POLY([[p[0] - 3, p[1] - 70], [p[0], p[1] - 82], [p[0] + 4, p[1] - 70]], '#d9483b'); R(p[0] - 7, p[1] - 22, 3, 14, '#e8ecf0'); R(p[0] + 5, p[1] - 22, 3, 14, '#e8ecf0'); } });
  }
  if (S.rail) for (let j = 2; j < N; j++) { const jj = j; list.push({ d: 23.4 + jj + 0.5, f: () => { const z = 20, T = PJ(23.15, jj, z), Rr = PJ(23.65, jj, z), Bp = PJ(23.65, jj + 1, z), Lp = PJ(23.15, jj + 1, z); if (jj % 2 === 0) { const p = PJ(23.4, jj + 0.5); R(p[0] - 1, p[1] - z, 3, z, S.fut ? '#e8eef6' : S.e === 6 ? '#5a4a42' : '#8a8f99'); } POLY([Lp, Bp, [Bp[0], Bp[1] + 3], [Lp[0], Lp[1] + 3]], S.fut ? '#c8d4e0' : '#6a707a'); POLY([Bp, Rr, [Rr[0], Rr[1] + 3], [Bp[0], Bp[1] + 3]], S.fut ? '#dbe4ee' : '#7d838d'); POLY([T, Rr, Bp, Lp], S.fut ? '#f4f7fb' : S.e === 6 ? '#6a5a4a' : '#a0a6b0'); if (S.fut) lt(0, () => LINE(Lp[0], Lp[1] + 1, Bp[0] - 6, Bp[1] - 2, '#7ff8ff')); if (jj >= 13 && jj <= 15) box3(23.0, jj, 0.8, 1, z + 9, 2, '#b9673a', '#c97a4a', '#d98a5a'); } }); }
  if (S.cranes) [25, 28.5, 32].forEach(jj => list.push({ d: 28.3 + jj + 0.6, f: () => { const a = PJ(28.6, jj), b2 = PJ(28.6, jj + 0.8), top = 44; R(a[0], a[1] - top, 2, top, '#d9483b'); R(b2[0], b2[1] - top, 2, top, '#d9483b'); LINE(a[0], a[1] - top, b2[0], b2[1] - top, '#c4372b'); const e1 = PJ(27.2, jj + 0.4, top), e2 = PJ(29.4, jj + 0.4, top); for (let q = 0; q < 2; q++) LINE(e1[0], e1[1] + q, e2[0], e2[1] + q, '#e8583b'); box3(28.5, jj + 0.25, 0.3, 0.3, top, 5, '#c4372b', '#d9483b', '#e86a4a'); lt(0, () => glow(e1[0], e1[1], 3, '#ffd98a', 0.6)); } }));
  if (S.cranes) list.push({ d: 54.9, f: () => { box3(26.25, 25.6, 1.3, 5.2, 0, 6, '#2a3a5a', '#344a6e', '#5a6a7a'); const cc = ['#d9483b', '#2f6fd6', '#e0a526', '#2f9e57', '#e86a2a', '#8a5cd6'], rr = rng(9); for (let jj = 26.0; jj < 29.8; jj += 0.36) for (let ii = 26.35; ii < 27.4; ii += 0.32) { const n = 1 + Math.floor(rr() * 3); for (let s = 0; s < n; s++) { const c = cc[Math.floor(rr() * cc.length)]; box3(ii, jj, 0.28, 0.32, 6 + s * 4, 4, sh(c, 0.75), sh(c, 0.9), sh(c, 1.05)); } } box3(26.4, 30.0, 1.0, 0.6, 6, 14, '#d8dce2', '#e8ecf0', '#f4f6f8'); lt(0, () => { const p = PJ(26.9, 30.3, 18); R(p[0] - 6, p[1], 12, 1, '#ffe0a0'); }); } });
  if (S.lamps) for (let i = 0; i < 23; i++) for (let j = 0; j < N; j++) { if (!(AVE_I.includes(i) || AVE_J.includes(j)) || ttype(i, j) !== 'road' || !vis.road[i + ',' + j] || (i + j) % 2) continue; const p = PJ(i + 0.08, j + 0.08); list.push({ d: i + j + 0.1, f: () => { R(p[0], p[1] - 9, 1, 9, '#45484f'); P(p[0], p[1] - 10, '#d8d8d0'); lt(0, () => { glow(p[0], p[1] - 10, 6, S.e === 6 ? '#ffcf6a' : S.fut ? '#7ff8ff' : '#ffd98a', 0.55); P(p[0], p[1] - 10, '#fff6d0'); }); } }); }
  list.sort((a, b) => a.d - b.d);
  withCtx(O, () => list.forEach(o => o.f()));
  LIGHT = null;
  return { G, O, L, vis, info, S };
}

// ---------------------------------------------------------------- atores animados
const CARC = ['#d9483b', '#f2f2f2', '#2f6fd6', '#e0a526', '#3a3a44', '#9aa0a8', '#2f9e57', '#7a2a2a', '#f2f2f2', '#c9c9d2'];
const LINES = [];
WI.forEach(i => LINES.push({ ax: 'j', fx: i + 0.5, a: 2, b: N, w: i < 23 })); EI.forEach(i => LINES.push({ ax: 'j', fx: i + 0.5, a: 17, b: N }));
WJ.forEach(j => LINES.push({ ax: 'i', fx: j + 0.5, a: 0, b: 23 })); EJ.forEach(j => LINES.push({ ax: 'i', fx: j + 0.5, a: 29, b: N }));
BR.forEach(j => LINES.push({ ax: 'i', fx: j + 0.5, a: 0, b: N, br: true }));
const ACT = (function () { const r = rng(4242); return { cars: Array.from({ length: 150 }, (_, k) => ({ ln: LINES[k % LINES.length], s0: r() * 100, sp: (0.35 + r() * 0.4) * (r() < 0.5 ? 1 : -1), c: CARC[Math.floor(r() * CARC.length)], kind: r(), fly: r() })), peds: Array.from({ length: 260 }, (_, k) => ({ ln: LINES[k % LINES.length], s0: r() * 100, sp: (0.05 + r() * 0.07) * (r() < 0.5 ? 1 : -1), side: r() < 0.5 ? 0.07 : 0.93, c: ['#d9483b', '#2f6fd6', '#f2f2f2', '#e0a526', '#3a3a44', '#8a5cd6', '#2f9e57', '#e86a9a'][Math.floor(r() * 8)], alien: r() })), park: Array.from({ length: 70 }, () => ({ a0: r() * 6.28, r: 0.9 + r() * 2.6, sp: (0.008 + r() * 0.012) * (r() < 0.5 ? 1 : -1), c: ['#d9483b', '#2f6fd6', '#f2f2f2', '#e0a526', '#8a5cd6', '#2f9e57', '#e86a9a'][Math.floor(r() * 7)] })), boats: [{ i: 25.2, s0: 3, sp: 0.06, k: 0 }, { i: 26.4, s0: 20, sp: -0.08, k: 1 }, { i: 25.6, s0: 32, sp: 0.05, k: 0 }, { i: 26.8, s0: 12, sp: 0.04, k: 2 }, { i: 24.9, s0: 8, sp: -0.05, k: 1 }] }; })();
const FAMC = ['#5b4bd6', '#e58fc2', '#3fb27f', '#2aa3b8', '#8a5cd6', '#f2c94c', '#d9483b', '#f4f1ea', '#6e7088'];
function vehicle(i, j, ax, dir, len, h, col, kind, lift, night) {
  const w = 0.17; const bx = ax === 'j' ? [i - w / 2, j - len / 2, w, len] : [i - len / 2, j - w / 2, len, w];
  if (lift) { g.globalAlpha = 0.22; Q(bx[0], bx[1], bx[0] + bx[2], bx[1] + bx[3], '#000'); g.globalAlpha = 1; }
  const f = box3(bx[0], bx[1], bx[2], bx[3], lift || 0, h, sh(col, 0.72), sh(col, 0.9), sh(col, 1.08));
  if (kind === 'car') { const s = 0.6, cb = ax === 'j' ? [i - w / 2 + 0.02, j - len * s / 2, w - 0.04, len * s] : [i - len * s / 2, j - w / 2 + 0.02, len * s, w - 0.04]; box3(cb[0], cb[1], cb[2], cb[3], (lift || 0) + h, 2, '#3a4a5a', '#4a5a6a', sh(col, 1.12)); }
  if (kind === 'bus') { POLY([f.Lp, f.Bp, [f.Bp[0], f.Bp[1] - 4], [f.Lp[0], f.Lp[1] - 4]].map(p => [p[0], p[1] - 1]), 'rgba(40,60,80,0.6)'); POLY([f.Bp, f.Rr, [f.Rr[0], f.Rr[1] - 4], [f.Bp[0], f.Bp[1] - 4]].map(p => [p[0], p[1] - 1]), 'rgba(40,60,80,0.6)'); }
  if (lift) { const c = PJ(i, j, lift); g.globalAlpha = 0.6; R(c[0] - 3, c[1] + 1, 6, 1, '#7ff8ff'); g.globalAlpha = 1; }
  if (night > 0.2) { const fw = ax === 'j' ? (dir > 0 ? [-1, 0.5] : [1, -0.5]) : (dir > 0 ? [1, 0.5] : [-1, -0.5]), c = PJ(i, j, (lift || 0) + 2); g.globalAlpha = night * 0.9; R(c[0] + fw[0] * 6, c[1] + fw[1] * 3, 2, 1, '#fff6d0'); g.globalAlpha = night * 0.25; D(c[0] + fw[0] * 11, c[1] + fw[1] * 6, 4, '#fff1c4'); g.globalAlpha = 1; R(c[0] - fw[0] * 6, c[1] - fw[1] * 3, 1, 1, '#ff3b3b'); }
}
function oxcart(i, j, ax, dir, horse) { const c = PJ(i, j); R(c[0] - 4, c[1] - 5, 8, 4, horse ? '#2a2a30' : '#8a5a32'); D(c[0] - 1, c[1] - 1, 2, '#5a3a22'); const fw = ax === 'j' ? (dir > 0 ? -1 : 1) : (dir > 0 ? 1 : -1); EL(c[0] + fw * 8, c[1] - 3 + (ax === 'j' ? -fw : fw) * 2, 3, 2, horse ? '#6b4a32' : '#c9b08a'); }
function onVisRoad(vis, i, j) { return vis.road[Math.floor(i) + ',' + Math.floor(j)]; }
function drawGroundActors(C, t, night) {
  const S = C.S, vis = C.vis, dev = S.dev;
  const nCars = Math.round(ACT.cars.length * Math.min(1, dev * 1.3)), nPed = Math.round(ACT.peds.length * Math.min(1, 0.15 + dev));
  // pedestres
  for (let k = 0; k < nPed; k++) {
    const p = ACT.peds[k], ln = p.ln, L = ln.b - ln.a; let s = ((p.s0 + p.sp * t) % L + L) % L + ln.a;
    const i = ln.ax === 'j' ? Math.floor(ln.fx) + p.side : s, j = ln.ax === 'j' ? s : Math.floor(ln.fx) + p.side;
    if (!onVisRoad(vis, i, j) || ttype(Math.floor(i), Math.floor(j)) === 'bridge') continue;
    const q = PJ(i, j);
    if (S.alien && p.alien < 0.25) { D(q[0], q[1] - 2, 2, ['#7af07a', '#ff8fd8', '#ffd34d', '#5fe0ff'][k & 3]); P(q[0], q[1] - 5, '#ffffff'); continue; }
    const st = Math.floor(t * 4 + k) & 1; R(q[0], q[1] - 3, 1, 2, p.c); P(q[0], q[1] - 4, '#e8b48a'); P(q[0] - st, q[1] - 1, '#3a3a44');
  }
  // gente no parque + mini-família do Tau
  const nPark = S.e <= 2 ? 8 : S.e <= 5 ? 30 : 70;
  for (let k = 0; k < nPark; k++) { const p = ACT.park[k], a = p.a0 + p.sp * t, ii = 10 + Math.cos(a) * p.r * 1.6, jj = 7 + Math.sin(a) * p.r * 1.1; if (ii < 7.1 || ii > 13.9 || jj < 4.1 || jj > 10.9) continue; const pc = PJ(10, 6.5), q = PJ(ii, jj); if (((q[0] - pc[0]) / 43) ** 2 + ((q[1] - pc[1]) / 18) ** 2 < 1) continue; R(q[0], q[1] - 3, 1, 2, p.c); P(q[0], q[1] - 4, '#e8b48a'); }
  if (S.parkLvl >= 3) { for (let k = 0; k < 12; k++) { const ph = t * 0.6 + k * 1.7, q = PJ(8 + 0.8 + Math.sin(ph) * 0.7 * (k % 3 ? 1 : 0.4), 8.4 + ((k * 0.13 + Math.cos(ph * 0.7) * 0.4) % 1.6 + 1.6) % 1.6 + 0.1); R(q[0], q[1] - 3, 1, 2, k < 6 ? '#d9483b' : '#2f6fd6'); P(q[0], q[1] - 4, '#e8b48a'); } const bq = PJ(8.8 + Math.sin(t * 1.3) * 0.6, 9.2 + Math.cos(t * 0.9) * 0.6); P(bq[0], bq[1] - 1, '#ffffff'); }
  const famN = Math.min(9, S.e + 0); for (let k = 0; k < famN; k++) { const a = t * 0.02 - k * 0.12, q = PJ(10 + Math.cos(a) * 3.3, 6.6 + Math.sin(a) * 2.5); R(q[0] - 1, q[1] - 3, 3, 3, FAMC[k]); if (k === 0) P(q[0], q[1] - 4, '#47c46e'); }
  // vagalumes à noite
  if (night > 0.5) { g.globalAlpha = night; for (let k = 0; k < 18; k++) { const q = PJ(7.5 + ((k * 0.37 + Math.sin(t * 0.3 + k) * 0.2) % 6.2), 4.5 + ((k * 0.61 + Math.cos(t * 0.25 + k) * 0.2) % 6)); if (((t * 2 + k) | 0) % 3) P(q[0], q[1] - 6 - (k % 5), '#e8ff8a'); } g.globalAlpha = 1; }
  // barcos
  ACT.boats.forEach((b, k) => { const L = 44; let s = ((b.s0 + b.sp * t) % L + L) % L; const j = 3 + s; if (S.bridge && BR.some(br => Math.abs(j - br - 0.5) < 0.6)) {} const q = PJ(b.i, j), dir = b.sp > 0 ? -1 : 1;
    g.globalAlpha = 0.7; for (let w = 1; w < 9; w++) { P(q[0] - w * 2 * dir, q[1] - w * dir - 1, '#d8eef8'); P(q[0] - w * 2 * dir, q[1] - w * dir + 1, '#d8eef8'); } g.globalAlpha = 1;
    if (S.e <= 2 || (S.e <= 5 && b.k === 2)) { R(q[0] - 5, q[1] - 1, 10, 2, '#7a4a2a'); R(q[0] - 1, q[1] - 4, 1, 3, '#c98b5e'); return; }
    if (S.e === 6 && b.k !== 0) { R(q[0] - 6, q[1] - 2, 12, 3, '#3a3a40'); R(q[0] - 2, q[1] - 6, 4, 4, '#f2f2e8'); R(q[0], q[1] - 11, 2, 5, '#2a2a2a'); g.globalAlpha = 0.5; for (let p = 0; p < 4; p++) D(q[0] + 1 - p * 3 * dir, q[1] - 13 - p * 4, 2 + p, '#e8e8ec'); g.globalAlpha = 1; return; }
    EL(q[0], q[1], 6, 2, S.fut ? '#ffffff' : '#f4f2ee'); EL(q[0], q[1] + 1, 6, 1, '#c8ccd2');
    if (b.k === 0) { R(q[0], q[1] - 13, 1, 13, '#8a8a8a'); POLY([[q[0] + 1, q[1] - 13], [q[0] + 1, q[1] - 2], [q[0] + 8 * -dir + 1, q[1] - 2]], '#ffffff'); POLY([[q[0], q[1] - 10], [q[0], q[1] - 2], [q[0] + 5 * dir, q[1] - 2]], '#e8583b'); }
    else { R(q[0] - 2, q[1] - 3, 4, 2, b.k === 2 ? '#e0a526' : S.fut ? '#7ff8ff' : '#2f6fd6'); }
    if (night > 0.4) glow(q[0], q[1] - 3, 3, '#ffe0a0', 0.7 * night);
  });
  if (S.marina) for (let jj = 34; jj <= 38; jj++) [[24.4, 0.25], [24.9, 0.75], [25.2, 0.25]].forEach(([a, o]) => { const q = PJ(a, jj + o); EL(q[0], q[1], 4, 1, '#f4f6f8'); P(q[0], q[1] - 1, '#2f6fd6'); if (o < 0.5) R(q[0], q[1] - 8, 1, 7, '#9a9a9a'); });
  // veículos
  for (let k = 0; k < nCars; k++) {
    const c = ACT.cars[k], ln = c.ln, L = ln.b - ln.a; let s = ((c.s0 + c.sp * t) % L + L) % L + ln.a; const dir = c.sp > 0 ? 1 : -1, lane = 0.27 * dir;
    const i = ln.ax === 'j' ? Math.floor(ln.fx) + 0.5 + lane : s, j = ln.ax === 'j' ? s : Math.floor(ln.fx) + 0.5 - lane;
    if (!onVisRoad(vis, i, j)) continue;
    if (S.e <= 2) continue;
    if (S.e <= 6) { if (k % 3) continue; oxcart(i, j, ln.ax, dir, S.e === 6); continue; }
    const ave = AVE_I.includes(Math.floor(i)) || AVE_J.includes(Math.floor(j)) || ln.br;
    const lift = S.fut && c.fly < 0.6 ? 7 + Math.floor(c.fly * 10) : 0;
    if (ave && c.kind < 0.12) vehicle(i, j, ln.ax, dir, 0.62, 8, c.fly < 0.5 ? '#2f9e57' : '#e0a526', 'bus', lift, night);
    else if (i > 28 && c.kind < 0.4) vehicle(i, j, ln.ax, dir, 0.5, 8, '#e8e8e4', 'truck', lift, night);
    else vehicle(i, j, ln.ax, dir, 0.3, 4, c.c, 'car', lift, night);
  }
}
function drawAirActors(C, t, night) {
  const S = C.S;
  if (S.rail) { const L = 46, head = 2 + (((t * 0.9) % L) + L) % L; for (let k = 0; k < 6; k++) { const jc = head - k * 0.95; if (jc < 2 || jc > N - 1) continue; const z = 21, T = PJ(23.18, jc, z), Rr = PJ(23.62, jc, z), Bp = PJ(23.62, jc + 0.88, z), Lp = PJ(23.18, jc + 0.88, z), h = 6; const body = S.fut ? '#ffffff' : S.e === 6 ? '#2a2a30' : '#ece8e0'; POLY([Lp, Bp, [Bp[0], Bp[1] - h], [Lp[0], Lp[1] - h]], sh(body, 0.82)); POLY([Bp, Rr, [Rr[0], Rr[1] - h], [Bp[0], Bp[1] - h]], body); POLY([[T[0], T[1] - h], [Rr[0], Rr[1] - h], [Bp[0], Bp[1] - h], [Lp[0], Lp[1] - h]], sh(body, 1.05)); LINE(Bp[0], Bp[1] - 2, Rr[0], Rr[1] - 2, S.fut ? '#7ff8ff' : '#d9483b'); for (let q = 2; q < 9; q += 3) R(Bp[0] + q, Bp[1] - 5 - q * 0.5, 2, 2, night > 0.3 ? '#ffe0a0' : '#4a6a8a'); if (S.e === 6 && k === 0) { g.globalAlpha = 0.5; for (let p = 0; p < 6; p++) D(T[0] + p * 3, T[1] - 10 - p * 5, 2 + p, '#e8e8ec'); g.globalAlpha = 1; } } }
  C.info.smoke.forEach((sm, k) => { for (let q = 0; q < 5; q++) { const ph = ((t * 0.25 + q * 0.2 + k * 0.13) % 1); g.globalAlpha = 0.45 * (1 - ph); D(sm[0] - ph * 14, sm[1] - ph * 28, 2 + Math.round(ph * 6), '#eeeef2'); } g.globalAlpha = 1; });
  C.info.fountains.forEach(f => { for (let q = 0; q < 6; q++) { const ph = (t * 1.5 + q / 6) % 1; P(f[0] + Math.sin(q * 2.1) * ph * 5, f[1] + ph * ph * 7 - ph * 4, '#dff6ff'); } });
  C.info.cranes.forEach((cr, k) => { const b = PJ(cr[0], cr[1]), top = b[1] - Math.max(cr[2], 30) - 22, a = t * 0.15 + k * 2; for (let y = top; y < b[1]; y += 2) { R(b[0], y, 1, 2, '#e0a526'); if (((y - top) >> 1) % 2) P(b[0] + 1, y, '#b8841a'); } const ex = b[0] + Math.cos(a) * 34, ey = top + Math.sin(a) * 9; LINE(b[0] - Math.cos(a) * 10, top - Math.sin(a) * 3, ex, ey, '#e0a526'); LINE(ex, ey, ex, ey + 14, '#5a5a5a'); R(ex - 1, ey + 14, 3, 2, '#7a6a5a'); if (night > 0.3) { g.globalAlpha = night; P(b[0], top - 1, '#ff4b4b'); g.globalAlpha = 1; } });
  if (S.airport) { const cyc = 150, ph = (t % cyc) / cyc; if (ph < 0.45) { const p = ph / 0.45, jj = 15 - p * 15, z = p < 0.35 ? 1 : (p - 0.35) * 260; plane3(34.5, jj, z, 'j', 1.3, night > 0.3, z > 2, S.fut); } else if (ph > 0.55) { const p = (ph - 0.55) / 0.45, jj = 28 - p * 25, z = Math.max(1, (1 - p / 0.6) * 140); plane3(34.5, jj, z, 'j', 1.3, night > 0.3, z > 2, S.fut); }
    const hp = PJ(14 + Math.sin(t * 0.05) * 6, 14 + Math.cos(t * 0.04) * 5, 150); R(hp[0] - 5, hp[1], 10, 4, '#d9483b'); R(hp[0] + 4, hp[1] + 1, 8, 1, '#d9483b'); const bl = (t * 30) % 2 < 1; LINE(hp[0] - (bl ? 12 : 8), hp[1] - 2, hp[0] + (bl ? 12 : 8), hp[1] - 1, '#3a3a3a'); R(hp[0] - 3, hp[1] + 1, 3, 2, '#9fd8ff'); }
  if (S.orbital) { const p = PJ(37.5, 9); const ph = (t % 300) / 300; if (ph < 0.12) { const up = ph / 0.12 * 400; g.globalAlpha = 0.9; for (let q = 0; q < 6; q++) D(p[0], p[1] - 60 - up + q * 6, 3 + q, q < 2 ? '#fff6c0' : '#ff8a3c'); g.globalAlpha = 1; } }
}
function drawSkyActors(t, S, night, W, H, cx, cy) {
  // pássaros e naves (em coordenadas de tela)
  if (night < 0.5) for (let fl = 0; fl < 2; fl++) { const bx = ((t * 6 + fl * 300) % (W + 200)) - 100, by = 40 + fl * 50 + Math.sin(t * 0.3 + fl) * 8; for (let k = 0; k < 6; k++) { const x = bx - k * 7, y = by + Math.abs(k - 2.5) * 4, f2 = Math.floor(t * 5 + k) & 1; P(x - 1, y - f2, '#2a2a3a'); P(x, y, '#2a2a3a'); P(x + 1, y - f2, '#2a2a3a'); } }
  if (S.fut) [[0, 50, 14], [1, 90, -18], [2, 30, 22]].forEach(([k, y, sp]) => { const x = ((t * sp + k * 260) % (W + 160) + (W + 160)) % (W + 160) - 80; g.globalAlpha = 0.45; R(sp > 0 ? x - 20 : x + 8, y + 1, 20, 1, '#9fe8ff'); g.globalAlpha = 1; R(x, y, 9, 3, '#eef2fa'); R(x + 2, y - 1, 4, 1, '#9fe8ff'); });
  if (S.fleet) { const x = W * 0.55 + Math.sin(t * 0.01) * 80, y = 60 + Math.sin(t * 0.02) * 6; POLY([[x - 90, y + 12], [x + 30, y - 4], [x + 60, y + 4], [x + 30, y + 14], [x - 80, y + 18]], '#d6dcea'); POLY([[x - 80, y + 16], [x + 30, y + 12], [x + 46, y + 14], [x - 70, y + 21]], '#8a94b0'); R(x - 10, y - 2, 26, 3, '#eef2fa'); for (let a = 0; a < 360; a += 4) { const rr = a * Math.PI / 180; P(x - 30 + Math.cos(rr) * 4, y + 9 + Math.sin(rr) * 15, Math.cos(rr) > 0 ? '#eef2fa' : '#9aa4c0'); } glow(x - 90, y + 14, 9, '#4ff0ff', 0.55); D(x - 90, y + 14, 3, '#dfffff'); for (let q = -70; q < 30; q += 9) P(x + q, y + 11, '#ffd34d');
    [[-170, 40], [-140, 58], [150, 50]].forEach(([dx, dy], k) => { const sx = x + dx + Math.sin(t * 0.05 + k) * 10, sy = y + dy; POLY([[sx, sy], [sx + 24, sy - 4], [sx + 28, sy - 1], [sx + 4, sy + 3]], '#c8d0e2'); glow(sx, sy + 1, 4, k === 2 ? '#ff6fd8' : '#4ff0ff', 0.5); }); }
  if (S.alien) { const x = ((t * 9) % (W + 200)) - 100, y = 110 + Math.sin(t * 0.4) * 10; EL(x, y, 14, 4, '#b07aff'); EL(x, y - 3, 6, 4, '#bff3ff', 'top'); for (let q = -10; q <= 10; q += 5) P(x + q, y + 1, ((t * 4 | 0) + q) & 1 ? '#7dffcf' : '#ffd34d'); }
}

// ---------------------------------------------------------------- céu
const SKYK = [[4, '#0b1030', '#1d2558'], [5.6, '#2c2a68', '#e98a7a'], [7, '#4f8fd8', '#ffd9a8'], [10, '#3f88dc', '#bfe4ff'], [16, '#3f88dc', '#c9e8ff'], [18.2, '#3a3a7a', '#ff9a5c'], [19.4, '#1a1c4a', '#7a4a8a'], [21, '#070b22', '#151c48'], [28, '#0b1030', '#1d2558']];
function skyAt(h) { const hh = ((h - 4) % 24 + 24) % 24 + 4; let i = 0; while (i < SKYK.length - 2 && hh > SKYK[i + 1][0]) i++; const a = SKYK[i], b = SKYK[i + 1], t = (hh - a[0]) / (b[0] - a[0]); return [mix(a[1], b[1], t), mix(a[2], b[2], t)]; }
function darkAt(h) { const hh = ((h % 24) + 24) % 24; if (hh < 5) return 1; if (hh < 7) return 1 - (hh - 5) / 2; if (hh < 17.6) return 0; if (hh < 20) return (hh - 17.6) / 2.4; return 1; }
function duskAt(h) { const hh = ((h % 24) + 24) % 24, f = (c, w) => Math.max(0, 1 - Math.abs(hh - c) / w); return Math.max(f(6.2, 1.2), f(18.6, 1.4)); }

// ---------------------------------------------------------------- controlador
const City = {
  W: 720, H: 540, C: null, ef: 1, weather: { code: 0 }, cam: { x: 0, y: 0, tx: 0, ty: 0, poi: 0, t0: 0 }, stars: null, vg: null, built: null,
  init(canvas) {
    this.canvas = canvas; canvas.width = this.W; canvas.height = this.H; this.ctx = canvas.getContext('2d');
    this.vg = makeCanvas(this.W, this.H);
    this.stars = makeCanvas(this.W, this.H); withCtx(this.stars, () => { const r = rng(5); for (let k = 0; k < 320; k++) { const b = r(); P(r() * this.W, r() * 300, b > 0.8 ? '#ffffff' : b > 0.45 ? '#b8c4ff' : '#6a74b8'); } });
    this.raind = Array.from({ length: 260 }, (_, k) => [Math.random() * this.W, Math.random() * this.H, 3 + Math.random() * 3]);
    const p = PJ(13, 17); this.cam.x = p[0] - this.W / 2; this.cam.y = p[1] - this.H / 2 - 30;
  },
  setEra(ef) {
    this.ef = ef; const S = eraStyle(ef);
    const key = S.e + ':' + Math.floor(S.dev * 600);
    if (key !== this.built) { this.built = key; this.C = buildCity(S); }
    return S;
  },
  POIS: [[13, 15], [10, 8], [21, 16], [25, 23], [16, 27], [31, 12], [31, 29], [9, 27], [18, 10], [26, 36]],
  frame(tSec, hour) {
    const c = this.ctx, W = this.W, H = this.H, C = this.C; if (!C) return;
    const n = darkAt(hour), du = duskAt(hour), wc = this.weather.code || 0, rain = (wc >= 51 && wc <= 67) || (wc >= 80 && wc <= 82) || wc >= 95, cloudy = wc >= 2 && wc < 45 || rain, fog = wc === 45 || wc === 48;
    // câmera: passeia devagar entre pontos de interesse
    const cam = this.cam, early = C.S.e <= 3, pois = early ? [[13, 17], [11, 13], [10, 8], [16, 20], [14, 16]] : C.S.e <= 6 ? this.POIS.slice(0, 6) : this.POIS; if (tSec - cam.t0 > 40 || !cam.tx) { cam.t0 = tSec; cam.poi = (cam.poi + 1 + Math.floor(Math.random() * 2)) % pois.length; const p = PJ(...pois[cam.poi]); cam.tx = p[0] - W / 2; cam.ty = p[1] - H / 2 - 30; }
    cam.x += (cam.tx - cam.x) * 0.004; cam.y += (cam.ty - cam.y) * 0.004;
    const cx = Math.round(Math.max(0, Math.min(MW - W, cam.x))), cy = Math.round(Math.max(0, Math.min(MH - H, cam.y)));
    // céu
    let [s0, s1] = skyAt(hour); if (cloudy) { s0 = mix(s0.match(/\d+/g).map(v => (+v).toString(16).padStart(2, '0')).join('').replace(/^/, '#'), '#7a8090', 0.45); s1 = mix(s1.match(/\d+/g).map(v => (+v).toString(16).padStart(2, '0')).join('').replace(/^/, '#'), '#9aa0aa', 0.45); }
    const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, s0); gr.addColorStop(1, s1); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    g = c;
    if (n > 0 && !cloudy) { c.globalAlpha = n; c.drawImage(this.stars, 0, 0); c.globalAlpha = 1; }
    const hh = ((hour % 24) + 24) % 24;
    if (!cloudy && hh > 5.2 && hh < 19.2) { const p = (hh - 5.2) / 14, sx = 30 + p * (W - 60), sy = 260 - Math.sin(Math.PI * p) * 220; glow(sx, sy, 24, du > 0.2 ? '#ffb35c' : '#fff6c0', 0.35); D(sx, sy, 9, du > 0.2 ? '#ffcf7a' : '#fff3b0'); }
    if (!cloudy && n > 0.4) { const p = ((hh + 24 - 19.5) % 24) / 10, mx = 60 + p * (W - 120), my = 240 - Math.sin(Math.PI * Math.min(1, p)) * 190; glow(mx, my, 14, '#dfe6ff', 0.25 * n); D(mx, my, 7, '#eef2ff'); D(mx + 3, my - 2, 6, s0); }
    if (n < 0.9 || cloudy) { c.globalAlpha = cloudy ? 0.9 : (1 - n) * 0.8; for (let k = 0; k < (cloudy ? 7 : 4); k++) { const x = ((k * 230 + tSec * 2) % (W + 300)) - 150, y = 30 + (k % 4) * 22; cloud(x, y, 1.3, cloudy ? (n > 0.5 ? '#3a3e52' : '#c8ccd4') : du > 0.2 ? '#ffc2a8' : '#ffffff'); } c.globalAlpha = 1; }
    // cidade (camada da vista)
    const v = this.vg.getContext('2d'); v.clearRect(0, 0, W, H);
    v.drawImage(C.G, cx, cy, W, H, 0, 0, W, H);
    v.save(); v.translate(-cx, -cy); g = v; drawGroundActors(C, tSec, n); v.restore();
    v.drawImage(C.O, cx, cy, W, H, 0, 0, W, H);
    v.save(); v.translate(-cx, -cy); g = v; drawAirActors(C, tSec, n); v.restore();
    v.globalCompositeOperation = 'source-atop';
    if (du > 0) { v.fillStyle = `rgba(255,110,60,${0.26 * du})`; v.fillRect(0, 0, W, H); }
    if (n > 0) { v.fillStyle = `rgba(14,20,60,${0.64 * n})`; v.fillRect(0, 0, W, H); }
    if (cloudy && n < 0.8) { v.fillStyle = 'rgba(60,70,90,0.18)'; v.fillRect(0, 0, W, H); }
    v.globalCompositeOperation = 'source-over';
    const la = [Math.max(0, Math.min(1, (n - 0.05) / 0.3)), Math.max(0, Math.min(1, (n - 0.3) / 0.3)), Math.max(0, Math.min(1, (n - 0.55) / 0.3))];
    for (let k = 0; k < 3; k++) if (la[k] > 0) { v.globalAlpha = la[k]; v.drawImage(C.L[k], cx, cy, W, H, 0, 0, W, H); }
    v.globalAlpha = 1;
    c.drawImage(this.vg, 0, 0);
    g = c; drawSkyActors(tSec, C.S, n, W, H, cx, cy);
    if (rain) { c.globalAlpha = 0.5; c.fillStyle = '#b8ccff'; this.raind.forEach(d => { d[1] += 9; d[0] -= 2; if (d[1] > H) { d[1] = -10; d[0] = Math.random() * (W + 60); } c.fillRect(d[0] | 0, d[1] | 0, 1, d[2]); }); c.globalAlpha = 1; if (wc >= 95 && Math.random() < 0.004) { c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(0, 0, W, H); } }
    if (fog) { c.fillStyle = 'rgba(220,225,230,0.35)'; c.fillRect(0, 0, W, H); }
  }
};
if (typeof module !== 'undefined') module.exports = { City, eraStyle, eraName, popOf };
