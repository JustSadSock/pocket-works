import * as T from './three.js'
import {tau,clamp,smooth,mix,silver,brass,leather,trim,cuff,dried,Skin,pleats,trousers} from './rig.js'
const { sin, cos, abs, PI, max, min } = Math

function face(m,v,head,jaw,alt) {
  const skin=(alt?[0x92846d,0xb09c88,0x989785]:[0xb09d84,0xab937c,0xaba797])[v];
  const bruise=0x66443f;
  const profile=[
    [1.510,.002,.002, .003,.059],[1.519,.034,.044, .003,.057],
    [1.529,.047,.054,-.003,.05],[1.541,.055,.06,-.004,.043],
    [1.551,.061,.066,-.003,.034],[1.56,.064,.072,-.002,.029],
    [1.574,.065,.08,-.001,.025],[1.58,.066,.083,0,.024],
    [1.589,.067,.087,0,.019],[1.599,.069,.089,0,.016],
    [1.604,.071,.091,0,.015],[1.61,.073,.094,0,.014],
    [1.617,.077,.095,0,.011],[1.622,.08,.096,0,.008],
    [1.629,.08,.096,0,.006],[1.634,.08,.095,0,.005],
    [1.639,.08,.094,0,.004],[1.644,.08,.095,0,.004],
    [1.649,.08,.097,0,.005],[1.654,.081,.098,0,.006],
    [1.66,.082,.101,0,.006],[1.669,.082,.102,0,.006],
    [1.682,.083,.101,0,.005],[1.697,.082,.099,0,.003],
    [1.715,.079,.094,0,.002],[1.736,.069,.081,0,0],
    [1.755,.052,.063,0,0],[1.767,.028,.037,0,0],[1.77,0,0]
  ];
  const bell=(n,r)=>Math.exp(-(n*n)/(r*r));
  m.loft(skin,profile,60,(p,a,j)=>{
    const x=abs(p.x), y=p.y;
    m.bind(head,jaw,smooth((1.571+.007*abs(sin(a))-y)/.018)*smooth((cos(a)+.45)/.8))
    if(v===0)p.x*=1.025
    if(v===1&&y<1.61)p.x*=.98
    if (cos(a)>.02) {
      const cheek=bell(x-.044,.023);
      const hollow=bell(x-.032,.021)*bell(y-1.639,.013);
      const ridge=bell(x-.032,.025)*bell(y-1.657-x*.096,.006);
      const temple=bell(x-.068,.012)*bell(y-1.648,.033);
      const bridge=bell(x,.009+bell(y-1.606,.014)*.007);
      const nostril=bell(x-.014,.005)*bell(y-1.601,.006);
      const smear=bell(p.x+.011-.004*sin(y*93),.02)*bell(y-1.537,.024);
      const split=bell(x-.017-(1.605-y)*.43,.005)*bell(y-1.588,.021);
      const mouth=bell(x,.027)*bell(y-1.563,.016);
      p.z+=cheek*(.009*bell(y-1.617,.011)-.015*bell(y-1.576,.029))
        -.008*hollow+.005*ridge-.009*temple-.004*split-.019*mouth
        +bridge*(.022*bell(y-1.608,.013)+.013*bell(y-1.631,.023))+.004*nostril;
      p.f*=1-.19*temple-.72*hollow+.07*ridge-.25*split-.4*mouth;
      if (hollow>.24||split>.57) p.col=bruise;

      if(smear>.36+.16*cos(a*27)||mouth>.55)p.col=0x592f28;
      if(v===2&&x<.028&&y>1.61&&y<1.685)p.f*=.87;
      if (v===2 && p.x<0 && x>.04+.007*cos(j*2.2) && y<1.651 && y>1.552) p.col=bruise;
      if (v===0 && y<1.583+.014*sin(a*9+.3*j) && abs(p.x)>.021) p.f*=.44;
      if (v===1 && y<1.643 && y>1.593 && p.x>.02 && p.x<.035+.005*sin(j)) p.col=dried;
    }
    p.f*=.95+.077*sin(7*a+j*1.37)+.113*cos(a*11-j*.72);
    if(v===0||alt){
      const jawLine=1.532+.044*smooth((x-.023)/.028)
      if(y<jawLine+.008*sin(a*22+j*1.145)&&cos(a)>.08)p.col=0x4e4239
    }
  });
  // Upper eyelids and brows follow the brow ridge, with a separate lower jaw
  // weighted across the cheeks so the bite also moves chin, lip and lower teeth.
  m.bind(head)
  m.loft(skin,[
    [1.597,.005,.005,0,.112,.45],[1.6,.012,.008,0,.115,.71],
    [1.606,.013,.013,0,.114],[1.611,.011,.011,0,.115],
    [1.626,.007,.012,0,.104],[1.645,.007,.01,0,.096],[1.657,0,0,0,.094]
  ],12)
  for(const s of [-1,1]){
    m.bind(head)
    m.oval(skin,.079*s,1.617,-.002,.013,.029,.015,10,7,-s*.14)
    m.oval(bruise,.086*s,1.619,.006,.006,.015,.008,8,5)
    const ex=.032*s, ey=1.639+(v===2&&s<0?-.002:0)
    const narrow=v===1&&s>0?.37:v===2&&s<0?.5:1
    const iris=[0x736e56,0xab9985,0x706e65][v]
    // Almond-shaped orbit, cornea recessed beneath the upper lid.
    for(let j=0;j<11;j++){
      const arc=k=>{
        const u=k/11, q=sin(PI*u), t=u*2-1
        return [ex+s*t*.015,ey+.0018*t,.0895-.0068*t-.0046*t*t,q]
      }
      const [x,y,z,q]=arc(j),[X,Y,Z,Q]=arc(j+1)
      const top=y+.0055*q*narrow,bot=y-.0043*q*narrow
      const T=Y+.0055*Q*narrow,B=Y-.0043*Q*narrow
      m.patch(0x9c9888,[[x,bot,z],[X,B,Z],[X,T,Z],[x,top,z]])
      m.patch(0x664943,[[x,top,z+.0004],[X,T,Z+.0004],[X,T+.007*Q,Z+.0015],[x,top+.007*q,z+.0015]])
      m.patch(0x87645a,[[x,bot,z],[X,B,Z],[X,B-.006*Q,Z+.0008],[x,bot-.006*q,z+.0008]])
      m.cord(0x271b1a,[x,top,z+.001],[X,T,Z+.001],.0009,.0009,4)
      m.cord(0x442e27,[x,y+.012+q*.004,z+.007],[X,Y+.012+Q*.004,Z+.007],.0025-.0014*j/11,.0024-.0014*j/11,5)
    }
    m.oval(iris,ex-s*.001,ey,.0904,.0046,.0046*narrow,.0018,11,6)
    m.oval(0x352e27,ex-s*.001,ey,.0922,.0019,.0022*narrow,.0007,8,4)
    m.oval(0xe8e2d3,ex-s*.001+.0008,ey+.0013*narrow,.0929,.00065,.0007,.0003,6,3)
    m.oval(skin,.012*s,1.602,.112,.007,.0055,.008,9,5)
    m.oval(0x36231e,.011*s,1.599,.118,.003,.0017,.002,8,5)
    // Broken capillaries and shallow branching fissures.
    for(let i=0;i<3;i++){
      const x=s*(.021+i*.007),y=1.632-.002*i,z=[.094,.092,.09][i]
      const p=[x,y,z],q=[x+s*.004,y-.009,z+.004],r=[x+s*.002,y-.016,z+.004]
      m.cord(bruise,p,q,.0008,.0006,4);m.cord(bruise,q,r,.0006,.0002,4)
    }
  }
  const teeth=0x9a8768
  for(let k=0;k<16;k++){
    const arc=i=>{
      const t=i/8-1,h=1-t*t
      return [t*.026-.002,1.562+.009*h-t*.002,1.559-.006*h-t*.002,.101-.009*t*t]
    }
    const [x,y,b,z]=arc(k),[X,Y,B,Z]=arc(k+1)
    const i=m.p.length/3
    m.bind(jaw)
    m.point(x,b,z,0x210f10);m.point(X,B,Z,0x210f10)
    m.cord(0x502929,[x,b,z+.0015],[X,B,Z+.0015],.0024,.0024,6)
    m.bind(head)
    const h=m.point(x,y,z,0x1e1314)
    m.point(X,Y,Z,0x1e1314)
    m.indices.push(i,i+1,h,i+1,h+1,h)
    m.cord(0x502d26,[x,y,z+.001],[X,Y,Z+.001],.0019,.0019,6)
  }
  for(let i=-3;i<4;i++){
    const x=.0054*i-.002, z=.101-.00038*i*i
    if(i!==2||v===0){
      m.bind(head)
      m.oval(teeth,x,1.569-i*.0004-.0006*i*i,z+.0001,.0028,.0035,.0017,7,4)
    }
    if(i===-2&&v===1)continue
    m.bind(jaw)
    m.oval(0x94846c,x,1.554+.0005*i*i,z,.0026,.0028,.0014,7,4)
  }
  if(v===0||alt){
    m.bind(jaw)
    for(let i=0;i<38;i++){
      const a=(i-18.5)*.052,x=.046*sin(a),z=.054+.044*cos(a),y=1.541-.015*cos(a)+.002*sin(8*i)
      m.cord(i%4?0x423831:0x61564a,[x,y+.017,z-.003],[x-.002,y-.01-.006*sin(i*2),z-.007],.0042,.00015,4)
    }
  }
  m.bind(head)
  if(v===1) {
    const wool=alt?0x744e33:0x3c433f
    m.loft(wool,[[1.651,.09,.109,0,.001,.6],[1.655,.092,.111],
      [1.691,.093,.113],[1.694,.088,.109,0,0,.52],[1.728,.085,.103],
      [1.771,.064,.08,0,-.017],[1.786,0,0,0,-.029]],64,(p,a)=>{
      p.y+=.018*cos(a)*clamp((1.78-p.y)/.104);p.f*=.93+.21*cos(32*a)
    })
    for(let i=0;i<48;i++){
      const a=i*tau/48,b=a+tau/48
      m.cord(0x292727,[.092*sin(a),1.657+.018*cos(a),.112*cos(a)],
        [.092*sin(b),1.657+.018*cos(b),.112*cos(b)],.0018,.0018,5)
    }
    m.patch(0x756d5c,[[.024,1.677,.109],[.045,1.676,.1],[.045,1.698,.101],[.024,1.699,.11]])
  } else {
    const hair=alt?0x41362e:v===0?0x392e28:0x62594b
    const length=v===2?.037:0
    m.loft(hair,[[1.63,.085,.104],[1.669,.088,.105],[1.717,.086,.102],
      [1.754,.07,.085],[1.771,.048,.058],[1.778,0,0]],44,(p,a,j)=>{
      const front=max(0,cos(a)),line=.078*cos(a)-length*max(0,-cos(a))
      p.y+=min(1-j*.15,(1.778-p.y)/.125)*(line+.015*sin(3*a+v)+front*(v===2?.047:.004))
      p.x+=.012*max(0,.9-abs(j-3)*.35)
      p.f*=.88+.23*cos(a*13+j)
    })
    // The crown follows the skull through the hairline at the temples.
    m.loft(hair,[[1.632,.085,.104],[1.697,.088,.107],[1.719,.085,.102],
      [1.74,.075,.089],[1.76,.056,.07],[1.772,.032,.043],[1.778,0,0]],36,(p,a,j)=>{
        p.y+=max(0,1-j*.47)*(.071*cos(a)+.008*sin(a*5)-.008*max(0,-cos(a)))
        p.f*=.86+.14*cos(a*13+j)
      })
    for(let i=0;i<82;i++){
      const a=i*tau/82,b=a-.21-.08*cos(i*3),c=b-.18,w=v===2?.058:.029
      const y=1.643+.063*cos(c)+.017*sin(3*c+v)-length*max(0,-cos(c))+(v===2?.048:0)*max(0,cos(c))
      const color=i%5?hair:v===2?0x827d72:0x493e35
      const from=[.069*sin(a)+.01,1.749+.007*sin(i),.083*cos(a)]
      const mid=[.086*sin(b)+.004,1.694+.031*cos(c)+(v===2?.031:0)*max(0,cos(c)),.096*cos(b)]
      const end=[.084*sin(c),y-w*.38*(1+sin(i*4)),(v===2?.092:.102)*cos(c)]
      m.cord(color,from,mid,.0043,.0048,4)
      m.cord(color,mid,end,.0048,.0002,4)
    }
  }
}

