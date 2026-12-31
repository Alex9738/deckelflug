"""Misst Verzögerung und Verlust zwischen zwei Browsern: python3 tools/netz.py [lokal|0|1|2] [Sekunden=20] [Byte=300] [ms=100]
0..2 = öffentlicher Vermittler aus net.js. Verschickt werden nur Zufallszeichen in einem Wegwerf-Raum."""
import subprocess,time,os,sys,threading,http.server,functools,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from play import GPU
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));arg=lambda i,d:sys.argv[i] if len(sys.argv)>i else d
wo,dauer,byte,ms=arg(1,'lokal'),float(arg(2,20)),int(arg(3,300)),int(arg(4,100));port=18700+os.getpid()%200
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
    def do_GET(s):
        if s.path!='/leer':return super().do_GET()
        s.send_response(200);s.send_header('content-type','text/html');s.end_headers();s.wfile.write(b'<script src="mqtt.min.js"></script><script src="net.js"></script>')
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
br=None
if wo=='lokal':br=subprocess.Popen(['node',ROOT+'/tools/broker.js',str(port)],stdout=subprocess.PIPE,text=True);br.stdout.readline()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('DF_CHROME') or None,args=GPU);P=[];link=None
    for n in 'ab':
        g=b.new_context().new_page();g.on('console',lambda m,n=n:print(n,m.text))
        if br:g.add_init_script(f"window.DF_BROKER=['ws://127.0.0.1:{port}/mqtt']")
        g.goto(f'http://127.0.0.1:{srv.server_port}/leer')
        link=g.evaluate("""async([l,n,w,byte,ms])=>{window.L=[];window.R=[];const m=(m)=>{if(m.to){const i=m.i;(m.f?L:R).push(performance.now()-m.t)}else if(m.p!=null)o.send({to:1,t:m.t,f:m.f},m.f)};
          if(!l&&w!='lokal')l=0;const at=l?DFNet.parse(l):w=='lokal'?null:DFNet.parse('#spiel-'+w+DFNet.id()+DFNet.id().slice(0,4)+DFNet.id()+DFNet.id()+DFNet.id().slice(0,6));
          window.o=await DFNet.open(at,n,{msg:m,state:on=>console.log('Verbindung '+on)});window.k=[0,0];return o.link}""",[link,n,wo,byte,ms]);P.append(g)
    a=P[0]
    a.evaluate("([byte,ms])=>{const x='x'.repeat(byte);let i=0;window.iv=setInterval(()=>{const f=++i%5>0;k[f?0:1]++;o.send({p:x,t:performance.now(),f},f)},ms)}",[byte,ms])
    time.sleep(dauer);a.evaluate('clearInterval(iv)');time.sleep(2)
    q=lambda v,x:round(sorted(v)[min(len(v)-1,int(len(v)*x))]) if v else None
    for name,v,n in(('schnell',a.evaluate('L'),a.evaluate('k[0]')),('sicher',a.evaluate('R'),a.evaluate('k[1]'))):
        print(f'{wo} {byte} Byte alle {ms} ms, {name}: {len(v)}/{n} zurück, hin und zurück Mitte {q(v,.5)} ms, 95 % {q(v,.95)} ms, höchstens {q(v,1)} ms')
finally:
    if br:br.kill()
