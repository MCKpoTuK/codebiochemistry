#!/usr/bin/env node
/* Сборка учебного контента: demo/content/<модуль>/*.md (Markdown + LaTeX) -> demo/content.js
 *
 *   cd tools && npm install && npm run build
 *
 * Формулы пишутся в LaTeX: $...$ — в строке, $$...$$ — отдельным блоком. Химия — пакет mhchem (\ce{...}).
 * Рендер KaTeX выполняется здесь, на сайт попадает готовый HTML: формулы появляются сразу, без библиотеки.
 *
 * Макросы для структурных формул (см. demo/content/README.md):
 *   \hb  горизонтальная связь в таблице-формуле      \vb  вертикальная связь      \db  двойная вертикальная
 *   \dd  \du  диагональные связи (\ и /)
 *   \tip{подсказка}{группа}{x}  часть формулы с подсказкой по нажатию; группа подсвечивается вместе
 *   \grp{группы}{x}             часть формулы, которую подсвечивают ссылки [термин](#hl=группа)
 *   \col{1..4|r|b}{x}           цвет: 1–4 — цвета типов связей, r — радикал, b — синий акцент
 *
 * Блоки:  :::def Заголовок  :::key Заголовок  :::note[.c1..c4] Заголовок  :::grid  :::split (колонки через +++)
 *         :::patho Название (карточка «Нарушение»: патология, механизм, последствия)
 *         :::steps (нумерованный список по шагам)  :::flow (схема со стрелками)  :::widget имя [аргументы]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import katex from 'katex';
import 'katex/contrib/mhchem/mhchem.js';
import { Marked } from 'marked';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEMO = path.join(ROOT, 'demo');
const CONTENT = path.join(DEMO, 'content');

const MACROS = {
  '\\hb': '\\mathord{-}',
  '\\vb': '\\vert',
  '\\db': '\\Vert',
  '\\dd': '\\diagdown',
  '\\du': '\\diagup',
  '\\grp': '\\htmlData{grp=#1}{#2}',
  '\\col': '\\htmlClass{k-c#1}{#2}'
};

let errors = 0;
const TIPS = [];  // тексты подсказок: в формуле остаётся только номер (в \htmlData нельзя запятые)
function tex(src, display, where) {
  src = src.replace(/\\tip\{([^{}]*)\}\{([^{}]*)\}/g, (_, t, g) => {
    let i = TIPS.indexOf(t); if (i < 0) { TIPS.push(t); i = TIPS.length - 1; }
    return `\\htmlData{tip=${i}, grp=${g}}`;
  });
  try {
    return katex.renderToString(src.trim(), {
      displayMode: display, throwOnError: true, trust: true, strict: 'ignore', output: 'html', macros: { ...MACROS }
    })
      // химические «таблицы» должны быть плотными: стандартный отступ колонок 0.5em -> 0.1em
      .replace(/class="arraycolsep" style="width:0\.5em;"/g, 'class="arraycolsep" style="width:0.1em;"');
  } catch (e) {
    errors++;
    console.error(`  ✗ ${where}: ${e.message.split('\n')[0]}`);
    return `<code class="tex-error" title="${escapeAttr(e.message)}">${escapeHtml(src)}</code>`;
  }
}
const escapeHtml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttr = s => escapeHtml(s).replace(/"/g, '&quot;');

/* ---------- Markdown ---------- */
function makeMarked(module) {
  const md = new Marked({ gfm: true, breaks: false });
  md.use({
    renderer: {
      image({ href, title, text }) {
        const src = /^(https?:|\/)/.test(href) ? href : `content/${module}/${href}`;
        const cls = title === 'wide' ? ' wide' : '';
        return `<figure class="fig${cls}"><img src="${src}" alt="${escapeAttr(text)}" loading="lazy" decoding="async"><figcaption>${text}</figcaption></figure>`;
      },
      link({ href, tokens }) {
        const inner = this.parser.parseInline(tokens);
        const hl = /^#hl=([\w-]+)$/.exec(href);
        if (hl) return `<button type="button" class="hl-link" data-hl="${hl[1]}" aria-pressed="false">${inner}</button>`;
        if (/^https?:/.test(href)) return `<a href="${href}" target="_blank" rel="noopener">${inner}</a>`;
        return `<a href="${href}">${inner}</a>`;
      },
      table(token) {
        const head = token.header.map(c => `<th>${this.parser.parseInline(c.tokens)}</th>`).join('');
        const body = token.rows.map(r => `<tr>${r.map(c => `<td>${this.parser.parseInline(c.tokens)}</td>`).join('')}</tr>`).join('');
        return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
      }
    }
  });
  return md;
}

