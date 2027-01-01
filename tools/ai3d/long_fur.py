"""짧은 털 바탕을 긴 털로 바꾼다 (cute_dog.py가 부른다. 장모 치와와 나비).
조각을 붙이지 않는다. 몸 표면 자체를 부풀리고(puff) 털 뭉치의 결을 그림에 새긴다(coat). 그래서 어떤 자세에서도 털이 떨어지지 않는다.
꼬리만 가운데 줄을 따라 깃털 꼬리 모양의 부드러운 덩어리를 새로 만들어 예전 꼬리를 감싼다(tail).
좌표는 바탕 좌표: x 옆, y 위, z 앞."""
import numpy as np
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, dtype=float) - a) / (b - a), 0, 1))
CREAM = np.array([1., .93, .81])
def tufts(u, v, W, L):   # 어긋나게 겹친 털 뭉치: 끝으로 갈수록 도톰하고 가운데가 뾰족하다 (0~1)
    o = []
    for k in (0, .5):
        q = u / W + k + .18 * np.sin(v / L * 2.1 + k * 9); t = np.abs(q - np.floor(q) - .5) * 2; r = v / L + k + .5 * t ** 1.4 + .3 * np.sin(np.floor(q) * 12.99 + k); s = r - np.floor(r); o.append(s * (1 - .55 * t * t) * ss(1, .8, s))
    return np.maximum(*o)
def frame(p):   # 몸을 앞가슴에서 옆구리로 감는 자리 u, 털이 흐르는 쪽 v
    x, y, z = p.T; zf, R = .22, .17; u = np.where(z > zf, R * np.arctan2(np.abs(x), np.maximum(z - zf, 1e-6)), R * np.pi / 2 + zf - z); k = ss(.18, .42, u); return u + .6 * y * k + .013 * (x < 0), -y * (1 + .1 * k) + .25 * u * k
def line(z): return .47 + (.46 - z) * .09 / .31   # 턱 밑과 목덜미를 잇는 머리·몸 경계
def body(p):   # 몸 털이 나는 세기
    x, y, z = p.T; return ss(.12, .25, y) * (1 - ss(line(z) - .07, line(z) + .07, y)) * ss(.56, .47, z) * ss(-.42, -.3, z)
def cheek(p): x, y, z = p.T; return ss(.02, .1, z) * ss(.4, .28, z) * ss(.42, .52, y) * ss(.72, .58, y) * ss(.1, .22, np.abs(x)) * (np.abs(x) < .4)   # 볼 뒤
def finer(P, N, UV, I, size=.031):   # 털이 나는 곳의 큰 면을 잘게 나눈다 (결이 뭉개지지 않게)
    m = (body(P) > .15) | (cheek(P) > .2)
    for _ in range(2):
        E = np.sort(np.stack([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]], 1), 2); e, inv = np.unique(E.reshape(-1, 2), axis=0, return_inverse=True); cut = m[e].all(1) & (np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1) > size); idx = np.full(len(e), -1); idx[cut] = len(P) + np.arange(cut.sum()); q = e[cut]
        P, N, UV, m = [np.concatenate([a, (a[q[:, 0]] + a[q[:, 1]]) / 2]) for a in (P, N, UV)] + [np.concatenate([m, np.ones(len(q), bool)])]; k = idx[inv.ravel()].reshape(-1, 3); T = []
        for t, c in zip(I, k):
            n = (c >= 0).sum()
            if n == 0: T.append(t); continue
            if n == 3: T += [(t[0], c[0], c[2]), (c[0], t[1], c[1]), (c[2], c[1], t[2]), (c[0], c[1], c[2])]; continue
            r = int(np.argmax(c >= 0)) if n == 1 else (int(np.argmin(c >= 0)) + 1) % 3; t, c = np.roll(t, -r), np.roll(c, -r)   # 나눌 변이 앞에 오게 돌린다
            T += [(t[0], c[0], t[2]), (c[0], t[1], t[2])] if n == 1 else [(c[0], t[1], c[1]), (t[0], c[0], c[1]), (t[0], c[1], t[2])]
        I = np.array(T)
    return P, N, UV, I
def puff(p, n):   # 점마다 움직일 거리
    x, y, z = p.T; m, (u, v) = body(p), frame(p); h = tufts(u, v, .095, .24); hz = np.hypot(n[:, 0], n[:, 2]); front = ss(.16, .34, z); o = n * [1, .25, 1]
    d = o * (m * (.014 + .046 * hz + .066 * front * hz + (.046 - .012 * front) * (h - .35) * (.12 + hz)))[:, None]; hem = m * ss(.36, .22, y) * ss(.5, .1, n[:, 1]); d[:, 1] -= hem * (.014 + .125 * h ** 1.5 * (1 + .5 * front))
    leg = ss(.07, .14, y) * ss(.34, .24, y) * ss(-.2, -.7, n[:, 2]); d[:, 2] -= leg * (.018 + .03 * h); d[:, 1] -= leg * .015 * h
    c = cheek(p); d += n * (c * (.012 + .03 * tufts(u, v, .09, .15)))[:, None]
    e = ss(.33, .4, np.abs(x)) * ss(.82, .88, y) * ss(1.2, 1.02, y) * ss(.3, .9, n[:, 0] * np.sign(x) - .3 * n[:, 1]) * (z < .25); q = .5 + .5 * np.sin(y * 150); d[:, 0] += np.sign(x) * e * (.02 + .045 * q); d[:, 1] -= e * (.03 + .06 * q)   # 귀 바깥 아래 가장자리의 장식털을 늘인다
    return d
