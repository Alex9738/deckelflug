"""Handy-Messung mit echter Uhr. Ändert nichts am Spiel, hängt sich nur von außen an.
python handy_messen.py chrome [cpu …]       klassisch solo, Große Runde 8 und 16, je Drosselung (Standard 4 6)
python handy_messen.py stufen [plätze]      Bildzeit und Zeichenaufwand jeder Grafikstufe einzeln (0 = klassisch), Drosselung 4-fach
python handy_messen.py laden                was wann geladen wird, klassisch und Lobby
python handy_messen.py kontext              Grafik-Kontext verlieren und zurückholen, vorher/nachher als Bild in tools/out
python handy_messen.py server <port>        Server für Safari im Simulator, Befehle: curl --data-binary 'JS-Ausdruck' 127.0.0.1:<port>/js
                                            (nach dem Neuladen geht der erste Befehl verloren, dann eine leere 0 vorausschicken)
Werte vom Mac: Der Prozessor ist gedrosselt, die Grafikkarte nicht. Über echte Handys beweist das nichts."""
import sys,json,time,os,threading,http.server,functools,gzip,queue,itertools,subprocess
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
# Zählt an der WebGL-Schnittstelle mit: Aufrufe samt Schattendurchgang (renderer.info lässt ihn aus), Dreiecke, belegter Grafikspeicher.
SONDE=r"""(()=>{const M=window.__m={f:[],js:[],c:[],d:[],lang:[],tex:0,buf:0,rb:0,n:0,ein:0};let calls=0,tri=0;
for(const K of [window.WebGL2RenderingContext,window.WebGLRenderingContext]){if(!K)continue;const P=K.prototype,w=(n,f)=>{const o=P[n];if(o)P[n]=function(...a){f(this,a);return o.apply(this,a)}};
const z=(m,n,i=1)=>{calls++;tri+=(m==4?n/3:m==5||m==6?n-2:0)*i};
w('drawElements',(g,a)=>z(a[0],a[1]));w('drawArrays',(g,a)=>z(a[0],a[2]));w('drawElementsInstanced',(g,a)=>z(a[0],a[1],a[4]));w('drawArraysInstanced',(g,a)=>z(a[0],a[2],a[3]));
let akt=0;const S=new WeakMap,B={},bin=g=>S.get(g)||(S.set(g,{}),S.get(g));
w('activeTexture',(g,a)=>akt=a[0]);w('bindTexture',(g,a)=>bin(g)[akt+'/'+a[0]]=a[1]);
const T=(g,t)=>bin(g)[akt+'/'+(t>=0x8515&&t<=0x851a?0x8513:t)];
const setz=(t,k,b)=>{if(!t)return;t.__b=t.__b||{};if(!t.__n){t.__n=1;M.n++}M.tex+=b-(t.__b[k]||0);t.__b[k]=b};
w('texImage2D',(g,a)=>{const l=a[1];let W,H,ty;if(a.length>6){W=a[3];H=a[4];ty=a[7]}else{const s=a[5]||{};W=s.videoWidth||s.width||0;H=s.height||0;ty=a[4]}
 const t=T(g,a[0]),b=W*H*(ty==0x1406?16:ty==0x140b||ty==0x8d61?8:4);setz(t,a[0]+'.'+l,b);if(t&&!l){t.__g=[W,H];if(b>1e6)(M.gross=M.gross||[]).push([W,H,Math.round(b/1e4)/100])}});
w('generateMipmap',(g,a)=>{const t=T(g,a[0]);if(t&&t.__b){let s=0;for(const k in t.__b)if(k.endsWith('.0'))s+=t.__b[k];setz(t,'mip',s/3)}});
w('deleteTexture',(g,a)=>{const t=a[0];if(t&&t.__b){for(const k in t.__b)M.tex-=t.__b[k];t.__b=null;t.__n=0;M.n--}});
w('bindBuffer',(g,a)=>B[a[0]]=a[1]);w('bufferData',(g,a)=>{const b=B[a[0]],n=a[1]?.byteLength??a[1]??0;if(b){M.buf+=n-(b.__b||0);b.__b=n}});w('deleteBuffer',(g,a)=>{if(a[0]&&a[0].__b){M.buf-=a[0].__b;a[0].__b=0}});
let rb;w('bindRenderbuffer',(g,a)=>rb=a[1]);const R=(W,H,s)=>{if(rb){M.rb+=W*H*4*(s||1)-(rb.__b||0);rb.__b=W*H*4*(s||1)}};w('renderbufferStorage',(g,a)=>R(a[2],a[3]));w('renderbufferStorageMultisample',(g,a)=>R(a[3],a[4],a[1]));w('deleteRenderbuffer',(g,a)=>{if(a[0]&&a[0].__b){M.rb-=a[0].__b;a[0].__b=0}})}
const raf=requestAnimationFrame.bind(window);let l=0;window.requestAnimationFrame=f=>raf(n=>{const a=performance.now();calls=tri=0;f(n);if(M.ein){if(l)M.f.push(n-l);M.js.push(performance.now()-a);M.c.push(calls);M.d.push(tri)}l=n});
M.start=()=>{M.f=[];M.js=[];M.c=[];M.d=[];M.lang=[];l=0;M.ein=1};
M.stand=()=>{M.ein=0;const q=(a,x)=>{a=a.slice().sort((p,q)=>p-q);return a.length?Math.round(a[Math.min(a.length-1,a.length*x|0)]*10)/10:null},f=M.f,s=f.reduce((a,b)=>a+b,0);
return{fps:Math.round(1e4*f.length/s)/10,bild_ms:q(f,.5),bild95:q(f,.95),laengster:q(f,1),ueber50:f.filter(x=>x>50).length,ueber100:f.filter(x=>x>100).length,js_ms:q(M.js,.5),js95:q(M.js,.95),aufrufe:q(M.c,.5),aufrufe_max:q(M.c,1),dreiecke:q(M.d,.5),dreiecke_max:q(M.d,1),tex_MB:Math.round(M.tex/1e5)/10,texturen:M.n,geo_MB:Math.round(M.buf/1e5)/10,tiefe_MB:Math.round(M.rb/1e5)/10,heap_MB:performance.memory?Math.round(performance.memory.usedJSHeapSize/1e6):null,sek:Math.round(s/100)/10}};
try{localStorage.setItem('deckelflug-tipp','1')}catch(e){}
addEventListener('error',e=>(M.err=M.err||[]).push(String(e.message)))})();"""
# Spielt mit: zieht am Korken, sobald man dran ist. In der Seite, damit es auch im Simulator läuft.
SPIELT=r"""(()=>{const c=document.getElementById('c'),ev=(n,x,y)=>c.dispatchEvent(new PointerEvent(n,{clientX:x,clientY:y,pointerId:7,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,button:0,buttons:n=='pointerup'?0:1}));let zu=0,k='';
const s=(x,y,dx,dy)=>{zu=1;c.setPointerCapture=()=>{};ev('pointerdown',x,y);let i=0;const t=setInterval(()=>{i++;ev('pointermove',x+dx*i/12,y+dy*i/12);if(i>14){clearInterval(t);ev('pointerup',x+dx,y+dy);setTimeout(()=>zu=0,300)}},30)};
window.__auto=setInterval(()=>{if(zu)return;try{if(__ev('!!R')){const g=__ev('R.g.state()'),w=g.r*2+g.v;if(g.ph=='ziel'&&k!=w){k=w;s(innerWidth/2,innerHeight*.65,(Math.random()-.5)*100,90)}}
else{if(!document.getElementById('note').hidden)return void document.getElementById('ok').click();if(__ev('ready()')){const p=__ev('spot()');s(p.x,p.y,(Math.random()-.5)*30,85+Math.random()*20)}}}catch(e){}},250)})()"""
def quelle():
    s=open(ROOT+'/game.js').read();i=s.rindex('}');return s[:i]+'\nwindow.__ev=c=>eval(c);\n}'
