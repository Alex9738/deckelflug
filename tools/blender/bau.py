"""Baukasten für die Räume: Formen, Materialien, Licht, Backen und Export. Läuft in Blender ohne Fenster.
Alle Maße in Spieleinheiten (1 = 6 mm, y nach oben, Tischplatte auf 0), umgerechnet wird erst beim Anlegen."""
import bpy,bmesh,math,random,json,struct,os,sys
import numpy as np
from mathutils import Vector,Matrix,Euler
from mathutils.bvhtree import BVHTree
E=.006;HELL=1
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','out','blender');os.makedirs(OUT,exist_ok=True)
P=lambda x,y,z:Vector((x*E,-z*E,y*E))
def neu():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='METAL';p.get_devices()
    for d in p.devices:d.use=d.type=='METAL'
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='GPU';s.cycles.use_denoising=True
    s.cycles.max_bounces=8;s.cycles.diffuse_bounces=5;s.cycles.transmission_bounces=8;s.cycles.sample_clamp_indirect=4;s.cycles.caustics_reflective=False;s.cycles.caustics_refractive=False
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.008,.010,.018,1);return s
# ------------------------------------------------------------------ Materialien
def lin(h):
    if not isinstance(h,str):return (*h,1)
    h=h.lstrip('#');h=''.join(c*2 for c in h) if len(h)==3 else h
    f=lambda v:v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    return (*[f(int(h[i:i+2],16)/255) for i in(0,2,4)],1)
class N:
    """Kleine Hilfe zum Stecken von Shader-Knoten"""
    def __init__(s,name):
        s.m=bpy.data.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.b=next(n for n in s.t.nodes if n.type=='BSDF_PRINCIPLED')
    def n(s,typ,ein=None,**kw):
        o=s.t.nodes.new('ShaderNode'+typ)
        for k,v in kw.items():setattr(o,k,v)
        for k,v in(ein or {}).items():s.v(o.inputs[k],v)
        return o
    def v(s,i,v):
        if isinstance(v,bpy.types.NodeSocket):s.t.links.new(v,i)
        elif isinstance(v,bpy.types.Node):s.t.links.new(v.outputs[0],i)
        else:i.default_value=v
    def setz(s,**kw):
        for k,v in kw.items():s.v(s.b.inputs[k.replace('_',' ')],v)
        return s
    def pos(s,sk=(1,1,1),rot=(0,0,0),quelle='Object'):
        c=s.n('TexCoord');return s.n('Mapping',{'Vector':c.outputs[quelle],'Scale':sk,'Rotation':rot})
    def rausch(s,vec,sc,det=4,rough=.55,dist=0):return s.n('TexNoise',{'Vector':vec,'Scale':sc,'Detail':det,'Roughness':rough,'Distortion':dist}).outputs['Fac' if 'Fac' in s.n('TexNoise').outputs else 0]
    def rampe(s,f,*pkt):
        r=s.n('ValToRGB',{'Fac':f});e=r.color_ramp.elements
        while len(e)<len(pkt):e.new(.5)
        for q,(p,c) in zip(e,pkt):q.position=p;q.color=lin(c) if isinstance(c,str) else (c,c,c,1)
        return r.outputs[0]
    def misch(s,f,a,b,art='MIX'):
        o=s.t.nodes.new('ShaderNodeMix');o.data_type='RGBA';o.blend_type=art
        for i,v in((0,f),(6,a),(7,b)):s.v(o.inputs[i],lin(v) if isinstance(v,str) else v)
        return o.outputs[2]
    def mathe(s,op,a,b=0):
        o=s.n('Math',operation=op);s.v(o.inputs[0],a);s.v(o.inputs[1],b);return o.outputs[0]
    def bump(s,h,st=.3,d=.002):s.v(s.b.inputs['Normal'],s.n('Bump',{'Height':h,'Strength':st,'Distance':d}))
    def insel(s):return s.n('NewGeometry').outputs['Random Per Island']
