"""AI가 만든 주인공(사람) 3D 모델을 게임용 GLB로 바꾼다.
실행: blender -b -P tools/ai3d/fit_hero.py -- <주인공 아이디> <파일 또는 폴더> [--turn 각도] [--out 폴더]
  주인공 아이디: female-b(하나), female-c(소라), male-a(준), male-e(민)
  파일: 뼈대와 동작이 이미 들어 있는 GLB/FBX 하나 (Meshy 애니메이션 내보내기 등)
  폴더: Mixamo에서 받은 FBX 여러 개. 파일 이름으로 동작을 알아본다
        idle.fbx(가만히, 꼭 '스킨 포함'으로), walk.fbx, run.fbx, wave.fbx, cheer.fbx, no.fbx, jump.fbx
결과: www/models/heroes/<아이디>.glb + www/models/heroes/list.json 갱신 + tools/ai3d/preview/hero-<아이디>.png

게임 동작 이름(HERO_CLIPS): idle, walk, sprint, interact-right(손 흔들기), emote-yes(기뻐하기), emote-no(고개 젓기), jump
없는 동작은 게임이 idle로 대신한다. 키는 2.1(예전 주인공과 같은 크기), 발은 바닥, 앞은 glTF +Z.
"""
import bpy, sys, os, math, json, re
from mathutils import Vector as V

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(name, default=None):
    if name in ARGS:
        i = ARGS.index(name); v = ARGS[i + 1]; del ARGS[i:i + 2]; return v
    return default
TURN = float(opt('--turn', '0'))
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = opt('--out', os.path.join(ROOT, 'www', 'models', 'heroes'))
if len(ARGS) < 2: raise SystemExit('사용법: blender -b -P tools/ai3d/fit_hero.py -- <주인공 아이디> <파일 또는 폴더>')
LOOK, SRC = ARGS[0], ARGS[1]
if LOOK not in ('female-b', 'female-c', 'male-a', 'male-e'): raise SystemExit('주인공 아이디는 female-b, female-c, male-a, male-e 중 하나')
H_TARGET, TEX_MAX = 2.1, 1024
# 파일 이름·동작 이름 → 게임 동작 이름
CLIP = [(r'idle|stand|breath', 'idle'), (r'walk', 'walk'), (r'run|sprint|jog', 'sprint'), (r'wave|hello|greet|interact', 'interact-right'),
        (r'cheer|happy|yes|clap|victory|celebrat|emote-yes', 'emote-yes'), (r'no|shak|sad|emote-no', 'emote-no'), (r'jump', 'jump')]
def game_name(n):
    n = n.lower()
    for pat, g in CLIP:
        if re.search(pat, n): return g
    return None

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
def load(path):
    before = set(bpy.data.objects); acts_before = set(bpy.data.actions)
    if path.lower().endswith('.fbx'): bpy.ops.import_scene.fbx(filepath=path, automatic_bone_orientation=False)
    else: bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before], [a for a in bpy.data.actions if a not in acts_before]

clips = {}   # 게임 이름 → action
if os.path.isdir(SRC):
    files = sorted(f for f in os.listdir(SRC) if f.lower().endswith(('.fbx', '.glb', '.gltf')))
    base = next((f for f in files if game_name(f) == 'idle'), None) or (files[0] if files else None)
    if not base: raise SystemExit('폴더에 FBX/GLB가 없어요: ' + SRC)
    objs, acts = load(os.path.join(SRC, base))
    rig = next(o for o in objs if o.type == 'ARMATURE')
    if acts: clips[game_name(base) or 'idle'] = acts[0]
    for f in files:
        if f == base: continue
        g = game_name(f)
        if not g or g in clips: continue
        o2, a2 = load(os.path.join(SRC, f))
        if a2: clips[g] = a2[0]
        for o in o2: bpy.data.objects.remove(o, do_unlink=True)   # 동작만 가져오고 같이 온 뼈대·몸은 버린다
