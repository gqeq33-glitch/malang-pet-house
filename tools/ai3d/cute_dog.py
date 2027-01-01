"""머리가 둥근 귀여운 강아지 모델(GLB)을 만든다. Blender 없이 Python(numpy, Pillow)만 쓴다.
실행: python tools/ai3d/cute_dog.py <bichon|poodle|pomeranian|corgi|maltese|chihuahua|나머지 17종은 cute_more.py> [--out 폴더]
  바탕 모양: tools/ai3d/cute/<품종>_src.glb (12-17에 Meshy로 만들어 게임 크기로 줄인 모델)
결과: www/models/dogs/<품종>.glb = 관절 21개 + 동작 11개 + 표정 판
  표정 판(얼굴 곡면을 그대로 뜬 얇은 조각): MB_eyeSleep · MB_eyeHappy · MB_eyeSad · MB_eyeWide · MB_mouthOpen · MB_mouthO · MB_mouthSad
  게임(glbDogInto)이 기분에 맞춰 하나씩 켠다. 깜빡일 때는 MB_eyeSleep을 잠깐 켠다.
좌표는 glTF 기준: x 오른쪽, y 위, z 앞(얼굴). 뼈대 계산(fit_real.py에서 옮김)만 (y=-z, z=y)를 쓴다."""
import json, struct, io, os, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
A = sys.argv[1:]; OUT = os.path.join(ROOT, 'www', 'models', 'dogs')
if '--out' in A: i = A.index('--out'); OUT = A[i + 1]; del A[i:i + 2]
BREED = A[0] if A else 'bichon'
# legs: (다리 늘리는 배율, 높이), curl: 털 뭉치 (크기, 높이, 색 차이), chin·nape: 머리와 몸의 경계 (z, y), ear: 귀 뼈 두 점과 귀 범위, tz: 꼬리 시작, eye: (눈 가운데 x, y, 반지름 x, y), fz: 얼굴로 볼 z
SPECS = {
    'bichon': dict(h=1.3, legs=(1.55, .25), curl=(.085, .012, .2), glasses=True, chin=(.45, .40), nape=(-.35, .66), side=.37, low=.13, soft=.05,
        F=[(.03, .42), (-.03, .25), (-.02, .1), (.07, .02)], B=[(-.45, .42), (-.41, .27), (-.53, .13), (-.45, .02)], lx=.16,
        body=[(-.5, .43), (-.25, .42), (-.02, .42)], neck=(.05, .5), head=(.12, .68), ear=[(.46, 1.1, .15), (.6, .6, .15)], earw=('hang', .47, .56, 1.08, 1.2), tail=[(-.68, .5), (-.8, .66), (-.82, .92)], tz=(-.76, .36),
        drop=(.13, .13), eye=(.19, .895, .073, .082), mouth=(0, .7), fz=.35),
    'poodle': dict(px=500, q=80, h=1.28, legs=(1.9, .2), curl=(.07, .005, .1), chin=(.3, .43), nape=(-.33, .6), side=.37, low=.08, soft=.05,
        F=[(.0, .4), (-.05, .22), (-.03, .09), (.04, .02)], B=[(-.45, .4), (-.41, .24), (-.54, .11), (-.47, .02)], lx=.15,
        body=[(-.5, .41), (-.25, .4), (-.03, .4)], neck=(.03, .48), head=(.06, .64), ear=[(.42, .98, .0), (.52, .52, .0)], earw=('hang', .39, .47, .94, 1.04), tail=[(-.66, .47), (-.76, .54), (-.82, .64)], tz=(-.73, .36),
        drop=(.12, .13), eye=(.165, .838, .09, .073), mouth=(.012, .672), cx=.012, fz=.2),
    'pomeranian': dict(h=1.22, legs=(1.6, .22), curl=(.075, .011, .16), chin=(.7, .72), nape=(-.22, .88), side=9, low=.12, soft=.1,
        F=[(.14, .42), (.09, .24), (.1, .1), (.19, .02)], B=[(-.27, .42), (-.22, .26), (-.35, .12), (-.26, .02)], lx=.14,
        body=[(-.36, .45), (-.1, .44), (.12, .46)], neck=(.14, .62), head=(.18, .82), ear=[(.27, 1.2, .25), (.3, 1.42, .25)], earw=('up', .1, .2, 1.2, 1.3), tail=[(-.56, .55), (-.75, .68), (-.95, .85)], tz=(-.7, .4),
        trunk=.33, arm=.5, drop=(.1, .1), eye=(.152, .986, .064, .068), mouth=(0, .848), fz=.4),
    'corgi': dict(h=1.3, legs=(1.35, .25), curl=(.06, .003, .08), chin=(.35, .62), nape=(-.16, .75), side=9, low=.15, soft=.04,
        F=[(.03, .45), (-.03, .28), (-.01, .11), (.09, .02)], B=[(-.42, .45), (-.36, .28), (-.48, .13), (-.38, .02)], lx=.145,
        body=[(-.45, .48), (-.2, .47), (.02, .48)], neck=(.06, .62), head=(.1, .8), ear=[(.26, 1.1, .05), (.36, 1.42, .1)], earw=('up', .14, .22, 1.1, 1.22), tail=[(-.6, .62), (-.74, .74), (-.8, .95)], tz=(-.69, .56),
        drop=(.17, .17), eye=(.145, .984, .058, .066), mouth=(0, .846), cx=-.003, fz=.3)}
SPECS['maltese'] = dict(SPECS['poodle'], src='poodle', h=1.2, bow=(.0, 1.27, .04), curl=(.08, .008, .2))     # 몽글이: 푸들 모양을 흰 털·레몬빛 귀로, 정수리 묶음에 분홍 리본
SPECS['chihuahua'] = dict(SPECS['corgi'], src='corgi', h=1.12, curl=(.05, .006, .14))                          # 나비: 코기 모양에서 귀를 키우고 몸을 가늘게, 크림색 긴 털
sys.path.insert(0, HERE); import cute_more as CM, cute_own as CO
OWN = BREED in CO.OWN   # 자기 바탕 모델이 있는 품종: 모양과 색을 그대로 쓴다
if OWN: SPECS[BREED] = CO.OWN[BREED]
VAR = BREED in CM.MORE and not OWN   # 나머지 17종: 바탕 모양을 빚고 털색을 새로 칠한다
if VAR: v_ = CM.MORE[BREED]; SPECS[BREED] = dict({k: q for k, q in SPECS[v_['src']].items() if k != 'glasses'}, **v_)
SPEC = SPECS[BREED]; BASE = SPEC.get('src', BREED)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, dtype=float) - a) / (b - a), 0, 1))

# ---------- 읽기 ----------
CT = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4', 5122: '<i2'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
raw = open(os.path.join(HERE, 'cute', SPEC.get('src', BREED) + '_src.glb'), 'rb').read(); jl = struct.unpack('<I', raw[12:16])[0]; js = json.loads(raw[20:20 + jl]); BIN = raw[28 + jl:]
def acc(i):
    a = js['accessors'][i]; v = js['bufferViews'][a['bufferView']]; n = NC[a['type']]; return np.frombuffer(BIN, CT[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], n).copy()
