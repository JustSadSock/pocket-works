import { slots } from './grafts.mjs'

// Radiograph as viewed from the front. The patient's left is screen right.
// Anchor, organ and hit target are keyed by the same anatomical slot.
const probes = [
  [1, -18, 62],
  [3, -41, 66],
  [5, -43, 192],
  [6, -51, 272],
  [9, -124, 331],
  [11, -51, 521],
  [2, 12, 27],
  [0, 18, 62],
  [4, 18, 219],
  [7, 2, 302],
  [8, 124, 331],
  [10, 51, 521],
]
const labels = [
  'Л. глаз',
  'П. глаз',
  'Мозг',
  'Слух',
  'Сердце',
  'Лёгкие',
  'Нервы',
  'Спина',
  'Л. рука',
  'П. рука',
  'Л. нога',
  'П. нога',
]
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const pair = (draw) => [-1, 1].map((s) => `<g transform="scale(${s} 1)">${draw(s)}</g>`).join('')
const style = `
.anatomy{
 position:relative; display:block; width:100%; aspect-ratio:4/5; max-height:min(70dvh,630px); min-height:0;
 container-type:size; isolation:isolate; --bone:#ded2ae; --graft:#fa5936;
 color:var(--bone); user-select:none; -webkit-user-select:none;
}
.anatomy svg {position:absolute; top:0; left:50%; transform:translateX(-50%); width:min(62cqw,58.333cqh); height:100%; pointer-events:none}
.anatomy .bonefield{stroke:currentColor;stroke-linejoin:round;stroke-linecap:round;fill:none;stroke-width:1.5}
.anatomy .osseous{fill:currentColor;fill-opacity:.27}
.anatomy .ink{fill:currentColor;fill-opacity:.8;stroke-width:.8}
.anatomy .worn{opacity:.51;stroke-width:1.1}
.anatomy .fitted{color:var(--graft)}
.anatomy .lit-probe{color:#fff2ca;stroke-width:2.4}
.anatomy .fitted.lit-probe{color:#ff7554}
.anatomy .lit-probe .probe{stroke-dasharray:6 3;animation:ndy-scan 6s infinite linear}
@keyframes ndy-scan{to{stroke-dashoffset:-90}}
@media(prefers-reduced-motion:reduce){.anatomy .lit-probe .probe{animation:none}}
:is(#flat .anatomy,.anatomy) button[data-slot]{
 box-sizing:border-box; margin:0; padding:0; background:transparent;
 border:0; outline-offset:-2px; box-shadow:none; text-transform:uppercase;
 position:absolute; display:flex; align-items:center; justify-content:center;
 border-radius:0; height:16.666%; width:26%; min-height:0; min-width:0;
 font:700 clamp(10px,3.48cqw,17px)/1 'Arial Narrow',Arial,sans-serif;
 color:inherit; cursor:pointer; touch-action:manipulation; letter-spacing:.03em;
}
:is(#flat .anatomy,.anatomy) button[data-slot] span{
 display:flex; align-items:center; justify-content:center;
 position:relative; width:100%; height:min(65%,44px);
 background:#191a15; border:1px solid #ded2ae64; box-sizing:border-box; pointer-events:none;
}
:is(#flat .anatomy,.anatomy) button[data-slot]::before{content:"";position:absolute;width:max(0px,calc(24cqw - 29.166cqh + 1px));background:currentColor;height:1px;opacity:.61;pointer-events:none}
:is(#flat .anatomy,.anatomy) button[data-slot]:nth-of-type(-n+6)::before{left:100%}
:is(#flat .anatomy,.anatomy) button[data-slot]:nth-of-type(n+7)::before{right:100%}
:is(#flat .anatomy,.anatomy) button[data-slot].fitted::before{background:var(--graft)}
:is(#flat .anatomy,.anatomy) button[data-slot][aria-pressed=true] span{color:#121310;background:var(--bone);border-color:transparent}
:is(#flat .anatomy,.anatomy) button[data-slot].fitted span{color:var(--graft);border-color:var(--graft)}
:is(#flat .anatomy,.anatomy) button[data-slot].fitted span::after{
 content:"";position:absolute;top:0;right:0;border:clamp(3px,1cqw,6px) solid transparent;
 border-top-color:currentColor;border-right-color:currentColor
}
:is(#flat .anatomy,.anatomy) button[data-slot].fitted[aria-pressed=true] span{color:#121310;background:var(--graft)}
:is(#flat .anatomy,.anatomy) button[data-slot]:active span{transform:scale(.94)}
:is(#flat .anatomy,.anatomy) button[data-slot]:focus-visible{outline:2px solid white}
@media(hover:hover){:is(#flat .anatomy,.anatomy) button[data-slot]:hover span{border-color:#fff5d9}}
`

