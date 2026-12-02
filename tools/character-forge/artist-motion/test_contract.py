#!/usr/bin/env python3
import json,sys,math
from pathlib import Path

root=Path(sys.argv[1] if len(sys.argv)>1 else 'artifacts/artist-motion')
def read(name):return json.loads((root/name).read_text())
report=read('audit-report.json')
author=read('artist-authoring-diagnostics.json')
recipe=read('artist-motion-recipe.json')
keys=read('artist-motion-keys.json')
khronos=read('khronos-receipt.json')
videos=read('video-receipt.json')
collisions=read('collision-rows.json')

assert report['sampleCountPerClip']==193
assert report['sampleCountAcrossIdleWalkPerModel']==386
assert report['rig']['jointCount']==163
assert report['rig']['skeletonExact'] and report['rig']['weightsExact']
assert report['rig']['inverseBindMatricesValidated'] and report['rig']['maxInverseBindMatrixDelta']<=1e-6
assert report['rig']['bindPoseSkinningMaxDelta']<=1e-6
assert report['rig']['bindPoseJointPositionMaxDelta']<=1e-6
assert author['frozenRigExact'] and author['frozenWeightsExact']
assert author['sourceRigSha256']==author['formIIRigSha256']
assert author['sourceWeightsSha256']==author['formIIWeightsSha256']
assert len(keys['idleRotations'])==97 and len(keys['walkRotations'])==97
assert author['projectionLimitMm']==10
assert author['maxSoleProjectionAppliedMm']<=10.000001
assert author['maxSoleProjectionRequiredMm']+1e-6>=author['maxSoleProjectionAppliedMm']
assert author['projectionCapExceededKeys']>=0
assert recipe['contact']['projectionLimitMm']==10
assert recipe['authoring']['weightChanges']==0 and recipe['authoring']['anatomyChanges']==0
assert report['rootMotion']['present']
assert .70<=report['rootMotion']['horizontalTravelMeters']<=.74
assert .68<=report['rootMotion']['averageSpeedMetersPerSecond']<=.76
assert report['collisionChecks']['count']==56 and len(collisions)==56

for model in ['source','formII']:
    for action in ['idle','walk']:
        stats=report['clips']['artist'][action][model]
        assert stats['sampleCount']==193
        assert math.isfinite(stats['maxStretch']) and stats['maxStretch']>=0
        assert all(math.isfinite(v) for v in stats['maxRegionalP95'].values())
        expected_deformation=(stats['maxStretch']<=1.6 and all(v<=1.15 for v in stats['maxRegionalP95'].values()) and stats['maxCollapsedEdges']==0)
        assert stats['deformationPass']==expected_deformation
    contact=report['clips']['artist']['walk'][model]['contact']
    expected_contact=(contact['maxPenetrationMm']<=3 and contact['maxVerticalErrorMm']<=10 and contact['maxSlipMm']<=10)
    assert contact['pass']==expected_contact
    assert contact['maxCentroidVerticalErrorMm']>=0

idle_collision=max(x['pairs'] for x in collisions if x['set']=='artist' and x['clip']=='idle')
walk_collision=max(x['pairs'] for x in collisions if x['set']=='artist' and x['clip']=='walk')
expected_idle=(all(report['clips']['artist']['idle'][m]['deformationPass'] for m in ['source','formII']) and idle_collision==0)
expected_walk=(all(report['clips']['artist']['walk'][m]['deformationPass'] and report['clips']['artist']['walk'][m]['contact']['pass'] for m in ['source','formII']) and walk_collision==0)
assert report['artistQualification']['idle']['collisionPairsMax']==idle_collision
assert report['artistQualification']['walk']['collisionPairsMax']==walk_collision
assert report['artistQualification']['idle']['pass']==expected_idle
assert report['artistQualification']['walk']['pass']==expected_walk
assert report['artistQualification']['overall']==(expected_idle and expected_walk)
if report['artistQualification']['overall']:
    assert not report['blockers']
else:
    assert report['blockers']

assert report['extendedAudit']['performed'] is False
assert report['extendedAudit']['requiredStates']>=866
assert report['humanArtReview']['required'] is True
assert report['humanArtReview']['status']=='pending-owner-review'
assert report['productionAdmission'] is False and report['mergeAllowed'] is False
assert report['gameChanges']==0 and report['clothingStarted'] is False
assert recipe['qualification']['productionAdmission'] is False
assert khronos['newErrors']==0 and khronos['newWarnings']==0
assert len(videos['videos'])==14
assert videos['framing']['verticalProjection']=='centered 0.5'
assert videos['framing']['fullBodyBoundsChecked'] is True
for video in videos['videos']:
    p=root/video['file']
    assert p.exists() and p.stat().st_size>1000,p
for name in ['artist-motion-details.png','raw-edge-strain.npz','raw-collision-pairs.npz','contact-trajectories.json','collision-rows.json','root-trajectory.json','edge-strain-summary.json']:
    assert (root/name).exists(),name
print('Research evidence contract passed. Initial qualification is evidence-driven; production admission remains closed.')