pr = js['meshes'][0]['primitives'][0]; P = acc(pr['attributes']['POSITION']).astype(float); N = acc(pr['attributes']['NORMAL']).astype(float); UV = acc(pr['attributes']['TEXCOORD_0']).astype(float); I = acc(pr['indices']).reshape(-1, 3).astype(int)
im = js['images'][js['textures'][js['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; v = js['bufferViews'][im['bufferView']]
TEX = np.asarray(Image.open(io.BytesIO(BIN[v['byteOffset']:v['byteOffset'] + v['byteLength']])).convert('RGB')).astype(float) / 255; TH, TW = TEX.shape[:2]
def sample(uv): return TEX[np.clip((uv[..., 1] * TH).astype(int), 0, TH - 1), np.clip((uv[..., 0] * TW).astype(int), 0, TW - 1)]
if OWN: P = CO.pre(P, SPEC.get('pre', {}))
if BREED == 'chihuahua' and not OWN:   # 귀 1.28배, 몸통 가늘게, 꼬리는 깃털처럼 풍성하게
    ax, up = np.abs(P[:, 0]), ss(1.06, 1.16, P[:, 1]) * ss(.1, .18, np.abs(P[:, 0])); sg = np.sign(P[:, 0]); P[:, 0] += sg * (ax - .2) * .3 * up; P[:, 1] += (P[:, 1] - 1.08) * .3 * up
    bd = 1 - ss(.55, .72, P[:, 1]); P[:, 0] *= 1 - .13 * bd; t_ = ss(-.66, -.76, P[:, 2]) * ss(.56, .64, P[:, 1]); P[:, 0] *= 1 + .75 * t_; P[:, 2] -= .05 * t_
if SPEC.get('fur') is not None: import long_fur as LF_; P, N, UV, I = LF_.trim(P, N, UV, I, (-9, -9)); q_ = P[I].mean(1); I = I[~((q_[:, 2] < -.44) & (q_[:, 1] > .4))]; P, N, UV, I = LF_.finer(P, N, UV, I); print('면', len(I))   # 예전 귀는 눕히고 꼬리는 빼고 몸의 면을 잘게
def uvmap():   # 그림의 점마다 몸의 어느 자리인지
    pos = np.full((TH, TW, 3), np.nan)
    for t in range(len(I)):
        q = UV[I[t]] * (TW, TH); lo = np.floor(q.min(0)).astype(int) - 1; hi = np.ceil(q.max(0)).astype(int) + 1; gx, gy = np.meshgrid(np.arange(max(0, lo[0]), min(TW, hi[0] + 1)), np.arange(max(0, lo[1]), min(TH, hi[1] + 1)))
        d = (q[1, 1] - q[2, 1]) * (q[0, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (q[0, 1] - q[2, 1])
        if abs(d) < 1e-9 or gx.size == 0: continue
        a = ((q[1, 1] - q[2, 1]) * (gx + .5 - q[2, 0]) + (q[2, 0] - q[1, 0]) * (gy + .5 - q[2, 1])) / d; b = ((q[2, 1] - q[0, 1]) * (gx + .5 - q[2, 0]) + (q[0, 0] - q[2, 0]) * (gy + .5 - q[2, 1])) / d; c = 1 - a - b; e = 1.5 / max(1, abs(d) ** .5); ok = (a > -e) & (b > -e) & (c > -e)
        pos[gy[ok], gx[ok]] = a[ok][:, None] * P[I[t, 0]] + b[ok][:, None] * P[I[t, 1]] + c[ok][:, None] * P[I[t, 2]]
    return pos
P0 = P.copy(); TEX0 = TEX
if VAR: pos0 = uvmap(); P = CM.warp(P, SPEC)
pos = uvmap(); on = ~np.isnan(pos[..., 0]); pp = pos[on]; CX = SPEC.get('cx', 0)
if SPEC.get('glint'):   # 빠진 눈 반짝임을 찍는다
    TEX = TEX.copy(); ex_, ey_, rx_, ry_ = SPEC['eye']
    for s_ in (-1, 1):
        for dx_, dy_, r_ in ((.3, .36, .3), (-.32, -.38, .15)): k_ = (ss(1.12, .88, np.hypot((pp[:, 0] - CX - s_ * ex_ - dx_ * rx_) / (r_ * rx_), (pp[:, 1] - ey_ - dy_ * ry_) / (r_ * ry_))) * (pp[:, 2] > SPEC['fz']))[:, None]; TEX[on] = TEX[on] * (1 - k_) + k_
if SPEC.get('despot'):   # 짙은 이마에 튄 밝은 점을 지운다
    c = TEX[on]; m = (pp[:, 1] > SPEC['despot']) & (c.max(1) > np.median(c[pp[:, 1] > SPEC['despot']].max(1)) + .12); c[m] = np.median(c[pp[:, 1] > SPEC['despot']], 0); TEX = TEX.copy(); TEX[on] = c; print('튄 점', m.sum())
if VAR:   # 자리마다 새 털색 × 바탕 그림의 잔결(가까운 둘레와의 밝기 차이). 눈·코·볼은 그대로
    c = TEX[on]; q0 = pos0[on]; ax_, zf = np.abs(q0[:, 0] - CX), q0[:, 2] > SPEC['fz'] - .12; L2 = (TEX @ (.35, .5, .15)); wm = on.astype(float); a_, b_ = L2 * wm, wm.copy()
    for r_ in (4, 8, 12):
        for x_ in (0, 1): a_ = (np.roll(a_, r_, x_) + a_ + np.roll(a_, -r_, x_)) / 3; b_ = (np.roll(b_, r_, x_) + b_ + np.roll(b_, -r_, x_)) / 3
    sh = (L2 / (a_ / b_.clip(1e-6)).clip(.05))[on]; mth = ss(1.2, .9, np.hypot(q0[:, 0] - SPEC['mouth'][0], q0[:, 1] - SPEC['mouth'][1] - .02) / .11) * zf; sh = np.where((mth > .3) & (BASE in ('corgi', 'pomeranian')), sh.clip(.25, 1.06), sh.clip(.86, 1.06))
    e_ = np.hypot((ax_ - SPEC['eye'][0]) / SPEC['eye'][2], (q0[:, 1] - SPEC['eye'][1]) / SPEC['eye'][3]); eyek = ss(1.12, .98, e_) * zf; nose = ss(.36, .26, c.max(1)) * ss(1., .85, np.hypot((q0[:, 0] - SPEC['mouth'][0]) / .09, (q0[:, 1] - SPEC['mouth'][1] - .078) / .062)) * zf
    new = CM.paint(BREED, q0, *pos[on].T, SPEC, c) * sh[:, None]; bl = ss(1.2, .3, np.hypot((ax_ - SPEC['eye'][0] - .115) / .062, (q0[:, 1] - SPEC['mouth'][1] - .03) / .05)) * zf * .6 * ss(.3, .5, new.min(1)); new = new * (1 - bl[:, None]) + np.array([1, .6, .64]) * bl[:, None]
    if BASE in ('poodle', 'bichon'):   # 시무룩해 보이던 입 대신 웃는 입(ω)을 그린다
        mx_, my_ = np.abs(q0[:, 0] - SPEC['mouth'][0]), q0[:, 1] - SPEC['mouth'][1]; sl = np.pi * .022 / .056; d_ = np.abs(my_ - .006 + .022 * np.sin(np.pi * mx_ / .056)) / np.sqrt(1 + (sl * np.cos(np.pi * mx_ / .056)) ** 2); ln_ = np.maximum(ss(.0085, .0045, np.maximum(d_, mx_ - .054)), ss(.0065, .0035, mx_) * (my_ > .003) * (my_ < .04)) * zf * (q0[:, 2] > SPEC['fz']); new = new * (1 - ln_[:, None]) + np.array([.3, .19, .17]) * ln_[:, None]
    eyek = eyek * (1 - ss(.08, .2, c[:, 0] - c[:, 2]) * ss(.6, .8, e_)); k = np.maximum(eyek, nose)[:, None]; TEX = TEX.copy()   # 눈 가장자리에 남은 원래 갈색은 새 털색으로
    TEX[on] = (c * k + new * (1 - k)).clip(0, 1)
    wp = lambda q, x=0.: (lambda p: (p[2], p[1]))(CM.warp([x, q[1], q[0]], SPEC)); old = SPEC0 = dict(SPEC)
    SPEC.update(F=[wp(q, SPEC['lx']) for q in old['F']], B=[wp(q, SPEC['lx']) for q in old['B']], body=[wp(q) for q in old['body']], tail=[wp(q) for q in old['tail']], tz=(wp((old['tz'][0], old['tail'][0][1]))[0], old['tz'][1]), ear=[tuple(CM.warp(np.array(q, float), old)) for q in old['ear']])
elif 'src' in SPEC:   # 다른 품종의 털색을 새 색으로: 눈·코·볼은 그대로 두고 갈색·주황 털만 바꾼다
    c = TEX[on]; L = c @ (.35, .5, .15); e_ = np.hypot((np.abs(pp[:, 0] - CX) - SPEC['eye'][0]) / (SPEC['eye'][2] * .98), (pp[:, 1] - SPEC['eye'][1]) / SPEC['eye'][3]); face = pp[:, 2] > SPEC['fz']
    keep = ((e_ < 1) & face) | (c.max(1) < .3); pink = ss(.02, .1, c[:, 2] - c[:, 1] + .04) * ss(.12, .25, c[:, 0] - c[:, 1]); x_, y_, z_ = np.abs(pp[:, 0] - CX), pp[:, 1], pp[:, 2]
    if BREED == 'maltese':
        fur = np.maximum(ss(.1, .24, c[:, 0] - c[:, 2]), pink); pink = pink * 0; new = np.array([.965, .945, .905]) * (.62 + .42 * (L / .5).clip(.35, 1.1))[:, None].clip(.72, 1.0); blush = ss(1.25, .3, np.hypot((x_ - .285) / .075, (y_ - .7) / .062)) * (z_ > .1) * .75; new = new * (1 - blush[:, None]) + np.array([1, .66, .7]) * blush[:, None]; lem = ss(.4, .48, x_) * ss(1.0, .9, y_) * .55; new = new * (1 - lem[:, None]) + new * np.array([.99, .87, .68]) * lem[:, None]
    else:
        fur = ss(.18, .35, c[:, 0] - c[:, 2]); blaze = (y_ > .93) * (x_ < .16) * ss(.7, .85, c.min(1)); fur = np.maximum(fur, blaze); L = np.where(blaze > .3, .62, L); new = np.array([.95, .82, .64]) * (.55 + .75 * L.clip(.3, .75))[:, None]
        tip = np.maximum(ss(1.2, 1.5, y_) * ss(.16, .26, x_), ss(-.55, -.8, z_) * ss(.6, .9, y_) * .8) * .75; new = new * (1 - tip[:, None]) + np.array([.6, .4, .27]) * tip[:, None]
    m = fur * ~keep * (1 - pink); TEX = TEX.copy(); TEX[on] = (c * (1 - m[:, None]) + new * m[:, None]).clip(0, 1)
_, weld = np.unique(np.round(P, 5), axis=0, return_inverse=True); weld = weld.ravel()   # 같은 자리의 점은 하나로 본다
def seam():   # 떨어져 있는 가장자리 점들
    e = np.sort(np.concatenate([weld[I[:, [0, 1]]], weld[I[:, [1, 2]]], weld[I[:, [2, 0]]]]), 1); e = e[e[:, 0] != e[:, 1]]; u, c = np.unique(e, axis=0, return_counts=True); return np.unique(u[c == 1])
b_ = seam(); c_ = np.zeros((weld.max() + 1, 3)); c_[weld] = P; mp = np.arange(len(c_))
for i in b_:   # 살짝 벌어진 틈은 가장 가까운 가장자리 점에 붙인다(머리 위 실금 없애기)
    d = np.linalg.norm(c_[b_] - c_[i], axis=1); j = b_[d < .008].min(); mp[i] = min(mp[i], mp[j])
n0 = len(b_); weld = np.unique(mp[weld], return_inverse=True)[1].ravel(); NW = weld.max() + 1; print('벌어진 가장자리 점', n0, '→', len(seam()))
E_ = np.concatenate([weld[I[:, [0, 1]]], weld[I[:, [1, 2]]], weld[I[:, [2, 0]]]]); E_ = np.unique(np.sort(E_, 1), axis=0); E_ = E_[E_[:, 0] != E_[:, 1]]
deg = np.bincount(E_.ravel(), minlength=NW).clip(1)
def spread(f):   # 이웃 평균
    o = np.zeros_like(f); np.add.at(o, E_[:, 0], f[E_[:, 1]]); np.add.at(o, E_[:, 1], f[E_[:, 0]]); return o / deg.reshape(-1, *[1] * (f.ndim - 1))
bary = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]], float); bary /= bary.sum(1, keepdims=True)
sample0 = (lambda uv: TEX0[np.clip((uv[..., 1] * TH).astype(int), 0, TH - 1), np.clip((uv[..., 0] * TW).astype(int), 0, TW - 1)]) if VAR else sample
tc_ = P[I].mean(1); neye = np.hypot((np.abs(tc_[:, 0] - CX) - SPEC['eye'][0]) / SPEC['eye'][2], (tc_[:, 1] - SPEC['eye'][1]) / SPEC['eye'][3]) > 2; neye &= np.hypot(tc_[:, 0] - SPEC['mouth'][0], tc_[:, 1] - SPEC['mouth'][1] - .06) > .13   # 까만 눈·코는 원래 까맣다
bad = np.where(((neye & (tc_[:, 2] < .4)) | (tc_[:, 2] < 0)) & (sample0(np.einsum('kb,tbc->tkc', bary, UV[I])).max(2).min(1) < (.45 if BASE == 'bichon' else np.where(tc_[:, 1] < .06, .45, .2))))[0]; bad = bad[:0] if OWN else bad; good = np.ones(len(P), bool); good[I[bad]] = False; gi = np.where(good & (sample0(UV).min(1) > (.6 if BASE == 'bichon' else .2)))[0]
def near_col(q, dd):   # 그 자리에 칠할 색과 가장 비슷한 가까운 점 (무늬 경계에서 엉뚱한 색이 튀지 않게)
    nb = gi[np.argpartition(dd, 400)[:400]]; want = CM.paint(BREED, q[None], *CM.warp(q[None], SPEC0).T, SPEC, np.zeros((1, 3)))[0]; return nb[np.argmin(((sample(UV[nb]) - want) ** 2).sum(1) + .02 * dd[np.searchsorted(gi, nb)])]
for t in bad:   # 원본에서 색이 안 칠해져 까만 삼각형(목 뒤): 가장 가까운 털색 자리를 가리키는 새 점으로 바꾼다
    dd = ((P[gi] - P[I[t]].mean(0)) ** 2).sum(1); n = gi[np.argmin(dd)]
    if VAR: n = near_col(P0[I[t]].mean(0), dd)   # 무늬 경계에서 엉뚱한 색이 튀지 않게
    k = len(P); P, N, UV, weld = np.concatenate([P, P[I[t]]]), np.concatenate([N, N[I[t]]]), np.concatenate([UV, UV[[n] * 3]]), np.concatenate([weld, weld[I[t]]]); I[t] = (k, k + 1, k + 2)
print('까만 삼각형', len(bad)); WP = np.stack([np.bincount(weld, P[:, a], NW) for a in range(3)], 1) / np.bincount(weld, minlength=NW)[:, None]
if VAR and BASE == 'bichon':   # 안경테는 빼고 만든다
    t_ = sample0(UV[I].mean(1)); I = I[~((t_[:, 2] - t_[:, 0] > .035) & (P[I].mean(1)[:, 2] > .45))]
    pa = np.arange(NW)   # 얼굴에 남은 안경 부스러기(작은 외딴 조각)도 뺀다
    while True:
        m_ = pa[weld[I]].min(1); nw = pa.copy(); [np.minimum.at(nw, weld[I[:, a]], m_) for a in range(3)]; nw = nw[nw]
        if (nw == pa).all(): break
        pa = nw
    n_ = np.bincount(pa[weld[I[:, 0]]], minlength=NW)[pa[weld[I[:, 0]]]]; cr = (n_ < 120) & (P[I].mean(1)[:, 2] > .3); print('안경 부스러기', cr.sum()); I = I[~cr]
if VAR:
    ed = np.concatenate([weld[I[:, [0, 1]]], weld[I[:, [1, 2]]], weld[I[:, [2, 0]]]]); se = np.sort(ed, 1); se, ix_, ct_ = np.unique(se, axis=0, return_index=True, return_counts=True); be = ed[ix_[ct_ == 1]]; rp = np.zeros(NW, int); rp[weld] = np.arange(len(weld)); Q0 = np.concatenate([P0, P[len(P0):]]); nxt = {}
    for a, b in be:
        if a != b: nxt.setdefault(a, []).append(b)
    nh = 0
    for a0 in list(nxt):   # 작은 구멍(안경이 붙어 있던 자리, 원본의 바늘구멍)을 둘레 털색으로 메운다
        lp, a = [], a0
        while nxt.get(a) and len(lp) < 70: lp.append(a); a = nxt[a].pop()
        if len(lp) < 3 or len(lp) >= 70: continue
        q = P[rp[lp]]
        if np.ptp(q, 0).max() > .12 and (BASE != 'bichon' or q[:, 2].min() < .3 or q[:, 1].min() < .55 or np.ptp(q, 0).max() > .3): continue
        nh += 1; cen = Q0[rp[lp]].mean(0); dd = ((P[gi] - q.mean(0)) ** 2).sum(1); n = near_col(cen, dd); k = len(P); m_ = len(lp); wl = np.array(lp)
        P, N, UV = np.concatenate([P, q]), np.concatenate([N, N[rp[lp]]]), np.concatenate([UV, UV[[n] * m_]]); weld = np.concatenate([weld, wl]); Q0 = np.concatenate([Q0, Q0[rp[lp]]])
        I = np.concatenate([I, [(k, k + i_ + 1, k + i_) for i_ in range(1, m_ - 1)]])
    print('메운 구멍', nh)
if SPEC.get('iron'):   # 털이 짧은 품종: 새겨진 곱슬결을 다려서 매끈하게 (얼굴 가운데는 그대로)
    e_ = np.minimum(np.hypot((np.abs(WP[:, 0] - CX) - SPEC['eye'][0]) / .13, (WP[:, 1] - SPEC['eye'][1]) / .13), np.hypot((WP[:, 0] - SPEC['mouth'][0]) / .14, (WP[:, 1] - SPEC['mouth'][1] - .03) / .11)); k_ = np.where(WP[:, 2] > SPEC['fz'] - .05, ss(.95, 1.6, e_), 1.)[:, None]; Z_ = WP.copy()
    for i_ in range(SPEC['iron']): Z_ = Z_ + .6 * k_ * (spread(Z_) - Z_); Z_ = Z_ - .58 * k_ * (spread(Z_) - Z_)
    P = P + (Z_ - WP)[weld]; WP = Z_
    fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); g_ = np.zeros((NW, 3)); [np.add.at(g_, weld[I[:, a]], fn) for a in range(3)]; N = (g_ / np.linalg.norm(g_, axis=1, keepdims=True).clip(1e-9))[weld]
tric = sample(UV[I].mean(1)); blue = tric[:, 2] - tric[:, 0] > .1; blue &= (P[I].mean(1)[:, 2] > .45) & bool(SPEC.get('glasses'))   # 안경테

# ---------- 앞에서 본 얼굴 그림 (안경은 빼고) ----------
DEPTH = {}; PX = SPEC.get('px', 600)   # 길이 1에 점 600개
def front(x0, x1, y0, y1):
    W, H = int((x1 - x0) * PX), int((y1 - y0) * PX); zb = np.full((H, W), -9.); out = np.zeros((H, W, 3))
    for t in np.where(~blue)[0]:
        p = P[I[t]]; q = np.stack([(p[:, 0] - x0) * PX, (y1 - p[:, 1]) * PX], 1); lo = np.floor(q.min(0)).astype(int).clip(0); hi = np.ceil(q.max(0)).astype(int); hi = np.minimum(hi, (W - 1, H - 1))
        if (hi < lo).any() or p[:, 2].max() < .2: continue
        d = (q[1, 1] - q[2, 1]) * (q[0, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (q[0, 1] - q[2, 1])
        if abs(d) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); a = ((q[1, 1] - q[2, 1]) * (gx - q[2, 0]) + (q[2, 0] - q[1, 0]) * (gy - q[2, 1])) / d; b = ((q[2, 1] - q[0, 1]) * (gx - q[2, 0]) + (q[0, 0] - q[2, 0]) * (gy - q[2, 1])) / d; c = 1 - a - b
        z = a * p[0, 2] + b * p[1, 2] + c * p[2, 2]; ok = (a > -.02) & (b > -.02) & (c > -.02) & (z > zb[gy, gx])
        if not ok.any(): continue
        u = a[..., None] * UV[I[t, 0]] + b[..., None] * UV[I[t, 1]] + c[..., None] * UV[I[t, 2]]; zb[gy[ok], gx[ok]] = z[ok]; out[gy[ok], gx[ok]] = sample(u[ok])
    DEPTH[(x0, x1, y0, y1)] = zb; return out
def grid(box): x0, x1, y0, y1 = box; W, H = int((x1 - x0) * PX), int((y1 - y0) * PX); return np.meshgrid(x0 + (np.arange(W) + .5) / PX, y1 - (np.arange(H) + .5) / PX)
def heal(img, mask):   # 가린 곳을 둘레 색으로 부드럽게 메운다
    o = img.copy(); o[mask] = img[~mask].mean(0)
    for r in (24, 12, 6, 3, 1):
        for _ in range(60):
            q = (np.roll(o, r, 0) + np.roll(o, -r, 0) + np.roll(o, r, 1) + np.roll(o, -r, 1)) / 4; o[mask] = q[mask]
    return o
EX, EY, ERX, ERY = SPEC['eye']; MX, MY = SPEC['mouth']; FZ = SPEC['fz']
EB = (CX - EX - .17, CX + EX + .17, EY - .15, EY + .15); MS = SPEC.get('ms', 1); MB = (MX - .17 * MS, MX + .17 * MS, MY - .12 * MS, MY + .07 * MS)
fe, fm = front(*EB), front(*MB); xe, ye = grid(EB); xm, ym = grid(MB)
eye_r = lambda k=1, dx=0, dy=0: np.minimum(np.hypot((xe - CX - EX) / (ERX * k), (ye - EY - dy) / (ERY * k)), np.hypot((xe - CX + EX) / (ERX * k), (ye - EY - dy) / (ERY * k)))
base_e = heal(fe, eye_r() < 1.42); base_m = heal(fm, (np.hypot((xm - MX) / SPEC.get('mr', (.085, .034))[0], (ym - MY) / SPEC.get('mr', (.085, .034))[1]) < 1) & (ym < MY + .022 * MS))
INK = (74, 46, 40); SS = 3
def draw(base, box, fn, k=1):   # k: 입 그림을 (MX, MY)를 가운데로 키우는 배율
    H, W = base.shape[:2]; im = Image.fromarray((base.clip(0, 1) * 255).astype('u1')).resize((W * SS, H * SS), Image.BICUBIC); d = ImageDraw.Draw(im); q = lambda x, y: ((MX + (x - MX) * k - box[0]) * PX * SS, (box[3] - MY - (y - MY) * k) * PX * SS)
    fn(im, d, q); return np.asarray(im.resize((W, H), Image.LANCZOS)).astype(float) / 255
def curve(d, q, pts, w, col=INK):   # 끝이 둥근 붓 선
    for (x, y), k in zip(pts, np.linspace(-1, 1, len(pts))):
        r = w * (1 - .45 * abs(k) ** 3) * PX * SS / 2; a, b = q(x, y); d.ellipse((a - r, b - r, a + r, b + r), fill=col)
def eyes_line(up):   # up=1 웃는 눈(∩), -1 감은 눈(◡)
    def f(im, d, q):
        for s in (-1, 1):
            t = np.linspace(-1, 1, 90); w = .066; curve(d, q, [(CX + s * EX + w * a, EY - .012 + up * (.036 * (1 - a * a) - .014)) for a in t], .017)
            if up < 0:
                for a, l in ((.72, .02), (.95, .024)): x, y = CX + s * (EX + w * a), EY - .012 - (.036 * (1 - a * a) - .014); curve(d, q, [(x + s * l * k * .8, y - l * k * .7) for k in np.linspace(0, 1, 20)], .008)
    return f
def lids(im, d, q):   # 슬픈 눈: 바깥쪽이 처진 눈꺼풀이 위를 덮는다
    b = Image.fromarray((base_e.clip(0, 1) * 255).astype('u1')).resize(im.size, Image.BICUBIC); m = Image.new('L', im.size, 0); md = ImageDraw.Draw(m)
    for s in (-1, 1):
        ln = [(CX + s * (EX + a * .095), EY + .05 - .036 * a - .012 * (a * a)) for a in np.linspace(-1, 1, 60)]; md.polygon([q(*p) for p in ln] + [q(CX + s * (EX + .1), EY + .14), q(CX + s * (EX - .1), EY + .14)], fill=255)
    im.paste(b, (0, 0), m)
    for s in (-1, 1): curve(d, q, [(CX + s * (EX + a * .078), EY + .05 - .036 * a - .012 * a * a) for a in np.linspace(-1, 1, 70)], .013)
def wide(im, d, q):   # 놀란 눈: 눈 그림을 1.15배로
    H, W = fe.shape[:2]; K = 1.15; src = Image.fromarray((fe * 255).astype('u1')).resize(im.size, Image.BICUBIC)
    for s in (-1, 1):
        cx, cy = q(CX + s * EX, EY); big = src.transform(im.size, Image.AFFINE, (1 / K, 0, cx - cx / K, 0, 1 / K, cy - cy / K), Image.BICUBIC); m = Image.new('L', im.size, 0); r = (ERX * 1.02 * K * PX * SS, ERY * 1.04 * K * PX * SS); ImageDraw.Draw(m).ellipse((cx - r[0], cy - r[1], cx + r[0], cy + r[1]), fill=255); im.paste(big, (0, 0), m.filter(ImageFilter.GaussianBlur(SS * 3)))
def mouth_open(w, h, tongue, top):
    def f(im, d, q):
        t = np.linspace(0, math.pi, 60); lipy = MY + .004
        shape = [(MX - w * math.cos(a), lipy - .006 * math.sin(a) * top) for a in t] + [(MX + w * math.cos(a), lipy - h * math.sin(a)) for a in t]
        m = Image.new('L', im.size, 0); ImageDraw.Draw(m).polygon([q(*p) for p in shape], fill=255); lay = Image.new('RGB', im.size, (126, 44, 52)); ld = ImageDraw.Draw(lay)
        if tongue: a, b = q(MX - w * .62, lipy - h * .45), q(MX + w * .62, lipy - h * 1.35); ld.ellipse((*a, *b), fill=(246, 138, 150)); curve(ld, q, [(MX, lipy - h * k) for k in np.linspace(.5, .85, 20)], .006, (226, 108, 124))
        im.paste(lay, (0, 0), m); curve(d, q, [(MX - w * 1.12 * math.cos(a), lipy + .004 - .01 * math.sin(a) + .008 * abs(math.cos(a)) ** 6) for a in t], .011)
        curve(d, q, [(MX + w * math.cos(a), lipy - h * math.sin(a)) for a in t], .008); curve(d, q, [(MX, lipy + k) for k in np.linspace(0, .024, 12)], .008)
    return f
def mouth_o(im, d, q):
    a, b = q(MX - .021, MY + .004), q(MX + .021, MY - .05); d.ellipse((*a, *b), fill=(126, 44, 52), outline=INK, width=int(.008 * PX * SS)); curve(d, q, [(MX, MY + k) for k in np.linspace(.004, .024, 12)], .008)
def mouth_sad(im, d, q): curve(d, q, [(MX + .042 * a, MY - .012 - .02 * a * a) for a in np.linspace(-1, 1, 50)], .011); curve(d, q, [(MX, MY + k) for k in np.linspace(-.012, .024, 12)], .008)
zb_ = DEPTH[EB]; er_ = eye_r(); EZ = float(np.median(zb_[er_ < 1])); zb_ = EZ - .2 + .4 * np.asarray(Image.fromarray(((np.where(zb_ < -1, EZ, zb_) - EZ + .2) / .4 * 255).clip(0, 255).astype('u1')).filter(ImageFilter.GaussianBlur(PX * .012))) / 255.
feather_e = (1 - ss(1.2, 1.62, er_)) * np.maximum(1 - ss(EZ + .05, EZ + .13, zb_), 1 - ss(1.04, 1.22, er_))   # 눈꺼풀 판은 둘레와 주둥이 쪽에서 서서히 사라진다 (면이 잘린 자리가 보이면 찢어진 것 같다)
feather_m = 1 - ss(.82, 1, np.hypot((xm - MX) / .125, (ym - MY + .012 * MS) / .068) / MS)
FACES = [('MB_eyeSleep', EB, draw(base_e, EB, eyes_line(-1)), feather_e), ('MB_eyeHappy', EB, draw(base_e, EB, eyes_line(1)), feather_e), ('MB_eyeSad', EB, draw(fe, EB, lids), feather_e), ('MB_eyeWide', EB, draw(base_e, EB, wide), feather_e),
         ('MB_mouthOpen', MB, draw(base_m, MB, mouth_open(.05, .058, True, 1), MS), feather_m), ('MB_mouthO', MB, draw(base_m, MB, mouth_o, MS), feather_m), ('MB_mouthSad', MB, draw(base_m, MB, mouth_sad, MS), feather_m)]
ATLAS = np.zeros((1024, 1024, 4)); ATLAS[..., :3] = base_e[4, 4]; place = {}; cx_ = cy_ = rowh = 0
for n, box, img, al in FACES:
    h, w = al.shape
    if cx_ + w > 1024: cx_, cy_, rowh = 0, cy_ + rowh + 4, 0
    ATLAS[cy_:cy_ + h, cx_:cx_ + w, :3] = np.where(al[..., None] > .004, img, base_e[4, 4]); ATLAS[cy_:cy_ + h, cx_:cx_ + w, 3] = al; place[n] = (cx_, cy_); cx_ += w + 4; rowh = max(rowh, h)

# ---------- 털: 동글동글한 뭉치(솜사탕) ----------
rng = np.random.default_rng(7); CELL, AMP, TONE = SPEC['curl']; JIT = rng.random((32, 32, 32, 3))
def puff(p):   # 가까운 털 뭉치 가운데까지의 거리 → 가운데 1, 골 0
    g = p / CELL; f = np.floor(g).astype(int); best = np.full(len(p), 9.)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1): c = f + (dx, dy, dz); q = c + JIT[c[:, 0] % 32, c[:, 1] % 32, c[:, 2] % 32]; best = np.minimum(best, ((g - q) ** 2).sum(1))
    return 1 - np.sqrt(best).clip(0, 1)
def calm(p):   # 눈·입·안경 둘레와 발바닥은 매끈하게
    e = np.minimum(np.hypot((p[:, 0] - CX - EX) / .2, (p[:, 1] - EY) / .19), np.hypot((p[:, 0] - CX + EX) / .2, (p[:, 1] - EY) / .19)); m = np.hypot(p[:, 0] / .2, (p[:, 1] - MY - .04 * MS) / .15) / MS; return 1 - (1 - ss(.9, 1.25, np.minimum(e, m))) * (p[:, 2] > FZ - .05)
WN = np.zeros((NW, 3)); np.add.at(WN, weld, N); WN /= np.linalg.norm(WN, axis=1, keepdims=True).clip(1e-6)
rep = np.zeros(NW, int); rep[weld] = np.arange(len(P)); isglass = np.zeros(NW, bool); isglass[weld[I[blue]]] = True
bump = (puff(WP) - .42) * 2 * AMP * calm(WP) * ss(.02, .1, WP[:, 1]) * ~isglass
col = TEX[on]; furry = ss(.55, .7, col.min(1)) * (1 - ss(.1, .2, col.max(1) - col.min(1))) if BREED == 'bichon' else ss(.35, .5, col.max(1))
strand = np.sin(150 * pp[:, 0] + 40 * pp[:, 1] + 6 * np.sin(31 * pp[:, 2])) * np.sin(140 * pp[:, 2] - 60 * pp[:, 1] + 6 * np.sin(27 * pp[:, 0]))
k_ = furry * calm(pp); lum = 1 + k_ * (TONE * (puff(pp) - .5) + .02 * strand); TEX2 = TEX.copy(); TEX2[on] = (col * lum[:, None] * (1 - k_[:, None] * np.array([0, .012, .035]) * (1 - puff(pp))[:, None])).clip(0, 1)
if SPEC.get('fur') is not None: TEX2[on] = LF_.coat(pp, TEX2[on])
hole = np.zeros_like(on); hole[on] = False if VAR or OWN else (col.max(1) < (.5 if BASE == 'bichon' else np.where(pp[:, 1] < .06, .5, .2))) & (calm(pp) > .6); print('색이 안 칠해진 점', hole.sum()); on2 = on & ~hole   # 목 뒤 접힌 곳처럼 까맣게 남은 자리는 둘레 털색으로 메운다
full = on2.copy()   # 그림 조각 둘레로 색을 번지게 해서 이음선이 어둡게 비치지 않게
for _ in range(40):
    s_, c_n = np.zeros_like(TEX2), np.zeros(full.shape)
    for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): m = np.roll(full, d, ax); s_ += np.roll(TEX2, d, ax) * m[..., None]; c_n += m
    g = ~full & (c_n > 0); TEX2[g] = s_[g] / c_n[g][:, None]; full |= g

