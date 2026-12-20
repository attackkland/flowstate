import bpy,bmesh,math,random,sys,json,struct,base64
import numpy as np
SP=int(sys.argv[-1]);random.seed(3);bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES'
# app axes: x forward, y up, z right  ->  blender (x,-z,y)
def B(x,y,z):return(x,-z,y)
OBJ=[];GI=['in','zn','zp','xn','xp','ceil']
def mat(n,c,r=.7,em=0,tex=None):
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;p=t.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=r;p.inputs['Specular IOR Level'].default_value=.2
    if em:p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=em
    if tex:
        tc=t.nodes.new('ShaderNodeNewGeometry');mp=t.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=tex[0];no=t.nodes.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=tex[1];no.inputs['Detail'].default_value=8;ra=t.nodes.new('ShaderNodeValToRGB');ra.color_ramp.elements[0].position=.3;ra.color_ramp.elements[1].position=.72;ra.color_ramp.elements[0].color=(*[v*tex[2] for v in c],1);ra.color_ramp.elements[1].color=(*[min(1,v*tex[3]) for v in c],1)
        t.links.new(tc.outputs['Position'],mp.inputs[0]);t.links.new(mp.outputs[0],no.inputs[0]);t.links.new(no.outputs[0],ra.inputs[0]);t.links.new(ra.outputs[0],p.inputs['Base Color'])
    return m
bronze=mat('bronze',(.035,.028,.022),.4);ceil=mat('ceil',(.55,.50,.45));wal=mat('walnut',(.20,.105,.055),.5,0,((2,2,14),1.2,.6,1.35));linen=mat('linen',(.62,.55,.46),.9,0,((1,1,1),60,.9,1.08));lea=mat('leather',(.50,.30,.17),.45,0,((1,1,1),9,.82,1.15));rug=mat('rug',(.40,.36,.32),1,0,((1,1,1),42,.78,1.18));dark=mat('dark',(.03,.03,.033),.5);stone=mat('stone',(.24,.22,.20),.5,0,((1,1,1),3,.6,1.4));deck=mat('deck',(.16,.145,.13),.8,0,((1,1,1),6,.8,1.2));leaf=mat('leaf',(.045,.085,.035),.6,0,((1,1,1),7,.6,1.5));pot=mat('pot',(.33,.30,.27),.8);plaster=mat('plaster',(.33,.28,.235),.9,0,((1,1,1),5,.93,1.06));shade=mat('shade',(1,.62,.30),.8,5);led=mat('led',(1,.56,.24),.8,9);cand=mat('cand',(1,.5,.15),.8,14);book=mat('book',(.5,.47,.42),.8)
floorM=bpy.data.materials.new('floor');floorM.use_nodes=True
def add(o,g,m):
    o.data.materials.clear();o.data.materials.append(m);o['g']=GI.index(g);OBJ.append(o);return o
def mesh(vs,fs,g,m,smooth=False):
    d=bpy.data.meshes.new('m');d.from_pydata([B(*v) for v in vs],[],fs);d.update();o=bpy.data.objects.new('m',d);S.collection.objects.link(o)
    if smooth:d.polygons.foreach_set('use_smooth',[True]*len(d.polygons))
    return add(o,g,m)
def box(x0,x1,y0,y1,z0,z1,g,m,bev=0,seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1,location=B((x0+x1)/2,(y0+y1)/2,(z0+z1)/2));o=bpy.context.object;o.scale=(abs(x1-x0),abs(z1-z0),abs(y1-y0));bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=seg;bpy.ops.object.modifier_apply(modifier='b');bpy.ops.object.shade_smooth()
    return add(o,g,m)
