"""Mehrere getrennte Browser an einem lokalen Vermittler, mit virtueller Uhr.
from tisch import Tisch            # Tisch(…, echt=True) echte Uhr, netz=True öffentliche Vermittler statt lokal
with Tisch(3,lag=0) as t:          # t.P = Seiten, t.P[0] ist Gastgeber
    t.spiel('runde'); t.tick(2)  # Karte wählen, starten, 2 Sekunden Spielzeit
    t.js(0,'R.g')                  # Ausdruck im Spiel-Scope der Seite 0
    t.neu(1)                       # Seite neu laden und wieder beitreten
    t.bilder('name')               # Bildschirmfotos nach tools/out"""
import sys,os,subprocess,time,re,threading,http.server,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from play import H,GPU,OUT
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Die Netz-Bibliothek braucht die echte Uhr, sonst trennt sie nach 10 s die Verbindung
MQTT=lambda r:r.fulfill(body=open(ROOT+'/mqtt.min.js').read().replace('performance.now','performance.echt'),content_type='text/javascript')
RAF="let q=[],now=1000,id=0;performance.echt=performance.now.bind(performance);performance.now=()=>now;window.requestAnimationFrame=f=>{q.push(f);return ++id};window.__tick=(sec,r)=>{const n=Math.max(1,Math.round(sec*60));for(let i=0;i<n;i++){now+=1000/60;window.__r=r&&i==n-1;const a=q;q=[];a.forEach(f=>f(now))}};try{localStorage.setItem('deckelflug-tipp','1')}catch(e){}"
# Zählt den Verkehr jeder Seite: window.__ws = [gesendete Pakete, Bytes, empfangene Pakete, Bytes]
WS="window.__ws=[0,0,0,0];{const S=WebSocket.prototype.send,z=(i,d)=>{__ws[i]++;__ws[i+1]+=d.byteLength??d.size??d.length};WebSocket.prototype.send=function(d){if(!this.__z){this.__z=1;this.addEventListener('message',e=>z(2,e.data))}z(0,d);return S.call(this,d)}};"
NAMEN=['Alex','Ben','Cem','Dora','Emil','Fritz','Gina','Hans','Ida','Jan','Kim','Lea','Max','Nina','Otto','Paul','Quirin','Rosa','Sven','Tina','Uwe','Vera','Willi','Xenia']
class Tisch:
    def __init__(s,n=2,lag=0,jit=0,w=390,h=800,echt=False,netz=False):s.netz=netz;s.n,s.lag,s.jit,s.w,s.h,s.echt=n,lag,jit,w,h,echt
    def __enter__(s):
        s.port=20000+os.getpid()%20000
        s.br=subprocess.Popen(['node',ROOT+'/tools/broker.js',str(s.port),str(s.lag),str(s.jit)],stdout=subprocess.PIPE,text=True);s.br.stdout.readline()
        s.srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=ROOT));threading.Thread(target=s.srv.serve_forever,daemon=True).start()
        src=open(ROOT+'/game.js').read()
        if not s.echt:src=src.replace('bar.rd.render(bar.sn, bar.cam)','(window.__cam&&(bar.cam.clearViewOffset(),bar.cam.fov=window.__cam[2]||46,bar.cam.updateProjectionMatrix(),bar.cam.up.set(0,1,0),bar.cam.position.set(...window.__cam[0]),bar.cam.lookAt(...window.__cam[1])),window.__r&&bar.rd.render(bar.sn,bar.cam))')
        i=src.rindex('}');s.src=src[:i]+'\nwindow.__ev=c=>eval(c);\n}'
        s.pw=sync_playwright().start();s.b=s.pw.chromium.launch(executable_path=os.environ.get('DF_CHROME') or None,args=GPU)
        s.err=[];s.P=[];s.url=f'http://127.0.0.1:{s.srv.server_port}/index.html';s.link=s.url
        for i in range(s.n):s.dazu(NAMEN[i])
        s.warte(lambda:all(len(s.js(i,'net.players'))==s.n for i in range(s.n)),'Lobby voll')
        return s
    def __exit__(s,*a):
        try:s.b.close();s.pw.stop()
        finally:s.srv.shutdown();s.br.kill()
    def lade(s,p):p.wait_for_function("window.__ev&&!document.getElementById('start').disabled",polling=50)
    def dazu(s,name):
        p=s.b.new_context(viewport={'width':s.w,'height':s.h},has_touch=True).new_page();p.set_default_timeout(15000);p.name=name
        p.on('pageerror',lambda e:s.err.append(name+': '+str(e)+(e.stack or '')[:500]));p.on('console',lambda m:s.err.append(name+': '+m.text[:300]) if m.type=='error' and 'GL Driver' not in m.text else 0)
        p.add_init_script(WS+('' if s.netz else f"window.DF_BROKER=['ws://127.0.0.1:{s.port}/mqtt'];")+('' if s.echt else RAF));p.route('**/game.js*',lambda r:r.fulfill(body=s.src,content_type='text/javascript'))
        if not s.echt:p.route('**/mqtt.min.js',MQTT)
        p.goto(s.link);s.lade(p);p.fill('#onn',name);p.click('#ongo');p.wait_for_function("__ev('!!net&&net.in')",polling=50);s.P.append(p)
        if len(s.P)==1:s.link=p.evaluate('location.href')
        return p
    def js(s,i,c):return s.P[i].evaluate('c=>__ev(c)',c)
    def tick(s,sec,dt=.1):
        while sec>0:
            for p in s.P:p.evaluate('v=>__tick(v,false)',min(sec,dt))
            sec-=dt;time.sleep(.004+s.lag/1000*.4)
    def warte(s,f,was,sek=20):
        e=time.time()+sek
        while not f():
            if time.time()>e:raise AssertionError('Zeit abgelaufen: '+was+' '+' | '.join(s.err[:3]))
            s.tick(.1) if not s.echt else time.sleep(.1)
            time.sleep(.01)
    def spiel(s,id):
        s.P[0].click(f'#ongames .card:nth-child({s.js(0,"DFGames.list.findIndex(d=>d.id==%r)"%id)+1})')
        s.warte(lambda:all(s.js(i,'net.g')==id for i in range(len(s.P))),'Wahl kommt an')
        s.P[0].click('#onstart');s.warte(lambda:all(s.js(i,'!!R&&!!R.n' if s.js(i,'!!DFGames.get(net.g).create') else '!!net.run&&!R') for i in range(len(s.P))),'Spiel startet überall')
    def menue(s,i=0):s.P[i].click('#gmenu' if s.js(i,'!!R') else '#menu');s.tick(.2) # beide Spielarten haben einen eigenen Menüknopf
    def neu(s,i):
        p=s.P[i];p.reload();s.lade(p);p.click('#ongo');s.warte(lambda:s.js(i,'!!net&&net.in'),'wieder in der Lobby')
    def weg(s,i):s.P.pop(i).close()
    def bild(s,i,name):s.P[i].evaluate('__tick(1/60,true)');s.P[i].screenshot(path=f'{OUT}/{name}.png')
    def bilder(s,name):[s.bild(i,f'{name}{i}') for i in range(len(s.P))]
    def boss(s):return [s.js(i,'!!R&&R.boss==myId') for i in range(len(s.P))]
