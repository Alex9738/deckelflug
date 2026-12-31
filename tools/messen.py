"""Messwerte der Großen Runde mit echter Uhr: python messen.py <Spieler> [lag] [jitter] [netz]   (netz = öffentlicher Vermittler)
Alle spielen eine ganze Partie. Seite 0 zeichnet, die anderen zeichnen nicht, sonst misst man nur die Grafikkarte dieses Rechners."""
import sys,json,random
from tisch import *
N=int(sys.argv[1]);LAG=int(sys.argv[2]) if len(sys.argv)>2 else 0;JIT=int(sys.argv[3]) if len(sys.argv)>3 else 0;NETZ='netz' in sys.argv
if N>16:WS+='window.DF_MAX=%d;'%N;import tisch;tisch.WS=WS
random.seed(3)
with Tisch(N,LAG,JIT,echt=True,netz=NETZ) as t:
    for i in range(1,N):t.js(i,'bar.rd.render=()=>{}')
    t.spiel('runde');time.sleep(1)
    t.js(0,"(()=>{window.__f=[];let l=performance.now();const f=n=>{__f.push(n-l);l=n;requestAnimationFrame(f)};requestAnimationFrame(f)})()")
    # Abstand zwischen zwei Ständen, während Korken fliegen, auf einer Seite, die nicht rechnet
    t.js(N-1,"(()=>{window.__g=[];let n=R.n,l=0;setInterval(()=>{if(!R)return;const f=R.g.state().ph=='flug',u=performance.now();if(R.n!=n){if(f&&l)__g.push(u-l);n=R.n;l=f?u:0}},5)})()")
    w0=[t.js(i,'window.__ws.slice()') for i in range(N)];t0=time.time();fehl=0;k=[-1]*N
    while not t.js(0,'!!R.over'):
        assert time.time()-t0<400,'endet nicht'
        for i in range(N):
            s=t.js(i,"R?JSON.stringify([R.g.state().ph,R.g.state().r*2+R.g.state().v]):'[0,0]'");ph,w=json.loads(s)
            if ph=='ziel' and k[i]!=w and random.random()<.3:
                k[i]=w;m=t.P[i].mouse;m.move(200,520);m.down();m.move(200+random.uniform(-70,70),520+random.uniform(50,150));m.up()
        time.sleep(.15)
    d=time.time()-t0;w=[[b-a for a,b in zip(w0[i],t.js(i,'window.__ws.slice()'))] for i in range(N)];b=t.boss().index(True)
    f=sorted(t.js(0,'__f'));g=sorted(t.js(N-1,'__g')) or [0];q=lambda a,x:a[min(len(a)-1,int(len(a)*x))]
    m=lambda j:sum(x[j] for i,x in enumerate(w) if i!=b)/max(1,N-1)
    try:t.warte(lambda:all(t.js(i,'!!(R&&R.over)') for i in range(N)),'Ergebnis überall',5) # die anderen sehen es eine Übertragung später
    except AssertionError as e:t.err.append(str(e))
    r=[t.js(i,'JSON.stringify(R&&R.over)') for i in range(N)]
    print(json.dumps({'spieler':N,'lag':LAG,'netz':NETZ,'dauer_s':round(d),'fps':round(1000*len(f)/sum(f)),'bild_95_ms':round(q(f,.95),1),'stand_median_ms':round(q(g,.5)),'stand_95_ms':round(q(g,.95)),
        'rechner_sendet_kB_s':round(w[b][1]/d/1000,2),'rechner_pakete_s':round(w[b][0]/d,1),'mitspieler_sendet_kB_s':round(m(1)/d/1000,2),'jeder_empfaengt_kB_s':round(m(3)/d/1000,2),'jeder_empfaengt_pakete_s':round(m(2)/d,1),'vermittler_verteilt_kB_s':round(sum(x[3] for x in w)/d/1000,1),'partie_empfang_kB':round(m(3)/1000),'gleiches_ergebnis':len(set(r))==1,'fehler':t.err[:2]},ensure_ascii=False))
