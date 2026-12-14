"""비숑 프리제(포근이) 3D 모델 시제품 — Blender로 만든 매끈한 한 덩어리 몸 + 뼈대 + 동작.
실행: blender -b -P tools/blender_dogs/make_bichon.py -- <출력 폴더>
결과: bichon.glb (게임용), bichon-front.png / bichon-side.png / bichon-poses.png (미리보기)

만드는 법 (외부 에셋 없음, 프로젝트 소유)
- 몸: 메타볼(둥근 덩어리)을 겹쳐 한 덩어리로 녹인 뒤 메시로 바꾸고, 복셀 리메시로 고르게 다듬는다.
- 털: 구름 무늬로 표면을 살짝 부풀려 비숑의 곱슬 솜털 느낌.
- 얼굴: 눈·코·입·볼은 머리 표면을 광선으로 찾아 그 자리에 붙인다(머리 모양이 바뀌어도 맞는다).
- 뼈대: 몸통·머리·귀·꼬리·다리 4개. 무게는 뼈와의 거리로 계산한다.
- 동작: idle, walk, run, jump, happy, sit, sleep, wave (게임의 동작 이름과 같게)
앞은 -Y, 위는 +Z (glTF로 내보내면 앞이 +Z, 위가 +Y — 게임 펫과 같은 방향)
"""
import bpy, bmesh, sys, os, math
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.dirname(os.path.abspath(__file__))
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple((x / 12.92) if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)

