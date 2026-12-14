// Capture actual game playback. Serve the repository root on :8120.
// Uses the native resume format to install a controlled deployment, then
// presses the normal commit button. Only requestAnimationFrame time is stepped.
// Usage: node qa/astra-film.cjs archers /tmp/take
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const name=process.argv[2]||'archers',dest=process.argv[3]||'/tmp/astra-take';
const fps=24, takes={
 archers:[538,450,18,3,21],pikes:[533,450,27,3,30],swords:[500,450,49,5,20],close:[534,451,50,4,13],field:[500,450,3,0,28],
 remount:[529.5,445,52,11,23],foot:[533,440,44,7,30],shields:[459,450,51,1,15],combined:[501,480,10,1,21],mixed:[500,452,3,1,29],rout:[500,450,13,5,22]
};
(async()=>{
 const [x,y,k,start,end]=process.env.CAMERA?JSON.parse(process.env.CAMERA):takes[name];
 fs.mkdirSync(dest,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
  page.on('pageerror',e=>console.error(e));
  await page.addInitScript(()=>{
   const original=requestAnimationFrame;
   let pump,ts=1000;
   window.requestAnimationFrame=cb=>{
    if(cb.name!=='loop')return original(cb);
    pump=cb;
    return 0;
   };
   window.advanceFrame=(ms=0)=>pump(ts+=ms);
  });
  const key='pocket-works:banners-of-war:battle:1';
  await page.goto((process.env.URL_BASE||'http://127.0.0.1:8120')+'/apps/banners-of-war/');
  await page.evaluate(async({name,key,save})=>{
   if(save){localStorage.setItem(key,save);return}
   const {fixture}=await import('./astra/scenarios.mjs');
   const {before,orders,observer}=fixture(['close','remount'].includes(name)?'archers':name==='foot'?'infantry':name,name==='remount'?2:0);
   // A distant reserve on each side keeps the field open after the
   // first rout, so the camera can observe pursuit without changing rules.
   if(['archers','pikes','close','remount','foot'].includes(name)){
    for(const u of fixture('swords').before.units){
     u.x=u.side?850:150;u.y=200;u.id+=1;
     before.units.push(u);orders[u.id]={kind:'hold',path:[]};
    }
   }
   localStorage.setItem(key,JSON.stringify({state:before,orders,observer,format:5,phase:'plan',paletteAlt:false,historyGraph:{active:[],records:[],branches:[]}}));
  },{name,key,save:process.env.SAVE?fs.readFileSync(process.env.SAVE,'utf8'):null});
  await page.reload();
  await page.locator('#home-v6-native [data-page="Продолжить"]').click();
  await page.waitForTimeout(350);
  await page.evaluate(({x,y,k})=>{
   advanceFrame();
   const map=document.querySelector('#map'),{o,k:base,area}=map.paintedCamera,rect=map.getBoundingClientRect();
   const target={x:area.x+area.w*.5,y:area.y+area.h*.5};
   const ratio=k/base;
   const anchor=(p,t)=>(ratio*p-t)/(ratio-1);
   map.dispatchEvent(new WheelEvent('wheel',{clientX:rect.left+anchor(o.x+x*base,target.x),
    clientY:rect.top+anchor(o.y+y*base,target.y),deltaY:-1000*Math.log(ratio),cancelable:true}));
   advanceFrame();
   const speed=document.querySelector('#speed');
   speed.value='1';
   document.querySelector('#confirm').click();document.querySelector('#confirm').click();
  },{x,y,k});
  await page.waitForFunction(()=>document.querySelector('#phase').textContent==='Исполнение',null,{timeout:120000});
  await page.evaluate(start=>{advanceFrame();for(let i=0;i<start*10;i++)advanceFrame(100)},start);
  await page.waitForTimeout(900);
  console.log(name,await page.evaluate(()=>[document.querySelector('#map').paintedCamera,document.querySelector('#scrub').value]));
  for(let i=0;i<Math.floor((end-start)*fps);i++){
   const frame=await page.evaluate(({ms,hud})=>{
    advanceFrame(ms);
    return hud?null:document.querySelector('#map').toDataURL('image/jpeg',.93).split(',')[1];
   },{ms:i?1000/fps:0,hud:!!process.env.HUD});
   fs.writeFileSync(path.join(dest,String(i).padStart(4,'0')+'.jpg'),frame?Buffer.from(frame,'base64'):await page.screenshot({type:'jpeg',quality:93}));
   if(!i)await page.screenshot({path:path.join(dest,'interface.png')});
  }
  console.log('end',await page.locator('#scrub').inputValue());
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
