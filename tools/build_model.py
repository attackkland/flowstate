# Builds the Flowstate bodies, clothes, hair lines and morphs from the MakeHuman CC0 base mesh.
# usage: MPFB=<mpfb2 checkout> MHASSETS=<folder that holds MakeHuman's skins/> python build_model.py [output js]   (needs: pip install bpy numpy scipy pillow)
import bpy,sys,math,base64,gzip,json,os
from mh import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.sparse import csr_matrix,diags
OUT=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'../js/body.js')
mine=lambda P: np.stack([P[...,2],P[...,1],-P[...,0]],-1)   # face +X, up +Y, right hand +Z
sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# ---- topology and one Catmull-Clark level; js/figure.js repeats exactly this order
Fq=np.array(F); em={}; E=[]
def eid(a,b):
    k=(a,b) if a<b else (b,a)
    if k not in em: em[k]=len(E); E.append(k)
    return em[k]
FE=[[eid(f[i],f[(i+1)%4]) for i in range(4)] for f in F]; E=np.array(E); FE=np.array(FE); NE=len(E); NF=len(F); NS=NB+NE+NF
FP=csr_matrix((np.full(NF*4,.25),(np.repeat(np.arange(NF),4),Fq.ravel())),shape=(NF,NB))
EF=csr_matrix((np.ones(NF*4),(FE.ravel(),np.repeat(np.arange(NF),4))),shape=(NE,NF)); EM=csr_matrix((np.full(NE*2,.5),(np.repeat(np.arange(NE),2),E.ravel())),shape=(NE,NB))
EP=.5*EM+.25*(EF@FP); VF=csr_matrix((np.ones(NF*4),(Fq.ravel(),np.repeat(np.arange(NF),4))),shape=(NB,NF)); VE=csr_matrix((np.ones(NE*2),(E.ravel(),np.repeat(np.arange(NE),2))),shape=(NB,NE)); n_=np.asarray(VF.sum(1)).ravel()
VP=diags(1/n_**2)@(VF@FP)+diags(2/n_**2)@(VE@EM)+diags((n_-3)/n_)
from scipy.sparse import vstack
S=vstack([VP,EP,FP]).tocsr()
SQ=np.array([[f[i],NB+FE[k][i],NB+NE+k,NB+FE[k][i-1]] for k,f in enumerate(F) for i in range(4)]); ST=np.concatenate([SQ[:,[0,1,2]],SQ[:,[0,2,3]]],1).reshape(-1,3)
def adj(q,n):
    r=np.concatenate([q.ravel(),np.roll(q,-1,1).ravel()]); c=np.concatenate([np.roll(q,-1,1).ravel(),q.ravel()]); A=csr_matrix((np.ones(len(r)),(r,c)),shape=(n,n)); A.data[:]=1; return diags(1/np.asarray(A.sum(1)).ravel())@A
A=adj(Fq,NB); AS=adj(SQ,NS); tri=np.concatenate([Fq[:,[0,1,2]],Fq[:,[0,2,3]]],1).reshape(-1,3)
def nrm(P,t=tri):
    n=np.zeros_like(P); c=np.cross(P[t[:,1]]-P[t[:,0]],P[t[:,2]]-P[t[:,0]])
    for k in range(3): np.add.at(n,t[:,k],c)
    return n/np.maximum(1e-12,np.linalg.norm(n,axis=1,keepdims=True))
JN=['pelvis','spine-4','spine-3','spine-2','spine-1','neck','head','head-2','l-clavicle','l-shoulder','l-elbow','l-hand','l-hand-3','l-finger-2-1','l-finger-5-1','l-upper-leg','l-knee','l-ankle','l-foot-1','l-toe-2-4',
    'r-clavicle','r-shoulder','r-elbow','r-hand','r-hand-3','r-finger-2-1','r-finger-5-1','r-upper-leg','r-knee','r-ankle','r-foot-1','r-toe-2-4','mouth','l-eye','r-eye']
# ---- bodies, sized so every body has the same leg length
B={};J={};RAW={};SC={}
for k,v in VAR.items():
    P=body(**v); Q=mine(P); j={n:joint(Q,n) for n in JN}; ll=np.linalg.norm(j['l-upper-leg']-j['l-knee'])+np.linalg.norm(j['l-knee']-j['l-ankle']); sc=.91/ll; Q=Q*sc; g=Q[:NB,1].min(); Q[:,1]-=g
    RAW[k]=Q; B[k]=Q[:NB]; J[k]={n:joint(Q,n) for n in JN}; SC[k]=sc; print(k,'height',round(Q[:NB,1].max(),3))
