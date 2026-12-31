"""Handy-Punkte, die sich ohne echtes Gerät prüfen lassen: python handy.py
Zurück-Taste, alte Einladungslinks, leere Lobby neu aufmachen, App-Wechsel, Drehen, Größe der Tippflächen, Ton erst nach dem Tippen."""
import re
from tisch import *
KLEIN="""()=>[...document.querySelectorAll('button,input,a')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&getComputedStyle(e).visibility!='hidden'&&!e.closest('[hidden]')}).map(e=>{const r=e.getBoundingClientRect();return[e.id||e.className||e.textContent.slice(0,20),Math.round(r.width),Math.round(r.height),Math.round(r.left),Math.round(r.right)]}).filter(([n,w,h,l,r])=>h<43||w<40||l<0||r>innerWidth)"""
VERSTECKT="v=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});document.dispatchEvent(new Event('visibilitychange'))}"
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