# ---------- 크기·다리 길이 ----------
KL, TOP = SPEC['legs']; hmax = P[:, 1].max() if SPEC.get('fur') is None else 1.449; Hn = hmax + TOP * (KL - 1); K = SPEC['h'] / Hn
def place3(p):   # 다리만 길게 → 전체 높이 h → 발 가운데가 제자리(z=-.1)
    p = np.array(p, dtype=float); y = p[..., 1]; p[..., 1] = np.where(y < TOP, y * KL, y + TOP * (KL - 1)); p *= K; p[..., 2] -= CZ; return p
CZ = 0; CZ = (SPEC['F'][3][0] + SPEC['B'][3][0]) / 2 * K + .1
def soft_(f, k):
    for _ in range(k): f = .5 * f + .5 * spread(f)
    return f
if SPEC.get('fur') is not None:   # 바탕 모델 다리·배에 새겨진 털 조각 모양의 턱을 고른다 (발끝과 가슴 앞은 그대로)
    e_ = np.sort(np.concatenate([weld[I[:, [0, 1]]], weld[I[:, [1, 2]]], weld[I[:, [2, 0]]]]), 1); e_ = e_[e_[:, 0] != e_[:, 1]]; u_, c_ = np.unique(e_, axis=0, return_counts=True); rim = np.zeros(NW, bool); rim[np.unique(u_[c_ == 1])] = True
    k_ = (ss(.085, .13, WP[:, 1]) * ss(.42, .34, WP[:, 1]) * ss(.24, .14, WP[:, 2])); print('다리 둘레 터진 점', int((rim & (k_ > .1)).sum())); k_ = k_[:, None]; S_ = WP.copy()
    for _ in range(36):
        for q_ in (.6, -.62): S_ = S_ + k_ * q_ * (spread(S_) - S_)
        S_ = S_ + k_ * .1 * (spread(S_) - S_)
    WP = S_
