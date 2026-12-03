import json,os
from pathlib import Path
root=Path(os.environ['CHARACTER_EVIDENCE']);base=Path(os.environ['BASELINE_EVIDENCE'])
load=lambda p:json.loads(p.read_text())
old=load(base/'p0-surface-qa.json');archived=load(base/'p0-surface-qa-archived.json');new=load(root/'p0-surface-qa.json');weights=load(root/'weight-preservation-report.json')
local={'tunic','waist belt','pouch belt loop','belt pouch'};host_faces=set(weights['binding']['protectedFaces'])
def state_key(r):return (r['action'],round(float(r['phase']),9))
def local_pairs(audit):
 body=set();selfp=set();layers=set()
 for r in audit['rows']:
  st=state_key(r)
  for p in r['parts']:
   name=p['name']
   if name not in local:continue
   for a,b in p.get('bodyTrianglePairs',[]):
    if name!='tunic' or a in host_faces:body.add((st,name,int(a),int(b)))
   for a,b in p.get('selfTrianglePairs',[]):
    if name!='tunic' or a in host_faces or b in host_faces:selfp.add((st,name,int(a),int(b)))
  for x in r.get('layerCrossings',[]):
   if x['a'] not in local and x['b'] not in local:continue
   for a,b in x['trianglePairs']:
    if x['a']=='tunic' and a not in host_faces:continue
    if x['b']=='tunic' and b not in host_faces:continue
    layers.add((st,x['a'],x['b'],int(a),int(b)))
 return {'body':body,'self':selfp,'layers':layers}
o=local_pairs(old);a0=local_pairs(archived);n=local_pairs(new)
intersection={k:{'baseline':len(o[k]),'candidate':len(n[k]),'new':len(n[k]-o[k]),'removed':len(o[k]-n[k]),'newExamples':[list(x) for x in sorted(n[k]-o[k],key=str)[:20]]} for k in o}
replay_vs_archive={k:{'archived':len(a0[k]),'sameVersionReplay':len(o[k]),'newInReplay':len(o[k]-a0[k]),'removedInReplay':len(a0[k]-o[k])} for k in o}
old_attach={x['part']:x for x in old['attachments']};archived_attach={x['part']:x for x in archived['attachments']};new_attach={x['part']:x for x in new['attachments']}
target=['waist belt','pouch belt loop','belt pouch'];attachments=[]
for name in target:
 a=old_attach.get(name);b=new_attach.get(name)
 if not b:raise SystemExit('Missing candidate attachment check '+name)
 gap=b.get('maxGapMetres',float('inf'))*1000;delta=b.get('maxGapChangeMetres',float('inf'))*1000
 attachments.append({'part':name,'host':b.get('host'),'baselineGapMm':a.get('maxGapMetres',float('inf'))*1000 if a else None,'baselineDeltaMm':a.get('maxGapChangeMetres',float('inf'))*1000 if a else None,'archivedGapMm':archived_attach.get(name,{}).get('maxGapMetres',float('inf'))*1000 if archived_attach.get(name) else None,'archivedDeltaMm':archived_attach.get(name,{}).get('maxGapChangeMetres',float('inf'))*1000 if archived_attach.get(name) else None,'candidateGapMm':gap,'candidateDeltaMm':delta,'passed':gap<=18 and delta<=6,'method':b.get('method'),'bindingCount':b.get('bindingCount')})
stretch=weights['localStretch'];stretch_rows=[]
for name,x in stretch.items():
 no_new_collapse=len(x['newCollapsedEdges'])==0
 no_worse=float(x['maxIncrease'])<=1e-6 and float(x['p95Increase'])<=1e-6
 stretch_rows.append({'part':name,**x,'noNewCollapse':no_new_collapse,'noWorsening':no_worse})
no_new_intersections=all(x['new']==0 for x in intersection.values())
no_new_collapses=all(x['noNewCollapse'] for x in stretch_rows)
no_stretch_worsening=all(x['noWorsening'] for x in stretch_rows)
target_attachments_pass=all(x['passed'] for x in attachments)
summary={
 'role':weights['role'],'scope':'Base only; 67-state native surface audit; no full clothing qualification',
 'baseline':{'clothingGate':old.get('clothingGate'),'attachmentGate':old.get('attachmentGate'),'replayBlenderVersion':'system Blender; same version as candidate'},
 'archivedBaseline':{'clothingGate':archived.get('clothingGate'),'attachmentGate':archived.get('attachmentGate')},
 'baselineReplayVsArchivedLocalIntersections':replay_vs_archive,
 'candidate':{'clothingGate':new.get('clothingGate'),'attachmentGate':new.get('attachmentGate')},
 'targetAttachments':attachments,
 'localIntersections':intersection,
 'noNewLocalIntersections':no_new_intersections,
 'localStretch':stretch_rows,
 'noNewLocalCollapses':no_new_collapses,
 'noLocalStretchWorsening':no_stretch_worsening,
 'candidatePass':target_attachments_pass and no_new_intersections and no_new_collapses and no_stretch_worsening,
 'notes':['Only tunic faces used by waist-belt host bindings are included in the tunic-local collision/stretch comparison.','Other existing clothing defects are retained and do not independently reject this bounded experiment.','All thresholds remain unchanged: gap <=18 mm and gap delta <=6 mm.']
}
(root/'waist-support-comparison.json').write_text(json.dumps(summary,indent=2))
print(json.dumps({'role':summary['role'],'targetAttachments':attachments,'localIntersections':intersection,'noNewLocalIntersections':no_new_intersections,'noNewLocalCollapses':no_new_collapses,'noLocalStretchWorsening':no_stretch_worsening,'candidatePass':summary['candidatePass']},indent=2))