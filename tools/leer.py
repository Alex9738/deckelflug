"""Knopf „Leer“ im klassischen Spiel: solo, zu mehreren an einem Handy, online zu dritt und mit einer Meldung mitten im Flug."""
from tisch import *
from play import Game
def ok(b,t):
    print('gut   ' if b else 'FEHLER',t);assert b,t
with Game(w=390,h=800) as g:
    ok(not g.p.is_visible('#leer'),'im Menü kein Knopf')
    g.start(mode=0,lvl=1);g.wait_turn();g.step(.1);g.shot(OUT+'/leer0.png');g.p.click('#leer');g.step(.1);g.shot(OUT+'/leer1.png')
    g.p.click('#fk button:last-child');g.step(3);ok(g.js('!G.over'),'„Noch nicht“ ändert nichts')
    g.p.click('#leer');g.p.click('#fk .go');g.step(.1);ok(g.js('G.over&&G.r.sieger===0&&G.akt=="ende"'),'solo gewonnen');g.shot(OUT+'/leer2.png')
    ok('Echt ausgetrunken' in g.p.inner_text('#np') and not g.p.is_visible('#leer'),g.p.inner_text('#np'))
    g.p.click('#ok');g.step(6);ok(g.js('!G.over&&!G.leer&&!G.echt'),'Revanche beginnt frisch')
    g.js('neueRunde()') if g.js('G.akt')=='karten' else 0
    g.wait_turn();g.js('shoot(A,.6)');g.step(.3);ok(g.js('phase')!='aim','Korken fliegt');g.p.click('#leer');g.p.click('#fk .go');g.step(.05);ok(g.js('!G.over'),'mitten im Flug wird gewartet')
    g.step(12);ok(g.js('G.over&&G.r.sieger===0'),'nach dem Flug gewonnen')
    g.p.click('#nm');g.start(mode=1,lvl=1);g.wait_turn();g.step(.1);g.p.click('#leer');ok(g.p.locator('#fk .go').count()==2,'ein Handy: beide Seiten zur Wahl')
    g.p.locator('#fk .go').nth(1).click();g.step(.1);ok(g.js('G.r.sieger')==1,'Rot gewinnt');ok(not g.errors,f'keine Fehler {g.errors}')
with Tisch(3) as t:
    t.spiel('deckel');t.tick(1);k=lambda i:t.js(i,'meine()[0]');P=t.P
    for _ in range(200):
        if t.js(0,'G.akt')=='ziel':break
        t.tick(.2)
    team=[k(i) for i in range(3)];paar=next(x for x in(0,1) if team.count(x)==2);a,b=[i for i in range(3) if team[i]==paar]
    def leer(i):P[i].click('#leer');P[i].locator('#fk .go').click()
    leer(a);t.warte(lambda:all(t.js(i,'!!G.leer') for i in range(3)),'Meldung bei allen');t.tick(.5)
    ok(all(not t.js(i,'G.over') for i in range(3)),'einer von zweien leer: Es geht weiter')
    leer(b);t.warte(lambda:all(t.js(i,'!!G.over') for i in range(3)),'Ende bei allen')
    ok([t.js(i,'G.r.sieger') for i in range(3)]==[paar]*3,f'alle sehen denselben Sieger, Teams {team}')
    t.tick(1);ok(len({P[i].inner_text('#nt') for i in range(3)})==1,P[0].inner_text('#nt'));ok(not t.err,f'keine Fehler {t.err}')
