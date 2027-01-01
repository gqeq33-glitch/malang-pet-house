"""ambientCG(CC0) 재질을 게임용 질감으로 바꾼다.
쓰는 법: python tools/make_textures.py <원본 폴더>   (원본 폴더에 Grass005_Color.jpg, Grass005_NormalGL.jpg … 가 있어야 한다)
색은 게임 코드가 입히므로 밝은 회색에 가깝게 만들고, 원본의 색 얼룩은 조금만 남긴다. *_n.jpg 는 올록볼록한 정보(노멀)다."""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'www', 'models', 'tex')
# 게임 이름: (원본, 크기, 평균 밝기, 무늬 세기, 색 얼룩, 큰 얼룩 지우기, 노멀 세기(0이면 안 만듦))
SET = {
    'grass':   ('Grass005', 512, 214, 30, .5, .9, 1.0),
    'pave':    ('PavingStones146', 512, 214, 30, .35, .5, 1.6),
    'roof':    ('RoofingTiles012A', 512, 208, 22, .3, .6, .9),
    'roof2':   ('RoofingTiles012A', 512, 208, 24, .3, .6, .9),   # 같은 기와를 줄마다 어긋나게 쌓은 모양
    'bark':    ('Bark012', 512, 206, 34, .4, .6, 1.0),
    'floor':   ('WoodFloor051', 512, 216, 20, .3, .2, 0),
    'planks':  ('WoodFloor062', 512, 218, 17, .3, .4, 0),
    'rug':     ('Carpet016', 512, 218, 20, .3, .9, 1.8),
    'fabric':  ('Fabric086', 512, 232, 11, .2, .9, 2.2),
    'tile':    ('Tiles107', 512, 238, 0, .2, 0, 1.0),
    'plaster': ('PaintedPlaster017', 512, 242, 6, .2, .8, 1.5),
    'stucco':  ('PaintedPlaster017', 512, 226, 13, .2, .8, 0),   # 바깥벽 (올록볼록 정보는 plaster_n 을 함께 쓴다)
}

def load(src, name, kind):
    p = os.path.join(src, f'{name}_{kind}.jpg')
    return Image.open(p).convert('RGB') if os.path.exists(p) else None

def stagger(im):   # 기와 13줄을 한 줄에 13분의 6칸씩 밀어 어긋나게 쌓는다 (13줄 뒤에 제자리라 위아래도 이어진다)
    a = np.asarray(im); n = len(a); out = a.copy(); rows = 13; top = 30 * n / 1024
    for y in range(n):
        out[y] = np.roll(a[y], int(round(int(((y - top) % n) * rows / n) * n / rows * 6 / rows)), 0)
    return Image.fromarray(out)

def blur(a, r):   # 이어 붙여도 자국이 없게 둘레를 감싸서 흐린다
    h, w = a.shape[:2]
    im = Image.fromarray(np.uint8(np.clip(np.pad(a, ((r * 2, r * 2), (r * 2, r * 2), (0, 0)), 'wrap'), 0, 255)))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), float)[r * 2:r * 2 + h, r * 2:r * 2 + w]

def main(src):
    for out, (name, size, mean, std, chroma, flat, bump) in SET.items():
        get = lambda kind: (lambda im: stagger(im) if im and out == 'roof2' else im)(load(src, name, kind))
        c = np.asarray(get('Color').resize((size, size), Image.LANCZOS), float)
        m = c.mean((0, 1))
        c = c / (blur(c, size // 8) * flat + m * (1 - flat))          # 큰 얼룩을 지우고 평균을 1로
        g = c @ [.3, .59, .11]
        ao = get('AmbientOcclusion')
        if ao: g = g * (.35 + .65 * np.asarray(ao.resize((size, size), Image.LANCZOS), float)[..., 0] / 255)
        tint = c / np.maximum(c @ [.3, .59, .11], .05)[..., None]
        s = std or g.std() * 255
        if out in ('stucco', 'plaster'): g = np.maximum(g, g.mean() - 1.1 * g.std())   # 벽의 금은 지운다 (새 집처럼)
        g = np.clip(mean + (g - g.mean()) / max(g.std(), 1e-6) * s, 40, 255)
        Image.fromarray(np.uint8(np.clip(g[..., None] * (1 + (tint / tint.mean((0, 1)) - 1) * chroma), 0, 255))).save(os.path.join(OUT, out + '.jpg'), quality=80, optimize=True)
        if bump:
            n = np.asarray(get('NormalGL').resize((size, size), Image.LANCZOS), float) / 127.5 - 1
            n[..., :2] = (n[..., :2] - n[..., :2].mean((0, 1))) * bump
            n /= np.linalg.norm(n, axis=2, keepdims=True)
            Image.fromarray(np.uint8(np.clip((n + 1) * 127.5, 0, 255))).save(os.path.join(OUT, out + '_n.jpg'), quality=82, optimize=True)
        print(out, *(os.path.getsize(os.path.join(OUT, out + e)) // 1024 for e in ('.jpg', '_n.jpg') if os.path.exists(os.path.join(OUT, out + e))), 'KB')

if __name__ == '__main__':
    main(sys.argv[1])
