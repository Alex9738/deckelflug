"""Handy-Punkte, die sich ohne echtes Gerät prüfen lassen: python handy.py
Zurück-Taste, alte Einladungslinks, leere Lobby neu aufmachen, App-Wechsel, Drehen, Größe der Tippflächen, Ton erst nach dem Tippen."""
import re
from tisch import *
from play import Game
KLEIN="""()=>[...document.querySelectorAll('button,input,a')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&getComputedStyle(e).visibility!='hidden'&&!e.closest('[hidden]')}).map(e=>{const r=e.getBoundingClientRect();return[e.id||e.className||e.textContent.slice(0,20),Math.round(r.width),Math.round(r.height),Math.round(r.left),Math.round(r.right)]}).filter(([n,w,h,l,r])=>h<43||w<40||l<0||r>innerWidth)"""
VERSTECKT="v=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});document.dispatchEvent(new Event('visibilitychange'))}"
# Klassisch: jeder Abschnitt der Runde, hoch und quer. Fenster ganz im Bild, Tippflächen groß genug, Schrift nicht abgeschnitten
LEGE="(()=>{const l=[[-5,-40],[4,-72],[-10,46],[1,88]];caps.forEach((c,i)=>Object.assign(c,{st:'go',x:l[i][0],z:l[i][1],y:0,vx:0,vz:0,fly:null,rx:0}));G.r.schuss=4;G.r.zug={platz:3,schon:[0,1,2,3],rest:0};cur=shot=null;weiter1()})()"
ENG="""()=>{const e=[...document.querySelectorAll('#akt:not([hidden]),#note:not([hidden])')].map(e=>e.getBoundingClientRect()).filter(r=>r.top<0||r.bottom>innerHeight+1||r.left<0||r.right>innerWidth);
return e.map(r=>['Fenster',r.top,r.bottom]).concat([...document.querySelectorAll('#akok,.jok,.fla,#akt h2,#akt p,#dock button')].filter(e=>e.scrollWidth>e.clientWidth+1&&e.getBoundingClientRect().width).map(e=>['läuft über',e.textContent.trim()]))}"""
for w,h in((320,568),(390,800),(667,375),(844,390)):
    with Game(w=w,h=h) as g:
        def pruef(n):
            g.p.wait_for_timeout(800);g.shot(f'{OUT}/k{w}_{n}.png');e=g.p.evaluate(KLEIN)+g.p.evaluate(ENG);print(w,h,n,e or 'gut');assert not e,(w,n,e)
        g.start(mode=1);g.js("S.names[0]='Maximilian-Alexander';S.names[1]='Wilhelmine';hud()");g.step(1);pruef('karten');g.wait_turn();g.step(3);pruef('ziel');g.js(LEGE);g.step(2);pruef('wertung')
        g.p.locator('.jok').last.click();g.p.click('#akok');g.step(1.5);pruef('joker');g.step(3);assert g.js('G.akt')=='verteilen';pruef('verteilen');g.p.click('#akok')
        g.wait_turn();g.js('G.r.flaschen=[[1,1],[7,7]]');g.js(LEGE.replace('[1,88]','[-10,46]'));g.step(2);assert g.wait_turn()=='n';g.step(2);pruef('sieg');assert not g.errors,g.errors
for w,h in((320,568),(375,667),(430,932)):
    with Tisch(2,w=w,h=h) as t:
        p,q=t.P;eng=[p.evaluate(KLEIN)]
        # Zurück-Taste: bleibt in der Lobby, dann im Spiel
        p.evaluate('history.back()');time.sleep(.3);t.tick(.2);assert t.js(0,'!!net&&net.in'),'Zurück verlässt die Lobby'
        t.spiel('runde');t.tick(1);q.evaluate('history.back()');time.sleep(.3);t.tick(.2);assert t.js(1,'!!R&&!document.getElementById("setup").hidden'),'Zurück im Spiel öffnet die Lobby';q.click('#onstart');assert t.js(1,'document.getElementById("setup").hidden')
        eng.append(p.evaluate(KLEIN))
        # App-Wechsel beim Rechner: der andere übernimmt, danach läuft es weiter
        n=t.js(1,'R.n');p.evaluate(VERSTECKT,True);t.tick(1);assert t.js(1,'R.boss==myId'),'Übernahme bei App-Wechsel';p.evaluate(VERSTECKT,False);t.tick(4);assert sum(t.boss())==1,t.boss();assert t.js(0,'R.n')>n
        # Drehen und zurück
        p.set_viewport_size({'width':h,'height':w});time.sleep(1.1);t.tick(.2);assert abs(t.js(0,'bar.cam.aspect')-h/w)<.01,'Bild nach dem Drehen';t.bild(0,f'h{w}_quer');eng.append(p.evaluate(KLEIN));p.set_viewport_size({'width':w,'height':h});time.sleep(1.1);t.tick(.2);assert abs(t.js(0,'bar.cam.aspect')-w/h)<.01
        print(w,h,'zu klein oder abgeschnitten:',eng);assert not any(eng),'Tippflächen'
        assert not t.err,t.err
# Alter Link, Lobby gibt es nicht mehr: einer macht sie unter demselben Link wieder auf, der andere kommt dazu. Auch wenn es beide tun.
with Tisch(1) as t:
    drei=f"window.DF_BROKER=Array(3).fill('ws://127.0.0.1:{t.port}/mqtt');"
    for nr in'012':
        link=t.url+'#spiel-'+nr+'Ab-_Cd3'+nr+'gHij'+'k'*21+'A';P=[]
        for n in('Eva','Finn'):
            p=t.b.new_context(viewport={'width':390,'height':800},has_touch=True).new_page();p.set_default_timeout(15000);p.on('pageerror',lambda e:t.err.append(str(e)));p.add_init_script(drei+RAF);p.route('**/game.js*',lambda r:r.fulfill(body=t.src,content_type='text/javascript'));p.route('**/mqtt.min.js',MQTT)
            p.goto(link);t.lade(p);assert p.is_visible('#ongo') and p.inner_text('#ongo')=='Lobby beitreten';p.fill('#onn',n);p.click('#ongo');P.append(p)
        ev=lambda p,c:p.evaluate('c=>__ev(c)',c)
        P[0].wait_for_selector('#onneu:not([hidden])');P[0].click('#onneu')
        if nr=='2':P[1].wait_for_selector('#onneu:not([hidden])',timeout=9000) if not ev(P[1],'net.in') else 0
        e=time.time()+12
        while not all(ev(p,'!!net&&net.in&&net.players.length==2') for p in P):assert time.time()<e,[ev(p,'JSON.stringify(net.players)') for p in P];time.sleep(.2)
        assert len({ev(p,'host()') for p in P})==1;assert ev(P[1],'net.c.link').startswith('#spiel-'+nr);print('alter Link',nr,'gut');[p.context.close() for p in P]
    assert not t.err,t.err
print('gut')
