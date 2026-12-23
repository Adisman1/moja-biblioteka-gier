#!/usr/bin/env python3
"""Zamiennik SPARQL: gry danej platformy przez zwykłe API Wikidanych (wyszukiwarka haswbstatement + wbgetentities).
Użycie: wd_api.py <p> [...] -> wd/<p>.json (ten sam format co wd_sparql.py)."""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wd_sparql_plat import PLAT  # noqa: E402

UA = {'User-Agent': 'moja-biblioteka-gier/0.3 (prywatna biblioteka gier; jednorazowe pobranie; https://github.com/Adisman1/moja-biblioteka-gier)'}
API = 'https://www.wikidata.org/w/api.php'


def get(**p):
    p.update(format='json', maxlag=5)
    u = API + '?' + urllib.parse.urlencode(p)
    for k in range(8):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60) as r:
                d = json.load(r)
            if 'error' in d:
                if d['error'].get('code') == 'maxlag':
                    time.sleep(6)
                    continue
                if d['error'].get('code') == 'cirrussearch-too-busy-error':
                    print('  wyszukiwarka zajęta, czekam', flush=True)
                    time.sleep(30 * (k + 1))
                    continue
                raise RuntimeError(d['error'])
            return d
        except urllib.error.HTTPError as e:
            print('  HTTP', e.code, flush=True)
            time.sleep(20 * (k + 1))
        except (urllib.error.URLError, TimeoutError) as e:
            print('  sieć', e, flush=True)
            time.sleep(10)
    raise RuntimeError('API Wikidanych nie odpowiada')


def ids(q):
    out, off = [], 0
    while off is not None and off < 10000:
        d = get(action='query', list='search', srsearch=f'haswbstatement:P400={q}', srlimit=500, sroffset=off, srprop='')
        out += [x['title'] for x in d['query']['search']]
        off = d.get('continue', {}).get('sroffset')
        time.sleep(0.5)
    return out


def ent(qs):
    res = []
    for a in range(0, len(qs), 50):
        d = get(action='wbgetentities', ids='|'.join(qs[a:a + 50]), props='labels|aliases|sitelinks|claims',
                languages='en', sitefilter='enwiki|plwiki')
        for q, x in d.get('entities', {}).items():
            c = x.get('claims', {})
            lab = (x.get('labels', {}).get('en') or {}).get('value')
            if not lab:
                continue
            ys = []
            for v in c.get('P577', []):
                t = v['mainsnak'].get('datavalue', {}).get('value', {}).get('time', '')
                if t[1:5].isdigit():
                    ys.append(int(t[1:5]))
            pf = [v['mainsnak'].get('datavalue', {}).get('value', {}).get('id') for v in c.get('P400', [])]
            sl = x.get('sitelinks', {})
            res.append({'q': q, 't': lab, 'a': [a_['value'] for a_ in x.get('aliases', {}).get('en', [])],
                        'en': sl.get('enwiki', {}).get('title', ''), 'pl': sl.get('plwiki', {}).get('title', ''),
                        'y': min(ys) if ys else None, 'pf': [p for p in pf if p]})
        time.sleep(0.4)
    return res


for p in sys.argv[1:]:
    if os.path.exists(f'wd/{p}.json'):
        continue
    t0 = time.time()
    q = ids(PLAT[p])
    out = ent(q)
    json.dump(out, open(f'wd/{p}.json', 'w'), ensure_ascii=False)
    print(p, len(out), 'gier,', sum(1 for x in out if x['pl']), 'z pl,', sum(1 for x in out if x['en']), 'z en',
          f'{time.time()-t0:.0f}s', flush=True)