def mat(name, hexc, rough=.85, spec=.3, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(hexc)
    b.inputs['Roughness'].default_value = rough
    if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = spec
    if coat and 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value = coat
    m.diffuse_color = srgb(hexc)
    return m

FUR = mat('fur', '#FFFBF2', .95, .15)
EYE = mat('eye', '#20161C', .08, .8, 1.0)
SHINE = mat('shine', '#FFFFFF', .2, .5)
RIM = mat('eyerim', '#6B4E57', .7)
NOSE = mat('nose', '#1E161A', .18, .7, .6)
PINK = mat('blush', '#FFB3C4', .8)
TONGUE = mat('tongue', '#FF7F99', .45)
GLASS = mat('glasses', '#4A7FD6', .3, .6)
PAD = mat('pad', '#F3B9B0', .7)

# ---------- 몸: 메타볼 ----------
mb = bpy.data.metaballs.new('furMB'); mb.resolution = .03; mb.render_resolution = .03; mb.threshold = .6
mbo = bpy.data.objects.new('furMB', mb); scene.collection.objects.link(mbo)
def ball(co, r, size=None, kind='BALL', stiff=2.0):
    e = mb.elements.new(); e.type = kind; e.co = co; e.radius = r; e.stiffness = stiff
    if size: e.size_x, e.size_y, e.size_z = size
    return e
HEAD = Vector((0, -.16, .98))
ball(HEAD, .52)                                            # 머리(크게)
for a in range(9):                                         # 비숑 솜사탕 머리털: 머리 위·옆을 둥글게 감싸는 털 뭉치
    t = -1.25 + a * 2.5 / 8
    ball(HEAD + Vector((math.sin(t) * .44, .08, math.cos(t) * .42)), .22, stiff=1.6)
for x in (-.2, .2): ball(HEAD + Vector((x, .25, .26)), .2, stiff=1.6)
ball(Vector((0, -.5, .84)), .16, stiff=2.6)                # 짧고 둥근 주둥이
for s in (-1, 1): ball(Vector((s * .46, -.06, .82)), .19, size=(1, 1, 1.5), kind='ELLIPSOID', stiff=1.8)   # 머리털에 섞인 늘어진 귀
ball(Vector((0, -.04, .52)), .36, stiff=2.0)               # 가슴(통통하게)
ball(Vector((0, .3, .48)), .4, size=(1.05, 1.25, .95), kind='ELLIPSOID', stiff=2.0)   # 몸통
ball(Vector((0, .58, .5)), .32, stiff=2.0)                 # 엉덩이
LEGS = {'FL': (-.19, -.04), 'FR': (.19, -.04), 'BL': (-.19, .58), 'BR': (.19, .58)}
for k, (x, y) in LEGS.items():
    ball(Vector((x, y, .24)), .17, size=(1, 1, 1.35), kind='ELLIPSOID', stiff=2.2)   # 짧고 굵은 다리
    ball(Vector((x, y - .04, .08)), .16, size=(1.05, 1.2, .7), kind='ELLIPSOID', stiff=2.4)   # 둥근 발
ball(Vector((0, .86, .8)), .18, stiff=1.8); ball(Vector((0, .78, .68)), .14, stiff=1.8)   # 말린 솜 꼬리

bpy.context.view_layer.objects.active = mbo; mbo.select_set(True)
bpy.ops.object.convert(target='MESH')
fur = bpy.context.object; fur.name = 'MB_fur'
# 고르게 다듬기: 복셀 리메시 → 매끈하게
rm = fur.modifiers.new('remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = .022
sm = fur.modifiers.new('smooth', 'SMOOTH'); sm.factor = .8; sm.iterations = 6
bpy.ops.object.modifier_apply(modifier='remesh'); bpy.ops.object.modifier_apply(modifier='smooth')
# 곱슬 솜털: 구름 무늬로 표면을 조금 부풀린다 (얼굴 앞쪽은 덜)
tex = bpy.data.textures.new('curl', 'CLOUDS'); tex.noise_scale = .07; tex.noise_depth = 2
vg = fur.vertex_groups.new(name='fluff')
for v in fur.data.vertices:
    face = max(0.0, min(1.0, (-v.co.y - .38) / .15)) if .6 < v.co.z < 1.15 and abs(v.co.x) < .34 else 0.0   # 얼굴 앞쪽은 매끈하게
    vg.add([v.index], 1.0 - .85 * face, 'REPLACE')
dp = fur.modifiers.new('fluff', 'DISPLACE'); dp.texture = tex; dp.strength = .045; dp.mid_level = .5; dp.vertex_group = 'fluff'; dp.texture_coords = 'OBJECT'
bpy.ops.object.modifier_apply(modifier='fluff')
dc = fur.modifiers.new('dec', 'DECIMATE'); dc.ratio = .35
bpy.ops.object.modifier_apply(modifier='dec')
for p in fur.data.polygons: p.use_smooth = True
fur.data.materials.append(FUR)
fur.vertex_groups.remove(fur.vertex_groups['fluff'])

# ---------- 얼굴: 머리 표면을 광선으로 찾아 붙인다 ----------
dg = bpy.context.evaluated_depsgraph_get()
bvh = BVHTree.FromObject(fur, dg)
def surf(x, z, back=.0):
    hit = bvh.ray_cast(Vector((x, -3, z)), Vector((0, 1, 0)))
    return (hit[0] + Vector((0, back, 0))) if hit[0] else Vector((x, -.6, z))
parts = []
def sph(name, loc, scale, m, seg=24, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = scale; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    parts.append(o); return o
EX, EZ = .18, .99
for s, side in ((-1, 'L'), (1, 'R')):
    p = surf(s * EX, EZ)
    sph('MB_eyeRim' + side, p + Vector((0, .03, -.005)), (.1, .05, .11), RIM)
    sph('MB_eye' + side, p + Vector((0, .005, 0)), (.078, .05, .088), EYE, 32)
    sph('MB_eyeShine' + side, p + Vector((s * -.022, -.04, .03)), (.024, .012, .024), SHINE)
    sph('MB_eyeShine2' + side, p + Vector((s * .02, -.04, -.03)), (.011, .006, .011), SHINE)
    q = surf(s * .26, .87)
    sph('MB_blush' + side, q + Vector((0, .025, 0)), (.07, .02, .042), PINK)
n = surf(0, .9)
sph('MB_nose', n + Vector((0, .01, 0)), (.07, .05, .052), NOSE, 32)
sph('MB_noseShine', n + Vector((-.02, -.035, .02)), (.018, .008, .012), SHINE)
m = surf(0, .79)
bpy.ops.mesh.primitive_torus_add(location=m + Vector((0, -.005, .02)), rotation=(math.radians(90), 0, 0), major_radius=.05, minor_radius=.009)
mouth = bpy.context.object; mouth.name = 'MB_mouth'; mouth.data.materials.append(NOSE); parts.append(mouth)
bm = bmesh.new(); bm.from_mesh(mouth.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y > 0.004], context='VERTS')   # 아래쪽 반만 남겨 웃는 입(ω 느낌)
bm.to_mesh(mouth.data); bm.free()
sph('MB_tongue', m + Vector((0, .005, -.035)), (.035, .02, .03), TONGUE)
# 곰 선생님의 동그란 파란 안경 (포근이의 표시)
for s, side in ((-1, 'L'), (1, 'R')):
    p = surf(s * EX, EZ)
    bpy.ops.mesh.primitive_torus_add(location=p + Vector((0, -.07, 0)), rotation=(math.radians(90), 0, 0), major_radius=.105, minor_radius=.013)
    g = bpy.context.object; g.name = 'MB_glasses' + side; g.data.materials.append(GLASS); parts.append(g)
pl, pr = surf(-EX, EZ), surf(EX, EZ)
bpy.ops.mesh.primitive_cylinder_add(radius=.011, depth=max(.04, (pr - pl).length - .21), location=(pl + pr) / 2 + Vector((0, -.08, .01)), rotation=(0, math.radians(90), 0))
br = bpy.context.object; br.name = 'MB_glassesBridge'; br.data.materials.append(GLASS); parts.append(br)

# ---------- 뼈대 ----------
arm = bpy.data.armatures.new('MB_rig'); rig = bpy.data.objects.new('MB_rig', arm); scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
eb = arm.edit_bones
def bone(name, head, tail, parent=None):
    b = eb.new(name); b.head = head; b.tail = tail
    if parent: b.parent = eb[parent]
    return b
bone('root', (0, .3, 0), (0, .3, .2))
bone('spine', (0, .58, .5), (0, .02, .55), 'root')
bone('head', (0, -.05, .68), (0, -.18, 1.3), 'spine')
bone('earL', (-.42, -.06, .98), (-.48, -.06, .66), 'head'); bone('earR', (.42, -.06, .98), (.48, -.06, .66), 'head')
bone('tail', (0, .7, .62), (0, .9, .88), 'spine')
for k, (x, y) in LEGS.items():
    bone('leg' + k, (x, y, .42), (x, y - .03, .04), 'spine')
bpy.ops.object.mode_set(mode='OBJECT')
BONES = [b.name for b in arm.bones if b.name != 'root']

# 무게: 각 정점에서 뼈 선분까지 거리로 (가까운 두 뼈만)
def seg_dist(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (a + ab * t - p).length
for n_ in BONES: fur.vertex_groups.new(name=n_)
bsegs = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.bones if b.name != 'root'}
for v in fur.data.vertices:
    p = v.co
    ds = []
    for name, (a, b) in bsegs.items():
        d = seg_dist(p, a, b)
        if name.startswith('leg') and p.z > .45: d += 1.0        # 다리는 몸통 위쪽을 끌지 않게
        if name == 'head' and p.y > .2: d += 1.0
        if name.startswith('ear') and (p.z < .55 or abs(p.x) < .25): d += 1.0
        if name == 'tail' and p.y < .7: d += 1.0
        ds.append((d, name))
    ds.sort(); top = ds[:2]
    w = [1 / max(d, .02) ** 4 for d, _ in top]; tot = sum(w)
    for (d, name), wi in zip(top, w): fur.vertex_groups[name].add([v.index], wi / tot, 'REPLACE')
mod = fur.modifiers.new('rig', 'ARMATURE'); mod.object = rig
fur.parent = rig
# 얼굴 부품은 머리 뼈에, 발바닥은 다리 뼈에 붙인다
def parent_bone(o, bname):
    mw = o.matrix_world.copy(); o.parent = rig; o.parent_type = 'BONE'; o.parent_bone = bname
    bpy.context.view_layer.update(); o.matrix_world = mw
for o in parts:
    parent_bone(o, 'head')

# ---------- 동작 ----------
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='POSE')
pb = rig.pose.bones
for b in pb: b.rotation_mode = 'XYZ'
def clear():
    for b in pb: b.location = (0, 0, 0); b.rotation_euler = (0, 0, 0); b.scale = (1, 1, 1)
def key(f):
    for b in pb:
        b.keyframe_insert('location', frame=f); b.keyframe_insert('rotation_euler', frame=f); b.keyframe_insert('scale', frame=f)
def action(name, frames, pose_at, loop=True):
    rig.animation_data_create()
    act = bpy.data.actions.new(name); act.use_fake_user = True; rig.animation_data.action = act
    for f in frames:
        clear(); pose_at(f); key(f)
    if loop:   # 처음과 끝을 같게
        clear(); pose_at(frames[0]); key(frames[-1] + (frames[1] - frames[0]))
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, int(frames[0]), act)
    rig.animation_data.action = None
