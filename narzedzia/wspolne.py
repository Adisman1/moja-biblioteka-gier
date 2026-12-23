"""Wspólna normalizacja tytułów dla skryptów biblioteki."""
import re, unicodedata

ROM = {'ii': '2', 'iii': '3', 'iv': '4', 'vi': '6', 'vii': '7', 'viii': '8', 'ix': '9'}
PREF = r'^(arcade archives|aca neogeo|aca neo geo|sega ages|johnny turbos arcade|capcom arcade|namco museum)\s+'
GENERIC = set('''baseball football soccer tennis golf chess bowling boxing basketball hockey ice hockey pinball mahjong solitaire
backgammon checkers poker blackjack volleyball wrestling racing pool billiards darts fishing skiing surfing karate combat
casino bingo reversi othello shogi go hangman sudoku crossword word search puzzle puzzles football manager cricket rugby
snooker table tennis ping pong slot machine slots cards card games board games jigsaw racer drag racing motocross
skateboarding snowboarding air hockey bomber breakout tank tanks submarine helicopter jet fighter'''.split('\n'))
GENERIC = {w.strip() for l in GENERIC for w in [l]} | set(' '.join(GENERIC).split())


def klucz(t):
    t = unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode().lower()
    t = t.replace('&', ' and ').replace('.', '')
    t = re.sub(r"['’`]", '', t)
    t = re.sub(r'\s*[\(\[][^)\]]*[\)\]]', ' ', t)
    t = re.sub(r'[^a-z0-9]+', ' ', t).strip()
    t = re.sub(r', the$| the$', '', t)
    t = re.sub(r'^(the|disneys|disney) ', '', t)
    t = re.sub(PREF, '', t)
    t = ' '.join(ROM.get(w, w) for w in t.split())
    # odświeżone wydania tej samej gry (DX, Deluxe, HD, Remastered…) trafiają do grupy oryginału
    while True:
        u = re.sub(r' (dx|deluxe|hd|remastered|remaster|hd remaster|hd remix|definitive edition|complete edition|'
                   r'special edition|directors cut|anniversary edition)$', '', t)
        if u == t or len(u) < 3:
            break
        t = u
    return t


def studio(g):
    d = (g.get('d') or g.get('p') or '').split('/')[0].strip()
    d = re.sub(r'\b(Ltd|Inc|Co|Corporation|Corp|Software|Entertainment|Games|Studios?|Interactive|Productions?|Development)\b\.?', '', d, flags=re.I)
    return re.sub(r'\s+', ' ', d).strip(' ,.')[:24]


