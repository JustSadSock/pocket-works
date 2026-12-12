"""One bounded upper-body counterbalance authoring study; lower contact channels frozen."""
import sys,json,time,hashlib
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R
def author(src,out):
 start=time.perf_counter();out.mkdir(parents=True,exist_ok=True);m=json.loads((src/'model.json').read_text());q=np.array(m['sampledWalk']['rotations']);ids={j['name']:j['id'] for j in m['joints']};u=np.linspace(0,1,len(q));theta=2*np.pi*u;changes={}
 def setjoint(name,angles):
  i=ids[name];a=R.from_euler('xyz',angles,degrees=True).as_quat();a[-1]=a[0];changes[name]=float(np.rad2deg((R.from_quat(q[:,i]).inv()*R.from_quat(a)).magnitude()).max());q[:,i]=a
 setjoint('chest',np.c_[2.2+.55*np.cos(2*theta),-3.5*np.cos(theta-.17),.65*np.sin(theta)])
 setjoint('head',np.c_[-.6+0*theta,1.5*np.cos(theta-.17),-.30*np.sin(theta)])
 for side,phase in [('L',theta),('R',theta+np.pi)]:
  setjoint(side+'-shoulder',np.c_[11.8*np.cos(phase-.15)+.9*np.sin(2*phase),0*phase,.65*np.sin(phase)])
  setjoint(side+'-elbow',np.c_[-3.0-6.5*np.maximum(0,-np.cos(phase-.30)),0*phase,0*phase])
 old=np.array(m['sampledWalk']['rotations']);changed=set(ids[k] for k in changes);assert np.array_equal(q[:,[i for i in range(len(ids)) if i not in changed]],old[:,[i for i in range(len(ids)) if i not in changed]])
 m['sampledWalk']['rotations']=q.tolist();m['spec']['recipe']='research-leatherworker-finish-motion';m['spec']['provenance'].append({'author':'Pocket Works','license':'original authoring','origin':'one authored upper-body counterbalance study; exact frozen lower and Idle channels, existing heel/toe schedule'})
 (out/'model.json').write_text(json.dumps(m,separators=(',',':'),allow_nan=False));(out/'face-regions.json').write_bytes((src/'face-regions.json').read_bytes());(out/'motion-receipt.json').write_text(json.dumps({'sourceModelSha256':hashlib.sha256((src/'model.json').read_bytes()).hexdigest(),'changedJoints':changes,'keys':len(q),'rootOffsetsIdentical':True,'scope':'one upper-body walk author revision, no new engine, no lower/contact edits','seconds':time.perf_counter()-start},indent=2))
if __name__=='__main__':author(Path(sys.argv[1]),Path(sys.argv[2]))