def holz(name,dunkel,hell,achse=0,rough=.42,coat=.0,fein=1,streu=.5,tief=.25):
    """Gewachsenes Holz: Fasern längs der Achse, jedes Brett anders"""
    k=N(name);zuf=k.insel();c=k.n('TexCoord')
    vs=k.n('Combine'+'XYZ',{0:k.mathe('MULTIPLY',zuf,37),1:k.mathe('MULTIPLY',zuf,91),2:k.mathe('MULTIPLY',zuf,53)})
    v=k.n('VectorMath',operation='ADD');k.v(v.inputs[0],c.outputs['Object']);k.v(v.inputs[1],vs)
    sk=[14*fein]*3;sk[achse]=.9*fein;mp=k.n('Mapping',{'Vector':v,'Scale':sk})
    gr=k.rausch(mp,1.0,3,.5,1.2);wv=k.n('TexWave',{'Vector':mp,'Scale':.55,'Distortion':7,'Detail':3,'Detail Scale':1.2},wave_type='RINGS',rings_direction='XYZ'[achse]).outputs[0]
    sf=[90*fein]*3;sf[achse]=2.2*fein;fa=k.rausch(k.n('Mapping',{'Vector':v,'Scale':sf}),1.6,5,.65)
    m=k.mathe('ADD',k.mathe('MULTIPLY',wv,.16),k.mathe('MULTIPLY',gr,.84))
    m=k.mathe('ADD',m,k.mathe('MULTIPLY',k.mathe('SUBTRACT',fa,.5),.7))
    col=k.rampe(m,(.15,dunkel),(.9,hell))
    col=k.misch(1,col,k.rampe(zuf,(0,1-streu*.55),(1,1+streu*.25)),'MULTIPLY')
    po=k.rampe(fa,(.30,.35),(.42,1));col=k.misch(.55,col,k.misch(1,col,po,'MULTIPLY'))
    dr=k.rausch(k.pos((1,1,1)),2.2,5,.6)
    k.setz(Base_Color=col,Roughness=k.rampe(k.mathe('ADD',k.mathe('MULTIPLY',dr,.6),k.mathe('MULTIPLY',fa,.4)),(.3,max(.05,rough-.13)),(.75,min(1,rough+.2))),Coat_Weight=coat,Coat_Roughness=.12)
    k.bump(k.mathe('ADD',k.mathe('MULTIPLY',fa,.7),k.mathe('MULTIPLY',gr,.3)),tief,.0012);return k.m
def lack(name,c,rough=.4,metal=0,fleck=.25,sc=6,coat=0,bump=0):
    k=N(name);r=k.rausch(k.pos(),sc,6,.6)
    k.setz(Base_Color=k.misch(1,c if isinstance(c,str) else lin(c),k.rampe(r,(.25,1-fleck),(.75,1+fleck*.3)),'MULTIPLY'),Roughness=k.rampe(r,(.25,max(.03,rough*.7)),(.75,min(1,rough*1.35))),Metallic=metal,Coat_Weight=coat,Coat_Roughness=.05)
    if bump:k.bump(k.rausch(k.pos(),sc*14,4),bump,.001)
    return k.m
def leder(name,c):
    k=N(name);v=k.pos();z=k.n('TexVoronoi',{'Vector':v,'Scale':190}).outputs[0];r=k.rausch(v,7,5)
    k.setz(Base_Color=k.misch(1,c,k.rampe(r,(.3,.55),(.8,1.25)),'MULTIPLY'),Roughness=k.rampe(r,(.3,.28),(.7,.5)));k.bump(k.mathe('ADD',z,k.mathe('MULTIPLY',r,1.5)),.22,.0015);return k.m
