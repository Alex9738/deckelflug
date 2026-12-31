"""Spielfelder von Minigolf (wg0..wg2) und Kellner-Chaos (saal): Puppenstuben mit eingerechnetem Licht.
   blender -b --factory-startup -P stuben.py -- wg0 vorschau   |   -- wg0 backen 2048 96     danach: python3 packe.py wg0
1 Einheit = 10 cm. Die Maße der Hindernisse müssen zu ZIMMER in spiele/golf.js und TISCH/WAND in spiele/kellner.js passen."""
import sys,os,math,random
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bau
bau.E=.1;bau.HELL=.5
from bau import *
E=.1;A=sys.argv[sys.argv.index('--')+1:];WAS=A[0];PI=math.pi;random.seed(7+len(WAS)*3+ord(WAS[-1]));R=random.uniform;s=neu();dreh0=dreh;B=lambda n:os.path.join(OUT,n)
G='raum'
def dreh(gr,m,pr,*a,**k):
    # Offene Scheiben (Teppich, Belag) sollen nach oben zeigen, sonst löscht 'sichtbar' sie
    return dreh0(gr,m,pr[::-1] if pr[0][0]==0 and pr[-1][0]>0 else pr,*a,**k)
s.world.node_tree.nodes['Background'].inputs[0].default_value=(.10,.085,.075,1)
memo={}
def L(c,rough=.45,metal=0,fleck=.18,sc=.8,coat=0,bump=0):
    k=(c,rough,metal,coat,bump)
    if k not in memo:memo[k]=lack('l'+str(len(memo)),c,rough,metal,fleck,sc,coat,bump)
    return memo[k]
def stoff(c,sc=26,st=.5):
    k='st'+c
    if k not in memo:
        q=N(k);v=q.pos();a=q.rausch(v,1.1,5);w=q.rausch(v,sc,3,.7)
        q.setz(Base_Color=q.misch(1,c,q.rampe(q.mathe('ADD',q.mathe('MULTIPLY',a,.5),q.mathe('MULTIPLY',w,.5)),(.3,.55),(.7,1.18)),'MULTIPLY'),Roughness=.95,Sheen_Weight=.08);q.bump(w,st,.02);memo[k]=q.m
    return memo[k]
def fliese(c1,c2,g=.62):
    q=N('fliese');v=q.pos();b=q.n('TexChecker',{'Vector':v,'Color1':lin(c1),'Color2':lin(c2),'Scale':1/g});o=q.n('TexBrick',{'Vector':v,'Color1':(0,0,0,1),'Color2':(0,0,0,1),'Mortar':(1,1,1,1),'Scale':1,'Mortar Size':.012,'Mortar Smooth':.2,'Brick Width':g,'Row Height':g});o.offset=0
    r=q.rausch(v,.7,6,.6);f=q.rausch(v,9,4)
    q.setz(Base_Color=q.misch(o.outputs[1],q.misch(1,b.outputs[0],q.rampe(q.mathe('ADD',q.mathe('MULTIPLY',r,.6),q.mathe('MULTIPLY',f,.4)),(.3,.72),(.7,1.08)),'MULTIPLY'),'#6d665c'),Roughness=q.misch(o.outputs[1],q.rampe(r,(.3,.16),(.7,.42)),(.9,.9,.9,1)));q.bump(q.mathe('SUBTRACT',1,o.outputs[1]),.5,.02);return q.m
def karo(c):
    q=N('karo'+c);v=q.pos();s1=q.n('SeparateXYZ',{0:v.outputs[0]});F=lambda o,n,b,w=0:q.mathe('LESS_THAN',q.mathe('FRACT',q.mathe('ADD',q.mathe('MULTIPLY',o,n),w)),b)
    x,y=s1.outputs[0],q.mathe('ADD',s1.outputs[1],q.mathe('MULTIPLY',s1.outputs[2],.8));w=q.rausch(v,60,2)
    col=q.misch(q.mathe('MULTIPLY',F(x,2.6,.42),.55),c,'#0c0a0c');col=q.misch(q.mathe('MULTIPLY',F(y,2.6,.42),.55),col,'#0c0a0c');col=q.misch(q.mathe('MULTIPLY',F(x,2.6,.07,.32),.75),col,'#f0e6d0');col=q.misch(q.mathe('MULTIPLY',F(y,2.6,.07,.32),.75),col,'#f0e6d0')
    q.setz(Base_Color=q.misch(1,col,q.rampe(w,(.3,.7),(.7,1.15)),'MULTIPLY'),Roughness=.97,Sheen_Weight=.08);q.bump(w,.6,.03);return q.m
dunkel=holz('nuss','#23120a','#5e3518',0,.42,.1,.12);nussY=holz('nussY','#23120a','#5e3518',2,.42,.1,.12);nussZ=holz('nussZ','#23120a','#5e3518',1,.42,.1,.12)
eicheX=holz('eicheX','#7a4c26','#c08c55',0,.45,0,.12);eicheY=holz('eicheY','#7a4c26','#c08c55',2,.45,0,.12);eicheZ=holz('eicheZ','#7a4c26','#c08c55',1,.45,0,.12)
weiss=L('#e6dfd0',.42);stahl=L('#b8bcc0',.28,1);messing=L('#c08a3a',.25,1);schwarz=L('#0d0c0d',.5);pappe=L('#a87a48',.85,0,.25,1.2,0,.2);rotB=L('#b3202c',.3,0,.05);bflasche=L('#3a1a08',.08,0,.1,.8,1);gflasche=L('#123d1e',.08,0,.1,.8,1)
# ---------- Rohbau
def rohbau(wand,sockel,boden,front=4,hinten=15):
    if boden=='diele':
        d=[holz(f'diele{i}',a,b,1,.38,.12,.10,1,.35) for i,(a,b) in enumerate([('#5a3418','#9c6b3c')])]
        x=-64
        while x<64:
            z=-130-R(0,18)
            while z<130:
                l=R(16,30);a,b=max(z,-130),min(z+l,130)
                if b-a>.3:kiste(G,d[0],2.96,.6,b-a-.03,x+1.5,-.32+R(-.012,.012),(a+b)/2,.05,(0,0,0),1)
                z+=l
            x+=3
    elif boden=='fliese':kiste(G,fliese('#d9cfba','#50756c'),128,.6,260,0,-.3,0,0)
    W=putz('wand',wand,.22);kr=L(sockel,.5)
    def w(x,z,a,c,h):
        kiste(G,W,a,h,c,x,h/2,z,.06);kiste(G,kr,a+.7,.7,c+.7,x,h+.3,z,.2);kiste(G,kr,a+.5,1.5,c+.5,x,.75,z,.15);kiste(G,kr,a+.7,.3,c+.7,x,1.6,z,.12)
    w(-64,0,3,260,8);w(64,0,3,260,8);w(0,-130,131,3,hinten);w(0,130,131,3,front);return w
