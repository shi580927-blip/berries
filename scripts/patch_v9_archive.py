#!/usr/bin/env python3
"""Rebuild minimal V9.1 on the preserved, verified Yandex V9 SDK-purchases ZIP.
All original production file bytes except the three explicit patches remain exact.
"""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile
import argparse, json

ROOT = Path(__file__).resolve().parents[1]
BASE_SHA = '8ea9107f479b0ccd5995e0188104fa86fd53d367be7af856fcdaf00cf7bbc4b8'
PATHS = ('index.html', 'src/sdk/yandex.js', 'src/runtime_stable_v10.js')

def production_bytes(rel):
    p = ROOT / rel
    if not rel.endswith('.js'):
        return p.read_bytes()
    return p.read_text(encoding='utf-8').replace('Музыка: Kevin MacLeod (incompetech.com)', 'Музыка: Kevin MacLeod').replace('https://creativecommons.org/licenses/by/4.0/', 'Creative Commons Attribution 4.0 International').encode('utf-8')

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('base', type=Path)
p.add_argument('output', type=Path)
a=p.parse_args()
if a.output.exists(): raise SystemExit('Refusing to overwrite existing output')
assert sha256(a.base.read_bytes()).hexdigest()==BASE_SHA, 'Unexpected source archive; use the verified V9 SDK-purchase archive'
with ZipFile(a.base) as z, ZipFile(a.output,'x') as new:
    names=z.namelist()
    assert len(names)==len(set(names))==79 and z.testzip() is None
    assert all(x in names for x in PATHS)
    assert 'index.html' in names
    for entry in z.infolist():
        data=production_bytes(entry.filename) if entry.filename in PATHS else z.read(entry)
        new.writestr(entry,data)
with ZipFile(a.base) as z, ZipFile(a.output) as new:
    assert new.testzip() is None and z.namelist()==new.namelist()
    changed=[name for name in z.namelist() if z.read(name)!=new.read(name)]
    assert set(changed)==set(PATHS), changed
    assert len(new.infolist())==79
    assert all(not n.startswith('/') and '..' not in Path(n).parts for n in names)
    assert a.output.stat().st_size<20_000_000
    manifest={'base_sha256':BASE_SHA,'archive':a.output.name,'archive_sha256':sha256(a.output.read_bytes()).hexdigest(),'bytes':a.output.stat().st_size,'unpacked_bytes':sum(x.file_size for x in new.infolist()),'files':len(names),'changed_files':changed,'unchanged_files':len(names)-len(changed)}
    print(json.dumps(manifest,ensure_ascii=False,indent=2))
