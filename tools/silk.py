import bpy,sys,math,os,numpy as np,time
from mathutils import Vector
# args: out scale spp  t0:done0[,t1:done1...]   (t in 0..1 = one breath, done 0..1 = unwound)
a=sys.argv[sys.argv.index('--')+1:]; out,scale,spp,frames=a[0],int(a[1]),int(a[2]),a[3]
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
S.render.engine='CYCLES'; C=S.cycles; C.device='CPU'; C.samples=spp; C.use_denoising=True; C.use_adaptive_sampling=True; C.adaptive_threshold=.03; C.max_bounces=7; C.transmission_bounces=4; C.caustics_reflective=False; C.caustics_refractive=False
S.render.resolution_x=1280; S.render.resolution_y=1280; S.render.film_transparent=True; S.render.resolution_percentage=scale; S.render.use_persistent_data=True
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.0035,.0035,.0045,1)
def look(o,t): o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
def area(loc,to,size,e,col,sy):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.color=col; l.size=size; l.shape='RECTANGLE'; l.size_y=sy; o=bpy.data.objects.new('a',l); o.location=loc; S.collection.objects.link(o); look(o,to); o.visible_camera=False
# silk: long soft highlights along the thread, and light that comes through the back of it
m=bpy.data.materials.new('silk'); m.use_nodes=True; nt=m.node_tree; L=nt.links; b=nt.nodes['Principled BSDF']
b.inputs['Base Color'].default_value=(.155,.002,.005,1); b.inputs['Roughness'].default_value=.42; b.inputs['Anisotropic'].default_value=.55; b.inputs['Specular IOR Level'].default_value=.6; b.inputs['Sheen Weight'].default_value=.10; b.inputs['Sheen Tint'].default_value=(1,.3,.25,1)
tr=nt.nodes.new('ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value=(.62,.022,.018,1); mx=nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.30; L.new(b.outputs[0],mx.inputs[1]); L.new(tr.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],nt.nodes['Material Output'].inputs[0])
uvn=nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map='uv'; mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(260,14,1); L.new(uvn.outputs[0],mp.inputs[0]); nz=nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1; nz.inputs['Detail'].default_value=2; L.new(mp.outputs[0],nz.inputs[0]); bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.10; bp.inputs['Distance'].default_value=.004; L.new(nz.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
N,NU,NV=13,38,480; rng=np.random.default_rng(11); ph=rng.random((N,8))*2*np.pi; wd=1.0+.28*rng.random(N); R=1.25; Hh=2.9
qs=np.linspace(-.5,.5,NU); vs=np.linspace(-1.5,1.5,NV); Q,V=np.meshgrid(qs,vs)
def shape(t,done):
    T=2*np.pi*t; br=.5-.5*np.cos(T); tw=(2.75-1.95*done)+.10*br*(1-.4*done); out=[]
    waist=.21+.46*done+.035*br
    s=np.minimum(np.abs(V),1.25); r=np.sqrt(waist**2+(R*np.sin(np.clip(s,0,1)*np.pi/2.15))**2)
    squeeze=np.sqrt(np.clip(1-(r/(R*1.06))**2,0,1))            # cloth keeps its width: where the tube is narrow it must fold
    for i in range(N):
        p=ph[i]; th=2*np.pi*(i+Q*wd[i]*1.12)/N+tw*np.sin(np.clip(V,-1,1)*np.pi/2)*.5*1.05+.05*np.sin(V*2.1+p[0]+T)*s
        # soft pleats running along the ribbon, their crests wander and roll over
        f=np.sin(2*np.pi*Q*1.35+p[1]+1.3*np.sin(V*1.7+p[2])+.35*np.sin(T+p[3])); f2=np.sin(2*np.pi*Q*2.9+p[4]+1.1*V+.4*np.sin(T+p[5]))
        fold=(.030+.105*squeeze)*f+(.010+.028*squeeze)*f2
        edge=(2*np.abs(Q))**3; curl=.13*edge*np.sin(V*2.6+p[6]+T*1.0)*(.25+.75*s)      # the free edges float
        bill=.10*s**1.5*np.sin(V*2.4+p[7]-T)+.05*s*np.sin(V*4.3+p[3]+T)
        rr=r+fold+curl+bill+.02*(i%3-1); th=th+(.10*squeeze*np.cos(2*np.pi*Q*1.35+p[1]+1.3*np.sin(V*1.7+p[2])))*.55/np.maximum(r,.3)*.6
        z=Hh*V+.10*s*np.sin(2*np.pi*Q*.8+p[5]+T); out.append(np.stack([rr*np.cos(th),rr*np.sin(th),z],-1).reshape(-1,3))
    return np.concatenate(out)
i=np.arange((NV-1)*NU).reshape(NV-1,NU)[:,:-1].reshape(-1); F0=np.stack([i,i+1,i+NU+1,i+NU],-1); F=np.concatenate([F0+k*NU*NV for k in range(N)])
me=bpy.data.meshes.new('s'); me.from_pydata(shape(0,0).tolist(),[],F.tolist()); me.shade_smooth(); ul=me.uv_layers.new(name='uv'); vi=np.zeros(len(me.loops),int); me.loops.foreach_get('vertex_index',vi); uv=np.tile(np.stack([Q+.5,V*.5+.5],-1).reshape(-1,2),(N,1)); ul.data.foreach_set('uv',uv[vi].reshape(-1).astype(np.float32)); me.materials.append(m)
o=bpy.data.objects.new('s',me); S.collection.objects.link(o); o.rotation_euler=(math.radians(14),math.radians(35),0)
area((-3.6,-2.8,2.2),(0,0,0),.8,300,(1,.84,.77),3.6); area((-.6,-4.2,-1.2),(0,0,0),1.4,30,(1,.34,.26),2.2); area((3.3,2.0,.6),(0,0,0),.8,1000,(1,.20,.14),3); area((-1.6,3.4,-1.8),(0,0,0),1.2,650,(1,.16,.10),2.4); area((1.5,-3.6,-2.6),(0,0,-.3),1.5,45,(1,.5,.42),1.5)
c=bpy.data.cameras.new('c'); c.lens=60; c.sensor_fit='VERTICAL'; c.sensor_height=36; co=bpy.data.objects.new('c',c); co.location=(.1,-7.0,.3); S.collection.objects.link(co); look(co,(-.02,0,.52)); S.camera=co; c.dof.use_dof=True; c.dof.aperture_fstop=.8; c.dof.focus_distance=6.75
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
fr=[tuple(map(float,x.split(':'))) for x in frames.split(',')] if ':' in frames else None
if fr is None:  # "a-b" : a range of the film
    exec(open('film.py').read()); lo,hi=map(int,frames.split('-')); fr=[film(k) for k in range(lo,hi)]; base=lo
else: base=0
for k,(t,d) in enumerate(fr):
    n=out if len(fr)==1 else out%(base+k)
    if '%' in out and os.path.exists(n): continue
    me.vertices.foreach_set('co',shape(t,d).reshape(-1).astype(np.float32)); me.update(); S.render.filepath=n; q=time.time(); bpy.ops.render.render(write_still=True); print('TIME',k,round(time.time()-q,1),flush=True)
