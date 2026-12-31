"""Fertig gebackene Räume ins Spiel übernehmen: python3 packe.py kneipe   (PNG -> WebP in voller und halber Größe)"""
import sys,os,shutil
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__));I=os.path.join(D,'../out/blender/');O=os.path.join(D,'../../raum/');os.makedirs(O,exist_ok=True)
for n in sys.argv[1:]:
    shutil.copy(I+n+'.bin',O+n+'.bin');shutil.copy(I+n+'_licht.png',O+n+'_licht.png')
    for t in('raum','ding'):
        im=Image.open(I+(t if n=='kneipe' else n+'_'+t)+'.png').convert('RGB');im.save(O+f'{n}_{t}.webp',quality=78,method=6);k=im.resize((im.width//2,)*2,Image.LANCZOS);k.save(O+f'{n}_{t}_k.webp',quality=80,method=6)
os.system('ls -la '+O)
