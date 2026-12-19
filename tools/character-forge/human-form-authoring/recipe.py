"""Editable artist brief: metres in immutable source bind frame. Not a preset registry."""
import json,sys
from pathlib import Path

def field(id,c,r,d,mirror=False,scale=None):
 o=dict(id=id,center=c,radii=r,delta=d,mirror=mirror)
 if scale is not None:o['scale']=scale
 return o
f=field
r=dict(version=1,title='Weathered adult — human form study',intent='Adult male approximately 40, lean active build, substantial back and hips, moderate muscle relief, squared jaw, prominent cheekbones, slightly asymmetric nose. Preserve the source bind stance, not natural rest.',sourceSha256='3c76a8fd4b825df50acbaae53c00d611e3507d0f1d395097ad531d45585260fd',frame='metres, +Y up, +Z front, mirror X',landmarks={'crown':[0,1.748,.046],'sternum':[0,1.345,.10],'clavicle':[.10,1.45,.058],'iliac':[.133,.966,.02],'chin':[0,1.557,.153],'brow':[.031,1.665,.151],'knee':[.153,.507,.031],'ankle':[.196,.072,.019]},protected=[dict(id=n,center=c,radii=rad,inner=a,mirror=mi) for n,c,rad,a,mi in [
 ('orbital lids',[.03,1.641,.151],[.037,.027,.045],.72,True),('mouth',[0,1.582,.151],[.039,.023,.059],.72,False),('digits',[.528,1.025,.286],[.106,.145,.129],.88,True),('sole',[.197,.012,.075],[.105,.045,.185],.67,True),('groin midline',[0,.86,.09],[.081,.15,.16],.70,False)]],edits=[
 f('cranial vault',[0,1.687,-.022],[.103,.084,.088],[0,.001,-.006],scale=[.035,.015,0]),
 f('temporal flattening',[.078,1.66,.059],[.045,.062,.081],[-.004,0,0],True),
 f('brow arch',[.036,1.671,.147],[.043,.024,.039],[0,-.001,.0035],True),
 f('cheekbone',[.063,1.628,.121],[.034,.045,.055],[.004,.002,.005],True),
 f('buccal hollow',[.061,1.596,.13],[.034,.025,.036],[-.002,0,-.0035],True),
 f('mandible angle',[.066,1.575,.074],[.043,.041,.062],[.006,-.002,.001],True),
 f('chin',[0,1.556,.151],[.042,.026,.038],[0,-.002,.005]),
 f('nasal bridge',[0,1.635,.172],[.023,.032,.033],[.0012,0,.003]),
 f('posterior neck',[.029,1.497,-.018],[.062,.082,.058],[.004,0,-.005],True),
 f('trapezius slope',[.09,1.457,-.03],[.116,.077,.088],[0,.008,-.008],True),
 f('clavicle',[.095,1.438,.075],[.104,.038,.062],[0,.002,.005],True),
 f('deltoid cap',[.194,1.411,.033],[.091,.083,.093],[.006,.004,0],True,[.045,0,.065]),
 f('axillary transition',[.157,1.345,.078],[.064,.069,.058],[.002,.001,.005],True),
 f('pectoral mass',[.098,1.326,.121],[.107,.089,.086],[.002,.002,.012],True),
 f('scapular plane',[.105,1.35,-.070],[.105,.109,.066],[.003,0,-.011],True),
 f('latissimus',[.139,1.232,-.038],[.088,.128,.098],[.008,0,-.004],True),
 f('abdomen',[0,1.123,.133],[.153,.139,.096],[0,0,-.009]),
 f('iliac transition',[.135,.989,.016],[.080,.085,.111],[.005,0,0],True),
 f('gluteal mass',[.099,.922,-.077],[.096,.104,.087],[.002,.002,-.011],True),
 f('arm extensor',[.270,1.308,-.021],[.088,.100,.074],[.004,0,-.008],True),
 f('arm flexor',[.272,1.306,.065],[.077,.103,.062],[.003,0,.006],True),
 f('elbow',[.355,1.207,-.015],[.044,.047,.04],[.001,0,-.003],True),
 f('forearm',[.411,1.158,.081],[.075,.077,.091],[.004,.003,-.003],True),
 f('palm heel',[.498,1.077,.218],[.049,.053,.059],[.002,.001,0],True),
 f('quadriceps',[.123,.739,.098],[.102,.189,.088],[.003,0,.012],True),
 f('hamstring',[.126,.73,-.049],[.091,.171,.075],[.002,0,-.010],True),
 f('knee',[.119,.532,.045],[.038,.079,.057],[-.003,0,.002],True),
 f('calf medial',[.153,.377,-.044],[.071,.131,.078],[-.004,.006,-.013],True),
 f('calf lateral',[.211,.359,-.023],[.057,.115,.071],[.005,.001,-.004],True),
 f('ankle',[.19,.139,-.019],[.054,.084,.038],[0,0,-.0025],True)],demonstration=f('left brow accent',[.045,1.676,.149],[.026,.022,.029],[0,.002,.0025]))
if __name__=='__main__':Path(sys.argv[1]).write_text(json.dumps(r,indent=2))
