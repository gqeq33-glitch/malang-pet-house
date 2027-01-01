"""Meshy에서 받은 GLB를 cute_dog.py가 읽는 바탕 모델로 줄인다. Blender 없이 Python(numpy, Pillow)만 쓴다.
실행: python tools/ai3d/slim_dog.py <품종> [--tris 14000] [--turn 각도]
  tools/ai3d/inbox/dog_<품종>.glb → tools/ai3d/cute/<품종>_src.glb (키 1.45, 발이 바닥, 얼굴은 +z, 그림 1024)
줄이는 법: 모양이 가장 덜 달라지는 점부터 이웃 점에 합친다(QEM, 반쪽 모서리 합치기). 그림 이음선은 이음선을 따라서만 합쳐 그림이 어긋나지 않는다."""
import sys, os, io, json, struct, heapq, math
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); A = sys.argv[1:]
def opt(n, d): return float(A.pop(A.index(n) + 1)) if n in A else d
NT = int(opt('--tris', 14000)); TURN = opt('--turn', 0); BREED = A[0]
raw = open(os.path.join(HERE, 'inbox', f'dog_{BREED}.glb'), 'rb').read(); jl = struct.unpack('<I', raw[12:16])[0]; js = json.loads(raw[20:20 + jl]); BIN = raw[28 + jl:]
CT = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
def acc(i):
    a = js['accessors'][i]; v = js['bufferViews'][a['bufferView']]; n = NC[a['type']]; assert v.get('byteStride', 0) in (0, n * np.dtype(CT[a['componentType']]).itemsize)
    return np.frombuffer(BIN, CT[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], n).copy()
def world(i, m, out):
    n = js['nodes'][i]; l = np.eye(4)
    if 'matrix' in n: l = np.array(n['matrix'], float).reshape(4, 4).T
    else:
        x, y, z, w = n.get('rotation', (0, 0, 0, 1)); r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]); l[:3, :3] = r * np.array(n.get('scale', (1, 1, 1))); l[:3, 3] = n.get('translation', (0, 0, 0))
    m = m @ l
    if 'mesh' in n: out.append((n['mesh'], m))
    for c in n.get('children', []): world(c, m, out)
ms = []; [world(i, np.eye(4), ms) for i in js['scenes'][js.get('scene', 0)]['nodes']]; assert len(ms) == 1 and len(js['meshes'][ms[0][0]]['primitives']) == 1, '메시가 하나여야 해요'
pr = js['meshes'][ms[0][0]]['primitives'][0]; M = ms[0][1]; P = acc(pr['attributes']['POSITION']).astype(float) @ M[:3, :3].T + M[:3, 3]; UV = acc(pr['attributes']['TEXCOORD_0']).astype(float); I = acc(pr['indices']).reshape(-1, 3).astype(int)
a = math.radians(TURN); P = P @ np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]).T; lo, hi = P.min(0), P.max(0); P = (P - ((lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2)) * 1.45 / (hi[1] - lo[1])
# 같은 자리 점은 하나로(w), 모서리마다의 그림 자리는 원래 점 번호(c)로 둔다
_, w = np.unique(np.round(P, 5), axis=0, return_inverse=True); w = w.ravel(); n = w.max() + 1; V = np.zeros((n, 3)); V[w] = P; F = w[I]; ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0]); F, C = F[ok], I[ok]; n0 = len(F)
fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); ar = np.linalg.norm(fn, axis=1); nr = fn / ar[:, None].clip(1e-12); pl = np.concatenate([nr, -(nr * V[F[:, 0]]).sum(1)[:, None]], 1); K = pl[:, :, None] * pl[:, None, :] * ar[:, None, None]; Q = np.zeros((n, 4, 4)); [np.add.at(Q, F[:, k], K) for k in range(3)]
iu = np.triu_indices(4); Q = (Q[:, iu[0], iu[1]] * np.where(iu[0] == iu[1], 1, 2)).tolist(); V = V.tolist(); F = F.tolist(); C = C.tolist(); vf = [set() for _ in range(n)]
for t, f in enumerate(F): [vf[v].add(t) for v in f]
ver = [0] * n; dead = bytearray(len(F))
def cost(u, v):
    q = Q[u]; r = Q[v]; x, y, z = V[v]; e = (x * x, x * y, x * z, x, y * y, y * z, y, z * z, z, 1); a = V[u]; d = (a[0] - x) ** 2 + (a[1] - y) ** 2 + (a[2] - z) ** 2
    return sum((i + j) * k for i, j, k in zip(q, r, e)) + 2e-7 * d
