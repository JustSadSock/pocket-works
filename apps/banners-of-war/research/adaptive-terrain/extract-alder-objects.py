#!/usr/bin/env python3
"""Extract the exact authored Alder visual layout, not collision assumptions.
SOURCE must contain the four archives restored according to APPROVED-ART.md.
Execute only the trusted source prefix before its rendering loop.
"""
from pathlib import Path
import argparse, hashlib, json, math
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('source',type=Path)
    ap.add_argument('out',type=Path)
    args=ap.parse_args()
    p=(args.source/'banners-approved-terrain-native/art.py').resolve()
    expected={'overview':'8d5f065634cfec005308597232131928d8f5750ddb808a467d704085dedd337e','village':'4f7da066d1a2027e78513fb96dcb9421da06c65cc18f507578ac86d17e518129','ford':'be86d15fe3ba7506386539db57a9c86a08b0ac14880b56af005a9656278ee06c','waterline':'e921d743b70455701580924347074201e21ef1388a3cf1a02ad9cd632c642d71'}
    refs=p.parent/'site/apps/banners-of-war/assets/alder-procedural'
    assert all(hashlib.sha256((refs/f'alder-balanced-{name}.webp').read_bytes()).hexdigest()==sha for name,sha in expected.items())
    text=p.read_text()
    assert text.count('files=[]')==1
    ns={'__file__':str(p)}
    exec(compile(text.split('files=[]')[0],str(p),'exec'),ns)
    rows=[]
    for group in ['woods','rural']:
        for i,(x,y,r,g,salt) in enumerate(ns[group]):
            rows.append({'id':f'alder:{group}:{i}','kind':'tree','x':float(x),'y':float(y),'components':{'visual':{'asset':'alder-authored-crown','radius':float(r),'grade':float(g),'salt':int(salt),'variant':str(ns['c'][(x,y)])},'provenance':{'source':group,'sourceIndex':i}}})
    for i,(x,y,l,w,a,col) in enumerate(ns['homes']):
        rows.append({'id':f'alder:house:{i}','kind':'house','x':float(x),'y':float(y),'components':{'visual':{'asset':'alder-authored-house','length':float(l),'width':float(w),'angle':float(a),'color':str(col)},'provenance':{'source':'homes','sourceIndex':i}}})
    assert [len(ns[k]) for k in ['woods','rural','homes']]==[5221,19,14]
    assert len(rows)==5254 and len({o['id'] for o in rows})==len(rows)
    assert all(math.isfinite(o['x']) and math.isfinite(o['y']) and -5<=o['x']<=1205 and -5<=o['y']<=905 for o in rows)
    edge=[o['id'] for o in rows if not (0<=o['x']<=1200 and 0<=o['y']<=900)]
    assert len(edge)==16
    report={'schema':1,'seed':'alder-season-15','bounds':{'width':1200,'height':900},'status':'original visual geometry; physical contours not qualified; source reference hashes verified, no render replay yet','referenceHashes':expected,'counts':{'woods':5221,'rural':19,'houses':14,'edgeCenters':len(edge)},'objects':rows}
    assert not args.out.exists(), 'Refuse overwrite'
    args.out.write_text(json.dumps(report,ensure_ascii=False,separators=(',',':'))+'\n')
    print(json.dumps({'objects':len(rows),'edgeCenters':len(edge),'sha256':hashlib.sha256(args.out.read_bytes()).hexdigest()}))
if __name__=='__main__':main()
