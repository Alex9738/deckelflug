"""Rundgang: alle fünf Spiele nacheinander mit denselben Leuten, dazwischen zurück in die Lobby. Prüft Aufräumen und Zeichenaufwand.
python runde.py [Breite] [Höhe]"""
import sys
from tisch import *
W,HH=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (390,800)
with Tisch(2,w=W,h=HH) as t:
    t.tick(.5);t.bild(0,f'r{W}_lobby');base=t.js(0,'[bar.blobs.length,bar.rd.info.memory.geometries,bar.rd.info.memory.textures,bar.sn.children.length]')
    for runde in range(2):
        for g in('curling','turm','golf','kellner'):
            t.spiel(g);t.tick(4);t.bild(0,f'r{W}_{g}')
            if not runde:
                # Dieser Browser zeichnet hier genau ein Bild
                i=t.js(0,'(()=>{const i=bar.rd.info;i.autoReset=false;i.reset();bar.rd.render(bar.sn,bar.cam);const r=[i.render.calls,i.render.triangles];i.autoReset=true;return r})()');print(g,'Zeichenaufrufe',i[0],'Dreiecke',i[1])
            t.P[0].click('#gmenu');t.tick(.2);t.P[0].get_by_role('button',name='Spiel beenden').click();t.warte(lambda:all(t.js(i,'!R') for i in(0,1)),'beendet')
        n=t.js(0,'[bar.blobs.length,bar.rd.info.memory.geometries,bar.rd.info.memory.textures,bar.sn.children.length]');print('Runde',runde+1,'Schatten/Formen/Texturen/Teile:',base,'->',n)
        if not runde:erst=n
    assert n[0]==base[0] and n[3]==base[3],'Reste in der Szene';assert n[1]<=erst[1]+2 and n[2]<=erst[2]+2,'Speicher wächst'
    # Danach Deckelflug online starten
    t.P[0].click('#ongames .card:nth-child(1)');t.tick(.3);t.P[0].click('#onstart');t.warte(lambda:all(t.js(i,'!!net.run&&!R') for i in(0,1)),'Deckelflug startet');t.tick(3);t.bild(0,f'r{W}_deckelflug')
    i=t.js(0,'(()=>{const i=bar.rd.info;i.autoReset=false;i.reset();bar.rd.render(bar.sn,bar.cam);const r=[i.render.calls,i.render.triangles];i.autoReset=true;return r})()');print('deckelflug Zeichenaufrufe',i[0],'Dreiecke',i[1])
    assert not t.err,t.err;print('gut')