# ---- weights
BN=['pelvis','sp1','sp2','chest','neck','head']+[s+x for s in 'rl' for x in('clav','uar0','uar','far','far1','hand','thigh','shin','foot','toe')]; bi={n:i for i,n in enumerate(BN)}
wj=json.load(open(ROOT+'rigs/standard/weights.game_engine.json'))['weights']
MAP={'Root':'pelvis','pelvis':'pelvis','spine_01':'sp1','spine_02':'sp2','spine_03':'chest','neck_01':'neck','head':'head'}; FING={}
for s in'lr':
    MAP.update({'clavicle_'+s:s+'clav','upperarm_'+s:s+'uar','lowerarm_'+s:s+'far','hand_'+s:s+'hand','thigh_'+s:s+'thigh','calf_'+s:s+'shin','foot_'+s:s+'foot','ball_'+s:s+'toe'})
    for fi,f in enumerate(('thumb','index','middle','ring','pinky')):
        for k in'123': MAP[f'{f}_0{k}_{s}']=s+'hand'; FING[f'{f}_0{k}_{s}']=(s,fi+1,int(k))
W=np.zeros((NB,len(BN))); FW={}
for b,l in wj.items():
    if b in FING: FW[FING[b]]=np.zeros(NB)
    for i,w in l:
        if i<NB:
            W[i,bi[MAP[b]]]+=w
            if b in FING: FW[FING[b]][i]+=w
W/=W.sum(1,keepdims=True)
def plain(k):
    P=B[k]; j=J[k]; x,y,z=P.T; ysh=j['l-shoulder'][1]; fem=k[0]=='f'; ch=sm(y,ysh-.30,ysh-.24)*(1-sm(y,ysh-.09,ysh-.03))*sm(x,j['spine-2'][0]-.02,j['spine-2'][0]+.03)*(1-sm(np.abs(z),.17,.20))
    tg=np.where(ch>.001)[0]; idx=np.where((y>ysh-.36)&(y<ysh+.02)&(np.abs(z)<.2))[0]; ar=np.zeros(NB); cr=np.linalg.norm(np.cross(P[tri[:,1]]-P[tri[:,0]],P[tri[:,2]]-P[tri[:,0]]),axis=1)
    for q in range(3): np.add.at(ar,tri[:,q],cr)
    for sg in (.011,.016 if fem else .012):
        n0=nrm(P); d=((P[tg][:,None]-P[idx][None])**2).sum(2)*1.; w=np.exp(-d/(2*sg*sg))*ar[idx][None]*np.clip(n0[tg]@n0[idx].T,0,1); c=(w@P[idx])/w.sum(1,keepdims=True); P[tg]+=ch[tg,None]*(c-P[tg])
    P+=nrm(P)*(ch*(.004 if fem else .002))[:,None]
for k in VAR: plain(k)
seg=lambda p,a,b: np.clip(((p-a)@(b-a))/((b-a)@(b-a)),-.5,1.5)
J0=J['f1']; R=B['f1']
for s in'lr':
    t=sm(seg(R,J0[s+'-shoulder'],J0[s+'-elbow']),.12,.75); k=W[:,bi[s+'uar']].copy(); W[:,bi[s+'uar0']]=k*(1-t); W[:,bi[s+'uar']]=k*t
    t=sm(seg(R,J0[s+'-elbow'],J0[s+'-hand']),.2,1.0); k=W[:,bi[s+'far']].copy(); W[:,bi[s+'far1']]=k*t; W[:,bi[s+'far']]=k*(1-t)
for s in'lr':   # the collarbone lifts the top of the shoulder, not the ribs and the side of the chest
    ysh=J0[s+'-shoulder'][1]; f=sm(R[:,1],ysh-.115,ysh-.005); k=W[:,bi[s+'clav']].copy(); W[:,bi[s+'clav']]=k*f; W[:,bi['chest']]+=k*(1-f)
    g=sm(R[:,1],ysh-.16,ysh-.07); m=W[:,bi['chest']]>.25; k=W[:,bi[s+'uar0']].copy(); t=np.where(m,.55+.45*g,1); W[:,bi[s+'uar0']]=k*t; W[:,bi['chest']]+=k*(1-t)
