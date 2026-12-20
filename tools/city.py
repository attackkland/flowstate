import bpy,math,random,sys
W=int(sys.argv[-2]);SP=int(sys.argv[-1]);random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
V=[];F=[];A=[]
def box(x,y,w,d,h,z0=0,s=None,r=0):
    n=len(V);c,q=math.cos(r),math.sin(r)
    for z in(z0,z0+h):
        for a,b in((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)):V.append((x+a*c-b*q,y+a*q+b*c,z))
    F.extend([(n+4,n+5,n+6,n+7),(n,n+1,n+5,n+4),(n+1,n+2,n+6,n+5),(n+2,n+3,n+7,n+6),(n+3,n,n+4,n+7)]);A.extend([random.random() if s is None else s]*5)
for i in range(-34,35):
    for j in range(-34,35):
        for _ in range(2):
            x=i*88+random.uniform(-22,22);y=j*88+random.uniform(-22,22);r=math.hypot(x,y)
            if math.hypot(x+330,y-1270)<130 or (abs(x/(y+1e-6)+.26)<.035 and y>0 and r>150) and random.random()<.5 or r<150 or r>2900 or (y<-900 and x<500 and r>1500):continue
            core=math.exp(-((x+250)**2+(y-900)**2)/6e5)+.8*math.exp(-((x+1000)**2+(y+150)**2)/4e5)+.6*math.exp(-((x-200)**2+(y+900)**2)/4e5)
            if random.random()>.55+.4*core:continue
            h=random.uniform(16,46)+core*random.uniform(20,190)
            if r<330:h=min(h,random.uniform(20,95))
            w=random.uniform(20,38);d=random.uniform(20,38);s=random.random();box(x,y,w,d,h,0,s)
            if h>90 and random.random()<.6:box(x,y,w*.6,d*.6,h*.13,h,s)
m=bpy.data.meshes.new('c');m.from_pydata(V,[],F);a=m.attributes.new('s','FLOAT','FACE');a.data.foreach_set('value',A);m.update();o=bpy.data.objects.new('c',m);S.collection.objects.link(o)
def mat(n):
    k=bpy.data.materials.new(n);k.use_nodes=True;t=k.node_tree;t.nodes.clear();return k,t,t.nodes.new
def L(t,a,b):t.links.new(a,b)
def M(t,op,*i):
    n=t.nodes.new('ShaderNodeMath');n.operation=op
    for k,v in enumerate(i):
        if isinstance(v,(int,float)):n.inputs[k].default_value=v
        else:t.links.new(v,n.inputs[k])
    return n.outputs[0]