function skeleton(state) {
  // Outer skin, section hatching, clavicles, scapulae and iliac crests.
  return pair(
    (s) => `
   <path class="worn" fill="url(#film-hatch)" d="M0 10Q46 9 39 55L36 87L24 97L24 117Q38 133 80 139Q110 145 108 189L114 218L110 254Q132 279 139 349L153 373L149 408L140 418L126 406L104 370L111 351Q87 305 88 276L74 247L69 205Q65 225 58 253L64 325Q84 352 66 428L57 485L65 545L51 642L73 676L69 697L29 699L21 668L28 642L26 593L24 545L27 479L13 404L0 373"/>
   <path class="worn" d="M16 92L7 137M27 120L10 145L67 139L82 154L34 170M107 173L97 200L105 246M73 238L82 193M58 264L46 289L65 322M32 413L46 477M58 499L53 555L36 598"/>
   <path class="osseous" d="M4 145Q33 139 58 138Q87 136 91 151L70 157L65 147L12 153L5 156Z"/>
   <path class="osseous" d="M4 329L21 321Q41 294 61 311L59 335L44 348Q54 366 31 375L6 371L12 348Z"/>
   <path fill="#121310" d="M12 357Q23 341 33 355Q34 365 14 365Z"/>
   <path d="M11 329L34 342L48 313L40 327M54 313L39 340L34 343"/>
   <g class="${state(s > 0 ? 8 : 9)}">
    <path class="osseous" d="M82 160Q91 150 98 161L93 175L104 251L110 261L101 268L89 264L94 251L80 177Z"/>
    <path d="M85 178L99 253M109 268L121 315"/>
    <path class="osseous" d="M90 267L97 267L123 344L114 349L115 338ZM102 268L111 268L134 344L126 344L121 316Z"/>
    <path class="ink" d="M114 353L132 348L135 358L118 361ZM118 363L126 362L114 382L110 381Z"/>
    ${repeat(4, (i) => `<path class="osseous" d="M${119 + i * 5} 364l${5 + i} 16l-4 2l-6 -17ZM${121 + i * 6} 385l${5 - i} ${13 + (i % 2) * 3}l-3 2l-6 -13ZM${126 + i * 6} ${402 + (i % 2) * 3}l4 9l-4 2l-3 -10Z"/>`)}
    ${repeat(5, (i) => `<path class="worn" d="M${93 + i * 2} ${272 + i * 7}l14 -5"/>`)}
   </g>
   <g class="${state(s > 0 ? 10 : 11)}">
    <path class="osseous" d="M37 360Q33 346 45 348L55 357Q75 342 64 374L46 466L54 480Q60 493 45 492L28 491Q21 484 32 472L49 371Z"/>
    <path d="M57 373L39 470M35 486L40 476L48 486"/>
    <path class="ink" d="M34 493L47 493L42 505L36 505Z"/>
    <path class="osseous" d="M27 502L46 506L41 532L41 628L49 642L32 646L34 629L31 543ZM52 505L58 511L46 631L43 621Z"/>
    <path class="osseous" d="M33 649L46 647L58 669L50 677L31 671Z"/>
    ${repeat(5, (i) => `<path class="ink" d="M${31 + i * 6} 674l5 -2l${i + 1} 12l-5 1ZM${32 + i * 7} 688h5l1 ${8 - i}h-5Z"/>`)}
    ${repeat(8, (i) => `<path class="worn" d="M${52 - i * 1.4} ${380 + i * 8}l8 3"/>`)}
   </g>
   <g class="${state(5)}">
    <path class="osseous" d="M10 202Q6 172 24 156Q54 151 60 221L54 246L15 232Z"/>
    <path d="M2 154Q25 165 31 193L37 217M24 178L42 174L50 184M26 186L20 208M31 196L48 204L52 219M38 200L43 189M46 203L44 216M33 206L23 220"/>
   </g>
   ${repeat(10, (i) => {
     const y = 161 + i * 9,
       w = Math.round(43 + 24 * Math.sin(i * 0.29)),
       end = y + 5 + i * 1.5
     return `<path class="osseous" d="M6 ${y}Q${w} ${y - 17} ${w} ${end}Q${w - 11} ${y - 7} 7 ${y + 4}Z"/>`
   })}
   <g class="${state(6)}">
    <path d="M4 102L14 141L77 154L100 259L120 342M4 218L18 247L51 272L43 299L31 300L46 363L34 489L37 632"/>
    ${repeat(7, (i) => `<path d="M2 ${231 + i * 11}q${25 + i * 4} 16 ${39 + i * 2} 15l-7 5"/>`)}
   </g>
  `,
  )
}

