"""Bildschirmfotos nebeneinander: bogen.py ziel.png spalten a.png b.png …  (braucht Pillow)"""
import sys
from PIL import Image
n=int(sys.argv[2]);I=[Image.open(f).convert('RGB') for f in sys.argv[3:]];H=640
I=[i.resize((round(i.width*H/i.height),H)) for i in I];R=[I[k:k+n] for k in range(0,len(I),n)]
o=Image.new('RGB',(max(sum(i.width+6 for i in r) for r in R),len(R)*(H+6)))
for y,r in enumerate(R):
    x=0
    for i in r:o.paste(i,(x,y*(H+6)));x+=i.width+6
o.save(sys.argv[1])