for _ in range(2): W=.6*W+.4*(A@W)
W/=W.sum(1,keepdims=True)
warm=sum(W[:,bi[s+k]] for s in'lr' for k in('uar0','uar','far','far1','hand'))
hd_=W[:,bi['head']]+W[:,bi['neck']]
# ---- morphs: closing eyelids, relaxed fingers
def rot(p,c,ax,an):
    ax=ax/np.linalg.norm(ax); q=p-c; return c+q*np.cos(an)+np.cross(ax,q)*np.sin(an)+np.outer(q@ax,ax)*(1-np.cos(an))
def curl(k):
    P=B[k].copy(); Q=RAW[k]
    for s in'lr':
        for fi in(5,4,3,2,1):
            K=[joint(Q,f'{s}-finger-{fi}-{n}') for n in(1,2,3,4)]; a=K[1]-K[0]; palm=np.cross(joint(Q,f'{s}-finger-2-1')-J[k][s+'-hand'],joint(Q,f'{s}-finger-5-1')-J[k][s+'-hand']); palm/=np.linalg.norm(palm)
            if s=='l': palm=-palm   # out of the palm
            an={1:(10,12,14),2:(14,26,16),3:(20,30,18),4:(25,33,20),5:(30,34,20)}[fi]
            for n in(3,2,1):
                w=sum(FW[(s,fi,m)] for m in range(n,4)); ax=np.cross(K[n]-K[n-1],palm if fi>1 else palm*.4+np.cross(a,palm)*0+ (joint(Q,f'{s}-finger-5-1')-K[0])*1.2); R_=rot(P,K[n-1],ax,math.radians(an[n-1])); P=P+(R_-P)*w[:,None]
    return P-B[k]
LD=mine(LIDS())
MORPH={g:(curl(g+'1'),LD*SC[g+'1']) for g in'fm'}
# ---- garment fields on the reference bodies, metres, + is cloth
def fields(k):
    p=S@B[k]; warm=S@globals()['warm']; hd_=S@globals()['hd_']; NB=NS; A=AS; j=J[k]; x,y,z=p.T; az=np.abs(z); o={}; sh=j['l-shoulder']; ysh=sh[1]; zs=abs(sh[2]); nk=j['neck']; hip=j['l-upper-leg']; fem=k[0]=='f'
    mid=j['spine-1'][0]*.5+nk[0]*.5; fr=sm(x-mid,-.02,.05)
    if fem:
        yf=nk[1]-.108+.165*np.clip(az/.078,0,1.4)**3; yb=nk[1]-.060+.115*np.clip(az/.078,0,1.4)**3
        top=(yf*fr+yb*(1-fr))-y
        T=np.array([ysh+.03,zs-.034]); U_=np.array([ysh-.10,zs+.004]); e=(U_-T)/np.linalg.norm(U_-T); sd=(az-T[1])*(-e[0]*-1)*-1; nrm2=np.array([e[1],-e[0]]); sd=-((y-T[0])*nrm2[0]+(az-T[1])*nrm2[1]); sd=-sd if nrm2[1]<0 else sd
        w1=sm(y,U_[0]-.05,U_[0]+.01); cut=w1*sd+(1-w1)*np.clip(.16*(.5-warm),-.08,.06); top=np.minimum(top,cut)
        bra=y-(ysh-.205)
    else:
        yf=nk[1]-.052+.085*np.clip(az/.085,0,1.5)**2; yb=nk[1]-.010+.045*np.clip(az/.085,0,1.5)**2; top=(yf*fr+yb*(1-fr))-y
        for s_ in'lr':
            a_,b_=j[s_+'-shoulder'],j[s_+'-elbow']; m=((z>0) if s_=='r' else (z<=0))&(warm>.1); L=np.linalg.norm(b_-a_); top=np.where(m,np.minimum(top,.50*L-((p-a_)@((b_-a_)/L))),top)
        tee=(yf*fr+yb*(1-fr))-y
        for s_ in'lr':
            a_,b_,c_=j[s_+'-shoulder'],j[s_+'-elbow'],j[s_+'-hand']; m=((z>0) if s_=='r' else (z<=0))&(warm>.1); L=np.linalg.norm(b_-a_); L2=np.linalg.norm(c_-b_); u=sm(seg(p,a_,b_),.85,1.15); d=(seg(p,a_,b_)*L)*(1-u)+(L+seg(p,b_,c_)*L2)*u; tee=np.where(m,np.minimum(tee,L+L2-.012-d),tee)
        tee=np.clip(np.where(hd_>.75,-.1,tee),-.1,.12)
        for _ in range(5): tee=.5*tee+.5*(A@tee)
    top=np.where(hd_>.75,-.1,top); top=np.clip(top,-.1,.12)
    for _ in range(5): top=.5*top+.5*(A@top)
    leg=np.full(NB,-1.)
    for s in'lr':
        h,kn,a=j[s+'-upper-leg'],j[s+'-knee'],j[s+'-ankle']; m=(z>0) if s=='r' else (z<=0); l1=np.linalg.norm(kn-h); l2=np.linalg.norm(a-kn)
        t1=seg(p,h,kn)*l1; t2=l1+seg(p,kn,a)*l2; u=sm(y,kn[1]-.06,kn[1]+.06); leg=np.where(m,t1*u+t2*(1-u),leg); 
    tot=l1+l2; leg=np.where(warm>.3,9,leg); waist=(hip[1]+ (.135 if fem else .085))
    wst=waist-y-.012*sm(x,.0,.1)*(1 if fem else 0)
    long_=np.minimum(wst,(tot*(.90 if fem else .93))-leg); short=np.minimum(wst,(tot*(.27 if fem else .40))-leg)
    if fem: topcut=np.minimum(top,y-(waist-.03))
    else: topcut=np.minimum(top,y-(hip[1]+.030))
    f=lambda a:np.clip(a,-.1,.12); o=dict(top=f(topcut),long=f(long_),short=f(short))
    if not fem: o['tee']=f(np.minimum(tee,y-(hip[1]+.004)))

    for n in o:
        for _ in range(4): o[n]=.6*o[n]+.4*(A@o[n])
    o['wst']=np.clip(wst,0,.12); o['waist']=waist; return o
