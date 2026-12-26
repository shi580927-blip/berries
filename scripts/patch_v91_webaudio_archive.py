#!/usr/bin/env python3
"""Preserve the audited V9.1 archive exactly except Web Audio guard and cache revision."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile
import argparse,json
ROOT=Path(__file__).resolve().parents[1]
BASE='54b3b10c7e5ecbca5d4242fb40db5609811d5815a57df398dbef9a5241e494e7'
CHANGED={'index.html','src/vertical_slice.js'}
p=argparse.ArgumentParser(description=__doc__);p.add_argument('base',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
if a.output.exists(): raise SystemExit('Refusing to overwrite previous version')
assert sha256(a.base.read_bytes()).hexdigest()==BASE
with ZipFile(a.base) as z, ZipFile(a.output,'x') as out:
 assert z.testzip() is None and len(z.namelist())==79 and len(set(z.namelist()))==79
 for entry in z.infolist():
  out.writestr(entry,(ROOT/entry.filename).read_bytes() if entry.filename in CHANGED else z.read(entry))
with ZipFile(a.base) as z, ZipFile(a.output) as out:
 assert out.testzip() is None and z.namelist()==out.namelist()
 assert {n for n in z.namelist() if z.read(n)!=out.read(n)}==CHANGED
 print(json.dumps({'archive':a.output.name,'sha256':sha256(a.output.read_bytes()).hexdigest(),'bytes':a.output.stat().st_size,'unpacked':sum(x.file_size for x in out.infolist()),'files':79,'changed':sorted(CHANGED),'identical':77},indent=2))
