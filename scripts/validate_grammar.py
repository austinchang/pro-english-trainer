#!/usr/bin/env python3
"""驗證文法內容檔。
用法：python3 scripts/validate_grammar.py content/grammar.json 32"""
import json, re, sys
d = json.load(open(sys.argv[1], encoding='utf-8'))
errs = []
CEFR = {'A1','A2','B1','B2','C1','C2'}
zh = lambda s: isinstance(s, str) and re.search(r'[\u4e00-\u9fff]', s)
U = d.get('units', [])
need = int(sys.argv[2]) if len(sys.argv) > 2 else 30
if len(U) < need: errs.append('need >= %d units, have %d' % (need, len(U)))
ids = set()
for i, u in enumerate(U):
    t = 'units[%d]' % i
    try:
        assert re.fullmatch(r'g\d{2}', u['id']) and u['id'] not in ids; ids.add(u['id'])
        assert zh(u['title']) and isinstance(u['en'], str) and u['cefr'] in CEFR and zh(u['intro']) and len(u['intro']) >= 80
        assert 2 <= len(u['rules']) <= 5
        for r in u['rules']:
            assert isinstance(r['pattern'], str) and r['pattern'].strip() and zh(r['zh'])
            assert 2 <= len(r['examples']) <= 4 and all(e['en'].strip() and zh(e['zh']) for e in r['examples'])
        assert 2 <= len(u['pitfalls']) <= 5 and all(zh(p) for p in u['pitfalls'])
        ex = u['exercises']; assert len(ex) >= 8
        kinds = {}
        for j, e in enumerate(ex):
            k = e['t']; kinds[k] = kinds.get(k, 0) + 1
            assert zh(e['why']), 'why must be zh (ex %d)' % j
            if k == 'mc':
                assert isinstance(e['q'], str) and 3 <= len(e['opts']) <= 4 and 0 <= e['a'] < len(e['opts']) and len(set(o.lower() for o in e['opts'])) == len(e['opts']), 'mc ex %d' % j
            elif k == 'fill':
                assert e['q'].count('___') == 1 and isinstance(e['a'], list) and e['a'] and all(isinstance(a, str) and a.strip() for a in e['a']), 'fill ex %d' % j
            elif k == 'order':
                assert isinstance(e['words'], list) and len(e['words']) >= 4
                assert sorted(e['words']) == sorted(e['a'].split()), 'order ex %d: words must be exactly the tokens of a' % j
            else: raise AssertionError('bad type ' + k)
        assert all(kinds.get(k, 0) >= 2 for k in ('mc', 'fill', 'order')), 'need >=2 of each type, got %r' % kinds
    except Exception as e:
        errs.append('%s (%s) invalid: %r' % (t, u.get('id') if isinstance(u, dict) else '?', e))
print('units:', len(U), 'cefr:', {c: sum(1 for u in U if isinstance(u, dict) and u.get('cefr') == c) for c in sorted(CEFR)})
if errs:
    print(len(errs), 'ERRORS'); [print(' -', e) for e in errs[:60]]; sys.exit(1)
print('OK')
