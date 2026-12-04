"""Erzeugt die PNG-App-Icons (Platzhalter: türkise Linie auf Schwarz)."""
import sys
from PIL import Image, ImageDraw

def icon(size, maskable=False, path=""):
    s = size / 512
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0 if not maskable else 255))
    d = ImageDraw.Draw(img)
    if maskable:
        d.rectangle([0, 0, size, size], fill=(0, 0, 0, 255))
        k, off = 0.72, size * 0.14   # Inhalt in sicherer Zone verkleinern
    else:
        d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(112 * s), fill=(0, 0, 0, 255))
        k, off = 1.0, 0
    pts = [(112, 340), (204, 248), (268, 300), (400, 168)]
    pts = [(off + x * s * k, off + y * s * k) for x, y in pts]
    w = int(36 * s * k)
    d.line(pts, fill=(45, 212, 191, 255), width=w, joint="curve")
    for x, y in pts[:-1]:
        r = w / 2; d.ellipse([x - r, y - r, x + r, y + r], fill=(45, 212, 191, 255))
    x, y = pts[-1]; r = 26 * s * k
    d.ellipse([x - r, y - r, x + r, y + r], fill=(45, 212, 191, 255))
    img.save(path)

root = sys.argv[1]
icon(192, path=f"{root}/icons/icon-192.png")
icon(512, path=f"{root}/icons/icon-512.png")
icon(512, maskable=True, path=f"{root}/icons/icon-maskable-512.png")
