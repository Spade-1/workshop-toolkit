// Linux beginner cheat sheet – Phase 1 demo: guides menu, Moving around, Stuck / stop (organised by task, not alphabetically).
// Data: data/linux/getmeout.json. Every entry carries source + confidence.
(function () {
  'use strict';
  const { esc } = WT;
  const CONF = { high: 'confirmed', medium: 'partly checked', low: 'unverified' };

  function cmdBox(e) {
    if (e.type === 'command') {
      return `<div class="cmdbox"><code class="cmd">${esc(e.command)}</code><button class="copy" data-copy="${esc(e.command)}" aria-label="Copy command">Copy</button></div>`;
    }
    if (e.type === 'keys') {
      return `<div class="cmdbox keys">${e.keys.map((s, i) => (i ? '<span class="then">then</span>' : '') +
        `<span class="seq">${s.map((k) => `<kbd>${esc(k)}</kbd>`).join('<span class="plus">+</span>')}</span>`).join('')}</div>`;
    }
    return '';
  }

  function parts(e, roles) {
    if (!e.parts.length) return '';
    return `<table class="tbl parts"><thead><tr><th>Piece</th><th>Kind</th><th>What it does</th></tr></thead><tbody>${e.parts.map((p) =>
      `<tr><td><code>${esc(p.token)}</code></td><td>${esc(p.role)}</td><td>${esc(p.meaning)}</td></tr>`).join('')}</tbody></table>`;
  }

  function item(e, M) {
    const sum = e.type === 'info' ? e.short : (e.short || e.command);
    const dest = e.destructive ? '<span class="conf conf-low">careful</span> ' : '';
    return `<li class="item"><button class="item-head" aria-expanded="false">
      <span class="item-label">${esc(e.task)}</span>
      <span class="item-sum lx-sum">${dest}${esc(sum)}</span></button>
      <div class="item-body" hidden>
        ${e.caution ? `<p class="warn lx-caution"><b>${e.destructive ? 'Careful: ' : 'Note: '}</b>${esc(e.caution)}</p>` : ''}
        <p class="lx-say">${esc(e.say)}</p>
        ${cmdBox(e)}
        ${parts(e, M.roles)}
        ${e.notes.length ? `<ul class="lx-notes">${e.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
        <p class="lx-src"><span class="conf conf-${e.confidence}">${esc(CONF[e.confidence])}</span> Checked ${esc(e.checked)}. Sources: ${e.source.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join('; ')}</p>
      </div></li>`;
  }

  async function linux() {
    const D = await WT.load('data/linux/getmeout.json');
    const M = D._meta;
    let guide = null;
    function menu() {
      WT.setHeader('Linux', true);
      WT.$view.innerHTML = `<p class="intro">Linux has no Back button and no mouse to click out with. Pick the job, not the command.</p>
        <p class="unc-banner"><b>DEMO.</b> Two guides built for sign-off. The rest come after.</p>
        <ul class="list">${M.guides.map((g) => `<li class="item"><button class="item-head" data-g="${g.id}"${g.ready ? '' : ' disabled'}>
          <span class="item-label">${esc(g.title)}<br><small>${esc(g.desc)}</small></span>
          <span class="item-sum">${g.ready ? '›' : 'soon'}</span></button></li>`).join('')}</ul>`;
      WT.$view.querySelector('.list').addEventListener('click', (ev) => { const h = ev.target.closest('button[data-g]'); if (h && !h.disabled) { guide = h.dataset.g; page(); } });
    }
    function page() {
      const G = M.guides.find((g) => g.id === guide);
      WT.setHeader(G.title, true);
      const tabs = M.groups.filter((g) => g.guide === guide).map((g) => ({ key: g.id, label: esc(g.title) }));
      let tab = WT.store.get('linux.tab.' + guide, tabs[0].key);
      if (!tabs.some((t) => t.key === tab)) tab = tabs[0].key;
      WT.$view.innerHTML = `<button class="chip lx-menu" id="lxmenu">‹ Linux guides</button>${tabs.length > 1 ? WT.chips(tabs, tab) : ''}<div id="pane"></div>`;
      const $p = WT.$view.querySelector('#pane');
      function render() {
        WT.$view.querySelectorAll('.chips .chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === tab));
        $p.innerHTML = `<ul class="list wrap">${D.entries.filter((e) => e.group === tab).map((e) => item(e, M)).join('')}</ul>`;
      }
      WT.$view.querySelector('#lxmenu').addEventListener('click', menu);
      $p.addEventListener('click', (ev) => {
        const c = ev.target.closest('button.copy');
        if (c) { WT.copy(c.dataset.copy).then((ok) => { c.textContent = ok ? 'Copied' : 'Press and hold to copy'; setTimeout(() => { c.textContent = 'Copy'; }, 1500); }); return; }
        const h = ev.target.closest('button.item-head'); if (!h) return;
        const b = h.nextElementSibling; b.hidden = !b.hidden; h.setAttribute('aria-expanded', !b.hidden);
      });
      const $c = WT.$view.querySelector('.chips');
      if ($c) $c.addEventListener('click', (ev) => { const b = ev.target.closest('.chip'); if (!b) return; tab = b.dataset.k; WT.store.set('linux.tab.' + guide, tab); render(); });
      render();
    }
    menu();
  }
  WT.section('linux', { name: 'Linux', desc: 'Moving around, stuck / stop – by task' }, linux);
})();
