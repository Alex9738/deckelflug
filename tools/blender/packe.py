"""Fertig gebackene Räume ins Spiel übernehmen: python3 packe.py kneipe   (PNG -> WebP in voller und halber Größe)"""
import sys,os,shutil,json,struct
import numpy as np
from PIL import Image
def eng(ab):
    # Nur Unterschiede zum Nachbarwert speichern, niedrige und hohe Bytes getrennt: gzip macht daraus weniger als die Hälfte
    n=struct.unpack('<I',ab[:4])[0];H=json.loads(ab[4:4+n]);o=4+n;b=bytearray(ab)
    ebenen=lambda a:a.copy().view(np.uint8).reshape(len(a),-1).T.tobytes()
    def pack(s,ty,n,c):
        a=np.frombuffer(ab,ty,n*c,s).reshape(n,c);d=np.diff(a,axis=0,prepend=np.zeros((1,c),ty)).astype(ty).T.reshape(-1);q=ebenen(d);b[s:s+len(q)]=q
    for t in H['teile']:pack(o+t['pos'],'<u2',t['n'],3);pack(o+t['uv'],'<u2',t['n'],2);pack(o+t['idx'],'<u4' if t['gross'] else '<u2',t['i'],1)
    return bytes(b)
D=os.path.dirname(os.path.abspath(__file__));I=os.path.join(D,'../out/blender/');O=os.path.join(D,'../../raum/');os.makedirs(O,exist_ok=True)
for n in sys.argv[1:]:
    open(O+n+'.bin','wb').write(eng(open(I+n+'.bin','rb').read()))
    if n=='kneipe':shutil.copy(I+n+'_licht.png',O+n+'_licht.png')
    for t in('raum','ding') if n=='kneipe' else('raum',):
        im=Image.open(I+(t if n=='kneipe' else n+'_'+t)+'.png').convert('RGB');im.save(O+f'{n}_{t}.webp',quality=78,method=6);k=im.resize((im.width//2,)*2,Image.LANCZOS);k.save(O+f'{n}_{t}_k.webp',quality=80,method=6)
os.system('ls -la '+O)