function arm(m,spine,v,s,coat) {
  const shoulder=m.bone('Shoulder'+s,spine,.189*s,1.408,0);
  const elbow=m.bone('Elbow'+s,shoulder,.261*s,1.099,-.029);
  const hand=m.bone('Wrist'+s,elbow,.266*s,.838,.009);
  const rows=[
    [.805,.05,.053,s*.268,.017,.43],[.852,.052,.056,s*.265,.013,.73],
    [.868,.063,.066,s*.265,.005],[.911,.06,.063,s*.266,.004,.77],
    [.94,.069,.071,s*.266,0],[1.027,.065,.069,s*.265,-.016],
    [1.077,.071,.076,s*.264,-.021],[1.095,.059,.064,s*.261,-.026,.72],
    [1.122,.076,.075,s*.26,-.029],[1.146,.067,.073,s*.257,-.023,.7],
    [1.174,.076,.081,s*.251,-.025],[1.292,.074,.081,s*.231,-.009],
    [1.392,.085,.099,s*.21,0],[1.439,.075,.081,s*.195,0],
    [1.476,.057,.064,s*.181,0],[1.483,0,0,s*.165,0]
  ];
  m.loft(coat,rows,22,(p,a,j)=>{
    m.bind(elbow,shoulder,smooth((p.y-1.044)/.13));
    pleats(p,a,j,s,1.16);
    if(j<2) p.col=trim;
    p.f*=.97+.11*cos(a*13+j*.65)+.087*sin(7*a+j*5)
    if((s<0&&j<=5&&cos(a*3-j*.47)>.15)||(s>0&&j<2)) p.col=dried;
  });
  // Cinched cuffs sit on the forearm; a wrinkled reinforced elbow seam
  // follows the blend weights used by the sleeve itself.
  m.bind(spine,shoulder,.33)
  m.oval(coat,.157*s,1.413,-.007,.109,.084,.112,18,9,-s*.24)
  m.bind(elbow)
  m.loft(trim,[[.806,.052,.054],[.814,.054,.055],[.833,.055,.056],[.836,.05,.051]],16,(p,a,j)=>{
    p.x+=s*.268;p.z+=.015;p.f*=.85+.12*cos(7*a)
  })
  m.bind(shoulder)
  const runner=coat===0x58603f
  if(runner) {
    // A paired stripe of dirty tape carries all the way around each sleeve.
    m.loft(0xddd5bf,[[1.26,.081,.085],[1.266,.08,.086],[1.292,.08,.086]],24,(p,a,j)=>{
      p.x+=s*(.239-.003*j);p.z-=.012;p.y+=.009*cos(a)+.004*sin(4*a)
      p.f*=.91+.13*sin(8*a+j)
    })
  }
  const band=v===2?0xada578:runner?0xddd5bf:coat
  m.loft(band,[[1.191,.082,.086,0,0,.49],[1.196,.081,.087],[1.238,.081,.088],[1.241,.08,.086,0,0,.52]],20,(p,a,j)=>{
    p.z-=.016;p.x+=s*(.25-.003*j);p.y+=.009*cos(a)+.004*sin(4*a)
    p.f*=.89+.067*sin(8*a+j)
  })
  m.bind(hand);
  const skin=s===1?0x8c7565:0x764735;
  m.loft(skin,[[.721,.022,.033,.268*s,.026,.63],[.751,.024,.044,.267*s,.025],
    [.791,.021,.04,.265*s,.022],[.82,.024,.033,.265*s,.014],[.854,.029,.034,.265*s,.01]],9);
  for(let i=0;i<4;i++) {
    const x=s*(.269+.01*sin(i*1.4)), z=.061-.022*i;
    m.cord(i===2?dried:skin,[x,.754,z],[x-.003*s,.698,z+.005],.012,.009);
    m.cord(skin,[x-.003*s,.698,z+.005],[x-.02*s,.658+.015*abs(i-1),z+.013],.009,.006);
  }
  m.cord(skin,[s*.254,.787,.047],[s*.232,.723,.084],.017,.01);
  return {shoulder,elbow,hand};
}