function organs(state) {
  return `
  <g class="${state(7)}">
   ${repeat(28, (i) => {
     const wide = i < 5 ? 6 : i < 17 ? 8 : 10,
       y = 101 + i * 8.34
     return `<path class="osseous" d="M-${wide} ${y}l${wide} 2l${wide} -2l3 2l-2 5H-${wide + 1}l-2 -5Z"/>`
   })}
   <path class="ink" d="M-14 336L14 336L0 365Z"/>
  </g>
  <g class="${state(4)}">
   <path fill="#121310" d="M5 215Q-6 200 5 194L1 179L8 179L16 193L21 185L19 177L26 178Q35 186 27 197Q45 206 27 237Z"/>
   <path class="osseous" d="M5 215Q-6 200 5 194L1 179L8 179L16 193L21 185L19 177L26 178Q35 186 27 197Q45 206 27 237Z"/>
   <path d="M4 200L19 196L31 200M12 194L18 203L16 212L23 225L24 212L33 208"/>
  </g>
  <path class="osseous" d="M-38 53Q-43 6 0 8Q45 7 38 54L35 77L25 84L20 100L0 106L-20 100L-25 84L-35 77Z"/>
  <path d="M0 65L-6 77L0 75L6 77ZM-29 77L-15 83L-13 96L0 98L13 96L15 83L29 77M-9 80L10 80"/>
  ${repeat(8, (i) => `<path d="M${-13 + i * 3.7} 87v7"/>`)}
  <g class="${state(2)}">
   ${pair(
     () => `<path class="ink" d="M2 17Q9 7 19 18Q35 17 33 37Q38 48 18 44L2 49Z"/>
    <path stroke="#121310" d="M4 40Q17 38 11 30L19 25L17 15M14 38Q30 40 22 29L32 27M5 20L11 25L5 29"/>`,
   )}
  </g>
  ${pair(
    (
      s,
    ) => `<g class="${state(s > 0 ? 0 : 1)}"><path fill="#121310" d="M8 56Q21 48 29 57Q33 68 17 71Q6 70 8 56Z"/>
   <circle cx="18" cy="62" r="7"/><circle cx="18" cy="62" r="3" fill="currentColor"/></g>
   <g class="${state(3)}"><path class="osseous" d="M37 56Q52 53 45 67L36 82Z"/><path d="M39 61L43 60L39 68"/></g>`,
  )}
 `
}

export function bodyMap(selected, equipped = [], marks = []) {
  const state = (i) => (equipped[i] ? 'fitted ' : '') + (selected === i ? 'lit-probe' : '')
  const leads = probes
    .map(([id, x, y], index) => {
      const s = Math.sign(x),
        ey = 60 + 120 * (index % 6)
      return `<g class="${state(id)}" opacity="${selected === id || equipped[id] ? 1 : 0.62}">
      <path d="M${x} ${y}H${s * (Math.abs(x) + 16)}L${s * 174} ${ey}H${s * 210}" stroke="#121310" stroke-width="4"/>
      <path d="M${x} ${y}H${s * (Math.abs(x) + 16)}L${s * 174} ${ey}H${s * 210}"/>
      <circle cx="${x}" cy="${y}" r="5" fill="currentColor" stroke="#121310" stroke-width="2"/>
      ${selected === id ? `<circle class="probe" cx="${x}" cy="${y}" r="19"/><circle cx="${x}" cy="${y}" r="14" stroke-width="1"/>` : ''}
    </g>`
    })
    .join('')
  const targets = probes
    .map(([id, x], i) => {
      const { available, fitted, fresh } = marks[id] || {}
      const details = fitted || (equipped[id] ? 'установлен имплант' : '')
      const label = [slots[id], details, fresh && 'новая находка'].filter(Boolean).join(', ')
      return `<button type="button" aria-pressed="${id === selected}" aria-label="${label}"
        class="${state(id)} ${available ? 'loaded' : ''}" data-slot="${id}"
        style="${x < 0 ? 'left' : 'right'}:0;top:${((i % 6) * 100) / 6}%">
        <span>${labels[id]}${fitted ? `<em>${fitted}</em>` : ''}
          ${fresh ? '<i class="fresh-tab" aria-hidden="true"></i>' : ''}
        </span></button>`
    })
    .join('')
  return `<div class="anatomy"><style>${style}</style>
    <svg class="bonefield" viewBox="-210 0 420 720" preserveAspectRatio="none" aria-hidden="true">
     <defs>
      <pattern id="film-hatch" patternUnits="userSpaceOnUse" width="6" height="6"><path stroke="#ded2ae" stroke-opacity=".37" d="M-1 5L5 -1M1 7L7 1"/></pattern>
     </defs>
     ${skeleton(state)}${organs(state)}${leads}
    </svg>${targets}</div>`
}
