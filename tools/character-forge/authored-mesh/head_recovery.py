"""Original short sculpted beard, using anatomy ray projection, no inherited beard mesh."""
from motion_cut import *
def front_project(xy):
 face=BF[(B[BF][:,:,1].max(1)>1.51)&(B[BF][:,:,1].min(1)<1.62)&(B[BF][:,:,2].max(1)>.07)];tri=B[face];a=tri[:,0,:2];u=tri[:,1,:2]-a;v=tri[:,2,:2]-a;det=u[:,0]*v[:,1]-u[:,1]*v[:,0];good=np.abs(det)>1e-12;res=[]
 for x in xy:
  d=x-a;alpha=np.divide(d[:,0]*v[:,1]-d[:,1]*v[:,0],det,out=np.zeros(len(det)),where=good);beta=np.divide(u[:,0]*d[:,1]-u[:,1]*d[:,0],det,out=np.zeros(len(det)),where=good);valid=good&(alpha>=-1e-8)&(beta>=-1e-8)&(alpha+beta<=1+1e-8);assert valid.any(),x;zz=tri[:,0,2]+alpha*(tri[:,1,2]-tri[:,0,2])+beta*(tri[:,2,2]-tri[:,0,2]);res.append(float(np.max(zz[valid])))
 return np.array(res)
def make_beard():
 rows,cols=19,35;vv=[];uv=[];tint=[]
 for i in range(rows):
  a=i/(rows-1)
  for j in range(cols):
   u=2*j/(cols-1)-1;edge=abs(u);width=.050;x=u*width
   lower=1.531+.027*edge**2.3;upper=1.561+.039*edge**2.4
   y=lower+(upper-lower)*a+.0016*np.sin(13*u+2*a)*np.sin(np.pi*a/2);vv.append([x,y]);uv.append([u,a]);tint.append(.80+.13*np.sin(42*u+3.5*a)**2+.06*np.cos(17*u-5*a))
 xy=np.array(vv);uv=np.array(uv);z=front_project(xy);u,a=uv.T
 volume=.0045+.004*np.sin(np.pi*a)*np.cos(np.pi*u/2)**2+.0018*np.cos(38*u+2*np.sin(7*a))**2*np.sin(np.pi*a)
 v=np.c_[xy,z+volume];f=[]
 for i in range(rows-1):
  for k in range(cols-1):
   a=i*cols+k;b=a+1;c=a+cols;d=c+1;f.extend([[a,b,d],[a,d,c]])
 f=np.array(f);head=next(j['id'] for j in J if j['name']=='head');j=np.tile([head,0,0,0,0,0,0,0],(len(v),1));w=np.tile([1.,0,0,0,0,0,0,0],(len(v),1));n=len(v)
 inner=v.copy();inner[:,2]-=.0015;rim=[]
 for a,b in boundaries(f):rim.extend([[b,a,a+n],[b,a+n,b+n]])
 v=np.r_[v,inner];f=np.r_[f,f[:,::-1]+n,np.array(rim,dtype=np.int64)];p=make_part('beard',v,f,np.r_[j,j],np.r_[w,w],n,[.19,.115,.067],{'kind':'hair','roughness':.91,'metallic':0},{'construction':'original single closed sculpted short beard, exact front anatomy projection, head-rigid, tapered relief','source':'MakeHuman source anatomy','productionAdmission':False});p['layer']=4;p['component']='hair';c=np.clip(np.array(tint)[:,None]*np.array([1.03,.95,.85]),0,1);p['vertexTint']=np.r_[c,c].ravel().tolist();return p
if __name__=='__main__':
 base=Path(sys.argv[6]);full=json.loads(base.read_text());p=make_beard();rows=audit(p,[('rest',0),('idle',0),('walk',0),('walk',.26),('walk',.29),('walk',.77),('walk',38/48)]);(out/'beard-control.json').write_text(json.dumps(rows,indent=2));full['parts']=[p if x['name']=='beard' else x for x in full['parts']];(out/'recovered-document.json').write_text(json.dumps(full,separators=(',',':'),allow_nan=False));print('full tris',sum(len(x['indices'])//3 for x in full['parts']))
