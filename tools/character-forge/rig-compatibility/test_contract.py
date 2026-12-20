"""Regression assertions for the bounded original-rig compatibility diagnostic."""
import json,sys
from pathlib import Path
p=Path(sys.argv[1]);r=json.loads((p/'receipt.json').read_text());e=json.loads((p/'animated-export-receipt.json').read_text());k=json.loads((p/'khronos-receipt.json').read_text());v=json.loads((p/'render-receipt.json').read_text())
assert set(r['clips'])=={'idle','walk'}
for name,x in r['clips'].items():assert x['channels']==163 and x['keyTimes']==25 and x['sampleTimesWithMidpoints']==49
assert r['sourceHierarchyAndInverseBind'].startswith('passed')
assert r['sourceGLBMatchesSourceJSON'].startswith('passed')
assert r['productionAdmission'] is False
assert r['inheritedFailures']['footPenetrationMm']>3
assert r['inheritedFailures']['regionP95']['transitions']>1.15
assert r['formIIFrozenRigAndWeightsExact'] and r['footSoleProtectedExact']
assert not r['jointAnchorDecision']['correctionApplied']
assert r['newOver16EdgeRegressionsMax']==0
assert r['qualification']['noNewOver16Edges'] and r['qualification']['noNewRegionalP95Failures'] and r['qualification']['noCollapseInSampledStates'] and r['qualification']['noStrictSelfIntersectionsInRepresentativeStates'] and r['qualification']['noNewContactRegression']
assert max(x['pairCount'] for x in r['collisionRows'])==0 and len(r['collisionRows'])==28
assert r['strainSummary']['source']['max']==r['strainSummary']['formII']['max']
assert r['strainSummary']['source']['max']>1.6 and r['strainSummary']['formII']['max']>1.6
assert r['strainSummary']['source']['jointGroupP95Max']['pelvis-hips']>1.15 and r['strainSummary']['formII']['jointGroupP95Max']['pelvis-hips']>1.15
assert not r['qualification']['sourceMaxStretchPass'] and not r['qualification']['formIIMaxStretchPass']
assert not r['qualification']['sourcePelvisHipP95Pass'] and not r['qualification']['formIIPelvisHipP95Pass']
assert max(x['maxSkinnedVertexDeltaMm'] for x in r['clipEndpointClosure'].values())<1e-6
assert max(x['formIIMaxSkinnedVertexDeltaMm'] for x in r['clipEndpointClosure'].values())<1e-6
assert max(x['maxJointPositionDeltaMm'] for x in r['clipEndpointClosure'].values())<1e-6
assert e['sourceSha256']==r['sourceGlbSha256'] and e['rigCorrection'].startswith('none')
assert e['unchanged']['jointHierarchy'] and e['unchanged']['skin'] and e['unchanged']['inverseBindMatrices'] and e['unchanged']['JOINTS_0/1'] and e['unchanged']['WEIGHTS_0/1'] and e['unchanged']['idleAnimation'] and e['unchanged']['walkAnimation']
assert k['newErrors']==0 and k['newWarnings']==0 and k['sameWarningsAsSource']
for name in ['source-original-animated.glb','human-form-ii-animated.glb','walk-comparison-front.mp4','walk-comparison-side.mp4','idle-comparison-front.mp4','matched-pose-comparisons.png','joint-region-details.png']:
 f=p/name;assert f.exists() and f.stat().st_size>1000,name
assert len(v['videos'])==3 and all(x['frames']>0 for x in v['videos'])
print(json.dumps({'diagnostic':'passed','productionAdmission':'NOT PASSED — inherited source motion deformation/contact thresholds remain out of bounds','newRegressions':0,'jointAnchorCorrection':'not justified','collisions':0,'collapsedEdges':0},indent=2))
