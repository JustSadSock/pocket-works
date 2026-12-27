import json,sys
from pathlib import Path
source=json.loads(Path(sys.argv[1]).read_text())
# Human Form II is authored independently from the immutable MakeHuman guide.
def f(id,c,r,d=(0,0,0),s=(0,0,0),mirror=False):
    return {'id':id,'center':list(c),'radii':list(r),'delta':list(d),'scale':list(s),'mirror':mirror}
def chain(id,points,radii,cap,mirror=True,reference=(0,0,1)):
    return {'id':id,'type':'landmark-chain','points':[{'position':list(p),'delta':list(d)} for p,d in points], 'radii':list(radii),'cap':cap,'mirror':mirror,'reference':list(reference)}
r={
 'version':2,
 'title':'Human Form II — corrected mature working strength',
 'intent':'Final single correction after matched neutral visual review: angular rather than swollen cheek/jaw planes, broader but restrained shoulder and thorax silhouette, clearer waist taper, continuous pelvis-to-thigh transition, and less calf bulk. Adult man early forties, lean working strength, not a bodybuilder. Height, bind stance, fingers, feet, eyes and mouth remain protected.',
 'sourceSha256':source['sourceSha256'],
 'frame':source['frame'],
 'proportions':{
   'heightM':1.74813,
   'shoulderBreadthTarget':'approximately +4–5% versus source at the acromion silhouette',
   'upperThoraxDepthTarget':'approximately +5–7% anterior pectoral projection; posterior scapular plane remains distinct',
   'waistBreadthTarget':'approximately -3–4% through inward lateral taper, not flattening the whole torso',
   'pelvisAndUpperThighTarget':'approximately +1–2% lateral pelvis change; retain existing thigh mass while making the lateral transition continuous',
   'calfReliefTarget':'retain Human Form I calf relief without additional posterior bulk; preserve ankle taper and knee landmark',
   'faceTarget':'stronger cheekbone/mandible planes and a less juvenile lower face; eyelids and mouth remain protected',
   'heightAndPose':'unchanged source coordinates; no pose correction'
 },
 'landmarks':{
   'crown':[0,1.74813,.046], 'sternum':[0,1.345,.10], 'clavicle':[.10,1.45,.058],
   'acromion':[.228,1.412,.02], 'waist':[.14,1.14,.02], 'iliac':[.17,.96,.02],
   'greaterTrochanter':[.19,.86,.00], 'knee':[.153,.507,.031], 'calfBelly':[.21,.37,-.04],
   'ankle':[.196,.072,.019], 'chin':[0,1.557,.158], 'malar':[.067,1.63,.13]
 },
 'protected':source['protected'],
 'edits':[
  # Face: coherent bony planes, not isolated spikes. Eye lids and mouth masked.
  f('temporal recession',(.078,1.66,.059),(.052,.068,.085),(-.006,0,0),(.015,0,0),True),
  f('brow ridge',( .036,1.671,.147),(.048,.027,.043),(0,-.001,.0055),mirror=True),
  f('malar plane',(.063,1.628,.121),(.050,.052,.064),(.005,.002,.006),(.04,.02,.03),True),
  f('buccal hollow',(.061,1.596,.13),(.040,.031,.043),(-.003,0,-.004),(-.025,0,-.025),True),
  f('mandible angle',(.066,1.575,.074),(.052,.050,.068),(.007,-.002,.002),(.05,.01,.015),True),
  f('lower jaw plane',(.052,1.565,.116),(.064,.045,.062),(.003,-.001,.002),(.015,-.01,.015),True),
  f('chin projection',(0,1.556,.151),(.050,.031,.044),(0,-.002,.007),(.015,0,.04)),
  f('nasal bridge',(0,1.635,.172),(.026,.034,.036),(.001,0,.0035),(.01,0,.02)),
  f('subtle nasal asymmetry',(.012,1.619,.183),(.018,.024,.027),(.0015,0,.001),mirror=False),
  # Neck/shoulder: larger continuous mass; no bodybuilder cap.
  f('posterior neck',(.029,1.497,-.018),(.075,.092,.068),(.003,0,-.007),(.04,.04,.06),True),
  f('upper trapezius',(.09,1.457,-.03),(.145,.095,.105),(.001,.006,-.010),(.10,.03,.12),True),
  f('clavicle shelf',(.095,1.438,.075),(.12,.052,.075),(0,.002,.004),(.04,.02,.05),True),
  f('deltoid cap',(.194,1.411,.033),(.12,.105,.115),(.013,.002,.001),(.20,.06,.14),True),
  f('axillary bridge',(.157,1.345,.078),(.082,.085,.073),(.003,.001,.004),(.08,.03,.08),True),
  # Thorax: broad but controlled; separate front and back planes.
  f('rib cage front',(0,1.315,.075),(.19,.145,.095),(0,0,.011),(.06,.04,.22)),
  f('pectoral plane',(.098,1.326,.121),(.13,.105,.105),(.001,.001,.012),(.04,.035,.15),True),
  f('scapular plane',(.105,1.35,-.070),(.135,.135,.088),(.004,0,-.013),(.10,.04,.16),True),
  f('latissimus taper',(.139,1.232,-.038),(.115,.155,.105),(.007,0,-.009),(.10,.025,.12),True),
  # Waist: narrow the lateral wall without flattening abdomen or back.
  f('abdominal wall',(0,1.123,.133),(.16,.145,.085),(0,0,-.006),(.01,.025,-.08)),
  f('waist taper',(.115,1.14,.005),(.115,.125,.125),(-.010,0,0),(-.10,.01,0),True),
  # Pelvis and thighs: build the transition instead of adding separate lumps.
  f('iliac crest',(.135,.989,.016),(.095,.10,.12),(.007,0,0),(.11,.035,.04),True),
  f('gluteal mass',(.099,.922,-.077),(.115,.12,.105),(.003,.001,-.012),(.04,.04,.12),True),
  f('quadriceps',(.123,.739,.098),(.12,.20,.105),(.004,0,.009),(.08,.025,.13),True),
  f('hamstring',(.126,.73,-.049),(.105,.185,.09),(.003,0,-.011),(.08,.025,.12),True),
  f('knee transition',(.119,.532,.045),(.045,.085,.064),(-.002,0,.001),(.03,.02,.03),True),
  f('medial calf',(.153,.377,-.044),(.082,.145,.086),(-.003,.003,-.009),(.10,.035,.12),True),
  f('lateral calf',(.211,.359,-.023),(.072,.13,.078),(.005,.001,-.002),(.10,.02,.07),True),
  f('ankle taper',(.19,.139,-.019),(.058,.085,.042),(0,0,-.0015),(-.03,-.02,-.02),True),
  # Keep upper limbs recognizable; only a restrained forearm/upper-arm plane.
  f('arm extensor',(.270,1.308,-.021),(.095,.11,.082),(.004,0,-.006),(.06,.025,.08),True),
  f('arm flexor',(.272,1.306,.065),(.085,.11,.07),(.003,0,.005),(.05,.025,.07),True),
  f('forearm',(.411,1.158,.081),(.082,.085,.095),(.003,.002,-.002),(.05,.02,.05),True),
  # One general landmark-chain operation type: continuous shoulder/back and hip/thigh transitions.
  chain('posterior shoulder-to-trapezius rail',[
   ((.028,1.485,-.035),(0,0,-.002)),((.065,1.465,-.065),(.003,.003,-.008)),
   ((.115,1.442,-.075),(.006,.002,-.010)),((.175,1.415,-.040),(.011,0,-.003)),((.215,1.402,-.012),(.008,0,0))
  ],(.055,.067),.05,True),
  chain('lateral pelvis-to-thigh rail',[
   ((.115,.965,-.010),(.003,0,-.001)),((.15,.885,-.018),(.008,-.001,-.003)),
   ((.175,.785,-.014),(.009,0,-.003)),((.17,.680,-.006),(.004,0,-.001))
  ],(.075,.09),.06,True)
 ],
 'correctionNote':'One permitted correction only: reduce cheek/jaw and calf excess from the first Form II visual pass while strengthening shoulder/ribcage and waist silhouette. No additional iteration planned.',
 'demonstration':f('single authored cheek plane edit',(.068,1.63,.128),(.031,.029,.036),(.001,0,.0015),mirror=False)
}
Path(sys.argv[2]).write_text(json.dumps(r,indent=2))
