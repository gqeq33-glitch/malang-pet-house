"""강아지 3D 모델 (Blender): 비숑·말티푸·포메라니안·골든 리트리버·웰시코기
실행: blender -b -P tools/blender_dogs/make_dogs.py -- <출력 폴더> [품종 ...]   (품종을 빼면 전부)
결과: <품종>.glb (게임용), <품종>-front.png / -side.png / -sit.png (미리보기)
품종 이름은 게임의 DOG3 키와 같다: bichon, poodle(말티푸·꼬미), pomeranian(노을이), golden(느긋이), corgi(멍실이)

만드는 법 (외부 에셋 없음, 프로젝트 소유)
- 몸: 메타볼(둥근 덩어리)을 겹쳐 한 덩어리로 녹인 뒤 메시로 바꾸고, 복셀 리메시로 고르게 다듬는다.
- 털: 구름 무늬로 표면을 살짝 부풀린다(품종마다 세기 다름). 두 가지 색 털은 정점 색으로 칠한다.
- 얼굴: 눈·코·입·볼은 머리 표면을 광선으로 찾아 그 자리에 붙인다.
- 뼈대: 몸통·머리·귀·꼬리·다리 4개. 무게는 뼈와의 거리로 계산한다.
- 동작: idle, walk, run, jump, happy, sit, wave, sleep (게임의 동작 이름과 같게)
앞은 -Y, 위는 +Z (glTF로 내보내면 앞이 +Z, 위가 +Y — 게임 펫과 같은 방향)
"""
import bpy, bmesh, sys, os, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = ARGS[0] if ARGS else os.path.dirname(os.path.abspath(__file__))
os.makedirs(OUT, exist_ok=True)
R = math.radians
V = Vector

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple((x / 12.92) if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)

# ---------- 품종 설계 ----------
# head: 머리 중심·반지름, muzzle: 주둥이 공들, ears: floppy(늘어진 털 귀)·prick(선 귀), body: 몸통 공들, leg: (다리 높이 중심, 길이 배율, 굵기)
# color: 바탕 털, light: 밝은 부분 색, light_at(p): 밝은 부분 비율(0~1), fluff: 털 부풀림 세기, extra: 품종 소품
def tuft_ring(head, n, rad, r, y=.06, spread=2.5):
    return [(head + V((math.sin(t) * rad, y, math.cos(t) * rad * .95)), r) for t in [-spread / 2 + a * spread / (n - 1) for a in range(n)]]

