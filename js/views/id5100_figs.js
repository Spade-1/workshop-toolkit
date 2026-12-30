// Radio: our own drawings of the ID-5100A and its screens, for the My Radios guide. Not copied from Icom's artwork.
(function () {
  const INK = '#e9ecef', MUTE = '#9aa3ad', ACC = '#f29d38', BODY = '#2a2f37', KEY = '#3a414c';
  const LCD = '#a9c8e8', NAVY = '#0d1b33';

  const t = (x, y, s, size, fill, anchor, bold) => `<text x="${x}" y="${y}" font-size="${size || 11}" fill="${fill || INK}" text-anchor="${anchor || 'middle'}"${bold ? ' font-weight="700"' : ''} font-family="system-ui,sans-serif">${WT.esc(s)}</text>`;
  const r = (x, y, w, h, fill, stroke, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx == null ? 4 : rx}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="1.5"` : ''}/>`;
  const c = (x, y, rad, fill, stroke) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="1.5"` : ''}/>`;
  const line = (x1, y1, x2, y2, col) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${col || ACC}" stroke-width="1.2" fill="none"/>`;
  // numbered callout: marker at (x,y), leader to (tx,ty)
  const n = (num, x, y, tx, ty) => (tx == null ? '' : line(x, y, tx, ty)) + c(x, y, 9, ACC) + t(x, y + 4, num, 11.5, '#1a1a1a', 'middle', true);
  const svg = (h, label, body) => `<svg viewBox="0 0 360 ${h}" role="img" aria-label="${label}">${body}</svg>`;

  // ---- hardware
  const path = (d, fill, stroke, w) => `<path d="${d}" fill="${fill || 'none'}" stroke="${stroke || INK}" stroke-width="${w || 1.5}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const ticks = (x, y, rad) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="none" stroke="${MUTE}" stroke-width="3" stroke-dasharray="1 2"/>`;
  const FACE = '#15171b', SHELL = '#3a404a';
  // concentric knob: squelch ring outside, volume in the middle
  const knob = (x, y) => c(x, y, 23, KEY, INK) + ticks(x, y, 20.5) + c(x, y, 14, BODY, INK) + c(x, y, 8, KEY, INK) + path(`M${x - 6} ${y + 10}L${x - 11} ${y + 19}`, null, INK, 3);
  const dial = (x, y) => c(x, y, 22, KEY, INK) + ticks(x, y, 19.5) + c(x, y, 15, BODY, INK);
  const power = (x, y) => c(x, y, 14, KEY, INK) + c(x, y, 10, BODY, MUTE) + path(`M${x - 3.5} ${y - 3.5}a5 5 0 1 0 7 0M${x} ${y - 6}v6`, null, INK, 1.6);

  const front = () => svg(236, 'Controller front panel',
    path('M42 40H318Q340 40 344 62L348 168Q348 190 326 192H34Q12 190 12 168L16 62Q20 40 42 40Z', SHELL) +
    r(79, 46, 202, 140, FACE, MUTE, 4) + r(89, 64, 182, 94, LCD, MUTE, 2) +
    t(180, 108, 'TOUCH SCREEN', 12, NAVY, 'middle', true) + t(180, 124, '(see Main screen below)', 9.5, NAVY) +
    t(94, 58, 'ICOM', 10, INK, 'start', true) + t(180, 58, 'GPS', 9, INK, 'middle', true) + t(266, 58, 'ID-5100', 10, INK, 'end', true) +
    [['MENU', 108], ['HOME', 156], ['DR', 204], ['QUICK', 252]].map(([k, x]) => t(x, 172, k, 9.5, INK, 'middle', true) + r(x - 11, 187, 22, 4, KEY, MUTE, 1)).join('') +
    knob(48, 75) + knob(312, 75) + t(48, 109, 'VOL ◉ SQL', 7.5, INK) + t(312, 109, 'VOL ◉ SQL', 7.5, INK) +
    t(312, 119, 'SPEECH', 7, INK) + power(312, 134) +
    t(48, 140, 'DIAL', 7.5, INK) + dial(48, 167) + t(312, 158, 'DIAL', 7.5, INK) + dial(312, 175) +
    n(1, 14, 22, 36, 57) + n(1, 346, 22, 324, 57) + n(2, 74, 22, 48, 75) + n(2, 286, 22, 312, 75) +
    n(3, 22, 224, 40, 180) + n(3, 346, 224, 320, 188) + n(4, 348, 134, 326, 134) +
    n(5, 108, 222, 108, 176) + n(6, 156, 222, 156, 176) + n(7, 204, 222, 204, 176) + n(8, 252, 222, 252, 176));

  const rear = () => {
    const screw = (x, y) => c(x, y, 3.5, '#111', MUTE);
    const jack = (x, label) => c(x, 208, 10, KEY, INK) + c(x, 208, 5, '#111', MUTE) + t(x, 231, label, 8.5);
    const slot = (x) => r(x, 173, 7, 14, '#111', MUTE, 2);
    return svg(268, 'Main unit front and rear sockets',
      t(10, 14, 'Main unit, front', 11, MUTE, 'start') + r(20, 44, 320, 66, SHELL, INK, 10) + r(28, 51, 200, 52, BODY, MUTE, 6) +
      r(40, 76, 60, 11, '#111', INK, 3) + r(46, 80, 48, 3, MUTE, null, 1) + t(70, 100, 'SD CARD', 8) +
      path('M141 64h24v22h-6v5h-12v-5h-6Z', '#111', INK) + t(153, 100, 'CONTROLLER', 8) + path('M196 64h30v22h-7v5h-16v-5h-7Z', '#111', INK) + t(211, 100, 'MIC', 8) +
      t(290, 82, 'ICOM', 15, INK, 'middle', true) + n(1, 70, 30, 70, 76) + n(2, 153, 30, 153, 64) + n(3, 211, 30, 211, 64) +
      t(10, 138, 'Main unit, rear', 11, MUTE, 'start') + r(20, 168, 320, 70, SHELL, INK, 6) +
      [32, 45, 58, 71].map(slot).join('') + [204, 217, 230, 243, 256, 269, 282].map(slot).join('') +
      t(24, 200, 'ANT', 8.5, INK, 'start') + path('M36 217L50 202H76L90 217L76 232H50Z', BODY) + screw(43, 217) + screw(83, 217) + c(63, 217, 14, '#111', INK) + ticks(63, 217, 11) + c(63, 217, 3, ACC) +
      r(112, 168, 76, 68, BODY, INK, 5) + screw(120, 176) + screw(180, 176) + screw(120, 228) + screw(180, 228) + c(150, 202, 29, '#111', INK) +
      [0, 45, 90, 135].map((a) => `<path d="M121 202H179" transform="rotate(${a} 150 202)" stroke="${MUTE}" stroke-width="3" fill="none"/>`).join('') + c(150, 202, 9, KEY, INK) +
      r(196, 196, 110, 39, 'none', MUTE, 3) + jack(215, 'DATA') + jack(252, 'SP1') + jack(286, 'SP2') +
      r(308, 172, 24, 24, '#111', INK, 3) + path('M320 184q34 0 30 -44', null, '#e0524d', 3) + path('M320 190q40 2 35 -52', null, MUTE, 3) + t(321, 208, '13.8V', 8.5) +
      n(4, 63, 154, 63, 204) + n(5, 150, 154, 150, 175) + n(6, 215, 154, 215, 198) + n(7, 252, 154, 252, 198) + n(8, 286, 154, 286, 198) + n(9, 324, 130, 346, 152));
  };

  const mic = () => {
    const k = (x, y, w, label, sub) => r(x, y, w, 24, FACE, INK, 6) + t(x + w / 2, y + (sub ? 11 : 16), label, sub ? 8.5 : 10, INK, 'middle', true) + (sub ? t(x + w / 2, y + 20.5, sub, 8, INK, 'middle', true) : '');
    let pad = '';
    [['1', '2', '3', ['VOL▲', 'A']], ['4', '5', '6', ['VOL▼', 'B']], ['7', '8', '9', ['SQL▲', 'C']], ['✱ .', '0', '#CE', ['SQL▼', 'D']]].forEach((row, j) => row.forEach((v, i) => {
      pad += Array.isArray(v) ? k(115 + i * 34, 184 + j * 30, 30, v[0], v[1]) : k(115 + i * 34, 184 + j * 30, 30, v);
    }));
    return svg(372, 'HM-207 hand microphone',
      path('M100 60Q104 30 140 26H222Q258 30 262 60Q272 200 252 290Q244 320 214 326H148Q118 320 110 290Q90 200 100 60Z', SHELL) +
      path('M100 62q-14 2 -13 24l3 58q1 10 10 8', KEY) + path('M148 326l8 26h50l8 -26M164 352v14h34v-14', KEY) +
      k(114, 46, 42, 'VFO/MR', 'LOCK') + k(160, 46, 42, 'HOME', 'CALL') + k(206, 46, 42, 'MAIN', 'DUAL') +
      r(112, 76, 50, 62, BODY, MUTE, 12) + k(116, 80, 42, '▲') + k(116, 110, 42, '▼') +
      k(170, 84, 36, 'F-1') + k(212, 79, 36, 'F-2') + k(170, 118, 36, 'CLR') + k(212, 113, 36, 'ENT') +
      r(114, 156, 26, 9, '#e0524d', INK, 4) + r(224, 156, 26, 9, '#4cb96a', INK, 4) + path('M142 160H197', null, MUTE) + c(208, 160, 9, '#111', INK) + pad +
      t(181, 318, 'ICOM  HM-207', 10, INK, 'middle', true) +
      n(1, 40, 92, 90, 96) + n(2, 40, 58, 116, 55) + n(3, 181, 12, 181, 46) + n(4, 322, 55, 246, 55) +
      n(5, 322, 125, 246, 125) + n(6, 40, 124, 118, 108) + n(7, 322, 90, 246, 90) + n(8, 40, 230, 116, 230) +
      n(9, 322, 230, 248, 230));
  };

  // ---- screens. A screen is 320 x 150 drawn at (20, top)
  const btn = (x, y, w, label, on, size) => r(x, y, w, 20, on ? NAVY : LCD, NAVY, 4) + t(x + w / 2, y + 14.5, label, size || 11, on ? LCD : NAVY, 'middle', true);
  const bar = (keys) => btn(2, 128, 52, keys[0], true) + keys.slice(1).map((k, i) => btn(58 + i * 52.5, 128, 50, k)).join('');
  const lcd = (top, body) => `<g transform="translate(20,${top})">${r(0, 0, 320, 150, LCD, MUTE, 4)}${body}</g>`;
  const head = (mode, opt) => btn(2, 2, 56, opt.single ? 'A' : 'MAIN', true) + btn(62, 2, 40, mode) + t(160, 17, '12:00', 13, NAVY, 'middle', true) + (opt.single ? btn(262, 2, 56, 'B') : btn(218, 2, 40, opt.smode || 'FM') + btn(262, 2, 56, 'SUB'));
  const freq = (x, f, size) => t(x, 78, f, size || 40, NAVY, 'middle', true);
  function standby(o) {
    o = o || {};
    return head(o.mode || 'FM', o) + t(4, 36, o.flags || '', 10, NAVY, 'start', true) +
      (o.single ? freq(160, o.f || '146.500', 46) : freq(80, o.f || '146.500', 36) + `<path d="M160 26V124" stroke="${NAVY}" fill="none"/>` + freq(240, o.f2 || '439.000', 36)) +
      t(4, 96, o.name || '', 11, NAVY, 'start') +
      t(4, 118, (o.pwr || 'H') + '  BUSY ▮▮▮▮▮▯▯▯', 10, NAVY, 'start', true) + t(o.single ? 316 : 154, 118, o.mem || '', 10, NAVY, 'end', true) +
      bar(o.bar || ['F-1', 'V/M', 'CALL', 'MW', 'SCAN', 'MONI']);
  }
  const ring = (x, y, w, h) => r(x - 3, y - 3, w + 6, h + 6, 'none', '#d9480f', 7).replace('stroke-width="1.5"', 'stroke-width="3.5"');
  const scr = (label, body) => svg(154, label, lcd(2, body));
  const popup = (under, x, y, w, h, body) => under + r(x, y, w, h, '#dbeafb', NAVY, 5) + body;
  const choice = (x, y, w, label, hi) => btn(x, y, w, label) + (hi ? ring(x, y, w, 20) : '');
  const list = (title, rows, hi) => r(0, 0, 320, 150, NAVY, null, 4) + t(8, 15, title, 12, LCD, 'start', true) +
    rows.map((s, i) => r(4, 22 + i * 25, 282, 23, LCD, null, 3) + t(12, 38 + i * 25, s, 12, NAVY, 'start', true) + (i === hi ? ring(4, 22 + i * 25, 282, 23) : '')).join('') +
    ['▲', '▼', '↩'].map((s, i) => btn(290, 26 + i * 36, 26, s)).join('');
  const dr = (o) => head('DV', { single: false }) + r(4, 26, 40, 38, o.sel === 'to' ? NAVY : LCD, NAVY) + t(24, 50, 'TO', 12, o.sel === 'to' ? LCD : NAVY, 'middle', true) +
    r(46, 26, 112, 38, 'none', NAVY) + t(102, 50, o.to, 12, NAVY, 'middle', true) +
    r(4, 68, 40, 48, o.sel === 'from' ? NAVY : LCD, NAVY) + t(24, 96, 'FROM', 9.5, o.sel === 'from' ? LCD : NAVY, 'middle', true) +
    r(46, 68, 112, 48, 'none', NAVY) + t(102, 88, o.from, 11.5, NAVY, 'middle', true) + t(102, 107, o.freq, 12, NAVY, 'middle', true) +
    `<path d="M160 26V124" stroke="${NAVY}" fill="none"/>` + freq(240, '146.500', 34) + bar(['D-1', 'RX>CS', 'CD', 'CS', 'SCAN', 'MONI']);

  // main screen with numbered parts
  const mainScreen = () => svg(220, 'Main screen in dualwatch, parts numbered',
    lcd(34, standby({ flags: 'DUP−  TONE', name: 'ID-5100', mem: 'MR 000', f: '146.875' })) +
    n(1, 30, 12, 46, 40) + n(2, 92, 12, 104, 42) + n(3, 10, 66, 26, 66) + n(4, 180, 12, 180, 40) + n(5, 318, 12, 310, 40) +
    n(6, 10, 100, 30, 102) + n(7, 344, 112, 316, 112) + n(8, 14, 128, 26, 130) + n(9, 14, 150, 26, 151) +
    n(10, 40, 208, 46, 184) + n(11, 200, 208, 200, 184));

  const FIG = {
    front, rear, mic, main: mainScreen,
    single: () => scr('Single watch screen', standby({ single: true })),
    dual: () => scr('Touch SUB to move MAIN to the other side', standby({}) + ring(262, 2, 56, 20)),
    chnum: () => scr('Touch the memory channel number', standby({ mem: 'MR 000' }) + ring(112, 106, 44, 15)),
    modesel: () => scr('Choose VFO', popup(standby({}), 40, 44, 240, 72, choice(52, 56, 66, 'VFO', true) + choice(127, 56, 66, 'MR') + choice(202, 56, 66, 'CALL'))),
    mhz: () => scr('Touch the MHz digits', standby({}) + ring(18, 50, 56, 34)),
    band: () => scr('Band window', popup(standby({}), 50, 28, 220, 96, choice(62, 36, 100, 'AIR') + choice(62, 62, 100, '144') + choice(62, 88, 100, '430') + choice(174, 88, 84, 'F-INP', true))),
    keypad: () => scr('Frequency keypad', popup(standby({}), 50, 24, 220, 100, t(160, 40, '146.500', 14, NAVY, 'middle', true) +
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'CE'].map((s, i) => btn(60 + (i % 3) * 44, 46 + Math.floor(i / 3) * 19, 40, s).replace('height="20"', 'height="17"')).join('') + choice(208, 96, 54, 'ENT', true))),
    kpttune: () => scr('New frequency shown', standby({ f: '146.500' })),
    pwr: () => scr('Touch the power letter', standby({}) + ring(2, 107, 16, 14)),
    power: () => scr('Power window', popup(standby({}), 80, 34, 160, 86, choice(100, 44, 120, 'HIGH  50 W') + choice(100, 68, 120, 'MID  15 W') + choice(100, 92, 120, 'LOW  5 W', true))),
    fgroup: () => scr('Touch the F icon to change the key row', standby({ f: '146.875' }) + ring(2, 128, 52, 20)),
    dupbtn: () => scr('F-3 row, DUP', standby({ f: '146.875', bar: ['F-3', 'DUP', 'TONE', 'REC', 'SCOPE', '▶'] }) + ring(58, 128, 50, 20)),
    dupsel: () => scr('Duplex direction', popup(standby({ f: '146.875' }), 80, 34, 160, 86, choice(110, 44, 100, 'OFF') + choice(110, 68, 100, 'DUP−', true) + choice(110, 92, 100, 'DUP+'))),
    tonebtn: () => scr('F-3 row, TONE', standby({ f: '146.875', flags: 'DUP−', bar: ['F-3', 'DUP', 'TONE', 'REC', 'SCOPE', '▶'] }) + ring(110.5, 128, 50, 20)),
    tonesel: () => scr('Tone window', popup(standby({ f: '146.875', flags: 'DUP−' }), 80, 34, 160, 86, choice(110, 44, 100, 'OFF') + choice(110, 68, 100, 'TONE', true) + choice(110, 92, 100, 'TSQL'))),
    dupmenu: () => scr('DUP/TONE menu', list('DUP/TONE...', ['Offset Freq', 'Repeater Tone'], 0)),
    rptready: () => scr('Set for a repeater', standby({ f: '146.875', flags: 'DUP−  TONE' })),
    mw: () => scr('Hold MW', standby({}) + ring(163, 128, 50, 20)),
    vm: () => scr('Touch V/M', standby({ mem: 'MR 000' }) + ring(58, 128, 50, 20)),
    scan: () => scr('Touch SCAN', standby({}) + ring(215.5, 128, 50, 20)),
    scansel: () => scr('Scan types', popup(standby({}), 70, 34, 180, 86, choice(95, 44, 130, 'ALL') + choice(95, 68, 130, 'BAND', true) + choice(95, 92, 130, 'P00'))),
    modeicon: () => scr('Touch the mode icon', standby({ f: '120.500' }) + ring(62, 2, 40, 20)),
    amsel: () => scr('Choose AM', popup(standby({ f: '120.500' }), 80, 34, 160, 62, choice(110, 44, 100, 'AM', true) + choice(110, 68, 100, 'AM-N'))),
    quick: () => scr('Quick menu, Lock', list('QUICK', ['<<REC Start>>', '<<Lock>>'], 1)),
    menu: () => scr('Menu screen', list('MENU', ['My Station', 'DV Memory', 'Manage Memory', 'Function', 'Sounds'], -1)),
    mycall: () => scr('My Call Sign', list('MY CALL SIGN', ['1:', '2:', '3:'], 0)),
    drfrom: () => scr('DR screen, FROM selected', dr({ sel: 'from', to: 'CQCQCQ', from: 'Repeater', freq: '439.000' }) + ring(4, 68, 40, 48)),
    drto: () => scr('DR screen, TO selected', dr({ sel: 'to', to: 'CQCQCQ', from: 'Repeater', freq: '439.000' }) + ring(4, 26, 40, 38)),
    fromsel: () => scr('FROM SELECT', list('FROM SELECT', ['Repeater List', 'Near Repeater', 'TX History'], 0)),
    reset: () => scr('Reset menu', list('RESET', ['Partial Reset', 'All Reset'], 0))
  };

  WT.id5100Fig = (name) => (FIG[name] ? `<div class="fig">${FIG[name]()}</div>` : '');
})();
