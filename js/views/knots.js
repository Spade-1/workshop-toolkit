// Knots: step-by-step reference, written in own words. Expert signed off 16 Dec 2026.
(function () {
  'use strict';
  const { esc, row } = WT;
  const GROUPS = ['Everyday', 'Lashings and ends', 'Climbing and rescue'];
  const CONF = { high: 'sources agree', medium: 'one source', needs_source: 'no source yet' };

  function item(k, banner) {
    const steps = k.steps.length ? `<ol class="steps">${k.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : '<p class="warn">Steps not yet written – needs a verified source.</p>';
    return `<li class="item"><button class="item-head" aria-expanded="false">
      <span class="item-label">${esc(k.name)}${k.life_safety ? ' <span class="conf conf-low">life</span>' : ''}</span>
      </button>
      <div class="item-body" hidden>
        ${k.life_safety ? `<p class="warn"><b>${esc(banner)}</b></p>` : ''}
        ${row('Use', esc(k.use))}
        ${steps}
        ${k.photos ? `<div class="kdiag">${k.photos.map((u, i) => `<figure><img src="img/knots-test/${esc(u)}" alt="${esc(k.name)} photo ${i + 1}" loading="lazy"><figcaption>${i === 0 ? 'Finished' : 'Photo ' + i}</figcaption></figure>`).join('')}</div>` : ''}
        ${k.warnings.length ? `<ul class="notes">${k.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
        ${k.tail ? row('Tail', esc(k.tail)) : ''}
        ${row('Sources', esc(k.source.join(', ')))}
      </div></li>`;
  }

  async function knots() {
    WT.setHeader('Knots', true);
    const K = await WT.load('data/knots/knots.json');
    const banner = K._meta.life_safety_banner;
    const tabs = GROUPS.map((g) => ({ key: g, label: g }));
    let tab = WT.store.get('knots.tab', GROUPS[0]);
    if (!tabs.some((t) => t.key === tab)) tab = GROUPS[0];
    WT.$view.innerHTML = `<p class="intro">Climbing and rescue knots are for reference only, not for life support.</p>${WT.chips(tabs, tab)}<div id="pane"></div>`;
    const $p = WT.$view.querySelector('#pane');
    function render() {
      WT.$view.querySelectorAll(':scope > .chips .chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === tab));
      $p.innerHTML = `<ul class="list wrap">${K.knots.filter((k) => k.group === tab).map((k) => item(k, banner)).join('')}</ul>`;
    }
    $p.addEventListener('click', (e) => { const h = e.target.closest('button.item-head'); if (!h) return; const b = h.nextElementSibling; b.hidden = !b.hidden; h.setAttribute('aria-expanded', !b.hidden); });
    WT.$view.querySelector('.chips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; tab = b.dataset.k; WT.store.set('knots.tab', tab); render(); });
    render();
  }
  WT.section('knots', { name: 'Knots', desc: 'Everyday, lashings, climbing and rescue' }, knots);
})();
