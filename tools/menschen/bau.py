"""Baut die Gäste aus MakeHuman-Daten (CC0): python3 -I tools/menschen/bau.py <mpfb-ordner> <systemassets-ordner> [name …]
   Beide Pakete liegen nicht im Repo (Quellen in der README). Vom Programm MPFB wird nur der Datenordner gelesen.
   Heraus kommt leute/<name>.bin: u32 Länge, Kopf (JSON), dann gzip mit der Form, dann die Bilder (WebP)."""
import sys,os,json,gzip,struct,base64,io,glob
import numpy as np
from PIL import Image,ImageFilter,ImageDraw
MP,MH=sys.argv[1]+'/data/',sys.argv[2]+'/'
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../')
LEUTE={
 'rosi':dict(g='f',alter=.52,rasse=dict(caucasian=1),fett=.5,muskel=.5,gross=.5,haut='middleage_caucasian_female',haar='ponytail01',hf='#8a5228',auge='green',braue='eyebrow001',zeug='female_casualsuit01',
   form={'nose/nose-scale-horiz-decr':.4,'cheek/#-cheek-bones-incr':.5,'mouth/mouth-scale-horiz-incr':.4,'chin/chin-width-decr':.4,'eyes/#-eye-scale-incr':.35}),
 'gerda':dict(g='f',alter=.95,rasse=dict(caucasian=1),fett=.62,muskel=.4,gross=.55,haut='old_caucasian_female',haar='afro01',hf='#b8b2a8',auge='lightblue',braue='eyebrow003',zeug='female_elegantsuit01',
   form={'nose/nose-scale-vert-incr':.4,'cheek/#-cheek-volume-incr':.6,'chin/chin-jaw-drop-incr':.3,'head/head-round':.6}),
 'inge':dict(g='f',alter=.72,rasse=dict(caucasian=1),fett=.6,muskel=.45,gross=.5,haut='middleage_caucasian_female',haar='short03',hf='#8a3c20',auge='brown',braue='eyebrow005',zeug='female_elegantsuit01',
   form={'nose/nose-hump-incr':.5,'nose/nose-scale-depth-incr':.4,'head/head-oval':.6,'chin/chin-height-incr':.4,'mouth/mouth-upperlip-volume-decr':.4}),
 'moni':dict(g='f',alter=.5,rasse=dict(african=1),fett=.5,muskel=.5,gross=.55,haut='young_african_female',haar='afro01',hf='#1d1512',auge='brown',braue='eyebrow010',zeug='female_casualsuit01',
   form={'cheek/#-cheek-bones-incr':.6,'chin/chin-width-decr':.3,'eyes/#-eye-scale-incr':.3}),
 'elke':dict(g='f',alter=.6,rasse=dict(asian=1),fett=.45,muskel=.45,gross=.62,haut='middleage_asian_female',haar='bob01',hf='#1c1614',auge='brown',braue='eyebrow002',zeug='female_casualsuit01',
   form={'head/head-round':.4,'nose/nose-scale-horiz-decr':.3}),
 'schorsch':dict(g='m',alter=.97,rasse=dict(caucasian=1),fett=.72,muskel=.45,gross=.45,haut='old_caucasian_male',haar='short04',hf='#b4b0a8',auge='blue',braue='eyebrow012',zeug='male_worksuit01',stirn=.25,bart=.75,fur=4,
   form={'nose/nose-scale-horiz-incr':.7,'nose/nose-volume-incr':.5,'cheek/#-cheek-volume-incr':.6,'ears/#-ear-scale-incr':.5,'head/head-square':.4}),
 'kalle':dict(g='m',alter=.62,rasse=dict(african=1),fett=.58,muskel=.66,gross=.45,haut='middleage_african_male',haar='short02',hf='#17110f',auge='brown',braue='eyebrow012',zeug='male_casualsuit04',bart=.6,fur=2,
   form={'head/head-square':.5,'chin/chin-width-incr':.5,'neck/neck-scale-horiz-incr':.3}),
 'pit':dict(g='m',alter=.5,rasse=dict(asian=1),fett=.45,muskel=.5,gross=.5,haut='young_asian_male',haar='short01',hf='#1a1513',auge='brownlight',braue='eyebrow008',zeug='male_casualsuit02',bart=0,
   form={'head/head-oval':.4,'chin/chin-prominent-incr':.3}),
}
# ---------- Einlesen
def obj(f):
    v,t,q,g=[],[],[],None;fs=[]
    for z in open(f,errors='ignore'):
        a=z.split()
        if not a:continue
        if a[0]=='v':v.append([float(x) for x in a[1:4]])
        elif a[0]=='vt':t.append([float(x) for x in a[1:3]])
        elif a[0]=='f':
            p=[[int(y)-1 for y in x.split('/')[:2]] for x in a[1:]]
            for i in range(1,len(p)-1):fs.append((p[0],p[i],p[i+1]))
    return np.array(v),np.array(t),np.array(fs)
