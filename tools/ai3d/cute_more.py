"""나머지 강아지 17종의 모양과 털 무늬 (cute_dog.py가 부른다).
바탕 모양 4개(비숑·푸들·포메라니안·코기)를 품종마다 다르게 빚고, 털색은 자리(x, y, z)에 맞춰 새로 칠한다. 눈·코·입은 바탕 그림을 그대로 쓴다.
warp: ear(길이, 폭, 앞으로) · body(몸 길이 배율) · snout(주둥이 길이) · knot(정수리 묶음 남기는 비율) · tail(꼬리 크기) · curl_tail(꼬리를 위로 말기)"""
import numpy as np
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, dtype=float) - a) / (b - a), 0, 1))
C = lambda *c: np.array(c, float) / 255
SMOOTH, SOFT, SHAGGY = (.06, .0015, .05), (.07, .004, .1), (.09, .012, .2)
MORE = {
    'golden': dict(iron=10, src='poodle', h=1.36, curl=(.075, .005, .12), warp=dict(ear=(.9, .9, 0), snout=.05, knot=.0, tail=(1.15, 1.5))),
    'shiba': dict(src='corgi', h=1.24, curl=SMOOTH, iron=30, legs=(1.45, .25), warp=dict(ear=(.6, .8, 0), tail=(1.15, .85), curl_tail=.05)),
    'jackrussell': dict(q=76, src='poodle', h=1.2, curl=SMOOTH, iron=30, legs=(2.1, .2), warp=dict(ear=(.62, .8, .02), snout=.04, knot=.0, tail=(.6, 1.3))),
    'collie': dict(src='corgi', h=1.34, curl=(.075, .008, .14), legs=(1.5, .25), warp=dict(ear=(.8, .85, .09), snout=.07, tail=(1.7, 1.2))),
    'dachshund': dict(src='poodle', h=1.08, curl=SMOOTH, iron=30, legs=(1.15, .2), warp=dict(ear=(1.18, .95, 0), body=1.5, snout=.1, knot=.0, tail=(.45, 1.4))),
    'yorkie': dict(q=72, src='poodle', h=1.12, curl=(.05, .003, .16), bow=(.0, 1.25, .04), bowc=(255, 107, 122), legs=(1.5, .2), warp=dict(ear=(.8, .75, 0), tail=(.9, 1))),
    'samoyed': dict(src='pomeranian', h=1.36, curl=(.09, .012, .14), legs=(1.9, .22), warp=dict(ear=(.85, 1, 0), snout=.03, tail=(1.25, 1.1))),
    'shihtzu': dict(src='bichon', h=1.16, curl=(.06, .004, .14), legs=(1.15, .25), warp=dict(ear=(1.2, 1, 0))),
    'cocker': dict(iron=5, src='poodle', h=1.26, curl=(.065, .008, .16), legs=(1.8, .2), warp=dict(ear=(1.42, 1.15, .02), snout=.04, knot=.12, tail=(.7, .8))),
    'basset': dict(q=76, src='poodle', h=1.14, curl=SMOOTH, iron=30, legs=(1.15, .2), warp=dict(ear=(1.65, 1.05, .02), body=1.32, snout=.08, knot=.0, tail=(.45, 1.5))),
    'sheepdog': dict(src='bichon', h=1.34, curl=SHAGGY, warp=dict(ear=(.8, .85, 0), tail=(.8, .8))),
    'pug': dict(src='poodle', h=1.14, curl=SMOOTH, iron=30, legs=(1.6, .2), warp=dict(ear=(.5, .75, .04), snout=-.05, knot=.0, tail=(.8, .7), curl_tail=.05)),
    'schnauzer': dict(iron=12, src='poodle', h=1.2, curl=(.05, .004, .16), legs=(1.9, .2), warp=dict(ear=(.55, .75, .03), snout=.06, knot=.0, tail=(.7, .8))),
    'pugRex': dict(q=80, src='poodle', h=1.18, curl=SMOOTH, iron=30, legs=(1.6, .2), suit='trex', cloth=((124, 190, 100), (222, 238, 190), (240, 158, 74)), warp=dict(hide=1, ear=(.22, .5, 0), snout=-.05, knot=.0, tail=(.35, .5))),
    'frenchTri': dict(q=80, src='corgi', h=1.2, curl=SMOOTH, iron=30, legs=(1.2, .25), suit='tri', cloth=((128, 164, 222), (222, 232, 246), (240, 150, 172)), warp=dict(ear=(.62, 1.1, 0), snout=-.03, tail=(.3, .08))),
    'beagleStego': dict(ck=.07, q=80, src='poodle', h=1.22, curl=SMOOTH, iron=30, legs=(1.8, .2), suit='stego', cloth=((244, 186, 88), (253, 236, 196), (92, 184, 204)), warp=dict(hide=1, ear=(1.0, .9, 0), snout=.04, knot=.0, tail=(.35, .5))),
    'schnauzerAnky': dict(q=80, iron=30, src='poodle', h=1.2, curl=(.05, .003, .1), legs=(1.7, .2), suit='anky', cloth=((190, 146, 108), (240, 222, 192), (126, 178, 116)), warp=dict(hide=1, ear=(.3, .55, 0), snout=.05, knot=.0, tail=(.35, .5)))}
