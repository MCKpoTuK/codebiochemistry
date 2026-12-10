/* Движок структурных формул.
   Стиль «чистовой конспект»: тонкие линии 1.5 px цвета --ink, подписи атомов Inter 500,
   фосфат — круглый знак Ⓟ цвета акцента, передний край кольца Хеуорса — жирный.
   Группа, которая меняется на выбранном шаге, подсвечивается мягкой плашкой.
   Гексозы — проекции Хеуорса; трёхуглеродные соединения — развёрнутые формулы сверху вниз (C1 вверху). */
(function () {
  'use strict';
  const FS = 13.5, PR = 7.5, ROW = 30;
  const ctx = document.createElement('canvas').getContext('2d');
  const tw = s => { ctx.font = `500 ${FS}px Inter, "Segoe UI", system-ui, sans-serif`; return ctx.measureText(s).width; };

  /* ---------- Шаблоны ---------- */
  const COO = { top: 'O', c: 'C', r: ['–O⁻'], hl: 'r1' };
  const FISCHER = {
    ga3p:  [{ top: 'O', c: 'C', r: ['–H'], hl: 'r1' }, { l: ['H–'], c: 'C', r: ['–OH'], hl: 'r2' }, { c: 'CH₂', r: ['–O–', 'P'], hl: 'r3' }],
    dhap:  [{ c: 'CH₂', r: ['–OH'], hl: 'r1' }, { c: 'C', r: ['═O'], hl: 'r2' }, { c: 'CH₂', r: ['–O–', 'P'], hl: 'r3' }],
    bpg13: [{ top: 'O', c: 'C', r: ['–O–', 'P'], hl: 'r1' }, { l: ['H–'], c: 'C', r: ['–OH'], hl: 'r2' }, { c: 'CH₂', r: ['–O–', 'P'], hl: 'r3' }],
    pg3:   [COO, { l: ['H–'], c: 'C', r: ['–OH'], hl: 'r2' }, { c: 'CH₂', r: ['–O–', 'P'], hl: 'r3' }],
    pg2:   [COO, { l: ['H–'], c: 'C', r: ['–O–', 'P'], hl: 'r2' }, { c: 'CH₂', r: ['–OH'], hl: 'r3' }],
    pep:   [COO, { c: 'C', r: ['–O–', 'P'], hl: 'r2' }, { c: 'CH₂', up: '=', hl: 'r3' }],
    pyr:   [COO, { c: 'C', r: ['═O'], hl: 'r2' }, { c: 'CH₃', hl: 'r3' }]
  };
  /* Хеуорс. sub: [атом, направление, подписи, id подсветки, выравнивание] */
  const PYR = { atoms: { C4: [20, 62], C5: [46, 36], O: [90, 36], C1: [116, 62], C2: [94, 88], C3: [42, 88] },
    edges: [['C5', 'O'], ['O', 'C1'], ['C1', 'C2', 1], ['C2', 'C3', 1], ['C3', 'C4', 1], ['C4', 'C5']] };
  const FUR = { atoms: { C5: [24, 50], O: [70, 26], C2: [118, 50], C3: [98, 82], C4: [44, 82] },
    edges: [['C5', 'O'], ['O', 'C2'], ['C2', 'C3', 1], ['C3', 'C4', 1], ['C4', 'C5', 1]] };
  const HAWORTH = {
    glc:   { ring: PYR, sub: [['C1', 1, ['OH'], 'c1'], ['C2', 1, ['OH'], 'c2'], ['C3', -1, ['OH'], 'c3'], ['C4', 1, ['OH'], 'c4'], ['C5', -1, ['CH₂OH'], 'c6', 'start']] },
    g6p:   { ring: PYR, sub: [['C1', 1, ['OH'], 'c1'], ['C2', 1, ['OH'], 'c2'], ['C3', -1, ['OH'], 'c3'], ['C4', 1, ['OH'], 'c4'], ['C5', -1, ['CH₂–O–', 'P'], 'c6', 'start']] },
    f6p:   { ring: FUR, sub: [['C2', -1, ['OH'], 'c2'], ['C2', 1, ['CH₂OH'], 'c1', 'start'], ['C3', -1, ['OH'], 'c3'], ['C4', 1, ['OH'], 'c4'], ['C5', -1, ['P', '–O–H₂C'], 'c6', 'end']] },
    f16bp: { ring: FUR, sub: [['C2', -1, ['OH'], 'c2'], ['C2', 1, ['CH₂–O–', 'P'], 'c1', 'start'], ['C3', -1, ['OH'], 'c3'], ['C4', 1, ['OH'], 'c4'], ['C5', -1, ['P', '–O–H₂C'], 'c6', 'end']] }
  };

  /* ---------- Сборщик SVG ---------- */
  function Canvas() {
    const b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }, halos = [], lines = [], texts = [], groups = {};
    const grow = (x0, y0, x1, y1) => { b.x0 = Math.min(b.x0, x0); b.y0 = Math.min(b.y0, y0); b.x1 = Math.max(b.x1, x1); b.y1 = Math.max(b.y1, y1); };
    const box = (id, x0, y0, x1, y1) => { if (!id) return; const g = groups[id] || (groups[id] = [1e9, 1e9, -1e9, -1e9]); g[0] = Math.min(g[0], x0); g[1] = Math.min(g[1], y0); g[2] = Math.max(g[2], x1); g[3] = Math.max(g[3], y1); };
    return {
      line(x0, y0, x1, y1, w = 1.5, id) { lines.push(`<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke-width="${w}" class="fx-b${id ? ' g-' + id : ''}"/>`); grow(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)); },
      /* Последовательность подписей и знаков Ⓟ начиная с x (выравнивание: start | end | middle) */
      seq(pieces, x, y, align, id) {
        const ws = pieces.map(p => p === 'P' ? PR * 2 + 2 : tw(p));
        const total = ws.reduce((a, c) => a + c, 0);
        let cx = align === 'end' ? x - total : align === 'middle' ? x - total / 2 : x;
        pieces.forEach((p, i) => {
          if (p === 'P') {
            const px = cx + ws[i] / 2;
            texts.push(`<g class="fx-p"><circle cx="${px.toFixed(1)}" cy="${(y - 4.6).toFixed(1)}" r="${PR}"/><text x="${px.toFixed(1)}" y="${(y - 1).toFixed(1)}" text-anchor="middle">P</text></g>`);
          } else {
            texts.push(`<text x="${cx.toFixed(1)}" y="${y}" class="fx-t${id ? ' g-' + id : ''}">${p}</text>`);
          }
          cx += ws[i];
        });
        const x0 = cx - total;
        grow(x0, y - 13, cx, y + 4);
        box(id, x0, y - 13, cx, y + 4);
        return [x0, cx];
      },
      svg(hl, label) {
        hl.forEach(id => { const g = groups[id]; if (g) halos.push(`<rect class="fx-h" x="${(g[0] - 4).toFixed(1)}" y="${(g[1] - 3).toFixed(1)}" width="${(g[2] - g[0] + 8).toFixed(1)}" height="${(g[3] - g[1] + 6).toFixed(1)}" rx="6"/>`); });
        const pad = 6, w = b.x1 - b.x0 + pad * 2, h = b.y1 - b.y0 + pad * 2;
        let body = lines.join('') + texts.join('');
        hl.forEach(id => { body = body.replace(new RegExp('g-' + id + '(?=")', 'g'), 'g-' + id + ' on'); });
        return `<svg class="fx-svg" viewBox="${(b.x0 - pad).toFixed(1)} ${(b.y0 - pad).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" role="img" aria-label="${label}">` +
          halos.join('') + body + '</svg>';
      },
      box
    };
  }

  function fischer(rows, hl, label) {
    const c = Canvas(), cx = 40;
    let y = 0, prevY = null;
    rows.forEach(r => {
      if (r.top) {
        c.seq([r.top], cx, y, 'middle', r.hl);
        prevY = y; y += ROW - 4;
        c.line(cx - 2.2, prevY + 4, cx - 2.2, y - 14, 1.5, r.hl); c.line(cx + 2.2, prevY + 4, cx + 2.2, y - 14, 1.5, r.hl);
      } else if (prevY !== null) {
        if (r.up === '=') { c.line(cx - 2.2, prevY + 5, cx - 2.2, y - 14, 1.5, r.hl); c.line(cx + 2.2, prevY + 5, cx + 2.2, y - 14, 1.5, r.hl); }
        else c.line(cx, prevY + 5, cx, y - 14);
      }
      const wc = tw('C');
      const x0 = cx - wc / 2;
      c.seq([r.c], x0, y, 'start', r.hl);
      if (r.l) c.seq(r.l, x0, y, 'end', r.hl);
      if (r.r) c.seq(r.r, x0 + tw(r.c), y, 'start', r.hl);
      prevY = y; y += ROW;
    });
    return c.svg(hl, label);
  }

  function haworth(t, hl, label) {
    const c = Canvas(), A = t.ring.atoms;
    const ringHl = hl.includes('ring') ? 'ring' : null;
    t.ring.edges.forEach(([a, b, front]) => {
      let [x0, y0] = A[a], [x1, y1] = A[b];
      const cut = (xa, ya, xb, yb) => { const d = Math.hypot(xb - xa, yb - ya); return [xa + (xb - xa) * 8 / d, ya + (yb - ya) * 8 / d]; };
      if (a === 'O') [x0, y0] = cut(x0, y0, x1, y1);
      if (b === 'O') [x1, y1] = cut(x1, y1, x0, y0);
      c.line(x0, y0, x1, y1, front ? 4 : 1.5);
    });
    c.seq(['O'], A.O[0], A.O[1] + 5, 'middle', ringHl);
    t.sub.forEach(([atom, dir, pieces, id, align]) => {
      const [x, y] = A[atom], len = 20, y2 = y + dir * len;
      c.line(x, y, x, y2, 1.5, id);
      const ty = dir > 0 ? y2 + 14 : y2 - 5;
      const wc = tw('C');
      if (align === 'start') c.seq(pieces, x - wc / 2, ty, 'start', id);
      else if (align === 'end') c.seq(pieces, x + wc / 2, ty, 'end', id);
      else c.seq(pieces, x, ty, 'middle', id);
    });
    return c.svg(hl, label);
  }

  function render(id, hl = []) {
    const label = 'Структурная формула: ' + (window.BIO.metabolites[id] || {}).name;
    if (FISCHER[id]) return fischer(FISCHER[id], hl, label);
    if (HAWORTH[id]) return haworth(HAWORTH[id], hl, label);
    return '';
  }
  function mount(el) { el.innerHTML = render(el.dataset.fx, (el.dataset.hl || '').split(',').filter(Boolean)); }
  function mountAll(root = document) { root.querySelectorAll('[data-fx]').forEach(mount); }
  const tag = (id, hl = [], cls = '') => `<span class="fx ${cls}" data-fx="${id}" data-hl="${hl.join(',')}"></span>`;

  window.FX = { render, mount, mountAll, tag };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => mountAll());
})();