def nbr(u): return {v for t in vf[u] for v in F[t] if v != u}
heap = [(cost(u, v), u, v, 0, 0) for u in range(n) for v in nbr(u)]; heapq.heapify(heap); left = len(F)
def crs(a, b, c): ux, uy, uz = b[0] - a[0], b[1] - a[1], b[2] - a[2]; vx, vy, vz = c[0] - a[0], c[1] - a[1], c[2] - a[2]; return (uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx)
while left > NT and heap:
    c, u, v, a, b = heapq.heappop(heap)
    if ver[u] != a or ver[v] != b or not vf[u] or not vf[v]: continue
    both = vf[u] & vf[v]
    if len(both) != 2 or len(nbr(u) & nbr(v)) != 2: continue   # 구멍 가장자리·겹친 면은 건드리지 않는다
    mp, good = {}, True
    for t in both: cu, cv = C[t][F[t].index(u)], C[t][F[t].index(v)]; good &= mp.setdefault(cu, cv) == cv
    rest = vf[u] - both
    if not good or any(C[t][F[t].index(u)] not in mp for t in rest): continue
    for t in rest:   # 면이 뒤집히거나 바늘처럼 가늘어지면 안 합친다
        f = F[t]; p = [V[i] for i in f]; o = crs(*p); p[f.index(u)] = V[v]; m = crs(*p); lo_, lm = math.hypot(*o), math.hypot(*m); e = max(math.dist(p[0], p[1]), math.dist(p[1], p[2]), math.dist(p[2], p[0]))
        if lm < .06 * e * e or sum(x * y for x, y in zip(o, m)) < .5 * lo_ * lm: good = False; break
    if not good: continue
    for t in both:
        dead[t] = 1; left -= 1
        for i in F[t]: vf[i].discard(t)
    for t in rest: k = F[t].index(u); F[t][k] = v; C[t][k] = mp[C[t][k]]; vf[v].add(t)
    vf[u].clear(); Q[v] = [i + j for i, j in zip(Q[u], Q[v])]; ver[u] += 1; ver[v] += 1
    for x in nbr(v): heapq.heappush(heap, (cost(v, x), v, x, ver[v], ver[x])); heapq.heappush(heap, (cost(x, v), x, v, ver[x], ver[v]))
keep = [t for t in range(len(F)) if not dead[t]]; F, C, V = np.array(F)[keep], np.array(C)[keep], np.array(V)
fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V); [np.add.at(N, F[:, k], fn) for k in range(3)]; N /= np.linalg.norm(N, axis=1, keepdims=True).clip(1e-12)
u, fi, inv = np.unique(C.ravel(), return_index=True, return_inverse=True); vi = F.ravel()[fi]; inv = inv.ravel()
mt = js['materials'][pr['material']]; im = js['images'][js['textures'][mt['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; v = js['bufferViews'][im['bufferView']]; T = Image.open(io.BytesIO(BIN[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB'); sz = T.size; f = io.BytesIO(); T.resize((1024, 1024), Image.LANCZOS).save(f, 'JPEG', quality=92)
G = dict(asset=dict(version='2.0', generator='malang slim_dog.py'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name=BREED)], meshes=[dict(primitives=[dict(attributes=dict(POSITION=0, NORMAL=1, TEXCOORD_0=2), indices=3, material=0)])], materials=[dict(name='ai_' + BREED, pbrMetallicRoughness=dict(metallicFactor=0, baseColorTexture=dict(index=0)))], textures=[dict(source=0)], images=[dict(mimeType='image/jpeg', bufferView=4)], accessors=[], bufferViews=[]); buf = bytearray()
for d, ct, ty in ((V[vi], 5126, 'VEC3'), (N[vi], 5126, 'VEC3'), (UV[u], 5126, 'VEC2'), (inv, 5123, 'SCALAR'), (f.getvalue(), 0, 0)):
    b = d if not ct else np.ascontiguousarray(d, CT[ct]).tobytes(); G['bufferViews'].append(dict(buffer=0, byteOffset=len(buf), byteLength=len(b)))
    if ct:
        G['accessors'].append(dict(bufferView=len(G['bufferViews']) - 1, componentType=ct, count=len(d), type=ty))
        if len(G['accessors']) == 1: G['accessors'][0].update(min=d.min(0).tolist(), max=d.max(0).tolist())
    buf += b; buf += b'\0' * (-len(buf) % 4)
G['buffers'] = [dict(byteLength=len(buf))]; j = json.dumps(G, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); o = os.path.join(HERE, 'cute', BREED + '_src.glb')
open(o, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(buf)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
print(BREED, n0, '→', len(F), '면, 점', len(u), '그림', sz, os.path.getsize(o), 'bytes, 크기', np.ptp(V[vi], 0).round(3))
