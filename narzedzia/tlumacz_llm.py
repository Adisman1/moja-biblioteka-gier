#!/usr/bin/env python3
"""Tłumaczy angielskie wstępy z Wikipedii (dane/dodatki/opisy/<p>.js) na polski modelem TranslateGemma
przez lokalny llama-server (karta graficzna, nic nie wychodzi z komputera).
- Pamięć podręczna: narzedzia/robocze/tlumaczenia-llm.json (skrót tekstu -> tłumaczenie albo "" po odrzuceniu),
  więc można przerwać i uruchomić ponownie; ten sam tekst na kilku platformach tłumaczy się raz.
- Kontrola jakości: liczby i nazwy własne muszą zostać, długość w rozsądnych granicach, bez zapętleń i angielskich
  resztek. Odrzucone tłumaczenie = brak polskiej wersji (strona pokaże oryginał), a nie zła wersja.
- Na końcu każdej platformy zapisuje nowe tłumaczenia jako 4. element wpisu w opisy/<p>.js.
Użycie: python3 -I tlumacz_llm.py [adres serwera] [platformy po przecinku]"""
import concurrent.futures as cf, hashlib, json, os, re, sys, threading, time, urllib.request

TU = os.path.dirname(os.path.abspath(__file__))
OPISY = os.path.join(os.path.dirname(TU), 'dane', 'dodatki', 'opisy')
CACHE = os.path.join(TU, 'robocze', 'tlumaczenia-llm.json')
SERWER = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8781'
NAJPIERW = ['gba', 'gb', 'gbc', 'snes', 'nes', 'ps4', 'switch', 'n3ds', 'ds', 'md', 'sms', 'gg', 'n64', 'ps1', 'psp', 'x360', 'xbla']
SZABLON = open(os.path.join(TU, 'tlumacz_llm_prompt.txt'), encoding='utf-8').read()

cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
lock = threading.Lock()
h = lambda t: hashlib.sha1(t.encode()).hexdigest()


def zapisz_cache():
    with lock:
        s = json.dumps(cache, ensure_ascii=False)
    open(CACHE + '.tmp', 'w', encoding='utf-8').write(s)
    os.replace(CACHE + '.tmp', CACHE)


def zapytaj(tekst, temp):
    body = {'prompt': SZABLON.replace('{TEKST}', tekst), 'n_predict': int(len(tekst) * 0.9) + 120,
            'temperature': temp, 'top_k': 40, 'top_p': 0.95, 'repeat_penalty': 1.05, 'cache_prompt': False,
            'stop': ['<end_of_turn>', '<start_of_turn>']}
    r = urllib.request.Request(SERWER + '/completion', data=json.dumps(body).encode(), headers={'Content-Type': 'application/json'})
    for k in range(5):
        try:
            with urllib.request.urlopen(r, timeout=300) as o:
                return json.loads(o.read())['content'].strip()
        except Exception as e:
            print('  serwer:', e, flush=True)
            time.sleep(10 * (k + 1))
    raise SystemExit('BŁĄD: serwer tłumaczący nie odpowiada')


EN = re.compile(r'\b(the|and|of|with|which|was|were|is|for|by|developed|published|released)\b', re.I)
PL = re.compile(r'\b(to|jest|gra|grze|gry|dla|przez|oraz|została|został|była|był|w|na|z|i|się|która|który|wydana)\b')
# słowa z wielkiej litery, które po polsku normalnie się tłumaczy (miesiące, kraje, narodowości)
TLUMACZONE = set('''january february march april may june july august september october november december monday tuesday
wednesday thursday friday saturday sunday japan japanese europe european america american north south east west
united states kingdom britain british english england france french germany german italy italian spain spanish
canada canadian australia australian russia russian china chinese korea korean hungarian hungary poland polish
sweden swedish finland finnish dutch netherlands brazil mexico india international world earth christmas
however although after before during while when following later also this these those there their they players
player its series game games version versions edition'''.split())