newW = place3(WP + WN * bump[:, None] + (soft_(LF_.puff(WP, WN), 4) if SPEC.get('fur') is not None else 0)); newP = newW[weld]
fn = np.cross(newP[I[:, 1]] - newP[I[:, 0]], newP[I[:, 2]] - newP[I[:, 0]]); nn = np.zeros((NW, 3)); [np.add.at(nn, weld[I[:, a]], fn) for a in range(3)]; l_ = np.linalg.norm(nn, axis=1, keepdims=True); nn = np.where(l_ > 1e-7, nn / l_.clip(1e-9), np.where(np.linalg.norm(WN, axis=1, keepdims=True) > .5, WN, (0, 1, 0)))
if SPEC.get('fur') is not None: k_ = (LF_.body(WP) * .8)[:, None]; nn = nn * (1 - k_) + soft_(nn, 4) * k_; k_ = (ss(.1, .16, np.abs(WP[:, 0])) * ss(.78, .86, WP[:, 1]) * ss(.34, .24, WP[:, 2]))[:, None]; nn = nn * (1 - k_) + soft_(nn, 14) * k_; nn /= np.linalg.norm(nn, axis=1, keepdims=True).clip(1e-9)   # 긴 털은 빛을 부드럽게 받는다
newN = nn[weld]   # 방향 없는 점은 까맣게 나오니 원래 방향으로

