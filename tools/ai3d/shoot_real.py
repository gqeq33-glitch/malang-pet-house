"""실사 강아지 모델(www/models/dogs)을 찍어 시작 화면·그림용 사진(www/assets/characters/dog_N.png)을 만든다.
실행: blender -b -P tools/ai3d/shoot_real.py   → 그다음 node tools/make_char_list.js"""
import bpy, os, math
from mathutils import Vector as V
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(ROOT, 'www', 'assets', 'characters')
for n, b in enumerate(['poodle', 'pomeranian', 'golden', 'corgi', 'bichon'], 1):   # www/index.html의 DOG_IMG 순서
    for st, act, f in (('', 'idle', 0), ('_happy', 'wave', 4), ('_sleep', 'sleep', 0)):
        bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'www', 'models', 'dogs', b + '.glb'))
        for o in list(s.objects):
            if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
        rig = next(o for o in s.objects if o.type == 'ARMATURE')
        for t in rig.animation_data.nla_tracks: t.mute = t.name != act
        rig.animation_data.action = None; s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); P = []
        for o in s.objects:
            if o.type == 'MESH': e = o.evaluated_get(dg); P += [e.matrix_world @ v.co for v in e.data.vertices]
        s.render.engine = 'BLENDER_EEVEE_NEXT'; s.render.resolution_x = s.render.resolution_y = 384; s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'
        w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.86, .84, .82, 1)
        l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 2.5; l.rotation_euler = (.75, .1, .45); s.collection.objects.link(l)
        c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c; c.data.type = 'ORTHO'; d = V((.42, -1, .16)).normalized(); q = (-d).to_track_quat('-Z', 'Y')
        L = [q.inverted() @ p for p in P]; x0, x1, y0, y1 = min(p.x for p in L), max(p.x for p in L), min(p.y for p in L), max(p.y for p in L)
        c.data.ortho_scale = max(x1 - x0, y1 - y0) * 1.06; c.rotation_euler = q.to_euler(); c.location = q @ V(((x0 + x1) / 2, (y0 + y1) / 2, 0)) + d * 6
        s.render.image_settings.color_mode = 'RGBA'; s.render.filepath = os.path.join(OUT, 'dog_%d%s.png' % (n, st)); bpy.ops.render.render(write_still=True)
print('OK')
