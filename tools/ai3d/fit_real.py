"""실제 개 비율의 3D 모델(Sketchfab, CC BY)을 게임용으로 바꾼다.
실행: blender -b -P tools/ai3d/fit_real.py -- <받은 GLB> <품종> [--out 폴더]
  받은 파일은 tools/ai3d/inbox/real/<품종>.glb (Git에 올리지 않음), 출처는 docs/ASSETS.md
결과: <품종>.glb (관절 뼈대 + 동작 8개: idle walk run jump happy sit wave sleep) + tools/ai3d/preview/real_<품종>-*.png

fit_dog.py(머리 큰 인형용)와 다른 점: 다리마다 관절 3개(어깨·팔꿈치·발목 / 엉덩이·무릎·뒤꿈치)를 세우고,
발 자리를 먼저 정한 다음 관절 각도를 계산해서 발이 바닥에 붙은 채 걷고 앉는다.
좌표: 키를 1로 맞춘 모델의 (y, z). 앞(얼굴)이 -y, 위가 +z. 옆모습에 눈금을 놓고 잰 값이다.
"""
import bpy, sys, os, math
from mathutils import Vector as V, Matrix as M, Quaternion as Q

A = sys.argv[sys.argv.index('--') + 1:]
def opt(n, d=None):
    if n in A: i = A.index(n); v = A[i + 1]; del A[i:i + 2]; return v
    return d
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = opt('--out', os.path.join(ROOT, 'www', 'models', 'dogs')); SRC, BREED = A[0], A[1]
R = math.radians
TRI_MAX, TEX_MAX, Y_CENTER = 13000, 1024, .1

