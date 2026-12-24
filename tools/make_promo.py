"""SystemBounce promotional thumbnail generator.

Builds the YouTube / Bilibili / wide cover images from the real light-theme
HUD component captures in `_qa/promo/light-*.png`:

1. paper backdrop + dot grid + double frame + menubar + footer meta
2. the title window: close box, "SYSTEMBOUNCE" title bar, racing stripes
3. the real HUD panels as slightly turned cards in the window body

Every colour comes from the SystemBounce light palette (PAPER / INK / ACCENT
below), so the covers stay visually married to the theme itself.

Usage:
    python tools/make_promo.py                      # all covers -> docs/screenshots
    python tools/make_promo.py --only youtube       # one cover
    python tools/make_promo.py --preview _tmp/out   # write somewhere else
"""
from __future__ import annotations

import argparse
import os
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PROMO = ROOT / "_qa" / "promo"
SHOTS = ROOT / "docs" / "screenshots"
FONTS = ROOT / "public" / "fonts"

DISPLAY = FONTS / "ChicagoFLF.ttf"
MONO = FONTS / "Monaco.ttf"
CJK_BOLD = Path("C:/Windows/Fonts/msyhbd.ttc")
CJK_REG = Path("C:/Windows/Fonts/msyh.ttc")

# SystemBounce light palette (matches theme_config.ts light tokens)
PAPER = (244, 239, 225)
PAPER2 = (231, 224, 206)
PAPER3 = (220, 212, 192)
INK = (32, 30, 26)
INK_SOFT = (108, 101, 86)
INK_SUBTLE = (167, 159, 140)
ACCENT = (43, 89, 217)
ON_ACCENT = (255, 253, 246)

_font_cache: dict[tuple, ImageFont.FreeTypeFont] = {}


def _font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    key = (str(path), size)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(str(path), size)
    return _font_cache[key]


def f_display(size: int):
    return _font(DISPLAY, max(8, int(size)))


def f_mono(size: int):
    return _font(MONO, max(8, int(size)))


def f_cjk(size: int, bold: bool = True):
    p = CJK_BOLD if bold else CJK_REG
    if p.exists():
        return _font(p, max(8, int(size)))
    return f_display(size)


# ---------------------------------------------------------------------------
# Backdrop
# ---------------------------------------------------------------------------

_A4_NEAREST = getattr(Image, "Resampling", Image).NEAREST.removeprefix("Resampling.") if False else 0
try:
    _A4_NEAREST = Image.Resampling.NEAREST
except AttributeError:  # older Pillow
    _A4_NEAREST = Image.NEAREST


