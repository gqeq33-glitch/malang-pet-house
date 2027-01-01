"""짧은 털 바탕에 긴 털 가닥을 심는다 (cute_dog.py가 부른다. 치수는 cute_own.py의 fur).
가닥 하나 = 끝이 뾰족한 잎 모양. 뿌리가 박힌 자리의 뼈 무게를 그대로 받아서 어떤 자세에서도 떨어지거나 늘어나지 않는다.
fur 한 줄: at(x, y, z, n) 심을 자리(바탕 좌표) · flow(x, y, z) 눕는 방향 · L 길이 · w 너비 · gap 사이 간격 · lift 몸에서 뜨는 정도 · drop 끝이 처지는 정도 · thick 옆에서 봐도 선처럼 얇아지지 않게 접는 정도 · tip (끝 색, 섞는 정도)"""
import numpy as np
unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True).clip(1e-9)
ROWS = ((0, .85, .0), (.34, 1, .2), (.7, .58, .13))   # (길이 자리, 너비, 등줄기 높이)
def swatch(tex, free, n, w=16, h=40):   # 그림에서 비어 있는 자리 n칸을 찾는다 (털 그림과 6점 띄운다)
    for _ in range(6): free = free & np.roll(free, 1, 0) & np.roll(free, -1, 0) & np.roll(free, 1, 1) & np.roll(free, -1, 1)
    H, W = free.shape; s = np.pad(np.cumsum(np.cumsum(~free, 0), 1), ((1, 0), (1, 0))); out = []
    for y in range(0, H - h, 4):
        x = 0
        while x + w <= W:
            if s[y + h, x + w] - s[y, x + w] - s[y + h, x] + s[y, x] == 0 and not any(abs(y - b) < h and abs(x - a) < w for a, b in out): out.append((x, y)); x += w
            else: x += 4
            if len(out) == n: return out
    raise SystemExit('빈 자리가 모자람 %d/%d' % (len(out), n))
def grow(fur, src, pos, nor, tri, tex, uv, free, seed=5):
    """src: 바탕 좌표, pos·nor: 다듬은 자리와 방향, uv: 그림 자리 → 새 점들 (자리, 방향, 그림 자리, 뿌리 점 번호, 삼각형)"""
    rng = np.random.default_rng(seed); a = np.linalg.norm(np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]]), axis=1); locks = []
    for f in fur:
        c, n = src[tri].mean(1), unit(nor[tri].sum(1)); k = np.where(f['at'](*c.T, n) & (a > 1e-9))[0]; q = rng.choice(k, 9000, p=a[k] / a[k].sum()); b = rng.dirichlet((1, 1, 1), 9000); p = (pos[tri[q]] * b[..., None]).sum(1); keep = []
        for i in range(len(q)):
            if not keep or ((p[keep] - p[i]) ** 2).sum(1).min() > f['gap'] ** 2: keep.append(i)
        for i in keep: s = (src[tri[q[i]]] * b[i][:, None]).sum(0); locks.append((p[i], n[q[i]], unit(np.array(f['flow'](*s), float)), tri[q[i]][np.argmax(b[i])], f, rng.random(3), uv[tri[q[i]]].mean(0)))
        print('긴 털', f['name'], len(keep))
    H, W = tex.shape[:2]; px = lambda q: tex[np.clip((q[:, 1] * H).astype(int), 0, H - 1), np.clip((q[:, 0] * W).astype(int), 0, W - 1)]; base = px(np.array([l[6] for l in locks])); wh = (.14 - np.ptp(base, 1)).clip(0, .1)[:, None] * 10; lu = base.mean(1, keepdims=True); base = base * (1 - wh) + np.array([1.05, 1, .93]) * lu.clip(.86, .94) * wh   # 잿빛으로 보이던 흰 털을 따뜻하게
    mix = np.array([l[4]['tip'][1] for l in locks])[:, None]; tipc = base * (1 - mix) + np.array([l[4]['tip'][0] for l in locks]) * mix
    pal = np.concatenate([base, tipc], 1); cen = pal[rng.choice(len(pal), 20, False)]   # 비슷한 색끼리 20칸으로 묶는다
    for _ in range(25):
        g = ((pal[:, None] - cen[None]) ** 2).sum(2).argmin(1); cen = np.array([pal[g == i].mean(0) if (g == i).any() else cen[i] for i in range(20)])
    tex = tex.copy(); sw = swatch(tex, free, 20)
    for (x, y), c in zip(sw, cen):
        t = (np.arange(40) / 39)[:, None, None]; s = np.arange(16)[None, :, None] / 15 * 2 - 1; col = c[:3] * (1 - t ** .8) + c[3:] * t ** .8
        tex[y:y + 40, x:x + 16] = (col * (.93 + .07 * t) * (1 - .05 * np.abs(s) - .035 * np.cos(s * 12.5) * (.4 + t))).clip(0, 1)
    V, N, U, R, T = [], [], [], [], []
    for (p, n, fl, root, f, r, _), gi in zip(locks, g):
        L, w = f['L'] * (.8 + .4 * r[0]), f['w'] * (.85 + .3 * r[1]); d = unit(fl - n * min(0, fl @ n) + n * f['lift']); side = unit(np.cross(d, n)); d = unit(d + side * (r[2] - .5) * .3); side = unit(np.cross(d, n)); up = np.cross(side, d); k = sum(map(len, V)); v, m, u = [], [], []; x0, y0 = sw[gi]
        at = lambda t: p - n * .016 + L * (d * t + np.array([0, -1, 0]) * f['drop'] * t * t + up * .1 * np.sin(np.pi * t))
        for t, ww, hh in ROWS:
            c = at(t)
            for s in (-1, 0, 1): v.append(c + side * s * w * ww / 2 + up * hh * w * (f.get('thick', 1) if s == 0 else 1 - f.get('thick', 1))); m.append(unit(n + up * .35 + side * s * .22)); u.append(((x0 + 8 + s * 6) / W, (y0 + 2 + t * 36) / H))
        v.append(at(1)); m.append(unit(n + up * .35)); u.append(((x0 + 8) / W, (y0 + 38) / H))
        for i in range(2):
            for j in (0, 1): e = k + i * 3 + j; T += [(e, e + 1, e + 3), (e + 1, e + 4, e + 3)]
        T += [(k + 6, k + 7, k + 9), (k + 7, k + 8, k + 9)]; V.append(v); N.append(m); U.append(u); R += [root] * 10
    return np.concatenate(V), np.concatenate(N), np.concatenate(U), np.array(R), np.array(T), tex
