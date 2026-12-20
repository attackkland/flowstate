import numpy as np,json
from PIL import Image
def tm(a,e):
    a=np.maximum(a,0)*e;a=a*(1+a/9)/(1+a);return (np.clip(a,0,1)**(1/2.2)*255+.5).astype('uint8')
O='/home/claude/flowstate/room/'
Image.fromarray(tm(np.load('atlas.npy'),1.15)).save(O+'walls.jpg',quality=84,subsampling=0)
Image.fromarray(tm(np.load('floor.npy'),1.15)).save(O+'floor.jpg',quality=86)
Image.open('city.png').convert('RGB').save(O+'city.jpg',quality=74)
r=json.load(open('room.bin.json'));open('/home/claude/flowstate/js/room.js','w').write('/* The apartment: built and lit in Blender (tools/room.py), the light is baked into room/*.jpg. Groups: inside, window sides, solid wall, ceiling. */\nconst ROOM = '+json.dumps(r,separators=(',',':'))+';\n')
