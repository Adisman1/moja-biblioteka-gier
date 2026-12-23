#!/usr/bin/env python3
"""Dociąga na dysk małe okładki gier na PS4 i Switcha, żeby biblioteka pokazywała je od razu.

Uruchom w folderze z index.html:   python3 pobierz-okladki.py
Można przerwać (Ctrl+C) i uruchomić ponownie, skrypt zacznie od miejsca przerwania.
Najpierw pobiera gry polecane i znane marki. Nie wymaga niczego poza Pythonem 3.
"""
import base64, gzip, json, os, re, sys, threading, time, urllib.error, urllib.parse, urllib.request

TU = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(TU, 'okl')
WSRV = os.environ.get('TEST_WSRV', 'https://wsrv.nl/')
PS = os.environ.get('TEST_PS', 'https://store.playstation.com')
NIN = 'https://img-eshop.cdn.nintendo.net/i/'
TEMPO = float(os.environ.get('TEST_TEMPO', '0.32'))      # sekundy między pobraniami; wsrv.nl pozwala na 2500 na 10 minut
stop = threading.Event()
blok = threading.Lock()
kolej, ostatnio = threading.Lock(), [0.0]


def dane(p):
    html = open(os.path.join(TU, 'index.html'), encoding='utf8').read()
    m = re.search(r'"%s":"([A-Za-z0-9+/=]+)"' % p, html)
    if not m:
        sys.exit('Nie widzę danych gier w index.html. Połóż ten skrypt w folderze z biblioteką.')
    return json.loads(gzip.decompress(base64.b64decode(m.group(1))))


def wsrv(u):
    return WSRV + '?' + urllib.parse.urlencode({'url': u, 'w': 176, 'h': 176, 'output': 'webp', 'q': 78})


def adresy(g):
    o = []
    for l in g.get('u', '').split('\n'):
        l = l.lstrip('~')
        if l[:2] == '@n':
            o.append(wsrv(NIN + l[2:] + '.jpg'))
        elif l[:2] in ('@p', '@e'):
            kraj = 'US' if l[1] == 'p' else 'GB'
            d = f'/store/api/chihiro/00_09_000/container/{kraj}/en/999/{l[2:]}/image?w=%d&h=%d'
            o.append(PS + d % (180, 180))
            o.append(wsrv('https://store.playstation.com' + d % (360, 360)))
    return o


def waga(g):
    return (0 if g.get('r') else 1 if g.get('s') and g.get('b') else 2 if g.get('s') else 3 if g.get('b') else 4)


