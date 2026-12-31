"""Computer in der Lobby und solo: dazuholen, wegschicken, Platz machen, klassisch mit zwei Handys und zwei Computern, solo mit ausgesuchten Gegnern."""
from tisch import *
from play import Game
def ok(b,t):
    print('gut   ' if b else 'FEHLER',t);assert b,t
with Tisch(2,w=390,h=800) as t:
    P=t.P[0];namen=lambda i=0:t.js(i,'net.players.map(p=>p.name)');dazu=lambda:(P.locator('button.seat.dazu').first.click(),t.tick(.5))
    t.js(0,"document.querySelector('#ongames .card').click()");t.tick(1)
    ok(not P.locator('#onbots').is_visible(),'ohne Computer keine Stärke-Auswahl')
    for k in('Rot','Blau'):P.locator(f'button.seat[aria-label$="{k} holen"]').first.click();t.tick(.4)
    ok(t.js(1,'net.players.slice(-2).map(p=>[p.bot?1:0,p.k])')==[[1,1],[1,0]],'freien Platz antippen: Computer sitzt im angetippten Team')
    P.select_option('#onbst','4');t.tick(.4)
    l=t.js(1,'net.players.map(p=>[p.st||0,p.k])');ok(l==[[0,0],[0,1],[4,1],[4,0]],f'Stärke gilt auch für die, die schon sitzen {l}')
    ok(P.locator('button.seat.dazu').count()==0,'mehr als vier geht klassisch nicht')
    P.locator('button.seat[aria-label*="entfernen"]').first.click();t.tick(.5);ok(len(namen(1))==3,'wegschicken')
    P.locator('button.seat[aria-label*="entfernen"]').first.click();t.tick(.4)
    for _ in range(2):
        v=t.js(0,'net.players[0].k');P.locator('button.seat[aria-label*="Team wechseln"]').click();t.tick(.4);ok(t.js(1,'net.players[0].k')==1-v,'Gastgeber wechselt das Team')
    dazu();dazu();t.js(0,"got({m:'hi',name:'Neu'},'zzz')");t.tick(.3)
    ok('Neu' in namen() and len(namen())==4 and t.js(0,'net.g')=='deckel','ein Mensch kommt, ein Computer macht Platz')
    t.js(0,"got({m:'bye'},'zzz')");t.tick(.3);dazu();P.click('#onstart');t.tick(3);dran=set()
    for _ in range(900):
        t.tick(.4);z=t.js(0,'[G.akt,who(),isAI()]')
        if z[0]=='ziel':dran.add((z[1],z[2]))
        for i in(0,1):
            if t.js(i,'ready()'):t.js(i,'shoot(A,.62)')
            elif z[0]!='ziel':t.js(i,"(()=>{const b=[...document.querySelectorAll('#akt button')].filter(b=>b.offsetParent&&!b.disabled);b.length&&b[b.length-1].click()})()")
        if len(dran)>=4:break
    ok(len(dran)==4 and sum(k for _,k in dran)==2,f'alle vier waren dran {sorted(dran)}')
    t.tick(2);ok(t.js(0,'G.nr')==t.js(1,'G.nr'),'beide Handys zeigen denselben Stand');ok(not t.err,f'keine Fehler {t.err}')
with Game(w=390,h=800) as g:
    g.p.click('#solo');g.p.click('#gst [data-v="4"]')
    ok(g.js('S.geg.every(b=>DFBots.von({bot:b}).stufe==4)'),'Stärke wählt zwei Gegner')
    g.p.select_option('#g0','gerda');g.p.select_option('#g1','schorsch');g.p.click('#start');g.wait_turn();dran=set()
    ok(g.js('G.wer[1]+G.wer[3]+tn(1)')=='gerdaschorschOma Gerda + Schorsch','die Ausgesuchten sitzen gegenüber')
    for _ in range(3000):
        g.step(.2);a=g.js('[G.akt,isAI(),who()]')
        if a[0]=='ziel':dran.add(a[2])
        if g.js('ready()'):g.js('shoot(A,.62)')
        elif a[0]!='ziel':g.tippe()
        if a[0]=='ende':break
    ok(a[0]=='ende' and {'Oma Gerda','Schorsch'}<=dran,f'ganze Partie solo {sorted(dran)}');ok(not g.errors,f'keine Fehler {g.errors}')
