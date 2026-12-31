import * as T from './three.js'
const {sin,cos,PI}=Math
// Attitudes are per beat: a listener need not share the expression of the speaker.
const cues={
  0:['angry','angry','shock','shock'],10:['sad','sad','angry'],21:['sad','shock','sad'],
  22:['angry','sad','angry'],30:['calm','sad','shock'],31:['sad','angry','sad'],
  38:['sad','shock','sad'],39:['sad','shock','sad'],40:['sad','sad'],
  43:['happy','calm','happy'],48:['calm','happy','shock'],53:['sad','calm','sad'],
  57:['angry','angry','shock'],58:['shock','angry','angry'],59:['sad','sad','calm'],
  84:['sad','sad','angry'],85:['sad','shock','sad'],86:['sad','sad','sad'],
  88:['shock','shock','sad'],89:['sad','sad','shock'],92:['shock','shock','shock']
}
export function direct(episode,line,who,text=''){
  const alarm=episode>=90&&episode<95
  const tender=episode===96||[10,22,31,38,39,40,41,52,53,54,57,58,59,84,85,86,87,88,89].includes(episode)
  const mood=cues[episode]?.[line]||(alarm?'shock':tender?'calm':/!/.test(text)?'shock':/\?/.test(text)?'calm':/прости|уход|одн[аи]|потер|боюсь/i.test(text)?'sad':'happy')
  const props=/ключ|двер[ьи]|замок/i.test(text)?'key':/письм|адрес|конверт|мама|печать|посылк|опись|список|договор|приказ/i.test(text)?'letter':null
  const side=who==='0'?-1:who==='1'?1:0
  return {mood,listen:alarm?'shock':tender||mood==='sad'?'sad':mood==='angry'?'shock':'calm',prop:props,side,tender,alarm,
    tight:(tender||episode%4===1)&&line>0&&side!==0,
    elevation:alarm?.28:episode%3===2?.235:.13}
}

export function sceneDetails(scene){
  const key=new T.Group(),letter=new T.Group()
  const metal=new T.MeshPhongMaterial({color:0xffb33a,shininess:50,specular:0xffd486})
  const paper=new T.MeshPhongMaterial({color:0xffedcc}),wax=new T.MeshPhongMaterial({color:0xbb260e})
  function add(root,geo,mat,x,y,z,a=0){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.z=a;m.castShadow=true;root.add(m)
    return m
  }
  add(key,new T.TorusGeometry(.095,.024,10,25),metal,-.16,0,0)
  add(key,new T.BoxGeometry(.32,.048,.045),metal,.068,0,0)
  for(const x of [.12,.21])add(key,new T.BoxGeometry(.045,.083,.043),metal,x,-.048,0)
  key.rotation.z=.33
  add(letter,new T.RoundedBoxGeometry(.49,.327,.043,1,.018),paper,0,0,0)
  for(const j of [-1,1])add(letter,new T.BoxGeometry(.246,.01,.009),metal,j*.102,.071,.025,j*.58)
  add(letter,new T.CylinderGeometry(.047,.049,.02,16),wax,0,-.006,.037).rotation.x=PI/2
  scene.add(key,letter)
  const dots=new Float32Array(480)
  for(let i=0;i<dots.length;i++)dots[i]=sin(5371.43*i)*7
  const g=new T.BufferGeometry(),pts=new T.BufferAttribute(dots,3)
  g.setAttribute('position',pts)
  const gust=new T.Points(g,new T.PointsMaterial({transparent:true,size:.045,opacity:.76,color:0xffe7b3,depthWrite:false}))
  scene.add(gust)
  return (cut,d,ch,t,grip)=>{
    key.visible=letter.visible=false
    if(cut&&d?.prop){
      const item=d.prop==='key'?key:letter
      item.visible=true
      // World-space contact with the moving inner edge of the pincer.
      const side=d.side>0?1:-1
      if(item===key)item.scale.x=-side
      grip.localToWorld(item.position.set(.112,.018,.289))
      item.rotation.y=side*.17+sin(t*2.1)*.075
      item.rotation.z=-side*(item===key?.36:.17)+.046*sin(t*3)
      const reach=item===key?.154:.196
      item.position.x-=side*reach*cos(item.rotation.z)
      item.position.y+=reach*sin(-side*item.rotation.z)+(item===letter?.07:0)
      item.position.z+=.029
    }
    gust.visible=cut||[3,4,6].includes(ch)
    if(gust.visible){
      const snowfall=ch===3
      gust.material.size=cut?.034:2.5
      gust.material.color.set(ch===4?0x88edff:snowfall?0xecf8ff:0xffe1a5)
      for(let i=0;i<pts.count;i++){
        const y=((i*3.715+t*(snowfall?.45:.19))%5)
        pts.setXYZ(i,sin(i*159.15)*6.2+.3*sin(t+i),snowfall?4.7-y:y-.24,(cut?-6:0)+7*cos(i*4.191))
      }
      pts.needsUpdate=true
    }
  }
}
