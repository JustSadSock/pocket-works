"""Measure actual sole support vertices against declared authored contact phases."""
import numpy as np

def rocker_contact(data,posed,schedule):
 v0=data[0][0][1];ground=schedule['groundY'];stride=schedule['strideM'];duty=schedule['duty'];heelEnd=schedule['heelEnd'];toeStart=schedule['toeStart'];assert schedule['type']=='heel-flat-toe-v1' and 0<heelEnd<toeStart<duty<1
 samples=[posed(data,'walk',p/384)[0][0] for p in range(385)];pen=vert=drift=0.;anchors={};rows=[];allids=[]
 for side,s in schedule['phases'].items():
  ids=np.array(s['soleVertices']);heel=s['heelVertex'];toe=s['toeVertex'];assert heel in ids and toe in ids and abs(v0[heel,1]-ground)<1e-6 and abs(v0[toe,1]-ground)<1e-6 and v0[heel,2]<v0[toe,2];allids.extend(ids)
 for cyc in range(3):
  for k in range(385 if cyc==2 else 384):
   phase=k/384;d=samples[k]+[0,0,cyc*stride];pen=max(pen,max(0.,float(ground-d[allids,1].min()))*1000)
   for side,s in schedule['phases'].items():
    u=(phase+s['offset'])%1;active={'heel':u<=toeStart,'toe':heelEnd<=u<duty};ids=np.array(s['soleVertices']);
    for kind,on in active.items():
     key=(side,kind)
     if not on:anchors.pop(key,None);continue
     v=d[s[kind+'Vertex']];anchors.setdefault(key,v.copy());h=float((v[1]-ground)*1000);sl=float(np.linalg.norm((v-anchors[key])[[0,2]])*1000);vert=max(vert,abs(h));drift=max(drift,sl);rows.append({'cycle':cyc,'phase':phase,'side':side,'support':kind,'verticalMm':h,'slideMm':sl,'soleMinMm':float((d[ids,1].min()-ground)*1000)})
 return {'penetrationMm':pen,'verticalMm':vert,'slideMm':drift,'samples':len(rows),'gate':pen<=3 and vert<=10 and drift<=10,'schedule':'authored heel/flat/toe support vertex IDs, actual pose; no game root-motion claim','rows':rows}