EAR = dict(poodle=(.40, .97, .44), bichon=(.47, 1.1, .52), corgi=(.12, 1.1, .2), pomeranian=(.1, 1.2, .25))   # 귀가 시작되는 |x|, 귀 뿌리 높이, 귀 뿌리 x
NECK = dict(poodle=(.48, .62), bichon=(.5, .66), corgi=(.62, .76), pomeranian=(.7, .85))   # 몸(아래)과 머리(위)의 경계 높이

def warp(p, sp):
    """바탕 모양 → 품종 모양. 점(…, 3)을 옮긴다. 뼈대 점에도 똑같이 쓴다"""
    p = np.array(p, float); b, w = sp['src'], sp['warp']; x, y, z = p[..., 0].copy(), p[..., 1].copy(), p[..., 2].copy(); sg, ax = np.sign(x), np.abs(x); hang = b in ('poodle', 'bichon')
    if 'ear' in w:
        ln, wd, fw = w['ear']; ex, ey, px = EAR[b]
        if hang and w.get('hide'): up = (y > .46) & (z > -.45) & (z < .27); y = np.where(up & (ax > .3), np.maximum(y, .66), y); lim = .455 * np.sqrt((1 - ((y - .9) / .46) ** 2 - ((z - .06) / .47) ** 2).clip(.02)); ax = np.where(up, np.minimum(ax, lim + .02 * (1 - np.exp(-(ax - lim).clip(0) / .1))), ax)   # 모자 속에 귀를 눕힌다
        elif hang:
            k = ss(ex - .05, ex + .05, ax) * ss(.3, .4, y) * ss(ey + .12, ey, y) * ss(-.45, -.3, z); ny = ey + (y - ey) * ln; y = y + (ny - y) * k; ax = ax + (px - .05 + (ax - px + .05) * wd - ax) * k; z = z + fw * k
        else:
            k = ss(ey - .06, ey + .05, y) * ss(ex - .06, ex + .04, ax); t = (y - ey).clip(0); ny = ey + t * ln; ny = np.where(fw > .05, ny - 1.2 * fw * ss(.55, 1, t / .32), ny); z = z + k * np.where(fw > .05, fw * ss(.5, 1, t / .32) * 1.1, 0); y = y + (ny - y) * k; c = .26; ax = ax + ((ax - c) * (wd - 1)) * k
    if w.get('knot') is not None and b == 'poodle': y = np.where(y > 1.24, np.minimum(y, 1.29 - .055 * (np.hypot(ax, z - .07) / .24).clip(0, 1.6) ** 2 + (y - 1.24) * w['knot'] * .3), y)   # 정수리 묶음을 눌러 둥근 머리로
    lo, hi = NECK[b]; bd = 1 - ss(lo - .06, hi - .06, y); tz, ty = sp['tz']
    if 'tail' in w:
        g, l = w['tail']; k = ss(tz + .05, tz - .05, z) * ss(ty - .04, ty + .04, y); k = np.maximum(k, ss(-.42, -.5, z) * ss(.78, .84, y)) if b == 'corgi' else k; x0, y0, z0 = 0, sp['tail'][0][1], sp['tail'][0][0]; ax = ax * (1 + (g - 1) * k); y = y + ((y0 + (y - y0) * l) - y) * k; z = z + ((z0 + (z - z0) * g) - z) * k
        if 'curl_tail' in w: z = z + k * w['curl_tail'] * ss(y0 + .05, y0 + .4, y) * 2.0
    if 'body' in w: z0 = -.12; z = z + np.where(z < z0, (z - z0) * (w['body'] - 1), 0) * np.maximum(bd, ss(tz + .06, tz - .02, z))
    if 'snout' in w: mx, my = sp['mouth']; z = z + w['snout'] * np.exp(-((ax / .115) ** 2 + ((y - my - .035) / .085) ** 2)) * ss(sp['fz'], sp['fz'] + .12, z)
    return np.stack([sg * ax, y, z], -1)

