// Durable, game-independent sequence authority layered over EventLedger.
const validInteger=(v,min=1)=>Number.isSafeInteger(v)&&v>=min;
const validActor=v=>typeof v==='string'&&/^[a-zA-Z0-9:_-]{1,64}$/.test(v)&&!['__proto__','constructor','prototype'].includes(v);
export class EventAuthority{
 constructor({ledger,read,write,actor,lineage,maxActors=64}){
  if(!ledger||typeof read!=='function'||typeof write!=='function'||!validActor(actor)||typeof lineage!=='string'||!lineage||lineage.length>512||!validInteger(maxActors)||maxActors>64)throw Error('authority config');
  this.ledger=ledger;this.read=read;this.write=write;this.actor=actor;
  const raw=read(),s=raw===null?{version:1,actors:{}}:JSON.parse(raw);
  if(s.version!==1||!s.actors||Array.isArray(s.actors)||Object.keys(s.actors).length>maxActors)throw Error('Invalid authority journal');
  let entry=s.actors[actor];
  if(!entry){
   if(Object.keys(s.actors).length>=maxActors)throw Error('Authority capacity');
   const generation=ledger.spawn(actor);
   entry={generation,nextSequence:1,lineage,seen:[]};s.actors[actor]=entry;write(JSON.stringify(s));
  }else{
   if(!validInteger(entry.generation)||!validInteger(entry.nextSequence)||entry.lineage!==lineage||!Array.isArray(entry.seen)||entry.seen.length>256||entry.seen.some(x=>typeof x!=='string'||x.length>512))throw Error('Invalid actor authority');
   if(!ledger.live(actor,entry.generation))throw Error('Actor journal missing or stale');
  }
  this.state=s;this.entry=entry;this.lineage=lineage;
 }
 issue(key,{dedupe=false}={}){
  if(dedupe){const token=String(key??'');if(!token||token.length>512)throw Error('Invalid semantic event key');if(this.entry.seen.includes(token))return null;this.entry.seen.push(token);if(this.entry.seen.length>256)this.entry.seen.shift()}
  const sequence=this.entry.nextSequence;if(!validInteger(sequence)||sequence>=Number.MAX_SAFE_INTEGER)throw Error('Event sequence exhausted');
  this.entry.nextSequence=sequence+1;this.write(JSON.stringify(this.state));
  return {actor:this.actor,generation:this.entry.generation,sequence};
 }
 get stats(){return {actor:this.actor,generation:this.entry.generation,nextSequence:this.entry.nextSequence,seenKeys:this.entry.seen.length,lineage:this.lineage}}
}
