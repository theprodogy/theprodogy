"""Converts rendered PNG tiles to WebP (alpha kept for the rounded corners).

Usage: python tools/to_webp.py <png folder> <out folder>
"""
import os
import sys
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
total = 0
for f in sorted(os.listdir(src)):
    if not f.endswith('.png'):
        continue
    im = Image.open(os.path.join(src, f)).convert('RGBA')
    dst = os.path.join(out, f[:-4] + '.webp')
    im.save(dst, 'WEBP', quality=86, method=6)
    total += os.path.getsize(dst)
print(f'webp: {total // 1024} KB total')