class Platforma:
    def __init__(self, p, nazwa):
        self.p, self.nazwa, self.dir = p, nazwa, os.path.join(OUT, p)
        os.makedirs(self.dir, exist_ok=True)
        self.brakf = os.path.join(OUT, p + '-brak.txt')
        self.brak = set(open(self.brakf).read().split()) if os.path.exists(self.brakf) else set()
        self.mam = {}
        for f in os.listdir(self.dir):
            i, e = os.path.splitext(f)
            if e in ('.webp', '.jpg'):
                self.mam[i] = '*' if e == '.jpg' else ''
        gry = sorted(dane(p), key=waga)
        self.ile = len(gry)
        self.zostalo = [g for g in gry if g['i'] not in self.mam and g['i'] not in self.brak]
        self.spis()

    def spis(self):
        t = os.path.join(OUT, self.p + '.js.tmp')
        with open(t, 'w') as f:
            f.write('(window.OKL=window.OKL||{})[%s]=%s;\n' % (json.dumps(self.p), json.dumps(' '.join(i + s for i, s in self.mam.items()))))
        os.replace(t, os.path.join(OUT, self.p + '.js'))

    def pobierz(self, u):
        """zwraca 'ok'/'nie ma'/'poczekaj'"""
        if u.startswith(WSRV + '?'):      # wspólny limit dla obu platform
            with kolej:
                t = ostatnio[0] + TEMPO * .85 - time.time()
                if t > 0:
                    time.sleep(t)
                ostatnio[0] = time.time()
        # Accept */*: przy „image/*” sklep PlayStation odpowiada 406 zamiast 404 dla gier, których już nie ma,
        # a skrypt brał to za prośbę o przerwę i czekał po 15 minut na każdą taką grę (poprawka Sunset).
        q = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) moja-biblioteka-gier', 'Accept': '*/*'})
        try:
            with urllib.request.urlopen(q, timeout=30) as r:
                b = r.read()
        except urllib.error.HTTPError as e:
            # 403 bywa blokadą za szybkie pobieranie, więc nie zapisuję go na stałe jako „nie ma” (poprawka Sunset)
            return ('nie ma', None) if e.code in (400, 404, 406, 410) else ('poczekaj', None)
        except Exception:
            return 'poczekaj', None
        if b[:4] == b'RIFF':
            return 'ok', (b, '.webp')
        if b[:2] == b'\xff\xd8':
            return 'ok', (b, '.jpg')
        if b[:4] == b'\x89PNG':
            return 'png', (b, '.jpg')        # duży plik, więc najpierw szukamy lżejszego
        return 'nie ma', None

    def praca(self):
        przerwa, n = 0, 0
        for g in self.zostalo:
            proba = 0
            while not stop.is_set():
                wyn, x, zapas = 'nie ma', None, None
                czekaj = False
                for u in adresy(g):
                    if stop.wait(TEMPO):
                        return
                    wyn, x = self.pobierz(u)
                    if wyn == 'ok':
                        break
                    if wyn == 'png':
                        zapas = x
                    czekaj |= wyn == 'poczekaj'
                    if wyn == 'nie ma' and u.startswith(PS):
                        break       # wsrv pobiera ten sam obrazek ze sklepu, więc też go nie znajdzie (poprawka Sunset)
                if wyn != 'ok' and zapas:
                    wyn, x = 'ok', zapas
                if wyn == 'ok':
                    f = os.path.join(self.dir, g['i'] + x[1])
                    open(f + '.tmp', 'wb').write(x[0])
                    os.replace(f + '.tmp', f)
                    self.mam[g['i']] = '*' if x[1] == '.jpg' else ''
                    przerwa = 0
                    break
                if not czekaj:
                    self.brak.add(g['i'])
                    open(self.brakf, 'a').write(g['i'] + '\n')
                    break
                proba += 1
                if proba >= 3:          # tę zostaw na następne uruchomienie
                    break
                przerwa = min(900, przerwa * 2 or 30)
                with blok:
                    print(f'\n{self.nazwa}: serwer prosi o przerwę albo nie ma internetu, czekam {przerwa} s', flush=True)
                if stop.wait(przerwa * (TEMPO / 0.32)):
                    return
            n += 1
            if n % 50 == 0:
                self.spis()
        self.spis()


def main():
    P = [Platforma('ps4', 'PS4'), Platforma('switch', 'Switch')]
    for p in P:
        print(f'{p.nazwa}: {p.ile} gier, na dysku {len(p.mam)}, do pobrania {len(p.zostalo)}')
    r = max(len(p.zostalo) for p in P)
    print(f'Całość potrwa około {max(1, round(r * (TEMPO + .15) / 60))} min. Najpierw znane gry, więc biblioteki można używać od razu.')
    T = [threading.Thread(target=p.praca, daemon=True) for p in P]
    [t.start() for t in T]
    try:
        while any(t.is_alive() for t in T):
            time.sleep(1)
            with blok:
                print('\r' + '   '.join(f'{p.nazwa} {len(p.mam)}/{p.ile}' for p in P) + '    ', end='', flush=True)
    except KeyboardInterrupt:
        print('\nPrzerywam. Uruchom ponownie, żeby dokończyć.')
        stop.set()
        [t.join(35) for t in T]
    for p in P:
        p.spis()
        print(f'\n{p.nazwa}: gotowe {len(p.mam)} z {p.ile}, bez obrazka w sklepie {len(p.brak)}', end='')
    print()


if __name__ == '__main__':
    main()