def ziegel():
    k=N('ziegel');c=k.n('TexCoord');ge=k.n('NewGeometry')
    # Wandkoordinaten: waagerecht längs der Wand, senkrecht nach oben
    s=k.n('SeparateXYZ',{0:c.outputs['Object']});nx=k.mathe('ABSOLUTE',k.n('SeparateXYZ',{0:ge.outputs['Normal']}).outputs[0]);nx=k.mathe('GREATER_THAN',nx,.5)
    u=k.mathe('ADD',k.mathe('MULTIPLY',s.outputs[1],nx),k.mathe('MULTIPLY',s.outputs[0],k.mathe('SUBTRACT',1,nx)))
    v=k.n('CombineXYZ',{0:u,1:s.outputs[2]});q=k.n('VectorMath',operation='ADD');k.v(q.inputs[0],v);k.v(q.inputs[1],k.n('VectorMath',{0:k.n('TexNoise',{'Vector':v,'Scale':5}).outputs[1],1:(.012,.012,0)},operation='MULTIPLY'))
    b=k.n('TexBrick',{'Vector':q,'Color1':(0,0,0,1),'Color2':(1,1,1,1),'Mortar':(.5,.5,.5,1),'Scale':1,'Mortar Size':.006,'Mortar Smooth':.35,'Bias':0,'Brick Width':.225,'Row Height':.073});b.offset=.5
    fu=b.outputs[1];r1=k.rausch(v,9,6,.65);r2=k.rausch(v,70,4,.7)
    st=k.rampe(b.outputs[0],(0,'#4a2a20'),(.3,'#6e3d2c'),(.6,'#83503a'),(.85,'#8d6350'),(1,'#5a3a30'));st=k.misch(1,st,k.rampe(r1,(.25,.45),(.75,1.2)),'MULTIPLY');st=k.misch(.35,st,k.misch(1,st,k.rampe(r2,(.3,.4),(.6,1.1)),'MULTIPLY'))
    k.setz(Base_Color=k.misch(fu,st,k.misch(r1,'#6a6058','#93877a')),Roughness=.88)
    k.bump(k.mathe('ADD',k.mathe('MULTIPLY',k.mathe('SUBTRACT',1,fu),1.0),k.mathe('ADD',k.mathe('MULTIPLY',r2,.22),k.mathe('MULTIPLY',r1,.35))),.9,.007);return k.m
def putz(name,c,fleck=.3):
    k=N(name);v=k.pos();a=k.rausch(v,1.6,7,.65);b=k.rausch(v,45,5,.6)
    k.setz(Base_Color=k.misch(1,c,k.rampe(a,(.3,1-fleck),(.75,1.12)),'MULTIPLY'),Roughness=.75);k.bump(k.mathe('ADD',k.mathe('MULTIPLY',a,.5),k.mathe('MULTIPLY',b,.4)),.35,.003);return k.m
def glas(name,c='#ffffff',rough=.02,ior=1.45):
    k=N(name);k.setz(Base_Color=lin(c),Roughness=rough,IOR=ior,Transmission_Weight=1);return k.m
def leucht(name,c,st):
    k=N(name);k.setz(Base_Color=(0,0,0,1),Emission_Color=lin(c),Emission_Strength=st);return k.m
def bild(name,pfad,rough=.6,coat=0,leuchtet=0):
    """Material mit Bilddatei (aufgemalt über UV)"""
    k=N(name);i=k.n('TexImage');i.image=bpy.data.images.load(pfad);k.setz(Base_Color=i.outputs[0],Roughness=rough,Coat_Weight=coat)
    if leuchtet:k.setz(Emission_Color=i.outputs[0],Emission_Strength=leuchtet)
    return k.m