# ---------- 뼈대 (fit_real.py와 같은 이름 21개) ----------
j3 = lambda zy, x=0: place3([x, zy[1], zy[0]])
JN = {'root': None, 'spine': 'root', 'chest': 'spine', 'neck': 'chest', 'head': 'neck', 'earL': 'head', 'earR': 'head', 'tail': 'spine', 'tail2': 'tail'}; HEAD, TAIL = {}, {}
B = [j3(q) for q in SPEC['body']]; HEAD.update(root=B[0], spine=B[0], chest=B[1], neck=j3(SPEC['neck']), head=j3(SPEC['head']), tail=j3(SPEC['tail'][0]), tail2=j3(SPEC['tail'][1]))
TAIL.update(root=B[0] + (0, .15, 0), spine=B[1], chest=B[2], neck=j3(SPEC['head']), head=j3(SPEC['head']) + (0, .06, .12), tail=j3(SPEC['tail'][1]), tail2=j3(SPEC['tail'][2])); LEG = {}
for s, sd in ((-1, 'L'), (1, 'R')):
    (a, b, c), (d, e, f) = SPEC['ear']; HEAD['ear' + sd], TAIL['ear' + sd] = place3([s * a, b, c]), place3([s * d, e, f])
    for q in 'FB':
        L = LEG[q + sd] = [j3(p, s * SPEC.get('lxb' if q == 'B' else 'lx', SPEC['lx']) * (.8 if i == 0 else 1)) for i, p in enumerate(SPEC[q])]
        for i, n in enumerate(('up', 'low', 'foot')): HEAD[n + q + sd], TAIL[n + q + sd] = L[i], L[i + 1]; JN[n + q + sd] = ('chest' if q == 'F' else 'spine') if i == 0 else ('up', 'low')[i - 1] + q + sd
NAMES = list(JN); IX = {n: i for i, n in enumerate(NAMES)}
def rest(n): y = TAIL[n] - HEAD[n]; y /= np.linalg.norm(y); x = np.array([1., 0, 0]); x -= y * (x @ y); x /= np.linalg.norm(x); return np.stack([x, y, np.cross(x, y)], 1)
REST = {n: rest(n) for n in NAMES}

# ---------- 살 붙이기: 확실한 곳을 정해 두고 나머지는 이웃 평균으로 채운다 ----------
x, y, z = WP.T; (cz, cy), (nz, ny) = SPEC['chin'], SPEC['nape']; line = cy + (cz - z) * (ny - cy) / (cz - nz)
def fill(seeds, it=500):   # seeds: {이름: 확실한 점}
    k = list(seeds); w = np.zeros((NW, len(k))); fixed = np.zeros(NW, bool)
    for i, n in enumerate(k): m = seeds[n] & ~fixed; w[m, i] = 1; fixed |= m
    s0 = w.copy(); w[~fixed] = 1 / len(k)
    for _ in range(it): w = np.where(fixed[:, None], s0, spread(w))
    return dict(zip(k, (w / w.sum(1, keepdims=True).clip(1e-9)).T))
SF = SPEC['soft']; side = np.abs(x) > SPEC['side']; eb = SPEC.get('eb'); side = side if not eb else (np.abs(x) > eb[0]) & (y > eb[1]) & (z > eb[2]) & (z < eb[3]); hd = (y > line + SF) | side; TZ, TY = SPEC['tz']; tl = (z < TZ) & (y > TY)
q1 = fill(dict(tail=tl, head=hd & ~tl & (z > TZ + .16), body=((y < line - SF) | (z < TZ + .16)) & ~side & (z > TZ + .1)))
zc = (SPEC['F'][3][0] + SPEC['B'][3][0]) / 2; low = y < SPEC['low']; legs = {q + s: low & ((z > zc) if q == 'F' else (z <= zc)) & ((x < 0) if s == 'L' else (x >= 0)) for q in 'FB' for s in 'LR'}
q2 = fill(dict(legs, trunk=(y > SPEC.get('trunk', .47)) | (hd & (y > .3)) | tl)); W = np.zeros((NW, len(NAMES)))
e0_, e1_, e2_, e3_ = SPEC['earw'][1:]; ear = ss(e0_, e1_, np.abs(x)) * (1 - ss(e2_, e3_, y) if SPEC['earw'][0] == 'hang' else ss(e2_, e3_, y)) * q1['head']; ear = np.maximum(ear, ss(*SPEC['eartop'], y) * (np.abs(x) > .1) * q1['head']) if 'eartop' in SPEC else ear; nk = 4 * q1['head'] * (1 - q1['head']) * .5
W[:, IX['earL']], W[:, IX['earR']] = ear * (x < 0), ear * (x > 0); W[:, IX['neck']] = nk * (1 - ear); W[:, IX['head']] = (q1['head'] - ear) * (1 - nk).clip(0)
t2 = ss(SPEC['tail'][1][1] - .08, SPEC['tail'][1][1] + .1, y) if 'tzz' not in SPEC else ss(*SPEC['tzz'], -z); W[:, IX['tail']], W[:, IX['tail2']] = q1['tail'] * (1 - t2), q1['tail'] * t2
bd = q1['body'] * q2['trunk']; c_ = ss(SPEC['body'][1][0] - .14, SPEC['body'][1][0] + .14, z); W[:, IX['chest']] = bd * c_; W[:, IX['spine']] = bd * (1 - c_)
for q in 'FB':
    k1 = 1 - ss(SPEC[q][1][1] - .07, SPEC[q][1][1] + .07, y); k2 = 1 - ss(SPEC[q][2][1] - .04, SPEC[q][2][1] + .04, y)
    for s in 'LR': l = q2[q + s] * q1['body']; W[:, IX['up' + q + s]], W[:, IX['low' + q + s]], W[:, IX['foot' + q + s]] = l * (1 - k1), l * k1 * (1 - k2), l * k1 * k2
o = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, o, 1); w4 = np.where(w4 < .01, 0, w4); w4 /= w4.sum(1, keepdims=True); JO, W4 = o[weld].astype('u1'), w4[weld]   # 무게는 소수로 둔다: 정수로 줄이면 three r128의 누르기 판정(boneTransform)이 틀린다

# ---------- 동작: fit_real.py의 걸음·자세 계산 (y=-z, z=y) ----------
yz = lambda p: np.array([-p[2], p[1]]); R = math.radians; KH = SPEC['h']; tau = 2 * math.pi; sn = lambda t: math.sin(tau * t)
def Rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def Ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def Rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def quat(m):
    t = np.trace(m)
    if t > 0: s = math.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = math.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2; q = [0] * 4; q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s
    return np.array(q)
