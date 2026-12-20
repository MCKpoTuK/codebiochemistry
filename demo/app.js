/* Биохимия — демо. Роутер по хэшу, сцены уровней и полный компонент «Гликолиз». */
(function () {
  'use strict';
  const D = window.BIO;
  const G = D.glycolysis;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const view = $('#view');

  /* ---------------- Модули и прогресс ---------------- */
  const CT = window.CONTENT || {};
  const P = CT.proteins;                                  // Модуль 1. Белки (из demo/content/proteins/*.md)
  const PAGES = P ? Object.fromEntries(P.pages.map(p => [p.id, p])) : {};
  let done = new Set();
  try { done = new Set(JSON.parse(localStorage.getItem('bio.progress') || '[]')); } catch (e) { /* хранилище недоступно */ }
  function mark(id) {
    if (done.has(id)) return;
    done.add(id);
    try { localStorage.setItem('bio.progress', JSON.stringify([...done])); } catch (e) { /* ок */ }
    paintProgress();
  }

  /* Разделы модуля для оглавления: id — маршрут раздела, nodes — метки прогресса, sub — подпункты */
  const MODULES = {
    carbs: {
      n: 2, title: 'Углеводы', first: 'carbs',
      sections: [
        { id: 'carbs', t: 'Переваривание углеводов', s: 'Органы пищеварения', nodes: ['organ:liver'] },
        { id: 'liver', t: 'Гепатоцит', s: 'Клетка печени', nodes: ['cell:cytosol'] },
        { id: 'glycolysis', t: 'Гликолиз', s: 'Цитозоль · 10 реакций', nodes: G.steps.map(s => 'gly:' + s.n),
          sub: G.phases.map(p => ({ t: p.title, s: `шаги ${p.steps[0]}–${p.steps[p.steps.length - 1]}`, href: 'glycolysis', step: p.steps[0], nodes: p.steps.map(n => 'gly:' + n) })) },
        { id: 'pdh', t: 'Декарбоксилирование пирувата', s: 'Митохондрия · скоро', locked: true },
        { id: 'tca', t: 'Цикл Кребса', s: 'Митохондрия · скоро', locked: true },
        { id: 'quiz', t: 'Проверить себя', s: 'Тест по гликолизу', nodes: ['quiz:glycolysis'] }
      ]
    }
  };
  if (P) {
    MODULES.proteins = {
      n: P.n, title: P.title, first: P.sections[0].pages[0],
      sections: P.sections.map(s => ({
        id: s.pages[0], t: s.title, s: `${s.pages.length} ${s.pages.length === 1 ? 'тема' : s.pages.length < 5 ? 'темы' : 'тем'}`,
        pages: s.pages, nodes: s.pages.map(id => 'p:' + id),
        sub: s.pages.length > 1 ? s.pages.map(id => ({ t: PAGES[id].short || PAGES[id].title, href: id, nodes: ['p:' + id] })) : null
      }))
    };
  }
  const MOD_ORDER = Object.keys(MODULES).sort((a, b) => MODULES[a].n - MODULES[b].n);
  const modNodes = m => MODULES[m].sections.flatMap(s => s.nodes || []);
  const modPct = m => { const n = modNodes(m); return n.length ? Math.round(n.filter(x => done.has(x)).length / n.length * 100) : 0; };
  let curMod = MOD_ORDER[0];
  try { const m = localStorage.getItem('bio.module'); if (MODULES[m]) curMod = m; } catch (e) { /* ок */ }

  function paintProgress() {
    const pct = modPct(curMod);
    $('#barFill').style.width = pct + '%';
    $('#pct').textContent = pct + '%';
    $('#bar').setAttribute('aria-valuenow', pct);
    $('#bar').setAttribute('aria-label', `Прогресс модуля «${MODULES[curMod].title}»`);
    renderToc();
  }

  /* Реальная высота верхней и нижней панелей → CSS-переменные (крупный шрифт, зум) */
  if ('ResizeObserver' in window) {
    const rootStyle = document.documentElement.style;
    const measure = () => {
      const side = $('.side'), top = $('#top');
      const fixed = side && getComputedStyle(side).position === 'fixed';
      rootStyle.setProperty('--nav-h', (fixed ? side.offsetHeight : 0) + 'px');
      if (top) rootStyle.setProperty('--top-h', top.offsetHeight + 'px');
    };
    const ro = new ResizeObserver(measure);
    [$('.side'), $('#top')].forEach(el => el && ro.observe(el));
    addEventListener('resize', measure);
    measure();
  }

  /* ---------------- Оглавление модуля (drawer + нижний лист) ---------------- */
  const ICK = '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  const ILK = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const expanded = new Set();
  let current = 'home';
  const sectionOf = (m, route) => MODULES[m].sections.find(s => s.id === route || (s.pages && s.pages.includes(route)));
  function renderToc() {
    const M = MODULES[curMod], curSec = sectionOf(curMod, current);
    const html = `<ol class="toc-list">${M.sections.map((x, i) => {
      const n = x.nodes || [], got = n.filter(id => done.has(id)).length, p = n.length ? Math.round(got / n.length * 100) : 0;
      const isCur = x === curSec;
      const st = isCur ? 'is-current' : x.locked ? 'is-locked' : p === 100 ? 'is-done' : '';
      const isOpen = !!x.sub && (expanded.has(x.id) || (isCur && !expanded.has('-' + x.id)));
      const num = x.locked ? ILK : p === 100 ? ICK : i + 1;
      return `<li class="toc-item ${st}"><div class="toc-row">
          <a class="toc-link sl" href="#${x.id}"${isCur ? ' aria-current="true"' : ''}><span class="toc-num" style="--p:${p < 100 ? p : 0}" aria-hidden="true">${num}</span>
            <span class="toc-t">${x.t}<small>${x.s}${n.length > 1 && p > 0 && p < 100 ? ` · ${got}/${n.length}` : ''}${p === 100 ? ' · пройдено' : ''}</small></span></a>
          ${x.sub ? `<button class="toc-exp sl" data-exp="${x.id}" aria-expanded="${isOpen}" aria-label="Подразделы: ${x.t}"><svg viewBox="0 0 24 24"><path d="m7 10 5 5 5-5z"/></svg></button>` : ''}
        </div>${x.sub ? `<ul class="toc-sub${isOpen ? ' is-open' : ''}"><div>${x.sub.map(u => {
          const here = !u.step && u.href === current;
          return `<li style="display:contents"><a class="${u.nodes.every(id => done.has(id)) ? 'is-done' : ''}${here ? ' is-here' : ''}" href="#${u.href}"${u.step ? ` data-tostep="${u.step}"` : ''}${here ? ' aria-current="page"' : ''}${isOpen ? '' : ' tabindex="-1"'}>${u.t}${u.s ? `<small>${u.s}</small>` : ''}</a></li>`;
        }).join('')}</div></ul>` : ''}</li>`;
    }).join('')}</ol>`;
    $('#toc').innerHTML = html;
    $('#toc2').innerHTML = html;
    const sw = MOD_ORDER.map(m => `<button type="button" class="seg sl" data-mod="${m}" aria-pressed="${m === curMod}"><b>${MODULES[m].n}</b>${MODULES[m].title}</button>`).join('');
    $('#modSwitch').innerHTML = sw; $('#modSwitch2').innerHTML = sw;
    const pct = $('#pct').textContent;
    $('#tocPct').textContent = pct; $('#tocPct2').textContent = pct;
  }
  function setModule(m) {
    if (!MODULES[m] || m === curMod) return;
    curMod = m;
    try { localStorage.setItem('bio.module', m); } catch (e) { /* ок */ }
    paintProgress();
  }
  function onTocClick(e) {
    const sw = e.target.closest('[data-mod]');
    if (sw) { const m = sw.dataset.mod; closeSheet(); setModule(m); return go(MODULES[m].first); }
    const ex = e.target.closest('[data-exp]');
    if (ex) {
      const id = ex.dataset.exp, isOpen = ex.getAttribute('aria-expanded') === 'true';
      expanded.delete(id); expanded.delete('-' + id);
      if (!isOpen) expanded.add(id); else if (id === current) expanded.add('-' + id);
      return renderToc();
    }
    const st = e.target.closest('[data-tostep]');
    if (st) { e.preventDefault(); closeSheet(); return go('glycolysis', +st.dataset.tostep); }
    if (e.target.closest('a')) closeSheet();
  }
  const sheet = $('#tocSheet');
  function closeSheet() { if (sheet.open) sheet.close(); }
  $('#toc').addEventListener('click', onTocClick);
  $('#toc2').addEventListener('click', onTocClick);
  $('#modSwitch').addEventListener('click', onTocClick);
  $('#modSwitch2').addEventListener('click', onTocClick);
  $('#menuBtn').addEventListener('click', () => sheet.showModal());
  sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });

  /* ---------------- Тема: авто / светлая / тёмная ---------------- */
  const THEME_ICO = {
    auto: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 2v16a8 8 0 0 1 0-16"/>',
    light: '<path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M11 1h2v3h-2zm0 19h2v3h-2zM1 11h3v2H1zm19 0h3v2h-3zM4.2 5.6l1.4-1.4 2.1 2.1-1.4 1.4zm12.1 12.1 1.4-1.4 2.1 2.1-1.4 1.4zM4.2 18.4l2.1-2.1 1.4 1.4-2.1 2.1zM16.3 6.3l2.1-2.1 1.4 1.4-2.1 2.1z"/>',
    dark: '<path d="M12 3a9 9 0 1 0 9 9c0-.5 0-.9-.1-1.4A5.5 5.5 0 0 1 12.4 3.1 9 9 0 0 0 12 3"/>'
  };
  function setTheme(t, save) {
    if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
    if (save) try { localStorage.setItem('bio.theme', t); } catch (e) { /* ок */ }
    $('#themeIco').innerHTML = THEME_ICO[t];
    $$('[data-theme-set]').forEach(b => b.setAttribute('aria-checked', b.dataset.themeSet === t));
  }
  setTheme(document.documentElement.dataset.theme || 'auto');
  $('#themeMenu').addEventListener('click', e => {
    const b = e.target.closest('[data-theme-set]');
    if (!b) return;
    setTheme(b.dataset.themeSet, true);
    if ($('#themeMenu').hidePopover) $('#themeMenu').hidePopover();
  });

  /* ---------------- Верхняя панель: состояние при прокрутке ---------------- */
  const topBar = $('#top');
  window.addEventListener('scroll', () => topBar.classList.toggle('is-scrolled', window.scrollY > 4), { passive: true });

  /* ---------------- «Продолжить, где остановились» ---------------- */
  const TITLES = { ...Object.fromEntries(Object.values(PAGES).map(p => [p.id, p.title])), carbs: 'Углеводы', liver: 'Гепатоцит', glycolysis: 'Гликолиз', pdh: 'Декарбоксилирование пирувата', tca: 'Цикл Кребса', quiz: 'Проверить себя', library: 'Библиотека', molecules: 'Строение веществ' };
  function saveLast(name, step) {
    if (!TITLES[name]) return;
    try { localStorage.setItem('bio.last', JSON.stringify({ name, step: step || 0 })); } catch (e) { /* ок */ }
  }
  let snackShown = false;
  function showResume() {
    let last = null;
    try { last = JSON.parse(localStorage.getItem('bio.last') || 'null'); } catch (e) { /* ок */ }
    if (snackShown || !last || !TITLES[last.name]) return;
    snackShown = true;
    const box = $('#snack');
    box.innerHTML = `<div class="snackbar" role="status"><span>Вы остановились: <b>${TITLES[last.name]}${last.step ? `, шаг ${last.step}` : ''}</b></span>
      <a href="#${last.name}" id="resume">Продолжить</a><button class="icon-btn sl" id="snackX" aria-label="Закрыть"><svg viewBox="0 0 24 24"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg></button></div>`;
    const hide = () => { box.innerHTML = ''; };
    $('#resume').addEventListener('click', e => { e.preventDefault(); hide(); go(last.name, last.step); });
    $('#snackX').addEventListener('click', hide);
    setTimeout(hide, 10000);
  }

  /* ---------------- Иконки ---------------- */
  const IC = {
    stomach: '<svg viewBox="0 0 32 32"><path d="M12 3v6c0 3-6 4-6 11 0 5 4 9 10 9 7 0 12-5 12-11 0-5-3-8-7-8-3 0-4 2-5 2s-2-1-2-3V3"/></svg>',
    liver: '<svg viewBox="0 0 32 32"><path d="M3 12c0-4 4-6 10-6h12c3 0 4 2 3 4-2 4-7 6-11 10-3 3-6 6-9 4C4 22 3 17 3 12z"/><path d="M14 7c1 5 0 10-3 14"/></svg>',
    process: '<svg viewBox="0 0 32 32"><circle cx="7" cy="25" r="3.5"/><circle cx="25" cy="25" r="3.5"/><circle cx="12" cy="6" r="3.5"/><path d="M12 9.5 8 21.5M10.5 25h11M14.5 8.5l8.5 13"/></svg>',
    gear: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="4.5"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M6.8 25.2l2.8-2.8M22.4 9.6l2.8-2.8"/><circle cx="16" cy="16" r="9"/></svg>',
    bulb: '<svg viewBox="0 0 32 32"><path d="M11 21c0-3-4-5-4-10a9 9 0 0 1 18 0c0 5-4 7-4 10zM12 25h8M13 29h6"/></svg>',
    bolt: '<svg viewBox="0 0 32 32"><path d="M18 3 7 18h8l-2 11 12-16h-8z"/></svg>',
    cell: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13"/><circle cx="14" cy="15" r="5"/><ellipse cx="23" cy="21" rx="3.5" ry="2" transform="rotate(-30 23 21)"/></svg>',
    scale: '<svg viewBox="0 0 32 32"><path d="M16 4v24M8 28h16M5 9h22M9 9l-4 10h8zM23 9l-4 10h8z"/></svg>',
    lock: '<svg viewBox="0 0 32 32"><rect x="7" y="14" width="18" height="14" rx="3"/><path d="M11 14v-4a5 5 0 0 1 10 0v4"/></svg>'
  };
  const card = (icon, title, sub, body, cls = '') =>
    `<section class="card ${cls}"><header class="card-h">${IC[icon] || ''}<h2>${title}${sub ? `<small>${sub}</small>` : ''}</h2></header><div class="card-b">${body}</div></section>`;
  const fact = text => `<section class="card fact"><div class="card-b">${IC.bulb}<div><h3>Знаете ли вы?</h3><p>${text}</p></div></div></section>`;
  const fm = f => f.replace(/([A-Za-z])(\d+)/g, '$1<sub>$2</sub>');

  /* ---------------- Углеродный скелет метаболита ---------------- */
  function skel(id, big) {
    const m = D.metabolites[id];
    const s = big ? 30 : 22, r = big ? 10 : 7.5, w = (m.c - 1) * s + r * 2 + 4, h = big ? 44 : 32, cy = h - r - 2;
    let out = `<svg class="skel" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Скелет: ${m.c} атома углерода${m.p.length ? ', фосфат при C' + m.p.join(' и C') : ''}">`;
    const x = i => r + 2 + i * s;
    out += `<path d="M${x(0)} ${cy}H${x(m.c - 1)}" stroke="var(--ink-3)" stroke-width="2"/>`;
    m.p.forEach(p => {
      out += `<path d="M${x(p - 1)} ${cy}V${cy - r - 4}" stroke="var(--accent)" stroke-width="2"/>` +
        `<circle cx="${x(p - 1)}" cy="${r * .8}" r="${r * .8}" fill="var(--accent)"/>` +
        `<text x="${x(p - 1)}" y="${r * .8 + 3.5}" text-anchor="middle" font-size="${big ? 11 : 9}" font-weight="700" fill="var(--on-accent)" font-family="Inter, sans-serif">P</text>`;
    });
    for (let i = 0; i < m.c; i++) {
      const half = m.c === 6 ? (i < 3 ? 'a' : 'b') : (m.half || 'b');
      out += `<circle cx="${x(i)}" cy="${cy}" r="${r}" fill="var(--half-${half})" stroke="var(--surface-solid)" stroke-width="1.5"/>` +
        `<text x="${x(i)}" y="${cy + 3.2}" text-anchor="middle" font-size="${big ? 10 : 8}" font-weight="600" fill="var(--ink)" font-family="Inter, sans-serif">${i + 1}</text>`;
    }
    return out + '</svg>';
  }

  /* ---------------- Иллюстрации ---------------- */
  const BODY = `<svg class="art" viewBox="0 0 300 560" role="img" aria-label="Схема пищеварительной системы человека">
    <defs><radialGradient id="sk" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="var(--skin)"/><stop offset="1" stop-color="var(--skin-2)"/></radialGradient></defs>
    <ellipse cx="150" cy="62" rx="36" ry="45" fill="url(#sk)"/>
    <path d="M136 98h28l4 30h-36z" fill="url(#sk)"/>
    <path d="M150 124c-30 0-55 7-70 20-15 13-18 35-22 66l-13 120c-2 15 7 20 13 8l20-108 6 70c2 30 4 50 8 70l8 170c1 12 22 12 24 0l16-150 10-10 10 10 16 150c2 12 23 12 24 0l8-170c4-20 6-40 8-70l6-70 20 108c6 12 15 7 13-8l-13-120c-4-31-7-53-22-66-15-13-40-20-70-20z" fill="url(#sk)"/>
    <path d="M150 92c2 30 4 70 8 112" stroke="#E79A8A" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path d="M150 92c2 30 4 70 8 112" stroke="#F3BBAE" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M152 74c8-6 18-6 24 0-6 8-17 9-24 0z" fill="#E7A0A0"/>
    <path d="M100 206c10-16 60-18 76-6 4 15-12 36-36 41-20 3-38-8-40-35z" fill="#B5524A"/>
    <path d="M104 206c14-10 48-12 66-4" stroke="#CE7469" stroke-width="3" fill="none"/>
    <ellipse cx="146" cy="236" rx="7" ry="5" fill="#7C9B4E"/>
    <path d="M164 204c18-12 40-4 38 22-2 22-22 34-40 24 10-8 18-20 8-32z" fill="#E59A9A"/>
    <path d="M128 254c22-8 52-6 66 2-14 9-46 9-66 4z" fill="#E9C27A"/>
    <path d="M110 336v-62c0-8 6-11 12-11h56c8 0 14 3 14 11v62" stroke="#D88C84" stroke-width="13" fill="none" stroke-linecap="round"/>
    <ellipse cx="151" cy="303" rx="36" ry="30" fill="#EDAAA2"/>
    <path d="M124 290c8-8 16 8 24 0s16 8 24 0M124 304c8-8 16 8 24 0s16 8 24 0s10 6 4 0M126 318c8-8 16 8 24 0s16 8 22 0" stroke="#D27F78" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M150 336c0 14 0 22 0 30" stroke="#D88C84" stroke-width="10" fill="none" stroke-linecap="round"/>
  </svg>`;

  function smoothClosed(pts) {
    let d = '';
    for (let i = 0; i < pts.length; i++) {
      const p0 = pts[(i - 1 + pts.length) % pts.length], p1 = pts[i], p2 = pts[(i + 1) % pts.length], p3 = pts[(i + 2) % pts.length];
      if (i === 0) d += `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d + 'Z';
  }
  function blob(cx, cy, r, k) {
    const pts = [];
    for (let i = 0; i < 36; i++) {
      const t = i / 36 * Math.PI * 2;
      const rr = r * k + 7 * Math.sin(5 * t) + 5 * Math.cos(3 * t + 1);
      pts.push([cx + rr * Math.cos(t), cy + rr * Math.sin(t)]);
    }
    return smoothClosed(pts);
  }
  const arc = (cx, cy, r, a0, a1) => {
    const p = a => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  const mito = (x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})"><ellipse rx="44" ry="23" fill="#E9915A" stroke="#C4693A" stroke-width="3"/><path d="M-32 0-26-12-18 12-10-12-2 12 6-12 14 12 22-12 30 4" stroke="#F8CBA4" stroke-width="3.2" fill="none" stroke-linejoin="round"/></g>`;
  function cellSVG() {
    let s = `<svg class="art" viewBox="0 0 400 400" role="img" aria-label="Схема гепатоцита: ядро, цитозоль, митохондрии, ЭПС, комплекс Гольджи">`;
    s += `<path d="${blob(200, 200, 182, 1)}" fill="#F2B6C6"/>`;
    s += `<path d="${blob(200, 200, 182, .93)}" fill="#D8C6F1"/>`;
    s += `<path d="${blob(200, 200, 182, .93)}" fill="none" stroke="#E79CB1" stroke-width="3" stroke-dasharray="2 6"/>`;
    [[90, 210, 250], [102, 205, 245], [88, 300, 345], [100, 305, 340], [92, 95, 140], [104, 100, 135], [90, 20, 60]].forEach(([r, a, b]) => {
      s += `<path d="${arc(172, 196, r, a, b)}" stroke="#6C8FD6" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    });
    [[0, 70], [10, 56], [20, 44], [30, 32]].forEach(([dy, w]) => {
      s += `<path d="M${215 - w / 2} ${300 + dy}q${w / 2} -14 ${w} 0" stroke="#5FAE8C" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    });
    s += mito(300, 178, -30) + mito(112, 306, 25) + mito(292, 296, -15);
    s += `<circle cx="172" cy="196" r="64" fill="#9A72CF" stroke="#7450AE" stroke-width="7"/>`;
    for (let i = 0; i < 26; i++) {
      const a = i * 2.39996, rr = 8 + (i * 37 % 46);
      s += `<circle cx="${(172 + rr * Math.cos(a)).toFixed(1)}" cy="${(196 + rr * Math.sin(a)).toFixed(1)}" r="${2 + i % 3}" fill="#B898E0" opacity=".8"/>`;
    }
    s += `<circle cx="178" cy="202" r="20" fill="#5E3C99"/>`;
    for (let i = 0; i < 34; i++) {
      const a = i * 1.71, rr = 92 + (i * 53 % 70);
      const x = 200 + rr * Math.cos(a), y = 200 + rr * Math.sin(a);
      if (Math.hypot(x - 172, y - 196) < 80) continue;
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${3 + i % 4}" fill="${i % 5 ? '#B49BE6' : '#7F9BE0'}" opacity=".85"/>`;
    }
    return s + '</svg>';
  }

  /* ---------------- Хот-споты ---------------- */
  function spots(list, w, h, sel) {
    return list.map(o => `<button class="hs${o.id === sel ? ' is-on' : ''}" style="left:${(o.x / w * 100).toFixed(2)}%;top:${(o.y / h * 100).toFixed(2)}%" data-spot="${o.id}" aria-label="${o.name}"><span class="hs-tag">${o.name}</span></button>`).join('');
  }

  /* ---------------- Маршруты ---------------- */
  const C = { home: ['Главная', 'home'], carbs: ['Модуль 2. Углеводы', 'carbs'], liver: ['Печень', 'liver'], cyt: ['Цитозоль', 'liver'], mito: ['Митохондрия', 'liver'] };
  const ROUTES = {
    home: { nav: 'home', crumbs: [C.home], render: renderLanding },
    carbs: { nav: 'home', mod: 'carbs', crumbs: [C.home, C.carbs], render: renderHome },
    liver: { nav: 'home', mod: 'carbs', crumbs: [C.home, C.carbs, C.liver], render: renderLiver },
    glycolysis: { nav: 'home', mod: 'carbs', crumbs: [C.home, C.carbs, C.liver, C.cyt, ['Гликолиз']], render: renderGlycolysis },
    pdh: { nav: 'home', mod: 'carbs', crumbs: [C.home, C.carbs, C.liver, C.mito, ['Декарбоксилирование пирувата']], render: () => renderLocked('pdh') },
    tca: { nav: 'home', mod: 'carbs', crumbs: [C.home, C.carbs, C.liver, C.mito, ['Цикл трикарбоновых кислот']], render: () => renderLocked('tca') },
    quiz: { nav: 'quiz', mod: 'carbs', crumbs: [C.home, C.carbs, ['Проверить себя']], render: renderQuiz },
    library: { nav: 'library', crumbs: [C.home, ['Библиотека']], render: renderLibrary },
    molecules: { nav: 'molecules', crumbs: [C.home, ['Строение веществ']], render: renderMolecules },
    about: { nav: 'about', crumbs: [C.home, ['О модуле']], render: renderAbout }
  };
  if (P) {
    const CP = [`Модуль ${P.n}. ${P.title}`, P.sections[0].pages[0]];
    P.pages.forEach(pg => {
      const sec = P.sections.find(x => x.n === pg.section);
      ROUTES[pg.id] = { nav: 'home', mod: 'proteins', crumbs: [C.home, CP, [sec.title, sec.pages[0]], [pg.short || pg.title]], render: () => renderTopic(pg) };
      if (sec.pages[0] === pg.id) ROUTES[pg.id].crumbs.splice(2, 1, [sec.title]);
    });
  }
  let pendingStep = 0;
  let cleanup = null;

  function route() {
    const name = (location.hash || '').slice(1);
    const r = ROUTES[name] || ROUTES.home;
    if (cleanup) { cleanup(); cleanup = null; }
    $('#crumbs').innerHTML = r.crumbs.map(([t, h], i) =>
      i < r.crumbs.length - 1 ? `<li><a href="#${h}">${t}</a></li>` : `<li aria-current="page">${t}</li>`).join('');
    $$('.nav a').forEach(a => a.classList.toggle('is-active', a.dataset.nav === r.nav));
    current = ROUTES[name] ? name : 'home';
    if (r.mod && r.mod !== curMod) setModule(r.mod);
    if (current !== 'glycolysis') saveLast(current);
    if (current !== 'home') $('#snack').innerHTML = '';
    renderToc();
    r.render();
    if (current === 'home') showResume();
    view.scrollTop = 0;
    window.scrollTo(0, 0);
  }
  function go(name, step) { if (step) pendingStep = step; if (location.hash === '#' + name) route(); else location.hash = name; }

  /* ---------------- Главная: выбор модуля ---------------- */
  const MOD_DESC = {
    proteins: 'Аминокислоты и пептидная связь, уровни структуры белка, лиганды и лекарства, денатурация.',
    carbs: 'От пищи — к энергии: переваривание, клетка печени, гликолиз и тест.'
  };
  function nextOf(m) {
    const secs = MODULES[m].sections.filter(s => !s.locked);
    if (m === 'proteins') return (P.pages.find(p => !done.has('p:' + p.id)) || P.pages[0]).id;
    return (secs.find(s => (s.nodes || []).some(n => !done.has(n))) || secs[0]).id;
  }
  function renderLanding() {
    view.innerHTML = `<div class="screen single"><div class="stage">
      <div class="head"><h1>Биохимия</h1><p class="sub">Интерактивный курс: формулы, схемы и самопроверка. Выберите модуль — прогресс сохраняется в этом браузере.</p></div>
      <div class="mod-cards">${MOD_ORDER.map(m => {
        const M = MODULES[m], pct = modPct(m), topics = M.sections.filter(s => !s.locked);
        return `<a class="mod-card sl" href="#${nextOf(m)}" data-go-mod="${m}">
          <span class="mod-n">Модуль ${M.n}</span><h2>${M.title}</h2><p>${MOD_DESC[m] || ''}</p>
          <ol class="mod-secs">${topics.slice(0, 5).map(s => `<li>${s.t}</li>`).join('')}</ol>
          <div class="mod-meter"><i style="--w:${pct}%"></i></div>
          <div class="mod-foot"><span>${pct}% · ${topics.length} ${topics.length < 5 ? 'раздела' : 'разделов'}</span><span class="btn filled">${pct === 0 ? 'Начать' : pct === 100 ? 'Повторить' : 'Продолжить'}</span></div>
        </a>`;
      }).join('')}</div>
      <p class="land-hint"><span class="mascot doctor" aria-hidden="true"></span><span>Нажмите <kbd>?</kbd>, чтобы увидеть горячие клавиши, и <kbd>F</kbd> — для режима «Фокус».</span></p>
    </div></div>`;
    view.querySelector('.mod-cards').addEventListener('click', e => { const a = e.target.closest('[data-go-mod]'); if (a) setModule(a.dataset.goMod); });
  }

  /* ---------------- Тема модуля из Markdown ---------------- */
  function renderTopic(pg) {
    const sec = P.sections.find(s => s.n === pg.section);
    const i = P.pages.indexOf(pg), prev = P.pages[i - 1], next = P.pages[i + 1];
    const k = sec.pages.indexOf(pg.id) + 1;
    const pathoN = (pg.html.match(/class="patho"/g) || []).length;
    view.innerHTML = `<div class="screen single topic"><article class="stage">
      <header class="head"><span class="eyebrow">Раздел ${sec.n} · ${sec.title}${sec.pages.length > 1 ? ` · тема ${k} из ${sec.pages.length}` : ''}</span><h1>${pg.title}</h1>${pg.lead ? `<p class="sub">${pg.lead}</p>` : ''}${pathoN ? `<button class="patho-jump" type="button"><span aria-hidden="true">⚠</span> ${pathoN > 1 ? `Нарушения · ${pathoN}` : 'Нарушение'}</button>` : ''}</header>
      <div class="t-content">${pg.html}</div>
      <nav class="pager" aria-label="Соседние темы">
        ${prev ? `<a class="pg prev sl" href="#${prev.id}"><small>Назад</small><b>${prev.short || prev.title}</b></a>` : '<span></span>'}
        ${next ? `<a class="pg next sl" href="#${next.id}"><small>Далее</small><b>${next.short || next.title}</b></a>` : `<a class="pg next sl" href="#home"><small>Модуль пройден</small><b>На главную</b></a>`}
      </nav>
    </article></div>`;
    const stop = window.TOPIC ? window.TOPIC.mount(view.querySelector('.t-content'), P) : null;
    const pj = view.querySelector('.patho-jump');
    if (pj) pj.addEventListener('click', () => {   // «⚠ Нарушения»: раскрыть первую карточку и прокрутить к ней
      const d = view.querySelector('details.patho'); if (!d) return;
      d.open = true;
      d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      d.querySelector('summary').focus({ preventScroll: true });
    });
    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { mark('p:' + pg.id); io.disconnect(); } });
      io.observe(view.querySelector('.pager'));
    } else mark('p:' + pg.id);
    cleanup = () => { if (io) io.disconnect(); if (stop) stop(); };
  }

  /* ---------------- Модуль «Углеводы»: карта органов ---------------- */
  function renderHome() {
    let sel = 'liver';
    view.innerHTML = `<div class="screen">
      <div class="stage">
        <div class="home-grid" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,400px);gap:24px;align-items:start">
          <div style="display:flex;flex-direction:column;gap:16px;min-width:0">
            <div class="head"><h1>Углеводы</h1><p class="sub">От пищи — к энергии</p></div>
            <p class="lead">Углеводы — основной источник энергии для организма. Но чтобы они стали доступными, их нужно усвоить. Нажмите на органы, участвующие в переваривании углеводов, чтобы узнать больше об их роли.</p>
            <div id="organInfo"></div>
          </div>
          <div class="scene body-scene" id="body"><img class="art" src="assets/body.webp" width="504" height="760" alt="Пищеварительная система человека: рот, пищевод, печень, желудок, поджелудочная железа, тонкая и толстая кишка"><div id="spots"></div></div>
        </div>
      </div>
      <aside class="panel">
        ${card('stomach', 'Органы, участвующие в&nbsp;переваривании углеводов', '', `<ul class="dot-list" id="organList">${D.organs.map(o => `<li><button class="dot-item" data-spot="${o.id}"><div><b>${o.name}</b><span>${o.sub}</span></div></button></li>`).join('')}</ul>`)}
        ${card('bolt', 'Главное', '', '<p>Большая часть углеводов расщепляется в тонкой кишке, но начало процесса происходит уже во рту. Всосавшаяся глюкоза по воротной вене попадает прежде всего в печень.</p>')}
      </aside>
    </div>`;
    if (window.matchMedia('(max-width: 760px)').matches) $('.home-grid').style.gridTemplateColumns = 'minmax(0,1fr)';
    const paint = () => {
      $('#spots').innerHTML = spots(D.organs, 504, 760, sel);
      $$('#organList .dot-item').forEach(b => b.classList.toggle('is-on', b.dataset.spot === sel));
      const o = D.organs.find(x => x.id === sel);
      $('#organInfo').innerHTML = card(o.id === 'liver' ? 'liver' : 'stomach', o.name, o.sub,
        `<p>${o.text}</p>${o.open ? '<div><a class="cta" href="#liver">Открыть гепатоцит <span aria-hidden="true">→</span></a></div>' : ''}`);
    };
    view.addEventListener('click', onClick);
    cleanup = () => view.removeEventListener('click', onClick);
    function onClick(e) {
      const b = e.target.closest('[data-spot]');
      if (!b) return;
      if (b.dataset.spot === sel && D.organs.find(o => o.id === sel).open) return go('liver');
      sel = b.dataset.spot; paint();
    }
    paint();
  }

  /* ---------------- Печень: гепатоцит ---------------- */
  function renderLiver() {
    mark('organ:liver');
    let sel = 'cytosol';
    view.innerHTML = `<div class="screen">
      <div class="stage">
        <a class="back" href="#carbs">← Назад к органам</a>
        <div class="head"><h1>Гепатоцит</h1><p class="sub">Клетка печени — главный участник в обмене углеводов</p></div>
        <div class="scene labels art-plate cell-scene"><img class="art" src="assets/hepatocyte.webp" width="730" height="730" alt="Гепатоцит в разрезе: ядро, шероховатая и гладкая ЭПС, комплекс Гольджи, митохондрии, гранулы гликогена, микроворсинки"><div id="spots"></div></div>
        <div class="cta-row"><a class="cta" href="#glycolysis">Перейти к гликолизу <span aria-hidden="true">→</span></a></div>
      </div>
      <aside class="panel">
        ${card('liver', 'Печень и углеводы', 'Гепатоцит: ключевые структуры', `<p>В печени углеводы поступают в виде глюкозы и используются для получения энергии, синтеза гликогена или превращаются в другие вещества.</p>
          <h3 style="font-size:16px;margin-top:6px">Что важно на этом этапе?</h3><ul class="dot-list" id="cellList"></ul>`)}
        ${fact('Печень — единственный орган, который может одновременно накапливать и высвобождать глюкозу в кровь в зависимости от потребностей организма.')}
      </aside>
    </div>`;
    const paint = () => {
      $('#spots').innerHTML = spots(D.cell, 730, 730, sel);
      $('#cellList').innerHTML = D.cell.map(c => `<li><button class="dot-item${c.id === sel ? ' is-on' : ''}" data-spot="${c.id}"><div><b>${c.name}</b><span>${c.text}</span>${c.id === sel && c.route ? `<span class="go"> Открыть ${c.route === 'glycolysis' ? 'гликолиз' : 'процессы митохондрии'} →</span>` : ''}</div></button></li>`).join('');
    };
    function onClick(e) {
      const b = e.target.closest('[data-spot]');
      if (!b) return;
      const c = D.cell.find(x => x.id === b.dataset.spot);
      if (c.id === sel && c.route) { if (c.id === 'cytosol') mark('cell:cytosol'); return go(c.route); }
      sel = c.id; paint();
    }
    view.addEventListener('click', onClick);
    cleanup = () => view.removeEventListener('click', onClick);
    paint();
  }

  /* ---------------- Гликолиз: полный компонент ---------------- */
  function cofPills(s) {
    const p = [];
    if (s.atp < 0) p.push(`<span class="pill spend">АТФ → АДФ</span>`);
    if (s.atp > 0) p.push(`<span class="pill gain">АДФ → АТФ</span>`);
    if (s.nadh) p.push(`<span class="pill redox">NAD⁺ → NADH</span>`);
    if (s.n === 9) p.push(`<span class="pill">− H₂O</span>`);
    if (s.key) p.push(`<span class="tag-key">необратимо</span>`);
    return p.join('');
  }
  function rxnHTML(s, fork) {
    const d = fork
      ? `<path class="main" d="M20 4V60"/><path class="head" d="M14 58l6 12 6-12z"/><path class="br" d="M20 20C20 46-40 44-110 64"/><path class="head br" d="M-104 58l-12 8 13 3z"/>`
      : s.rev
        ? `<path class="main" d="M16 4V60"/><path class="head" d="M10 58l6 12 6-12z"/><path d="M26 66V12"/><path class="head" d="M21 14l5-10 5 10z"/>`
        : `<path class="main" d="M20 4V60"/><path class="head" d="M13 57l7 13 7-13z"/>`;
    return `<button class="rxn${s.key ? ' irrev' : ''}" data-step="${s.n}" aria-label="Шаг ${s.n}: ${s.enzyme}">
      <span class="cof">${cofPills(s)}</span>
      <span class="arrow"><svg viewBox="0 0 40 74" aria-hidden="true">${d}</svg><span class="num">${s.n}</span></span>
      <span class="enz"><b>${s.enzyme}</b>${s.alt ? `<small>${s.alt}</small>` : ''}</span>
    </button>`;
  }
  const nodeHTML = (id, end) => `<div class="node${end ? ' end' : ''}" data-met="${id}">${FX.tag(id)}<span class="sk">${end ? '' : skel(id)}</span><span class="nm">${D.metabolites[id].name}</span><span class="fm">${fm(D.metabolites[id].formula)}</span></div>`;
  const row = inner => `<div class="row"><div class="mid">${inner}</div></div>`;

  function pathwayHTML() {
    const S = n => G.steps[n - 1];
    const ph = (p, x2) => `<div class="phase"><h3>${p.title}</h3><span>${p.sub}</span>${x2 ? '<span class="x2">×2</span>' : ''}</div>`;
    let h = ph(G.phases[0]);
    h += row(nodeHTML('glc', true));
    h += rxnHTML(S(1)) + row(nodeHTML('g6p')) + rxnHTML(S(2)) + row(nodeHTML('f6p')) + rxnHTML(S(3)) + row(nodeHTML('f16bp')) + rxnHTML(S(4), true);
    h += `<div class="tri">
        <div class="tri-l">${nodeHTML('dhap')}<button class="iso" data-step="5" aria-label="Шаг 5: ${S(5).enzyme}"><span class="num">5</span><span class="dbl" aria-hidden="true">⇄</span><span class="en">${S(5).enzyme}</span></button></div>
        <div class="tri-m">${nodeHTML('ga3p')}</div><div></div></div>`;
    h += ph(G.phases[1], true);
    h += rxnHTML(S(6)) + row(nodeHTML('bpg13')) + rxnHTML(S(7)) + row(nodeHTML('pg3')) + rxnHTML(S(8)) + row(nodeHTML('pg2')) + rxnHTML(S(9)) + row(nodeHTML('pep')) + rxnHTML(S(10));
    h += row(nodeHTML('pyr', true));
    return h;
  }

  function ledger(k) {
    let spent = 0, gained = 0, nadh = 0;
    G.steps.forEach(s => { if (s.n > k) return; if (s.atp < 0) spent += 1; if (s.atp > 0) gained += 2; if (s.nadh) nadh += 2; });
    return { spent, gained, nadh, net: gained - spent };
  }

  function stepCard(k) {
    if (!k) {
      return card('process', 'Кратко о гликолизе', '', `<p>${G.about}</p><p style="color:var(--ink-3);font-size:13px">Выберите реакцию на схеме или нажмите «Пройти по шагам». Стрелки ← → на клавиатуре листают шаги.</p>`);
    }
    const s = G.steps[k - 1];
    const names = ids => ids.map(i => D.metabolites[i].name);
    const left = [...names(s.from), ...s.cof.in].join(' + ');
    const right = [...names(s.to), ...s.cof.out].join(' + ');
    const phase = k <= 5 ? 'подготовительный этап' : 'этап образования энергии, ×2';
    const b = [];
    b.push(`<span class="pill${s.rev ? '' : ' spend'}">${s.rev ? 'Обратимая' : 'Необратимая'}</span>`);
    if (s.key) b.push('<span class="pill redox">Регуляторная точка</span>');
    if (s.rate) b.push('<span class="pill redox">Лимитирующая</span>');
    if (s.slp) b.push('<span class="pill gain">Субстратное фосфорилирование</span>');
    if (s.nadh) b.push('<span class="pill redox">Окисление</span>');
    return card('process', s.enzyme, `Шаг ${k} из 10 · ${phase}`, `
      <div class="rx-fx">${s.from.map(i => FX.tag(i, s.hl[i] || [])).join('<span class="pl">+</span>')}<span class="ar">${s.rev ? '⇄' : '→'}</span>${s.to.map(i => FX.tag(i, s.hl[i] || [])).join('<span class="pl">+</span>')}</div>
      <div class="eq"><span>${left}</span><span class="ar">${s.rev ? '⇄' : '→'}</span><span>${right}</span></div>
      <div class="badges">${b.join('')}</div>
      <p>${s.what}</p>
      <dl class="kv"><dt>Фермент</dt><dd>${s.enzyme}${s.alt ? ` (${s.alt})` : ''}</dd><dt>Код КФ</dt><dd>${s.ec}</dd><dt>Где</dt><dd>Цитозоль</dd></dl>
      <p style="font-size:13px;color:var(--ink-3)">${s.note}</p>
      <div class="step-nav"><button class="btn" data-go="${k - 1}" ${k === 1 ? 'disabled' : ''}>← Шаг ${Math.max(1, k - 1)}</button><button class="btn" data-go="${k + 1}" ${k === 10 ? 'disabled' : ''}>Шаг ${Math.min(10, k + 1)} →</button></div>`);
  }

  function renderGlycolysis() {
    mark('cell:cytosol');
    let k = pendingStep || 0, hide = false, timer = null, skelView = false;
    pendingStep = 0;
    view.innerHTML = `<div class="screen">
      <div class="stage">
        <a class="back" href="#liver">← Назад к гепатоциту</a>
        <div class="head"><h1>${G.title}</h1><p class="sub">${G.subtitle}</p></div>
        <div class="toolbar" role="toolbar" aria-label="Управление схемой">
          <button class="btn icon" id="prev" aria-label="Предыдущий шаг"><svg viewBox="0 0 16 16"><path d="M10.5 2.5 4.5 8l6 5.5z"/></svg></button>
          <span class="stepnum" id="stepnum"></span>
          <button class="btn icon" id="next" aria-label="Следующий шаг"><svg viewBox="0 0 16 16"><path d="M5.5 2.5 11.5 8l-6 5.5z"/></svg></button>
          <button class="btn" id="play"></button>
          <span class="sep" aria-hidden="true"></span>
          <button class="btn" id="hide" aria-pressed="false">Скрыть ферменты</button>
          <button class="btn" id="vw" aria-pressed="false" title="Показать углеродный скелет вместо формул">Углеродный скелет</button>
          <div class="ledger" aria-live="polite" id="ledger"></div>
        </div>
        <div class="pathway" id="pathway">${pathwayHTML()}</div>
        <div class="legend" id="legend"></div>
        <div class="cta-row"><a class="cta" href="#pdh">Перейти к следующему процессу <span aria-hidden="true">→</span></a></div>
      </div>
      <aside class="panel" id="gpanel"></aside>
    </div>`;

    const regHTML = () => `<div class="reg">${G.regulation.map(r => `<button class="reg-item${r.step === k ? ' is-on' : ''}" data-go="${r.step}">
        <span class="sgn${r.sign === '−' ? ' m' : ''}">${r.sign}</span>
        <div><h3>${r.enzyme}</h3><ul>${r.items.map(i => `<li><span class="sgn sm${i.s === '−' ? ' m' : ''}">${i.s}</span><span>${i.t}</span></li>`).join('')}</ul></div></button>`).join('')}</div>`;

    function paint(scrollTo) {
      const L = ledger(k);
      $('#stepnum').textContent = k ? `Шаг ${k} из 10` : 'Обзор';
      $('#prev').disabled = k <= 1 && k !== 0 ? true : k === 0;
      $('#next').disabled = k === 10;
      $('#play').innerHTML = timer ? '❚❚ Пауза' : (k ? '▶ Продолжить' : '▶ Пройти по шагам');
      $('#ledger').innerHTML = `<span class="chip spend">АТФ затрачено <b>${L.spent}</b></span><span class="chip gain">АТФ получено <b>${L.gained}</b></span><span class="chip redox">NADH <b>${L.nadh}</b></span><span class="chip">Итог АТФ <b>${L.net > 0 ? '+' : ''}${L.net}</b></span>`;
      $$('#pathway [data-step]').forEach(el => {
        const on = +el.dataset.step === k;
        el.classList.toggle('sel', on);
        el.setAttribute('aria-pressed', on);
        if (on && hide) $$('b, .en', el).forEach(x => x.classList.add('shown'));
      });
      const s = k ? G.steps[k - 1] : null;
      const lit = s ? [...s.from, ...s.to] : [];
      $$('#pathway .node').forEach(n => {
        n.classList.toggle('lit', lit.includes(n.dataset.met));
        $('.fx', n).dataset.hl = s && s.hl[n.dataset.met] ? s.hl[n.dataset.met].join(',') : '';
      });
      FX.mountAll($('#pathway'));
      $('#legend').innerHTML = skelView
        ? '<span><i style="background:var(--half-a)"></i>атомы C1–C3 глюкозы</span><span><i style="background:var(--half-b)"></i>атомы C4–C6 глюкозы</span><span><i style="background:var(--accent)"></i>фосфатная группа</span><span>Толстая стрелка — необратимая реакция</span>'
        : '<span><i style="background:var(--accent)"></i>Ⓟ — фосфатная группа (–PO₃²⁻)</span><span><i style="background:var(--accent-soft);box-shadow:inset 0 0 0 1px var(--accent-2)"></i>группа, которая меняется на выбранном шаге</span><span>Гексозы — проекции Хеуорса, жирный край кольца обращён к читателю</span>';
      $('#gpanel').innerHTML = stepCard(k) +
        card('scale', 'Итог на 1 молекулу глюкозы', '', `<div class="balance"><div><b>2</b><span>пирувата</span></div><div><b>2</b><span>АТФ (чистый выход)</span></div><div><b>2</b><span>NADH</span></div></div>
          <p style="font-size:13px">Глюкоза + 2 NAD⁺ + 2 АДФ + 2 Pᵢ → 2 пируват + 2 NADH + 2 H⁺ + 2 АТФ + 2 H₂O</p>`) +
        card('gear', 'Регуляция', '', regHTML()) + fact(G.fact);
      FX.mountAll($('#gpanel'));
      if (k) mark('gly:' + k);
      saveLast('glycolysis', k);
      if (scrollTo && k) {
        const el = $(`#pathway [data-step="${k}"]`);
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (el) el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      }
    }
    const set = (n, scroll = true) => { k = Math.max(1, Math.min(10, n)); paint(scroll); };
    const stop = () => { clearInterval(timer); timer = null; };

    function onClick(e) {
      const st = e.target.closest('[data-step]');
      if (st) { stop(); return set(+st.dataset.step, false); }
      const g = e.target.closest('[data-go]');
      if (g && !g.disabled) { stop(); return set(+g.dataset.go); }
      if (e.target.closest('#prev')) { stop(); return set(k - 1); }
      if (e.target.closest('#next')) { stop(); return set(k + 1); }
      if (e.target.closest('#play')) {
        if (timer) { stop(); return paint(); }
        if (k >= 10 || k === 0) k = 0;
        set(k + 1);
        timer = setInterval(() => { if (k >= 10) { stop(); paint(); } else set(k + 1); }, 1900);
        return paint();
      }
      if (e.target.closest('#vw')) {
        skelView = !skelView;
        $('#pathway').classList.toggle('view-skel', skelView);
        $('#vw').setAttribute('aria-pressed', skelView);
        return paint();
      }
      if (e.target.closest('#hide')) {
        hide = !hide;
        $('#pathway').classList.toggle('hide-enz', hide);
        $('#hide').setAttribute('aria-pressed', hide);
        $$('#pathway .shown').forEach(x => x.classList.remove('shown'));
        if (hide && k) $$(`#pathway [data-step="${k}"] b, #pathway [data-step="${k}"] .en`).forEach(x => x.classList.add('shown'));
      }
    }
    function onKey(e) {
      if (typing(e) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
      const press = id => { $(id).click(); e.preventDefault(); };
      if (e.key === 'ArrowRight') { stop(); set(k + 1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft' && k > 1) { stop(); set(k - 1); e.preventDefault(); }
      else if (e.key === 'Home') { stop(); set(1); e.preventDefault(); }
      else if (e.key === 'End') { stop(); set(10); e.preventDefault(); }
      else if (e.code === 'KeyP' && !e.shiftKey) press('#play');
      else if (e.code === 'KeyH' && !e.shiftKey) press('#hide');
      else if (e.code === 'KeyS' && !e.shiftKey) press('#vw');
    }
    view.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    cleanup = () => { stop(); view.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); };
    paint(!!k);
  }

  /* ---------------- Следующие процессы (заглушки) ---------------- */
  function renderLocked(id) {
    const n = D.next[id];
    view.innerHTML = `<div class="screen">
      <div class="stage">
        <a class="back" href="#liver">← Назад к гепатоциту</a>
        <div class="head"><h1>${n.title}</h1><p class="sub">${n.subtitle}</p></div>
        <div class="locked"><span class="mascot laptop" aria-hidden="true"></span><div><span class="badge">В разработке</span>
          <p class="lead">${n.about}</p>
          <p style="color:var(--ink-3)">В демо-версии полностью собран компонент «Гликолиз». Этот экран использует тот же движок метаболических путей: появится на этапе 3 плана.</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="cta" href="#glycolysis">← Вернуться к гликолизу</a>${id === 'pdh' ? '<a class="btn" href="#tca">Следом: цикл трикарбоновых кислот →</a>' : ''}</div>
        </div></div>
      </div>
      <aside class="panel">${card('lock', 'Что будет на экране', '', '<ul class="dot-list">' + (id === 'pdh'
        ? ['Реакция ПДК со структурами пирувата и ацетил-КоА', 'Состав комплекса: E1, E2, E3 и их коферменты', 'Регуляция: ПДК-киназа и ПДК-фосфатаза']
        : ['Кольцевая схема из 8 реакций', 'Счётчик NADH, FADH₂ и GTP за оборот', 'Регуляция: цитратсинтаза, изоцитратДГ, α-КГ-ДГ']).map(t => `<li class="dot-item" style="cursor:default"><div><b>${t}</b></div></li>`).join('') + '</ul>')}
      ${fact(id === 'pdh' ? 'ПДК — ключевое звено между гликолизом и циклом Кребса: реакция необратима, поэтому из ацетил-КоА глюкоза у человека не синтезируется.' : 'Цикл трикарбоновых кислот поставляет промежуточные продукты для синтеза аминокислот, глюконеогенеза и липогенеза.')}</aside>
    </div>`;
  }

  /* ---------------- Проверить себя ---------------- */
  function renderQuiz() {
    const ans = new Array(D.quiz.length).fill(null);
    view.innerHTML = `<div class="screen single"><div class="stage">
      <div class="head"><h1>Проверить себя</h1><p class="sub">Гликолиз · ${D.quiz.length} вопросов</p></div>
      <div class="score" id="score"></div>
      <div class="quiz">${D.quiz.map((q, i) => `<section class="q" data-q="${i}"><h3><span class="n">${i + 1}.</span>${q.q}</h3>
        <div class="opts">${q.a.map((a, j) => `<button class="opt" data-a="${j}">${a}</button>`).join('')}</div><div class="why" hidden></div></section>`).join('')}</div>
      <div><button class="btn" id="reset">Пройти заново</button></div>
    </div></div>`;
    const score = () => {
      const n = ans.filter(a => a !== null).length, ok = ans.filter((a, i) => a === D.quiz[i].ok).length;
      const fin = n === D.quiz.length, win = fin && ok === D.quiz.length;
      $('#score').className = 'score' + (win ? ' win' : '');
      $('#score').innerHTML = `<span class="mascot ${fin ? (win ? 'trophy' : 'books') : 'doctor'}" aria-hidden="true"></span><div class="meter"><b>${ok} / ${D.quiz.length}</b><span>${!fin ? `Отвечено ${n} из ${D.quiz.length}` : win ? 'Отлично: гликолиз усвоен полностью!' : 'Тест пройден. Разберите ошибки по ссылкам на шаги.'}</span><i style="--w:${Math.round(n / D.quiz.length * 100)}%" aria-hidden="true"></i></div>`;
      if (n === D.quiz.length) mark('quiz:glycolysis');
    };
    function onClick(e) {
      if (e.target.closest('#reset')) return renderQuiz();
      const lk = e.target.closest('[data-tostep]');
      if (lk) { e.preventDefault(); return go('glycolysis', +lk.dataset.tostep); }
      const o = e.target.closest('.opt');
      if (!o || o.disabled) return;
      const box = o.closest('.q'), i = +box.dataset.q, q = D.quiz[i], j = +o.dataset.a;
      ans[i] = j;
      $$('.opt', box).forEach((b, x) => { b.disabled = true; if (x === q.ok) b.classList.add('ok'); else if (x === j) b.classList.add('bad'); });
      const w = $('.why', box);
      w.hidden = false;
      w.innerHTML = `<b>${j === q.ok ? 'Верно.' : 'Неверно.'}</b> ${q.why}${q.step ? ` <a href="#glycolysis" data-tostep="${q.step}">Открыть шаг ${q.step} →</a>` : ''}`;
      score();
    }
    view.addEventListener('click', onClick);
    cleanup = () => view.removeEventListener('click', onClick);
    score();
  }

  /* ---------------- Библиотека ---------------- */
  function renderLibrary() {
    const items = [
      ...G.steps.map(s => ({ kind: 'Фермент', name: s.enzyme, meta: `Гликолиз, шаг ${s.n} · КФ ${s.ec}`, text: s.what, step: s.n, q: (s.enzyme + ' ' + (s.alt || '')).replace(/\u00ad/g, '').toLowerCase() })),
      ...Object.entries(D.metabolites).map(([id, m]) => {
        const st = G.steps.find(s => s.to.includes(id)) || G.steps[0];
        return { kind: 'Метаболит', name: m.name, meta: fm(m.formula), text: '', skel: FX.tag(id), step: st.n, q: m.name.replace(/\u00ad/g, '').toLowerCase() };
      })
    ];
    view.innerHTML = `<div class="screen single" style="grid-template-columns:minmax(0,1fr)"><div class="stage">
      <div class="head"><h1>Библиотека</h1><p class="sub">Ферменты и метаболиты модуля</p></div>
      <label for="libq" class="lead">Поиск по названию</label>
      <input id="libq" class="search" type="search" placeholder="Например, киназа или фосфат" autocomplete="off">
      <div class="gloss" id="gloss"></div>
    </div></div>`;
    const paint = q => {
      const list = items.filter(i => !q || i.q.includes(q.toLowerCase()));
      $('#gloss').innerHTML = list.length ? list.map(i => `<article><span class="kind">${i.kind}</span><h3>${i.name}</h3>${i.skel || ''}<p>${i.meta}</p>${i.text ? `<p>${i.text}</p>` : ''}<div><a class="btn text" href="#glycolysis" data-tostep="${i.step}">На схеме →</a></div></article>`).join('')
        : '<div class="empty"><span class="mascot books" aria-hidden="true"></span><p class="lead">Ничего не найдено. Попробуйте часть слова: «изомер», «глицер».</p></div>';
      FX.mountAll($('#gloss'));
    };
    $('#libq').addEventListener('input', e => paint(e.target.value.trim()));
    function onClick(e) { const lk = e.target.closest('[data-tostep]'); if (lk) { e.preventDefault(); go('glycolysis', +lk.dataset.tostep); } }
    view.addEventListener('click', onClick);
    cleanup = () => view.removeEventListener('click', onClick);
    paint('');
  }

  /* ---------------- Строение веществ ---------------- */
  function renderMolecules() {
    const order = ['glc', 'g6p', 'f6p', 'f16bp', 'dhap', 'ga3p', 'bpg13', 'pg3', 'pg2', 'pep', 'pyr'];
    view.innerHTML = `<div class="screen"><div class="stage">
      <div class="head"><h1>Строение веществ</h1><p class="sub">Структурные формулы и углеродный скелет</p></div>
      <p class="lead">У каждого метаболита два вида. Слева — структурная формула в учебной записи. Справа — углеродный скелет: номер в кружке — номер атома C, метка P — фосфатная группа, а цвет показывает, из какой половины глюкозы пришёл атом. По скелету видно, что альдолаза делит гексозу между C3 и C4. Переключить вид на схеме гликолиза можно кнопкой «Углеродный скелет».</p>
      <div class="gloss">${order.map(id => { const m = D.metabolites[id]; return `<article><span class="kind">${m.c === 6 ? 'Гексоза' : 'Триоза'}</span><h3>${m.name}</h3><div class="mol-pair">${FX.tag(id)}${skel(id, true)}</div><p>${fm(m.formula)}${m.p.length ? ` · фосфат при C${m.p.join(', C')}` : ' · без фосфата'}</p></article>`; }).join('')}</div>
    </div>
    <aside class="panel">${card('cell', 'Условные обозначения', '', `<div class="legend" style="flex-direction:column;align-items:flex-start"><span><i style="background:var(--half-a)"></i>атомы C1–C3 глюкозы</span><span><i style="background:var(--half-b)"></i>атомы C4–C6 глюкозы</span><span><i style="background:var(--accent)"></i>фосфатная группа (P)</span></div>`)}
      ${card('process', 'Стиль формул', '', '<p>Гексозы — проекции Хеуорса: кольцо перпендикулярно странице, жирный край обращён к читателю, атомы водорода у кольца не пишем. Трёхуглеродные соединения — развёрнутые формулы, C1 сверху. Фосфат везде — знак Ⓟ.</p>')}</aside></div>`;
    FX.mountAll(view);
  }

  /* ---------------- О модуле ---------------- */
  function renderAbout() {
    view.innerHTML = `<div class="screen single"><div class="stage prose">
      <div class="head"><h1>О модуле</h1><p class="sub">Модуль 2. Углеводы</p></div>
      <p>Путеводитель ведёт от органа к молекуле: карта органов → печень → гепатоцит → цитозоль или митохондрия → метаболический путь → отдельная реакция. На каждом уровне справа — краткая справка, регуляция и любопытный факт.</p>
      <h2>Что есть в демо-версии</h2>
      <ul><li>Навигация по уровням с хлебными крошками и прогрессом модуля</li><li>Интерактивная карта органов и схема гепатоцита</li><li>Полный компонент «Гликолиз»: 10 реакций, пошаговый режим, счётчик АТФ и NADH, регуляция, режим «Скрыть ферменты»</li><li>Тест «Проверить себя» со ссылками на шаги схемы</li><li>Библиотека ферментов и метаболитов с поиском</li></ul>
      <h2>Следующие процессы</h2>
      <ul><li>Окислительное декарбоксилирование пирувата</li><li>Цикл трикарбоновых кислот</li><li>Синтез и распад гликогена, глюконеогенез, пентозофосфатный путь</li></ul>
      <p style="color:var(--ink-3)">Прогресс хранится только в этом браузере. <button class="btn" id="wipe">Сбросить прогресс</button></p>
    </div></div>`;
    $('#wipe').addEventListener('click', () => { done = new Set(); try { localStorage.removeItem('bio.progress'); } catch (e) { /* ок */ } paintProgress(); $('#wipe').textContent = 'Прогресс сброшен'; });
  }

  /* ---------------- Режим «Фокус» ---------------- */
  const FOCUS_ICO = {
    off: 'M3 9V5a2 2 0 0 1 2-2h4v2H5v4zm0 6h2v4h4v2H5a2 2 0 0 1-2-2zm12 6v-2h4v-4h2v4a2 2 0 0 1-2 2zm4-12V5h-4V3h4a2 2 0 0 1 2 2v4zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    on: 'M5 16h3v3h2v-5H5zm3-8H5v2h5V5H8zm6 11h2v-3h3v-2h-5zm2-11V5h-2v5h5V8z'
  };
  function setFocus(on, announce) {
    document.documentElement.classList.toggle('focus', on);
    $('#focusBtn').setAttribute('aria-pressed', on);
    $('#focusBtn').setAttribute('aria-label', on ? 'Выйти из режима «Фокус»' : 'Режим «Фокус»');
    $('#focusIco').setAttribute('d', on ? FOCUS_ICO.on : FOCUS_ICO.off);
    $('#focusExit').hidden = !on;
    try { sessionStorage.setItem('bio.focus', on ? '1' : ''); } catch (e) { /* ок */ }
    if (announce) toast(on ? 'Режим «Фокус» включён' + (matchMedia('(hover: hover)').matches ? '. Выход — Esc или F' : '') : 'Режим «Фокус» выключен');
  }
  const isFocus = () => document.documentElement.classList.contains('focus');
  $('#focusBtn').addEventListener('click', () => setFocus(!isFocus(), true));
  $('#focusExit').addEventListener('click', () => setFocus(false, true));
  try { if (sessionStorage.getItem('bio.focus')) setFocus(true); } catch (e) { /* ок */ }

  /* короткое уведомление внизу (M3 snackbar без действия) */
  let toastTimer = null;
  function toast(text) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'snackbar toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = text; t.hidden = false;
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  /* ---------------- Горячие клавиши ---------------- */
  const keysDlg = $('#keysDlg');
  const openKeys = () => { if (!keysDlg.open) keysDlg.showModal(); };
  $('#keysBtn').addEventListener('click', openKeys);
  $('#keysLink').addEventListener('click', openKeys);
  $('#keysClose').addEventListener('click', () => keysDlg.close());
  keysDlg.addEventListener('click', e => { if (e.target === keysDlg) keysDlg.close(); });
  function typing(e) { return !!(e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')); }
  const THEME_ORDER = ['auto', 'light', 'dark'];
  const THEME_NAME = { auto: 'как в системе', light: 'светлая', dark: 'тёмная' };
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && !document.querySelector('dialog[open], :popover-open') && isFocus()) { setFocus(false, true); return; }
    if (typing(e)) { if (e.key === 'Escape') e.target.blur(); return; }
    if (document.querySelector('dialog[open]')) return;
    if (e.key === '?' || (e.code === 'Slash' && e.shiftKey)) { e.preventDefault(); return openKeys(); }
    if (e.shiftKey) return;
    if (e.code === 'KeyF') { e.preventDefault(); return setFocus(!isFocus(), true); }
    if (e.code === 'KeyT') {
      const cur = document.documentElement.dataset.theme || 'auto', next = THEME_ORDER[(THEME_ORDER.indexOf(cur) + 1) % 3];
      setTheme(next, true); return toast('Тема: ' + THEME_NAME[next]);
    }
    if (e.code === 'Slash') {
      e.preventDefault();
      if (current !== 'library') go('library');
      return requestAnimationFrame(() => { const q = $('#libq'); if (q) q.focus(); });
    }
    const m = /^Digit([1-6])$/.exec(e.code);
    if (m) { const sec = MODULES[curMod].sections[+m[1] - 1]; if (sec) { e.preventDefault(); go(sec.id); } }
  });

  paintProgress();
  window.addEventListener('hashchange', route);
  route();
})();
