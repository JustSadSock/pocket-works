"""Plan-only qualification; no full musical renderer is invoked."""
import hashlib,json,pathlib,sys,zipfile,math
SR=48000
sha=lambda b:hashlib.sha256(b).hexdigest()
fr=lambda x:round(x*SR)
def read(z,n):return json.loads(z.read(n))
def verify(z):
 d=read(z,'archive-sha256.json');assert set(d)==set(z.namelist())-{'archive-sha256.json'}
 for n,h in d.items():assert sha(z.read(n))==h,n
 return d
def dump(p,v):p.write_text(json.dumps(v,indent=2,ensure_ascii=False)+'\n')
SHAPES={
 'violin':[[.84,1.05,1.12,.89],[.88,1.02,1.08,.88],[.90,1.12,1.19,.95],[.96,1.04,.98,.72]],
 'cello':[[.99,1.08,1,.80],[1.04,1.10,.97,.86],[1.02,1.13,1.08,.90],[.95,1.04,.94,.76]],
 'clarinet':[[.76,1.03,1.06,.72],[.80,1.03,1.08,.81],[.88,1.08,1.13,.86],[.80,1.02,.95,.65]],
 'flute':[[.83,1.04,1.08,.80],[.80,1.05,1.11,.76],[.89,1.10,1.12,.82],[.78,.99,.92,.65]],
 'horn':[[.72,.96,1.10,.82],[.76,1.02,1.12,.82],[.85,1.13,1.18,.94],[.76,1.04,.97,.66]],
 'trumpet':[[.85,1.02,1.10,.85],[.83,1.04,1.10,.83],[.92,1.12,1.17,.90],[.84,1.02,1,.73]]}
