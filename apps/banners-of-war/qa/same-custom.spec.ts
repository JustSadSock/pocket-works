import {test, expect} from '@playwright/test';

const SLOT='pocket-works:banners-of-war:battle:1';

test('Experimental uses the configured custom battle and keeps the Standard save',async({page})=>{
  test.setTimeout(120000);
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    const original=Worker.prototype.postMessage;
    const urls=new WeakMap<Worker,string>();
    const NativeWorker=Worker;
    window.Worker=new Proxy(NativeWorker,{construct(target,args){const worker=Reflect.construct(target,args) as Worker;urls.set(worker,new URL(String(args[0]),location.href).pathname);return worker;}});
    (window as any).__bannersQa={posts:[],rounds:[],workers:[],terrain:[]};
    Worker.prototype.postMessage=function(message,...args:any[]){
      const qa=(window as any).__bannersQa;
      const path=urls.get(this);
      const terrainWorker=path==='/apps/banners-of-war/research/adaptive-terrain/tile-worker.mjs'||path==='/apps/banners-of-war/research/adaptive-terrain/approved-tile-worker.mjs';
      if(terrainWorker&&((message?.type==='init'&&message.state?.terrain&&message.state?.bounds)|| (message?.type==='tile'&&message.tile?.id))&&!message?.before&&!message?.packet){
        qa.terrain.push({path,type:message.type});
      }else if(path==='/apps/banners-of-war/fighter-beta/pilot-round-worker.mjs'&&message?.packet?.before){
        const s=message.packet.before;
        qa.posts.push({seed:s.seed,custom:s.custom,terrain:s.terrain,units:s.units,objective:s.objective,difficulty:s.difficulty});
        this.addEventListener('message',event=>{
          const r=event.data?.round;
          qa.rounds.push({authority:r?.authority,code:r?.code??event.data?.error,actors:r?.trace?.actors?.length,tick:r?.continuation?.checkpoint?.tick});
        },{once:true});
      }else qa.workers.push(message?.before?.round??0);
      return (original as any).call(this,message,...args);
    };
  });
  const id=(name:string)=>page.locator('#'+name);
  const readStock=()=>page.evaluate(key=>localStorage.getItem(key),SLOT);
  const openPrep=()=>page.locator('#home-v6-native').getByRole('button',{name:'Настроить битву',exact:true}).click();
  const dialog=(name:string)=>page.locator('[data-prep-dialog="'+name+'"]');
  const close=(name:string)=>id(name).getByRole('button',{name:'Закрыть',exact:true}).press('Enter');
  const setup=async()=>{
    await openPrep();
    await id('prep-landscape-toggle').press('Enter');
    await page.getByRole('button',{name:'Сухая равнина',exact:true}).press('Enter');
    await id('difficulty').selectOption('recruit');
    await dialog('setup-map-options').press('Enter');
    await id('seed').fill('Native same match 49');
    await id('front').selectOption('close');
    await close('setup-map-options');
    await dialog('setup-command-options').press('Enter');
    await id('style').selectOption('defensive');
    await close('setup-command-options');
    for(const i of [0,1]){
      await page.locator('[data-prep-side="'+i+'"]').press('Enter');
      await id('compact').press('Enter');
      await dialog('prep-force-roster').press('Enter');
      await page.getByRole('button',{name:'Убрать Лёгкая конница',exact:true}).press('Enter');
      await page.getByRole('button',{name:i===0?/^Добавить Арбалет/i:/^Добавить Пикин/i}).press('Enter');
      await close('prep-force-roster');
      await dialog('prep-force-settings').press('Enter');
      await id('army-size').selectOption('0.75');
      await close('prep-force-settings');
    }
  };
  await page.goto('/apps/banners-of-war/?merlinPilot=1');
  await setup();
  await expect(id('astra-engine')).toHaveAttribute('aria-pressed','true');
  await id('foot-engine-standard').press('Enter');
  await expect(id('foot-engine-standard')).toHaveAttribute('aria-pressed','true');
  await expect(id('mounted-retinues')).toBeChecked();
  await id('mounted-retinues').uncheck();
  await id('start-prepared').press('Enter');
  await expect(id('phase')).toHaveText('Развёртывание');
  await id('confirm').press('Enter');
  await expect(id('phase')).toHaveText('Планирование');
  const original=(await readStock())!;
  const {seed,custom,terrain,units,objective,difficulty}=JSON.parse(original).state;
  expect(seed).toBe('Native same match 49');
  expect(units.map((u:{type:string})=>u.type)).toEqual(expect.arrayContaining(['crossbow','pike']));
  expect(units.filter((u:{type:string})=>u.type==='guard')).toHaveLength(0);

  await page.reload();
  await setup();
  await id('foot-engine-experimental').press('Enter');
  await expect(id('foot-engine-info')).toContainText('Те же настройки');
  await id('start-prepared').press('Enter');
  await expect(id('setup-preparation-validation')).toContainText('Отключите конные свиты');
  await expect(id('battle')).toBeHidden();
  expect(await readStock()).toBe(original);
  await id('mounted-retinues').uncheck();
  await id('start-prepared').press('Enter');
  await expect(id('phase')).toHaveText('Развёртывание');
  await id('confirm').press('Enter');
  await expect(id('phase')).toHaveText('Планирование');
  await id('confirm').press('Enter');
  await id('confirm').press('Enter');
  const readRound=()=>page.evaluate(()=>(window as any).__bannersQa.rounds[0]??null);
  await expect.poll(readRound,{timeout:55000}).toEqual({authority:true,code:undefined,actors:units.reduce((n:number,u:{n:number})=>n+u.n,0),tick:600});
  const readInputs=()=>page.evaluate(()=>(window as any).__bannersQa.posts[0]);
  expect(await readInputs()).toEqual({seed,custom,terrain,units,objective,difficulty});
  expect(await page.evaluate(()=>(window as any).__bannersQa.workers)).toEqual([]);
  expect(await page.evaluate(()=>(window as any).__bannersQa.terrain.some((m:any)=>m.path.endsWith('/tile-worker.mjs')&&m.type==='init'))).toBe(true);
  expect(await page.evaluate(()=>(window as any).__bannersQa.posts.length)).toBe(1);
  await expect(id('map')).toHaveAttribute('data-foot-training-actors',/^[1-9][0-9]*$/,{timeout:25000});
  await id('skip').press('Enter');
  await expect(id('phase')).toHaveText('Планирование');
  await id('replay').press('Enter');
  await expect(id('scrub')).toBeVisible();
  await id('scrub').press('Home');
  await expect(id('scrub')).toHaveValue('0');
  await id('skip').press('Enter');
  await expect(id('phase')).toHaveText('Планирование');
  await id('atlas-battle-menu').press('Enter');
  await id('home').press('Enter');
  await expect(page.locator('#home-v6-native').getByRole('button',{name:'Продолжить',exact:true})).toBeVisible();
  await page.locator('#home-v6-native').getByRole('button',{name:'Продолжить',exact:true}).press('Enter');
  await expect(id('phase')).toHaveText('Планирование');
  expect(await readStock()).toBe(original);
  expect(errors).toEqual([]);
});