BV,BT,BF=obj(MP+'3dobjs/base.obj')
_z={}
def ziel(n):
    if n not in _z:
        f=MP+'targets/'+n+'.target.gz'
        if not os.path.exists(f):_z[n]=None
        else:
            a=np.array([[float(x) for x in z.split()] for z in gzip.open(f,'rt',errors='ignore') if z.strip() and z[0]!='#']).reshape(-1,4);_z[n]=(a[:,0].astype(int),a[:,1:])
    return _z[n]
fehlt=set()
def dazu(V,n,w):
    if abs(w)<1e-4:return
    z=ziel(n)
    if z is None:fehlt.add(n);return
    np.add.at(V,z[0],z[1]*w)
def zwischen(x,a,b,c):return {a:1-2*x,b:2*x} if x<.5 else {b:2-2*x,c:2*x-1}
def koerper(p):
    V=BV.copy();s={'f':'female','m':'male'}[p['g']];al={'young':2-2*p['alter'],'old':2*p['alter']-1} if p['alter']>=.5 else {'young':1}
    mu=zwischen(p['muskel'],'minmuscle','averagemuscle','maxmuscle');fe=zwischen(p['fett'],'minweight','averageweight','maxweight');M='macrodetails/'
    h=p['gross'];hn,hw=('maxheight',2*h-1) if h>.5 else ('minheight',1-2*h)
    for a,wa in al.items():
        for r,w in p['rasse'].items():dazu(V,f'{M}{r}-{s}-{a}',wa*w)
        for m,wm in mu.items():
            for f,wf in fe.items():
                w=wa*wm*wf;dazu(V,f'{M}universal-{s}-{a}-{m}-{f}',w);dazu(V,f'{M}height/{s}-{a}-{m}-{f}-{hn}',w*hw)
                dazu(V,f'{M}proportions/{s}-{a}-{m}-{f}-idealproportions',w*.4)
                if s=='female':dazu(V,f'breast/{s}-{a}-{m}-{f}-averagecup-averagefirmness',w)
    for n,w in p.get('form',{}).items():
        for q in ('lr' if '#' in n else ' '):dazu(V,n.replace('#',q),w)
    return V
def mhclo(f):
    vi,w,of,sk,weg=[],[],[],{},[];art=None
    for z in open(f,errors='ignore'):
        a=z.split()
        if not a or a[0][0]=='#':continue
        if a[0]=='verts':art='v';continue
        if a[0]=='delete_verts':art='d';continue
        if a[0]=='material':continue
        if a[0] in('x_scale','y_scale','z_scale'):sk['xyz'.index(a[0][0])]=(int(a[1]),int(a[2]),float(a[3]));continue
        if art=='v' and (a[0].isdigit()):
            if len(a)==1:vi.append([int(a[0])]*3);w.append([1,0,0]);of.append([0,0,0])
            else:vi.append([int(x) for x in a[:3]]);w.append([float(x) for x in a[3:6]]);of.append([float(x) for x in a[6:9]])
        elif art=='d':
            i=0
            while i<len(a):
                if i+2<len(a) and a[i+1]=='-':weg+=range(int(a[i]),int(a[i+2])+1);i+=3
                else:weg.append(int(a[i]));i+=1
        elif art=='v':art=None
    return dict(vi=np.array(vi),w=np.array(w),of=np.array(of),sk=sk,weg=np.array(weg,int))