def clip(fs):
    v=[];ix={};T=[]
    def add(i,j=None,t=0):
        key=(i,) if j is None else (i,j)
        if key not in ix: ix[key]=len(v); v.append((i,i if j is None else j,t))
        return ix[key]
    pos=fs>0; cnt=pos[ST].sum(1)
    for t,c in zip(ST,cnt):
        if c==0: continue
        if c==3: T.append([add(int(i)) for i in t]); continue
        poly=[]
        for k in range(3):
            a,b=int(t[k]),int(t[(k+1)%3])
            if pos[a]: poly.append(add(a))
            if pos[a]!=pos[b]:
                i,j=(a,b) if a<b else (b,a); poly.append(add(i,j,float(np.clip(fs[i]/(fs[i]-fs[j]),.03,.97))))
        for k in range(1,len(poly)-1): T.append([poly[0],poly[k],poly[k+1]])
    return np.array([[a,b] for a,b,_ in v]),np.array([t for *_,t in v]),np.array(T)
def dress(k,kind,C0):
    # cloth bridges hollows and never goes inside the body
    P=B[k]; j=J[k]; p=P; x,y,z=p.T; fem=k[0]=='f'; b=P.copy(); m=sm(C0,-.015,.01)[:,None]
    it=10 if kind not in('top','tee') else 14
    for _ in range(it): b=b+m*.55*(A@b-b)
    if kind not in('top','tee'):
        # cloth spans the cleft behind and the crease in front instead of sinking in
        hy=j['l-upper-leg'][1]; ch=((1-sm(np.abs(z),.045,.085))*sm(y,hy-.13,hy-.06)*(1-sm(y,hy+.08,hy+.14)))[:,None]; idx=np.where((y>hy-.2)&(y<hy+.2)&(np.abs(z)<.16)&(warm<.3))[0]; tg=np.where(ch[:,0]>.001)[0]
        ar=np.zeros(NB); cr=np.linalg.norm(np.cross(b[tri[:,1]]-b[tri[:,0]],b[tri[:,2]]-b[tri[:,0]]),axis=1)
        for q in range(3): np.add.at(ar,tri[:,q],cr)
        n0=nrm(P); sg=.026; d=((b[tg][:,None]-b[idx][None])**2).sum(2); sidew=np.where(n0[tg][:,None,0]*n0[idx][None,:,0]>-.1,1.,0.); w=np.exp(-d/(2*sg*sg))*ar[idx][None]*sidew; c2=(w@b[idx])/w.sum(1,keepdims=True); mv_=c2-b[tg]
        # only outward: fill hollows, leave the curves
        g=np.einsum('ij,ij->i',mv_,np.stack([np.sign(n0[tg,0]),np.zeros(len(tg)),np.zeros(len(tg))],1)); b[tg]=b[tg]+ch[tg]*(mv_*np.clip(g/.002,0,1)[:,None]*1.0+np.stack([np.sign(n0[tg,0])*np.clip(g,0,.012)*.5,np.zeros(len(tg)),np.zeros(len(tg))],1))
    if fem and kind=='top':
        ysh=j['l-shoulder'][1]; wa=FD['f']['waist']; ch=(sm(y,wa+.03,wa+.11)*(1-sm(y,ysh-.08,ysh+.0))*sm(x,.015,.06)*(1-sm(warm,.05,.3)))[:,None]
        idx=np.where((y>wa-.03)&(y<ysh+.02)&(x>-.03)&(warm<.5))[0]; tg=np.where(ch[:,0]>.001)[0]; ar=np.zeros(NB); cr=np.linalg.norm(np.cross(b[tri[:,1]]-b[tri[:,0]],b[tri[:,2]]-b[tri[:,0]]),axis=1)
        for q in range(3): np.add.at(ar,tri[:,q],cr)
        c=b.copy(); sg=.024
        for _ in range(2):
            d=((c[tg][:,None]-c[idx][None])**2).sum(2); w=np.exp(-d/(2*sg*sg))*ar[idx][None]; c2=(w@c[idx])/w.sum(1,keepdims=True); c[tg]=c[tg]+ch[tg]*(c2-c[tg])
        b=c+nrm(c)*ch*.010
    q=b.copy()
    for _ in range(18):
        n=nrm(P); d=np.einsum('ij,ij->i',P-q,n); q=q+n*np.maximum(0,d+.0)[:,None]*m; q=q+m*.35*(A@q-q)
    n=nrm(P); d=np.einsum('ij,ij->i',P-q,n); q=q+n*np.maximum(0,d)[:,None]*m
    n=nrm(q); loose=np.zeros(NB)
    if not fem:
        hip=j['l-upper-leg'][1]
        if kind=='top': loose=.004+.010*(1-sm(y,hip+.0,j['l-shoulder'][1]-.12))*(1-sm(warm,.1,.5))+.004*sm(warm,.8,.98)
        elif kind=='tee': loose=.0045+.013*(1-sm(y,hip+.0,j['l-shoulder'][1]-.10))*(1-sm(warm,.1,.5))+.0035*sm(warm,.6,.98)
        elif kind=='short':
            t=1-sm(y,j['l-knee'][1]+.04,hip+.05); loose=.003+.028*t*sm(np.abs(y-hip),0,.25)
        else: loose=.004+.006*(1-sm(y,j['l-ankle'][1]+.05,hip))
        for _ in range(3): loose=.5*loose+.5*(A@loose)
    if fem:
        wa=FD['f']['waist']; y0=y
        if kind=='top': loose=-.0022*(1-sm(y0,wa-.016,wa+.004))
        else: loose=.0016*sm(y0,wa-.05,wa-.03)
    return q+n*(loose)[:,None]
