// Fiducial markers: size rule for a camera and altitude, true-size AprilTag / ArUco / ChArUco / checkerboard / scale-bar sheets (PDF and SVG),
// a layout for any object and a perspective-correction script. Detection limits were measured with OpenCV 5.0 on synthetic photos (blur, noise, JPEG).
(function () {
  'use strict';
  let DICTS = null; // data/markers/dicts.json: { family: { n: data cells per side, codes: [hex bit patterns] } }



const CELLS = name => DICTS[name].n + 2;
function bitString(name, id){ const d = DICTS[name]; return BigInt('0x' + d.codes[id]).toString(2).padStart(d.n * d.n, '0'); }
const PAPERS = { '297x420':'A3 portrait','420x297':'A3 landscape','210x297':'A4 portrait','297x210':'A4 landscape','148x210':'A5 portrait' };
const MARGIN = 10;

function mkPage(w, h){ return { w, h, items: [], notes: [] }; }
const R = (pg, x, y, w, h, f) => pg.items.push({ t:'r', x, y, w, h, f });
const Ln = (pg, x1, y1, x2, y2, w, g) => pg.items.push({ t:'l', x1, y1, x2, y2, w, g: !!g });
const Tx = (pg, x, y, s, z, a, b) => pg.items.push({ t:'t', x, y, s: String(s), z, a: a || 'start', b: !!b });

/* One tag: outer black square at (x,y), side = size. White cells drawn over the black base. */
function addTag(pg, name, id, x, y, size){
  const n = DICTS[name].n, c = size / (n + 2), bits = bitString(name, id);
  R(pg, x, y, size, size, 'k');
  for (let r = 0; r < n; r++){
    let k = 0;
    while (k < n){
      if (bits[r * n + k] === '1'){
        let e = k; while (e < n && bits[r * n + e] === '1') e++;
        R(pg, x + (1 + k) * c, y + (1 + r) * c, (e - k) * c, c, 'w');
        k = e;
      } else k++;
    }
  }
}

/* Settings stamp: a few printed lines plus a QR of the same settings, bottom of every sheet.
   STAMP = { q: QR side mm (0 = none), lines: [text], text: QR payload }, set by the page before a sheet is built. */
let STAMP = null;
const CHW = 1.3; // about mm per character at 2.4 mm text
function wrapTxt(str, max){
  const out = []; let cur = '';
  String(str).split(' ').forEach(w => { if (cur && (cur + ' ' + w).length > max){ out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; });
  if (cur) out.push(cur);
  return out;
}
const qrFor = w => (STAMP && STAMP.q > 0 && w - 2 * MARGIN - STAMP.q >= 112 ? STAMP.q : 0);
function stampLines(pg){
  if (!STAMP) return [];
  const q = qrFor(pg.w), max = Math.floor((pg.w - 2 * MARGIN - (q ? q + 10 : 0)) / CHW), out = [];
  STAMP.lines.forEach(l => out.push(...wrapTxt(l, max)));
  return out;
}
function foot(pg, text){ if (STAMP) (pg.feet = pg.feet || []).push(text); else Tx(pg, pg.w - MARGIN, pg.h - MARGIN - 1, text, 2.4, 'end'); }
function applyStamp(pg){
  if (!STAMP) return pg;
  const sp = pg.sp, q = sp ? sp.q : qrFor(pg.w), max = sp ? sp.max : Math.floor((pg.w - 2 * MARGIN - (q ? q + 10 : 0)) / CHW);
  let feet = []; (pg.feet || []).forEach(f => feet.push(...wrapTxt(f, max)));
  if (feet.length > 2) feet = feet.slice(0, 2);
  const base = sp ? [].concat(...STAMP.lines.map(l => wrapTxt(l, max))) : stampLines(pg);
  const lines = base.concat(feet), yb = sp ? sp.yb : pg.h - MARGIN - 13.5, lx = sp ? sp.lx : MARGIN;
  lines.forEach((l, k) => Tx(pg, lx, yb - 3.5 * (lines.length - 1 - k), l, 2.4, 'start', k === 0));
  if (q){
    const m = qrcode(0, 'M'); m.addData(STAMP.text); m.make();
    const n = m.getModuleCount(), c = q / n, x0 = sp ? sp.qx : pg.w - MARGIN - q, y0 = sp ? sp.qy : pg.h - MARGIN - q;
    for (let r = 0; r < n; r++){
      let k = 0;
      while (k < n){
        if (m.isDark(r, k)){ let e = k; while (e < n && m.isDark(r, e)) e++; R(pg, x0 + k * c, y0 + r * c, (e - k) * c, c, 'k'); k = e; } else k++;
      }
    }
    pg.qr = { n, cell: c, q, chars: STAMP.text.length };
  } else if (STAMP.q > 0) pg.notes.push('QR left off: not enough room on this paper.');
  return pg;
}

function scaleCheck(pg, opt){
  opt = opt || {};
  const len = opt.len || (pg.w - 2 * MARGIN >= 100 ? 100 : 50);
  const y = pg.h - MARGIN - 4, x = opt.x == null ? MARGIN : opt.x;
  Ln(pg, x, y, x + len, y, 0.35);
  for (let i = 0; i <= len; i += 10){ Ln(pg, x + i, y - (i % 50 === 0 ? 3.5 : 2), x + i, y + 1.5, 0.25); }
  Tx(pg, x, y - 5.2, opt.short ? 'SCALE CHECK: bar = ' + len + '.0 mm at 100% print' : 'SCALE CHECK: this bar must measure ' + len + '.0 mm. Print at 100% / Actual size.', 2.6, 'start', true);
  let bot = y - 8;   // lowest y free for content
  if (STAMP){ const q = qrFor(pg.w), nl = stampLines(pg).length + 2; bot = Math.min(bot, pg.h - MARGIN - Math.max(q ? q + 6 : 0, 16 + 3.5 * nl)); }
  return bot;
}

/* Short ticks on the four paper edges, on the tag's centre lines, so the sheet can be set out from tape measurements. */
function edgeTicks(pg){
  if (!pg.cen) return;
  const a = 5.5, b = 10, x = pg.cen.x, y = pg.cen.y;
  Ln(pg, x, a, x, b, 0.35); Ln(pg, x, pg.h - b, x, pg.h - a, 0.35);
  Ln(pg, a, y, b, y, 0.35); Ln(pg, pg.w - b, y, pg.w - a, y, 0.35);
}

function tagSheet(o){
  const pg = mkPage(o.W, o.H), c = o.size / CELLS(o.fam), qz = o.qz * c, bw = o.size + 2 * qz;
  const lab = o.labels ? Math.max(3, Math.min(6, c * 1.1)) : 0, bh = bw + lab;
  const bottom = scaleCheck(pg), availW = pg.w - 2 * MARGIN, availH = bottom - MARGIN;
  const max = DICTS[o.fam].codes.length;
  if (o.id0 + o.count > max) pg.notes.push('Family has IDs 0 to ' + (max - 1) + '. Count was cut.');
  const want = Math.max(0, Math.min(o.count, max - o.id0));
  if (bw > availW || bh > availH){ pg.notes.push('Tag plus white margin is ' + bw.toFixed(1) + ' mm and does not fit on this paper. Reduce the size.'); return pg; }
  const G = o.guides ? 10 : 0;   // cut lane between tags: two lines G mm apart, cut anywhere between them
  const cols = Math.max(1, Math.min(Math.floor((availW + G) / (bw + G)), want)), rowsFit = Math.max(1, Math.floor((availH + G) / (bh + G)));
  const fitN = Math.min(want, Math.floor((availW + G) / (bw + G)) * rowsFit), rows = Math.ceil(fitN / cols);
  if (fitN < want) pg.notes.push('Only ' + fitN + ' of ' + want + ' tags fit. Next sheet starts at ID ' + (o.id0 + fitN) + '.');
  const gw = cols * bw + (cols - 1) * G, gh = rows * bh + (rows - 1) * G;
  const gx = MARGIN + (availW - gw) / 2, gy = MARGIN + (availH - gh) / 2;
  for (let i = 0; i < fitN; i++){
    const cx = i % cols, cy = Math.floor(i / cols), x0 = gx + cx * (bw + G), y0 = gy + cy * (bh + G);
    addTag(pg, o.fam, o.id0 + i, x0 + qz, y0 + qz, o.size);
    if (o.labels) Tx(pg, x0 + bw / 2, y0 + bw + lab * 0.72, 'ID ' + (o.id0 + i), Math.min(3.2, lab * 0.7), 'middle');
  }
  if (G){   // each lane is a pair of lines G mm apart, running the full width or height of the grid
    const e = 3, g = 0.2, rowsUsed = Math.ceil(fitN / cols);
    for (let k = 1; k < cols; k++){ const xa = gx + k * bw + (k - 1) * G; Ln(pg, xa, gy - e, xa, gy + gh + e, g, 1); Ln(pg, xa + G, gy - e, xa + G, gy + gh + e, g, 1); }
    for (let k = 1; k < rowsUsed; k++){ const ya = gy + k * bh + (k - 1) * G; Ln(pg, gx - e, ya, gx + gw + e, ya, g, 1); Ln(pg, gx - e, ya + G, gx + gw + e, ya + G, g, 1); }
    if (cols > 1 || rowsUsed > 1) Tx(pg, pg.w / 2, gy + gh + e + 4.5, 'Cut anywhere between each pair of lines (' + G + ' mm lane)', 2.6, 'middle');
  }
  foot(pg, STAMP ? (fitN === 1 ? 'Tag ID ' + o.id0 : 'IDs ' + o.id0 + ' to ' + (o.id0 + fitN - 1) + ' (' + fitN + ' tags)') : o.fam + ' | tag ' + o.size + ' mm | cell ' + c.toFixed(2) + ' mm | margin ' + o.qz + ' cell');
  pg.info = { cell: c, block: bw, n: fitN };
  if (fitN === 1) pg.cen = { x: gx + bw / 2, y: gy + qz + o.size / 2 };
  return pg;
}

function stripSheet(o){
  const pg = mkPage(o.W, o.H), c = o.size / CELLS(o.fam), qz = o.qz * c, bw = o.size + 2 * qz;
  const bottom = scaleCheck(pg), availW = pg.w - 2 * MARGIN;
  const n = Math.max(2, Math.min(o.count, 8)), sp = o.spacing, total = (n - 1) * sp + bw;
  if (sp < bw){ pg.notes.push('Spacing is smaller than tag plus margin (' + bw.toFixed(1) + ' mm). Tags would overlap.'); return pg; }
  if (total > availW){ pg.notes.push('Strip needs ' + total.toFixed(0) + ' mm, paper gives ' + availW + ' mm. Cut spacing or size, or use landscape.'); return pg; }
  if (o.id0 + n > DICTS[o.fam].codes.length){ pg.notes.push('Not enough IDs in this family.'); return pg; }
  const cy = (MARGIN + bottom) / 2, x0 = pg.w / 2 - (n - 1) * sp / 2;
  for (let i = 0; i < n; i++){
    const cx = x0 + i * sp; addTag(pg, o.fam, o.id0 + i, cx - o.size / 2, cy - o.size / 2, o.size);
    if (o.labels) Tx(pg, cx, cy + o.size / 2 + qz + 4, 'ID ' + (o.id0 + i), 3, 'middle');
  }
  const dy = cy - o.size / 2 - qz - 6;
  for (let i = 0; i < n - 1; i++){
    const a = x0 + i * sp, b = a + sp;
    Ln(pg, a, dy, b, dy, 0.3); Ln(pg, a, dy - 2, a, dy + 2, 0.3); Ln(pg, b, dy - 2, b, dy + 2, 0.3);
    Tx(pg, (a + b) / 2, dy - 2.5, 'centre to centre ' + sp.toFixed(1) + ' mm (printed)', 3, 'middle', true);
  }
  foot(pg, o.fam + ' | tag ' + o.size + ' mm | IDs ' + o.id0 + ' to ' + (o.id0 + n - 1));
  pg.info = { cell: c, block: bw, n };
  return pg;
}

/* Photo mat: one tag in each corner, the middle left clear for a small object. IDs run TL, TR, BR, BL. */
function matSheet(o){
  const pg = mkPage(o.W, o.H), n = CELLS(o.fam), c = o.size / n, qz = o.qz * c, bw = o.size + 2 * qz;
  if (o.id0 + 4 > DICTS[o.fam].codes.length){ pg.notes.push('Not enough IDs in this family.'); return pg; }
  if (2 * bw + 40 > Math.min(o.W, o.H) - 2 * MARGIN){ pg.notes.push('Tags are too big for this paper. Reduce the size.'); return pg; }
  const xl = MARGIN + qz, xr = o.W - MARGIN - qz - o.size, yt = MARGIN + qz, yb = o.H - MARGIN - qz - o.size;
  const pos = [[xl, yt], [xr, yt], [xr, yb], [xl, yb]];
  pos.forEach((p, i) => {
    addTag(pg, o.fam, o.id0 + i, p[0], p[1], o.size);
    const top = i < 2;
    if (o.labels) Tx(pg, p[0] + o.size / 2, top ? p[1] + o.size + qz + 4 : p[1] - qz - 1.5, 'ID ' + (o.id0 + i), 3, 'middle');
  });
  const dx = xr - xl, dy = yb - yt, free = o.W - 2 * MARGIN - 2 * bw - 12, lx = MARGIN + bw + 6;
  scaleCheck(pg, { x: lx, len: free >= 112 ? 100 : 50, short: free < 112 });
  const q = STAMP ? Math.max(0, Math.min(STAMP.q, 28)) : 0;
  pg.sp = { q, max: Math.floor(free / CHW), lx, yb: o.H - MARGIN - 13.5, qx: MARGIN + bw + 6, qy: MARGIN + (bw - q) / 2 };
  const mt = 'Mat: ID ' + o.id0 + ' top left, ' + (o.id0 + 1) + ' top right, ' + (o.id0 + 2) + ' bottom right, ' + (o.id0 + 3) + ' bottom left | tag centres ' + dx.toFixed(1) + ' x ' + dy.toFixed(1) + ' mm';
  if (STAMP) foot(pg, mt); else Tx(pg, o.W / 2, o.H - MARGIN - 1, mt, 2.4, 'middle');
  pg.info = { cell: c, block: bw, n: 4, mat: { dx, dy, ids: [0, 1, 2, 3].map(i => o.id0 + i), pts: [[0, 0], [dx, 0], [dx, dy], [0, dy]] } };
  return pg;
}

function gaugeSheet(o){
  const pg = mkPage(o.W, o.H), c = o.size / CELLS(o.fam), qz = o.qz * c, half = o.size / 2 + qz;
  const bottom = scaleCheck(pg), cx = pg.w / 2, cy = (MARGIN + bottom) / 2, d = o.sd, S = o.sl + 2 * d;
  if (o.id0 >= DICTS[o.fam].codes.length){ pg.notes.push('ID is outside this family.'); return pg; }
  if (o.size + 2 * qz > bottom - MARGIN){ pg.notes.push('Tag plus margin is taller than the free paper. Reduce the size.'); return pg; }
  if (d < half + 35){ pg.notes.push('Stop line needs at least ' + Math.ceil(half + 35) + ' mm from the centre so the stick stays clear of the tag and the labels fit.'); return pg; }
  if (cx + d > pg.w - MARGIN - 10){ pg.notes.push('Stop line must be inside the paper: at most ' + Math.floor(cx - MARGIN - 10) + ' mm from the centre on this paper. Use A3 landscape.'); return pg; }
  addTag(pg, o.fam, o.id0, cx - o.size / 2, cy - o.size / 2, o.size);
  Tx(pg, cx, cy - o.size / 2 - qz - 3, 'ID ' + o.id0, 4, 'middle', true);
  const sw = o.sww;
  [-1, 1].forEach(s => {
    const x = cx + s * d, xe = s > 0 ? pg.w - MARGIN : MARGIN, mid = (x + xe) / 2, g0 = cx + s * half, gm = (g0 + x) / 2;
    Ln(pg, x, cy - sw / 2 - 8, x, cy + sw / 2 + 8, 0.5);
    Ln(pg, x, cy - sw / 2, xe, cy - sw / 2, 0.25); Ln(pg, x, cy + sw / 2, xe, cy + sw / 2, 0.25);
    Ln(pg, g0, cy, x, cy, 0.2, true);
    Tx(pg, x, cy - sw / 2 - 11, 'STICK END ON THIS LINE', 2.8, 'middle', true);
    Tx(pg, x, cy + sw / 2 + 14, 'stick ' + o.sl + ' x ' + sw + ' mm', 2.4, 'middle');
    Tx(pg, gm, cy - 2, 'centre to line', 2.2, 'middle'); Tx(pg, gm, cy - 5, d.toFixed(1) + ' mm', 2.6, 'middle', true);
    Tx(pg, gm, cy + 5, 'tag edge to line', 2.2, 'middle'); Tx(pg, gm, cy + 8.5, (d - o.size / 2).toFixed(1) + ' mm', 2.6, 'middle', true);
  });
  foot(pg, 'Stick gauge | ' + o.fam + ' | tag ' + o.size + ' mm | two sheets, stop lines facing, stick between: centre to centre = ' + o.sl + ' + 2 x ' + d + ' = ' + S + ' mm');
  pg.info = { cell: c, block: 2 * half, n: 1, S };
  pg.cen = { x: cx, y: cy };
  return pg;
}

function charucoSheet(o){
  const pg = mkPage(o.W, o.H), bottom = scaleCheck(pg), bwid = o.sx * o.sq, bhei = o.sy * o.sq;
  const need = Math.floor(o.sx * o.sy / 2);
  if (need > DICTS[o.fam].codes.length){ pg.notes.push('Board needs ' + need + ' IDs, family has ' + DICTS[o.fam].codes.length + '.'); return pg; }
  if (bwid > pg.w - 2 * MARGIN || bhei > bottom - MARGIN){ pg.notes.push('Board is ' + bwid + ' x ' + bhei + ' mm and does not fit. Reduce squares or size.'); return pg; }
  const x0 = (pg.w - bwid) / 2, y0 = MARGIN + (bottom - MARGIN - bhei) / 2; let id = 0;
  const m = o.sq * o.ratio;
  for (let r = 0; r < o.sy; r++) for (let cc = 0; cc < o.sx; cc++){
    const x = x0 + cc * o.sq, y = y0 + r * o.sq;
    if ((r + cc) % 2 === 0) R(pg, x, y, o.sq, o.sq, 'k');
    else { addTag(pg, o.fam, id, x + (o.sq - m) / 2, y + (o.sq - m) / 2, m); id++; }
  }
  foot(pg, 'ChArUco ' + o.sx + 'x' + o.sy + ' | square ' + o.sq + ' mm | marker ' + m.toFixed(1) + ' mm | ' + o.fam + ' | OpenCV (squaresX, squaresY) = (' + o.sx + ', ' + o.sy + ')');
  return pg;
}

function checkerSheet(o){
  const pg = mkPage(o.W, o.H), bottom = scaleCheck(pg), bwid = o.cols * o.sq, bhei = o.rows * o.sq;
  if (bwid > pg.w - 2 * MARGIN || bhei > bottom - MARGIN){ pg.notes.push('Board is ' + bwid + ' x ' + bhei + ' mm and does not fit.'); return pg; }
  const x0 = (pg.w - bwid) / 2, y0 = MARGIN + (bottom - MARGIN - bhei) / 2;
  for (let r = 0; r < o.rows; r++) for (let c = 0; c < o.cols; c++) if ((r + c) % 2 === 0) R(pg, x0 + c * o.sq, y0 + r * o.sq, o.sq, o.sq, 'k');
  foot(pg, 'Checkerboard ' + o.cols + 'x' + o.rows + ' squares | square ' + o.sq + ' mm | OpenCV inner corners (' + (o.cols - 1) + ', ' + (o.rows - 1) + ')');
  return pg;
}

function barSheet(o){
  const pg = mkPage(o.W, o.H), bottom = scaleCheck(pg), seg = o.len / o.segs, hh = 20;
  if (o.len > pg.w - 2 * MARGIN){ pg.notes.push('Bar is longer than the paper width.'); return pg; }
  const x0 = (pg.w - o.len) / 2, y0 = (MARGIN + bottom) / 2 - hh / 2;
  for (let i = 0; i < o.segs; i++) if (i % 2 === 0) R(pg, x0 + i * seg, y0, seg, hh, 'k');
  Ln(pg, x0, y0, x0 + o.len, y0, 0.3); Ln(pg, x0, y0 + hh, x0 + o.len, y0 + hh, 0.3);
  Ln(pg, x0, y0, x0, y0 + hh, 0.3); Ln(pg, x0 + o.len, y0, x0 + o.len, y0 + hh, 0.3);
  for (let i = 0; i <= o.segs; i++){ Ln(pg, x0 + i * seg, y0 + hh, x0 + i * seg, y0 + hh + 3, 0.25); if (o.segs <= 20 || i % 5 === 0) Tx(pg, x0 + i * seg, y0 + hh + 7, (i * seg).toFixed(seg % 1 ? 1 : 0), 2.6, 'middle'); }
  Tx(pg, pg.w / 2, y0 - 4, 'Scale bar ' + o.len + ' mm, ' + o.segs + ' segments of ' + seg.toFixed(2) + ' mm', 3.2, 'middle', true);
  return pg;
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const f3 = n => String(+n.toFixed(3));
function toSVG(pg, preview){
  let s = '<svg xmlns="http://www.w3.org/2000/svg" ' + (preview ? '' : 'width="' + pg.w + 'mm" height="' + pg.h + 'mm" ') + 'viewBox="0 0 ' + pg.w + ' ' + pg.h + '" font-family="Helvetica, Arial, sans-serif">';
  s += '<rect width="' + pg.w + '" height="' + pg.h + '" fill="#fff"/><g shape-rendering="crispEdges">';
  for (const it of pg.items){
    if (it.t === 'r') s += '<rect x="' + f3(it.x) + '" y="' + f3(it.y) + '" width="' + f3(it.w) + '" height="' + f3(it.h) + '" fill="' + (it.f === 'k' ? '#000' : '#fff') + '"/>';
  }
  s += '</g><g shape-rendering="geometricPrecision">';
  for (const it of pg.items){
    if (it.t === 'l') s += '<line x1="' + f3(it.x1) + '" y1="' + f3(it.y1) + '" x2="' + f3(it.x2) + '" y2="' + f3(it.y2) + '" stroke="' + (it.g ? '#999' : '#000') + '" stroke-width="' + it.w + '"/>';
    else if (it.t === 't') s += '<text x="' + f3(it.x) + '" y="' + f3(it.y) + '" font-size="' + it.z + '" text-anchor="' + it.a + '"' + (it.b ? ' font-weight="bold"' : '') + ' fill="#000">' + esc(it.s) + '</text>';
  }
  return s + '</g></svg>';
}

function pdfContent(pg){
  const k = 72 / 25.4, H = pg.h * k; let c = '', fill = null;
  for (const it of pg.items){
    if (it.t === 'r'){ const g = it.f === 'k' ? '0' : '1'; if (fill !== g){ c += g + ' g\n'; fill = g; } c += f3(it.x * k) + ' ' + f3(H - (it.y + it.h) * k) + ' ' + f3(it.w * k) + ' ' + f3(it.h * k) + ' re f\n'; }
    else if (it.t === 'l') c += (it.g ? '0.6' : '0') + ' G ' + f3(it.w * k) + ' w ' + f3(it.x1 * k) + ' ' + f3(H - it.y1 * k) + ' m ' + f3(it.x2 * k) + ' ' + f3(H - it.y2 * k) + ' l S\n';
    else if (it.t === 't'){
      const txt = it.s.replace(/[^\x20-\x7e]/g, '-').replace(/[\\()]/g, '\\$&'), w = txt.length * it.z * (it.b ? 0.56 : 0.52);
      const x = it.a === 'middle' ? it.x - w / 2 : it.a === 'end' ? it.x - w : it.x;
      c += '0 g BT /' + (it.b ? 'F2' : 'F1') + ' ' + f3(it.z * k) + ' Tf ' + f3(x * k) + ' ' + f3(H - it.y * k) + ' Td (' + txt + ') Tj ET\n'; fill = '0';
    }
  }
  return c;
}
function toPDF(pgs){
  pgs = Array.isArray(pgs) ? pgs : [pgs];
  const k = 72 / 25.4, o = [], n = pgs.length;   // objects: 1 catalog, 2 pages, 3-4 fonts, then page + content per sheet
  o[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  o[2] = '<< /Type /Pages /Kids [' + pgs.map((_, i) => (5 + 2 * i) + ' 0 R').join(' ') + '] /Count ' + n + ' >>';
  o[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  o[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
  pgs.forEach((pg, i) => {
    const c = pdfContent(pg);
    o[5 + 2 * i] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + f3(pg.w * k) + ' ' + f3(pg.h * k) + '] /Contents ' + (6 + 2 * i) + ' 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>';
    o[6 + 2 * i] = '<< /Length ' + c.length + ' >>\nstream\n' + c + 'endstream';
  });
  const last = 4 + 2 * n;
  let out = '%PDF-1.4\n', off = [];
  for (let i = 1; i <= last; i++){ off[i] = out.length; out += i + ' 0 obj\n' + o[i] + '\nendobj\n'; }
  const xr = out.length; out += 'xref\n0 ' + (last + 1) + '\n0000000000 65535 f \n';
  for (let i = 1; i <= last; i++) out += String(off[i]).padStart(10, '0') + ' 00000 n \n';
  return out + 'trailer\n<< /Size ' + (last + 1) + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF\n';
}

/* ---- sizing maths ---- */
const gsd = (alt, sw, iw, fl) => alt * 1000 * sw / (fl * iw);                 // mm per pixel
const maxAlt = (cellMm, ppc, sw, iw, fl) => cellMm / ppc * fl * iw / (sw * 1000); // metres
const STD = [20, 25, 30, 40, 50, 60, 75, 100, 120, 150, 200, 250];

/* ---- object layout (cars are just one preset) ---- */
function carLayout(o){
  // Small practical set: 2-4 ground tags (diagonal corners first), one tag on the top surface, one on a mid-height surface (roof and bonnet on a car).
  // Ground tags fix scale and rotation of the ground plane; the top and mid tags give each height its own scale.
  const X = o.L + 2 * o.g, Y = o.W + 2 * o.g, r1 = v => Math.round(v * 10) / 10;
  const gpos = [[0, 0], [X, Y], [X, 0], [0, Y]].slice(0, Math.max(2, Math.min(4, o.ng || 2)));
  const ground = {}; let id = 0;
  gpos.forEach(p => { ground[id++] = p; });
  const planes = { ground: { z_mm: 0, markers: ground, bounds: [[o.g, o.g], [o.g + o.L, o.g + o.W]] } };
  if (o.roof) planes.top = { z_mm: o.H, markers: { [id++]: [r1(o.g + o.L * 0.5), r1(o.g + o.W * 0.5)] }, bounds: [[o.g, o.g], [o.g + o.L, o.g + o.W]] };
  if (o.bonnet) planes.mid = { z_mm: o.Hb, markers: { [id++]: [r1(o.g + o.L * 0.15), r1(o.g + o.W * 0.5)] }, bounds: [[o.g, o.g], [o.g + o.L, o.g + o.W]] };
  return { X, Y, planes, total: id };
}
  /* ---------- view ---------- */
  const { esc: wesc, row } = WT;
  const fmt = (v, d) => (isFinite(v) ? v.toLocaleString('en-AU', { maximumFractionDigits: d, minimumFractionDigits: 0 }) : '–');
  const PRESETS = {
    'DJI Neo 2 (1/2-inch 12 MP, estimated focal)': [6.4, 4000, 3000, 3.05],
    'Galaxy S25 Ultra main, default 12.5 MP': [9.8, 4080, 3060, 6.5],
    'Galaxy S25 Ultra main, 200 MP mode': [9.8, 16320, 12240, 6.5],
    '1-inch 20 MP, f 8.8 mm (Phantom 4 Pro class)': [13.2, 5472, 3648, 8.8],
    '4/3 20 MP wide, f 12.3 mm (Mavic 3 class)': [17.3, 5280, 3956, 12.3],
    'Canon EOS 70D, 24 mm lens': [22.5, 5472, 3648, 24],
    Custom: null,
  };
  const AUTOFAM = 'Auto (recommended)';
  const DEF = { preset: Object.keys(PRESETS)[0], sw: '6.4', iw: '4000', ih: '3000', fl: '3.05', alt: '10', fam: AUTOFAM, auto: true, stamp: true, mkmax: '', qrs: '60', ppc: '4', qz: '1',
    subh: '1450', mkmm: '200', mkpx: '', mode: 'full', gsz: '40', gcnt: '10', stk: false, mdist: '0.8', paper: 'A3', job: '', objn: '', purp: '', note: '', qlay: true, tsz: '200', id0: '0', cnt: '1', sp: '260', sl: '1000', sd: '170', sww: '42',
    csx: '5', csy: '7', csq: '40', cr: '0.75', kc: '9', kr: '5', bl: '250', bs: '10', lab: true, cut: true,
    cl: '4400', cw: '1800', ch: '1450', cbh: '900', cg: '700', ctag: '150', ng: '2', obj: 'Custom (any object)', croof: true, cbon: true, tab: 'size' };
  const TABS = [{ key: 'size', label: 'Size' }, { key: 'sheets', label: 'Sheets' }, { key: 'layout', label: 'Layout' }, { key: 'script', label: 'Script' }, { key: 'which', label: 'Which marker' }];
  const CHECKS = ['lab', 'cut', 'croof', 'cbon', 'auto', 'stamp', 'qlay', 'stk'];
  const SHEET_IDS = ['mode', 'gsz', 'gcnt', 'stk', 'mdist', 'paper', 'tsz', 'id0', 'cnt', 'sp', 'sl', 'sd', 'sww', 'csx', 'csy', 'csq', 'cr', 'kc', 'kr', 'bl', 'bs'];

  function download(name, data, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  async function markers() {
    WT.setHeader('Fiducial markers', true);
    const D = await WT.load('data/markers/dicts.json');
    const SCR = await WT.load('data/markers/rectify_script.json');
    const OBJ = await WT.load('data/markers/objects.json');
    DICTS = D;
    const st = Object.assign({}, DEF, WT.store.get('markers', {}));
    if (!['A2', 'A3', 'A4', 'A5'].includes(st.paper)) st.paper = 'A3';   // older saves held a paper size with orientation
    if (st.mode === 'gauge') { st.mode = 'full'; st.stk = true; }
    if (!['full', 'mat', 'grid', 'strip', 'charuco', 'checker', 'bar'].includes(st.mode)) st.mode = 'full';
    const fams = [AUTOFAM].concat(Object.keys(D));
    const opt = (list, v) => list.map((x) => `<option${x === v ? ' selected' : ''}>${wesc(x)}</option>`).join('');
    const tfield = (id, label) => `<label data-f="${id}">${label}<input id="mk-${id}" type="text" maxlength="60"></label>`;
    const field = (id, label, extra) => `<label data-f="${id}">${label}<input id="mk-${id}" inputmode="decimal" ${extra || ''}></label>`;
    WT.$view.innerHTML = `<p class="intro">Printable AprilTag, ArUco, ChArUco, checkerboard and scale-bar sheets at true size, a size rule for your camera, a layout for any object and a script to correct perspective.</p>
      <form class="calc" onsubmit="return false">
        <label>Camera preset<select id="mk-preset">${opt(Object.keys(PRESETS), st.preset)}</select></label>
        <div class="row2">${field('sw', 'Sensor width (mm)')}${field('fl', 'Focal length, real (mm)')}</div>
        <div class="row2">${field('iw', 'Image width (px)')}${field('ih', 'Image height (px)')}</div>
        <div class="row2">${field('alt', 'Altitude above marker plane (m)')}${field('ppc', 'Target px per cell')}</div>
        <div class="row2"><label>Marker family<select id="mk-fam">${opt(fams, st.fam)}</select></label>${field('qz', 'White margin (cells)')}</div>
      </form>
      <p class="foot" style="margin-top:6px">Preset values are approximate. The Neo 2 focal length is worked out from its 1/2-inch sensor and 16.5 mm equivalent. Use the measure box in Size to get the true figure from one photo.</p>
      ${WT.chips(TABS, st.tab)}
      <div id="mk-size" data-t="size">
        <p class="intro">A marker needs about <b id="mk-rule">4</b> px per cell to detect reliably. 3 px is the floor. In OpenCV tests (blur, noise, JPEG, mild tilt) AprilTag 36h11 and ArUco 4x4 read 100% from 3.5 to 4 px, and began failing below about 2.5.</p>
        <div class="out" id="mk-stats"></div>
        <h3 class="sub">Largest altitude per print size</h3>
        <table class="tbl" id="mk-table"></table>
        <h3 class="sub">Measure your real focal length</h3>
        <p class="foot" style="margin-top:0">Photograph a printed tag of known size at the altitude above, run the script with <b>--detect-only</b> and enter its side in pixels.</p>
        <form class="calc" onsubmit="return false"><div class="row2">${field('mkmm', 'Tag outer side printed (mm)')}${field('mkpx', 'Side measured (px)')}</div></form>
        <p class="foot" id="mk-meas" style="margin-top:4px"></p><button class="btn" id="mk-use" type="button">Use this focal length</button>
        <h3 class="sub">Height above the marker plane</h3>
        <form class="calc" onsubmit="return false">${field('subh', 'Height of what you will trace (mm)')}</form>
        <p class="foot" id="mk-par" style="margin-top:4px"></p><p class="foot" id="mk-wide"></p>
      </div>
      <div id="mk-sheets" data-t="sheets" hidden>
        <form class="calc" onsubmit="return false">
          <div class="row2"><label>Sheet type<select id="mk-mode">${[['full', 'Large tag, one per sheet'], ['mat', 'Photo mat (tags in the corners)'], ['grid', 'Cut-out tags (several per sheet)']].map((o) => `<option value="${o[0]}"${o[0] === st.mode ? ' selected' : ''}>${o[1]}</option>`).join('')}<optgroup label="Other sheets">${[['strip', 'Fixed-spacing strip'], ['charuco', 'ChArUco board'], ['checker', 'Checkerboard'], ['bar', 'Scale bar']].map((o) => `<option value="${o[0]}"${o[0] === st.mode ? ' selected' : ''}>${o[1]}</option>`).join('')}</optgroup></select></label>
            <label>Paper<select id="mk-paper"><option value="A5">A5</option><option value="A4">A4</option><option value="A3">A3</option><option value="A2">A2</option></select></label></div>
          <div class="row2" data-m="grid">${field('gsz', 'Tag size (mm)')}${field('gcnt', 'Tags on the sheet')}</div>
          <label class="inline" data-m="grid"><input id="mk-cut" type="checkbox"> Cut lines: 10 mm lane between tags</label>
          <div class="row2"><span data-m="full strip" style="flex:1">${field('cnt', 'Number of sheets')}</span><span data-q="1" style="flex:1">${tfield('job', 'Job name')}</span></div>
          <div class="row2" data-m="strip">${field('sp', 'Centre spacing (mm)')}</div>
          <div class="row2" data-m="charuco">${field('csx', 'Squares across')}${field('csy', 'Squares down')}</div>
          <div class="row2" data-m="charuco checker">${field('csq', 'Square (mm)')}<span data-m="charuco" style="flex:1">${field('cr', 'Marker / square')}</span></div>
          <div class="row2" data-m="checker">${field('kc', 'Columns')}${field('kr', 'Rows')}</div>
          <div class="row2" data-m="bar">${field('bl', 'Bar length (mm)')}${field('bs', 'Segments')}</div>
          <details data-q="1"><summary>Job details (for the QR)</summary>
            <div class="row2">${tfield('objn', 'Object')}${tfield('purp', 'Purpose')}</div>
            <div class="row2">${tfield('note', 'Note for the QR')}</div>
            <label class="inline"><input id="mk-qlay" type="checkbox"> Include the Layout tab's tag positions in the QR</label>
          </details>
          <details><summary>Advanced</summary>
            <div class="row2"><label class="inline"><input id="mk-auto" type="checkbox"> Auto: family and tag size</label><label class="inline"><input id="mk-stamp" type="checkbox"> Print settings and QR</label></div>
            <div class="row2"><span data-m="full grid strip mat" data-tsz="1" style="flex:1">${field('tsz', 'Tag size, outer black (mm)')}</span><span data-m="full grid strip mat" style="flex:1">${field('id0', 'First ID')}</span></div>
            <div class="row2"><span data-m="strip mat" style="flex:1">${field('mkmax', 'Or max tag block (mm), optional')}</span>${field('qrs', 'QR size (mm, 0 = off)')}</div>
            <label class="inline" data-m="full"><input id="mk-stk" type="checkbox"> Stick stop lines (42 mm timber gauge, landscape)</label>
            <div class="row2" data-m="gauge">${field('sl', 'Stick length (mm)')}${field('sd', 'Tag centre to stop line (mm)')}</div>
            <div class="row2" data-m="gauge">${field('sww', 'Stick width (mm)')}</div>
            <div class="row2" data-m="mat">${field('mdist', 'Camera distance (m)')}</div>
            <div class="row2"><label class="inline" data-m="full grid strip mat"><input id="mk-lab" type="checkbox"> ID labels</label>
              <button class="btn" id="mk-fit" type="button" data-m="strip">Largest tag that fits</button></div>
          </details>
        </form>
        <p class="foot" id="mk-sst"></p>
        <div class="mk-prev" id="mk-prev"></div>
        <label data-pg="1" hidden>Sheet shown<select id="mk-pgsel"></select></label>
        <div class="row2" style="margin-top:10px"><button class="btn" id="mk-pdf" type="button">Download PDF (true size)</button><button class="btn" id="mk-svg" type="button">Download SVG (sheet shown)</button></div>
        <button class="btn" id="mk-matjson" type="button" data-m="mat" style="margin-top:8px">Download layout.json for this mat</button>
        <p class="foot">Print at 100% / Actual size with page scaling off. Then measure the scale-check bar at the foot of the sheet: it must read 100.0 mm (50 mm on A5). If not, fix the print scale before trusting any size or spacing.</p>
      </div>
      <div id="mk-layout" data-t="layout" hidden>
        <form class="calc" onsubmit="return false">
          <label>Object<select id="mk-obj"></select></label>
          <div class="row2">${field('cl', 'Length (mm)')}${field('cw', 'Width (mm)')}</div>
          <div class="row2">${field('ch', 'Top height (mm)')}${field('cbh', 'Mid height, e.g. bonnet (mm)')}</div>
          <div class="row2">${field('cg', 'Ground tag to object edge (mm)')}${field('ctag', 'Tag size (mm)')}</div>
          <div class="row2"><label>Ground tags<select id="mk-ng"><option>2</option><option>3</option><option>4</option></select></label>
            <label class="inline"><input id="mk-croof" type="checkbox"> Top tag</label><label class="inline"><input id="mk-cbon" type="checkbox"> Mid tag</label></div>
        </form>
        <p class="foot" id="mk-lobj"></p>
        <p class="foot" id="mk-lsz"></p>
        <div class="mk-prev" id="mk-lprev"></div>
        <p class="foot">Markers drawn at 3× real size. Millimetres, origin at the centre of ID 0, x along the length, y across it. Black = ground, orange = top, blue = mid.</p>
        <table class="tbl" id="mk-ltab"></table>
        <div class="row2" style="margin-top:10px"><button class="btn" id="mk-json" type="button">Download layout.json</button><button class="btn" id="mk-tosh" type="button">Make sheets for these IDs</button></div>
        <h3 class="sub">How to place them</h3>
        <div class="notes"><p><b>Ground tags (lowest IDs):</b> two on opposite corners fix scale and rotation. Add a third or fourth only if you want a check. Measure the centre-to-centre distance between them (a stick or the stick gauge sheets) and put it in layout.json.</p>
        <p><b>Stick gauge:</b> two A3 sheets with printed stop lines. Lay them stop lines facing with a stick of known length between, ends on the lines. Centre to centre = stick + 2 × printed distance. Pass it to the script with <b>--pair</b> as an independent scale check.</p>
        <p><b>Top and mid tags:</b> each sits on its own height, so it gets its own scale. The top surface is magnified by <b id="mk-mag">8%</b> and the mid one by <b id="mk-magb">5%</b> at this altitude. Use <b>--plane top</b> or <b>--plane mid</b> to measure on that surface. Tape each tag flat, not on a curve. On a car: top = roof, mid = bonnet.</p>
        <p><b>Flight:</b> fly straight down, the object near the image centre, markers well inside the frame, camera level.</p></div>
      </div>
      <div id="mk-script" data-t="script" hidden>
        <p class="intro">Python with OpenCV 4.7 or newer: <b>pip install opencv-contrib-python numpy</b>. Finds the markers, reports each tag's px per cell, fits the plane in layout.json and writes a top-down image at a set px per mm. 4+ tags on a plane give a full perspective fit, 2 or 3 give scale and rotation only (camera near straight down), and a single top or mid tag sets that surface's scale. Use <b>--plane top</b> or <b>--plane mid</b> to measure on those surfaces. With five or more markers it prints a leave-one-out error in mm.</p>
        <div class="cmdbox"><span class="cmd">python marker_rectify.py photo.jpg --detect-only --dict "AprilTag 36h11"</span></div>
        <div class="cmdbox"><span class="cmd">python marker_rectify.py photo.jpg --layout layout.json --plane ground --px-per-mm 1 --out top_down.png --pair 20,21,1340</span></div>
        <div class="row2"><button class="btn" id="mk-dlpy" type="button">Download script</button><button class="btn" id="mk-cppy" type="button">Copy script</button></div>
        <p class="foot" id="mk-pym"></p>
        <pre class="work" id="mk-src" style="white-space:pre;overflow:auto;max-height:360px;margin-top:8px"></pre>
      </div>
      <div id="mk-which" data-t="which" hidden>
        <div class="warn"><b>Default: AprilTag 36h11.</b> Metashape Pro 2.2+ detects AprilTags, RealityCapture reads square AprilTags, OpenCV reads it as DICT_APRILTAG_36h11. 587 IDs, high Hamming distance (few false IDs). 8 cells wide. For the smallest prints read by OpenCV only, use ArUco 4x4_50 (6 cells).</div>
        <table class="tbl wrapl"><thead><tr><th>Family</th><th>Cells</th><th>Read by / use</th></tr></thead><tbody>
          <tr><td>AprilTag 36h11</td><td>8</td><td>OpenCV, apriltag lib, Metashape Pro 2.2+, RealityCapture. Best long-term support.</td></tr>
          <tr><td>AprilTag 25h9, 16h5</td><td>7, 6</td><td>Smaller print, weaker error rejection. Check IDs against your list.</td></tr>
          <tr><td>ArUco 4x4, 5x5, 6x6</td><td>6, 7, 8</td><td>OpenCV and robotics stacks. Not in Metashape's list. 4x4 survives downscaling best.</td></tr>
          <tr><td>ChArUco</td><td>grid</td><td>OpenCV lens calibration. Not for scene scale.</td></tr>
          <tr><td>Coded circular</td><td>n/a</td><td>Metashape and RealityCapture. Print from their own generators.</td></tr>
          <tr><td>Checkerboard, scale bar</td><td>n/a</td><td>Print-scale sanity check. No ID.</td></tr></tbody></table>
        <p class="foot">Metashape marker detection is Pro only. One RealityCapture user reported 36h11 IDs differing from their own AprilTag library's, so print two or three and compare IDs between tools before relying on them. In OpenCV the corner order of AprilTag dictionaries differs from the ArUco order. Checked Dec 2026: Agisoft Metashape expert manual (AprilTag detection), RealityCapture Detect Markers help, OpenCV ArUco docs.</p>
      </div>`;

    const $ = (id) => WT.$view.querySelector('#mk-' + id);
    const num = (id) => parseFloat($(id).value);
    Object.keys(DEF).forEach((k) => { const el = $(k); if (!el) return; if (CHECKS.includes(k)) el.checked = !!st[k]; else if (k !== 'tab') el.value = st[k]; });
    $('src').textContent = SCR.src;
    $('obj').innerHTML = ['Custom (any object)'].concat(OBJ.items.map((x) => x.name)).map((n) => `<option>${wesc(n)}</option>`).join('');
    $('obj').value = st.obj; if ($('obj').value !== st.obj) $('obj').value = 'Custom (any object)';
    const camRaw = () => ({ sw: num('sw'), iw: num('iw'), ih: num('ih'), fl: num('fl'), alt: num('alt'), ppc: num('ppc'), qz: num('qz') });
    // Auto family: AprilTag 36h11 unless the tag is so small that only the 6-cell ArUco 4x4 reaches 3 px per cell.
    function famFor(size) {
      const v = $('fam').value; if (v !== AUTOFAM) return v;
      const r = camRaw(), g = gsd(r.alt, r.sw, r.iw, r.fl);
      return size > 0 && isFinite(g) && size / 8 / g < 3 && size / 6 / g >= 3 ? 'ArUco 4x4_50' : 'AprilTag 36h11';
    }
    const cam = () => Object.assign(camRaw(), { fam: famFor(null) });
    const cells = () => CELLS(famFor(null));
    let curSheet = null, curLayout = null, mkFl = null, curFam = 'AprilTag 36h11';

    function save() {
      Object.keys(DEF).forEach((k) => { const el = $(k); if (!el) return; st[k] = CHECKS.includes(k) ? el.checked : el.value; });
      WT.store.set('markers', st);
    }
    function showTab(k) {
      st.tab = k; WT.$view.querySelectorAll('[data-t]').forEach((e) => { e.hidden = e.dataset.t !== k; });
      WT.$view.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-selected', c.dataset.k === k)); save();
    }
    WT.$view.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => showTab(c.dataset.k)));

    function renderSize() {
      const c = cam(), g = gsd(c.alt, c.sw, c.iw, c.fl), n = cells();
      if (![c.sw, c.iw, c.ih, c.fl, c.alt, c.ppc].every((v) => v > 0)) return;
      $('rule').textContent = c.ppc;
      $('stats').innerHTML = row('Ground sample distance', `<b class="acc">${fmt(g, 2)} mm / px</b>`, 'hl') + row('One frame covers', `${fmt(g * c.iw / 1000, 1)} × ${fmt(g * c.ih / 1000, 1)} m`) +
        row(`Smallest tag at ${c.ppc} px/cell`, `${fmt(g * n * c.ppc, 0)} mm`) + row('Floor, 3 px/cell', `${fmt(g * n * 3, 0)} mm`);
      const a3 = Math.floor((297 - 2 * MARGIN) / (1 + 2 * c.qz / n)), sizes = [a3, 150, 100, 75, 50, 40, 30, 25, 20];
      $('table').innerHTML = `<thead><tr><th>Tag mm</th><th>Max alt @${c.ppc}</th><th>Max alt @3</th><th>px/cell @${fmt(c.alt, 0)} m</th></tr></thead><tbody>` +
        sizes.map((s, i) => { const cm = s / n, p = cm / g, cls = p >= c.ppc ? 'ok' : p >= 3 ? 'amb' : 'bad';
          return `<tr><td>${s}${i === 0 ? ' <small>A3 wide</small>' : ''}</td><td>${fmt(maxAlt(cm, c.ppc, c.sw, c.iw, c.fl), 1)} m</td><td>${fmt(maxAlt(cm, 3, c.sw, c.iw, c.fl), 1)} m</td><td class="${cls}">${fmt(p, 1)}</td></tr>`; }).join('') + '</tbody>';
      const hh = num('subh'), H = c.alt * 1000;
      $('par').innerHTML = hh >= H ? '<span class="bad">Subject is taller than the altitude.</span>' : `Something ${fmt(hh, 0)} mm above the marker plane looks <b>${fmt((H / (H - hh) - 1) * 100, 1)}% larger</b> at ${fmt(c.alt, 1)} m. Put markers at that level, or fly higher with a longer lens.`;
      const fov = 2 * Math.atan(c.sw / (2 * c.fl)) * 180 / Math.PI;
      $('wide').textContent = `Horizontal field of view from these numbers: ${fmt(fov, 0)}°.` + (fov > 90 ? ' Very wide: edges are stretched and straight lines bend. Keep the car central and calibrate the lens before trusting mm accuracy.' : '');
      const mm = num('mkmm'), px = num('mkpx');
      if (mm > 0 && px > 0) { const gg = mm / px; mkFl = c.alt * 1000 * c.sw / (gg * c.iw); $('meas').innerHTML = `Measured <b>${fmt(gg, 2)} mm/px</b> at ${fmt(c.alt, 1)} m, which implies a real focal length of <b>${fmt(mkFl, 2)} mm</b> (panel says ${fmt(c.fl, 2)}). Lens distortion and tilt bias this; use a tag near the centre.`; }
      else { mkFl = null; $('meas').textContent = 'Waiting for a measured side in pixels.'; }
    }
    const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const camShort = () => { const p = $('preset').value; return p === 'Custom' ? '' : p.split(/ \(|, /)[0]; };
    const TAGM = ['full', 'grid', 'strip', 'gauge', 'mat'];
    const LAND = ['mat', 'strip'];   // sheets that suit a wide page; the rest take a tall one. The user only picks A3 or A4.
    const PK = { A2: ['420x594', '594x420'], A3: ['297x420', '420x297'], A4: ['210x297', '297x210'], A5: ['148x210', '210x148'] };
    const pkFor = (paper, m) => PK[paper][LAND.includes(m) || (m === 'full' && $('stk').checked) ? 1 : 0];
    let curPages = [];
    function readSheet(pk, auto) {
      const [W, H] = pk.split('x').map(Number), raw = camRaw(), m = $('mode').value, qz = raw.qz;
      let size = m === 'grid' ? num('gsz') : num('tsz'), mx = m === 'grid' ? 0 : num('mkmax');
      if (auto && ['grid', 'strip', 'gauge', 'mat'].includes(m) && mx > 0) {   // user fixed the footprint: work the tag size back from it
        let f = famFor(mx / (1 + 2 * qz / 8)); size = Math.floor(mx / (1 + 2 * qz / CELLS(f)));
        f = famFor(size); size = Math.floor(mx / (1 + 2 * qz / CELLS(f)));
      }
      const fam = TAGM.includes(m) ? famFor(m === 'full' && auto ? 250 : size) : famFor(num('csq') * num('cr'));
      return { W, H, fam, qz, size, id0: Math.round(num('id0')), count: Math.round(num(m === 'grid' ? 'gcnt' : 'cnt')), spacing: num('sp'), sl: num('sl'), sd: num('sd'), sww: num('sww'),
        labels: $('lab').checked, guides: $('cut').checked, sx: Math.round(num('csx')), sy: Math.round(num('csy')), sq: num('csq'), ratio: num('cr'), cols: Math.round(num('kc')), rows: Math.round(num('kr')), len: num('bl'), segs: Math.round(num('bs')) };
    }
    function stampLinesFor(o, m, pk, ctx) {
      const raw = camRaw(); if (m === 'mat') raw.alt = num('mdist') || 0.8;
      const g = gsd(raw.alt, raw.sw, raw.iw, raw.fl), cs = camShort(), paper = $('paper').value;
      const a = TAGM.includes(m) ? `SETTINGS: ${o.fam} | tag ${o.size} mm | cell ${(o.size / CELLS(o.fam)).toFixed(2)} mm | margin ${o.qz} cell`
        : m === 'charuco' ? `SETTINGS: ChArUco ${o.sx}x${o.sy} | square ${o.sq} mm | marker ${(o.sq * o.ratio).toFixed(1)} mm | ${o.fam}`
        : m === 'checker' ? `SETTINGS: checkerboard ${o.cols}x${o.rows} | square ${o.sq} mm` : `SETTINGS: scale bar ${o.len} mm | ${o.segs} segments`;
      const jb = ($('job').value || '').trim(), sh = m === 'full' ? ` | sheet ${ctx.i + 1} of ${ctx.N}, ID ${o.id0}` : '';
      return [a, `${paper} | printed ${today()} | ${m === 'mat' ? 'camera ' : 'planned for '}${cs ? cs + ', ' : ''}${fmt(raw.alt, m === 'mat' ? 2 : 1)} m = ${fmt(g, 2)} mm/px${sh}${ctx.stk ? ' | stick ' + o.sl + ' mm, stops ' + o.sd + ' mm' : ''}`].concat(jb ? ['JOB: ' + jb] : []);
    }
    function layoutText(m, pg) {
      if (m === 'mat' && pg.info && pg.info.mat) { const t = pg.info.mat; return 'mat tags (mm, origin = centre of ID ' + t.ids[0] + ', x right, y down): ' + t.ids.map((id, k) => id + ' at ' + fmt(t.pts[k][0], 1) + ',' + fmt(t.pts[k][1], 1)).join('; '); }
      if (!$('qlay').checked || !curLayout || ['mat', 'grid'].includes(m)) return '';
      const ob = $('obj').value === 'Custom (any object)' ? 'object' : $('obj').value;
      const pl = Object.keys(curLayout.planes).map((k) => { const P = curLayout.planes[k]; return k + ' z=' + P.z_mm + ': ' + Object.keys(P.markers).map((id) => id + ' at ' + fmt(P.markers[id][0], 0) + ',' + fmt(P.markers[id][1], 0)).join('; '); });
      return 'layout (mm, origin = centre of ID 0, x along length, y across): ' + ob + ' ' + num('cl') + ' x ' + num('cw') + ' x ' + num('ch') + ' high; ' + pl.join(' | ') + '; ground tag size ' + num('ctag') + ' mm';
    }
    function payloadText(o, m, pk, pg, ctx) {
      if (m === 'mat' && pg.info && pg.info.mat) {   // short: this sits on a sheet with an object on it
        const t = pg.info.mat, jb = ($('job').value || '').trim().slice(0, 24);
        return ['WTM1', 'mat', o.fam, 'tag=' + o.size, 'ids=' + t.ids[0] + '-' + t.ids[3], 'dx=' + fmt(t.dx, 1), 'dy=' + fmt(t.dy, 1), $('paper').value].concat(jb ? [jb] : []).join(';');
      }
      const raw = camRaw(), g = gsd(raw.alt, raw.sw, raw.iw, raw.fl), L = [];
      const kv = [['job', $('job').value], ['object', $('objn').value], ['purpose', $('purp').value], ['note', $('note').value]].filter((x) => (x[1] || '').trim()).map((x) => x[0] + '=' + x[1].trim());
      L.push('WTM1 ' + (kv.length ? kv.join('; ') : 'Workshop Toolkit fiducial sheet'));
      const a = [m === 'charuco' || TAGM.includes(m) ? o.fam : m];
      if (TAGM.includes(m)) a.push('tag=' + o.size + 'mm', 'cell=' + (o.size / CELLS(o.fam)).toFixed(2) + 'mm', 'margin=' + o.qz + 'cell');
      a.push('sheet=' + m, 'paper=' + $('paper').value, 'n=' + (ctx.i + 1) + '/' + ctx.N);
      if (m === 'full' || m === 'gauge') a.push('id=' + o.id0);
      if (m === 'grid' || m === 'strip') a.push('ids=' + o.id0 + '-' + (o.id0 + Math.max(0, (pg.info ? pg.info.n : 1) - 1)));
      if (m === 'strip') a.push('spacing=' + o.spacing + 'mm');
      if (m === 'mat') a.push('ids=' + o.id0 + '-' + (o.id0 + 3), 'corners=TL,TR,BR,BL');
      if (m === 'gauge' || ctx.stk) a.push('stick=' + o.sl + 'mm', 'stop=' + o.sd + 'mm', 'centre-to-centre=' + (o.sl + 2 * o.sd) + 'mm');
      if (m === 'charuco') a.push(o.sx + 'x' + o.sy, 'square=' + o.sq + 'mm', 'marker=' + (o.sq * o.ratio).toFixed(1) + 'mm');
      if (m === 'checker') a.push(o.cols + 'x' + o.rows, 'square=' + o.sq + 'mm');
      if (m === 'bar') a.push(o.len + 'mm', o.segs + 'segments');
      L.push(a.join('; '));
      const lt = layoutText(m, pg); if (lt) L.push(lt);
      L.push('plan: ' + (camShort() || 'camera') + ' at ' + fmt(raw.alt, 1) + ' m, ' + fmt(g, 2) + ' mm/px; printed ' + today() + '; print scale must be 100% (check the bar)');
      return L.join('\n');
    }
    function makePage(m, o, pk, ctx) {
      STAMP = $('stamp').checked && m !== 'grid' ? { q: Math.max(0, num('qrs') || 0), lines: stampLinesFor(o, m, pk, ctx), text: '' } : null;
      const pg = m === 'full' && ctx.stk ? gaugeSheet(o) : m === 'full' || m === 'grid' ? tagSheet(o) : m === 'mat' ? matSheet(o) : m === 'strip' ? stripSheet(o) : m === 'gauge' ? gaugeSheet(o) : m === 'charuco' ? charucoSheet(o) : m === 'checker' ? checkerSheet(o) : barSheet(o);
      if (STAMP) { STAMP.text = ctx.probe ? 'x' : payloadText(o, m, pk, pg, ctx); applyStamp(pg); }
      STAMP = null;
      if (m === 'full') { edgeTicks(pg); if (pg.cen){ pg.items = pg.items.filter((it) => !(it.t === 't' && it.s === 'ID ' + o.id0 && it.z === 4)); Tx(pg, MARGIN, MARGIN + 11, 'ID ' + o.id0, 14, 'start', true); } }
      return pg;
    }
    function fillSize(o, pk, N, stk) {   // largest tag that leaves the settings block and QR clear
      let size = Math.floor((o.W - 2 * MARGIN) / (1 + 2 * o.qz / CELLS(o.fam)));
      for (; size > 20; size--) { const t = makePage('full', Object.assign({}, o, { size, count: 1 }), pk, { i: 0, N, probe: true, stk }); if (t.info && t.info.n === 1 && !t.notes.some((x) => /fit/.test(x))) return size; }
      return size;
    }
    const mx0 = () => num('mkmax');
    function buildSheets() {
      const m = $('mode').value, auto = $('auto').checked, pk = pkFor($('paper').value, m), o = readSheet(pk, auto);
      if (TAGM.includes(m) && ![o.size, o.id0 + 1].every((v) => v > 0)) return null;
      if (m === 'gauge' && ![o.sl, o.sd, o.sww].every((v) => v > 0)) return null;
      if (m === 'mat' && auto && !(mx0() > 0)) o.size = Math.floor(Math.min(o.W, o.H) * 0.21 / 5) * 5;   // corner tags about a fifth of the short side
      let pgs = [], extra = '';
      if (m === 'full') {
        let N = Math.max(1, Math.min(60, o.count || 1)); const cap = DICTS[o.fam].codes.length - o.id0;
        if (N > cap) { extra = 'Family has IDs up to ' + (DICTS[o.fam].codes.length - 1) + ', so sheets stop at ' + cap + '.'; N = Math.max(1, cap); }
        const stk = $('stk').checked;
        if (auto) o.size = fillSize(o, pk, N, stk);
        for (let k = 0; k < N; k++) pgs.push(makePage('full', Object.assign({}, o, { id0: o.id0 + k, count: 1 }), pk, { i: k, N, stk }));
      } else {
        pgs = [makePage(m, o, pk, { i: 0, N: 1 })];
        if (['charuco', 'checker'].includes(m) && pgs[0].notes.some((x) => /fit/.test(x))) {   // boards take whichever way up fits
          const alt = PK[$('paper').value].find((k) => k !== pk), o2 = readSheet(alt, auto), t = makePage(m, o2, alt, { i: 0, N: 1 });
          if (!t.notes.some((x) => /fit/.test(x))) { pgs = [t]; return { pgs, o: o2, pk: alt, m, extra }; }
        }
      }
      return { pgs, o, pk, m, extra };
    }
    function renderSheet() {
      const m = $('mode').value, auto = $('auto').checked, stampOn = $('stamp').checked && m !== 'grid';
      const em = m === 'full' && $('stk').checked ? ['full', 'gauge'] : [m];
      WT.$view.querySelectorAll('#mk-sheets [data-m]').forEach((e) => { e.style.display = e.dataset.m.split(' ').some((x) => em.includes(x)) ? '' : 'none'; });
      WT.$view.querySelectorAll('#mk-sheets [data-q]').forEach((e) => { e.style.display = stampOn ? '' : 'none'; });
      const autoSz = auto && (m === 'full' || m === 'mat') && !(num('mkmax') > 0);
      WT.$view.querySelectorAll('#mk-sheets [data-tsz]').forEach((e) => { e.style.display = autoSz || !e.dataset.m.split(' ').some((x) => em.includes(x)) ? 'none' : ''; });
      $('tsz').disabled = false;
      const res = buildSheets(); if (!res) return;
      const { pgs, o, pk } = res, c = camRaw(); curPages = pgs;
      const sel = $('pgsel'); let idx = Math.min(parseInt(sel.value || '0', 10) || 0, pgs.length - 1);
      if (sel.options.length !== pgs.length) { sel.innerHTML = pgs.map((_, k) => `<option value="${k}">${k + 1} of ${pgs.length}</option>`).join(''); }
      sel.value = String(idx); WT.$view.querySelector('[data-pg]').hidden = pgs.length < 2;
      const pg = pgs[idx]; curSheet = pg; curFam = o.fam; $('prev').innerHTML = toSVG(pg, true);
      
      if (res.m !== 'mat') $('matjson').style.display = 'none';
      const g = gsd(c.alt, c.sw, c.iw, c.fl); let s = '';
      if (auto && TAGM.includes(m)) s += `<b>Auto:</b> ${wesc(o.fam)}, ${$('paper').value}, tag ${o.size} mm${m === 'full' ? ' (fills the sheet)' : ''}. `;
      if (m === 'full' && $('stk').checked && pg.info && pg.info.S) s += `Any two sheets work as a pair. Stop lines facing, stick between with its ends on the lines. Centre to centre = ${o.sl} + 2 × ${o.sd} = <b>${fmt(pg.info.S, 1)} mm</b>. For exactly 1000 mm centres cut the stick to ${fmt(1000 - 2 * o.sd, 1)} mm. `;
      if (m === 'mat' && pg.info && pg.info.mat) s += `Tag centres ${fmt(pg.info.mat.dx, 1)} × ${fmt(pg.info.mat.dy, 1)} mm apart. Check the bar before trusting them. `;
      if (TAGM.includes(m) && pg.info) { const gg = m === 'mat' ? gsd(num('mdist') || 0.8, c.sw, c.iw, c.fl) : g; const p = pg.info.cell / gg; s += `Cell ${fmt(pg.info.cell, 2)} mm = ${fmt(p, 1)} px/cell at ${m === 'mat' ? fmt(num('mdist') || 0.8, 2) : fmt(c.alt, 1)} m (${p >= c.ppc ? 'meets target' : p >= 3 ? 'marginal' : 'too small'}). `; }
      if (m === 'charuco') s += `Marker cell ${fmt(o.sq * o.ratio / CELLS(o.fam), 2)} mm = ${fmt(o.sq * o.ratio / CELLS(o.fam) / g, 1)} px/cell at ${fmt(c.alt, 1)} m. Use ArUco 4x4 for ChArUco in OpenCV. `;
      if (pg.qr) s += `QR ${fmt(pg.qr.q, 0)} mm, ${pg.qr.n} modules, ${pg.qr.chars} characters. It carries the job, tag settings and layout for whoever reads the photo; from the air it only reads very close in. `;
      if (m === 'grid') s += $('cut').checked ? 'Cut anywhere between each pair of lines: the 10 mm lane leaves room for a crooked cut. ' : 'Cut-outs are butted together with no lanes. Cut outside the black square and keep its edge whole. ';
      if (res.extra) s += res.extra + ' ';
      $('sst').innerHTML = s + (pg.notes.length ? `<span class="amb">${pg.notes.map(wesc).join(' ')}</span>` : '');
      if (m === 'mat' && pg.info && pg.info.mat) $('matjson').style.display = '';
    }
    function renderLayout() {
      const o = { L: num('cl'), W: num('cw'), H: num('ch'), Hb: num('cbh'), g: num('cg'), tag: num('ctag'), ng: parseInt($('ng').value, 10), roof: $('croof').checked, bonnet: $('cbon').checked };
      if (![o.L, o.W, o.H, o.Hb, o.g, o.tag].every((v) => v > 0)) return;
      const c = cam(), g = gsd(c.alt, c.sw, c.iw, c.fl), L = carLayout(o); curLayout = L;
      const lf = famFor(o.tag), pxc = o.tag / CELLS(lf) / g;
      $('lsz').innerHTML = `Tag ${o.tag} mm = <b>${fmt(pxc, 1)} px/cell</b> at ${fmt(c.alt, 1)} m (${pxc >= c.ppc ? 'meets target' : `below ${c.ppc}; smallest tag here is ${fmt(g * CELLS(lf) * c.ppc, 0)} mm`}). ${L.total} tags in all. Ground tags span ${fmt(L.X / 1000, 2)} × ${fmt(L.Y / 1000, 2)} m.`;
      const mg = (h) => fmt((c.alt * 1000 / (c.alt * 1000 - h) - 1) * 100, 1) + '%';
      $('mag').textContent = mg(o.H); $('magb').textContent = mg(o.Hb);
      const pad = o.tag * 4, vw = L.X + 2 * pad, vh = L.Y + 3 * pad, sc = o.tag * 3; let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" font-family="Helvetica, Arial, sans-serif"><rect width="${vw}" height="${vh}" fill="#fff"/>`;
      s += `<rect x="${pad + o.g}" y="${pad + o.g}" width="${o.L}" height="${o.W}" rx="${o.W * 0.18}" fill="#e8e8e4" stroke="#222" stroke-width="${vw / 400}"/>`;
      const draw = (mm, col) => Object.keys(mm).forEach((id) => { const x = pad + mm[id][0], y = pad + mm[id][1];
        s += `<rect x="${x - sc / 2}" y="${y - sc / 2}" width="${sc}" height="${sc}" fill="${col}"/><text x="${x}" y="${y + sc / 2 + vw / 40}" font-size="${vw / 42}" text-anchor="middle" fill="#111" font-weight="bold">${id}</text>`; });
      draw(L.planes.ground.markers, '#111'); if (L.planes.top) draw(L.planes.top.markers, '#c2410c'); if (L.planes.mid) draw(L.planes.mid.markers, '#1d4ed8');
      $('lprev').innerHTML = s + '</svg>';
      $('ltab').innerHTML = '<thead><tr><th>ID</th><th>Plane</th><th>x</th><th>y</th><th>z</th></tr></thead><tbody>' + Object.keys(L.planes).map((pn) => Object.keys(L.planes[pn].markers).map((id) =>
        `<tr><td>${id}</td><td>${pn}</td><td>${fmt(L.planes[pn].markers[id][0], 1)}</td><td>${fmt(L.planes[pn].markers[id][1], 1)}</td><td>${L.planes[pn].z_mm}</td></tr>`).join('')).join('') + '</tbody>';
    }
    const all = () => { save(); renderSize(); renderLayout(); renderSheet(); };
    WT.$view.querySelectorAll('input,select').forEach((x) => x.addEventListener(x.tagName === 'SELECT' || x.type === 'checkbox' ? 'change' : 'input', all));
    $('preset').addEventListener('change', () => { const p = PRESETS[$('preset').value]; if (p) { $('sw').value = p[0]; $('iw').value = p[1]; $('ih').value = p[2]; $('fl').value = p[3]; } all(); });
    $('obj').addEventListener('change', () => {
      const it = OBJ.items.find((x) => x.name === $('obj').value);
      if (it) { $('cl').value = it.L; $('cw').value = it.W; $('ch').value = it.H; }
      $('lobj').textContent = it ? `${it.L} × ${it.W} × ${it.H} mm from published specs${it.note ? ' (' + it.note + ')' : ''}. ${OBJ.note}` : '';
      all();
    });
    ['cl', 'cw', 'ch'].forEach((id) => $(id).addEventListener('input', () => { $('obj').value = 'Custom (any object)'; $('lobj').textContent = ''; save(); }));
    ['sw', 'iw', 'ih', 'fl'].forEach((id) => $(id).addEventListener('input', () => { $('preset').value = 'Custom'; save(); }));
    $('mode').addEventListener('change', () => { if ($('mode').value === 'strip') $('paper').value = 'A3'; all(); });
    $('pgsel').addEventListener('change', renderSheet);
    $('use').addEventListener('click', () => { if (mkFl) { $('fl').value = +mkFl.toFixed(2); $('preset').value = 'Custom'; all(); } });
    $('fit').addEventListener('click', () => {
      const c = cam(), [W, H] = pkFor($('paper').value, $('mode').value).split('x').map(Number), n = cells(), k = 1 + 2 * c.qz / n, lab = $('lab').checked ? 6 : 0;
      const big = Math.floor(Math.min((W - 2 * MARGIN) / k, (H - MARGIN - 12 - MARGIN - lab) / k));
      if ($('mode').value === 'grid') { $('gsz').value = big; $('gcnt').value = 1; } else { $('tsz').value = big; $('cnt').value = 1; } all();
    });
    const base = () => `marker-${$('mode').value}-${curFam.replace(/\s+/g, '-').toLowerCase()}-${$('paper').value}`;
    $('matjson').addEventListener('click', () => { const pg = curPages[0]; if (!pg || !pg.info || !pg.info.mat) return; const t = pg.info.mat;
      download('layout.json', JSON.stringify({ note: 'Photo mat. Marker CENTRE coordinates in mm, x right, y down, origin = centre of the first tag. Ground plane only.', dict: curFam, tag_mm: num('tsz'), planes: { ground: { z_mm: 0, markers: Object.fromEntries(t.ids.map((id, k) => [id, [+t.pts[k][0].toFixed(1), +t.pts[k][1].toFixed(1)]])) } } }, null, 1), 'application/json'); });
    $('svg').addEventListener('click', () => curSheet && download(base() + '.svg', toSVG(curSheet, false), 'image/svg+xml'));
    $('pdf').addEventListener('click', () => { if (!curSheet) return; const s = toPDF(curPages.length ? curPages : curSheet), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; download(base() + '.pdf', u, 'application/pdf'); });
    $('json').addEventListener('click', () => { if (!curLayout) return; const c = cam();
      download('layout.json', JSON.stringify({ note: 'Marker CENTRE coordinates in mm, x right, y down, origin = centre of marker 0. Edit to measured values. Top and mid positions only need to be roughly right: each is scaled from its own tag.', dict: famFor(num('ctag')), tag_mm: num('ctag'), planes: curLayout.planes }, null, 1), 'application/json'); });
    $('tosh').addEventListener('click', () => { $('mode').value = 'full'; $('tsz').value = num('ctag'); $('id0').value = 0; $('cnt').value = curLayout ? curLayout.total : 4; $('auto').checked = false; all(); showTab('sheets'); });
    $('dlpy').addEventListener('click', () => { download(SCR.file, SCR.src, 'text/x-python'); $('pym').textContent = 'Saved ' + SCR.file; });
    $('cppy').addEventListener('click', async () => { $('pym').textContent = (await WT.copy(SCR.src)) ? 'Copied.' : 'Copy failed. Use Download.'; });
    showTab(st.tab); all();
  }
  WT.section('markers', { name: 'Fiducial markers', desc: 'AprilTag/ArUco sheets, size rule, drone scale' }, markers);
})();
