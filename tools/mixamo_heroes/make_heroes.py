"""Mixamo 자동 뼈대용 두 발 강아지 주인공 4명 (T자세, 앞이 -Y, 위가 +Z).
실행: blender -b -P tools/mixamo_heroes/make_heroes.py -- <출력 폴더>
결과: hero-<id>.fbx (Mixamo 업로드용), hero-<id>-preview.png (확인용 그림)
하나: 캐벌리어 킹 찰스 스패니얼(긴 귀를 양갈래처럼, 별 머리핀, 치마)
소라: 사모예드(정수리 털 묶음, 노란 배낭)
준:   비글(안경, 반바지, 손목 밴드)
민:   프렌치 불도그(안경, 멜빵, 나비넥타이)
"""
import bpy, bmesh, sys, os, math
from mathutils import Vector

out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.dirname(__file__)
os.makedirs(out, exist_ok=True)

def mat(name, rgb):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    c = tuple(int(rgb[i:i + 2], 16) / 255 for i in (1, 3, 5))
    b.inputs['Base Color'].default_value = (c[0] ** 2.2, c[1] ** 2.2, c[2] ** 2.2, 1)
    b.inputs['Roughness'].default_value = .8
    m.diffuse_color = (c[0] ** 2.2, c[1] ** 2.2, c[2] ** 2.2, 1)
    return m

parts = []
def add(obj, m):
    obj.data.materials.append(m)
    for p in obj.data.polygons: p.use_smooth = True
    parts.append(obj)
    return obj

def sph(loc, scale, m, seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc)
    o = bpy.context.object; o.scale = scale; return add(o, m)

def cyl(a, b, r, m, r2=None):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=r, radius2=r2 if r2 is not None else r, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return add(o, m)

def cone(loc, r, h, rot, m):
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=r, radius2=0, depth=h, location=loc, rotation=rot)
    return add(bpy.context.object, m)

def box(loc, size, m):
    bpy.ops.mesh.primitive_cube_add(location=loc); o = bpy.context.object; o.scale = size
    bpy.ops.object.modifier_add(type='BEVEL'); o.modifiers[-1].width = .02; o.modifiers[-1].segments = 3
    return add(o, m)

HEROES = {
    'female-b': dict(name='하나', fur='#FFFFFF', patch='#B5643A', muzzle='#FFFFFF', ear='#B5643A', earType='long', top='#FFD86B', bottom='#B48CF0', shoe='#FF9DB8', skirt=True, clip='#FF8FB1'),
    'female-c': dict(name='소라', fur='#FFFDF6', patch=None, muzzle='#FFFFFF', ear='#FFFDF6', earType='prick', top='#78B4FF', bottom='#FF957F', shoe='#FFB27A', skirt=True, pack='#FFD36E', knot=True),
    'male-a': dict(name='준', fur='#C98A55', patch='#3A2E3F', muzzle='#FFFFFF', ear='#8A5530', earType='flap', top='#6CD49A', bottom='#5B8FE0', shoe='#FFD36E', glasses=True, shorts=True, band='#FF8FA3'),
    'male-e': dict(name='민', fur='#EADBC8', patch='#5A4E46', muzzle='#F6EEE4', ear='#EADBC8', earType='bat', top='#FFFFFF', bottom='#4C5C8A', shoe='#5A4E72', glasses=True, strap='#FFD36E', bow='#FF6B7A'),
}

