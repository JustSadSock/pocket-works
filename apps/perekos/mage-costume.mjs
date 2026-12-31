// Miniatures for the 24×32 Forge rig. Coordinates are measured from the pivot.
// The stamp sheet is built lazily and is owned by the current appearance only.
const skins={
 cat:['#fff0bd','#f7bc77','#bc6843','#fff0d2','#ec937d'],
 'black-cat':['#677487','#394255','#222637','#485364','#ad8099'],
 fox:['#ffbd66','#eb7836','#a2402f','#fff1d5','#ffbe98'],
 rabbit:['#fff9e9','#f5dbbf','#c28c7f','#fffbed','#ed968e'],
 frog:['#c8ed88','#8cca62','#44905e','#e1f3a4','#e8a56d']
};
const insignia={
 clay:'..t../.t.t./.t.t./t...t/ttttt', moss:'..t../.ttt./tt.tt/.ttt./..t..',
 ink:'.ttt./t...t/t...t/t...t/.ttt.', sun:'t.t.t/.ttt./tt.tt/.ttt./t.t.t',
 wave:'.t..t/t.tt./...../.t..t/t.tt.', ember:'..t../..tt./t.ttt/tt.tt/.ttt.',
 plum:'..t../ttttt/.ttt./.t.t./t...t',stone:'..t../.t.t./t.t.t/t.t.t/.ttt.'
};
const staffs={
 kindle:'...l./..gh./.gyhg/.ghyg/o.gg./.oto./..b..',
 cinder:'..t../.obo./obgbo/ogwgo/oghgo/.obo./..g..',
 wire:'a...a/ht.ht/oa.ao/.ata./.obo./..a..',
 coil:'..g../.gog./goago/gowog/.gog./..g..',
 pebble:'.ooo./owwmo/ommbb/obmbo/.ooo./..t..',
 slate:'..o../.owo./omwmo/obabo/obmbo/.obo./..b..'
};
const crests={
 kindle:'...g.../..gy.g./.ghyyg./gghhyg./.gyyg..',
 cinder:'.boooob./obmmmmbb/omdbbdmo/.bggggb.',
 wire:'a.....a/ha...ah/oa...ao/.aawaa.',
 coil:'..ggg../.ghthg./go...og/g..a..g',
 pebble:'..ooo../.owwmm./ommmmbb/obmbbbo',
 slate:'...o.../..omo../.omwmo./ombabmo/obmmmbo'
};
const hats={
 crown:'....g..../g..ghg..g/hgghahggh/.hgygygg./.ggggggg.',
 beret:'.....o.../...vvvv../.vvrrvvvo/ovvvvvvvo/.ooovvoo.',
 flower:'..w../.wfw./wfghw/.wfw./..w..',
 bascinet:'...omo.../..owwmo../..owmbo../.owmmmbo./ommbgbbbo',
 'quiet-chaos':'a...h...a/.ahavaha./..vvavv..',
 'stage-pin':'.g./gwg/.g.'
};
const hair={
 cat:'oo.../oho../ohpo./ofppo/ofsf./.of..',
 'black-cat':'o..../oo.../ofo../ofpo./ofppo/ofsf./.of..',
 rabbit:'.oo./ohfo/ohpo/ohpo/ofpo/ofpo/ofso/ofso/.oo.',
 fox:'oo..../ofo.../ofso../ofppo./ofppso/.offf./.osf..',
 frog:'.ooo./ohhfo/ohffo/ofsso'
};
const robes={
 tunic:['#70a4a4','#bfe1cd','#315663'],vest:['#437f80','#ffecca','#28485b'],
 mantle:['#b7546a','#ffce95','#623452'],spacesuit:['#8bbac6','#fcf9e4','#426577'],
 wedding:['#f7d9cc','#fffdef','#b6858a'],groom:['#40495d','#ffffec','#292f41'],
 tabard:['#b55347','#ffc768','#622c35'],'stage-hanbok':['#896cb0','#ffe0d8','#4e4673']
};
const sheets=new WeakMap();