R = math.radians
def legs(swF, swB, phase, lift=0):
    s = math.sin(phase)
    pb['legFL'].rotation_euler.x = R(swF) * s;  pb['legBR'].rotation_euler.x = R(swB) * s
    pb['legFR'].rotation_euler.x = -R(swF) * s; pb['legBL'].rotation_euler.x = -R(swB) * s
def idle(f):
    t = f / 48 * 2 * math.pi
    pb['spine'].scale = (1 + .015 * math.sin(t), 1, 1 + .02 * math.sin(t))
    pb['head'].rotation_euler.y = R(4) * math.sin(t / 2); pb['head'].rotation_euler.x = R(2) * math.sin(t)
    pb['tail'].rotation_euler.z = R(18) * math.sin(t * 2)
    pb['earL'].rotation_euler.y = R(3) * math.sin(t); pb['earR'].rotation_euler.y = -R(3) * math.sin(t)
action('idle', range(0, 48, 4), idle)
def walk(f):
    t = f / 20 * 2 * math.pi
    legs(24, 22, t)
    pb['root'].location.z = .03 * abs(math.sin(t))
    pb['spine'].rotation_euler.x = R(2) * math.sin(2 * t); pb['head'].rotation_euler.x = R(3) * math.sin(2 * t + 1)
    pb['tail'].rotation_euler.z = R(30) * math.sin(2 * t)
    pb['earL'].rotation_euler.y = R(8) * math.sin(2 * t); pb['earR'].rotation_euler.y = -R(8) * math.sin(2 * t)
