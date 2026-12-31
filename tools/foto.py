"""Fotos aus festen Kameras, zum Vergleichen vor und nach Änderungen: python foto.py <ordner> [spielart …]
Spielt allein mit Computergästen, je Spielart eine Spielansicht (Handy) und mehrere Nahaufnahmen. Bilder in tools/out/<ordner>."""
import sys,os
from tisch import *
ORD=sys.argv[1];os.makedirs(f'{OUT}/{ORD}',exist_ok=True)
# Name: (Plätze, Sekunden bis zum Foto, {Kamera: (Ort, Blickziel, Öffnung)})
K={
 'runde':(8,4,{'gast':((30,75,-40),(0,45,-150),34),'nah':((25,58,-92),(0,52,-150),22),'tisch':((60,60,60),(0,0,-40),40),'raum':((0,70,190),(0,35,-150),60)}),
 'letzter':(8,4,{}),
}
for w in sys.argv[2:] or K:
    id,_,n2=w.partition(':');n,sek,kam=K[id];n=int(n2 or n) # runde:16 = mit 16 Plätzen
    with Tisch(1,w=390,h=800) as t:
        t.js(0,'zahl(%d)'%n)
        t.spiel(id);t.tick(sek)
        def foto(name):t.P[0].evaluate('__tick(1/60,true)');t.P[0].screenshot(path=f'{OUT}/{ORD}/{id}{n}_{name}.png')
        foto('spiel')
        # Zielkamera: ziehen und halten, dann loslassen und dem Korken nach
        m=t.P[0].mouse;m.move(200,520);m.down();m.move(200,560);m.move(200,615);t.tick(1.2);foto('ziel');m.move(255,600);t.tick(1);foto('ziel2');m.up()
        def bis(f,x=30):
            while not t.js(0,f):
                t.tick(.1);x-=.1;assert x>0,f
        bis("R.g.state().ph=='flug'");t.tick(1.6);foto('flug');bis("R.g.state().ph!='flug'");t.tick(.8);foto('liegt')
        if t.js(0,"R.g.state().ph")=='ziel':bis("R.g.state().ph=='zahl'",60);t.tick(1.3);foto('zahl')
        t.P[0].set_viewport_size({'width':1000,'height':700});t.P[0].add_style_tag(content='.rname,.gui,#gtip,#gchips,#gtop,#toast{visibility:hidden!important}')
        for k,(o,b,f) in kam.items():
            t.P[0].evaluate('v=>{window.__cam=v}',[o,b,f]);t.tick(.05);foto(k)
        t.P[0].evaluate('window.__cam=null');foto('spielmac')
        print(id,n,t.js(0,'JSON.stringify([bar.rd.info.render.calls,bar.rd.info.render.triangles])'),t.err)
