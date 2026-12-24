#!/usr/bin/env python3
"""Kończy podłączanie Dysku Google po wdrożeniu skryptu synchronizacji.
1. Z adresu wdrożenia (…/macros/s/<id>/exec) i klucza z pliku lokalnego składa kod synchronizacji.
2. Sprawdza, czy skrypt odpowiada, i wysyła na Dysk wybory z pliku kopii (opcjonalnie).
3. Zapisuje prywatną stronę z linkiem i kodem QR do połączenia telefonu i innych przeglądarek.
Klucz nie trafia do repozytorium ani na ekran: tylko do plików w ~/.local/share/moja-biblioteka-gier/synchronizacja.
Użycie: python3 -I polacz.py <adres wdrożenia> [plik kopii wyborów]"""
import html, json, os, re, subprocess, sys, urllib.parse, urllib.request

S = os.path.expanduser('~/.local/share/moja-biblioteka-gier/synchronizacja')
STRONA = 'https://adisman1.github.io/moja-biblioteka-gier/'

adr = sys.argv[1].strip().split('?')[0]
if not re.fullmatch(r'https://script\.google\.com/macros/s/[\w-]{20,}/exec', adr):
    sys.exit('BŁĄD: to nie jest adres wdrożenia aplikacji internetowej (powinien kończyć się na /exec)')
klucz = open(os.path.join(S, 'klucz')).read().strip()
kod = f'{adr}?k={klucz}'


def wyslij(dane):
    r = urllib.request.Request(kod, data=json.dumps(dane).encode(), headers={'Content-Type': 'text/plain;charset=utf-8'})
    with urllib.request.urlopen(r, timeout=60) as o:
        return json.loads(o.read())


try:
    with urllib.request.urlopen(kod + '&co=w', timeout=60) as o:
        odp = json.loads(o.read())
except Exception as e:
    sys.exit(f'BŁĄD: skrypt nie odpowiada ({e}). Sprawdź, czy wdrożenie ma dostęp „Każdy”.')
if not odp.get('ok'):
    sys.exit(f'BŁĄD: skrypt odpowiada „{odp.get("blad")}”. Czy wklejony kod to plik kod-do-wklejenia.gs (z kluczem)?')
print('Skrypt odpowiada.')

if len(sys.argv) > 2:
    d = json.load(open(sys.argv[2]))
    w = wyslij({'s': d.get('s', {}), 'x': d.get('x', {})})
    if not w.get('ok'):
        sys.exit(f'BŁĄD przy wysyłaniu wyborów: {w.get("blad")}')
    ile = {K: sum(1 for v in m.values() if v[:1] in 'ym') for K, m in w['s'].items()}
    print('Na Dysku są wybory (Biorę/Może):', {K: n for K, n in ile.items() if n})

link = STRONA + '#sync=' + urllib.parse.quote(kod, safe='')
open(os.path.join(S, 'kod'), 'w').write(kod + '\n')
png = os.path.join(S, 'polacz-qr.png')
subprocess.run(['qrencode', '-s', '8', '-m', '2', '-o', png, link], check=True)
h = os.path.join(S, 'polacz.html')
open(h, 'w').write(f'''<!doctype html><meta charset=utf-8><title>Połącz bibliotekę z Dyskiem</title>
<style>body{{font:17px system-ui;max-width:640px;margin:40px auto;padding:0 16px}}a{{word-break:break-all}}</style>
<h1>Połącz bibliotekę z Dyskiem Google</h1>
<p><b>Na tym komputerze:</b> <a href="{html.escape(link)}">kliknij ten link</a> i potwierdź „OK”.
Jeśli używasz też adresu localhost, <a href="{html.escape('http://localhost:8765/#sync=' + urllib.parse.quote(kod, safe=''))}">kliknij jeszcze ten</a>.</p>
<p><b>Na telefonie:</b> zeskanuj kod aparatem, otwórz link i potwierdź „OK”.</p>
<img src="polacz-qr.png" alt="Kod QR z linkiem" width="330">
<p>Link działa jak hasło do Twoich wyborów: nie wysyłaj go nikomu.</p>''')
for f in ('kod', 'polacz-qr.png', 'polacz.html'):
    os.chmod(os.path.join(S, f), 0o600)
print('Gotowe:', h)