J2 = {q: [yz(p) for p in L] for q, L in LEG.items()}; B0, B1 = yz(B[0]), yz(B[1]); SITD, LIED = (d * KH for d in SPEC['drop']); LF, LB = J2['FL'][0][1], J2['BL'][0][1]
ang = lambda d: math.atan2(d[1], d[0]); rot = lambda p, a, c: np.array([c[0] + (p[0] - c[0]) * math.cos(a) - (p[1] - c[1]) * math.sin(a), c[1] + (p[0] - c[0]) * math.sin(a) + (p[1] - c[1]) * math.cos(a)]); ln = lambda d: math.hypot(*d)
wr = lambda a: math.degrees((a + math.pi) % tau - math.pi)
def pose(dy=0, dz=0, pitch=0, sp=0, ch=0, feet=None, neck=0, head=0, yaw=0, tilt=0, tail=0, wag=0, ear=0, roll=0):
    feet = feet or {}; T = {}
    def turn(n, x=0, y=0, z=0): T[n] = Ry(R(z)) @ Rz(-R(y)) @ Rx(R(x))   # x: 숙이기, y: 갸웃, z: 좌우로 돌리기
    turn('root', pitch, roll); turn('spine', sp); turn('chest', ch); turn('neck', neck, 0, yaw * .4); turn('head', head, tilt, yaw * .6); turn('tail', tail, 0, wag * .6); turn('tail2', 0, 0, wag * .6); turn('earL', 0, ear); turn('earR', 0, -ear)
    for q, ps in J2.items():
        bd = R(pitch + sp); h = rot(ps[0], bd, B0)
        if q[0] == 'F': h = rot(rot(ps[0], R(ch), B1), bd, B0); bd += R(ch)
        h = h + (dy, dz); fy, fz, fp = feet.get(q, (0, 0, 0)); a3 = R(fp); toe = ps[3] + (fy, fz); tg = toe + rot(ps[2] - ps[3], a3, (0, 0)); l1, l2 = ln(ps[1] - ps[0]), ln(ps[2] - ps[1]); d = tg - h; D = max(abs(l1 - l2) * 1.02, min((l1 + l2) * .999, ln(d)))
        c1 = math.acos(max(-1, min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D)))); r1, r2 = ps[1] - ps[0], ps[2] - ps[0]; sg = 1 if r2[0] * r1[1] - r2[1] * r1[0] > 0 else -1; g1 = ang(d) + sg * c1
        kn = h + (l1 * math.cos(g1), l1 * math.sin(g1)); hk = h + (D * math.cos(ang(d)), D * math.sin(ang(d))); a1 = g1 - ang(r1); a2 = ang(hk - kn) - ang(ps[2] - ps[1]); turn('up' + q, wr(a1 - bd)); turn('low' + q, wr(a2 - a1)); turn('foot' + q, wr(a3 - a2))
    return {n: quat((REST[JN[n]] if JN[n] else np.eye(3)).T @ T[n] @ REST[n]) for n in NAMES}, HEAD['root'] + (0, dz, -dy)
ACTS = {}
def action(name, frames, fn, loop=True):
    fs = list(frames); st = fs[1] - fs[0]; ks = [fn(f) for f in fs] + ([fn(fs[0])] if loop else []); ts = [f / 24 for f in fs] + ([(fs[-1] + st) / 24] if loop else [])
    qs = {n: np.array([k[0][n] for k in ks]) for n in NAMES}
    for q in qs.values():
        for i in range(1, len(q)):
            if q[i] @ q[i - 1] < 0: q[i] *= -1
    ACTS[name] = (np.array(ts), qs, np.array([k[1] for k in ks]))
def step(ph, S, lift, duty, fold):
    ph %= 1
    if ph < duty: return (-S / 2 + S * ph / duty, 0, 0)
    u = (ph - duty) / (1 - duty); return (S / 2 - S * (u * u * (3 - 2 * u)), lift * math.sin(math.pi * u), fold * math.sin(math.pi * u) * (1 - .5 * u))
FT = ('BL', 0), ('FL', .25), ('BR', .5), ('FR', .75)
action('idle', range(0, 72, 4), lambda f: pose(dz=.006 * KH * sn(f / 36) - .006 * KH, ch=.8 * sn(f / 36), neck=1.2 * sn(f / 36 + .1), yaw=9 * sn(f / 72), tilt=5 * sn(f / 72 + .2), wag=26 * sn(f / 18), ear=4 * sn(f / 36)))
action('walk', range(0, 24, 2), lambda f: pose(dz=-.02 * KH + .008 * KH * sn(f / 12), feet={q: step(f / 24 + o, .62 * LF, .16 * LF, .62, 45 if q[0] == 'F' else 25) for q, o in FT}, ch=1.2 * sn(f / 12), wag=20 * sn(f / 12), ear=5 * sn(f / 12)))
action('run', range(0, 14), lambda f: pose(dz=-.03 * KH + .035 * KH * sn(f / 7 + .1), pitch=4 * sn(f / 14), sp=-3 * sn(f / 14), ch=5 * sn(f / 14), neck=-5 * sn(f / 14), feet={q: step(f / 14 + o, LF, .34 * LF, .42, 60 if q[0] == 'F' else 35) for q, o in (('BL', 0), ('BR', .1), ('FL', .5), ('FR', .6))}, tail=-15, wag=10 * sn(f / 7), ear=12 * sn(f / 7)))
def jump(f):
    u = f / 20; cr = math.sin(math.pi * min(1, u / .25)) if u < .25 else 0; ar = math.sin(math.pi * min(1, max(0, (u - .2) / .65))); h = .45 * ar
    return pose(dz=-.2 * LF * cr + h, pitch=-9 * ar + 5 * cr, feet={q: ((.12 if q[0] == 'F' else .22) * LF * ar, h + .22 * LF * ar * (q[0] == 'F'), (50 if q[0] == 'F' else 30) * ar) for q in J2}, neck=5 * ar, tail=-18 * ar, ear=-20 * ar)
action('jump', range(21), jump, False)
def happy(f, k=1):
    t = f / 20; a, b = max(0, sn(t)), max(0, -sn(t)); up = .34 * LF * k
    return pose(dz=-.03 * LF + .07 * LF * abs(sn(t)), feet={'FL': (-.05 * LF * a, up * a, 40 * a), 'FR': (-.05 * LF * b, up * b, 40 * b)}, pitch=-3, neck=-4, tilt=9 * sn(t), yaw=6 * sn(t), wag=44 * sn(3 * t), ear=12 * sn(2 * t))
action('happy', range(20), happy)
def dance(f):   # 앞발 뒷발을 번갈아 들며 좌우로 흔들흔들
    t = f / 32; r = sn(t); a, b = max(0, r), max(0, -r); hop = abs(sn(t)) * .09 * LF
    return pose(dz=hop - .03 * LF, roll=7 * r, pitch=-4 + 4 * sn(2 * t), feet={'FL': (0, .4 * LF * a, 35 * a), 'BR': (0, .22 * LF * a, 20 * a), 'FR': (0, .4 * LF * b, 35 * b), 'BL': (0, .22 * LF * b, 20 * b)}, tilt=-14 * r, yaw=10 * sn(t + .25), neck=3 * sn(2 * t), wag=40 * sn(4 * t), ear=16 * sn(2 * t))
action('dance', range(32), dance)
def folded(q, fwd, h=.035): ps = J2[q]; flat = math.degrees(math.atan2(-.12, -1) - ang(ps[3] - ps[2])); return (fwd, h * KH - ps[3][1], (flat + 180) % 360 - 180)
S0 = J2['FL'][0]; ARM = ln(S0 - B0); e0 = math.asin((S0[1] - B0[1]) / ARM)
def sit(f, wave=False, beg=0):
    t = f / 32; want = min(.98, (S0[1] - (B0[1] - SITD)) / ARM); p = math.degrees(math.asin(want) - e0) + 26 * beg; dy = S0[0] - (B0[0] - ARM * math.cos(math.asin(want))) + .05 * LF; ft = {q: folded(q, dy - .3 * LB) for q in ('BL', 'BR')}; w = sn(2 * t)
    A = SPEC.get('arm', 1)   # 다리가 짧은 품종은 앞발을 덜 든다(배가 늘어나지 않게)
    if wave: ft['FR'] = (-.42 * LF * A, (.62 * LF + .14 * LF * w) * A, -35 + 18 * w)
    if beg:   # 조르기: 엉덩이로 앉아 두 앞발을 모으고 까딱까딱
        for q, o in (('FL', 0), ('FR', .5)): ft[q] = (.02 * LF, (1.0 if A == 1 else .85) * LF + .1 * LF * sn(2 * t + o), -60 * A)
    return pose(dy=dy, dz=-SITD, pitch=-p, feet=ft, neck=p * .55, head=p * .35 + 2 * sn(t), yaw=0 if wave else 6 * sn(t), tilt=9 if wave else 5 * sn(t) + 8 * beg, wag=26 * sn(3 * t if wave or beg else 2 * t), ear=4 * sn(t))
action('sit', range(0, 32, 2), sit); action('wave', range(32), lambda f: sit(f, True)); action('beg', range(32), lambda f: sit(f, False, 1))
def lie(f, sl):
    t = f / 64; ft = {q: folded(q, -.1 * LB) for q in ('BL', 'BR')}; ft.update({q: folded(q, -.55 * LF, .03) for q in ('FL', 'FR')})
    if sl: return pose(dz=-LIED + .008 * KH * sn(t), feet=ft, neck=9, head=5 + 1.2 * sn(t), yaw=8, tilt=9, tail=12, wag=22, ear=-5)
    return pose(dz=-LIED + .006 * KH * sn(2 * t), feet=ft, neck=-2 + 1.5 * sn(2 * t), yaw=14 * sn(t), tilt=7 * sn(t + .2), wag=26 * sn(4 * t), ear=5 * sn(2 * t))
action('sleep', range(0, 64, 8), lambda f: lie(f, True)); action('lie', range(0, 64, 4), lambda f: lie(f, False))

