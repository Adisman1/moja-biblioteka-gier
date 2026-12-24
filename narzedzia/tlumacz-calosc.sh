#!/bin/sh
# Tłumaczy wszystkie angielskie opisy gier na polski (TranslateGemma 4B na karcie graficznej przez llama.cpp/Vulkan),
# a na końcu buduje stronę i wysyła ją na GitHuba. Można przerwać i uruchomić ponownie: tłumaczy od miejsca przerwania.
# Uruchamianie: systemd-run --user --unit=biblioteka-tlumaczenie -p MemoryMax=4G /bin/sh ~/Projekty/moja-biblioteka-gier/narzedzia/tlumacz-calosc.sh
# Zatrzymanie (np. przed grą, bo zajmuje kartę graficzną): systemctl --user stop biblioteka-tlumaczenie
L=$HOME/.local/share/moja-biblioteka-gier/llm
B=$L/llama.cpp/llama-b13678
P=$HOME/Projekty/moja-biblioteka-gier
LOG=$L/tlumaczenie-log.txt
cd "$B" || exit 1
LD_LIBRARY_PATH="$B" ./llama-server -m "$L/modele/translategemma-4b-it-Q8_0.gguf" --host 127.0.0.1 --port 8781 \
  -ngl 99 -c 8192 -np 4 --no-ui --cache-ram 0 > "$L/serwer.log" 2>&1 &
# --cache-ram 0: bez tego serwer odkłada stan każdej rozmowy w RAM (domyślnie do 8 GB) i 24.12 zabrakło pamięci (OOM)
S=$!
trap 'kill $S 2>/dev/null' EXIT INT TERM
for k in $(seq 1 90); do curl -s http://127.0.0.1:8781/health | grep -q ok && break; sleep 2; done
PYTHONUNBUFFERED=1 /usr/bin/python3 -I "$P/narzedzia/tlumacz_llm.py" http://127.0.0.1:8781 >> "$LOG" 2>&1
s=$?
kill $S 2>/dev/null
if [ $s = 0 ]; then
  cd "$P" && /usr/bin/python3 -I narzedzia/buduj.py >> "$LOG" 2>&1 &&
    git add dane/dodatki/opisy docs/dodatki docs/index.html && git commit -qm "Opisy gier przetłumaczone na polski (TranslateGemma)" >> "$LOG" 2>&1
  git push -q >> "$LOG" 2>&1 && notify-send "Moja biblioteka gier" "Opisy gier są przetłumaczone na polski i wgrane na stronę." ||
    notify-send -u critical "Moja biblioteka gier" "Opisy przetłumaczone, ale nie udało się ich wysłać na GitHuba. Szczegóły: $LOG"
else
  notify-send -u critical "Moja biblioteka gier" "Tłumaczenie opisów przerwane (kod $s). Szczegóły: $LOG"
fi
exit $s