def passe(c,V):
    s=np.array([abs(V[c['sk'][k][0]][k]-V[c['sk'][k][1]][k])/c['sk'][k][2] if k in c['sk'] else 1 for k in range(3)])
    return (V[c['vi']]*c['w'][:,:,None]).sum(1)+c['of']*s
# ---------- Skelett: Reihenfolge und Ruhehaltung wie in p0.json, damit person.js alle gleich bewegt
def lade(k):
    d=json.load(open(R+f'p{k}.json'));b=base64.b64decode(d['bin']);A=lambda t,o,n,c:np.frombuffer(b,t,n,o).reshape(-1,c)
    for m in d['meshes']:
        m['P']=A('<u2',*m['pos'],3)*np.array(m['s'])+np.array(m['lo']);m['UV']=A('<f4',*m['uv'],2)
        if 'bd' in m:m['BD']=A('u1',*m['bd'],3)
        m['MO']=[(A('<u2',*i,1)[:,0],A('<i2',*q,3)*s) for i,q,s in m.get('mo',[])]
    return d
P0,P1=lade(0),lade(1)
BONES=[(b['n'],b['p']) for b in P0['bones']];ID={n:i for i,(n,_) in enumerate(BONES)}
RIG=json.load(open(MP+'rigs/standard/rig.mixamo.json'))['bones'];GEW=json.load(open(MP+'rigs/standard/weights.mixamo.json'))['weights'];VG=json.load(open(MP+'mesh_metadata/basemesh_vertex_groups.json'))
W=np.zeros((len(BV),len(BONES)))
for n,l in GEW.items():
    l=np.array(l);W[l[:,0].astype(int),ID[n.split(':')[1]]]=l[:,1]
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
def gelenk(V,q):
    if q['strategy']=='MEAN':return V[q['vertex_indices']].mean(0)
    return np.concatenate([V[a:b+1] for a,b in VG[q['cube_name']]]).mean(0)
def gelenke(V):return np.array([[gelenk(V,RIG['mixamorig:'+n][e]) for e in('head','tail')] for n,_ in BONES])
def karte(UV,T,F,flip):
    # p0-Punkt -> Punkt der Vorlage, über die Textur
    t={}
    for a in F.reshape(-1,2):t[tuple(np.round((T[a[1]]*[1,-1]+[0,1] if flip else T[a[1]])*4000).astype(int))]=a[0]
    o=np.full(len(UV),-1)
    for i,u in enumerate(UV):
        r=np.round(u*4000).astype(int)
        for d in((0,0),(1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1),(1,-1),(-1,1)):
            if (r[0]+d[0],r[1]+d[1]) in t:o[i]=t[(r[0]+d[0],r[1]+d[1])];break
    return o
B0=P0['meshes'][0];FL=max((1,0),key=lambda f:(karte(B0['UV'][:400],BT,BF,f)>=0).sum());K0=karte(B0['UV'],BT,BF,FL)
KB=BF[(BF[:,:,0]<13380).all(1)]
VR=koerper(dict(g='m',alter=.5,rasse=dict(caucasian=1),fett=.5,muskel=.6,gross=.5))
def drehungen():
    # Jeder Knochen: starre Drehung von der Grundhaltung in die Ruhehaltung von p0, aus Haut und Hemd gemessen
    q=[(VR[K0[K0>=0]]/10,B0['P'][K0>=0],W[K0[K0>=0]])]
    m=[x for x in P0['meshes'] if x['kind']=='clothes'][0];c=mhclo(MH+'clothes/male_casualsuit01/male_casualsuit01.mhclo');_,t,f=obj(glob.glob(MH+'clothes/male_casualsuit01/*.obj')[0]);k=karte(m['UV'],t,f,FL);a=k>=0
    q.append((passe(c,VR)[k[a]]/10,m['P'][a],(W[c['vi'][k[a]]]*c['w'][k[a]][:,:,None]).sum(1)))
    X,Y,G=[np.concatenate(z) for z in zip(*q)];print('Zuordnung Haut %.3f Hemd %.3f'%((K0>=0).mean(),a.mean()));D=[]
    for i,(n,p) in enumerate(BONES):
        w=G[:,i]*(G[:,i]>.6)
        if (w>0).sum()<12 or not any(s in n for s in('Shoulder','Arm','Hand')):D.append(None);continue
        cx,cy=(X*w[:,None]).sum(0)/w.sum(),(Y*w[:,None]).sum(0)/w.sum();U,S,Vt=np.linalg.svd(((X-cx)*w[:,None]).T@(Y-cy));d=np.sign(np.linalg.det(Vt.T@U.T));D.append(Vt.T@np.diag([1,1,d])@U.T)
    for i,(n,p) in enumerate(BONES):
        if D[i] is None:D[i]=D[p] if p>=0 else np.eye(3)
    return D
