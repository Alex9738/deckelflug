"""Eine ganze Partie eines der neuen Spiele mit mehreren Browsern: python partie.py <spiel> [Spieler] [lag ms] [jitter ms]
Dabei fällt ein Mitspieler weg und kommt wieder, der Gastgeber lädt mitten im Spiel neu, am Ende geht es zurück in die Lobby."""
import sys,json,random,math
from tisch import *
ID=sys.argv[1];N=int(sys.argv[2]) if len(sys.argv)>2 else 3;LAG=int(sys.argv[3]) if len(sys.argv)>3 else 0;JIT=int(sys.argv[4]) if len(sys.argv)>4 else 0
random.seed(5)
def zieh(p,x,y,dx,dy):
    m=p.mouse;m.move(x,y);m.down();m.move(x+dx/2,y+dy/2);m.move(x+dx,y+dy);m.up()
# ---- So spielt der Test: einmal je halbe Sekunde für jeden Browser aufgerufen
def curling(t,i):
    p=t.P[i];tip=p.inner_text('#gtip') if not p.locator('#gtip').is_hidden() else ''
    if tip.startswith('Zieh'):
        q=t.js(i,"(()=>{const v=new THREE.Vector3(0,5,112).project(bar.cam);return[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]})()")
        zieh(p,q[0],q[1],random.uniform(-25,25),random.uniform(55,105))
    elif tip.startswith('Reib'):
        m=p.mouse;m.move(120,500);m.down()
        for k in range(6):m.move(120+(k%2)*160,500)
        t.tick(.2);m.up()
def turm(t,i):
    p=t.P[i];g=json.loads(t.js(i,"JSON.stringify([R.g.state(),R.api.ich])"));s,ich=g
    if s['ph'] not in('zug','legen'):return
    if s['c']!=ich:
        b=p.locator('.gbtn:not([disabled])')
        if random.random()<.12 and b.count():b.nth(random.randrange(b.count())).click(timeout=1000)
        return
    if s['ph']=='legen':p.mouse.click(195,300);return
    # Mittleren Stein einer vollen Lage nehmen; der liegt auf dem Bildschirm am Turm entlang
    x,y=195+random.randint(-45,45),random.randint(330,600);m=p.mouse;m.move(x,y);m.down()
    for k in range(36):
        m.move(x+(k+1)*(4 if x>195 else -4),y+(k+1)*1.5);t.tick(.09)
    m.up()
def golf(t,i):
    # Grob in Richtung Schuh oder nächster Lücke; die Technik zählt, nicht das Können
    tip=t.P[i].inner_text('#gtip') if not t.P[i].locator('#gtip').is_hidden() else ''
    if not(tip.startswith('Schlag') or tip.startswith('Ziehen')):return
    zieh(t.P[i],200,420,random.uniform(-70,70),random.uniform(20,140))
def kellner(t,i):
    # Alle ziehen zum selben Ziel, jeder ein bisschen anders. Der Daumen bleibt unten, bis die Partie vorbei ist
    q=json.loads(t.js(i,"JSON.stringify([R.g.state(),R.g.nums()])"));s,n=q;T=[(-40,-40),(40,-26),(-40,40),(40,54),(0,108)]
    if len(n)<10:return
    voll=sum(s['gl']);of=[T[k] for k in range(5) if s['t'][k][0]];z=(0,-80)
    if voll>2 or voll and n[1]>-60:
        z=(0,-20)
        if of:v=min(of,key=lambda v:math.dist(v,n[:2]));z=(7*(v[0]>0)-7*(v[0]<0),v[1] if v[0] else 76)
    dx,dz=z[0]-n[0],z[1]-n[1];d=math.hypot(dx,dz) or 1;w=min(.6,d/40)*50+5;m=t.P[i].mouse
    m.up();m.move(195,560);m.down();m.move(195+dx/d*w+random.uniform(-9,9),560+dz/d*w+random.uniform(-9,9))
def runde(t,i):
    tip=t.P[i].inner_text('#gtip') if not t.P[i].locator('#gtip').is_hidden() else ''
    if 'zurückziehen' in tip and random.random()<.6:zieh(t.P[i],200,560,random.uniform(-70,70),random.uniform(50,150))
SPIELER={'runde':runde,'curling':curling,'turm':turm,'golf':golf,'kellner':kellner}
def gleich(t,was):
    # Alle müssen auf denselben Rechner hören und fast denselben Stand haben (er läuft weiter, darum etwas Spielraum)
    def f():
        z=[json.loads(t.js(i,'JSON.stringify([R.n,R.boss])')) for i in range(len(t.P))]
        return len({x[1] for x in z})==1 and max(x[0] for x in z)-min(x[0] for x in z)<=3+LAG/20
    t.warte(f,'gleicher Stand: '+was)
with Tisch(N,LAG,JIT) as t:
    t.spiel(ID);t.tick(1);assert t.boss()==[True]+[False]*(N-1),t.boss()
    log=[];z=0;t0=time.time();fertig=lambda:all(t.js(i,'!!(R&&R.over)') for i in range(len(t.P)))
    while not fertig():
        for i in range(len(t.P)):
            if t.js(i,'!!R&&!R.over'):SPIELER[ID](t,i)
        t.tick(.5);z+=.5
        if z==8 and N>1:t.P[-1].reload();log.append('Mitspieler lädt neu');P=t.P.pop();t.tick(4);t.P.append(P);t.lade(P);P.click('#ongo');t.warte(lambda:t.js(len(t.P)-1,'!!R&&R.n>0'),'Mitspieler ist wieder drin')
        if z==16 and N>1:
            n=t.js(1,'R.n');h=t.P.pop(0);h.reload();t.tick(14);assert sum(t.boss())==1,'Rechner nach Ausfall: %s'%t.boss();assert t.js(0,'R.n')>n+500,'Übernahme';log.append('Gastgeber weg, anderer rechnet')
            t.P.insert(0,h);t.lade(h);h.click('#ongo');t.warte(lambda:t.js(0,'!!R&&R.n>0'),'Gastgeber ist wieder drin');t.tick(1);gleich(t,'nach Rückkehr');log.append('Gastgeber zurück')
        if z in(3,12,24):t.bilder(f'{ID}_{int(z)}_')
        assert not t.err,t.err;assert z<900,'Spiel endet nicht'
    t.tick(1);r=[t.js(i,'JSON.stringify(R.over)') for i in range(N)];assert len(set(r))==1,r
    t.bilder(ID+'_ende')
    host=t.js(0,'net.host') if False else 0
    for i in range(N):
        if t.P[i].locator('#ghome').is_visible():t.P[i].click('#ghome');break
    t.warte(lambda:all(t.js(i,'!R&&net.in&&!document.getElementById("pgnet").hidden') for i in range(N)),'alle zurück in der Lobby')
    t.spiel(ID);t.tick(1);t.P[0].click('#gmenu');t.tick(.2);t.bild(0,ID+'_menu')
    assert not t.err,t.err
    print(ID,N,'Spieler,',LAG,'ms:',', '.join(log),f'; Dauer {z:.0f} s Spielzeit, {time.time()-t0:.0f} s echt;',r[0])