// Garments are skinned onto the existing mesh. One silhouette per gait,
// no extra draw calls, no glowing markers over the crowd.
function fieldGear(m,index,head,spine) {
  m.bind(head)
  if(index===2) {
    // Dented hard hat with a rolled brim and three low crown ribs.
    const ochre=0xdca43f
    m.loft(ochre,[[1.659,.094,.109,0,0,.43],[1.663,.112,.127,0,.01,.53],
      [1.67,.113,.128,0,.01],[1.674,.103,.121],[1.699,.101,.12],
      [1.705,.104,.119],[1.711,.102,.12],[1.756,.094,.111],
      [1.782,.072,.09],[1.799,.041,.053],[1.802,0,0]],40,(p,a,j)=>{
      p.y+=.011*cos(a)-.009*sin(a)+.003*sin(4*a+j*.3)
      p.z+=.027*max(0,cos(a))**3*(j===1||j===2?1:0)
      if(j>=6) p.y+=.007*max(0,cos(135*p.x))*max(0,1-abs(p.x)*13)
      p.f*=.87+.092*sin(13*a+j*.89)
      if(sin(11*a-j*.76)>.93&&cos(5*a+j*1.64)>.09) p.col=0x75512f
    })
    for(const s of [-1,1])m.patch(0x433c2d,[[s*.047,1.689,.113],[s*.08,1.687,.081],
      [s*.08,1.699,.081],[s*.047,1.701,.113]])
  } else if(index===3) {
    // The caller's torn red muffler.
    m.bind(spine,head,.29)
    m.loft(0x9c3123,[[1.375,.118,.123,0,.023,.58],[1.42,.156,.138,0,.02],
      [1.449,.163,.137,0,.015,.62],[1.457,.162,.137,0,.019],
      [1.503,.133,.116,0,.014],[1.54,.118,.114],[1.541,.073,.071,0,0,.4]],40,(p,a,j)=>{
      p.y+=.018*sin(a+j*.45)-max(0,cos(a))*.044
      p.f*=.87+.149*sin(11*a+j*.69)
    })
    m.bind(spine)
    m.loft(0x952f24,[[1.052,.044,.012,.097,.155],[1.143,.047,.013,.087,.165],
      [1.222,.044,.018,.093,.154,.74],[1.324,.053,.018,.089,.162],
      [1.402,.037,.022,.084,.151,.63],[1.45,.047,.025,.091,.134]],18,(p,a,j)=>{
      p.z+=.008*sin(3*a+j*.31);p.y+=.014*cos(a);p.f*=.84+.18*cos(7*a+j*.55)
      if(j===1)p.col=0xb05c3b
    })
    for(let j=0;j<14;j++) m.cord(0x69271e,[.058+.006*j,1.067,.156],[.067+.006*j,1.025+.018*cos(j*4),.162],.003,.002,4)
  } else if(index===4) {
    // Fold a grey hood over the brow, leaving a recessed facial opening.
    m.loft(0x626467,[[1.431,.146,.111,0,-.04],[1.499,.144,.136,0,-.028],
      [1.581,.121,.138,0,-.018],[1.684,.114,.136,0,-.001],
      [1.762,.105,.126,0,-.003],[1.783,.094,.119,0,-.006],
      [1.81,.057,.073,0,-.007],[1.828,0,0]],44,(p,a,j)=>{
      const face=max(0,cos(a))**1.45
      if(j<4){
        p.y+=face*[.24,.18,.108,.033][j]
        p.z+=face*[.074,.031,.029,.017][j]
      }
      p.f*=.85+.145*sin(a*9+j*.66)
      if(!j)p.col=0x2d3031
    })
  } else if(index===5) {
    // Loose, stained layers of gauze, tied at the nape.
    for(let layer=0;layer<2;layer++){
      m.loft(0xd8c9a9,[[1.615,.092,.11,0,0,.67],[1.621,.094,.114],[1.65,.095,.113],
        [1.661,.094,.11,0,0,.78]],40,(p,a,j)=>{
        p.y+=.004*layer+.013*sin(a)*(layer?-1:1)+.003*sin(4*a+j*.43)
        p.x*=1+.039*layer;p.z*=1+.05*layer
        p.f*=.93+.08*cos(a*13+j)
        if(sin(a*6-j*.4)>.34&&cos(a*4)>.15)p.col=0x94634e
      })
    }
    m.oval(cuff,-.028,1.639,-.116,.036,.027,.028)
    m.patch(0xafa288,[[-.045,1.637,-.13],[-.014,1.637,-.13],[-.041,1.473,-.158],[-.063,1.48,-.15]])
  }
}