# ------------------------------------------------------------------ Formen
TEILE={}   # Gruppe -> Liste der Objekte
def obj(me,m,gr,ort=(0,0,0),rot=(0,0,0),glatt=None):
    """rot in Spielachsen (x, y hoch, z)"""
    o=bpy.data.objects.new(gr,me);bpy.context.scene.collection.objects.link(o);me.materials.clear();me.materials.append(m)
    R=Euler((rot[0],-rot[2],rot[1]),'XYZ').to_matrix().to_4x4() if any(rot) else Matrix()
    me.transform(Matrix.Translation(P(*ort))@R)
    if glatt is not None:
        me.shade_smooth() if glatt>=180 else me.set_sharp_from_angle(angle=math.radians(glatt)) if glatt else me.shade_flat()
        if 0<glatt<180:
            me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    TEILE.setdefault(gr,[]).append(o);return o
def fertig(bm,name='x'):
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();return me
def kiste(gr,m,a,b,c,x,y,z,r=.6,rot=(0,0,0),seg=2):
    """Quader a×b×c (Breite, Höhe, Tiefe), Mitte bei x,y,z, Kanten mit r gerundet"""
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:v.co=Vector((v.co.x*a*E,v.co.y*c*E,v.co.z*b*E))
    r=min(r,a*.45,b*.45,c*.45)
    if r>0:bmesh.ops.bevel(bm,geom=list(bm.edges),offset=r*E,segments=seg,profile=.5,affect='EDGES')
    return obj(fertig(bm),m,gr,(x,y,z),rot,40)
def dreh(gr,m,pr,x,y,z,n=24,rot=(0,0,0),glatt=50,uv=False):
    """Drehkörper aus (Radius, Höhe)"""
    bm=bmesh.new();R=[]
    for r,h in pr:
        if r<1e-4:R.append([bm.verts.new((0,0,h*E))]);continue
        R.append([bm.verts.new((math.cos(i/n*math.tau)*r*E,math.sin(i/n*math.tau)*r*E,h*E)) for i in range(n)])
    L=bm.loops.layers.uv.new('bild') if uv else None
    for k,(p,q) in enumerate(zip(R,R[1:])):
        for i in range(n):
            j=(i+1)%n;f=[p[i%len(p)],p[j%len(p)],q[j%len(q)],q[i%len(q)]];f=[v for w,v in enumerate(f) if v not in f[:w]]
            if len(f)>2:
                fa=bm.faces.new(f)
                if uv:
                    for l in fa.loops:
                        u=i/n if (l.vert in(p[i%len(p)],q[i%len(q)])) else (i+1)/n;l[L].uv=(u,0 if l.vert in p else 1)
    me=bpy.data.meshes.new('d');bm.normal_update();bm.to_mesh(me);bm.free();return obj(me,m,gr,(x,y,z),rot,glatt)
def rohr(gr,m,r,h,x,y,z,n=16,rot=(0,0,0),r2=None):
    f=min(.3,r*.2);r2=r if r2 is None else r2;return dreh(gr,m,[(0,-h/2),(r-f,-h/2),(r,-h/2+f),(r2,h/2-f),(r2-f,h/2),(0,h/2)],x,y,z,n,rot,40)
def flaeche(gr,m,a,b,x,y,z,rot=(0,0,0),n=1,uv=True):
    """Ebene a×b, Vorderseite nach +z der Spielachsen"""
    me=bpy.data.meshes.new('f');V=[(-a/2,-b/2),(a/2,-b/2),(a/2,b/2),(-a/2,b/2)];me.from_pydata([P(u,v,0) for u,v in V],[],[(0,1,2,3)])
    l=me.uv_layers.new(name='bild')
    for i,q in enumerate([(0,0),(1,0),(1,1),(0,1)]):l.data[i].uv=q
    return obj(me,m,gr,(x,y,z),rot,0)
