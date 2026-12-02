# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow"]
# ///
"""1-bit Atkinson dither of the home-page photo, used as a CSS mask so the dots take the scheme's text colour.

    uv run tools/dither.py [src] [dst]

Dithers at the display size (176x220 CSS px) and scales up 4x with nearest-neighbour, so every
dot stays a crisp square on 1x/2x/4x screens. Ink = opaque, paper = transparent.
"""
import sys
from PIL import Image, ImageOps

W, H, SCALE = 176, 220, 4
CONTRAST_CUTOFF = 2  # % of darkest/brightest pixels clipped before dithering; raise for punchier dots
GAMMA = 0.75  # < 1 lifts mid-tones (lighter face, less ink); tune by eye


def atkinson(px, w, h):
    """In-place Atkinson dither of a flat list of 0..255 floats; returns 0/255 ints."""
    for y in range(h):
        for x in range(w):
            i = y * w + x
            new = 255 if px[i] >= 128 else 0
            err = (px[i] - new) / 8
            px[i] = new
            for dx, dy in ((1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (0, 2)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and ny < h:
                    px[ny * w + nx] += err
    return [int(v) for v in px]


def check():
    """Mid-grey dithers to roughly half ink; pure black/white stay solid."""
    assert atkinson([0.0] * 16, 4, 4) == [0] * 16
    assert atkinson([255.0] * 16, 4, 4) == [255] * 16
    grey = atkinson([128.0] * 400, 20, 20)
    assert 0.3 < grey.count(0) / 400 < 0.7, grey.count(0)


def main(src="assets/picture.png", dst="assets/picture-dither.png"):
    check()
    img = ImageOps.fit(Image.open(src).convert("L"), (W, H), Image.LANCZOS)
    img = ImageOps.autocontrast(img, cutoff=CONTRAST_CUTOFF)
    bw = atkinson([255 * (v / 255) ** GAMMA for v in img.tobytes()], W, H)
    alpha = Image.new("L", (W, H))
    alpha.putdata([255 - v for v in bw])  # dark pixels become ink
    out = Image.merge("LA", (Image.new("L", (W, H), 0), alpha))
    out.resize((W * SCALE, H * SCALE), Image.NEAREST).save(dst, optimize=True)
    print(f"{dst}: {sum(v == 0 for v in bw) / len(bw):.0%} ink")


if __name__ == "__main__":
    main(*sys.argv[1:])
