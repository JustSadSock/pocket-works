#!/usr/bin/env python3
"""Verify baked Alder assets, completeness, old tile immutability and overlap deltas."""
import argparse, json, hashlib, math
from pathlib import Path
import numpy as np
from PIL import Image
import importlib.util
spec=importlib.util.spec_from_file_location("extend_approved",Path(__file__).with_name("extend-approved.py"))
ext=importlib.util.module_from_spec(spec);spec.loader.exec_module(ext)
verify=ext.verify

def audit(root,previous=None,require=(2,4,8)):
    m=json.loads((root/'manifest.json').read_text()); verify(root,m)
    tiles=m['tiles']; level_info={}; seams={}; total=0
    for l in (2,4,8,16,32):
        span=512//l; keys={f'{l}/{i}/{j}' for j in range(math.ceil(900/span)) for i in range(math.ceil(1200/span))}
        actual={k for k in tiles if k.startswith(f'{l}/')}; missing=keys-actual
        if not actual<=keys: raise ValueError(f'outside grid at {l}x')
        if l in require and missing: raise ValueError(f'{l}x missing {len(missing)} tiles')
        area=sum(tiles[k]['w']*tiles[k]['h'] for k in actual)
        level_info[str(l)]={'tiles':len(actual),'total':len(keys),'worldArea':area,'complete':not missing,'bytes':sum(tiles[k]['bytes'] for k in actual)}
        if not missing and area!=1080000: raise ValueError(f'area at {l}x')
        pairs=[]; counts=0; errors=0; maximum=0; worst=None; over3=over10=0; max_mean=0
        for key in sorted(actual):
            _,i,j=map(int,key.split('/')); a=tiles[key]
            for axis,nextkey in [('x',f'{l}/{i+1}/{j}'),('y',f'{l}/{i}/{j+1}')]:
                if nextkey not in actual: continue
                b=tiles[nextkey]
                with Image.open(root/a['file']) as im: A=np.asarray(im.convert('RGB'),dtype=np.int16)
                with Image.open(root/b['file']) as im: B=np.asarray(im.convert('RGB'),dtype=np.int16)
                # Both images include 4px of real art across their common edge.
                # Exclude the orthogonal gutters at the map boundary.
                if axis=='x': u,v=A[4:-4,-8:],B[4:-4,:8]
                else: u,v=A[-8:,4:-4],B[:8,4:-4]
                if u.shape!=v.shape: raise ValueError('overlap shape '+key)
                d=np.abs(u-v); mean=float(d.mean()); mx=int(d.max()); n=d.size
                if mean>max_mean: max_mean=mean; worst=[key,nextkey]
                counts+=n;errors+=int(d.sum());maximum=max(maximum,mx);over3+=int((d>3).sum());over10+=int((d>10).sum())
                pairs.append({'a':key,'b':nextkey,'axis':axis,'channels':n,'mean':mean,'max':mx})
        seams[str(l)]={'pairs':len(pairs),'channels':counts,'mae':errors/counts if counts else None,'max':maximum,'fractionAbove3':over3/counts if counts else None,'fractionAbove10':over10/counts if counts else None,'worstMean':max_mean,'worstPair':worst}
        total+=len(actual)
    old_count=0
    if previous:
        old=json.loads((previous/'manifest.json').read_text());verify(previous,old)
        for key,t in old['tiles'].items():
            if tiles.get(key)!=t or (previous/t['file']).read_bytes()!=(root/t['file']).read_bytes(): raise ValueError('existing tile changed '+key)
        old_count=len(old['tiles'])
    actual_files={p.name for p in root.glob('*.webp')};expected_files={t['file'] for t in tiles.values()}
    if actual_files!=expected_files: raise ValueError('unexpected/missing webp file')
    return {'manifestSHA256':hashlib.sha256((root/'manifest.json').read_bytes()).hexdigest(),'tiles':total,'bytes':sum(t['bytes'] for t in tiles.values()),'oldTilesUnchanged':old_count,'coverage':level_info,'seams':seams}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('--previous',type=Path);p.add_argument('--require',type=int,nargs='*',default=[2,4,8]);p.add_argument('--output',type=Path);a=p.parse_args()
    receipt=audit(a.root,a.previous,a.require);result=json.dumps(receipt,indent=2)+'\n'
    if a.output:a.output.write_text(result)
    print(result)