KINDS={'f':('top','long','short'),'m':('top','long','short','tee')}; FD={g:fields(g+'1') for g in'fm'}; GAR={}
for g in'fm':
    for kind in KINDS[g[0]]:
        fs=FD[g][kind]; ij,t,T=clip(fs); GAR[g+kind]=(ij,t,T,fs); print(g+kind,'verts',len(ij),'tris',len(T))
# ---- hairlines (metres above the line)
def hairline(k,fem):
    p=S@B[k]; hd=S@hd_; j=J[k]; x,y,z=p.T; az=np.abs(z); hj=j['head']; eye=j['l-eye']; ytop=y.max()
    skull=np.percentile(az[(y>eye[1]+.03)&(y<eye[1]+.05)],98); er=(hd>.5)&(az>skull+.004)&(y<eye[1]+.03)&(y>eye[1]-.06)&(x<eye[0]-.04); ef,eb,et=x[er].max(),x[er].min(),y[er].max(); fx=x[(y>eye[1]+.05)&(hd>.5)].max()
    lf=eye[1]+(ytop-eye[1])*(.68 if fem else .69); sb=eye[1]-(.002 if fem else .020); nape=hj[1]+(.014 if fem else .002); sw=.016 if not fem else .010
    X=[eb-.045,eb-.018,eb-.003,eb+.006,ef-.002,ef+.004,ef+.004+sw,ef+.012+sw,(ef+sw)*.5+fx*.5,fx-.016,fx]; Y=[nape,nape+.016,et-.012,et+.006,et+.004,sb+.004,sb,eye[1]+.022,eye[1]+.044+(0 if fem else .010),lf-.004,lf]
    from scipy.interpolate import PchipInterpolator
    line=PchipInterpolator(X,Y)(np.clip(x,X[0],X[-1]))+((-.020*sm(az,.018,.056) if fem else (.004*np.exp(-((az-.042)/.012)**2)-.016*sm(az,.046,.064)))*sm(x,fx-.045,fx-.018))
    print('ear',round(ef,3),round(eb,3),round(et-eye[1],3),'front',round(fx,3),'skull',round(skull,3)); h=np.where(hd>.5,y-line,-.08); h=np.where((er|((az>skull+.001)&(x<ef+.002)&(x>eb)&(y<et+.004)))&(y<et+.004),-.02,h); h=np.clip(h,-.079,.079)
    for _ in range(4): h=.5*h+.5*(AS@h)
    return h
