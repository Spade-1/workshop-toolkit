// Knots: step-by-step reference, written in own words. DRAFT – every knot is UNCONFIRMED until an expert has checked it.
(function () {
  'use strict';
  const { esc, row } = WT;
  const GROUPS = ['Everyday', 'Lashings and ends', 'Climbing and rescue'];
  const CONF = { high: 'sources agree', medium: 'one source', needs_source: 'no source yet' };

  function item(k, banner) {
    const steps = k.steps.length ? `<ol class="steps">${k.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : '<p class="warn">Steps not yet written – needs a verified source.</p>';
    return `<li class="item"><button class="item-head" aria-expanded="false">
      <span class="item-label">${esc(k.name)}${k.life_safety ? ' <span class="conf conf-low">life</span>' : ''}</span>
      <span class="item-sum"><span class="unc">UNCONFIRMED</span></span></button>
      <div class="item-body" hidden>
        <p class="unc-banner"><b>UNCONFIRMED</b> – not yet checked by an expert. Evidence: ${esc(CONF[k.confidence] || k.confidence)}.</p>
        ${k.life_safety ? `<p class="warn"><b>${esc(banner)}</b></p>` : ''}
        ${row('Use', esc(k.use))}
        ${k.diagram ? `<p class="warn"><b>DEMO diagram</b> – drawn by hand, not yet checked against the photos or an expert. Do not rely on it.</p><div class="kdiag">${k.diagram.map((u, i) => `<figure><img src="${esc(u)}" alt="${esc(k.name)} diagram step ${i + 1}" loading="lazy"><figcaption>Step ${i + 1}</figcaption></figure>`).join('')}</div>` : ''}
        ${steps}
        ${k.photos ? `<p class="unc-banner"><b>TEST PHOTOS</b> – from a third-party app, for build testing only. To be replaced.</p><div class="kdiag">${k.photos.map((u, i) => `<figure><img src="img/knots-test/${esc(u)}" alt="${esc(k.name)} photo ${i + 1}" loading="lazy"><figcaption>${i === 0 ? 'Finished' : 'Photo ' + i}</figcaption></figure>`).join('')}</div>` : ''}
        ${k.warnings.length ? `<ul class="notes">${k.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
        ${k.tail ? row('Tail', esc(k.tail)) : ''}
        ${k.verify ? row('To check', esc(k.verify)) : ''}
        ${row('Sources', esc(k.source.join(', ')))}
      </div></li>`;
  }

  function checklist(K) {
    const v = K.knots.filter((k) => k.verify || k.confidence !== 'high');
    return `<p class="intro">Everything here is unconfirmed. These are the items most in need of an expert's eye first.</p>
      <ul class="list">${v.map((k) => `<li class="item"><div class="item-head"><span class="item-label">${esc(k.name)}</span><span class="item-sum"><span class="conf conf-${k.confidence === 'high' ? 'high' : k.confidence === 'medium' ? 'medium' : 'low'}">${esc(CONF[k.confidence])}</span></span></div>
        <div class="item-body"><p class="intro">${esc(k.verify || 'Single-source – needs a second source.')}</p></div></li>`).join('')}</ul>
      <p class="foot">Also to confirm: tail lengths and wrap counts (Prusik 3, Klemheist 4, autoblock 4), rappel join (double fisherman's or figure-eight bend only), and that the bowline is always shown with a backup.</p>`;
  }

  async function knots() {
    WT.setHeader('Knots', true);
    const K = await WT.load('data/knots/knots.json');
    const banner = K._meta.life_safety_banner;
    const tabs = [...GROUPS.map((g) => ({ key: g, label: g })), { key: 'check', label: 'Expert check' }];
    let tab = WT.store.get('knots.tab', GROUPS[0]);
    if (!tabs.some((t) => t.key === tab)) tab = GROUPS[0];
    WT.$view.innerHTML = `<p class="unc-banner"><b>UNCONFIRMED DRAFT.</b> Written from several sources but not yet checked by an expert. Do not rely on it for life safety.</p>${WT.chips(tabs, tab)}<div id="pane"></div>`;
    const $p = WT.$view.querySelector('#pane');
    function render() {
      WT.$view.querySelectorAll(':scope > .chips .chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === tab));
      if (tab === 'check') { $p.innerHTML = checklist(K); return; }
      $p.innerHTML = `<ul class="list wrap">${K.knots.filter((k) => k.group === tab).map((k) => item(k, banner)).join('')}</ul>`;
    }
    $p.addEventListener('click', (e) => { const h = e.target.closest('button.item-head'); if (!h) return; const b = h.nextElementSibling; b.hidden = !b.hidden; h.setAttribute('aria-expanded', !b.hidden); });
    WT.$view.querySelector('.chips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; tab = b.dataset.k; WT.store.set('knots.tab', tab); render(); });
    render();
  }
  WT.section('knots', { name: 'Knots (unconfirmed)', desc: 'Everyday, lashings, climbing – draft' }, knots);
})();