class S(http.server.SimpleHTTPRequestHandler):  # packt wie GitHub Pages: Text und .bin ja, Bilder nein
    protocol_version='HTTP/1.1'
    def log_message(s,*a):pass
    def aus(s,b,typ,zip=True):
        s.send_response(200);s.send_header('Content-Type',typ);s.send_header('Cache-Control','no-store')
        if zip:b=gzip.compress(b,6);s.send_header('Content-Encoding','gzip')
        s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
    def do_GET(s):
        p=s.path.split('?')[0]
        if p=='/hol':
            try:s.aus(json.dumps(s.server.auf.get(timeout=20)).encode(),'application/json',False)
            except queue.Empty:s.aus(b'null','application/json',False)
            return
        f=s.translate_path(p)
        if os.path.isdir(f):f+='/index.html'
        if not os.path.isfile(f):return s.send_error(404)
        b=open(f,'rb').read()
        if f.endswith('/game.js'):b=quelle().encode()
        if f.endswith('index.html') and s.server.fern:
            port=s.server.fern
            b=b.replace(b'<head>',('<head><script>window.DF_BROKER=["ws://127.0.0.1:%d/mqtt"];'%(port+1)+SONDE+"(async()=>{for(;;)try{const a=await(await fetch('/hol')).json();if(!a)continue;let r;try{r=await(0,eval)(a[1])}catch(e){r='FEHLER '+e}await fetch('/da',{method:'POST',body:JSON.stringify([a[0],r===undefined?null:r])})}catch(e){await new Promise(r=>setTimeout(r,500))}})()</script>").encode(),1)
        s.aus(b,s.guess_type(f),not f.endswith(('.webp','.png','.woff2')))
    def do_POST(s):
        b=s.rfile.read(int(s.headers['Content-Length'])).decode()
        if s.path=='/da':n,r=json.loads(b);s.server.erg[n]=r;return s.aus(b'ok','text/plain',False)
        n=next(s.server.nr);s.server.auf.put([n,b]);e=time.time()+90
        while n not in s.server.erg and time.time()<e:time.sleep(.05)
        s.aus((json.dumps(s.server.erg.pop(n,'keine Antwort'),ensure_ascii=False)+'\n').encode(),'application/json',False)
