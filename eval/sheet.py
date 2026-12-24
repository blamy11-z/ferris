import sys
from PIL import Image
out,*rows=sys.argv[1:]; W=1200; o=Image.new('RGB',(W,1600),'white'); y=0
for p in rows:
    i=Image.open(p).convert('RGB'); h=min(300,int(i.height*W/i.width)); o.paste(i.resize((W,h)),(0,y)); y+=h+6
o.crop((0,0,W,min(1600,y))).save(out)