FUR = SPEC.get('fur') is not None
if FUR:   # 깃털 꼬리: 새 덩어리를 만들고 그림의 빈 자리에 색을 칠한다
    tV, tU, tT, _ = LF_.tail(SPEC['fur']); (w_, h_), (x0, y0) = next(((q, r) for q in ((96, 224), (80, 192), (64, 160), (56, 128), (48, 96), (40, 80)) if (r := LF_.room(on, q[0] + 12, q[1] + 12))), (0, 0)); print('꼬리 그림 칸', w_, h_); root_ = np.median(TEX2[on][(pp[:, 2] < -.25) & (pp[:, 1] > .36)], 0); TEX2[y0:y0 + h_ + 12, x0:x0 + w_ + 12] = np.pad(LF_.tail_paint(w_, h_, root_), ((6, 6), (6, 6), (0, 0)), 'edge'); tU = (tU * (w_ - 1, h_ - 1) + (x0 + 6.5, y0 + 6.5)) / (TW, TH)
    fV = place3(tV); fN = np.zeros_like(fV); fn = np.cross(fV[tT[:, 1]] - fV[tT[:, 0]], fV[tT[:, 2]] - fV[tT[:, 0]]); q_ = np.unique(np.round(fV, 5), axis=0, return_inverse=True)[1].ravel(); g_ = np.zeros((q_.max() + 1, 3)); [np.add.at(g_, q_[tT[:, a]], fn) for a in range(3)]; fN = g_[q_]; fN /= np.linalg.norm(fN, axis=1, keepdims=True).clip(1e-9)
    if (fN * (fV - fV.mean(0))).sum() < 0: fN, tT = -fN, tT[:, ::-1]
    t_ = ss(*SPEC['tzz'], -tV[:, 2]); t_ = np.where(tV[:, 1] > .6, 1, t_); fJ = np.tile(np.array([[IX['tail'], IX['tail2'], 0, 0]], 'u1'), (len(fV), 1)); fW = np.stack([1 - t_, t_, 0 * t_, 0 * t_], 1)
    # 귀: 새 곡면을 머리에 꽂는다 (예전 귀가 쓰던 그림 자리를 다시 쓴다)
    eV, eU, eT, eS = LF_.ears(); use = on.copy(); use[y0:y0 + h_ + 12, x0:x0 + w_ + 12] = True; (w_, h_), (x0, y0) = next(((q, r) for q in ((160, 112), (128, 96), (112, 80), (96, 64), (64, 48)) if (r := LF_.room(use, q[0] + 12, q[1] + 12))), (0, 0)); print('귀 그림 칸', w_, h_); tan_ = np.median(TEX2[on][(np.abs(pp[:, 0]) > .14) & (pp[:, 1] > .84) & (pp[:, 2] < .22)], 0)
    TEX2[y0:y0 + h_ + 12, x0:x0 + w_ + 12] = np.pad(LF_.ear_paint(w_, h_, tan_), ((6, 6), (6, 6), (0, 0)), 'edge'); UV[UV[:, 0] < -5] = (x0 + 6 + w_ * .75) / TW, (y0 + 6 + h_ / 2) / TH; eU = (eU * (w_ - 1, h_ - 1) + (x0 + 6.5, y0 + 6.5)) / (TW, TH); q_ = place3(eV); fn = np.cross(q_[eT[:, 1]] - q_[eT[:, 0]], q_[eT[:, 2]] - q_[eT[:, 0]]); c_ = np.unique(np.round(q_, 5), axis=0, return_inverse=True)[1].ravel(); g_ = np.zeros((c_.max() + 1, 3)); [np.add.at(g_, c_[eT[:, a]], fn) for a in range(3)]; eN = g_[c_]; eN /= np.linalg.norm(eN, axis=1, keepdims=True).clip(1e-9)
    if eN[len(eN) // 4 // 25 * 25 + 6, 2] < 0: eN, eT = -eN, eT[:, ::-1]   # 안쪽(분홍)이 앞을 본다
    k_ = np.maximum(ss(e0_, e1_, np.abs(eV[:, 0])) * ss(e2_, e3_, eV[:, 1]), ss(*SPEC['eartop'], eV[:, 1])); eJ = np.stack([np.where(eS < 0, IX['earL'], IX['earR']), np.full(len(eS), IX['head']), 0 * eS, 0 * eS], 1).astype('u1'); eW = np.stack([k_, 1 - k_, 0 * k_, 0 * k_], 1)
    tT = np.concatenate([tT, eT + len(fV)]); fV, fN, tU, fJ, fW = [np.concatenate(q) for q in ((fV, q_), (fN, eN), (tU, eU), (fJ, eJ), (fW, eW))]

# ---------- 쓰기 ----------
G = dict(asset=dict(version='2.0', generator='malang cute_dog.py'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], skins=[], animations=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)]); buf = bytearray()
def view(b, **kw):
    while len(buf) % 4: buf.append(0)
    G['bufferViews'].append(dict(buffer=0, byteOffset=len(buf), byteLength=len(b), **kw)); buf.extend(b); return len(G['bufferViews']) - 1
def put(a, typ, ct, mm=False, **kw):
    a = np.ascontiguousarray(a, dtype=CT[ct]); d = dict(bufferView=view(a.tobytes(), **kw), componentType=ct, count=len(a) if typ != 'SCALAR' else a.size, type=typ)
    if mm: b = a.reshape(d['count'], -1); d.update(min=b.min(0).tolist(), max=b.max(0).tolist())
    if ct == 5122 or typ == 'VEC2' and ct == 5123: d['normalized'] = True
    G['accessors'].append(d); return len(G['accessors']) - 1
def image(a, mode, **kw): f = io.BytesIO(); Image.fromarray((a.clip(0, 1) * 255 + .5).astype('u1'), mode).save(f, **kw); G['images'].append(dict(mimeType='image/' + kw['format'].lower(), bufferView=view(f.getvalue()))); G['textures'].append(dict(sampler=0, source=len(G['images']) - 1)); return len(G['textures']) - 1
def mat(n, **kw): G['materials'].append(dict(name=n, doubleSided=kw.pop('ds', False), pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=.85, **kw.pop('pbr', {})), **kw)); return len(G['materials']) - 1
SAME = {}; put0 = put
def put(a, *q, **kw):   # 똑같은 자료는 한 번만 담는다 (표정 판끼리 점·뼈 무게가 같다)
    k = (np.asarray(a).tobytes(), np.asarray(a).dtype.str, q, tuple(sorted(kw.items())))
    if k not in SAME: SAME[k] = put0(a, *q, **kw)
    return SAME[k]
def prim(tri, uv, m, off=0, nor=None):
    nor = newN if nor is None else nor; t_ = np.asarray(tri).ravel()
    if uv is not None and t_.max() < len(weld): q = np.round(uv * 8192).astype(np.int64); _, fi, iv = np.unique(np.stack([weld[t_], q[t_, 0], q[t_, 1]], 1), axis=0, return_index=True, return_inverse=True); u, inv = t_[fi], iv.ravel()   # 같은 자리·같은 색 자리는 한 점으로(파일 줄이기)
    else: u, inv = np.unique(t_, return_inverse=True)
    at = dict(POSITION=put(newP[u] + newN[u] * off, 'VEC3', 5126, True, target=34962), NORMAL=put(nor[u], 'VEC3', 5126, target=34962), JOINTS_0=put(JO[u], 'VEC4', 5121, target=34962), WEIGHTS_0=put(W4[u], 'VEC4', 5126, target=34962))
    if uv is not None: at['TEXCOORD_0'] = put(np.round(uv[u].clip(0, 1) * 65535), 'VEC2', 5123, target=34962)
    return dict(attributes=at, indices=put(inv.ravel(), 'SCALAR', 5123, target=34963), material=m)
lin = lambda c: [round((v / 255) ** 2.2, 4) for v in c] + [1]
m0 = mat('ai_fur', ds=True, pbr=dict(baseColorTexture=dict(index=image(TEX2, 'RGB', format='JPEG', quality=SPEC.get('q', 86))))); m1 = mat('ai_face', alphaMode='BLEND', pbr=dict(baseColorTexture=dict(index=image(ATLAS, 'RGBA', format='PNG', optimize=True))))
for i, n in enumerate(NAMES): G['nodes'].append(dict(name=n, translation=((REST[JN[n]].T @ (HEAD[n] - HEAD[JN[n]])) if JN[n] else HEAD[n]).tolist(), rotation=quat((REST[JN[n]].T if JN[n] else np.eye(3)) @ REST[n]).tolist()))
for n in NAMES:
    c = [IX[k] for k in NAMES if JN[k] == n]
    if c: G['nodes'][IX[n]]['children'] = c
ibm = []
for n in NAMES: M = np.eye(4); M[:3, :3] = REST[n].T; M[:3, 3] = -REST[n].T @ HEAD[n]; ibm.append(M.T.ravel())
G['skins'].append(dict(joints=list(range(len(NAMES))), inverseBindMatrices=put(np.array(ibm), 'MAT4', 5126), skeleton=0)); kids = [0]
def node(name, prims): G['meshes'].append(dict(name=name, primitives=prims)); G['nodes'].append(dict(name=name, mesh=len(G['meshes']) - 1, skin=0)); kids.append(len(G['nodes']) - 1)
if SPEC.get('suit'):   # 옷 부분은 따로 나눈다: 염색하면 강아지 털이 아니라 옷 색만 바뀌게
    t_ = UV[I[~blue]].mean(1); t_ = TEX2[np.clip((t_[:, 1] * TEX2.shape[0]).astype(int), 0, TEX2.shape[0] - 1), np.clip((t_[:, 0] * TEX2.shape[1]).astype(int), 0, TEX2.shape[1] - 1)]; cl = np.array(SPEC['cloth'][0]) / 255.
    ch = lambda q: q / q.sum(-1, keepdims=True).clip(.02); su = np.abs(ch(t_) - ch(cl)).sum(1) < SPEC.get('ck', .11); m9 = G['materials'].append(dict(G['materials'][m0], name='ai_suit', extras=dict(base=cl.round(4).tolist()))) or len(G['materials']) - 1; print('옷 삼각형', su.mean().round(3))
    node('cute_dog', [prim(I[~blue][~su], UV, m0), prim(I[~blue][su], UV, m9)])
elif SPEC.get('knot'):   # 정수리 리본과 묶은 머리는 따로 나눈다: 모자를 쓰면 숨긴다
    kn = P[I].mean(1)[:, 1] > SPEC['knot']; node('cute_dog', [prim(I[~kn], UV, m0)]); node('MB_bow', [prim(I[kn], UV, m0)])
