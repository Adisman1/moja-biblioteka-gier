#!/usr/bin/env python3
"""Uzupełnia opisy polecanych gier (pole r lub ręczna notka n), których nie dopasowano przez Wikidane.
Szuka artykułu w angielskiej Wikipedii po tytule, przyjmuje go tylko przy zgodnym tytule i treści o grze
(nie serii, filmie ani stronie ujednoznaczniającej), potem bierze polski wstęp, jeśli jest dość długi.
Wynik: narzedzia/robocze/opisy-dodatkowe.json {p: {id: [tekst, "pl"|"en", tytuł artykułu]}};
tlumacz_llm.py dołącza je do dane/dodatki/opisy/<p>.js (tylko gry bez opisu) i tłumaczy angielskie.
Użycie: python3 -I opisy_uzupelnij.py [--pokaz]"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

TU = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, TU)
from wspolne import klucz  # noqa: E402

# ten sam User-Agent i skracanie wstępu co w opisy_buduj.py (tamten moduł przy imporcie czyta allg.json)
UA = {'User-Agent': 'moja-biblioteka-gier/0.3 (private game library; one-off intro download; https://github.com/Adisman1/moja-biblioteka-gier)'}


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

P = os.path.dirname(TU)
OPISY = os.path.join(P, 'dane', 'dodatki', 'opisy')
WYN = os.path.join(TU, 'robocze', 'opisy-dodatkowe.json')
# jak Wikipedia nazywa platformy (do rozstrzygania wersji, np. Aladdin na Mega Drive i na SNES)
NAZWY = {'nes': 'NES|Nintendo Entertainment System|Famicom', 'snes': 'Super NES|SNES|Super Nintendo|Super Famicom',
         'gb': 'Game Boy', 'gbc': 'Game Boy Color', 'gba': 'Game Boy Advance|GBA', 'n64': 'Nintendo 64',
         'ds': 'Nintendo DS|DS', 'dsi': 'DSiWare|DSi', 'n3ds': 'Nintendo 3DS|3DS', 'switch': 'Nintendo Switch|Switch',
         'gc': 'GameCube', 'wii': 'Wii', 'md': 'Sega Genesis|Mega Drive|Genesis', 'sms': 'Master System',
         'gg': 'Game Gear', 'sat': 'Saturn', 'dc': 'Dreamcast', 'mcd': 'Sega CD|Mega-CD', '32x': '32X',
         'ps1': 'PlayStation', 'ps2': 'PlayStation 2', 'ps4': 'PlayStation 4|PS4', 'psp': 'PlayStation Portable|PSP',
         'x360': 'Xbox 360', 'xbla': 'Xbox Live Arcade|Xbox 360', 'xbox': 'Xbox', 'pce': 'TurboGrafx-16|PC Engine',
         'pcecd': 'TurboGrafx-CD|PC Engine CD|CD-ROM', 'neo': 'Neo Geo', 'ngp': 'Neo Geo Pocket', 'ws': 'WonderSwan',
         'cps': 'arcade|CP System', 'mame': 'arcade', 'lynx': 'Lynx', 'jag': 'Jaguar', 'a26': 'Atari 2600',
         'amiga': 'Amiga', 'c64': 'Commodore 64', 'spec': 'ZX Spectrum', 'cpc': 'Amstrad CPC', 'msx': 'MSX'}
NIE = re.compile(r'\((series|franchise|TV series|film|\d{4} film|disambiguation|soundtrack|album|novel|comics?|character)\)', re.I)
# „X is a survival horror video game series…”, „X – seria gier…” (ale nie „game in the Zelda series”)
SERIA_EN = re.compile(r'\b(is|are) (an?|the) (?:(?!in\b|of\b|from\b|the\b|for\b)[\w-]+ ){0,4}(series|franchise)\b'
                      r'(?!\s+(spin-?off|game|entry|installment|title))', re.I)
# opis serii zostaje, gdy brak lepszego, ale tylko jeśli pierwsze zdanie mówi o grach (nie o teleturnieju czy uniwersum)
O_GRACH = {'en': re.compile(r'\bgames?\b(?! show)', re.I), 'pl': re.compile(r'\b(gier|gra|gry)\b', re.I)}
SERIA_PL = re.compile(r'^[^.]{0,80}?\b(seria|cykl|franczyza)\b', re.I)


def seria(tekst, lang):
    pierwsze = re.split(r'(?<=[.!?])\s', tekst, 1)[0]
    return bool((SERIA_EN if lang == 'en' else SERIA_PL).search(pierwsze))


def api(lang, **q):
    q.update(format='json', formatversion=2)
    u = f'https://{lang}.wikipedia.org/w/api.php?' + urllib.parse.urlencode(q)
    for k in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40) as r:
                d = json.load(r)
            if 'error' not in d:
                return d
            print('  Wikipedia:', d['error'].get('code'), 'czekam', flush=True)
            time.sleep(20 * (k + 1))
        except urllib.error.HTTPError as e:
            print('  HTTP', e.code, 'czekam', flush=True)
            time.sleep(30 * (k + 1))
        except Exception as e:
            print('  błąd', e, flush=True)
            time.sleep(10)
    raise SystemExit('BŁĄD: Wikipedia nie odpowiada (zapisane wyniki zostają)')


def wczytaj(p):
    f = os.path.join(OPISY, p + '.js')
    if not os.path.exists(f):
        return {}
    s = open(f, encoding='utf-8').read()
    return json.loads(s[s.index(',') + 1:s.rindex(')')])


def bez_naw(t):
    return re.sub(r'\s*\([^)]*\)$', '', t)


def wybierz(g, p, strony):
    """najlepsza strona z wyników wyszukiwania albo None (wolę brak opisu niż opis innej gry)"""
    klucze = {klucz(n) for n in [g['t']] + list(g.get('a') or []) if klucz(n)}
    plat = re.compile(r'\b(' + NAZWY.get(p, '@@') + r')\b', re.I)
    naj, wynik = None, -99
    for s in strony:
        t, ex = s['title'], s.get('extract') or ''
        if NIE.search(t) or (s.get('pageprops') or {}).get('disambiguation') is not None or not ex:
            continue
        pierwsze = ex[:400]
        if not re.search(r'\b(video ?games?|games?)\b(?! show)', pierwsze, re.I) or seria(ex, 'en') or re.search(r'\bgame show\b', pierwsze, re.I):
            continue
        naw = re.search(r'\(([^)]*)\)$', t)
        # dopisek w nawiasie musi mówić o grze albo platformie („(Guilty Gear)” to postać, „(band)” zespół)
        if naw and not re.search(r'\b(video game|game)\b|\b(' + '|'.join(NAZWY.values()) + r')\b', naw.group(1), re.I):
            continue
        kt = klucz(bez_naw(t))
        if kt in klucze:
            o = 10
        elif any(k.endswith(' ' + kt) and len(kt.split()) >= 2 for k in klucze):
            o = 6  # „CTR: Crash Team Racing” → „Crash Team Racing” (ale nie „Cricket 2005” → „Brian Lara … Cricket 2005”)
        else:
            continue
        if naw and plat.search(naw.group(1)):
            o += 4  # „Disney's Aladdin (Sega Genesis video game)”
        elif naw and re.search(r'video game', naw.group(1)) and not re.search(r'\d{4}', naw.group(1)) and re.search(r'\b(' + '|'.join(NAZWY.values()) + r')\b', naw.group(1)):
            o -= 6  # artykuł o wersji na inną platformę
        if plat.search(ex):
            o += 2
        if g.get('y'):
            lata = [int(y) for y in re.findall(r'\b(19[789]\d|20[0-3]\d)\b', pierwsze)]
            if lata:
                o += 2 if min(abs(y - g['y']) for y in lata) <= 1 else (-3 if min(abs(y - g['y']) for y in lata) > 4 else 0)
        if o > wynik:
            naj, wynik = s, o
    return naj if wynik >= 8 else None


def main():
    """bez opcji: polecane gry bez opisu → {p: {id: wpis}}.
    --serie: gry, których obecny opis dotyczy całej serii → '_zamien' (artykuł o tej grze), '_usun' (opis nie o grach),
    '_sprawdzone' (zostaje opis serii, bo lepszego nie ma)"""
    wyn = json.load(open(WYN)) if os.path.exists(WYN) else {}
    serie = '--serie' in sys.argv
    gry, obecne = [], {}
    for f in sorted(os.listdir(os.path.join(P, 'dane'))):
        if not f.endswith('.json') or f.startswith('_') or f == 'platforms.json':
            continue
        p = f[:-5]
        gs = json.load(open(os.path.join(P, 'dane', f)))
        if not isinstance(gs, list):
            continue
        d = wczytaj(p)
        if serie:
            juz = set(wyn.get('_zamien', {}).get(p, {})) | set(wyn.get('_usun', {}).get(p, [])) | set(wyn.get('_sprawdzone', {}).get(p, []))
            for g in gs:
                if g['i'] not in d or g['i'] in juz or not seria(d[g['i']][0], d[g['i']][1]):
                    continue
                # artykuł już o konkretnej grze („(2007 video game)”, „(Game Boy)”) zostaje – zamiana trafiała wtedy w inną część
                naw = re.search(r'\(([^)]*)\)$', d[g['i']][2])
                if naw and not re.search(r'series|seria', naw.group(1), re.I):
                    continue
                gry.append((p, g))
                obecne[(p, g['i'])] = d[g['i']]
        else:
            gry += [(p, g) for g in gs if (g.get('r') or g.get('n')) and g['i'] not in d and g['i'] not in wyn.get(p, {})]
    print('do sprawdzenia:', len(gry), flush=True)
    znal = 0
    for n, (p, g) in enumerate(gry, 1):
        q = re.sub(r'\s*[-–:]\s*(Definitive|Complete|Deluxe|HD|Remastered)\b.*$', '', g['t'], flags=re.I)
        # najpierw same tytuły, potem streszczenia tylko pasujących (w jednym zapytaniu z generatorem Wikipedia
        # zwraca streszczenia tylko dla części wyników i właściwy artykuł potrafił losowo przepaść)
        d = api('en', action='query', list='search', srsearch=f'{q} video game', srlimit=10, srnamespace=0, srprop='')
        klucze = {klucz(n) for n in [g['t']] + list(g.get('a') or []) if klucz(n)}
        kand = [x['title'] for x in (d.get('query') or {}).get('search', [])
                if (lambda kt: kt in klucze or any(k.endswith(' ' + kt) and len(kt.split()) >= 2 for k in klucze))(klucz(bez_naw(x['title'])))]
        strony = []
        if kand:
            d = api('en', action='query', titles='|'.join(kand), prop='extracts|pageprops|langlinks', exintro=1, explaintext=1,
                    exlimit=20, lllang='pl', ppprop='disambiguation', redirects=1)
            strony = (d.get('query') or {}).get('pages', [])
            if any('extract' not in x and 'missing' not in x for x in strony):
                print('  BŁĄD: Wikipedia nie dała streszczeń dla', g['t'], flush=True)
        s = wybierz(g, p, strony)
        if s:
            en = zdania(s['extract'])
            wpis = [en, 'en', s['title']]
            pl = [x['title'] for x in s.get('langlinks') or []]
            if pl:
                dp = api('pl', action='query', prop='extracts', exintro=1, explaintext=1, titles=pl[0], redirects=1)
                tx = zdania(((dp.get('query') or {}).get('pages') or [{}])[0].get('extract') or '')
                if len(tx) > 90 and re.search(r'\b(gr[aęyąo]|gier|grze)\b', tx, re.I) and not seria(tx, 'pl'):
                    wpis = [tx, 'pl', pl[0]]
            (wyn.setdefault('_zamien', {}) if serie else wyn).setdefault(p, {})[g['i']] = wpis
            znal += 1
            if '--pokaz' in sys.argv:
                print(f'  {p} {g["t"]!r} → {wpis[2]!r} [{wpis[1]}] {wpis[0][:90]}', flush=True)
        elif serie:
            tx, lang = obecne[(p, g['i'])][:2]
            o_grach = O_GRACH[lang].search(re.split(r'(?<=[.!?])\s', tx, 1)[0])
            wyn.setdefault('_sprawdzone' if o_grach else '_usun', {}).setdefault(p, []).append(g['i'])
            if '--pokaz' in sys.argv:
                print(f'  {p} {g["t"]!r} → {"zostaje opis serii" if o_grach else "USUWAM: " + tx[:70]}', flush=True)
        elif '--pokaz' in sys.argv:
            print(f'  {p} {g["t"]!r} → BRAK', flush=True)
        if n % 25 == 0:
            json.dump(wyn, open(WYN, 'w'), ensure_ascii=False)
            print(f'{n}/{len(gry)} · znalezione {znal}', flush=True)
        time.sleep(0.5)
    json.dump(wyn, open(WYN, 'w'), ensure_ascii=False)
    print('KONIEC: znalezione', znal, 'z', len(gry))


if __name__ == '__main__':
    main()
