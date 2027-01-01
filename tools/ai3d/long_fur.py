"""짧은 털 바탕을 긴 털로 바꾼다 (cute_dog.py가 부른다. 장모 치와와 나비).
조각을 붙이지 않는다. 몸 표면 자체를 둥글고 매끈하게 부풀리고(puff), 털 가닥 느낌은 그림의 부드러운 색과 결로만 낸다(coat). 모양에 가닥을 새기면 끝이 찢어진 천처럼 보인다.
바탕 모델의 귀 테두리에 있던 뾰족한 털 조각은 다듬어도 지저분해서, 귀는 깨끗한 곡면으로 새로 만들어 갈아 끼운다(ears). 그래서 어떤 자세에서도 털이 떨어지지 않는다.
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
    x, y, z = p.T; return ss(.1, .34, y) * (1 - ss(line(z) - .07, line(z) + .07, y)) * ss(.56, .47, z) * ss(-.42, -.3, z)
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
def up(p): return (np.abs(p[:, 0]) - .28) * .504 + (p[:, 1] - .94) * .864   # 귀 뿌리에서 끝 쪽으로 잰 거리 (머리는 .085 아래)
def trim(P, N, UV, I, tan):   # 예전 귀를 머리 면으로 눕힌다: 귀의 점들을 둘레 머리 면이 잇는 부드러운 막 위로 옮긴다 (잘라내면 구멍이 난다)
    _, w = np.unique(np.round(P, 5), axis=0, return_inverse=True); w = w.ravel(); n = w.max() + 1; Q = np.zeros((n, 3)); Q[w] = P; T = w[I]; E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); E = np.unique(np.sort(E[E[:, 0] != E[:, 1]], 1), axis=0)
    ax = np.abs(Q[:, 0]); f = (up(Q) > .05) & (Q[:, 2] < .22) | (ax > .3) & (Q[:, 1] > .82) & (Q[:, 2] < .2) | (ax > .12) & (Q[:, 1] > 1.) & (Q[:, 2] < .2)
    for _ in range(2): h = f.copy(); h[E[f[E[:, 0]], 1]] = 1; h[E[f[E[:, 1]], 0]] = 1; f = h
    M = np.where(f)[0]; ix = np.full(n, -1); ix[M] = np.arange(len(M)); E = np.concatenate([E, E[:, ::-1]]); E2 = E; E = E[f[E[:, 0]]]; A = np.zeros((len(M), len(M))); B = np.zeros((len(M), 3)); i, j = ix[E[:, 0]], ix[E[:, 1]]; A[np.arange(len(M)), np.arange(len(M))] = np.bincount(i, minlength=len(M))
    k = j >= 0; A[i[k], j[k]] -= 1; np.add.at(B, i[~k], Q[E[~k, 1]]); Q[M] = np.linalg.solve(A, B); g = f.astype(float); deg = np.bincount(E2[:, 0], minlength=n).clip(1)[:, None]
    def mean(v): o = np.zeros_like(v); np.add.at(o, E2[:, 0], v[E2[:, 1]]); return o / deg
    for _ in range(7): h = np.zeros(n); np.maximum.at(h, E2[:, 0], g[E2[:, 1]]); g = np.maximum(g, h * .86)   # 이음매 둘레를 넓게 골라 턱이 지지 않게
    g = (g * (Q[:, 2] < .42))[:, None]
    for _ in range(40):
        for q in (.5, -.5): Q = Q + g * q * (mean(Q) - Q)
        Q += g * .12 * (mean(Q) - Q)
    print('눕힌 귀 점', len(M)); P = Q[w]
    c = f[T].all(1); J = I[c]; J = np.arange(J.size).reshape(-1, 3) + len(P); I = np.concatenate([I[~c], J]); o = np.where(c)[0]; o = T[o].ravel(); N0 = np.zeros((n, 3)); N0[w] = N   # 누운 면은 그림 자리를 비워 둔다(나중에 새 귀 뒤쪽의 털색 한 점) → 예전 귀가 쓰던 그림 자리가 빈다
    return np.concatenate([P, Q[o]]), np.concatenate([N, N0[o]]), np.concatenate([UV, np.tile(tan, (len(o), 1))]), I
def ears(nu=24, nv=18):   # 새 귀 두 짝: 얇은 잎 모양을 오목하게 → 점, 그림 자리, 삼각형, 쪽(-1/1)
    A, X, Y = np.array([.25, .915]), np.array([.864, -.504]), np.array([.504, .864]); q = (1 - (1 - np.linspace(0, 1, nv)) ** 1.5) * 1.16 - .16; a = np.arange(nu + 1) / nu * 2 * np.pi; V, U = [], []
    for v in q:
        w = .176 * (.9 + .1 * ss(-.1, .25, v)) * (1 - min(max(v, 0) ** 1.9, .9985)) ** .68; t = np.cos(a); cup = .085 * (w / .176) * (1 - t * t); zm = .125 + .045 * v - cup + .07 * ss(.22, -.1, v); th = .013 * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .7 * (w / .176) ** .5
        xy = A + Y * v * .565 + X * (t * w * np.where(t > 0, 1 - .5 * ss(.42, -.12, v), 1.06) + .02 * np.sin(np.pi * max(v, 0)))[:, None]; V.append(np.stack([xy[:, 0], xy[:, 1], zm + th], 1)); U.append(np.stack([a / (2 * np.pi), np.full(nu + 1, (v + .16) / 1.16)], 1))
    T = np.array([(i * (nu + 1) + j + a_, i * (nu + 1) + j + b_, i * (nu + 1) + j + c_) for i in range(nv - 1) for j in range(nu) for a_, b_, c_ in ((0, 1, nu + 1), (1, nu + 2, nu + 1))]); V, U = np.concatenate(V), np.concatenate(U); return np.concatenate([V * (-1, 1, 1), V]), np.concatenate([U, U]), np.concatenate([T, T[:, ::-1] + len(V)]), np.r_[-np.ones(len(V)), np.ones(len(V))]
def ear_paint(w, h, tan):   # 귀 그림: 왼쪽 반은 안쪽(분홍), 오른쪽 반은 뒤쪽(털색)
    u, v = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h); v = v * 1.16 - .16; t = np.abs(np.cos(u * 2 * np.pi)); s = strand(u * .35, v * .5)[..., None]; rim = tan * .6 + CREAM * .4; back = tan * (1 + .01 * s)
    pink = (ss(.93, .62, t) * ss(.98, .78, v) * ss(.0, .3, v))[..., None]; fl = (ss(.5, .12, v + .09 * np.sin(u * 95)) * ss(.9, .5, t) * .8)[..., None]; f = rim * (1 - pink) + np.array([1., .715, .72]) * pink; f = f * (1 - fl) + CREAM * fl; k = ss(.47, .5, u)[..., None] * ss(1.0, .985, u)[..., None]; return (f * (1 - k) + back * k).clip(0, 1)
def puff(p, n):   # 점마다 움직일 거리: 가닥 없이 둥근 부피만
    x, y, z = p.T; m = body(p); hz = np.hypot(n[:, 0], n[:, 2]); front = ss(.16, .34, z); low = ss(.44, .28, y)
    d = n * [1, .25, 1] * (m * (.016 + .04 * hz + .05 * front * hz + .006 * low * hz))[:, None]; d[:, 1] -= m * ss(.38, .2, y) * ss(.5, .1, n[:, 1]) * (.016 + .006 * front)
    d[:, 2] -= ss(.07, .14, y) * ss(.34, .24, y) * ss(-.2, -.7, n[:, 2]) * .024
    return d + n * (cheek(p) * .024)[:, None]
def soft(u, v, W, L): return sum(tufts(u + a * W, v + b * L, W, L) for a, b in ((0, 0), (.12, .05), (-.12, .05), (0, .1), (0, -.06))) / 5   # 가장자리가 번진 털 뭉치
def strand(u, v): return np.sin(u * 420 + 5 * np.sin(v * 23)) * .6 + np.sin(u * 270 - 4 * np.sin(v * 17 + 1)) * .4
def coat(p, c):   # 그림에 털 결과 뭉치 그늘을 넣는다
    x, y, z = p.T; u, v = frame(p); h = soft(u, v, .095, .24); m = np.maximum(body(p), .8 * cheek(p)); back = ss(.3, .1, z) * ss(.45, .55, y) * ss(1., .7, y) * .35; m = np.maximum(m, back)
    o = c * (1 + m * (.1 * (h - .45) + .026 * strand(u, v)))[:, None]; tip = (m * ss(.35, .95, h) * .3)[:, None]; o = o * (1 - tip) + CREAM * np.clip(c.max(1, keepdims=True) * 1.04, 0, 1) * tip
    g = (ss(.14, .04, np.ptp(c, 1)) * ss(.45, .65, c.mean(1)) * ((y > .84) & (np.abs(x) > .25) & (z < .25) | (z < -.35)) * .75 + m * .5 * ss(.16, .05, np.ptp(c, 1)) * ss(.3, .5, c.mean(1)))[:, None].clip(0, .8); o = (o * (1 - g) + CREAM * g).clip(0, 1); r = (ss(.7, .88, y) * ss(.34, .2, z))[:, None]; t = np.median(c[(np.abs(x) > .14) & (y > .84) & (z < .22) & (np.ptp(c, 1) > .2)], 0); return o * (1 - r) + t * r   # 잿빛 장식털은 크림색으로
def tail(TL, nu=30, nv=34):   # 깃털 꼬리 (TL: 가운데 줄 (z, y)) → 점(바탕 좌표), 그림 자리 0~1, 삼각형
    TL = np.asarray(TL, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(TL, axis=0).T))]; s /= s[-1]; t = np.linspace(0, 1, nv); f = np.linspace(0, 1, 200); c = np.stack([np.interp(f, s, TL[:, i]) for i in (0, 1)], 1)
    for _ in range(60): c[1:-1] = (c[:-2] + c[2:] + 2 * c[1:-1]) / 4
    c = np.stack([np.interp(t, f, c[:, i]) for i in (0, 1)], 1); d = np.gradient(c, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); out = np.stack([-d[:, 1], d[:, 0]], 1)   # 휘어진 바깥쪽
    r = .045 + .132 * ss(.13, .5, t); r = r * np.where(t > .5, (1 - ((t.clip(.5) - .5) / .5) ** 2.4), 1).clip(.03); V, U = [], []
    for i in range(nv):
        a = np.arange(nu + 1) / nu * 2 * np.pi; k = np.full(nu + 1, r[i]); q = np.cos(a); o = k * q * np.where(q > 0, 1.2, .72) + r[i] * .22 * ss(.05, .3, t[i])
        V.append(np.stack([k * np.sin(a) * .74, c[i, 1] + out[i, 1] * o, c[i, 0] + out[i, 0] * o], 1)); U.append(np.stack([np.abs(a / np.pi - 1), np.full(nu + 1, t[i])], 1))
    T = [(i * (nu + 1) + j + a, i * (nu + 1) + j + b, i * (nu + 1) + j + e) for i in range(nv - 1) for j in range(nu) for a, b, e in ((0, 1, nu + 1), (1, nu + 2, nu + 1))]; return np.concatenate(V), np.concatenate(U), np.array(T), t
def tail_paint(w, h, root):   # 꼬리 그림(좌우가 같아 반쪽만, 왼쪽 끝이 안쪽): 뿌리는 몸 색, 바깥은 크림색
    u, t = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h); w_ = u * .25; k = soft(w_, t * .85, .083, .3); s = strand(w_, t * .85); m = (.2 + .7 * ss(.1, .6, t) * (.55 + .45 * (1 - ss(.1, .9, u))))[..., None]; c = root * (1 - m) + CREAM * m; return (c * (1 + .1 * (k - .5) + .028 * s)[..., None]).clip(0, 1)
def room(used, w, h):   # 그림에서 비어 있는 네모 자리
    H, W = used.shape; s = np.pad(np.cumsum(np.cumsum(used, 0), 1), ((1, 0), (1, 0))); f = s[h:, w:] - s[:-h, w:] - s[h:, :-w] + s[:-h, :-w]; y, x = np.where(f == 0)
    return (int(x[0]), int(y[0])) if len(x) else None
