"""Pinned documented coin-pouch recording; separate acquisition, bank and caller authoring.
No network operations here. No demo data used by bank preparation or authoring."""
import hashlib, json, pathlib, shutil, subprocess, sys, wave
import numpy as np
from author import Pack, compile_authoring, require, local, load, put, sha, SR

PIN = dict(
    id='field-coin-pouch', title='Bag of coins jingling',
    creator='Cori Samuel (cori)', license='public-domain',
    sourceUrl='https://commons.wikimedia.org/w/index.php?title=File:Bag_of_coins.ogg&oldid=815121037',
    downloadUrl='https://upload.wikimedia.org/wikipedia/commons/b/bc/Bag_of_coins.ogg',
    archiveSHA1='617d19bbbfb364a1f4759b5818846b6bafa56341',
    archiveBytes=857731, seconds=40.98612244897959,
    conditions='Cloth bag of modern English coins clinking and jingling; recorded 2008-07-21.',
    scope='PDSounds author public-domain dedication, Commons archived Ogg transfer of MP3. Not medieval coins, not individual coin strikes, not armor, not a transaction confirmation.'
)
LENGTH=round(.38*SR)
def decode(source):
    raw=source.read_bytes()
    require(len(raw)==PIN['archiveBytes'] and hashlib.sha1(raw).hexdigest()==PIN['archiveSHA1'],'Unrecognized original coin recording')
    x=np.frombuffer(subprocess.check_output(['sox','-R',str(source),'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r',str(SR),'-','rate',str(SR)]),'<f4').astype(np.float64)
    require(abs(len(x)/SR-PIN['seconds'])<.1 and np.isfinite(x).all(),'Invalid coin source decode')
    return x

