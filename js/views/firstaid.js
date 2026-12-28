// First aid quick cards (DRAFT). Data: data/firstaid/cards.json. Routes: #firstaid, #firstaid/<card id>.
(function () {
  'use strict';
  const { esc } = WT;
  const banner = '<p class="warn"><b>DRAFT, not yet checked.</b> A rough guide only, not a substitute for first aid training. In an emergency call 000.</p>';
  const call = '<a class="fa-call" href="tel:000">Call 000</a>';

  function section(s) {
    const table = s.table ? `<table class="tbl fa-tbl"><thead><tr>${s.table[0].map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${
      s.table.slice(1).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
    return `<details class="fa-sec"${s.open ? ' open' : ''}><summary>${s.l ? `<b class="fa-l">${esc(s.l)}</b>` : ''}${esc(s.h)}</summary>
      ${s.steps ? `<ol>${s.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}${table}
      ${s.notes ? `<ul>${s.notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</details>`;
  }

  const unverified = '<p class="warn"><b>UNVERIFIED information, for reference only.</b> Use at your own discretion. Mostly military practice, not civilian first aid. Check the references.</p>';
  const row = (x) => `<li class="item"><a class="item-head fa-link" href="#firstaid/${x.id}">
        <span class="item-label">${esc(x.title)}<br><small>${esc(x.sum)}</small></span><span class="item-sum">›</span></a></li>`;
  const refs = (c) => `<h3 class="sub">References</h3><ul class="fixes">${c.refs.map(([n, u]) =>
    `<li>${u ? `<a class="fa-ref" href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>` : esc(n)}</li>`).join('')}</ul>`;

  async function firstaid() {
    const D = await WT.load('data/firstaid/cards.json');
    const id = location.hash.split('/')[1];
    const c = D.cards.find((x) => x.id === id);
    if (!c) {
      WT.setHeader('First aid', true);
      WT.$view.innerHTML = `${banner}${call}<ul class="list">${D.cards.filter((x) => !x.adv).map(row).join('')}</ul>
        <h3 class="sub">Advanced (unverified)</h3><ul class="list">${D.cards.filter((x) => x.adv).map(row).join('')}</ul>
        <p class="foot">Written from ANZCOR guidelines in our own words.</p>`;
      return;
    }
    WT.setHeader(c.title, true);
    WT.$view.innerHTML = `<a class="chip fa-menu" href="#firstaid">‹ All cards</a>${c.adv ? unverified : banner}
      <div class="fa-alert"><p>${esc(c.alert)}</p>${call}</div>
      ${c.sections.map(section).join('')}
      ${c.adv ? refs(c) : `<p class="foot">From ANZCOR Guideline${c.g.includes(',') ? 's' : ''} ${esc(c.g)}${c.id === 'anaphylaxis' ? ' and the ASCIA action plan' : ''}. Wording is our own. Draft written 28 Dec 2026.</p>`}`;
  }

  WT.section('firstaid', { name: 'First aid', desc: 'Quick cards: CPR, bleeding, bites (draft)' }, firstaid);
})();
