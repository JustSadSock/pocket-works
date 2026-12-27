"""Research-only staging with existing Art Forge v2 raster adapter and GLB metrics.
No production output and no new Art Forge adapter; native GLB retained in quarantine.
"""
import sys,json,hashlib,shutil,tempfile,time
from pathlib import Path
import numpy as np
from PIL import Image
here=Path(__file__).resolve();sys.path.insert(0,str(here.parent.parent/'native-hybrid-study'));sys.path.insert(0,str(here.parents[2]/'art-forge'))
from audit import glb_data,render
from forge import build,check,capabilities,validate_output
root=Path(sys.argv[1]).resolve();a=json.loads((root/'audit.json').read_text());e=json.loads((root/'extended-audit.json').read_text());b=json.loads((root/'browser-runtime.json').read_text());s=json.loads((root/'studio-receipt.json').read_text());assert e['gate'] and a['contact']['gate'] and all(b[k]['gate'] and s[k]['gate'] for k in ['chromium','webkit'])
start=time.perf_counter();data=glb_data(root/'character.glb');atlas=Image.new('RGBA',(640,320))
for j,d in enumerate([0,np.pi/2,np.pi,3*np.pi/2]):
 for i in range(8):
  img=np.asarray(render(data,'walk',i/8,d,N=80,pitch=.35));alpha=np.where(np.any(img!=238,axis=2),255,0).astype(np.uint8);rgba=np.dstack([img,alpha]);rgba[alpha==0,:3]=0;atlas.paste(Image.fromarray(rgba),(i*80,j*80))
atlas.save(root/'walk-atlas.png')
# Real transactional Art Forge build/check in isolated temporary owner, not a game.
with tempfile.TemporaryDirectory(prefix='dressed-research-') as temp:
 app=Path(temp);src=app/'asset-forge';src.mkdir();shutil.copyfile(root/'walk-atlas.png',src/'atlas.png');(src/'atlas.json').write_text(json.dumps({'size':[640,320],'layers':[{'input':'asset-forge/atlas.png'}]}))
 manifest={'version':2,'runtimeRoot':'public','index':'public/forge-index.json','jobs':[{'id':'dressed-research-atlas','adapter':'raster','source':'asset-forge/atlas.json','inputs':['asset-forge/atlas.png'],'seed':17,'parameters':{},'outputs':{'image':'public/atlas.png'},'budget':{'maxWidth':640,'maxHeight':320,'maxBytes':1000000},'provenance':{'author':'Pocket Works','license':'original; CC0 MakeHuman source head/hands','origin':'Dressed research only'}}]}
 (src/'manifest.json').write_text(json.dumps(manifest));build(app,manifest,capabilities());index=check(app,manifest);shutil.copyfile(app/'public/atlas.png',root/'staged-atlas.png');(root/'art-forge-index.json').write_text(json.dumps(index,indent=2))
 original=(app/'public/atlas.png').read_bytes();assert np.array_equal(np.asarray(Image.open(app/'public/atlas.png').convert('RGBA')),np.asarray(atlas));assert index['assets'][0]['provenance']==manifest['jobs'][0]['provenance'];(app/'public/atlas.png').write_bytes(original+b'changed');rejected=False
 try:check(app,manifest)
 except Exception:rejected=True
 assert rejected
 (root/'stage-manifest.json').write_text(json.dumps(manifest,indent=2))
# Native resource is validated by existing Art Forge metrics, not run through Blender or a new adapter.
metrics=validate_output(root/'character.glb',{'maxBytes':16000000,'maxTriangles':35000,'maxTextureSize':4096})
def require_release(approval):
 if approval.get('productionAccepted') is not True or approval.get('profileAuthorized') is not True:raise ValueError('Research resource cannot be published')
 raise ValueError('Production publishing not implemented by research staging')
try:require_release({'productionAccepted':False,'profileAuthorized':False})
except ValueError as error:releaseRefusal=str(error)
else:raise AssertionError('Unauthorized publication')
receipt={'releaseRefusal':releaseRefusal,'actualAtlasPixelsIdentical':True,'transparentRGB':'canonical zero before raster composition','artifactSha256':hashlib.sha256((root/'character.glb').read_bytes()).hexdigest(),'glbMetrics':metrics,'atlasBuildCheck':True,'tamperedAtlasRejected':rejected,'productionAccepted':False,'productionActivation':False,'scope':'actual temporary Art Forge raster staging; GLB validated and retained research-only, not native GLB adapter or production publication','seconds':time.perf_counter()-start}
(root/'staging-receipt.json').write_text(json.dumps(receipt,indent=2));print(receipt)