HAIR={'f':hairline('f1',True),'m':hairline('m1',False)}
# ---- occlusion and skin colour
def ao(P):
    t=BVHTree.FromPolygons([tuple(map(float,v)) for v in P],F); n=nrm(P); rng=np.random.default_rng(1); o=np.ones(NB); K=64; dirs=rng.normal(size=(K,3)); dirs/=np.linalg.norm(dirs,axis=1)[:,None]
    for i in range(NB):
        h=w=0; p0=Vector(P[i]+n[i]*.002); dd=dirs*np.sign(dirs@n[i])[:,None]; cc=dd@n[i]
        for d,c in zip(dd,cc):
            r=t.ray_cast(p0,Vector(d),.10); w+=c
            if r[0] is not None: h+=c*(1-r[3]/.10)
        o[i]=1-h/w
    return .5*o+.5*(A@o)
AO={g:ao(B[g+'1']) for g in'fm'}
from PIL import Image
SKT={'f':'young_caucasian_female/textures/young_lightskinned_female_diffuse.png','m':'young_asian_male/textures/young_lightskinned_male_diffuse3.png'}; ASSETS=os.environ['MHASSETS']+'/skins/'; TINT={}
for g in'fm':
    im=np.asarray(Image.open(ASSETS+SKT[g]).convert('RGB')).astype(float)/255; h,w,_=im.shape; acc=np.zeros((NB,3)); cn=np.zeros(NB); uv=VT[np.array(FT)]; px=np.clip((uv[...,0]*w).astype(int),0,w-1); py=np.clip(((1-uv[...,1])*h).astype(int),0,h-1)
    np.add.at(acc,Fq.ravel(),im[py,px].reshape(-1,3)); np.add.at(cn,Fq.ravel(),1); c=acc/cn[:,None]; fc=np.where(W[:,bi['head']]>.8)[0]; med=np.median(c[fc],0); TINT[g]=np.clip(c/med,0,1.99); print('tint',med,np.percentile(TINT[g][fc],[2,50,98],axis=0).round(2).tolist())
# ---- lashes: the strips that come with the base mesh, with how far each point is along the hair
LF=[f for s in'lr' for n in'12' for f,t in EYE[f'helper-{s}-eyelashes-{n}']]; LV=sorted({i for f in LF for i in f}); li={v:i for i,v in enumerate(LV)}; LUV={}
for s in'lr':
    for n in'12':
        g=EYE[f'helper-{s}-eyelashes-{n}']; uu=np.array([VT[i] for f,t in g for i in t]); lo,hi=uu.min(0),uu.max(0)
        for f,t in g:
            for i,k in zip(f,t): LUV[i]=((VT[k]-lo)/(hi-lo)).tolist()+[int(n)]
