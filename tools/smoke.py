import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from play import Game
with Game() as g:
    g.start();k=g.wait_turn();n=0
    for i in range(14):
        while k=='n' and not g.js('!!G.over'):g.p.click('#ok');k=g.wait_turn()
        if g.js('!!G.over'):break
        g.pull(i%3-1,96+i%5);k=g.wait_turn();n+=1
    print('Schüsse',n,'Stand',g.js('G.left'),'Runde',g.js('G.round'),'Fehler',g.errors)
    g.shot('/tmp/smoke.png')