else:
    objs, acts = load(SRC)
    rig = next((o for o in objs if o.type == 'ARMATURE'), None)
    if not rig: raise SystemExit('뼈대가 없어요. Mixamo나 Meshy에서 뼈대(리깅)를 넣은 파일을 받아 주세요')
    GAME = [g for _, g in CLIP]
    for a in acts:   # 이름이 게임 이름과 똑같은 동작을 먼저 (예: interact-left보다 interact-right)
        if a.name.lower() in GAME and a.name.lower() not in clips: clips[a.name.lower()] = a
    for a in acts:
        g = game_name(a.name)
        if g and g not in clips and a not in clips.values(): clips[g] = a
    if 'idle' not in clips and acts: clips['idle'] = acts[0]
for o in list(scene.objects):
    if o.type not in ('ARMATURE', 'MESH'): bpy.data.objects.remove(o, do_unlink=True)
shapes = {pb.custom_shape for pb in rig.pose.bones if pb.custom_shape}   # 뼈 표시용 도형(Icosphere 등)은 몸이 아니다
for o in list(scene.objects):
    if o.type == 'MESH' and (o in shapes or (o.parent is None and not any(md.type == 'ARMATURE' for md in o.modifiers))): bpy.data.objects.remove(o, do_unlink=True)
meshes = [o for o in scene.objects if o.type == 'MESH']
print('동작:', {k: a.name for k, a in clips.items()})

# 크기·자리: 첫 자세(쉬는 동작 0프레임) 기준으로 키 2.1, 발은 바닥, 가운데
rig.animation_data_create(); rig.animation_data.action = clips.get('idle'); scene.frame_set(0)
bpy.context.view_layer.update()
pts = []
for m in meshes:
    dg = m.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = dg.to_mesh()
    pts += [m.matrix_world @ v.co for v in me.vertices]; dg.to_mesh_clear()
mn = V((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); mx = V((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
k = H_TARGET / max(1e-6, mx.z - mn.z)
top = rig
while top.parent: top = top.parent
top.scale = top.scale * k; top.location = (top.location - V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))) * k
top.rotation_euler.z += math.radians(TURN)
# 제자리 걷기: Mixamo에서 받을 때 'In Place'를 켠다 (안내서 참고). 여기서는 뼈 움직임을 바꾸지 않는다
# 그림 크기 줄이기
for m in meshes:
    for slot in m.material_slots:
        if slot.material and slot.material.use_nodes:
            for n in slot.material.node_tree.nodes:
                if n.type == 'TEX_IMAGE' and n.image and max(n.image.size) > TEX_MAX:
                    w, h = n.image.size; s = TEX_MAX / max(w, h); n.image.scale(max(1, int(w * s)), max(1, int(h * s)))
# 동작을 게임 이름으로 NLA 트랙에 하나씩
rig.animation_data.action = None
for tr in list(rig.animation_data.nla_tracks): rig.animation_data.nla_tracks.remove(tr)
for g, a in clips.items():
    a.name = g; a.use_fake_user = True
    tr = rig.animation_data.nla_tracks.new(); tr.name = g; tr.strips.new(g, int(a.frame_range[0]), a)

os.makedirs(OUT, exist_ok=True)
glb = os.path.join(OUT, LOOK + '.glb')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_yup=True, export_image_format='JPEG')
print('GLB', LOOK, os.path.getsize(glb), 'bytes', '동작', sorted(clips))
lp = os.path.join(OUT, 'list.json')
try: lst = json.load(open(lp, encoding='utf-8'))
except Exception: lst = {'files': []}
if LOOK + '.glb' not in lst['files']: lst['files'] = sorted(lst['files'] + [LOOK + '.glb'])
json.dump(lst, open(lp, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=1)

# 미리보기
PREV = os.path.join(ROOT, 'tools', 'ai3d', 'preview'); os.makedirs(PREV, exist_ok=True)
eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in eng else 'BLENDER_EEVEE'
scene.render.resolution_x = scene.render.resolution_y = 480
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (.72, .9, .83, 1)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (math.radians(50), math.radians(-12), math.radians(-35)); scene.collection.objects.link(sun)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam; cam.data.lens = 50
cam.location = (-1.2, -5.2, 1.5); cam.rotation_euler = (V((0, 0, 1.05)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
for tr in rig.animation_data.nla_tracks: tr.mute = tr.name != 'idle'
scene.frame_set(0); scene.render.filepath = os.path.join(PREV, 'hero-' + LOOK + '.png'); bpy.ops.render.render(write_still=True)
print('OK')
