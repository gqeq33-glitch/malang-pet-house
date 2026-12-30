"""앱 아이콘·스플래시 만들기 (강아지 멍실이).

1) node tools/shoot_icon.js corgi icon-head.png normal   -> 게임 모델을 투명 배경 1600px로 찍는다
2) python tools/make_icons.py icon-head.png              -> 웹·안드로이드·아이폰 크기를 모두 만든다 (찍은 원본은 지워도 된다)

모델: Meshy AI로 만든 모델을 고친 것, CC BY 4.0 (docs/ASSETS.md)
"""
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT, ASSETS = ROOT / "www" / "icons", ROOT / "assets"
N = 1024


def sky(size, inner, outer, ring=True):
    """가운데가 밝은 하늘색 바탕. ring이면 머리 뒤에 둥근 빛을 둔다."""
    g = Image.radial_gradient("L").resize((size, size), Image.BICUBIC)
    bg = Image.composite(Image.new("RGB", (size, size), outer), Image.new("RGB", (size, size), inner), g)
    if ring:
        m = Image.new("L", (size, size), 0)
        r = size * .43
        ImageDraw.Draw(m).ellipse([size / 2 - r, size * .47 - r, size / 2 + r, size * .47 + r], fill=80)
        bg.paste(Image.new("RGB", (size, size), "#FFFFFF"), (0, 0), m.filter(ImageFilter.GaussianBlur(size / 400)))
    return bg


def crop(dog, side, cx, cy, size, edge=True):
    """강아지 사진에서 정사각형(가운데 cx,cy / 한 변 side, 0~1 비율)을 잘라 size로 만든다. 작은 크기에서도 보이게 흰 테두리를 두른다."""
    w = dog.width
    im = dog.transform((size, size), Image.EXTENT, [(cx - side / 2) * w, (cy - side / 2) * w, (cx + side / 2) * w, (cy + side / 2) * w], Image.BICUBIC)
    if not edge:
        return im
    a = im.getchannel("A")
    k = size // 72
    # 아래쪽 테두리가 잘린 몸을 감싸지 않게, 넉넉한 판에서 두껍게 만든 뒤 자른다
    big = Image.new("L", (size + 4 * k, size + 4 * k), 0)
    big.paste(a, (2 * k, 2 * k))
    big.paste(a.crop((0, size - 1, size, size)).resize((size, 2 * k)), (2 * k, size + 2 * k))
    fat = big.filter(ImageFilter.GaussianBlur(k * .8)).point(lambda v: min(255, max(0, (v - 12) * 9))).crop((2 * k, 2 * k, 2 * k + size, 2 * k + size))
    out = Image.new("RGBA", (size, size), "#FFFFFF")
    out.putalpha(ImageChops.lighter(fat, a))
    out.alpha_composite(im)
    return out


def main(src):
    dog = Image.open(src).convert("RGBA")
    OUT.mkdir(parents=True, exist_ok=True)
    ASSETS.mkdir(exist_ok=True)
    bg = sky(N, "#8EDCF7", "#3FAEE0")
    face = crop(dog, .64, .5, .315, N)          # 얼굴이 꽉 차는 기본 아이콘
    safe = crop(dog, .88, .5, .335, N)          # 원·물방울로 잘려도 귀가 남는 아이콘
    any_, mask = bg.copy(), bg.copy()
    any_.paste(face, (0, 0), face)
    mask.paste(safe, (0, 0), safe)
    # 앱스토어 아이콘은 투명 채널이 있으면 거절되므로 RGB로 저장한다
    any_.save(OUT / "icon-1024.png")
    mask.save(OUT / "maskable-1024.png")
    for s in (512, 192):
        any_.resize((s, s), Image.LANCZOS).save(OUT / f"icon-{s}.png")
        mask.resize((s, s), Image.LANCZOS).save(OUT / f"maskable-{s}.png")
    any_.resize((180, 180), Image.LANCZOS).save(OUT / "apple-touch-icon.png")
    any_.resize((32, 32), Image.LANCZOS).save(OUT / "favicon-32.png")
    # Capacitor 네이티브 원본 (npx @capacitor/assets generate 가 읽는 이름)
    any_.save(ASSETS / "icon-only.png")
    safe.save(ASSETS / "icon-foreground.png")
    bg.save(ASSETS / "icon-background.png")
    sp = sky(2732, "#F3FFF9", "#CDEFE2", ring=False)
    body = crop(dog, 1.04, .5, .5, 900)
    sp.paste(body, ((2732 - 900) // 2, (2732 - 900) // 2), body)
    sp.save(ASSETS / "splash.png")
    print("아이콘:", sorted(p.name for p in OUT.iterdir()))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
