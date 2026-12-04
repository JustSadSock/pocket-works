import {E} from '../../engine.js';

const reasons={
 water:'Русло · сильное замедление',
 marsh:'Топкий грунт · сильное замедление',
 wood:'Лес · сильное замедление',
 grade:'Подъём · сильное замедление',
 terrain:'Местность · сильное замедление'
};

// Sample the intended centreline, not the troops or the space around them.
export function terrainSections(state,unit,points){
 const field=E.forState(state), spec=field.spec(unit), sections=[];
 let current=null;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
  if(!length)continue;
  const heading=Math.atan2(dy,dx),count=Math.ceil(length/4);
  const at=t=>({x:a.x+dx*t,y:a.y+dy*t});
  for(let j=0;j<count;j++){
   const mid=at((j+.5)/count);
   const {land,surface,grade}=field.movementTerrain(state.terrain,mid,heading,spec);
   const ground=land.move*surface,pace=ground*grade;
   if(pace>=.6){current=null;continue}
   const cause=ground>=.6&&grade<1?'grade':land.water?'water':land.marsh?'marsh':land.wood?'wood':'terrain';
   if(current?.cause!==cause){
    current={cause,label:reasons[cause],points:[at(j/count)],pace,anchor:mid};
    sections.push(current);
   }
   current.points.push(at((j+1)/count));
   // Use the last lowest sample so a flat penalty is labelled toward the destination.
   if(pace<=current.pace){current.pace=pace;current.anchor=mid}
  }
 }
 return sections;
}
