#!/bin/sh
# Drugie podejście do opisów odrzuconych przez pierwszą (zbyt ostrą) kontrolę jakości.
# Czeka, aż skończy się usługa biblioteka-tlumaczenie, potem tłumaczy jeszcze raz tylko te teksty,
# buduje stronę i wysyła na GitHuba całe docs/ (razem z index.html, w którym są skróty wersji opisów).
# Uruchamianie: systemd-run --user --unit=biblioteka-tlumaczenie-2 -p MemoryMax=4G /bin/sh ~/Projekty/moja-biblioteka-gier/narzedzia/tlumacz-dokoncz.sh
while systemctl --user is-active -q biblioteka-tlumaczenie; do sleep 60; done
L=$HOME/.local/share/moja-biblioteka-gier/llm
B=$L/llama.cpp/llama-b13678
P=$HOME/Projekty/moja-biblioteka-gier
LOG=$L/tlumaczenie-log.txt
echo "=== drugie podejście $(date '+%F %T')" >> "$LOG"
cd "$B" || exit 1
LD_LIBRARY_PATH="$B" ./llama-server -m "$L/modele/translategemma-4b-it-Q8_0.gguf" --host 127.0.0.1 --port 8781 \
  -ngl 99 -c 8192 -np 4 --no-ui --cache-ram 0 > "$L/serwer.log" 2>&1 &
S=$!
trap 'kill $S 2>/dev/null' EXIT INT TERM
for k in $(seq 1 90); do curl -s http://127.0.0.1:8781/health | grep -q ok && break; sleep 2; done
PYTHONUNBUFFERED=1 /usr/bin/python3 -I "$P/narzedzia/tlumacz_llm.py" http://127.0.0.1:8781 >> "$LOG" 2>&1
s=$?
kill $S 2>/dev/null
if [ $s = 0 ]; then
  cd "$P" && /usr/bin/python3 -I narzedzia/buduj.py >> "$LOG" 2>&1 &&
    git add -A dane/dodatki docs && { git diff --cached --quiet || git commit -qm "Opisy gier: drugie podejście do tłumaczeń odrzuconych przez kontrolę" >> "$LOG" 2>&1; }
  git push -q >> "$LOG" 2>&1 && notify-send "Moja biblioteka gier" "Tłumaczenie opisów gier skończone i wgrane na stronę." ||
    notify-send -u critical "Moja biblioteka gier" "Opisy przetłumaczone, ale nie udało się ich wysłać na GitHuba. Szczegóły: $LOG"
else
  notify-send -u critical "Moja biblioteka gier" "Drugie podejście do tłumaczenia opisów przerwane (kod $s). Szczegóły: $LOG"
fi
exit $s
