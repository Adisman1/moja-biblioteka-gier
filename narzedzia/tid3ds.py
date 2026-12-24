#!/usr/bin/env python3
"""Mapa identyfikatorów tytułów 3DS (wszystkie regiony) → gry z biblioteki, do rozpoznawania gier zainstalowanych na karcie.
Na karcie gra leży w „Nintendo 3DS/…/title/00040000/<8 znaków>”, a biblioteka zna zwykle tylko identyfikator wersji
amerykańskiej. Wersje z różnych regionów łączę po kodzie produktu (CTR-P-AGGP i CTR-P-AGGE to ta sama gra: „AGG”),
a gry bez identyfikatora w bibliotece po nazwie.
Źródła (narzedzia/robocze/tdb, nie w repozytorium): hax0kartik/3dsdb (list_GB/US/JP/KR/TW.json, eShop),
morrisonion/TID-API (nus-titles.json: także gry tylko z kartridży; udb-titles.json: programy homebrew).
Wynik: dane/dodatki/tid3ds.json {"g": {"0008b600": "<id gry n3ds>"}, "h": {"00384900": "snes9x_3ds"}}"""
import json, os, re, sys, unicodedata
from collections import defaultdict

TU = os.path.dirname(os.path.abspath(__file__))
P = os.path.dirname(TU)
TDB = os.path.join(TU, 'robocze', 'tdb')
WYJ = os.path.join(P, 'dane', 'dodatki', 'tid3ds.json')
ROM = {'ii': '2', 'iii': '3', 'iv': '4', 'vi': '6', 'vii': '7', 'viii': '8', 'ix': '9'}


def klucz(t):
    """ta sama normalizacja co w zrodla/karta.js (klucz)"""
    t = re.sub(r'[™®©]', '', t)
    t = unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode().lower().replace('_', ' ')
    t = re.sub(r'\s*[\(\[][^)\]]*[\)\]]', ' ', t).replace('&', ' and ')
    t = re.sub(r'^(.*?), the( - |: |$)', r'the \1\2', t)
    t = re.sub(r"['’`.]", '', t)
    t = re.sub(r'[^a-z0-9]+', ' ', t).strip()
    t = re.sub(r'^the ', '', t)
    return ' '.join(ROM.get(w, w) for w in t.split())


def luzny(k):
    """drugi, luźniejszy klucz: bez „the” w środku („The Power of Illusion” = „Power of Illusion”)"""
    return ' '.join(w for w in k.split() if w != 'the')


def main():
    lib = json.load(open(os.path.join(P, 'dane', 'n3ds.json')))
    tid_gra, klucz_gra = {}, defaultdict(set)
    for g in lib:
        for line in (g.get('u') or '').split('\n'):
            m = re.match(r'@?\w*\|([0-9A-Fa-f]{16})$', line)
            if m:
                tid_gra[m[1].upper()] = g['i']
        for n in [g['t']] + list(g.get('a') or []) + list(g.get('q') or []):
            klucz_gra[klucz(n)].add(g['i'])
            klucz_gra['~' + luzny(klucz(n))].add(g['i'])
    # baza: TID → (kod 3 znaki, nazwa)
    baza = {}
    for f in ('list_GB', 'list_US', 'list_JP', 'list_KR', 'list_TW'):
        for x in json.load(open(os.path.join(TDB, f + '.json'))):
            m = re.match(r'(?:CTR|KTR)-[A-Z]-([A-Z0-9]{3})[A-Z]$', x.get('Product Code') or '')
            baza.setdefault(x['TitleID'].upper(), (m[1] if m else None, x['Name']))
    for t, v in json.load(open(os.path.join(TDB, 'nus-titles.json'))).items():
        m = re.match(r'(?:CTR|KTR)-([A-Z0-9]{3})[A-Z] - (.*?)(?: \((?:EUR|USA|JPN|KOR|TWN|CHN|ALL|UKV)\))?$', v)
        if m:
            baza.setdefault(t.upper(), (m[1], m[2]))
    po_kodzie = defaultdict(set)
    for t, (k, _) in baza.items():
        if k and t.startswith('00040000'):
            po_kodzie[k].add(t)
    # kod produktu → gra z biblioteki: przez znany identyfikator, a gdy go brak, przez jednoznaczną nazwę
    kod_gra, zrodlo = {}, defaultdict(int)
    for t, g in tid_gra.items():
        k = baza.get(t, (None,))[0]
        if k:
            kod_gra.setdefault(k, g)
    for t, (k, n) in baza.items():
        if k and k not in kod_gra:
            ids = klucz_gra.get(klucz(n)) or klucz_gra.get('~' + luzny(klucz(n)), set())
            if len(ids) == 1:
                kod_gra[k] = next(iter(ids))
                zrodlo['nazwa'] += 1
    wynik = {}
    for t, g in tid_gra.items():
        if t.startswith('00040000'):
            wynik[t[8:].lower()] = g
    for k, g in kod_gra.items():
        for t in po_kodzie.get(k, ()):
            wynik.setdefault(t[8:].lower(), g)
    prog = {t[8:].lower(): n.split('/')[-1] for t, n in json.load(open(os.path.join(TDB, 'udb-titles.json'))).items()
            if t.upper().startswith('00040000') and t[8:].lower() not in wynik}
    os.makedirs(os.path.dirname(WYJ), exist_ok=True)
    json.dump({'g': dict(sorted(wynik.items())), 'h': dict(sorted(prog.items()))}, open(WYJ, 'w'), separators=(',', ':'))
    gier = len(set(wynik.values()))
    print(f'identyfikatorów gier: {len(wynik)} (dla {gier} z {len(lib)} gier 3DS z biblioteki), '
          f'kody dopasowane po nazwie: {zrodlo["nazwa"]}, programów: {len(prog)}, plik {os.path.getsize(WYJ) // 1024} KB')


if __name__ == '__main__':
    sys.exit(main())