# turn: 앞을 보게 돌릴 각도, act: 서 있는 자세를 꺼낼 동작, F·B: 앞·뒷다리 관절, drop: 앉을 때·엎드릴 때 내려갈 높이
SPEC = {
    'corgi': dict(turn=-90, h=1.35, F=[(-.28, .32), (-.2, .2), (-.22, .09), (-.3, .02)], B=[(.55, .36), (.5, .22), (.66, .13), (.6, .02)],
                  body=[(.55, .42), (.1, .38), (-.25, .4)], neck=(-.32, .5), head=(-.42, .72), ear=[(.12, -.38, .86), (.2, -.34, .98)], tail=[(.68, .42), (.71, .37), (.74, .3)], drop=(.1, .1)),
    'shiba': dict(turn=0, h=1.35, act='standing', F=[(-.2, .5), (-.1, .34), (-.12, .12), (-.19, .03)], B=[(.36, .52), (.3, .32), (.52, .2), (.47, .03)],
                  body=[(.36, .6), (.08, .58), (-.2, .58)], neck=(-.27, .7), head=(-.3, .82), ear=[(.09, -.28, .93), (.11, -.3, 1.0)], tail=[(.4, .63), (.5, .75), (.36, .88)], drop=(.3, .33)),
    'golden': dict(turn=0, h=1.22, act='Animation', F=[(-.5, .55), (-.38, .4), (-.43, .13), (-.54, .03)], B=[(.3, .62), (.22, .4), (.44, .22), (.35, .03)],
                   body=[(.3, .7), (-.05, .66), (-.4, .66)], neck=(-.52, .78), head=(-.65, .87), ear=[(.11, -.68, .95), (.17, -.66, .8)], tail=[(.42, .7), (.65, .6), (.97, .63)], drop=(.36, .35)),
    'jackrussell': dict(turn=0, h=1.3, F=[(-.28, .5), (-.16, .36), (-.18, .12), (-.25, .03)], B=[(.42, .5), (.42, .34), (.63, .22), (.58, .03)],
                        body=[(.42, .58), (.1, .54), (-.18, .56)], neck=(-.26, .7), head=(-.36, .86), ear=[(.1, -.38, .95), (.2, -.42, .87)], tail=[(.5, .7), (.56, .84), (.36, .98)], drop=(.27, .27)),
    'dachshund': dict(turn=0, h=1.15, F=[(-.42, .45), (-.28, .3), (-.31, .1), (-.42, .03)], B=[(.58, .52), (.54, .37), (.7, .25), (.6, .07)],
                      body=[(.55, .58), (.1, .54), (-.35, .52)], neck=(-.46, .66), head=(-.6, .82), ear=[(.17, -.62, .94), (.23, -.6, .7)], tail=[(.66, .66), (.85, .7), (1.06, .76)], drop=(.28, .23), eyes=(.072, -.795, .885, .025)),
}
SPEC.update({
    'pomeranian': dict(turn=180, h=1.2, F=[(-.3, .42), (-.2, .26), (-.24, .1), (-.3, .02)], B=[(.35, .42), (.3, .28), (.44, .16), (.38, .02)],
                       body=[(.35, .5), (.05, .48), (-.25, .48)], neck=(-.3, .62), head=(-.4, .76), ear=[(.1, -.38, .9), (.12, -.4, 1.0)], tail=[(.4, .62), (.46, .76), (.3, .88)], drop=(.17, .16)),
    'shihtzu': dict(turn=0, h=1.15, F=[(-.33, .35), (-.25, .22), (-.27, .1), (-.33, .02)], B=[(.38, .35), (.33, .22), (.46, .12), (.4, .02)],
                    body=[(.4, .45), (.05, .42), (-.28, .42)], neck=(-.3, .56), head=(-.38, .72), ear=[(.2, -.32, .88), (.25, -.3, .6)], tail=[(.45, .63), (.5, .75), (.35, .85)], drop=(.1, .1)),
    'longhair': dict(turn=0, h=1.25, F=[(-.32, .48), (-.22, .32), (-.24, .1), (-.31, .03)], B=[(.42, .5), (.38, .34), (.57, .2), (.52, .03)],
                     body=[(.42, .55), (.05, .5), (-.3, .5)], neck=(-.34, .7), head=(-.45, .83), ear=[(.14, -.42, .92), (.18, -.4, .75)], tail=[(.45, .65), (.42, .8), (.25, .78)], drop=(.24, .25)),
    'chihuahua': dict(turn=0, h=1.25, F=[(-.3, .5), (-.2, .35), (-.21, .1), (-.27, .03)], B=[(.4, .5), (.36, .36), (.53, .2), (.48, .02)],
                      body=[(.4, .57), (.05, .52), (-.25, .55)], neck=(-.28, .72), head=(-.36, .88), ear=[(.08, -.26, .9), (.17, -.24, .98)], tail=[(.45, .63), (.52, .75), (.42, .9)], drop=(.3, .3)),
    'pug': dict(turn=0, h=1.22, F=[(-.32, .5), (-.18, .34), (-.17, .1), (-.27, .03)], B=[(.48, .52), (.42, .38), (.68, .2), (.6, .03)],
                body=[(.45, .65), (.1, .58), (-.25, .6)], neck=(-.32, .75), head=(-.48, .84), ear=[(.13, -.45, .97), (.19, -.46, .86)], tail=[(.55, .75), (.5, .9), (.4, .88)], drop=(.27, .26)),
    'schnauzer': dict(turn=90, h=1.3, F=[(-.25, .45), (-.15, .3), (-.2, .12), (-.3, .03)], B=[(.3, .5), (.26, .33), (.42, .18), (.34, .03)],
                      body=[(.3, .55), (.05, .5), (-.2, .52)], neck=(-.27, .68), head=(-.4, .8), ear=[(.1, -.34, .93), (.14, -.38, .88)], tail=[(.34, .62), (.38, .66), (.4, .7)], drop=(.24, .24)),
})
SPEC['collie'] = dict(SPEC['jackrussell'], h=1.42, paint='collie')   # 보더콜리(방울이): 잭러셀 모양에 검정·흰색 무늬를 새로 칠한다. 원본은 inbox/real/jackrussell.glb
import copy
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import real_coat as RC
def child(b, src, k=1, **kw):   # 다른 품종의 몸을 빌려 새로 칠하는 품종. k: 다리 길이 배율
    q = copy.deepcopy(SPEC[src]); q.update(src=src, coat=True, **kw); SPEC[b] = RC.legs_spec(q, k, .25) if k != 1 else q