DR=drehungen()
def haltung(V):
    J=gelenke(V);N=np.zeros((len(BONES),3));tr=[]
    for i,(n,p) in enumerate(BONES):
        N[i]=J[i,0] if p<0 else N[p]+DR[p]@(J[i,0]-J[p,0]);tr.append(N[i]-DR[i]@J[i,0])
    return N,np.array([N[i]+DR[i]@(J[i,1]-J[i,0]) for i in range(len(BONES))]),np.array(DR),np.array(tr)
def stelle(X,G,D,t):return np.einsum('ni,nij->nj',G,np.einsum('bjk,nk->nbj',D,X)+t[None])
# ---------- Mienen: aus welchen Grundbewegungen bestehen die acht von p0?
EH=sorted(os.path.basename(f)[:-10] for f in glob.glob(MP+'targets/expression/units/caucasian/*.gz'))
def einheiten(rasse):
    E=np.zeros((len(EH),len(BV),3))
    for r,w in rasse.items():
        for i,n in enumerate(EH):dazu(E[i],f'expression/units/{r}/{n}',w)
    return E
def mienen():
    E=einheiten(dict(caucasian=1))/10;a=K0>=0;A=E[:,K0[a]].reshape(len(EH),-1).T;out=[]
    for I,Q in B0['MO']:
        d=np.zeros((len(K0),3));d[I]=Q;b=d[a].reshape(-1);x=np.linalg.lstsq(A,b,rcond=None)[0];x[abs(x)<.02]=0
        print('Miene %.0f%% erklärt'%(100*(1-np.linalg.norm(A@x-b)/np.linalg.norm(b))),{EH[i]:round(v,2) for i,v in enumerate(x) if v});out.append(x)
    return np.array(out)
MI=mienen()
BDV=np.zeros((len(BV),3));BDV[K0[K0>=0]]=B0['BD'][K0>=0]
# ---------- Packen
def nachricht(a):return np.diff(a,axis=0,prepend=np.zeros((1,a.shape[1]),a.dtype)).astype(a.dtype).T.reshape(-1).copy().view(np.uint8).reshape(-1,2).T.tobytes()
class Datei:
    def __init__(s):s.b=bytearray()
    def leg(s,x):
        while len(s.b)%4:s.b.append(0)
        o=len(s.b);s.b+=x if isinstance(x,(bytes,bytearray)) else x.tobytes();return o
def normalen(X,F):
    n=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]);o=np.zeros_like(X)
    for i in range(3):np.add.at(o,F[:,i],n)
    return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12)
