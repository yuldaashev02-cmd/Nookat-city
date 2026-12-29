"""Decode v0.8 and v0.9 web asset transport files into ordinary WebP files."""
from pathlib import Path
import base64
for path in Path('dist/assets').glob('*-v0[89].webp.b64'):
    target = path.with_suffix('')
    data = base64.b64decode(path.read_text().strip(), validate=True)
    if not data.startswith(b'RIFF') or data[8:12] != b'WEBP':
        raise ValueError(f'Not a WebP file: {path}')
    target.write_bytes(data)
    print(target)