function buildInfected(index) {
  const v=index%3,alt=index>=3
  const m=new Skin();
  const coat=[0x815337,0x58603f,0x354957,0x694446,0x414b54,0x967345][index];
  const hips=m.bone('Pelvis',null,0,.898,0);
  const spine=m.bone('Spine',hips,0,1.085,0);
  const head=m.bone('Head',spine,0,1.525,.004);
  const jaw=m.bone('Jaw',head,0,1.595,.016);
  face(m,v,head,jaw,alt);
  fieldGear(m,index,head,spine)
  m.bind(spine,head,.4);
  m.loft(0x705348,[[1.396,.089,.072],[1.529,.055,.062],[1.607,.05,.054]],12);
  // Coat hem, pockets, blood-dark bib, collar and zip welt.
  m.loft(coat,[
    [.821,.22,.152,0,.003,.48],[.845,.216,.148],[.888,.213,.148,0,0,.76],
    [.935,.191,.136],[.975,.199,.144],[1.064,.183,.139,0,0,.7],
    [1.091,.186,.146],[1.134,.17,.124,0,0,.78],[1.168,.183,.141],
    [1.245,.19,.146],[1.323,.206,.148],[1.401,.224,.132],
    [1.46,.209,.115],[1.492,.118,.086,0,0,.76],[1.5,.065,.077,0,0,.5]
  ],40,(p,a,j)=>{
    m.bind(hips,spine,smooth((p.y-.94)/.24));
    pleats(p,a,j,v,j<4?.32:1.23);
    const stain=sin(a*4+v)*.09+sin(a*9-v)*.08;
    if(p.z>0 && p.y>1.22+stain+abs(p.x+.029)*1.36) p.col=dried;
    p.f*=.97+.083*sin(17*a+j*2)+.059*cos(a*23-j*2)
  });
  m.bind(spine);
  m.loft(coat,[[1.42,.142,.101],[1.469,.16,.12],[1.521,.132,.112],
    [1.544,.125,.106],[1.541,.097,.089,0,0,.2],[1.47,.077,.077,0,0,.28]],20,(p,a,j)=>{
    p.y-=max(0,cos(a))*.09;
    pleats(p,a,j,v,.7);
    if(j===3) p.f*=1.2;
  });
  // A turned-down hood and a torn wool lining change the back silhouette.
  if(v!==2){
    const shell=v===0?0x342d26:alt?0x8a7043:0x404133
    m.loft(shell,[[1.229,.024,.027,0,-.145,.5],[1.244,.109,.055,0,-.127,.79],
      [1.295,.141,.076,0,-.119],[1.411,.153,.084,0,-.109],[1.506,.127,.074,0,-.089],
      [1.517,.127,.073,0,-.086,.48],[1.468,.087,.043,0,-.083,.48]],23,(p,a,j)=>{
      pleats(p,a,j,v,1.4);p.y+=.036*sin(a)
    })
    const wrap=v===1?alt?0x5f4f3d:0x454238:0x4c322a
    m.loft(wrap,[[1.373,.092,.13,0,.02,.53],[1.435,.131,.114,0,.018],
      [1.47,.11,.099],[1.481,.112,.098,0,.01,.72],[1.508,.105,.094],
      [1.52,.087,.081,0,0,.81],[1.508,.069,.067,0,0,.45]],28,(p,a,j)=>{
      p.y+=.025*sin(a+j*.42);p.z+=.008*sin(a*4+j);p.f*=.85+.13*cos(a*11+j)
    })
    for(const s of [-1,1]){
      const q=[s*.057,1.445,.148],r=[s*.047,1.358,.174],u=[s*.061,1.29+.022*s,.171]
      m.cord(trim,q,r,.003,.003,5);m.cord(trim,r,u,.003,.003,5)
      m.cord(cuff,u,[u[0],u[1]-.022,u[2]],.004,.004,6)
    }
  }
  if(v===2){
    // The worker's battered vest has discrete tape bands with firm edges.
    for(const y of [1.167,1.29]){
      m.loft(0xbcb28a,[[0,.19,.149,0,0,.5],[.004,.192,.151],[.044,.196,.154],[.049,.193,.151,0,0,.6]],36,
        (p,a,j)=>{
          p.y+=y+.008*cos(a*3)+.01*sin(a);p.x*=y>1.2?1.084:1
          p.f*=.86+.14*cos(a*11+j);if(sin(a*8-j*3)>.85&&sin(a*13)>.54)p.col=0x6f5940
        })
    }
    for(const s of [-1,1]){
      const points=[[s*.112,1.312,.143],[s*.117,1.402,.132],[s*.123,1.46,.086],[s*.114,1.489,.013],
        [s*.115,1.468,-.079],[s*.112,1.399,-.126],[s*.102,1.309,-.146]]
      for(let i=0;i<points.length-1;i++){
        const [x,y,z]=points[i],[X,Y,Z]=points[i+1]
        m.patch(0xa49a75,[[x-.021,y,z],[x+.021,y,z],[X+.021,Y,Z],[X-.021,Y,Z]])
      }
    }
  }
  m.cord(trim,[0,1.091,.145],[0,1.41,.146],.008,.009,6);
  m.cord(silver,[0,1.098,.153],[0,1.4,.155],.0025,.0025,5);
  for(let i=0;i<31;i++)m.cord(i%3?0x847662:0x675e51,[-.004,1.1+.0093*i,.157],[.004,1.1+.0093*i,.157],.0014,.0014,4)
  m.patch(brass,[[-.006,1.4,.157],[.006,1.4,.157],[.012,1.366,.16],[.003,1.363,.16]]);
  for(const s of [-1,1]) {
    if(v!==2){
      m.patch(trim,[[.046*s,1.368,.154],[.151*s,1.36,.112],[.151*s,1.221,.112],[.046*s,1.236,.154]]);
      m.patch(s===-1?0x4e3024:coat,[[.05*s,1.365,.159],[.147*s,1.36,.117],[.147*s,1.229,.117],[.05*s,1.236,.16]]);
      m.patch(coat,[[.046*s,1.374,.164],[.15*s,1.367,.12],[.151*s,1.332,.12],[.096*s,1.315,.144],[.046*s,1.338,.165]],.77);
      m.oval(brass,.097*s,1.335,.145,.006,.006,.004,7,4);
      m.cord(0x73634e,[.05*s,1.334,.166],[.05*s,1.236,.162],.0016,.0016,4)
      m.cord(0x73634e,[.05*s,1.236,.162],[.145*s,1.229,.119],.0016,.0016,4)
    }
    m.bind(hips);
    m.cord(trim,[.074*s,.903,.142],[.145*s,1.025,.103],.009,.007,6);
    m.cord(coat,[.072*s,.904,.152],[.143*s,1.024,.114],.005,.005,6);
    m.bind(spine);
  }
  m.bind(hips)
  m.loft(coat,[[.814,.166,.127,0,0,.49],[.816,.216,.151,0,0,.76],
    [.842,.217,.155],[.866,.209,.146]],32,(p,a,j)=>{
    p.y+=.005*sin(5*a+.4*j);p.f*=.91+.086*cos(a*9)
  })
  m.loft(v===0?0x43352a:0x272a29,[[.856,.211,.15,0,0,.55],[.859,.223,.158],
    [.92,.221,.158],[.925,.19,.126,0,0,.48]],32,(p,a,j)=>{
      p.y+=.009*sin(a)+.003*cos(4*a);p.f*=.85+.15*cos(6*a+j)
    })
  m.patch(0x776b58,[[-.041,.921,.161],[.039,.922,.161],[.038,.869,.161],[-.042,.866,.161]])
  m.patch(trim,[[-.032,.915,.163],[.03,.916,.163],[.029,.879,.163],[-.033,.877,.163]])
  m.cord(brass,[.032,.899,.165],[-.015,.899,.165],.003,.003,6)
  for(const s of [-1,1]) {
    trousers(m,hips,v,s);
    arm(m,spine,v,s,coat);
  }
  if (v===0) {
    // Canvas radio bag with a stitched webbing strap.
    m.bind(spine);
    const laces=[[.154,1.445,.101],[.098,1.356,.16],[.016,1.24,.165],
      [-.057,1.135,.15],[-.139,1.026,.124],[-.178,.969,.077]];
    for(let i=0;i<laces.length-1;i++) {
      const [x,y,z]=laces[i], [a,b,c]=laces[i+1];
      m.patch(leather,[[x-.023,y,z],[x+.023,y,z],[a+.023,b,c],[a-.023,b,c]]);
      m.cord(cuff,[x-.018,y,z+.001],[a-.018,b,c+.001],.0014,.0014,5);
      m.cord(cuff,[x+.018,y,z+.001],[a+.018,b,c+.001],.0014,.0014,5);
    }
    m.patch(brass,[[.116,1.344,.166],[.069,1.344,.166],[.053,1.322,.167],[.099,1.322,.167]]);
    m.bind(hips);
    m.loft(0x5c4f35,[[.73,.04,.07,-.201,.04,.56],[.761,.066,.098,-.204,.041],
      [.939,.058,.093,-.19,.051],[.955,.063,.097,-.186,.056,.62],
      [.987,.069,.094,-.18,.056],[1,.026,.067,-.17,.052],[1,0,0,-.17,.052]],12);
    m.cord(trim,[-.197,.96,.15],[-.215,.803,.142],.013,.011,6);
    m.oval(brass,-.209,.849,.148,.01,.016,.007,8,5);
  } else if(v===2) {
    m.bind(spine);
    // Tear and loose threads on the retroreflective vest.
    m.patch(0x301a16,[[.089,1.395,.138],[.106,1.378,.128],[.099,1.359,.136],
      [.09,1.331,.148],[.08,1.298,.158],[.076,1.342,.157],[.063,1.365,.168]]);
    for(let i=0;i<5;i++) m.cord(i===4?cuff:trim,[.056,1.327+.01*i,.168],
      [.089+.003*i,1.346+.008*i,.16],.0012,.001,5);
  }
  return m.finish();
}

// Weld vertices within one dominant joint for distant silhouettes. Both
// levels share the same bone palette, so crossing the threshold keeps a pose.
function simplify(g) {
  const far=new T.BufferGeometry(), bucket=new Map(), remap=[];
  const {position,skinIndex,skinWeight}=g.attributes;
  const data={};
  for(const key of Object.keys(g.attributes)) data[key]=[];
  for(let i=0;i<position.count;i++){
    const joint=skinWeight.getX(i)>=.5?skinIndex.getX(i):skinIndex.getY(i);
    const stride=position.getY(i)>1.49?.024:.043;
    const key=[joint,Math.round(position.getX(i)/stride),Math.round(position.getY(i)/stride),
      Math.round(position.getZ(i)/stride)].join(':');
    let entry=bucket.get(key);
    if(!entry) {
      entry={idx:bucket.size,n:0};
      bucket.set(key,entry);
      data.skinIndex.push(joint,0,0,0);
      data.skinWeight.push(1,0,0,0);
    }
    remap.push(entry.idx);
    entry.n++;
    for(const name of ['position','color','uv']) {
      const src=g.attributes[name], dst=data[name];
      for(let k=0;k<src.itemSize;k++) {
        const j=entry.idx*src.itemSize+k;
        dst[j]=mix(dst[j]??0,src.array[i*src.itemSize+k],1/entry.n);
      }
    }
  }
  const index=[];
  for(let i=0;i<g.index.count;i+=3){
    const a=remap[g.index.array[i]],b=remap[g.index.array[i+1]],c=remap[g.index.array[i+2]];
    if(a!==b&&b!==c&&a!==c) index.push(a,b,c);
  }
  for (const key of ['position','color','uv','skinIndex','skinWeight']){
    const Attribute=key==='skinIndex'?T.Uint16BufferAttribute:T.Float32BufferAttribute;
    far.setAttribute(key,new Attribute(data[key],g.attributes[key].itemSize));
  }
  far.setIndex(index);
  far.computeVertexNormals();
  return far;
}

