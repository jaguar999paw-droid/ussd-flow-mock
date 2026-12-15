#!/usr/bin/env python3
"""Generate the original KADUNDA art assets (wallpapers, posters, logo, cassette).

Everything is drawn locally with Pillow so the prototype ships with real image
files and no external downloads. Run from the repo root:

    python3 tools/gen_kadunda_art.py

Outputs 400x711 (wallpapers), 360x540 (posters) and 400x400 (icons) files into
src/assets/img/. Photos use JPEG for maximum browser compatibility; the logo
and cassette use PNG so their flat edges stay crisp.
"""
import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), "..", "src", "assets", "img")
os.makedirs(OUT, exist_ok=True)

BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
]


def lerp(a, b, t):
    return int(round(a + (b - a) * t))


def hexcol(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def gradient_bands(draw, w, h, stops, y0=0, y1=None):
    """Draw a dithered vertical gradient between palette stops.

    stops = [(position 0..1, '#rrggbb'), ...]
    """
    y1 = y1 if y1 is not None else h
    cols = [(p, hexcol(c)) for p, c in stops]
    for y in range(y0, y1):
        t = (y - y0) / max(1, (y1 - y0 - 1))
        # find segment
        for i in range(len(cols) - 1):
            p0, c0 = cols[i]
            p1, c1 = cols[i + 1]
            if p0 <= t <= p1:
                u = (t - p0) / max(1e-6, p1 - p0)
                break
        else:
            c0 = c1 = cols[-1][1]
            u = 0
        for x in range(w):
            th = (BAYER[y % 4][x % 4] + 0.5) / 16.0
            c = tuple(lerp(c0[k], c1[k], u) for k in range(3))
            # quantise with slight dither so bands feel like an LCD
            q = 24
            c = tuple(min(255, max(0, (v // q) * q + (q // 2 if th > (u % 1 if False else 0.5) and False else 0))) for v in c)
            draw.point((x, y), fill=c)


def dither_gradient(img, stops):
    px = img.load()
    w, h = img.size
    cols = [(p, hexcol(c)) for p, c in stops]
    for y in range(h):
        t = y / max(1, h - 1)
        for i in range(len(cols) - 1):
            p0, c0 = cols[i]
            p1, c1 = cols[i + 1]
            if p0 <= t <= p1:
                u = (t - p0) / max(1e-6, p1 - p0)
                break
        else:
            c0 = c1 = cols[-1][1]
            u = 0
        for x in range(w):
            th = (BAYER[y % 4][x % 4] + 0.5) / 16.0
            if u > th:
                c = tuple(lerp(c0[k], c1[k], th) for k in range(3))
            else:
                c = tuple(lerp(c0[k], c1[k], 0) for k in range(3))
            px[x, y] = c
    return img


def posterize(img, colors=32):
    return img.convert("P", palette=Image.ADAPTIVE, colors=colors).convert("RGB")


# ---------------------------------------------------------------- wallpapers

def wall_sunset(w=400, h=711):
    img = Image.new("RGB", (w, h), "#0c1f18")
    img = dither_gradient(img, [
        (0.0, "#0b1f18"),
        (0.28, "#12402f"),
        (0.48, "#7a4a1c"),
        (0.62, "#d97b26"),
        (0.70, "#f2b35a"),
        (0.74, "#e08a2e"),
        (0.80, "#4a2a16"),
        (1.0, "#0d1a12"),
    ])
    d = ImageDraw.Draw(img)
    # sun disc with scan slices
    cx, cy, r = w * 0.56, h * 0.62, w * 0.26
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill="#f6cf7a")
    for i, yy in enumerate(range(int(cy - r), int(cy + r), 9)):
        if i % 3 == 0:
            ww = math.sqrt(max(0, r * r - (yy - cy) ** 2))
            d.rectangle([cx - ww, yy, cx + ww, yy + 3], fill="#e0913a")
    # distant hills
    d.polygon([(0, h * 0.78), (w * 0.22, h * 0.70), (w * 0.45, h * 0.76), (w * 0.7, h * 0.71), (w, h * 0.77), (w, h)], fill="#143526")
    d.polygon([(0, h * 0.85), (w * 0.3, h * 0.79), (w * 0.62, h * 0.86), (w, h * 0.81), (w, h)], fill="#0c1d14")
    # acacia tree
    tx, ty = w * 0.32, h * 0.84
    trunk = [(tx - 5, ty), (tx - 2, ty - 96), (tx - 14, ty - 132), (tx + 2, ty - 108), (tx + 7, ty - 150), (tx + 11, ty - 105), (tx + 30, ty - 136), (tx + 16, ty - 96), (tx + 6, ty)]
    d.polygon(trunk, fill="#08120c")
    d.ellipse([tx - 78, ty - 168, tx + 22, ty - 128], fill="#08120c")
    d.ellipse([tx - 34, ty - 186, tx + 78, ty - 142], fill="#08120c")
    d.ellipse([tx - 106, ty - 156, tx - 30, ty - 128], fill="#08120c")
    # grass ticks
    for i in range(70):
        gx = (i * 37) % w
        gy = h - 12 - (i * 13) % 26
        d.line([(gx, gy), (gx + 2, gy - 6)], fill="#1d4632")
    return posterize(img, 40)


def wall_city(w=400, h=711):
    img = Image.new("RGB", (w, h), "#061014")
    img = dither_gradient(img, [
        (0.0, "#050a12"),
        (0.35, "#0a1c24"),
        (0.62, "#12353c"),
        (0.78, "#0d2530"),
        (1.0, "#040a0d"),
    ])
    d = ImageDraw.Draw(img)
    rnd = random.Random(3310)
    # stars
    for _ in range(90):
        x, y = rnd.randrange(w), rnd.randrange(int(h * 0.5))
        c = rnd.choice(["#d9e8c7", "#8fb9a8", "#f2d38a", "#5f8a82"])
        d.point((x, y), fill=c)
        if rnd.random() < 0.15:
            d.point((x + 1, y), fill=c)
    # moon
    d.ellipse([w * 0.68, h * 0.12, w * 0.82, h * 0.21], fill="#e8dba6")
    d.ellipse([w * 0.71, h * 0.115, w * 0.85, h * 0.205], fill="#081420")
    # skyline layers
    def skyline(base, minh, maxh, minw, maxw, color, lit, seed):
        r = random.Random(seed)
        x = -10
        while x < w + 10:
            bw = r.randrange(minw, maxw)
            bh = r.randrange(minh, maxh)
            top = base - bh
            d.rectangle([x, top, x + bw, base], fill=color)
            if r.random() < 0.4:
                d.rectangle([x + bw // 3, top - 12, x + bw // 3 + 4, top], fill=color)
            if lit:
                for wy in range(top + 8, base - 6, 10):
                    for wx in range(x + 4, x + bw - 4, 8):
                        if r.random() < 0.35:
                            d.rectangle([wx, wy, wx + 3, wy + 4], fill=r.choice(["#f2c763", "#d98a34", "#9fd0a8"]))
            x += bw + r.randrange(1, 4)

    skyline(int(h * 0.72), 60, 190, 22, 46, "#0a1a1f", False, 7)
    skyline(int(h * 0.80), 60, 220, 26, 54, "#071116", True, 19)
    skyline(int(h * 0.90), 40, 130, 18, 38, "#040a0d", False, 23)
    # street glow strip
    d.rectangle([0, h - 26, w, h], fill="#050c0e")
    for i in range(0, w, 22):
        d.rectangle([i + 4, h - 14, i + 14, h - 11], fill="#c98a34")
    return posterize(img, 36)


def wall_lcd(w=400, h=711):
    img = Image.new("RGB", (w, h), "#04120a")
    d = ImageDraw.Draw(img)
    # faint grid
    for x in range(0, w, 20):
        d.line([(x, 0), (x, h)], fill="#071a0e")
    for y in range(0, h, 20):
        d.line([(0, y), (w, y)], fill="#071a0e")
    rnd = random.Random(99)
    # circuit traces
    for _ in range(26):
        x, y = rnd.randrange(0, w, 10), rnd.randrange(0, h, 10)
        pts = [(x, y)]
        for _s in range(rnd.randrange(2, 6)):
            if rnd.random() < 0.5:
                x = max(0, min(w, x + rnd.choice([-80, -40, 40, 80])))
            else:
                y = max(0, min(h, y + rnd.choice([-80, -40, 40, 80])))
            pts.append((x, y))
        d.line(pts, fill=rnd.choice(["#0f3a1e", "#124726", "#0b2c17"]), width=2)
        for (px, py) in (pts[0], pts[-1]):
            d.rectangle([px - 4, py - 4, px + 4, py + 4], fill="#1a5c2f")
    # concentric rings
    for r in range(40, 340, 38):
        d.ellipse([w // 2 - r, h // 2 - r, w // 2 + r, h // 2 + r], outline="#0a2414")
    # phosphor dots
    for _ in range(120):
        x, y = rnd.randrange(w), rnd.randrange(h)
        c = rnd.choice(["#1f7a3c", "#2f9d4f", "#6bd47f"])
        d.point((x, y), fill=c)
    # scanlines
    for y in range(0, h, 3):
        d.line([(0, y), (w, y)], fill="#030d07")
    # vignette
    return posterize(img, 24)


def wall_paper(w=400, h=711):
    img = Image.new("RGB", (w, h), "#efe6cf")
    d = ImageDraw.Draw(img)
    rnd = random.Random(12)
    # fibre grain
    for _ in range(9000):
        x, y = rnd.randrange(w), rnd.randrange(h)
        c = rnd.choice(["#e8dec4", "#f4ecd8", "#e3d8bb", "#ece2c9"])
        d.point((x, y), fill=c)
    # ruled grid
    for y in range(48, h, 36):
        d.line([(0, y), (w, y)], fill="#dfd3b4")
    for x in range(0, w, 36):
        d.line([(x, 0), (x, h)], fill="#e6dcc0")
    # margin line
    d.line([(46, 0), (46, h)], fill="#cdbf9d")
    # coffee ring
    d.ellipse([w * 0.62, h * 0.72, w * 0.94, h * 0.88], outline="#cdb892", width=5)
    d.ellipse([w * 0.64, h * 0.728, w * 0.92, h * 0.864], outline="#d8c5a2", width=2)
    # soft corner stain
    d.ellipse([-70, -90, 130, 120], fill="#e6d7b3")
    return posterize(img, 32)


# ---------------------------------------------------------------- icons / art

def art_logo(size=400):
    bg = "#0c1f18"
    img = Image.new("RGB", (size, size), bg)
    d = ImageDraw.Draw(img)
    cx = size // 2
    # rays
    for i in range(24):
        ang = i * (2 * math.pi / 24)
        r0, r1 = size * 0.33, size * (0.43 if i % 2 else 0.47)
        x0, y0 = cx + math.cos(ang) * r0, cx + math.sin(ang) * r0
        x1, y1 = cx + math.cos(ang) * r1, cx + math.sin(ang) * r1
        d.line([(x0, y0), (x1, y1)], fill="#e0a43c" if i % 2 else "#9fd48b", width=4)
    # phone body
    body = [cx - 62, cx - 118, cx + 62, cx + 118]
    d.rounded_rectangle(body, radius=30, fill="#e8e2c8", outline="#0c1f18", width=6)
    d.rounded_rectangle([cx - 48, cx - 98, cx + 48, cx - 24], radius=10, fill="#7fae6b", outline="#0c1f18", width=4)
    # pixel eyes on screen (happy face)
    d.rectangle([cx - 28, cx - 74, cx - 16, cx - 62], fill="#0c1f18")
    d.rectangle([cx + 16, cx - 74, cx + 28, cx - 62], fill="#0c1f18")
    d.arc([cx - 26, cx - 64, cx + 26, cx - 40], 20, 160, fill="#0c1f18", width=4)
    # keypad
    for row in range(3):
        for col in range(3):
            kx = cx - 36 + col * 26
            ky = cx + 2 + row * 22
            d.rounded_rectangle([kx, ky, kx + 18, ky + 15], radius=5, fill="#143526")
    # antenna
    d.line([(cx + 70, cx - 96), (cx + 78, cx - 132)], fill="#0c1f18", width=8)
    return posterize(img, 32)


def art_cassette(size=400):
    img = Image.new("RGB", (size, size), "#e0a43c")
    d = ImageDraw.Draw(img)
    # background stripes
    for y in range(0, size, 26):
        d.rectangle([0, y, size, y + 12], fill="#d8942f")
    # cassette body
    d.rounded_rectangle([40, 96, 360, 312], radius=20, fill="#1b2b20", outline="#0a140e", width=6)
    d.rounded_rectangle([72, 58, 328, 132], radius=8, fill="#f0e6cc", outline="#0a140e", width=5)
    # label lines
    d.rectangle([96, 76, 304, 86], fill="#7c9a6a")
    d.rectangle([96, 98, 250, 108], fill="#b9a98a")
    # reels
    for cx in (136, 264):
        d.ellipse([cx - 52, 176 - 52, cx + 52, 176 + 52], fill="#f0e6cc", outline="#0a140e", width=5)
        d.ellipse([cx - 22, 176 - 22, cx + 22, 176 + 22], fill="#1b2b20")
        for a in range(6):
            ang = a * math.pi / 3
            d.line([(cx, 176), (cx + math.cos(ang) * 46, 176 + math.sin(ang) * 46)], fill="#c9b892", width=3)
        d.ellipse([cx - 8, 168, cx + 8, 184], fill="#f0e6cc")
    # tape window
    d.rounded_rectangle([112, 240, 288, 278], radius=6, fill="#2c4131", outline="#0a140e", width=4)
    d.ellipse([132, 246, 152, 272], fill="#e0a43c")
    d.ellipse([248, 246, 268, 272], fill="#e0a43c")
    d.line([(152, 259), (248, 259)], fill="#0a140e", width=3)
    # screws
    for (sx, sy) in [(58, 114), (342, 114), (58, 294), (342, 294)]:
        d.ellipse([sx - 6, sy - 6, sx + 6, sy + 6], fill="#c9b892", outline="#0a140e", width=2)
    return posterize(img, 32)


# ---------------------------------------------------------------- posters

def poster_neon(w=360, h=540):
    img = Image.new("RGB", (w, h), "#060814")
    img = dither_gradient(img, [
        (0.0, "#060814"),
        (0.25, "#141a3a"),
        (0.5, "#3b1f56"),
        (0.68, "#a3306a"),
        (0.80, "#e0658a"),
        (0.86, "#2a1836"),
        (1.0, "#07060f"),
    ])
    d = ImageDraw.Draw(img)
    # neon sun
    for r, c in [(92, "#ff5fa2"), (74, "#ffb35c"), (56, "#ff5fa2")]:
        d.ellipse([w * 0.62 - r, h * 0.44 - r, w * 0.62 + r, h * 0.44 + r], outline=c, width=5) if r in (92, 56) else d.ellipse([w * 0.62 - r, h * 0.44 - r, w * 0.62 + r, h * 0.44 + r], fill=c)
    # scan slices in sun
    for yy in range(int(h * 0.44 - 60), int(h * 0.44 + 60), 8):
        d.line([(w * 0.62 - 80, yy), (w * 0.62 + 80, yy)], fill="#2a1836", width=2)
    # grid horizon
    hy = h * 0.74
    for i in range(6):
        y = hy + (i ** 1.7) * 5
        d.line([(0, y), (w, y)], fill="#ff5fa2" if i % 2 == 0 else "#7a2e66", width=1)
    for i in range(-6, 7):
        d.line([(w / 2, hy), (w / 2 + i * 80, h)], fill="#5c2452")
    # city silhouette
    rnd = random.Random(4)
    x = 0
    while x < w:
        bw = rnd.randrange(16, 40)
        bh = rnd.randrange(20, 85)
        d.rectangle([x, hy - bh, x + bw, hy], fill="#0a0818")
        x += bw + 2
    # acacia silhouette
    tx, ty = w * 0.28, hy
    d.polygon([(tx - 4, ty), (tx - 1, ty - 60), (tx - 12, ty - 82), (tx + 2, ty - 68), (tx + 6, ty - 92), (tx + 9, ty - 66), (tx + 22, ty - 84), (tx + 12, ty - 60), (tx + 5, ty)], fill="#05040c")
    d.ellipse([tx - 46, ty - 104, tx + 14, ty - 78], fill="#05040c")
    d.ellipse([tx - 20, ty - 116, tx + 52, ty - 86], fill="#05040c")
    # title band (poster design only, no text)
    d.rectangle([0, h - 46, w, h], fill="#07060f")
    d.line([(24, h - 24), (w - 24, h - 24)], fill="#ff5fa2", width=2)
    return posterize(img, 40)


def poster_boda(w=360, h=540):
    img = Image.new("RGB", (w, h), "#1a0f08")
    img = dither_gradient(img, [
        (0.0, "#1a0d06"),
        (0.3, "#5a2210"),
        (0.55, "#c65a1e"),
        (0.72, "#f2a03a"),
        (0.8, "#6b3414"),
        (1.0, "#120a06"),
    ])
    d = ImageDraw.Draw(img)
    # sun
    d.ellipse([w * 0.14, h * 0.52, w * 0.56, h * 0.70], fill="#f7cf7d")
    # road
    d.polygon([(0, h * 0.78), (w, h * 0.74), (w, h), (0, h)], fill="#24130a")
    d.polygon([(w * 0.42, h * 0.76), (w * 0.50, h * 0.76), (w * 0.78, h), (w * 0.36, h)], fill="#3a1f10")
    # distant hills
    d.polygon([(0, h * 0.72), (w * 0.3, h * 0.66), (w * 0.62, h * 0.72), (w, h * 0.68), (w, h * 0.78), (0, h * 0.80)], fill="#3c1a0c")
    # boda silhouette
    bx, by = w * 0.56, h * 0.79
    # wheels
    for cx in (bx - 52, bx + 56):
        d.ellipse([cx - 34, by - 34, cx + 34, by + 34], outline="#0d0704", width=10)
        d.ellipse([cx - 8, by - 8, cx + 8, by + 8], fill="#0d0704")
    # frame + body
    d.line([(bx - 52, by), (bx - 6, by - 44), (bx + 20, by - 44), (bx + 56, by)], fill="#0d0704", width=9)
    d.line([(bx - 18, by - 44), (bx + 22, by - 8), (bx + 44, by - 30)], fill="#0d0704", width=6)
    d.rounded_rectangle([bx + 6, by - 64, bx + 48, by - 46], radius=6, fill="#0d0704")
    # rider
    d.ellipse([bx - 10, by - 122, bx + 30, by - 82], fill="#0d0704")  # head/helmet
    d.polygon([(bx - 14, by - 82), (bx + 26, by - 82), (bx + 34, by - 36), (bx + 2, by - 40), (bx - 20, by - 46)], fill="#0d0704")
    d.line([(bx - 6, by - 80), (bx + 38, by - 58)], fill="#0d0704", width=9)
    # headlight beam
    d.polygon([(bx + 44, by - 58), (w, by - 92), (w, by - 26)], fill="#f7d99a")
    d.polygon([(bx + 44, by - 58), (w, by - 78), (w, by - 40)], fill="#f2b35a")
    # dust specks
    rnd = random.Random(8)
    for _ in range(80):
        x, y = rnd.randrange(w), rnd.randrange(int(h * 0.78), h)
        d.point((x, y), fill=rnd.choice(["#c98a4a", "#8a5a2c", "#f2c88a"]))
    return posterize(img, 40)


def poster_static(w=360, h=540):
    img = Image.new("RGB", (w, h), "#06080a")
    d = ImageDraw.Draw(img)
    # wall/floor
    d.rectangle([0, 0, w, h * 0.74], fill="#0a100f")
    d.rectangle([0, h * 0.74, w, h], fill="#070b0a")
    # CRT glow
    d.ellipse([w * 0.18, h * 0.2, w * 0.82, h * 0.68], fill="#0f2a1c")
    # TV body
    d.rounded_rectangle([w * 0.24, h * 0.26, w * 0.76, h * 0.60], radius=14, fill="#101a16", outline="#050807", width=5)
    d.rounded_rectangle([w * 0.30, h * 0.30, w * 0.70, h * 0.535], radius=10, fill="#1f6f3c")
    img2 = Image.new("RGB", (int(w * 0.40), int(h * 0.235)))
    px = img2.load()
    rnd = random.Random(42)
    for y in range(img2.height):
        for x in range(img2.width):
            v = rnd.randrange(40, 230)
            px[x, y] = (v // 3, v, v // 2)
    img.paste(img2, (int(w * 0.30), int(h * 0.30)))
    d = ImageDraw.Draw(img)
    # scanlines over screen
    for y in range(int(h * 0.30), int(h * 0.535), 4):
        d.line([(w * 0.30, y), (w * 0.70, y)], fill="#0a2416")
    # knobs
    for kx in (w * 0.62, w * 0.70):
        d.ellipse([kx - 8, h * 0.565, kx + 8, h * 0.565 + 16], fill="#2c3a34", outline="#050807", width=2)
    # antenna
    d.line([(w * 0.5, h * 0.26), (w * 0.34, h * 0.10)], fill="#2c3a34", width=3)
    d.line([(w * 0.52, h * 0.26), (w * 0.66, h * 0.12)], fill="#2c3a34", width=3)
    # chair silhouette
    d.rectangle([w * 0.42, h * 0.66, w * 0.58, h * 0.80], fill="#050807")
    d.rectangle([w * 0.38, h * 0.78, w * 0.62, h * 0.84], fill="#050807")
    d.rectangle([w * 0.40, h * 0.84, w * 0.44, h * 0.93], fill="#050807")
    d.rectangle([w * 0.56, h * 0.84, w * 0.60, h * 0.93], fill="#050807")
    # green cast on floor
    d.rectangle([0, h * 0.74, w, h * 0.78], fill="#08130d")
    # scanlines whole poster
    for y in range(0, h, 5):
        d.line([(0, y), (w, y)], fill="#050807")
    return posterize(img, 36)


def save(img, name):
    path = os.path.join(OUT, name)
    if name.startswith("wall-") or name.startswith("poster-"):
        img.save(path, "JPEG", quality=90, optimize=True)
    else:
        img.save(path, "PNG", optimize=True)
    print("wrote", path, img.size)


if __name__ == "__main__":
    # NOTE (Dec 2026): wall-lcd, wall-paper and poster-static are retired —
    # replaced by the user's own photos (wall-lakeside/rain/heli/guard/mono,
    # poster-map), which are resized copies in src/assets/img/, not generated
    # here. Running this script no longer emits the retired files.
    save(wall_sunset(), "wall-sunset.jpg")
    save(wall_city(), "wall-city.jpg")
    save(art_logo(), "art-logo.png")
    save(art_cassette(), "art-cassette.png")
    save(poster_neon(), "poster-neon.jpg")
    save(poster_boda(), "poster-boda.jpg")