def schlauch(gr,m,pts,r,n=8):
    """Rohr entlang von Punkten"""
    bm=bmesh.new();Q=[P(*p) for p in pts];R=[]
    up=Vector((0,0,1))
    for i,p in enumerate(Q):
        t=(Q[min(i+1,len(Q)-1)]-Q[max(i-1,0)]).normalized();s=t.cross(up);s=s.normalized() if s.length>1e-3 else Vector((1,0,0));w=s.cross(t)
        rr=(r[i] if isinstance(r,(list,tuple)) else r)*E
        R.append([bm.verts.new(p+(s*math.cos(a)+w*math.sin(a))*rr) for a in(k/n*math.tau for k in range(n))])
    for p,q in zip(R,R[1:]):
        for i in range(n):bm.faces.new((p[i],p[(i+1)%n],q[(i+1)%n],q[i]))
    bm.faces.new(R[0]);bm.faces.new(R[-1]);return obj(fertig(bm),m,gr,glatt=60)
def polster(gr,m,a,b,c,x,y,z,rot=(0,0,0),r=5,bauch=.12):
    """Weiches Kissen: stark gerundeter, leicht gewölbter Quader"""
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.subdivide_edges(bm,edges=list(bm.edges),cuts=5,use_grid_fill=True);d=Vector((a,c,b))/2;r=min(r,a*.45,b*.45,c*.45)
    for v in bm.verts:
        p=Vector([v.co[i]*2*d[i] for i in range(3)]);q=Vector([max(-d[i]+r,min(d[i]-r,p[i])) for i in range(3)]);e=p-q
        if e.length>1e-6:p=q+e.normalized()*r
        k=(1-(2*v.co.x)**2)*(1-(2*v.co.y)**2);p.z*=1+bauch*k*(1 if v.co.z>0 else .1);v.co=p*E
    return obj(fertig(bm),m,gr,(x,y,z),rot,180)
def lampe(x,y,z,c,w,r=3,art='POINT',ziel=None,gr=None,winkel=1.2):
    """w in Watt"""
    l=bpy.data.lights.new('l',art);l.energy=w*HELL;l.color=lin(c)[:3];o=bpy.data.objects.new('l',l);bpy.context.scene.collection.objects.link(o);o.location=P(x,y,z)
    if art=='AREA':l.shape='RECTANGLE';l.size=gr[0]*E;l.size_y=gr[1]*E
    else:l.shadow_soft_size=r*E
    if art=='SPOT':l.spot_size=winkel;l.spot_blend=.8
    if ziel:o.rotation_euler=(P(*ziel)-o.location).to_track_quat('-Z','Y').to_euler()
    return o
def kamera(ort,ziel,fov=55):
    s=bpy.context.scene
    if not s.camera:
        c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);s.collection.objects.link(o);s.camera=o
    o=s.camera;o.location=P(*ort);o.rotation_euler=(P(*ziel)-o.location).to_track_quat('-Z','Y').to_euler();o.data.angle=math.radians(fov);o.data.clip_start=.02;return o
def rendern(name,ort,ziel,fov=55,w=1000,h=700,n=64):
    s=bpy.context.scene;kamera(ort,ziel,fov);s.render.resolution_x=w;s.render.resolution_y=h;s.cycles.samples=n;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    s.render.filepath=os.path.join(OUT,name+'.png');bpy.ops.render.render(write_still=True)
# ------------------------------------------------------------------ Aufräumen, Backen, Export
def verbinde(gr):
    L=TEILE[gr];bpy.ops.object.select_all(action='DESELECT')
    for o in L:o.select_set(True)
    bpy.context.view_layer.objects.active=L[0]
    if len(L)>1:bpy.ops.object.join()
    TEILE[gr]=[bpy.context.view_layer.objects.active];return TEILE[gr][0]