const silhouettes=[], distant=[];
function rigInstance(v) {
  // Share vertex data across the crowd. Each actor keeps a private skeleton.
  const template=silhouettes[v] ??= buildInfected(v);
  const mesh=new T.SkinnedMesh(template.geometry,template.material);
  const skeleton=template.skeleton.bones.map(b=>b.clone(false));
  template.skeleton.bones.forEach((b,i)=>{
    if(!i) mesh.add(skeleton[i]);
    else skeleton[b.parent.idInRig].add(skeleton[i]);
  });
  mesh.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(skeleton));
  mesh.boundingSphere=template.boundingSphere.clone();
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  const joint = name => mesh.skeleton.getBoneByName(name);
  const sides=[-1,1].map(s=>({
    s,thigh:joint('Thigh'+s),knee:joint('Knee'+s),ankle:joint('Ankle'+s),
    shoulder:joint('Shoulder'+s),elbow:joint('Elbow'+s),hand:joint('Wrist'+s),
    planted:false,anchor:new T.Vector3(),biasX:0,biasZ:0,twist:0,facing:0,
    sample:new T.Vector3(Infinity,0,0),sampleCos:1,sampleSin:0,slope:0,bank:0,
    wall:new T.Vector3(),touch:0,hurt:0
  }));
  const low=new T.SkinnedMesh(distant[v]??=simplify(mesh.geometry),mesh.material);
  low.bind(mesh.skeleton,mesh.bindMatrix);
  low.boundingSphere=mesh.boundingSphere.clone();
  low.receiveShadow=true;
  const levels=new T.LOD();
  levels.addLevel(mesh,0);
  levels.addLevel(low,16,.13);
  return {mesh:levels,sides,hips:joint('Pelvis'),spine:joint('Spine'),head:joint('Head'),jaw:joint('Jaw')};
}

// A half cycle on the ground covers the exact distance travelled by the
// pelvis. The return cubic matches ground velocity at both ends of the step.
function footPath(out,phase,span,lift,extension,motion){
  const t=phase-Math.floor(phase),u=t*2
  const q=max(0,u-1),step=sin(q*PI),toe=sin(q*tau)*step*motion
  out.z=span*(u<=1 ? 1-2*u : -1-2*q+4*smooth(q))+extension
  out.pitch=toe*.57
  out.y=.098+step*step*lift+abs(toe)*.046
}

// Planar two-bone leg IK. The original shin and thigh are slightly angled.
const thighLen=Math.hypot(.405,.015),shinLen=Math.hypot(.387,.014)
const thighOffset=Math.atan2(.015,.405),shinOffset=Math.atan2(.014,.387)
function setLeg(leg,pelvis,spread,collapse,land,sign){
  const {thigh,knee,ankle,s,y,z,pitch}=leg
  const lifted=sign===s
  const foot=mix(pitch,lifted?-1.12:-1.46,collapse)
  const heel=.1*cos(foot)+.108*abs(sin(foot))
  const ankleHeight=mix(y,heel+.012+.039*sin(land*PI),collapse)
  const dz=mix(z-pelvis.position.z+s*.102*sin(pelvis.rotation.y),lifted?.69:.772,collapse)
  const dy=pelvis.position.y-.008+s*.102*sin(pelvis.rotation.z)-ankleHeight
  const bend=Math.acos(T.MathUtils.clamp(
      (dy*dy+dz*dz-thighLen*thighLen-shinLen*shinLen)/(2*thighLen*shinLen),-.999,.999))
  const thighAngle=-Math.atan2(dz,dy)-Math.atan2(shinLen*sin(bend),thighLen+shinLen*cos(bend))
  thigh.rotation.set(thighAngle+thighOffset-pelvis.rotation.x,0,s*(spread+.2*collapse))
  knee.rotation.set(bend-thighOffset-shinOffset,0,0)
  ankle.rotation.set(foot-thighAngle-bend+shinOffset,
    s*(.045+.23*collapse),s*(.036+.22*collapse))
}

// Solve in unscaled character space. A pole chooses the plane of the bend,
// so an outstretched arm still has an elbow and a folded leg keeps its length.
// All scratch objects are reused across the crowd.
const goal=new T.Vector3(),pole=new T.Vector3(),axis=new T.Vector3()
const bendDir=new T.Vector3(),bind=new T.Vector3(),chest=new T.Vector3()
const upperQ=new T.Quaternion(),lowerQ=new T.Quaternion(),localQ=new T.Quaternion()
const chestQ=new T.Quaternion(),endAngles=new T.Euler()
function solveLimb(origin,frame,upper,lower,end,weight){
  if(weight<=.0001)return
  const a=lower.position.length(),b=end.position.length()
  axis.copy(upper.position).applyQuaternion(frame).add(origin).sub(goal).negate()
  const distance=T.MathUtils.clamp(axis.length(),abs(a-b)+.003,a+b-.001)
  if(axis.lengthSq()<1e-10)axis.set(0,-1,0)
  else axis.normalize()
  const along=(distance*distance+a*a-b*b)/(2*distance)
  const radius=Math.sqrt(max(0,a*a-along*along))
  bendDir.copy(pole).addScaledVector(axis,-axis.dot(pole)).normalize()
    .multiplyScalar(radius).addScaledVector(axis,along)
  axis.multiplyScalar(distance).sub(bendDir)
  upperQ.setFromUnitVectors(bind.copy(lower.position).normalize(),bendDir.normalize())
  lowerQ.setFromUnitVectors(bind.copy(end.position).normalize(),axis.normalize())
  upper.quaternion.slerp(localQ.copy(frame).invert().multiply(upperQ),weight)
  lower.quaternion.slerp(localQ.copy(upperQ).invert().multiply(lowerQ),weight)
  end.quaternion.slerp(lowerQ.invert().multiply(localQ.setFromEuler(endAngles)),weight)
}

// Follow measured translation even when an attacker looks across its path.
// The crowd steers and brakes independently of its scalar walking speed.
// Each swing takes the shortest route out of the preceding contact offset.
function plantBoot(leg,root,scale,c,s,ground,stance,dt,heading){
  const x=leg.x*scale.x,z=leg.z
  const idealX=root.x+c*x+s*z,idealZ=root.z-s*x+c*z
  const a=leg.anchor
  const yaw=Math.atan2(s,c)
  if(stance&&!leg.planted){
    a.set(idealX+leg.biasX,0,idealZ+leg.biasZ)
    leg.facing=yaw+heading
  }
  leg.planted=stance
  if(stance){
    leg.biasX=a.x-idealX
    leg.biasZ=a.z-idealZ
    leg.twist=Math.atan2(sin(leg.facing-yaw),cos(leg.facing-yaw))
  }else{
    const release=Math.exp(-dt*19)
    leg.biasX*=release
    leg.biasZ*=release
    leg.twist=mix(leg.twist,heading,1-release)
  }
  // A shove can carry the root beyond the reach of a planted leg.
  // Release only the excess, preserving the other coordinate on a pivot.
  const offsetX=leg.biasX+idealX-root.x,offsetZ=leg.biasZ+idealZ-root.z
  leg.x=leg.s*max(.069,leg.s*(c*offsetX-s*offsetZ)/scale.x)
  leg.z=s*offsetX+c*offsetZ
  const across=leg.x-.109*leg.s
  const reach=Math.hypot(across,leg.z)
  if(reach>.432){
    leg.x=.109*leg.s+across*.432/reach
    leg.z*=.432/reach
  }
  const wx=root.x+c*leg.x*scale.x+s*leg.z,wz=root.z-s*leg.x*scale.x+c*leg.z
  leg.biasX=wx-idealX
  leg.biasZ=wz-idealZ
  if(stance)a.set(wx,0,wz)
  const floor=ground(wx,wz)
  // Reuse the normal on a stationary boot. A floor being removed under
  // the actor invalidates the contact even if the ankle has not moved.
  const sample=leg.sample
  if(abs(sample.x-wx)+abs(sample.z-wz)>.008||sample.y!==floor||
    abs(leg.sampleCos-c)>.01||abs(leg.sampleSin-s)>.01){
    sample.set(wx,floor,wz)
    leg.sampleCos=c
    leg.sampleSin=s
    const dx=(ground(wx+.09*c*scale.x,wz-.09*s*scale.x)-floor)/(.09*scale.y)
    const dz=(ground(wx+.15*s,wz+.15*c)-floor)/(.15*scale.y)
    leg.slope=T.MathUtils.clamp(Math.atan2(-dz,Math.hypot(1,dx)),-.32,.32)
    leg.bank=T.MathUtils.clamp(Math.atan(dx),-.29,.29)
  }
  leg.y+=T.MathUtils.clamp((floor-root.y)/scale.y,-.27,.27)
  leg.pitch+=leg.slope
}

// Interrupted attacks keep the pose and angular velocity on the last
// rendered frame. Each joint has its own release time. A short Hermite
// bridge returns control to the moving target, including a second impact
// arriving during the first recovery. Offsets are local bone angles.
function followThrough(bone,duration){
  const pose=new T.Vector3(),velocity=new T.Vector3(),from=new T.Vector3(),tangent=new T.Vector3()
  const r=bone.rotation
  let elapsed=duration,initial=true
  return (dt,interrupt,landed)=>{
    if(interrupt){
      from.copy(pose)
      tangent.copy(velocity).clampLength(0,7.8)
      elapsed=0
    }
    const x=pose.x,y=pose.y,z=pose.z
    pose.set(r.x,r.y,r.z)
    if(!landed&&elapsed<duration){
      elapsed=min(elapsed+dt,duration)
      const u=elapsed/duration
      pose.lerp(from,1-smooth(u)).addScaledVector(tangent,elapsed*(1-u)**2)
      r.set(pose.x,pose.y,pose.z)
    }
    if(!initial&&dt>0)velocity.set((pose.x-x)/dt,(pose.y-y)/dt,(pose.z-z)/dt)
    initial=false
  }
}

