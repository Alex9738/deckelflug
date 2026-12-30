"""Zufallstest der Physik im echten Spiel: python3 tools/fuzz.py [Schüsse=2400]. Endet mit Code 1, wenn eine Regel verletzt ist.
Prüft jeden Teilschritt (NaN, Durchdringung von Flaschen/Glas/Korken, Sprünge) und das Ende jedes Schusses. Logik: tools/sim.js"""
import sys,os,json;d=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,d)
from play import Game
n=int(sys.argv[1]) if len(sys.argv)>1 else 2400
with Game() as g:
    g.js(open(d+'/sim.js').read());tot={};err={}
    for _ in range(max(1,-(-n//400))):
        r=g.js('SIM.fuzz(400)')
        for k,v in r['st'].items():tot[k]=max(tot.get(k,0),v) if k in('max','avg') else tot.get(k,0)+v
        for k,v in r['er'].items():err.setdefault(k,v)
    solo=g.js("SIM.series('mit','mit',1,1,2,0)");zwei=g.js("SIM.series('gut','gut',2,2,6,2)")
    print('Schüsse',tot);print('Verstöße',err,'Konsole',g.errors);print('Solo',solo);print('2 gegen 2',zwei)
    sys.exit(1 if err or g.errors or solo['ok']<1 or zwei['ok']<1 else 0)