GM={'violin':40,'cello':42,'clarinet':71,'flute':73,'horn':60,'trumpet':56}
GAPS=[(8.8898,9),(17.25,18),(26.9549,27),(35.25,36),(44.955,45),(53.25,54),(62.89,63),(71.5149,72)]
def prepare(original,qualified,out):
 out.mkdir(parents=True,exist_ok=True);a=verify(original);b=verify(qualified);assert len(a)==61 and len(b)==107
 score=read(original,'score.json');base=read(original,'performance.json');plan=read(qualified,'full-performance-plan.json');report=read(qualified,'recorded-report.json');rights=read(qualified,'upstream-rights-receipt.json');manifest=read(qualified,'dependencies/metrics.json')
 assert sha(original.read('score.json'))==plan['scoreSha256']=='74e0fc334ef72f952dfa7726f432c9508abcbfc0548c57217a6b77863e6bd4ca'
 assert score['bpm']==80 and score['meter']==[3,4] and score['bars']==32 and score['harmony'][-1]=='D'
 bank={r['id']:r for r in report['qualifiedReleaseSources']};usable=set(bank)|{x['id'] for x in report['unavailable']};assert len(bank)==26 and len(usable)==38
 receipts={r['id']:r for r in rights['sources']};assert len(receipts)==39
 for z in manifest['zones']:
  h=z['sourceSha256'];data=qualified.read('dependencies/library/objects/'+h+'.wav');r=receipts[z['id']]
  assert sha(data)==h==r['sha256'] and hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==r['gitBlob']
 occupation=[];changes=[];totals={};decisions=[];boundary=71.515
 for t,p,old in zip(plan['tracks'],score['parts'],base['tracks']):
  assert t['id']==p['id']==old['id'];ns=t['notes'];written=[];pos=0
  for row in p['bars']:
   for cell in row.split():
    m,d=map(float,cell.split(':'))
    if m:written.append((int(m),fr(pos*.75)))
    pos+=d
  assert len(ns)==len(written)==len(old['notes']);last=0;ph={x['id']:x for x in t['phrases']};refs={k:[] for k in ph}
  for q in ph.values():
   # Protect every phrase intersecting the already reviewed passage.
   if q['end']<=13.5 or q['start']>=29.25:
    vals=SHAPES[t['id']][min(3,int(q['start']/18))]
    q['curve']=[dict(at=x,value=y) for x,y in zip((0,.33,.67,1),vals)]
  zones=[z for z in manifest['zones'] if z['id'] in usable and z['instrument']==t['instrument'] and z['articulation']==p['articulation']]
  roots={z['expectedMidi'] for z in zones if len({v['velocity'] for v in zones if v['expectedMidi']==z['expectedMidi']})>=(1 if t['instrument']=='flute' else 2)}
  zones=[z for z in zones if z['expectedMidi'] in roots]
  counts=dict(notes=len(ns),phrases=len(ph),connected=0,reattacks=0,recordedRequests=0,releaseUnavailable=0,releaseNoRoom=0,closingRestProtected=0)
  for i,(n,o,w) in enumerate(zip(ns,old['notes'],written)):
   s,e=fr(n['start']),fr(n['start']+n['duration']);assert (n['midi'],s)==w==(o['midi'],fr(o['start']));assert s>=last and e-s>=7200 and e<=fr(boundary)
   if n.get('connected'):assert i and s==last and n['articulation']==ns[i-1]['articulation'];counts['connected']+=1
   if n.get('phraseId'):refs[n['phraseId']].append(i)
   if n.get('reattack'):assert n['connected'] and n['midi']==ns[i-1]['midi'] and n['phraseId']==ns[i-1]['phraseId'];counts['reattacks']+=1
   if fr(n['duration'])!=fr(o['duration']):changes.append(dict(track=t['id'],index=i,midi=n['midi'],start=n['start'],oldDuration=o['duration'],duration=n['duration']))
   occupation.append((s,e,t['id']));last=e
   # Individual brass statements have their own shaped pressure rather than fake phrase IDs.
   if t['group']=='brass' and not n.get('phraseId') and (e<=fr(13.5) or s>=fr(29.25)):
    crest=max(x['value'] for x in n['curve']);n['curve']=[dict(at=0,value=max(.14,crest*.60)),dict(at=.60,value=crest),dict(at=1,value=max(.14,crest*.72))]
   root=min(roots,key=lambda x:(abs(x-n['midi']),x));assert abs(root-n['midi'])<=5
   possible=[z for z in zones if z['expectedMidi']==root];nxt=ns[i+1] if i+1<len(ns) else None
   room=min(fr(nxt['start']) if nxt else fr(74),fr(boundary))-e
   reason='connected-next' if nxt and nxt.get('connected') else 'short-articulation' if n['duration']<.65 else 'closing-rest-protected' if e>=fr(boundary) else 'no-room' if room<.18*SR else 'unqualified-source' if any(z['id'] not in bank for z in possible) else None
   tails=[]
   if not reason:
    for z in possible:
     q=bank[z['id']];assert q['sourceSha256']==z['sourceSha256'];frames=math.floor((q['sourceEndFrame']-q['sourceStartFrame']-2)/2**((n['midi']-z['measuredMidi'])/12))+1;tails.append(dict(id=z['id'],frames=frames,sha256=z['sourceSha256']))
    if max(x['frames'] for x in tails)>room:reason='no-room'
   if not reason:n['release']='recorded';counts['recordedRequests']+=1;reason='requested'
   elif reason=='unqualified-source':counts['releaseUnavailable']+=1
   elif reason=='no-room':counts['releaseNoRoom']+=1
   elif reason=='closing-rest-protected':counts['closingRestProtected']+=1
   decisions.append(dict(track=t['id'],index=i,midi=n['midi'],startFrame=s,endFrame=e,availableFrames=room,root=root,possibleSources=[z['id'] for z in possible],tails=tails,decision=reason))
  for k,indices in refs.items():
   q=ph[k];assert len(indices)>=2 and indices==list(range(indices[0],indices[-1]+1));assert fr(q['start'])==fr(ns[indices[0]]['start']) and fr(q['end'])==fr(ns[indices[-1]]['start']+ns[indices[-1]]['duration']);assert q['technique']==('bowed' if t['group']=='strings' else 'breath')
  totals[t['id']]=counts
 assert sum(x['notes'] for x in totals.values())==335 and len(changes)==120
 intervals=[]
 for s,e,_ in sorted(occupation):
  if intervals and s<=intervals[-1][1]:intervals[-1][1]=max(e,intervals[-1][1])
  else:intervals.append([s,e])
 assert intervals==[[0,fr(boundary)]],intervals
 coverage=[]
 for i,(a0,b0) in enumerate(GAPS):
  s,e=fr(a0),fr(b0);covered=sum(max(0,min(e,y)-max(s,x)) for x,y in intervals)
  if i<7:assert covered==e-s
  else:assert covered<=5
  coverage.append(dict(start=a0,end=b0,coveredSeconds=covered/SR,uncoveredSeconds=(e-s-covered)/SR,classification='covered by existing score voices' if i<7 else 'intentional final rest',voices=sorted({k for x,y,k in occupation if x<e and y>s})))
 contract=dict(version=1,scoreSha256=plan['scoreSha256'],status='awaiting-director-artistic-decision',productionAdmission=False,seconds=74,sampleRate=SR,channels=2,room=dict(preset='hall',tailSeconds=2.5,stage=base['stage']),tracks=[dict(id=t['id'],backend=None,allowed=['recorded','soundfont-research'],recorded=dict(mode='morph',instrument=t['instrument']),soundfont=dict(program=GM[t['id']],sha256='c5378b62028c920cb11e4803327983fee2f2cdff5dc89c708e39da417e51c854',reverb=False,rights='research-only',phraseLimit='Existing FluidSynth CC11 and approximate overlap; recorded-only release/reattack not mapped'),pan=t['pan'],scoreGain=t['gain'],backendTrim=None) for t in plan['tracks']],mix='Per-track dry stereo, scoreGain and backendTrim once, shared hall, one documented global gain, integer stem summation; no independent stem normalization')
 plan.update(approval='unrendered-awaiting-director',seconds=74,scoreSeconds=72,closingRestStart=boundary,originalArchive=15274402563,comparisonArchive=15281123113,sourceRights=rights['revision'])
 dump(out/'full-performance-plan.json',plan);dump(out/'backend-contract.json',contract);dump(out/'plan-report.json',dict(notes=335,durationChanges=len(changes),tracks=totals,gaps=coverage,releaseDecisions=decisions,scoreOccupancyFrames=intervals,scope='score and source metadata only, no PCM generated; requested releases are not actual rendered releases',originalHashes=len(a),comparisonHashes=len(b),changes=changes));dump(out/'frozen-comparison-hashes.json',{k:v for k,v in b.items() if k.endswith('.wav') and not k.startswith('dependencies/')})
 (out/'original-score.json').write_bytes(original.read('score.json'))
if __name__=='__main__':
 a,b,o=sys.argv[1:];prepare(zipfile.ZipFile(a),zipfile.ZipFile(b),pathlib.Path(o))
