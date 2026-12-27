"""Inspect exact old sewing spring segments against full anatomy."""
from pose_tailor import *
root=Path(sys.argv[6]);draft=json.loads((root/'sew-draft.json').read_text());v0=np.array(draft['vertices']);v1=np.array(json.loads((root/'sewn-raw.json').read_text())['positions']);body=poly(B,BF);locator=vtk.vtkOBBTree();locator.SetDataSet(body);locator.BuildLocator();rows=[]
for s in draft['seams']:
 a,b=np.array(s['a']),np.array(s['b']);row={'name':s['name'],'lengthMm':s['lengthM']*1000}
 for label,v in [('initial',v0),('final',v1)]:
  gaps=np.linalg.norm(v[a]-v[b],axis=1);crossed=[]
  for k,(x,y) in enumerate(zip(v[a],v[b])):
   pts=vtk.vtkPoints();ids=vtk.vtkIdList();locator.IntersectWithLine(x,y,pts,ids)
   if pts.GetNumberOfPoints():crossed.append(k)
  row[label]={'maxGapMm':float(gaps.max()*1000),'meanGapMm':float(gaps.mean()*1000),'bodyIntersectingSegments':crossed,'pairs':len(a),'worstEndpoints':v[[a[gaps.argmax()],b[gaps.argmax()]]].tolist()}
 rows.append(row)
(out/'seam-diagnosis.json').write_text(json.dumps(rows,indent=2));print([(x['name'],round(x['initial']['maxGapMm'],1),len(x['initial']['bodyIntersectingSegments']),round(x['final']['maxGapMm'],1),len(x['final']['bodyIntersectingSegments'])) for x in rows])