def netz(D,X,T,F,G,E=None,extra=None,uvf=None):
    # X Punkte, T Texturpunkte (v nach unten), F Dreiecke [Punkt,Textur], G Gewichte, E Mienen je Punkt
    N=normalen(X,F[:,:,0]);u,idx=np.unique(F.reshape(-1,2),axis=0,return_inverse=True);idx=idx.reshape(-1)
    # Reihenfolge der ersten Benutzung: kleine Unterschiede, kleine Datei
    f=np.full(len(u),-1);r=[]
    for i in idx:
        if f[i]<0:f[i]=len(r);r.append(i)
    u=u[r];idx=f[idx];x=X[u[:,0]];uv=T[u[:,1]]
    if uvf is not None:uv=uvf(uv,u)
    lo=x.min(0);s=np.maximum(x.max(0)-lo,1e-9)/65535;g=G[u[:,0]];o=np.argsort(-g,axis=1)[:,:4];w=np.take_along_axis(g,o,1);w=w/w.sum(1,keepdims=True)*255;wi=np.floor(w).astype(int);wi[:,0]+=255-wi.sum(1);assert len(u)<65536
    ul=uv.min(0);us=np.maximum(uv.max(0)-ul,1e-9)/65535
    m=dict(n=len(u),eng=1,lo=lo.tolist(),s=s.tolist(),pos=[D.leg(nachricht(np.round((x-lo)/s).astype('<u2'))),len(u)*3],nor=[D.leg(np.round(N[u[:,0]]*127).astype('i1')),len(u)*3],uv=[D.leg(nachricht(np.round((uv-ul)/us).astype('<u2'))),len(u)*2],ul=ul.tolist(),us=us.tolist(),
      ji=[D.leg(np.where(wi>0,o,0).astype('u1')),len(u)*4],wt=[D.leg(wi.astype('u1')),len(u)*4],idx=[D.leg(nachricht(idx.reshape(-1,1).astype('<u2'))),len(idx)])
    if E is not None:
        m['mo']=[]
        for e in E:
            e=e[u[:,0]];I=np.where(np.abs(e).max(1)>2e-5)[0];q=e[I];sk=max(np.abs(q).max() if len(I) else 0,1e-9)/32767;m['mo'].append([[D.leg(I.astype('<u2')),len(I)],[D.leg(np.round(q/sk).astype('<i2')),len(I)*3],sk])
    if extra is not None:m['bd']=[D.leg(extra[u[:,0]].astype('u1')),len(u)*3]
    return m,u
def webp(im,q,**k):
    b=io.BytesIO();im.save(b,'WEBP',quality=q,method=6,**k);return b.getvalue()
def bilddatei(o,*w):
    f=[x for x in sorted(glob.glob(o+'/*')) if x.endswith(('.png','.jpg')) and any(y in x for y in w)];return f[0] if f else None
# Haut: Von der großen Textur braucht es nur Kopf, Hände, Arme. Kopf in voller Auflösung, zusammen 1024 x 2048 statt 2048 x 2048
TI=None # Insel je Texturpunkt: 0 Kopf, 1 Mund innen, 2 Hände, 3 Rumpf und Arme, 4 Augenhöhlen
FELD={0:((.638,.179,.997,.854),(0,0,735,1382)),1:((.755,.861,.927,.991),(745,8,1016,213)),2:((.358,.8,.766,.992),(0,1386,836,1779)),4:((.009,.364,.154,.456),(745,220,1016,392))}
def felder(vis):
    # Rumpf: nur der sichtbare Teil (Hals, Arme), so scharf wie der Platz es zulässt
    t=vis[TI[1][vis[:,2].astype(int)]==3][:,:2] if len(vis) else np.array([[0,0],[.7,.8]]);a,b=t.min(0)-.004,t.max(0)+.004;return {**FELD,3:((a[0],a[1],b[0],b[1]),(0,1783,1024,2048))}
def hautbild(f,fe):
    im=Image.open(f).convert('RGB');im=im.resize((2048,2048)) if im.size!=(2048,2048) else im;o=Image.new('RGB',(1024,2048),im.getpixel((900,500)))
    for (a,b,c,d),x in fe.values():o.paste(im.resize((x[2]-x[0],x[3]-x[1]),Image.LANCZOS,box=[min(2048,max(0,z*2048)) for z in(a,b,c,d)]),x[:2])
    return o
def hautuv(uv,u,fe):
    s=TI[1][u[:,1]];o=np.zeros_like(uv)
    for i,((a,b,c,d),x) in fe.items():
        k=s==i;o[k]=np.stack([(x[0]+(uv[k,0]-a)/(c-a)*(x[2]-x[0]))/1024,(x[1]+(uv[k,1]-b)/(d-b)*(x[3]-x[1]))/2048],1)
    return o
