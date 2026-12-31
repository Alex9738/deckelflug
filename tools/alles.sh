#!/bin/sh
# Alle Tests: sh tools/alles.sh   (Einrichtung siehe tools/play.py)
cd "$(dirname "$0")/.." || exit 1
[ -x tools/.venv/bin/python ] && PY=tools/.venv/bin/python || PY=python3
O=${DF_OUT:-tools/out}; mkdir -p "$O"; bad=0; ids=""
run() { n=$1; shift; ("$@" >"$O/$n.txt" 2>&1; echo $? >"$O/$n.code") & }
run knoten node tools/node.js "SIM.series('mit','mit',2,1,50)"
run rauch $PY tools/smoke.py
run zufall $PY tools/fuzz.py 1200
run online1 $PY tools/online.py 1 1 18091
run online2 $PY tools/online.py 2 1 18092
run curling $PY tools/partie.py curling 3
wait # in Schüben, sonst wird der Rechner zu voll
run turm $PY tools/partie.py turm 3
run golf $PY tools/partie.py golf 3
run rundgang $PY tools/runde.py
run kellner $PY tools/partie.py kellner 4 45 20
wait
run runde8 $PY tools/partie.py runde 8 45 20
run handy $PY tools/handy.py
run viele $PY tools/viele.py
wait
run runde16 $PY tools/partie.py runde 16
run golf8 $PY tools/partie.py golf 8
wait
run curling8 $PY tools/partie.py curling 8
run turm6 $PY tools/partie.py turm 6
run laden $PY tools/laden.py
wait
for f in "$O"/*.code; do n=$(basename "$f" .code); c=$(cat "$f"); rm "$f"; echo "$n: $([ "$c" = 0 ] && echo gut || { echo FEHLER; })"; [ "$c" = 0 ] || { bad=1; tail -12 "$O/$n.txt" | cut -c1-400; }; done
exit $bad
