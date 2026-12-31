"""Mehr Leute als Plätze: Lobby wächst mit, Überzählige schauen zu, nach jeder Partie wird durchgewechselt, Nachzügler schauen zu."""
import json
from tisch import *
def dabei(t):return [t.js(0,'net.players.find(p=>p.id==%r).name'%x) for x in t.js(0,'R.players?R.players.map(p=>p.id):R.api.players.map(p=>p.id)')]
def heim(t):
    t.menue();t.P[0].click('#onend')
    t.warte(lambda:all(t.js(i,'!R&&!net.run') for i in range(len(t.P))),'alle in der Lobby')
def sitzt(t):return [t.js(0,'net.players.find(p=>p.id==%r).name'%x) for x in t.js(0,'net.seats.filter(x=>x&&net.players.some(p=>p.id==x))')]
def klassisch(t):t.spiel(t.js(0,'DFGames.list[0].id'));t.tick(1);d=sitzt(t);assert len(d)==4,d;return d
with Tisch(6) as t:
    assert t.js(0,'net.N')==6;assert t.js(3,'net.N')==6
    a=klassisch(t);zu=[i for i in range(6) if NAMEN[i] not in a];print('zuerst',a);t.bild(zu[0],'v_zuschauer')
    t.dazu(NAMEN[6]);t.tick(1);assert t.js(6,'!!net.run'),'Nachzügler schaut zu';heim(t)
    b=klassisch(t);print('danach',b);assert all(NAMEN[i] in b for i in zu),b;t.bild(0,'v_klassisch');heim(t)
    t.spiel('runde');t.tick(2);d=dabei(t);print('runde',d);assert len(d)==7,d;t.bild(0,'v_runde');t.bild(6,'v_runde6');heim(t)
    t.tick(.3);t.bild(0,'v_lobby');t.bild(1,'v_lobby1')
    assert not t.err,t.err;print('gut')
