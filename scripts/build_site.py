"""Build the approved single-file site from versioned development modules."""
import argparse
import base64
from pathlib import Path
import re

ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'site-src'
ASSETS=('hero','chicken','beef','pork','gym','friends','family','craft')
FILES={
    'MAIN':SRC/'partials/main.html',
    'DIALOG':SRC/'partials/dialog.html',
    'CSS':SRC/'site.css',
    'INTERACTIONS':SRC/'interactions.js',
    'BANNER':SRC/'banner.js',
}
PLACEHOLDER=re.compile(rb'@@V19_([A-Z_]+)@@')
def build():
    replacements={key:path.read_bytes() for key,path in FILES.items()}
    for name in ASSETS:
        raw=(SRC/'assets'/f'{name}.webp').read_bytes()
        if len(raw)<16 or raw[:4]!=b'RIFF' or raw[8:12]!=b'WEBP':
            raise ValueError(f'{name}: not a WebP container')
        replacements['IMG_'+name.upper()]=b'data:image/webp;base64,'+base64.b64encode(raw)
    def render(doc,depth):
        if depth>4:
            raise ValueError('recursive site template')
        def sub(m):
            key=m[1].decode('ascii')
            if key not in replacements:
                raise ValueError(f'unknown site placeholder: {key}')
            value=replacements[key]
            return render(value,depth+1) if key in ('MAIN','DIALOG') else value
        return PLACEHOLDER.sub(sub,doc)
    body=render((SRC/'index.template.html').read_bytes(),0)
    if PLACEHOLDER.search(body):
        raise ValueError('unexpanded site placeholder')
    return body

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--write',action='store_true',help='explicitly regenerate index.html; otherwise only compare')
    a=p.parse_args()
    expected=build()
    output=ROOT/'index.html'
    if a.write:
        output.write_bytes(expected)
        print(f'Rebuilt index.html ({len(expected):,} bytes)')
    elif not output.exists() or output.read_bytes()!=expected:
        p.exit(1,'Generated index.html differs; run python3 scripts/build_site.py --write and review the diff.\n')
    else:
        print(f'Generated index.html is byte-identical ({len(expected):,} bytes)')
if __name__=='__main__':
    main()

