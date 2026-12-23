"""Tłumaczy angielskie wstępy z Wikipedii (bib/opisy/*.json, typ "en") na polski modelem allegro/BiDi-eng-pol (CTranslate2, lokalnie).
Wynik: bib/opisy_pl/<p>.json  {id: [tekst_pl, "pl"|"mt", tytuł artykułu]}. Tłumaczenia trzyma w pamięci podręcznej (bib/tlumaczenia.json)."""
import glob, json, os, re, sys, time
import ctranslate2, sentencepiece as spm

TU = os.path.dirname(os.path.abspath(__file__))
BIB = os.path.join(TU, '..', 'bib')
M = os.path.join(TU, 'ct2-eng-pol')
tr = ctranslate2.Translator(M, device='cpu', inter_threads=2, intra_threads=6, compute_type='int8')
sp_s = spm.SentencePieceProcessor(model_file=os.path.join(M, 'source.spm'))
sp_t = spm.SentencePieceProcessor(model_file=os.path.join(M, 'target.spm'))
CACHE = os.path.join(BIB, 'tlumaczenia.json')
cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}


def zdania(t):
    return [z for z in re.split(r'(?<=[.!?])\s+(?=[A-Z"(])', t.strip()) if z]


def popraw(s):
    s = s.replace(' ,', ',').replace(' .', '.').replace('..', '.')
    s = re.sub(r'\s+', ' ', s).strip()
    return s


todo = set()
pliki = sorted(glob.glob(os.path.join(BIB, 'opisy', '*.json')))
dane = {}
for f in pliki:
    d = json.load(open(f))
    dane[f] = d
    for i, (lang, tx, tyt) in d.items():
        if lang == 'en':
            for z in zdania(tx):
                if z not in cache:
                    todo.add(z)
todo = sorted(todo, key=len)
print('zdań do przetłumaczenia:', len(todo), flush=True)
t0 = time.time()
for a in range(0, len(todo), 256):
    part = todo[a:a + 256]
    toks = [['>>pol<<'] + sp_s.encode(z, out_type=str)[:250] for z in part]
    r = tr.translate_batch(toks, beam_size=1, max_batch_size=64, max_decoding_length=256, repetition_penalty=1.1)
    for z, x in zip(part, r):
        cache[z] = popraw(sp_t.decode(x.hypotheses[0]))
    if (a // 256) % 8 == 0:
        json.dump(cache, open(CACHE, 'w'), ensure_ascii=False)
        print(f'  {a + len(part)}/{len(todo)}  {time.time() - t0:.0f}s', flush=True)
json.dump(cache, open(CACHE, 'w'), ensure_ascii=False)

os.makedirs(os.path.join(BIB, 'opisy_pl'), exist_ok=True)
for f, d in dane.items():
    o = {}
    for i, (lang, tx, tyt) in d.items():
        if lang == 'en':
            # oryginał zostaje główny; tłumaczenie maszynowe jako czwarty element (przełącznik „po polsku”)
            o[i] = [tx, 'en', tyt, ' '.join(cache.get(z, '') for z in zdania(tx)).strip()]
        else:
            o[i] = [tx, 'pl', tyt]
    json.dump(o, open(os.path.join(BIB, 'opisy_pl', os.path.basename(f)), 'w'), ensure_ascii=False, separators=(',', ':'))
    print(os.path.basename(f), len(o), flush=True)
print('gotowe', f'{time.time() - t0:.0f}s')