def segments(x):
    # Candidate excerpts of actual documented pouch movement, not claimed isolated impacts.
    # Rank 10 ms onset energy increases, require a non-silent full excerpt and distinct windows.
    frame=480;env=np.sqrt(np.mean(x[:len(x)//frame*frame].reshape(-1,frame)**2,axis=1))
    onset=np.maximum(0,np.diff(env,prepend=0))
    order=np.argsort(-onset,kind='stable')
    picked=[]
    for k in order:
        start=int(k)*frame-round(.055*SR)
        if start<0 or start+LENGTH>len(x) or any(abs(start-s)<SR*.65 for s in picked):continue
        a=x[start:start+LENGTH]
        if float(np.max(abs(a)))<1e-4 or float(np.sqrt(np.mean(a*a)))<1e-5 or onset[k]<=1e-6:continue
        picked.append(start)
        if len(picked)==6:break
    require(len(picked)==6,'Insufficient distinct recorded coin excerpts')
    for i,start in enumerate(sorted(picked)):
        a=x[start:start+LENGTH].copy()
        fade=np.minimum(1,np.minimum(np.arange(LENGTH)/240,(LENGTH-1-np.arange(LENGTH))/1440))
        a*=fade
        peak=float(np.max(abs(a)));require(peak>1e-5,'Silent coin excerpt')
        gain=.28/peak
        pcm=np.rint(a*gain*32767).astype('<i2')
        yield i,start,gain,pcm

def prepare(source,dest):
    source=pathlib.Path(source).resolve();dest=pathlib.Path(dest).resolve()
    require(not dest.exists(),'Bank output exists')
    x=decode(source)
    dest.mkdir(parents=True)
    try:
        (dest/'originals').mkdir();(dest/'derived').mkdir()
        original=dest/'originals'/'Bag_of_coins.ogg';shutil.copyfile(source,original)
        entries=[];cuts=[]
        for i,start,gain,pcm in segments(x):
            id='coin-pouch-'+str(i);path='derived/'+id+'.wav';p=dest/path
            with wave.open(str(p),'wb') as w:
                w.setparams((1,2,SR,0,'NONE','not compressed'));w.writeframes(pcm.tobytes())
            entries.append(dict(id=id,path=path,sha256=sha(p),creator=PIN['creator'],license=PIN['license'],sourceUrl=PIN['sourceUrl'],rightsEvidence='Author public-domain dedication, archived exact Ogg SHA1 and decoded excerpt frames',title='Recorded cloth coin pouch movement excerpt '+str(i),provenance=PIN['id'],tags=['coin-pouch','jingle'],redistribution=True))
            cuts.append(dict(id=id,startFrame=start,endFrame=start+LENGTH,normalizationGain=gain,sha256=sha(p)))
        put(dest/'catalog.json',entries);put(dest/'receipt.json',dict(PIN,path='originals/Bag_of_coins.ogg',sha256=sha(original),cuts=cuts))
    except Exception:
        shutil.rmtree(dest);raise

class CoinPack:
    """Verify independent bank, then compose it with the unchanged frozen practical pack."""
    def __init__(self,base,bank):
        self.base=base;self.root=base.root;self.bank=pathlib.Path(bank).resolve()
        r=load(self.bank/'receipt.json')
        original=local(self.bank,'originals/Bag_of_coins.ogg')
        require(all(r.get(k)==v for k,v in PIN.items()) and r.get('path')=='originals/Bag_of_coins.ogg' and r.get('sha256')==sha(original),'Coin provenance mismatch')
        x=decode(original)
        entries=load(self.bank/'catalog.json')
        require(type(entries) is list and len(entries)==6 and len(r.get('cuts',[]))==6,'Invalid coin bank count')
        self.catalog=dict(base.catalog);self.sources=dict(base.sources)
        require(PIN['id'] not in self.sources,'Duplicate source id')
        self.sources[PIN['id']]=r;self.coin_ids=set()
        for e,cut,(i,start,gain,pcm) in zip(entries,r['cuts'],segments(x)):
            id='coin-pouch-'+str(i);path='derived/'+id+'.wav'
            expected=dict(id=id,path=path,creator=PIN['creator'],license=PIN['license'],sourceUrl=PIN['sourceUrl'],rightsEvidence='Author public-domain dedication, archived exact Ogg SHA1 and decoded excerpt frames',title='Recorded cloth coin pouch movement excerpt '+str(i),provenance=PIN['id'],tags=['coin-pouch','jingle'],redistribution=True)
            require(type(e) is dict and set(e)==set(expected)|{'sha256'} and all(e.get(k)==v for k,v in expected.items()) and id not in self.catalog,'Invalid coin catalog entry')
            p=local(self.bank,path);digest=sha(p)
            require(e['sha256']==digest and cut==dict(id=id,startFrame=start,endFrame=start+LENGTH,normalizationGain=gain,sha256=digest),'Coin cut receipt mismatch')
            with wave.open(str(p),'rb') as w:
                require((w.getnchannels(),w.getsampwidth(),w.getframerate(),w.getnframes())==(1,2,SR,LENGTH) and w.readframes(LENGTH)==pcm.tobytes(),'Coin derived PCM mismatch')
            self.catalog[id]=e;self.coin_ids.add(id)
    def contacts(self,material,interaction):return Pack.contacts(self,material,interaction)
    def zone(self,midi,velocity):return self.base.zone(midi,velocity)
    def sample_file(self,entry):
        return local(self.bank,entry['path']) if entry['id'] in self.coin_ids else self.base.sample_file(entry)

if __name__=='__main__':
    if len(sys.argv)==4 and sys.argv[1]=='prepare':
        prepare(sys.argv[2],sys.argv[3])
    elif len(sys.argv)==6 and sys.argv[1]=='author':
        request=pathlib.Path(sys.argv[4]);require(request.stat().st_size<=128*1024,'Request too large')
        bank=CoinPack(Pack(sys.argv[2]),sys.argv[3]);out=pathlib.Path(sys.argv[5]).resolve()
        require(not out.is_relative_to(bank.bank),'Output must be outside coin bank')
        compile_authoring(bank,load(request),out)
    else:raise SystemExit('Usage: coin_pack.py prepare ORIGINAL_OGG NEW_BANK | author FROZEN_PACK BANK REQUEST_JSON NEW_OUTPUT')
