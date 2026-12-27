import pathlib,sys,math,json
from copy import deepcopy
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'sound-forge-transfer'))
import transfer
from language import meter_warp,compile_language
from global_author import load
def close(a,b):assert abs(a-b)<1e-12,(a,b)
w=meter_warp(dict(subdivision=2,swing=.56));close(w(.5),.56);close(w(.25),.28);close(w(1.25),1.28)
w=meter_warp(dict(subdivision=3,weights=[2,1,1]));close(w(1/3),.5);close(w(2/3),.75);close(w(.5),.625);close(w(2),2)
w=meter_warp(dict(subdivision=4,weights=[3,2,3,2]));close(w(.25),.3);close(w(.5),.5);close(w(.75),.8);close(w(.125),.15)
for sub in [1,2,3,4,5,6,8,16]:
    w=meter_warp(dict(subdivision=sub,swing=.5));close(w(.123),.123);close(w(2.91),2.91)
score=load(HERE/'score.json');model=load(HERE/'language.json');old=compile_language(score,model)
assert len(old)==148
alt=deepcopy(model);alt['phrases'][0]['roles']={'lead':{'gain':[.5,1.5],'dynamic':[1.1,1.1]}}
new=compile_language(score,alt);a={n['id']:n for n in old};b={n['id']:n for n in new}
assert a['n1']['gain']*.5==b['n1']['gain'] and b['n1']['velocity']>a['n1']['velocity']
assert a['n6']==b['n6'] and all(a[k]['targetFrame']==b[k]['targetFrame'] for k in a)
# Off-grid musical beats are continuous, not snapped.
s=deepcopy(score);s['notes']=[dict(id='a',part='piano',role='bass',midi=48,beat=.123,duration=.3)]
m=deepcopy(model);m['jointAttacks']=[];m['meter'].update(subdivision=3,weights=[2,1,1],subdivisionAccents=[1,.9,.8])
r=compile_language(s,m)[0];assert r['grooveFrame']!=r['gridFrame'] and r['beat']==.123
print('Shared language unit tests: binary/ternary/fourfold and arbitrary subdivisions, continuous warp, optional role phrase envelopes and intentional off-grid notes passed')
