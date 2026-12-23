#!/usr/bin/env python3
"""Buduje spis „ta sama gra na innych platformach” dla biblioteki.
Wejście: allg.json (gry z biblioteki), wd_dopasowania.json (gra -> Wikidane), werdykty.json (porównania wersji).
Wyjście: wersje.json  {"g": [[tytuł, [[p, id, rok, studio, rankingi, qid, (inny tytuł)], ...], werdykt|null], ...]}"""
import collections, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wspolne import GENERIC, klucz  # noqa: E402
import re  # noqa: E402

KOPIA = re.compile(r'^(arcade archives|aca neo ?geo|sega ages|johnny turbo|capcom arcade|namco museum|classic nes series|nes classics|famicom mini)', re.I)


def studio(g):
    """Tylko twórca (d), bez wydawcy: wydawca wznowienia (np. HAMSTER) nie mówi nic o samej grze."""
    d = (g.get('d') or '').split('/')[0].strip()
    if d.lower() in ('bootleg', 'unknown', 'unlicensed', '<unknown>'):
        return ''
    d = re.sub(r'\b(Ltd|Inc|Co|Corporation|Corp|Software|Entertainment|Games|Studios?|Interactive|Productions?|Development)\b\.?', '', d, flags=re.I)
    return re.sub(r'\s+', ' ', d).strip(' ,.')[:24]

TU = os.path.dirname(os.path.abspath(__file__))
ROB = os.path.join(TU, 'robocze')            # dane robocze (nie w repozytorium)
WYJ = os.path.join(os.path.dirname(TU), 'dane', 'dodatki', 'wersje.js')
allg = json.load(open(os.path.join(ROB, 'allg.json')))
_wdq = os.path.join(ROB, 'wd_dopasowania.json')
WDQ = json.load(open(_wdq)) if os.path.exists(_wdq) else {}
WER = json.load(open(os.path.join(TU, 'werdykty.json')))
byt = collections.defaultdict(list)  # (p, tytuł) -> [g]
for p, gs in allg.items():
    for g in gs:
        byt[(p, g['t'])].append(g)


def znajdz(p, t):
    r = byt.get((p, t))
    if not r:
        print('  UWAGA: brak gry', p, t)
        return None
    return r[0]


grupy = collections.defaultdict(list)
gdzie = {}  # (p, id) -> klucz grupy
for p, gs in allg.items():
    for g in gs:
        k = klucz(g['t'])
        if len(k) < 2:
            continue
        grupy[k].append((p, g))
        gdzie[(p, g['i'])] = k


def przenies(p, g, do):
    stary = gdzie.get((p, g['i']))
    if stary == do:
        return
    if stary:
        grupy[stary] = [(q, h) for q, h in grupy[stary] if not (q == p and h['i'] == g['i'])]
    grupy[do].append((p, g))
    gdzie[(p, g['i'])] = do


reczne = set()  # grupy połączone ręcznie: nie dzielę ich według Wikidanych
# m: pojedyncze gry przenoszone do innej grupy (np. FF II z SNES to w rzeczywistości FF IV)
for mv in WER.get('m', []):
    g, cel = znajdz(*mv['z']), znajdz(*mv['do'])
    if g and cel:
        przenies(mv['z'][0], g, gdzie[(mv['do'][0], cel['i'])])
# l: łączenie całych grup o różnych tytułach (remaki, wydania pod inną nazwą)
for lk in WER.get('l', []):
    ks = []
    for p, t in lk['g']:
        g = znajdz(p, t)
        if g:
            ks.append(gdzie[(p, g['i'])])
    for k in ks[1:]:
        if k != ks[0]:
            for p, g in list(grupy[k]):
                przenies(p, g, ks[0])
    if ks:
        reczne.add(ks[0])

