"""Nacharbeit an den fertigen Figuren, ohne die Rohpakete: python3 tools/menschen/nach.py [name …]
   Liest p0.json, p1.json und leute/*.bin so, wie sie im Stand QUELLE liegen, und schreibt sie verbessert zurück (mehrfach aufrufbar).
   Wer mit bau.py neue Gäste baut, committet sie und trägt den Stand unten ein."""
import sys,os,json,gzip,struct,base64,subprocess
import numpy as np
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
            m['MO']=[(A('<u2',i,1)[:,0].astype(int),A('<i2',q,3)*z) for i,q,z in m.pop('mo',[])];m['alt']=not e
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
if __name__=='__main__':
    for n in sys.argv[1:] or ALLE:
        z=Figur(n);fuss(z);z.schreib()
