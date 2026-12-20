#!/usr/bin/env python3
"""Подключение фирменных шрифтов брендбука АЗ: Circe (основной) и TT Masters (акцентный).

Берёт исходные файлы шрифтов (TTF / OTF / WOFF / WOFF2) из папки fonts-src/ (в git не попадает),
определяет семейство и начертание по таблицам шрифта, урезает набор символов до того, что
нужно сайту (латиница, кириллица, знаки, индексы, стрелки, Ⓟ), сохраняет WOFF2 в demo/fonts/
и заново генерирует demo/fonts.css — только для реально лежащих файлов, поэтому без шрифтов
сайт не делает ни одного лишнего запроса.

    pip install fonttools brotli
    python3 tools/fonts.py                    # fonts-src/ -> demo/fonts/ + demo/fonts.css
    python3 tools/fonts.py --src путь/к/шрифтам
    python3 tools/fonts.py --css-only         # только пересобрать fonts.css по demo/fonts/

Шрифты коммерческие: Circe — ParaType, TT Masters — TypeType. Публиковать WOFF2 на сайте можно
только при веб-лицензии (web/webfont license) на домен сайта.
"""
import argparse
import logging
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FAMILIES = {  # ключ поиска в имени шрифта -> (имя семейства в CSS, префикс файла)
    'circe': ('Circe', 'Circe'),
    'masters': ('TT Masters', 'TTMasters'),
}
WEIGHT_NAMES = {100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium',
                600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black'}
# Латиница, кириллица, типографика, над/подстрочные индексы (H₂O, NAD⁺), стрелки (→ ⇄), минус, №, Ⓟ
UNICODES = ('U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0300-0301,'
            'U+0400-045F,U+0490-0491,U+04B0-04B1,U+2000-206F,U+2070-209F,U+20AC,U+2116,U+2122,'
            'U+2190-21FF,U+2212,U+2215,U+2248,U+2260,U+2264-2265,U+24C5,U+25CF')
FILE_RE = re.compile(r'^(?P<prefix>Circe|TTMasters)-(?P<weight>[A-Za-z]*?)(?P<italic>Italic)?\.woff2$')


def style_name(weight, italic):
    """Regular, Bold, Italic, BoldItalic — как принято в именах файлов и PostScript."""
    if italic:
        return ('' if weight == 400 else WEIGHT_NAMES[weight]) + 'Italic'
    return WEIGHT_NAMES[weight]


def rel(p):
    try:
        return p.relative_to(ROOT)
    except ValueError:
        return p


def detect(font, override=None):
    """(семейство CSS, префикс, вес 100..900, курсив) по таблицам name/OS2/head."""
    name = font['name']
    full = ' '.join(filter(None, (name.getDebugName(i) for i in (1, 2, 4, 6, 16, 17)))).lower()
    key = override or next((k for k in FAMILIES if k in full), None)
    if key not in FAMILIES:
        return None
    os2 = font['OS/2']
    weight = int(round(os2.usWeightClass / 100.0) * 100) if os2.usWeightClass else 400
    weight = max(100, min(900, weight))
    italic = bool(os2.fsSelection & 1) or bool(font['head'].macStyle & 2) or 'italic' in full or 'oblique' in full
    return FAMILIES[key] + (weight, italic)


def convert(src_dir, out_dir, override=None):
    from fontTools import subset
    logging.getLogger('fontTools.subset').setLevel(logging.ERROR)  # без шума про служебные таблицы
    from fontTools.ttLib import TTFont
    files = sorted(p for p in Path(src_dir).glob('**/*') if p.suffix.lower() in ('.ttf', '.otf', '.woff', '.woff2'))
    if not files:
        sys.exit(f'В {src_dir} нет файлов шрифтов (.ttf, .otf, .woff, .woff2).')
    out_dir.mkdir(parents=True, exist_ok=True)
    done = 0
    for path in files:
        font = TTFont(path)
        info = detect(font, override)
        if not info:
            print(f'  пропущен (не Circe и не TT Masters): {path.name}')
            continue
        family, prefix, weight, italic = info
        opts = subset.Options()
        opts.flavor = 'woff2'
        opts.layout_features = ['*']          # кернинг, лигатуры, sups/subs, tnum
        opts.name_IDs = ['*']
        opts.notdef_outline = True
        opts.hinting = False                  # хинтинг не нужен браузерам и раздувает файл
        sub = subset.Subsetter(opts)
        sub.populate(unicodes=subset.parse_unicodes(UNICODES))
        sub.subset(font)
        dest = out_dir / f'{prefix}-{style_name(weight, italic)}.woff2'
        subset.save_font(font, str(dest), opts)
        print(f'  {path.name} -> {rel(dest)}  ({family}, {weight}{", italic" if italic else ""}, {dest.stat().st_size // 1024} КБ)')
        done += 1
    if not done:
        sys.exit('Ни один файл не распознан как Circe или TT Masters. Укажите семейство явно: --family circe|masters')


def build_css(fonts_dir, css_path):
    by_name = {v[1]: v[0] for v in FAMILIES.values()}
    weight_of = {n: w for w, n in WEIGHT_NAMES.items()}
    faces = {}
    for p in sorted(fonts_dir.glob('*.woff2')):
        m = FILE_RE.match(p.name)
        w = weight_of.get(m['weight'] or 'Regular') if m else None
        if not w:
            continue
        faces.setdefault((by_name[m['prefix']], bool(m['italic'])), []).append((w, p.name))

    out = ['/* Сгенерировано tools/fonts.py — не править руками.',
           '   Фирменные шрифты брендбука АЗ: Circe (основной) и TT Masters (акцентный).',
           '   Пусто = файлов в demo/fonts/ нет, сайт использует запасные Manrope и Unbounded. */']
    for (family, italic), items in sorted(faces.items()):
        items.sort()
        for i, (w, fname) in enumerate(items):
            # диапазон весов: граница — середина между соседними начертаниями,
            # чтобы font-weight 500/600 брал ближайший файл, а не синтетический полужирный
            lo = 100 if i == 0 else (items[i - 1][0] + w) // 2 + 1
            hi = 900 if i == len(items) - 1 else (w + items[i + 1][0]) // 2
            local = f"{family}{' ' + WEIGHT_NAMES[w] if w != 400 else ''}{' Italic' if italic else ''}"
            psname = f"{family.replace(' ', '')}-{style_name(w, italic)}"
            out.append(
                '@font-face {\n'
                f"  font-family: '{family}';\n"
                f"  src: local('{local}'), local('{psname}'), url('fonts/{fname}') format('woff2');\n"
                f"  font-weight: {lo} {hi};\n"
                f"  font-style: {'italic' if italic else 'normal'};\n"
                '  font-display: swap;\n'
                f'  unicode-range: {UNICODES};\n'
                '}')
    css_path.write_text('\n'.join(out) + '\n', encoding='utf-8')
    n = sum(len(v) for v in faces.values())
    print(f'{rel(css_path)}: {n} начертаний' + ('' if n else ' (пусто — используются запасные шрифты)'))
    return faces


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--src', default=str(ROOT / 'fonts-src'), help='папка с исходными шрифтами (по умолчанию fonts-src/)')
    ap.add_argument('--out', default=str(ROOT / 'demo'), help='папка сайта (по умолчанию demo/)')
    ap.add_argument('--family', choices=list(FAMILIES), help='принудительно считать все файлы этим семейством')
    ap.add_argument('--css-only', action='store_true', help='не конвертировать, только пересобрать fonts.css')
    a = ap.parse_args()
    site = Path(a.out).resolve()
    if not a.css_only:
        convert(a.src, site / 'fonts', a.family)
    build_css(site / 'fonts', site / 'fonts.css')


if __name__ == '__main__':
    main()