k,t,N=mat('b');g=N('ShaderNodeNewGeometry');sp=N('ShaderNodeSeparateXYZ');L(t,g.outputs['Position'],sp.inputs[0]);sn=N('ShaderNodeSeparateXYZ');L(t,g.outputs['Normal'],sn.inputs[0])
at=N('ShaderNodeAttribute');at.attribute_name='s';s=at.outputs['Fac'];ax=M(t,'GREATER_THAN',M(t,'ABSOLUTE',sn.outputs[0]),.5)
h=M(t,'ADD',M(t,'MULTIPLY',sp.outputs[1],ax),M(t,'MULTIPLY',sp.outputs[0],M(t,'SUBTRACT',1,ax)));wx=M(t,'ADD',2.4,M(t,'MULTIPLY',s,2.6));cu=M(t,'DIVIDE',h,wx);cv=M(t,'DIVIDE',sp.outputs[2],3.3)
iu,iv=M(t,'FLOOR',cu),M(t,'FLOOR',cv);cb=N('ShaderNodeCombineXYZ');L(t,iu,cb.inputs[0]);L(t,iv,cb.inputs[1]);L(t,M(t,'ADD',M(t,'MULTIPLY',s,97),ax),cb.inputs[2]);wn=N('ShaderNodeTexWhiteNoise');L(t,cb.outputs[0],wn.inputs[0])
on=M(t,'LESS_THAN',wn.outputs[0],M(t,'ADD',.10,M(t,'MULTIPLY',M(t,'FRACT',M(t,'MULTIPLY',s,7.3)),.42)));fu,fv=M(t,'FRACT',cu),M(t,'FRACT',cv)
win=M(t,'MULTIPLY',M(t,'MULTIPLY',M(t,'GREATER_THAN',fu,.14),M(t,'LESS_THAN',fu,.86)),M(t,'MULTIPLY',M(t,'GREATER_THAN',fv,.25),M(t,'LESS_THAN',fv,.82)));side=M(t,'LESS_THAN',M(t,'ABSOLUTE',sn.outputs[2]),.5)
wn2=N('ShaderNodeTexWhiteNoise');wn2.noise_dimensions='4D';L(t,cb.outputs[0],wn2.inputs[0]);wn2.inputs['W'].default_value=3;ra=N('ShaderNodeValToRGB');e=ra.color_ramp.elements;e[0].color=(1,.50,.18,1);e[1].color=(.75,.88,1,1);q=e.new(.55);q.color=(1,.70,.38,1);q=e.new(.8);q.color=(1,.9,.75,1);L(t,wn2.outputs[0],ra.inputs[0])
st=M(t,'MULTIPLY',M(t,'MULTIPLY',M(t,'MULTIPLY',on,win),side),M(t,'ADD',.25,M(t,'MULTIPLY',M(t,'POWER',wn2.outputs[0],3),2.6)));em=N('ShaderNodeEmission');L(t,ra.outputs[0],em.inputs[0]);L(t,st,em.inputs[1])
bs=N('ShaderNodeEmission');bs.inputs[0].default_value=(.10,.14,.22,1);L(t,M(t,'ADD',.045,M(t,'MULTIPLY',s,.07)),bs.inputs[1]);ad=N('ShaderNodeAddShader');L(t,em.outputs[0],ad.inputs[0]);L(t,bs.outputs[0],ad.inputs[1])
# distance haze
cd=N('ShaderNodeVectorMath');cd.operation='LENGTH';L(t,g.outputs['Position'],cd.inputs[0]);hz=N('ShaderNodeEmission');hz.inputs[0].default_value=(.16,.15,.22,1);hz.inputs[1].default_value=.14
def haze(t,sh,N):
    mx=N('ShaderNodeMixShader');L(t,M(t,'SUBTRACT',1,M(t,'EXPONENT',M(t,'DIVIDE',cd.outputs['Value'],-4200))),mx.inputs[0]);L(t,sh,mx.inputs[1]);L(t,hz.outputs[0],mx.inputs[2]);ou=N('ShaderNodeOutputMaterial');L(t,mx.outputs[0],ou.inputs[0])
haze(t,ad.outputs[0],N);m.materials.append(k)
# ground with streets
bpy.ops.mesh.primitive_plane_add(size=9000);G=bpy.context.object;k,t,N=mat('g');g=N('ShaderNodeNewGeometry');sp=N('ShaderNodeSeparateXYZ');L(t,g.outputs['Position'],sp.inputs[0])
def street(c,o):
    d=M(t,'ABSOLUTE',M(t,'SUBTRACT',M(t,'FRACT',M(t,'ADD',M(t,'DIVIDE',c,88),.0)),.5));l=M(t,'LESS_THAN',d,.05);cb=N('ShaderNodeCombineXYZ');L(t,M(t,'FLOOR',M(t,'DIVIDE',c,88)),cb.inputs[0]);L(t,M(t,'FLOOR',M(t,'DIVIDE',o,9)),cb.inputs[1]);w=N('ShaderNodeTexWhiteNoise');L(t,cb.outputs[0],w.inputs[0]);return M(t,'MULTIPLY',l,M(t,'ADD',.07,M(t,'MULTIPLY',M(t,'POWER',w.outputs[0],7),5)))
st=M(t,'ADD',street(sp.outputs[0],sp.outputs[1]),street(sp.outputs[1],sp.outputs[0]));water=M(t,'MULTIPLY',M(t,'LESS_THAN',sp.outputs[1],-1150),M(t,'LESS_THAN',sp.outputs[0],600));st=M(t,'MULTIPLY',st,M(t,'SUBTRACT',1,water))
em=N('ShaderNodeEmission');em.inputs[0].default_value=(1,.42,.13,1);L(t,st,em.inputs[1]);bs=N('ShaderNodeEmission');bs.inputs[0].default_value=(.06,.07,.11,1);bs.inputs[1].default_value=.18;ad=N('ShaderNodeAddShader');L(t,em.outputs[0],ad.inputs[0]);L(t,bs.outputs[0],ad.inputs[1])
cd=N('ShaderNodeVectorMath');cd.operation='LENGTH';L(t,g.outputs['Position'],cd.inputs[0]);hz=N('ShaderNodeEmission');hz.inputs[0].default_value=(.16,.15,.22,1);hz.inputs[1].default_value=.14;haze(t,ad.outputs[0],N);G.data.materials.append(k)
def em(n,c,s):
    k,t,N=mat(n);e=N('ShaderNodeEmission');e.inputs[0].default_value=(*c,1);e.inputs[1].default_value=s;ou=N('ShaderNodeOutputMaterial');L(t,e.outputs[0],ou.inputs[0]);return k
