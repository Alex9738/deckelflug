"""Eine ganze Partie einer angemeldeten Spielart mit mehreren Browsern: python partie.py <spielart> [Spieler] [lag ms] [jitter ms]
letzter: zusätzlich geht ein Ausgeschiedener und kommt wieder.
Dabei fällt ein Mitspieler weg und kommt wieder, der Gastgeber lädt mitten im Spiel neu, am Ende geht es zurück in die Lobby."""
import sys,json,random
from tisch import *
ID=sys.argv[1];N=int(sys.argv[2]) if len(sys.argv)>2 else 3;LAG=int(sys.argv[3]) if len(sys.argv)>3 else 0;JIT=int(sys.argv[4]) if len(sys.argv)>4 else 0
random.seed(5)
def zieh(p,x,y,dx,dy):
    m=p.mouse;m.move(x,y);m.down();m.move(x+dx/2,y+dy/2);m.move(x+dx,y+dy);m.up()
# ---- So spielt der Test: einmal je halbe Sekunde für jeden Browser aufgerufen
def runde(t,i):
    tip=t.P[i].inner_text('#gtip') if not t.P[i].locator('#gtip').is_hidden() else ''
    if 'zurückziehen' in tip and random.random()<.6:zieh(t.P[i],200,560,random.uniform(-70,70),random.uniform(50,150))
def letzter(t,i):
    runde(t,i)
    if 'Tippe auf den Tisch' in t.P[i].inner_text('#gtip') and random.random()<.5:t.P[i].touchscreen.tap(random.randint(90,300),random.randint(270,480))
# Wer raus ist, verlässt das Spiel, kommt wieder und ist immer noch raus
def rausweg(t):
    ex=t.js(0,"R.g.state().ex.map(e=>R.players[e[0]].id)");i=next((i for i in range(1,len(t.P)) if t.js(i,'myId') in ex),None)
    if i is None or t.js(0,'R.g.state().da.length')<2:return
    p=t.P.pop(i);p.reload();t.tick(3);t.P.insert(i,p);t.lade(p);p.click('#ongo');t.warte(lambda:t.js(i,'!!R&&R.n>0'),'Ausgeschiedener ist wieder drin');t.tick(1)
    if t.js(i,'!R.over'):assert t.js(i,"(s=>s.ex.some(e=>R.players[e[0]].id==myId)&&!s.da.some(j=>R.players[j].id==myId))(R.g.state())"),'ist nicht mehr raus'
    t.bild(i,f'letzter{N}_wieder');gleich(t,'nach Rückkehr des Ausgeschiedenen');return True
SPIELER={'runde':runde,'letzter':letzter} # weitere Spielarten hier ergänzen
def gleich(t,was):
    # Alle müssen auf denselben Rechner hören und fast denselben Stand haben (er läuft weiter, darum etwas Spielraum)
    def f():
        z=[json.loads(t.js(i,'JSON.stringify([R.n,R.boss])')) for i in range(len(t.P))]
        return len({x[1] for x in z})==1 and max(x[0] for x in z)-min(x[0] for x in z)<=3+LAG/20
    t.warte(f,'gleicher Stand: '+was)
with Tisch(N,LAG,JIT) as t:
    t.spiel(ID);t.tick(1);assert t.boss()==[True]+[False]*(N-1),t.boss()
    log=[];z=0;zurueck=False;t0=time.time();fertig=lambda:all(t.js(i,'!!(R&&R.over)') for i in range(len(t.P)))
    while not fertig():
        for i in range(len(t.P)):
            if t.js(i,'!!R&&!R.over'):SPIELER[ID](t,i)
        t.tick(.5);z+=.5
        if z==8 and N>1:t.P[-1].reload();log.append('Mitspieler lädt neu');P=t.P.pop();t.tick(4);t.P.append(P);t.lade(P);P.click('#ongo');t.warte(lambda:t.js(len(t.P)-1,'!!R&&R.n>0'),'Mitspieler ist wieder drin')
        if z==16 and N>1:
            n=t.js(1,'R.n');h=t.P.pop(0);h.reload();t.tick(14);assert sum(t.boss())==1,'Rechner nach Ausfall: %s'%t.boss();assert t.js(0,'R.n')>n+500,'Übernahme';log.append('Gastgeber weg, anderer rechnet')
            t.P.insert(0,h);t.lade(h);h.click('#ongo');t.warte(lambda:t.js(0,'!!R&&R.n>0'),'Gastgeber ist wieder drin');t.tick(1);gleich(t,'nach Rückkehr');log.append('Gastgeber zurück')
        if ID=='letzter' and not zurueck and z>32 and z%4==0 and rausweg(t):zurueck=True;z+=4;log.append('Ausgeschiedener weg und zurück')
        if z in(3,12,24):t.bilder(f'{ID}_{int(z)}_')
        assert not t.err,t.err;assert z<900,'Spiel endet nicht'
    t.tick(1);r=[t.js(i,'JSON.stringify(R.over)') for i in range(N)];assert len(set(r))==1,r
    t.bilder(ID+'_ende')
    for i in range(N):
        if t.P[i].locator('#ghome').is_visible():t.P[i].click('#ghome');break
    t.warte(lambda:all(t.js(i,'!R&&net.in&&!document.getElementById("pgnet").hidden') for i in range(N)),'alle zurück in der Lobby')
    t.spiel(ID);t.tick(1);t.P[0].click('#gmenu');t.tick(.2);t.bild(0,ID+'_menu')
    assert not t.err,t.err
    print(ID,N,'Spieler,',LAG,'ms:',', '.join(log),f'; Dauer {z:.0f} s Spielzeit, {time.time()-t0:.0f} s echt;',r[0])
