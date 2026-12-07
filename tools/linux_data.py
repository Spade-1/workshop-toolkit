#!/usr/bin/env python3
"""Linux guide data: validate and export.
  python3 tools/linux_data.py check            validate every entry against the schema (exit 1 on any problem)
  python3 tools/linux_data.py export OUT.csv   flat table, one row per entry (guide, tab, task, command, contexts, confidence, sources ...)
The JSON in data/linux/ is the master. The CSV is for reviewing or reshuffling in a spreadsheet; it is not read by the app.
"""
import csv, json, pathlib, sys

D = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'linux'
KEYS = ['id', 'group', 'task', 'type', 'command', 'keys', 'short', 'say', 'parts', 'notes', 'contexts', 'caution', 'destructive', 'source', 'confidence', 'checked']
TYPES = {'command', 'keys', 'info'}
ROLES = {'command', 'flag', 'argument', 'key', 'typed'}
CONF = {'high', 'medium', 'low'}
CTX = {'all', 'server', 'embedded', 'desktop', 'security'}


def load():
    idx = json.loads((D / 'index.json').read_text())
    return idx, {g['id']: json.loads((D / g['file']).read_text())['entries'] for g in idx['guides'] if (D / g['file']).exists()}


def check():
    idx, files = load(); errs = []; seen = set()
    for g in idx['guides']:
        if g['ready'] and g['id'] not in files: errs.append(f"{g['id']}: marked ready but {g['file']} is missing")
    for g in idx['guides']:
        tabs = {t['id'] for t in g['tabs']}
        for e in files.get(g['id'], []):
            w = f"{g['id']}/{e.get('id')}"
            if set(e) != set(KEYS): errs.append(f'{w}: keys differ: missing {sorted(set(KEYS)-set(e))} extra {sorted(set(e)-set(KEYS))}'); continue
            if e['id'] in seen: errs.append(f'{w}: duplicate id')
            seen.add(e['id'])
            if e['group'] not in tabs: errs.append(f"{w}: unknown tab {e['group']}")
            if e['type'] not in TYPES: errs.append(f'{w}: bad type')
            if e['type'] == 'command' and not e['command']: errs.append(f'{w}: command empty')
            if e['type'] == 'keys' and not e['keys']: errs.append(f'{w}: keys empty')
            if e['type'] == 'info' and e['command']: errs.append(f'{w}: info entry has a command')
            if e['type'] != 'info' and not e['parts']: errs.append(f'{w}: no parts')
            for p in e['parts']:
                if set(p) != {'token', 'role', 'meaning'} or p['role'] not in ROLES or not p['meaning']: errs.append(f'{w}: bad part {p}')
            if not e['task'] or not e['say']: errs.append(f'{w}: task/say empty')
            if e['confidence'] not in CONF: errs.append(f'{w}: bad confidence')
            if e['confidence'] == 'low': errs.append(f'{w}: low confidence entries must not ship')
            if not e['source'] or any(not s.get('url', '').startswith('http') or not s.get('name') for s in e['source']): errs.append(f'{w}: needs sources with name and url')
            if not e['contexts'] or set(e['contexts']) - CTX: errs.append(f'{w}: bad contexts')
            if e['destructive'] and not e['caution']: errs.append(f'{w}: destructive without caution')
            if not isinstance(e['destructive'], bool) or not isinstance(e['notes'], list): errs.append(f'{w}: wrong types')
    n = sum(len(v) for v in files.values())
    print(f'{n} entries in {len(files)} guides;', 'OK' if not errs else f'{len(errs)} problems')
    for x in errs: print(' -', x)
    return not errs


def export(out):
    idx, files = load()
    with open(out, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['guide', 'tab', 'id', 'task', 'type', 'command', 'say', 'caution', 'destructive', 'contexts', 'confidence', 'checked', 'sources'])
        for g in idx['guides']:
            tabs = {t['id']: t['title'] for t in g['tabs']}
            for e in files.get(g['id'], []):
                w.writerow([g['title'], tabs.get(e['group'], e['group']), e['id'], e['task'], e['type'], e['command'] or '', e['say'], e['caution'] or '', e['destructive'], ' '.join(e['contexts']), e['confidence'], e['checked'], ' | '.join(s['url'] for s in e['source'])])
    print('wrote', out)


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'check': sys.exit(0 if check() else 1)
    if len(sys.argv) > 2 and sys.argv[1] == 'export': export(sys.argv[2]); sys.exit(0)
    print(__doc__)
