#!/usr/bin/env python3
import json,sys
from pathlib import Path
import numpy as np

root=Path(sys.argv[1] if len(sys.argv)>1 else 'artifacts/artist-motion')
def read(name):return json.loads((root/name).read_text())
report=read('audit-report.json')
author=read('artist-authoring-diagnostics.json')
recipe=read('artist-motion-recipe.json')
khronos=read('khronos-receipt.json')
videos=read('video-receipt.json')

assert report['sampleCountPerClip']>=98
assert report['rig']['jointCount']==163
assert report['rig']['skeletonExact'] and report['rig']['weightsExact']
assert report['rig']['inverseBindMatricesValidated'] and report['rig']['maxInverseBindMatrixDelta']<=1e-6
assert author['frozenRigExact'] and author['frozenWeightsExact']
assert author['sourceRigSha256']==author['formIIRigSha256']
assert author['sourceWeightsSha256']==author['formIIWeightsSha256']
assert len(read('artist-motion-keys.json')['idleRotations'])==97
assert len(read('artist-motion-keys.json')['walkRotations'])==97
assert report['rootMotion']['present']
assert .70<=report['rootMotion']['horizontalTravelMeters']<=.74
assert .68<=report['rootMotion']['averageSpeedMetersPerSecond']<=.76
assert report['artistQualification']['idle']['pass'] is False
assert report['artistQualification']['idle']['collisionPairsMax']>0
assert report['artistQualification']['walk']['pass'] is False
assert report['artistQualification']['walk']['collisionPairsMax']>0
for model in ['source','formII']:
    walk=report['clips']['artist']['walk'][model]
    assert walk['maxStretch']>1.6
    assert walk['maxCollapsedEdges']>0
    assert walk['maxRegionalP95'].get('transitions',0)>1.15
    assert walk['specificEdges']['4374-10995']['maxRatio']>1.6
    assert walk['contact']['pass'] is True
    idle=report['clips']['artist']['idle'][model]
    assert idle['deformationPass'] is True
assert report['extendedAudit']['performed'] is False
assert report['extendedAudit']['requiredStates']>=866
assert report['productionAdmission'] is False and report['mergeAllowed'] is False
assert report['gameChanges']==0 and report['clothingStarted'] is False
assert khronos['newErrors']==0 and khronos['newWarnings']==0
assert len(videos['videos'])==14
for v in videos['videos']:
    p=root/v['file']
    assert p.exists() and p.stat().st_size>1000,p
for name in ['artist-motion-details.png','raw-edge-strain.npz','raw-collision-pairs.npz','contact-trajectories.json','collision-rows.json','root-trajectory.json','edge-strain-summary.json']:
    assert (root/name).exists(),name
assert recipe['authoring']['weightChanges']==0 and recipe['authoring']['anatomyChanges']==0
print('Research evidence contract passed. Idle and Walk remain rejected; no production admission.')
