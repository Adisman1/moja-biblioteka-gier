#!/usr/bin/env python3
"""Drugi krok po pobierz-okladki.py: okładki z Wikipedii dla gier na PS4 i Switcha, których sklep już nie ma.
Bierze gry z okl/<p>-brak.txt, szuka ich artykułu w angielskiej Wikipedii (okladki-wiki.json: id gry -> artykuł,
z dopasowania do Wikidanych) i zapisuje obrazek z artykułu jako okl/<p>/<id>.webp (176 px, przez wsrv.nl),
tak samo jak główny skrypt. Na koniec odświeża spis okl/<p>.js, z którego korzysta biblioteka.
Można przerwać i uruchomić ponownie; gry bez obrazka w Wikipedii trafiają do okl/<p>-brak-wiki.txt.
Użycie: python3 -I narzedzia/okladki_wikipedia.py [folder z okładkami, domyślnie docs/okl projektu]"""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request

PROJ = os.path.dirname(os.path.dirname(os.path.realpath(__file__)))
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(PROJ, 'docs', 'okl')
MAPA = json.load(open(os.path.join(os.path.dirname(os.path.realpath(__file__)), 'okladki-wiki.json')))
UA_WIKI = 'moja-biblioteka-gier/0.3 (private game library; covers for delisted games; https://github.com/Adisman1/moja-biblioteka-gier)'
UA_IMG = 'Mozilla/5.0 (X11; Linux x86_64) moja-biblioteka-gier'


def get(u, ua, prob=5):
    for k in range(prob):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': ua, 'Accept': '*/*'}), timeout=40) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            if e.code in (400, 403, 404, 406, 410, 415, 422):
                return e.code, b''
            print(f'  HTTP {e.code}, czekam', flush=True)
        except Exception as e:
            print(f'  sieć: {e}, czekam', flush=True)
        time.sleep(20 * (k + 1))
    raise SystemExit('Serwer nie odpowiada, przerywam. Uruchom ponownie później.')


def obrazki(tytuly):
    """artykuł -> adres obrazka z infoboksu (także obrazy niewolne, czyli okładki)"""
    wyn = {}
    for a in range(0, len(tytuly), 50):
        part = tytuly[a:a + 50]
        q = {'action': 'query', 'prop': 'pageimages', 'piprop': 'thumbnail', 'pithumbsize': 400, 'pilicense': 'any',
             'redirects': 1, 'format': 'json', 'formatversion': 2, 'titles': '|'.join(part)}
        _, b = get('https://en.wikipedia.org/w/api.php?' + urllib.parse.urlencode(q), UA_WIKI)
        d = json.loads(b or b'{}').get('query', {})
        mapa = {t: t for t in part}
        for x in d.get('normalized', []) + d.get('redirects', []):
            mapa = {k: (x['to'] if v == x['from'] else v) for k, v in mapa.items()}
        img = {p['title']: (p.get('thumbnail') or {}).get('source') for p in d.get('pages', [])}
        for t in part:
            if img.get(mapa[t]):
                wyn[t] = img[mapa[t]].split('?')[0]
        time.sleep(1)
    return wyn


def spis(p):
    """ten sam format co w pobierz-okladki.py"""
    d = os.path.join(OUT, p)
    mam = {}
    for f in os.listdir(d):
        i, e = os.path.splitext(f)
        if e in ('.webp', '.jpg'):
            mam[i] = '*' if e == '.jpg' else ''
    t = os.path.join(OUT, p + '.js.tmp')
    with open(t, 'w') as f:
        f.write('(window.OKL=window.OKL||{})[%s]=%s;\n' % (json.dumps(p), json.dumps(' '.join(i + s for i, s in mam.items()))))
    os.replace(t, os.path.join(OUT, p + '.js'))
    return len(mam)


def main():
    for p in ('ps4', 'switch'):
        d = os.path.join(OUT, p)
        if not os.path.isdir(d):
            continue
        brakf, wikif = os.path.join(OUT, p + '-brak.txt'), os.path.join(OUT, p + '-brak-wiki.txt')
        brak = set(open(brakf).read().split()) if os.path.exists(brakf) else set()
        juz = set(open(wikif).read().split()) if os.path.exists(wikif) else set()
        mam = {os.path.splitext(f)[0] for f in os.listdir(d)}
        ids = [i for i in sorted(brak) if i not in mam and i not in juz]
        z_art = [i for i in ids if i in MAPA.get(p, {})]
        print(f'{p}: bez okładki w sklepie {len(ids)}, z artykułem w Wikipedii {len(z_art)}', flush=True)
        adr = obrazki(sorted({MAPA[p][i] for i in z_art}))
        ok = 0
        with open(wikif, 'a') as nie:
            for n, i in enumerate(ids, 1):
                if n % 100 == 0:
                    print(f'  {p} {n}/{len(ids)}, z Wikipedii {ok}', flush=True)
                u = adr.get(MAPA.get(p, {}).get(i, ''))
                if u:
                    w = 'https://wsrv.nl/?' + urllib.parse.urlencode({'url': u, 'w': 176, 'h': 176, 'output': 'webp', 'q': 78})
                    st, b = get(w, UA_IMG)
                    time.sleep(0.35)
                    if st == 200 and b[:4] == b'RIFF':
                        f = os.path.join(d, i + '.webp')
                        open(f + '.tmp', 'wb').write(b)
                        os.replace(f + '.tmp', f)
                        ok += 1
                        continue
                nie.write(i + '\n')
                if n % 100 == 0:
                    print(f'  {p} {n}/{len(ids)}, z Wikipedii {ok}', flush=True)
        print(f'{p}: z Wikipedii {ok} okładek, w spisie razem {spis(p)}', flush=True)


if __name__ == '__main__':
    main()