def cyl(x,z,y0,y1,r0,r1,g,m,n=20,rot=None):
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r0,radius2=r1,depth=y1-y0,location=B(x,(y0+y1)/2,z));o=bpy.context.object;bpy.ops.object.shade_smooth_by_angle(angle=.7);return add(o,g,m)
X0,X1,Z,H=-3.6,4.2,3.3,2.9
fl=mesh([(X0-.1,0,-Z-.1),(X1+.1,0,-Z-.1),(X1+.1,0,Z+.1),(X0-.1,0,Z+.1)],[(0,3,2,1)],'in',floorM);OBJ.remove(fl)
box(-1.75,1.75,.001,.009,-1.25,1.25,'in',rug)
mesh([(X0-.1,H,-Z-.1),(X1+.1,H,-Z-.1),(X1+.1,H,Z+.1),(X0-.1,H,Z+.1)],[(0,1,2,3)],'ceil',ceil)
def zwall(s,g):
    z=s*Z
    for k in range(6):
        x=X0+(X1-X0)*k/5;box(x-.032,x+.032,0,H,z-.05,z+.05,g,bronze)
    box(X0,X1,0,.10,z-.06,z+.06,g,bronze);box(X0,X1,2.28,2.33,z-.04,z+.04,g,bronze);box(X0,X1,H-.14,H,z-.07,z+.07,g,bronze)
    box(X0,X1,H-.18,H-.0,z-s*.34,z-s*.30,g,ceil);box(X0+.2,X1-.1,H-.05,H-.02,z-s*.20,z-s*.16,g,led)   # cove behind a small lip
    box(X0-1.6,X1,-.16,-.02,z+s*.06,z+s*1.7,g,deck)
    for k in range(5):
        x=X0-1.55+(X1-X0+1.5)*k/4;box(x-.02,x+.02,0,1.06,z+s*1.63,z+s*1.67,g,bronze)
    box(X0-1.6,X1,1.05,1.09,z+s*1.61,z+s*1.69,g,bronze)
zwall(-1,'zn');zwall(1,'zp')
for k in range(5):
    z=-Z+2*Z*k/4;box(X0-.05,X0+.05,0,H,z-.032,z+.032,'xn',bronze)
box(X0-.06,X0+.06,0,.10,-Z,Z,'xn',bronze);box(X0-.04,X0+.04,2.28,2.33,-Z,Z,'xn',bronze);box(X0-.07,X0+.07,H-.14,H,-Z,Z,'xn',bronze);box(X0+.30,X0+.34,H-.18,H,-Z+.3,Z-.3,'xn',ceil);box(X0+.16,X0+.20,H-.05,H-.02,-Z+.3,Z-.3,'xn',led)
box(X0-1.7,X0-.06,-.16,-.02,-Z-1.7,Z+1.7,'xn',deck);box(X0-1.69,X0-1.61,1.05,1.09,-Z-1.6,Z+1.6,'xn',bronze)
for k in range(5):z=(-Z-1.6)+(2*Z+3.2)*k/4;box(X0-1.67,X0-1.63,0,1.06,z-.02,z+.02,'xn',bronze)
# solid side: walnut slats, console, art
mesh([(X1,0,-Z),(X1,0,Z),(X1,H,Z),(X1,H,-Z)],[(3,2,1,0)],'xp',plaster)
for k in range(44):z=-Z+.1+k*.149;box(X1-.05,X1,0,H,z,z+.10,'xp',wal)
box(X1-.5,X1-.06,.28,.62,-1.5,1.5,'xp',wal,.01);cyl(X1-.28,1.1,.62,.98,.07,.04,'xp',pot);cyl(X1-.28,-1.1,.62,.66,.12,.12,'xp',stone)
# curtains in the two far corners
def curtain(a,b,g):
    vs=[];fs=[];n=90
    for i in range(n+1):
        u=i/n;x=a[0]+(b[0]-a[0])*u;z=a[1]+(b[1]-a[1])*u;L=math.hypot(b[0]-a[0],b[1]-a[1]);nx,nz=-(b[1]-a[1])/L,(b[0]-a[0])/L;w=.055*math.sin(u*L*42+1.3*math.sin(u*9));
        for y,k in((.02,1.15),(1.4,1),(H-.16,.7)):vs.append((x+nx*w*k,y,z+nz*w*k))
    for i in range(n):
        for j in range(2):q=i*3+j;fs+=[(q,q+1,q+4,q+3)]
    o=mesh(vs,fs,g,linen,True);o['two']=1
for s,g in((-1,'zn'),(1,'zp')):
    curtain((X0+.22,s*(Z-.2)),(X0+.95,s*(Z-.2)),g);curtain((X1-.75,s*(Z-.2)),(X1-.12,s*(Z-.2)),g)