child('maltese', 'shihtzu', 1.2, h=1.18, cx=.03, eyes=(.098, .81, .029)); child('bichon', 'shihtzu', 1.35, h=1.22, glasses=True, cx=.03, eyes=(.095, .825, .03))
child('yorkie', 'shihtzu', 1.3, h=1.15, cx=.03, eyes=(.088, .815, .028)); child('sheepdog', 'shihtzu', 1.6, h=1.45, cx=.03, eyes=(.095, .84, .024))
child('samoyed', 'pomeranian', h=1.4); child('poodle', 'longhair', h=1.22, bake=True, eyes=(.061, .855, .02)); child('cocker', 'longhair', h=1.35, bake=True, eyes=(.061, .855, .018)); child('basset', 'dachshund', h=1.12)
SPEC['chihuahua'].update(coat=True, bake=True); SPEC['schnauzer'].update(coat=True, bake=True); SPEC['pug'].update(coat=True, bake=True)
# 공룡 옷 4종: 실제 개 모델에 천으로 된 공룡 옷을 입힌다 (모양, 옷 색, 배 색, 장식 색)
DT = lambda y, z: [(y, z), (y + .18, z - .01), (y + .42, z + .06)]   # 공룡 꼬리 뼈대
child('pugRex', 'pug', h=1.22, tail=DT(.51, .7), dock=(.42, .78), bake=True, suit=('trex', (104, 158, 84), (204, 218, 176), (214, 138, 62)))
child('frenchTri', 'pug', h=1.24, tail=DT(.51, .7), dock=(.42, .78), bake=True, suit=('tri', (96, 130, 178), (208, 220, 232), (206, 128, 146)))
child('beagleStego', 'jackrussell', h=1.32, tail=DT(.48, .63), dock=(.26, .67), hood=-.02, tilt=-.2, bake=True, suit=('stego', (206, 146, 62), (240, 218, 168), (74, 146, 170)))
child('schnauzerAnky', 'schnauzer', h=1.3, tail=DT(.36, .6), dock=(.3, .64), tilt=-.05, puffy=.042, slim=.03, bake=True, suit=('anky', (156, 118, 86), (222, 202, 174), (104, 142, 92)))
SPEC = SPEC[BREED]
K = SPEC['h']

# ---------- 1. 서 있는 모양 하나로 굳히기 ----------
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=SRC)
for o in list(scene.objects):
    if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
def ev_pts():
    dg = bpy.context.evaluated_depsgraph_get(); r = []
    for o in scene.objects:
        if o.type == 'MESH': e = o.evaluated_get(dg); r += [e.matrix_world @ v.co for v in e.data.vertices]
    return r
if SPEC.get('act'):
    rig0 = next(o for o in scene.objects if o.type == 'ARMATURE'); rig0.animation_data_create()
    for t in list(rig0.animation_data.nla_tracks): rig0.animation_data.nla_tracks.remove(t)
    a = next(a for a in bpy.data.actions if SPEC['act'] in a.name); rig0.animation_data.action = a
    if a.slots: rig0.animation_data.action_slot = a.slots[0]
    best = None   # 고개가 가장 똑바로 앞을 보는 순간을 고른다
    for f in range(int(a.frame_range[0]), int(a.frame_range[1]) + 1, max(1, int(a.frame_range[1] / 16))):
        scene.frame_set(f); p = ev_pts(); zt = max(v.z for v in p); lo = [v for v in p if v.z < .1 * zt]
        ny = min(v.y for v in p if v.z > .6 * zt); nose = [v.x for v in p if v.z > .6 * zt and v.y < ny + .06 * zt]
        off = abs(sum(nose) / len(nose) - (min(v.x for v in lo) + max(v.x for v in lo)) / 2) / zt
        if best is None or off < best[0]: best = (off, f)
    scene.frame_set(best[1]); print('POSE', best)
