"""Causal finite source excerpts + persistent recorded and procedural bed.
Manifest v2, existing mixer, research-only explicitly attributed CC BY source.
"""
import hashlib,json,math,pathlib,subprocess,tempfile,shutil,wave,zipfile,copy,re
import numpy as np
SR=48000
HERE=pathlib.Path(__file__).resolve().parent
MIX=HERE.parent/'sound-forge-composable'/'mix.mjs'
def need(ok,msg):
    if not ok:raise ValueError(msg)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def put(p,v):p.write_text(json.dumps(v,indent=2)+'\n')
def frame(t):return round(t*SR)
def read(p,channels):
    with wave.open(str(p),'rb') as w:
        need((w.getnchannels(),w.getsampwidth(),w.getframerate())==(channels,2,SR),'PCM format')
        return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(np.int32)
def write(p,x):
    need(len(x)>0 and np.isfinite(x).all() and np.max(abs(x))<.98,'Unsafe derivative')
    with wave.open(str(p),'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes(np.rint(x*32767).astype('<i2').tobytes())
def resolve(s):
    a={x['id']:x for x in s['actions']};need(len(a)==len(s['actions'])<=64,'Action identity/budget')
    done={};active=set()
    def visit(id):
        if id in done:return done[id]
        need(id in a and id not in active,'Unknown/cyclic parent')
        active.add(id);x=a[id];need(('at' in x)!=('after' in x),'Action anchor')
        start=x['at'] if 'at' in x else visit(x['after'])['end']+x.get('delay',0)
        need(x.get('delay',0)>=0 and x['hold']>=0,'Negative action time')
        end=start+x['hold']
        for e in x['events']:
            lo,hi=e['window'];offset=e.get('offset',0);need(0<=lo<hi and offset>=0,'Event bounds')
            end=max(end,start+offset+hi-lo)
        need(0<=start<=end<=s['duration']+1e-8,'Action beyond scene')
        done[id]=dict(x,start=start,end=end);active.remove(id);return done[id]
    return [visit(id) for id in a]
def acquire(s,archive,out):
    p=s['source'];need(sha(archive)==p['archiveSha256'],'Archive SHA256')
    out.mkdir()
    with zipfile.ZipFile(archive) as z:
        for n,h in [('original.ogg',p['fileSha256']),('ATTRIBUTION.json',p['attributionSha256'])]:
            data=z.read(p['prefix']+n);need(hashlib.sha256(data).hexdigest()==h,'Original checksum '+n);(out/n).write_bytes(data)
    a=json.loads((out/'ATTRIBUTION.json').read_text())
    need(a['sha256']==p['fileSha256'] and a['license']==p['license']=='CC-BY-4.0' and a['licenseUrl']==p['licenseUrl'] and a['creator']==p['creator'] and a['sourceUrl']==p['sourceUrl'],'Attribution scope')
    need(hashlib.sha1((out/'original.ogg').read_bytes()).hexdigest()==a['sha1'] and (out/'original.ogg').stat().st_size==a['size'],'Original SHA1/size')
    q=subprocess.run(['sox','-V2','-R',str(out/'original.ogg'),'-r',str(SR),'-c','1','-b','16',str(out/'decoded.wav')],capture_output=True,check=True,timeout=120)
    x=read(out/'decoded.wav',1)/32768.;need('clip' not in q.stderr.decode().lower() and 0<np.max(abs(x))<.98,'Unsafe decode')
    return x,a
def build(s,x,out,foreground=True):
    out.mkdir();(out/'operations').mkdir();ops=[];windows=[];env=s['environment'];duration=s['duration']
    need(s['version']==1 and 10<=duration<=120 and 0<env['overlap']<env['segment']/2 and env['segment']<=12,'Scene bounds')
    source=s['source'];N=frame(duration)
    def slice_(w):
        a,b=map(frame,w);need(0<=a<b<=len(x),'Source window');return x[a:b].copy()
    def op(id,stem,start,samples,gain,pan,attack,release,body=1,air=False):
        need(re.fullmatch(r'[a-z][a-z0-9-]{0,40}',id) and all(o['id']!=id for o in ops),'Operation identity')
        length=len(samples)/SR;need(0<attack<length-release and 0<release and 0<body<=1 and 0<=frame(start)<=N-len(samples) and 0<=gain<=4 and abs(pan)<=1,'Envelope/timeline')
        base=out/'operations'/id;base.mkdir();(base/'derived').mkdir();p=base/'derived'/f'{id}.wav';write(p,samples)
        e=dict(id=id,path='derived/'+p.name,sha256=sha(p),creator=source['creator'],license=source['license'],licenseUrl=source['licenseUrl'],sourceUrl=source['sourceUrl'],approval='research-only',attribution=source['creator']+' — original: '+source['sourceUrl']+'; CC BY 4.0; edited excerpts, crossfade, gain, spatial mix and procedural room air',rightsEvidence='Pinned original SHA256 '+source['fileSha256'],title=s['title']+' '+id,provenance='Recorded source; derivative recipe in scene.json',tags=['attributed-research'],redistribution=True)
        envelope=[[0,0],[attack,1],[min(attack+.02,(attack+length-release)/2),body],[length-release,body],[length,0]]
        layers=[dict(id=id,type='sample',source=id,at=0,duration=length,gain=gain,pan=pan,envelope=envelope)]
        if air:layers.append(dict(id='air',type='noise',at=0,duration=length,gain=env['airGain'],pan=0,band=env['airBand'],envelope=envelope))
        put(base/'manifest.json',dict(version=2,samples=[e],jobs=[dict(id=id,type='recipe',recipe=dict(version=1,intent='Attributed acoustic scene excerpt',duration=length,seed=s['seed']+len(ops),layers=layers))]))
        ops.append(dict(id=id,stem=stem,atFrame=frame(start),gain=1))
    # Independent bed, exact crossfade of original source slices, no repeated identical loop.
    bed=slice_(env['windows'][0]);cross=frame(env['crossfade'])
    for w in env['windows'][1:]:
        b=slice_(w);need(0<cross<min(len(bed),len(b)),'Bed crossfade')
        f=np.linspace(0,1,cross,endpoint=False);bed=np.r_[bed[:-cross],bed[-cross:]*(1-f)+b[:cross]*f,b[cross:]]
    need(len(bed)==N,'Bed duration mismatch')
    start=0;i=0;over=frame(env['overlap']);width=frame(env['segment'])
    while start<N:
        end=min(N,start+width);length=end-start
        fi=over if i else frame(.25);fo=over if end<N else frame(.25)
        op('bed-'+str(i),'ambience',start/SR,bed[start:end]*env['gain'],1,env['pan'],fi/SR,fo/SR,air=True)
        if end==N:break
        start=end-over;i+=1
    graph=resolve(s)
    if foreground:
        for a in graph:
            for e in a['events']:
                lo,hi=e['window'];need(not any(max(lo,w[0])<min(hi,w[1]) for w in windows+env['windows']),'Overlapping recorded excerpts');windows.append(e['window'])
                op(e['id'],e['stem'],a['start']+e.get('offset',0),slice_(e['window']),e['gain'],e['pan'],e['attack'],e['release'],e.get('body',1))
    need(len(ops)<=64,'Operation budget')
    put(out/'plan.json',dict(frames=N,operations=ops));put(out/'causal-receipt.json',graph);put(out/'scene.json',s)
    subprocess.run(['node',str(MIX),str(out),'--allow-synthesis','--allow-attributed-research'],check=True,timeout=180)
def qualify(s,archive,out):
    out.mkdir();x,a=acquire(s,archive,out/'inputs')
    build(s,x,out/'render')
    r=out/'render';receipt=json.loads((r/'mix-receipt.json').read_text());stems=receipt['stems'];master=read(r/'master.wav',2)
    need(len(master)==2*frame(s['duration']) and np.array_equal(master,sum(read(r/('stem-'+k+'.wav'),2) for k in stems)),'Exact stem sum')
    names=['master.wav']+['stem-'+k+'.wav' for k in stems];hashes={n:sha(r/n) for n in names};peaks={n:int(np.max(abs(read(r/n,2)))) for n in names};need(all(0<p<32768 for p in peaks.values()),'PCM clipping/silence')
    bed=read(r/'stem-ambience.wav',2)/32768.;win=SR//5;minimum=min(float(np.sqrt(np.mean(bed[i:i+win]**2))) for i in range(0,len(bed),win))
    need(minimum>1e-6,'Ambient gap')
    with tempfile.TemporaryDirectory() as t:
        t=pathlib.Path(t);build(s,x,t/'repeat');need(all(sha(t/'repeat'/n)==h for n,h in hashes.items()),'Repeated source-to-render mismatch')
        build(s,x,t/'bed',False);need(sha(t/'bed'/'stem-ambience.wav')==hashes['stem-ambience.wav'],'Ambient changes with foreground')
    # Causal change must affect descendants, not independent absolute actions.
    altered=copy.deepcopy(s);altered['actions'][1]['delay']-=.1
    before=resolve(s);after=resolve(altered)
    need(before[0]['start']==after[0]['start'] and after[2]['start']<before[2]['start'],'Causal transfer')
    report=dict(title=s['title'],seconds=s['duration'],actions=len(before),events=sum(len(a['events']) for a in before),operations=len(receipt['operations']),stems=stems,sha256=hashes,peaks=peaks,minimumAmbientRms=minimum,deterministic=True,exactStemSum=True,bedIndependent=True,source=a,artisticApproval=False,productionAdmission=False)
    put(out/'qualification.json',report)
    (out/'ATTRIBUTION.md').write_text('Source: '+a['file']+' — '+a['creator']+'; '+a['sourceUrl']+'; CC BY 4.0 '+a['licenseUrl']+'. Changes: mono 48 kHz decode, excerpting, crossfade, gain, panning, deterministic room-air layer. Research only.\n')
    return report
