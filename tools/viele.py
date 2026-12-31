"""Mehr Leute als Plätze: Lobby wächst mit, Überzählige schauen zu, nach jeder Partie wird durchgewechselt, Nachzügler schauen zu."""
import json
from tisch import *
def dabei(t):return [t.js(0,'net.players.find(p=>p.id==%r).name'%x) for x in t.js(0,'R.players?R.players.map(p=>p.id):R.api.players.map(p=>p.id)')]
def heim(t):
    p=t.P[0];p.click('#gmenu');t.tick(.2);p.click('#onend')
    t.warte(lambda:all(t.js(i,'!R') for i in range(len(t.P))),'alle in der Lobby')
with Tisch(6) as t:
    assert t.js(0,'net.N')==6;assert t.js(3,'net.N')==6
    t.spiel('kellner');t.tick(1);a=dabei(t);zu=[i for i in range(6) if NAMEN[i] not in a];print('zuerst',a);assert len(a)==4
    for i in zu:assert t.P[i].locator('.zuschauer').is_visible(),i
    t.bild(zu[0],'v_zuschauer');t.dazu(NAMEN[6]);t.tick(1);assert t.P[6].locator('.zuschauer').is_visible();heim(t)
    t.spiel('kellner');t.tick(1);b=dabei(t);print('danach',b);assert all(NAMEN[i] in b for i in zu),b;heim(t)
    for g,m in(('turm',6),('golf',7),('curling',7),('runde',7)):
        t.spiel(g);t.tick(2);d=dabei(t);print(g,d);assert len(d)==m,d;t.bild(0,'v_'+g);t.bild(6,'v_'+g+'6');heim(t)
    t.tick(.3);t.bild(0,'v_lobby');t.P[0].click(f'#ongames .card:nth-child(1)');t.tick(.5);t.bild(1,'v_lobby1')
    t.P[0].click('#onstart');t.tick(3);assert all(t.js(i,'!!net.run') for i in range(7));print('Deckelflug',t.js(0,'JSON.stringify(net.seats)'));t.bild(0,'v_deckel');t.bild(6,'v_deckel6')
    assert not t.err,t.err;print('gut')
