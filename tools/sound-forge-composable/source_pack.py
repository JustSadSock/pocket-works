"""Declarative, externally anchored offline source ingestion. No object-specific code."""
import hashlib,json,pathlib,re,shutil,subprocess,sys,wave,zipfile,stat
import numpy as np
from scipy.signal import welch
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent.parent/'sound-forge-reusable'))
from author import Pack, require, obj, arr, num, integer, local, load, put, sha, SR
ID=re.compile(r'^[a-z][a-z0-9-]{0,40}$')
HASH=re.compile(r'^[a-f0-9]{64}$')
def ident(v):
    require(type(v) is str and ID.fullmatch(v),'Invalid identifier')
    return v
def digest(v):
    require(type(v) is str and HASH.fullmatch(v),'Invalid SHA256')
    return v
def safe_unpack(z,dest,expected):
    require(z.is_file() and 0<z.stat().st_size<=512*1024*1024,'Invalid source archive size')
    require(sha(z)==digest(expected),'External archive SHA256 mismatch')
    dest.mkdir()
    with zipfile.ZipFile(z) as f:
        names=set();total=0
        for e in f.infolist():
            name=e.filename.rstrip('/')
            require(name and not name.startswith('/') and '\\' not in name and all(p not in ('','.','..') for p in name.split('/')) and name not in names,'Invalid archive path')
            names.add(name);total+=e.file_size
            require(total<=512*1024*1024 and len(names)<=2048 and e.file_size<=64*1024*1024 and not stat.S_ISLNK(e.external_attr>>16),'Archive exceeds safe limits')
            p=dest/name
            if e.is_dir():p.mkdir(parents=True,exist_ok=True)
            else:
                p.parent.mkdir(parents=True,exist_ok=True)
                with f.open(e) as src,p.open('xb') as dst:shutil.copyfileobj(src,dst)
def safe_decode(p):
    # Attenuate before channel conversion and resampling; no post-clipping repair.
    result=subprocess.run(['sox','-V2','-R','-v','0.5',str(p),'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r',str(SR),'-','rate',str(SR)],capture_output=True,check=True,timeout=90)
    warnings=result.stderr.decode('utf-8','replace')
    require(not re.search(r'clip',warnings,re.I),'Clipping reported during safe ingest: '+warnings)
    require(len(result.stdout)%4==0 and 0<len(result.stdout)<=SR*4*120,'Invalid decoded length')
    x=np.frombuffer(result.stdout,'<f4').astype(np.float64)
    peak=float(np.max(abs(x)))
    require(np.isfinite(x).all() and 0<peak<.98,'Nonfinite, silent or unsafe intermediate PCM')
    return x,dict(preGain=.5,peak=peak,fullScaleSamples=int(np.count_nonzero(abs(x)>=1)),diagnostics=warnings)
def semantic(s):
    obj(s,['material','object','interaction','character','role','confidence','evidence'])
    for k in ['material','object','interaction','character','role']:ident(s[k])
    num(s['confidence'],0,1,'semantic confidence')
    require(type(s['evidence']) is str and 0<len(s['evidence'])<=1024,'Missing semantic evidence')
    return dict(s)
def mono(p):
    with wave.open(str(p),'rb') as w:
        require((w.getnchannels(),w.getsampwidth(),w.getframerate())==(1,2,SR) and 0<w.getnframes()<=SR*20,'Invalid qualified sample PCM')
        return np.frombuffer(w.readframes(w.getnframes()),'<i2')
def write_mono(p,a):
    require(np.isfinite(a).all() and 0<float(np.max(abs(a)))<1,'Invalid normalized PCM')
    with wave.open(str(p),'wb') as w:
        w.setparams((1,2,SR,0,'NONE','not compressed'));w.writeframes(np.rint(a*32767).astype('<i2').tobytes())