def server(port=0,fern=0):
    v=http.server.ThreadingHTTPServer(('127.0.0.1',port),functools.partial(S,directory=ROOT));v.auf,v.erg,v.nr,v.fern=queue.Queue(),{},itertools.count(),fern;return v
def broker(port):
    b=subprocess.Popen(['node',ROOT+'/tools/broker.js',str(port),'0','0'],stdout=subprocess.PIPE,text=True);b.stdout.readline();return b
class Handy:
    def __init__(s,cpu=4,quer=False):s.cpu,s.quer=cpu,quer
    def __enter__(s):
        from play import GPU
        from playwright.sync_api import sync_playwright
        s.srv=server();threading.Thread(target=s.srv.serve_forever,daemon=True).start();s.bp=20000+os.getpid()%20000;s.br=broker(s.bp)
        s.pw=sync_playwright().start();s.b=s.pw.chromium.launch(executable_path=os.environ.get('DF_CHROME') or None,args=GPU+['--enable-precise-memory-info'])
        w,h=(844,390) if s.quer else (390,844)
        s.k=s.b.new_context(viewport={'width':w,'height':h},screen={'width':w,'height':h},device_scale_factor=3,is_mobile=True,has_touch=True,user_agent=UA)
        s.p=s.k.new_page();s.p.set_default_timeout(120000);s.err=[];s.netz=[];s.t0=time.time()
        s.p.on('pageerror',lambda e:s.err.append(str(e)));s.p.on('response',lambda r:s.netz.append((round(time.time()-s.t0,2),r.url.split('/',3)[3].split('?')[0],int(r.headers.get('content-length') or 0))))
        s.p.add_init_script(f"window.DF_BROKER=['ws://127.0.0.1:{s.bp}/mqtt'];"+SONDE)
        c=s.k.new_cdp_session(s.p);c.send('Emulation.setTouchEmulationEnabled',{'enabled':True,'maxTouchPoints':5});c.send('Emulation.setCPUThrottlingRate',{'rate':s.cpu});s.c=c
        s.t0=time.time();s.p.goto(f'http://127.0.0.1:{s.srv.server_port}/index.html');s.menue=time.time()-s.t0
        s.p.wait_for_function("window.__ev&&!document.getElementById('start').disabled",polling=50);s.bereit=time.time()-s.t0;return s
    def __exit__(s,*a):
        try:s.b.close();s.pw.stop()
        finally:s.srv.shutdown();s.br.kill()
    def ev(s,c):return s.p.evaluate('c=>__ev(c)',c)
    def messe(s,sek):s.p.evaluate('__m.start()');time.sleep(sek);return s.p.evaluate('__m.stand()')
    def klassisch(s):
        if s.p.is_visible('#local'):s.p.click('#local')
        s.p.click('#mode [data-v="0"]');s.p.evaluate('__m.start()');s.p.click('#start')
    def runde(s,n):
        s.p.fill('#onn','Test');s.p.click('#ongo');s.p.wait_for_function("__ev('!!net&&net.in')",polling=50)
        s.ev(f'zahl({n});lobbySend()');s.p.wait_for_function("__ev('GAST.every(n=>leib[n])')",polling=100)
        s.p.evaluate('__m.start()');s.p.click('#onstart');s.p.wait_for_function("__ev('!!R')",polling=50)
