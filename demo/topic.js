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
    anion: ['Полярная, анионогенная (−)', 'Анионогенные (−)', 'an'],
    cation: ['Полярная, катионогенная (+)', 'Катионогенные (+)', 'ca'],
    oh: ['Полярная незаряженная, −OH', '−OH', 'un'],
    sh: ['Полярная незаряженная, −SH', '−SH', 'un'],
    amide: ['Полярная незаряженная, −CONH₂', '−CONH₂', 'un'],
    gly: ['Глицин: в материале блока не классифицирован', 'Глицин', 'gl']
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
        <ul class="tn-list tn-root">${node(P.classes, 'root', 0)}</ul>
        <p class="tn-foot"><span class="aa-pill g-gl"><b>G</b>Глицин</span> в материале блока не отнесён ни к одной группе: его радикал — атом водорода.</p>`;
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
      <div class="legend">${GROUPS.slice(1).map(([g, t]) => `<span><i class="dot g-${g}"></i>${t}</span>`).join('')}<span><i class="dot g-gl"></i>Глицин</span></div>`;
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

  const WIDGETS = { 'aa-grid': aaGrid, 'aa-tree': aaTree, chain, oligomer, ligand, denature, steps };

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
