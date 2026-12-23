# Moja biblioteka gier

Prywatny katalog gier do przeglądania i wybierania (Biorę / Może / Odpada) na 3DS, Switchu, PS4, Xboksie 360 i platformach retro.
Strona: https://adisman1.github.io/moja-biblioteka-gier/

Wybory nie są zapisane w tym repozytorium. Zostają w przeglądarce, a po połączeniu z Dyskiem Google synchronizują się
przez skrypt Google Apps Script na koncie właścicielki (`narzedzia/synchronizacja.gs`, klucz wpisuje się tylko lokalnie).

## Układ
- `zrodla/` – szablon strony (HTML+CSS), kod aplikacji `app.js`, dodatki `dodatki.js` (opisy z Wikipedii, inne wersje gier), wtyczka do sklepów
- `dane/` – katalog gier każdej platformy oraz dane dodatków
- `docs/` – gotowa strona (publikuje ją GitHub Pages); okładki w `docs/ok` i `docs/okl`
- `narzedzia/` – skrypty: `buduj.py` (źródła → `docs/`), pobieranie opisów, okładek i porównań wersji

## Budowanie
```
python3 -I narzedzia/buduj.py
```

Opisy gier to fragmenty artykułów Wikipedii na licencji [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.pl).
Okładki i zrzuty ekranu należą do wydawców gier.