class UniversalPack:
    def __init__(self,lock_file,lock_sha,archives,dest):
        self.root=pathlib.Path(dest).resolve()
        require(not self.root.exists(),'Pack destination exists')
        require(sha(pathlib.Path(lock_file))==digest(lock_sha),'External source lock mismatch')
        lock=load(pathlib.Path(lock_file));obj(lock,['version','archives','banks']);require(type(lock['version']) is int and lock['version']==1,'Unsupported lock')
        self.root.mkdir(parents=True);(self.root/'derived').mkdir();(self.root/'archives').mkdir()
        self.catalog={};self.sources={};self.report=[];self.archives={}
        try:
            for spec in arr(lock['archives'],1,16,'archives'):
                obj(spec,['id','sha256','artifact']);id=ident(spec['id']);require(id not in self.archives,'Duplicate archive')
                integer(spec['artifact'],1,10**15,'artifact');path=pathlib.Path(archives)/(id+'.zip')
                target=self.root/'archives'/id;safe_unpack(path,target,spec['sha256']);self.archives[id]=target
            for bank in arr(lock['banks'],1,32,'banks'):
                id=ident(bank['id']);require(id not in {r['bank'] for r in self.report},'Duplicate bank')
                src=self.archives[bank['archive']]
                if bank['mode']=='copy':self.copy_bank(bank,src)
                elif bank['mode']=='cuts':self.cut_bank(bank,src)
                else:raise ValueError('Unsupported bank derivation')
            put(self.root/'bank-catalog.json',list(self.catalog.values()))
            put(self.root/'bank-report.json',dict(lockSHA256=lock_sha,banks=self.report))
        except Exception:
            shutil.rmtree(self.root);raise
    def add(self,bank,id,entry,source,s,p):
        ident(bank);ident(id);key=bank+'-'+id
        require(len(key)<=64 and key not in self.catalog,'Duplicate or oversized sample ID')
        require(source['license'] in ('public-domain','CC0-1.0') and source['creator'] and source['sourceUrl'].startswith('https://'),'Missing admitted provenance')
        sourceid=bank+'-'+source['id']
        if sourceid in self.sources:require(self.sources[sourceid]==source,'Conflicting source receipt')
        self.sources[sourceid]=source
        pcm=mono(p);require(0<int(np.max(abs(pcm.astype(np.int32))))<32768,'Silent or clipped derived PCM')
        target=self.root/'derived'/(key+'.wav')
        if p!=target:shutil.copyfile(p,target)
        self.catalog[key]=dict(id=key,path='derived/'+target.name,sha256=sha(target),creator=source['creator'],license=source['license'],sourceUrl=source['sourceUrl'],rightsEvidence=entry['rightsEvidence'],title=entry['title'],provenance=sourceid,tags=[s['material'],s['interaction'],s['object'],s['character'],s['role']],redistribution=True,semantic=s)
    def copy_bank(self,b,src):
        obj(b,['id','archive','mode','catalog','receipts','groups'])
        catalog={e['id']:e for e in load(local(src,b['catalog']))['samples']}
        receipts={e['id']:e for e in load(local(src,b['receipts']))}
        n=0
        for group in arr(b['groups'],1,32,'groups'):
            obj(group,['ids','semantic']);s=semantic(group['semantic'])
            for id in arr(group['ids'],1,128,'sample ids'):
                e=catalog[ident(id)];r=receipts[e['provenance']];p=local(src,e['path'])
                require(e['redistribution'] is True and e['license']==r['license'] and sha(p)==e['sha256'] and sha(local(src,r['path']))==r['sha256'],'Archive sample or original mismatch')
                self.add(b['id'],id,e,r,s,p);n+=1
        self.report.append(dict(bank=b['id'],mode='copy',count=n,archive=b['archive']))
    def cut_bank(self,b,src):
        obj(b,['id','archive','mode','receipt','original','sha256','semantic','gate','expectedCuts'])
        r=load(local(src,b['receipt']));p=local(src,b['original'])
        require(sha(p)==digest(b['sha256'])==r['sha256'],'Original source mismatch')
        require(hashlib.sha1(p.read_bytes()).hexdigest()==r['archiveSHA1'] and p.stat().st_size==r['archiveBytes'],'Original archive identity mismatch')
        num(r['seconds'],.025,120,'source seconds');x,ingest=safe_decode(p);require(abs(len(x)/SR-r['seconds'])<.1,'Source duration mismatch')
        s=semantic(b['semantic']);g=obj(b['gate'],['centroidMin','highFractionMin','highBandHz','dullCentroidMax','dullFractionMax'])
        num(g['centroidMin'],0,24000,'centroid');num(g['highBandHz'],1,23999,'band');num(g['highFractionMin'],0,1,'fraction');num(g['dullCentroidMax'],0,g['centroidMin'],'dull centroid');num(g['dullFractionMax'],0,g['highFractionMin'],'dull fraction')
        cuts=arr(r['cuts'],1,128,'source cuts');require(len(cuts)==integer(b['expectedCuts'],1,128,'expected cuts'),'Unexpected cut count')
        report=[];used=set()
        for cut in cuts:
            id=ident(cut['id']);start=integer(cut['startFrame'],0,len(x)-1,'cut start');end=integer(cut['endFrame'],start+1200,min(start+SR*20,len(x)),'cut end')
            require(id not in used,'Duplicate cut');used.add(id)
            a=x[start:end].copy();n=len(a);a*=np.minimum(1,np.minimum(np.arange(n)/240,(n-1-np.arange(n))/1440))
            peak=float(np.max(abs(a)));require(peak>1e-6,'Silent cut')
            f,P=welch(a,SR,nperseg=min(n,2048));power=float(P.sum());require(power>0,'Silent spectrum')
            centroid=float(np.dot(f,P)/power);fraction=float(P[f>=g['highBandHz']].sum()/power)
            selected=centroid>=g['centroidMin'] and fraction>=g['highFractionMin']
            dull=centroid<=g['dullCentroidMax'] and fraction<=g['dullFractionMax']
            label='ringing-candidate' if selected else 'dull-contact' if dull else 'uncertain'
            # Dull and uncertain cuts remain documented but cannot be selected for jingles.
            key=b['id']+'-'+id;pout=self.root/'derived'/(key+'.wav')
            gain=.28/peak;write_mono(pout,a*gain)
            report.append(dict(id=key,startFrame=start,endFrame=end,centroidHz=centroid,highFraction=fraction,classification=label,confidence=s['confidence'] if selected else .4,semantic=dict(s,character=label,role=s['role'] if selected else 'unassigned',confidence=s['confidence'] if selected else .4),admitted=bool(selected),normalizationGain=gain,sha256=sha(pout)))
            if selected:
                self.add(b['id'],id,dict(title=r['title']+' '+id,rightsEvidence='Externally locked original receipt and safe deterministic cut'),r,s,pout)
        self.report.append(dict(bank=b['id'],mode='cuts',archive=b['archive'],ingest=ingest,cuts=report,eligible=sum(c['admitted'] for c in report),scope='Spectral triage, not verified perceptual labels. Non-admitted cuts are not catalog resources.'))
    def sample_file(self,e):
        p=local(self.root,e['path']);require(sha(p)==e['sha256'],'Derived sample changed');return p
    def contacts(self,material,interaction,selection=None):
        obj(selection,['object','character','role','minConfidence'])
        for k in ('object','character','role'):ident(selection[k])
        confidence=num(selection['minConfidence'],0,1,'minimum confidence')
        return sorted([e for e in self.catalog.values() if e['semantic']['material']==material and e['semantic']['interaction']==interaction and all(e['semantic'][k]==selection[k] for k in ('object','character','role')) and e['semantic']['confidence']>=confidence],key=lambda e:e['id'])
    def zone(self,midi,velocity):
        raise ValueError('This declarative acoustic pack does not admit instrument zones; use the anchored legacy piano pack separately')
