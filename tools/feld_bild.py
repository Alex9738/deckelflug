"""Bilder der Matte und der umgedrehten Korken: tools/.venv/bin/python tools/feld_bild.py   Ergebnis in tools/out/feld_*.png
Solange index.html und game.js feld.js noch nicht kennen, setzt dieses Skript die Datei, die Maße und die Korken-Option beim Laden ein."""
import sys,os,re,base64
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import play
from play import Game,OUT
from playwright.sync_api import Page
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
goto=Page.goto;route=Page.route
def spiel(r):
    # Spielcode von play.py, dazu Maße aus DFFeld und Korken umgedreht
    def f(rt):
        class R:
            def fulfill(s,body,**k):
                body=body.replace('  W.edge =','  if(window.DFFeld){const m=DFFeld.MASS;Object.assign(W,{HX:m.HX,HZ:m.HZ,GZ:m.FLASCHE_Z,BX:m.FLASCHE_X,BR:m.FLASCHE_R,R:m.R})}\n  W.edge =',1)
                body=re.sub(r'm: bar\.cap\(k\)','m: bar.cap(k, true)',body)
                rt.fulfill(body=body,**k)
        r(R())
    return f
Page.route=lambda s,u,h,**k:route(s,u,spiel(h) if 'game.js' in str(u) else h,**k)
def start(s,url,**k):
    html=open(ROOT+'/index.html').read()
    if 'feld.js' not in html:html=html.replace('<script src="bar.js','<script src="feld.js"></script><script src="bar.js',1)
    route(s,'**/index.html',lambda r:r.fulfill(body=html,content_type='text/html'));return goto(s,url,**k)
Page.goto=start
if __name__=='__main__':
    with Game() as g:
        d=g.p.evaluate("()=>{const c=document.createElement('canvas');c.width=700;c.height=2100;DFFeld.male(c.getContext('2d'),700,2100);return c.toDataURL()}")
        open(OUT+'/feld_flach.png','wb').write(base64.b64decode(d.split(',')[1]))
        g.p.add_style_tag(content='#say,#toast{visibility:hidden!important}');g.start(mode=0,num=2);g.wait_turn();g.js('G.obs=[]');g.step(6);g.shot(OUT+'/feld_ziel.png')
        g.js('top_=1');g.step(2);g.shot(OUT+'/feld_oben.png');g.js('top_=0')
        # Korken verteilen und aus der Nähe ansehen
        print('Korken',g.js('caps.length'),'Aufrufe und Dreiecke',g.js('JSON.stringify([bar.rd.info.render.calls,bar.rd.info.render.triangles])'))
        g.js("caps.forEach((c,i)=>{const p=[[-5,-40],[4,-58],[1,-88],[-9,-46]][i%4];c.st='go';c.x=p[0];c.z=p[1];c.y=0;c.rx=0})")
        g.step(.05);g.cam([0,26,-8],[0,0,-52]);g.shot(OUT+'/feld_korken.png')
        g.cam([0,30,-128],[0,0,-60]);g.shot(OUT+'/feld_besitzer.png')
        # Handansicht der Gegenseite, vergrößert: nur die Matte ohne Bedienung
        g.p.add_style_tag(content='button,#toast{visibility:hidden!important}');g.p.set_viewport_size({'width':1000,'height':900})
        g.js("caps.forEach((c,i)=>{const p=[[-5,40],[4,58],[1,88],[-16,46]][i%4];c.x=p[0];c.z=p[1]})");g.step(.1)
        g.cam([-26,62,-165],[-6,0,-10]);g.shot(OUT+'/feld_ziel_rot.png')
        g.cam([0,17,30],[0,0,48]);g.shot(OUT+'/feld_korken_nah.png')
        # Dreiecksrichtung: bei geschlossener Form mit Außenseiten nach außen ist der Rauminhalt positiv, die Normalen zeigen mit
        print('Rauminhalt, falsche Normalen',g.js("[true,false].map(o=>{const m=bar.cap(0,o),G=m.geometry,p=G.attributes.position,n=G.attributes.normal,x=G.index.array;bar.sn.remove(m);let v=0,f=0;for(let i=0;i<x.length;i+=3){const a=V().fromBufferAttribute(p,x[i]),b=V().fromBufferAttribute(p,x[i+1]),c=V().fromBufferAttribute(p,x[i+2]);v+=a.dot(b.clone().cross(c))/6;const q=b.sub(a).cross(c.sub(a));if(q.length()>1e-6&&q.dot(V().fromBufferAttribute(n,x[i]))<-1e-9)f++}return [v.toFixed(1),f]})"))
        print('Fehler',g.errors)
