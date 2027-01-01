// A chart printed from the current save, including the mechanisms' live
// connections. The vanes give away their readings only after a visit.
const {PI,min,max,hypot}=Math,tau=PI*2
const ink='#143b4c',paper='#fff4cf',brass='#ffb949',mint='#26b888'
const dyes=['#cd371e','#0864c0','#eb970d','#078a76']
const tile={wood:'#ecb878',ruin:'#ffdfac',rock:'#ddd2c4',ice:'#b2e7ff',garden:'#b4d78a',
  sand:'#fbe19c',sink:'#ce9f77',lift:'#fcc16c',bridge:'#ffecba',finish:'#fff3d5',start:'#ffeec3'}

export function harbourMap(sim){
  const chart=document.createElement('canvas')
  chart.width=990;chart.height=900;chart.className='harbour-map'
  chart.setAttribute('role','img')
  chart.setAttribute('aria-label',sim.bay.title+' · Карта причалов и парных механизмов')
  const c=chart.getContext('2d')
  c.scale(3,3);c.lineCap='round';c.lineJoin='round'
  const {land,bay:{nodes}}=sim
  const sx=min(...land.map(a=>a.x-a.w*.5)),ex=max(...land.map(a=>a.x+a.w*.5))
  const sz=min(...land.map(a=>a.z-a.d*.5)),ez=max(...land.map(a=>a.z+a.d*.5))
  const k=min(293/(ex-sx),257/(ez-sz))
  const x=a=>165+(a.x-(sx+ex)*.5)*k
  const y=a=>150+(a.z-(sz+ez)*.5)*k
  const draw=(fill,stroke,w=1)=>{
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
  }
  function circle(u,v,r,...style){
    c.beginPath();c.arc(u,v,r,0,tau);draw(...style)
  }
  function box(u,v,w,h,r,...style){
    c.beginPath();c.roundRect(u-w/2,v-h/2,w,h,r);draw(...style)
  }
  function stroke(path,color,w=1){
    c.beginPath()
    for(const [u,v] of path)c.lineTo(u,v)
    draw(null,color,w)
  }
  function cut(d,fill,outline,w=1){
    const shape=new Path2D(d)
    if(fill){c.fillStyle=fill;c.fill(shape)}
    if(outline){c.strokeStyle=outline;c.lineWidth=w;c.stroke(shape)}
  }
  const sea=c.createLinearGradient(0,0,63,295)
  sea.addColorStop(0,'#4c999d');sea.addColorStop(1,'#155968')
  box(165,150,327,297,12,sea,ink,2)
  box(165,150,317,287,8,null,'#f8d18c',1.2)
  for(let i=15;i<322;i+=25)stroke([[i,7],[i,293]],'#ffeab81d')
  for(let j=15;j<292;j+=25)stroke([[7,j],[323,j]],'#ffeab81d')
  for(let i=0;i<120;i++){
    const u=14+i*97%296,v=14+i*73%270
    stroke([[u-3,v],[u,v-1.4],[u+3,v],[u+6,v-1.3]],'#cbfffa33')
  }
  c.save();c.translate(35,35)
  circle(0,0,16,null,'#ffdeb79e')
  for(let j=0;j<8;j++){
    c.rotate(PI/4)
    cut('M-3 0L0 -21L3 0Z',j%2?paper:'#b7ddd4')
    cut('M0 0V-21L3 0Z',j===7?'#fa622c':'#296678')
  }
  circle(0,0,3,brass,ink);c.restore()

  function island(a){
    const u=x(a),v=y(a),w=a.w*k,h=a.d*k,r=a.alley?1.5:min(5,w*.14,h*.14)
    if(a.kind==='bridge'&&!a.active){
      c.setLineDash([3,3]);box(u,v,w,h,r,'#14374470','#ffe7ab',1.4);c.setLineDash([])
      return
    }
    const depth=a.alley?1:1.5+max(0,a.y)*.63
    box(u,v+depth+1,w+1,h+1,r,'#183b4780')
    box(u,v+depth,w,h,r,'#96613b',ink,1.2)
    box(u,v,w,h,r,tile[a.kind]||paper,ink,1.15)
    c.save();c.clip()
    if(a.kind==='ice'){
      for(let i=-h;i<w;i+=8)stroke([[u-w/2+i,v+h/2],[u-w/2+i+h,v-h/2]],'#ffffff86',1.6)
    }else if(a.kind==='garden'){
      for(let j=-h*.4;j<h*.4;j+=7)for(let i=-w*.34;i<w*.46;i+=8)
        stroke([[u+i-2,v+j],[u+i,v+j+2],[u+i+2,v+j-1]],'#57804467')
    }else if(['wood','bridge','lift'].includes(a.kind)){
      for(let j=4;j<h;j+=5)stroke([[u-w/2,v-h/2+j],[u+w/2,v-h/2+j]],'#97634175')
    }else if(a.kind==='sink'){
      stroke([[u,v-h/2],[u-3,v-5],[u+2,v],[u-4,v+4],[u,v+h/2]],'#694627',1.8)
    }
    if(min(w,h)>10)box(u,v,w-3,h-3,r,null,'#fff9dfb3',1.2)
    c.restore()
    if(a.kind==='finish'){
      for(const s of [-1,1]){
        c.save();c.translate(u+7*s,v+3);c.scale(s,1)
        stroke([[0,-9],[0,3]],ink,1.9)
        cut('M0 -10H9L6 -7L9 -4H0Z',dyes[s<0?0:1],ink,.7)
        c.restore()
      }
    }
  }
  for(const a of land)if(a.alley)island(a)
  for(const a of land)if(!a.alley)island(a)

  function link(from,to,tint,offset){
    if(!to||from.done)return
    const u=x(from),v=y(from),a=x(to),b=y(to)
    const gap=max(1,hypot(a-u,b-v)),d=offset*min(26,gap*.21)/gap
    c.save()
    c.beginPath();c.moveTo(u,v)
    c.quadraticCurveTo((a+u)*.5+(v-b)*d,(v+b)*.5+(a-u)*d,a,b)
    c.setLineDash([4,5]);draw(null,'#fffae5df',4.5);draw(null,tint,2.35)
    c.restore()
  }
  for(const m of nodes){
    if(m.kind==='bell')link(m,nodes[m.pad],dyes[m.color],-.86)
    if(m.kind==='dial')link(m,nodes[m.clue],dyes[m.color],1)
    if(m.kind==='wheel'&&m.car>=0)link(m,land[m.car],dyes[m.color],-.77)
    if(m.twin!=null&&nodes[m.twin].x>m.x)link(m,nodes[m.twin],paper,1)
  }

  function badge(n){
    const shade=dyes[n.color],face=n.color===2?ink:paper
    const ok=n.done&&n.kind!=='clue'
    if(n.kind==='snare'&&n.done)return
    c.save();c.translate(x(n),y(n))
    if(n.kind==='snare'){
      const r=max(5,n.radius*k)
      circle(0,0,r,n.hot?'#bc2126':'#ffebc2','#bd2618',1.4)
      for(let i=0;i<8;i++){
        c.rotate(PI/4)
        cut('M-2 -'+r+'h4l-2 3Z',n.hot?paper:'#ca3124')
      }
      circle(0,0,2,n.hot?paper:'#ca3124')
    }else{
      if(n.on&&!n.done)circle(0,0,13,'#9dffd6',ink,.85)
      if(n.kind==='clue')cut('M-10 -10H10V6L0 12L-10 6Z',shade,ink,1.5)
      else circle(0,0,10.5,ok?mint:shade,ink,1.55)
      if(n.kind!=='clue')circle(0,0,8.9,null,paper,.8)
      if(ok)stroke([[-5,0],[-1,4],[6,-4]],paper,2.55)
      else if(n.kind==='gate'){
        cut('M-4 -1V-3A4 4 0 0 1 4 -3V-1',null,ink,2.5)
        box(0,2,11,8,1.5,ink);circle(0,2,1,brass)
      }else if(n.kind==='clue'&&!n.on){
        stroke([[-4,-6],[-4,6]],face,1.7)
        cut('M-4 -6H6L3 -3L6 0H-4Z',face)
      }else if(n.kind==='dial'||n.kind==='clue'){
        c.rotate(n.dir*PI/2)
        cut('M-6 1L0 -7L6 1L2 -1V6H-2V-1Z',face)
      }else if(n.kind==='pad'){
        circle(0,-5,1.55,null,face,1.5)
        stroke([[0,-3.5],[0,6]],face,1.7)
        stroke([[-3,-1],[3,-1]],face,1.7)
        stroke([[-5,1],[-4,4],[0,6],[4,4],[5,1]],face,1.9)
      }else if(n.kind==='bell'){
        cut('M-6 3Q-4 1 -4 -2Q-4 -6 0 -6Q4 -6 4 -2Q4 1 6 3Z',face)
        circle(0,5,1.51,face)
      }else if(n.kind==='wheel'){
        c.scale(n.sign,1)
        c.beginPath();c.arc(0,0,5,-.07*PI,1.49*PI);draw(null,face,2)
        cut('M-1 -8L4 -5L-1 -2Z',face)
        if(n.progress){c.beginPath();c.arc(0,0,11,-PI/2,tau*n.progress-PI/2);draw(null,'#60fddb',2)}
      }else if(n.kind==='lift'){
        stroke([[-5,0],[0,-5],[5,0]],face,2)
        stroke([[-5,5],[0,0],[5,5]],face,2)
      }
    }
    c.restore()
  }
  const marks=[]
  for(const n of nodes){
    marks.push([x(n),y(n)])
    if(n.kind==='wheel'&&n.car>=0)badge({...land[n.car],color:n.color})
    badge(n)
    if(n.also!=null&&!n.done){
      const tint=dyes[nodes[n.also].color]
      circle(x(n)+8,y(n)+7,4.7,tint,ink,1.2)
      circle(x(n)+8,y(n)+7,2,paper)
    }
  }
  const active=sim.bay.rings?.find(r=>!r.done)
  if(active){
    marks.push([x(active),y(active)])
    const [left,right]=sim.players
    stroke([[x(left),y(left)],[x(right),y(right)]],'#ffffffaa',2)
    circle((x(left)+x(right))/2,(y(left)+y(right))/2,3.6,paper,ink,1.2)
    c.save();c.translate(x(active),y(active));c.rotate(active.angle)
    circle(0,0,11,'#19374c66',paper,3.5);circle(0,0,11,null,brass,2.25)
    stroke([[-15,0],[15,0]],ink,4.5);stroke([[-15,0],[15,0]],paper,2.3)
    c.restore()
  }

  for(const [i,p] of sim.players.entries()){
    const u=x(p),v=y(p),side=i?1:-1
    // Keep both colours legible even on the same turning plate.
    let dx=side*10,dy=-18,best=-1
    for(const [a,b] of [[10,-18],[18,-9],[18,9],[10,18],[-10,-18],[-18,-9],[-18,9],[-10,18]]){
      const px=u+a*side,py=v+b
      if(px<15||px>315||py<15||py>285)continue
      const clearance=min(19,...marks.map(([mx,my])=>hypot(px-mx,py-my)))
      if(clearance>best){dx=side*a;dy=b;best=clearance}
    }
    marks.push([u+dx,v+dy])
    stroke([[u,v],[u+dx,v+dy]],ink,3.5)
    stroke([[u,v],[u+dx,v+dy]],paper,1.5)
    circle(u,v,2.8,dyes[i],ink,1)
    c.save();c.translate(u+dx,v+dy)
    circle(0,0,8.6,dyes[i],ink,1.5);circle(0,0,7.4,null,paper,.9)
    if(i)cut('M-5 -3L0 1L5 -3V3H-5Z M-4 -3H4L0 0Z',paper)
    else{circle(0,0,4.4,paper);circle(1,0,3,dyes[0]);circle(1,1,1.4,paper)}
    c.restore()
  }
  return chart
}
