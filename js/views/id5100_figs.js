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
  const knob = (x, y) => c(x, y, 19, KEY, INK) + c(x, y, 10, BODY, INK) + line(x, y - 10, x, y - 4, INK);
  const dial = (x, y) => c(x, y, 19, KEY, INK) + c(x, y, 13, KEY, MUTE);

  const front = () => svg(232, 'Controller front panel',
    r(18, 40, 324, 152, BODY, INK, 18) + r(86, 66, 188, 86, LCD, MUTE, 3) +
    t(180, 104, 'TOUCH SCREEN', 12, NAVY, 'middle', true) + t(180, 120, '(see Main screen below)', 9.5, NAVY) +
    t(100, 57, 'ICOM', 10, INK, 'start', true) + t(262, 57, 'ID-5100', 10, INK, 'end', true) +
    knob(52, 74) + knob(308, 74) + t(52, 103, 'VOL/SQL', 8, MUTE) + t(308, 103, 'VOL/SQL', 8, MUTE) +
    dial(52, 158) + dial(308, 158) + t(52, 134, 'DIAL', 8, MUTE) + t(308, 134, 'DIAL', 8, MUTE) +
    c(308, 118, 8, KEY, INK) + line(308, 113, 308, 118, INK) +
    [['MENU', 110], ['HOME', 157], ['DR', 204], ['QUICK', 250]].map(([s, x]) => t(x, 172, s, 10, INK, 'middle', true)).join('') +
    n(1, 24, 26, 46, 62) + n(1, 336, 26, 314, 62) + n(2, 180, 22, 180, 68) +
    n(3, 24, 214, 46, 170) + n(3, 336, 214, 314, 170) + n(4, 348, 118, 317, 118) +
    n(5, 110, 214, 110, 176) + n(6, 157, 214, 157, 176) + n(7, 204, 214, 204, 176) + n(8, 250, 214, 250, 176));

  const rear = () => svg(268, 'Main unit front and rear sockets',
    t(10, 14, 'Main unit, front', 11, MUTE, 'start') + r(20, 44, 320, 62, BODY, INK, 8) +
    r(48, 76, 52, 7, '#111', MUTE, 2) + t(74, 68, 'SD CARD', 9) +
    r(138, 62, 30, 26, '#111', MUTE, 2) + t(153, 99, 'CONTROLLER', 8) + r(196, 62, 30, 26, '#111', MUTE, 2) + t(211, 99, 'MIC', 8) +
    t(300, 80, 'ICOM', 13, INK, 'middle', true) +
    n(1, 74, 30, 74, 56) + n(2, 153, 30, 153, 62) + n(3, 211, 30, 211, 62) +
    t(10, 138, 'Main unit, rear', 11, MUTE, 'start') + r(20, 168, 320, 68, BODY, INK, 8) +
    c(62, 202, 17, '#111', INK) + c(62, 202, 4, ACC) + t(62, 231, 'ANT', 9) +
    c(150, 202, 27, '#111', MUTE) + c(150, 202, 9, KEY, MUTE) + [0, 60, 120].map((a) => `<path d="M126 202H174" transform="rotate(${a} 150 202)" stroke="${MUTE}" fill="none"/>`).join('') +
    c(222, 208, 8, '#111', INK) + t(222, 231, 'DATA', 9) + c(254, 208, 8, '#111', INK) + t(254, 231, 'SP1', 9) + c(286, 208, 8, '#111', INK) + t(286, 231, 'SP2', 9) +
    `<path d="M322 180q28 -8 30 -34" stroke="${INK}" stroke-width="4" fill="none"/>` + t(312, 184, '13.8V', 9) +
    n(4, 62, 154, 62, 185) + n(5, 150, 154, 150, 175) + n(6, 222, 154, 222, 200) + n(7, 254, 154, 254, 200) + n(8, 286, 154, 286, 200) + n(9, 346, 132));

  const mic = () => {
    const k = (x, y, w, label, size) => r(x, y, w, 24, KEY, MUTE, 4) + t(x + w / 2, y + 16, label, size || 9, INK, 'middle', true);
    let pad = '';
    [['1', '2', '3', 'A▲'], ['4', '5', '6', 'B▼'], ['7', '8', '9', 'C▲'], ['M .', '0', '# CE', 'D▼']].forEach((row, j) => row.forEach((s, i) => { pad += k(116 + i * 33, 178 + j * 30, 29, s, 10); }));
    return svg(350, 'HM-207 hand microphone',
      r(100, 26, 162, 300, BODY, INK, 30) + r(88, 58, 12, 74, KEY, INK, 3) +
      k(114, 46, 42, 'VFO/MR', 8) + k(160, 46, 42, 'HOME', 8) + k(206, 46, 42, 'MAIN', 8) +
      k(114, 76, 42, '▲') + k(160, 76, 42, 'F-1') + k(206, 76, 42, 'CLR') +
      k(114, 106, 42, '▼') + k(160, 106, 42, 'F-2') + k(206, 106, 42, 'ENT') +
      c(130, 152, 5, '#e0524d') + c(232, 152, 5, '#4cb96a') + c(181, 152, 11, '#111', MUTE) + pad +
      t(181, 312, 'HM-207', 10, MUTE) +
      n(1, 40, 94, 88, 94) + n(2, 40, 58, 116, 56) + n(3, 181, 12, 181, 46) + n(4, 320, 58, 248, 56) +
      n(5, 320, 118, 248, 118) + n(6, 40, 126, 114, 118) + n(7, 320, 88, 248, 88) + n(8, 40, 224, 116, 224) +
      n(9, 320, 224, 248, 224));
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