UNTEN=lambda T:np.stack([T[:,0],1-T[:,1]],1)
def inseln(F,n):
    p=np.arange(n)
    def w(i):
        while p[i]!=i:p[i]=p[p[i]];i=p[i]
        return i
    for a,b,c in F[:,:,1]:
        a,b,c=w(a),w(b),w(c);p[b]=a;p[c]=a
    return np.array([w(i) for i in range(n)])
def hautinseln():
    T=UNTEN(BT);k=inseln(KB,len(T));o=np.full(len(T),3)
    for i in np.unique(k):
        t=T[k==i];a,b=t.min(0),t.max(0)
        if len(t)>99:o[k==i]=0 if a[0]>.6 and b[1]<.86 else 1 if a[0]>.7 else 2 if a[1]>.8 and a[0]>.3 else 4 if len(t)<400 else 3
    return k,o
TI=hautinseln()
def baue(name):
    p=LEUTE[name];V=koerper(p);N,Tl,D,t=haltung(V);boden=stelle(V[:13380],W[:13380],D,t)[:,1].min();ab=np.array([0,-boden,0]);m10=lambda X:(X+ab)/10
    G=Datei();tex={};netze=[];EV=np.einsum('me,evc->mvc',MI,einheiten(p['rasse']))
    RW=np.einsum('vb,bij->vij',W,D)
    def teil(art,ordner,datei,tx,q,gr,mit=False,**k):
        c=mhclo(datei);_,T,F=obj([f for f in glob.glob(ordner+'/*.obj')][0]);X=passe(c,V);g=(W[c['vi']]*c['w'][:,:,None]).sum(1);g=np.maximum(g,0);g/=g.sum(1,keepdims=True)
        E=None
        if mit:
            E=np.array([(np.einsum('vij,vj->vi',RW,e)[c['vi']]*c['w'][:,:,None]).sum(1)/10 for e in EV])
        Y=m10(stelle(X,g,D,t));return c,Y,UNTEN(T),F,g,E
    # Kleidung zuerst: Sie sagt, welche Haut verdeckt ist
    weg=np.zeros(len(BV),bool);spaeter=[]
    for z in(p['zeug'],'shoes03'):
        o=MH+'clothes/'+z;c,Y,T,F,g,_=teil('clothes',o,f'{o}/{z}.mhclo',0,0,0);weg[c['weg']]=1;m,u=netz(G,Y,T,F,g);m.update(kind='clothes',rough=.8,col='#ffffff',tr=False,ds=z!='shoes03',nrm=None,tex='textures/clothes-shoes03.webp')
        if z!='shoes03':
            bild=Image.open(bilddatei(o,'diffuse')).convert('RGB').resize((1024,1024),Image.LANCZOS);px=np.asarray(bild).astype(float)/255;isl=inseln(F,len(T));hemd=np.zeros(len(T),bool);yv=np.zeros(len(T));yv[F[:,:,1].reshape(-1)]=Y[F[:,:,0].reshape(-1),1]
            taille=(N[ID['Hips'],1]+ab[1])/10+.02;maske=Image.new('L',(1024,1024));dr=ImageDraw.Draw(maske)
            for i in np.unique(isl[F[:,:,1].reshape(-1)]):
                k=isl==i;hemd[k]=(px[np.clip((T[k,1]*1023).astype(int),0,1023),np.clip((T[k,0]*1023).astype(int),0,1023)].min(1).mean()>.7) if 'work' in z else yv[k].mean()>taille
            for f in F[:,:,1]:
                if hemd[f[0]]:dr.polygon([tuple(T[j]*1024) for j in f],fill=255)
            mk=np.asarray(maske.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(1)))[...,None]/255.
            # Hemd: Aufdrucke weg, übrig bleiben Schatten (AO) und feine Fäden. Die Farbe kommt im Spiel dazu
            ao=bilddatei(o,'_ao');s=np.asarray(Image.open(ao).convert('L').resize((1024,1024),Image.LANCZOS)).astype(float)/255 if ao else np.ones((1024,1024));s=.35+.65*s/np.percentile(s[mk[...,0]>.5],90);rng=np.random.default_rng(1);y,x=np.mgrid[:1024,:1024]
            garn=1+.05*np.sin(x*np.pi*.5)*np.sin(y*np.pi*.5)+.035*rng.standard_normal((1024,1024));gr=np.clip(s*garn*.72,0,1)[...,None]
            bild=Image.fromarray((np.clip(px*(1-mk)+gr*mk,0,1)*255).astype('u1'));tn=f'kleid_{name}';tex[tn]=webp(bild,82);nf=bilddatei(o,'normal')
            if nf:tex[tn+'_n']=webp(Image.open(nf).convert('RGB').resize((1024,1024),Image.LANCZOS),84);m['nrm']=tn+'_n'
            hv=np.zeros((len(Y),3));hv[F[:,:,0].reshape(-1)[hemd[F[:,:,1].reshape(-1)]],0]=255;m['hm']=[G.leg(np.where(hemd[u[:,1]],255,0).astype('u1')),len(u)];m['tex']=tn
        spaeter.append(m)
    F=KB[~weg[KB[:,:,0]].any(1)];X=m10(stelle(V,W,D,t));bd=BDV.copy()
    if not p.get('bart'):bd[:,0]=0
    bd[:,1]*=p.get('stirn',1)
    E=np.einsum('vij,mvj->mvi',RW,EV)/10;vt=np.unique(F[:,:,1]);fe=felder(np.column_stack([UNTEN(BT)[vt],vt]));m,u=netz(G,X,UNTEN(BT),F,W,E,bd,lambda uv,u:hautuv(uv,u,fe))
    hs=np.array([int(p['hf'][i:i+2],16)/255 for i in(1,3,5)]);tex['haut_'+name]=webp(hautbild(bilddatei(MH+'skins/'+p['haut'],'diffuse','.png'),fe),84)
    m.update(kind='body',tex='haut_'+name,rough=.6,col='#e4dcd6' if 'african' in p['rasse'] else '#efded4',beard=[*(np.sqrt(hs**2.2)*.8).round(3).tolist(),p.get('bart',0)],fur=p.get('fur',0) if p.get('bart') else 0,hc=p['hf'],cz=float((N[ID['Head'],2])/10+.0533),us2=[.5,1]);netze.append(m)
    # Augen: Blick als Drehung um den Augapfel
    c,Y,T,F,g,_=teil('eyes',MH+'eyes/high-poly',MH+'eyes/high-poly/high-poly.mhclo',0,0,0);E=np.zeros((2,len(Y),3))
    for sx in(1,-1):
        k=Y[:,0]*sx>0;ct=(Y[k].min(0)+Y[k].max(0))/2;q=Y[k]-ct;a=.36
        E[0][k]=np.stack([q[:,0]*np.cos(a)+q[:,2]*np.sin(a),q[:,1],-q[:,0]*np.sin(a)+q[:,2]*np.cos(a)],1)-q;E[1][k]=np.stack([q[:,0],q[:,1]*np.cos(a)-q[:,2]*np.sin(a),q[:,1]*np.sin(a)+q[:,2]*np.cos(a)],1)-q
    m,u=netz(G,Y,T,F,g,E);ab_=np.asarray(Image.open(MH+f"eyes/materials/{p['auge']}_eye.png").convert('RGBA').resize((512,512),Image.LANCZOS)).astype(float);gr_=ab_[...,:3].mean(-1,keepdims=True);ab_[...,:3]=gr_+(ab_[...,:3]-gr_)*(.75 if 'brown' in p['auge'] else .42);tex['auge_'+name]=webp(Image.fromarray(ab_.clip(0,255).astype('u1')),86);m.update(kind='eyes',tex='auge_'+name,rough=.12,col='#ffffff',tr=True,ds=True,nrm=None);netze.append(m)
    for art,o,tn,col,k in(('teeth','teeth/teeth_base','textures/teeth-teeth_base.webp','#ffffff',{}),('tongue','tongue/tongue01','textures/tongue-tongue01.webp','#ffffff',{}),('eyelashes','eyelashes/eyelashes01','textures/eyelashes-eyelashes01.webp','#2a1f1a',dict(tr=True,ds=True)),('eyebrows','eyebrows/'+p['braue'],None,p['hf'],dict(tr=True,ds=True))):
        d=MH+o;c,Y,T,F,g,E=teil(art,d,glob.glob(d+'/*.mhclo')[0],0,0,0,True);m,u=netz(G,Y,T,F,g,E)
        if not tn:
            tn='braue_'+name;b=Image.open(bilddatei(d,'.png')).convert('RGBA').resize((256,256),Image.LANCZOS);q=np.asarray(b).copy();q[...,:3]=np.clip(q[...,:3].astype(float).mean(-1,keepdims=True)/max(q[...,:3][q[...,3]>99].mean(),1)*150,0,255);tex[tn]=webp(Image.fromarray(q),86)
        m.update(dict(kind=art,tex=tn,rough=.8,col=col,tr=False,ds=False,nrm=None),**k);netze.append(m)
    d=MH+'hair/'+p['haar'];c,Y,T,F,g,_=teil('hair',d,glob.glob(d+'/*.mhclo')[0],0,0,0);m,u=netz(G,Y,T,F,g)
    # Haarfarbe aus der Textur nehmen: fast weiß mit Strähnen, gefärbt wird im Spiel
    b=Image.open(bilddatei(d,'diffuse')).convert('RGBA').resize((1024,1024),Image.LANCZOS);q=np.asarray(b).astype(float);l=q[...,:3]@[.3,.55,.15];k=(q[...,3]>128)&(l>14);tief=np.asarray(Image.fromarray(np.where(k,l,np.median(l[k])).astype('u1')).filter(ImageFilter.GaussianBlur(24))).astype(float)
    r=np.log((l+6)/(tief+6));r*=.24/max(r[k].std(),.02);l=np.clip((.62+.38*np.clip(tief/np.percentile(tief[k],90),0,1))*np.exp(r.clip(-1,.6))*.72,0,1)*255 # überall gleich starke Strähnen
    tex['haar_'+name]=webp(Image.fromarray(np.dstack([l,l,l,q[...,3]]).astype('u1')),66,alpha_quality=50);m.update(kind='hair',tex='haar_'+name,rough=.55,col=p['hf'],tr=True,ds=True,nrm=None);netze.append(m)
    netze+=spaeter;z=gzip.compress(bytes(G.b),9,mtime=0);kopf=dict(name=name,g=p['g'],bones=[dict(n=n,p=q,h=m10(N[i]).round(5).tolist(),t=m10(Tl[i]).round(5).tolist()) for i,(n,q) in enumerate(BONES)],meshes=netze,form=len(z),bilder={k:len(v) for k,v in tex.items()})
    k=json.dumps(kopf,separators=(',',':')).encode();os.makedirs(R+'leute',exist_ok=True);dat=struct.pack('<I',len(k))+k+z+b''.join(tex.values());open(R+f'leute/{name}.bin','wb').write(dat)
    print(name,'%.2f m'%(m10(V[:13380])[:,1].max()-m10(V[:13380])[:,1].min()),'Punkte',[(q['kind'],q['n']) for q in netze],'KB',len(dat)//1024,'Form',len(z)//1024,{a:len(b)//1024 for a,b in tex.items()})
if __name__=='__main__':
    N,Tl,D,t=haltung(VR);print('Gelenke gegen p0, größte Abweichung in cm:',sorted([(round(float(np.linalg.norm((N[i]-N[0])/10-(np.array(P0['bones'][i]['h'])-P0['bones'][0]['h'])))*100,1),BONES[i][0]) for i in range(len(BONES))])[-6:])
    for n in sys.argv[3:] or LEUTE:baue(n)
    print('fehlende Formen:',sorted(fehlt)[:20])