/* формулы вынимаем до Markdown, чтобы он их не трогал, и возвращаем готовым HTML */
function withMath(src, where, fn) {
  const store = [];
  let s = src.replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => { store.push(`<div class="math">${tex(t, true, where)}</div>`); return `\n\n@@M${store.length - 1}@@\n\n`; });
  s = s.replace(/\$([^$\n]+?)\$/g, (_, t) => { store.push(tex(t, false, where)); return `@@M${store.length - 1}@@`; });
  let html = fn(s);
  html = html.replace(/<p>\s*@@M(\d+)@@\s*<\/p>/g, (_, i) => store[i]).replace(/@@M(\d+)@@/g, (_, i) => store[i]);
  return html.replace(/<p>(<figure[\s\S]*?<\/figure>)<\/p>/g, '$1');
}

/* ---------- Блоки :::kind ---------- */
const OPEN = /^:::(\w+)(?:\.([\w-]+))?\s*(.*)$/;
const CLOSE = /^:::\s*$/;

function splitColumns(lines) {
  const cols = [[]];
  let depth = 0;
  for (const l of lines) {
    if (OPEN.test(l)) depth++;
    else if (CLOSE.test(l)) depth--;
    if (depth === 0 && /^\+\+\+\s*$/.test(l)) { cols.push([]); continue; }
    cols[cols.length - 1].push(l);
  }
  return cols;
}

function renderBlocks(lines, md, where) {
  let out = '', buf = [];
  const flush = () => { if (buf.length) { out += withMath(buf.join('\n'), where, s => md.parse(s)); buf = []; } };
  for (let i = 0; i < lines.length; i++) {
    const m = OPEN.exec(lines[i]);
    if (!m) { buf.push(lines[i]); continue; }
    flush();
    let depth = 1, j = i + 1;
    for (; j < lines.length; j++) {
      if (OPEN.test(lines[j])) depth++;
      else if (CLOSE.test(lines[j]) && --depth === 0) break;
    }
    if (depth !== 0) throw new Error(`${where}: блок ":::${m[1]}" со строки ${i + 1} не закрыт`);
    out += renderDirective(m[1], m[2], m[3], lines.slice(i + 1, j), md, where);
    i = j;
  }
  flush();
  return out;
}

function inner(lines, md, where) {
  const cols = splitColumns(lines);
  if (cols.length === 1) return renderBlocks(lines, md, where);
  return `<div class="split">${cols.map(c => `<div class="col">${renderBlocks(c, md, where)}</div>`).join('')}</div>`;
}

function renderDirective(kind, mod, arg, body, md, where) {
  const title = arg ? `<h3>${withMath(arg, where, s => md.parseInline(s))}</h3>` : '';
  const cls = mod ? ` ${mod}` : '';
  switch (kind) {
    case 'def': return `<section class="blk def${cls}">${title}${inner(body, md, where)}</section>`;
    case 'key': return `<aside class="blk key${cls}">${title}${inner(body, md, where)}</aside>`;
    case 'note': return `<section class="blk note${cls}">${title}${inner(body, md, where)}</section>`;
    case 'grid': return `<div class="grid${cls}">${renderBlocks(body, md, where)}</div>`;
    case 'split': return inner(body, md, where).startsWith('<div class="split">') ? inner(body, md, where) : `<div class="split">${inner(body, md, where)}</div>`;
    case 'steps': return `<div class="steps" data-widget="steps">${renderBlocks(body, md, where)}</div>`;
    case 'flow': {
      const items = body.filter(l => /^\s*-\s+/.test(l)).map(l => l.replace(/^\s*-\s+/, ''));
      return `<div class="flow">${items.map(t => t.startsWith('→')
        ? `<div class="flow-arrow"><span>${withMath(t.slice(1).trim(), where, s => md.parseInline(s))}</span></div>`
        : `<div class="flow-node">${withMath(t, where, s => md.parseInline(s))}</div>`).join('')}</div>`;
    }
    case 'patho': {
      // «Нарушение»: раскрывающаяся карточка патологии (нативный <details>, работает и без JS)
      return `<details class="patho"><summary><span class="patho-badge">Нарушение</span><b>${md.parseInline(arg)}</b></summary><div class="patho-body">${renderBlocks(body, md, where)}</div></details>`;
    }
    case 'widget': {
      const [name, ...rest] = arg.split(/\s+/);
      // содержимое блока — запасной вариант (например, рисунок), если виджет не запустился
      const fb = [].concat(body).join("\n").trim() ? `<div class="widget-fallback">${renderBlocks(body, md, where)}</div>` : '';
      return `<div class="widget" data-widget="${escapeAttr(name)}" data-arg="${escapeAttr(rest.join(' '))}">${fb}</div>`;
    }
    default: throw new Error(`${where}: неизвестный блок ":::${kind}"`);
  }
}

/* ---------- Страница ---------- */
function frontMatter(src, where) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(src);
  if (!m) throw new Error(`${where}: нет шапки --- id/section/title ---`);
  const meta = {};
  for (const line of m[1].split('\n')) { const kv = /^(\w+):\s*(.*)$/.exec(line); if (kv) meta[kv[1]] = kv[2].trim(); }
  for (const k of ['id', 'section', 'title']) if (!meta[k]) throw new Error(`${where}: в шапке нет поля ${k}`);
  meta.section = +meta.section;
  return { meta, body: src.slice(m[0].length) };
}