def sichtbar(gruppen,augen,extra=()):
    """Löscht Flächen, die von keinem der Augenpunkte aus zu sehen sind. Durchsichtiges verdeckt nichts."""
    V=[];F=[];n=0
    for g in list(TEILE):
        for o in TEILE[g]:
            me=o.data;durch={i for i,m in enumerate(me.materials) if m and 'glas' in m.name}
            V+=[v.co[:] for v in me.vertices];F+=[tuple(n+i for i in p.vertices) for p in me.polygons if p.material_index not in durch];n+=len(me.vertices)
    T=BVHTree.FromPolygons(V,F);A=[P(*a) for a in augen]
    for g in gruppen:
        o=TEILE[g][0];bm=bmesh.new();bm.from_mesh(o.data);weg=[]
        for f in bm.faces:
            c=f.calc_center_median();no=f.normal;pt=[c]+[c.lerp(v.co,.85) for v in f.verts];ok=False
            for a in A:
                if (a-c).dot(no)<=0:continue
                for p in pt:
                    d=p+no*.0008-a;h=T.ray_cast(a,d.normalized(),d.length-.002)
                    if h[0] is None:ok=True;break
                if ok:break
            if not ok:weg.append(f)
        k=len(bm.faces);bmesh.ops.delete(bm,geom=weg,context='FACES');print(g,'Flächen',k,'->',len(bm.faces));bm.to_mesh(o.data);bm.free()
def entfalte(o,rand=.002,dicht=None):
    """Zweite UV-Lage 'atlas'. dicht(Mittelpunkt in Spieleinheiten) -> Texeldichte-Faktor"""
    me=o.data;l=me.uv_layers.get('atlas') or me.uv_layers.new(name='atlas');me.uv_layers.active=l
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=0,scale_to_bounds=False,correct_aspect=False);bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale()
    if dicht:
        from bpy_extras import bmesh_utils
        bm=bmesh.from_edit_mesh(me);L=bm.loops.layers.uv['atlas']
        for isl in bmesh_utils.bmesh_linked_uv_islands(bm,L):
            c=sum((f.calc_center_median() for f in isl),Vector())/len(isl);k=dicht(c.x/E,c.z/E,-c.y/E)
            for f in isl:
                for q in f.loops:q[L].uv*=k
        bmesh.update_edit_mesh(me)
    bpy.ops.uv.pack_islands(rotate=True,rotate_method='AXIS_ALIGNED',margin_method='FRACTION',margin=rand,shape_method='AABB');bpy.ops.object.mode_set(mode='OBJECT')
def backe(o,gr,n=256,typ='COMBINED',auge=(0,120,0)):
    s=bpy.context.scene;im=bpy.data.images.new('b_'+o.name,gr,gr,float_buffer=True,alpha=False);im.colorspace_settings.name='Linear Rec.709'
    for m in o.data.materials:
        t=m.node_tree;q=t.nodes.new('ShaderNodeTexImage');q.image=im;t.nodes.active=q
        for x in t.nodes:x.select=x==q
        for x in t.nodes:
            if x.type=='TEX_IMAGE' and x!=q and not x.inputs[0].links:t.links.new(next((y for y in t.nodes if y.type=='UVMAP'),None).outputs[0] if any(y.type=='UVMAP' for y in t.nodes) else uvm(t),x.inputs[0])
    kamera(auge,(auge[0],auge[1]-1,auge[2]-50));s.cycles.samples=n;s.cycles.use_denoising=False
    b=s.render.bake;b.margin=6;b.view_from='ACTIVE_CAMERA';b.use_clear=True;b.target='IMAGE_TEXTURES'
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;o.data.uv_layers.active=o.data.uv_layers['atlas']
    if typ=='DIFFUSE':b.use_pass_direct=b.use_pass_indirect=False;b.use_pass_color=True
    bpy.ops.object.bake(type=typ,save_mode='INTERNAL');a=np.empty(gr*gr*4,np.float32);im.pixels.foreach_get(a);return im,a.reshape(gr,gr,4)
def uvm(t):
    u=t.nodes.new('ShaderNodeUVMap');u.uv_map='bild';return u.outputs[0]