mix = lambda a, b, k: a * (1 - np.asarray(k)[..., None]) + np.asarray(b) * np.asarray(k)[..., None]
def paint(name, q, x, y, z, sp, c0):
    """털색. q: 빚기 전 자리(부위를 가리는 데 쓴다), x·y·z: 빚은 뒤 자리"""
    b = sp['src']; ax, qy, qz = np.abs(q[:, 0] - sp.get('cx', 0)), q[:, 1], q[:, 2]; EX, EY, ERX, ERY = sp['eye']; MX, MY = sp['mouth']; lo, hi = NECK[b]; ex, ey, px = EAR[b]; tz, ty = sp['tz']; tb = sp['tail'][0][1]
    wob = .02 * np.sin(23 * qz + 11 * q[:, 0]) + .012 * np.sin(41 * q[:, 1] + 19 * qz); fz = sp['fz']
    head = ss(lo, hi, qy) * (ss(-.5, -.42, qz) if b == 'corgi' else ss(tz + .06, tz + .16, qz)); inear = ss(.0, .06, c0[:, 2] - c0[:, 1] + .02) * ss(.1, .25, c0[:, 0] - c0[:, 1]) * (qy > ey); front = ss(fz - .2, fz + .02, qz) * head
    ear = (ss(ex - .03, ex + .03, ax) * ss(ey + .08, ey, qy) * head if b in ('poodle', 'bichon') else ss(ey - .02, ey + .05, qy) * ss(ex - .04, ex + .04, ax))
    tail = ss(tz + .03, tz - .04, qz) * ss(ty - .04, ty + .04, qy); tail = np.maximum(tail, ss(-.42, -.5, qz) * ss(.78, .84, qy)) if b == 'corgi' else tail; tip = tail * ss(tb + .06, tb + .16, qy)
    r = lambda cx, cy, rx, ry: np.hypot((ax - cx) / rx, (qy - cy) / ry)
    muz = ss(1.12, .88, r(0, MY + .015, .165, .105) + wob) * front; brow = ss(1.15, .8, r(EX * .92, EY + ERY + .055, .05, .026)) * front; cheek = ss(1.15, .85, r(EX + .1, MY + .02, .14, .12) + wob) * front
    blaze = ss(1.0, .7, ax / (.035 + .05 * ss(EY, EY + .25, qy))) * (front if name != 'shihtzu' else head) * ss(MY, MY + .06, qy); patch = ss(1.12, .92, r(EX + .03, EY + .02, ERX + .12, ERY + .11) + wob) * front
    chest = (1 - head) * ss(-.12, .06, qz + wob) * ss(.3, .22, ax) * ss(.14, .24, qy); belly = (1 - head) * ss(.3, .22, qy + wob); feet = ss(.15, .1, qy + wob * .6); low = (1 - head) * ss(.24, .18, qy + wob)
    saddle = (1 - head) * ss(.3, .36, qy + wob) * ss(.0, -.1, qz + wob) * (1 - tail)
    O = lambda *c: np.tile(C(*c), (len(ax), 1)); W = C(253, 248, 240); CR = C(255, 240, 214)
    if name == 'golden': o = mix(O(240, 196, 124), C(255, 226, 172), np.maximum(muz, np.maximum(chest, belly * .8))); o = mix(o, C(214, 158, 88), ear * .75); return mix(o, C(255, 228, 178), tail * .5)
    if name == 'shiba': o = mix(O(232, 150, 78), W, np.maximum.reduce([muz, cheek, brow, chest, belly, feet])); o = mix(o, W, tip * .8 * ss(-.8, -.72, qz)); return mix(o, C(255, 190, 190), inear)
    if name == 'jackrussell': o = O(253, 249, 242); o = mix(o, C(196, 116, 60), np.maximum(ear, patch * (q[:, 0] < 0) + front * 0)); o = mix(o, C(196, 116, 60), ss(1.1, .9, np.hypot((qz + .5) / .2, (qy - .46) / .16) + wob) * (1 - head)); o = mix(o, C(196, 116, 60), head * ss(EY + .12, EY + .2, qy + wob) * ss(.05, .1, ax)); return mix(o, C(196, 116, 60), tail * (1 - tip))
    if name == 'collie': k = C(62, 62, 74); o = mix(O(62, 62, 74), W, np.maximum.reduce([muz, blaze, chest, feet, ss(hi + .02, hi - .08, qy) * ss(lo - .12, lo - .02, qy) * ss(-.3, -.15, qz)])); o = mix(o, C(222, 160, 104), brow * .9); return mix(mix(o, W, tip), C(150, 116, 122), inear)
    if name == 'dachshund': o = mix(O(110, 68, 46), C(214, 142, 84), np.maximum.reduce([muz, cheek * .7, brow, feet, chest * .8])); return mix(o, C(88, 52, 36), ear * .8)
    if name == 'yorkie': tan = C(232, 162, 92); o = mix(mix(O(232, 162, 92), C(92, 100, 124), saddle), C(92, 100, 124), tail); o = mix(o, C(250, 206, 146), np.maximum(muz, chest * .7)); return mix(o, C(206, 128, 66), ear * .7)
    if name == 'samoyed': o = O(255, 252, 247); o = mix(o, C(255, 206, 206), ear * ss(.2, .3, qz) * .8); return mix(o, C(246, 236, 222), belly * .5)
    if name == 'shihtzu': br = C(176, 116, 74); o = mix(O(254, 249, 242), br, np.maximum(ear * .95, ss(1.12, .92, r(EX + .03, EY + .06, ERX + .12, ERY + .09) + wob) * front * (1 - blaze) * .9)); o = mix(o, br, head * np.maximum(ss(.12, .2, ax), ss(.1, -.1, qz)) * ss(EY + .02 - .3 * ss(.1, -.2, qz), EY + .1 - .3 * ss(.1, -.2, qz), qy) * (1 - blaze)); o = mix(o, br, ss(1.1, .9, np.hypot((qz + .5) / .26, (qy - .5) / .2) + wob) * (1 - head)); return mix(o, W, muz)
    if name == 'cocker': o = mix(O(226, 164, 96), C(250, 212, 156), np.maximum(muz * .9, np.maximum(chest, belly))); return mix(o, C(196, 126, 68), ear * .85)
    if name == 'basset': t = C(206, 128, 70); o = mix(O(206, 128, 70), W, np.maximum.reduce([muz, blaze, chest, low])); o = mix(o, C(80, 62, 58), saddle * ss(.2, .32, qy + wob)); o = mix(o, W, tip); return mix(o, C(172, 98, 52), ear * .9)
    if name == 'sheepdog': g = C(140, 152, 176); o = mix(O(254, 250, 244), g, (1 - head) * ss(-.12, -.2, qz + wob * 1.5) * ss(.12, .2, qy)); o = mix(o, g, ear * .95); return mix(o, g, tail)
    if name in ('pug', 'pugRex'): o = mix(O(242, 206, 154), C(104, 80, 74), np.maximum(ss(1.15, .8, r(0, MY + .02, .15, .1) + wob * .5) * front * .92, ear)); o = mix(o, C(255, 226, 184), np.maximum(chest, belly) * .7); 
    elif name == 'frenchTri': o = mix(O(240, 214, 184), W, np.maximum.reduce([muz, blaze, chest])); o = mix(o, C(255, 196, 200), inear)
    elif name == 'beagleStego': o = mix(O(212, 138, 76), W, np.maximum.reduce([muz, blaze, chest, feet])); o = mix(o, C(178, 104, 56), ear * .9)
    else: o = mix(O(150, 152, 164), C(248, 246, 244), np.maximum.reduce([ss(1.15, .9, r(0, MY - .02, .19, .13) + wob) * front, brow, np.maximum(chest, feet)])); o = mix(o, C(112, 114, 128), ear * .9); o = mix(o, C(104, 106, 120), saddle * .6)
    if 'suit' in sp:   # 공룡 옷: 얼굴만 내놓은 모자와 몸을 감싼 천
        M, BE, _ = (C(*c) for c in sp['cloth']); cy = (EY + MY) / 2 + .01; f = r(0, cy, EX + ERX + .12, (EY - MY) / 2 + .185); out = np.where(head > .4, ss(1.0, 1.035, np.where(qz > fz - .22, f, 2)), 1) * ss(.1, .115, qy); bel = (1 - head) * ss(.19, .16, ax) * ss(-.05, .03, qz) * ss(.1, .14, qy); cloth = mix(np.tile(M, (len(ax), 1)), BE, bel)
        hem = np.maximum(ss(1.13, 1.1, f) * (qz > fz - .22) * (head > .4), ss(.15, .14, qy)); cloth = mix(cloth, M * .84, hem); o = mix(o, cloth, out if name != 'beagleStego' else out * (1 - ear * .0))
    return o

