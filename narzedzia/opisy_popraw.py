#!/usr/bin/env python3
"""Poprawki opisów gier w dane/dodatki/opisy/<p>.js:
1. ręczne z narzedzia/opisy-poprawki.json (usun: zły opis znika; artykul: opis z podanego artykułu),
2. opisy ucięte na skrócie („…Mario vs.”, „…Dr.”, „…Warner Bros.”): wstęp pobierany jeszcze raz i cięty
   na zdania funkcją wspolne.zdania, która skrótów nie traktuje jak końca zdania.
Zmieniony angielski tekst traci stare tłumaczenie; nowe zrobi tlumacz_llm.py (tłumaczy teksty bez tłumaczenia).
Użycie: python3 -I narzedzia/opisy_popraw.py [--sprawdz]   (--sprawdz: tylko pokazuje zmiany)"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

TU = os.path.dirname(os.path.realpath(__file__))
sys.path.insert(0, TU)
from wspolne import SKROTY, zdania  # noqa: E402

P = os.path.dirname(TU)
OPISY = os.path.join(P, 'dane', 'dodatki', 'opisy')
DOD = os.path.join(TU, 'robocze', 'opisy-dodatkowe.json')
POPR = json.load(open(os.path.join(TU, 'opisy-poprawki.json'), encoding='utf-8'))
UA = {'User-Agent': 'moja-biblioteka-gier/0.3 (private game library; intro fixes; https://github.com/Adisman1/moja-biblioteka-gier)'}
SPRAWDZ = '--sprawdz' in sys.argv


def wczytaj(p):
    s = open(os.path.join(OPISY, p + '.js'), encoding='utf-8').read()
    return json.loads(s[s.index('{'):s.rindex('}') + 1])


def zapisz(p, d):
    f = os.path.join(OPISY, p + '.js')
    open(f + '.tmp', 'w', encoding='utf-8').write(f'BX.op({json.dumps(p)},' + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ');\n')
    os.replace(f + '.tmp', f)


def uciety(t):
    """tekst kończy się skrótem, inicjałem albo „...” (czyli dawne cięcie mogło przerwać zdanie)"""
    m = re.search(r'(\S+)\.$', t.strip())
    if not m:
        return False
    w = m.group(1).lstrip('(„"')
    return w in SKROTY or bool(re.fullmatch(r'[A-ZĄĆĘŁŃÓŚŹŻ]', w)) or w.endswith('..')


def wstepy(lang, tytuly):
    """artykuł -> pełny wstęp (po przekierowaniach); brakujące artykuły -> ''"""
    wyn = {}
    tytuly = sorted(set(tytuly))
    for a in range(0, len(tytuly), 20):
        part = tytuly[a:a + 20]
        q = {'action': 'query', 'prop': 'extracts', 'exintro': 1, 'explaintext': 1, 'exlimit': 20, 'redirects': 1,
             'format': 'json', 'formatversion': 2, 'titles': '|'.join(part)}
        for k in range(6):
            try:
                with urllib.request.urlopen(urllib.request.Request(f'https://{lang}.wikipedia.org/w/api.php?' + urllib.parse.urlencode(q), headers=UA), timeout=40) as r:
                    d = json.load(r)
                if 'error' in d:
                    raise RuntimeError(d['error'].get('code'))
                break
            except Exception as e:
                print('  Wikipedia:', e, 'czekam', flush=True)
                time.sleep(20 * (k + 1))
        else:
            raise SystemExit('Wikipedia nie odpowiada, przerywam (nic nie zapisano dla tej partii)')
        qq = d.get('query', {})
        mapa = {t: t for t in part}
        for x in qq.get('normalized', []) + qq.get('redirects', []):
            mapa = {k: (x['to'] if v == x['from'] else v) for k, v in mapa.items()}
        ex = {pg['title']: (pg.get('extract') or '') for pg in qq.get('pages', [])}
        for t in part:
            wyn[t] = (ex.get(mapa[t], ''), mapa[t])
        time.sleep(0.6)
    return wyn


def main():
    pliki = sorted(f[:-3] for f in os.listdir(OPISY) if f.endswith('.js'))
    D = {p: wczytaj(p) for p in pliki}
    zmiany = {}
    # 1. ręczne usunięcia
    for p, ids in POPR.get('usun', {}).items():
        for i in ids:
            if i in D.get(p, {}):
                print(f'USUWAM {p}:{i} ({D[p][i][2]}): {D[p][i][0][:80]}')
                del D[p][i]
                zmiany[p] = 1
    # 2. do pobrania: wymuszone artykuły i ucięte opisy
    potrzebne = {'en': set(), 'pl': set()}
    wym = {}
    for p, m in POPR.get('artykul', {}).items():
        for i, la in m.items():
            lang, art = la.split(':', 1)
            wym[(p, i)] = (lang, art)
            potrzebne[lang].add(art)
    uc = []
    for p in pliki:
        for i, v in D[p].items():
            if isinstance(v, list) and v[2] and uciety(v[0]) and (p, i) not in wym:
                uc.append((p, i))
                potrzebne[v[1]].add(v[2])
    print(f'wymuszone artykuły: {len(wym)}, ucięte opisy: {len(uc)}', flush=True)
    W = {lang: wstepy(lang, t) for lang, t in potrzebne.items() if t}
    for (p, i), (lang, art) in wym.items():
        ex, tytul = W[lang].get(art, ('', art))
        tx = zdania(ex)
        if len(tx) < 60:
            print(f'BRAK artykułu {lang}:{art} dla {p}:{i}, usuwam stary opis' + (f' ({D[p][i][2]})' if i in D.get(p, {}) else ''))
            if i in D.get(p, {}):
                del D[p][i]
                zmiany[p] = 1
            continue
        stary = D.get(p, {}).get(i)
        if stary and stary[0] == tx:
            continue
        print(f'ARTYKUŁ {p}:{i}: {stary[2] if stary else "-"} → {tytul}\n    {tx[:150]}')
        D.setdefault(p, {})[i] = [tx, lang, tytul]
        zmiany[p] = 1
    nowe = 0
    for p, i in uc:
        v = D[p][i]
        ex, _ = W[v[1]].get(v[2], ('', ''))
        tx = zdania(ex)
        # krótszy nowy tekst też jest lepszy, jeśli nie kończy się już skrótem (dłuższe zdanie nie zmieściło się w limicie)
        if not tx or tx == v[0] or (len(tx) < len(v[0]) and uciety(tx)):
            continue
        nowe += 1
        if '-v' in sys.argv:
            print(f'UCIĘTY {p}:{i}: …{v[0][-40:]!r} → …{tx[len(v[0]) - 20:][:80]!r}')
        D[p][i] = [tx, v[1], v[2]]  # bez starego tłumaczenia: zrobi je tlumacz_llm.py
        zmiany[p] = 1
    print(f'poprawione ucięte: {nowe} z {len(uc)}; pliki do zapisu: {sorted(zmiany)}')
    if SPRAWDZ:
        print('(--sprawdz: nic nie zapisano)')
        return
    for p in zmiany:
        zapisz(p, D[p])
    # opisy z wyszukiwania: usunięte nie mogą wrócić przy następnym dołączaniu
    if os.path.exists(DOD):
        dod = json.load(open(DOD, encoding='utf-8'))
        for p, ids in POPR.get('usun', {}).items():
            for i in ids:
                dod.get(p, {}).pop(i, None)
        for (p, i) in wym:
            dod.get(p, {}).pop(i, None)
        json.dump(dod, open(DOD, 'w', encoding='utf-8'), ensure_ascii=False)
    print('zapisane', sorted(zmiany))


if __name__ == '__main__':
    main()