BREEDS = {
    'bichon': dict(
        color='#FFFBF2', light='#FFFFFF', light_at=lambda p: 0, fluff=.045, eye=(.18, .99), glasses=True,
        head=(V((0, -.16, .98)), .52), tufts=tuft_ring(V((0, -.16, .98)), 9, .44, .22) + [(V((x, .09, 1.24)), .2) for x in (-.2, .2)],
        muzzle=[(V((0, -.5, .84)), .16)], ears=('floppy', V((.46, -.06, .82)), .19, 1.5),
        body=[(V((0, -.04, .52)), .36, None), (V((0, .3, .48)), .4, (1.05, 1.25, .95)), (V((0, .58, .5)), .32, None)],
        legs=dict(xy=((.19, -.04), (.19, .58)), z=.24, len=1.35, r=.17), tail=[(V((0, .86, .8)), .18), (V((0, .78, .68)), .14)]),
    'poodle': dict(   # 말티푸(꼬미): 크림빛 살구색 곱슬, 곱슬 늘어진 귀, 민트색 작은 용 뿔
        color='#EBC093', light='#F7DDBE', light_at=lambda p: 1 if (p.y < -.4 and .7 < p.z < .98) else 0, fluff=.042, eye=(.18, .99), horns=True,
        head=(V((0, -.16, .98)), .5), tufts=[(V((x, -.1, 1.38)), r) for x, r in ((-.15, .17), (.15, .17), (0, .19))] + tuft_ring(V((0, -.16, .98)), 5, .42, .17, spread=1.6),
        muzzle=[(V((0, -.5, .85)), .16)], ears=('floppy', V((.46, -.06, .78)), .21, 1.7),
        body=[(V((0, -.03, .55)), .34, None), (V((0, .3, .52)), .38, (1, 1.25, .95)), (V((0, .58, .54)), .3, None)],
        legs=dict(xy=((.18, -.03), (.18, .57)), z=.27, len=1.55, r=.16), tail=[(V((0, .86, .86)), .17), (V((0, .78, .72)), .12)]),
    'pomeranian': dict(   # 노을이: 털 공 같은 몸, 목 둘레 갈기, 작은 세모 귀, 등 위 부채 꼬리
        color='#F39A52', light='#FFE3C4', light_at=lambda p: 1 if ((p.y < -.18 and .3 < p.z < .82) or (p.y < -.48 and p.z < 1.0)) else 0, fluff=.055, eye=(.16, .98),
        head=(V((0, -.12, .98)), .46), tufts=tuft_ring(V((0, -.08, .72)), 11, .4, .21, y=0, spread=5.6),
        muzzle=[(V((0, -.46, .87)), .12), (V((0, -.54, .85)), .08)], ears=('prick', V((.2, -.1, 1.36)), .1, .22),
        body=[(V((0, .02, .5)), .38, None), (V((0, .28, .48)), .42, (1.1, 1.05, 1.0)), (V((0, .5, .5)), .32, None)],
        legs=dict(xy=((.17, .0), (.17, .5)), z=.2, len=1.05, r=.14), tail=[(V((0, .52, .9)), .28), (V((0, .7, .98)), .2)]),
    'golden': dict(   # 느긋이: 큰 몸, 긴 주둥이, 넓적하게 늘어진 귀, 긴 깃털 꼬리, 매끈한 털
        color='#E1AE5E', light='#F4DAA8', light_at=lambda p: 1 if ((p.y < -.5 and p.z < 1.0) or (p.y < .05 and .38 < p.z < .7 and abs(p.x) < .2)) else 0, fluff=.025, eye=(.17, 1.07),
        head=(V((0, -.2, 1.06)), .46), tufts=[],
        muzzle=[(V((0, -.52, .93)), .17), (V((0, -.62, .92)), .13)], ears=('floppy', V((.43, -.12, .92)), .18, 1.9),
        body=[(V((0, -.02, .62)), .36, None), (V((0, .35, .6)), .44, (1, 1.35, .95)), (V((0, .68, .62)), .33, None)],
        legs=dict(xy=((.19, .0), (.19, .66)), z=.3, len=1.9, r=.16), tail=[(V((0, .88, .7)), .16), (V((0, .97, .78)), .15), (V((0, 1.05, .87)), .14), (V((0, 1.12, .96)), .12), (V((0, 1.17, 1.04)), .1)]),
    'corgi': dict(   # 멍실이: 긴 몸, 아주 짧은 다리, 큰 세모 귀, 흰 주둥이·가슴·다리, 이마 흰 줄, 짧은 꼬리
        color='#EE9F4F', light='#FFF6EA',
        light_at=lambda p: 1 if ((p.y < -.5 and p.z < .92) or (p.y < .1 and .25 < p.z < .55 and abs(p.x) < .24) or p.z < .14 or (abs(p.x) < .055 and p.y < -.3 and p.z > .9)) else 0,
        fluff=.02, eye=(.16, .9),
        head=(V((0, -.22, .88)), .45), tufts=[],
        muzzle=[(V((0, -.55, .78)), .15)], ears=('prick', V((.24, -.16, 1.27)), .14, .34),
        body=[(V((0, .0, .42)), .34, None), (V((0, .38, .4)), .38, (1.05, 1.6, .85)), (V((0, .78, .42)), .3, None)],
        legs=dict(xy=((.19, .0), (.19, .78)), z=.13, len=.75, r=.15), tail=[(V((0, 1.02, .52)), .12)]),
}