# tufted leather daybed on one side, a lower bench on the other
def tuft(x0,x1,z0,z1,y0,y1,g,nx,nz,bol=0):
    N,Mm=nx*7,nz*7;vs=[];fs=[]
    for i in range(N+1):
        for j in range(Mm+1):
            u,v=i/N,j/Mm;e=min(1,min(u,1-u)*nx*2.2)*min(1,min(v,1-v)*nz*2.2);q=abs(math.sin(u*nx*math.pi)*math.sin(v*nz*math.pi))**.45;vs.append((x0+(x1-x0)*u,y1-.045+.045*q*(.4+.6*e)-.03*(1-min(1,e*2)),z0+(z1-z0)*v))
    for i in range(N):
        for j in range(Mm):a=i*(Mm+1)+j;fs.append((a,a+1,a+Mm+2,a+Mm+1))
    mesh(vs,fs,g,lea,True);box(x0,x1,y0,y1-.03,z0,z1,g,lea,.03,3)
    for a in(x0+.12,x1-.12):
        for b in(z0+.1,z1-.1):box(a-.02,a+.02,0,y0,b-.02,b+.02,g,bronze)
    if bol:
        bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.11,depth=abs(z1-z0)-.08,location=B(bol,y1+.09,(z0+z1)/2),rotation=(math.pi/2,0,0));bpy.ops.object.shade_smooth_by_angle(angle=.7);add(bpy.context.object,g,lea)
tuft(1.35,3.25,-2.95,-2.15,.24,.43,'zn',8,4,3.08);tuft(1.2,3.0,2.2,2.9,.22,.40,'zp',8,3)
box(1.5,2.1,.43,.475,-2.8,-2.3,'zn',linen,.015)  # folded throw
# low stone table with books and candles
for s,g,x in((-1,'zn',.35),(1,'zp',-.3)):
    box(x-.02,x+.62,.26,.31,s*2.72-.28,s*2.72+.28,g,stone,.012);box(x+.12,x+.48,0,.26,s*2.72-.14,s*2.72+.14,g,stone)
    box(x+.06,x+.34,.31,.335,s*2.72-.1,s*2.72+.1,g,book);box(x+.08,x+.32,.335,.36,s*2.72-.08,s*2.72+.1,g,dark);cyl(x+.47,s*2.72,.31,.40,.035,.035,g,cand,14)
# floor lamp and plant
for s,g in((-1,'zn'),(1,'zp')):
    lx,lz=-2.55,s*2.55;cyl(lx,lz,0,.025,.15,.15,g,bronze,28);cyl(lx,lz,.02,1.38,.011,.011,g,bronze,8);cyl(lx,lz,1.34,1.66,.19,.16,g,shade,32)
    px,pz=-1.75,s*2.75;cyl(px,pz,0,.42,.15,.21,g,pot,28)
    vs=[];fs=[]
    for k in range(70):
        a=random.uniform(0,6.283);t=random.uniform(.25,1.25);r=.05+.30*random.random()*(1-abs(t-.75)*.6);c=(px+math.cos(a)*r*.35,.42+t*.9,pz+math.sin(a)*r*.35);L=random.uniform(.20,.34);d=(math.cos(a),random.uniform(-.1,.7),math.sin(a));w=L*.23;n=len(vs);ex,ez=-math.sin(a)*w,math.cos(a)*w
        vs+=[c,(c[0]+d[0]*L*.5+ex,c[1]+d[1]*L*.5,c[2]+d[2]*L*.5+ez),(c[0]+d[0]*L,c[1]+d[1]*L*.8-.04,c[2]+d[2]*L),(c[0]+d[0]*L*.5-ex,c[1]+d[1]*L*.5,c[2]+d[2]*L*.5-ez)];fs.append((n,n+1,n+2,n+3))
    mesh(vs,fs,g,leaf)['two']=1
    for k in range(5):a=k*1.3;cyl(px+.03*math.cos(a),pz+.03*math.sin(a),.4,1.2+.1*k,.008,.005,g,wal,6)