dg = bpy.context.evaluated_depsgraph_get(); parts = []
for o in [o for o in scene.objects if o.type == 'MESH']:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); me.transform(o.matrix_world); parts.append(bpy.data.objects.new('part', me))
for o in list(scene.objects): bpy.data.objects.remove(o)
for n in parts: scene.collection.objects.link(n); n.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
if len(parts) > 1: bpy.ops.object.join()
dog = bpy.context.view_layer.objects.active; dog.name = 'real_dog'; dog.vertex_groups.clear()
dog.data.transform(M.Rotation(R(SPEC['turn']), 4, 'Z'))
co = [v.co for v in dog.data.vertices]; lo = V([min(c[i] for c in co) for i in range(3)]); hi = V([max(c[i] for c in co) for i in range(3)])
k = 1 / (hi.z - lo.z); feet = [c.x for c in co if c.z < lo.z + .08 / k]; cx = (min(feet) + max(feet)) / 2; cy = (lo.y + hi.y) / 2
for v in dog.data.vertices: v.co = (v.co - V((cx, cy, lo.z))) * k
if SPEC.get('paint') == 'collie':   # 갈색 털 → 검정, 이마 줄·주둥이 → 흰색 (코·입·눈은 그대로)
    import numpy as np
    done = {}
    for s in dog.material_slots:
        for n in s.material.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image and n.image.name not in done: done[n.image.name] = n.image
    img = max(done.values(), key=lambda i: i.size[0]); W, H = img.size; px_ = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)
    uv = dog.data.uv_layers.active.data; pos = np.full((H, W, 3), 9., dtype=np.float32); dog.data.calc_loop_triangles()
    for t in dog.data.loop_triangles:   # 그림의 점마다 몸의 어느 자리인지 적는다(머리만)
        pv = [dog.data.vertices[i].co for i in t.vertices]
        if max(c.z for c in pv) < .74 or min(c.y for c in pv) > -.28: continue
        u = [(uv[l].uv.x * W, uv[l].uv.y * H) for l in t.loops]; x0, x1 = int(min(a for a, _ in u)) - 2, int(max(a for a, _ in u)) + 3; y0, y1 = int(min(b for _, b in u)) - 2, int(max(b for _, b in u)) + 3
        gx, gy = np.meshgrid(np.arange(max(0, x0), min(W, x1)), np.arange(max(0, y0), min(H, y1)))
        (ax, ay), (bx, by), (cx_, cy_) = u; den = (by - cy_) * (ax - cx_) + (cx_ - bx) * (ay - cy_)
        if abs(den) < 1e-9 or gx.size == 0: continue
        w0 = ((by - cy_) * (gx + .5 - cx_) + (cx_ - bx) * (gy + .5 - cy_)) / den; w1 = ((cy_ - ay) * (gx + .5 - cx_) + (ax - cx_) * (gy + .5 - cy_)) / den; w2 = 1 - w0 - w1
        e = 1.5 / max(1, abs(den) ** .5); ok = (w0 > -e) & (w1 > -e) & (w2 > -e)
        pos[gy[ok], gx[ok]] = w0[ok][:, None] * np.array(pv[0]) + w1[ok][:, None] * np.array(pv[1]) + w2[ok][:, None] * np.array(pv[2])
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    c = px_[..., :3]; lum = c.mean(-1, keepdims=True); m = ss(.04, .1, c[..., 1] - c[..., 2])[..., None]
    X, Y, Z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]; wide = .02 + .045 * ss(-.5, -.6, Y); bl = ((1 - ss(wide - .006, wide + .008, X)) * (Y < -.3) * (Z > .74) * (Y > -5) * (pos[..., 2] < 5))[..., None]
    black = np.array([.115, .11, .12]) * (.55 + lum * 1.5); white = np.array([.93, .92, .9]) * (.8 + .4 * np.clip(lum, 0, .5))
    px_[..., :3] = np.clip(c * (1 - m) + m * (black * (1 - bl) + white * bl), 0, 1); img.pixels = px_.ravel().tolist(); img.update(); img.pack(); print('PAINT', img.name, W, H)
if SPEC.get('coat'): RC.shape(dog, BREED)
if SPEC.get('bake'): dog = RC.bake(dog, 8500 if SPEC.get('suit') else TRI_MAX, TEX_MAX); dog.name = 'real_dog'
if SPEC.get('coat'): RC.paint(dog, BREED, SPEC.get('cx', 0), TEX_MAX)
tris = sum(len(p.vertices) - 2 for p in dog.data.polygons)
if tris > TRI_MAX: m = dog.modifiers.new('slim', 'DECIMATE'); m.ratio = TRI_MAX / tris; bpy.ops.object.modifier_apply(modifier=m.name)
if SPEC.get('suit'): RC.suit(dog, SPEC, *SPEC['suit'])
if SPEC.get('eyes'):   # 눈이 털 그림에 묻혀 안 보이는 모델: 까만 눈동자와 작은 빛을 얹는다
    E_ = SPEC['eyes']; ex, ez, er = E_[0], E_[-2], E_[-1]; add_ = []; c0 = SPEC.get('cx', 0)
    for sx in (-1, 1):
        if len(E_) == 4: ey = E_[1]
        else: ok, hit, *_ = dog.ray_cast(V((c0 + sx * ex, -3, ez)), V((0, 1, 0))); ey = hit.y + er * .45   # 얼굴 겉면을 찾아 반쯤 묻는다
        for nm, col, q, rr in (('eye', (.02, .012, .01, 1), V((c0 + sx * ex, ey, ez)), er), ('shine', (1, 1, 1, 1), V((c0 + sx * ex + .008, ey - er * .82, ez + er * .45)), er * .26)):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=rr, location=q); o = bpy.context.object; mt = bpy.data.materials.new(nm); mt.use_nodes = True; mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = col; o.data.materials.append(mt); add_.append(o)
        if SPEC.get('glasses'):   # 비숑 선생님의 동그란 안경
            bpy.ops.mesh.primitive_torus_add(major_radius=er * 2.1, minor_radius=er * .24, major_segments=24, minor_segments=6, location=(c0 + sx * ex, ey - er * 1.1, ez), rotation=(R(90), 0, 0)); g_ = [bpy.context.object]
            if sx == 1: bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=er * .24, depth=2 * ex - er * 4, location=(c0, ey - er * 1.1, ez + er * .4), rotation=(0, R(90), 0)); g_.append(bpy.context.object)
            mt = bpy.data.materials.get('glasses') or bpy.data.materials.new('glasses'); mt.use_nodes = True; mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.05, .2, .62, 1)
            for o in g_: o.data.materials.append(mt); add_.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in add_: o.select_set(True)
    dog.select_set(True); bpy.context.view_layer.objects.active = dog; bpy.ops.object.transform_apply(location=True, rotation=False, scale=False); bpy.ops.object.join()
