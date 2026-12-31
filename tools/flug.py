"""Ein Wurf der Großen Runde als Bilderfolge: python flug.py <Name> [Plätze] [Art 0/1] [Kraft 0…1] [Breite] [Höhe]
Zeigt Überblick, Ziehen, Schnippen, Flug und Ergebnis, Bilder in tools/out/<Name>_*.png"""
import sys
from tisch import *
A=sys.argv[1:]+['']*6;N=A[0];n=int(A[1] or 8);art=int(A[2] or 0);kr=float(A[3] or .55);w=int(A[4] or 390);h=int(A[5] or 800)
with Tisch(1,w=w,h=h) as t:
    p=t.P[0];t.js(0,'zahl(%d)'%n);t.spiel('runde');F=[]
    def foto(k):p.evaluate('__tick(1/60,true)');f=f'{OUT}/{N}_{k}.png';p.screenshot(path=f);F.append(f)
    t.tick(3.2);foto('1')
    if art:p.click('.wurfart')
    L=min(max(min(w,h)*.42,110),190)*kr+6
    x,y=w/2,h*.6;p.mouse.move(x,y);p.mouse.down()
    for i in range(12):p.mouse.move(x-L*.12*i/11,y+L*i/11);t.tick(.05)
    t.tick(.8);foto('2');p.mouse.up();k=0
    while t.js(0,'R.g.state().ph')!='flug' and k<400:t.tick(.05,.05);k+=1
    print('Flug beginnt',t.err[:3])
    for i,s in enumerate((.03,.12,.25,.3,.35,.4,.5,.7)):t.tick(s,.02);foto(str(3+i))
    k=0
    while t.js(0,'R.g.state().ph')=='flug' and k<400:t.tick(.05,.05);k+=1
    print('Flug zu Ende nach',round(k*.05,1),'s');t.tick(.3);foto('z');print(t.js(0,'JSON.stringify([bar.rd.info.render.calls,bar.rd.info.render.triangles])'),t.err[:4])
    import subprocess;subprocess.run(['python3',os.path.dirname(os.path.abspath(__file__))+'/bogen.py',f'{OUT}/{N}.png','6']+F)
