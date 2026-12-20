# shared: load the MakeHuman CC0 base mesh and shape targets
import gzip,json,sys,os,functools
import numpy as np
ROOT=os.environ.get('MPFB','/home/claude/mh/mpfb2')+'/src/mpfb/data/'
V=[];VT=[];F=[];FT=[];grp=None;EYE={}
for l in open(ROOT+'3dobjs/base.obj'):
    p=l.split()
    if not p: continue
    if p[0]=='v': V.append([float(x) for x in p[1:4]])
    elif p[0]=='vt': VT.append([float(x) for x in p[1:3]])
    elif p[0]=='g': grp=p[1]
    elif p[0]=='f':
        f=[int(x.split('/')[0])-1 for x in p[1:]]; t=[int(x.split('/')[1])-1 for x in p[1:]]
        if grp=='body': F.append(f); FT.append(t)
        elif 'eye' in grp or 'lash' in grp: EYE.setdefault(grp,[]).append((f,t))
V=np.array(V); VT=np.array(VT); NB=13380
gj=json.load(open(ROOT+'mesh_metadata/basemesh_vertex_groups.json'))
@functools.lru_cache(None)
def tgt(path):
    d=np.zeros_like(V)
    for l in gzip.open(ROOT+'targets/'+path+'.target.gz','rt'):
        p=l.split()
        if len(p)==4 and p[0][0]!='#': d[int(p[0])]+=[float(x) for x in p[1:]]
    return d
def both(P,path,w):
    for s in'lr': P+=w*tgt(path.replace('*',s))
def body(g,mus,wt=0.,prop=.8,height=.25,cup=0.,firm=0.,extra=()):
    P=V.copy()
    for e,w in zip(('african','asian','caucasian'),(1/3,1/3,1/3) if g=='female' else (.1,.7,.2)): P+=w*tgt(f'macrodetails/{e}-{g}-young')
    for m,w in mus.items():
        for wn,ww in(('averageweight',1-wt),('minweight',wt)):
            if not w*ww: continue
            P+=w*ww*tgt(f'macrodetails/universal-{g}-young-{m}-{wn}')
            P+=prop*w*ww*tgt(f'macrodetails/proportions/{g}-young-{m}-{wn}-idealproportions')
            P+=height*w*ww*tgt(f'macrodetails/height/{g}-young-{m}-{wn}-maxheight')
            if cup or firm: P+=w*ww*cup*tgt(f'breast/{g}-young-{m}-{wn}-mincup-averagefirmness')+w*ww*firm*tgt(f'breast/{g}-young-{m}-{wn}-averagecup-maxfirmness')
    for path,w in extra:
        if '*' in path: both(P,path,w)
        else: P+=w*tgt(path)
    return P*.1
FACEF=(('head/head-oval',.55),('chin/chin-width-decr',.35),('chin/chin-height-decr',.15),('chin/chin-prominent-decr',.15),('nose/nose-scale-horiz-decr',.45),('nose/nose-width2-decr',.35),('nose/nose-point-width-decr',.3),('nose/nose-scale-vert-decr',.1),('nose/nose-nostrils-width-decr',.3),
  ('mouth/mouth-upperlip-volume-incr',.25),('mouth/mouth-lowerlip-volume-incr',.25),('mouth/mouth-scale-horiz-decr',.1),('mouth/mouth-angles-up',.25),('eyes/*-eye-scale-incr',.25),('eyes/*-eye-corner2-up',.2),('cheek/*-cheek-bones-incr',.3),('cheek/*-cheek-volume-decr',.1),('forehead/forehead-nubian-decr',.2),('eyebrows/eyebrows-trans-up',.2),
  ('neck/neck-scale-vert-incr',.08),('neck/measure-neck-circ-decr',.25),('head/head-scale-horiz-decr',.15),('head/head-scale-depth-decr',.1))
FACEM=(('torso/measure-shoulder-dist-decr',.35),('head/head-rectangular',.15),('head/head-oval',.2),('chin/chin-width-incr',.12),('nose/nose-scale-horiz-decr',.3),('nose/nose-width2-decr',.2),('mouth/mouth-angles-up',.2),('cheek/*-cheek-bones-incr',.35),('neck/neck-scale-vert-incr',.15),('head/head-scale-horiz-decr',.15),('eyebrows/eyebrows-trans-up',.15))
VAR={'f0':dict(g='female',mus={'minmuscle':.45,'averagemuscle':.55},wt=.55,height=.45,cup=.35,firm=.5,extra=FACEF+(('torso/measure-waist-circ-decr',.15),('stomach/stomach-tone-incr',.3))),
 'f1':dict(g='female',mus={'averagemuscle':.75,'maxmuscle':.25},wt=.35,height=.4,cup=.25,firm=.5,extra=FACEF+(('torso/measure-waist-circ-decr',.25),('stomach/stomach-tone-incr',.5),('buttocks/buttocks-volume-incr',.1))),
 'f2':dict(g='female',mus={'averagemuscle':.6,'maxmuscle':.4},wt=.15,height=.35,cup=.2,firm=.5,extra=FACEF+(('torso/measure-waist-circ-decr',.15),('stomach/stomach-tone-incr',.6),('buttocks/buttocks-volume-incr',.15))),
 'm0':dict(g='male',mus={'minmuscle':.4,'averagemuscle':.6},wt=.4,height=.35,extra=FACEM),
 'm1':dict(g='male',mus={'averagemuscle':.85,'maxmuscle':.15},wt=.35,height=.35,extra=FACEM+(('stomach/stomach-tone-incr',.4),)),
 'm2':dict(g='male',mus={'averagemuscle':.5,'maxmuscle':.5},wt=.18,height=.3,extra=FACEM+(('stomach/stomach-tone-incr',.6),))}
LIDS=lambda: sum(tgt(f'expression/units/{e}/eye-{s}-closure') for e in('asian','caucasian','african') for s in('left','right'))/3*.1
def joint(P,n):
    a,b=gj['joint-'+n][0]; return P[a:b+1].mean(0)
