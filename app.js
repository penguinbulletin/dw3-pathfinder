(() => {
  'use strict';

  // ---------- Parse the guide text ----------
  function parse(raw) {
    const data = {};      // starter -> { target -> { forms:[{name,lv}], stats:[{stat,value}] } }
    const order = [];     // Digimon in the order the guide lists them
    let current = null;
    for (const line of raw.split(/\r?\n/)) {
      const header = line.match(/\[2\.\d+\]\s+(.+?)\s*$/);
      if (header) { current = header[1]; data[current] = {}; continue; }
      if (!current) continue;
      const m = line.match(/^\s*([^:]+?)\s*:\s*(.+?)\s*$/);
      if (!m) continue;
      const target = m[1];
      const forms = [], stats = [];
      for (const part of m[2].split('+').map(s => s.trim())) {
        let x = part.match(/^(.+?)\s+lv\s+(\d+)$/i);
        if (x) { forms.push({ name: x[1], lv: +x[2] }); continue; }
        x = part.match(/^([A-Za-z]+)\s+(\d+)$/);
        if (x) { stats.push({ stat: x[1], value: +x[2] }); continue; }
        console.warn('Could not parse requirement:', part, 'in', line);
      }
      data[current][target] = { forms, stats };
      if (!order.includes(target)) order.push(target);
    }
    return { data, order };
  }

  const { data: DATA, order: LIST_ORDER } = parse(window.DW_RAW);
  const STARTERS = Object.keys(DATA);
  const ALL = [...STARTERS, ...LIST_ORDER];

  // ---------- Requirement analysis ----------
  // Each target has exactly one recipe per starter, so the set of forms needed is fixed;
  // we walk it recursively. A cycle (or a form with no recipe) means it can't be obtained.
  const cache = new Map();
  function analyze(starter, target) {
    const key = starter + '|' + target;
    if (cache.has(key)) return cache.get(key);
    const recipes = DATA[starter];
    const state = new Map();   // 1 = visiting, 2 = done
    const levels = new Map();  // form -> highest level any requirement asks for
    const stats = {};          // stat -> highest value required
    const order = [];          // forms in the order they can be unlocked
    const depth = new Map();

    function visit(name) {
      const s = state.get(name);
      if (s === 2) return true;
      if (s === 1) return false;
      if (name === starter) { state.set(name, 2); depth.set(name, 0); order.push(name); return true; }
      const r = recipes[name];
      if (!r) return false;
      state.set(name, 1);
      let d = 0;
      for (const f of r.forms) {
        if (!visit(f.name)) return false;
        levels.set(f.name, Math.max(levels.get(f.name) || 0, f.lv));
        d = Math.max(d, depth.get(f.name) + 1);
      }
      for (const st of r.stats) stats[st.stat] = Math.max(stats[st.stat] || 0, st.value);
      state.set(name, 2);
      depth.set(name, d);
      order.push(name);
      return true;
    }

    const ok = visit(target);
    const result = ok ? {
      ok: true,
      starter, target,
      order,
      levels,
      stats,
      depth: depth.get(target),
      evos: order.length - 1,
      // LVL: level the starter itself must reach. DLVL: levels needed on every other form.
      lvl: levels.get(starter) || 0,
      dlvl: [...levels].reduce((sum, [form, lv]) => form === starter ? sum : sum + lv, 0),
      totalLevels: [...levels.values()].reduce((a, b) => a + b, 0),
    } : { ok: false, starter, target };
    cache.set(key, result);
    return result;
  }

  // ---------- Helpers ----------
  const $ = (sel, el = document) => el.querySelector(sel);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');

  // Pixel sprite for a Digimon (empty if it has no sprite yet). Size comes from the CSS class.
  const SPRITES = window.DW_SPRITES || {};
  function sprite(name, cls = '') {
    const n = SPRITES[name];
    const file = `${name.replace(/ /g, '-')}_${n}.png`;
    return n ? `<span class="sprite ${cls}" style="background-image:url('assets/${encodeURIComponent(file)}')" aria-hidden="true"></span>` : '';
  }

  function reqChips(recipe) {
    if (!recipe) return '';
    return recipe.forms.map(f => `<span class="chip form">${sprite(f.name, 'xs')}${esc(f.name)} lv ${f.lv}</span>`).join('') +
      recipe.stats.map(s => `<span class="chip stat stat-${esc(s.stat)}">${esc(s.stat)} ${s.value}</span>`).join('');
  }

  function reqText(recipe) {
    return [...recipe.forms.map(f => `${f.name} lv ${f.lv}`), ...recipe.stats.map(s => `${s.stat} ${s.value}`)].join(' + ');
  }

  function planHTML(res) {
    const recipes = DATA[res.starter];
    const steps = res.order.filter(n => n !== res.starter).map(n =>
      `<li>${sprite(n, 'sm')}<b>${esc(n)}</b> — ${reqChips(recipes[n])}</li>`).join('');
    const levelChips = [...res.levels.entries()]
      .sort((a, b) => res.order.indexOf(a[0]) - res.order.indexOf(b[0]))
      .map(([n, lv]) => `<span class="chip form">${sprite(n, 'xs')}${esc(n)} → lv ${lv}</span>`).join('');
    const statEntries = Object.entries(res.stats);
    const statChips = statEntries.map(([s, v]) => `<span class="chip stat stat-${esc(s)}">${esc(s)} ${v}</span>`).join('');
    return `
      <div class="subhead">Digivolve in this order</div>
      <ol class="plan">${steps || '<li>This is the starter.</li>'}</ol>
      ${levelChips ? `<div class="subhead">Level each form to</div><div class="level-list">${levelChips}</div>` : ''}
      ${statChips ? `<div class="subhead">Highest stats needed</div><div class="level-list">${statChips}</div>` : ''}`;
  }

  function metricsHTML(res) {
    return `<div class="metrics">
      <div class="metric"><b>${res.evos}</b><span>Digivolutions</span></div>
      <div class="metric"><b>${res.depth}</b><span>Longest chain</span></div>
      <div class="metric" title="Level your starter (${esc(res.starter)}) must reach"><b>${res.lvl}</b><span>LVL</span></div>
      <div class="metric" title="Levels needed across all other digivolved forms"><b>${res.dlvl}</b><span>DLVL</span></div>
    </div>`;
  }

  // ---------- Tabs ----------
  document.querySelectorAll('.tab[data-view]').forEach(btn => btn.addEventListener('click', () => showView(btn.dataset.view)));
  function showView(view) {
    document.querySelectorAll('.tab[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    if (view === 'chart') requestAnimationFrame(drawEdges);
  }

  // ---------- Chart view ----------
  const chartEl = $('#chart');
  const edgesEl = $('#edges');
  const detailEl = $('#detail');
  let currentStarter = STARTERS[0];
  let selected = null;
  let edges = [];   // { from, to, path }

  const picker = $('#starterPicker');
  picker.innerHTML = STARTERS.map(s => `<button class="starter-btn" data-starter="${esc(s)}">${sprite(s, 'sm')}${esc(s)}</button>`).join('');
  picker.addEventListener('click', e => {
    const b = e.target.closest('.starter-btn');
    if (b) { renderChart(b.dataset.starter); setUrl('starter', b.dataset.starter); }
  });

  function renderChart(starter, select = null) {
    currentStarter = starter;
    selected = null;
    picker.querySelectorAll('.starter-btn').forEach(b => b.classList.toggle('active', b.dataset.starter === starter));

    const columns = new Map();
    const unreachable = [];
    for (const name of [starter, ...LIST_ORDER]) {
      const res = analyze(starter, name);
      if (!res.ok) { unreachable.push(name); continue; }
      if (!columns.has(res.depth)) columns.set(res.depth, []);
      columns.get(res.depth).push(name);
    }
    const maxDepth = Math.max(...columns.keys());
    let html = '';
    for (let d = 0; d <= maxDepth; d++) {
      const names = columns.get(d) || [];
      html += `<div class="column"><h3>${d === 0 ? 'Starter' : `Step ${d}`}</h3>${names.map(n => cardHTML(starter, n)).join('')}</div>`;
    }
    if (unreachable.length) {
      html += `<div class="column unreachable"><h3>Unobtainable</h3>${unreachable.map(n => cardHTML(starter, n)).join('')}</div>`;
    }
    chartEl.innerHTML = `<svg class="edges" id="edges"></svg>` + html;
    edges = [];
    detailEl.hidden = true;
    chartEl.classList.remove('focus');
    requestAnimationFrame(() => {
      drawEdges();
      if (select) selectCard(select, true);
    });
  }

  function cardHTML(starter, name) {
    const recipe = DATA[starter][name];
    return `<div class="card${name === starter ? ' starter' : ''}" data-name="${esc(name)}">
      <div class="name">${sprite(name)}${esc(name)}</div>
      ${recipe ? `<div class="reqs">${reqChips(recipe)}</div>` : ''}
    </div>`;
  }

  function cardEl(name) {
    return chartEl.querySelector(`.card[data-name="${CSS.escape(name)}"]`);
  }

  function drawEdges() {
    const svg = $('#edges', chartEl);
    if (!svg || !chartEl.offsetParent) return;
    svg.setAttribute('width', chartEl.scrollWidth);
    svg.setAttribute('height', chartEl.scrollHeight);
    const base = chartEl.getBoundingClientRect();
    const recipes = DATA[currentStarter];
    let paths = '';
    edges = [];
    for (const card of chartEl.querySelectorAll('.card')) {
      const to = card.dataset.name;
      const recipe = recipes[to];
      if (!recipe || !analyze(currentStarter, to).ok) continue;
      const tr = card.getBoundingClientRect();
      for (const f of recipe.forms) {
        const src = cardEl(f.name);
        if (!src) continue;
        const sr = src.getBoundingClientRect();
        const x1 = sr.right - base.left, y1 = sr.top + sr.height / 2 - base.top;
        const x2 = tr.left - base.left, y2 = tr.top + tr.height / 2 - base.top;
        const dx = Math.max(30, (x2 - x1) / 2);
        const i = edges.length;
        edges.push({ from: f.name, to });
        paths += `<path data-i="${i}" d="M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}"/>`;
      }
    }
    svg.innerHTML = paths;
    applyHighlight();
  }

  // Highlight state: hovered card shows direct links; selected card shows its whole requirement tree.
  let hovered = null;
  function applyHighlight() {
    const focus = hovered || selected;
    const svg = $('#edges', chartEl);
    chartEl.classList.toggle('focus', !!focus);
    chartEl.querySelectorAll('.card').forEach(c => c.classList.remove('hl', 'selected'));
    if (!svg) return;
    const pathEls = svg.querySelectorAll('path');
    pathEls.forEach(p => p.classList.remove('hl'));
    if (!focus) return;

    let nodes;
    if (focus === hovered && hovered !== selected) {
      // direct prerequisites + direct unlocks
      nodes = new Set([focus]);
      edges.forEach((e, i) => {
        if (e.to === focus || e.from === focus) {
          nodes.add(e.from); nodes.add(e.to);
          pathEls[i].classList.add('hl');
        }
      });
    } else {
      const res = analyze(currentStarter, focus);
      nodes = new Set(res.ok ? res.order : [focus]);
      edges.forEach((e, i) => { if (nodes.has(e.to) && nodes.has(e.from)) pathEls[i].classList.add('hl'); });
    }
    nodes.forEach(n => cardEl(n)?.classList.add('hl'));
    if (selected) cardEl(selected)?.classList.add('selected');
  }

  chartEl.addEventListener('mouseover', e => {
    const c = e.target.closest('.card');
    const name = c ? c.dataset.name : null;
    if (name !== hovered) { hovered = name; applyHighlight(); }
  });
  chartEl.addEventListener('mouseleave', () => { hovered = null; applyHighlight(); });
  chartEl.addEventListener('click', e => {
    const c = e.target.closest('.card');
    if (c) selectCard(c.dataset.name === selected ? null : c.dataset.name);
  });

  function selectCard(name, scroll = false) {
    selected = name;
    hovered = null;
    applyHighlight();
    if (!name) { detailEl.hidden = true; return; }
    const res = analyze(currentStarter, name);
    detailEl.hidden = false;
    detailEl.innerHTML = `
      <button class="close" aria-label="Close">X</button>
      <div class="lcd${SPRITES[name] ? '' : ' empty'}">${sprite(name, 'xl')}</div>
      <h2>${esc(name)}</h2>
      <div class="sub">from ${esc(currentStarter)}</div>
      ${res.ok ? metricsHTML(res) + planHTML(res)
               : `<p>Can't be obtained from ${esc(currentStarter)}: its requirements loop back on themselves.</p>
                  <div class="reqs">${reqChips(DATA[currentStarter][name])}</div>`}
      <div class="actions"><button class="ghost" data-find="${esc(name)}">Compare all starters →</button></div>`;
    $('.close', detailEl).onclick = () => selectCard(null);
    $('[data-find]', detailEl).onclick = () => { showView('finder'); runFinder(name); };
    requestAnimationFrame(drawEdges); // detail panel changes the chart width
    if (scroll) cardEl(name)?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    else requestAnimationFrame(() => keepClearOfPanel(cardEl(name)));
  }

  // The panel docks over the screen (right edge on desktop, bottom on phones);
  // slide the page so the chosen card isn't hidden under it.
  const phone = window.matchMedia('(max-width: 700px)');
  function keepClearOfPanel(card) {
    if (!card || detailEl.hidden) return;
    const panel = detailEl.getBoundingClientRect(), box = card.getBoundingClientRect();
    if (phone.matches) {
      // The chart swipes sideways in its own strip on phones: bring the card to its middle.
      const strip = card.closest('.chart-scroll');
      if (strip) strip.scrollBy({ left: box.left + box.width / 2 - innerWidth / 2, behavior: 'smooth' });
      const overlap = box.bottom + 16 - panel.top;
      if (overlap > 0) window.scrollBy({ top: overlap, behavior: 'smooth' });
    } else {
      const overlap = box.right + 40 - panel.left;
      if (overlap > 0) window.scrollBy({ left: overlap, behavior: 'smooth' });
    }
  }

  window.addEventListener('resize', () => requestAnimationFrame(drawEdges));
  // Web fonts change card sizes once they arrive, so redraw the lines then.
  if (document.fonts) document.fonts.ready.then(() => requestAnimationFrame(drawEdges));

  // ---------- Shortest path view ----------
  $('#digimonList').innerHTML = ALL.map(n => `<option value="${esc(n)}">`).join('');
  const form = $('#finderForm');
  const input = $('#targetInput');
  const sortBy = $('#sortBy');
  const errEl = $('#finderError');
  const resultsEl = $('#finderResults');

  form.addEventListener('submit', e => { e.preventDefault(); runFinder(input.value); });
  sortBy.addEventListener('change', () => { if (input.value.trim()) runFinder(input.value); });

  function resolveName(q) {
    const n = norm(q);
    if (!n) return null;
    return ALL.find(x => norm(x) === n)
      || ALL.find(x => norm(x).startsWith(n))
      || ALL.find(x => norm(x).includes(n))
      || null;
  }

  function runFinder(query) {
    const target = resolveName(query);
    if (!target) {
      errEl.hidden = false;
      errEl.textContent = `No Digimon named "${query}" in the chart.`;
      resultsEl.innerHTML = '';
      return;
    }
    errEl.hidden = true;
    input.value = target;
    setUrl('find', target);

    const byEvos = (a, b) => a.evos - b.evos || a.totalLevels - b.totalLevels;
    const byLevels = (a, b) => a.totalLevels - b.totalLevels || a.evos - b.evos;
    const cmp = sortBy.value === 'levels' ? byLevels : byEvos;

    const all = STARTERS.map(s => analyze(s, target));
    const ok = all.filter(r => r.ok).sort(cmp);
    const bad = all.filter(r => !r.ok);

    // Ties share a rank.
    let rank = 0;
    ok.forEach((r, i) => { if (i === 0 || cmp(ok[i - 1], r) !== 0) rank = i + 1; r.rank = rank; });
    const best = ok.filter(r => r.rank === 1).map(r => r.starter);

    const summary = ok.length
      ? `Shortest path to <strong>${esc(target)}</strong>: <strong>${best.map(esc).join(', ')}</strong>
         (${ok[0].evos} digivolution${ok[0].evos === 1 ? '' : 's'}, LVL ${ok[0].lvl}, DLVL ${ok[0].dlvl}).`
      : `<strong>${esc(target)}</strong> can't be obtained from any starter.`;

    resultsEl.innerHTML = `<p class="result-summary">${summary}</p>
      <div class="results">
        ${ok.map(r => `
          <article class="result${r.rank === 1 ? ' best' : ''}">
            <header><h3>${sprite(r.starter)}${esc(r.starter)}</h3><span class="rank">${r.rank === 1 ? '★ BEST' : 'NO.' + r.rank}</span></header>
            ${metricsHTML(r)}
            <div class="chain">${r.order.map(n => `<span class="chip form">${sprite(n, 'xs')}${esc(n)}</span>`).join('<span class="arrow">›</span>')}</div>
            <details${r.rank === 1 ? ' open' : ''}><summary>Step-by-step plan</summary>${planHTML(r)}</details>
            <div class="actions" style="margin-top:10px"><button class="ghost" data-chart="${esc(r.starter)}">Show in chart →</button></div>
          </article>`).join('')}
        ${bad.map(r => `
          <article class="result none">
            <header><h3>${sprite(r.starter)}${esc(r.starter)}</h3><span class="rank">—</span></header>
            <p>Not obtainable from this starter${DATA[r.starter][target] ? `: needs ${esc(reqText(DATA[r.starter][target]))}, which loops back on itself` : ''}.</p>
          </article>`).join('')}
      </div>`;

    resultsEl.querySelectorAll('[data-chart]').forEach(b => b.onclick = () => {
      showView('chart');
      renderChart(b.dataset.chart, target);
    });
  }

  // ---------- Shareable links: ?starter=Veemon or ?find=Omnimon ----------
  function setUrl(key, value) {
    history.replaceState(null, '', `?${key}=${encodeURIComponent(value)}`);
  }

  // ---------- Fixed header: keep page content and the docked panel clear of it ----------
  const header = document.querySelector('.topbar');
  const setHeaderHeight = () =>
    document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px');
  setHeaderHeight();
  if (window.ResizeObserver) new ResizeObserver(setHeaderHeight).observe(header);

  // ---------- Init ----------
  const params = new URLSearchParams(location.search);
  const startParam = STARTERS.find(s => norm(s) === norm(params.get('starter') || ''));
  renderChart(startParam || currentStarter);
  if (params.get('find')) { showView('finder'); runFinder(params.get('find')); }
  else if (params.get('view') === 'finder') showView('finder');
})();
