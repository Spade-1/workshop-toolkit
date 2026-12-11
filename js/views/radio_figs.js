// Radio: small inline SVG drawings for the Antennas tab (loaded before radio.js).
(function () {
  const L = 'stroke="#e9ecef" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"';
  const A = 'stroke="#f29d38" stroke-width="2" fill="rgba(242,157,56,.22)"';
  const G = 'stroke="#353b45" stroke-width="1" fill="none"';
  const M = '#9aa3ad';
  const txt = (x, y, s, a) => `<text x="${x}" y="${y}" fill="${M}" font-size="11" text-anchor="${a || 'middle'}" font-family="system-ui,sans-serif">${s}</text>`;

  // Antenna sketches, drawn in a 120 x 120 box
  const SK = {
    dipole: `<path ${L} d="M12 60H54M66 60H108"/><circle cx="60" cy="60" r="3" fill="#f29d38"/><path ${L} d="M60 60V90"/>${txt(33, 46, '¼ λ')}${txt(87, 46, '¼ λ')}`,
    quarter: `<path ${L} d="M60 14V70"/><path ${L} d="M60 74L24 92M60 74L96 92M60 74L60 100" stroke-width="2"/><circle cx="60" cy="74" r="3" fill="#f29d38"/>`,
    fiveeighth: `<path ${L} d="M60 10V70"/><path ${L} d="M54 48q6 -6 12 0q-6 6 -12 0" stroke-width="2"/><path ${L} d="M60 74L24 92M60 74L96 92M60 74L60 100" stroke-width="2"/><circle cx="60" cy="74" r="3" fill="#f29d38"/>`,
    collinear: `<rect x="53" y="8" width="14" height="86" rx="6" ${L}/><path ${L} d="M53 30H67M53 52H67M53 74H67" stroke-width="1.5"/><path ${L} d="M60 94V108"/><circle cx="60" cy="108" r="3" fill="#f29d38"/>`,
    jpole: `<path ${L} d="M70 10V96H84V10"/><path ${L} d="M70 96H56V80" stroke-width="2.5"/><path ${L} d="M56 104V80" stroke-width="2.5"/><circle cx="62" cy="88" r="3" fill="#f29d38"/>`,
    yagi: `<path ${L} d="M14 64H106"/><path ${L} d="M24 36V92" /><path ${L} d="M48 42V86" stroke="#f29d38"/><path ${L} d="M72 46V82"/><path ${L} d="M92 49V79"/><path ${L} d="M106 52V76"/>${txt(24, 108, 'refl.')}${txt(48, 108, 'driven')}${txt(92, 108, 'directors')}`,
    logper: `<path ${L} d="M14 64H106"/><path ${L} d="M20 28V100"/><path ${L} d="M36 34V94"/><path ${L} d="M52 40V88"/><path ${L} d="M68 46V82"/><path ${L} d="M84 51V77"/><path ${L} d="M100 55V73"/>`,
    discone: `<ellipse cx="60" cy="26" rx="26" ry="6" ${L}/><path ${L} d="M60 20V14"/><path ${L} d="M44 36L60 100L76 36" /><circle cx="60" cy="100" r="3" fill="#f29d38"/>`,
    quad: `<path ${L} d="M60 18L102 60L60 102L18 60Z"/><circle cx="60" cy="102" r="3.5" fill="#f29d38"/>`,
    whip: `<path ${L} d="M60 16V80"/><rect x="18" y="84" width="84" height="10" rx="3" ${L}/><rect x="52" y="78" width="16" height="7" rx="2" fill="#f29d38"/>${txt(60, 112, 'metal roof')}`,
    panel: `<rect x="22" y="22" width="76" height="76" rx="6" ${L}/><rect x="50" y="50" width="20" height="20" rx="2" stroke="#f29d38" stroke-width="2.5" fill="none"/>`
  };

  // Pattern shapes, centred at 60,60, in 120 x 120
  const PT = {
    circle: `<circle cx="60" cy="60" r="38" ${A}/>`,
    eight: `<path ${A} d="M60 60C20 46 20 12 60 14C100 12 100 46 60 60C20 74 20 108 60 106C100 108 100 74 60 60Z"/>`,
    beam: `<path ${A} d="M60 60C74 34 108 38 112 60C108 82 74 86 60 60Z"/><path ${A} d="M60 60C52 56 48 60 52 64C48 66 54 66 60 60Z" stroke-width="1.2"/>`,
    widebeam: `<path ${A} d="M60 60C70 22 112 30 114 60C112 90 70 98 60 60Z"/>`,
    fat: `<ellipse cx="60" cy="60" rx="40" ry="30" ${A}/>`,
    mid: `<ellipse cx="60" cy="60" rx="44" ry="22" ${A}/>`,
    flat: `<ellipse cx="60" cy="60" rx="48" ry="12" ${A}/>`,
    round: `<circle cx="60" cy="60" r="36" ${A}/>`
  };

  // [sketch, top-view pattern, side-view pattern]
  const KIND = {
    'Dipole': ['dipole', 'eight', 'round'],
    'Quarter-wave vertical (ground plane)': ['quarter', 'circle', 'fat'],
    '5/8-wave vertical': ['fiveeighth', 'circle', 'mid'],
    'Collinear (dual-band vertical)': ['collinear', 'circle', 'flat'],
    'J-pole and slim jim': ['jpole', 'circle', 'fat'],
    'Yagi (beam)': ['yagi', 'beam', 'beam'],
    'Log-periodic': ['logper', 'widebeam', 'widebeam'],
    'Discone': ['discone', 'circle', 'fat'],
    'Loop and quad': ['quad', 'widebeam', 'widebeam'],
    'Mobile whip and mag-mount': ['whip', 'circle', 'fat'],
    'Panel / patch': ['panel', 'widebeam', 'widebeam']
  };

  const panel = (inner, x) => `<g transform="translate(${x},0)">${inner}</g>`;
  const grid = `<circle cx="60" cy="60" r="38" ${G}/><path ${G} d="M60 14V106M14 60H106"/>`;

  function typeFig(name) {
    const k = KIND[name]; if (!k) return '';
    const side = `<path ${G} d="M12 60H108"/><path ${G} d="M60 12V108" stroke-dasharray="3 3"/>`;
    return `<div class="fig"><svg viewBox="0 0 370 120" role="img" aria-label="${name}: drawing, top view and side view of where it sends and hears">
      ${panel(SK[k[0]], 0)}${panel(grid + PT[k[1]], 125)}${panel(side + PT[k[2]], 250)}
    </svg><div class="figcap"><span>Drawing</span><span>Top view</span><span>Side view</span></div></div>`;
  }

  // Figures for the basics list
  const BASIC = {
    'Wavelength': () => {
      // bar lengths for 2 m (146 MHz): λ 205, 5/8 128, ½ 103, ¼ 51 cm, scaled to 270 px
      const s = 225 / 205, rows = [['Full wave', 205], ['5/8 wave', 128], ['½ wave', 103], ['¼ wave', 51]];
      return `<svg viewBox="0 0 340 130" role="img" aria-label="Wavelength fractions on 2 metres">${rows.map((r, i) => `<rect x="62" y="${10 + i * 28}" width="${(r[1] * s).toFixed(0)}" height="14" rx="3" fill="rgba(242,157,56,.3)" stroke="#f29d38" stroke-width="1.5"/>${txt(58, 22 + i * 28, r[0], 'end')}${txt(66 + r[1] * s, 22 + i * 28, r[1] + ' cm', 'start')}`).join('')}</svg><div class="figcap one">On 2 m (146 MHz). On 70 cm (439 MHz) every length is one third as long.</div>`;
    },
    'Omnidirectional vs directional': () => `<svg viewBox="0 0 340 130" role="img" aria-label="Omni pattern and directional pattern, top view"><g transform="translate(20,5)">${grid}<circle cx="60" cy="60" r="38" ${A}/></g><g transform="translate(190,5)">${grid}<path ${A} d="M60 60C76 32 112 36 118 60C112 84 76 88 60 60Z"/></g>${txt(80, 126, 'Omni: all directions')}${txt(250, 126, 'Directional: one way')}</svg>`,
    'Polarisation': () => `<svg viewBox="0 0 340 130" role="img" aria-label="Vertical and horizontal polarisation"><path ${L} d="M60 20V84"/><path stroke="#f29d38" stroke-width="2" fill="none" d="M92 52q10 -22 20 0t20 0t20 0" /><path ${L} d="M220 52H300"/>${txt(60, 106, 'Vertical antenna')}${txt(260, 106, 'Horizontal antenna')}${txt(170, 124, 'Match them: repeaters and D-STAR use vertical.')}</svg>`,
    'Impedance and SWR': () => `<svg viewBox="0 0 340 90" role="img" aria-label="SWR scale from 1.0 to 3 and above"><rect x="20" y="20" width="100" height="18" fill="rgba(92,196,122,.35)" stroke="#5cc47a"/><rect x="120" y="20" width="90" height="18" fill="rgba(231,193,74,.35)" stroke="#e7c14a"/><rect x="210" y="20" width="110" height="18" fill="rgba(236,106,94,.35)" stroke="#ec6a5e"/>${txt(20, 56, '1.0', 'start')}${txt(120, 56, '1.5')}${txt(210, 56, '2.0')}${txt(320, 56, '3+', 'end')}${txt(70, 76, 'good')}${txt(165, 76, 'OK for FM')}${txt(265, 76, 'wasting power')}</svg>`
  };
  const basicFig = (n) => (BASIC[n] ? `<div class="fig">${BASIC[n]()}</div>` : '');

  WT.radioFigs = { typeFig, basicFig };
})();
