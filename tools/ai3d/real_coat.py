"""fit_real.py가 쓰는 털 도구: 몸 모양 다듬기(shape)와 품종별 털색 칠하기(paint).
좌표는 키를 1로 맞춘 모델 기준: X는 가운데에서 떨어진 거리, 앞(얼굴)이 -y, 위가 +z."""
import bpy, math
import numpy as np
from mathutils import Vector as V

ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def curl(x, y, z, k=44):   # 곱슬 뭉치 무늬(-1~1)
    return np.sin(k * x + 2 * np.sin(k * .5 * z)) * np.sin(k * y + 2 * np.sin(k * .5 * x)) * np.sin(k * z + 2 * np.sin(k * .5 * y))
def arr(me): a = np.empty(len(me.vertices) * 3, dtype=np.float32); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def put(me, a): me.vertices.foreach_set('co', a.astype(np.float32).ravel()); me.update()
def subdivide(o):
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = 1; m.subdivision_type = 'SIMPLE'; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s')
def curls(o, amp, k=44, keep=None):   # 털 뭉치만큼 살을 부풀린다. keep(x,y,z)=1인 곳(코·눈 둘레)은 그대로
    me = o.data; a = arr(me); n = np.empty(len(me.vertices) * 3, dtype=np.float32); me.vertices.foreach_get('normal', n); n = n.reshape(-1, 3)
    f = curl(*a.T, k) * amp * ss(.04, .16, a[:, 2])
    if keep: f = f * (1 - keep(*a.T))
    put(me, a + n * f[:, None])
def ball(o, c, r, z0, z1, front):   # 머리를 동그란 솜사탕 모양으로(얼굴 앞은 조금만)
    a = arr(o.data); d = a - np.array(c); L = np.linalg.norm(d, axis=1) + 1e-6; w = ss(z0, z1, a[:, 2]) * (1 - ss(.02, .14, a[:, 1])); u = d / L[:, None]
    w = w * (1 - front * ss(.45, .8, -u[:, 1])); put(o.data, a * (1 - w[:, None]) + w[:, None] * (np.array(c) + u * r))
def tail_puff(o, line, k, y0, z0):
    a = arr(o.data); P = np.array([(0, y, z) for y, z in line]); best = np.full(len(a), 9.); q = a.copy()
    for A, B in zip(P[:-1], P[1:]):
        t = np.clip(((a - A) @ (B - A)) / ((B - A) @ (B - A)), 0, 1)[:, None]; c = A + t * (B - A); d = np.linalg.norm(a - c, axis=1); m = d < best; best[m] = d[m]; q[m] = c[m]
    w = (ss(z0, z0 + .06, a[:, 2]) * (a[:, 1] > y0) * (best < .08))[:, None]; put(o.data, a + (a - q) * (k - 1) * w)
def legs(o, k, top):   # 다리만 길게
    a = arr(o.data); z = a[:, 2]; a[:, 2] = np.where(z < top, z * k, z + top * (k - 1)) / (1 + top * (k - 1)); put(o.data, a)
def legs_spec(sp, k, top):   # 관절 자리도 같이
    f = lambda p: (p[0], (p[1] * k if p[1] < top else p[1] + top * (k - 1)) / (1 + top * (k - 1)))
    for n in ('F', 'B', 'body', 'tail'): sp[n] = [f(p) for p in sp[n]]
    for n in ('neck', 'head'): sp[n] = f(sp[n])
    sp['ear'] = [(x, *f((y, z))) for x, y, z in sp['ear']]; return sp

def shape(o, b):
    if b == 'pug':   # 배 밑을 매끈하게
        a = arr(o.data); fl = np.interp(a[:, 1], [.1, .2, .3, .5], [.37, .41, .455, .53]); w = (np.abs(a[:, 0]) < .07) & (a[:, 1] > .12) & (a[:, 1] < .5) & (a[:, 2] < fl); a[w, 2] = fl[w]; put(o.data, a)
    elif b == 'bichon':
        subdivide(o); ball(o, (.02, -.37, .75), .265, .52, .66, .75); legs(o, 1.35, .25); curls(o, .012, 46, lambda x, y, z: ss(-.5, -.58, y))
    elif b == 'poodle':
        ball(o, (0, -.42, .86), .165, .8, .9, .9); tail_puff(o, [(.42, .62), (.46, .74), (.38, .82), (.26, .8), (.22, .7)], 2.1, .15, .68)
        curls(o, .011, 60, lambda x, y, z: ss(-.52, -.58, y))
    elif b == 'maltese': legs(o, 1.2, .25)
    elif b == 'yorkie': legs(o, 1.3, .25); a = arr(o.data); a[:, 0] = .02 + (a[:, 0] - .02) * .88; put(o.data, a)
    elif b == 'sheepdog': subdivide(o); legs(o, 1.6, .25); curls(o, .007, 30, lambda x, y, z: ss(-.5, -.58, y))
    elif b == 'basset':   # 귀를 길게
        a = arr(o.data); w = ss(.15, .19, np.abs(a[:, 0])) * (a[:, 1] < -.4) * (a[:, 2] > .55) * (a[:, 2] < .93); a[:, 2] -= w * (.93 - a[:, 2]) * .45; put(o.data, a)

