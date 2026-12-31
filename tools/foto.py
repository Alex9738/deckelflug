"""Fotos aus festen Kameras, zum Vergleichen vor und nach Änderungen: python foto.py <ordner> [spiel …]
Spielt allein mit Computergästen, je Spiel eine Spielansicht (Handy) und mehrere Nahaufnahmen. Bilder in tools/out/<ordner>."""
import sys,os
from tisch import *
ORD=sys.argv[1];os.makedirs(f'{OUT}/{ORD}',exist_ok=True)
# Name: (Plätze, Sekunden bis zum Foto, {Kamera: (Ort, Blickziel, Öffnung)})
K={
 'runde':(8,4,{'gast':((30,75,-40),(0,45,-150),34),'nah':((25,58,-92),(0,52,-150),22),'tisch':((60,60,60),(0,0,-40),40),'raum':((0,70,190),(0,35,-150),60)}),
 'curling':(4,4,{'nah':((40,30,140),(0,2,90),36),'bahn':((60,45,-40),(0,2,-110),40),'raum':((0,70,230),(0,30,-150),60)}),
 'turm':(4,4,{'nah':((50,45,70),(0,25,0),34),'gast':((25,60,-50),(0,50,-150),36),'raum':((0,80,210),(0,30,-150),60)}),
 'golf':(4,5,{'nah':((45,35,70),(0,5,0),38),'tief':((0,18,90),(0,10,0),46),'raum':((80,70,140),(0,5,-10),55)}),
 'kellner':(4,6,{'nah':((25,28,30),(0,6,0),40),'tief':((0,24,90),(0,8,0),46),'raum':((70,70,120),(0,5,0),55)}),
}
for id in sys.argv[2:] or K:
    n,sek,kam=K[id]
    with Tisch(1,w=390,h=800) as t:
        if id=='runde':t.js(0,'zahl(%d)'%n)
        t.spiel(id);t.tick(sek)
        def foto(name):t.P[0].evaluate('__tick(1/60,true)');t.P[0].screenshot(path=f'{OUT}/{ORD}/{id}_{name}.png')
        foto('spiel')
        t.P[0].set_viewport_size({'width':1000,'height':700});t.P[0].add_style_tag(content='.rname,.gui,#gtip,#gchips,#gtop,#toast{visibility:hidden!important}')
        for k,(o,b,f) in kam.items():
            t.P[0].evaluate('v=>{window.__cam=v}',[o,b,f]);t.tick(.05);foto(k)
        t.P[0].evaluate('window.__cam=null');foto('spielmac')
        print(id,t.js(0,'JSON.stringify([bar.rd.info.render.calls,bar.rd.info.render.triangles])'),t.err)
