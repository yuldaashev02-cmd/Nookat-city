"""Decode the four original v0.8 WebP textures from GitHub text assets."""
from pathlib import Path
import base64
for src in Path('dist/assets').glob('*-v08.webp.b64'):
    dst=src.with_suffix('')
    dst.write_bytes(base64.b64decode(src.read_text().strip(), validate=True))
    print(dst)
