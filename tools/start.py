"""Startbild: Die beiden am Tisch spielen von allein. Prüft Ablauf, Neuanfang, Ruhe im Menü und den Übergang ins echte Spiel."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from play import Game,OUT
def ok(b,t):
    print('gut   ' if b else 'FEHLER',t)
    if not b:sys.exit(1)
with Game(w=390,h=800) as g:
    # beginnt, sobald alle vier Leute samt Bildern da sind, spätestens nach 5 Sekunden
    for _ in range(8):
        g.step(1);g.p.wait_for_timeout(100)
        if g.js('demo&&G.akt=="ziel"&&caps.length>0'):break
    else:ok(False,'Partie läuft gleich nach dem Laden')
    ok(True,'Partie läuft gleich nach dem Laden')
    g.shot(OUT+'/start.png')
    # Köpfe beider Spieler liegen im freien Teil über dem Fenster
    for _ in range(6):
        g.step(4);p=g.js('men.map(m=>{const v=m.mouth().project(bar.cam);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]})');top=g.js('$("pgnet").getBoundingClientRect().top')
        ok(all(0<x<390 and 0<y<top for x,y in p),f'beide im Bild {[[round(a) for a in q] for q in p]}')
    seen=set();neu=False
    for _ in range(2400):
        g.step(.25);a=g.js('G.akt')
        if 'ende' in seen and a=='ziel':neu=True;break
        seen.add(a)
    ok(neu and 'trinken' in seen and 'wertung' in seen,f'ganze Partie und Neuanfang {sorted(seen)}')
    ok(g.js('$("note").hidden&&$("akt").hidden&&$("hud").hidden&&$("pkt").hidden&&!$("toast").className&&$("resume").hidden'),'keine Fenster, Meldungen oder „Weiter“')
    vor=g.js('JSON.stringify(S)');g.start(mode=0,lvl=2)
    ok(g.js('!demo&&G.akt=="karten"&&!G.over&&G.r.getrunken[0]==0&&G.r.flaschen[0][0]==G.r.schluck'),'echtes Spiel beginnt frisch')
    ok(g.wait_turn()=='a' and not g.js('isAI()'),'Mensch ist dran')
    g.p.click('#menu');n=g.js('G.nr');g.step(8);ok(g.js('!demo&&!$("resume").hidden')and g.js('G.nr')==n,'pausiertes Spiel bleibt stehen')
    ok(not g.errors,f'keine Fehler {g.errors}')
with Game(w=390,h=800,reduce=True) as g:
    g.step(3);ok(not g.js('demo'),'weniger Bewegung gewünscht: Bild bleibt ruhig')