def last():return round(os.getloadavg()[0],1)
def ruhe():  # andere Arbeit auf dem Mac abwarten, höchstens 2 Minuten
    e=time.time()+120
    while last()>5 and time.time()<e:time.sleep(5)
def fall(n,cpu):
    ruhe()
    with Handy(cpu) as h:
        a={'fall':'klassisch' if not n else f'runde{n}','cpu':cpu,'last':last(),'bereit_s':round(h.bereit,1),'stufe_start':h.ev('qs')}
        h.runde(n) if n else h.klassisch()
        h.p.evaluate(SPIELT);time.sleep(8);b=h.p.evaluate('__m.stand()');a['start_laengster_ms'],a['start_ueber100']=b['laengster'],b['ueber100']
        a['stufe_8s']=h.ev('qs');time.sleep(14);a['stufe_22s']=h.ev('qs');a.update(h.messe(15));a['stufe_ende']=h.ev('qs');a['pixel']=h.p.evaluate("(c=>[c.width,c.height])(document.getElementById('c'))");a['fehler']=h.err[:2]
        h.p.screenshot(path=f"{ROOT}/tools/out/hm_{a['fall']}_{cpu}.png");print(json.dumps(a,ensure_ascii=False),flush=True)
if __name__=='__main__':
    w=sys.argv[1] if len(sys.argv)>1 else 'chrome';os.makedirs(ROOT+'/tools/out',exist_ok=True)
    if w=='chrome':
        for cpu in [int(x) for x in sys.argv[2:]] or [4,6]:
            for n in(0,8,16):fall(n,cpu)
    elif w=='stufen':
        n=int(sys.argv[2]) if len(sys.argv)>2 else 0
        with Handy(4) as h:
            h.runde(n) if n else h.klassisch()
            h.p.evaluate(SPIELT);time.sleep(6)
            for q in range(4):
                h.ev(f'level({q});lock=true');time.sleep(4);r=h.messe(6);print(json.dumps({'plaetze':n,'stufe':q,**{k:r[k] for k in('fps','bild_ms','bild95','js_ms','js95','aufrufe','dreiecke','tex_MB','tiefe_MB')},'pixel':h.p.evaluate("(c=>c.width+'x'+c.height)(document.getElementById('c'))")}),flush=True)
    elif w=='laden':
        for lob in(0,1):
            with Handy(4) as h:
                a=len(h.netz);t=h.bereit
                if lob:h.runde(8)
                else:h.klassisch()
                time.sleep(6);print('Lobby' if lob else 'Klassisch','bereit nach',round(t,1),'s');sum1=sum(b for x,_,b in h.netz if x<=t)
                for x in h.netz:print('  ',*x)
                print('  bis bereit',round(sum1/1e6,2),'MB, danach',round((sum(b for *_,b in h.netz)-sum1)/1e6,2),'MB')
    elif w=='kontext':
        for n in(0,8):
            with Handy(1) as h:
                h.runde(n) if n else h.klassisch()
                time.sleep(5);z='__ev("JSON.stringify([lost,paused,qs])")';h.p.screenshot(path=f'{ROOT}/tools/out/hm_kontext{n}_vor.png')
                h.p.evaluate("window.__x=__ev('bar.rd').getContext().getExtension('WEBGL_lose_context');__x.loseContext()");time.sleep(2);print(n,'verloren',h.p.evaluate(z));h.p.screenshot(path=f'{ROOT}/tools/out/hm_kontext{n}_weg.png')
                t=time.time();h.p.evaluate('__x.restoreContext()');time.sleep(3);r=h.messe(3);print(n,'zurück',h.p.evaluate(z),'Bilder/s',r['fps'],'Aufrufe',r['aufrufe'],'Fehler',h.err[:3],'GL',h.ev('bar.rd.getContext().getError()'));h.p.screenshot(path=f'{ROOT}/tools/out/hm_kontext{n}_nach.png')
    elif w=='server':
        import signal;signal.signal(signal.SIGTERM,lambda *a:sys.exit());port=int(sys.argv[2]);b=broker(port+1);v=server(port,port);print('bereit',port,flush=True)
        try:v.serve_forever()
        finally:b.kill()
    else:print(__doc__)