export function createInfected(variant=0) {
  const id=abs(Math.trunc(variant)),v=id%3
  const root=new T.Group()
  const {mesh,sides,hips,spine,head,jaw}=rigInstance(id%6)
  root.add(mesh)
  mesh.scale.set([1,.948,1.08,.935,1.01,1.04][id%6],[1,.987,1.035][v],1)
  let phase=(id*.371)%1, motion=0, lastYaw=null,follow=0, previousHit=0, release=0
  let prevAttack=0,lead=id%2===1?1:-1
  const kind=id%6,heavy=kind===2
  let rush=0,howl=0,shield=0,stoop=0,coil=0,flank=0,listen=0,pursuit=0
  const torso=followThrough(spine,.112),neck=followThrough(head,.094),chin=followThrough(jaw,.14)
  const arms=sides.map(({shoulder,elbow,hand})=>[
    followThrough(shoulder,heavy?.266:.214),followThrough(elbow,.247),followThrough(hand,.273)
  ])
  let chase=0,scan=0,limping=0,drive=0,hitAge=2,lastSerial=0,wasFalling=false
  let attitude=0,breathPhase=id*1.7,yawLag=0
  let previousWind=0,previousSwing=0,previousExtension=0
  let previousX,previousZ,travelX=0,travelZ=0
  let hold=0,prone=0,down=0,wounded=lead,stanceHeight=.892
  function update({dt=.016,time=0,speed=0,attack=0,hit=0,dead=0,impactSide=0,
                   impactHigh=false,impactZone='',impactPower=.72,hitSerial=0,
                   mode='roam',barrier=false,reach=1.05,
                   ground=null,kneel=0,crawl=0,grab=0,legSide=0,armSide=0,armHurt=0,
                   braceSide=0,bracePoint=null,
                   windup=0,rushing=0,calling=0,blinded=0,stun=0,limp=0,sidestep=0,pack=false}={}) {
    const t=time+id*11.74
    const falling=dead>0,landed=dead>=1
    // State changes should affect posture, not teleport it. The feet
    // continue at the actual pace while shoulders and breathing catch up.
    const searching=mode==='investigate'||mode==='search'
    const interrupted=prevAttack>.01&&prevAttack<.91&&attack===0
    const hitNow=hit>previousHit+.15||hitSerial!==lastSerial&&hit>0
    const interrupt=hitNow||interrupted||falling&&!wasFalling&&hitAge>.05
    lastSerial=hitSerial
    previousHit=hit
    hitAge=hitNow?dt:hitAge+dt
    const force=clamp(impactPower)
    const parried=impactZone==='parry',pushed=impactZone==='push',legHit=impactZone==='leg'
    const struckHead=impactZone==='head'||impactHigh
    const ease=1-Math.exp(-16*dt)
    if(!falling||(!wasFalling&&(kneel||crawl))){
      // Keep the supporting foot when a second strike hits the other leg.
      // Exchanging the knees mid-fall would teleport both boots.
      if(down<.12&&prone<.1){
        if(legSide)wounded=legSide
        else if(legHit&&impactSide)wounded=Math.sign(impactSide)
      }
      down=mix(clamp(kneel),smooth(kneel),.65)
      prone=mix(clamp(crawl),smooth(crawl),.65)
    }
    wasFalling=falling
    const fallsForward=prone>.29||down>.64
    const low=down*(fallsForward?1:1-smooth(dead/.51))
    const belly=mix(prone,fallsForward?1:0,smooth(dead/.56))
    hold=mix(hold,falling?0:clamp(grab),ease)
    chase=mix(chase,+(mode==='hunt'),1-Math.exp(-dt*10))
    scan=mix(scan,+searching,1-Math.exp(-dt*9))
    limping=mix(limping,+!!limp,1-Math.exp(-dt*9))
    drive=mix(drive,clamp(speed/2.8),1-Math.exp(-dt*17))
    breathPhase+=dt*(2.1+2.7*chase)
    const hunting=chase,speedMix=drive,injury=id%4===2?1:limping
    rush=mix(rush,+!!rushing,ease)
    howl=mix(howl,smooth(calling/.71),ease)
    shield=mix(shield,smooth(blinded/.28),ease)
    stoop=mix(stoop,smooth(stun/.46),ease)
    coil=mix(coil,smooth(windup),ease)
    flank=mix(flank,sidestep,ease)
    listen=mix(listen,kind===5&&searching&&!attack?1:0,ease*.53)
    pursuit=mix(pursuit,+!!pack,ease*.66)
    const yaw=root.rotation.y
    const delta=yaw-(lastYaw??yaw)
    lastYaw=yaw
    // The AI can redirect its target by half a turn at once. Follow the
    // shortest arc through north, letting the face lead the mass of the
    // torso and both legs catch up without rotating the collision root.
    const turn=Math.atan2(sin(delta),cos(delta))
    const yawSpeed=turn/max(dt,.003)
    yawLag=T.MathUtils.clamp((yawLag-turn)*Math.exp(-dt*(heavy?11:16)),-.67,.67)
    mesh.rotation.y=yawLag*(1-smooth(dead/.42))
    const c=cos(yaw+mesh.rotation.y),sn=sin(yaw+mesh.rotation.y)
    const {position:base}=root,{scale}=mesh
    follow=mix(follow,T.MathUtils.clamp(yawSpeed*.154,-.48,.48),1-Math.exp(-dt*9))
    // Redirect the legs with the actual trajectory, while the head can
    // continue to lead a flanking turn. Ignore teleports and ragdoll pushes.
    const shifted=previousX!==undefined&&ground&&dt>0&&Math.hypot(base.x-previousX,base.z-previousZ)<.84
    const vx=shifted?(base.x-previousX)/dt:sn*speed
    const vz=shifted?(base.z-previousZ)/dt:c*speed
    previousX=base.x;previousZ=base.z
    const lerpRate=shifted?1-Math.exp(-dt*27):1
    travelX=mix(travelX,vx,lerpRate)
    travelZ=mix(travelZ,vz,lerpRate)
    const distance=Math.hypot(travelX,travelZ)
    const pivot=ground?min(1.07,abs(yawSpeed)*.177):abs(follow)*.52
    const pace=ground&&!falling?max(min(distance,speed+.56),pivot):max(speed,pivot)
    const translate=distance/max(distance,pivot,.012)
    const tangent=(travelX*c-travelZ*sn)/max(distance,.01)*translate
    const forward=(travelZ*c+travelX*sn)/max(distance,.01)*translate
    const sideStep=abs(tangent)
    const regular=([.138,.118,.11][v]+speedMix*[.134,.152,.122][v]+.124*rush)*(1-.26*limping)
    const span=ground?mix(.075,min(regular,.18/max(.01,sideStep)),translate):regular
    motion=mix(motion,clamp(pace*2.3)*(falling?0:1),1-Math.exp(-dt*(pace<.171?8:13)))
    phase=(phase+dt*pace/(4*mix(span,.173,belly)))%1
    const sway=sin(phase*tau),weight=motion*sway
    // Retain lateral momentum through the fall. Knees fold early on
    // a leg wound, the pelvis contacts first and the shoulders follow.
    const fallBias=(legHit?.074:struckHead?.045:heavy?-.041:.008)+.016*sin(id*4.8)
    const fall=dead+fallBias*sin(PI*dead)
    const slump=smooth(fall/.32),drop=smooth((fall-.18)/.50)
    const sprawl=smooth((fall-.38)/.42)
    const settle=smooth((fall-.52)/.48)
    const relax=1-smooth(fall/.23)
    const rebound=sin(PI*clamp((fall-.68)/.22))
    const alive=1-slump
    const side=abs(impactSide)>.08?Math.sign(impactSide):id%2===0?1:-1
    // Impulse builds over a few frames. The neck leads a head hit, a
    // shove first displaces the chest, and a knee gives way under load.
    const response=smooth(hitAge/(struckHead?.054:pushed?.122:.086))
    const weightHit=(.54+.58*force)*(heavy?.86:1)
    const pulse=response*(1-smooth((hitAge-.09)/.36))*weightHit
    const recoil=pulse*(1-.6*slump)*(legHit?.15:parried?.56:1)
    const recoilHead=struckHead?1.53:pushed?.34:.68
    const brace=sin(PI*clamp((hitAge-.074)/.45))*weightHit*relax
    const buckleKnee=legHit?smooth(hitAge/.132)*(1-smooth((hitAge-.18)/.44))*relax:0
    const regain=(pushed||parried)?smooth(hitAge/.19)*(1-smooth((hitAge-.22)/.37))*relax:0
    attitude=mix(attitude,side,1-Math.exp(-dt*22))
    const twist=attitude*(.33+.67*abs(impactSide))
    if(attack>0&&prevAttack<=0){
      lead=armHurt&&armSide?-armSide:-lead
      release=0
    }
    prevAttack=attack
    // Damage is resolved at .50. Thrust must crest on that frame, even
    // when the obstacle is close enough to reach with the elbow bent.
    if(interrupted)release=1
    release=max(0,release-dt/.218)
    const wind=sin(PI*clamp(attack/.35))**2+smooth(release)*previousWind
    const heave=heavy?smooth(attack/.265)-smooth((attack-.318)/.177):0
    const swing=smooth((attack-.22)/.28)-smooth((attack-.5)/.43)+smooth(release)*previousSwing
    if(attack){
      previousWind=wind
      previousSwing=swing
      previousExtension=clamp((reach-.36)/.76)
    }
    const retract=sin(PI*clamp((attack-.5)/.49))
    const extension=mix(clamp((reach-.36)/.76),previousExtension,smooth(release))
    const breath=sin(breathPhase)
    const idle=1-motion
    const pull=hold*(1-belly)*relax
    const strain=sin(5.3*t+id)*low*(1-belly)
    const shift=belly*(1-.78*swing)*weight*relax
    const floorAt=(x,z)=>ground?T.MathUtils.clamp(
      (ground(base.x+c*x*scale.x+sn*z,base.z-sn*x*scale.x+c*z)-base.y)/scale.y,-.32,.32):0
    const rearFloor=belly?floorAt(0,-.14):0
    const rise=belly?floorAt(0,.48)-rearFloor:0
    const hipZ=.082*swing*extension-.049*wind-.065*recoil-.067*coil-.039*shield+.06*rush
    const staggerLeg=injury*max(0,sway)*(.041+.042*limping)*motion
    const stance=.036+.046*idle+.078*swing+.089*(stoop+coil+howl)*relax
    const spread=mix(stance,.133+.022*cos(id),sprawl)+.055*(slump-sprawl)
    hips.rotation.set(-1.35*drop-.05*slump,
      (-.105*motion*cos(phase*tau)+.12*lead*(wind-swing)+twist*.116*recoil)*relax,
      (.044*weight-.02+twist*(.088*brace+.102*buckleKnee))*relax)
    hips.position.set((-.031*weight-twist*(.031*brace+.054*buckleKnee)-.045*flank)*relax+(.058+.066*force+.041*legHit)*side*drop,
      0,hipZ*relax-.282*drop+.018*rebound)
    hips.position.z+=pull*(.073+.018*breath)
    let support=.892
    for(const leg of sides){
      const s=leg.s
      const cycle=(phase+(s===1?.5:0))%1
      const extension=s*(.055*idle+.096*swing+.144*coil)
      footPath(leg,cycle,span*motion,
        (.067+.103*speedMix)*motion*(s===1?1-.63*injury:1),extension,motion)
      const lane=leg.z-extension
      leg.x=s*(.102+.66*spread)
      if(ground&&!falling){
        const lateral=lane*tangent/scale.x
        leg.x+=lateral+s*max(0,span*sideStep/scale.x-.042)*motion
        leg.z=extension+lane*forward
        leg.pitch*=forward
      }
      if(s===side){
        leg.z-=.21*regain+.128*buckleKnee
        leg.y+=.083*sin(PI*clamp((hitAge-.046)/.177))*regain+.095*buckleKnee
        leg.pitch+=.34*buckleKnee
      }
      if(ground&&!falling&&belly<.99)plantBoot(leg,base,scale,c,sn,ground,
        (cycle<.5||motion<.08)&&low+belly<.01&&(s!==side||regain+buckleKnee<.01),dt,tangent*.35)
      const dz=leg.z-hips.position.z+s*.102*sin(hips.rotation.y)
      const dx=leg.x-hips.position.x-s*.102
      const height=leg.y+Math.sqrt(max(.16,.785**2-dz**2-dx**2))+.008
      support=min(support,height-s*.102*sin(hips.rotation.z))
    }
    // Let the pelvis lag the rising boot, without ever stretching the
    // leg below it. Otherwise the free knee snaps straight at toe-off.
    stanceHeight=mix(min(stanceHeight,support),support,1-Math.exp(-dt*19))
    if(ground&&!falling)support=stanceHeight
    const fatigue=.006*v+.009*idle+.011*(1-hunting)*idle
    const crouch=.115*coil+.069*stoop+.035*abs(flank)+.027*shield
    hips.position.y=mix(support-fatigue-staggerLeg-.045*wind-.04*swing-.04*brace-.105*slump-crouch-.103*buckleKnee,
      .174+.018*rebound,drop)
    // Shift the load onto the opposite boot. The wounded knee rests on the
    // ground, then the healthy leg draws under the body to get up.
    hips.position.x=mix(mix(hips.position.x,-wounded*.048,low),.036*shift+.076*side*settle,belly)
    hips.position.y=mix(mix(hips.position.y,.432+.017*strain-.021*brace,low),
      .185+.024*abs(shift)+.032*swing-.062*drop+.009*breath*relax+rearFloor,belly)
    hips.position.z=mix(mix(hips.position.z,-.052+.038*strain,low),-.146+.039*abs(shift)+.044*swing,belly)
    hips.rotation.x=mix(mix(hips.rotation.x,.155,low),1.32-.85*rise+.14*drop,belly)
    hips.rotation.y=mix(hips.rotation.y,.12*shift,belly)
    hips.rotation.z=mix(mix(hips.rotation.z,.057*wounded,low),.077*shift,belly)
    const lean=.088+.081*v+speedMix*.185+.274*coil+.167*rush+.455*stoop-.235*howl-.171*heave
    const torsoPitch=lean+.026*breath+(.17+.285*extension)*swing-.155*wind-.33*recoil+.215*brace+.159*buckleKnee
    const buckle=(legHit?.87:struckHead?.22:.48)*sin(PI*clamp((fall-.08)/.48))
    const standing=mix(torsoPitch,-1.64-.057*sin(PI*settle),smooth((fall-.08)/.71))+buckle*.41
    const torsoWorld=mix(mix(mix(standing,.42+.078*breath,pull),
      .432+.108*strain+.145*brace-.1*recoil,low),
      1.335-1.65*rise-.214*swing+.04*weight*relax+.238*drop,belly)
    spine.rotation.set(torsoWorld-hips.rotation.x,
      (-.186*weight+lead*(-.31*swing+.34*wind+.13*retract)-.414*twist*recoil)*relax+side*(.143+.19*force)*sin(sprawl*PI)+.067*side*settle,
      (.044*weight+.074*sin(t*.81)+twist*.23*recoil-.052*v+.168*flank-.114*shield)*relax+(.075+.092*struckHead+.052*legHit)*side*drop)
    const glance=sin(1.55*t)*.143*(1-.87*hunting)+scan*.21*sin(t*3.1)
    const look=follow+glance+.28*twist*recoil*recoilHead+.46*listen*sin(t*2.2)-.33*flank+.52*shield+.064*howl*sin(39*t)
    head.rotation.set(mix(-torsoPitch*.73+.061*sin(t*2.88)-.406*recoil*recoilHead+
        mix(.121*idle,-.061,hunting)+.084*wind+.09*swing+.43*stoop-.61*howl+.26*shield,.21,slump)-.42*sin(sprawl*PI)+.078*rebound,
      mix(look,(.43+.23*struckHead+.11*force)*side,slump),mix(.153-.146*v+.05*sin(2.31*t)+side*.15*recoil-.24*listen,.123*side,slump))
    const gape=.012+.029*(breath+1)+.068*hunting+.15*wind+.261*swing+.12*recoil+.39*howl+.11*rush
    spine.rotation.y=mix(spine.rotation.y,-.209*shift-.086*lead*swing,belly)
    spine.rotation.z=mix(spine.rotation.z,.094*shift+.082*twist*recoil,belly)
    head.rotation.x=mix(mix(mix(head.rotation.x,-.21+.14*breath,pull),-.28+.18*strain-.21*recoil,low),
      -.966-.162*swing-.19*recoil+.044*breath*relax+.789*drop,belly)
    head.rotation.y=mix(head.rotation.y,.116*shift+look*.44*relax+.8*side*drop,belly)
    head.rotation.z=mix(head.rotation.z,-.121*shift+.46*side*drop,belly)
    jaw.rotation.set(mix(gape+.16*pull,.074,settle),0,side*(.029+.062*recoil)*alive)
    torso(dt,interrupt,landed)
    neck(dt,interrupt,landed)
    chin(dt,interrupt,landed)
    chest.copy(spine.position).applyQuaternion(hips.quaternion).add(hips.position)
    chestQ.copy(hips.quaternion).multiply(spine.quaternion)
    for(const leg of sides){
      const {s,shoulder,elbow,hand}=leg
      setLeg(leg,hips,spread,sprawl,settle,side)
      const tucked=s===wounded
      const drag=sin(phase*tau+(s===1?PI:0))
      if((ground&&!landed)||low||belly){
        const step=drag*motion*relax
        const x=mix(mix(leg.x,s*(tucked?.126:.197),low),s*(.178+.064*step),belly)
        const z=mix(mix(leg.z,tucked?-.425:.421,low),-.86+.048*step+.039*abs(shift),belly)
        const floor=low||belly?floorAt(x,z):0
        const y=mix(mix(leg.y,(tucked?.196:.099)+floor,low),.17+.018*step+floor,belly)
        goal.set(x,y,z)
        pole.set(s*mix(.13+(tucked?.32:0)*low,1,belly),
          mix((tucked?-.24:.14)*low,-.43,belly),1-.96*belly)
        endAngles.set(mix(mix(leg.pitch,tucked?1.4:0,low),1.92+.19*step,belly),
          s*(.056+.23*low+.2*belly)+leg.twist*(1-low)*(1-belly)*relax,mix(mix(leg.bank,s*.08,low),s*.14,belly),'ZXY')
        solveLimb(hips.position,hips.quaternion,leg.thigh,leg.knee,leg.ankle,
          max(1-smooth(dead/.36),belly))
        endAngles.order='XYZ'
      }
      const driving=s===lead || heavy
      const reachAngle=barrier?1.19:1.60
      const lunge=swing*(driving?1:.62)
      const lift=(.26+hunting*.4+.28*speedMix)*(v===2&&s>0?.56:1)
      const gaitArm=-lift+.31*motion*drag+.126*sin(t*2.6+s)-.082*s
      const toPitch=driving?-reachAngle-.46*barrier*(1-extension):-1.06
      const flail=sin(PI*clamp((fall-.09)/.69))
      let ready=gaitArm
      ready=mix(ready,-.42+drag*.797,rush)
      ready=mix(ready,-1.17+drag*.43,pursuit)
      ready=mix(ready,s===1?-.89:-.46,listen)
      ready=mix(ready,.49+.25*s,coil)
      ready=mix(ready,-1.2+.029*sin(t*27),howl)
      ready=mix(ready,s>0?-1.53:.14,shield)
      ready=mix(ready,-.11+.14*s,stoop)
      const deflect=parried&&driving?smooth(hitAge/.18)*(1-smooth((hitAge-.21)/.42))*relax:0
      const reachBack=s===side?regain:0
      const absolute=mix(mix(ready,toPitch,lunge)+wind*(driving?-.54:.38),-2.64,heave)+.33*recoil-.18*retract-.83*deflect+.34*reachBack
      const droop=(s===side?.305:.285)-.072*sin(PI*clamp((fall-.79)/.19))
      shoulder.rotation.set(mix(absolute-torsoWorld,droop,smooth(fall/.60))-.86*flail,
        (-.12*lead*swing-.72*s*howl-.81*(s>0)*shield-.38*s*heave-.34*(s>0)*listen)*alive,
        s*mix(.047+.073*(1+sin(t+s))+.52*wind+.155*recoil+.54*deflect+.38*reachBack+.396*buckleKnee-.203*lunge+.3*coil-.13*heave+.19*abs(flank),
          .19+(s===side?.31+.24*force:.09)+.08*sin(id*7)*s+.49*flail,slump))
      let crook=-.24-.19*cos(t*2.2+s)-.187*speedMix-.696*wind-.35*retract-.69*deflect-.27*reachBack
      crook=mix(crook,-1.18,rush)
      crook=mix(crook,-2.33,listen*(s>0))
      crook=mix(crook,-2.37,howl)
      crook=mix(crook,-2.22,(s>0)*shield)
      crook=mix(crook,-.8,heave)
      elbow.rotation.set(mix(mix(crook,-.14-.69*(1-extension),swing),-.065-.33*flail,slump),0,0)
      hand.rotation.set(mix(.32+.18*sin(t*2+s)-.411*swing-.23*heave+.27*rush,.18,slump),s*.173,.23*s)
      // A damaged arm hangs from the shoulder, still moving with each stride.
      const hurt=armSide===s?smooth(armHurt/.36):0
      leg.hurt=mix(leg.hurt,hurt,1-Math.exp(-dt*10))
      const weak=leg.hurt*relax
      shoulder.rotation.x=mix(shoulder.rotation.x,.038-torsoWorld+.19*motion*drag,weak)
      shoulder.rotation.z=mix(shoulder.rotation.z,.073*s,weak)
      elbow.rotation.x=mix(elbow.rotation.x,-.33+.106*sin(t*3+s),weak)
      hand.rotation.x+=.35*weak
      for(const joint of arms[s===1?1:0])joint(dt,interrupt,landed)
      // Keep the wall contact fixed while the torso moves. Save the last
      // point for the release even after the AI has dropped the contact.
      const bracing=braceSide===s&&bracePoint
      if(bracing)leg.wall.copy(bracePoint)
      leg.touch=mix(leg.touch,+!!bracing,1-Math.exp(-dt*(bracing?19:12)))
      if(leg.touch>.001){
        const dx=leg.wall.x-base.x,dz=leg.wall.z-base.z
        goal.set((c*dx-sn*dz)/scale.x,(leg.wall.y-base.y)/scale.y,sn*dx+c*dz)
        pole.set(.51*s,-.56,-1)
        endAngles.set(-.64,.28*s,-.18*s)
        solveLimb(chest,chestQ,shoulder,elbow,hand,leg.touch*(1-weak)*relax)
      }
      if(pull>.001){
        const tug=.5+.5*sin(8*t+s*.45)
        const contact=T.MathUtils.clamp(reach-.144,.46,.815)
        goal.set(s*(.188+.046*tug),1.39+.063*s-.053*tug,contact-.082*tug)
        pole.set(.79*s,-1,-.22)
        endAngles.set(-1.24,-s*.48,-s*.17)
        solveLimb(chest,chestQ,shoulder,elbow,hand,pull*(1-weak))
      }
      if(low>.001&&tucked){
        goal.set(s*.351,.089+.03*strain,.342+.015*breath)
        goal.y+=floorAt(goal.x,goal.z)
        pole.set(.89*s,-.27,-1)
        endAngles.set(-1.24,-s*.19,0)
        solveLimb(chest,chestQ,shoulder,elbow,hand,low*(1-leg.touch)*(1-.72*weak))
      }
      if(belly>.001){
        // Opposite hand and knee advance together. Recover the hand off
        // the floor, keeping the other palm planted during the lunge.
        const cycle=(phase+(s===1?0:.5))%1
        const q=max(0,2*cycle-1)
        const stride=cycle<.5?1-4*cycle:-1-2*q+4*smooth(q)
        const swipe=swing*(s===lead?1:0)*(1-weak)
        const x=s*(.328-.095*swipe+.097*drop)
        const z=mix(.473+.173*stride*motion*relax-.27*weak-.34*drop,.891,swipe)
        goal.set(x,.071+.117*sin(q*PI)**2*motion*relax+.328*swipe+floorAt(x,z),z)
        pole.set(.88*s,-.13,-1+.83*drop)
        endAngles.set(-1.314+.57*swipe,-s*(.27+.37*swipe),-.093*s)
        solveLimb(chest,chestQ,shoulder,elbow,hand,belly)
      }
    }
  }
  update()
  // The neutral construction pose is not a sample of world-space velocity.
  lastYaw=null;previousX=previousZ=undefined
  return {root,update}
}
