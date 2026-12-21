// Morse: text to audio (Web Audio, offline), scrolling character strip, WAV download/share. Used by the Radio section's "Morse code" tab.
(function () {
  'use strict';
  const { esc } = WT;
  const RATE = 22050;
  const MAX_SEC = 600;
  const SPEEDS = [5, 8, 12, 15, 20, 25, 30];
  const STYLES = [{ key: 'std', label: 'Standard' }, { key: 'farn', label: 'Farnsworth' }, { key: 'word', label: 'Wordsworth' }];
  const HELP = {
    std: 'Everything at one speed.',
    farn: 'Letters sound at the character speed. Gaps between letters and words are stretched to give the slower overall speed.',
    word: 'Letters and letter gaps stay at the character speed. Only the gaps between words are stretched.',
  };
  const get = (k, d) => WT.store.get('morse.' + k, d);
  const set = (k, v) => WT.store.set('morse.' + k, v);
  const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
  const settings = () => ({
    wpm: num(get('wpm', 15), 3, 60, 15),
    over: num(get('over', 8), 1, 60, 8),
    style: STYLES.some((s) => s.key === get('style', 'std')) ? get('style', 'std') : 'std',
    tone: num(get('tone', 600), 300, 1000, 600),
    vol: num(get('vol', 70), 0, 100, 70),
  });

  // Gap lengths in seconds. PARIS standard: dit = 1.2 / WPM.
  function timing(s) {
    const u = 1.2 / s.wpm;
    const o = Math.min(s.over, s.wpm);
    const t = { u, letter: 3 * u, word: 7 * u };
    if (s.style === 'farn') {
      const ta = (60 * s.wpm - 37.2 * o) / (19 * s.wpm * o);
      t.letter = 3 * ta; t.word = 7 * ta;
    } else if (s.style === 'word') t.word = 60 / o - 43 * u;
    return t;
  }

  function parse(text, M) {
    const map = new Map([...M.letters, ...M.digits, ...M.punct]);
    const pro = new Map(M.prosigns.map(([n, p]) => [n.toUpperCase(), p]));
    const words = [], bad = new Set();
    text.toUpperCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').split(/\s+/).filter(Boolean).forEach((w) => {
      const chars = [];
      (w.match(/<[A-Z]+>|./gu) || []).forEach((tok) => {
        const code = tok.length > 1 && tok[0] === '<' ? pro.get(tok.slice(1, -1)) : map.get(tok);
        if (code) chars.push({ label: tok, code }); else bad.add(tok);
      });
      if (chars.length) words.push(chars);
    });
    return { words, bad: [...bad] };
  }

  // Lays the message out on a timeline: tone bursts plus the start/end of each character.
  function layout(words, s) {
    const T = timing(s), tones = [], cells = [];
    let t = 0.05;
    words.forEach((w, wi) => {
      if (wi) { t += T.word; cells.push(null); }
      w.forEach((c, ci) => {
        if (ci) t += T.letter;
        const start = t;
        c.code.split('').forEach((el, ei) => {
          if (ei) t += T.u;
          const len = el === '.' ? T.u : 3 * T.u;
          tones.push([t, len]); t += len;
        });
        cells.push({ ...c, start, end: t });
      });
    });
    return { tones, cells, dur: t + 0.1 };
  }

  // One set of samples for both playback and the WAV file. 5 ms raised-cosine edges stop key clicks.
  function samples(L, s) {
    const out = new Float32Array(Math.ceil(L.dur * RATE));
    const amp = 0.9 * s.vol / 100, ramp = Math.round(0.005 * RATE), w = 2 * Math.PI * s.tone / RATE;
    L.tones.forEach(([at, len]) => {
      const a = Math.round(at * RATE), n = Math.round(len * RATE);
      for (let i = 0; i < n; i++) {
        const edge = Math.min(i, n - 1 - i);
        const env = edge < ramp ? 0.5 - 0.5 * Math.cos(Math.PI * edge / ramp) : 1;
        out[a + i] = amp * env * Math.sin(w * i);
      }
    });
    return out;
  }

  function wav(x) {
    const v = new DataView(new ArrayBuffer(44 + x.length * 2));
    const str = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, 'data'); v.setUint32(40, x.length * 2, true);
    for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.round(x[i] * 32767), true);
    return new Blob([v.buffer], { type: 'audio/wav' });
  }

  let ctx = null, src = null, frame = 0;
  function stop() {
    cancelAnimationFrame(frame);
    if (src) { src.onended = null; try { src.stop(); } catch (e) { /* already stopped */ } src = null; }
  }
  function play(x, onTick, onEnd) {
    stop();
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume();
    const buf = ctx.createBuffer(1, x.length, RATE);
    buf.getChannelData(0).set(x);
    src = ctx.createBufferSource();
    src.buffer = buf; src.connect(ctx.destination);
    const t0 = ctx.currentTime + 0.05;
    src.onended = () => { stop(); if (onEnd) onEnd(); };
    src.start(t0);
    const tick = () => { if (onTick && onTick(ctx.currentTime - t0) === false) { stop(); return; } frame = requestAnimationFrame(tick); };
    tick();
  }
  window.addEventListener('hashchange', stop);

  // Plays a single pattern (used when a chart row is tapped).
  function hear(code) {
    const s = settings();
    const L = layout([[{ label: '', code }]], s);
    play(samples(L, s));
  }

  const dots = (p) => p.split('').map((c) => (c === '.' ? '●' : '▬')).join('');

  function send($el, M) {
    let s = settings();
    const chips = (id, tabs, cur) => WT.chips(tabs, cur).replace('class="chips"', `class="chips small" id="${id}"`);
    const speedTabs = SPEEDS.map((n) => ({ key: String(n), label: String(n) })).concat({ key: 'custom', label: 'Custom' });
    const speedKey = () => (SPEEDS.includes(s.wpm) && !get('custom', false) ? String(s.wpm) : 'custom');
    $el.innerHTML = `<form class="calc" onsubmit="return false">
        <label>Message<textarea id="mt" rows="3" autocapitalize="characters" autocomplete="off" placeholder="CQ DE ...">${esc(get('text', ''))}</textarea></label></form>
      <p class="intro">Prosigns go in angle brackets: &lt;AR&gt; &lt;SK&gt; &lt;BT&gt; &lt;KN&gt; &lt;SOS&gt;.</p>
      <label class="clab" id="wl"></label>${chips('ms', speedTabs, speedKey())}
      <form class="calc" onsubmit="return false"><label id="cw" hidden>Custom speed, WPM (3 to 60)<input id="mc" type="number" inputmode="numeric" min="3" max="60" value="${s.wpm}"></label></form>
      <label class="clab">Timing style</label>${chips('my', STYLES, s.style)}<p class="intro" id="mh"></p>
      <form class="calc" onsubmit="return false">
        <label id="ow" hidden>Overall speed, WPM<input id="mo" type="number" inputmode="numeric" min="1" max="60" value="${s.over}"></label>
        <label><span id="tl"></span><input id="mf" type="range" min="300" max="1000" step="10" value="${s.tone}"></label>
        <label><span id="vl"></span><input id="mv" type="range" min="0" max="100" step="5" value="${s.vol}"></label></form>
      <div class="mbtns"><button class="btn" id="mp">Play</button><button class="btn" id="mx">Stop</button></div>
      <div class="mstrip" id="mst"></div><div id="mi"></div>
      <div class="mbtns"><button class="btn" id="md">Download WAV</button><button class="btn" id="mshare" hidden>Share</button><button class="btn" id="mcopy">Copy code</button></div>`;
    const q = (sel) => $el.querySelector(sel);
    let msg, L, nodes = [];

    const clear = () => { nodes.forEach((n) => n && n.classList.remove('on')); q('#mp').textContent = 'Play'; };
    function update() {
      stop();
      set('wpm', s.wpm); set('over', s.over); set('style', s.style); set('tone', s.tone); set('vol', s.vol);
      q('#wl').textContent = s.style === 'std' ? `Speed: ${s.wpm} WPM` : `Character speed: ${s.wpm} WPM`;
      q('#cw').hidden = speedKey() !== 'custom';
      q('#ow').hidden = s.style === 'std';
      q('#mh').textContent = HELP[s.style] + (s.style !== 'std' && s.over >= s.wpm ? ' The overall speed must be lower than the character speed to have any effect.' : '');
      q('#tl').textContent = `Tone: ${s.tone} Hz`;
      q('#vl').textContent = `Volume: ${s.vol}%`;
      msg = parse(q('#mt').value, M);
      L = layout(msg.words, s);
      q('#mst').innerHTML = L.cells.map((c) => (c ? `<span class="mcell"><b>${esc(c.label)}</b><small>${dots(c.code)}</small></span>` : '<span class="mgap"></span>')).join('');
      nodes = [...q('#mst').children];
      q('#mst').scrollLeft = 0;
      q('#mst').hidden = !msg.words.length;
      const long = L.dur > MAX_SEC;
      q('#mi').innerHTML = (msg.bad.length ? `<p class="intro"><b>Can't be sent:</b> ${msg.bad.map(esc).join(' ')}</p>` : '')
        + (msg.words.length ? `<p class="intro">Plays for ${L.dur < 60 ? L.dur.toFixed(1) + ' s' : Math.floor(L.dur / 60) + ' min ' + Math.round(L.dur % 60) + ' s'}.${long ? ' Too long: the limit is 10 minutes.' : ''}</p>` : '');
      ['#mp', '#md', '#mshare', '#mcopy'].forEach((b) => { q(b).disabled = !msg.words.length || (long && b !== '#mcopy'); });
      clear();
    }

    q('#mt').addEventListener('input', () => { set('text', q('#mt').value); update(); });
    q('#ms').addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      set('custom', b.dataset.k === 'custom');
      if (b.dataset.k !== 'custom') { s.wpm = Number(b.dataset.k); q('#mc').value = s.wpm; }
      q('#ms').querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-selected', c === b));
      update();
    });
    q('#my').addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      s.style = b.dataset.k;
      q('#my').querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-selected', c === b));
      update();
    });
    q('#mc').addEventListener('input', () => { s.wpm = num(q('#mc').value, 3, 60, s.wpm); update(); });
    q('#mo').addEventListener('input', () => { s.over = num(q('#mo').value, 1, 60, s.over); update(); });
    q('#mf').addEventListener('input', () => { s.tone = Number(q('#mf').value); update(); });
    q('#mv').addEventListener('input', () => { s.vol = Number(q('#mv').value); update(); });

    q('#mp').addEventListener('click', () => {
      clear(); q('#mp').textContent = 'Replay';
      let cur = -1;
      play(samples(L, s), (t) => {
        if (!q('#mst') || !$el.isConnected || !nodes[0] || !nodes[0].isConnected) return false;
        let i = -1;
        for (let k = 0; k < L.cells.length; k++) { const c = L.cells[k]; if (c && c.start <= t) i = k; }
        if (i !== cur) {
          if (nodes[cur]) nodes[cur].classList.remove('on');
          cur = i;
          const n = nodes[i];
          if (n) { n.classList.add('on'); q('#mst').scrollLeft = n.offsetLeft - (q('#mst').clientWidth - n.offsetWidth) / 2; }
        }
        return true;
      });
    });
    q('#mx').addEventListener('click', () => { stop(); clear(); });

    const file = () => new File([wav(samples(L, s))], 'morse.wav', { type: 'audio/wav' });
    q('#md').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file()); a.download = 'morse.wav';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    });
    if (navigator.canShare && navigator.canShare({ files: [new File([''], 'a.wav', { type: 'audio/wav' })] })) {
      q('#mshare').hidden = false;
      q('#mshare').addEventListener('click', () => navigator.share({ files: [file()] }).catch(() => {}));
    }
    q('#mcopy').addEventListener('click', () => {
      const code = msg.words.map((w) => w.map((c) => c.code).join(' ')).join(' / ');
      const done = (t) => { q('#mcopy').textContent = t; setTimeout(() => { q('#mcopy').textContent = 'Copy code'; }, 1500); };
      if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => done('Copied'), () => done('Copy failed'));
      else done('Copy failed');
    });
    update();
  }

  WT.morse = { send, hear, stop, timing };
})();
