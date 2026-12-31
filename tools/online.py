"""Online-Test: 3 getrennte Browser am lokalen Vermittler. python3 tools/online.py"""
import sys,subprocess,time,random,json;sys.path.insert(0,'tools')
from play import Game,OUT
# python3 tools/online.py [Zufallszahl=3] [Flaschen=2] [Port=18099]
arg=lambda i,d:int(sys.argv[i]) if len(sys.argv)>i else d
random.seed(arg(1,3));PORT=arg(3,18099)
br=subprocess.Popen(['node','tools/broker.js',str(PORT)],stdout=subprocess.PIPE,text=True);print('Vermittler',br.stdout.readline().strip())
INIT=f"window.DF_BROKER=['ws://127.0.0.1:{PORT}/mqtt'];"
try:
  with Game() as g:
    base=f'http://127.0.0.1:{g.srv.server_port}/index.html';src=None
    def mk(url,name):
        p=g.b.new_context(viewport={'width':390,'height':800},has_touch=True).new_page();p.set_default_timeout(30000)
        p.on('pageerror',lambda e:g.errors.append(name+': '+str(e)+(e.stack or '')[:500]));p.on('console',lambda m:g.errors.append(name+': '+m.text[:300]) if m.type=='error' and 'GL Driver' not in m.text else 0)
        p.add_init_script(INIT+RAF);p.route('**/game.js',lambda r:r.fulfill(body=SRC,content_type='text/javascript'))
        p.goto(url);p.wait_for_function("window.__ev&&!document.getElementById('start').disabled",polling=200);return p
    import re
    SRC=open('game.js').read();SRC=re.sub(r'bar\.rd\.render\(bar\.sn, bar\.cam\)','(window.__r&&bar.rd.render(bar.sn,bar.cam))',SRC);i=SRC.rindex('}');SRC=SRC[:i]+'\nwindow.__ev=c=>eval(c);\n}'
    RAF="let q=[],now=0,id=0;window.requestAnimationFrame=f=>{q.push(f);return ++id};window.__tick=(sec,r)=>{const n=Math.max(1,Math.round(sec*60));for(let i=0;i<n;i++){now+=1000/60;window.__r=r&&i==n-1;const a=q;q=[];a.forEach(f=>f(now))}};try{localStorage.setItem('deckelflug-tipp','1')}catch(e){}"
    ev=lambda p,c:p.evaluate('c=>__ev(c)',c)
    def snap(p,f):p.evaluate('__tick(1/60,true)');p.screenshot(path=f)
    A=mk(base,'A');A.click('#onb');A.fill('#onn','Alex');snap(A,OUT+'/o0.png');A.click('#ongo');A.wait_for_selector('#onroom:not([hidden])')
    link=ev(A,"location.href");print('Link',link)
    P=[A]
    for n in ('Ben','Cem'):
        p=mk(link,n);assert p.is_visible('#pgnet'),'Einladung öffnet Lobby nicht';p.fill('#onn',n)
        if n=='Ben':snap(p,OUT+'/o1.png')
        p.click('#ongo');p.wait_for_selector('#onroom:not([hidden])');P.append(p)
    time.sleep(1);snap(A,OUT+'/o2.png');snap(P[2],OUT+'/o3.png')
    # Cem wechselt ins andere Team und zurück
    print('Teams',ev(A,"JSON.stringify(net.players.map(p=>[p.name,p.k]))"))
    ev(A,f'S.num={arg(2,2)}');A.click('#onstart')
    def tick(s):
        for p in P:p.evaluate('v=>__tick(v,false)',s)
        time.sleep(.02)
    st=lambda p:ev(p,"JSON.stringify({l:G&&G.left,s:G&&G.shot,f:G&&G.first,r:G&&G.round,o:G&&G.over,c:caps.map(c=>[c.st,Math.round(c.x),Math.round(c.z)])})")
    # Vergleicht erst, wenn alle Nachrichten angekommen sein können: höchstens 3 s, danach ist es eine echte Abweichung
    def gleich():
        end=time.time()+3
        while 1:
            tick(.1);s=[st(q) for q in P]
            if len(set(s))==1 or time.time()>end:return s
            time.sleep(.03)
    shots=0;who={}
    dead=rel=False
    idle=0
    for _ in range(4000):
        tick(.1);idle+=1
        if idle>500:
            print('HÄNGT nach Schuss',shots,*[ev(q,"JSON.stringify({me:myName(),phase,seqn,s:G.shot,r:G.round,far:far(),boss:boss()==myId,host:amHost(),own:seat(),ai:isAI(),trans:!!trans,q:net.q.length,note:!$('note').hidden,ok:$('ok').disabled,setup:!$('setup').hidden,cur:cur&&cur.st,live:net.players.map(p=>[p.name,live(p.id)])})") for q in P],sep='\n ');g.errors.append('hängt');break
        act=None
        if shots>=5 and not rel:
            for q in P:
                if ev(q,"ready()"):
                    rel=True;nm=ev(q,"myName()");vor=st(P[0] if P[0]!=q else P[1]);q.reload();q.wait_for_function("window.__ev&&!document.getElementById('start').disabled",polling=200)
                    assert q.is_visible('#pgnet');q.click('#ongo')
                    for _ in range(60):
                        tick(.1);time.sleep(.05)
                    print('Neu geladen:',nm,'gleicher Stand',len({st(x) for x in P})==1,'am Zug',[ev(x,"ready()") for x in P])
        for p in P:
            if ev(p,"!$('note').hidden&&!$('ok').disabled"):
                s=gleich()
                if len(set(s))!=1:print('ABWEICHUNG Fenster',s);g.errors.append('Abweichung')
                if shots<4 or ev(p,"!!G.over"):
                    [snap(q,OUT+f'/n{i}.png') for i,q in enumerate(P)]
                if ev(p,"!!G.over"):act='over';break
                p.click('#ok');act='x';break
            if ev(p,"ready()"):
                s=gleich()
                if len(set(s))!=1:print('ABWEICHUNG',shots,*s,sep='\n ');g.errors.append('Abweichung')
                n=ev(p,"who()");who[n]=who.get(n,0)+1
                assert n==ev(p,"myName()"),(n,ev(p,"myName()"))
                c=ev(p,"spot()");m=p.mouse;m.move(c['x'],c['y']);m.down();dy=random.randint(75,115);dx=random.randint(-9,9);m.move(c['x']+dx/2,c['y']+dy/2);m.move(c['x']+dx,c['y']+dy);p.evaluate('__tick(.3,false)');time.sleep(.3);tick(.1)
                if shots==1:[snap(q,OUT+f'/a{i}.png') for i,q in enumerate(P)]
                m.up();shots+=1;act='x';tick(.05);break
        if act:idle=0
        if act=='over':break
        if shots==9 and not dead:
            dead=True;P.pop(2).close();print('Cem ist weg')
    print('Schüsse',shots,who,'Ende',st(A),'Modus',ev(A,'S.mode'));print('Fehler',g.errors)
    if act=='over':
        Q=P
        D=mk(link,'Dora');D.fill('#onn','Dora');D.click('#ongo');D.wait_for_selector('#onroom:not([hidden])');P.append(D)
        for q in P[:2]:q.click('#menu2') if q.is_visible('#menu2') else q.click('#note button:last-child');q.click('#onb')
        time.sleep(3.5);snap(A,OUT+'/o4.png');print('Lobby danach',ev(A,"JSON.stringify(net.players.map(p=>[p.name,p.k,live(p.id)]))"))
        A.click('#onstart');time.sleep(.6);tick(2);time.sleep(.4);tick(2)
        print('Neue Partie gleich',len({st(q) for q in P})==1,st(D),ev(D,'S.names+""'),'Menü zu',[not q.is_visible('#setup') for q in P])
        [snap(q,OUT+f'/a{i}.png') for i,q in enumerate(P)]
    print('Fehler',g.errors)
    sys.exit(1 if g.errors or act!='over' else 0)
finally:br.kill()
