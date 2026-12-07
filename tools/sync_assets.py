#!/usr/bin/env python3
"""Keep the offline file list (sw.js) and the view <script> tags (index.html) in step with what is on disk.

Usage:  python3 tools/sync_assets.py          rewrite both blocks
        python3 tools/sync_assets.py --check  exit 1 if either is out of date (no changes)

A new section needs only its js/views/<name>.js and data/<folder>/*.json files: run this, then bump VERSION in sw.js.
After a rebase conflict in sw.js or index.html, keep either side, run this, and the blocks come out right.
Only the text between the AUTO markers is touched. Fixed files (core, app, css, icons) stay in the hand-written lines.
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
LOAD_FIRST = ['taps.js', 'cooking.js', 'geom.js']  # views others depend on (convert.js reads cooking.js; area.js reads geom.js); rest load alphabetically
NOT_CACHED_DIRS = ('data/recipes/',)  # draft recipe cards, not wired into the app yet: remove this line when they are
NOT_CACHED = {'data/welding/razor205_door_chart.json'}  # on disk but never fetched by the app


def paths():
    names = sorted(p.name for p in (ROOT / 'js/views').glob('*.js'))
    names = [n for n in LOAD_FIRST if n in names] + [n for n in names if n not in LOAD_FIRST]
    views = ['js/views/' + n for n in names]
    data = sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / 'data').rglob('*.json'))
    return views, [d for d in data if d not in NOT_CACHED and not d.startswith(NOT_CACHED_DIRS)]


def block(text, start, end, body):
    pat = re.compile(re.escape(start) + r'.*?' + re.escape(end), re.S)
    if not pat.search(text):
        sys.exit(f'markers missing: {start}')
    return pat.sub(lambda m: start + '\n' + body + end, text, count=1)


def build():
    views, data = paths()
    sw = (ROOT / 'sw.js').read_text()
    ix = (ROOT / 'index.html').read_text()
    sw_body = ''.join(f"  '{p}',\n" for p in views + data)
    sw2 = block(sw, '  // AUTO:ASSETS start', '  // AUTO:ASSETS end', sw_body)
    ix_body = ''.join(f'<script src="{p}"></script>\n' for p in views)
    ix2 = block(ix, '<!-- AUTO:VIEWS start -->', '<!-- AUTO:VIEWS end -->', ix_body)
    return sw, sw2, ix, ix2


if __name__ == '__main__':
    sw, sw2, ix, ix2 = build()
    if '--check' in sys.argv:
        bad = [n for n, a, b in (('sw.js', sw, sw2), ('index.html', ix, ix2)) if a != b]
        print('out of date: ' + ', '.join(bad) if bad else 'ok')
        sys.exit(1 if bad else 0)
    (ROOT / 'sw.js').write_text(sw2)
    (ROOT / 'index.html').write_text(ix2)
    print('synced', len(paths()[0]), 'views,', len(paths()[1]), 'data files')