for p in dog.data.polygons: p.use_smooth = True
for i, s in enumerate(dog.material_slots):   # 게임은 털 그림(기본 색) 한 장만 쓴다 → 다른 그림은 빼서 파일을 가볍게
    mt = s.material; nt = mt.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); inp = bs.inputs['Base Color']
    img = next((n.image for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and any(l.to_node == bs and l.to_socket == inp for l in n.outputs['Color'].links)), None)
    if not img:   # 색이 중간 노드를 거쳐 들어오면 따라 올라간다
        st = [l.from_node for l in inp.links]
        while st and not img:
            n = st.pop()
            if n.type == 'TEX_IMAGE': img = n.image
            else: st += [l.from_node for q in n.inputs for l in q.links]
    col = tuple(inp.default_value)
    nt.nodes.clear(); o_ = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Roughness'].default_value = .85; nt.links.new(b.outputs[0], o_.inputs[0])
    if img:
        if max(img.size) > TEX_MAX: q = TEX_MAX / max(img.size); img.scale(int(img.size[0] * q), int(img.size[1] * q))
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = col
    mt.name = ('cloth_%d' if mt.name.startswith('suit') else 'ai_%d') % i; print('MAT', mt.name, img and tuple(img.size))

# ---------- 2. 관절 자리 ----------
Fj, Bj = SPEC['F'], SPEC['B']; ymid = (Fj[3][0] + Bj[3][0]) / 2
low = [v.co for v in dog.data.vertices if v.co.z < .1]
def foot(front, sx):
    ps = [c for c in low if (c.y < ymid) == front and (c.x > 0) == (sx > 0)]; return sum(c.x for c in ps) / len(ps), sum(c.y for c in ps) / len(ps)
J = {}
for kk, js, front in (('F', Fj, True), ('B', Bj, False)):
    fx = {s: foot(front, s) for s in (-1, 1)}; my = (fx[-1][1] + fx[1][1]) / 2
    for sx, side in ((-1, 'L'), (1, 'R')):
        x, dy = fx[sx][0], fx[sx][1] - my
        J[kk + side] = [V((x * (.75 if i == 0 else 1), y + dy * (0, .5, 1, 1)[i], z)) for i, (y, z) in enumerate(js)]
P = lambda t: V((0, t[0], t[1]))
B0, B1, B2 = map(P, SPEC['body']); NK, HD = P(SPEC['neck']), P(SPEC['head']); T = [P(t) for t in SPEC['tail']]
fy = sum(J[q][3].y for q in J) / 4; sh = lambda v: V((v.x, v.y - fy, v.z)) * K + V((0, Y_CENTER, 0))   # 발 가운데가 제자리, 게임 크기로
for v in dog.data.vertices: v.co = sh(v.co)
J = {q: [sh(p) for p in ps] for q, ps in J.items()}; B0, B1, B2, NK, HD = map(sh, (B0, B1, B2, NK, HD)); T = [sh(t) for t in T]
E0, E1 = [V(e) for e in SPEC['ear']]; sitD, lieD = (d * K for d in SPEC['drop'])

arm = bpy.data.armatures.new('MB_rig'); rig = bpy.data.objects.new('MB_rig', arm); scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT'); eb = arm.edit_bones
def bone(n, a, b, p=None, deform=True):
    e = eb.new(n); e.head, e.tail = a, b; e.use_deform = deform; e.align_roll(V((1, 0, 0)).cross((b - a).normalized()))
    if p: e.parent = eb[p]