def bake(o, tri, size):   # 삼각형을 줄이면 그림이 깨지는 모델: 새 그림판에 원래 색을 옮겨 굽는다
    sc = bpy.context.scene; lo = o.copy(); lo.data = o.data.copy(); sc.collection.objects.link(lo); bpy.ops.object.select_all(action='DESELECT'); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    n = sum(len(p.vertices) - 2 for p in lo.data.polygons)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
    if n > tri: m = lo.modifiers.new('d', 'DECIMATE'); m.ratio = tri / n; bpy.ops.object.modifier_apply(modifier='d')
    while lo.data.uv_layers: lo.data.uv_layers.remove(lo.data.uv_layers[0])
    lo.data.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(75), island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new('coat', size, size); mt = bpy.data.materials.new('coat'); mt.use_nodes = True; nt = mt.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.links.new(t.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes.active = t
    lo.data.materials.clear(); lo.data.materials.append(mt)
    for p in lo.data.polygons: p.material_index = 0
    for s in o.material_slots:   # 색만 옮긴다(금속·투명 끔)
        for bs in [q for q in s.material.node_tree.nodes if q.type == 'BSDF_PRINCIPLED']:
            for nm, v in (('Metallic', 0), ('Alpha', 1)):
                for l in list(bs.inputs[nm].links): s.material.node_tree.links.remove(l)
                bs.inputs[nm].default_value = v
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; o.select_set(True); bpy.context.view_layer.objects.active = lo
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, use_selected_to_active=True, cage_extrusion=.02, max_ray_distance=.06, margin=8)
    img.pack(); bpy.data.objects.remove(o); bpy.context.view_layer.objects.active = lo; print('BAKE', len(lo.data.polygons)); return lo

def blur(a, r):
    for ax in (0, 1):
        p = np.concatenate([np.repeat(np.take(a, [0], ax), r + 1, ax), a, np.repeat(np.take(a, [-1], ax), r, ax)], ax).cumsum(ax, dtype=np.float64); n = a.shape[ax]
        a = ((np.take(p, range(2 * r + 1, 2 * r + 1 + n), ax) - np.take(p, range(n), ax)) / (2 * r + 1)).astype(np.float32)
    return a