def strand(u, v): return np.sin(u * 420 + 5 * np.sin(v * 23)) * .6 + np.sin(u * 270 - 4 * np.sin(v * 17 + 1)) * .4
def coat(p, c):   # 그림에 털 결과 뭉치 그늘을 넣는다
    x, y, z = p.T; u, v = frame(p); h = tufts(u, v, .095, .24); m = np.maximum(body(p), .8 * cheek(p)); back = ss(.3, .1, z) * ss(.45, .55, y) * ss(1., .7, y) * .35; m = np.maximum(m, back)
    o = c * (1 + m * (.17 * (h - .45) + .028 * strand(u, v)))[:, None]; tip = (m * ss(.5, .95, h) * .38)[:, None]; o = o * (1 - tip) + CREAM * np.clip(c.max(1, keepdims=True) * 1.04, 0, 1) * tip
    g = (ss(.14, .04, np.ptp(c, 1)) * ss(.45, .65, c.mean(1)) * ((y > .84) & (np.abs(x) > .25) & (z < .25) | (z < -.35)) * .75 + m * .5 * ss(.16, .05, np.ptp(c, 1)) * ss(.3, .5, c.mean(1)))[:, None].clip(0, .8); return (o * (1 - g) + CREAM * g).clip(0, 1)   # 잿빛 장식털은 크림색으로
def tail(TL, nu=30, nv=34):   # 깃털 꼬리 (TL: 가운데 줄 (z, y)) → 점(바탕 좌표), 그림 자리 0~1, 삼각형
    TL = np.asarray(TL, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(TL, axis=0).T))]; s /= s[-1]; t = np.linspace(0, 1, nv); f = np.linspace(0, 1, 200); c = np.stack([np.interp(f, s, TL[:, i]) for i in (0, 1)], 1)
    for _ in range(60): c[1:-1] = (c[:-2] + c[2:] + 2 * c[1:-1]) / 4
    c = np.stack([np.interp(t, f, c[:, i]) for i in (0, 1)], 1); d = np.gradient(c, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); out = np.stack([-d[:, 1], d[:, 0]], 1)   # 휘어진 바깥쪽
    r = .045 + .132 * ss(.13, .5, t); r = r * np.where(t > .5, (1 - ((t.clip(.5) - .5) / .5) ** 1.7), 1).clip(.03); V, U = [], []
    for i in range(nv):
        a = np.arange(nu + 1) / nu * 2 * np.pi; h = tufts(np.abs(a - np.pi) * .5 / (2 * np.pi), np.full(nu + 1, t[i] * .85), .083, .3); k = r[i] * (1 + .55 * (h - .4) * ss(.05, .25, t[i])); o = k * np.cos(a) * 1.15 + r[i] * .28 * ss(.05, .3, t[i])
        V.append(np.stack([k * np.sin(a) * .74, c[i, 1] + out[i, 1] * o, c[i, 0] + out[i, 0] * o], 1)); U.append(np.stack([np.abs(a / np.pi - 1), np.full(nu + 1, t[i])], 1))
    T = [(i * (nu + 1) + j + a, i * (nu + 1) + j + b, i * (nu + 1) + j + e) for i in range(nv - 1) for j in range(nu) for a, b, e in ((0, 1, nu + 1), (1, nu + 2, nu + 1))]; return np.concatenate(V), np.concatenate(U), np.array(T), t
def tail_paint(w, h, root):   # 꼬리 그림(좌우가 같아 반쪽만, 왼쪽 끝이 안쪽): 뿌리는 몸 색, 바깥은 크림색
    u, t = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h); w_ = u * .25; k = tufts(w_, t * .85, .083, .3); s = strand(w_, t * .85); m = (.2 + .7 * ss(.1, .6, t) * (.55 + .45 * (1 - ss(.1, .9, u))))[..., None]; c = root * (1 - m) + CREAM * m; return (c * (1 + .15 * (k - .5) + .03 * s)[..., None]).clip(0, 1)
def room(used, w, h):   # 그림에서 비어 있는 네모 자리
    H, W = used.shape; s = np.pad(np.cumsum(np.cumsum(used, 0), 1), ((1, 0), (1, 0))); f = s[h:, w:] - s[:-h, w:] - s[h:, :-w] + s[:-h, :-w]; y, x = np.where(f == 0)
    return (int(x[0]), int(y[0])) if len(x) else None
