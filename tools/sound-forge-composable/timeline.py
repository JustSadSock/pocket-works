"""External request -> independent Manifest v2 operations -> sample-accurate timeline."""
import copy, pathlib,shutil,subprocess,sys
from source_pack import UniversalPack,ident
from author import compile_authoring,require,obj,arr,num,integer,load,put,SR
def compose(pack,request,out):
    obj(request,['version','duration','operations']);require(type(request['version']) is int and request['version']==1,'Unsupported composition')
    frames=round(num(request['duration'],.08,120,'timeline duration')*SR)
    out=pathlib.Path(out).resolve();require(not out.exists() and not out.is_relative_to(pack.root),'Invalid output')
    out.mkdir(parents=True);(out/'operations').mkdir()
    try:
        ops=[];ids=set()
        for op in arr(request['operations'],1,64,'operations'):
            obj(op,['id','stem','at','gain','request'])
            id=ident(op['id']);stem=ident(op['stem']);require(id not in ids,'Duplicate operation');ids.add(id)
            at=round(num(op['at'],0,frames/SR,'absolute operation start')*SR)
            gain=num(op['gain'],.01,2,'operation gain')
            require(op['request']['kind']=='acoustic','This composition compiler accepts acoustic operations')
            duration=num(op['request']['duration'],.08,12,'operation duration')
            require(at+round(duration*SR)<=frames,'Operation outside timeline')
            dest=out/'operations'/id;compile_authoring(pack,op['request'],dest)
            ops.append(dict(id=id,stem=stem,atFrame=at,gain=gain))
        put(out/'plan.json',dict(frames=frames,operations=ops));put(out/'request.json',request)
        subprocess.run(['node',str(pathlib.Path(__file__).with_name('mix.mjs')),str(out)],check=True)
    except Exception:
        shutil.rmtree(out);raise
if __name__=='__main__':
    if len(sys.argv)!=7:raise SystemExit('Usage: timeline.py TRUSTED_LOCK LOCK_SHA256 ARCHIVE_DIR NEW_PACK REQUEST_JSON NEW_OUTPUT')
    request=pathlib.Path(sys.argv[5]);require(request.stat().st_size<=512*1024,'Request too large')
    pack=UniversalPack(sys.argv[1],sys.argv[2],sys.argv[3],sys.argv[4])
    compose(pack,load(request),sys.argv[6])