action('walk', range(0, 20, 2), walk)
def run(f):
    t = f / 12 * 2 * math.pi
    s = math.sin(t)
    pb['legFL'].rotation_euler.x = pb['legFR'].rotation_euler.x = R(38) * s        # 앞다리 함께, 뒷다리 함께 (깡총 뛰기)
    pb['legBL'].rotation_euler.x = pb['legBR'].rotation_euler.x = -R(34) * s
    pb['root'].location.z = .08 * max(0, math.sin(t + .6))
    pb['spine'].rotation_euler.x = R(7) * s; pb['head'].rotation_euler.x = -R(5) * s
    pb['tail'].rotation_euler.z = R(25) * math.sin(2 * t)
    pb['earL'].rotation_euler.y = R(14) * math.sin(t); pb['earR'].rotation_euler.y = -R(14) * math.sin(t)
action('run', range(0, 12, 2), run)
def jump(f):
    k = f / 20
    crouch = math.sin(min(1, k / .25) * math.pi) if k < .25 else 0
    air = math.sin(min(1, max(0, (k - .2) / .65)) * math.pi)
    pb['root'].location.z = -.06 * crouch + .45 * air
    pb['legFL'].rotation_euler.x = pb['legFR'].rotation_euler.x = -R(40) * air
    pb['legBL'].rotation_euler.x = pb['legBR'].rotation_euler.x = R(40) * air
    pb['spine'].rotation_euler.x = -R(10) * air; pb['tail'].rotation_euler.x = R(20) * air
    pb['earL'].rotation_euler.y = -R(20) * air; pb['earR'].rotation_euler.y = R(20) * air