LT=np.array([[li[f[a]] for a in c] for f in LF for c in((0,1,2),(0,2,3))]); lu=np.array([LUV[i] for i in LV])
P=RAW['f1'][LV]; ec=np.array([J0['l-eye'] if q[2]<0 else J0['r-eye'] for q in P]); rr=np.linalg.norm(P-ec,axis=1)
for n in(1,2):
    m=lu[:,2]==n; c=np.corrcoef(lu[m,1],rr[m])[0,1]; cu=np.corrcoef(lu[m,0],P[m,2])[0,1]; print('lash',n,'v/radius',round(c,2),'mean y over eye',(P[m,1]-ec[m,1]).mean().round(4)); 
    if c<0: lu[m,1]=1-lu[m,1]
# ---- write
b64=lambda a:base64.b64encode(a.tobytes()).decode()
i16=lambda a:b64(np.round(np.asarray(a)*16000).astype('<i2')); u8=lambda a:b64(np.clip(np.round(a),0,255).astype('u1')); i8=lambda a:b64(np.clip(np.round(a),-127,127).astype('i1')); u16=lambda a:b64(np.asarray(a).astype('<u2'))
def planar(a): return np.asarray(a).T.copy()      # x then y then z: packs far better
def sparse(d,sc):
    i=np.where(np.abs(d).max(1)>1e-4)[0]; return {'i':u16(i),'d':i8(planar(d[i]*sc))}
idx=np.argsort(-W,1)[:,:4]; ww=np.take_along_axis(W,idx,1); ww/=ww.sum(1,keepdims=True); q=np.round(ww*255); q[:,0]+=255-q.sum(1)
out={'bones':BN,'n':NB,'f':u16(planar(Fq)),'bi':u8(planar(idx)),'bw':u8(planar(q)),'bodies':{},'sex':{},'lash':{'t':u16(LT),'uv':u8(planar(lu[:,:2]*255)),'k':u8(lu[:,2])}}
for g in'fm':
    f=FD[g]; o=out['sex'][g]={'hair':i8(HAIR[g]*1600),'ao':u8(AO[g]*255),'tint':u8(planar(TINT[g]*128)),'curl':sparse(MORPH[g][0],2500),'lid':sparse(MORPH[g][1][:NB],8000),'llid':i8(planar(MORPH[g][1][LV]*8000)),'gar':{}}
    ws=f['wst']
    for kind in KINDS[g[0]]:
        ij,t,T,fs=GAR[g+kind]; fv=fs[ij[:,0]]*(1-t)+fs[ij[:,1]]*t; wv=ws[ij[:,0]]*(1-t)+ws[ij[:,1]]*t; sub=np.packbits(fs>.014,bitorder='little')
        o['gar'][kind]={'i':u16(ij[:,0]),'j':u16(ij[:,1]),'t':u8(t*255),'tri':u16(planar(T)),'e':u8(fv*2000),'w':u8(wv*2000),'hide':b64(sub)}
for k in VAR:
    g=k[0]; P=B[k]; Sb=S@P; o=out['bodies'][k]={'J':{n:[round(float(c),4) for c in a] for n,a in J[k].items()},'h':round(float(P[:,1].max()),3),'p':i16(planar(P)),'lash':i16(planar(RAW[k][LV])),'gar':{}}
    for s in'lr':
        vs=RAW[k][list(range(14598,14670)) if s=='l' else list(range(14670,14742))]; c=(vs.max(0)+vs.min(0))/2; o['eye'+s]=[round(float(v),4) for v in c]+[round(float(np.median(np.linalg.norm(vs-c,axis=1))),4)]
    for kind in KINDS[g[0]]:
        ij,t,T,fs=GAR[g+kind]; C=S@dress(k,kind,FD[g][kind][:NB]); d=C-Sb; dv=d[ij[:,0]]*(1-t)[:,None]+d[ij[:,1]]*t[:,None]; o['gar'][kind]=i8(planar(dv*4000))
js='/* Bodies, clothes and morphs built with Blender from the MakeHuman base mesh and assets (CC0). Six bodies, one topology. Generated by tools/build_model.py. */\nconst BODY='+json.dumps(out,separators=(',',':'))+';\n'
open(OUT,'w').write(js); print('size',len(js),'gz',len(gzip.compress(js.encode())))
