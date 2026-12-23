"""AI가 만든 강아지 3D 모델(Meshy 등에서 받은 GLB)을 게임용으로 바꾼다.
실행: blender -b -P tools/ai3d/fit_dog.py -- <받은 GLB> <품종> [--turn 각도] [--out 폴더]
  품종: bichon, poodle(말티푸·꼬미), pomeranian(노을이), golden(느긋이), corgi(멍실이) — 게임 DOG_GLB 키와 같다
  --turn: 모델이 옆이나 뒤를 보고 있으면 돌릴 각도(90, 180, 270). 미리보기 그림을 보고 정한다
  --out: 기본 www/models/dogs (게임이 바로 읽는 곳)
결과: <품종>.glb (뼈대 + 동작 8개: idle walk run jump happy sit wave sleep) + tools/ai3d/preview/<품종>-front.png

하는 일
1. 메시를 하나로 합치고, 너무 촘촘하면 줄인다(삼각형 약 1.6만 개). 그림(텍스처)은 1024로 줄여 파일을 가볍게 한다.
2. 크기·자리를 예전 강아지와 맞춘다: 키 1.45, 발이 바닥(0), 앞은 -Y(glTF로 내보내면 +Z).
3. 모양을 재서 뼈대(몸통·머리·귀·꼬리·다리 4개)를 세우고, 뼈와의 거리로 무게를 칠한다.
4. tools/blender_dogs/make_dogs.py와 같은 동작 8개를 만든다 → 게임 코드는 그대로 쓴다.
재질 이름은 ai_로 시작한다 → 게임은 그림(텍스처)을 그대로 쓴다(털 재질로 덮지 않는다).
"""
import bpy, bmesh, sys, os, math
from mathutils import Vector as V

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(name, default=None):
    if name in ARGS:
        i = ARGS.index(name); v = ARGS[i + 1]; del ARGS[i:i + 2]; return v
    return default
TURN = float(opt('--turn', '0'))
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = opt('--out', os.path.join(ROOT, 'www', 'models', 'dogs'))
if len(ARGS) < 2: raise SystemExit('사용법: blender -b -P tools/ai3d/fit_dog.py -- <받은 GLB> <품종> [--turn 각도]')
SRC, BREED = ARGS[0], ARGS[1]
R = math.radians
H_TARGET, Y_CENTER, TRI_MAX, TEX_MAX = 1.45, .15, 16000, 1024

# 몸이 공처럼 둥글고 다리가 아주 짧은 품종: 다리 뼈를 짧게 잡고 무게를 부드럽게 이어, 다리를 움직일 때 배·가슴 털이 찢어지지 않게 한다
SHORT_LEG = {'pomeranian': .17}

