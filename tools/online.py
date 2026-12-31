"""Online-Test des klassischen Spiels: mehrere getrennte Browser am lokalen Vermittler.
python3 tools/online.py [Handys=2] [Zufallszahl=1]
Spielt eine ganze Partie über die echten Knöpfe, vergleicht vor jeder Entscheidung den Stand aller Handys und lädt je einmal
beim Zielen, in der Wertung, beim Freibier und beim Verteilen eine Seite neu. Ab 3 Handys geht mittendrin jemand ganz."""
import random,json
from tisch import *
N=int(sys.argv[1]) if len(sys.argv)>1 else 2;random.seed(int(sys.argv[2]) if len(sys.argv)>2 else 1)
STAND="JSON.stringify(G&&{nr:G.nr,akt:G.akt,r:G.r,w:G.w,ok:G.ok,jok:G.jok,teil:G.teil,dran:G.akt=='ziel'&&[G.dran.team,G.dran.spieler,G.dran.korken],c:caps.map(c=>[c.st,Math.round(c.x),Math.round(c.z)])})"
with Tisch(N) as t:
    P=t.P;alle=lambda:range(len(P))
    def gleich(wo):
        # höchstens 3 s auf Nachrichten warten, danach ist es eine echte Abweichung
        e=time.time()+3
        while 1:
            t.tick(.1);s=[t.js(i,STAND) for i in alle()]
            if len(set(s))==1:return
            if time.time()>e:print('ABWEICHUNG',wo,*s,sep='\n ');t.err.append('Abweichung '+wo);return
            time.sleep(.03)
    def drin(i,sel):return P[i].is_visible(sel)
    t.spiel(t.js(0,'DFGames.list[0].id'));t.tick(.5)
    # kürzere Partie: überall 4 statt 7 Schlücke je Flasche
    for i in alle():t.js(i,"(G.r.schluck=4,G.r.flaschen=[[4,4],[4,4]],hud())")
    neu={};schuss=ruhe=0;wer={};weg=False;gesehen={};zeit=False;act=None;letzte=None
    def lade_neu(akt,i):
        neu[akt]=P[i].name;vor=t.js(i,STAND);t.neu(i);t.warte(lambda:t.js(i,'!!G&&!!net.run'),'nach dem Neuladen im Spiel');t.tick(.6);gleich('nach Neuladen in '+akt)
        print('neu geladen in',akt,':',neu[akt],'gleicher Abschnitt',json.loads(vor)['akt'],'->',t.js(i,'G.akt'))
        assert t.js(i,'G.nr')>=json.loads(vor)['nr']
    for _ in range(6000):
        t.tick(.1);ruhe+=1;akt=t.js(0,'G.akt');gesehen[akt]=gesehen.get(akt,0)+1
        if akt!=letzte:letzte=akt;[t.bild(i,f'n{N}_{akt}{i}') for i in (0,1)] if gesehen[akt]==1 else 0
        if ruhe>600:print('HÄNGT',[t.js(i,"JSON.stringify({akt:G.akt,phase,seqn,nr:G.nr,boss:boss()==myId,host:amHost(),dran:G.dran,trans:!!trans,q:net.q.length,ok:G.ok})") for i in alle()],sep='\n ');t.err.append('hängt');break
        if akt=='ende' and all(drin(i,'#note') for i in alle()):gleich('Ende');act='over';break
        if akt in('wertung','joker','verteilen') and akt not in neu and t.js(0,'G.akt')==akt:
            lade_neu(akt,(len(neu)+1)%len(P));ruhe=0;continue
        if N>2 and schuss>=9 and not weg and akt=='ziel':
            weg=True;x=P.pop(2);x.close();print(x.name,'ist weg');continue
        for i in alle():
            if t.js(i,'ready()'):
                gleich('vor Schuss %d'%schuss)
                if not t.js(i,'ready()'):break
                n=t.js(i,'who()');wer[n]=wer.get(n,0)+1;assert n==t.js(i,'myName()'),(n,t.js(i,'myName()'))
                if schuss>=3 and 'ziel' not in neu:lade_neu('ziel',i);break
                p=P[i];c=t.js(i,'spot()');m=p.mouse;m.move(c['x'],c['y']);m.down();dx,dy=random.randint(-7,7),random.randint(84,100)
                m.move(c['x']+dx/2,c['y']+dy/2);m.move(c['x']+dx,c['y']+dy);t.tick(.3)
                if schuss==1:[t.bild(j,f'n{N}_zug{j}') for j in (0,1)]
                m.up();schuss+=1;ruhe=0;t.tick(.05);break
            k=None
            if drin(i,'.karte:not(:disabled)'):k='.karte:not(:disabled)'
            elif akt=='wertung' and drin(i,'.jok:not(:disabled)') and ('joker' not in neu or random.random()<.3):k='.jok:not(:disabled)'
            elif akt=='verteilen' and drin(i,'.fla:not(:disabled)') and random.random()<.4:k='.fla:not(:disabled)'
            elif drin(i,'#akok:not(:disabled)'):
                if akt=='wertung' and schuss>4 and not zeit:zeit=t.js(0,'G.nr') # einmal drückt niemand: Die Zeit muss reichen
                if zeit==t.js(0,'G.nr') and akt=='wertung':continue
                k='#akok:not(:disabled)'
            if k:
                gleich('vor '+akt) if akt!='wertung' else 0
                if drin(i,k):P[i].locator(k).first.dispatch_event('click');ruhe=0;t.tick(.05)
                break
    print('Handys',N,'Schüsse',schuss,wer,'Runden',t.js(0,'G.r.runde+1'),'Abschnitte',gesehen,'neu geladen',neu,'ohne Tippen',bool(zeit))
    if act!='over' or set(neu)<{'ziel','wertung','verteilen'}:t.err.append('Partie nicht zu Ende oder nicht überall neu geladen')
    if 'joker' not in neu:t.err.append('kein Freibier gespielt')
    if act=='over':
        [t.bild(i,f'n{N}_sieg{i}') for i in (0,1)]
        P[0].click('#nm');t.warte(lambda:all(t.js(i,'!net.run') for i in alle()),'zurück in der Lobby')
        t.dazu('Dora');t.tick(1);t.P[0].click('#ongames .card:nth-child(1)');t.warte(lambda:t.js(len(P)-1,'net.g')=='deckel','Wahl');P[0].click('#onstart') # zu fünft schlägt die Lobby die Große Runde vor
        try:t.warte(lambda:all(t.js(i,'!!G&&!!net.run') for i in alle()),'neue Partie')
        except AssertionError:print([t.js(i,"JSON.stringify({me:myName(),g:!!G,run:net.run,seats:net.seats,p:net.players,host:amHost(),setup:!$('setup').hidden,s:$('onstart').disabled})") for i in alle()]);t.bild(0,'n_fehl');raise
        t.tick(2);gleich('neue Partie');print('neue Partie mit Dora',t.js(len(P)-1,'S.names+""'))
    print('Fehler',t.err);sys.exit(1 if t.err else 0)
