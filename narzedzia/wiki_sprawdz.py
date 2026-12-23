#!/usr/bin/env python3
"""Sprawdzanie faktów do porównań wersji: pobiera pełny tekst artykułów z Wikipedii i wypisuje zdania ze słowami kluczowymi.
Użycie: wiki_sprawdz.py 'Tytuł artykułu=słowo1,słowo2' ..."""
import json, re, sys, urllib.parse, urllib.request

UA = {'User-Agent': 'moja-biblioteka-gier/0.3 (private game library; fact check; https://github.com/Adisman1/moja-biblioteka-gier)'}
for arg in sys.argv[1:]:
    t, _, kw = arg.partition('=')
    kws = [k for k in kw.split(',') if k]
    u = 'https://en.wikipedia.org/w/api.php?' + urllib.parse.urlencode(
        {'action': 'query', 'prop': 'extracts', 'explaintext': 1, 'titles': t, 'redirects': 1, 'format': 'json', 'formatversion': 2})
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40) as r:
        pg = json.load(r)['query']['pages'][0]
    tx = pg.get('extract', '')
    print('=====', t, '->', pg.get('title'), len(tx))
    zd = re.split(r'(?<=[.!?])\s+', tx)
    n = 0
    for z in zd:
        if any(k.lower() in z.lower() for k in kws) and len(z) < 450:
            print(' *', z.strip().replace('\n', ' '))
            n += 1
            if n >= 12:
                break
