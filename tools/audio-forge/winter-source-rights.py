"""Verify archived VSCO object bytes against the upstream Git tree, not merely an index label.
No chain-of-title or production approval inferred."""
import hashlib,json,os,pathlib,sys,time,urllib.request,urllib.parse
base,out=map(pathlib.Path,sys.argv[1:]);t=time.perf_counter()
rev='28092772094b2d9f1148d84cea97f4545b8c687d'
repo='https://github.com/sgossner/VSCO-2-CE/blob/'+rev+'/'
def get(url):
    headers={'User-Agent':'PocketWorksSoundForge/0.1','Accept':'application/vnd.github+json'}
    token=os.environ.get('GH_TOKEN')
    if token:headers['Authorization']='Bearer '+token
    with urllib.request.urlopen(urllib.request.Request(url,headers=headers),timeout=45) as r:
        return json.load(r)
tree=get('https://api.github.com/repos/sgossner/VSCO-2-CE/git/trees/'+rev+'?recursive=1')
assert tree['truncated'] is False
objects={x['path']:x['sha'] for x in tree['tree'] if x['type']=='blob'}
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
license=pathlib.Path('docs/sound-forge/VSCO-CC0-2809277.txt').read_bytes()
# Compare exact bytes if possible; some connector text views normalize final newline.
upstream=objects['LICENSE']
if blob(license)!=upstream:
    with urllib.request.urlopen('https://raw.githubusercontent.com/sgossner/VSCO-2-CE/'+rev+'/LICENSE',timeout=45) as r:license=r.read()
assert blob(license)==upstream and b'CC0 1.0 Universal' in license
(out/'VSCO-LICENSE.txt').write_bytes(license)
index=json.loads((base/'dependencies/library/index.json').read_text())
receipts=[]
for e in index['entries']:
    assert e['license']=='CC0-1.0' and e['redistribution'] is True and e['sourceUrl'].startswith(repo),e['id']
    name=urllib.parse.unquote(e['sourceUrl'][len(repo):])
    b=(base/'dependencies/library/objects'/(e['sha256']+'.wav')).read_bytes()
    assert hashlib.sha256(b).hexdigest()==e['sha256']
    assert blob(b)==objects[name],name
    receipts.append(dict(id=e['id'],path=name,gitBlob=objects[name],sha256=e['sha256'],creator=e['creator'],license=e['license']))
assert len(receipts)==39
(out/'upstream-rights-receipt.json').write_text(json.dumps(dict(revision=rev,licenseBlob=upstream,licenseSha256=hashlib.sha256(license).hexdigest(),sources=receipts,wallSeconds=time.perf_counter()-t,scope='Exact upstream Git blob and CC0 repository declaration; contributor chain of title not independently established. Research only.'),indent=2)+'\n')
print('Verified',len(receipts),'VSCO source Git blobs and license',flush=True)