# a two-handled winner's cup on a small stone plinth, our own plain design
gold=mat('gold',(.80,.50,.15),.3)
def cup(x,y,z,g,n=40):
    pr=[(0,0),(.085,0),(.085,.018),(.072,.028),(.072,.052),(.040,.070),(.018,.092),(.014,.125),(.024,.140),(.016,.155),(.030,.172),(.070,.200),(.100,.245),(.112,.300),(.116,.360),(.124,.372),(.117,.376),(.106,.360),(.092,.260),(0,.205)]
    vs=[(x+r*math.cos(6.28318*k/n),y+h,z+r*math.sin(6.28318*k/n)) for r,h in pr for k in range(n)];fs=[(i*n+k,(i+1)*n+k,(i+1)*n+(k+1)%n,i*n+(k+1)%n) for i in range(len(pr)-1) for k in range(n)];mesh(vs,fs,g,gold,True)['two']=1
    for q in(-1,1):   # handles: a loop from the rim down to the belly
        C=[(.112,.345),(.150,.362),(.178,.340),(.182,.300),(.164,.262),(.130,.236),(.092,.226)];m=8;vs=[]
        for i,(r,h) in enumerate(C):
            p=C[max(0,i-1)];w=C[min(len(C)-1,i+1)];t=math.atan2(w[1]-p[1],w[0]-p[0])
            for k in range(m):b=6.28318*k/m;u=.0085*math.cos(b);vs.append((x+q*(r-math.sin(t)*u),y+h+math.cos(t)*u,z+.0085*math.sin(b)))
        mesh(vs,[(i*m+k,(i+1)*m+k,(i+1)*m+(k+1)%m,i*m+(k+1)%m) for i in range(len(C)-1) for k in range(m)],g,gold,True)['two']=1
for s,g in((-1,'zn'),(1,'zp')):box(-1.06,-.74,0,.36,s*2.72-.16,s*2.72+.16,g,stone,.012);cup(-.90,.361,s*2.72,g)
# two lounge chairs and a lantern out on the balcony
for s,g in((-1,'zn'),(1,'zp')):
    for x in(-1.2,.9):
        z=s*(Z+.85);box(x-.35,x+.35,.26,.36,z-.34,z+.34,g,linen,.03);box(x-.42 if x<0 else x+.30,x-.30 if x<0 else x+.42,.26,.80,z-.34,z+.34,g,linen,.03)
        for a in(x-.36,x+.36):box(a-.015,a+.015,0,.5,z-.36,z-.33,g,bronze);box(a-.015,a+.015,0,.5,z+.33,z+.36,g,bronze)
    cyl(-.15,s*(Z+.85),0,.42,.16,.16,g,stone,24);cyl(-.15,s*(Z+.85),.42,.56,.04,.04,g,cand,12)
