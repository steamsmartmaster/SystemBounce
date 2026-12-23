#!/usr/bin/env python3
"""Render SystemBounce promotional video covers (thumbnails).

Three covers share one visual language: warm paper, ink borders, title bars,
close boxes, hard offset shadows, a blue accent.

    docs/screenshots/thumbnail-youtube-1280x720.png   English  (16:9)
    docs/screenshots/thumbnail-bilibili-1280x800.png  Chinese  (16:10)
    docs/screenshots/thumbnail-wide-1280x720.png      Bilingual 16:9

All captures are real in-game screenshots from docs/screenshots, cropped to
the window they show:
  * theme editor window  x 304..1298, y 56..836   (the tab strip on top is cut)
  * title screen window  x  24..558,  y 22..482
  * HUD showcase         full 1600x900 frame

Only Pillow + the bundled fonts in public/fonts are required.

    python tools/make_thumbnail.py [--output-dir docs/screenshots]
"""
from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "docs" / "screenshots"
FONTS = ROOT / "public" / "fonts"

# --- Palette (SystemBounce tokens + dark twins) -------------------------------
C = {
    "paper": "#f4efe1",
    "paper2": "#e7e0ce",
    "paper3": "#dcd4c0",
    "ink": "#201e1a",
    "ink_soft": "#6c6556",
    "ink_subtle": "#a79f8c",
    "accent": "#2b59d9",
    "on_accent": "#fffdf6",
    "danger": "#b3261e",
    "dark": "#1c1c1e",
    "dark2": "#252528",
    "dark_ink": "#ece6d6",
    "dark_mid": "#a49e8e",
}

DISPLAY = str(FONTS / "ChicagoFLF.ttf")
MONO = str(FONTS / "Monaco.ttf")

CROP_THEME = (304, 56, 1298, 836)      # light + dark theme editor window
CROP_PALETTE = (304, 222, 1298, 520)   # just the PALETTE section of the theme editor
CROP_TITLE = (40, 38, 560, 422)        # title screen main window (ink-framed)
CROP_CLICKGUI = (14, 6, 560, 520)      # clickgui window (left top)
CROP_HUD = (0, 0, 1600, 900)           # full-screen HUD capture

# CJK fallback for the Chinese cover (Windows / macOS / Linux).
_cjk_candidates = [
    "C:/Windows/Fonts/msyhbd.ttc",
    "C:/Windows/Fonts/simhei.ttf",
    "C:/Windows/Fonts/msyh.ttc",
    "/System/Library/Fonts/PingFang.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
]
CJK_BOLD = next((p for p in _cjk_candidates if Path(p).exists()), None)
CJK_REG = next((p for p in _cjk_candidates if Path(p).exists()), None)


