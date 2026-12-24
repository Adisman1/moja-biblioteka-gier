#!/bin/sh
# Pobiera brakujące okładki PS4/Switch: najpierw ze sklepów (pobierz-okladki.py), potem z Wikipedii dla gier,
# których sklep już nie ma (okladki_wikipedia.py). Okładki trafiają do docs/okl projektu; potem przebuduj i wyślij.
# Można przerwać i uruchomić ponownie: zaczyna od miejsca przerwania.
# Uruchamiane jako usługa: systemd-run --user --unit=biblioteka-okladki /bin/sh narzedzia/pobierz-okladki-calosc.sh
P=/home/adis/Projekty/moja-biblioteka-gier
ST=/home/adis/.local/share/moja-biblioteka-gier
LOG=$ST/okladki-log.txt
cd "$P" || exit 1
PYTHONUNBUFFERED=1 /usr/bin/python3 -I narzedzia/pobierz-okladki.py > "$LOG" 2>&1 &&
  PYTHONUNBUFFERED=1 /usr/bin/python3 -I narzedzia/okladki_wikipedia.py >> "$LOG" 2>&1
s=$?
n=$(ls "$P/docs/okl/ps4" | wc -l)
if [ $s = 0 ]; then
  notify-send "Moja biblioteka gier" "Okładki PS4 na dysku: $n. Reszty gier nie ma ani w sklepie, ani w Wikipedii."
else
  notify-send -u critical "Moja biblioteka gier" "Pobieranie okładek przerwane (kod $s), na dysku $n okładek PS4. Szczegóły: $LOG"
fi
exit $s
