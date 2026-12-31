"""Schneller Durchlauf: Menü, Karten, einige Runden gegen den Computer, bis jemand gewinnt oder 40 Schüsse gefallen sind."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from play import Game,OUT
err=[]
for modus,extras in((0,0),(1,1),(2,0),(3,1)):
    # alte Einstellungen mit 1 oder 3 Flaschen dürfen nicht stören
    with Game() as g:
        g.p.evaluate("""()=>localStorage.setItem('deckelflug',JSON.stringify({num:3,mode:9,lvl:7,names:['Uta','Ole'],sound:0}))""");g.p.reload();g.p.wait_for_function("window.__ev&&!document.getElementById('start').disabled",polling=200)
        assert g.js('S.num===undefined&&S.mode<4&&S.lvl<3'),'alte Einstellungen'
        g.start(mode=modus,extras=extras);k=g.wait_turn();n=0
        while k=='a' and n<40:g.pull(n%5-2,86+n%9);k=g.wait_turn();n+=1
        print('Art',modus,'Extras',extras,'Schüsse',n,'Stand',g.js('JSON.stringify(G.r.flaschen)'),'Runde',g.js('G.r.runde+1'),'Sieger',g.js('G.r.sieger'),'Fehler',g.errors)
        g.shot(OUT+f'/smoke{modus}.png');err+=g.errors
        if g.js('G.r.flaschen.flat().length')!=4 or g.js('G.r.runde')<2:err.append('Ablauf')
sys.exit(1 if err else 0)