def make_paper(w: int, h: int, *, seed: int = 7) -> Image.Image:
    """Warm paper: fibre grain, a faint dot grid and a gentle sun-fade."""
    rng = np.random.default_rng(seed)
    base = np.array(PAPER, dtype=np.float32)[None, None, :]
    # fine grain
    grain = rng.normal(0.0, 3.4, (h, w, 1)).astype(np.float32)
    # slow blotches (fibre feel), sampled coarse and upscaled
    coarse = rng.normal(0.0, 1.0, (max(2, h // 48), max(2, w // 48))).astype(np.float32)
    blotch = np.array(Image.fromarray(((coarse * 3.5) + 128).clip(0, 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), dtype=np.float32)
    blotch = (blotch - 128.0)[..., None]
    # sun-fade: top-left brighter, bottom-right slightly darker
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    fade = ((xx / w - 0.5) * 6.0 + (yy / h - 0.5) * 5.0)[..., None]
    arr = (base + grain + blotch - fade).clip(0, 255).astype(np.uint8)
    img = Image.fromarray(arr, "RGB").convert("RGBA")

    # dot grid
    d = ImageDraw.Draw(img, "RGBA")
    step = max(14, int(w / 64))
    r = 1
    for y in range(step, h - step + 1, step):
        for x in range(step, w - step + 1, step):
            d.ellipse((x - r, y - r, x + r, y + r), fill=INK_SOFT + (52,))
    return img


# ---------------------------------------------------------------------------
# 3D-ish card
# ---------------------------------------------------------------------------

def find_coeffs(pa, pb):
    """Perspective transform coefficients mapping quad pb -> quad pa."""
    matrix = []
    for p1, p2 in zip(pa, pb):
        matrix.append([p1[0], p1[1], 1, 0, 0, 0, -p2[0] * p1[0], -p2[0] * p1[1]])
        matrix.append([0, 0, 0, p1[0], p1[1], 1, -p2[1] * p1[0], -p2[1] * p1[1]])
    A = np.matrix(matrix, dtype=np.float64)
    B = np.array(pb).reshape(8)
    res = np.dot(np.linalg.inv(A.T * A) * A.T, B)
    return np.array(res).reshape(8)


def _project(size, *, yaw, pitch, margin, focal_mult=2.2, w, h):
    cx, cy = w / 2, h / 2
    import math
    yaw_r, pitch_r = math.radians(yaw), math.radians(pitch)
    cy_, sy_ = math.cos(yaw_r), math.sin(yaw_r)
    cp, sp = math.cos(pitch_r), math.sin(pitch_r)
    focal = focal_mult * max(w, h)
    pts = []
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        x = sx * w / 2
        y = sy * h / 2
        x1 = x * cy_
        z1 = -x * sy_
        y2 = y * cp - z1 * sp
        z2 = y * sp + z1 * cp
        f = focal / max(focal + z2, focal * 0.35)
        pts.append((cx + x1 * f, cy + y2 * f))
    return pts


def card(panel: Image.Image, *, width: float, yaw: float, pitch: float,
         shadow_offset=(10, 14), shadow_blur: int = 12, shadow_strength: int = 110):
    """Turn a flat panel PNG into a slightly turned card with a soft ink shadow.

    Returns (layer, shadow, anchor, art_bbox): layer/shadow are RGBA tiles, anchor
    is the card centre inside them, art_bbox is the projected card body relative
    to the anchor (x0, y0, x1, y1) including a small rim allowance.
    """
    iw, ih = panel.size
    scale = width / iw
    w, h = iw * scale, ih * scale
    margin = int(max(w, h) * 0.35) + 48
    cw = int(w + margin * 2 + abs(shadow_offset[0]) + abs(shadow_offset[1]) * 2)
    ch = int(h + margin * 2 + abs(shadow_offset[1]) * 2)
    cx, cy = cw / 2, ch / 2

    front = _project(None, yaw=yaw, pitch=pitch, margin=margin, w=w, h=h)
    front = [(x + cx, y + cy) for x, y in front]
    flat = [(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2),
            (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)]
    import math
    def _perim(q):
        return sum(math.dist(q[i], q[(i + 1) % 4]) for i in range(4))
    if _perim(front) > _perim(flat) * 1.3 or _perim(front) < _perim(flat) * 0.72:
        front = flat

    # soft shadow, blurred on its own layer
    sh = Image.new("RGBA", (cw, ch), (24, 22, 18, 0))
    sd = ImageDraw.Draw(sh)
    sd.polygon([(x + shadow_offset[0], y + shadow_offset[1]) for x, y in front], fill=(24, 22, 18, shadow_strength))
    shadow = sh.filter(ImageFilter.GaussianBlur(shadow_blur))

    # ink rim + paper face, mapped onto the projected quad
    src = Image.new("RGBA", (iw + 8, ih + 8), (0, 0, 0, 0))
    ImageDraw.Draw(src).rectangle((0, 0, iw + 7, ih + 7), fill=INK + (255,))
    src.paste(panel.convert("RGBA"), (4, 4))
    sw, shh = src.size
    src_corners = [(0, 0), (sw, 0), (sw, shh), (0, shh)]
    # source rect is the card face + 4px ink rim on every side; destination is
    # the face projected quad grown by that rim (per-axis, so faces stay exact).
    rw, rh = (sw / w - 1) / 2, (shh / h - 1) / 2
    mx = sum(p[0] for p in front) / 4
    my = sum(p[1] for p in front) / 4
    outer = []
    for x, y in front:
        dx, dy = x - mx, y - my
        outer.append((x + dx * rw, y + dy * rh))
    coeffs = find_coeffs(outer, src_corners)
    warped = src.transform((cw, ch), Image.PERSPECTIVE, coeffs, Image.BICUBIC)
    layer = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    layer.alpha_composite(warped)

    art = (min(p[0] for p in front) - cx - 8, min(p[1] for p in front) - cy - 8,
           max(p[0] for p in front) - cx + 8, max(p[1] for p in front) - cy + 8)
    return layer, shadow, (cx, cy), art


# ---------------------------------------------------------------------------
# Title
# ---------------------------------------------------------------------------

def render_title_layer(text: str, *, size: int, fill=ACCENT, ink=INK, extrude=(6, 8)):
    """Title as an RGBA layer (face + thick ink ring + flat extrusion) and the
    visible bbox INSIDE the layer (x0, y0, x1, y1) -- not the layer size."""
    font = f_display(size)
    tmp = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
    x0, y0, x1, y1 = tmp.textbbox((0, 0), text, font=font)
    tw, th = x1 - x0, y1 - y0
    pad = 24
    w = int(tw + abs(extrude[0]) + pad * 2)
    h = int(th + abs(extrude[1]) + pad * 2)
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    tx, ty = pad - x0, pad - y0
    # flat ink extrusion: stack of offset copies going down-right
    steps = 12
    for i in range(steps, 0, -1):
        ox, oy = extrude[0] * i / steps, extrude[1] * i / steps
        ld.text((tx + ox, ty + oy), text, font=font, fill=ink + (255,))
    # thick ink ring
    for ox, oy in ((-4, 0), (4, 0), (0, -4), (0, 4), (-3, -3), (3, -3), (-3, 3), (3, 3)):
        ld.text((tx + ox, ty + oy), text, font=font, fill=ink + (255,))
    # accent face
    ld.text((tx, ty), text, font=font, fill=fill + (255,))
    bbox = (tx - 5, ty - 5, tx + tw + extrude[0] + 5, ty + th + extrude[1] + 5)
    return layer, bbox


# ---------------------------------------------------------------------------
# Scene
# ---------------------------------------------------------------------------

def load_panels() -> dict[str, Image.Image]:
    out = {}
    for f in sorted(PROMO.glob("light-*.png")):
        name = f.stem.split("-", 1)[1]
        if name in ("Hotbar", "Taco", "Image", "Text", "ClosedCaptions",
                    "EnderChestInventory", "KeyBinds", "TabGui", "CraftingInventory",
                    "InventoryStatistics", "ClosedCaptions"):
            continue  # noisy or event-dependent panels stay out of the hero cast
        im = Image.open(f).convert("RGBA")
        a = im.getchannel("A").point(lambda v: 255 if v > 16 else 0)
        bb = a.getbbox()
        if bb and bb != (0, 0, im.width, im.height):
            im = im.crop(bb)
        out[name] = im
    return out


# The window body holds the real light-theme HUD: panels hug the frame edges
# and the centre stays clear for the title. Coordinates are fractions of the
# window body, so the same layout scales to all three cover sizes.
# (component, width@1280, yaw°, pitch°, centre-x fraction, centre-y fraction, z)
LAYOUT = [
    # left column: scoreboard, target, module list (top to bottom)
    ("Scoreboard",   140,  -8,  6, 0.080, 0.200, 2),
    ("TargetHud",    190,  -8,  6, 0.095, 0.760, 4),
    ("ArrayList",    150,  10, -6, 0.070, 1.020, 3),
    # right column: minimap, inventory, effects
    ("Minimap",      160,   8,  8, 0.920, 0.190, 3),
    ("Inventory",    175,   8,  6, 0.915, 0.730, 2),
    ("Effects",      125,   6,  6, 0.845, 0.900, 1),
    # top centre: watermark; bottom centre: armor
    ("Watermark",    140,   4,  4, 0.500, 0.075, 1),
    ("ArmorItems",   150,  -4,  4, 0.500, 0.990, 1),
]


def _draw_underlay(img, w, h, *, lang, bleed):
    """Frame + menubar + footer meta; coordinates are canvas-relative."""
    d = _OffsetDraw(ImageDraw.Draw(img), bleed, bleed)
    k = w / 1280.0
    d.rectangle((18, 18, w - 19, h - 19), outline=INK_SOFT + (255,), width=2)
    d.rectangle((18, 18, w - 19, 46), fill=INK + (255,))
    f = f_mono(int(15 * k))
    d.text((34, 32), "SYSTEMBOUNCE  /  LIQUIDBOUNCE 3.0  /  SYSTEM 6", font=f, fill=ON_ACCENT, anchor="lm")
    tag_font = f_cjk(int(15 * k)) if lang == "zh" else f
    d.text((w - 34, 32), "SYSTEM 6 主题" if lang == "zh" else "SYSTEM 6 EDITION",
           font=tag_font, fill=ON_ACCENT, anchor="rm")
    gy = h - 34
    mf = f_mono(int(13 * k))
    d.text((34, gy), "MINECRAFT 26.3  ·  LIQUIDBOUNCE 3.0  ·  GPL-3.0", font=mf, fill=INK_SOFT, anchor="lm")
    d.text((w - 34, gy), "github.com/steamsmartmaster/SystemBounce", font=f_mono(int(15 * k)), fill=INK, anchor="rm")


class _OffsetDraw:
    """ImageDraw proxy that translates every coordinate by (ox, oy)."""

    def __init__(self, d, ox, oy):
        self._d, self._ox, self._oy = d, ox, oy

    def _t(self, xy):
        if xy and isinstance(xy[0], (tuple, list)):
            return [(p[0] + self._ox, p[1] + self._oy) for p in xy]
        if len(xy) == 4:
            return (xy[0] + self._ox, xy[1] + self._oy, xy[2] + self._ox, xy[3] + self._oy)
        return (xy[0] + self._ox, xy[1] + self._oy)

    def rectangle(self, xy, **kw):
        self._d.rectangle(self._t(xy), **kw)

    def text(self, xy, *a, **kw):
        self._d.text(self._t(xy), *a, **kw)

    def polygon(self, xy, **kw):
        self._d.polygon(self._t(xy), **kw)

    def textlength(self, *a, **kw):
        return self._d.textlength(*a, **kw)


def _draw_ghost(img, w, h, *, bleed):
    """Big pale outline word, rotated, anchoring the paper."""
    ghost = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(ghost)
    gfont = f_display(int(h * 0.285))
    gd.text((w / 2, h * 0.52), "SYSTEM 6", font=gfont, fill=(0, 0, 0, 0), anchor="mm",
            stroke_width=3, stroke_fill=(199, 190, 168, 255))
    ghost = ghost.rotate(-7, resample=Image.BICUBIC, center=(w / 2, h / 2))
    img.alpha_composite(ghost, (bleed, bleed))


def _resolve_window_layout(layout, body, k: float, panels: dict) -> dict[str, tuple[float, float, float, float]]:
    """Deterministic column layout for the in-window cover.

    Three columns — left HUD stack, free centre for the title, right HUD
    stack — each card scaled to fit its column and stacked top-to-bottom.
    No overlap by construction; stays inside the window body.
    Returns {component: (left, top, right, bottom)} in canvas coordinates.
    """
    if not layout:
        return {}
    bx0, by0, bx1, by1 = body
    pad = 12 * k
    # gap carries the drop shadow (offset 8k, 12k) so it never lands on the
    # next card in a stack; each card's drop shadow extends 8k right / 12k down
    gap_x = 12 * k
    gap_y = 16 * k
    sh_x, sh_y = 8 * k, 12 * k
    gap = gap_y
    bw_ = bx1 - bx0

    # columns by anchor: left (fx < 0.36), centre, right (fx > 0.64); inside a
    # column the z order decides stacking, reading order comes from the anchor
    cols: dict[int, list] = {0: [], 2: [], 1: []}
    for row in sorted(layout, key=lambda r: (r[5], r[6])):
        col = 0 if row[4] < 0.36 else (2 if row[4] > 0.64 else 1)
        cols[col].append(row)

    # side columns hug the frame; the centre column is wide enough for the
    # stacked armor slider + block counter and the title slot inside it
    col_ranges = {
        0: (bx0 + pad, bx0 + bw_ * 0.240),
        1: (bx0 + bw_ * 0.285, bx1 - bw_ * 0.285),
        2: (bx1 - bw_ * 0.240, bx1 - pad),
    }

    boxes: dict[str, list[float]] = {}
    for col, rows in cols.items():
        if not rows:
            continue
        x_lo, x_hi = col_ranges[col]
        cw = x_hi - x_lo
        items: list[tuple[str, float, float]] = []  # name, w, h
        for name, base_w, yaw, pitch, fx, fy, z in rows:
            panel = panels.get(name)
            if panel is None:
                continue
            _, _, _, art = card(panel, width=base_w * k, yaw=yaw, pitch=pitch, shadow_blur=6)
            w, h = art[2] - art[0], art[3] - art[1]
            items.append((name, w, h))
        if not items:
            continue

        top_items = [it for it in items if col == 1 and it[0] == "Watermark"]
        rest = [it for it in items if it not in top_items]

        # fit the rest stack into the remaining height, including the drop
        # shadows (they count against the column's edge)
        reserve_top = (top_items[0][2] + sh_y + gap) if top_items else 0.0
        avail_h = (by1 - by0) - 2 * pad - reserve_top - sh_y
        total_h = sum(it[2] for it in rest) + (gap + sh_y) * max(0, len(rest) - 1)
        scale = min(1.0, avail_h / total_h) if total_h > 0 else 1.0


        # cards never wider than the column
        shadow_pad_x, shadow_pad_y = 8 * k, 12 * k

        def fit(it, s_=scale):
            n, w, h = it
            ws, hs = w * s_, h * s_
            if ws + shadow_pad_x > cw:
                f = cw / (ws + shadow_pad_x)
                ws, hs = ws * f, hs * f
            return n, ws, hs

        y = by0 + pad
        for it in top_items:
            n, ws, hs = fit(it)
            xx = x_lo + (cw - ws - sh_x) / 2
            boxes[n] = [xx, y, xx + ws, y + hs]
            y += hs + sh_y + gap

        if col == 1:
            # centre column: stack the rest from the bottom up
            yb = by1 - pad
            for it in reversed(rest):
                n, ws, hs = fit(it)
                xx = x_lo + (cw - ws - sh_x) / 2
                yb -= hs
                boxes[n] = [xx, yb, xx + ws, yb + hs]
                yb -= gap
        else:
            # side columns: stack vertically if it fits, otherwise split the
            # cards into two sub-columns (wide cards full width, narrow ones
            # side by side) so every card stays whole and unclipped
            avail_w = cw - sh_x
            avail_hh = (by1 - by0) - 2 * pad - sh_y
            # greedy: try stacking all; if the stack is too tall, halve each
            # card and put pairs side by side
            def stack(its, x0_, w_):
                tot = sum(it[2] for it in its) + (gap + sh_y) * max(0, len(its) - 1)
                return tot
            if stack(rest, x_lo, cw) > avail_hh and len(rest) >= 2:
                # split into two sub-columns: the wider cards take 58% of the
                # column, the narrow ones (module list / effects) 42%
                w0 = (avail_w - gap_x) * 0.58
                w1 = (avail_w - gap_x) - w0
                mid = (len(rest) + 1) // 2
                subcols = [(rest[:mid], x_lo, w0), (rest[mid:], x_lo + w0 + gap_x + sh_x, w1)]
                for its, sx, sw_ in subcols:
                    if not its:
                        continue
                    # shrink each sub-column until its stack fits
                    sc = 1.0
                    for _ in range(60):
                        tot = sum(it[2] * min(1.0, sw_ / it[1]) * sc for it in its) + (gap + sh_y + sh_y * 0) * (len(its) - 1)
                        if tot <= avail_hh or all(it[2] * sc < 40 for it in its):
                            break
                        sc *= 0.97
                    # vertical starting point: centre the stack
                    y = by0 + pad + max(0.0, (avail_hh - tot) / 2)
                    for it in its:
                        n, w, h = it
                        ws = min(w, sw_) * sc
                        hs = h * (ws / w) if w else h * sc
                        hs *= sc  # geometric scale both axes
                        xx = sx + max(0.0, (sw_ - ws) / 2)
                        boxes[n] = [xx, y, xx + ws, y + hs]
                        y += hs + gap + sh_y
            else:
                used = sum(fit(it)[2] for it in rest) + (gap + sh_y) * max(0, len(rest) - 1)
                y = by0 + pad + max(0.0, (avail_hh - used) / 2)
                for it in rest:
                    n, ws, hs = fit(it)
                    xx = x_lo + (cw - ws - sh_x) / 2
                    boxes[n] = [xx, y, xx + ws, y + hs]
                    y += hs + gap + sh_y
    # universal clamp: nothing (card + drop shadow) may leave the body
    for r in boxes.values():
        r[0] = max(bx0 + pad, min(bx1 - pad - (r[2] - r[0]) - sh_x, r[0]))
        r[1] = max(by0 + pad, min(by1 - pad - (r[3] - r[1]) - sh_y, r[1]))
        r[2], r[3] = r[0] + (r[2] - r[0]), r[1] + (r[3] - r[1])
    return {n: (r[0], r[1], r[2], r[3]) for n, r in boxes.items()}


def _draw_title_window(img, w, h, *, lang, bleed, title_layer, tbox, band=True, draw_title=True):
    """Draw the SystemBounce window: menubar, title bar, body, version box.

    Returns (body_rect in canvas coordinates, title_bbox).
    """
    k = w / 1280.0
    idle = int(12 * k)
    x0, x1 = idle, w - idle
    menubar = (x0, 62, x1, 62 + int(46 * k))
    titlebar = (x0, menubar[3], x1, menubar[3] + int(64 * k))
    body = (x0, titlebar[3], x1, h - int(58 * k))
    d = _OffsetDraw(ImageDraw.Draw(img), bleed, bleed)

    # drop shadow (hard, offset) for the whole window
    d.rectangle((x0 + 7, menubar[1] + 8, x1 + 7, body[3] + 8), fill=(24, 22, 18, 70))

    # menubar: ink bar, white text, separator stems
    d.rectangle(menubar, fill=INK + (255,))
    mf = f_mono(int(15 * k)) if lang != "zh" else f_cjk(int(15 * k))
    my = (menubar[1] + menubar[3]) / 2 + 1
    items = (["SystemBounce", "File", "Edit", "View", "Theme", "Help"] if lang != "zh"
             else ["SystemBounce", "文件", "编辑", "视图", "主题", "帮助"])
    tx = x0 + int(16 * k)
    for i, it in enumerate(items):
        d.text((tx, my), it, font=mf, fill=ON_ACCENT, anchor="lm")
        tw = d.textlength(it, font=mf)
        tx += tw + int(18 * k)
        if i < len(items) - 1:
            d.rectangle((tx - int(9 * k), menubar[1] + int(12 * k), tx - int(7 * k), menubar[3] - int(12 * k)),
                        fill=(70, 68, 62, 255))
    # right side of the menubar: clock
    clock = f_mono(int(14 * k))
    d.text((x1 - int(14 * k), my), "19:39", font=clock, fill=ON_ACCENT, anchor="rm")

    # title bar: close box | "SystemBounce" | racing stripes
    d.rectangle(titlebar, fill=PAPER2 + (255,), outline=INK + (255,), width=2)
    cb = int(18 * k)
    cby = (titlebar[1] + titlebar[3]) / 2 - cb / 2
    d.rectangle((x0 + int(14 * k), cby, x0 + int(14 * k) + cb, cby + cb), fill=PAPER + (255,), outline=INK + (255,), width=2)
    tf = f_mono(int(19 * k))
    ty = (titlebar[1] + titlebar[3]) / 2 + 1
    cap = "SystemBounce"
    d.text((x0 + int(14 * k) + cb + int(12 * k), ty), cap, font=tf, fill=INK, anchor="lm")
    cap_end = x0 + int(14 * k) + cb + int(12 * k) + d.textlength(cap, font=tf)
    # racing stripes fill the space between the caption and the right edge
    stripe_h = int(20 * k)
    sx = int(cap_end + 16 * k)
    ex = x1 - int(14 * k)
    sw_px = max(3, int(5 * k))
    step = sw_px * 2 + max(2, int(3 * k))
    # window-mode label: the stripes leave a gap for it, so nothing overlaps
    lab_box = None
    if not band:
        _lf = f_mono(int(13 * k)) if lang != "zh" else f_cjk(int(13 * k))
        _lab = ("HUD PREVIEW - LIGHT THEME" if lang != "zh" else "HUD 预览 - 亮色主题")
        _lw = d.textlength(_lab, font=_lf) + int(26 * k)
        _lx, _ly, _lh = w / 2 - _lw / 2, ty - int(15 * k), int(30 * k)
        lab_box = (_lx, _lx + _lw, _ly, _ly + _lh, _lab, _lf)
    while sx + sw_px <= ex:
        if lab_box and lab_box[0] - 12 <= sx <= lab_box[1] + 12:
            sx += step
            continue
        d.rectangle((sx, ty - stripe_h / 2, sx + sw_px, ty + stripe_h / 2), fill=INK_SOFT + (255,))
        sx += step
    if lab_box:
        _lx, _lx1, _ly, _ly1, _lab, _lf = lab_box
        d.rectangle((_lx, _ly, _lx1, _ly1), fill=PAPER + (255,), outline=INK + (255,), width=2)
        d.text((_lx + (_lx1 - _lx) / 2, _ly + (_ly1 - _ly) / 2 + 1), _lab, font=_lf, fill=INK, anchor="mm")

    # body paper (slightly lighter than the desktop paper) + hard ink border
    # paste as an RGB block: ImageDraw's fill is replaced (not alpha-blended),
    # so the pre-painted title underneath would survive with 255 alpha
    d.rectangle(body, fill=PAPER + (255,))
    d.rectangle((x0, menubar[1], x1, body[3]), outline=INK + (255,), width=3)
    # remember the ink stroke so the chrome re-stamp can redraw it identically
    _draw_title_window._chrome = (img.crop((bleed, bleed, bleed + w, bleed + int(titlebar[3] + 3))).copy(),
                                  (x0, menubar[1], x1, body[3]))

    # --- title + subtitle + chips ----------------------------------------------
    # Subtitle + chips are painted here; the big title itself goes on top of
    # the cards at the end of render_scene.
    bx0t, by0t, bx1t, by1t = tbox
    tcx = w / 2
    tcy = body[1] + (body[3] - body[1]) * 0.40
    title_th = by1t - by0t
    title_tw = bx1t - bx0t
    title_tw = bx1t - bx0t

    if draw_title:
        _paint_title_layer(img, w, h, bleed, title_layer, tbox, band=band)
    if band:
        # paper band behind the text block only — title glyphs overlap it, the
        # cards around it stay visible
        band_x0 = int(w * 0.30)
        band_x1 = int(w * 0.70)
        band_y0 = int(tcy - title_th / 2 - int(h * 0.025))
        band_y1 = int(tcy + title_th / 2 + int(h * 0.130))
        d.rectangle((band_x0, band_y0, band_x1, band_y1), fill=PAPER + (255,))
        d.rectangle((band_x0, band_y0, band_x1, band_y0 + 2), fill=INK_SOFT + (255,))
        d.rectangle((band_x0, band_y1 - 2, band_x1, band_y1), fill=INK_SOFT + (255,))

    if band:
        d = _OffsetDraw(ImageDraw.Draw(img), bleed, bleed)
        sub_font = f_display(int(h * 0.030)) if lang == "en" else f_cjk(int(h * 0.030))
        sub = ("THE SYSTEM 6 THEME FOR LIQUIDBOUNCE" if lang == "en"
               else "给 LIQUIDBOUNCE 的 SYSTEM 6 复古主题" if lang == "zh"
               else "SYSTEM 6 THEME FOR LIQUIDBOUNCE")
        sy = int(tcy + title_th / 2 + int(h * 0.020))
        sw = d.textlength(sub, font=sub_font)
        d.rectangle((w / 2 - sw / 2 - 22, sy, w / 2 - sw / 2 - 8, sy + int(h * 0.028)), fill=ACCENT + (255,))
        d.text((w / 2 + 8, sy + int(h * 0.014)), sub, font=sub_font, fill=INK, anchor="mm")

        cf = f_mono(int(13 * k))
        chips = (["21 HUD COMPONENTS", "LIGHT / DARK", "THEME PANEL", "OVERRIDES"] if lang != "zh"
                 else ["21 个 HUD 组件", "亮 / 暗双主题", "主题设置面板", "单组件覆盖"])
        widths = [int(d.textlength(c, font=cf) + 24) for c in chips]
        total = sum(widths) + 10 * (len(chips) - 1)
        cx0 = w / 2 - total / 2
        cy0 = sy + int(h * 0.056)
        chh = int(h * 0.044)
        for i, (c, cw) in enumerate(zip(chips, widths)):
            active = i == 0
            d.rectangle((cx0, cy0, cx0 + cw, cy0 + chh), fill=(ACCENT if active else PAPER) + (255,),
                        outline=INK + (255,), width=2)
            d.text((cx0 + cw / 2, cy0 + chh / 2 + 1), c, font=cf,
                   fill=(ON_ACCENT if active else INK), anchor="mm")
            cx0 += cw + 10

    # version box in the body's top-right corner
    vf = f_mono(int(15 * k))
    vw = d.textlength("v1.0.0", font=vf) + int(20 * k)
    vh = int(30 * k)
    vb = (body[0] + int(16 * k), body[1] + int(14 * k), body[0] + int(16 * k) + vw, body[1] + int(14 * k) + vh)
    d.rectangle(vb, fill=PAPER + (255,), outline=INK + (255,), width=2)
    d.text(((vb[0] + vb[2]) / 2, (vb[1] + vb[3]) / 2 + 1), "v1.0.0", font=vf, fill=INK, anchor="mm")
    return body, titlebar


def _window_mask(w: int, h: int, bleed: int, menubar_top: int, body_bottom: int) -> Image.Image:
    """Alpha mask of the whole title window (menubar + titlebar + body).

    Cards are composited against this mask so that anything hanging past the
    window frame is cropped exactly at the frame edge, like real HUD panels
    peeking out of the window.
    """
    k = w / 1280.0
    idle = int(12 * k)
    mask = Image.new("L", (w + bleed * 2, h + bleed * 2), 0)
    ImageDraw.Draw(mask).rectangle(
        (idle + bleed, menubar_top + bleed, w - idle + bleed, body_bottom + bleed), fill=255)
    return mask


def _draw_chrome_top(img: Image.Image, w: int, h: int, bleed: int, chrome) -> None:
    """Re-stamp the menubar + title bar strip (and the body frame) over the cards."""
    strip, body = chrome
    img.alpha_composite(strip, (bleed, bleed))
    # (strip coords are bleed-space: it holds y 0..titlebar_bottom+3)
    d = _OffsetDraw(ImageDraw.Draw(img), bleed, bleed)
    # body stroke back on top (cards are already clipped to the body by the mask,
    # but the 3px stroke must sit above their edge pixels)
    x0, y0, x1, y1 = body
    d.rectangle((x0 - 1, y0 - 1, x1 + 1, y1 + 1), outline=INK + (255,), width=3)




def _slot_bounds(body, resolved, w, h, k):
    """Free vertical band for the centre title block: between the lowest
    truly-centred card that sits above the centre line and the highest that
    sits below it (side-column cards do not count)."""
    bx0, by0, bx1, by1 = body
    cx = w / 2
    col_x0 = bx0 + (bx1 - bx0) * 0.290
    col_x1 = bx1 - (bx1 - bx0) * 0.290
    mid_y = (by0 + by1) / 2
    centre_cards = [r for r in resolved.values() if r[2] > col_x0 and r[0] < col_x1]
    centre_cards = [r for r in centre_cards if abs((r[0] + r[2]) / 2 - cx) < (bx1 - bx0) * 0.105]
    above = [r for r in centre_cards if (r[1] + r[3]) / 2 < mid_y]
    below = [r for r in centre_cards if (r[1] + r[3]) / 2 >= mid_y]
    top_edge = max([r[3] for r in above] or [by0])
    bot_edge = min([r[1] for r in below] or [by1])
    return max(by0 + 6 * k, top_edge + 8 * k), min(by1 - 6 * k, bot_edge - 8 * k)


def _fit_title_to_slot(body, resolved, title, lang, w, h, bleed, k):
    """Largest title size whose visible bbox fits the centre title slot:
    full centre-column width, and at most ~55% of the slot height so the
    pitch/chips/spec rows still fit underneath it."""
    bx0, by0, bx1, by1 = body
    slot_y0, slot_y1 = _slot_bounds(body, resolved, w, h, k)
    slot_hh = slot_y1 - slot_y0
    avail = (bx1 - bx0) * 0.42 * 2 - 12 * k  # full centre column minus margin
    # the title must not run under the side-column cards: limit it to the
    # clear centre band between the left and right card columns, and to the
    # slot height left after the pitch + chips + spec rows (~146k)
    side_cards = [r for r in resolved.values()
                  if not (r[2] > (bx1 - bx0) * 0.29 + bx0 and r[0] < bx1 - (bx1 - bx0) * 0.29)]
    left_edge = max([r[2] for r in side_cards if r[2] <= w / 2] or [bx0])
    right_edge = min([r[0] for r in side_cards if r[0] >= w / 2] or [bx1])
    clear_band = (right_edge - left_edge) - 24 * k
    avail = min(avail, clear_band)
    block_reserve = 146 * k
    max_title_h = max(60 * k, min(slot_hh - block_reserve, slot_hh * 0.70))
    ts = int(h * 0.30)
    layer, tbox = render_title_layer(title, size=ts)
    for _ in range(160):
        bw, bh = tbox[2] - tbox[0], tbox[3] - tbox[1]
        if bw <= avail and bh <= max_title_h and ts > 24:
            break
        ts -= 3
        layer, tbox = render_title_layer(title, size=ts)
    return layer, tbox



def _paint_title_layer(img, w, h, bleed, title_layer, tbox, *, band: bool, cx=None, cy=None):
    """Composite the title layer so its visible bbox is centred on (cx, cy)."""
    bx0t, by0t, bx1t, by1t = tbox
    cx = w / 2 if cx is None else cx
    if cy is None:
        cy = h * 0.40
    tx = int(round(cx - (bx0t + bx1t) / 2))
    ty = int(round(cy - (by0t + by1t) / 2))
    img.alpha_composite(title_layer, (tx + bleed, ty + bleed))


def _paint_title_in_slot(img, w, h, body, tbox, title_layer, lang, bleed, k, resolved):
    """Window mode: paint the title centred in the free centre slot, on top of
    the centre block (pitch/chips/spec) and clear of the HUD cards."""
    slot_y0, slot_y1 = _slot_bounds(body, resolved, w, h, k)
    bx0t, by0t, bx1t, by1t = tbox
    bh = by1t - by0t
    # same geometry as _draw_window_centre: the title sits at the top of the
    # centred block
    block_h = bh + int(8 * k) + int(24 * k) + int(12 * k) + int(40 * k) + int(8 * k) + int(54 * k)
    top = slot_y0 + max(0.0, (slot_y1 - slot_y0 - block_h) / 2)
    cy = top + bh / 2
    _paint_title_layer(img, w, h, bleed, title_layer, tbox, band=False, cx=w / 2, cy=cy)

def _draw_window_centre(img: Image.Image, w: int, h: int, body, tbox, title_layer,
                        lang: str, bleed: int, k: float, resolved: dict) -> None:
    """Centre column of the in-window cover: the one-line pitch, the feature
    chips and three spec rows — the HUD panels frame it and the fitted title
    sits above them inside the same free slot.

    The vertical slot is measured from the resolved card boxes so the block
    never lands on a card, whatever the cover size.
    """
    bx0, by0, bx1, by1 = body
    d = _OffsetDraw(ImageDraw.Draw(img), bleed, bleed)
    cx = w / 2
    slot_y0, slot_y1 = _slot_bounds(body, resolved, w, h, k)

    # the fitted title height is passed in via tbox (the title itself is
    # painted on top of the block afterwards, clear of the cards)
    title_h = float(tbox[3] - tbox[1]) if tbox is not None else 0.0

    f_sub = f_display(int(15 * k)) if lang != "zh" else f_cjk(int(15 * k))
    sub = ("THE SYSTEM 6 THEME FOR LIQUIDBOUNCE" if lang != "zh"
           else "给 LIQUIDBOUNCE 的 SYSTEM 6 复古主题")
    cf = f_mono(int(13 * k)) if lang != "zh" else f_cjk(int(13 * k))
    chips = (["21 HUD COMPONENTS", "LIGHT / DARK", "THEME PANEL", "OVERRIDES"] if lang != "zh"
             else ["21 个 HUD 组件", "亮 / 暗双主题", "主题设置面板", "单组件覆盖"])
    chip_w = [int(d.textlength(c, font=cf) + 24 * k) for c in chips]
    gap = int(8 * k)
    chips_w = sum(chip_w) + gap * (len(chips) - 1)
    cf2 = f_mono(int(13 * k)) if lang != "zh" else f_cjk(int(13 * k))
    specs = ([("SYSTEM", "System 6 hard borders + double outline"),
              ("PALETTE", "warm paper / charcoal, 16 semantic tokens"),
              ("CONFIG", "theme panel + per-component overrides")] if lang != "zh"
             else [("系统", "System 6 硬边框 + 双层轮廓"),
                   ("配色", "暖纸 / 炭黑，16 个语义 token"),
                   ("配置", "主题面板 + 单组件覆盖")])
    specs_w = max(d.textlength(a, font=cf2) + 4 * k + d.textlength(b, font=cf2) for a, b in specs)

    # vertical rhythm below the title
    row_sub = int(24 * k)
    row_chips = int(40 * k)
    row_specs = int(54 * k)
    # the block is laid out under the title; the title itself is painted on
    # top afterwards, centred in the gap between the slot top and the block
    block_h = title_h + int(8 * k) + row_sub + int(12 * k) + row_chips + int(8 * k) + row_specs
    top = slot_y0 + max(0.0, (slot_y1 - slot_y0 - block_h) / 2)
    y = top + title_h + int(8 * k)

    # pitch line: accent square + display subtitle
    sub_w = d.textlength(sub, font=f_sub)
    sq = int(13 * k)
    sy = y + row_sub / 2
    d.rectangle((cx - sub_w / 2 - sq - 10 * k, sy - sq / 2, cx - sub_w / 2 - 10 * k, sy + sq / 2),
                fill=ACCENT + (255,))
    d.text((cx + 4 * k, sy + 1), sub, font=f_sub, fill=INK, anchor="mm")
    y += row_sub + int(12 * k)

    # feature chips
    chh = int(26 * k)
    cxx0 = cx - chips_w / 2
    for i, (c, cw) in enumerate(zip(chips, chip_w)):
        active = i == 0
        d.rectangle((cxx0, y, cxx0 + cw, y + chh), fill=(ACCENT if active else PAPER) + (255,),
                    outline=INK + (255,), width=2)
        d.text((cxx0 + cw / 2, y + chh / 2 + 1), c, font=cf,
               fill=(ON_ACCENT if active else INK), anchor="mm")
        cxx0 += cw + gap
    y += chh + int(8 * k)

    # spec rows, centred as a block
    sx = cx - specs_w / 2
    for label, text in specs:
        d.text((sx, y + row_specs / (2 * len(specs))), label, font=cf2, fill=ACCENT, anchor="lm")
        lw = d.textlength(label, font=cf2) + 4 * k
        d.text((sx + lw, y + row_specs / (2 * len(specs))), text, font=cf2, fill=INK_SOFT, anchor="lm")
        y += row_specs / len(specs)


def render_scene(w: int, h: int, *, title: str, subtitle: str | None, lang: str,
                 seed: int = 7, layout=None, title_size: int | None = None,
                 mode: str = "classic") -> Image.Image:
    layout = layout or LAYOUT
    _draw_title_window._layout = layout
    _draw_title_window._ws = w
    _draw_title_window._hs = h
    panels = load_panels()
    img = make_paper(w, h, seed=seed).convert("RGBA")
    bleed = int(max(w, h) * 0.7)
    board = Image.new("RGBA", (w + bleed * 2, h + bleed * 2), (0, 0, 0, 0))
    board.alpha_composite(img, (bleed, bleed))
    img = board
    if mode == "classic":
        _draw_ghost(img, w, h, bleed=bleed)
    _draw_underlay(img, w, h, lang=lang, bleed=bleed)
    ts = int(h * 0.26)
    avail = w * 0.80
    title_layer, tbox = render_title_layer(title, size=ts)
    for _ in range(80):
        if (tbox[2] - tbox[0]) <= avail:
            break
        ts -= 4
        title_layer, tbox = render_title_layer(title, size=ts)
    k = w / 1280.0
    body, titlebar = _draw_title_window(img, w, h, lang=lang, bleed=bleed, title_layer=title_layer, tbox=tbox,
                                       band=(mode == "classic"), draw_title=(mode == "classic"))
    resolved = _resolve_window_layout(layout, body, w / 1280.0, panels) if mode != "classic" else {}

    bx0, by0, bx1, by1 = body
    bw_, bh_ = bx1 - bx0, by1 - by0
    win_mask = _window_mask(w, h, bleed, titlebar[1], body[3])
    for name, base_w, yaw, pitch, fx, fy, z in sorted(layout, key=lambda r: r[6]):
        panel = panels.get(name)
        if panel is None:
            continue
        iw, ih = panel.size
        width = base_w * k
        layer, shadow, (acx, acy), art = card(
            panel, width=width, yaw=yaw, pitch=pitch,
            shadow_offset=(8 * k, 12 * k), shadow_blur=max(5, int(10 * k)), shadow_strength=105)
        ax0, ay0, ax1, ay1 = art
        bw, bh = ax1 - ax0, ay1 - ay0
        # (fx, fy) name the card body's centre inside the window body. A card
        # may hang past the frame (the frame edge crops it), but never so far
        # that it lands outside the cover.
        if name in resolved:
            left, top = resolved[name][0], resolved[name][1]
        else:
            left = max(-bw * 0.72, min(w - bw * 0.28, bx0 + fx * bw_ - bw / 2))
            top = max(by0 - bh * 0.45, min(by1 - bh * 0.55, by0 + fy * bh_ - bh / 2))
        px = left - ax0 - acx
        py = top - ay0 - acy
        # composite through the window mask: a card may hang past the frame
        # edge, but nothing of it shows outside the window
        for overl in (shadow, layer):
            ox, oy = int(px) + bleed, int(py) + bleed
            tmp = Image.new("RGBA", img.size, (0, 0, 0, 0))
            tmp.alpha_composite(overl, (ox, oy))
            a = tmp.getchannel("A")
            a = ImageChops.multiply(a, win_mask)
            tmp.putalpha(a)
            img.alpha_composite(tmp)

    # re-stamp the chrome on top of the cards so a card that lands on the
    # menubar / close box / caption never covers it
    _draw_chrome_top(img, w, h, bleed, _draw_title_window._chrome)
    if mode != "classic":
        # centre block: pitch + chips + spec rows, then the fitted title above
        # them inside the free centre slot (clear of the side-column cards)
        title_layer, tbox = _fit_title_to_slot(body, resolved, title, lang, w, h, bleed, k)
        _draw_window_centre(img, w, h, body, tbox, None, lang, bleed, k, resolved)
        _paint_title_in_slot(img, w, h, body, tbox, title_layer, lang, bleed, k, resolved)

    # save the clean window (cards only, no big title yet) for "in-window"
    # covers, then reuse the same render for the big-title covers
    render_scene.last_window = img.crop((bleed, bleed, bleed + w, bleed + h)).convert("RGB")

    # classic covers put the big title over the cards, centred on its visible
    # bbox; the in-window cover already painted its own centred block
    if mode == "classic":
        tcx_w = w / 2
        tcy_w = body[1] + (body[3] - body[1]) * 0.40
        bx0t, by0t, bx1t, by1t = tbox
        title_x = int(tcx_w - (bx0t + bx1t) / 2)
        title_y = int(tcy_w - (by0t + by1t) / 2)
        img.alpha_composite(title_layer, (title_x + bleed, title_y + bleed))

    img = img.crop((bleed, bleed, bleed + w, bleed + h))
    return img.convert("RGB")


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

LAYOUT_V2 = [
    # left column: scoreboard (top), target (middle), module list (bottom)
    ("Scoreboard",   150,  -8,  5, 0.090, 0.170, 2),
    ("TargetHud",    185,  -8,  5, 0.100, 0.530, 4),
    ("ArrayList",    125,   8, -5, 0.060, 0.790, 3),
    # right column: minimap (top), inventory (middle), effects (bottom)
    ("Minimap",      170,   8,  7, 0.925, 0.260, 3),
    ("Inventory",    205,   8,  5, 0.900, 0.610, 2),
    ("Effects",      125,   6,  5, 0.915, 0.880, 1),
    # centre: watermark top, armor + block counter low
    ("Watermark",    150,   4,  3, 0.500, 0.110, 1),
    ("ArmorItems",   135,  -4,  4, 0.420, 0.855, 1),
    ("BlockCounter", 110,   5,  4, 0.610, 0.855, 2),
]

THUMB_W = 1280  # docs/screenshots thumbnails are stored at <=1280px wide
# the in-window cover is composed at 1920x1080 so every HUD label stays legible
# when the thumbnail is shown at ~500-600px in a video list

COVERS = {
    "youtube": dict(size=(1280, 720), title="SystemBounce",
                    subtitle="THE SYSTEM 6 THEME FOR LIQUIDBOUNCE", lang="en", seed=7,
                    mode="classic"),
    "youtube-hud": dict(size=(1920, 1080), title="SystemBounce",
                        subtitle="THE SYSTEM 6 THEME FOR LIQUIDBOUNCE", lang="en", seed=7,
                        mode="window", layout=LAYOUT_V2),
    "bilibili": dict(size=(1280, 800), title="SystemBounce",
                     subtitle="给 LiquidBounce 的 System 6 复古主题", lang="zh", seed=11,
                     mode="classic"),
    "wide": dict(size=(1280, 720), title="SystemBounce",
                 subtitle="SYSTEM 6 THEME FOR LIQUIDBOUNCE", lang="bilingual", seed=5,
                 mode="classic"),
}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--output-dir", default=str(SHOTS))
    ap.add_argument("--only", default="", help="comma separated cover names")
    ap.add_argument("--preview", default="", help="write to this dir instead of docs/screenshots")
    args = ap.parse_args()
    out_dir = Path(args.preview) if args.preview else Path(args.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    wanted = [x for x in args.only.split(",") if x] or list(COVERS)
    for name in wanted:
        spec = COVERS[name]
        img = render_scene(spec["size"][0], spec["size"][1], title=spec["title"],
                           subtitle=spec["subtitle"], lang=spec["lang"], seed=spec["seed"],
                           layout=spec.get("layout"), mode=spec.get("mode", "classic"))
        file = out_dir / f"thumbnail-{name}-{spec['size'][0]}x{spec['size'][1]}.png"
        # window covers are shipped at 1280 wide (the window+caption version);
        # classic covers keep their 1280 design width
        out = (render_scene.last_window if spec.get("mode") == "window" else img).convert("RGB")
        out.thumbnail((THUMB_W, THUMB_W), Image.LANCZOS)
        out.save(file, optimize=True)
        print("wrote", file)


if __name__ == "__main__":
    main()