def build(BREED):
    B = BREEDS[BREED]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene; scene.render.fps = 24
    def mat(name, hexc, rough=.85, spec=.3, coat=0.0, vcol=False):
        m = bpy.data.materials.new(name); m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = srgb(hexc)
        b.inputs['Roughness'].default_value = rough
        if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = spec
        if coat and 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value = coat
        if vcol:   # 털 두 가지 색: 정점 색을 바탕색으로 (glTF로 COLOR_0이 나간다)
            ca = m.node_tree.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'
            m.node_tree.links.new(ca.outputs['Color'], b.inputs['Base Color'])
        m.diffuse_color = srgb(hexc)
        return m
    FUR = mat('fur', B['color'], .95, .15, vcol=True)
    EYE = mat('eye', '#20161C', .08, .8, 1.0); SHINE = mat('shine', '#FFFFFF', .2, .5); RIM = mat('eyerim', '#6B4E57', .7)
    NOSE = mat('nose', '#1E161A', .18, .7, .6); PINK = mat('blush', '#FFB3C4', .8); TONGUE = mat('tongue', '#FF7F99', .45)
    GLASS = mat('glasses', '#4A7FD6', .3, .6); EARIN = mat('earin', '#FFC2CF', .8); HORN = mat('horn', '#80DDBB', .5); EARFUR = mat('earfur', B['color'], .95, .15)

    # ---------- 몸: 메타볼 ----------
    mb = bpy.data.metaballs.new('furMB'); mb.resolution = .03; mb.render_resolution = .03; mb.threshold = .6
    mbo = bpy.data.objects.new('furMB', mb); scene.collection.objects.link(mbo)
    def ball(co, r, size=None, stiff=2.0):
        e = mb.elements.new(); e.type = 'ELLIPSOID' if size else 'BALL'; e.co = co; e.radius = r; e.stiffness = stiff
        if size: e.size_x, e.size_y, e.size_z = size
    HEAD, HR = B['head']
    ball(HEAD, HR)
    for co, r in B['tufts']: ball(co, r, stiff=1.6)
    for co, r in B['muzzle']: ball(co, r, stiff=2.6)
    et, ep, er, eh = B['ears']
    if et == 'floppy':
        for s in (-1, 1): ball(V((s * ep.x, ep.y, ep.z)), er, size=(1, .8 if BREED == 'golden' else 1, eh), stiff=1.8)
    for co, r, size in B['body']: ball(co, r, size)
    L = B['legs']; (fx, fy), (bx, by) = L['xy']
    LEGS = {'FL': (-fx, fy), 'FR': (fx, fy), 'BL': (-bx, by), 'BR': (bx, by)}
    for k, (x, y) in LEGS.items():
        ball(V((x, y, L['z'])), L['r'], size=(1, 1, L['len']), stiff=2.2)
        ball(V((x, y - .04, .08)), L['r'] - .01, size=(1.05, 1.2, .7), stiff=2.4)
    for co, r in B['tail']: ball(co, r, stiff=1.8)
    if BREED == 'pomeranian': ball(V((0, .6, .95)), .3, size=(1.15, .8, .55), stiff=1.6)   # 등 위 부채 꼬리

    bpy.context.view_layer.objects.active = mbo; mbo.select_set(True)
    bpy.ops.object.convert(target='MESH')
    fur = bpy.context.object; fur.name = 'MB_fur'
    rm = fur.modifiers.new('remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = .022
    sm = fur.modifiers.new('smooth', 'SMOOTH'); sm.factor = .8; sm.iterations = 6
    bpy.ops.object.modifier_apply(modifier='remesh'); bpy.ops.object.modifier_apply(modifier='smooth')
    tex = bpy.data.textures.new('curl', 'CLOUDS'); tex.noise_scale = .07; tex.noise_depth = 2
    vg = fur.vertex_groups.new(name='fluff')
    mz = B['muzzle'][0][0]
    for v in fur.data.vertices:
        face = max(0.0, min(1.0, (-v.co.y + mz.y + .14) / .15)) if mz.z - .25 < v.co.z < HEAD.z + .2 and abs(v.co.x) < .34 else 0.0
        vg.add([v.index], 1.0 - .85 * face, 'REPLACE')
    dp = fur.modifiers.new('fluff', 'DISPLACE'); dp.texture = tex; dp.strength = B['fluff']; dp.mid_level = .5; dp.vertex_group = 'fluff'; dp.texture_coords = 'OBJECT'
    bpy.ops.object.modifier_apply(modifier='fluff')
    dc = fur.modifiers.new('dec', 'DECIMATE'); dc.ratio = .35
    bpy.ops.object.modifier_apply(modifier='dec')
    for p in fur.data.polygons: p.use_smooth = True
    fur.data.materials.append(FUR)
    fur.vertex_groups.remove(fur.vertex_groups['fluff'])
    # 털 색: 바탕 + 밝은 부분 (정점 색)
    base, light = srgb(B['color']), srgb(B['light'])
    col = fur.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for v in fur.data.vertices:
        k = B['light_at'](v.co)
        col.data[v.index].color = tuple(base[i] * (1 - k) + light[i] * k for i in range(3)) + (1,)
    fur.data.color_attributes.active_color = col

    # ---------- 얼굴 ----------
    dg = bpy.context.evaluated_depsgraph_get(); bvh = BVHTree.FromObject(fur, dg)
    def surf(x, z):
        hit = bvh.ray_cast(V((x, -3, z)), V((0, 1, 0)))
        return hit[0].copy() if hit[0] else V((x, -.6, z))
    parts = []
    def sph(name, loc, scale, m, seg=24):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc)
        o = bpy.context.object; o.name = name; o.scale = scale; o.data.materials.append(m)
        for p in o.data.polygons: p.use_smooth = True
        parts.append((o, 'head')); return o
    EX, EZ = B['eye']
    for s, side in ((-1, 'L'), (1, 'R')):
        p = surf(s * EX, EZ)
        sph('MB_eyeRim' + side, p + V((0, .03, -.005)), (.1, .05, .11), RIM)
        sph('MB_eye' + side, p + V((0, .005, 0)), (.078, .05, .088), EYE, 32)
        sph('MB_eyeShine' + side, p + V((s * -.022, -.04, .03)), (.024, .012, .024), SHINE)
        sph('MB_eyeShine2' + side, p + V((s * .02, -.04, -.03)), (.011, .006, .011), SHINE)
        for bx in (.26, .23, .2, .17):   # 볼: 머리 표면에 닿는 자리까지 안쪽으로
            hit = bvh.ray_cast(V((s * bx, -3, mz.z + .03)), V((0, 1, 0)))[0]
            if hit and hit.y < mz.y + .35: break
        q = hit.copy() if hit else surf(s * .17, mz.z + .03)
        sph('MB_blush' + side, q + V((0, .025, 0)), (.07, .02, .042), PINK)
    n = surf(0, mz.z + .06)
    sph('MB_nose', n + V((0, .01, 0)), (.07, .05, .052), NOSE, 32)
    sph('MB_noseShine', n + V((-.02, -.035, .02)), (.018, .008, .012), SHINE)
    m = surf(0, mz.z - .05)
    bpy.ops.mesh.primitive_torus_add(location=m + V((0, -.005, .02)), rotation=(R(90), 0, 0), major_radius=.05, minor_radius=.009)
    mouth = bpy.context.object; mouth.name = 'MB_mouth'; mouth.data.materials.append(NOSE); parts.append((mouth, 'head'))
    bm = bmesh.new(); bm.from_mesh(mouth.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y > 0.004], context='VERTS')
    bm.to_mesh(mouth.data); bm.free()
    sph('MB_tongue', m + V((0, .005, -.035)), (.035, .02, .03), TONGUE)
    if B.get('glasses'):   # 포근이 선생님의 동그란 파란 안경
        for s, side in ((-1, 'L'), (1, 'R')):
            p = surf(s * EX, EZ)
            bpy.ops.mesh.primitive_torus_add(location=p + V((0, -.07, 0)), rotation=(R(90), 0, 0), major_radius=.105, minor_radius=.013)
            g = bpy.context.object; g.name = 'MB_glasses' + side; g.data.materials.append(GLASS); parts.append((g, 'head'))
        pl, pr = surf(-EX, EZ), surf(EX, EZ)
        bpy.ops.mesh.primitive_cylinder_add(radius=.011, depth=max(.04, (pr - pl).length - .21), location=(pl + pr) / 2 + V((0, -.08, .01)), rotation=(0, R(90), 0))
        br = bpy.context.object; br.name = 'MB_glassesBridge'; br.data.materials.append(GLASS); parts.append((br, 'head'))
    if B.get('horns'):   # 꼬미의 민트색 작은 용 뿔
        for s in (-1, 1):
            bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=.055, radius2=.008, depth=.16, location=(s * .17, -.22, HEAD.z + HR * .86), rotation=(R(-15), R(s * 22), 0))
            h = bpy.context.object; h.name = 'MB_horn' + ('L' if s < 0 else 'R'); h.data.materials.append(HORN); parts.append((h, 'head'))
    if et == 'prick':   # 선 귀: 털 색 원뿔 + 분홍 안쪽, 귀 뼈에 붙여 쫑긋 움직인다
        for s, side in ((-1, 'L'), (1, 'R')):
            top = bvh.ray_cast(V((s * ep.x, ep.y, 3)), V((0, 0, -1)))[0]   # 머리 윗면을 위에서 찾아 귀 뿌리를 붙인다
            base_ = V((s * ep.x, ep.y, (top.z if top else ep.z) - .05))
            bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=er, radius2=.012, depth=eh, location=base_ + V((s * .03, 0, eh * .42)), rotation=(R(-8), R(s * 16), 0))
            o = bpy.context.object; o.name = 'MB_ear' + side; o.scale.y = .55; o.data.materials.append(EARFUR)
            for p in o.data.polygons: p.use_smooth = True
            parts.append((o, 'ear' + side))
            bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=er * .6, radius2=.006, depth=eh * .78, location=base_ + V((s * .03, -.045, eh * .4)), rotation=(R(-8), R(s * 16), 0))
            o2 = bpy.context.object; o2.name = 'MB_earIn' + side; o2.scale.y = .2; o2.data.materials.append(EARIN); parts.append((o2, 'ear' + side))

    # ---------- 뼈대 ----------
    arm = bpy.data.armatures.new('MB_rig'); rig = bpy.data.objects.new('MB_rig', arm); scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.edit_bones
    def bone(name, h, t, parent=None):
        b = eb.new(name); b.head = h; b.tail = t
        if parent: b.parent = eb[parent]
    body_z = B['body'][1][0].z; tail_p = B['tail'][0][0]; legtop = L['z'] + L['r'] * L['len'] * .9
    bone('root', (0, .3, 0), (0, .3, .2))
    bone('spine', (0, by, body_z), (0, fy + .02, body_z + .05), 'root')
    bone('head', (0, HEAD.y + .11, HEAD.z - .3), (0, HEAD.y - .02, HEAD.z + .32), 'spine')
    for s, side in ((-1, 'L'), (1, 'R')):
        if et == 'floppy': bone('ear' + side, (s * ep.x * .92, ep.y, ep.z + er * .8), (s * ep.x * 1.05, ep.y, ep.z - er * eh * .9), 'head')
        else:
            top = bvh.ray_cast(V((s * ep.x, ep.y, 3)), V((0, 0, -1)))[0]; z0 = (top.z if top else ep.z) - .05
            bone('ear' + side, (s * ep.x, ep.y, z0), (s * ep.x * 1.1, ep.y, z0 + eh), 'head')
    bone('tail', (0, tail_p.y - .16, tail_p.z - .12), (0, tail_p.y + .06, tail_p.z + .14), 'spine')
    for k, (x, y) in LEGS.items(): bone('leg' + k, (x, y, legtop), (x, y - .03, .04), 'spine')
    bpy.ops.object.mode_set(mode='OBJECT')
    def seg_dist(p, a, b):
        ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (a + ab * t - p).length
    bsegs = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.bones if b.name != 'root'}
    for n_ in bsegs: fur.vertex_groups.new(name=n_)
    for v in fur.data.vertices:
        p = v.co; ds = []
        for name, (a, b) in bsegs.items():
            d = seg_dist(p, a, b)
            if name.startswith('leg') and p.z > legtop + .05: d += 1.0
            if name == 'head' and p.y > HEAD.y + .38: d += 1.0
            if name.startswith('ear') and (et == 'prick' or p.z < HEAD.z - .45 or abs(p.x) < ep.x * .55): d += 1.0
            if name == 'tail' and p.y < tail_p.y - .2: d += 1.0
            ds.append((d, name))
        ds.sort(); top = ds[:2]
        w = [1 / max(d, .02) ** 4 for d, _ in top]; tot = sum(w)
        for (d, name), wi in zip(top, w): fur.vertex_groups[name].add([v.index], wi / tot, 'REPLACE')
    fur.modifiers.new('rig', 'ARMATURE').object = rig
    fur.parent = rig
    for o, bname in parts:
        mw = o.matrix_world.copy(); o.parent = rig; o.parent_type = 'BONE'; o.parent_bone = bname
        bpy.context.view_layer.update(); o.matrix_world = mw

    # ---------- 동작 (다리 길이에 맞춰 앉기·눕기 높이 조절) ----------
    bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='POSE')
    pb = rig.pose.bones
    for b in pb: b.rotation_mode = 'XYZ'
    sitz, sleepz = -min(.15, legtop * .38), -min(.22, legtop * .55)
    def clear():
        for b in pb: b.location = (0, 0, 0); b.rotation_euler = (0, 0, 0); b.scale = (1, 1, 1)
    def key(f):
        for b in pb: b.keyframe_insert('location', frame=f); b.keyframe_insert('rotation_euler', frame=f); b.keyframe_insert('scale', frame=f)
    def action(name, frames, pose_at, loop=True):
        rig.animation_data_create()
        act = bpy.data.actions.new(name); act.use_fake_user = True; rig.animation_data.action = act
        for f in frames: clear(); pose_at(f); key(f)
        if loop: clear(); pose_at(frames[0]); key(frames[-1] + (frames[1] - frames[0]))
        tr = rig.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, int(frames[0]), act)
        rig.animation_data.action = None
    ear = 1 if et == 'floppy' else .5
    def legs(swF, swB, phase):
        s = math.sin(phase)
        pb['legFL'].rotation_euler.x = R(swF) * s; pb['legBR'].rotation_euler.x = R(swB) * s
        pb['legFR'].rotation_euler.x = -R(swF) * s; pb['legBL'].rotation_euler.x = -R(swB) * s
    def ears(a):
        pb['earL'].rotation_euler.y = R(a) * ear; pb['earR'].rotation_euler.y = -R(a) * ear
    def idle(f):
        t = f / 48 * 2 * math.pi
        pb['spine'].scale = (1 + .015 * math.sin(t), 1, 1 + .02 * math.sin(t))
        pb['head'].rotation_euler.y = R(4) * math.sin(t / 2); pb['head'].rotation_euler.x = R(2) * math.sin(t)
        pb['tail'].rotation_euler.z = R(18) * math.sin(t * 2); ears(3 * math.sin(t))
    action('idle', range(0, 48, 4), idle)
    def walk(f):
        t = f / 20 * 2 * math.pi
        legs(24, 22, t); pb['root'].location.z = .03 * abs(math.sin(t))
        pb['spine'].rotation_euler.x = R(2) * math.sin(2 * t); pb['head'].rotation_euler.x = R(3) * math.sin(2 * t + 1)
        pb['tail'].rotation_euler.z = R(30) * math.sin(2 * t); ears(8 * math.sin(2 * t))
    action('walk', range(0, 20, 2), walk)
    def run(f):
        t = f / 12 * 2 * math.pi; s = math.sin(t)
        pb['legFL'].rotation_euler.x = pb['legFR'].rotation_euler.x = R(38) * s
        pb['legBL'].rotation_euler.x = pb['legBR'].rotation_euler.x = -R(34) * s
        pb['root'].location.z = .08 * max(0, math.sin(t + .6))
        pb['spine'].rotation_euler.x = R(7) * s; pb['head'].rotation_euler.x = -R(5) * s
        pb['tail'].rotation_euler.z = R(25) * math.sin(2 * t); ears(14 * s)
    action('run', range(0, 12, 2), run)
    def jump(f):
        k = f / 20
        crouch = math.sin(min(1, k / .25) * math.pi) if k < .25 else 0
        air = math.sin(min(1, max(0, (k - .2) / .65)) * math.pi)
        pb['root'].location.z = -.06 * crouch + .45 * air
        pb['legFL'].rotation_euler.x = pb['legFR'].rotation_euler.x = -R(40) * air
        pb['legBL'].rotation_euler.x = pb['legBR'].rotation_euler.x = R(40) * air
        pb['spine'].rotation_euler.x = -R(10) * air; pb['tail'].rotation_euler.x = R(20) * air; ears(-20 * air)
    action('jump', range(0, 21, 2), jump, loop=False)
    def happy(f):
        t = f / 16 * 2 * math.pi
        pb['root'].location.z = .1 * abs(math.sin(t)); pb['tail'].rotation_euler.z = R(40) * math.sin(3 * t)
        pb['head'].rotation_euler.y = R(10) * math.sin(t); pb['spine'].rotation_euler.y = R(4) * math.sin(t)
        ears(14 * math.sin(2 * t)); legs(10, 10, t)
    action('happy', range(0, 16, 2), happy)
    def sit_pose(f, wave=False):
        t = f / 24 * 2 * math.pi
        pb['spine'].rotation_euler.x = -R(28); pb['root'].location.z = sitz
        pb['legBL'].rotation_euler.x = pb['legBR'].rotation_euler.x = R(70)
        pb['legFL'].rotation_euler.x = pb['legFR'].rotation_euler.x = R(24)
        pb['head'].rotation_euler.x = R(22) + R(3) * math.sin(t); pb['tail'].rotation_euler.z = R(25) * math.sin(2 * t)
        if wave: pb['legFR'].rotation_euler.x = -R(70) + R(18) * math.sin(3 * t); pb['head'].rotation_euler.y = R(10)
    action('sit', range(0, 24, 4), sit_pose)
    action('wave', range(0, 24, 2), lambda f: sit_pose(f, True))
    def sleep(f):
        t = f / 48 * 2 * math.pi
        pb['root'].location.z = sleepz
        for k in LEGS: pb['leg' + k].rotation_euler.x = R(80) if k[0] == 'B' else -R(70)
        pb['head'].rotation_euler.x = -R(18); pb['head'].rotation_euler.y = R(12)
        pb['spine'].scale = (1 + .02 * math.sin(t), 1, 1 + .03 * math.sin(t)); ears(10)
    action('sleep', range(0, 48, 6), sleep)
    bpy.ops.object.mode_set(mode='OBJECT')

    # ---------- 내보내기 ----------
    glb = os.path.join(OUT, BREED + '.glb')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_animations=True,
                              export_animation_mode='NLA_TRACKS', export_apply=False, export_yup=True)
    print('GLB', BREED, os.path.getsize(glb), 'bytes', 'tris', sum(len(p.vertices) - 2 for p in fur.data.polygons))

    # ---------- 미리보기 ----------
    eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in eng else 'BLENDER_EEVEE'
    scene.render.resolution_x = scene.render.resolution_y = 560
    world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = srgb('#DDF4EA'); world.node_tree.nodes['Background'].inputs['Strength'].default_value = .9
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.2; sun.data.angle = R(12); sun.rotation_euler = (R(50), R(-12), R(-35)); scene.collection.objects.link(sun)
    fill = bpy.data.objects.new('fill', bpy.data.lights.new('fill', 'AREA')); fill.data.energy = 120; fill.data.size = 3; fill.location = (2.5, -3, 2.2); fill.rotation_euler = (R(60), 0, R(40)); scene.collection.objects.link(fill)
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0)); bpy.context.object.data.materials.append(mat('floor', '#F2E6D2', .9))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam; cam.data.lens = 50
    def look(loc, target=(0, .25, .62)):
        cam.location = loc; d = V(target) - V(loc); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    def shot(path, act, frame):
        rig.animation_data.action = bpy.data.actions.get(act)
        for tr in rig.animation_data.nla_tracks: tr.mute = True
        scene.frame_set(frame); scene.render.filepath = path; bpy.ops.render.render(write_still=True)
    look((-1.3, -3.4, 1.35), (0, .1, .6)); shot(os.path.join(OUT, BREED + '-front.png'), 'idle', 0)
    look((-4.2, -.6, 1.2)); shot(os.path.join(OUT, BREED + '-side.png'), 'walk', 4)
    look((-1.3, -3.4, 1.35), (0, .1, .6)); shot(os.path.join(OUT, BREED + '-sit.png'), 'wave', 6)

for br_ in (ARGS[1:] or list(BREEDS)):
    build(br_)
print('OK')
