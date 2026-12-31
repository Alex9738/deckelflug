"""Nacharbeit an den fertigen Figuren, ohne die Rohpakete: python3 tools/menschen/nach.py [name …]
   Liest p0.json, p1.json und leute/*.bin so, wie sie im Stand QUELLE liegen, und schreibt sie verbessert zurück (mehrfach aufrufbar).
   Wer mit bau.py neue Gäste baut, committet sie und trägt den Stand unten ein."""
import sys,os,ast,io,json,gzip,struct,base64,subprocess
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../')
QUELLE='79578c3'
ALLE=['p0','p1','rosi','gerda','inge','moni','elke','kalle','schorsch','pit']
def hol(f):return subprocess.run(['git','-C',R,'show',f'{QUELLE}:{f}'],capture_output=True,check=True).stdout
def nachricht(a):return np.diff(a,axis=0,prepend=np.zeros((1,a.shape[1]),a.dtype)).astype(a.dtype).T.reshape(-1).copy().view(np.uint8).reshape(-1,2).T.tobytes()
def enpackt(b,o,n,c):return np.cumsum(np.frombuffer(b,'u1',n*2,o).reshape(2,n).T.copy().view('<u2').reshape(c,-1),axis=1,dtype='u2').T
class Figur:
    """Kopf k und je Netz m die Felder: P Punkte, N Normalen, U Texturpunkte, F Dreiecke, J/W Gelenke und Gewichte, MO Mienen, BD Bart, HM Hemd, ST Strich"""
    def __init__(s,n):
        s.n=n;s.js=n in('p0','p1')
        if s.js:s.k=json.loads(hol(n+'.json'));b=base64.b64decode(s.k.pop('bin'));s.tex={a:base64.b64decode(t.split(',')[1]) for a,t in s.k['tex'].items()}
        else:
            d=hol(f'leute/{n}.bin');l=struct.unpack('<I',d[:4])[0];s.k=json.loads(d[4:4+l]);o=4+l+s.k['form'];b=gzip.decompress(d[4+l:o]);s.tex={}
            for a,z in s.k['bilder'].items():s.tex[a]=d[o:o+z];o+=z
        A=lambda t,q,c:np.frombuffer(b,t,q[1],q[0]).reshape(-1,c).copy()
        for m in s.k['meshes']:
            e=m.pop('eng',0);m['P']=(enpackt(b,*m['pos'],3) if e else A('<u2',m['pos'],3))*np.array(m['s'])+m['lo'];m['U']=enpackt(b,*m['uv'],2)*np.array(m['us'])+m['ul'] if e else A('<f4',m['uv'],2).astype(float)
            m['F']=(enpackt(b,*m['idx'],1) if e else A('<u2',m['idx'],1)).reshape(-1,3).astype(int);m['N']=A('i1',m['nor'],3)/127;m['J']=A('u1',m['ji'],4);m['W']=A('u1',m['wt'],4)/255
            m['MO']=[(A('<u2',i,1)[:,0].astype(int),A('<i2',q,3)*z) for i,q,z in m.pop('mo',[])];m['alt']=not e or bool(m.get('alt'))
            for a,c,t in(('bd',3,'u1'),('hm',1,'u1'),('st',4,'i1')):m[a.upper()]=A(t,m[a],c) if a in m else None
        s.B={b_['n']:np.array(b_['h']) for b_ in s.k['bones']};s.ID={b_['n']:i for i,b_ in enumerate(s.k['bones'])}
    def netze(s,art):return [m for m in s.k['meshes'] if m['kind']==art]
    def schreib(s):
        D=bytearray()
        def leg(x):
            while len(D)%4:D.append(0)
            o=len(D);D.extend(x if isinstance(x,bytes) else x.tobytes());return o
        for m in s.k['meshes']:
            P,U,F,n=m.pop('P'),m.pop('U'),m.pop('F'),len(m['N']);f=np.full(n,-1);r=[]
            for i in F.reshape(-1): # Reihenfolge der ersten Benutzung: kleine Unterschiede, kleine Datei
                if f[i]<0:f[i]=len(r);r.append(i)
            r=np.array(r);F=f[F];P,U=P[r],U[r];n=len(r);assert n<65536
            lo=P.min(0);q=np.maximum(P.max(0)-lo,1e-9)/65535;ul=U.min(0);us=np.maximum(U.max(0)-ul,1e-9)/65535;W=m.pop('W')[r];w=np.floor(W/W.sum(1,keepdims=True)*255+1e-6).astype(int);w[np.arange(n),W.argmax(1)]+=255-w.sum(1)
            if m.pop('alt'):m['alt']=1
            m.update(n=n,eng=1,lo=lo.round(7).tolist(),s=q.tolist(),pos=[leg(nachricht(np.round((P-lo)/q).astype('<u2'))),n*3],nor=[leg(np.round(m.pop('N')[r]*127).astype('i1')),n*3],uv=[leg(nachricht(np.round((U-ul)/us).astype('<u2'))),n*2],ul=ul.tolist(),us=us.tolist(),
              ji=[leg(np.where(w>0,m.pop('J')[r],0).astype('u1')),n*4],wt=[leg(w.astype('u1')),n*4],idx=[leg(nachricht(F.reshape(-1,1).astype('<u2'))),F.size])
            mo=[]
            for I,Q in m.pop('MO'):
                I=f[I];a=I>=0;I,Q=I[a],Q[a];o=np.argsort(I);I,Q=I[o],Q[o];z=max(np.abs(Q).max() if len(I) else 0,1e-9)/32767;mo.append([[leg(I.astype('<u2')),len(I)],[leg(np.round(Q/z).astype('<i2')),len(I)*3],z])
            if mo:m['mo']=mo
            for a,c in(('bd',3),('hm',1),('st',4)):
                v=m.pop(a.upper())
                if v is not None:m[a]=[leg(v[r]),n*c]
        benutzt={m[a] for m in s.k['meshes'] for a in('tex','nrm') if m.get(a)};s.tex={a:t for a,t in s.tex.items() if a in benutzt or s.n=='p0' and '/' in a and 'shoes' not in a and any(x in a for x in('teeth','tongue','eyelashes'))}
        if s.js:
            s.k['tex']={a:'data:image/webp;base64,'+base64.b64encode(t).decode() for a,t in s.tex.items()};s.k['bin']=base64.b64encode(bytes(D)).decode();o=json.dumps(s.k,separators=(',',':')).encode();f=s.n+'.json'
        else:
            z=gzip.compress(bytes(D),9,mtime=0);s.k.update(form=len(z),bilder={a:len(t) for a,t in s.tex.items()});k=json.dumps(s.k,separators=(',',':')).encode();o=struct.pack('<I',len(k))+k+z+b''.join(s.tex.values());f=f'leute/{s.n}.bin'
        alt=len(hol(f));open(R+f,'wb').write(o);print(f'{s.n:9} {alt//1024} -> {len(o)//1024} KB',[(m['kind'],m['n'],m['idx'][1]//3) for m in s.k['meshes']])
def fuss(z):
    """Schuhe rechnet person.js selbst. Hier nur: Wo ist die Sohle, und wie weit reicht die Socke, ohne durch die Hose zu stechen"""
    a=[m for m in z.netze('clothes') if 'shoes' in m['tex']][0];z.k['meshes'].remove(a);k=(z.B['LeftToeBase'][2]-z.B['LeftFoot'][2])/.148;so=float(a['P'][:,1].min());F=z.B['LeftFoot'];L=z.B['LeftLeg'];hose=z.netze('clothes')[0]['P'];h=hose[:,1].min()
    if h<.3:
        mi=lambda y:F+(L-F)*max(0,(y-F[1])/(L[1]-F[1]));ri=[]
        for y,a_,b_ in((so+.055*k,.026,.038),(so+.1*k,.029,.04),(h+.02,.034,.044)):
            c=mi(y);ri.append([y,c[0],c[2]-.002,a_*k,b_*k])
        # oben mit Abstand in den Saum
        s=hose[(hose[:,1]<h+.05)&(hose[:,0]>0)];c=mi(h+.02);w=np.arctan2(s[:,0]-c[0],s[:,2]-c[2]);e=np.hypot(s[:,0]-c[0],s[:,2]-c[2]).min();ri[-1][3]=min(ri[-1][3],e*.8);ri[-1][4]=min(ri[-1][4],e*.85)
    else: # nackte Beine: Socke so weit wie die alte, bis über den Rand der Haut
        P=a['P'];P=P[(P[:,0]>0)&(P[:,1]>F[1])];o=P[:,1].max();ri=[[so+.055*k,F[0],F[2]-.002,.026*k,.038*k]]
        haut=z.netze('body')[0]['P'];haut=haut[(haut[:,0]>0)&(haut[:,1]<.5)];u=haut[:,1].min()
        def ring(y,luft):
            r=haut[abs(haut[:,1]-y)<.014];c=(r.min(0)+r.max(0))/2;q=(r.max(0)-r.min(0))/2;f=np.hypot((r[:,0]-c[0])/q[0],(r[:,2]-c[2])/q[2]).max();return np.array([c[0],c[2],q[0]*f+luft,q[2]*f+luft])
        kn=np.array([F[0],F[2]-.002,.029*k,.040*k]);ob,o2=ring(u+.01,.002),ring(u+.032,.0025);y0=so+.105*k
        for t in(0,.4,.8,1):ri.append([y0+(u-.004-y0)*t,*(kn+(ob-kn)*(t*t*(3-2*t)))])
        ri+=[[u+.03,*o2],[u+.034,*o2[:2],o2[2]*.95,o2[3]*.95]]
    z.k['fuss']=dict(sohle=round(so,4),socke=np.round(np.array(ri,float),4).tolist())
# Stoffrechnung aus bau.py, ohne dessen Rohdaten zu laden
BAU={'np':np,'_tab':{}};_q=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'bau.py')).read()
for _k in ast.parse(_q).body:
    if isinstance(_k,ast.FunctionDef) and _k.name in('falten','hemd_punkte','TAB','normalen','einheit','sitzen','weich','haarbild','strich','webp') or isinstance(_k,ast.Assign) and getattr(_k.targets[0],'id','')=='SITZ':exec(ast.get_source_segment(_q,_k),BAU)
BAU.update(Image=Image,io=io);normalen,einheit,weich=BAU['normalen'],BAU['einheit'],BAU['weich']
def webp(a,q):return BAU['webp'](a if isinstance(a,Image.Image) else Image.fromarray(np.clip(np.round(a),0,255).astype('u1')),q)
def lies(z,n,m='RGB'):return np.asarray(Image.open(io.BytesIO(z.tex[n])).convert(m)).astype(float)
def dreh(a,b):
    a,b=a/np.linalg.norm(a),b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
def beine(z):
    """Drehung und Verschiebung je Knochen im Sitzen, Beine wie in person.js"""
    B,ID=z.B,z.ID;namen=[b['n'] for b in z.k['bones']];BAU.update(BONES=[(b['n'],b['p']) for b in z.k['bones']],ID=ID);H=np.array([B[n] for n in namen]);D,t=BAU['sitzen'](H);D,t=D.copy(),t.copy();fu=z.k['fuss']['sohle'];S=1000/6;hip=H[ID['Hips']];auf=np.array([0,84/S,0])-hip
    for i,s in enumerate(('Left','Right')):
        x=1-2*i;a,b,c,e=[ID[s+q] for q in('UpLeg','Leg','Foot','ToeBase')];h,k,f=H[a],H[b],H[c];L1,L2=np.linalg.norm(k-h),np.linalg.norm(f-k);zz=np.sin(B['Head'][1]*977+i*2.1);nei=-.2-.05*zz if i else .12+.05*zz;aus=.13+.04*zz;hu=h+auf
        hoch=np.clip((f[1]-fu+L2*np.cos(nei)-hu[1])/L1,-.5,.42);w=np.sqrt(1-hoch**2)*L1;kn=hu+[x*np.sin(aus)*w,hoch*L1,np.cos(aus)*w];zi=np.array([kn[0]+x*.012,f[1]-fu,kn[2]+np.sin(nei)*L2])
        D[a]=dreh(k-h,kn-hu);D[b]=dreh(D[a]@(f-k),zi-kn)@D[a];w=x*(.12+.05*zz);D[c]=D[e]=np.array([[np.cos(w),0,np.sin(w)],[0,1,0],[-np.sin(w),0,np.cos(w)]])
        t[a]=hu-auf-D[a]@h;t[b]=kn-auf-D[b]@k;t[c]=t[e]=zi-auf-D[c]@f
    return D,t
def quat(R):
    w=np.sqrt(max(0,1+R[0,0]+R[1,1]+R[2,2]))/2;return np.array([(R[2,1]-R[1,2])/(4*w),(R[0,2]-R[2,0])/(4*w),(R[1,0]-R[0,1])/(4*w),w])
def rund_gebeugt(X,g,D,t):
    """Beugen mit dualen Quaternionen: Der Umfang bleibt am Knie erhalten"""
    q=np.array([quat(r) for r in D]);q*=np.where((q@q[0])[:,None]<0,-1,1)
    mal=lambda a,b:np.concatenate([a[...,3:]*b[...,:3]+b[...,3:]*a[...,:3]+np.cross(a[...,:3],b[...,:3]),a[...,3:]*b[...,3:]-(a[...,:3]*b[...,:3]).sum(-1,keepdims=True)],-1)
    d=.5*mal(np.column_stack([t,np.zeros(len(t))]),q);Q,E=g@q,g@d;l=np.linalg.norm(Q,axis=1,keepdims=True);Q,E=Q/l,E/l;k=Q*[-1,-1,-1,1];T=2*mal(E,k)[:,:3];return mal(mal(Q,np.column_stack([X,np.zeros(len(X))])),k)[:,:3]+T
def verschweisst(m):
    u,zu=np.unique(np.round(m['P'],5),axis=0,return_inverse=True);zu=zu.reshape(-1);erst=np.zeros(len(u),int);erst[zu]=np.arange(len(zu));return m['P'][erst],zu,erst
def dicht(m,nb):
    g=np.zeros((len(m['P']),nb))
    for j in range(4):np.add.at(g,(np.arange(len(g)),m['J'][:,j].astype(int)),m['W'][:,j])
    return g/g.sum(1,keepdims=True)
def duenn(g):
    J=np.argsort(-g,axis=1)[:,:4];W=np.take_along_axis(g,J,1);return J.astype('u1'),W/W.sum(1,keepdims=True)
def flaeche(U,F,rand=0,S=1024):
    im=Image.new('L',(S,S));d=ImageDraw.Draw(im)
    for f in F:d.polygon([tuple(U[j]*S) for j in f],fill=255)
    if rand:im=im.filter(ImageFilter.MaxFilter(rand*2+1)).filter(ImageFilter.GaussianBlur(1))
    return np.asarray(im)/255.
def taille_(z):return z.B['Hips'][1]
def stoff(z):
    m=z.netze('clothes')[0];alt=z.js;nb=len(z.k['bones']);tn,nn=m['tex'],m['nrm'];px=lies(z,tn)/255;nb_=lies(z,nn)/127.5-1;g=dicht(m,nb);U,F=m['U'],m['F'];nam=[b['n'] for b in z.k['bones']];arm=g[:,[i for i,n in enumerate(nam) if 'Arm' in n or 'Hand' in n]].sum(1)
    isl=np.arange(len(U))
    while True:
        a=isl.copy();mi=isl[F].min(1)
        for c in range(3):np.minimum.at(isl,F[:,c],mi)
        if (a==isl).all():break
    if alt: # p0 und p1: Hemd vom Rest trennen, Normalen wie bei den Gästen
        nb_=einheit(np.where(np.abs(nb_).sum(2,keepdims=True)<2.2,nb_,[0,0,1])*[1.5,-1.5,1]);hm=np.zeros(len(U),bool);taille=z.B['Hips'][1]+.02
        for i in np.unique(isl):
            k=isl==i;hm[k]=m['P'][k,1].mean()>taille or arm[k].mean()>.4
        m['fal']=1;m['alt']=False;m['ds']=True
    else:
        hm=m['HM'][:,0]>0
        for i in np.unique(isl[(arm>.5)&~hm]):hm[isl==i]=True # Bündchen, die noch das alte Streifenmuster tragen
    streif=hm if alt else hm&(m['HM'][:,0]==0);m['HM']=(hm*255).astype('u1')[:,None];HF=F[hm[F].all(1)];mk=flaeche(U,HF,4)[...,None]
    l=px@[.3,.59,.11];
    if streif.any():
        sm=flaeche(U,F[streif[F].all(1)],4);k=sm>.5;gl=weich(l*k,10 if z.n!='p0' else 5)/np.maximum(weich(k*1.,10 if z.n!='p0' else 5),.05);l=np.where(sm>.02,np.clip(.6*gl/np.median(gl[k]),.2,1),l)
    # Falten zeichnet das Licht, nicht die Farbe: gemalten Schatten zurücknehmen, sonst glänzt der Stoff wie Seide
    k=mk[...,0]>.5;me=np.median(l[k]);l=np.where(l>me,me*(l/me)**.18,me*(np.maximum(l,.02)/me)**.6);px=px*(1-mk)+l[...,None]*mk
    # Beine
    hose=[i for i in(z.ID['LeftLeg'],z.ID['RightLeg'])];Y,zu,erst=verschweisst(m);FW=np.stack([zu[F],F],2);wh=g[:,hose].sum(1)
    if m['P'][~hm][:,1].min()<.3:
        G=g[erst].copy();ka=np.unique(np.sort(np.concatenate([zu[F][:,[0,1]],zu[F][:,[1,2]],zu[F][:,[2,0]]]),axis=1),axis=0);ka=ka[ka[:,0]!=ka[:,1]];gr=np.bincount(ka.reshape(-1),minlength=len(Y))[:,None];ky=z.B['LeftLeg'][1];wo=np.exp(-((Y[:,1]-ky)/.13)**4)[:,None]
        for _ in range(3 if len(Y)<6000 else 9):
            q=np.zeros_like(G);np.add.at(q,ka[:,0],G[ka[:,1]]);np.add.at(q,ka[:,1],G[ka[:,0]]);G+=wo*.5*(q/np.maximum(gr,1)-G)
        J,W=duenn(G);G=np.zeros_like(G);np.put_along_axis(G,J.astype(int),W,1);D,t=beine(z);L=rund_gebeugt(Y,G,D,t)
        isH=np.zeros(len(U),bool)
        for i in np.unique(isl[(wh>.5)&~hm]):isH[isl==i]=True
        ruhig=np.clip((ky+.42-Y[:,1])/.12,0,1) # an Bund und Schritt bleibt die Form
        h=z.netze('body')[0];Yn,bild,ma,sch=BAU['falten'](Y,U,FW,G,isH,np.array(list(z.B.values())),(h['P'],h['N']),n=5 if len(Y)<6000 else 3,schritte=450,weite=1.05,lage=(D,t,L),weg=.013)
        RM=np.einsum('vb,bij->vij',G,D);tv=G@t;ber=np.isin(np.arange(len(Y)),zu[isH]);Yn=np.where(ber[:,None],Y+(Yn-Y)*ruhig[:,None],Y);NN=normalen(Yn,zu[F])
        m['P']=Yn[zu];b=isH;m['N']=np.where(b[:,None],NN[zu],m['N']);m['J'],m['W']=J[zu],W[zu]
        ma=ma&(np.abs(bild[...,2])>.1);fern=flaeche(U,F[isH[F].all(1)],3);oben=np.zeros((1024,1024));yk=Image.new('F',(1024,1024));dr=ImageDraw.Draw(yk)
        for f in F[isH[F].all(1)]:dr.polygon([tuple(U[j]*1024) for j in f],fill=float(ruhig[zu[f]].mean()))
        a=weich(np.asarray(yk),6)[...,None]*ma[...,None];fein=nb_-np.dstack([weich(nb_[...,c],5) for c in range(3)]);nb_=einheit(np.where(ma[...,None],(1-a)*nb_+a*(bild+(.45 if not alt else .8)*fein*[1,1,0]),nb_))
        px=px*np.where(ma,1+(np.clip(sch,.6,1.1)**.7-1)*a[...,0],1)[...,None]
    if z.n=='schorsch': # Hemd unter Latz und Träger drücken
        L=F[~hm[F].any(1)];PL=m['P'][L];NL=normalen(m['P'],F)[L];b=np.array([(i,j,6-i-j) for i in range(7) for j in range(7-i)])/6;Q=np.einsum('kc,fcd->fkd',b,PL).reshape(-1,3);NQ=einheit(np.einsum('kc,fcd->fkd',b,NL).reshape(-1,3));k=Q[:,1]>1.0*taille_(z);Q,NQ=Q[k],NQ[k]
        for i in np.where(hm)[0]:
            d=((Q-m['P'][i])**2).sum(1);j=d.argmin()
            if d[j]<.03**2:h_=((m['P'][i]-Q[j])*NQ[j]).sum();m['P'][i]-=NQ[j]*max(0,h_+.009)
    # Hemd: Falten ohne harte Sprünge
    k=mk[...,0]>.02;w=np.dstack([weich(nb_[...,c],1.6) for c in range(3)]);st=np.hypot(nb_[...,0],nb_[...,1]);w=einheit(w);w[...,:2]*=np.minimum(1,.62/np.maximum(np.hypot(w[...,0],w[...,1]),1e-6))[...,None];nb_=np.where(k[...,None],einheit(w),nb_)
    z.tex[tn]=webp(px*255,82);z.tex[nn]=webp((nb_*.5+.5)*255,78)
    if alt:z.k['hemd']={'p0':'#4f6c9e','p1':'#7c2f36'}[z.n]
def haar(z):
    m=z.netze('hair')[0];P,F,U=m['P'],m['F'],m['U'];kopf=z.B['Head']+[0,.07,0];ku=P-kopf;ku[:,1]=np.maximum(ku[:,1],0)*1.1;ku=einheit(ku)
    if z.js: # Strähnen, Strichrichtung und Licht wie bei den Gästen
        im=Image.open(io.BytesIO(z.tex[m['tex']])).convert('RGBA');b=io.BytesIO();im.save(b,'PNG');b.seek(0);l,al,c2,s2=BAU['haarbild'](b,0);z.tex[m['tex']]=BAU['webp'](Image.fromarray((np.dstack([l,l,l,al]).clip(0,1)*255).astype('u1')),62,alpha_quality=50)
        Y,zu,_=verschweisst(m);u=np.column_stack([zu,np.arange(len(zu))]);m['ST']=BAU['strich'](Y,U,np.stack([zu[F],F],2),u,c2,s2);nh=normalen(Y,zu[F])[zu];nh*=np.where((nh*ku).sum(1,keepdims=True)<0,-1,1);m['N']=einheit(.45*nh+.55*ku);m['ku']=1;m['alt']=False
    # Kein Kopf ist spiegelgleich: weiche Wellen über die ganze Frisur, am Ansatz fast nichts
    st={'gerda':.011,'moni':.010,'inge':.005,'elke':.006}.get(z.n,.003);h=z.netze('body')[0]['P'];h=h[h[:,1]>kopf[1]-.12];ab=np.array([np.sqrt(((h-p)**2).sum(1).min()) for p in P]);ph=sum(map(ord,z.n));w=0
    for i,(fr,g) in enumerate(((22,.5),(45,.32),(95,.18))):
        a=[np.sin(P@(np.array(v)*fr)+ph*k+i) for v,k in(((1,.4,.7),1.3),((-.5,1,.6),2.1),((.8,-.6,1),.7))];w=w+g*(a[0]*a[1]+a[2])/1.5
    m['P']=P+ku*(w*st*np.clip((ab-.004)/.02,0,1))[:,None]
def braue(z):
    """Innen etwas höher, außen tiefer, links und rechts nicht ganz gleich: freundlicher und nicht spiegelbildlich"""
    m=z.netze('eyebrows')[0];P=m['P'];x=np.abs(P[:,0]);t=(x-x.min())/(x.max()-x.min());h=z.netze('body')[0]['P'];h=h[(h[:,1]>P[:,1].min()-.02)&(h[:,1]<P[:,1].max()+.02)&(h[:,2]>P[:,2].min()-.03)]
    def tief(Q): # glatte Fläche durch die Haut unter der Braue, je Seite
        o=np.zeros(len(Q));A=lambda q:np.column_stack([a**i*b**j for a,b in[((np.abs(q[:,0])-.035)*40,(q[:,1]-P[:,1].mean())*40)] for i in range(4) for j in range(4-i)])
        for s_ in(1,-1):
            k=h[(h[:,0]*s_>.004)&(np.abs(h[:,0])<x.max()+.006)&(np.abs(h[:,1]-P[:,1].mean())<.02)];c=np.linalg.lstsq(A(k),k[:,2],rcond=None)[0];q=Q[:,0]*s_>0;o[q]=A(Q[q])@c
        return o
    st={'p0':.8,'p1':.5,'elke':1.15,'inge':1.25,'gerda':1.2,'moni':.9,'pit':.9,'rosi':.6}.get(z.n,.5);Q=P.copy();Q[:,1]+=st*(.0042*(1-t)**1.3-.0026*t**1.5)+np.where(P[:,0]>0,.0007,-.0004);Q[:,2]+=tief(Q)-tief(P)+.0011;m['P']=Q
if __name__=='__main__':
    for n in sys.argv[1:] or ALLE:
        z=Figur(n);fuss(z);braue(z);haar(z);stoff(z);z.schreib()
