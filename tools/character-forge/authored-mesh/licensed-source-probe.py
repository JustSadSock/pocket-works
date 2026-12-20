"""Read-only provenance and geometry inventory for official CC0 MakeHuman source pack.
No garment import or adoption. Copy only selected files; no third physical trial.
"""
import json,sys,hashlib,zipfile,pathlib
src=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);url=sys.argv[3];out.mkdir(parents=True,exist_ok=True);names=['rehmanpolanski_viking_tunic','rehmanpolanski_viking_pants','rehmanpolanski_viking_boots'];rows={};digest=hashlib.sha256(src.read_bytes()).hexdigest()
with zipfile.ZipFile(src) as z:
 for info in z.infolist():
  p=pathlib.PurePosixPath(info.filename)
  if p.is_absolute() or '..' in p.parts or '\\' in info.filename:raise RuntimeError('Unsafe archive path')
  if info.is_dir():continue
  path=info.filename.lower();match=next((n for n in names if n in path),None)
  if match is None:continue
  if info.file_size>50_000_000:raise RuntimeError('Unexpected asset size')
  b=z.read(info);rel=pathlib.Path('selected')/p;dest=out/rel;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(b);row={'path':str(rel),'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
  if p.suffix.lower()=='.obj':
   text=b.decode('utf-8',errors='strict').splitlines();row['vertices']=sum(x.startswith('v ') for x in text);faces=[x.split()[1:] for x in text if x.startswith('f ')];row['faces']=len(faces);row['triangulatedFaces']=sum(len(f)-2 for f in faces);assert row['vertices']>0 and row['faces']>0
  elif p.suffix.lower() in ['.mhclo','.mhmat']:
   text=b.decode('utf-8',errors='replace');row['metadata']=[x for x in text.splitlines() if x.lstrip().startswith(('#','name ','obj_file ','license ','author ','tag ','uuid ','z_depth ','basemesh '))][:60]
  rows.setdefault(match,[]).append(row)
report={'sourceUrl':url,'archiveSha256':digest,'officialLicenseManifest':'https://static.makehumancommunity.org/assets/assetpacks/suits02.html','declaredLicense':'CC0 for listed three assets','assets':rows,'qualified':False,'scope':'actual source access and raw inventory only, not visual quality, historical fidelity, garment fit, skinning or license terms beyond official manifest'}
(out/'licensed-source-receipt.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
for name in names:
 q=rows.get(name,[]);assert any(x['path'].lower().endswith('.obj') for x in q) and any(x['path'].lower().endswith('.mhclo') for x in q),f'Missing editable geometry/binding: {name}'