def cudzyslowy(t):
    """„polskie” cudzysłowy zamiast "angielskich" (tylko gdy są do pary)"""
    return re.sub(r'"([^"\n]{1,120})"', '„\\1”', t) if t.count('"') % 2 == 0 else t


def wada(src, out):
    """None, gdy tłumaczenie wygląda dobrze; inaczej krótki powód odrzucenia"""
    if not out or '<' in out or 'http' in out:
        return 'pusty/znaczniki'
    if re.match(r'(oto|tłumaczenie|translation|here is)\b', out, re.I):
        return 'komentarz zamiast tłumaczenia'
    r = len(out) / max(1, len(src))
    if r < 0.6 or r > 1.7:
        return f'długość {r:.2f}'
    for y in set(re.findall(r'\b\d{4}\b', src)):
        if y not in out:
            return f'brak liczby {y}'
    # słowa skopiowane z oryginału (ciągi min. 3 słów, które są też w źródle) to zwykle zachowane angielskie tytuły
    # („Zone of the Enders: The Fist of Mars”) – nie liczą się jako angielskie resztki; gdy jest ich ponad połowa,
    # tekst po prostu nie został przetłumaczony
    ws = re.findall(r'\w+', src.lower())
    tri_src = {tuple(ws[i:i + 3]) for i in range(len(ws) - 2)}
    w = re.findall(r'\w+', out.lower())
    kop = [False] * len(w)
    for i in range(len(w) - 2):
        if tuple(w[i:i + 3]) in tri_src:
            kop[i] = kop[i + 1] = kop[i + 2] = True
    reszta = ' '.join(x for x, k in zip(w, kop) if not k)
    if w and sum(kop) / len(w) > 0.5 and len(PL.findall(reszta)) < 3:
        return 'nieprzetłumaczone'
    if len(EN.findall(reszta)) > 2:
        return 'angielskie resztki'
    # zapętlenie modelu: ten sam ciąg 6 słów co najmniej 3 razy
    sz = [' '.join(w[i:i + 6]) for i in range(len(w) - 5)]
    if sz and max(sz.count(t) for t in set(sz)) > 2:
        return 'powtórzenia'
    # nazwy własne (słowa z wielkiej litery poza początkiem zdania) – sprawdzam po początku słowa, bo polski je odmienia.
    # Pomijam tytuł z początku (bywa oficjalnie przetłumaczony: „Harry Potter i Kamień Filozoficzny”), nawiasy
    # (np. japoński tytuł „known in Japan as …”, który model czasem opuszcza) i japońskie słowa z macronami
    m = re.match(r'(.+?)(?:\s\(|,\s|\s(?:is|was|are|were)\s)', src)
    tyt = set(re.findall(r'\w+', m.group(1).lower())) if m else set()
    bez_naw = re.sub(r'\([^()]*\)', ' ', re.sub(r'\([^()]*\)', ' ', src))
    nazwy = {n for n in re.findall(r'(?<![.!?]\s)(?<!^)\b([A-Z][\w&\'-]{2,})', bez_naw)
             if n.lower() not in TLUMACZONE and n.lower() not in tyt and not re.search('[āēīōū]', n)}
    if nazwy:
        low = out.lower()
        brak = [n for n in nazwy if n[:4].lower() not in low]
        if len(brak) > max(2, len(nazwy) // 3):
            return 'zgubione nazwy: ' + ', '.join(sorted(brak)[:4])
    return None


stat = {'ok': 0, 'odrz': 0}
# w pamięci podręcznej: tłumaczenie; '!powód' = odrzucone obecną kontrolą; '' = odrzucone pierwszą (zbyt ostrą)
# kontrolą z 24.12, więc do ponownej próby
gotowe = lambda k: cache.get(k) not in (None, '')
dobre = lambda t: bool(t) and not t.startswith('!')


def tlumacz(tekst):
    k = h(tekst)
    if gotowe(k):
        return
    out, powod = '', ''
    for temp in (0.0, 0.4):
        out = cudzyslowy(re.sub(r'\s+', ' ', zapytaj(tekst, temp)).strip())
        powod = wada(tekst, out)
        if not powod:
            break
    with lock:
        cache[k] = '!' + powod if powod else out
        stat['odrz' if powod else 'ok'] += 1
    if powod:
        print(f'  odrzucone ({powod}): {tekst[:70]}…', flush=True)


def wczytaj(p):
    s = open(os.path.join(OPISY, p + '.js'), encoding='utf-8').read()
    return json.loads(s[s.index(',') + 1:s.rindex(')')])


def zapisz(p, d):
    f = os.path.join(OPISY, p + '.js')
    open(f + '.tmp', 'w', encoding='utf-8').write(f'BX.op({json.dumps(p)},' + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ');\n')
    os.replace(f + '.tmp', f)


def dolacz_dodatkowe():
    """opisy znalezione przez opisy_uzupelnij.py (wyszukiwanie w Wikipedii) dla gier, które nie mają jeszcze opisu"""
    f = os.path.join(TU, 'robocze', 'opisy-dodatkowe.json')
    if not os.path.exists(f):
        return
    dod = json.load(open(f, encoding='utf-8'))
    zamien, usun = dod.pop('_zamien', {}), dod.pop('_usun', {})
    dod.pop('_sprawdzone', None)
    # opisy uznane ręcznie za złe (opisy-poprawki.json) nie wracają
    zle = json.load(open(os.path.join(TU, 'opisy-poprawki.json'), encoding='utf-8')).get('usun', {})
    for p, ids in zle.items():
        for i in ids:
            dod.get(p, {}).pop(i, None)
            zamien.get(p, {}).pop(i, None)
    for p in set(dod) | set(zamien) | set(usun):
        d = wczytaj(p) if os.path.exists(os.path.join(OPISY, p + '.js')) else {}
        nowe = {i: w for i, w in dod.get(p, {}).items() if i not in d}
        # opis całej serii zastępuję artykułem o tej konkretnej grze; opis niedotyczący gier usuwam
        zm = {i: w for i, w in zamien.get(p, {}).items() if i in d and d[i][1:3] != w[1:3]}
        us = [i for i in usun.get(p, []) if i in d]
        if nowe or zm or us:
            d.update(nowe)
            d.update(zm)
            for i in us:
                del d[i]
            zapisz(p, d)
            print(f'opisy z wyszukiwania: {p} +{len(nowe)} zamienione {len(zm)} usunięte {len(us)}', flush=True)


def main():
    dolacz_dodatkowe()
    wszystkie = sorted(f[:-3] for f in os.listdir(OPISY) if f.endswith('.js'))
    plat = sys.argv[2].split(',') if len(sys.argv) > 2 else [p for p in NAJPIERW if p in wszystkie] + [p for p in wszystkie if p not in NAJPIERW]
    t0, n0 = time.time(), len(cache)
    with cf.ThreadPoolExecutor(4) as ex:
        for p in plat:
            d = wczytaj(p)
            teksty = list(dict.fromkeys(v[0] for v in d.values() if v[1] == 'en' and not gotowe(h(v[0]))))
            for n, _ in enumerate(ex.map(tlumacz, teksty), 1):
                if n % 40 == 0:
                    zapisz_cache()
                    dt = time.time() - t0
                    print(f'{p} {n}/{len(teksty)} · razem nowych {len(cache) - n0} · {(len(cache) - n0) / dt * 3600:.0f}/h · '
                          f'odrzucone {stat["odrz"]}', flush=True)
            zapisz_cache()
            for i, v in d.items():
                if v[1] == 'en':
                    t = cache.get(h(v[0]), '')
                    d[i] = [v[0], v[1], v[2], t, 1] if dobre(t) else v[:3]  # 1 = nowe tłumaczenie (TranslateGemma)
            zapisz(p, d)
            print(f'== {p}: gotowe ({sum(1 for v in d.values() if len(v) > 3 and v[1] == "en")} z polskim tłumaczeniem)', flush=True)
    print('KONIEC', stat, flush=True)


if __name__ == '__main__':
    main()