def f_display(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(DISPLAY, size)


def f_mono(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(MONO, size)


def f_cjk(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    path = CJK_BOLD if bold else CJK_REG
    return ImageFont.truetype(path, size) if path else f_mono(size)


def mixed(d, x, y, parts, *, gap=0, anchor="la"):
    """Draw [(text, font, fill), ...] on one line, baseline-aligned."""
    total = sum(d.textlength(t, font=f) for t, f, _ in parts) + gap * (len(parts) - 1)
    if anchor[0] == "m":
        x -= total / 2
    elif anchor[0] == "r":
        x -= total
    cy = y + max(f.size for _, f, _ in parts) * 0.5
    for t, f, c in parts:
        d.text((x, cy), t, font=f, fill=c, anchor="lm")
        x += d.textlength(t, font=f) + gap
    return x


def chip(d, x, y, label, *, bg, fg, fnt, pad_x=12, pad_y=6, outline=None, shadow=None):
    w = int(d.textlength(label, font=fnt)) + pad_x * 2
    h = int(fnt.size * 1.2) + pad_y * 2
    if shadow:
        d.rectangle([x + shadow, y + shadow, x + w + shadow, y + h + shadow], fill=C["ink"])
    d.rectangle([x, y, x + w, y + h], fill=bg, outline=outline, width=2 if outline else 0)
    d.text((x + pad_x, y + h / 2 + 1), label, font=fnt, fill=fg, anchor="lm")
    return x + w, y + h


def tracking(d, x, y, s, fnt, fill, gap=2):
    for ch in s:
        d.text((x, y), ch, font=fnt, fill=fill, anchor="la")
        x += d.textlength(ch, font=fnt) + gap
    return x


def dither(img, d, box, *, dark=False, step=4):
    x0, y0, x1, y1 = box
    on = C["dark2"] if dark else C["paper2"]
    for yy in range(y0, y1, step):
        for xx in range(x0, x1, step):
            if ((xx - x0) // step + (yy - y0) // step) % 2 == 0:
                for k in range(step // 2):
                    d.point((xx + k, yy), fill=on)


def menubar(img, d, items, tag, *, cjk_items=False):
    W = img.width
    d.rectangle([0, 0, W, 46], fill=C["paper"])
    d.line([(0, 46), (W, 46)], fill=C["ink"], width=3)
    x = 18
    for i, item in enumerate(items):
        f = f_cjk(20) if (cjk_items and i) else f_display(22)
        d.text((x, 13), item, font=f, fill=C["ink"])
        x += int(d.textlength(item, font=f)) + (24 if i == 0 else 26)
    rw = int(d.textlength(tag, font=f_mono(17))) + 34
    d.rectangle([W - rw - 16, 9, W - 16, 38], fill=C["paper"], outline=C["ink"], width=2)
    d.text((W - 16 - rw / 2, 24), tag, font=f_mono(17), fill=C["ink"], anchor="mm")


def draw_title(d, tx, ty, title, size, *, face=C["accent"], shadow=8, max_width=None):
    """Hard offset shadow + 8-way outline + face fill. Shrinks 'size' to fit max_width."""
    f = f_display(size)
    if max_width is not None:
        while f.getlength(title) > max_width and size > 40:
            size -= 2
            f = f_display(size)
    tw = int(f.getlength(title))
    for off in range(shadow, 0, -1):
        d.text((tx + off, ty + off), title, font=f, fill=C["ink"])
    for dx in range(-3, 4):
        for dy in range(-3, 4):
            if dx or dy:
                d.text((tx + dx, ty + dy), title, font=f, fill=C["ink"])
    d.text((tx, ty), title, font=f, fill=face)
    return tw, ty + f.getbbox(title, anchor="la")[3]


def rule(d, x0, x1, y, *, accent=None):
    d.rectangle([x0, y, x1, y + 5], fill=C["ink"])
    if accent:
        d.rectangle([x0, y, x0 + accent, y + 5], fill=C["accent"])


def arrow(d, x0, x1, y, *, color=None, w=4, head=9):
    """Horizontal arrow from x0 to x1 (x1 is the tip), drawn between two framed captures."""
    col = color or C["ink"]
    d.line([(x0, y), (x1 - head, y)], fill=col, width=w)
    d.polygon([(x1, y), (x1 - head, y - head), (x1 - head, y + head)], fill=col)


def paste_crop(img, d, shot: Path, crop, x, y, *, width=None, height=None, border=4, shadow=6, dark=False,
               label=None, label_bg=None, label_fg=None, label_pos="tl"):
    """Crop a capture, scale to 'width' (or 'height'), paste at (x, y), ink frame + hard shadow."""
    im = Image.open(shot).convert("RGB").crop(crop)
    if width:
        s = width / im.width
    else:
        s = height / im.height
    nw, nh = round(im.width * s), round(im.height * s)
    im = im.resize((nw, nh), Image.LANCZOS)
    # frame first (shadow + outline), then image so the image sits inside the border
    col = C["paper"] if dark else C["ink"]
    if shadow:
        d.rectangle([x + shadow, y + shadow, x + nw + shadow, y + nh + shadow], fill=col)
    d.rectangle([x - border, y - border, x + nw + border, y + nh + border], fill=col)
    img.paste(im, (x, y))
    d.rectangle([x - border, y - border, x + nw + border, y + nh + border], outline=col, width=border)
    if label:
        lf = f_display(18)
        lw = int(d.textlength(label, font=lf)) + 20
        lh = 32
        if label_pos == "tl":
            lx, ly = x, y - lh - 4
        else:
            lx, ly = x, y + nh + 6
        d.rectangle([lx, ly, lx + lw, ly + lh], fill=label_bg or col, outline=col if not dark else C["paper"], width=2)
        d.text((lx + lw / 2, ly + lh / 2 + 1), label, font=lf, fill=label_fg or C["on_accent"], anchor="mm")
    return x, y, x + nw, y + nh


def palette_chips(d, x, y):
    for label, bg, fg in (("PAPER", "#f4efe1", C["ink"]), ("SHADE", "#e7e0ce", C["ink"]),
                          ("INK", "#201e1a", C["on_accent"]), ("ACCENT", "#2b59d9", C["on_accent"]),
                          ("CHARCOAL", "#1c1c1e", C["dark_ink"]), ("CREAM", "#ece6d6", C["dark"])):
        x, _ = chip(d, x, y, label, bg=bg, fg=fg, fnt=f_mono(13), pad_x=10, pad_y=6, outline=C["ink"])
        x += 8
    return x


def feature_list(d, x, y, rows, *, detail_font, head_font, step=62):
    """rows: (num, head, [detail items]); returns y after the last row."""
    for num, head, items in rows:
        d.rectangle([x, y, x + 38, y + 28], fill=C["ink"])
        d.text((x + 19, y + 14), num, font=f_display(20), fill=C["on_accent"], anchor="mm")
        d.text((x + 50, y - 3), head, font=head_font, fill=C["ink"])
        cx = x + 50
        for i, it in enumerate(items):
            if i:
                d.text((cx, y + 30), "  /  ", font=detail_font, fill=C["ink_subtle"])
                cx += d.textlength("  /  ", font=detail_font)
            d.text((cx, y + 30), it, font=detail_font, fill=C["ink"])
            cx += d.textlength(it, font=detail_font)
        y += step
    return y


def footer(d, W, y, *, left_parts, repo, fill_ink=C["ink"], fill_soft=C["ink_soft"]):
    d.rectangle([40, y, W - 36, y + 4], fill=fill_ink)
    mixed(d, 40, y + 12, left_parts)
    rf = f_display(17)
    d.text((W - 36 - rf.getlength(repo), y + 14), repo, font=rf, fill=fill_ink)


# --- Covers --------------------------------------------------------------------

# --- "in-game-UI" top strip: menubar + a small theme-editor window -----------------
def ui_strip(img, d, *, title_plate, right_tag, item_list, item_font_size=24, item_font=None):
    """Standard SystemBounce header on a cover: menubar, racing stripes, title plate,
    one real theme-editor window on the right."""
    W = img.width
    d.rectangle([0, 0, W, HDR_BAR], fill=C["ink"])
    d.rectangle([0, HDR_BAR, W, HDR_BAR + 5], fill=C["on_accent"])
    d.rectangle([0, HDR_BAR + 5, W, HDR_BAR + 6], fill=C["accent"])
    d.text((28, 22), title_plate, font=f_display(28), fill=C["on_accent"])
    lt = right_tag
    lf = f_mono(16)
    lw = int(d.textlength(lt, font=lf)) + 26
    d.rectangle([W - lw - 28, 10, W - 28, 38], outline=C["on_accent"], width=2)
    d.text((W - 28 - lw / 2 + 13, 24), lt, font=lf, fill=C["on_accent"], anchor="mm")

    # right side: the theme editor window, crossing the header band
    clip = (304, 56, 1222, 836)
    wx, wy = W - 28 - 400, HDR_BAR + 20
    paste_crop(img, d, SHOTS / "07-theme-light.png", clip, wx, wy, width=400,
               border=4, shadow=6)
    d.rectangle([wx + 4, wy + 6, wx + 180, wy + 32], fill=C["ink"], outline=C["paper"], width=2)
    d.text((wx + 92, wy + 19), "PAPER  /  LIGHT", font=f_display(16), fill=C["on_accent"], anchor="mm")

    # left side: headline + feature rows
    y = HDR_BAR + 46
    for num, head, details in item_list:
        d.rectangle([40, y, 78, y + 26], fill=C["accent"])
        d.text((59, y + 13), num, font=f_display(18), fill=C["on_accent"], anchor="mm")
        if item_font is not None:
            d.text((90, y - 6), head, font=item_font, fill=C["ink"])
        else:
            d.text((90, y - 6), head, font=f_display(item_font_size), fill=C["ink"])
        for j, det in enumerate(details):
            df = f_cjk(14) if any(ord(ch) > 0x2E7F for ch in det) else f_mono(14)
            d.text((90, y + 32 + j * 20), det, font=df, fill=C["ink_soft"])
        y += 92
    return y


HDR_BAR = 48


def make_youtube(out: Path):
    """English cover, 1280x720."""
    W, H = 1280, 720
    img = Image.new("RGB", (W, H), C["paper"])
    d = ImageDraw.Draw(img)
    # top strip
    d.rectangle([0, 0, W, HDR_BAR], fill=C["ink"])
    d.rectangle([0, HDR_BAR, W, HDR_BAR + 5], fill=C["on_accent"])
    d.rectangle([0, HDR_BAR + 5, W, HDR_BAR + 6], fill=C["accent"])
    d.text((28, 22), "SystemBounce", font=f_display(28), fill=C["on_accent"])
    lf = f_mono(16)
    tag = "SYSTEM 6  /  PAPER"
    lw = int(d.textlength(tag, font=lf)) + 26
    d.rectangle([W - lw - 28, 10, W - 28, 38], outline=C["on_accent"], width=2)
    d.text((W - 28 - lw / 2 + 13, 24), tag, font=lf, fill=C["on_accent"], anchor="mm")

    # left: headline block
    tx = 40
    tw, end_y = draw_title(d, tx, 74, "SystemBounce", 96, shadow=7, max_width=560)
    rule(d, tx, tw, end_y + 12, accent=150)
    sy = end_y + 34
    d.rectangle([tx, sy - 2, tx + 9, sy + 78], fill=C["accent"])
    d.text((tx + 24, sy - 6), "THE SYSTEM 6 THEME FOR", font=f_display(34), fill=C["ink"])
    mixed(d, tx + 24, sy + 44, [("LIQUIDBOUNCE", f_display(34), C["accent"])])

    # feature rows
    feat = [
        ("01", "21 HUD COMPONENTS", "ArrayList / TargetHud / ArmorItems / Minimap / Hotbar / Inventory"),
        ("02", "THEME PANEL", "background / border / accent / font 0.85-1.15x / radius 0-4px / opacity"),
        ("03", "PER-COMPONENT OVERRIDES", "your colours win / kept across Paper + Graphite"),
    ]
    y = 350
    for num, head, det in feat:
        d.rectangle([tx, y, tx + 38, y + 26], fill=C["accent"])
        d.text((tx + 19, y + 13), num, font=f_display(18), fill=C["on_accent"], anchor="mm")
        d.text((tx + 52, y - 6), head, font=f_display(25), fill=C["ink"])
        d.text((tx + 52, y + 28), det, font=f_mono(13), fill=C["ink_soft"])
        y += 76

    # palette
    palette_chips(d, tx, y + 6)

    # right: theme windows (light + dark) + HUD showcase
    rx, rw = 640, 600
    lx, ly, lw2, lh = paste_crop(img, d, SHOTS / "07-theme-light.png", (304, 56, 1222, 836), rx, 100, width=262,
                                 border=4, shadow=6)
    dx, dy, dw, dh = paste_crop(img, d, SHOTS / "08-theme-dark.png", (304, 56, 1222, 836), rx + 280, 100, width=262,
                                border=4, shadow=6, dark=True)
    d.rectangle([lx, ly - 32, lx + 150, ly], fill=C["ink"])
    d.text((lx + 75, ly - 16), "PAPER / LIGHT", font=f_display(16), fill=C["on_accent"], anchor="mm")
    d.rectangle([dx, dy - 32, dx + 168, dy], fill=C["ink"], outline=C["paper"], width=2)
    d.text((dx + 84, dy - 16), "GRAPHITE / DARK", font=f_display(16), fill=C["on_accent"], anchor="mm")
    d.rectangle([dx + 194, dy - 32, dx + 262, dy], fill=C["danger"], outline=C["paper"], width=2)
    d.text((dx + 228, dy - 16), "v1.0.0", font=f_display(15), fill=C["on_accent"], anchor="mm")
    ay = ly + 120
    arrow(d, lx + lw2 + 6, dx - 8, ay, w=3, head=7)

    # HUD showcase strip under the two windows (ends above the footer bar)
    hx, hy, hw, hh = paste_crop(img, d, SHOTS / "04-hud-dark.png", CROP_HUD, rx, 462, width=342,
                                border=4, shadow=6)
    d.rectangle([hx, hy - 28, hx + 146, hy], fill=C["ink"], outline=C["paper"], width=2)
    d.text((hx + 73, hy - 14), "HUD SHOWCASE", font=f_display(15), fill=C["on_accent"], anchor="mm")

    # footer: full-width bar
    d.rectangle([0, 676, W, 680], fill=C["ink"])
    d.text((40, 686), "MINECRAFT 26.3  /  LIQUIDBOUNCE 0.43  /  GPL-3.0", font=f_mono(15), fill=C["ink_soft"])
    rf = f_display(17)
    repo = "github.com/steamsmartmaster/SystemBounce"
    d.text((W - 40 - rf.getlength(repo), 684), repo, font=rf, fill=C["ink"])
    img.save(out, optimize=True)


def make_wide(out: Path):
    """Bilingual 16:9 cover."""
    W, H = 1280, 720
    img = Image.new("RGB", (W, H), C["paper"])
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, HDR_BAR], fill=C["ink"])
    d.rectangle([0, HDR_BAR, W, HDR_BAR + 5], fill=C["on_accent"])
    d.rectangle([0, HDR_BAR + 5, W, HDR_BAR + 6], fill=C["accent"])
    d.text((28, 22), "SystemBounce", font=f_display(28), fill=C["on_accent"])
    lf = f_mono(16)
    tag = "LIQUIDBOUNCE THEME"
    lw = int(d.textlength(tag, font=lf)) + 26
    d.rectangle([W - lw - 28, 10, W - 28, 38], outline=C["on_accent"], width=2)
    d.text((W - 28 - lw / 2 + 13, 24), tag, font=lf, fill=C["on_accent"], anchor="mm")

    tx = 40
    tw, end_y = draw_title(d, tx, 70, "SystemBounce", 92, shadow=7, max_width=560)
    rule(d, tx, tw, end_y + 10, accent=150)
    sy = end_y + 30
    d.rectangle([tx, sy - 2, tx + 9, sy + 76], fill=C["accent"])
    d.text((tx + 24, sy - 8), "\u7cfb\u7edf 6 \u98ce\u683c LiquidBounce \u4e3b\u9898", font=f_cjk(32, bold=True), fill=C["ink"])
    mixed(d, tx + 24, sy + 48, [("HARD 1PX BORDERS  /  TITLE BARS  /  LIGHT + DARK", f_mono(14), C["ink_soft"])])

    feat = [
        ("01", "21 \u4e2a HUD \u7ec4\u4ef6", "ArrayList / TargetHud / ArmorItems / Minimap / Hotbar / Inventory"),
        ("02", "\u4e3b\u9898\u8bbe\u7f6e\u9762\u677f", "\u80cc\u666f\u8272 / \u8fb9\u6846\u8272 / \u5f3a\u8c03\u8272 / \u5b57\u53f7 0.85-1.15x / \u5706\u89d2 0-4px / \u900f\u660e\u5ea6"),
        ("03", "\u7ec4\u4ef6\u914d\u8272\u8986\u76d6", "\u81ea\u5b9a\u4e49\u989c\u8272\u4f18\u5148 / \u4e3b\u9898\u5207\u6362\u540e\u4fdd\u7559"),
    ]
    y = 356
    for num, head, det in feat:
        d.rectangle([tx, y, tx + 38, y + 26], fill=C["accent"])
        d.text((tx + 19, y + 13), num, font=f_display(18), fill=C["on_accent"], anchor="mm")
        d.text((tx + 52, y - 6), head, font=f_cjk(24, bold=True), fill=C["ink"])
        df = f_cjk(13) if any(ord(ch) > 0x2E7F for ch in det) else f_mono(13)
        d.text((tx + 52, y + 28), det, font=df, fill=C["ink_soft"])
        y += 74

    palette_chips(d, tx, y + 4)

    rx, rw = 640, 600
    dx, dy, dw, dh = paste_crop(img, d, SHOTS / "08-theme-dark.png", (304, 56, 1222, 836), rx, 100, width=262,
                                border=4, shadow=6, dark=True)
    lx, ly, lw2, lh = paste_crop(img, d, SHOTS / "07-theme-light.png", (304, 56, 1222, 836), rx + 280, 100, width=262,
                                 border=4, shadow=6)
    d.rectangle([dx, dy - 32, dx + 168, dy], fill=C["ink"], outline=C["paper"], width=2)
    d.text((dx + 84, dy - 16), "GRAPHITE / DARK", font=f_display(16), fill=C["on_accent"], anchor="mm")
    d.rectangle([lx, ly - 32, lx + 150, ly], fill=C["ink"], outline=C["paper"], width=2)
    d.text((lx + 75, ly - 16), "PAPER / LIGHT", font=f_display(16), fill=C["on_accent"], anchor="mm")
    d.rectangle([lx + lw2 - 70, ly - 32, lx + lw2, ly], fill=C["accent"], outline=C["paper"], width=2)
    d.text((lx + lw2 - 35, ly - 16), "v1.0.0", font=f_display(15), fill=C["on_accent"], anchor="mm")
    ay = ly + 120
    arrow(d, dx + dw + 6, lx - 8, ay, w=3, head=7)

    hx, hy, hw, hh = paste_crop(img, d, SHOTS / "04-hud-dark.png", CROP_HUD, rx, 462, width=342,
                                border=4, shadow=6)
    d.rectangle([hx, hy - 28, hx + 146, hy], fill=C["ink"], outline=C["paper"], width=2)
    d.text((hx + 73, hy - 14), "HUD SHOWCASE", font=f_display(15), fill=C["on_accent"], anchor="mm")

    d.rectangle([0, 676, W, 680], fill=C["ink"])
    d.text((40, 686), "MINECRAFT 26.3  /  LIQUIDBOUNCE 0.43  /  GPL-3.0", font=f_mono(15), fill=C["ink_soft"])
    rf = f_display(17)
    repo = "github.com/steamsmartmaster/SystemBounce"
    d.text((W - 40 - rf.getlength(repo), 684), repo, font=rf, fill=C["ink"])
    img.save(out, optimize=True)


def make_bilibili(out: Path):
    """Chinese cover, 1280x800 (dark base, paper header band)."""
    W, H = 1280, 800
    img = Image.new("RGB", (W, H), C["dark"])
    d = ImageDraw.Draw(img)
    dither(img, d, (0, 244, W, H), dark=True, step=4)

    # paper header band (menubar + racing stripes)
    d.rectangle([0, 0, W, 232], fill=C["paper"])
    d.rectangle([0, 232, W, 238], fill=C["accent"])
    d.rectangle([0, 238, W, 240], fill=C["ink"])
    x = 20
    for i, item in enumerate(("SystemBounce", "\u6587\u4ef6", "\u7f16\u8f91", "\u663e\u793a", "\u4e3b\u9898")):
        f = f_cjk(20) if i else f_display(22)
        d.text((x, 12), item, font=f, fill=C["ink"])
        x += int(d.textlength(item, font=f)) + 26
    tag = "SYSTEM 6  /  PAPER"
    lw = int(d.textlength(tag, font=f_mono(16))) + 26
    d.rectangle([W - lw - 26, 8, W - 26, 36], outline=C["ink"], width=2)
    d.text((W - 26 - lw / 2 + 13, 22), tag, font=f_mono(16), fill=C["ink"], anchor="mm")

    tw, end_y = draw_title(d, 32, 48, "SystemBounce", 100, shadow=8, max_width=760)
    rule(d, 32, tw, end_y + 8, accent=160)
    sy = end_y + 26
    d.rectangle([32, sy, 42, sy + 40], fill=C["accent"])
    d.text((58, sy - 9), "\u7cfb\u7edf 6 \u98ce\u683c LiquidBounce \u4e3b\u9898", font=f_cjk(32, bold=True), fill=C["ink"])
    pill = "\u590d\u53e4\u7eb8\u9762 \u00b7 \u58a8\u7ebf\u786c\u8fb9\u6846 \u00b7 \u4eae\u6697\u53cc\u4e3b\u9898"
    fp = f_cjk(17)
    pw = int(d.textlength(pill, font=fp)) + 26
    d.rectangle([W - pw - 26, 190, W - 26, 222], fill=C["ink"])
    d.text((W - 26 - pw / 2 + 13, 206), pill, font=fp, fill=C["on_accent"], anchor="mm")

    # --- right column: feature 03 + palette crop + the two big windows ----------
    rx = 560
    d.text((rx, 276), "03  \u7ec4\u4ef6\u914d\u8272\u8986\u76d6  /  \u4e3b\u9898\u5207\u6362\u540e\u4fdd\u7559", font=f_cjk(22, bold=True),
           fill=C["dark_ink"], anchor="ls")
    d.text((rx, 294), "\u5b9e\u9645\u4e3b\u9898\u8bbe\u7f6e\u8282\u9009  /  \u7ec4\u4ef6\u81ea\u5b9a\u4e49\u8272\u4f18\u5148",
           font=f_cjk(12), fill=C["dark_mid"], anchor="ls")
    paste_crop(img, d, SHOTS / "07-theme-light.png", CROP_PALETTE, rx, 306, width=400,
               border=4, shadow=6)
    dx2, dy2, dw2, dh2 = paste_crop(img, d, SHOTS / "08-theme-dark.png", (304, 56, 1222, 836), rx, 482, width=252,
                                    border=5, shadow=7, dark=True)
    d.rectangle([rx, dy2 - 34, rx + 190, dy2], fill=C["ink"], outline=C["paper"], width=2)
    d.text((rx + 95, dy2 - 17), "GRAPHITE / DARK", font=f_display(17), fill=C["on_accent"], anchor="mm")
    d.rectangle([rx + 190, dy2 - 34, rx + 262, dy2], fill=C["danger"], outline=C["paper"], width=2)
    d.text((rx + 226, dy2 - 17), "v1.0.0", font=f_display(15), fill=C["on_accent"], anchor="mm")
    lx2, ly2, lw2, lh2 = paste_crop(img, d, SHOTS / "07-theme-light.png", (304, 56, 1222, 836), rx + 286, 482, width=236,
                                    border=4, shadow=6)
    d.rectangle([lx2, ly2 - 34, lx2 + 148, ly2], fill=C["paper"], outline=C["ink"], width=2)
    d.text((lx2 + 74, ly2 - 17), "PAPER / LIGHT", font=f_display(15), fill=C["ink"], anchor="mm")
    ay = dy2 + 120
    d.line([(rx + 268, ay), (rx + 282, ay)], fill=C["dark_ink"], width=3)
    d.polygon([(rx + 284, ay), (rx + 275, ay - 6), (rx + 275, ay + 6)], fill=C["dark_ink"])

    # --- left column: 01 HUD showcase, 02 theme panel small windows --------------
    d.text((34, 276), "01  \u5b9e\u673a HUD  /  21 \u4e2a\u7ec4\u4ef6", font=f_cjk(22, bold=True),
           fill=C["dark_ink"], anchor="ls")
    d.text((34, 294), "ArrayList / TargetHud / ArmorItems / Minimap / Hotbar / Inventory",
           font=f_cjk(12), fill=C["dark_mid"], anchor="ls")
    hx, hy, hw, hh = paste_crop(img, d, SHOTS / "04-hud-dark.png", CROP_HUD, 34, 306, width=336,
                                border=4, shadow=6)

    d.text((34, 528), "02  \u4e3b\u9898\u8bbe\u7f6e\u9762\u677f  /  \u4eae / \u6697 / \u81ea\u52a8", font=f_cjk(22, bold=True),
           fill=C["dark_ink"], anchor="ls")
    d.text((34, 546), "\u80cc\u666f / \u8fb9\u6846 / \u5f3a\u8c03\u8272 / \u5b57\u53f7 0.85-1.15x / \u5706\u89d2 0-4px / \u900f\u660e\u5ea6",
           font=f_cjk(12), fill=C["dark_mid"], anchor="ls")
    paste_crop(img, d, SHOTS / "08-theme-dark.png", CROP_THEME, 34, 578, width=185,
               border=4, shadow=6, dark=True)
    paste_crop(img, d, SHOTS / "07-theme-light.png", CROP_THEME, 236, 578, width=185,
               border=4, shadow=6)
    d.text((34, 744), "GRAPHITE / DARK", font=f_display(14), fill=C["dark_mid"])
    d.text((236, 744), "PAPER / LIGHT", font=f_display(14), fill=C["dark_mid"])

    # caption under the right-hand captures
    d.text((rx + 2, 744), "REAL IN-GAME CAPTURES  /  PAPER & GRAPHITE", font=f_display(17), fill=C["dark_mid"])

    # footer bar
    d.rectangle([0, 772, W, 776], fill=C["dark_ink"])
    d.text((34, 778), "MINECRAFT 26.3  /  LIQUIDBOUNCE 0.43  /  GPL-3.0", font=f_mono(14), fill=C["dark_mid"])
    rf = f_display(16)
    repo = "github.com/steamsmartmaster/SystemBounce"
    d.text((W - 36 - rf.getlength(repo), 776), repo, font=rf, fill=C["dark_ink"])
    img.save(out, optimize=True)



def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--output-dir", default=str(SHOTS))
    args = ap.parse_args()
    out = Path(args.output_dir)
    out.mkdir(parents=True, exist_ok=True)

    make_youtube(out / "thumbnail-youtube-1280x720.png")
    make_bilibili(out / "thumbnail-bilibili-1280x800.png")
    make_wide(out / "thumbnail-wide-1280x720.png")
    for name in ("thumbnail-youtube-1280x720.png", "thumbnail-bilibili-1280x800.png", "thumbnail-wide-1280x720.png"):
        p = out / name
        print(f"{p.name}: {Image.open(p).size} {p.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
