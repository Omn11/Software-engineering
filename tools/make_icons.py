#!/usr/bin/env python3
"""Draws the app icon: a navy binder page with the four module tabs down
its edge, in the module colours. Run once; the PNGs are committed.

    python3 tools/make_icons.py
"""
import os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src", "icons")
NAVY = (24, 35, 61)
PAGE = (238, 241, 246)
TABS = [(45, 91, 227), (23, 133, 90), (214, 154, 18), (116, 72, 209)]


def draw(size):
    s = 1024
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, s, s], radius=230, fill=NAVY)
    # the page
    d.rounded_rectangle([200, 190, 720, 834], radius=60, fill=PAGE)
    # ruled lines on the page
    for i, y in enumerate((330, 430, 530, 630)):
        d.rounded_rectangle([280, y, 640 if i % 2 else 590, y + 34], radius=17, fill=(210, 216, 228))
    # tabs sticking out of the right edge
    top, h, gap = 230, 120, 30
    for i, c in enumerate(TABS):
        y = top + i * (h + gap)
        d.rounded_rectangle([660, y, 830, y + h], radius=34, fill=c)
    return im.resize((size, size), Image.LANCZOS)


os.makedirs(OUT, exist_ok=True)
for n in (180, 192, 512):
    draw(n).save(os.path.join(OUT, "icon-%d.png" % n))
draw(512).save(os.path.join(OUT, "icon-maskable-512.png"))
print("icons written to", OUT)
