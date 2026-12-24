import numpy as np,cv2,os
def tile(f):
    a=np.load(f); h=np.hypot(a[...,0],a[...,1]).astype(np.float32); h=h[14:-14]
    pad=np.concatenate([h[:,-20:],h,h[:,:20]],1); pad=cv2.GaussianBlur(pad,(0,0),1.5); h=pad[:,20:-20]
    n=40; w=np.linspace(0,1,n)[:,None]; w=w*w*(3-2*w); top=h[:n]*w+h[-n:]*(1-w); h=np.concatenate([top,h[n:-n]])
    # level each row so the sag of the tube is gone
    m=cv2.GaussianBlur(np.tile(h.mean(1,keepdims=True),(3,1)),(1,0+31),8)[len(h):2*len(h)]; h=h-m
    big=cv2.resize(np.tile(h,(3,3)),(1536,1536),interpolation=cv2.INTER_CUBIC)[512:1024,512:1024]
    lo,hi=np.percentile(big,[.5,99.5]); return np.clip((big-lo)/(hi-lo),0,1)
c=tile('/tmp/cloth/comp.npy'); t=tile('/tmp/cloth/twist.npy') if os.path.exists('/tmp/cloth/twist.npy') else c
o=np.uint8(np.concatenate([c,t],1)*255); cv2.imwrite('/home/claude/flowstate/img/cloth.jpg',o,[cv2.IMWRITE_JPEG_QUALITY,86]); print(o.shape,os.path.getsize('/home/claude/flowstate/img/cloth.jpg'))
