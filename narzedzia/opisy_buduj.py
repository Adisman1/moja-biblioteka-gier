#!/usr/bin/env python3
"""Dopasowuje gry z biblioteki do Wikidanych (wd/<p>.json) i pobiera wstępy artykułów z Wikipedii (pl, potem en).
Wyjście: wd_dopasowania.json {"p:id": "Qxx"} oraz opisy/<p>.json {"id": ["pl"|"en", "tekst", "tytuł artykułu"]}.
Można przerwać i uruchomić ponownie: pobrane wstępy są w pamięci podręcznej wstepy.json."""
import collections, json, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wspolne import klucz  # noqa: E402  (ta sama normalizacja tytułów)

UA = {'User-Agent': 'moja-biblioteka-gier/0.3 (private game library; one-off intro download; https://github.com/Adisman1/moja-biblioteka-gier)'}
ODSW = re.compile(r'\b(dx|deluxe|hd|remaster(ed)?|definitive edition|complete edition|anniversary edition|director.?s cut)\b', re.I)
allg = json.load(open('allg.json'))


def dopasuj():
    dop, stat = {}, collections.Counter()
    for p, gs in allg.items():
        f = f'wd/{p}.json'
        if not os.path.exists(f):
            continue
        wd = json.load(open(f))
        idx = collections.defaultdict(list)
        for x in wd:
            for i, n in enumerate([x['t']] + x['a']):
                k = klucz(n)
                if k:
                    idx[k].append((i == 0, x))
        for g in gs:
            kand = []
            for n in [g['t']] + list(g.get('a') or []) + list(g.get('q') or []):
                kand += idx.get(klucz(n), [])
            if not kand:
                stat['brak'] += 1
                continue
            def ocena(c):
                lab, x = c
                s = 2 if lab else 0
                if g.get('y') and x['y']:
                    # remaster/DX wychodzi lata po oryginale: późniejszy rok nie jest wtedy błędem dopasowania
                    if ODSW.search(g['t']) and g['y'] >= x['y']:
                        s += 1
                    else:
                        s += 3 if abs(g['y'] - x['y']) <= 1 else (-4 if abs(g['y'] - x['y']) > 3 else 0)
                s += 1 if (x['pl'] or x['en']) else 0
                return s
            kand.sort(key=ocena, reverse=True)
            best = kand[0]
            # dwa różne obiekty z tą samą najlepszą oceną i bez roku do rozstrzygnięcia: nie zgaduję
            if len(kand) > 1 and kand[1][1]['q'] != best[1]['q'] and ocena(kand[1]) == ocena(best):
                stat['niejednoznaczne'] += 1
                continue
            if ocena(best) < 0:
                stat['zły rok'] += 1
                continue
            dop[f'{p}:{g["i"]}'] = best[1]['q']
            stat['ok'] += 1
            stat['z artykułem'] += bool(best[1]['pl'] or best[1]['en'])
    print('dopasowania:', dict(stat))
    return dop


def wd_po_q():
    m = {}
    for f in os.listdir('wd'):
        for x in json.load(open('wd/' + f)):
            m[x['q']] = x
    return m


def zdania(t, ile=3, maks=520):
    t = re.sub(r'\s+', ' ', t).strip()
    t = re.sub(r'\s*\([^()]*(?:pronounced|Japanese|jap\.|ang\.|wym\.)[^()]*\)', '', t)
    cz = re.split(r'(?<=[.!?])\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ"„(])', t)
    o = ''
    for z in cz[:ile]:
        if len(o) + len(z) > maks and o:
            break
        o = (o + ' ' + z).strip()
    return o[:maks]


def pobierz(lang, tytuly, cache):
    brak = [t for t in tytuly if f'{lang}:{t}' not in cache]
    print(lang, 'do pobrania', len(brak), 'z', len(tytuly), flush=True)
    api = f'https://{lang}.wikipedia.org/w/api.php'
    for a in range(0, len(brak), 20):
        part = brak[a:a + 20]
        q = {'action': 'query', 'prop': 'extracts', 'exintro': 1, 'explaintext': 1, 'exlimit': 20, 'redirects': 1,
             'format': 'json', 'formatversion': 2, 'titles': '|'.join(part)}
        for k in range(6):
            try:
                req = urllib.request.Request(api + '?' + urllib.parse.urlencode(q), headers=UA)
                with urllib.request.urlopen(req, timeout=40) as r:
                    d = json.load(r)
                break
            except urllib.error.HTTPError as e:
                print('  HTTP', e.code, 'czekam', flush=True)
                time.sleep(30 * (k + 1))
            except Exception as e:
                print('  błąd', e, flush=True)
                time.sleep(10)
        else:
            raise SystemExit('Wikipedia nie odpowiada, przerywam (pobrane zostają w wstepy.json)')
        qq = d.get('query', {})
        mapa = {t: t for t in part}
        for x in qq.get('normalized', []):
            mapa = {k: (x['to'] if v == x['from'] else v) for k, v in mapa.items()}
        for x in qq.get('redirects', []):
            mapa = {k: (x['to'] if v == x['from'] else v) for k, v in mapa.items()}
        ex = {pg['title']: pg.get('extract', '') for pg in qq.get('pages', [])}
        for t in part:
            cache[f'{lang}:{t}'] = zdania(ex.get(mapa[t], '') or '')
        if a // 20 % 10 == 0:
            json.dump(cache, open('wstepy.json', 'w'), ensure_ascii=False)
            print(f'  {lang} {a + len(part)}/{len(brak)}', flush=True)
        time.sleep(0.6)
    json.dump(cache, open('wstepy.json', 'w'), ensure_ascii=False)


if __name__ == '__main__':
    dop = dopasuj()
    json.dump(dop, open('wd_dopasowania.json', 'w'), separators=(',', ':'))
    if 'tylko-dopasowania' in sys.argv:
        raise SystemExit
    Q = wd_po_q()
    cache = json.load(open('wstepy.json')) if os.path.exists('wstepy.json') else {}
    pl = sorted({Q[q]['pl'] for q in dop.values() if q in Q and Q[q]['pl']})
    en = sorted({Q[q]['en'] for q in dop.values() if q in Q and Q[q]['en']})
    pobierz('pl', pl, cache)
    pobierz('en', en, cache)
    os.makedirs('opisy', exist_ok=True)
    per = collections.defaultdict(dict)
    for k, q in dop.items():
        p, i = k.split(':', 1)
        x = Q.get(q)
        if not x:
            continue
        for lang in ('pl', 'en'):
            t = x[lang]
            tx = cache.get(f'{lang}:{t}') if t else ''
            # artykuł o całej serii albo przekierowanie np. na serial: to nie opis tej gry
            if tx and re.search(r'\((series|franchise|TV series|film)\)', t):
                tx = ''
            if tx and lang == 'en' and not re.search(r'\b(video ?games?|games?)\b', tx, re.I):
                tx = ''
            if tx and lang == 'pl' and not re.search(r'\b(gr[aęyąo]|gier|grze)\b', tx, re.I):
                tx = ''
            # polski wstęp tylko wtedy, gdy mówi coś więcej niż jedno krótkie zdanie
            if tx and (lang == 'en' or len(tx) > 90 or not x['en']):
                per[p][i] = [lang, tx, t]
                break
    for p, m in per.items():
        json.dump(m, open(f'opisy/{p}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('opisy:', {p: len(m) for p, m in sorted(per.items(), key=lambda x: -len(x[1]))})
