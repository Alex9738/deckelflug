"""Bildschirmfotos nebeneinander: python3 tools/bogen.py ziel.png a.png b.png …  (braucht Pillow)"""
import sys
from PIL import Image
I=[Image.open(f).convert('RGB') for f in sys.argv[2:]];h=max(i.height for i in I)
o=Image.new('RGB',(sum(i.width+6 for i in I),h));x=0
for i in I:o.paste(i,(x,0));x+=i.width+6
o.save(sys.argv[1])
