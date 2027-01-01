// Short, interlocking courtyards. Each line is built from left to right
// in the direction of travel. One buoy = [hull x, basket x on deck].
// One lob = [local x, local z, receiver]. Keep the optional stars on
// their story streets so existing collections and chapter saves agree.
export function shortcuts(index,kit){
  const {wood,garden,rock,ice,sand,ruin,raft,along,post,cove,boost,enemy,gust,
    chord,wing,bridge,fork,hand,cargo,socket,light,lift,ferry,spring,sink,sluice,plates,tune,fair}=kit
  const red='Луша — влево и вправо. Тюк — вперёд и назад. Вдвоём наклоняйте поле с жемчужиной.'
  const steering='На корме ходите влево и вправо, чтобы вести паром в ворота. На носу ловите золотой буй своего цвета.'
  const arc='Встаньте вдвоём на площадку. Прыгните навстречу жемчужине у подсвеченного круга, когда она начнёт снижаться.'
  const climb='Сблизьтесь под уступом. Действием подбросьте друг друга и прыгните. Сверху можно подтянуть напарника.'
  const press='На каждом настиле две печати. Вместе повторяйте пары фигур на табличках.'
  const sl='Держи круг, пока напарник не перейдёт на высокий берег и не откроет обратный мост.'
  const winch='Встаньте на круг и на подъёмный мост. Ведущий тянет канат поперёк берега к колесу. Пассажир прыгает наверх.'
  const song='Отзовитесь тремя ударами по рукояткам. Красная, синяя и снова красная.'
  const lightPass='С горящего круга отправьте свет действием. Напарник должен поймать его на дальней метке.'
  const hedgehog=index<36?'Зацепите ежа клешнёй. Напарник бьёт с другой стороны.':'Зацепите ежа и тяните трос до кольца. Напарник бьёт сзади.'
  const eel=index<36?'Один удерживает угря клешнёй, второй прыгает на него сверху.':'Один удерживает угря клешнёй. Второй перепрыгивает разряд и приземляется на угря.'
  const gull='Поманите чайку клешнёй. Когда мишень остановится, уйдите рывком. Напарник бьёт по застрявшему клюву.'
  const low=(kind,y=.39)=>[kind,-3.26,y,5.18,6.6]
  const high=(kind,y=1.04)=>[kind,3.26,y,5.21,6.6]
  const bank=(x=0,y=.32)=>wood(x,y,9.3,6.7,1.4)
  const yard=(foe,x=0,y=.51)=>{ruin(x,y,10.6,8.9,1.55);enemy(foe)}
  const jump=()=>{light('jump');bridge(0,.47,6.74,6.4,1.2)}
  const rope=(name,y=.32)=>{light(name);bridge(0,y,6.42,6.4,1.3)}
  const steps=(x,y)=>{rock(x,y,7.8,6.4,1.46);boost();garden(x,y+2.47,8.9,6.8,1.51)}
  const springboard=(x,y)=>{spring(x,y,7.2,6.3,1.56);garden(x,y+3.05,8.74,7.12,2.34)}
  switch(index){
    case 1:{
      garden(-.65,.56,8.6,6.9,1.38)
      fork(low('wood'),high('rock'),1.52)
      kit.pearls()
      bank()
      sluice(1)
      return 'Соберите жемчуг на разных берегах. Тюк приводит в движение первый мост. '+sl
    }
    case 2:
      fork(low('garden'),high('wood'),1.44)
      chord();bridge(0,.63,6.55,6,1.18)
      yard('urchin')
      return 'Поверните рукоятки почти одновременно. '+hedgehog
    case 3:
      wood(-1,.55,8,6);cargo(0)
      lift(-1,.68,2.8)
      garden(0,3.66,9,7,1.39);hand(0)
      fork(low('wood',1.7),high('ruin',2.96),1.54)
      socket(1);bridge(1,1.12,7,6.6)
      return 'Луша берёт посылку. Поднимитесь вдвоём и передайте посылку на крыше. Синее гнездо справа.'
    case 4:
      fork(low('wood'),high('garden'),1.41);jump()
      steps(0,.43)
      return 'Прыгните со своих кругов одновременно. '+climb
    case 5:
      fair('boat',[[2.1,-1.8],[-1.55,1.84],[0,-.5]])
      return steering
    case 6:
      garden(1,.62,8,7,1.43);cove(1)
      fair('table',[[1.77,-1.48],[-1.7,1.51]])
      return red
    case 7:
      yard('eel',-.5)
      fork(low('garden'),high('sand'),1.51);rope('relay')
      return eel+' '+lightPass
    case 8:
      plates('03')
      return press
    case 9:
      bank(-1);cove(0,'ruin')
      fair('volley',[[-2.9,.83,0],[3,-.85,1],[-2.17,-1.83,0]])
      return arc
    case 10:
      springboard(.62,.36);wing(0,'lever',true,.62)
      bridge(0,1.79,6.72,6.44,1.35)
      return 'Оттолкнитесь от пружины. Один сворачивает на левый балкон, второй отвечает с крыши.'
    case 11:
      fork(low('garden'),high('rock'),1.5);rope('ray')
      bank();cove(1,'wood');sluice(0,false,true)
      return 'Двигайтесь вдоль двух кругов и совместите луч с кольцами. '+winch
    case 12:
      gust(.36,.21,3.3,-.64,7.6,7.7)
      kit.shelf(-1,'wood',.21)
      bank();sluice(1,true)
      return 'Поток сносит к правому краю. Доски слева позволяют обойти струю. '+sl
    case 13:
      yard('gull',1)
      along(-1,'garden',1.08,6.3,6.5,1.47)
      fork(['wood',-7.8,.58,5],['rock',-2.03,1.36,5],1.57)
      chord();bridge(-2,.71,8.62,6.4,1.39)
      return gull+' За прилавком поверните влево. Рычаги надо дёрнуть вместе.'
    case 14:
      springboard(.8,.25);cove(0)
      wood(.5,1.72,8,6);tune();bridge(0,.41,6.54,6.3)
      return 'Со сходней прыгайте на высокий прилавок. '+song
    case 15:
      fair('boat',[[-2.67,2.25],[1.9,.18],[3.7,-2.15],[0,1.64]],1)
      return 'Тюк у руля. '+steering
    case 16:
      gust(-1,.39,2.65,-.64,6.8,8.51)
      rock(-2,.65,7.54,6.36);cove(0,'wood')
      fair('volley',[[2.52,.57,1],[-3,-1.5,0],[3.94,-1.82,1],[-2.5,1.27,0]])
      return arc
    case 17:
      fork(low('garden'),high('wood'),1.55);rope('return')
      springboard(-1,.53)
      return lightPass+' Верните его обратно, затем прыгайте на крышу кондитерской.'
    case 18:
      bank();cove(1,'wood');sluice(1,false,true)
      fork(low('ruin'),high('wood'),1.36);jump()
      return winch+' На следующей развилке прыгните с двух кругов вместе.'
    case 19:
      fork(low('wood'),high('garden'),1.45);cargo(1)
      bank();hand(1);socket(0)
      return 'Тюк передаёт Луше первое письмо на нижней площадке.'
    case 20:
      springboard(1,.57);cove(1,'garden',-.87)
      wood(0,2.09,7.2,7);wing(0,'pad','light',.45,'sweep')
      bridge(0,.72,6.6,7.3)
      return 'Луша, на левый балкон. Передвигайтесь вперёд и назад, дважды проведите луч через кольца.'
    case 21:
      plates('130',1)
      fair('table',[[-1.77,1.53],[1.44,1.82],[.5,-1.95]])
      return press+' '+red
    case 22:
      steps(-1,.39);cove(1,'sand',-.75)
      yard('urchin',0,1.23)
      return climb+' '+hedgehog
    case 23:
      garden(-1,.65,8.8,7,1.49);cove(0,'ruin')
      fair('boat',[[2.65,1.77],[-1.97,-1.9],[1.85,-1.52],[0,1.96]],2)
      return steering+' После каждых ворот меняйтесь местами.'
    case 24:
      yard('urchin')
      fork(low('wood'),high('garden'),1.3)
      rope('relay')
      return hedgehog+' '+lightPass
    case 25:
      bank();sluice(0,true,true)
      yard('gull')
      return winch+' '+gull
    case 26:
      yard('eel',-1);cove(0,'rock')
      springboard(-1,.61);wing(1,'lever','echo',.48)
      bridge(1,1.78,7,6)
      return eel+' '+song
    case 27:
      yard('eel');post()
      bank();sluice(1,true)
      return eel+' '+sl
    case 28:
      fair('volley',[[-2.3,-1.94,0],[3,1.9,1],[-3.9,1.83,0],[1.9,-2,1]])
      yard('gull')
      return arc+' '+gull
    case 29:
      steps(1,.21);cove(1,'wood')
      yard('gull',.61,1.12)
      return climb+' '+gull
    case 30:
      fork(low('rock'),high('wood'),1.34);rope('sweep')
      yard('eel')
      return 'По очереди сведите луч в двух парах колец. '+eel
    case 31:
      yard('urchin',-.47)
      fair('boat',[[-3.2,.55],[2.73,-2.24],[0,2]],1)
      return hedgehog+' '+steering
    case 32:
      rock(0,.46,8.63,6.6,1.29);cove(0,'ruin',-.48)
      return 'Дальше два отдела таможни.'
    case 33:
      plates('320',2)
      yard('seal')
      return press+' Палычу ответьте по очереди.'
    case 34:
      gust(-1,.44,2.9,0,7.5,8.17)
      bank(1);cove(1)
      yard('seal',.7,.76)
      return 'Удержитесь против струи. Уходите в стороны от выпада Палыча и отвечайте по очереди.'
    case 35:
      fork(low('garden'),high('wood'),1.37);jump()
      yard('seal')
      return 'Синхронным прыжком отключите сигнализацию. Приманите Палыча и дождитесь остановки. Наносите удары по очереди.'
    case 36:
      ice(.2,.18,9,7,1.22)
      fair('table',[[-1.55,-1.9],[1.95,.77],[-.83,1.94]],1)
      return red+' На льду и бегунки, и жемчужина скользят дольше.'
    case 37:
      fork(low('ice'),high('wood'),1.34);rope('relay')
      bank();sluice(1,true)
      return lightPass+' '+sl
    case 38:
      ice(-1,.47,8.2,7.68,1.36);cove(0,'ice')
      fair('volley',[[-2.4,1.4,0],[2.55,-1,1],[-3.92,-1.8,0]],1)
      return arc+' Начинайте торможение до круга.'
    case 39:
      ice(1,.1,8.56,6.82,1.3);cargo(1)
      lift(1,.32,3.14)
      ice(0,3.56,9.61,7.91,1.62);hand(1)
      fork(low('wood',1.73),high('ruin',2.5));socket(0)
      bridge(0,.75,6.88,6.38,1.27)
      return 'Поднимитесь вдвоём с письмом. На катке Тюк передаёт его Луше. Затормозите перед развилкой.'
    case 40:
      ice(-1.68,.27,6.89,7.64,1.4)
      along(1,'ice',.8,6.7,7.7,1.42)
      wing(1,'pad','light',.24,'sweep')
      bridge(3,.53,7.78,6.48,1.45)
      return 'На второй льдине Тюк выходит на боковой уступ. Проведите луч через две пары колец.'
    case 41:
      garden(1,.73,8,6.7,1.51);cove(1,'garden')
      fair('table',[[1.84,.67],[.5,-1.83],[-1.64,1.38]],2)
      return red+' После каждого попадания оси меняются местами.'
    case 42:
      fork(low('wood'),high('ice'),1.42);jump()
      yard('gull',0,.22)
      return 'Вместе прыгните с кругов разного сцепления. '+gull
    case 43:
      yard('eel')
      fair('boat',[[2.14,1.82],[-3.3,-1.94],[-1.2,1.89],[0,-1.27]],2)
      return eel+' '+steering+' За воротами меняйтесь местами.'
    case 44:
      ice(.5,.33,8.26,7.7,1.31);cove(1,'ruin')
      plates('2013',1)
      return 'Отпустите стик до края льда. '+press
    case 45:
      fair('volley',[[3,1,1],[-2,-2,0],[2.7,-2,1],[-3.8,1.8,0],[1.85,1.64,1]],1)
      yard('urchin')
      return arc+' '+hedgehog
    case 46:
      springboard(.47,.11);cove(1,'ice')
      return 'Со льдины летите на верхнюю полку.'
    case 47:
      fork(low('ice'),high('ice'),1.32);rope('return')
      yard('eel');bank();sluice(0,true,true)
      return lightPass+' На обратной передаче поменяйтесь ролями. '+eel+' '+winch
    // Later streets keep their district's main mechanic but remove
    // repeated deliveries between the two halves of a set piece.
    case 49:
      ice(.38,.24,8.3,7.2,1.5)
      wing(1,'lever','echo',.57)
      bridge(.7,.47,6,5.8)
      return song
    case 50:
      springboard(-.84,.42);wing(0,'lever','echo',.23)
      bridge(-.2,1.82,7,6.4);yard('urchin')
      return song+' '+hedgehog
    case 51:
      yard('eel')
      steps(1,.34);wing(1,'lever','echo',.48)
      bridge(.72,1.64,6.54,6.8)
      return eel+' '+climb+' '+song
    case 53:
      fork(low('ice'),high('wood'),1.48);tune()
      bridge(.27,.36,7,6)
      fair('volley',[[2.93,1.1,1],[-1.9,-1.77,0],[3,-2,1],[-3.97,2.2,0]])
      return song+' '+arc
    case 54:
      yard('eel')
      garden(-1,.8,7.41,7);cove(0)
      wing(1,'lever','echo',.67);bridge(.65,.58,7,6)
      return eel+' '+song
    case 55:
      yard('gull',-1)
      fair('table',[[-1.72,-.97],[1.97,-1.85],[-.84,2.15],[1.74,.46]],2)
      return gull+' '+red+' Услышав звон, меняйте оси.'
    case 58:
      steps(0,.28)
      fork(low('ice',1.68),high('rock',2.34),1.28)
      tune();bridge(.43,1.48,7,6)
      yard('bell')
      return climb+' '+song+' Услышав отклик колокола, бейте со второго края.'
    case 59:
      fair('boat',[[2.57,1.84],[-2.68,-1.71],[2.3,-.3],[0,1.86]],2)
      yard('bell')
      return steering+' Каждый раз меняйтесь местами, а у колокола дождитесь отклика перед ответным ударом.'
    case 72:
      sink(.37,.23,7.2,6.1);springboard(.68,.24)
      fork(low('garden',2.07),high('wood',1.79),1.43)
      rope('sweep',1.41)
      return 'Треснувшая плитка уходит под воду. Прыгните на пружину. На двух берегах дважды сведите луч.'
    case 73:
      fork(low('wood'),high('ruin'),1.46);rope('return')
      sink(1,.46,7.2,6.1)
      bank();sluice(1,true,true)
      return lightPass+' Передайте свет обратно и уходите с тонущей крыши. '+winch
    case 75:
      sink(-.54,.34,7.3,5.9);yard('gull')
      return gull
    case 76:
      fork(low('wood'),high('garden'),1.47)
      cargo(1);sink(-.1,.32,8.12,6.84)
      hand(1);fork(low('garden'),high('rock'),1.42);socket(0)
      bridge(0,.47,7.42,6.19)
      fair('table',[[2.14,-1.7],[-2.03,1.74],[-1.47,-1.95],[1.35,1.56]],1)
      return 'Перехватите посылку на тонущем острове и поднимите мост из левого сада. '+red
    case 77:
      yard('eel',0,.33)
      sink(.35,.21,7.42,6.47)
      bank();sluice(0,true)
      return eel+' '+sl
    case 79:
      bank(-1);cove(0,'ice');wing(1,'lever',true,.56)
      bridge(0,.48,6.55,6.64)
      return 'Переведите рычаги по счёту.'
    case 80:
      steps(-.82,.37)
      fork(low('ruin',1.76),high('ice',1.31),1.36);rope('relay',.81)
      yard('gull')
      return climb+' '+lightPass+' '+gull
    case 81:
      sink(-1,.14,7.47,5.68)
      springboard(-1.26,.38)
      ice(.18,1.78,8.42,6.1,1.52)
      fair('volley',[[-3.29,-1.55,0],[3.89,1.64,1],[-2.8,2.09,0],[2.69,-1.71,1]],1)
      return 'С падающей крыши прыгните на пружину и поднимитесь над рынком. '+arc
    case 82:
      lift(.36,.38,3.62)
      garden(.58,4.12,8.8,7.1);cove(1,'ruin')
      fork(low('rock',2.88),high('wood',2.33),1.41);jump()
      return 'Ищите звезду справа от крыши. Разойдитесь и взлетите с кругов вместе.'
    case 87:
      yard('eel',-.84)
      return eel
    case 89:
      bank();tune();bridge(0,.39,7.1,6.1)
      yard('eel')
      fork(low('ice'),high('rock'));rope('sweep')
      return song+' '+eel+' Дважды сведите луч на разных берегах.'
    case 90:
      fair('boat',[[-2.79,1.67],[2.84,-2],[-2.53,-1.92],[2.37,2.13],[0,.71]],2)
      fork(low('garden'),high('ice'));rope('return')
      return steering+' После каждых ворот меняйтесь. '+lightPass
    case 91:
      yard('gull')
      return gull
    case 93:
      springboard(-1,.36);cove(1,'ruin')
      ice(.38,1.92,8,7)
      yard('collector')
      return 'На верхнем ярусе спрятана звезда. Зайдите к Сборщику с двух сторон.'
    case 94:
      fork(low('rock'),high('garden'));chord()
      bridge(0,.47,7.41,6.4);sink(.37,.48,7,5.8)
      steps(1,.48);yard('collector',0,1.82)
      bridge(.5,.52,7.72,6.6)
      return 'Дёрните рукоятки вместе. '+climb+' Обойдите Сборщика с двух сторон.'
    case 95:
      fork(low('garden'),high('wood'));rope('return')
      bank();tune();bridge(0,.12,8.04,5.8,1.16)
      return lightPass+' Последний раз верните его напарнику. '+song
  }
}