action('jump', range(0, 21, 2), jump, loop=False)
def happy(f):
    t = f / 16 * 2 * math.pi
    pb['root'].location.z = .1 * abs(math.sin(t))
    pb['tail'].rotation_euler.z = R(40) * math.sin(3 * t)
    pb['head'].rotation_euler.y = R(10) * math.sin(t); pb['spine'].rotation_euler.y = R(4) * math.sin(t)
    pb['earL'].rotation_euler.y = R(14) * math.sin(2 * t); pb['earR'].rotation_euler.y = -R(14) * math.sin(2 * t)
    legs(10, 10, t)
action('happy', range(0, 16, 2), happy)
def sit_pose(f, wave=False):
    t = f / 24 * 2 * math.pi
    pb['spine'].rotation_euler.x = -R(28)                       # 엉덩이를 내리고 앞을 든다
    pb['root'].location.z = -.15
    pb['legBL'].rotation_euler.x = pb['legBR'].rotation_euler.x = R(70)
    pb['legFL'].rotation_euler.x = pb['legFR'].rotation_euler.x = R(24)
    pb['head'].rotation_euler.x = R(22) + R(3) * math.sin(t)
    pb['tail'].rotation_euler.z = R(25) * math.sin(2 * t)
    if wave:
        pb['legFR'].rotation_euler.x = -R(70) + R(18) * math.sin(3 * t)   # 앞발 들어 흔들기
        pb['head'].rotation_euler.y = R(10)
action('sit', range(0, 24, 4), sit_pose)
action('wave', range(0, 24, 2), lambda f: sit_pose(f, True))
def sleep(f):
    t = f / 48 * 2 * math.pi
    pb['root'].location.z = -.22
    for k in LEGS: pb['leg' + k].rotation_euler.x = R(80) if k[0] == 'B' else -R(70)
    pb['head'].rotation_euler.x = -R(18); pb['head'].rotation_euler.y = R(12)
    pb['spine'].scale = (1 + .02 * math.sin(t), 1, 1 + .03 * math.sin(t))
    pb['earL'].rotation_euler.y = R(10); pb['earR'].rotation_euler.y = -R(10)
action('sleep', range(0, 48, 6), sleep)
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- 내보내기 ----------
glb = os.path.join(OUT, 'bichon.glb')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_apply=False, export_yup=True)
print('GLB', glb, os.path.getsize(glb), 'bytes', 'tris', sum(len(p.vertices) - 2 for p in fur.data.polygons))

# ---------- 미리보기 ----------
scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
scene.render.resolution_x = scene.render.resolution_y = 640; scene.render.film_transparent = False
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = srgb('#DDF4EA'); world.node_tree.nodes['Background'].inputs['Strength'].default_value = .9
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.2; sun.data.angle = R(12); sun.rotation_euler = (R(50), R(-12), R(-35)); scene.collection.objects.link(sun)
fill = bpy.data.objects.new('fill', bpy.data.lights.new('fill', 'AREA')); fill.data.energy = 120; fill.data.size = 3; fill.location = (2.5, -3, 2.2); fill.rotation_euler = (R(60), 0, R(40)); scene.collection.objects.link(fill)
bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0)); floor = bpy.context.object; floor.data.materials.append(mat('floor', '#F2E6D2', .9))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam; cam.data.lens = 50
def look(loc, target=(0, .25, .62)):
    cam.location = loc; d = Vector(target) - Vector(loc); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
def shot(path, act, frame):
    rig.animation_data.action = bpy.data.actions.get(act) if act else None
    for tr in rig.animation_data.nla_tracks: tr.mute = True
    scene.frame_set(frame); scene.render.filepath = path; bpy.ops.render.render(write_still=True)
look((-1.3, -3.4, 1.35), (0, .1, .6)); shot(os.path.join(OUT, 'bichon-front.png'), 'idle', 0)
look((-4.2, -.6, 1.2)); shot(os.path.join(OUT, 'bichon-side.png'), 'walk', 4)
look((-1.3, -3.4, 1.35), (0, .1, .6)); shot(os.path.join(OUT, 'bichon-sit.png'), 'wave', 6)
print('OK')
