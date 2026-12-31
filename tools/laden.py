"""Ladezeit bei langsamem Netz und Prozessor sowie das automatische Herunterregeln der Grafik: python laden.py"""
import time,gzip,os
from tisch import *
class Z(H):  # wie GitHub Pages: gepackt ausliefern
    def do_GET(s):
        f=s.translate_path(s.path.split('?')[0])
        if not os.path.isfile(f):return super().do_GET()
        b=gzip.compress(open(f,'rb').read(),6);s.send_response(200);s.send_header('Content-Type',s.guess_type(f));s.send_header('Content-Encoding','gzip');s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Z,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('DF_CHROME') or None,args=GPU)
    for name,mbit,ping,cpu in(('WLAN',50,20,1),('LTE',12,60,4),('schwaches 4G',4,100,4),('3G',1.6,150,6)):
        p=b.new_context(viewport={'width':390,'height':800},has_touch=True).new_page();c=p.context.new_cdp_session(p);c.send('Network.enable')
        c.send('Network.emulateNetworkConditions',{'offline':False,'latency':ping,'downloadThroughput':mbit*125000,'uploadThroughput':mbit*60000});c.send('Emulation.setCPUThrottlingRate',{'rate':cpu})
        t=time.time();p.goto(f'http://127.0.0.1:{srv.server_port}/',wait_until='commit');p.wait_for_selector('#onn',state='visible',timeout=120000);a=time.time()-t
        p.wait_for_function("!document.getElementById('start').disabled",timeout=180000);print(f'{name} ({mbit} Mbit/s, Prozessor 1/{cpu}): Menü nach {a:.1f} s, spielbereit nach {time.time()-t:.1f} s');p.close()
    b.close()
# Langsame Uhr vortäuschen: 25 Bilder/s, da muss die Grafik stufenweise herunter
with Tisch(8) as t:
    t.spiel('runde');a=t.js(0,'[qs,bar.rd.getPixelRatio()]')
    for _ in range(12):t.P[0].evaluate("(()=>{for(let i=0;i<60;i++){__tick(1/60,false);}})()")
    m=t.js(0,'qs');t.js(0,'for(let i=0;i<900;i++)perf(.04)');z=t.js(0,'[qs,bar.rd.getPixelRatio()]');print('Grafikstufe: Start',a,'bei 60 Bildern/s',m,'bei 25 Bildern/s',z);assert z[0]>m;assert not t.err,t.err