# oak floor
t=floorM.node_tree;p=t.nodes['Principled BSDF'];p.inputs['Roughness'].default_value=.5;N=t.nodes.new;g=N('ShaderNodeNewGeometry');br=N('ShaderNodeTexBrick');br.inputs['Scale'].default_value=1;br.inputs['Brick Width'].default_value=1.9;br.inputs['Row Height'].default_value=.18;br.inputs['Mortar Size'].default_value=.0018;br.inputs['Color1'].default_value=(.17,.098,.056,1);br.inputs['Color2'].default_value=(.105,.060,.035,1);br.inputs['Mortar'].default_value=(.02,.012,.008,1);br.offset=.37
t.links.new(g.outputs['Position'],br.inputs[0]);mp=N('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1.2,22,1);no=N('ShaderNodeTexNoise');no.inputs['Scale'].default_value=2.4;no.inputs['Detail'].default_value=9;t.links.new(g.outputs['Position'],mp.inputs[0]);t.links.new(mp.outputs[0],no.inputs[0]);mx=N('ShaderNodeMixRGB');mx.blend_type='OVERLAY';mx.inputs[0].default_value=.6;t.links.new(br.outputs[0],mx.inputs[1]);t.links.new(no.outputs[0],mx.inputs[2]);t.links.new(mx.outputs[0],p.inputs[0])
# light: city glow from outside, warm lamps inside
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;tt=w.node_tree;bg=tt.nodes['Background'];im=tt.nodes.new('ShaderNodeTexGradient');bg.inputs[0].default_value=(.30,.42,.80,1);bg.inputs[1].default_value=.16
def lamp(x,y,z,e,c,r=.12):d=bpy.data.lights.new('l','POINT');d.energy=e;d.color=c;d.shadow_soft_size=r;o=bpy.data.objects.new('l',d);o.location=B(x,y,z);S.collection.objects.link(o)
for s in(-1,1):lamp(-2.55,1.72,s*2.55,26,(1,.60,.30));lamp(-2.55,1.22,s*2.55,20,(1,.60,.30));lamp(.82,.50,s*2.72,1.2,(1,.5,.18),.02);lamp(-.15,.66,s*(Z+.85),1.6,(1,.5,.18),.02)
d=bpy.data.lights.new('a','AREA');d.energy=34;d.color=(1,.80,.60);d.size=1.6;o=bpy.data.objects.new('a',d);o.location=B(0,H-.1,0);S.collection.objects.link(o)
d=bpy.data.lights.new('a','AREA');d.energy=20;d.color=(1,.35,.16);d.size=5;o=bpy.data.objects.new('a',d);o.location=B(X0-3,1.2,0);o.rotation_euler=(0,-math.pi/2,0);S.collection.objects.link(o)
# one mesh, one atlas
for o in OBJ:
    n=len(o.data.polygons);a=o.data.attributes.new('g','INT','FACE');a.data.foreach_set('value',[o['g']]*n);a=o.data.attributes.new('two','INT','FACE');a.data.foreach_set('value',[o.get('two',0)]*n)
bpy.ops.object.select_all(action='DESELECT')
for o in OBJ:o.select_set(True)
bpy.context.view_layer.objects.active=OBJ[0];bpy.ops.object.join();R=bpy.context.object
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.0012,area_weight=0);bpy.ops.uv.pack_islands(margin=.0012,rotate=True);bpy.ops.object.mode_set(mode='OBJECT')
uv=fl.data.uv_layers.new(name='u')
for l in fl.data.loops:
    v=fl.data.vertices[l.vertex_index].co;uv.data[l.index].uv=((v.x-X0+.1)/(X1-X0+.2),(v.y+Z+.1)/(2*Z+.2))
S.cycles.samples=SP;S.cycles.use_denoising=True;S.render.bake.use_pass_direct=True;S.render.bake.use_pass_indirect=True;S.cycles.max_bounces=5;S.cycles.diffuse_bounces=4
def bake(o,n,size,f):
    im=bpy.data.images.new(n,size[0],size[1],float_buffer=True);im.colorspace_settings.name='Linear Rec.709'
    for m in o.data.materials:
        t=m.node_tree;k=t.nodes.new('ShaderNodeTexImage');k.image=im;t.nodes.active=k
        m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.bake(type='COMBINED',margin=5);a=np.array(im.pixels[:],dtype=np.float32).reshape(size[1],size[0],4);np.save(f,a[::-1,:,:3])
bake(R,'atlas',(2048,2048),'atlas.npy');bake(fl,'floor',(1024,872),'floor.npy')
d=R.data;d.calc_loop_triangles();uvl=d.uv_layers.active.data;gr=[a.value for a in d.attributes['g'].data];tw=[a.value for a in d.attributes['two'].data];key={};P=[];U=[];IX=[[] for _ in GI]
def vid(v,l):
    c=d.vertices[v].co;u=uvl[l].uv;k=(v,round(u.x*8192),round(u.y*8192))
    if k not in key:key[k]=len(P);P.append((c.x,c.z,-c.y));U.append((u.x,1-u.y))
    return key[k]
for T in d.loop_triangles:
    i=[vid(v,l) for v,l in zip(T.vertices,T.loops)];IX[gr[T.polygon_index]]+=i
    if tw[T.polygon_index]:IX[gr[T.polygon_index]]+=i[::-1]
print('verts',len(P),'tris',[len(x)//3 for x in IX])
pb=np.array(P,dtype=np.float32);b=(np.round(pb*5000).clip(-32767,32767)).astype('<i2').tobytes()+(np.round(np.array(U)*65535).clip(0,65535)).astype('<u2').tobytes()+b''.join(np.array(x,dtype='<u2').tobytes() for x in IX)
assert len(P)<65536
open('room.bin.json','w').write(json.dumps({'n':len(P),'g':[len(x) for x in IX],'d':base64.b64encode(b).decode()}));bpy.ops.wm.save_as_mainfile(filepath='/home/claude/room/apartment.blend')
