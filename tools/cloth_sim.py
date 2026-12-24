import bpy,sys,math,numpy as np,time
mode=sys.argv[-1]   # 'comp' or 'twist'
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.gravity=(0,0,0)
NU,NV=220,240; R=.5; L=2.4
rng=np.random.default_rng(3 if mode=='comp' else 5)
u=np.arange(NU)/NU*2*np.pi; v=np.linspace(-L/2,L/2,NV)
U,V=np.meshgrid(u,v); r=R*(1+.004*rng.normal(size=U.shape)); 
P=np.stack([r*np.cos(U),r*np.sin(U),V],-1).reshape(-1,3)
F=[(j*NU+i,j*NU+(i+1)%NU,(j+1)*NU+(i+1)%NU,(j+1)*NU+i) for j in range(NV-1) for i in range(NU)]
m=bpy.data.meshes.new('c'); m.from_pydata(P.tolist(),[],F); o=bpy.data.objects.new('c',m); s.collection.objects.link(o)
g=o.vertex_groups.new(name='pin'); g.add(list(range(NU*2))+list(range(NU*(NV-2),NU*NV)),1.,'REPLACE')
# shape keys move the pinned rings
o.shape_key_add(name='a'); k=o.shape_key_add(name='b'); q=P.reshape(NV,NU,3).copy()
for rows,sg in((slice(0,2),1),(slice(NV-2,NV),-1)):
    a=sg*(.0 if mode=='comp' else .42); c=np.cos(a); d=np.sin(a); x,y=q[rows,:,0].copy(),q[rows,:,1].copy(); q[rows,:,0]=x*c-y*d; q[rows,:,1]=x*d+y*c; q[rows,:,2]+=sg*(.23 if mode=='comp' else .05)
k.data.foreach_set('co',q.reshape(-1).astype(np.float32)); k.value=0; k.keyframe_insert('value',frame=1); k.value=1; k.keyframe_insert('value',frame=60)
c=o.modifiers.new('cl','CLOTH'); S=c.settings; S.quality=6; S.mass=.25; S.tension_stiffness=40; S.compression_stiffness=40; S.shear_stiffness=12; S.bending_stiffness=.9 if mode=='comp' else .7; S.tension_damping=10; S.compression_damping=10; S.air_damping=3; S.vertex_group_mass='pin'
C=c.collision_settings; C.distance_min=.004; C.collision_quality=2; C.use_self_collision=False
bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=.455,depth=3); b=bpy.context.object; b.modifiers.new('x','COLLISION'); b.collision.thickness_outer=.004
c.point_cache.frame_end=80; t=time.time()
for f in range(1,81):
    s.frame_set(f)
    if f%20==0: print(f,round(time.time()-t),flush=True)
e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); a=np.zeros(len(e.vertices)*3,np.float32); e.vertices.foreach_get('co',a); a=a.reshape(NV,NU,3); np.save(f'{mode}.npy',a)
h=np.hypot(a[...,0],a[...,1]); print(mode,h.min(),h.max(),h.std())
