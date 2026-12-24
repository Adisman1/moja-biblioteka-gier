#!/usr/bin/env python3
"""Buduje stronę w docs/ (to publikuje GitHub Pages i to serwuje localhost:8765).
Źródła: zrodla/szablon.html (HTML+CSS), zrodla/app.js, zrodla/dodatki.js, dane/*.json, dane/dodatki/.
Okładki: docs/ok (atlasy) i docs/okl (PS4/Switch) leżą już w docs/, skrypt ich nie rusza.
Strona nie zawiera żadnych wyborów (GD.st jest puste): wybory są w przeglądarce i na Dysku Google.
Użycie: python3 -I narzedzia/buduj.py"""
import hashlib, json, os, re, shutil, sys

P = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(P, 'docs')


def h8(b):
    return hashlib.sha1(b).hexdigest()[:8]


def kopiuj(src, dst):
    """kopiuje tylko, gdy treść się zmieniła; zwraca skrót treści"""
    b = open(src, 'rb').read()
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if not os.path.exists(dst) or open(dst, 'rb').read() != b:
        open(dst + '.tmp', 'wb').write(b)
        os.replace(dst + '.tmp', dst)
    return h8(b)


def main():
    gd = json.load(open(os.path.join(P, 'dane', '_gd.json')))
    # dane gier: jeden plik na platformę, pobierany dopiero, gdy jest potrzebny
    wer = {}
    for f in sorted(os.listdir(os.path.join(P, 'dane'))):
        if f.endswith('.json') and not f.startswith('_'):
            wer[f[:-5]] = kopiuj(os.path.join(P, 'dane', f), os.path.join(DOCS, 'dane', f))
    ic = {}
    for k in gd['ic']:
        f = os.path.join(DOCS, 'img', k + '.webp')
        if not os.path.exists(f):
            sys.exit(f'BŁĄD: brak {f}')
        ic[k] = f'img/{k}.webp?v={h8(open(f, "rb").read())}'
    get = ('async get(p){const r=await fetch("dane/"+p+".json?v="+(this.v[p]||""));'
           'if(!r.ok)throw Error("Nie udało się pobrać "+p+": "+r.status);return r.json()}')
    gds = ('<script>window.GD={st:{},ok:%d,ic:%s,v:%s,%s}</script>'
           % (gd['ok'], json.dumps(ic, separators=(',', ':')), json.dumps(wer, separators=(',', ':')), get))

    # dodatki: opisy i wersje (skróty treści trafiają do GD.vd, dodatki.js dokleja je jako ?v=)
    dd = os.path.join(P, 'dane', 'dodatki')
    vdd = {}
    for root, _, files in os.walk(dd):
        for f in files:
            s = os.path.join(root, f)
            rel = os.path.relpath(s, dd).replace(os.sep, '/')
            vdd[rel] = kopiuj(s, os.path.join(DOCS, 'dodatki', rel))
    gds = gds.replace('window.GD={st:{},', 'window.GD={st:{},vd:%s,' % json.dumps(dict(sorted(vdd.items())), separators=(',', ':')), 1)
    vd = kopiuj(os.path.join(P, 'zrodla', 'dodatki.js'), os.path.join(DOCS, 'dodatki', 'dodatki.js'))
    vk = kopiuj(os.path.join(P, 'zrodla', 'karta.js'), os.path.join(DOCS, 'dodatki', 'karta.js'))
    va = kopiuj(os.path.join(P, 'zrodla', 'app.js'), os.path.join(DOCS, 'app.js'))
    kopiuj(os.path.join(P, 'zrodla', 'moja-lista-w-sklepach.user.js'), os.path.join(DOCS, 'moja-lista-w-sklepach.user.js'))

    s = open(os.path.join(P, 'zrodla', 'szablon.html'), encoding='utf-8').read()
    for znak in ('<!--GD-->', '<!--SKRYPTY-->'):
        if s.count(znak) != 1:
            sys.exit(f'BŁĄD: w szablonie {znak} występuje {s.count(znak)} razy zamiast 1')
    s = s.replace('<!--GD-->', gds)
    s = s.replace('<!--SKRYPTY-->', f'<script src="dodatki/dodatki.js?v={vd}"></script>\n<script src="dodatki/karta.js?v={vk}"></script>\n'
                                    f'<script src="app.js?v={va}"></script>')
    open(os.path.join(DOCS, 'index.html.tmp'), 'w', encoding='utf-8').write(s)
    os.replace(os.path.join(DOCS, 'index.html.tmp'), os.path.join(DOCS, 'index.html'))
    open(os.path.join(DOCS, '.nojekyll'), 'w').close()
    print(f'docs/index.html {len(s) // 1024} KB, danych {len(wer)}, app.js {va}, dodatki.js {vd}')


if __name__ == '__main__':
    main()
