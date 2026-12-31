"""Holz der Tischplatte, gerechnet aus Jahresringen: Jede Bohle ist ein Schnitt durch einen eigenen Stamm. python3 tisch.py
Ergebnis raum/tisch.webp: Breite 132, Länge 268 Einheiten (die ganze Platte, nichts wiederholt sich). Beine und Zargen nehmen Ausschnitte daraus."""
import os,numpy as np
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__));W,L=1024,2048;U=132/W;R=np.random.default_rng(12)
def rausch(h,w,a,b,okt=3):
    """weiches Rauschen, a×b Wellen längs×quer"""
    s=np.zeros((h,w),np.float32);k=1
    for _ in range(okt):
        n=R.random((max(2,int(a))+3,max(2,int(b))+3)).astype(np.float32);s+=k*(np.asarray(Image.fromarray(n).resize((w,h),Image.BICUBIC,box=(1,1,n.shape[1]-1,n.shape[0]-1)))-.5);a*=2;b*=2;k*=.5
    return s
misch=lambda a,b,t:a+(b-a)*t[...,None]
C=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)],np.float32)**2.2
bild=np.zeros((L,W,3),np.float32);x0=0;BR=[152,186,160,178,166,182]
for i,b in enumerate(BR):
    y,x=np.mgrid[0:L,0:b].astype(np.float32);x=(x-b/2)*U;y=y*U
    mitte=R.uniform(-5,5)+7*rausch(L,b,3,1,2);tief=R.uniform(1.5,7)+5*rausch(L,b,2.5,1,2)
    r=np.sqrt((x-mitte)**2+tief**2)+y*R.choice([-1,1])*R.uniform(.010,.024)+.55*rausch(L,b,14,3,3)
    ast=0
    if i in(1,4): # Ast: die Ringe laufen um ihn herum
        ax,ay=R.uniform(-5,5),R.uniform(60,210);q=np.sqrt((x-ax)**2+((y-ay)/1.5)**2);r+=4.5*np.exp(-(q/4.2)**2);ast=np.exp(-(q/1.35)**4)
    p=r*R.uniform(1.0,1.35)+.5*np.sin(r*.9);f=p%1;spaet=np.clip((f-.25)/.7,0,1)**2.2*np.clip((1-f)/.06,0,1)
    faser=rausch(L,b,26,b/2.2,2);fein=rausch(L,b,120,b,1)
    # Poren: kurze dunkle Striche, dichter im Frühholz
    n=R.random((L,b)).astype(np.float32);po=(n>.985-.02*(f<.3)).astype(np.float32);k=np.zeros_like(po)
    for j in range(22):k=np.maximum(k,np.roll(po,j,0)*(1-j/26))
    c=misch(C('#a47a50'),C('#6f4827'),np.clip(spaet*.8+.18+faser*.5,0,1));c=misch(c,C('#3a2414'),np.clip(k*.42+np.clip(fein,0,1)*.12,0,1))
    c=c*(1+.28*rausch(L,b,3,1.5,3))[...,None]*R.uniform(.84,1.12)*np.array([1,R.uniform(.97,1.02),R.uniform(.93,1.04)],np.float32)
    if i in(1,4):c=misch(c,C('#2e1a0e'),ast*.8)
    d=np.minimum(np.arange(b),b-1-np.arange(b));c*=(1-.75*np.exp(-(d/1.5)**2))[None,:,None] # Fuge
    bild[:,x0:x0+b]=c;x0+=b
# Gebrauch: dunkle Flecken, Glasränder, feine Kratzer
bild*=(1+.16*rausch(L,W,9,5,4))[...,None]
y,x=np.mgrid[0:L,0:W].astype(np.float32)
for _ in range(9):
    a,b=R.uniform(0,W),R.uniform(0,L);q=np.hypot(x-a,y-b);w=np.arctan2(y-b,x-a);s=R.uniform(0,6.3);bild*=(1-R.uniform(.10,.26)*np.exp(-((q-R.uniform(44,50))/2.6)**2)*(.35+.65*np.clip(np.cos(w-s)+.4,0,1)))[...,None]
from PIL import ImageDraw
m=Image.new('L',(W,L));g=ImageDraw.Draw(m)
for _ in range(170):
    a,b=R.uniform(0,W),R.uniform(0,L);w=R.normal(1.57,.7);l=R.uniform(15,120);g.line((a,b,a+np.cos(w)*l,b+np.sin(w)*l),fill=int(R.uniform(20,75)))
bild=misch(bild,C('#b08f6a'),np.asarray(m,np.float32)/255*.5)
for a in(0,1):bild=.72*bild+.14*(np.roll(bild,1,a)+np.roll(bild,-1,a)) # Poren nicht pixelhart
im=Image.fromarray((np.clip(bild,0,1)**(1/2.2)*255+.5).astype(np.uint8));os.makedirs(D+'/../out/blender',exist_ok=True)
im.save(D+'/../../raum/tisch.webp',quality=58,method=6);im.resize((W//2,L//2),Image.LANCZOS).save(D+'/../../raum/tisch_k.webp',quality=66,method=6);im.rotate(90,expand=1).save(D+'/../out/blender/v.png')