for hid, h in HEROES.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); parts.clear()
    F = mat('fur', h['fur']); MZ = mat('muzzle', h['muzzle']); INK = mat('ink', '#2E2430'); EAR = mat('ear', h['ear'])
    TOP = mat('top', h['top']); BOT = mat('bottom', h['bottom']); SHOE = mat('shoe', h['shoe']); PINK = mat('pink', '#FF9DB5'); WHITE = mat('white', '#FFFFFF')
    # 머리(크게) · 주둥이 · 코 · 눈(흰 반짝임) · 볼
    sph((0, 0, 1.12), (.34, .31, .31), F, 32)
    if h.get('patch'): sph((.13, -.06, 1.24), (.17, .2, .15), mat('patch', h['patch']))
    sph((0, -.25, 1.03), (.15, .11, .1), MZ)
    sph((0, -.36, 1.07), (.05, .035, .035), INK)
    for s in (-1, 1):
        sph((s * .13, -.27, 1.15), (.045, .03, .055), INK)
        sph((s * .12, -.3, 1.17), (.016, .01, .016), WHITE, 12)
        sph((s * .2, -.24, 1.04), (.05, .02, .03), PINK, 12)
    # 귀
    for s in (-1, 1):
        if h['earType'] == 'long':   sph((s * .34, 0, 1.0), (.09, .07, .24), EAR)          # 스패니엘: 양갈래처럼 긴 귀
        elif h['earType'] == 'flap': sph((s * .33, -.02, 1.06), (.07, .05, .17), EAR)       # 비글
        elif h['earType'] == 'bat':  cone((s * .2, 0, 1.43), .1, .2, (0, s * -.35, 0), EAR)  # 프렌치 불도그: 박쥐 귀
        else:                        cone((s * .18, 0, 1.42), .07, .14, (0, s * -.3, 0), EAR)  # 사모예드: 작은 세모 귀
    if h.get('knot'): sph((0, .02, 1.46), (.1, .1, .09), F)
    if h.get('clip'): cone((.2, -.15, 1.36), .05, .03, (math.pi / 2, 0, 0), mat('clip', h['clip']))
    if h.get('glasses'):
        G = mat('glasses', '#4A7FD6')
        for s in (-1, 1):
            bpy.ops.mesh.primitive_torus_add(location=(s * .13, -.3, 1.15), rotation=(math.pi / 2, 0, 0), major_radius=.07, minor_radius=.012)
            add(bpy.context.object, G)
        cyl((-.06, -.31, 1.16), (.06, -.31, 1.16), .01, G)
    # 몸통 · 옷
    sph((0, 0, .66), (.22, .19, .26), TOP)
    if h.get('skirt'): cyl((0, 0, .58), (0, 0, .38), .2, BOT, .3)
    else:              sph((0, 0, .47), (.21, .18, .12), BOT)
    if h.get('strap'):
        S = mat('strap', h['strap'])
        for s in (-1, 1): cyl((s * .09, -.17, .52), (s * .1, -.12, .86), .018, S)
    if h.get('bow'):
        B = mat('bow', h['bow'])
        for s in (-1, 1): cone((s * .05, -.2, .86), .04, .08, (0, s * math.pi / 2, 0), B)
    if h.get('pack'): box((0, .22, .7), (.15, .07, .15), mat('pack', h['pack']))
    # 팔(T자세: 옆으로 곧게) · 손
    for s in (-1, 1):
        cyl((s * .18, 0, .8), (s * .58, 0, .8), .055, F)
        sph((s * .63, 0, .8), (.07, .065, .065), F)
        if h.get('band'): cyl((s * .5, 0, .8), (s * .54, 0, .8), .062, mat('band', h['band']))
    # 다리 · 신발
    for s in (-1, 1):
        cyl((s * .1, 0, .45), (s * .1, 0, .1), .07, BOT if h.get('shorts') else F)
        if h.get('shorts'): cyl((s * .1, 0, .3), (s * .1, 0, .1), .065, F)
        sph((s * .1, -.04, .06), (.085, .12, .06), SHOE)
    sph((0, .2, .45), (.06, .07, .09), F)   # 꼬리
    # 하나로 합치기
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    hero = bpy.context.object; hero.name = 'hero_' + hid
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.export_scene.fbx(filepath=os.path.join(out, f'hero-{hid}.fbx'), use_selection=True, apply_unit_scale=True, bake_space_transform=False, path_mode='COPY', embed_textures=False)
    # 확인용 그림 (Workbench)
    sc = bpy.context.scene
    bpy.ops.object.camera_add(location=(1.1, -3.2, 1.0), rotation=(math.radians(86), 0, math.radians(19)))
    sc.camera = bpy.context.object
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'MATERIAL'
    sc.display.shading.show_object_outline = True
    sc.render.resolution_x = sc.render.resolution_y = 512; sc.render.film_transparent = False
    sc.world = bpy.data.worlds.new('w'); sc.world.color = (1, 1, 1)
    sc.render.filepath = os.path.join(out, f'hero-{hid}-preview.png')
    bpy.ops.render.render(write_still=True)
    print('OK', hid, len(hero.data.vertices), 'verts')