/* ---------- Аминокислоты: полная структурная формула по описанию радикала ---------- */
function aaFormula(a) {
  const ce = s => (s ? `\\ce{${s}}` : '');
  const R = x => `\\col{r}{${x}}`;
  if (a.pro) {
    return String.raw`\begin{array}{ccccc}
      ${R('\\ce{H2C}')} & ${R('\\hb')} & ${R('\\ce{CH2}')} && \\
      ${R('\\vb')} && ${R('\\vb')} && \\
      ${R('\\ce{H2C}')} && \ce{CH} & \hb & \ce{COOH} \\
      & ${R('\\dd')} \quad ${R('\\du')} &&& \\
      & \ce{NH} &&& \end{array}`;
  }
  const rows = [['', ce('COOH'), ''], ['', '\\vb', ''], [`${ce('H2N')}\\hb`, ce('C'), `\\hb${ce('H')}`], ['', R('\\vb'), '']];
  for (const r of a.r) {
    if (r === '|') rows.push(['', R('\\vb'), '']);
    else if (r === '=') rows.push(['', R('\\db'), '']);
    else if (Array.isArray(r)) rows.push(r.map(x => (x ? R(ce(x)) : '')));
    else rows.push(['', R(ce(r)), '']);
  }
  return `\\begin{array}{rcl}${rows.map(r => r.join(' & ')).join(' \\\\ ')}\\end{array}`;
}

/* ---------- Модуль ---------- */
function buildModule(dir) {
  const id = path.basename(dir);
  const mod = JSON.parse(fs.readFileSync(path.join(dir, 'module.json'), 'utf8'));
  const md = makeMarked(id);
  const files = fs.readdirSync(dir).filter(f => /^\d.*\.md$/.test(f)).sort();
  const pages = files.map(f => {
    const { meta, body } = frontMatter(fs.readFileSync(path.join(dir, f), 'utf8'), f);
    const html = renderBlocks(body.split('\n'), md, f);
    return { ...meta, lead: meta.lead ? withMath(meta.lead, f, s => md.parseInline(s)) : '', html };
  });
  const out = { ...mod, pages };
  out.sections = mod.sections.map(s => ({ ...s, pages: pages.filter(p => p.section === s.n).map(p => p.id) }));
  const aaPath = path.join(dir, 'aminoacids.json');
  if (fs.existsSync(aaPath)) {
    out.aminoacids = JSON.parse(fs.readFileSync(aaPath, 'utf8')).items.map(a => ({
      ...a, r: undefined,
      fx: tex(aaFormula(a), true, `aminoacids.json:${a.id}`),
      rfx: tex(a.rf, false, `aminoacids.json:${a.id} rf`)
    }));
  }
  console.log(`  ${id}: ${pages.length} тем, ${out.sections.length} разделов${out.aminoacids ? `, ${out.aminoacids.length} аминокислот` : ''}`);
  return out;
}

const modules = fs.readdirSync(CONTENT, { withFileTypes: true })
  .filter(d => d.isDirectory() && fs.existsSync(path.join(CONTENT, d.name, 'module.json')))
  .map(d => buildModule(path.join(CONTENT, d.name)));

if (errors) { console.error(`Ошибок в формулах: ${errors}. content.js не записан.`); process.exit(1); }

const js = '/* Сгенерировано tools/build-content.mjs из demo/content/<модуль>/*.md — не править руками. */\n' +
  'window.CONTENT = ' + JSON.stringify(Object.fromEntries(modules.map(m => [m.id, m]))) + ';\n' +
  'window.CONTENT_TIPS = ' + JSON.stringify(TIPS) + ';\n';
fs.writeFileSync(path.join(DEMO, 'content.js'), js);

/* стили и шрифты KaTeX — рядом с сайтом */
const kdir = path.join(ROOT, 'tools', 'node_modules', 'katex', 'dist');
const vdir = path.join(DEMO, 'vendor', 'katex');
fs.mkdirSync(path.join(vdir, 'fonts'), { recursive: true });
fs.writeFileSync(path.join(vdir, 'katex.min.css'),
  fs.readFileSync(path.join(kdir, 'katex.min.css'), 'utf8')
    // только WOFF2: все современные браузеры, втрое меньше файлов
    .replace(/,url\(fonts\/[^)]+\.woff\) format\("woff"\)/g, '').replace(/,url\(fonts\/[^)]+\.ttf\) format\("truetype"\)/g, ''));
for (const f of fs.readdirSync(path.join(kdir, 'fonts')).filter(f => f.endsWith('.woff2')))
  fs.copyFileSync(path.join(kdir, 'fonts', f), path.join(vdir, 'fonts', f));
console.log(`demo/content.js: ${(js.length / 1024).toFixed(0)} КБ · KaTeX ${katex.version} -> demo/vendor/katex/`);