# ---------- 1. 불러와서 한 덩어리로 ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=SRC)
meshes = [o for o in scene.objects if o.type == 'MESH']
if not meshes: raise SystemExit('GLB 안에 메시가 없어요: ' + SRC)
for o in meshes:
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    for m in list(o.modifiers): o.modifiers.remove(m)   # 받은 파일의 뼈대·변형은 버리고 모양만 쓴다
for o in list(scene.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
dog = bpy.context.view_layer.objects.active; dog.name = 'AI_dog'
dog.vertex_groups.clear(); dog.shape_key_clear() if dog.data.shape_keys else None
dog.rotation_euler.z += R(TURN)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
if BREED in SHORT_LEG:   # 텍스처 이음선에서 갈라진 점을 줄이기 전에 붙인다(그림 좌표는 면마다 따로라 그대로 남는다)
    bm = bmesh.new(); bm.from_mesh(dog.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=max(dog.dimensions) * 1e-5)
    bm.to_mesh(dog.data); bm.free()
    if dog.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
tris = sum(len(p.vertices) - 2 for p in dog.data.polygons)
if tris > TRI_MAX:
    dm = dog.modifiers.new('slim', 'DECIMATE'); dm.ratio = TRI_MAX / tris
    bpy.ops.object.modifier_apply(modifier=dm.name)
for p in dog.data.polygons: p.use_smooth = True
for i, slot in enumerate(dog.material_slots):
    if slot.material:
        slot.material.name = 'ai_%d' % i
        for n in (slot.material.node_tree.nodes if slot.material.use_nodes else []):
            if n.type == 'TEX_IMAGE' and n.image and max(n.image.size) > TEX_MAX:
                w, h = n.image.size; k = TEX_MAX / max(w, h); n.image.scale(max(1, int(w * k)), max(1, int(h * k)))

# ---------- 2. 크기·자리 ----------
vs = [v.co for v in dog.data.vertices]
mn = V((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs))); mx = V((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
k = H_TARGET / max(1e-6, mx.z - mn.z)
off = V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
for v in dog.data.vertices: v.co = (v.co - off) * k + V((0, Y_CENTER, 0))
dog.data.update()
vs = [v.co.copy() for v in dog.data.vertices]
H = H_TARGET; W = max(v.x for v in vs) * 2; Y0 = min(v.y for v in vs); Y1 = max(v.y for v in vs); L = Y1 - Y0   # Y0 = 앞(얼굴), Y1 = 뒤(꼬리)

# ---------- 3. 뼈대 ----------
def centroid(ps, d=V((0, 0, 0))): return sum(ps, V((0, 0, 0))) / len(ps) if ps else d
head_ps = [v for v in vs if v.z > .55 * H]
HC = centroid(head_ps, V((0, Y0 + .3 * L, .75 * H)))
low = [v for v in vs if v.z < .16 * H]
ymid = centroid(low, V((0, Y_CENTER, 0))).y
LEGS = {}
for key, sx, front in (('FL', -1, True), ('FR', 1, True), ('BL', -1, False), ('BR', 1, False)):
    ps = [v for v in low if (v.x < 0) == (sx < 0) and (v.y < ymid) == front]
    c = centroid(ps, V((sx * W * .22, ymid + (-.18 if front else .18) * L, 0)))
    LEGS[key] = (c.x if abs(c.x) > .05 else sx * W * .2, c.y)
legtop = SHORT_LEG.get(BREED, .3) * H
arm = bpy.data.armatures.new('MB_rig'); rig = bpy.data.objects.new('MB_rig', arm); scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
eb = arm.edit_bones
def bone(name, h, t, parent=None):
    b = eb.new(name); b.head = h; b.tail = t
    if parent: b.parent = eb[parent]
body_z = .38 * H
bone('root', (0, Y_CENTER, 0), (0, Y_CENTER, .2))
bone('spine', (0, Y1 - .25 * L, body_z), (0, Y0 + .35 * L, body_z + .05), 'root')
bone('head', (0, HC.y + .05, .5 * H), (0, HC.y - .02, .98 * H), 'spine')
for s, side in ((-1, 'L'), (1, 'R')): bone('ear' + side, (s * W * .3, HC.y, .86 * H), (s * W * .36, HC.y, 1.0 * H), 'head')
bone('tail', (0, Y1 - .12 * L, .35 * H), (0, Y1 + .05, .5 * H), 'spine')
for kk, (x, y) in LEGS.items(): bone('leg' + kk, (x, y, legtop), (x, y - .03, .03), 'spine')
bpy.ops.object.mode_set(mode='OBJECT')
def seg_dist(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (a + ab * t - p).length
bsegs = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.bones if b.name != 'root'}
for n_ in bsegs: dog.vertex_groups.new(name=n_)
for v in dog.data.vertices:
    p = v.co; ds = []
    for name, (a, b) in bsegs.items():
        d = seg_dist(p, a, b)
        if name.startswith('leg') and p.z > legtop + .04: d += 1.0                       # 다리는 아래쪽만
        if name.startswith('ear') and (p.z < .84 * H or abs(p.x) < W * .18): d += 1.0   # 귀는 머리 위 양옆만
        if name == 'tail' and p.y < Y1 - .18 * L: d += 1.0                               # 꼬리는 뒤쪽 끝만
        if name == 'head' and p.z < .45 * H: d += .6
        ds.append((d, name))
    ds.sort(); top = ds[:2]
    w = [1 / max(d, .02) ** 4 for d, _ in top]; tot = sum(w)
    for (d, name), wi in zip(top, w): dog.vertex_groups[name].add([v.index], wi / tot, 'REPLACE')
if BREED in SHORT_LEG:   # 같은 자리의 점(텍스처 이음선에서 갈라진 점)은 한 점으로 보고 이웃과 평균 → 이음선이 벌어지지 않는다
    gname = {g.index: g.name for g in dog.vertex_groups}
    pid, key_of = {}, []
    for v in dog.data.vertices: key_of.append(pid.setdefault(tuple(round(c, 4) for c in v.co), len(pid)))
    wt = [None] * len(pid); near = [set() for _ in pid]
    for v in dog.data.vertices: wt[key_of[v.index]] = {gname[g.group]: g.weight for g in v.groups}
    for e in dog.data.edges:
        a, b = key_of[e.vertices[0]], key_of[e.vertices[1]]
        if a != b: near[a].add(b); near[b].add(a)
    for _ in range(45):
        new = []
        for i, w0 in enumerate(wt):
            acc = {n: x * .5 for n, x in w0.items()}
            for j in near[i]:
                for n, x in wt[j].items(): acc[n] = acc.get(n, 0) + x * .5 / len(near[i])
            new.append(acc)
        wt = new
    for g in dog.vertex_groups: g.remove(range(len(dog.data.vertices)))
    for v in dog.data.vertices:
        top = sorted(wt[key_of[v.index]].items(), key=lambda t: -t[1])[:4]; tot = sum(x for _, x in top)
        for n, x in top: dog.vertex_groups[n].add([v.index], x / tot, 'REPLACE')
dog.modifiers.new('rig', 'ARMATURE').object = rig
dog.parent = rig

# ---------- 4. 동작 (make_dogs.py와 같은 이름·움직임) ----------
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
def legs(swF, swB, phase):
    s = math.sin(phase)
    pb['legFL'].rotation_euler.x = R(swF) * s; pb['legBR'].rotation_euler.x = R(swB) * s
    pb['legFR'].rotation_euler.x = -R(swF) * s; pb['legBL'].rotation_euler.x = -R(swB) * s
def ears(a): pb['earL'].rotation_euler.y = R(a) * .6; pb['earR'].rotation_euler.y = -R(a) * .6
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
    kq = f / 20
    crouch = math.sin(min(1, kq / .25) * math.pi) if kq < .25 else 0
    air = math.sin(min(1, max(0, (kq - .2) / .65)) * math.pi)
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
    pb['spine'].rotation_euler.x = -R(20); pb['root'].location.z = sitz
    pb['legBL'].rotation_euler.x = pb['legBR'].rotation_euler.x = R(60)
    pb['legFL'].rotation_euler.x = pb['legFR'].rotation_euler.x = R(18)
    pb['head'].rotation_euler.x = R(16) + R(3) * math.sin(t); pb['tail'].rotation_euler.z = R(25) * math.sin(2 * t)
    if wave: pb['legFR'].rotation_euler.x = -R(60) + R(18) * math.sin(3 * t); pb['head'].rotation_euler.y = R(10)
action('sit', range(0, 24, 4), sit_pose)
action('wave', range(0, 24, 2), lambda f: sit_pose(f, True))
def sleep(f):
    t = f / 48 * 2 * math.pi
    pb['root'].location.z = sleepz
    for kk in LEGS: pb['leg' + kk].rotation_euler.x = R(70) if kk[0] == 'B' else -R(60)
    pb['head'].rotation_euler.x = -R(14); pb['head'].rotation_euler.y = R(10)
    pb['spine'].scale = (1 + .02 * math.sin(t), 1, 1 + .03 * math.sin(t)); ears(10)
action('sleep', range(0, 48, 6), sleep)
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- 내보내기 ----------
os.makedirs(OUT, exist_ok=True)
glb = os.path.join(OUT, BREED + '.glb')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_apply=False, export_yup=True, export_image_format='JPEG')
print('GLB', BREED, os.path.getsize(glb), 'bytes', 'tris', sum(len(p.vertices) - 2 for p in dog.data.polygons))

# ---------- 미리보기 (앞·옆·앉기) ----------
PREV = os.path.join(ROOT, 'tools', 'ai3d', 'preview'); os.makedirs(PREV, exist_ok=True)
eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in eng else 'BLENDER_EEVEE'
scene.render.resolution_x = scene.render.resolution_y = 480
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (.72, .9, .83, 1)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (R(50), R(-12), R(-35)); scene.collection.objects.link(sun)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam; cam.data.lens = 50
def look(loc, target=(0, .15, .65)):
    cam.location = loc; d = V(target) - V(loc); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
def shot(name, act, frame):
    for tr in rig.animation_data.nla_tracks: tr.mute = tr.name != act
    scene.frame_set(frame); scene.render.filepath = os.path.join(PREV, BREED + '-' + name + '.png'); bpy.ops.render.render(write_still=True)
look((-1.3, -3.6, 1.4)); shot('front', 'idle', 0)
look((-4.4, -.4, 1.2)); shot('side', 'walk', 4)
look((-1.3, -3.6, 1.4)); shot('sit', 'wave', 6)
print('OK')
