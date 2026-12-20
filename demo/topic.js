/* Интерактив страниц тем (demo/content/*): подсказки к формулам, подсветка частей формулы
   и виджеты из директивы `:::widget имя аргументы`. TOPIC.mount(root, модуль) → функция очистки. */
(function () {
  'use strict';
  const $$ = (s, r) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Классы аминокислот: подпись, краткая подпись, цветовая группа */
  const CLS = {
    nonpolar: ['Неполярная (гидрофобная)', 'Неполярные', 'np'],
    gly: ['Неполярная (гидрофобная)', 'Неполярные', 'np'],
    anion: ['Полярная, анионогенная (−)', 'Анионогенные (−)', 'an'],
    cation: ['Полярная, катионогенная (+)', 'Катионогенные (+)', 'ca'],
    oh: ['Полярная незаряженная, −OH', '−OH', 'un'],
    sh: ['Полярная незаряженная, −SH', '−SH', 'un'],
    amide: ['Полярная незаряженная, −CONH₂', '−CONH₂', 'un'],
  };
  const GROUPS = [['all', 'Все'], ['np', 'Неполярные'], ['an', 'Анионогенные (−)'], ['ca', 'Катионогенные (+)'], ['un', 'Полярные незаряженные']];
  const grpOf = a => (CLS[a.cls] || CLS.gly)[2];

  /* ---------- Подсказки и подсветка частей формулы ---------- */
  function mathInteractions(root) {
    const TIPS = window.CONTENT_TIPS || [];
    const pop = document.createElement('div');
    pop.className = 'tip-pop'; pop.setAttribute('role', 'tooltip'); pop.hidden = true;
    document.body.appendChild(pop);
    const groupsOf = el => (el.dataset.grp || '').split(/\s+/).filter(Boolean);
    let pinned = null, cur = null;
    function light(groups, cls) {
      $$('[data-grp].' + cls, root).forEach(x => x.classList.remove(cls));
      if (!groups.length) return;
      $$('[data-grp]', root).forEach(x => { if (groupsOf(x).some(g => groups.includes(g))) x.classList.add(cls); });
    }
    function show(el) {
      const t = TIPS[+el.dataset.tip];
      if (t == null) return;
      cur = el;
      pop.textContent = t; pop.hidden = false;
      const r = el.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
      let x = r.left + r.width / 2 - w / 2, y = r.top - h - 10;
      x = Math.max(8, Math.min(x, innerWidth - w - 8));
      if (y < 64) y = r.bottom + 10;
      pop.style.left = x + 'px'; pop.style.top = y + 'px';
      light(groupsOf(el), 'is-hover');
    }
    function hide() { cur = null; pop.hidden = true; light([], 'is-hover'); }
    const tipEl = e => e.target.closest && e.target.closest('[data-tip]');
    const over = e => { const el = tipEl(e); if (el && root.contains(el)) show(el); };
    const out = e => { const el = tipEl(e); if (el && !el.contains(e.relatedTarget)) hide(); };
    const click = e => {
      const el = tipEl(e);
      if (el) { show(el); return; }
      const b = e.target.closest('.hl-link');
      if (!b) return;
      const on = b.getAttribute('aria-pressed') !== 'true';
      $$('.hl-link', root).forEach(x => x.setAttribute('aria-pressed', 'false'));
      pinned = on ? b.dataset.hl : null;
      if (on) b.setAttribute('aria-pressed', 'true');
      light(pinned ? [pinned] : [], 'is-hl');
    };
    const linkOver = e => { const b = e.target.closest('.hl-link'); if (b) light([b.dataset.hl], 'is-hover'); };
    const linkOut = e => { const b = e.target.closest('.hl-link'); if (b && !b.contains(e.relatedTarget)) light([], 'is-hover'); };
    const scroll = () => { if (cur) { if (cur.isConnected) show(cur); else hide(); } };
    root.addEventListener('pointerover', over);
    root.addEventListener('pointerout', out);
    root.addEventListener('click', click);
    root.addEventListener('pointerover', linkOver);
    root.addEventListener('pointerout', linkOut);
    root.addEventListener('focusin', linkOver);
    root.addEventListener('focusout', linkOut);
    addEventListener('scroll', scroll, true);
    $$('[data-tip]', root).forEach(el => el.classList.add('has-tip'));
    return () => { pop.remove(); removeEventListener('scroll', scroll, true); };
  }

  /* ---------- 20 аминокислот: фильтр + карточки + формула ---------- */
  function aaGrid(el, P) {
    const AA = P.aminoacids;
    let filter = 'all', sel = AA[0].id;
    el.innerHTML = `<div class="fchips" role="toolbar" aria-label="Фильтр по классу">${GROUPS.map(([g, t]) =>
      `<button type="button" class="fchip sl" data-g="${g}" aria-pressed="${g === filter}">${g === 'all' ? '' : `<i class="dot g-${g}"></i>`}${t}</button>`).join('')}</div>
      <div class="aa-body"><div class="aa-cards">${AA.map(a =>
      `<button type="button" class="aa-card sl g-${grpOf(a)}" data-aa="${a.id}" aria-pressed="false"><b class="aa-one">${a.one}</b><span class="aa-n">${a.name}</span><small>${a.ru} · ${a.en}</small></button>`).join('')}</div>
      <aside class="aa-detail" aria-live="polite"></aside></div>`;
    const det = el.querySelector('.aa-detail');
    function paint() {
      $$('.fchip', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.g === filter));
      $$('.aa-card', el).forEach(b => {
        const a = AA.find(x => x.id === b.dataset.aa);
        b.hidden = filter !== 'all' && grpOf(a) !== filter;
        b.setAttribute('aria-pressed', a.id === sel);
      });
      const a = AA.find(x => x.id === sel);
      det.className = 'aa-detail g-' + grpOf(a);
      det.innerHTML = `<div class="aa-dh"><b class="aa-one">${a.one}</b><div><h4>${a.name}</h4><small>${a.ru} · ${a.en} · ${a.one}</small></div></div>
        <span class="aa-cls"><i class="dot g-${grpOf(a)}"></i>${(CLS[a.cls] || CLS.gly)[0]}</span>
        <div class="math aa-fx">${a.fx}</div>
        <p class="aa-r"><span>Радикал:</span> ${a.rfx}</p>${a.note ? `<p class="aa-note">${esc(a.note)}</p>` : ''}`;
    }
    el.addEventListener('click', e => {
      const f = e.target.closest('.fchip');
      if (f) {
        filter = f.dataset.g;
        const vis = AA.filter(a => filter === 'all' || grpOf(a) === filter);
        if (!vis.some(a => a.id === sel)) sel = vis[0].id;
        return paint();
      }
      const c = e.target.closest('.aa-card');
      if (c) { sel = c.dataset.aa; paint(); if (matchMedia('(max-width: 959px)').matches) det.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); }
    });
    paint();
  }

  /* ---------- Дерево классификации ---------- */
  function aaTree(el, P) {
    const open = new Set(['root']);
    const byCls = id => P.aminoacids.filter(a => a.cls === id);
    const leafIds = n => n.children ? n.children.flatMap(leafIds) : [n.id];
    function node(n, id, depth) {
      const kids = n.children || [];
      const isOpen = open.has(id);
      const aas = kids.length ? [] : byCls(n.id);
      const cnt = leafIds(n).reduce((s, c) => s + byCls(c).length, 0);
      const gs = new Set(leafIds(n).map(c => grpOf({ cls: c }))), g = n.id && gs.size === 1 ? [...gs][0] : '';
      return `<li class="tn-item${isOpen ? ' is-open' : ''}">
        <button type="button" class="tn sl${g && depth ? ' g-' + g : ''}" data-node="${id}" aria-expanded="${isOpen}">
          <svg class="tn-ch" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
          <span class="tn-t"><b>${n.title}</b>${n.sub ? `<small>${n.sub}</small>` : ''}</span><span class="tn-c">${cnt}</span></button>
        <div class="tn-body"${isOpen ? '' : ' hidden'}>${n.text ? `<p class="tn-text">${n.text}</p>` : ''}
          ${aas.length ? `<div class="tn-aas">${aas.map(a => `<span class="aa-pill g-${grpOf(a)}"><b>${a.one}</b>${a.name}</span>`).join('')}</div>` : ''}
          ${kids.length ? `<ul class="tn-list">${kids.map(k => node(k, k.id, depth + 1)).join('')}</ul>` : ''}</div></li>`;
    }
    const allIds = [];
    (function walk(n, id) { allIds.push(id); (n.children || []).forEach(k => walk(k, k.id)); })(P.classes, 'root');
    function paint() {
      const all = allIds.every(i => open.has(i));
      el.innerHTML = `<div class="tn-tools"><button type="button" class="btn text sl" data-all>${all ? 'Свернуть всё' : 'Раскрыть всё'}</button></div>
        <ul class="tn-list tn-root">${node(P.classes, 'root', 0)}</ul>`;
    }
    el.addEventListener('click', e => {
      if (e.target.closest('[data-all]')) {
        const all = allIds.every(i => open.has(i));
        open.clear(); if (all) open.add('root'); else allIds.forEach(i => open.add(i));
        return paint();
      }
      const b = e.target.closest('[data-node]');
      if (!b) return;
      const id = b.dataset.node;
      if (open.has(id)) open.delete(id); else open.add(id);
      paint();
      el.querySelector(`[data-node="${id}"]`).focus();
    });
    paint();
  }

  /* ---------- Бусы: первичная структура ---------- */
  function chain(el, P, arg) {
    const byRu = Object.fromEntries(P.aminoacids.map(a => [a.ru, a]));
    const seq = (arg || '').split('-').map(s => byRu[s.trim()]).filter(Boolean);
    const step = 52, W = 80 + (seq.length - 1) * step + 96, H = 190;
    const pos = seq.map((a, i) => [80 + i * step, 98 + 46 * Math.sin(i * 0.62)]);
    const links = pos.slice(1).map((p, i) => `<line x1="${pos[i][0]}" y1="${pos[i][1]}" x2="${p[0]}" y2="${p[1]}"/>`).join('');
    const beads = seq.map((a, i) => `<g class="bead g-${grpOf(a)}" data-i="${i}" tabindex="0" role="img" aria-label="${i + 1}. ${a.name}" transform="translate(${pos[i][0]} ${pos[i][1]})"><circle r="21"/><text dy="4.5">${a.ru}</text></g>`).join('');
    el.innerHTML = `<div class="chain-scroll"><svg class="chain-svg" viewBox="0 0 ${W} ${H}" style="min-width:${Math.round(W * 0.72)}px" aria-label="Полипептидная цепь из ${seq.length} остатков">
        <text class="term" x="${pos[0][0] - 30}" y="${pos[0][1] - 32}" text-anchor="middle">H₂N–</text>
        <text class="term" x="${pos[pos.length - 1][0] + 6}" y="${pos[pos.length - 1][1] - 32}" text-anchor="middle">–COOH</text>
        <g class="links">${links}</g>${beads}</svg></div>
      <div class="chain-info" aria-live="polite"></div>
      <div class="legend">${GROUPS.slice(1).map(([g, t]) => `<span><i class="dot g-${g}"></i>${t}</span>`).join('')}</div>`;
    const info = el.querySelector('.chain-info');
    const idle = `<span class="muted">Наведите на бусину или выберите её клавишей Tab. Слева N-конец (свободная −NH₂), справа C-конец (свободная −COOH).</span>`;
    info.innerHTML = idle;
    function pick(i) {
      $$('.bead', el).forEach(b => b.classList.toggle('is-on', +b.dataset.i === i));
      if (i < 0) { info.innerHTML = idle; return; }
      const a = seq[i];
      info.innerHTML = `<b>${i + 1}. ${a.name}</b> <span class="muted">${a.ru} · ${a.en} · ${a.one}</span><span class="aa-cls"><i class="dot g-${grpOf(a)}"></i>${(CLS[a.cls] || CLS.gly)[0]}</span>${i === 0 ? '<span class="muted">N-конец цепи</span>' : i === seq.length - 1 ? '<span class="muted">C-конец цепи</span>' : ''}`;
    }
    const svg = el.querySelector('svg');
    svg.addEventListener('pointerover', e => { const b = e.target.closest('.bead'); if (b) pick(+b.dataset.i); });
    svg.addEventListener('click', e => { const b = e.target.closest('.bead'); if (b) pick(+b.dataset.i); });
    svg.addEventListener('focusin', e => { const b = e.target.closest('.bead'); if (b) pick(+b.dataset.i); });
    svg.addEventListener('keydown', e => {
      const b = e.target.closest('.bead');
      if (!b || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault(); e.stopPropagation();
      const n = Math.max(0, Math.min(seq.length - 1, +b.dataset.i + (e.key === 'ArrowRight' ? 1 : -1)));
      el.querySelector(`.bead[data-i="${n}"]`).focus();
    });
  }

  /* ---------- Олигомер: сборка из протомеров ---------- */
  function oligomer(el) {
    // 4 протомера 2×2; на каждой общей грани — пара комплементарных участков (выступ и впадина)
    const S = 96, X0 = 120, Y0 = 60;
    const P4 = [[0, 0, -1, -1], [1, 0, 1, -1], [0, 1, -1, 1], [1, 1, 1, 1]];
    const sites = [ // [грань: v — вертикальная, h — горизонтальная], координата, буква, цвет
      ['v', X0 + S, Y0 + S / 2, 'А', 1], ['v', X0 + S, Y0 + S * 1.5, 'Б', 2], ['h', X0 + S / 2, Y0 + S, 'В', 3], ['h', X0 + S * 1.5, Y0 + S, 'Г', 4]];
    const owner = (s, side) => s[0] === 'v' ? (s[2] < Y0 + S ? (side ? 1 : 0) : (side ? 3 : 2)) : (s[1] < X0 + S ? (side ? 2 : 0) : (side ? 3 : 1));
    const prot = P4.map(([c, r, dx, dy], i) => {
      const own = sites.flatMap(s => [0, 1].filter(side => owner(s, side) === i).map(side => {
        const [o, x, y, l, k] = s, tab = side === 0;
        const tx = o === 'v' ? x + (tab ? -12 : 14) : x, ty = o === 'v' ? y + 4 : y + (tab ? -8 : 18);
        return `<path class="site k${k}" d="${o === 'v' ? `M${x} ${y - 13}a13 13 0 0 ${tab ? 1 : 0} 0 26` : `M${x - 13} ${y}a13 13 0 0 ${tab ? 0 : 1} 26 0`}"/><text class="site-l" x="${tx}" y="${ty}" text-anchor="middle">${l}${tab ? '' : '′'}</text>`;
      })).join('');
      return `<g class="prot" style="--dx:${dx * 26}px;--dy:${dy * 22}px"><rect x="${X0 + c * S + 3}" y="${Y0 + r * S + 3}" width="${S - 6}" height="${S - 6}" rx="22"/>${own}<text class="prot-l" x="${X0 + c * S + S / 2}" y="${Y0 + r * S + S / 2 + 5}" text-anchor="middle">${i + 1}</text></g>`;
    }).join('');
    el.innerHTML = `<svg class="olig-svg is-joined" viewBox="40 0 352 312" role="img" aria-label="Олигомерный белок из четырёх протомеров">${prot}</svg>
      <div class="w-ctrl"><button type="button" class="btn tonal sl" data-olig>Разделить на протомеры</button><span class="w-status" aria-live="polite">Олигомер: 4 протомера соединены комплементарными участками А–А′, Б–Б′, В–В′, Г–Г′</span></div>`;
    const svg = el.querySelector('svg'), b = el.querySelector('[data-olig]'), st = el.querySelector('.w-status');
    b.addEventListener('click', () => {
      const j = svg.classList.toggle('is-joined');
      b.textContent = j ? 'Разделить на протомеры' : 'Собрать олигомер';
      st.textContent = j ? 'Олигомер: 4 протомера соединены комплементарными участками А–А′, Б–Б′, В–В′, Г–Г′' : '4 отдельных протомера. Каждый — одна полипептидная цепь со своей первичной, вторичной и третичной структурой';
    });
  }

  /* ---------- Лиганд и активный центр: подбор по форме и заряду ---------- */
  function ligand(el) {
    const L = [
      { id: 'ok', t: 'Треугольник «+»', d: 'M-34 -26 L34 -26 L0 30 Z', q: '+', fit: true, msg: 'Подходит: форма и заряд соответствуют активному центру. Лиганд связан.' },
      { id: 'q', t: 'Треугольник «−»', d: 'M-34 -26 L34 -26 L0 30 Z', q: '−', fit: false, msg: 'Форма подходит, но заряд одноимённый: нет химического соответствия, связывания нет.' },
      { id: 'c', t: 'Круг', d: 'M0 -30 a30 30 0 1 1 0 60 a30 30 0 1 1 0 -60', q: '+', fit: false, msg: 'Не подходит по форме: нет пространственного соответствия.' },
      { id: 's', t: 'Квадрат', d: 'M-28 -28 h56 v56 h-56 Z', q: '+', fit: false, msg: 'Не подходит по форме: нет пространственного соответствия.' }
    ];
    const ico = l => `<svg viewBox="-36 -36 72 72" aria-hidden="true"><path d="${l.d}"/><text dy="${l.id === 'ok' || l.id === 'q' ? -2 : 7}" text-anchor="middle">${l.q}</text></svg>`;
    el.innerHTML = `<svg class="lig-svg" viewBox="0 0 360 250" role="img" aria-label="Белок с активным центром и лиганд">
        <path class="prot-body" d="M16 236 V128 q0-24 24-24 H136 L180 170 L224 104 H320 q24 0 24 24 V236 Z"/>
        <circle class="pocket-q" cx="180" cy="196" r="13"/><text class="pocket-qt" x="180" y="202" text-anchor="middle">−</text>
        <text class="lig-cap" x="40" y="222">белок</text><text class="lig-cap ac" x="236" y="94">активный центр</text>
        <g class="lig" style="transform:translate(180px,40px)"><path d="${L[0].d}"/><text class="lig-q" y="-2" text-anchor="middle">+</text></g></svg>
      <div class="lig-pick" role="group" aria-label="Выберите лиганд">${L.map(l => `<button type="button" class="lig-b sl" data-l="${l.id}" aria-label="${l.t}">${ico(l)}</button>`).join('')}</div>
      <p class="w-status" aria-live="polite">Выберите молекулу и проверьте, свяжется ли она с белком.</p>`;
    const g = el.querySelector('.lig'), path = g.querySelector('path'), q = g.querySelector('text'), st = el.querySelector('.w-status');
    let timer = 0;
    el.querySelector('.lig-pick').addEventListener('click', e => {
      const b = e.target.closest('[data-l]');
      if (!b) return;
      const l = L.find(x => x.id === b.dataset.l);
      clearTimeout(timer);
      $$('.lig-b', el).forEach(x => x.setAttribute('aria-pressed', x === b));
      g.classList.remove('is-fit', 'is-bad');
      g.style.transition = 'none'; g.style.transform = 'translate(180px,40px)';
      path.setAttribute('d', l.d); q.textContent = l.q; q.setAttribute('y', l.id === 'ok' || l.id === 'q' ? -2 : 7);
      g.getBoundingClientRect();
      g.style.transition = '';
      st.textContent = 'Связывание…';
      requestAnimationFrame(() => {
        g.style.transform = l.fit ? 'translate(180px,131px)' : `translate(180px,${l.id === 'q' ? 108 : 62}px)`;
        timer = setTimeout(() => {
          g.classList.add(l.fit ? 'is-fit' : 'is-bad');
          st.textContent = l.msg;
          if (!l.fit) timer = setTimeout(() => { g.style.transform = 'translate(180px,40px)'; }, 260);
        }, reduced() ? 0 : 520);
      });
    });
  }

  /* ---------- Денатурация / ренатурация ---------- */
  function denature(el, P, arg) {
    const re = arg === 'renature';
    const N = 16;
    // нативная укладка: «змейка» 4×4 с небольшим разбросом; развёрнутая — волна во всю ширину
    const nat = [], unf = [];
    for (let i = 0; i < N; i++) {
      const r = Math.floor(i / 4), c = r % 2 ? 3 - i % 4 : i % 4;
      nat.push([209 + c * 34 + (i * 37 % 7 - 3), 59 + r * 34 + (i * 53 % 7 - 3)]);
      unf.push([28 + i * 30.9, 110 + 30 * Math.sin(i * 0.95)]);
    }
    const weak = [[0, 7], [2, 5], [6, 9], [10, 13], [8, 15], [4, 11]];
    const hyd = new Set([1, 6, 9, 10, 13]);
    el.innerHTML = `<svg class="den-svg" viewBox="0 0 520 220" role="img" aria-label="Модель белковой цепи"><g class="weak">${weak.map(() => '<line/>').join('')}</g><g class="pep">${Array.from({ length: N - 1 }, () => '<line/>').join('')}</g>${Array.from({ length: N }, (_, i) => `<circle class="${hyd.has(i) ? 'hyd' : ''}" r="11"/>`).join('')}</svg>
      <div class="den-legend"><span><i class="ln solid"></i>пептидные связи</span><span><i class="ln dash"></i>слабые связи</span><span><i class="dot hyd"></i>гидрофобные радикалы</span></div>
      ${re ? `<div class="w-ctrl"><button type="button" class="btn sl" data-act="den">Добавить мочевину и β-меркаптоэтанол</button><button type="button" class="btn tonal sl" data-act="ren" disabled>Удалить агенты</button></div>`
        : `<div class="fchips" role="group" aria-label="Денатурирующий агент">${[['heat', 'Нагревание > 60 °C', 'Разрушены слабые связи в белке.'], ['acid', 'Кислота или щёлочь', 'Изменилась ионизация ионогенных групп: разорваны ионные и водородные связи.'], ['urea', 'Мочевина', 'Мочевина образует водородные связи с белком и разрушает внутримолекулярные.'], ['alc', 'Спирт, фенол, хлорамин', 'Разрушены гидрофобные и водородные связи.'], ['hg', 'Соли тяжёлых металлов', 'Образовались нерастворимые соли белка с ионами тяжёлых металлов.']].map(([k, t, m]) => `<button type="button" class="fchip sl" data-act="den" data-m="${esc(m)}">${t}</button>`).join('')}<button type="button" class="fchip sl reset" data-act="reset" hidden>Вернуть нативный белок</button></div>`}
      <div class="den-state" aria-live="polite"></div>`;
    const svg = el.querySelector('svg'), circles = $$('circle', svg), pl = $$('.pep line', svg), wl = $$('.weak line', svg), state = el.querySelector('.den-state');
    let t = 0, raf = 0;
    function draw(k) {
      const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const p = nat.map((a, i) => [a[0] + (unf[i][0] - a[0]) * e, a[1] + (unf[i][1] - a[1]) * e]);
      circles.forEach((c, i) => { c.setAttribute('cx', p[i][0].toFixed(1)); c.setAttribute('cy', p[i][1].toFixed(1)); });
      pl.forEach((l, i) => { l.setAttribute('x1', p[i][0]); l.setAttribute('y1', p[i][1]); l.setAttribute('x2', p[i + 1][0]); l.setAttribute('y2', p[i + 1][1]); });
      wl.forEach((l, i) => { const [a, b] = weak[i]; l.setAttribute('x1', p[a][0]); l.setAttribute('y1', p[a][1]); l.setAttribute('x2', p[b][0]); l.setAttribute('y2', p[b][1]); });
      svg.style.setProperty('--weak', Math.max(0, 1 - k * 2.2).toFixed(2));
    }
    function anim(to, ms) {
      cancelAnimationFrame(raf);
      if (reduced()) { t = to; return draw(t); }
      const from = t, t0 = performance.now();
      const tick = now => { const k = Math.min(1, (now - t0) / ms); t = from + (to - from) * k; draw(t); if (k < 1) raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick);
    }
    function setState(denat, msg) {
      state.innerHTML = `<span class="badge-s ${denat ? 'bad' : 'ok'}">${denat ? 'Денатурирован' : 'Нативная конформация'}</span>
        <span>Биологическая активность: <b>${denat ? 'утрачена' : 'есть'}</b></span><span>Первичная структура: <b>сохранена</b></span>${msg ? `<p class="muted">${msg}</p>` : ''}`;
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled) return;
      const a = b.dataset.act;
      if (a === 'den') {
        anim(1, 1100);
        if (re) { el.querySelector('[data-act="den"]').disabled = true; el.querySelector('[data-act="ren"]').disabled = false; setState(true, 'Мочевина разрушила водородные связи, β-меркаптоэтанол — дисульфидные мостики. Цепь развернулась.'); }
        else { $$('.fchip', el).forEach(x => x.setAttribute('aria-pressed', x === b)); el.querySelector('.reset').hidden = false; setState(true, b.dataset.m); }
      } else {
        anim(0, a === 'ren' ? 1800 : 900);
        if (re) { el.querySelector('[data-act="den"]').disabled = false; el.querySelector('[data-act="ren"]').disabled = true; setState(false, 'Агенты удалены: цепь сама свернулась в нативную конформацию с наименьшей свободной энергией, функция восстановлена.'); }
        else { $$('.fchip', el).forEach(x => x.setAttribute('aria-pressed', 'false')); b.hidden = true; setState(false, ''); }
      }
    });
    draw(0); setState(false, '');
    return () => cancelAnimationFrame(raf);
  }

  /* ---------- Пошаговый список ---------- */
  function steps(el) {
    const items = $$(':scope > ol > li', el);
    if (items.length < 2) return;
    let cur = 0;
    const ctrl = document.createElement('div');
    ctrl.className = 'w-ctrl';
    ctrl.innerHTML = `<button type="button" class="btn sl" data-s="-1">Назад</button><button type="button" class="btn tonal sl" data-s="1">Далее</button><span class="w-status"></span><button type="button" class="btn text sl" data-s="all">Показать все</button>`;
    el.appendChild(ctrl);
    function paint() {
      items.forEach((li, i) => { li.classList.toggle('is-cur', i === cur); li.classList.toggle('is-future', i > cur); });
      ctrl.querySelector('[data-s="-1"]').disabled = cur === 0;
      ctrl.querySelector('[data-s="1"]').disabled = cur >= items.length - 1;
      ctrl.querySelector('[data-s="all"]').hidden = cur >= items.length - 1;
      ctrl.querySelector('.w-status').textContent = `Шаг ${Math.min(cur + 1, items.length)} из ${items.length}`;
    }
    ctrl.addEventListener('click', e => {
      const b = e.target.closest('[data-s]');
      if (!b) return;
      cur = b.dataset.s === 'all' ? items.length - 1 : Math.max(0, Math.min(items.length - 1, cur + +b.dataset.s));
      paint();
    });
    items.forEach((li, i) => li.addEventListener('click', () => { if (i <= cur + 1) { cur = i; paint(); } }));
    paint();
  }

  /* ---------- 3D-модели (three.js, demo/vendor/mol3d.js грузится по требованию) ---------- */
  let mol3dLoad = null;
  function loadMol3d() {
    if (window.MOL3D) return Promise.resolve(window.MOL3D);
    return (mol3dLoad ||= new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = 'vendor/mol3d.js'; s.onload = () => ok(window.MOL3D); s.onerror = fail;
      document.head.appendChild(s);
    }));
  }
  const M3 = {
    levels: {
      t: 'Уровни структуры белка',
      ctl: [['1', 'Первичная'], ['2', 'Вторичная'], ['3', 'Третичная'], ['4', 'Четвертичная']],
      cap: ['Первичная: аминокислотные остатки соединены пептидными связями в линейную цепь. Цвет бусины — класс радикала.',
        'Вторичная: цепь закручивается в α-спираль. Пунктир — водородные связи между C=O и N–H остова через каждые 4 остатка.',
        'Третичная: участки цепи сближаются и укладываются в компактную глобулу.',
        'Четвертичная: несколько полипептидных цепей — протомеров — объединяются в олигомер. Каждый протомер — своим цветом.']
    },
    helix: { t: 'α-спираль', cap: 'Остов закручен в спираль: 3,6 остатка на виток. Пунктир — водородные связи C=O остатка n с N–H остатка n+4, они идут вдоль оси спирали. Зелёные шары — радикалы, они смотрят наружу.' },
    sheet: { t: 'β-структура', ctl: [['anti', 'Антипараллельная'], ['par', 'Параллельная']], cap: ['Соседние участки идут навстречу друг другу; на концах — β-изгибы. Пунктир — водородные связи между участками.', 'Все участки идут в одном направлении (стрелки — от N- к C-концу). Пунктир — водородные связи.'] },
    zipper: { t: 'Лейциновая застёжка-молния', cap: 'Две α-спирали разных белков сцепляются гидрофобными радикалами лейцина (оранжевые), которые стоят через каждые 7 остатков.' },
    zinc: { t: 'Цинковый палец', cap: 'Ион Zn²⁺ (серый) удерживают атомы серы двух цистеинов (жёлтые) и атомы азота двух гистидинов (синие). α-спираль «пальца» входит в бороздку ДНК.' },
    ribonuclease: { t: 'Рибонуклеаза: денатурация и ренатурация', cap: 'Жёлтые бусины — цистеины, жёлтые палочки — 4 дисульфидные связи нативной молекулы.' }
  };
  function mol3d(el, P, arg) {
    const kind = arg.split(/\s+/)[0], cfg = M3[kind];
    if (!cfg) return;
    const fb = el.querySelector('.widget-fallback');
    const hint = matchMedia('(hover: hover)').matches ? 'Потяните мышью, чтобы повернуть' : 'Ведите пальцем вбок, чтобы повернуть';
    const ui = document.createElement('div');
    ui.className = 'm3';
    const controls = kind === 'helix'
      ? `<div class="fchips"><button type="button" class="fchip sl" data-tg="hb" aria-pressed="true">Водородные связи</button><button type="button" class="fchip sl" data-tg="radicals" aria-pressed="true">Радикалы</button></div>`
      : kind === 'zipper' ? `<div class="w-ctrl"><button type="button" class="btn tonal sl" data-on="1">Расстегнуть</button></div>`
      : kind === 'zinc' ? `<div class="w-ctrl"><button type="button" class="btn tonal sl" data-on="1">Отделить от ДНК</button></div>`
      : kind === 'ribonuclease' ? `<div class="w-ctrl"><button type="button" class="btn sl" data-rs="den">Добавить мочевину и β-меркаптоэтанол</button><button type="button" class="btn tonal sl" data-rs="nat" disabled>Удалить агенты</button></div>`
      : cfg.ctl ? `<div class="fchips" role="group" aria-label="${cfg.t}">${cfg.ctl.map(([v, t], i) => `<button type="button" class="fchip sl" data-v="${v}" aria-pressed="${i === 0}">${t}</button>`).join('')}${kind === 'levels' ? '<button type="button" class="fchip sl play" data-play>▶ По порядку</button>' : ''}</div>` : '';
    ui.innerHTML = `<div class="m3-view" role="img" aria-label="3D-модель: ${cfg.t}"><span class="m3-badge">3D</span><span class="m3-load">Загрузка модели…</span></div>
      <p class="m3-hint">${hint}</p>${controls}<p class="w-status m3-cap" aria-live="polite">${Array.isArray(cfg.cap) ? cfg.cap[0] : cfg.cap}</p>`;
    el.prepend(ui);
    el.classList.add('is-3d');
    const view = ui.querySelector('.m3-view'), cap = ui.querySelector('.m3-cap');
    let api = null, dead = false, timer = 0;
    const fail = () => { el.classList.remove('is-3d'); ui.remove(); };
    loadMol3d().then(M => {
      if (dead) return;
      api = M && M.mount(view, kind, {});
      if (!api) return fail();
      view.querySelector('.m3-load').remove();
      if (kind === 'helix') api.set({ hb: true, radicals: true });
    }).catch(fail);
    const helixState = { hb: true, radicals: true };
    ui.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || !api) return;
      if (b.dataset.tg) {
        helixState[b.dataset.tg] = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', helixState[b.dataset.tg]); api.set({ ...helixState });
      } else if (b.dataset.on) {
        const on = b.dataset.on !== '1';
        b.dataset.on = on ? '1' : '0';
        b.textContent = kind === 'zipper' ? (on ? 'Расстегнуть' : 'Застегнуть') : (on ? 'Отделить от ДНК' : 'Связать с ДНК');
        api.set(on);
      } else if (b.dataset.rs) {
        const den = b.dataset.rs === 'den';
        api.set(den ? 'den' : 'nat');
        ui.querySelector('[data-rs="den"]').disabled = den; ui.querySelector('[data-rs="nat"]').disabled = !den;
        cap.innerHTML = den ? '<span class="badge-s bad">Денатурирована</span> Мочевина разрушила водородные связи, β-меркаптоэтанол — дисульфидные мостики. Цепь развернулась, активность утрачена. Первичная структура сохранена.'
          : '<span class="badge-s ok">Нативная конформация</span> Агенты удалены: цепь сама свернулась в конформацию с наименьшей свободной энергией, дисульфидные связи восстановились, функция вернулась.';
      } else if (b.dataset.v || b.dataset.play !== undefined) {
        const chips = [...ui.querySelectorAll('[data-v]')];
        const pick = i => { chips.forEach((c, j) => c.setAttribute('aria-pressed', j === i)); cap.textContent = cfg.cap[i]; api.set(kind === 'levels' ? i : chips[i].dataset.v); };
        clearTimeout(timer);
        if (b.dataset.play !== undefined) {
          let i = 0; const run = () => { pick(i); if (++i < chips.length) timer = setTimeout(run, 2600); };
          run();
        } else pick(chips.indexOf(b));
      }
    });
    return () => { dead = true; clearTimeout(timer); if (api) api.destroy(); };
  }

  /* ---------- Синапс: передача сигнала, атропин, дитилин (анимированная SVG-схема) ---------- */
  function synapse(el, P, arg) {
    const fixed = ['atropine', 'ditilin'].includes(arg) ? arg : null;
    let mode = fixed || 'norm';
    const fb = el.querySelector('.widget-fallback');
    const box = document.createElement('div');
    box.className = 'syn';
    const ach = Array.from({ length: 6 }, (_, i) => `<g class="ach" data-i="${i}"><circle r="6"/><text dy="3.2">+</text></g>`).join('');
    box.innerHTML = `<svg class="syn-svg" viewBox="0 0 400 300" role="img" aria-label="Схема синапса">
        <path class="pre" d="M60 -2 V78 Q60 124 112 124 H288 Q340 124 340 78 V-2 Z"/>
        <text class="lbl" x="200" y="18" text-anchor="middle">аксон (пресинаптическое окончание)</text>
        <g class="ca">${[0, 1, 2].map(i => `<g class="ion" data-i="${i}"><circle r="7"/><text dy="3">Ca²⁺</text></g>`).join('')}</g>
        <g class="ves" data-v="0"><circle cx="130" cy="72" r="17"/></g><g class="ves" data-v="1"><circle cx="270" cy="72" r="17"/></g>
        <g class="ves main"><circle r="18"/>${[[-6, -5], [6, -5], [-6, 6], [6, 6]].map(([x, y]) => `<circle class="vd" cx="${x}" cy="${y}" r="3.6"/>`).join('')}</g>
        <text class="lbl sm" x="372" y="166" text-anchor="end">синаптическая щель</text>
        <path class="post" d="M0 214 Q200 196 400 214 V302 H0 Z"/>
        <text class="lbl" x="200" y="290" text-anchor="middle">мышечная клетка (постсинаптическая мембрана)</text>
        ${[150, 250].map((x, i) => `<g class="rec" data-r="${i}" transform="translate(${x} 205)"><path d="M-22 0 V-14 Q-22 -20 -15 -20 H-9 V-6 A9 9 0 0 0 9 -6 V-20 H15 Q22 -20 22 -14 V0 Z"/></g>`).join('')}
        <text class="lbl sm rec-l" x="200" y="246" text-anchor="middle">${mode === 'ditilin' || mode === 'norm' ? 'Н-холинорецепторы' : 'М-холинорецепторы'}</text>
        <g class="blk-mol">${[150, 250].map((x, i) => `<g class="atr" data-i="${i}" transform="translate(${x} 196)"><rect x="-10" y="-9" width="20" height="18" rx="5"/></g>`).join('')}</g>
        <g class="dit-mol">${[150, 250].map((x, i) => `<g class="dit" data-i="${i}"><line x1="-9" y1="0" x2="9" y2="0"/><circle cx="-9" r="6.5"/><circle cx="9" r="6.5"/></g>`).join('')}</g>
        ${ach}
        <g class="ache" transform="translate(330 188)"><circle r="13"/><text dy="3.5">АХЭ</text></g>
      </svg>
      <div class="w-ctrl">${fixed ? '' : `<div class="fchips" role="group" aria-label="Что попадает в синапс">${[['norm', 'Ацетилхолин'], ['atropine', 'Атропин'], ['ditilin', 'Дитилин']].map(([v, t]) => `<button type="button" class="fchip sl" data-m="${v}" aria-pressed="${v === mode}">${t}</button>`).join('')}</div>`}
        <button type="button" class="btn tonal sl" data-pp>Пауза</button><button type="button" class="btn tonal sl" data-lab aria-pressed="true" hidden>Подписи</button></div>
      <p class="w-status syn-st" aria-live="polite"></p>`;
    el.prepend(box);
    if (fb) fb.hidden = true;
    const svg = box.querySelector('svg'), st = box.querySelector('.syn-st'), pp = box.querySelector('[data-pp]');
    // 3D-модель синапса (three.js); SVG-схема остаётся запасным вариантом без WebGL
    let api3 = null, dead = false, showLab = true;
    const v3 = document.createElement('div');
    v3.className = 'syn-3d';
    const hint3 = matchMedia('(hover: hover)').matches ? 'Потяните мышью, чтобы повернуть' : 'Ведите пальцем вбок, чтобы повернуть';
    const LEG = [['#A98BFF', 'Ca²⁺'], ['#FFC24A', 'ацетилхолин'], ['#8FD3FF', 'Na⁺'], ['#9BDB5A', 'ацетилхолинэстераза'], ['#8E6BD8', 'холинорецептор'], ['#3FC6B8', 'Na⁺-канал'], ['#FF4D63', 'атропин / дитилин']];
    v3.innerHTML = `<div class="m3-view" role="img" aria-label="3D-модель нервно-мышечного синапса в разрезе"><span class="m3-badge">3D</span><span class="m3-load">Загрузка модели…</span></div>
      <p class="m3-hint">${hint3}</p><ul class="syn-leg">${LEG.map(([c, t]) => `<li><i style="background:${c}"></i>${t}</li>`).join('')}</ul>`;
    const no3d = () => { v3.remove(); svg.style.display = ''; };
    if (window.MOL3D && !window.MOL3D.webgl()) no3d();
    else {
      box.prepend(v3); svg.style.display = 'none';
      loadMol3d().then(M => {
        if (dead) return;
        api3 = M && M.mount(v3.querySelector('.m3-view'), 'synapse', {});
        if (!api3) return no3d();
        v3.querySelector('.m3-load').remove();
        box.querySelector('[data-lab]').hidden = false;
        last = ''; kick();
      }).catch(no3d);
    }
    const q = s => [...svg.querySelectorAll(s)];
    const ions = q('.ion'), vMain = svg.querySelector('.ves.main'), achs = q('.ach'), recs = q('.rec'), atrs = q('.atr'), dits = q('.dit'), ache = svg.querySelector('.ache'), post = svg.querySelector('.post'), recL = svg.querySelector('.rec-l');
    const T = 8;
    const seg = (t, a, b) => clamp01((t - a) / (b - a));
    function clamp01(x) { return Math.max(0, Math.min(1, x)); }
    const E = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    const targets = [[150, 192], [250, 192], [120, 172], [205, 182], [280, 176], [175, 168]];
    const TEXT = {
      norm: [[0, 'Нервный импульс: в окончание входят ионы Ca²⁺.'], [1, 'Пузырёк с ацетилхолином сливается с мембраной.'], [1.8, 'Ацетилхолин выходит в синаптическую щель.'], [3, 'Ацетилхолин связался с холинорецепторами: каналы открыты, мышца сокращается.'], [4.8, 'Ацетилхолинэстераза расщепляет ацетилхолин — рецептор освобождается, мышца расслабляется.']],
      atropine: [[0, 'Атропин заранее занял М-холинорецепторы.'], [1, 'Нервный импульс: пузырёк с ацетилхолином сливается с мембраной.'], [1.8, 'Ацетилхолин выходит в щель, но место в активном центре занято.'], [3, 'Ацетилхолин не может связаться: гладкая мышца не сокращается — спазмолитический эффект.'], [4.8, 'Свободный ацетилхолин расщепляется ацетилхолинэстеразой. Атропин остаётся на рецепторе.']],
      ditilin: [[0, 'Дитилин поступает в синапс и связывается с Н-холинорецепторами вместо ацетилхолина.'], [1.8, 'Каналы открываются: возникает деполяризация.'], [3, 'Ацетилхолинэстераза не разрушает дитилин — он долго остаётся на рецепторе.'], [4.8, 'Мембрана постоянно деполяризована, новые импульсы не проходят — стойкое расслабление мышцы.']]
    };
    let t0 = performance.now(), paused = reduced(), tp = 3.4, raf = 0, last = '';
    function draw(t) {
      const m = mode;
      // Ca²⁺
      ions.forEach((g, i) => { const k = seg(t, 0.1 + i * 0.15, 0.9 + i * 0.15); g.setAttribute('transform', `translate(${40 + k * (110 + i * 50)} ${40 + i * 22 + k * 30})`); g.style.opacity = t < 1.6 ? (k > 0 ? 1 : 0) : 1 - seg(t, 1.6, 2); });
      svg.classList.toggle('impulse', t > 0.05 && t < 1.2);
      // пузырёк: спуск и слияние
      const v = seg(t, 0.8, 1.6);
      vMain.setAttribute('transform', `translate(200 ${62 + E(v) * 46})`);
      vMain.style.opacity = t < 1.6 ? 1 : t < 6.5 ? 1 - seg(t, 1.6, 1.9) : seg(t, 6.5, 7.4);
      // ацетилхолин
      const bindOk = m === 'norm';
      achs.forEach((g, i) => {
        const k = E(seg(t, 1.7 + i * 0.06, 2.9 + i * 0.06));
        let [tx, ty] = targets[i];
        if (!bindOk && i < 2) { tx = i ? 268 : 132; ty = 176; }
        const x = 200 + (tx - 200) * k, y = 122 + (ty - 122) * k + (t > 2.9 && !(bindOk && i < 2) ? Math.sin(t * 3 + i) * 3 : 0);
        g.setAttribute('transform', `translate(${x} ${y})`);
        const cut = seg(t, 4.8 + (bindOk && i < 2 ? 0.4 : 0), 5.6 + (bindOk && i < 2 ? 0.4 : 0));
        g.style.opacity = t < 1.7 ? 0 : 1 - cut;
      });
      // рецепторы
      const on = m === 'norm' ? (t > 2.9 && t < 5.4) : m === 'ditilin' ? t > 1.6 : false;
      recs.forEach(r => { r.classList.toggle('is-on', on); r.classList.toggle('is-block', m === 'atropine'); });
      post.classList.toggle('is-on', m === 'norm' && on);
      post.classList.toggle('is-dep', m === 'ditilin' && t > 1.6);
      // атропин сидит в рецепторах
      atrs.forEach(a => { a.style.display = m === 'atropine' ? '' : 'none'; });
      // дитилин: прилетает сбоку и остаётся
      dits.forEach((d, i) => {
        d.style.display = m === 'ditilin' ? '' : 'none';
        const k = E(seg(t, 0.2 + i * 0.2, 1.6 + i * 0.2));
        const x0 = i ? 400 : 0, x1 = i ? 250 : 150;
        d.setAttribute('transform', `translate(${x0 + (x1 - x0) * k} ${160 + (194 - 160) * k})`);
      });
      // ацетилхолинэстераза работает
      ache.classList.toggle('is-on', t > 4.6 && t < 6.2);
      ache.classList.toggle('is-fail', m === 'ditilin' && t > 4.6 && t < 6.2);
      recL.textContent = m === 'atropine' ? 'М-холинорецепторы' : 'Н-холинорецепторы';
      if (api3) api3.set({ mode: m, t, labels: showLab });
      const msg = (TEXT[m].filter(([a]) => t >= a).pop() || TEXT[m][0])[1];
      if (msg !== last) { st.textContent = msg; last = msg; }
    }
    let visible = false;
    const loop = now => {
      raf = 0;
      const t = paused ? tp : Math.max(0, (now - t0) / 1000) % T;
      if (!paused) tp = t;
      draw(t);
      if (!paused && visible && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const io = new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); if (visible) kick(); });
    io.observe(box);
    pp.textContent = paused ? '▶ Запустить' : 'Пауза';
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.m) { mode = b.dataset.m; box.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', x === b)); t0 = performance.now(); tp = 0; last = ''; kick(); }
      if (b.dataset.lab !== undefined) { showLab = !showLab; b.setAttribute('aria-pressed', showLab); kick(); }
      if (b.dataset.pp !== undefined) { paused = !paused; if (!paused) t0 = performance.now() - tp * 1000; pp.textContent = paused ? '▶ Запустить' : 'Пауза'; kick(); }
    });
    draw(tp); kick();
    return () => { dead = true; cancelAnimationFrame(raf); io.disconnect(); if (api3) api3.destroy(); };
  }

  const WIDGETS = { 'aa-grid': aaGrid, 'aa-tree': aaTree, chain, oligomer, ligand, denature, steps, mol3d, synapse };

  function mount(root, P) {
    const stops = [mathInteractions(root)];
    $$('[data-widget]', root).forEach(el => {
      const fn = WIDGETS[el.dataset.widget];
      if (!fn) return;
      try { const s = fn(el, P, el.dataset.arg || ''); if (typeof s === 'function') stops.push(s); }
      catch (err) { console.error('widget', el.dataset.widget, err); }
    });
    return () => stops.forEach(f => f());
  }
  window.TOPIC = { mount };
})();