elif FUR:   # 꼬리까지 한 덩어리로 (염색·누르기가 같이 된다)
    k0 = len(newP); keep_ = weld, UV; newP, newN, UV, JO, W4 = np.concatenate([newP, fV]), np.concatenate([newN, fN]), np.concatenate([UV, tU]), np.concatenate([JO, fJ]), np.concatenate([W4, fW]); weld = np.concatenate([weld, NW + np.arange(len(fV))])
    node('cute_dog', [prim(np.concatenate([I, tT + k0]), UV, m0)]); weld, UV = keep_
else: node('cute_dog', [prim(I[~blue], UV, m0)])
if SPEC.get('glasses') and blue.any(): node('MB_glasses', [prim(I[blue], None, mat('glasses', pbr=dict(baseColorFactor=lin((122, 190, 214)))))])
if SPEC.get('bow'):   # 정수리 리본: 납작한 고리 둘과 매듭
    c0 = place3(SPEC['bow']); vs, ns, fs = [], [], []
    for ox, rx, ry, rz, tw in ((-.075, .078, .05, .034, .35), (.075, .078, .05, .034, -.35), (0, .03, .034, .036, 0)):
        b0 = sum(len(q) for q in vs); th, ph = np.meshgrid(np.linspace(0, math.pi, 9), np.linspace(0, 2 * math.pi, 15), indexing='ij'); u = np.stack([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)], -1).reshape(-1, 3)
        v_ = u * (rx, ry, rz); v_[:, 1] *= 1 + .5 * np.sign(ox) * v_[:, 0] / rx; M_ = Rz(tw); vs.append(v_ @ M_.T + (ox, 0, .1)); n_ = u / (rx, ry, rz); ns.append((n_ / np.linalg.norm(n_, axis=1, keepdims=True)) @ M_.T)
        for i in range(8):
            for k in range(14): a_ = b0 + i * 15 + k; fs += [(a_, a_ + 1, a_ + 15), (a_ + 1, a_ + 16, a_ + 15)]
    k0 = len(newP); vb = np.concatenate(vs) + c0; newP = np.concatenate([newP, vb]); newN = np.concatenate([newN, np.concatenate(ns)]); JO = np.concatenate([JO, np.tile(np.array([[IX['head'], 0, 0, 0]], 'u1'), (len(vb), 1))]); W4 = np.concatenate([W4, np.tile([[1., 0, 0, 0]], (len(vb), 1))])
    node('MB_bow', [prim(np.array(fs) + k0, None, mat('bow', pbr=dict(baseColorFactor=lin(SPEC.get('bowc', (255, 143, 178))))))])
if SPEC.get('suit'):   # 공룡 옷 장식: 가장 가까운 몸의 뼈를 따라 움직인다
    hv = newW[newW[:, 1] > np.quantile(newW[:, 1], .97)]; V_ = dict(tail=HEAD['tail'], crown=np.array([0, newW[:, 1].max(), 0.]) + (0, 0, float(np.median(newW[(newW[:, 1] > SPEC['h'] * .93)][:, 2])) if BASE == 'poodle' else HEAD['head'][2]), nose=place3([MX, MY + .06, .5])); body_n = len(newW)
    for nm, ps in CM.deco(BREED, SPEC, newW[np.abs(newW[:, 0]) < .3], V_, K):
        if not ps: continue
        vs, fs, o_ = [], [], 0
        for v_, f_ in ps: vs.append(v_); fs.append(f_ + o_); o_ += len(v_)
        vs, fs = np.concatenate(vs), np.concatenate(fs); fn = np.cross(vs[fs[:, 1]] - vs[fs[:, 0]], vs[fs[:, 2]] - vs[fs[:, 0]]); vn = np.zeros_like(vs); [np.add.at(vn, fs[:, a], fn) for a in range(3)]
        key = np.unique(np.round(vs, 4), axis=0, return_inverse=True)[1].ravel(); g_ = np.zeros((key.max() + 1, 3)); np.add.at(g_, key, vn); vn = g_[key]; vn /= np.linalg.norm(vn, axis=1, keepdims=True).clip(1e-9)
        near = rep[[int(np.argmin(((newW - q) ** 2).sum(1))) for q in vs]]; jo, w_ = JO[near], W4[near]
        if nm == 'suit': t_ = ss(HEAD['tail2'][2] + .1, HEAD['tail2'][2] - .1, vs[:, 2]); u_ = ss(HEAD['tail'][2] + .14, HEAD['tail'][2], vs[:, 2]); jo = np.tile(np.array([[IX['spine'], IX['tail'], IX['tail2'], 0]], 'u1'), (len(vs), 1)); w_ = np.stack([1 - u_, u_ * (1 - t_), u_ * t_, 0 * t_], 1)
        else: bk = vs[:, 2] < HEAD['tail'][2] - .04; jo, w_ = jo.copy(), w_.copy(); jo[bk] = (IX['tail2'], 0, 0, 0); w_[bk] = (1, 0, 0, 0)
        k0 = len(newP); newP, newN, JO, W4 = np.concatenate([newP, vs]), np.concatenate([newN, vn]), np.concatenate([JO, jo]), np.concatenate([W4, w_])
        node('MB_' + nm, [prim(fs + k0, None, mat(nm, ds=True, pbr=dict(baseColorFactor=lin((255, 250, 236) if nm == 'horn' else SPEC['cloth'][0 if nm == 'suit' else 2]))))])
ctr = P[I].mean(1); tn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); tn /= np.linalg.norm(tn, axis=1, keepdims=True).clip(1e-12)
ez = np.median(ctr[(np.hypot((np.abs(ctr[:, 0] - CX) - EX) / ERX, (ctr[:, 1] - EY) / ERY) < 1) & ~blue & (tn[:, 2] > .08) & (ctr[:, 2] > FZ), 2]); flat = nn.copy()
for _ in range(40): flat = spread(flat)
k_ = ss(1.05, 1.55, np.hypot((np.abs(P[:, 0] - CX) - EX) / ERX, (P[:, 1] - EY) / ERY))[:, None]; flat = (flat / np.linalg.norm(flat, axis=1, keepdims=True).clip(1e-9))[weld]; flat = flat * (1 - k_) + newN[:len(P)] * k_; flat /= np.linalg.norm(flat, axis=1, keepdims=True).clip(1e-9)   # 감은 눈은 눈알 자국이 비치지 않게 매끈한 결로 빛을 받는다
for n, box, img, al in FACES:
    a, b = place[n]; h, w = al.shape; pu = np.stack([(a + ((P[:, 0] - box[0]) * PX).clip(1, w - 1)) / 1024, (b + ((box[3] - P[:, 1]) * PX).clip(1, h - 1)) / 1024], 1)
    if 'eye' in n: near = np.hypot((np.abs(ctr[:, 0] - CX) - EX) / (ERX * 1.75), (ctr[:, 1] - EY) / (ERY * 1.75)) < 1; near &= ctr[:, 2] < ez + .2   # 앞으로 나온 주둥이 끝은 뺀다
    else: near = np.hypot((ctr[:, 0] - MX) / .145, (ctr[:, 1] - MY + .012 * MS) / .085) < MS
    at_ = lambda q: al[((box[3] - q[:, 1]) * PX).astype(int).clip(0, h - 1), ((q[:, 0] - box[0]) * PX).astype(int).clip(0, w - 1)]; C_ = P[I]; near &= np.max([at_(C_[:, i] * a_ + C_[:, j] * (1 - a_)) for i, j in ((0, 1), (1, 2), (2, 0)) for a_ in (1, .67, .33)] + [at_(ctr)], 0) > .01   # 다 비치는 면은 빼서 파일을 줄인다
    node(n, [prim(I[near & ~blue & (tn[:, 2] > (-.3 if 'eye' in n and 'Wide' not in n else .08)) & (ctr[:, 2] > FZ)], pu, m1, .003 if 'eye' in n else .004, flat if n in ('MB_eyeSleep', 'MB_eyeHappy') else None)])
for g_ in G['nodes']:   # 눈꺼풀이 내려올 자리: 그림에서 [왼눈 x, 오른눈 x, 눈 y, 반너비, 반높이]
    if g_['name'] in place and 'eye' in g_['name']: a, b = place[g_['name']]; g_['extras'] = dict(lid=[round(v / 1024, 5) for v in (a + (CX - EX - EB[0]) * PX, a + (CX + EX - EB[0]) * PX, b + (EB[3] - EY) * PX, ERX * PX, ERY * PX)])
G['nodes'].append(dict(name='MB_rig', children=kids)); G['scenes'][0]['nodes'] = [len(G['nodes']) - 1]
for n, (ts, qs, loc) in ACTS.items():
    t = put(ts, 'SCALAR', 5126, True); S, C = [], []
    for k in NAMES:
        if np.abs(qs[k] - qs[k][0]).max() < 1e-4 and np.abs(np.abs(qs[k][0] @ np.array(G['nodes'][IX[k]]['rotation'])) - 1) < 1e-6: continue   # 안 움직이는 관절은 뺀다
        S.append(dict(input=t, output=put(np.round(qs[k] * 32767), 'VEC4', 5122))); C.append(dict(sampler=len(S) - 1, target=dict(node=IX[k], path='rotation')))
    S.append(dict(input=t, output=put(loc, 'VEC3', 5126))); C.append(dict(sampler=len(S) - 1, target=dict(node=0, path='translation'))); G['animations'].append(dict(name=n, samplers=S, channels=C))
G['buffers'] = [dict(byteLength=len(buf))]; jb = json.dumps(G, separators=(',', ':')).encode(); jb += b' ' * (-len(jb) % 4); bb = bytes(buf) + b'\0' * (-len(buf) % 4); os.makedirs(OUT, exist_ok=True); f = os.path.join(OUT, BREED + '.glb')
open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(jb) + len(bb)) + struct.pack('<II', len(jb), 0x4E4F534A) + jb + struct.pack('<II', len(bb), 0x004E4942) + bb)
hp = HEAD['head']; print('그림', [G['bufferViews'][i['bufferView']]['byteLength'] for i in G['images']]); print(BREED, os.path.getsize(f), 'bytes', len(I), 'tris; 머리 뼈', hp.round(3), '정수리 높이', round(newP[:, 1].max() - hp[1], 3), '눈', (place3([EX, EY, .5]) - hp).round(3))
