"""Rundgang: alle Spielarten zweimal nacheinander mit denselben Leuten, dazwischen zurück in die Lobby. Prüft Aufräumen und Zeichenaufwand.
python runde.py [Breite] [Höhe]"""
import sys
from tisch import *
# Ohne die vier Korken der Partie im Startbild und ohne die Leute am Tisch, die wechseln
STAND='[bar.blobs.filter(b=>{let o=b[0];if(!o.parent)return false;while(o&&!men.some(m=>m&&m.g==o))o=o.parent;return !o}).length-caps.length,bar.rd.info.memory.geometries,bar.rd.info.memory.textures,bar.sn.children.length-caps.length-men.filter(Boolean).length]'
RUNDEN=int(sys.argv[3]) if len(sys.argv)>3 else 2
W,HH=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (390,800)
with Tisch(2,w=W,h=HH) as t:
    t.tick(.5);t.bild(0,f'r{W}_lobby');base=t.js(0,STAND)
    for runde in range(RUNDEN):
        for g in t.js(0,'DFGames.list.map(d=>d.id)'):
            t.spiel(g);t.tick(4);t.bild(0,f'r{W}_{g}')
            if not runde:
                # Dieser Browser zeichnet hier genau ein Bild
                i=t.js(0,'(()=>{const i=bar.rd.info;i.autoReset=false;i.reset();bar.rd.render(bar.sn,bar.cam);const r=[i.render.calls,i.render.triangles];i.autoReset=true;return r})()');print(g,'Zeichenaufrufe',i[0],'Dreiecke',i[1])
            t.menue();t.P[0].get_by_role('button',name='Spiel beenden').click();t.warte(lambda:all(t.js(i,'!R&&!net.run') for i in(0,1)),'beendet')
        n=t.js(0,STAND);print('Runde',runde+1,'Schatten/Formen/Texturen/Teile:',base,'->',n)
        if not runde:erst=n
    assert n[0]==base[0] and n[3]==base[3],'Reste in der Szene';assert n[1]<=erst[1]+4 and n[2]<=erst[2]+12,'Speicher wächst' # je nach Gast schwanken die Bilder um etwa 10
    assert not t.err,t.err;print('gut')
