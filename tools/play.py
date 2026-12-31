"""Testwerkzeug mit virtueller Uhr. Beispiel:
import sys; sys.path.insert(0,'tools')
from play import Game
with Game() as g:            # optional Game(w=390,h=800,tips=True,reduce=True): Anleitung zeigen, weniger Bewegung
    g.start(mode=1,lvl=1)    # Menü ausfüllen und starten (mode 1|2|3|0, lvl, extras)
    g.wait_turn()            # Spielzeit vorspulen: 'a' = jemand ist dran, 'n' = Ergebnisfenster
    g.pull(0,98)             # am Korken ziehen (Pixel) und loslassen; hold=True hält fest
    g.step(1.5); g.shot(OUT+'/x.png'); g.cam([x,y,z],[x,y,z]); g.cam(None)
    g.js('ausdruck mit G, caps, S, cur, phase, bar, men, bots, t ...')   # läuft im Spiel-Scope
    print(g.errors)
Vorspulen ist schnell (kein Rendern), nur shot() rendert . Bilder landen in tools/out (oder DF_OUT). Einrichten: cd tools; npm install; python3 -m venv .venv; .venv/bin/pip install playwright; .venv/bin/playwright install chromium. Eigener Browser: DF_CHROME=Pfad"""
import sys,http.server,threading,functools,re,os,glob
from playwright.sync_api import sync_playwright
OUT=os.environ.get('DF_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'out');os.makedirs(OUT,exist_ok=True)
# Auf dem Mac rechnet die echte Grafikkarte, sonst die langsame Software-Ausgabe
GPU=['--use-angle=metal','--ignore-gpu-blocklist'] if sys.platform=='darwin' and not os.environ.get('DF_SOFT') else ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']
# Neuester schon vorhandener Testbrowser, falls Playwright gerade einen anderen erwartet
if sys.platform=='darwin' and not os.environ.get('DF_CHROME'):
    c=sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell')))
    if c:os.environ['DF_CHROME']=c[-1]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
class Game:
    def __init__(s,w=390,h=800,root=None,tips=False,reduce=False):s.tips,s.red=tips,reduce;s.w,s.h=w,h;s.root=root or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    def __enter__(s):
        s.srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=s.root));threading.Thread(target=s.srv.serve_forever,daemon=True).start()
        src=open(s.root+'/game.js').read()
        src,n=re.subn(r'bar\.rd\.render\(bar\.sn, bar\.cam\)','(window.__cam&&(bar.cam.clearViewOffset(),bar.cam.position.set(...window.__cam[0]),bar.cam.lookAt(...window.__cam[1])),window.__r&&bar.rd.render(bar.sn,bar.cam))',src);assert n==2,'render-Aufruf in game.js nicht gefunden'
        i=src.rindex('}');src=src[:i]+'\nwindow.__ev=c=>eval(c);\n}'
        s.pw=sync_playwright().start();s.b=s.pw.chromium.launch(executable_path=os.environ.get('DF_CHROME') or None,args=GPU)
        s.errors=[];g=s.p=s.b.new_page(viewport={'width':s.w,'height':s.h},has_touch=True,reduced_motion='reduce' if s.red else 'no-preference');g.set_default_timeout(60000)
        g.on('pageerror',lambda e:s.errors.append(str(e)+(e.stack or '')[:400]));g.on('console',lambda m:s.errors.append(m.text[:300]) if m.type in('warning','error') and 'GL Driver' not in m.text and 'ERR_FAILED' not in m.text else 0)
        g.add_init_script("let q=[],now=0,id=0;window.requestAnimationFrame=f=>{q.push(f);return ++id};window.__tick=(sec,r)=>{const n=Math.max(1,Math.round(sec*60));for(let i=0;i<n;i++){now+=1000/60;window.__r=r&&i==n-1;const a=q;q=[];a.forEach(f=>f(now))}}")
        if not s.tips:g.add_init_script("try{localStorage.setItem('deckelflug-tipp','1')}catch(e){}")
        g.route('**/*googleapis*/**',lambda r:r.abort());g.route('**/game.js*',lambda r:r.fulfill(body=src,content_type='text/javascript'))
        g.goto(f'http://127.0.0.1:{s.srv.server_port}/index.html');g.wait_for_function("!document.getElementById('start').disabled",polling=200);s.step(.5);return s
    def __exit__(s,*a):
        s.b.close();s.pw.stop();s.srv.shutdown()
    def step(s,sec=1/60):s.p.evaluate('v=>__tick(v,false)',sec)
    def js(s,c):return s.p.evaluate('c=>__ev(c)',c)
    def shot(s,path):s.p.evaluate('__tick(1/60,true)');s.p.screenshot(path=path)
    def cam(s,pos,look=None):s.p.evaluate('v=>{window.__cam=v}',[pos,look] if pos else None)
    def start(s,mode=1,lvl=1,extras=0):
        if s.p.is_visible('#local'):s.p.click('#local')
        s.p.click(f'#mode [data-v="{mode}"]');s.p.click('#optb')
        for k,v in(('lvl',lvl),('extras',extras)):s.p.click(f'#{k} [data-v="{v}"]')
        s.p.click('#pgopt .head button')
        s.p.click('#start');s.step(.1)
    def wait_turn(s,maxs=60,halt=()):
        """Spult bis zum nächsten eigenen Schuss ('a') oder zum Spielende ('n'). Karten, Wertung und Verteilen bestätigt es selbst,
        außer der Abschnitt steht in halt: dann kommt sein Name zurück."""
        for _ in range(int(maxs*4)):
            s.step(.25)
            if s.p.is_visible('#note'):return 'n'
            if s.js('ready()'):return 'a'
            k=s.js('G.akt')
            if k in halt:return k
            s.tippe()
        raise TimeoutError(s.js('G.akt+phase'))
    def tippe(s):
        for q in('.karte:not(:disabled)','#akok:not(:disabled)'):
            if s.p.is_visible(q):s.p.locator(q).first.dispatch_event('click');return True
    def pull(s,dx,dy,hold=False):
        c=s.js('spot()');m=s.p.mouse;m.move(c['x'],c['y']);m.down();m.move(c['x']+dx/2,c['y']+dy/2);m.move(c['x']+dx,c['y']+dy)
        if not hold:s.step(.3);m.up();s.step(.05)
    def release(s):s.p.mouse.up();s.step(.05)