werd = {}
for w in WER['w']:
    k = klucz(w['k'])
    g0 = None
    if k not in grupy or not grupy[k]:
        print('  UWAGA: werdykt bez grupy:', w['k'])
        continue
    pl = {p for p, _ in grupy[k]}
    zle = [p for p in w['p'] if p.split(':')[0] not in pl]
    if zle:
        print('  UWAGA: werdykt', w['k'], 'wymienia platformy spoza grupy:', zle, 'są:', sorted(pl))
    werd[k] = {'t': w['t'], 'p': {p: v for p, v in w['p'].items() if p.split(':')[0] in pl}}
    if w.get('zr'):  # przeróbka czego: {"gba": "snes"} – podpowiedź „Biorę wersję na…” wskazuje tylko oryginał
        werd[k]['zr'] = w['zr']
    brak = sorted({p for p in pl if p not in werd[k]['p']} - {p for p, g in grupy[k] if KOPIA.match(g['t'])})
    if brak:
        print('  uwaga: werdykt', w['k'], 'nie ocenia platform:', brak)


def podziel(k, ms):
    """Ten sam tytuł, ale Wikidane mają dla wersji różne gry (np. 007: Everything or Nothing na konsole i na GBA):
    dzielę grupę według gry z Wikidanych; wersje bez dopasowania trafiają do grupy z najbliższym rokiem."""
    if k in werd or k in reczne:
        return [ms]
    kub = collections.defaultdict(list)
    bez = []
    for p, g in ms:
        q = WDQ.get(f'{p}:{g["i"]}', '')
        (kub[q] if q else bez).append((p, g))
    if len(kub) < 2:
        return [ms]
    for p, g in bez:
        y = g.get('y') or 0
        best = max(kub, key=lambda q: (-min((abs((h.get('y') or 0) - y) for _, h in kub[q] if h.get('y')), default=99)
                                      if y else 0, len(kub[q])))
        kub[best].append((p, g))
    return list(kub.values())


podzielone = 0
for k in list(grupy):
    cz = podziel(k, grupy[k])
    if len(cz) > 1:
        podzielone += 1
        grupy[k] = cz[0]
        for n, c in enumerate(cz[1:], 1):
            grupy[f'{k}#{n}'] = c

wyj, pom = [], 0
for k, ms in grupy.items():
    if len({p for p, _ in ms}) < 2:
        continue
    st = {studio(g).lower() for _, g in ms if studio(g)}
    kk = k.split('#')[0]
    if (kk in GENERIC or all(w in GENERIC for w in kk.split())) and k not in werd and (len(st) != 1):
        pom += 1
        continue
    # pirackie kopie z automatów pomijam, jeśli ta platforma ma w grupie też zwykłą wersję
    zwykle = {p for p, g in ms if (g.get('d') or '').lower() != 'bootleg'}
    ms = [(p, g) for p, g in ms if (g.get('d') or '').lower() != 'bootleg' or p not in zwykle]
    if len({p for p, _ in ms}) < 2:
        continue
    ms.sort(key=lambda x: (x[1].get('y') or 9999, x[0]))
    t0 = ms[0][1]['t']
    row = []
    for p, g in ms:
        r = g.get('r') if g.get('r') and g['r'] != 'C' else ''
        fl = 'k' if KOPIA.match(g['t']) or (g.get('p') or '').upper() == 'HAMSTER' else ''
        if (g.get('d') or '').lower() == 'bootleg':
            fl += 'b'
        if g['t'] != t0 and re.search(r'\b(dx|deluxe|hd|remaster(ed)?|definitive edition|complete edition|anniversary edition|director.?s cut)\b', g['t'], re.I):
            fl += 'o'  # odświeżone wydanie (remaster, DX…)
        row.append([p, g['i'], g.get('y') or 0, studio(g), r, WDQ.get(f'{p}:{g["i"]}', ''), g['t'] if g['t'] != t0 else '', fl])
    wyj.append([t0, row, werd.get(k)])

wyj.sort(key=lambda x: klucz(x[0]))
s = json.dumps({'g': wyj}, ensure_ascii=False, separators=(',', ':'))
json.dump({'g': wyj}, open(os.path.join(ROB, 'wersje.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
open(WYJ + '.tmp', 'w', encoding='utf-8').write('BX.w(' + s + ');\n')
os.replace(WYJ + '.tmp', WYJ)
print('grup', len(wyj), 'z werdyktem', sum(1 for x in wyj if x[2]), 'członków', sum(len(r) for _, r, _ in wyj),
      'pominięte ogólne', pom, 'podzielone według Wikidanych', podzielone, 'rozmiar', len(s))
