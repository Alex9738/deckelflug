"""QR-Code in der Lobby und Zurufe in beiden Spielarten: python tools/zuruf.py"""
from tisch import *
with Tisch(3) as t:
    t.P[0].click('#onqr');t.tick(.2);t.bild(0,'lobby_qr')
    assert t.js(0,'einladung()')==t.link,t.js(0,'einladung()')
    open(OUT+'/lobby_qr.txt','w').write(t.link);t.P[0].click('#onqr')
    assert all(not t.P[i].is_visible('#ruf') for i in range(3)),'Knopf schon in der Lobby'
    for art in ('deckel','runde'):
        t.spiel(art);t.tick(4);time.sleep(.5)
        t.P[1].click('#ruf');t.bild(1,art+'_wahl');t.P[1].click('#rufe button:nth-child(2)');t.P[1].evaluate("__ev('say({m:\"emo\",i:99});say({m:\"emo\",i:\"<b>\"});say({m:\"emo\",i:3});0')")
        t.tick(.3);time.sleep(.3)
        for i in range(3):assert t.P[i].inner_text('#blasen')=='Ben: Stark!',t.P[i].inner_text('#blasen')
        if art=='runde':assert not any(t.P[i].is_visible('#put') and t.js(i,"!$('dock').classList.contains('off')") for i in range(3)),'Knöpfe des klassischen Spiels liegen noch da'
        t.bild(0,art+'_ruf');time.sleep(3);assert t.P[0].inner_text('#blasen')==''
        t.P[0].evaluate("__ev('heim?.();0')") if art=='runde' else None
        if art=='deckel':t.js(0,'ende()');t.warte(lambda:all(t.js(i,'!net.run') for i in range(3)),'zurück in der Lobby');assert not any(t.P[i].is_visible('#akt') or t.P[i].is_visible('#pkt') for i in range(3)),'Karten des klassischen Spiels liegen noch da'
    assert not t.err,t.err;print('gut')