bone('root', B0, B0 + V((0, 0, .15)), None, False)
bone('spine', B0, B1, 'root'); bone('chest', B1, B2, 'spine'); bone('neck', NK, HD, 'chest'); bone('head', HD, HD + V((0, -.12, .06)) * K, 'neck')
for s, side in ((-1, 'L'), (1, 'R')): bone('ear' + side, sh(V((s * E0.x, E0.y, E0.z))), sh(V((s * E1.x, E1.y, E1.z))), 'head')
bone('tail', T[0], T[1], 'spine'); bone('tail2', T[1], T[2], 'tail')
for q, ps in J.items():
    par = 'chest' if q[0] == 'F' else 'spine'
    for i, n in enumerate(('up', 'low', 'foot')): bone(n + q, ps[i], ps[i + 1], par if i == 0 else ('up', 'low')[i - 1] + q)
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- 3. 살 붙이기: 물샐틈없는 복사본에 자동으로 칠한 뒤 원래 모양으로 옮긴다 ----------
px = dog.copy(); px.data = dog.data.copy(); scene.collection.objects.link(px)
bpy.ops.object.select_all(action='DESELECT'); px.select_set(True); bpy.context.view_layer.objects.active = px
rm = px.modifiers.new('r', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = .016 * K; bpy.ops.object.modifier_apply(modifier='r')
import bmesh
bm = bmesh.new(); bm.from_mesh(px.data); seen, best = set(), []   # 가장 큰 덩어리만(수염·속눈썹 조각은 뺀다)
for v in bm.verts:
    if v in seen: continue
    st, isl = [v], []; seen.add(v)
    while st:
        u = st.pop(); isl.append(u)
        for e in u.link_edges:
            w = e.other_vert(u)
            if w not in seen: seen.add(w); st.append(w)
    if len(isl) > len(best): best = isl
keep = set(best); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in keep], context='VERTS'); bm.to_mesh(px.data); bm.free()
rig.select_set(True); bpy.context.view_layer.objects.active = rig; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
none = sum(1 for v in px.data.vertices if not v.groups); print('WEIGHT', len(px.data.vertices), 'empty', none)
if none > len(px.data.vertices) * .02: raise SystemExit('무게 칠하기 실패')
dt = dog.modifiers.new('w', 'DATA_TRANSFER'); dt.object = px; dt.use_vert_data = True; dt.data_types_verts = {'VGROUP_WEIGHTS'}; dt.vert_mapping = 'POLYINTERP_NEAREST'
for g in px.vertex_groups: dog.vertex_groups.new(name=g.name)
bpy.ops.object.select_all(action='DESELECT'); dog.select_set(True); bpy.context.view_layer.objects.active = dog
bpy.ops.object.modifier_apply(modifier='w'); bpy.data.objects.remove(px)
bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
dog.modifiers.new('rig', 'ARMATURE').object = rig; dog.parent = rig

# ---------- 4. 동작 ----------
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='POSE'); pb = rig.pose.bones
RQ = {b.name: b.bone.matrix_local.to_quaternion() for b in pb}
for b in pb: b.rotation_mode = 'QUATERNION'
def turn(n, x=0, y=0, z=0):   # 몸 기준 축(x: 앞뒤로 숙이기, y: 갸웃, z: 좌우로 돌리기)으로 돌린다
    q = Q((0, 0, 1), R(z)) @ Q((0, 1, 0), R(y)) @ Q((1, 0, 0), R(x)); pb[n].rotation_quaternion = RQ[n].inverted() @ q @ RQ[n]
def rot(p, a, c=V((0, 0, 0))): d = p - c; s, co_ = math.sin(a), math.cos(a); return V((p.x, c.y + d.y * co_ - d.z * s, c.z + d.y * s + d.z * co_))
ang = lambda d: math.atan2(d.z, d.y)
def pose(dy=0, dz=0, pitch=0, sp=0, ch=0, feet=None, neck=0, head=0, yaw=0, tilt=0, tail=0, wag=0, ear=0):
    """몸을 먼저 놓고(dy·dz·각도), 발 자리(feet[다리] = 앞뒤, 위아래, 발 각도)에 맞춰 관절을 계산한다"""
    feet = feet or {}
    pb['root'].location = RQ['root'].inverted() @ V((0, dy, dz)); turn('root', pitch); turn('spine', sp); turn('chest', ch)
    turn('neck', neck, 0, yaw * .4); turn('head', head, tilt, yaw * .6); turn('tail', tail, 0, wag * .6); turn('tail2', 0, 0, wag * .6)
    turn('earL', 0, ear); turn('earR', 0, -ear)
    for q, ps in J.items():
        body = R(pitch + sp); h = rot(ps[0], body, B0)
        if q[0] == 'F': h = rot(rot(ps[0], R(ch), B1), body, B0); body += R(ch)
        h = h + V((0, dy, dz)); fdy, fdz, fp = feet.get(q, (0, 0, 0)); a3 = R(fp)
        toe = ps[3] + V((0, fdy, fdz)); tg = toe + rot(ps[2] - ps[3], a3)
        l1, l2 = (ps[1] - ps[0]).yz.length, (ps[2] - ps[1]).yz.length; d = tg - h; D = max(abs(l1 - l2) * 1.02, min((l1 + l2) * .999, d.yz.length))
        c1 = math.acos(max(-1, min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D)))); r1, r2 = ps[1] - ps[0], ps[2] - ps[0]
        sg = 1 if r2.y * r1.z - r2.z * r1.y > 0 else -1   # 무릎·팔꿈치가 굽는 쪽
        g1 = ang(d) + sg * c1; kn = V((0, h.y + l1 * math.cos(g1), h.z + l1 * math.sin(g1))); hk = V((0, h.y + D * math.cos(ang(d)), h.z + D * math.sin(ang(d)))); g2 = ang(hk - kn)
        a1 = g1 - ang(ps[1] - ps[0]); a2 = g2 - ang(ps[2] - ps[1]); w = lambda a: math.degrees((a + math.pi) % (2 * math.pi) - math.pi)
        turn('up' + q, w(a1 - body)); turn('low' + q, w(a2 - a1)); turn('foot' + q, w(a3 - a2))