def deco(name, sp, W, V, K):
    """공룡 옷 장식: (이름, 점, 면) 목록. W: 완성된 몸의 점, V: 정수리 높이 등, K: 크기 배율"""
    out = []
    def top(z, x=0, y0=0): m = np.hypot(W[:, 0] - x, W[:, 2] - z) < .05; q = W[m]; return q[np.argmax(q[:, 1])] if len(q) else None
    def ell(c, r, tilt=0, n=7, k=10, pw=1.):
        th, ph = np.meshgrid(np.linspace(0, np.pi, n), np.linspace(0, 2 * np.pi, k + 1), indexing='ij'); v = np.stack([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)], -1).reshape(-1, 3) * r; ca, sa = np.cos(tilt), np.sin(tilt); v = np.stack([v[:, 0], v[:, 1] * ca - v[:, 2] * sa, v[:, 1] * sa + v[:, 2] * ca], 1); f = [tuple(i * (k + 1) + j + d for d in e) for i in range(n - 1) for j in range(k) for e in ((0, 1, k + 1), (1, k + 2, k + 1))]; return v + c, np.array([list(t) for t in f])
    def cone(c, r, h, tilt=0, lean=0, k=12):   # 끝이 둥근 고깔
        ts = np.linspace(0, 1, 7); rr = r * np.sqrt((1 - ts ** 1.6).clip(0)); ph = np.linspace(0, 2 * np.pi, k + 1); v = np.array([[a * np.cos(p), t * h, a * np.sin(p)] for t, a in zip(ts, rr) for p in ph]); ca, sa = np.cos(tilt), np.sin(tilt); v = np.stack([v[:, 0], v[:, 1] * ca - v[:, 2] * sa, v[:, 1] * sa + v[:, 2] * ca], 1); ca, sa = np.cos(lean), np.sin(lean); v = np.stack([v[:, 0] * ca + v[:, 1] * sa, -v[:, 0] * sa + v[:, 1] * ca, v[:, 2]], 1)
        return v + c, np.array([(i * (k + 1) + j + a, i * (k + 1) + j + b, i * (k + 1) + j + d) for i in range(6) for j in range(k) for a, b, d in ((0, k + 1, 1), (1, k + 1, k + 2))])
    def tube(pts, rs, k=14):
        ph = np.linspace(0, 2 * np.pi, k + 1); v = np.array([[r * np.cos(p), y + r * np.sin(p), z] for (y, z), r in zip(pts, rs) for p in ph]); return v, np.array([(i * (k + 1) + j + a, i * (k + 1) + j + b, i * (k + 1) + j + d) for i in range(len(pts) - 1) for j in range(k) for a, b, d in ((0, 1, k + 1), (1, k + 2, k + 1))])
    kind = sp['suit']; body, tb = [], V['tail']; y0, z0 = tb[1], tb[2]
    pts = [(y0 - .03, z0 + .1), (y0 - .03, z0 - .02), (y0 - .02, z0 - .12), (y0 + .02, z0 - .22), (y0 + .09, z0 - .3), (y0 + .12, z0 - .325)]; body.append(tube(pts, [.13, .125, .1, .068, .035, .004])); mark = []
    zs = np.linspace(V['crown'][2] + .1, z0 + .05, 9); sp_pts = [t for t in (top(z) for z in zs) if t is not None] + [np.array([0, y + r, z]) for (y, z), r in zip(pts[2:5], (.1, .068, .035))]
    for i, c in enumerate(sp_pts):
        k = .8 + .5 * np.sin(np.pi * min(1, (i + 1) / 8)); dn = (0, -.012, 0)
        if kind == 'trex': mark.append(cone(c + dn, .05 * k, .085 * k, -.15))
        if kind == 'stego': mark.append(ell(c + (0, .035 * k, 0), (.02, .075 * k, .066 * k)))
        if kind == 'tri' and i > 3: mark.append(cone(c + dn, .036, .055, -.15))
        if kind == 'anky' and i > 1:
            for s in ((0, 1, -1) if i < 9 else (0,)):
                q = top(c[2] + (.03 if s else 0), s * .11) if s else c
                if q is not None: mark.append(ell(q, (.042, .032, .042)))
    if kind == 'anky': mark.append(ell(np.array([0, pts[-1][0], pts[-1][1]]), (.075, .07, .075)))
    if kind == 'tri':   # 둥근 목도리 깃과 뿔 셋
        c = V['crown']; mark.append(ell(np.array([0, c[1] - .3, c[2] - .1]), (.47, .39, .04), -.12, 14, 28)); white = []
        for s in (-1, 1): q = top(c[2] + .2, s * .16) * (0, 1, 1) + (s * .16, 0, 0); white.append(cone(q + (0, -.02, 0), .042, .16, .45, s * .12))
        q = top(c[2] + .24) * (0, 1, 1); white.append(cone(q + (0, -.02, 0), .034, .1, .5)); out.append(('horn', white))
    out.append(('suit', body)); out.append(('deco', mark)); return out
