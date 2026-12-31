"""Die Kneipe. Aufruf: blender -b --factory-startup -P kneipe.py -- vorschau | umgebung | backen [Kantenlänge] [Strahlen]"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from bau import *
A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['vorschau']
S=neu();import bau;bau.HELL=3.1;S.world.node_tree.nodes['Background'].inputs[0].default_value=(.05,.04,.035,1);R=random.Random(11);B=lambda n:os.path.join(OUT,n)
X,Z,FL,DE=520,640,-125,392   # halbe Breite, halbe Tiefe, Boden, Decke
PI=math.pi
# ---------- Materialien
eiche=holz('eiche','#241912','#5e4430',0,.38,.2);eicheZ=holz('eicheZ','#281c14','#654a34',1,.4,.15);eicheY=holz('eicheY','#211711','#543c2a',2,.43,.12)
boden=holz('boden','#6a5644','#7a6551',1,.6,0,.6,1,.3);boden.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0 # Spiegelung und feine Maserung rechnet das Spiel (bar.js): So klebt der Glanz nicht am Boden fest
theke=holz('theke','#3a2518','#80593a',0,.24,.6);balken=holz('balken','#1b130e','#3d2c20',0,.7)
kiefer=holz('kiefer','#6a4a2c','#b08a5c',2,.5);kieferX=holz('kieferX','#6a4a2c','#b08a5c',0,.5)
zi=ziegel();gruen=putz('gruen','#34463e');decke=putz('decke','#b8a88a',.35);stein=putz('stein','#5b544c')
messing=lack('messing','#c9963f',.22,1,.3);stahl=lack('stahl','#c8c8c6',.2,1,.12);eisen=lack('eisen','#17161a',.45,.8,.3);schwarz=lack('schwarz','#0d0c0c',.35,0,.2);keram=lack('keram','#e9e2d2',.12,0,.05,6,1)
guss=lack('guss','#cfc6b2',.42,0,.22,9,.15,.12);rotL=leder('rotL','#4e1d19');gruenL=leder('gruenL','#1f3a2e');spiegel=lack('spiegel','#b9c0c2',.05,1,.18,3)
gl=glas('glas_klar');papier=lack('papier','#e9dfc6',.7);kork=lack('kork','#a57a4a',.8);stoff=lack('stoff','#3b4350',.95,0,.35,20);stoff2=lack('stoff2','#6d4a2c',.95,0,.35,20);wachs=leucht('wachs','#ffb56a',1.2);flamme=leucht('flamme','#ffb050',60)
warm=leucht('warm','#ffd09a',26);led=leucht('led','#ffc88e',11);birne=leucht('birne','#ffd8ac',45);neonR=leucht('neonR','#ff3a20',26);glut=leucht('glut','#ff5a18',14);asche=putz('asche','#2a2522',.5)
nacht=bild('nacht',B('nacht.png'),.9,0,1.5)
# ---------- Hülle
def bretter(gr,m,x0,x1,z0,z1,y,b,laengs,dicke=2):
    q=x0
    while q<x1-.1:
        z=z0-R.random()*160
        while z<z1:
            l=150+R.random()*150;a,e=max(z,z0),min(z+l,z1)
            if e-a>1:kiste(gr,m,min(b,x1-q)-.35,dicke,e-a-.35,(q+min(q+b,x1))/2,y-dicke/2+R.random()*.12,(a+e)/2,.35,seg=1) if laengs else kiste(gr,m,e-a-.35,dicke,min(b,x1-q)-.35,(a+e)/2,y-dicke/2,(q+min(q+b,x1))/2,.35,seg=1)
            z+=l
        q+=b
bretter('boden',boden,-X,X,-Z,Z,FL,21,1)
for i in range(-5,6):kiste('huelle',balken,X*2,16,17,0,DE-8,i*122,1.2)
flaeche('huelle',decke,2*X,2*Z,0,DE,0,(PI/2,0,0))
def wand(m,lang,x,z,ry,loch=()):
    """Wand über der Täfelung; loch = [(Mitte, Breite, unten, oben)] längs der Wand"""
    c,s=math.cos(ry),math.sin(ry);u=-lang/2;y0=FL
    def st(a,e,y1,y2):
        if e-a>.1 and y2-y1>.1:
            k=(a+e)/2;flaeche('huelle',m,e-a,y2-y1,x+c*k,(y1+y2)/2,z-s*k,(0,ry,0))
    for k,b,a,e in sorted(loch):st(u,k-b/2,y0,DE);st(k-b/2,k+b/2,y0,a);st(k-b/2,k+b/2,e,DE);u=k+b/2
    st(u,lang/2,y0,DE)
def taefel(lang,x,z,ry,frei=(),h=128):
    """Holztäfelung mit Rahmen und Füllungen; frei = [(Mitte, Breite)] bleibt offen"""
    c,s=math.cos(ry),math.sin(ry);n=round(lang/82);b=lang/n
    def q(m,w,hh,t,u,y,d,r=.7):kiste('taefel',m,w,hh,t,x+c*u+s*d,y,z-s*u+c*d,r,(0,ry,0))
    for i in range(n):
        u=-lang/2+(i+.5)*b
        if any(abs(u-k)<w/2+b/2-2 for k,w in frei):continue
        m=eiche if abs(s)<.5 else eicheZ
        q(eicheY,b-14,h-30,2.4,u,FL+h/2+3,1.4);q(eicheY,b-30,h-50,2.6,u,FL+h/2+3,2.5,2)
        q(eicheY,14,h-8,4.4,u-b/2,FL+h/2,2.4);q(m,b,14,4,u,FL+h-9,2.3);q(m,b,18,4.6,u,FL+9,2.6)
        q(m,b,5,9,u,FL+h,4.5,1.4)
wand(zi,2*X,0,-Z,0);taefel(2*X,0,-Z,0)
FEN=[(-190,150,FL+150,FL+392),(90,150,FL+150,FL+392)]
wand(gruen,2*Z,-X,0,PI/2,[(-k,b,a,e) for k,b,a,e in FEN]);taefel(2*Z,-X,0,PI/2)
wand(gruen,2*X,0,Z,PI,[(210,122,FL,FL+345)]);taefel(2*X,0,Z,PI,[(210,122)])
wand(zi,2*Z,X,0,-PI/2);taefel(2*Z,X,0,-PI/2)
for x,z,ry,l in[(0,-Z,0,2*X),(-X,0,PI/2,2*Z),(0,Z,PI,2*X),(X,0,-PI/2,2*Z)]:kiste('huelle',eiche if abs(math.sin(ry))<.5 else eicheZ,l if abs(math.sin(ry))<.5 else 7,11,7 if abs(math.sin(ry))<.5 else l,x-math.copysign(3,x)*(x!=0),DE-18,z-math.copysign(3,z)*(z!=0),1.5)
# ---------- Fenster links
for k,b,a,e in FEN:
    z=k;flaeche('gross',nacht,b*1.9,(e-a)*1.5,-X-46,(a+e)/2,z,(0,PI/2,0))
    for d in(-1,1):kiste('moebel',eicheY,26,e-a+14,9,-X-6,(a+e)/2,z+d*(b/2+1),1);
    kiste('moebel',eicheZ,30,10,b+22,-X-4,e+3,z,1.5);kiste('moebel',eicheZ,40,7,b+34,-X+4,a-3,z,2)
    kiste('moebel',eicheY,6,e-a,6,-X-10,(a+e)/2,z,1);
    for y in(a+(e-a)*.36,a+(e-a)*.70):kiste('moebel',eicheZ,5,4,b,-X-10,y,z,.8)
    # Vorhang mit Falten
    for d in(-1,1):
        bm=bmesh.new();V=[]
        for i in range(45):
            u=i/44;zz=z+d*(b/2+18-u*46);w=4+3.2*math.sin(u*PI*9+d)+1.4*math.sin(u*23)
            V.append([bm.verts.new(P(-X+8+w*(.6+.5*j/8),e+22-(e-a+30)*j/8,zz+d*4*math.sin(j*.7)*u)) for j in range(9)])
        for p,q in zip(V,V[1:]):
            for j in range(8):bm.faces.new((p[j],p[j+1],q[j+1],q[j]))
        o=obj(fertig(bm),rotL if 0 else lack('vorhang','#4c2321',.95,0,.35,9),'moebel',glatt=180)
        so=o.modifiers.new('s','SOLIDIFY');so.thickness=.004;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier='s')
    rohr('klein',messing,1.6,b+90,-X+10,e+26,z,12,(PI/2,0,0))
    for d in(-1,1):dreh('klein',messing,[(0,-4),(3,-2.5),(4,0),(3,2.5),(0,4)],-X+10,e+26,z+d*(b/2+47),14)
    # Topfpflanze und Kerzen auf dem Sims
    dreh('klein',lack('topf','#8a4a2e',.8),[(0,0),(9,0),(12,17),(13,17),(13,20),(11,20),(10.5,17),(0,17)],-X+13,a+1,z-38,20);bl=lack('blatt','#25502a',.45,0,.4,30)
    for i in range(24):
        w=i*2.4;l=18+R.random()*16;h=R.random();p=(-X+14,a+17,z-38);pts=[(p[0]+math.cos(w)*l*t*.62,p[1]+l*(1.25*t-(.45+h*.5)*t*t),p[2]+math.sin(w)*l*t*.85) for t in(0,.3,.6,.85,1)];schlauch('klein',bl,pts,[.5,1.9,2.6,1.7,.2],5)
    for i,h in((0,13),(1,8)):
        dreh('klein',papier,[(0,0),(3.2,0),(3.2,h),(2.6,h+.2),(0,h-.8)],-X+12+i*4,a+1,z+32+i*11,16);dreh('klein',flamme,[(0,0),(.8,1),(.5,2.6),(0,4.4)],-X+12+i*4,a+h+1.2,z+32+i*11,8);lampe(-X+13+i*4,a+h+5,z+32+i*11,'#ff9a48',.7,.8)
# ---------- Tresen
TZ=-400;TH=184
kiste('moebel',eicheY,640,TH-14,56,0,FL+(TH-14)/2,TZ-32,1)
kiste('theke',theke,672,8.5,86,0,FL+TH,TZ-26,2.6,seg=4);kiste('moebel',eiche,656,7,6,0,FL+TH-9,TZ-1,1.6);kiste('moebel',eiche,644,20,5,0,FL+10,TZ-2,1)
for i in range(9):
    x=-320+i*80
    kiste('moebel',eicheY,11,TH-34,5,x,FL+(TH-14)/2+3,TZ-2,1.2)
    if i<8:kiste('moebel',eicheY,58,TH-62,2.4,x+40,FL+(TH-14)/2+3,TZ-3.4,1.4);kiste('moebel',eicheY,42,TH-82,2.4,x+40,FL+(TH-14)/2+3,TZ-2.2,2.4)
rohr('klein',messing,2.6,650,0,FL+26,TZ+17,14,(0,0,PI/2))
for x in(-300,-150,0,150,300):schlauch('klein',messing,[(x,FL+26,TZ+17),(x,FL+30,TZ+8),(x,FL+30,TZ)],1.7,8)
# Zapfanlage
for x in(-140,150):
    dreh('klein',messing,[(0,0),(10,0),(10,2),(6,4),(5,8),(5,44),(6,46),(6,52),(4,55),(0,56)],x,FL+TH+4,TZ-34,24);rohr('klein',messing,4.4,58,x,FL+TH+45,TZ-34,18,(0,0,PI/2))
    for d in(-20,0,20):
        schlauch('klein',stahl,[(x+d,FL+TH+45,TZ-30),(x+d,FL+TH+45,TZ-21),(x+d,FL+TH+42,TZ-18),(x+d,FL+TH+32,TZ-18)],[1.5,1.5,1.4,1.1],10)
        dreh('klein',[keram,lack('griffR','#7d1d14',.15,0,.05,6,1),lack('griffG','#1f4034',.15,0,.05,6,1)][(d//20)%3],[(0,0),(1.3,0),(2.4,6),(2.2,15),(1.2,17),(0,17.4)],x+d,FL+TH+48,TZ-27,14,(.25,0,0))
    kiste('klein',stahl,62,1.6,24,x,FL+TH+5,TZ-16,.6);
    for i in range(14):kiste('klein',schwarz,1.6,.4,20,x-27+i*4.15,FL+TH+6,TZ-16,0)
BIER=lack('bier','#d98a1a',.1,0,.05,3,.6);BIER.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=lin('#d9780c');BIER.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=.22
def krug(x,y,z,voll=1,gr='klein',n=20):
    """Bierglas mit Schaum"""
    dreh(gr,gl,[(0,0),(4.6,0),(5,1),(5.2,9),(6.2,22),(5.8,22),(4.8,9),(4.5,2.2),(0,2.2)],x,y,z,n)
    if voll:dreh(gr,BIER,[(0,2.4),(4.4,2.4),(4.7,9),(5.35,18),(0,18)],x,y,z,n);dreh(gr,lack('schaum','#f6eeda',.8,0,.06,40),[(5.35,18),(5.8,22),(4.5,23.6),(0,24)],x,y,z,n)
krug(-206,FL+TH+4,TZ-12);krug(-190,FL+TH+4,TZ-22);krug(212,FL+TH+4,TZ-14);krug(60,FL+TH+4,TZ-10,1)
# Kasse, Schalen, Servietten, Kerzen auf der Theke
kiste('klein',lack('kasse','#3a2a1c',.35,0,.2,6,.3),52,26,38,268,FL+TH+17,TZ-34,3);kiste('klein',messing,44,14,3,268,FL+TH+34,TZ-28,1,(-.5,0,0));
for i in range(12):rohr('klein',keram,1.7,1.4,252+(i%4)*10.5,FL+TH+20+(i//4)*0,TZ-14.6-(i//4)*0,8,(PI/2,0,0)) if i<4 else None
dreh('klein',lack('schale','#33485c',.2,0,.1,5,.8),[(0,0),(6,0),(13,7),(14,9),(13,9),(6,2),(0,1.6)],-262,FL+TH+4,TZ-20,28)
for i in range(46):a=R.random()*6.3;r=R.random()**.6*9;dreh('klein',lack('nuss','#a8703a',.6),[(0,-1.1),(1.1,0),(0,1.1)],-262+math.cos(a)*r,FL+TH+8+R.random()*2.4-(r/9)*0,TZ-20+math.sin(a)*r,7)
kiste('klein',papier,15,9,15,-296,FL+TH+9,TZ-24,.6)
for x in(-80,100,320):
    dreh('klein',glas('glas_rot','#c8402a'),[(0,0),(5,0),(6,3),(5.5,10),(5,10),(5,2),(0,1.4)],x,FL+TH+4,TZ-8,16);dreh('klein',flamme,[(0,0),(.7,.8),(.4,2),(0,3.4)],x,FL+TH+10,TZ-8,8);lampe(x,FL+TH+13,TZ-7,'#ff8a40',.8,1)
# ---------- Rückbüfett
RZ=-Z+34
kiste('moebel',eicheY,620,150,48,0,FL+75,RZ-4,1);kiste('theke',theke,634,6,56,0,FL+152,RZ,2);kiste('moebel',eicheY,600,222,5,0,FL+268,-Z+11,1);kiste('gross',spiegel,572,202,1.4,0,FL+262,-Z+14.6,.2)
for i in range(8):x=-272+i*77.7;kiste('moebel',eicheY,68,118,3,x,FL+84,RZ+20.6,1.5);kiste('moebel',eicheY,50,98,3,x,FL+84,RZ+22,3);dreh('klein',messing,[(0,0),(1.4,.6),(2.2,2.4),(1.4,4),(0,4.4)],x+27,FL+92,RZ+23,12,(PI/2,0,0))
for x in(-306,-102,102,306):kiste('moebel',eicheY,15,236,28,x,FL+272,-Z+22,2);kiste('moebel',eiche,21,8,34,x,FL+388,-Z+24,2)
kiste('moebel',eiche,650,15,40,0,FL+398,-Z+26,3);kiste('moebel',eiche,664,6,48,0,FL+408,-Z+28,2)
FORM=[ # (Radius, Höhe) der Flaschenformen, Etikett von/bis
 ([(0,0),(5.6,0),(6.2,1),(6.2,25),(5.6,29),(2.6,34),(2.2,37),(2.2,45),(2.7,45.4),(2.7,48),(0,48)],7,22,6.3),
 ([(0,0),(7.6,0),(8.2,1.2),(8.2,20),(7,25),(3,29),(2.6,31),(2.6,38),(3.2,38.4),(3.2,42),(0,42)],5,17,8.3),
 ([(0,0),(5,0),(5.4,1),(5.4,33),(4.4,38),(2,43),(1.9,53),(2.4,53.4),(2.4,56),(0,56)],9,26,5.5),
 ([(0,0),(8.6,0),(9.4,3),(8.6,12),(5.4,22),(2.6,28),(2.4,37),(3.4,38),(3.4,42),(0,42)],0,0,0),
 ([(0,0),(6.4,0),(7,1),(7,27),(6.6,28.5),(3,29.6),(2.5,31),(2.5,39),(3,39.4),(3,43),(0,43)],6,23,7.1)]
gf=[lack('fl%d'%i,c,.06,0,.12,9,1) for i,c in enumerate(['#14301a','#2e1707','#6a4413','#1c3722','#1b2c33','#8f948b','#1a0d06','#36482a','#74451a','#3f1212'])]
kap=[lack('kap%d'%i,c,.35,m,.1) for i,(c,m) in enumerate([('#141213',0),('#b08a3a',1),('#7d1d14',0),('#d9d4c8',0)])];et=[bild('et%d'%i,B('et_%s.png'%q),.65) for i,q in enumerate('abcdef')]
def flasche(x,y,z,i,k=1,n=14):
    f,a,b,r=FORM[i%5];q=[(p*k,h*k) for p,h in f];dreh('flaschen',gf[(i*7+i//5)%10],q[:-3]+[(0,q[-4][1])],x,y,z,n,glatt=60);dreh('flaschen',kap[(i*3+1)%4],[(q[-3][0],q[-3][1]-1),q[-2],q[-1]],x,y,z,n)
    if b:dreh('flaschen',et[(i*5+i//3)%6],[(r*k,a*k),(r*k,b*k)],x,y,z,n,(0,R.random()*.5+1.2,0),180,True)
j=0
for s,y in enumerate((FL+155,FL+216,FL+277)):
    for a,b in((-296,-112),(-92,92),(112,296)):
        if s:kiste('moebel',theke,b-a+4,4,26,(a+b)/2,y-2,-Z+29,1);kiste('klein',led,b-a-6,.9,1.6,(a+b)/2,y-4.6,-Z+38,0)
        x=a+10
        while x<b-6:
            if R.random()<.92:flasche(x,y,-Z+27+R.random()*6,j,.86+R.random()*.14)
            j+=1;x+=15.5+R.random()*5
    for a in(-204,0,204):lampe(a,y+56,-Z+37,'#ffca94',4.2,1,'AREA',(a,y,-Z+20),(170,2))
for x in range(-280,281,15):
    if abs(abs(x)-102)>14:dreh('klein',gl,[(0,0),(5,0),(5,.7),(.8,1.6),(.7,8),(3.6,11),(5.2,16),(4.4,21),(4.1,21),(4.9,16),(3.3,11.4),(0,9)],x,FL+385,-Z+37,12,(PI,0,0))
for i in range(9):krug(-280+i*13.5,FL+155.2,-Z+50,0,'klein',14)
# ---------- Barhocker
def hocker(x,z,m=rotL,h=128):
    dreh('moebel',m,[(0,0),(19,0),(21,2),(21.4,5),(19.5,8.5),(14,10),(0,10.6)],x,FL+h,z,32);dreh('klein',messing,[(20.4,-1.5),(21.4,-1),(21.4,2),(20.2,2)],x,FL+h,z,32)
    dreh('klein',stahl,[(3,h),(3,8),(5,4),(19,1.6),(20,0),(0,0)][::-1],x,FL,z,24)
    n=24;schlauch('klein',stahl,[(x+math.cos(i/n*math.tau)*15,FL+42,z+math.sin(i/n*math.tau)*15) for i in range(n+1)],1.1,8)
    for a in(0,PI/2,PI,PI*1.5):schlauch('klein',stahl,[(x,FL+46,z),(x+math.cos(a)*15,FL+42,z+math.sin(a)*15)],.8,6)
for x in(-262,-176,-88,8,96,186,270):hocker(x+R.random()*8,TZ+42+R.random()*10)
# ---------- Hängelampen über der Theke und den Nischen
HOF=[]
def haenge(x,y,z,w,c='#1f3a30',r=22):
    HOF.append([x,y,z,84,0])
    dreh('klein',lack('schirm'+c,c,.25,0,.15,6,.8),[(r,0),(r*.96,3),(r*.72,11),(r*.3,17),(4,19),(4,25),(1,26)],x,y,z,32);dreh('klein',lack('schirmI','#f1e6cc',.4),[(3,18),(r*.28,16.4),(r*.7,10.4),(r*.94,2.6),(r-.3,0)],x,y,z,32)
    dreh('klein',birne,[(0,0),(3,1),(4.4,4.4),(3.4,8),(1.8,11),(0,11)],x,y+3,z,14);rohr('klein',schwarz,.5,DE-y-26,x,(DE+y+26)/2,z,6);dreh('klein',messing,[(0,0),(6,0),(6,-2),(2,-5),(0,-5)][::-1],x,DE,z,16)
    lampe(x,y+1,z,'#ffca96',w,4)
for x in(-240,-80,80,240):haenge(x,FL+312,TZ-22,17)
# ---------- Sitznischen rechts
def nische(z,frei):
    x=X-56
    for d in(-1,1):
        zz=z+d*76
        kiste('moebel',eicheY,112,34,40,X-62,FL+17,zz,1);polster('moebel',gruenL,110,15,44,X-62,FL+42,zz-d*1,(0,0,0),7);kiste('moebel',eicheY,114,112,7,X-62,FL+76,zz+d*22,1.5);kiste('moebel',eiche,118,6,12,X-62,FL+133,zz+d*22,2)
        for i in(-1,0,1):polster('moebel',gruenL,36,66,12,X-62+i*36,FL+84,zz+d*14,(0,0,0),6,.25)
    kiste('theke',theke,106,6,66,X-60,FL+126,z,2,seg=3);dreh('klein',eisen,[(0,0),(22,0),(22,2),(5,6),(4,12),(4,112),(10,120),(0,120)],X-62,FL,z,24)
    haenge(X-60,FL+262,z,14,'#5b1b1a',19);krug(X-84,FL+129,z-14);krug(X-50,FL+129,z+16)
    dreh('klein',schwarz,[(0,0),(6,0),(6.4,2),(5.4,2.4),(0,2)],X-68,FL+129,z+6,20);dreh('klein',papier,[(0,0),(3,0),(3,9),(0,8)],X-68,FL+131,z+6,14);dreh('klein',flamme,[(0,0),(.8,1),(.5,2.6),(0,4.4)],X-68,FL+140,z+6,8);lampe(X-68,FL+146,z+6,'#ff9040',.9,1)
nische(-190,0);nische(50,0)
def rahmen(gr,m,b,h,x,y,z,ry,datei,name,glanz=.5,t=3.4,rb=5):
    c,s=math.cos(ry),math.sin(ry);f=lambda u,d:(x+c*u+s*d,z-s*u+c*d)
    for d in(-1,1):
        q=f(d*(b/2+rb/2),t/2);kiste(gr,m,rb,h+2*rb,t,q[0],y,q[1],1.1,(0,ry,0));q=f(0,t/2);kiste(gr,m,b,rb,t,q[0],y+d*(h/2+rb/2),q[1],1.1,(0,ry,0))
    q=f(0,1.4);flaeche('gross',bild(name,B(datei),.5,glanz),b,h,q[0],y,q[1],(0,ry,0))
rahmen('klein',eicheY,66,88,X,FL+206,-190,-PI/2,'p1.png','bp1');rahmen('klein',messing,72,79,X,FL+204,50,-PI/2,'p5.png','bp5');rahmen('klein',schwarz,50,66,X,FL+214,-70,-PI/2,'p3.png','bp3');rahmen('klein',eicheY,60,80,-X,FL+230,-50,PI/2,'p2.png','bp2');rahmen('klein',messing,84,64,-X,FL+214,390,PI/2,'p5.png','bp6');rahmen('klein',schwarz,50,66,-X,FL+214,-320,PI/2,'p3.png','bp7')
# ---------- Kamin rechts vorne
KZ=330
for d in(-1,1):kiste('huelle',zi,52,150,30,X-26,FL+75,KZ+d*62,.8)
kiste('huelle',zi,52,44,154,X-26,FL+172,KZ,.8);kiste('huelle',zi,40,DE-FL-200,120,X-20,(DE+FL+200)/2,KZ,.8);kiste('theke',eicheZ,66,11,178,X-31,FL+200,KZ,2);kiste('huelle',stein,86,9,178,X-42,FL+4,KZ,2)
kiste('huelle',asche,3,150,96,X-3,FL+75,KZ,0);kiste('huelle',asche,48,3,96,X-26,FL+10,KZ,.5)
for i in range(6):w=R.random()*.5-.25;schlauch('klein',lack('scheit','#2a160c',.95,0,.5,20),[(X-22-i%3*6,FL+19+i//2*7.5,KZ-32+i%2*3),(X-26-i%3*4+w*20,FL+20+i//2*7.5,KZ),(X-20-i%2*7,FL+18+i//2*7.5,KZ+32)],[4.6,5,4.4],9)
for i in range(16):kiste('klein',glut,4,2,5,X-16-R.random()*22,FL+13,KZ-28+R.random()*56,.8,(R.random(),R.random()*3,0))
for i in range(9):
    z=KZ-26+i*6.5;h=22+R.random()*26;dreh('klein',leucht('feuer%d'%(i%3),['#ff7a1c','#ffa53a','#ff5510'][i%3],[16,24,11][i%3]),[(0,0),(3.4,h*.2),(2.6,h*.5),(1,h*.8),(0,h)],X-20-R.random()*12,FL+22+R.random()*8,z,8,(R.random()*.3-.15,0,R.random()*.2-.1))
lampe(X-44,FL+42,KZ,'#ff6a24',26,14);lampe(X-20,FL+30,KZ,'#ff8a3a',10,8)
for i,(z,h) in enumerate([(-58,24),(-44,17),(50,30)]):dreh('klein',messing,[(0,0),(5,0),(5,1.5),(1.4,3),(1.2,h-3),(2.8,h-1),(2.8,h),(0,h)],X-36,FL+205.6,KZ+z,14);dreh('klein',papier,[(0,0),(1.6,0),(1.6,15),(0,15)],X-36,FL+205+h,KZ+z,10);dreh('klein',flamme,[(0,0),(.7,.9),(.4,2.4),(0,4)],X-36,FL+221+h,KZ+z,8);lampe(X-36,FL+226+h,KZ+z,'#ff9a48',.7,1)
kiste('klein',eicheZ,9,34,34,X-14,FL+224,KZ,2,(0,0,0));dreh('klein',keram,[(0,0),(13,0),(13,1.4),(0,1.4)],X-19,FL+224,KZ,28,(0,0,PI/2));kiste('klein',schwarz,.8,9,1.2,X-21,FL+227.5,KZ,.2);kiste('klein',schwarz,.8,1.2,7,X-21,FL+224,KZ-3,.2)
# Ohrensessel am Kamin
polster('moebel',rotL,58,24,58,X-92,FL+44,KZ-150+4,(0,.5,0),9);polster('moebel',rotL,60,86,17,X-79,FL+82,KZ-176,(-.16,.5,0),8,.3)
for d in(-1,1):polster('moebel',rotL,14,40,58,X-92+d*32*math.cos(.5),FL+58,KZ-147-d*32*math.sin(.5),(0,.5,0),6.5)
for a,b in((-1,-1),(1,-1),(-1,1),(1,1)):rohr('klein',eicheY,2.6,32,X-92+a*26,FL+16,KZ-146+b*26,10)
# ---------- Vorderwand: Tür, Dart, Tafel, Garderobe
TX=-210
kiste('moebel',eicheY,118,340,8,TX,FL+171,Z+12,1.5)
for d in(-1,1):kiste('moebel',eicheY,15,356,20,TX+d*66,FL+178,Z-4,2)
kiste('moebel',eiche,150,17,22,TX,FL+352,Z-5,3)
for a,b,c,e in((-26,96,44,150),(26,96,44,150)):kiste('moebel',eicheY,c,150,4,TX+a,FL+b,Z+6.4,3)
flaeche('gross',nacht,96,122,TX,FL+256,Z+7.4,(0,PI,0))
for u in(-49,-16,16,49):kiste('moebel',eicheY,5,130,5,TX+u,FL+256,Z+5.5,1)
for v in(-63,0,63):kiste('moebel',eiche,103,5,5,TX,FL+256+v,Z+5.5,1)
dreh('klein',messing,[(0,0),(4,0),(4,1),(1.4,2),(1.4,7),(4,9),(4.6,12),(3,15),(0,16)],TX+48,FL+158,Z+7,16,(-PI/2,0,0))
dreh('klein',schwarz,[(0,0),(46,0),(46,5),(38,6),(0,6)],110,FL+262,Z,48,(-PI/2,0,0));flaeche('gross',bild('dart',B('dart.png'),.9),80,80,110,FL+262,Z-6.6,(0,PI,0))
# Rückwand der Dartscheibe aus Kork, Strahler
kiste('moebel',kork,120,130,3,110,FL+258,Z-1.6,1);
for d in(-1,1):kiste('moebel',eicheY,6,140,5,110+d*62,FL+258,Z-2.5,1.4);kiste('moebel',eiche,130,6,5,110,FL+258+d*68,Z-2.5,1.4)
lampe(110,DE-26,Z-110,'#ffe2bf',30,3,'SPOT',(110,FL+250,Z),None,.75);rohr('klein',schwarz,5,16,110,DE-26,Z-114,14,(1.1,0,0))
rahmen('klein',kieferX,104,138,-20,FL+232,Z,PI,'p4.png','bp4',0,4,7);lampe(-20,DE-26,Z-96,'#ffe2bf',14,3,'SPOT',(-20,FL+230,Z),None,.8)
kiste('moebel',eiche,150,12,4,310,FL+230,Z-3,1.6)
for i in range(6):
    x=250+i*24;schlauch('klein',messing,[(x,FL+230,Z-5),(x,FL+226,Z-13),(x,FL+231,Z-17),(x,FL+236,Z-17)],1,7)
def jacke(x,m,l=78,b=17):
    bm=bmesh.new();V=[];n=26
    for j in range(14):
        t=j/13;y=FL+232-l*t;br=(5+b*min(1,(t*4.5)**.7))*(1+.12*math.sin(t*5+x))
        V.append([bm.verts.new(P(x+math.cos(a)*br*(1+.09*math.sin(a*5+x)),y+1.6*math.sin(a*3+j),Z-12+math.sin(a)*(4+5*t)*(1+.35*math.sin(a*7+x+j*.2)))) for a in(i/n*math.tau for i in range(n))])
    for p,q in zip(V,V[1:]):
        for i in range(n):bm.faces.new((p[i],p[(i+1)%n],q[(i+1)%n],q[i]))
    bm.faces.new(V[0]);obj(fertig(bm),m,'moebel',glatt=180)
jacke(250,stoff);jacke(298,stoff2,104,20);jacke(346,lack('stoff3','#22362b',.95,0,.4,20),84,18)
dreh('klein',stoff2,[(0,9),(8,8.6),(10.4,5),(10.6,0),(19,-1),(19.4,-.2),(0,0)],370,FL+240,Z-14,28,(-.9,0,.1))
# Fass als Stehtisch in der Ecke
def fass(x,z):
    dreh('moebel',holz('fassh','#3a2212','#7a5230',2,.55),[(0,0),(30,0),(33,6),(38,40),(39,62),(38,84),(33,118),(30,124),(0,124)],x,FL,z,30)
    for h,r in((10,34.4),(34,38),(90,38),(114,34.4)):dreh('klein',eisen,[(r-1,h-4),(r+.6,h-4),(r+.6,h+4),(r-1,h+4)],x,FL,z,30)
    dreh('theke',theke,[(0,0),(48,0),(50,2),(50,5),(48,7),(0,7)],x,FL+124,z,40)
fass(X-92,Z-88);krug(X-104,FL+131,Z-96);krug(X-76,FL+131,Z-80);haenge(X-92,FL+290,Z-88,12)
fass(-X+88,-Z+240);krug(-X+80,FL+131,-Z+250);dreh('klein',eisen,[(0,0),(9,0),(10,1),(9,2.4),(0,1.6)],-X+104,FL+131,-Z+232,24);
kiste('klein',kieferX,54,6,38,-X+36,FL+3,-Z+130,1);
for i in range(3):
    for j in range(2):kiste('moebel',kieferX,58,26,40,-X+36,FL+13+i*27,-Z+80+j*44,1.2) if (i<2 or j==0) else None
# Schirmständer, Fußmatte, Heizkörper
kiste('klein',lack('matte','#1c1a18',.98,0,.4,40),110,1.6,66,TX,FL+1,Z-46,.6)
for k,b,a,e in FEN:
    # Gussheizkörper: Glieder aus zwei Säulen, oben und unten verbunden, Ventil und Rohre
    for i in range(14):
        z=k-52+i*8
        for y in(FL+22,FL+110):kiste('moebel',guss,19,12,7.3,-X+18,y,z,3.2,seg=3)
        for d in(-6.4,0,6.4):rohr('klein',guss,2.35,84,-X+18+d,FL+66,z,8)
    for y in(FL+21,FL+111):rohr('klein',guss,2.6,118,-X+18,y,k,10,(PI/2,0,0))
    rohr('klein',guss,1.7,22,-X+18,FL+10,k-62,10);rohr('klein',guss,1.7,22,-X+18,FL+10,k+62,10);dreh('klein',keram,[(0,0),(3.6,.4),(4,3),(3.6,8),(0,9)],-X+18,FL+111,k+60,16,(PI/2,0,0))
    for d in(-44,44):
        for q in(-6,6):kiste('klein',guss,4,17,4,-X+18+q,FL+8.5,k+d,1)
# ---------- Wandleuchten
def leuchte(x,y,z,ry,w=9):
    c,s=math.cos(ry),math.sin(ry);HOF.append([x+s*20,y+7,z+c*20,60,0])
    dreh('klein',messing,[(0,0),(6,0),(6,1.4),(3,3),(0,3)],x,y-8,z,18,(PI/2*c,0,-PI/2*s));schlauch('klein',messing,[(x+s*2,y-8,z+c*2),(x+s*12,y-10,z+c*12),(x+s*17,y-5,z+c*17),(x+s*17,y,z+c*17)],1.1,8)
    dreh('klein',leucht('schirmL','#ffcc98',5),[(8,0),(7.6,.2),(6,11),(4.6,15)],x+s*17,y,z+c*17,20);dreh('klein',messing,[(0,-1),(5,-1),(8.4,0),(8.4,.8),(0,.8)],x+s*17,y,z+c*17,20);lampe(x+s*17,y+8,z+c*17,'#ffc792',w,7)
for z in(-420,-50,300,480):leuchte(-X,FL+(262 if abs(z)>200 else 306),z,PI/2)
leuchte(470,FL+286,Z,PI);leuchte(-108,FL+262,Z,PI);leuchte(-460,FL+300,-Z,0);leuchte(440,FL+300,-Z,0);leuchte(X,FL+270,-300,-PI/2);leuchte(X,FL+270,170,-PI/2)
# ---------- Neonschrift über dem Büfett und an der Vorderwand
def neon(text,x,y,z,ry,g,w):
    c=bpy.data.curves.new('n','FONT');c.body=text;c.size=g*E;c.align_x='CENTER';c.align_y='CENTER';c.fill_mode='NONE';c.bevel_depth=.9*E;c.bevel_resolution=1;c.resolution_u=5
    f='/System/Library/Fonts/Supplemental/Brush Script.ttf'
    if os.path.exists(f):c.font=bpy.data.fonts.load(f)
    o=bpy.data.objects.new('n',c);bpy.context.scene.collection.objects.link(o);dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));bpy.data.objects.remove(o)
    me.transform(Matrix.Rotation(PI/2,4,'X'));obj(me,neonR,'neon',(x,y,z),(0,ry,0),180);lampe(x+math.sin(ry)*14,y,z+math.cos(ry)*14,'#ff4a28',w,10,'AREA',(x+math.sin(ry)*200,y-40,z+math.cos(ry)*200),(g*3.6,g*.7))
kiste('klein',schwarz,210,3,3,0,FL+430,-Z+9,.6);neon('Deckelflug',0,FL+452,-Z+12,0,58,5);neon('Prost!',-370,FL+262,Z-8,PI,60,2.5)
# Lichterkette
for w,(x0,z0,x1,z1) in enumerate([(-X+4,-Z+60,-X+4,Z-60)]):
    pts=[]
    for i in range(61):
        u=i/60;x=x0+(x1-x0)*u;z=z0+(z1-z0)*u;y=DE-30-14*abs(math.sin(u*PI*6));pts.append((x+4,y,z))
        if i%3==1:dreh('klein',warm,[(0,-4),(1.6,-2.6),(1.8,-1),(.8,.6),(0,.6)],x+4,y-1,z,8);HOF.append([round(x+7,1),round(y-3,1),round(z,1),15,1+i*1.7])
    schlauch('klein',schwarz,pts,.35,5)
for z in range(-540,541,120):lampe(-X+12,DE-46,z,'#ffca96',1.4,8)
# ---------- Grundlicht: Lampe über dem Spieltisch (im Spiel echt) wirft auch in den Raum
lampe(-20,DE-20,20,'#ffe7ca',46,16);lampe(0,DE-12,-250,'#ffdfba',13,20);lampe(-60,DE-12,330,'#ffdfba',15,20)
for k,b,a,e in FEN:lampe(-X-30,(a+e)/2,k,'#7e94bd',9,1,'AREA',(0,-60,k),(b,e-a))
print('Teile',{k:len(v) for k,v in TEILE.items()})
SICHT={'v1':((0,120,250),(0,20,-300),62),'v2':((-150,90,-150),(400,20,200),70),'v3':((150,90,-200),(-250,30,420),70),'v4':((200,100,120),(-500,40,-120),70),'s1':((330,90,240),(-40,-30,-60),60),'s2':((190,60,120),(20,-125,60),60),'s3':((-60,110,300),(0,20,-200),60)}
if A[0]=='vorschau':
    kiste('probe',theke,180,6,180,0,-3,0,2)
    for n in A[1:] or SICHT:rendern('k_'+n,*SICHT[n],n=48)
def umgebung(name,ort,w=256,n=512):
    """Rundumbild für Spiegelungen, als PNG mit gemeinsamem Exponenten im Alphakanal"""
    s=bpy.context.scene;s.render.use_compositing=False;s.compositing_node_group=None # sonst liefert der Entrauscher von backe() sein Bild statt der Rundumsicht
    kamera(ort,(ort[0],ort[1],ort[2]-10));c=s.camera;c.data.type='PANO';c.data.panorama_type='EQUIRECTANGULAR';c.rotation_euler=(PI/2,0,0)
    s.render.resolution_x=w*2;s.render.resolution_y=w;s.cycles.samples=n;s.cycles.use_denoising=True;s.render.image_settings.file_format='OPEN_EXR';s.render.image_settings.color_depth='32';s.render.filepath=B(name+'.exr');bpy.ops.render.render(write_still=True)
    q=bpy.data.images.load(B(name+'.exr'));a=np.empty(w*2*w*4,np.float32);q.pixels.foreach_get(a);a=a.reshape(w,w*2,4)[...,:3]
    m=np.maximum(a.max(2),1e-6);e=np.clip(np.ceil(np.log2(m))+128,1,255);r=np.clip(a/np.exp2(e-128)[...,None],0,1)
    return np.concatenate([np.repeat((e/255)[...,None],3,2),r],0) # Zeilen von unten: unten der Exponent, oben die Farbe
def backen(gross,n):
    G={'raum':['boden','huelle','taefel'],'ding':['moebel','theke','gross','klein','flaschen','neon']}
    for k,L in G.items():
        TEILE[k]=[o for g in L for o in TEILE.pop(g)];verbinde(k)
    augen=[(math.cos(i*PI/4+.2)*r,y,math.sin(i*PI/4+.2)*r) for i in range(8) for r,y in((300,60),(230,300))]+[(0,40,0),(0,430,120),(0,250,-250),(0,430,-120)]
    sichtbar(['raum','ding'],augen)
    DI={'raum':lambda x,y,z:.62 if y<FL+4 else .5 if y>DE-30 else 1,'ding':lambda x,y,z:1.35 if z<-420 and y>FL+150 else 1}
    teile=[];MAX=3.
    for k in G:
        o=TEILE[k][0];entfalte(o,.0006,DI[k])
        im,a=backe(o,gross,n,auge=(0,130,0));print(k,'gebacken',a[...,:3].mean(),np.percentile(a[...,:3],[50,95,99.5]),flush=True)
        a=entrausche(im,B(k+'.exr'));speichere(a,k,MAX);teile.append((k,o))
    packen(teile,B('kneipe.bin'),{'max':MAX,'hof':HOF+[[o.location.x/E,o.location.z/E,-o.location.y/E,16,1+i*2.3] for i,o in enumerate(q for q in bpy.data.objects if q.type=='LIGHT' and q.data.energy<1.2*bau.HELL)]})
    rundum()
def rundum():
    e=umgebung('umgebung',(0,50,0));h,w=e.shape[:2];e=np.roll(e,-w//4,1);e=np.concatenate([e,np.ones((h,w,1))],2) # three.js zählt ab +x, Blender ab Blickrichtung -z
    im=bpy.data.images.new('e',w,h,alpha=False);im.colorspace_settings.name='Non-Color';im.pixels.foreach_set(e.astype(np.float32).ravel());im.filepath_raw=B('kneipe_licht.png');im.file_format='PNG';im.save()
if A[0]=='backen':backen(int(A[1]) if len(A)>1 else 1024,int(A[2]) if len(A)>2 else 64)
if A[0]=='umgebung':rundum()   # nur das Rundumbild neu, dauert eine Minute