def action(name, frames, fn, loop=True):
    rig.animation_data_create(); act = bpy.data.actions.new(name); act.use_fake_user = True; rig.animation_data.action = act
    fs = list(frames); step = fs[1] - fs[0]
    for f in fs + ([fs[-1] + step] if loop else []):
        fn(fs[0] if loop and f > fs[-1] else f)
        for b in pb: b.keyframe_insert('rotation_quaternion', frame=f)
        pb['root'].keyframe_insert('location', frame=f)
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, int(fs[0]), act); rig.animation_data.action = None
LF, LB = J['FL'][0].z, J['BL'][0].z; tau = 2 * math.pi; sn = lambda x: math.sin(tau * x)
def idle(f):
    t = f / 72; pose(dz=-.006 * K + .006 * K * sn(t * 2), ch=.8 * sn(t * 2), neck=1.5 * sn(t * 2 + .1), yaw=9 * sn(t), tilt=5 * sn(t + .2), wag=24 * sn(t * 4), ear=3 * sn(t * 2))
action('idle', range(0, 72, 4), idle)
def step(ph, S, lift, duty, fold):   # 한 발의 걸음: 바닥에서 뒤로 밀고, 들어서 앞으로
    ph %= 1
    if ph < duty: return (-S / 2 + S * ph / duty, 0, 0)
    u = (ph - duty) / (1 - duty); return (S / 2 - S * (u * u * (3 - 2 * u)), lift * math.sin(math.pi * u), fold * math.sin(math.pi * u) * (1 - .5 * u))
def walk(f):
    t = f / 24; S, up = .62 * LF, .16 * LF
    ft = {q: step(t + o, S, up, .62, 45 if q[0] == 'F' else 25) for q, o in (('BL', 0), ('FL', .25), ('BR', .5), ('FR', .75))}
    pose(dz=-.02 * K + .008 * K * sn(2 * t), feet=ft, ch=1.2 * sn(2 * t), neck=2.5 * sn(2 * t + .2), wag=20 * sn(2 * t), ear=4 * sn(2 * t))
action('walk', range(0, 24, 2), walk)
def run(f):
    t = f / 14; S, up = 1.0 * LF, .34 * LF; b = sn(t)
    ft = {q: step(t + o, S, up, .42, 60 if q[0] == 'F' else 35) for q, o in (('BL', 0), ('BR', .1), ('FL', .5), ('FR', .6))}
    pose(dz=-.03 * K + .035 * K * sn(2 * t + .1), pitch=4 * b, sp=-3 * b, ch=5 * b, feet=ft, neck=-5 * b, tail=-15, wag=10 * sn(2 * t), ear=12 * sn(2 * t))
action('run', range(0, 14, 1), run)
def jump(f):
    u = f / 20; cr = math.sin(math.pi * min(1, u / .25)) if u < .25 else 0; ar = math.sin(math.pi * min(1, max(0, (u - .2) / .65))); z = .45 * ar
    ft = {q: ((.12 if q[0] == 'F' else .22) * LF * ar * (1 if q[0] == 'F' else 1), z + .22 * LF * ar * (q[0] == 'F'), (50 if q[0] == 'F' else 30) * ar) for q in J}
    pose(dz=-.2 * LF * cr + z, pitch=-9 * ar + 5 * cr, feet=ft, neck=5 * ar, tail=-18 * ar, ear=-14 * ar)