function paint(c,look,colors,index,lift,blink,atlas){
 const type=['kindle','cinder','wire','coil','pebble','slate'][Math.floor(index/24)];
 const d=Math.floor(index/3)%8,walk=index%3===1,cast=index%3===2;
 const back=d>=5,side=d===0||d===4,quarter=d%2===1,turn=side?2:quarter?1:0;
 const m=look.mascot,animal=m?.animal,night=animal==='black-cat',frog=animal==='frog',fox=animal==='fox';
 const [coat,trim,shade]=robes[m?.clothes]||colors;
 const [shine,fur,shadow,muzzle,pink]=skins[animal]||['#ffe2b2','#d89865','#975346','#fff4bf','#eea373'];
 const P={o:'#101d28',b:'#323344',w:'#fff9df',l:'#ffe69e',g:'#e89336',y:'#ffcd60',a:'#55e0d6',
  m:'#82a4a5',v:'#8366a1',r:'#d5b0e4',h:shine,f:fur,s:shadow,u:muzzle,p:pink,c:coat,t:trim,d:shade};
 const box=(x,y,w,h,key)=>{c.fillStyle=P[key];c.fillRect(x,y,w,h)};
 function stamp(x,y,pattern,reverse=false){
  const rows=pattern.split('/');
  rows.forEach((row,i)=>{
   for(let j=0;j<row.length;j++)if(row[j]!=='.')box(x+(reverse?row.length-1-j:j),y+i,1,1,row[j]);
  });
 }
 // Keep Forge's footwork and pivot. A moving half-cape extends on the trailing side.
 c.save();c.translate(12,23);
 if(d===3||d===4||d===5)c.scale(-1,1);
 c.drawImage(atlas,index*24+8,26,9,4,-4,3,9,4);
 const flutter=cast||walk?2:lift;
 if(m&&!frog){
  if(fox)stamp(-12,-5-flutter,'..oo..../.ouuo.../ouuuo.../ouufoo../.offfo../.offffoo/..osfffs/...ossss/....oooo');
  else if(animal==='rabbit')stamp(-8,-1,'.oo./ohho/ohfo/.oo.');
  else stamp(-11,-3-flutter,'.ooo../ohfoo./ofoo../ofo.../osfooo/.osfff/..oooo');
 }
 stamp(-9,-6-flutter,'...ooooo./.otcccd../otccddo../..ddoo.../.oo......');
 stamp(-7,-7,'...ooooooo.../..otttccddo../.otcccdddcco./.occcdddddco./.oddcdobdodo./.obcddbbddbo./.odcddbbddbo./otccddbbdddco/otdddobbdddto/odddobbbodddo/ooooo...ooooo');
 if(!back){
  stamp(-4+turn,-6,'tccccdd/otcttdo/.ogogo./.coyod./.cdodd./.ggggg./.dbobd./.dbobd.');
 }else{
  stamp(-5,-7,'..tttttt../.tccccccdd/tccccccddd/tcccccdddd/tccccccddd/tccccccddd/tccccccddd/tcccccdddd/cttttttttd');
 }
 if(look.artCanvas&&look.source==='drawing'){
  box(-4,-6,9,9,'o');box(-3,-5,7,7,'t');c.drawImage(look.artCanvas,-3,-5,7,7);
 }else if(back)stamp(-3,-5,insignia[look.preset]||insignia.clay);
 stamp(-7,-5+(walk?1:0),'.oo./otco/ocdo/oto./obo./.o..');
 stamp(4,cast?-7:-5,cast?'..ooo/.otcc/ocddo/odoo.':'.oo../ocoo./odcco/ootto/..oo.');
 // A two-piece staff tilts towards the cast and rocks on the recovery frame.
 const grip=cast?-7:walk?-3:-4;
 box(7,grip,2,3,'o');box(6,grip-1,3,2,'d');box(6,grip,3,1,'t');
 for(let i=-2;i<9;i++){
  const x=8+(cast&&i>3?1:0);
  box(x-1,grip-i,3,1,'o');box(x,grip-i,1,1,i%4?'m':'g');
 }
 stamp(6,grip-1,'.oo/otu/otd/.oo');
 stamp(cast?7:6,grip-13-lift,staffs[type]);
 if(cast)stamp(8,grip-15-lift,'.w./waw/.w.');
 // Head planes turn independently of the clasp. Hat brims sit BETWEEN the ears.
 c.translate(0,(walk?1:0)-lift);
 if(m){
  for(const s of [-1,1]){
   const width=fox?6:animal==='rabbit'?4:5;
   const edge=animal==='rabbit'?6:fox?8:7;
   stamp(s<0?-edge:edge-width,animal==='rabbit'?-22:fox||night?-21:frog?-18:-20,hair[animal],s>0);
  }
  stamp(-7,-17,'....oooooo..../..ohhhhhhfoo../.ohhffffffsso./.ohffffffffso./ohffffffffffso/offfffffffffso/offfffffffffso/osffffffffffso/.osffffffffso./..osssssssso../....oooooo....');
  if(back){
   if(frog)stamp(-5,-14,'.h.....s./....h..../.s....h..');
   else if(animal!=='rabbit')stamp(-4,-16,'.s..s.s./.s..s.s./....s.../......../s......./ss.....s');
   stamp(-4,-10,'s......s/.ssssss.');
   if(quarter)stamp(4,-12,'fs./fuo/us./so.');
  }else{
   const eyes=turn===2?[3]:turn?[-1,4]:[-3,3],ey=frog?-16:-12,nx=side?5:quarter?2:0;
   if(frog){
    stamp(-5+turn,-13,'...s..s.../........../.o......o./.uoooooou./..uuuuuu..');
   }else if(fox){
    stamp(-6+turn,-12,'u..........u/uuuu....uuuu/.uuuuuuuuuu./..uuuuuuuu../....uuuu....');
   }else{
    stamp(-6+turn,-11,'uuu......uuu/.uuuuuuuuuu./..uuuuuuuu../....uuuu....');
    if(animal==='cat')stamp(-3+turn,-16,'s..s.s/...s..');
   }
   if(!frog){
    box(nx-1,-10,2,1,night||animal==='rabbit'?'p':'b');
    box(nx,-9,1,1,night?'m':'s');if(!side)box(nx-2,-9,1,1,night?'m':'s');
   }
   for(const x of eyes){
    if(m.face==='glasses'||(m.face==='monocle'&&x===eyes[0]))stamp(x-2,ey-2,'.ooo./owuuo/ouuuo/ouuuo/.ooo.');
    if(blink)box(x-1,ey,3,1,'o');
    else if(night||frog){
     box(x-1,ey-1,3,3,night?'y':'w');box(x,ey-1,1,2,'o');box(x-1,ey-1,1,1,'w');
    }else{
     box(x-1,ey-1,2,2,'o');box(x-1,ey-1,1,1,'w');
    }
    if(!side&&m.face==='stars')stamp(x+(x<=0?-3:0),ey,'.y./ygy/.y.');
    else if(!side&&m.face!=='glasses')box(x+(x<=0?-2:1),-11,1,1,night?'m':'p');
   }
   if(m.face==='glasses'&&!side)box(eyes[0]+2,ey,eyes[1]-eyes[0]-3,1,'o');
  }
  if(m.hat==='helmet')stamp(-8,-21,'.....aaaaaa...../...awwwwwwwwa.../..aw........wa../.aw...........a./.w............a./aw.............a/a..............a/a..............a/a..............a/a..............a/a..............a/.a............a./..a..........a../...ammmmmmmma.../....owwwwwwo....');
  else if(m.hat==='veil')stamp(-7,-19,'...wwwwwwww.../..w........w../.w..........w./w............w');
  else if(hats[m.hat])stamp(m.hat==='flower'?2:-4,frog?-22:-21,hats[m.hat]);
  if(m.accessory!=='none'&&m.accessory)stamp(-10,-10,'.a.a./accdo/owco./.ooo./..d..');
 }else{
  // Deep hood, warm slit eyes and six distinct school crests.
  stamp(-7,-18,'.....oooo...../...ottccdoo.../..otccccdddo../.otccccdddddo./.otccdddddddo./otccdddddddddo/occddddddddddo/ocddddddddddbo/otddddddddddbo/.ocddddddddbo./..otcdddddbo../...ooooooo....');
  if(!back){
   const x=-5+turn;
   stamp(x,-14,'..oooooo../.obbbbbbo./oboooooobo/oboooooobo/.oboooooo./..oooooo..');
   const eye=type==='wire'||type==='coil'?'a':'l';
   for(const i of side?[4]:[2,6])box(x+i,-11,2,blink?1:2,eye);
  }else stamp(-3,-15,'.td.../..td../...td./....d.');
  stamp(-4+turn,-21,crests[type]);
 }
 stamp(-5,-8,'.ttccccdd./.tccddddb./...obbo...');
 if(!back)stamp(-1+turn,-7,'ogo/gwg/.g.');
 c.restore();
}

// One 8-direction × 3-action sheet per class. Generate only poses actually seen.
export function costume(ctx,look,colors,index,k,x,y,atlas,time,still){
 const lift=!still&&Math.sin(time*3.6)>.45?1:0;
 const blink=!still&&time%4.7>4.55;
 const key=Math.floor(index/24)*8+lift*4+(blink?2:0)+(colors===look.colors?0:1);
 let bank=sheets.get(look);
 if(!bank){bank=new Map();sheets.set(look,bank)}
 if(!bank.has(key)){
  const canvas=document.createElement('canvas');
  canvas.width=24*8;canvas.height=32*3;
  bank.set(key,{canvas,painted:new Set()});
 }
 const {canvas,painted}=bank.get(key);
 const slot=index%24,sx=slot%8*24,sy=Math.floor(slot/8)*32;
 if(!painted.has(slot)){
  const c=canvas.getContext('2d');
  c.save();c.translate(sx,sy);c.beginPath();c.rect(0,0,24,32);c.clip();
  c.imageSmoothingEnabled=false;
  paint(c,look,colors,index,lift,blink,atlas);
  c.restore();painted.add(slot);
 }
 ctx.drawImage(canvas,sx,sy,24,32,x-12*k,y-23*k,24*k,32*k);
}
