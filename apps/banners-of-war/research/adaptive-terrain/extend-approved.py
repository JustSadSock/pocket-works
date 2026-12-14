#!/usr/bin/env python3
"""Resume approved-art baking in bounded jobs; existing tile bytes are immutable."""
import argparse, concurrent.futures, hashlib, json, os, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image

KEYS=('version','seed','signature','width','height','core','gutter','codec','quality','microStyle','referenceHashes')
def sha(data): return hashlib.sha256(data).hexdigest()
def verify(root,m):
    if (m['version'],m['seed'],m['signature'],m['width'],m['height'],m['core'],m['gutter'],m['codec'])!=(1,'alder-season-15','dab1f9e22e75aedd390b1e7d3f8abca6b7160defe32b5e92bb1ddcb777edb13b',1200,900,512,4,'webp'): raise ValueError('unsupported manifest')
    for key,t in m['tiles'].items():
        l,i,j=map(int,key.split('/'))
        if l not in (2,4,8,16,32) or i<0 or j<0 or key!=f'{l}/{i}/{j}' or t['file']!=f'{l}-{i}-{j}.webp': raise ValueError(key)
        span=512//l
        x,y=i*span,j*span; w,h=min(span,1200-x),min(span,900-y)
        if w<=0 or h<=0 or (x,y,w,h)!=(t['x'],t['y'],t['w'],t['h']): raise ValueError(key)
        p=root/t['file']; data=p.read_bytes()
        if len(data)!=t['bytes'] or sha(data)!=t['sha256']: raise ValueError('asset digest '+key)
        with Image.open(p) as im:
            im.load()
            if im.size!=(w*l+8,h*l+8) or im.format!='WEBP': raise ValueError('image '+key)

def plan(m,level,region=None):
    span=512//level; nx=(1200+span-1)//span; ny=(900+span-1)//span
    x,y,w,h=region or [0,0,1200,900]
    if not (0<=x<x+w<=1200 and 0<=y<y+h<=900): raise ValueError('region')
    jobs=[]; meta=2 if level<=8 else 1
    for j in range(0,ny,meta):
        for i in range(0,nx,meta):
            wanted=[f'{level}/{a}/{b}' for b in range(j,min(j+meta,ny)) for a in range(i,min(i+meta,nx)) if a*span<x+w and (a+1)*span>x and b*span<y+h and (b+1)*span>y and f'{level}/{a}/{b}' not in m['tiles']]
            if wanted: jobs.append(([i*span,j*span,min(1200-i*span,span*meta),min(900-j*span,span*meta)],wanted))
    return jobs

def merge(root,m,part,wanted):
    new=json.loads((part/'manifest.json').read_text()); verify(part,new)
    if any(m[k]!=new[k] for k in KEYS): raise ValueError('manifest provenance mismatch')
    if not new.get('fastNoise') or new.get('microStyle')!='coverage': raise ValueError('bake profile mismatch')
    added=[]
    for key in wanted:
        if key in m['tiles']: continue
        t=new['tiles'][key]; path=root/t['file']; data=(part/t['file']).read_bytes()
        # Immutable filename; a previous interrupted run may leave identical bytes.
        if path.exists() and path.read_bytes()!=data: raise ValueError('existing unregistered asset '+key)
        if not path.exists():
            tmp=path.with_suffix('.tmp'); tmp.write_bytes(data); os.replace(tmp,path)
        m['tiles'][key]=t; added.append(key)
    m['levels']=sorted({int(k.split('/')[0]) for k in m['tiles']})
    # Old region hints are not authoritative after incremental extension.
    for k in ('coverage','coverage8Regions','region'): m.pop(k,None)
    m['coverageByLevel']={str(l):{'tiles':sum(k.startswith(f'{l}/') for k in m['tiles']),'total':((1200+512//l-1)//(512//l))*((900+512//l-1)//(512//l)),'worldArea':sum(t['w']*t['h'] for k,t in m['tiles'].items() if k.startswith(f'{l}/'))} for l in m['levels']}
    tmp=root/'manifest.json.tmp'; tmp.write_text(json.dumps(m,separators=(',',':'))); os.replace(tmp,root/'manifest.json')
    return added

def main():
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('out',type=Path);p.add_argument('--level',type=int,choices=[2,4,8,16,32],default=8);p.add_argument('--region',type=int,nargs=4);p.add_argument('--jobs',type=int);p.add_argument('--max-jobs',type=int,default=0);p.add_argument('--plan-only',action='store_true');a=p.parse_args()
    if a.jobs is None: a.jobs=2 if a.level<=8 else 1
    if not 1<=a.jobs<=(2 if a.level<=8 else 1) or a.max_jobs<0: p.error('jobs: 1..2 at <=8x, 1 at >=16x; max-jobs nonnegative')
    a.out=a.out.resolve();a.source=a.source.resolve();m=json.loads((a.out/'manifest.json').read_text());verify(a.out,m)
    if m['microStyle']!='coverage' or m['quality']!=94: raise ValueError('existing bake profile')
    jobs=plan(m,a.level,a.region); jobs=jobs[:a.max_jobs] if a.max_jobs else jobs
    print(json.dumps({'metatiles':len(jobs),'missingTiles':sum(len(w) for _,w in jobs)}),flush=True)
    if a.plan_only:return
    # Single coordinator owns the manifest. No other writer may share out.
    lock=a.out/'.extend.lock'
    fd=os.open(lock,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600);os.close(fd)
    try:
        m=json.loads((a.out/'manifest.json').read_text());verify(a.out,m)
        jobs=plan(m,a.level,a.region);jobs=jobs[:a.max_jobs] if a.max_jobs else jobs
        with tempfile.TemporaryDirectory(prefix='alder-bake-') as tmp:
            def bake(job):
                region,wanted=job; folder=Path(tmp)/('-'.join(map(str,region)))
                args=[sys.executable,str(Path(__file__).with_name('bake-approved.py')),str(a.source),str(folder),'--levels',str(a.level),'--region',*map(str,region),'--micro-style','coverage','--fast-noise','--meta',str(2 if a.level<=8 else 1)]
                result=subprocess.run(args,env={**os.environ,'OPENBLAS_NUM_THREADS':'1','OMP_NUM_THREADS':'1'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
                if result.returncode: raise RuntimeError(f'bake failed {region}: {result.returncode}\n{result.stdout[-4000:]}')
                return folder,wanted
            with concurrent.futures.ThreadPoolExecutor(max_workers=a.jobs) as pool:
                for future in concurrent.futures.as_completed([pool.submit(bake,j) for j in jobs]):
                    folder,wanted=future.result(); print('Added',merge(a.out,m,folder,wanted),flush=True)
        verify(a.out,m)
    finally: lock.unlink()
if __name__=='__main__':main()
