import {EDGES} from './game.mjs';
const glyphs={
  grain:'<path d="M12 21V4m0 11c-5 0-7-3-7-6 4 0 7 2 7 6Zm0 3c5 0 7-3 7-6-4 0-7 2-7 6Zm0-7c4-1 5-4 4-7-3 1-4 3-4 7Z"/>',
  timber:'<path d="M7 18 14 5m-4 14L19 5m-2 0 2 1-1 5-5 9-3 1m-3-3-3-2 6-10 4-1 3 1M4 16c2-1 4 0 3 2s-4 2-4 0Z"/>',
  salt:'<path d="m12 2 8 6v9l-8 5-8-5V8l8-6Zm0 10 8-4m-8 4L4 8m8 4v10m0-20-4 8m4-8 4 8"/>',
  coin:'<circle cx="12" cy="12" r="8.3"/><path d="M12 7v10m-3-7 3-3 3 3m-3 7h3"/>',
  seal:'<path d="m12 2 3 2 3.5.5 1 3.5 2.2 3-1.8 3-1 3.5-3.6.8-3.3 3-3.3-3-3.6-.8-1-3.5-1.8-3 2.2-3 1-3.5L9 4Z"/><path d="m8 12 3 3 5-6"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  rain:'<path d="M5 13a4 4 0 0 1 1-7 5 5 0 0 1 9-1 4 4 0 1 1 4 8H5Zm2 3-2 4m8-4-2 4m8-4-2 4"/>',
  flood:'<path d="M2 10q3-4 6 0t6 0 6 0m-18 5q3-4 6 0t6 0 6 0m-18 5q3-4 6 0t6 0 6 0M12 2v5m-2-3 2-2 2 2"/>',
  wind:'<path d="M2 8h13c5 0 5-6 1-6m-14 10h17c4 0 4 5 1 5m-18-1h9c4 0 4 6 0 6"/>',
  ford:'<path d="M2 8q3-3 6 0t6 0 6 0m-18 8q3-3 6 0t6 0 6 0M7 12h3m4 0h3"/>',
  bridge:'<path d="M2 17h3a7 7 0 0 1 14 0h3M3 9h18M5 5v4m7-5v5m7-4v4"/>',
  ferry:'<path d="m3 14 3 5h12l3-5H3Zm9-11v11m0-10 6 7h-6M2 22q3-2 6 0 3-2 6 0 3-2 7 0"/>',
  arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back:'<path d="M20 12H5m6-6-6 6 6 6"/>',
  book:'<path d="M12 6c-3-3-7-3-10-2v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2Zm0 0v15"/>',
  wrench:'<path d="m4 20 10-10m-2-5 4-2 5 5-3 3-3-3m-8 6 3 3-4 4-3-3Z"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
};
export const icon=(id,cls='')=>'<svg class="ico '+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyphs[id]+'</svg>';

const buildings={
 mill:'<path fill="#d9ad74" d="M-10 5-7-10H6l3 15Z"/><path fill="#914a35" d="m-8-10 8-6 7 6Z"/><path fill="#edce9c" d="M-1-10 2-15l13-4 1 2-12 6 9 12-2 1L1-9-9 3l-2-2 10-12-11-7 1-2Z"/><path d="M-3 4v-6h5v6"/>',
 wood:'<path fill="#d1a875" d="M-12 5v-9h19v9Z"/><path fill="#924e39" d="m-16-4 9-9 16 9Z"/><path d="M-11 0H5m-11 5V0"/><path fill="#627b60" d="m5 0 4-6H7l4-8 4 8h-2l4 6h-5v5h-3V0Z"/>',
 saltworks:'<path fill="#d0aa7e" d="M-14 5V-6l8-4 7 4v11Z"/><path fill="#9c503d" d="m-16-6 10-6 9 6Z"/><path fill="#e9d8ae" d="m-5 5 4-7 5 7Zm7 0 6-11 7 11Z"/><path d="M-11 4v-5h3v5"/>',
 abbey:'<path fill="#d6bd90" d="M-15 5v-9h11v-7h8v7h11v9Z"/><path fill="#935039" d="m-17-4 6-5 7 5m4 0 10-6 7 6m-21-7 4-10 4 10Z"/><path d="M0-22v-4m-2 2h4M-1 4V-2h3v6m-12-4v2m20-2v2"/>',
 market:'<path fill="#d2ac74" d="M-14 5V-6h28V5"/><path fill="#ad583d" d="m-16-6 4-8h24l4 8Z"/><path stroke="#f0d6a6" d="m-7-7 2-6m4 6v-6m6 6-2-6m8 6-3-6"/><path d="M-12 4h24m-15 0V-4h6v8m-13-5h3m14 0h3"/>',
 smith:'<path fill="#d5ad83" d="M-14 5V-7H3v12m6 0V-14h5V5Z"/><path fill="#8c4839" d="m-16-7 8-7 12 7Z"/><path fill="#675544" d="M-9 5v-8h6v8m8-4 4-1 3 1-3 2v2H7V3Z"/><path fill="none" stroke="#9c6c56" d="M11-16q-4-3 0-6t1-5"/>',
 port:'<path fill="#bf9664" d="M-16 4h31l3-4h-25Zm2-5V-9h11v8Z"/><path fill="#a6523c" d="m-16-9 8-6 7 6Z"/><path fill="#ead6a3" d="M4 0v-15l9 12H4Z"/><path d="M-10-1v-5h3v5m-8 7v3m24-3v3"/>',
};
export function landmark(id){
 return '<svg class="landmark" viewBox="-22 -28 44 45" aria-hidden="true"><g stroke="#55462e" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"><ellipse cx="0" cy="6" rx="17" ry="4.5" fill="#8c7953" opacity=".19" stroke="none"/>'+buildings[id]+'</g></svg>';
}