def entrausche(im,datei):
    """Bild durch den Entrauscher von Blender schicken und als Fließkomma-Feld zurückgeben"""
    s=bpy.context.scene;w,h=im.size;s.render.resolution_x=w;s.render.resolution_y=h;s.render.resolution_percentage=100
    g=bpy.data.node_groups.new('ent','CompositorNodeTree');s.compositing_node_group=g
    g.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
    i=g.nodes.new('CompositorNodeImage');i.image=im;d=g.nodes.new('CompositorNodeDenoise');o=g.nodes.new('NodeGroupOutput');g.links.new(i.outputs[0],d.inputs[0]);g.links.new(d.outputs[0],o.inputs[0])
    s.render.use_compositing=True;s.render.image_settings.file_format='OPEN_EXR';s.render.image_settings.color_depth='32';s.render.filepath=datei
    # die Szene selbst nicht rechnen: leere Kopie
    e=bpy.data.scenes.new('leer');e.compositing_node_group=g;e.render.resolution_x=w;e.render.resolution_y=h;e.render.engine='CYCLES';e.cycles.samples=1;e.camera=s.camera;e.render.image_settings.file_format='OPEN_EXR';e.render.image_settings.color_depth='32';e.render.filepath=datei
    bpy.ops.render.render(write_still=True,scene='leer');bpy.data.scenes.remove(e)
    q=bpy.data.images.load(datei);a=np.empty(w*h*4,np.float32);q.pixels.foreach_get(a);bpy.data.images.remove(q);return a.reshape(h,w,4)
def speichere(a,name,maxi=None):
    """Lineares Feld als PNG. Mit maxi: Helligkeit bis maxi mit steiler Kurve (Wurzel 3,2), damit dunkle Ecken keine Stufen zeigen"""
    a=np.clip(a[...,:3]/(maxi or 1),0,1);a=np.power(a,1/3.2) if maxi else np.where(a<=.0031308,a*12.92,1.055*np.power(a,1/2.4)-.055);h,w=a.shape[:2]
    a=a+(np.random.default_rng(1).random(a.shape)-.5)/255
    im=bpy.data.images.new('s',w,h,alpha=False);im.colorspace_settings.name='Non-Color';im.pixels.foreach_set(np.concatenate([np.clip(a,0,1),np.ones((h,w,1))],2).astype(np.float32).ravel());im.filepath_raw=os.path.join(OUT,name+'.png');im.file_format='PNG';im.save();bpy.data.images.remove(im)
def packen(teile,datei,kopf=None):
    """[(Name, Objekt)] als eine Binärdatei: Länge, JSON-Kopf, dann je Teil Ort u16×3, UV u16×2, Index"""
    H={'teile':[],**(kopf or {})};B=b''
    for name,o in teile:
        me=o.data;me.calc_loop_triangles();uv=me.uv_layers['atlas'].data;V={};pos=[];U=[];I=[]
        for t in me.loop_triangles:
            for li in t.loops:
                v=me.loops[li].vertex_index;q=uv[li].uv;k=(v,round(q[0]*65535),round(q[1]*65535))
                if k not in V:c=me.vertices[v].co;V[k]=len(pos);pos.append((c.x/E,c.z/E,-c.y/E));U.append(k[1:])
                I.append(V[k])
        p=np.array(pos);lo=p.min(0);sp=np.maximum(p.max(0)-lo,1e-6)/65535;q=np.round((p-lo)/sp).astype('<u2');big=len(p)>65535
        def leg(a):
            nonlocal B
            B+=b'\0'*(-len(B)%4);o=len(B);B+=a.tobytes();return o
        H['teile'].append({'name':name,'n':len(p),'i':len(I),'lo':[round(x,4) for x in lo],'s':sp.tolist(),'pos':leg(q),'uv':leg(np.clip(np.array(U),0,65535).astype('<u2')),'idx':leg(np.array(I,'<u4' if big else '<u2')),'gross':big});print(name,len(p),'Punkte',len(I)//3,'Dreiecke')
    j=json.dumps(H,separators=(',',':')).encode();j+=b' '*(-(len(j)+4)%4)
    open(datei,'wb').write(struct.pack('<I',len(j))+j+B)