# a slim lit tower of our own, one left of the main view, a smaller one behind
def tower(x,y,H,c):
    def cyl(r0,r1,z0,z1,m):
        bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=r0,radius2=r1,depth=z1-z0,location=(x,y,(z0+z1)/2));bpy.context.object.data.materials.append(m)
    sh=em('s',c,.55);hot=em('h',c,2.4);wh=em('w',(1,.85,.7),2.2);dk=em('d',(.1,.11,.16),.35)
    cyl(17,7,0,H*.66,sh);cyl(8,22,H*.64,H*.665,dk);cyl(22,23,H*.665,H*.678,hot);cyl(23,23,H*.678,H*.69,dk);cyl(22,21,H*.69,H*.698,wh);cyl(19,9,H*.698,H*.725,dk);cyl(6,5,H*.725,H*.82,sh);cyl(3,1.2,H*.82,H,hot)
tower(-330,1270,500,(1,.07,.09));tower(-1250,-420,400,(.25,.3,1))
# sky
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;t=w.node_tree;N=t.nodes.new;bg=t.nodes['Background'];tc=N('ShaderNodeTexCoord');sp=N('ShaderNodeSeparateXYZ');L(t,tc.outputs['Generated'],sp.inputs[0]);z=sp.outputs[2]
ra=N('ShaderNodeValToRGB');e=ra.color_ramp.elements;e[0].position=0;e[0].color=(.17,.13,.17,1);e[1].position=1;e[1].color=(.012,.020,.045,1)
for p,c in((.06,(.10,.11,.19,1)),(.16,(.045,.066,.135,1)),(.4,(.020,.032,.075,1))):q=e.new(p);q.color=c
L(t,z,ra.inputs[0]);glow=M(t,'MULTIPLY',M(t,'EXPONENT',M(t,'MULTIPLY',M(t,'ABSOLUTE',M(t,'SUBTRACT',z,.012)),-26)),M(t,'POWER',M(t,'MAXIMUM',M(t,'ADD',M(t,'MULTIPLY',sp.outputs[0],-.80),M(t,'MULTIPLY',sp.outputs[1],-.1)),0),1.6))
mp=N('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1.6,1.6,13);L(t,tc.outputs['Generated'],mp.inputs[0]);no=N('ShaderNodeTexNoise');no.inputs['Scale'].default_value=2.2;no.inputs['Detail'].default_value=7;L(t,mp.outputs[0],no.inputs[0]);cl=N('ShaderNodeMapRange');cl.inputs[1].default_value=.42;cl.inputs[2].default_value=.68;L(t,no.outputs[0],cl.inputs[0])
mx=N('ShaderNodeMixRGB');mx.inputs[0].default_value=1;mx.blend_type='ADD';mg=N('ShaderNodeMixRGB');mg.inputs[1].default_value=(0,0,0,1);mg.inputs[2].default_value=(1,.33,.09,1);L(t,M(t,'MINIMUM',M(t,'MULTIPLY',glow,1.25),1),mg.inputs[0]);L(t,ra.outputs[0],mx.inputs[1]);L(t,mg.outputs[0],mx.inputs[2])
mc=N('ShaderNodeMixRGB');L(t,M(t,'MULTIPLY',cl.outputs[0],.62),mc.inputs[0]);L(t,mx.outputs[0],mc.inputs[1]);mc.inputs[2].default_value=(.035,.034,.052,1);L(t,mc.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=.5
c=bpy.data.cameras.new('c');c.type='PANO';c.panorama_type='EQUIRECTANGULAR';c.latitude_min=math.radians(-25);c.latitude_max=math.radians(20);c.clip_end=20000;co=bpy.data.objects.new('c',c);co.location=(0,0,128);co.rotation_euler=(math.pi/2,0,0);S.collection.objects.link(co);S.camera=co
S.render.engine='CYCLES';S.cycles.samples=SP;S.cycles.use_denoising=False;S.cycles.max_bounces=0;S.render.resolution_x=W;S.render.resolution_y=W//8;S.view_settings.view_transform='Standard';S.view_settings.exposure=.25;S.render.filepath='/home/claude/room/city.png';bpy.ops.render.render(write_still=True)