def bildR(x,y,z,b,h,c):
    kiste(G,dunkel,b,h,.6,x,y,z,.12);kiste(G,L('#e8e0cf',.8),b-1.1,h-1.1,.3,x,y,z+.25,.02);k=N('bild%d'%(x*7));v=k.pos((1,1,1));n=k.rausch(v,1.6,2,.4,1.5);k.setz(Base_Color=k.rampe(n,(.3,c[0]),(.46,c[1]),(.56,c[2]),(.7,c[3])),Roughness=.25);kiste(G,k.m,b-3,h-3,.3,x,y,z+.35,.02)
def girlande(z,y=13.4):
    F=['#ffcf7a','#ff7a5a','#8fd0ff','#ffd890','#a8f0a0'];P0=[]
    for i in range(61):
        u=i/60;x=-60+120*u;yy=y-1.6*abs(math.sin(u*PI*5));P0.append((x,yy,z))
        if i%3==1:dreh(G,leucht('gl'+F[i//3%5],F[i//3%5],14),[(0,-.7),(.32,-.45),(.36,-.1),(.15,.15),(0,.15)],x,yy-.1,z,8)
    schlauch(G,schwarz,P0,.07,5)
# ---------- Gegenstände
def becher(x,z,y=0,liegt=None,m=None):
    pr=[(0,.05),(.36,.05),(.4,0),(.5,1.2),(.55,1.22),(.53,1.26),(.47,1.2),(.37,.1),(0,.1)]
    dreh(G,m or rotB,pr,x,y+(.52 if liegt is not None else 0),z,18,(PI/2,liegt,0) if liegt is not None else (0,0,0))
def flasche(x,z,y=0,m=None,k=1,liegt=None):
    pr=[(0,0),(.36,0),(.4,.08),(.4,1.45),(.34,1.7),(.17,2.0),(.15,2.45),(.18,2.47),(.18,2.6),(0,2.6)];pr=[(r*k,h*k) for r,h in pr];ro=(PI/2,liegt,0) if liegt is not None else (0,0,0)
    dreh(G,m or bflasche,pr,x,y+(.4*k if liegt is not None else 0),z,14,ro)
    if liegt is None:dreh(G,L('#d8c9a0',.7),[(.41*k,.45*k),(.415*k,.5*k),(.415*k,1.2*k),(.41*k,1.25*k)],x,y,z,14)
def konfetti(n=170):
    C=[L(c,.6) for c in('#d8a020','#b3202c','#2458b8','#2f8a4a','#d8d0c0')]
    for i in range(n):
        x,z=R(-60,60),R(-126,126);kiste(G,C[i%5],R(.25,.5),.03,R(.25,.5),x,.03,z,0,(0,R(0,3),0))
def sneaker(x,z,y,ry,c):
    m=L(c,.7);so=L('#ddd6c8',.6);q=math.cos(ry),math.sin(ry);O=lambda a,b:(x+a*q[0]+b*q[1],z-a*q[1]+b*q[0])
    bm=bmesh.new();Rg=[];n=14
    for t,b,h in((-1.5,.42,.95),(-1.3,.5,1.05),(-.7,.5,.98),(-.1,.5,.72),(.5,.56,.52),(1.0,.52,.4),(1.35,.3,.24)):
        Rg.append([bm.verts.new(P(math.cos(a)*b,.18+max(0,math.sin(a))*h,t)) for a in(i/n*math.tau for i in range(n))])
    for p,r in zip(Rg,Rg[1:]):
        for i in range(n):bm.faces.new((p[i],p[(i+1)%n],r[(i+1)%n],r[i]))
    bm.faces.new(Rg[0]);bm.faces.new(Rg[-1]);obj(fertig(bm),m,G,(x,y,z),(0,ry,0),180);kiste(G,so,1.08,.24,3,x,y+.12,z,.1,(0,ry,0))
    X,Z=O(0,-.95);dreh(G,L('#1a1614',.95),[(0,.02),(.33,0),(.36,.03)],X,y+1.13,Z,12)
    for i in range(3):X,Z=O(0,-.25+i*.28);kiste(G,so,.55,.05,.09,X,y+.98-i*.12,Z,.02,(0,ry,0))
def regal(x,z,b,t,h):
    kiste(G,eicheZ,b,.5,t,x,h-.25,z,.1);kiste(G,eicheZ,b,.5,t,x,.6,z,.1);kiste(G,eicheZ,b-.4,.4,t-.6,x,h*.52,z,.06)
    n=max(2,round(t/10))
    for i in range(n+1):kiste(G,eicheY,b,h-.6,.5,x,h/2,z-t/2+.3+i*(t-.6)/n,.08)
    C=['#8a2430','#2a4a8a','#c8bfb0','#26262a','#2f6a48','#c07a28'];S=1 if x<0 else -1;k=0
    for y in(.85,h*.52+.2):
        for i in range(int(t/2.9)):
            zz=z-t/2+1.6+i*2.9
            if R(0,1)<.88:[sneaker(x+S*(b/2-1.9),zz+d,y,S*PI/2+R(-.1,.1),C[k%6]) for d in(-.62,.62)];k+=1
    for i in range(int(t/7)):
        zz=z-t/2+4+i*7;q=i%4
        if q==0:[sneaker(x+d,zz+R(-.4,.4),h,R(-.3,.3),C[(i+3)%6]) for d in(-1.2,.3)]
        elif q==1:polster(G,stoff('#7a3040'),b*.6,1.6,4.6,x,h+.75,zz,(0,R(-.4,.4),0),.7,.2)
        elif q==2:[flasche(x+R(-2,2),zz+j*1.1-1,h) for j in range(3)];becher(x-1.6,zz+1,h)
        else:kiste(G,L('#c8b48a',.8),3,1.1,4.4,x,h+.55,zz,.05,(0,.2,0));kiste(G,L('#3a5a6a',.8),2.8,.8,4,x+.2,h+1.5,zz,.05,(0,-.15,0))
def kartons(x,z,b,t,h):
    def k(cx,cz,y,a,hh,c,ry=0,auf=0):
        kiste(G,pappe,a,hh,c,cx,y+hh/2,cz,.08,(0,ry,0));kiste(G,L('#c8a878',.35),1.0,.03,c+.04,cx,y+hh+.01,cz,0,(0,ry,0))
        kiste(G,L('#c8a878',.35),1.0,hh*.3,.03,cx,y+hh*.86,cz+c/2+.01,0,(0,ry,0))
        kiste(G,L('#3a3028',.8),2.4,.9,.03,cx-a*.22,y+hh*.45,cz+c/2+.02,0,(0,ry,0))
    k(x-b*.25,z,0,b*.49,h*.55,t*.98);k(x+b*.25,z+t*.14,0,b*.48,h*.5,t*.7);k(x+b*.25,z-t*.36,0,b*.48,h*.62,t*.26);k(x-b*.24,z-.6,h*.55,b*.42,h*.42,t*.66,.12);k(x+b*.24,z+1.2,h*.5,b*.38,h*.3,t*.44,-.2)
    [flasche(x+b*.24+d,z+1+R(-1,1),h*.8) for d in(-1.4,0,1.2)];polster(G,stoff('#38506a'),5,1.2,4,x-b*.24,h*.97+.5,z,(0,.4,0),.55,.2)
def korb(x,z,r):
    m=L('#8a6236',.8,0,.35,3)
    for i in range(11):
        y=.35+i*.82;rr=r*(.86+.14*min(1,i/7));schlauch(G,m,[(x+math.cos(a)*rr*(1+.018*math.sin(a*14+i*PI)),y,z+math.sin(a)*rr*(1+.018*math.sin(a*14+i*PI))) for a in(k/56*math.tau for k in range(57))],.4,6)
    dreh(G,schwarz,[(0,.2),(r*.8,.2),(r*.84,8.4)],x,0,z,24);C=['#8a1c28','#1f3f86','#15151a','#c8952a']
    for i in range(4):
        w=i*1.6+.4;tx,tz=x+math.cos(w)*r*.62,z+math.sin(w)*r*.62;bx,bz=x-math.cos(w)*r*.3,z-math.sin(w)*r*.3;pt=lambda u:(bx+(tx-bx)*u,1+11.5*u,bz+(tz-bz)*u)
        schlauch(G,stoff(C[i]),[pt(u) for u in(.1,.3,.6,.85,.92)],[.25,.55,.85,.62,.2],10);schlauch(G,nussY,[pt(.92),pt(1.02),(tx+.5,13.4,tz),(tx+1.1,13.2,tz),(tx+1.2,12.6,tz)],.17,8)
def pflanze(x,z,r):
    dreh(G,L('#9a5030',.75,0,.3,1.4,0,.3),[(0,0),(r*.66,0),(r*.7,.2),(r*.88,5),(r*.96,5.1),(r*.96,6),(r*.86,6),(r*.8,5.2),(0,5.2)],x,0,z,32);dreh(G,L('#1a100a',1,0,.5,6,0,.8),[(0,5.5),(r*.6,5.4),(r*.84,5.2)],x,0,z,20)
    q=N('blatt%d%d'%(x,z));n=q.rausch(q.pos(),2.2,4);q.setz(Base_Color=q.misch(1,q.rampe(q.insel(),(0,'#143a18'),(.5,'#235a26'),(1,'#3c7a2c')),q.rampe(n,(.3,.7),(.7,1.15)),'MULTIPLY'),Roughness=.32,Subsurface_Weight=.05);m=q.m
    for i in range(26):
        a=i*2.4;u=i/26;le=R(3.2,4.6);hh=7+u*9;out=(1-u*.75)*r*1.15+.5;P1=[(x+math.cos(a)*out*t*t,5.3+(hh-5.3)*t,z+math.sin(a)*out*t*t) for t in(0,.35,.7,1)];schlauch(G,L('#2f5a26',.5),P1,.11,5)
        bm=bmesh.new();ro=[];br=le*.42;ti=-.5-.5*(1-u)
        for j in range(8):
            t=j/7;w=br*math.sin(PI*min(1,t**.7*1.0))*(1-.1*t)+.02;ro.append([bm.verts.new(P(f*w,-.35*le*t*t+abs(f)*w*.35,t*le)) for f in(-1,-.5,0,.5,1)])
        for p,g in zip(ro,ro[1:]):
            for k in range(4):bm.faces.new((p[k],p[k+1],g[k+1],g[k]))
        obj(fertig(bm),m,G,P1[-1],(ti*.6,PI/2-a,0),180)
def lampeSteh(x,z,r):
    dreh(G,schwarz,[(0,0),(r*.8,0),(r*.86,.3),(r*.6,.7),(.3,.8),(.22,1),(.22,15),(0,15)],x,0,z,28);dreh(G,leucht('schirmst','#ffb870',4.5),[(r*.92,12.6),(r*.62,17)],x,0,z,32,glatt=180);lampe(x,14.6,z,'#ffb060',160,14)
    dreh(G,stoff('#c8b89a'),[(0,0),(r-.2,0),(r,.6),(r,3.2),(r-.6,4),(0,4.2)],x,0,z,32,glatt=60)
def theke(x,z,b,t,h):
    k=L('#c8cfc6',.4);S=1
    kiste(G,schwarz,b-1.8,1,t-1,x-.5,.5,z,.1);n=8
    kiste(G,L('#aeb6ac',.5),b-1.4,h-1.8,t-.4,x-.6,(h-.8)/2+.6,z,.1)
    for i in range(n):
        zz=z-t/2+(i+.5)*t/n;kiste(G,k,.35,h-3.6,t/n-.3,x+b/2-1.1,(h-3.6)/2+1.1,zz,.12);kiste(G,k,.35,1.7,t/n-.3,x+b/2-1.1,h-1.75,zz,.12);kiste(G,stahl,.3,.22,3.4,x+b/2-.7,h-1.7,zz,.1);kiste(G,stahl,.3,.22,3.4,x+b/2-.7,h-3.3,zz,.1)
    kiste(G,holz('platte','#4a2c16','#8a5a30',1,.3,.35,.12),b,.9,t,x,h-.45,z,.18)
    zz=z+t*.3;kiste(G,L('#08080a',.06,0,.02,1,1),b-6,.16,14,x,h+.08,zz,.06)
    for dx,dz,r in((-3,-3.6,2.3),(3,-3.6,1.7),(-3,3.4,1.7),(3,3.4,2.4)):
        for q in(.5,.75,1):dreh(G,L('#5a2018',.4),[(r*q-.09,0),(r*q-.09,.03),(r*q,.03),(r*q,0)],x+dx,h+.16,zz+dz,32)
    dreh(G,L('#8a1c22',.2,0,.1,1,1),[(0,0),(2.1,0),(2.3,.2),(2.3,2.6),(2.4,2.7),(2.2,2.75),(2.1,.3),(0,.3)],x-3,h+.2,zz-3.6,30);dreh(G,L('#b0461c',.35,0,.4,5,0,.5),[(0,1.9),(2.15,1.85)],x-3,h+.2,zz-3.6,24);schlauch(G,eicheX,[(x-3.4,h+1.6,zz-3.6),(x-1,h+3.4,zz-2.9),(x+1.5,h+5,zz-2.2)],.17,8)
    dreh(G,stahl,[(0,0),(2,0),(2.6,.7),(2.7,.75),(2.6,.8),(1.95,.12),(0,.12)],x+3,h+.2,zz+3.4,30);schlauch(G,schwarz,[(x+3,h+.9,zz+5.9),(x+3,h+1.1,zz+8),(x+3,h+1.15,zz+10.4)],.28,8)
    zz=z-t*.1;kiste(G,stahl,b-5,.2,13,x,h+.1,zz,.08);kiste(G,L('#3a3c40',.35,1),b-8,.1,7.5,x,h+.22,zz-1.7,.4);[kiste(G,stahl,a,.35,c,x+dx,h+.3,zz-1.7+dz,.12) for a,c,dx,dz in((b-7.4,.3,0,-3.9),(b-7.4,.3,0,3.9),(.3,8,-(b-7.7)/2,0),(.3,8,(b-7.7)/2,0))]
    schlauch(G,stahl,[(x-6.4,h,zz-1.7),(x-6.4,h+3.2,zz-1.7),(x-5.6,h+4.2,zz-1.7),(x-4,h+4.2,zz-1.7),(x-3.2,h+3.4,zz-1.7)],.24,10)
    for i in range(3):dreh(G,weiss,[(0,0),(.9,0),(1.6,.35),(1.65,.42),(.9,.12),(0,.1)],x+1+R(-.3,.3),h+.25+i*.22,zz-2+R(-.3,.3),24)
    for i in range(9):flasche(x-4+(i%3)*2.6+R(-.4,.4),z-t*.33-(i//3)*2.4+R(-.4,.4),h,[bflasche,gflasche,L('#6a0f1c',.08,0,.1,.8,1),gflasche][i%4],1.25)
    for i in range(7):becher(x+R(-5,5),z+t*.12+R(-3,3),h)
    dreh(G,L('#c89a50',.8,0,.3,3),[(0,0),(1.8,0),(2.6,1.3),(2.4,1.3),(1.7,.3),(0,.3)],x+2,h,z-t*.44,26)
    for i in range(16):polster(G,L('#d8a040',.7,0,.3,4),.9,.16,.75,x+2+R(-1.4,1.4),h+.7+R(0,.7),z-t*.44+R(-1.4,1.4),(R(-.6,.6),R(0,3),R(-.6,.6)),.07,.4)
def pizza(x,y,z,k=1):
    kiste(G,L('#b8905a',.85),8.6,.35,8.6,x,y+.18,z,.05,(0,.2,0));kiste(G,L('#c9a878',.85),8.6,.25,8.4,x-.9,y+4.1,z-4.6,.05,(1.25,.2,0))
    q=N('pizza');v=q.pos();n=q.rausch(v,6,4,.6);q.setz(Base_Color=q.rampe(n,(.35,'#8a2410'),(.45,'#d8983a'),(.6,'#e8c26a'),(.72,'#b86a24')),Roughness=.45);q.bump(n,.6,.04);dreh(G,q.m,[(0,.32),(3.2,.3)],x,y+.3,z,32);dreh(G,L('#b0702c',.7,0,.4,5,0,.4),[(3.1,.1),(3.15,.5),(3.5,.62),(3.8,.4),(3.75,.05)],x,y+.3,z,40)
    for i in range(9):a=i*2.4;r=.5+.3*i;dreh(G,L('#8a1c14',.35,0,.3,5),[(0,.08),(.45,.07),(.5,0)],x+math.cos(a)*r,y+.6,z+math.sin(a)*r,14)
def insel(x,z,b,t,h):
    kiste(G,schwarz,b-3,1,t-3,x,.5,z,.1);kiste(G,L('#24485a',.4),b-2,h-1.8,t-2,x,(h-.8)/2+.5,z,.12)
    for i in range(4):
        xx=x-b/2+1+(i+.5)*(b-2)/4;kiste(G,L('#24485a',.4),(b-2)/4-.4,h-3,.3,xx,h/2-.1,z+t/2-.95,.12);kiste(G,messing,2.6,.25,.3,xx,h-2.4,z+t/2-.6,.1)
    kiste(G,L('#cfc8ba',.16,0,.35,.5,.5),b,.9,t,x,h-.45,z,.2);pizza(x-11,h,z-1)
    for i in range(11):becher(x+R(1,16),z+R(-9,9),h)
    for i in range(6):flasche(x+4+i*2.2+R(-.4,.4),z+R(5,9),h,[bflasche,gflasche][i%2],1.2)
    dreh(G,L('#d8d2c4',.15,0,.05,1,.6),[(0,0),(1.6,0),(3.4,1.7),(3.5,1.8),(3.3,1.8),(1.5,.25),(0,.25)],x+10,h,z-4,36);[dreh(G,L(['#c8961c','#a81c18','#5a8a1c'][i%3],.35,0,.2,2),[(0,-.8),(.6,-.6),(.85,0),(.6,.6),(0,.66)],x+10+math.cos(i*1.3)*1.4*(i<5),h+1.4+(i>4)*.8,z-4+math.sin(i*1.3)*1.4*(i<5),16) for i in range(6)]
def kuehl(x,z,b,t,h):
    m=L('#cdd2d2',.25,.4,.08);kiste(G,m,b-.4,h,t-1.4,x,h/2,z-.7,.5,seg=3)
    for y,hh in((h*.31,h*.58),(h*.8,h*.36)):kiste(G,m,b-.6,hh,1.2,x,y,z+t/2-.7,.4,seg=3);kiste(G,stahl,.5,hh*.5,.5,x-b*.38,y,z+t/2+.2,.2)
    for i,c in enumerate(['#c8901c','#a81c2c','#2458b8','#e0d8c4','#2f8a4a']):kiste(G,L(c,.6),R(1.4,2.8),R(1.6,3),.08,x-3+i*2.2,h*.72+R(-3,2),z+t/2-.06,.03,(0,0,R(-.2,.2)))
    kiste(G,pappe,9,4,8,x-2,h+2,z-2,.1,(0,.2,0));dreh(G,L('#5a7a4a',.4),[(0,0),(1.5,0),(1.9,3),(1.6,3),(0,2.6)],x+6,h,z+2,20)
def hocker(x,z,r):
    dreh(G,stahl,[(0,0),(r,0),(r*1.02,.25),(r*.5,.5),(.45,.8),(.4,7.2),(1,7.4),(0,7.4)],x,0,z,28);dreh(G,leder('hl%d%d'%(x,z),'#7a1a20'),[(0,7.3),(r*.95,7.3),(r*1.06,7.6),(r*1.06,8.3),(r*.92,8.8),(0,8.95)],x,0,z,32,glatt=180);dreh(G,stahl,[(r*1.07,7.6),(r*1.1,7.7),(r*1.07,7.85)],x,0,z,32)
    schlauch(G,stahl,[(x+math.cos(a)*r*.75,2.6,z+math.sin(a)*r*.75) for a in(i/20*math.tau for i in range(21))],.14,6)
def sofa(x,z,b,t,h):
    c=stoff('#2c5a50',30,.6);f=stoff('#2c5a50',30,.6)
    for q in(-1,1):
        for r in(-1,1):dreh(G,nussY,[(0,0),(.35,0),(.55,1.6),(0,1.6)],x+q*(b/2-2.5),0,z+r*(t/2-2),12)
    polster(G,c,b,3,t,x,2.9,z,r=.9,bauch=0);polster(G,c,b,h-2.4,4.4,x,1.6+(h-2.4)/2,z+t/2-2.2,r=1.5,bauch=.05)
    for q in(-1,1):polster(G,c,4.6,h*.66-1,t,x+q*(b/2-2.3),1.3+(h*.66-1)/2,z,r=1.7,bauch=.1)
    w=(b-9.4)/3
    for i in range(3):polster(G,f,w-.15,2.6,t-4.6,x-(b-9.4)/2+w*(i+.5),5.2,z-2,(R(-.03,.03),0,0),1.1,.25);polster(G,f,w-.3,5.4,2.6,x-(b-9.4)/2+w*(i+.5),8.2,z+t/2-5.2,(.22,0,0),1.1,.12)
    for dx,cc,r in((-14,'#c8861c',.5),(-10,'#a8303a',-.2),(13.5,'#d8cbb0',-.5)):polster(G,stoff(cc),5,5,1.8,x+dx,8.4,z+1.2,(.45,r,R(-.2,.2)),.85,.5)
    polster(G,stoff('#8a4a5a',18,.9),9,.5,t*.8,x+4,6.8,z-2.5,(0,.12,0),.24,.4);becher(x+9.5,z-4,6.6,.7)
def tisch(x,z,b,t,h):
    kiste(G,dunkel,b,.9,t,x,h-.45,z,.25)
    for q in(-1,1):
        for r in(-1,1):kiste(G,nussY,1.1,h-.8,1.1,x+q*(b/2-1.4),(h-.8)/2,z+r*(t/2-1.3),.15)
    kiste(G,dunkel,b-3,.5,t-2.6,x,1.8,z,.1)
    for i in range(5):kiste(G,L(['#a83038','#305a88','#c8b890','#2f6a48','#282828'][i],.6),5,.35,3.6,x-6+R(-.4,.4),2.2+i*.36,z+R(-.4,.4),.04,(0,R(-.3,.3),0))
    for i in range(7):flasche(x-12+i*3.6+R(-.5,.5),z+R(-3.6,3.6),h,[bflasche,gflasche][i%2],1.15)
    for i in range(6):becher(x+R(-13,13),z+R(-4.6,4.6),h)
    dreh(G,L('#d8d0c0',.3),[(0,0),(1.3,0),(1.6,.5),(1.5,.5),(1.2,.15),(0,.15)],x+7,h,z,22);[polster(G,L('#d8a040',.7,0,.3,4),.7,.13,.6,x+7+R(-.8,.8),h+.35+R(0,.4),z+R(-.8,.8),(R(-.5,.5),R(0,3),0),.06,.4) for i in range(9)]
def box(x,z,b,t,h):
    S=1 if x<0 else -1;kiste(G,L('#141214',.7,0,.2,3,0,.4),b,h,t,x,h/2,z,.35);f=x+S*b/2
    for y,r in((h*.34,4.8),(h*.77,2.6)):dreh(G,L('#2c2a2c',.35,.6),[(r-.1,0),(r-.1,.35),(r+.5,.35),(r+.6,0)],f,y,z,40,(0,0,-S*PI/2));dreh(G,L('#0a0a0b',.8),[(0,-.1),(r,.12)],f,y,z,40,(0,0,-S*PI/2))
    for dz in(-1,1):kiste(G,stahl,.2,.5,.5,f,h-.9,z+dz*(t/2-.8),.1);kiste(G,schwarz,.3,.8,3.4,x,h-3,z+dz*(t/2),.1)
    [flasche(x+R(-3,3),z+R(-3,3),h,gflasche) for i in range(3)]
def teppich(x,z,r):
    q=N('teppich');v=q.pos();o=q.n('VectorMath',{0:v.outputs[0],1:(x*E,-z*E,0)},operation='SUBTRACT');d=q.mathe('DIVIDE',q.n('VectorMath',{0:o.outputs[0]},operation='LENGTH').outputs[1],r*E);sp=q.n('SeparateXYZ',{0:o.outputs[0]});w=q.mathe('ARCTAN2',sp.outputs[0],sp.outputs[1])
    zz=q.mathe('ADD',d,q.mathe('MULTIPLY',q.mathe('SINE',q.mathe('MULTIPLY',w,24)),.018));c=q.rampe(zz,(0,'#c89a4a'),(.14,'#7a2030'),(.3,'#1f3a56'),(.5,'#c8b080'),(.55,'#7a2030'),(.78,'#1f3a56'),(.84,'#c8b080'),(.9,'#5a1624'));q.t.nodes[-1];n=q.rausch(v,34,3,.7);m=q.rausch(v,1.6,5)
    for a in q.t.nodes:
        if a.type=='VALTORGB' and len(a.color_ramp.elements)>4:a.color_ramp.interpolation='CONSTANT'
    q.setz(Base_Color=q.misch(1,c,q.rampe(q.mathe('ADD',q.mathe('MULTIPLY',n,.6),q.mathe('MULTIPLY',m,.4)),(.3,.6),(.7,1.15)),'MULTIPLY'),Roughness=1,Sheen_Weight=.08);q.bump(n,.8,.04)
    dreh(G,q.m,[(0,.14),(r-.5,.14),(r,.02)],x,0,z,72)
    for i in range(150):a=i/150*math.tau;kiste(G,L('#c8b890',.9),1.1,.04,.12,x+math.cos(a)*(r+.4),.05,z+math.sin(a)*(r+.4),0,(0,-a+R(-.25,.25),0))
def schuh(x,z,w,c):
    """Hausschuh: Sohle, Kappe aus kariertem Filz, hinten offen, innen Fell"""
    n0=len(TEILE.get(G,[]));f=karo(c);fell=stoff('#e0d4bc',14,1.2);so=L('#3a2a1e',.85,0,.3,3,0,.3)
    def um(t):return (7.3+(.9 if t>0 else -.6)*abs(t))
    def platte(m,h0,h1,k,rund=.3):
        bm=bmesh.new();Rg=[]
        for h,q in((h0,k-rund*.05),(h0+.15,k),(h1-.15,k),(h1,k-rund*.05)):Rg.append([bm.verts.new(P(math.cos(a)*um(-math.sin(a))*q,h,-math.sin(a)*14.5*q+1)) for a in(i/48*math.tau for i in range(48))])
        for p,r in zip(Rg,Rg[1:]):
            for i in range(48):bm.faces.new((p[i],p[(i+1)%48],r[(i+1)%48],r[i]))
        bm.faces.new(Rg[0]);bm.faces.new(Rg[-1]);obj(fertig(bm),m,G,glatt=50)
    platte(so,0,.55,1.03);platte(fell,.5,.95,.98)
    def kappe(m,k,innen):
        bm=bmesh.new();Rg=[]
        for j in range(15):
            t=j/14;zz=.4-12.6*math.sin(t*PI/2)*k;q=math.cos(t*PI/2)**.62 if t<1 else 0;b=8.3*q*k+.02;h=(4.6+3.4*(1-t)**.8)*q**.75*k+.02
            Rg.append([bm.verts.new(P(math.cos(a)*b*(1+.06*math.sin(a)),.5+math.sin(a)**.85*h if math.sin(a)>1e-6 else .5,zz-.6*math.sin(a)*(1-t))) for a in(i/28*PI for i in range(29))])
        for p,r in zip(Rg,Rg[1:]):
            for i in range(28):bm.faces.new((p[i],p[i+1],r[i+1],r[i]))
        me=fertig(bm)
        if innen:me.flip_normals()
        obj(me,m,G,glatt=180);return
    kappe(f,1,0);kappe(fell,.955,1)
    schlauch(G,fell,[(math.cos(a)*8.2*(1+.06*math.sin(a)),.7+max(0,math.sin(a))**.85*7.95,.35-.6*math.sin(a)) for a in(i/36*PI for i in range(37))],.62,10)
    for i in range(130):
        a=R(0,math.tau);b=math.acos(R(-.35,1));d=(math.sin(b)*math.cos(a),math.cos(b),math.sin(b)*math.sin(a));p=(d[0]*1.1,8.7+d[1]*1.0,-3.2+d[2]*1.1);schlauch(G,fell,[p,tuple(p[i]+d[i]*R(.7,1.15)+R(-.12,.12) for i in range(3))],[.2,.09],5)
    M=Matrix.Translation(P(x,0,z))@Matrix.Rotation(w,4,'Z')
    for o in TEILE[G][n0:]:o.data.transform(M)
def koerbchen(x,z):
    m=L('#8a5c30',.8,0,.35,3)
    for i in range(6):
        for k in range(2):schlauch(G,m,[(x+math.cos(a)*(6.3+i*.28+k*.35)*(1+.02*math.sin(a*18+i*PI)),.4+i*.45,z+math.sin(a)*(6.3+i*.28+k*.35)*(1+.02*math.sin(a*18+i*PI))) for a in(q/60*math.tau for q in range(61))],.3,6)
    polster(G,stoff('#8a2a36',22,.7),12.4,1.3,12.4,x,.75,z,r=.6,bauch=-.5)
def zimmer(i):
    Z=[dict(boden='diele',wand='#7a4236',schuh=(30,-98,.25),w=[(-60,54,14,54),(-14,-14,60,-14)],k=[('regal',-50,88,14,40,9),('kiste',24,14,17,13,9),('kiste',-40,-62,17,13,9),('regal',52,26,10,30,9)],r=[('schirm',-22,24,4.5),('pflanze',-4,-58,5)],z=[('bier',-40,18,13)],katze=(48,100)),
       dict(boden='fliese',wand='#4a746a',schuh=(-34,-104,-.5),w=[(-60,-52,6,-52),(36,-52,60,-52)],k=[('theke',-51,4,18,92,11),('insel',6,26,40,26,10),('kuehl',50,98,20,20,26)],r=[('hocker',-8,52,3.2),('hocker',20,52,3.2),('hocker',6,0,3.2),('pflanze',50,-112,5)],z=[('bier',38,-6,15),('bier',-20,70,10)],katze=(50,74)),
       dict(boden='diele',wand='#54466c',schuh=(0,-106,0),w=[(-60,62,-26,62),(26,62,60,62)],k=[('sofa',0,40,46,17,11),('tisch',-20,-76,30,12,7),('box',-51,-40,14,14,20),('box',51,-40,14,14,20),('regal',-53,100,11,34,9)],r=[('pflanze',52,114,5),('lampe',50,10,4.5)],z=[('teppich',0,-12,33),('bier',-40,24,11)],katze=(-44,78))][i]
    w=rohbau(Z['wand'],'#d8cdb6',Z['boden'])
    for x1,z1,x2,z2 in Z['w']:w((x1+x2)/2,(z1+z2)/2,abs(x2-x1)+3,3,8)
    D={'regal':regal,'kiste':kartons,'theke':theke,'insel':insel,'kuehl':kuehl,'sofa':sofa,'tisch':tisch,'box':box}
    for a,*q in Z['k']:D[a](*q)
    D={'schirm':korb,'pflanze':pflanze,'hocker':hocker,'lampe':lampeSteh}
    for a,*q in Z['r']:D[a](*q)
    for a,x,z,r in Z['z']:
        if a=='teppich':teppich(x,z,r)
        else:becher(x+r*.5,z-r*.6,0,.8);flasche(x-r*.45,z-r*.75,0,gflasche,1,2.2)
    schuh(*Z['schuh'],['#a81c2c','#1f4aa8','#1f7a42'][i]);koerbchen(*Z['katze']);konfetti()
    bildR(-38,9,-128.3,15,9,('#1f3a56','#c8861c','#e0c890','#7a2030'));bildR(2,9.2,-128.3,13,8.4,('#2f5a48','#d8c8a0','#c86a3a','#1a2a3a'));bildR(40,9,-128.3,11,9,('#5a1a2a','#d88a7a','#e8d8b8','#2a3a5a'));girlande(-127.6,13.9)
    kiste(G,stoff('#4a4038',16,1),22,.25,12,0 if i!=1 else -38,.12,121,.1)
    for x,z in((-30,-90),(30,-90),(-30,-20),(30,-20),(-30,50),(30,50),(0,110)):lampe(x,58,z,'#ffd9a8',560,0,'AREA',(x*.9,0,z-6),(26,26))
    lampe(-50,46,-60,'#ff9a50',260,8);lampe(52,44,60,'#7a9aff',120,10)
def saal():
    w=rohbau('#2f5748','#a87840','diele',3,24);kr=nussY
    # Täfelung an den Seiten und der Rückwand
    for z in range(-125,130,10):
        for q in(-1,1):kiste(G,nussY,.5,5,8.6,q*62.3,4.2,z,.15)
    for x in range(-60,61,10):kiste(G,nussY,8.8,7,.5,x,5.2,-128.2,.15)
    for q,z in((-51,8),(51,14)):kiste(G,nussY,22,8,4,q,4,z,.2);kiste(G,dunkel,23,.8,5,q,8.4,z,.25);[kiste(G,eicheY,4.4,5.4,.4,q-7.6+i*5.1,4.2,z+2.1,.12) for i in range(4)];[pflanzchen(q-7+i*7,z,8.8) for i in range(3)]
    # Theke
    kiste(G,nussY,96,12,14,0,6,-118,.3)
    for i in range(12):kiste(G,dunkel,7,8.4,.6,-44+i*8,6.4,-110.9,.2);kiste(G,eicheY,5,6.4,.4,-44+i*8,6.4,-110.6,.15)
    kiste(G,holz('tresen','#3a1e0e','#8a5026',0,.2,.6,.12),99,1.4,17,0,12.4,-118,.4);schlauch(G,messing,[(-47,2.4,-108.6),(47,2.4,-108.6)],.45,12);[schlauch(G,messing,[(x,2.4,-108.6),(x,2.4,-111)],.3,8) for x in range(-44,45,22)]
    schlauch(G,messing,[(-30,13,-119),(-30,18.6,-119),(-28,20,-119),(-16,20,-119),(-14,18.6,-119),(-14,13,-119)],.95,14)
    for x in(-27,-22,-17):schlauch(G,messing,[(x,20,-119),(x,19.8,-117.4),(x,18.6,-116.6)],.34,8);dreh(G,L('#12100f',.3),[(0,0),(.36,0),(.5,1.6),(.42,2.8),(0,3)],x,20.6,-118.4,12)
    kiste(G,stahl,20,.3,5,-22,13.2,-114.8,.1);kiste(G,eicheX,104,.8,4.4,0,13.4,-126.4,.15);kiste(G,eicheX,104,.8,4.4,0,18.6,-126.6,.15)
    for y in(13.8,19):
        for i in range(34):
            if abs(i-19)<3 and y<15:continue
            flasche(-50+i*3+R(-.3,.3),-126.6,y,[bflasche,gflasche,L('#8a5a14',.08,0,.1,.8,1),L('#6a0f1c',.08,0,.1,.8,1),L('#b8c4c8',.06,0,.1,.8,1)][random.randrange(5)],R(1.35,1.75))
    kiste(G,L('#5a7a78',.05,1),70,3,.2,0,22.6,-128,.1)
    for x in(-36,0,36):dreh(G,leucht('thl','#ffb060',9),[(2.6,0),(2.4,.2),(1.2,2.4)],x,23,-122,20);lampe(x,22,-119,'#ffb060',90,6)
    for i in range(7):krug(20+i*3.2+R(-.3,.3),-115+R(-1,1),13.1)
    # Teppich als Ladezone
    q=N('laeufer');v=q.pos();n=q.rausch(v,30,3,.7);q.setz(Base_Color=q.misch(1,'#6e1c2a',q.rampe(n,(.3,.6),(.7,1.15)),'MULTIPLY'),Roughness=1,Sheen_Weight=.08);q.bump(n,.7,.03);kiste(G,q.m,97,.2,29,0,.1,-92.5,.08)
    for d in(-1,1):kiste(G,stoff('#c89a48'),92,.06,.8,0,.22,-92.5+d*12.4,.02);kiste(G,stoff('#c89a48'),.8,.06,25.6,d*46,.22,-92.5,.02)
    # Tische, Hocker, Deckel. Die Gäste sitzen im Spiel darauf
    for x,z,se in((-40,-40,-1),(40,-26,1),(-40,40,-1),(40,54,1),(0,108,0)):
        dreh(G,holz('tp%d%d'%(x,z),'#4a2812','#9a622e',0,.26,.45,.12),[(0,8.7),(8.4,8.7),(8.9,8.9),(9,9.2),(8.9,9.55),(8.5,9.65),(0,9.65)],x,0,z,48);dreh(G,schwarz,[(0,0),(4.6,0),(4.7,.3),(2.4,.8),(.8,1.4),(.7,7.8),(2.6,8.7),(0,8.7)],x,0,z,28)
        for k in(0,1):
            w=se*PI/2+(.75 if k else -.75) if se else(.8 if k else -.8);X,Zz=x+math.sin(w)*14,z+math.cos(w)*14;dreh(G,leder('sl%d%d%d'%(x,z,k),'#6e161c'),[(0,4.3),(3.5,4.3),(3.8,4.6),(3.8,5),(3.3,5.35),(0,5.4)],X,0,Zz,28,glatt=180);[schlauch(G,nussY,[(X+math.cos(a)*2,4.4,Zz+math.sin(a)*2),(X+math.cos(a)*3.1,0,Zz+math.sin(a)*3.1)],.33,8) for a in(.8,2.37,3.94,5.5)];schlauch(G,messing,[(X+math.cos(a)*2.75,1.6,Zz+math.sin(a)*2.75) for a in(i/20*math.tau for i in range(21))],.14,6)
        for i in range(3):a=i*2.1+x;dreh(G,L('#d8cbb0',.9),[(0,.1),(1.15,.1),(1.2,0)],x+math.cos(a)*6.2,9.66,z+math.sin(a)*6.2,20)
        dreh(G,L('#a01c24',.25,0,.05,1,.5),[(0,0),(.9,0),(1,.2),(.95,1),(.75,1.05),(.7,.3),(0,.3)],x,9.65,z,20);lampe(x,9.65+1.4,z,'#ff9a40',5,2);dreh(G,leucht('docht','#ffb050',40),[(0,.3),(.16,.45),(.1,.9),(0,1.1)],x,9.7,z,8)
    # Warnschild an der nassen Stelle
    g=L('#d8a010',.4,0,.08)
    for d in(-1,1):kiste(G,g,5,8,.35,0,3.9,-34+d*1.35,.15,(-d*.34,0,0));kiste(G,schwarz,3.2,.45,.1,0,3.2,-34+d*1.8,.03,(-d*.34,0,0));kiste(G,schwarz,.6,2,.1,0,5,-34+d*1.2,.03,(-d*.34,0,0))
    bildR(-54,16,-128.3,9,9,('#1f3a56','#c8861c','#e0c890','#7a2030'));bildR(55,16,-128.3,8,10,('#2f5a48','#d8c8a0','#c86a3a','#1a2a3a'))
    for x,z in((-32,-70),(32,-70),(-32,0),(32,0),(-32,70),(32,70),(0,110),(0,-105)):lampe(x,56,z,'#ffcf98',520,0,'AREA',(x*.9,0,z-6),(24,24))
    lampe(0,44,20,'#ff8a40',220,10)
def krug(x,z,y):dreh(G,L('#b8c0c0',.06,0,.05,1,.6),[(0,0),(.95,0),(1,.2),(.95,2.3),(1,2.5),(.86,2.5),(.8,.5),(0,.5)],x,y,z,16)
def pflanzchen(x,z,y):
    dreh(G,L('#b0a890',.6),[(0,0),(1,0),(1.4,1.8),(1.2,1.8),(0,1.5)],x,y,z,20);m=L('#2a5a2a',.5,0,.4,3)
    for i in range(22):a=i*2.4;r=R(.8,2);schlauch(G,m,[(x+math.cos(a)*.3,y+1.6,z+math.sin(a)*.3),(x+math.cos(a)*r*.6,y+3.2+R(0,.8),z+math.sin(a)*r*.6),(x+math.cos(a)*r,y+2.7+R(-.5,.8),z+math.sin(a)*r)],[.12,.3,.03],5)
saal() if WAS=='saal' else zimmer(int(WAS[2]))
print('Teile',len(TEILE[G]))
SZ={'wg0':-98,'wg1':-104,'wg2':-106,'saal':-60}[WAS]
if A[1]=='vorschau':
    for n,(o,z,f) in {'a':((0,104,150),(0,0,62),54),'b':((0,104,70),(0,0,-20),54),'c':((0,80,SZ+74),(0,0,SZ+4),50),'d':((20,34,SZ+50),(0,3,SZ),46)}.items():
        if len(A)<3 or n in A[2]:rendern(f'{WAS}_{n}',o,z,f,700,1100,64)
else:
    gr,n=int(A[2]),int(A[3]);o=verbinde(G);augen=[(x,y,z) for x in(-48,0,48) for y in(80,118) for z in range(-60,211,45)]+[(-40,170,60),(40,170,60)];sichtbar([G],augen)
    entfalte(o,.0005,lambda x,y,z:2.0 if WAS!='saal' and abs(z-SZ)<17 and abs(x-{'wg0':30,'wg1':-34,'wg2':0}[WAS])<17 and 0.02<y<12 else 1.1 if y>.4 else 1)
    im,a=backe(o,gr,n,auge=(0,110,60));print('gebacken',a[...,:3].mean(),np.percentile(a[...,:3],[50,95,99.5]),flush=True);a=entrausche(im,B(WAS+'.exr'));speichere(a,WAS+'_raum',3.);packen([('raum',o)],B(WAS+'.bin'),{'max':3.,'hof':[]})