def paint(o, b, cx, size):
    imgs = {}
    for i, s in enumerate(o.material_slots):
        for n in s.material.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                st = [l.from_node for l in n.inputs['Base Color'].links]
                while st:
                    q = st.pop()
                    if q.type == 'TEX_IMAGE' and q.image: imgs[i] = q.image; break
                    st += [l.from_node for k in q.inputs for l in k.links]
    me = o.data; me.calc_loop_triangles(); uv = me.uv_layers.active.data
    for mi, img in imgs.items():
        if max(img.size) > size: img.scale(size, size)
        W, H = img.size; px = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4); pos = np.full((H, W, 3), 9., dtype=np.float32)
        for t in me.loop_triangles:   # 그림의 점마다 몸의 어느 자리인지 적는다
            if t.material_index != mi: continue
            pv = [np.array(me.vertices[i].co) for i in t.vertices]; u = [(uv[l].uv.x * W, uv[l].uv.y * H) for l in t.loops]
            x0, x1 = int(min(a for a, _ in u)) - 2, int(max(a for a, _ in u)) + 3; y0, y1 = int(min(q for _, q in u)) - 2, int(max(q for _, q in u)) + 3
            gx, gy = np.meshgrid(np.arange(max(0, x0), min(W, x1)), np.arange(max(0, y0), min(H, y1))); (ax, ay), (bx, by), (qx, qy) = u; den = (by - qy) * (ax - qx) + (qx - bx) * (ay - qy)
            if abs(den) < 1e-9 or gx.size == 0: continue
            w0 = ((by - qy) * (gx + .5 - qx) + (qx - bx) * (gy + .5 - qy)) / den; w1 = ((qy - ay) * (gx + .5 - qx) + (ax - qx) * (gy + .5 - qy)) / den; w2 = 1 - w0 - w1
            e = 1.5 / max(1, abs(den) ** .5); ok = (w0 > -e) & (w1 > -e) & (w2 > -e); pos[gy[ok], gx[ok]] = w0[ok][:, None] * pv[0] + w1[ok][:, None] * pv[1] + w2[ok][:, None] * pv[2]
        c = px[..., :3]; on = pos[..., 0] < 5; sx = pos[..., 0] - cx; X, Y, Z = np.abs(sx), pos[..., 1], pos[..., 2]
        L = c.mean(-1); r = max(4, W // 40); wt = blur(on.astype(np.float32), r) + 1e-4; D = np.clip((L + .03) / (blur(L * on, r) / wt + .03), .45, 1.5)   # D: 털 결(둘레보다 밝고 어두운 정도)
        out = COAT[b](c, D, L, sx, X, Y, Z); out = np.clip(out, 0, 1)
        fill = np.stack([blur(out[..., i] * on, r) / wt for i in range(3)], -1); px[..., :3] = np.where(on[..., None], out, np.clip(fill, 0, 1)); px[..., 3] = 1
        img.pixels = px.ravel().tolist(); img.update(); img.pack(); print('PAINT', b, img.name, W, H)

C = lambda *v: np.array(v, dtype=np.float32)
mix = lambda a, b, m: a * (1 - m[..., None]) + b * m[..., None]
spot = lambda sx, Z, x, z, rx, rz: 1 - ss(.75, 1.1, np.hypot((sx - x) / rx, (Z - z) / rz))
soft = lambda D, k: (1 + (D - 1) * k)[..., None]
def face_shih(base, c, L, sx, X, Y, Z, z0):   # 시추 얼굴에서 코와 코 밑 선만 남긴다
    k = np.maximum(spot(sx, Z, 0, z0, .062, .05), .6 * spot(sx, Z, 0, z0 - .07, .012, .05)) * (Y < -.42) * (1 - ss(.22, .42, L)); return mix(base, C(.05, .04, .05) + c * .5, k)
def white(tone, k=.55, curl_k=0):
    def f(c, D, L, sx, X, Y, Z):
        o = C(*tone) * soft(D, k); return o * (1 + .12 * curl(sx, Y, Z, curl_k))[..., None] if curl_k else o
    return f
def maltese(c, D, L, sx, X, Y, Z): 
    o = white((.89, .87, .83), .42)(c, np.clip(D, .7, 1.2), L, sx, X, Y, Z); o = mix(o, C(.8, .7, .55) * soft(np.clip(D, .7, 1.2), .8), ss(.17, .21, X) * ss(.5, .56, Z) * (Y < -.1) * .8)   # 귀는 레몬빛
    return face_shih(o, c, L, sx, X, Y, Z, .775)
def bichon(c, D, L, sx, X, Y, Z): return face_shih(white((.9, .885, .855), .38, 46)(c, D, L, sx, X, Y, Z), c, L, sx, X, Y, Z, .785)
def yorkie(c, D, L, sx, X, Y, Z):
    steel = ss(-.2, -.08, Y) * ss(.3, .42, Z); steel = np.maximum(steel, ss(.3, .4, Y) * ss(.62, .7, Z)); o = mix(C(.74, .47, .24) * np.ones_like(c), C(.88, .68, .42), ss(.84, .97, Z) * (Y < -.2)); o = mix(o, C(.55, .31, .14), ss(.15, .2, X) * ss(.5, .6, Z) * (Y < -.1))
    return face_shih(mix(o, C(.2, .215, .26), steel) * soft(D, .9), c, L, sx, X, Y, Z, .79)
def sheepdog(c, D, L, sx, X, Y, Z):
    g = ss(-.06, .04, Y + .03 * np.sin(30 * Z)) * ss(.22, .3, Z); return face_shih(mix(C(.83, .815, .78) * np.ones_like(c), C(.36, .39, .45), g) * soft(np.where(Y < -.2, np.clip(D, .8, 1.15), D), .6), c, L, sx, X, Y, Z, .81)
def samoyed(c, D, L, sx, X, Y, Z):
    f = (Y < -.42) * 1.; keep = np.maximum(np.maximum(spot(sx, Z, .058, .806, .03, .03), spot(sx, Z, -.058, .806, .03, .03)) * (1 - ss(.22, .38, L)), spot(sx, Z, 0, .752, .036, .034) * (1 - ss(.35, .6, L))) * f
    mouth = (X < .105) * (Z < .725) * (Z > .642) * (Y < -.4) * np.maximum(1 - ss(.3, .55, L), ss(.05, .14, np.minimum(c[..., 0], c[..., 2]) - c[..., 1])); o = C(.84, .825, .79) * soft(np.clip(D, .72, 1.15), .9)
    ear = (Z > .86) * (X > .05) * (Y < -.36) * (1 - ss(.15, .3, L)); o = mix(o, C(.82, .66, .62), ear * .8); o = mix(o, c * C(1.1, .85, .72), np.clip(mouth, 0, 1) * 1.); return mix(o, c, np.clip(keep, 0, 1))
def poodle(c, D, L, sx, X, Y, Z):
    o = mix(C(.9, .7, .48) * np.ones_like(c), C(.8, .56, .34), ss(.12, .15, X) * ss(.7, .76, Z) * (Y < -.25)) * soft(D, .5) * (1 + .15 * curl(sx, Y, Z, 60))[..., None]; return nose_long(o, c, L, sx, X, Y, Z)
def nose_long(o, c, L, sx, X, Y, Z):
    f = (Y < -.5) * 1.; m = np.maximum(spot(sx, Z, 0, .826, .021, .017), .75 * spot(sx, Z, 0, .795, .004, .02)); e = np.maximum(spot(sx, Z, .061, .855, .014, .015), spot(sx, Z, -.061, .855, .014, .015)); return mix(o, C(.05, .035, .035), np.maximum(m, e) * f)
def cocker(c, D, L, sx, X, Y, Z):
    o = mix(C(.76, .47, .22) * np.ones_like(c), C(.6, .33, .13), ss(.12, .15, X) * ss(.66, .74, Z) * (Y < -.25)); o = mix(o, C(.88, .66, .4), (1 - ss(.12, .34, Z)) * .7); return nose_long(o * soft(D, 1.3), c, L, sx, X, Y, Z)
def basset(c, D, L, sx, X, Y, Z):
    w = C(.86, .84, .79); tan = C(.62, .35, .16); blk = C(.13, .11, .1); o = tan * np.ones_like(c); body = Y > -.4
    n = .022 * np.sin(9 * Y + 14 * sx + 2) + .012 * np.sin(23 * Y - 31 * sx); o = mix(o, blk, ss(.52, .58, Z + n) * ss(-.3, -.22, Y) * (1 - ss(.42, .5, Y)) * body); o = mix(o, w, (1 - ss(.34, .4, Z + n)) * 1.); o = mix(o, w, (1 - ss(-.42, -.34, Y)) * (1 - ss(.6, .68, Z)) * (X < .16))
    o = mix(o, w, (1 - ss(.018, .032, X - .05 * ss(-.75, -.85, Y))) * (Y < -.52) * ss(.62, .68, Z)); o = mix(o, w, ss(.95, 1.0, Y)); return mix(o * soft(D, 1.), C(.06, .045, .045), (1 - ss(.1, .17, L)) * (Y < -.95) * 1.)
def chihuahua(c, D, L, sx, X, Y, Z):
    w = C(.87, .83, .76); tan = C(.83, .6, .38); o = tan * np.ones_like(c); o = mix(o, w, (1 - ss(.42, .54, Z + .02 * np.sin(20 * Y))) * 1.); o = mix(o, w, (1 - ss(-.32, -.24, Y)) * (1 - ss(.72, .8, Z)))
    o = mix(o, w, (Y < -.44) * (1 - ss(.85, .88, Z)) * 1.); o = mix(o, w, (1 - ss(.01, .022, X)) * ss(.86, .9, Z) * (Y < -.34)); o = mix(o, C(.78, .55, .5), ss(.09, .12, X) * ss(.84, .88, Z) * ss(.03, .08, c[..., 0] - c[..., 1]))
    keep = np.maximum(spot(X, Z, .062, .897, .036, .032), spot(sx, Z, 0, .872, .03, .026)) * (Y < -.36) * (1 - ss(.24, .42, L)); keep = np.maximum(keep, .7 * (Y < -.42) * (Z < .845) * (1 - ss(.25, .4, L))); return mix(o * soft(D, .9), c, keep)
def schnauzer(c, D, L, sx, X, Y, Z): g = L[..., None] * C(1., 1., 1.02); lo = (1 - ss(.1, .22, Z)); return mix(np.clip(g * 1.08, .05, .86), C(.72, .71, .69) * soft(D, .8), lo)
def pug(c, D, L, sx, X, Y, Z):
    return mix(c, C(.78, .62, .42) * soft(D, .4), (X < .08) * (Y > .1) * (Y < .52) * (Z < .56) * 1.)
COAT = dict(maltese=maltese, bichon=bichon, yorkie=yorkie, sheepdog=sheepdog, samoyed=samoyed, poodle=poodle, cocker=cocker, basset=basset, chihuahua=chihuahua, schnauzer=schnauzer, pug=pug)
