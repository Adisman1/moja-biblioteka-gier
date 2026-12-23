#!/usr/bin/env python3
"""Jednorazowo: rozkłada jednoplikową bibliotekę (index.html z zipa) na źródła projektu.
- zrodla/szablon.html  HTML + CSS, z miejscami <!--GD--> i <!--SKRYPTY--> na dane i kod
- zrodla/app.js        kod aplikacji (do sformatowania prettierem)
- dane/<p>.json        katalog gier każdej platformy + platforms.json
- docs/img/<klucz>.webp  ikony i tła, które były wpisane w plik jako data:
Wybory zapisane w pliku (GD.st) są pomijane: strona publiczna nie może ich zawierać.
Użycie: python3 -I wyciagnij.py <index.html> <folder projektu>"""
import base64, gzip, json, os, re, sys

src, proj = sys.argv[1], sys.argv[2]
h = open(src, encoding='utf-8').read()

i = h.find('<script>window.GD=')
j = h.find('</script>', i) + len('</script>')
k = h.find('<script>', j)
m = h.find('</script>', k)
assert i > 0 and k > 0 and m > 0, 'nie rozpoznaję układu pliku'
gd = h[i + len('<script>'):j - len('</script>')]
app = h[k + len('<script>'):m]
szablon = h[:i] + '<!--GD-->\n' + h[j:k] + '<!--SKRYPTY-->' + h[m + len('</script>'):]
os.makedirs(f'{proj}/zrodla', exist_ok=True)
open(f'{proj}/zrodla/szablon.html', 'w', encoding='utf-8').write(szablon)
open(f'{proj}/zrodla/app.js', 'w', encoding='utf-8').write(app)

ok = re.search(r'\bok:(\d)', gd).group(1)
ic = dict(re.findall(r'"([a-z0-9]+/[a-z0-9]+)":"data:image/webp;base64,([A-Za-z0-9+/=]+)"', gd))
d = dict(re.findall(r'"([a-z0-9]{1,12})":"([A-Za-z0-9+/=]{200,})"', gd[gd.find(',d:{'):]))
for key, b in ic.items():
    p = f'{proj}/docs/img/{key}.webp'
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'wb').write(base64.b64decode(b))
os.makedirs(f'{proj}/dane', exist_ok=True)
n = 0
for key, b in d.items():
    o = json.loads(gzip.decompress(base64.b64decode(b)))
    json.dump(o, open(f'{proj}/dane/{key}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    n += len(o) if isinstance(o, list) else 0
json.dump({'ok': int(ok), 'ic': sorted(ic)}, open(f'{proj}/dane/_gd.json', 'w'), indent=1)
print(f'ikon {len(ic)}, plików danych {len(d)}, gier {n}, app.js {len(app)} znaków, szablon {len(szablon)} znaków')
