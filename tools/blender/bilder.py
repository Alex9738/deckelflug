"""Malt Etiketten, Plakate, Dartscheibe und Neonschrift für die Räume (eigene Motive). python3 bilder.py"""
import os,math,random
from PIL import Image,ImageDraw,ImageFont,ImageFilter
D=os.path.dirname(os.path.abspath(__file__));O=os.path.join(D,'..','out','blender');os.makedirs(O,exist_ok=True)
S='/System/Library/Fonts/Supplemental/'
def F(n,g):
    try:return ImageFont.truetype(S+n,g)
    except OSError:return ImageFont.load_default(g)
G,GB,IM='Georgia.ttf','Georgia Bold.ttf','Impact.ttf'
random.seed(4)
def alt(im,k=.10):
    """Papier altern: Flecken, Rand, Korn"""
    w,h=im.size;n=Image.effect_noise((w//8,h//8),70).resize((w,h),3).convert('L');m=Image.effect_noise((w,h),26).convert('L')
    b=Image.new('RGB',(w,h),'#6b4a22');im=Image.composite(b,im,n.point(lambda v:max(0,v-118)*k*9));return Image.blend(im,Image.merge('RGB',(m,)*3),.05)
def mitte(d,x,y,t,f,c,**k):d.text((x,y),t,font=f,fill=c,anchor='mm',**k)
def etikett(name,grund,akz,wort,klein,form):
    im=Image.new('RGB',(512,256),grund);d=ImageDraw.Draw(im)
    for x in(128,384):
        if form==0:d.ellipse((x-104,34,x+104,222),fill=akz,outline='#e6c878',width=5)
        elif form==1:d.rectangle((x-108,40,x+108,216),outline=akz,width=7);d.rectangle((x-96,52,x+96,204),outline=akz,width=2)
        else:d.polygon([(x,24),(x+110,80),(x+92,226),(x-92,226),(x-110,80)],fill=akz)
        c=akz if form==1 else grund;mitte(d,x,116,wort,F(GB,42),c);mitte(d,x,164,klein,F(G,20),c)
    d.rectangle((0,0,511,12),fill=akz);d.rectangle((0,244,511,255),fill=akz);alt(im,.03).save(f'{O}/et_{name}.png')
for q in[('a','#efe3c8','#7d1d14','Korn','vom Hof',1),('b','#1d2b22','#c9a14a','Kräuter','35 %',0),('c','#f1ead8','#23405e','Klarer','eiskalt',2),('d','#2a1610','#d2a45c','Rum','gelagert',0),('e','#e9d9b0','#3c5a2c','Birne','Obstbrand',1),('f','#111','#d8c9a8','Whisky','12 Jahre',1)]:etikett(*q)
def plakat(name,w,h,f):
    im=Image.new('RGB',(w,h));f(im,ImageDraw.Draw(im));alt(im).save(f'{O}/{name}.png')
def p1(im,d):
    im.paste('#e3cfa0',(0,0,*im.size));d.ellipse((90,170,510,590),fill='#c4502e');d.ellipse((150,230,450,530),fill='#e8dcb8')
    d.polygon([(230,330),(390,330),(375,560),(245,560)],fill='#d99a2b');d.rounded_rectangle((225,290,395,345),22,fill='#fff8e8');d.arc((375,360,450,500),-90,90,fill='#7a4a1a',width=16)
    mitte(d,300,100,'FRISCH',F(IM,120),'#23382f');mitte(d,300,680,'VOM FASS',F(IM,96),'#23382f');mitte(d,300,760,'Hausbräu seit eh und je',F(G,30),'#7d1d14')
def p2(im,d):
    w,h=im.size
    for y in range(h):d.line((0,y,w,y),fill=(int(40+y*.10),int(70+y*.09),int(84+y*.03)))
    d.polygon([(0,520),(180,300),(300,430),(430,240),(600,470),(600,800),(0,800)],fill='#223a35');d.polygon([(0,640),(230,480),(600,660),(600,800),(0,800)],fill='#162722');d.ellipse((400,90,490,180),fill='#f0dfae')
    mitte(d,300,720,'Abends am See',F(GB,44),'#e9dcb6')
def p3(im,d):
    im.paste('#7d1d14',(0,0,*im.size));d.rectangle((24,24,576,776),outline='#e6c878',width=6)
    for i in range(21):
        a=i/21*math.tau;d.polygon([(300+math.cos(a-.13)*170,330+math.sin(a-.13)*170),(300+math.cos(a)*205,330+math.sin(a)*205),(300+math.cos(a+.13)*170,330+math.sin(a+.13)*170)],fill='#e6c878')
    d.ellipse((130,160,470,500),fill='#e6c878');d.ellipse((165,195,435,465),fill='#23382f');mitte(d,300,330,'1',F(IM,190),'#efe2c6');mitte(d,300,590,'DECKEL',F(IM,84),'#efe2c6');mitte(d,300,680,'STAMMTISCH',F(IM,62),'#e6c878')
def p4(im,d):
    im.paste('#1b1d20',(0,0,*im.size));mitte(d,300,80,'Heute',F('Chalkduster.ttf',64),'#f2efe6')
    for i,(a,b) in enumerate([('Helles 0,5','3,90'),('Weizen','4,20'),('Radler','3,80'),('Apfelschorle','3,20'),('Brezel','2,00'),('Gulasch','8,50'),('Käseteller','7,90')]):
        d.text((50,170+i*78),a,font=F('Chalkduster.ttf',36),fill=['#f2efe6','#f0d58a','#cfe0d0'][i%3]);d.text((550,170+i*78),b,font=F('Chalkduster.ttf',36),fill='#f2efe6',anchor='ra')
def p5(im,d):
    im.paste('#d8c8a6',(0,0,*im.size))
    for i in range(9):
        x=60+i*56;hh=170+random.randrange(40);d.ellipse((x+4,380-hh,x+40,420-hh),fill='#4b3524');d.rounded_rectangle((x-8,420-hh,x+52,520),16,fill=['#3a2a1d','#5a4632','#2b211a'][i%3])
    d.rectangle((30,520,570,526),fill='#4b3524');mitte(d,300,590,'Kegelclub 1974',F(G,40),'#3a2a1d')
plakat('p1',600,800,p1);plakat('p2',600,800,p2);plakat('p3',600,800,p3);plakat('p4',600,800,p4);plakat('p5',600,660,p5)
# Dartscheibe
im=Image.new('RGB',(1024,1024),'#14110f');d=ImageDraw.Draw(im)
def ring(r,a,b):
    for i in range(20):d.pieslice((512-r,512-r,512+r,512+r),i*18-99,i*18-81,fill=a if i%2 else b)
for r,a,b in[(400,'#9c2024','#1e5c36'),(376,'#dfcfa6','#17120f'),(250,'#9c2024','#1e5c36'),(226,'#dfcfa6','#17120f')]:ring(r,a,b)
d.ellipse((474,474,550,550),fill='#1e5c36');d.ellipse((494,494,530,530),fill='#9c2024')
for i,z in enumerate([20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5]):
    a=math.radians(i*18-90);mitte(d,512+math.cos(a)*452,512+math.sin(a)*452,str(z),F('Arial Bold.ttf',50),'#e8e2d4')
    a+=math.radians(9);d.line((512+math.cos(a)*38,512+math.sin(a)*38,512+math.cos(a)*400,512+math.sin(a)*400),fill='#b9b4a8',width=3)
for r in(400,376,250,226,38,18):d.ellipse((512-r,512-r,512+r,512+r),outline='#b9b4a8',width=3)
im.save(f'{O}/dart.png')
# Straße bei Nacht vor dem Fenster, unscharf
im=Image.new('RGB',(1024,1024),'#070b18');d=ImageDraw.Draw(im)
for y in range(620):d.line((0,y,1024,y),fill=(8+y//40,12+y//30,30+y//16))
for i in range(9):
    x=i*120-20;h=260+random.randrange(260);d.rectangle((x,760-h,x+112,780),fill='#0b0f1a')
    for a in range(5):
        for b in range(3):
            if random.random()<.38:d.rectangle((x+14+b*32,780-h+a*60,x+32+b*32,810-h+a*60),fill=random.choice(['#ffc56b','#ffdf9f','#8fb4d8']))
d.rectangle((0,770,1024,1024),fill='#0c0d12')
for i in range(26):
    x=random.randrange(1024);y=random.randrange(690,960);r=random.randrange(8,30);d.ellipse((x-r,y-r*.8,x+r,y+r*.8),fill=random.choice(['#ff9a3c','#ffd48a','#ff4a34','#ffe9c8','#5b8bd0']))
im.filter(ImageFilter.GaussianBlur(9)).save(f'{O}/nacht.png')
