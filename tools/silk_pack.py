# every second frame -> webp, plus one small picture holding how every thread moves from each frame to the next
import cv2,numpy as np,glob,os,sys
from PIL import Image
D='/home/claude/flowstate/silk/'; os.makedirs(D,exist_ok=True); have=sorted(int(os.path.basename(f)[:3]) for f in glob.glob('/home/claude/cgi/sq/*.png'))
def fr(i): i=1+2*i; j=min(have,key=lambda k:abs(k-i)); return Image.open(f'/home/claude/cgi/sq/{j:03d}.png')
S=80; AT=np.zeros((3*S,8*S,4),np.uint8); AT[...,3]=255; AT[...,:2]=128; tot=0; prev=None; mxx=0
for f in glob.glob(D+'*'): os.remove(f)
for i in range(20):
    I=fr(i); I.save(D+f'{i:02d}.webp',quality=74,method=6,alpha_quality=85); tot+=os.path.getsize(D+f'{i:02d}.webp'); a=np.asarray(I).astype(np.float32); g=(a[...,:3]*(a[...,3:]/255)).mean(2)+ (a[...,3])*.25; g=np.clip(cv2.GaussianBlur(g,(0,0),1.5)*1.6,0,255).astype(np.uint8)
    if prev is not None:
        dis=cv2.DISOpticalFlow_create(2); dis.setFinestScale(1); f=dis.calc(prev,g,None); b=dis.calc(g,prev,None); w=(f-b)/2; al=cv2.GaussianBlur((a[...,3]>40).astype(np.float32),(0,0),14); w=cv2.GaussianBlur(w,(0,0),9)/np.maximum(cv2.GaussianBlur(np.ones_like(al),(0,0),9),.01)[...,None]; mxx=max(mxx,np.abs(w).max()); w=np.clip(w/80,-1,1); k=i-1; x,y=k%8*S,k//8*S
        # the shader looks up c*.96+.02 inside a tile
        t=(np.arange(S)+.5)/S; u=((t-.02)/.96*832-.5).astype(np.float32); mx,my=np.meshgrid(u,u); q=cv2.remap(w,mx,my,1,borderMode=cv2.BORDER_REPLICATE); AT[y:y+S,x:x+S,0]=np.round(128+q[...,0]*127); AT[y:y+S,x:x+S,1]=np.round(128+q[...,1]*127); AT[y:y+S,x:x+S,2]=0
    prev=g
Image.fromarray(AT[...,:3]).save(D+'flow.png',optimize=False); # the five resting shapes, large and sharp
for k,n in enumerate((0,3,19,7,11)):
    f=f'/home/claude/cgi/hi/{k:03d}.png'
    if os.path.exists(f): Image.open(f).save(D+f'h{n:02d}.webp',quality=82,method=6,alpha_quality=90); print(n,os.path.getsize(D+f'h{n:02d}.webp')//1024,'KB')
print('frames',len(have),'KB',tot//1024,'flow KB',os.path.getsize(D+'flow.png')//1024,'max step',round(float(mxx),1))