action('jump', range(0, 21, 1), jump, loop=False)
def happy(f):   # 앞발을 번갈아 구르며 꼬리를 크게
    t = f / 20; a, b = max(0, sn(t)), max(0, -sn(t)); up = .3 * LF
    pose(dz=-.03 * LF + .06 * LF * abs(sn(t)), feet={'FL': (-.05 * LF * a, up * a, 40 * a), 'FR': (-.05 * LF * b, up * b, 40 * b)}, pitch=-2, neck=-8, tilt=10 * sn(t), yaw=6 * sn(t), wag=42 * sn(3 * t), ear=8 * sn(2 * t))
action('happy', range(0, 20, 1), happy)
def folded(q, fwd, z=.035):   # 뒷발바닥을 바닥에 눕힌다
    ps = J[q]; flat = math.degrees(ang(V((0, -1, -.12))) - ang(ps[3] - ps[2])); return (fwd, z * K - ps[3].z, (flat + 180) % 360 - 180)
S0 = J['FL'][0]; arm_ = (S0 - B0).yz.length; e0 = math.asin((S0.z - B0.z) / arm_)
def sit(f, wave=False):
    t = f / 32; want = min(.98, (S0.z - (B0.z - sitD)) / arm_); p = math.degrees(math.asin(want) - e0)   # 어깨 높이는 그대로, 엉덩이만 내린다
    sx = B0.y - arm_ * math.cos(math.asin(want)); dy = S0.y - sx + .05 * LF
    ft = {q: folded(q, dy - .3 * LB) for q in ('BL', 'BR')}; w = 0
    if wave: w = sn(2 * t); ft['FR'] = (-.42 * LF, .62 * LF + .12 * LF * w, -35 + 18 * w)
    pose(dy=dy, dz=-sitD, pitch=-p, feet=ft, neck=p * .55, head=p * .35 + 2 * sn(t), yaw=0 if wave else 6 * sn(t), tilt=9 if wave else 5 * sn(t), wag=26 * sn(3 * t if wave else 2 * t), ear=3 * sn(t))
action('sit', range(0, 32, 2), sit); action('wave', range(0, 32, 1), lambda f: sit(f, True))
def sleep(f):
    t = f / 64; ft = {q: folded(q, -.1 * LB) for q in ('BL', 'BR')}
    for q in ('FL', 'FR'): ft[q] = folded(q, -.55 * LF, .03)
    pose(dz=-lieD + .008 * K * sn(t), feet=ft, neck=30, head=8 + 1.5 * sn(t), yaw=14, tilt=8, tail=12, wag=22, ear=-6)
action('sleep', range(0, 64, 8), sleep)
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- 내보내기·미리보기 ----------
os.makedirs(OUT, exist_ok=True); glb = os.path.join(OUT, BREED + '.glb'); bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_yup=True, export_image_format='JPEG', export_jpeg_quality=76, export_normals=True, export_tangents=False)
print('GLB', BREED, os.path.getsize(glb), 'tris', sum(len(p.vertices) - 2 for p in dog.data.polygons), 'verts', len(dog.data.vertices))
PREV = os.path.join(ROOT, 'tools', 'ai3d', 'preview'); os.makedirs(PREV, exist_ok=True)
scene.render.engine = 'BLENDER_EEVEE_NEXT'; scene.render.resolution_x, scene.render.resolution_y = 480, 400; scene.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.7, .8, .85, 1)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 2.2; sun.rotation_euler = (R(45), R(20), R(35)); scene.collection.objects.link(sun)
bpy.ops.mesh.primitive_plane_add(size=9)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam; cam.data.lens = 50
for n, act, f, loc in (('idle', 'idle', 0, (1.9, -4, 1.3)), ('walk1', 'walk', 4, (4.6, -.6, 1)), ('walk2', 'walk', 14, (4.6, -.6, 1)), ('run', 'run', 5, (4.6, -.6, 1)), ('jump', 'jump', 10, (4.6, -.6, 1)), ('sit', 'sit', 0, (3.6, -2.8, 1.2)), ('wave', 'wave', 4, (2.2, -3.9, 1.2)), ('sleep', 'sleep', 0, (3.6, -2.8, 1.4))):
    for tr in rig.animation_data.nla_tracks: tr.mute = tr.name != act
    scene.frame_set(f); cam.location = loc; cam.rotation_euler = (V((0, .1, .62)) - V(loc)).to_track_quat('-Z', 'Y').to_euler(); scene.render.filepath = os.path.join(PREV, 'real_%s-%s.png' % (BREED, n)); bpy.ops.render.render(write_still=True)
print('OK')