const river='M360 -15C388 45 347 70 320 104C294 142 283 172 312 202C343 234 365 240 348 280C333 309 312 321 300 346C276 392 340 409 339 441Q339 478 316 511';
const branching='M630 379Q579 361 549 385T493 424Q445 463 337 442';
const trees=[
 [59,111,1],[67,134,.8],[81,143,1],[54,170,.8],[70,186,1],[46,196,.8],[87,206,.8],[52,221,1.1],
 [135,198,.73],[150,208,.9],[166,202,.8],[163,223,.9],[186,221,1],[183,244,.75],[198,241,.9],
 [47,263,1],[60,280,.8],[41,285,.8],[57,301,1],[78,296,.85],[66,317,.9],[75,336,.8],[45,332,1],
 [415,133,1],[430,153,.75],[400,159,1],[423,176,.9],[403,190,.7],[434,198,.9],[452,183,.7],
 [556,74,1],[574,85,.8],[591,81,1],[583,104,.9],[603,113,.9],
 [380,348,.8],[403,356,1],[391,376,.9],[412,388,.75],[429,384,.8],
 [553,268,.95],[574,268,.7],[589,282,1.05],[577,297,.8],[604,304,.8],
 [55,407,.8],[68,420,1],[86,430,.8],[62,442,1],[104,445,.75]
];
const forest=trees.map(([x,y,s],i)=>'<use href="#'+(i%3?'oak':'fir')+'" transform="translate('+x+' '+y+') scale('+s+')" />').join('');
const hills=[
 [61,67,1],[88,54,.75],[115,69,.8],[164,58,.9],[190,68,.72],[220,56,1.05],[241,74,.8],
 [236,182,1],[258,162,.75],[222,196,.6],[607,175,.75],[589,160,.8],
 [194,317,1],[215,302,.65],[227,331,.8],[202,347,.7],
 [457,277,.72],[434,283,.85],[411,269,.6],[465,452,.7],[489,460,.8]
].map(([x,y,s])=>'<use href="#hill" transform="translate('+x+' '+y+') scale('+s+')" />').join('');
export function mapArt(){
return `<svg class="atlas" viewBox="0 0 640 488" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<defs>
 <pattern id="fleck" patternUnits="userSpaceOnUse" width="31" height="29"><path d="m2 6 1-.2M18 3l2 .3m1 17 1-.4M9 25l2 .2m17-13 1 1" stroke="#8a693e" stroke-width=".65" opacity=".28"/></pattern>
 <pattern id="furrow" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(27)"><path d="M1 0v7" stroke="#ad8556" stroke-width="1" opacity=".72"/></pattern>
 <pattern id="watermark" width="30" height="20" patternUnits="userSpaceOnUse"><path d="M1 9q7-2 15 0m5 7h5" stroke="#e4e5c4" fill="none" opacity=".54" stroke-width="1"/></pattern>
 <path id="river-axis" d="${river}"/><path id="branch" d="${branching}"/>
 <g id="oak" stroke="#777b56" stroke-width="1" stroke-linecap="round"><path fill="#b0b38a" d="M0 5C-8 6-11-2-7-6c-2-6 5-11 9-7 7-1 10 6 6 10 3 4-2 9-8 8Z"/><path fill="none" d="M0 9v-13m0 7 4-4m-4 3-3-3"/></g>
 <g id="fir" stroke="#737a55" stroke-width="1" stroke-linejoin="round"><path fill="#a3aa80" d="m0-15-5 8h2l-5 7h3l-4 5H9L5 0h3L3-7h2Z"/><path d="M0 9V1"/></g>
 <g id="hill" stroke="#9e8a63" fill="none" stroke-linecap="round" stroke-width="1"><path fill="#d9c59a" d="M-14 6q7-2 14-19Q4-1 14 6"/><path d="m-10 4 7-7m-3 10 8-7M0 6l5-4m-1 5 3-2"/></g>
 <path id="river-name" d="M343 297Q323 336 307 348"/>
</defs>
<path fill="#ead7ab" d="M0 0h640v488H0Z"/><path fill="url(#fleck)" d="M0 0h640v488H0Z"/>
<path fill="#b4b486" opacity=".36" d="M0 86Q42 77 92 116T117 176Q113 198 153 182T210 237Q188 281 128 297T116 359Q107 390 52 385L0 399ZM373 118Q398 101 433 132L455 170Q459 198 437 217T381 213L353 189Z M366 329Q408 307 428 342T463 394Q440 413 407 400L370 397Z M552 238Q572 203 640 221V339L607 342Q558 329 539 304Z"/>
<g fill="none" stroke="#b2976c" stroke-width=".8" opacity=".68"><path d="M5 74Q74 24 184 35T275 108M8 84Q73 36 170 43T262 102M6 362Q76 364 102 382T128 460M10 375Q72 380 97 397T112 465M634 121Q589 127 582 149T613 215M634 134Q604 135 596 152T624 207M171 289q20-18 60-7t46 32m-96-18q60-19 87 19"/></g>
<g fill="#d8b980" stroke="#b99561" stroke-width="1"><path d="m142 84 46-8 33 17-17 22-48-8Z"/><path d="m158 131 45 10 19 21-8 14-47-14Z"/><path d="m507 112 34-9 31 22-9 28-46-11Z"/><path d="m527 160 32 0 7 25-37 3Z"/><path d="m165 406 58-20 42 17-27 36-55-5Z"/><path d="m556 332 33-12 31 12-20 28-44 0Z"/></g>
<g fill="url(#furrow)"><path d="m142 84 46-8 33 17-17 22-48-8Z"/><path d="m158 131 45 10 19 21-8 14-47-14Z"/><path d="m507 112 34-9 31 22-9 28-46-11Z"/><path d="m527 160 32 0 7 25-37 3Z"/><path d="m165 406 58-20 42 17-27 36-55-5Z"/><path d="m556 332 33-12 31 12-20 28-44 0Z"/></g>
${hills}${forest}
<g fill="none"><use href="#branch" stroke="#9f9770" stroke-width="13"/><use href="#branch" stroke="#aeba9f" stroke-width="10"/><use href="#river-axis" stroke="#958d64" stroke-width="59" opacity=".5"/><use href="#river-axis" stroke="#929c7e" stroke-width="51"/><use href="#river-axis" stroke="#a2b7a4" stroke-width="47"/><use href="#river-axis" stroke="#b0c1ad" stroke-width="38"/><use href="#river-axis" stroke="url(#watermark)" stroke-width="43"/><path d="M366 14q-1 30-24 56m-39 104q-2 14 17 31m26 58q-4 20-15 38m-42 66q-2 22 18 31m37 64-10 23" stroke="#ecedcd" opacity=".64" stroke-width="1.4"/></g>
<g fill="#654f34" opacity=".7" font-family="Georgia,serif" font-style="italic" text-anchor="middle" font-size="14"><text x="183" y="38" letter-spacing="2">Западный берег</text><text x="504" y="38" letter-spacing="2">Восточный берег</text></g>
<g transform="translate(55 369)" fill="none" stroke="#846340" opacity=".83"><circle r="17"/><circle r="12" stroke-width=".5"/><path fill="#96553d" d="M0-22 3-3 22 0 3 3 0 22-3 3-22 0-3-3Z"/><path fill="#e4c897" d="M0-22v22h22L3 3 0 22V0h-22l19-3Z"/><text x="0" y="-26" text-anchor="middle" fill="#674e37" stroke="none" font-family="Georgia" font-size="9">С</text></g>
<g id="roads" fill="none">${EDGES.map(([,,,d],i)=>'<path id="edge-'+i+'" class="road" d="'+d+'" />').join('')}</g>
<g id="trace" fill="none" aria-hidden="true"></g><g id="voyage" visibility="hidden"><circle r="10" fill="#9b4030" stroke="#fff2cf" stroke-width="2"/><path d="m-3 0 2 2 4-5" fill="none" stroke="#fff2cf" stroke-width="1.8"/></g>
</svg>`;
}
