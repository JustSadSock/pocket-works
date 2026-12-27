// Hand-drawn cut-paper frontispiece. All coordinates are in the same 480 x 640 print.
const trees = Array.from({ length: 30 }, (_, i) => {
  const x = i * 17 - 10,
    height = 33 + ((i * 37) % 45) + Math.abs(x - 240) * 0.3;
  return (
    '<use href="#fir" transform="translate(' +
    x +
    ' ' +
    (510 - Math.abs(x - 240) * 0.28) +
    ') scale(' +
    height / 100 +
    ')"/>'
  );
}).join('');
const paving = Array.from({ length: 13 }, (_, i) => {
  const d = (i - 6) * 48;
  return ' M' + (240 + d) + ' 484L' + (240 + 2 * d) + ' 640';
}).join('');
const battlements = Array.from(
  { length: 10 },
  (_, i) => '<rect x="' + i * 16 + '" y="-7" width="9" height="9"/>',
).join('');
export const frontispiece = `<svg class="citadel" viewBox="0 0 480 640" preserveAspectRatio="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#eee0c0"/><stop offset=".64" stop-color="#ffefcb"/><stop offset="1" stop-color="#dab58a"/></linearGradient>
 <linearGradient id="valley" x2="0" y2="1"><stop stop-color="#52767a"/><stop offset="1" stop-color="#bdc0a2"/></linearGradient>
 <linearGradient id="slope" x2="0" y2="1"><stop stop-color="#34474d"/><stop offset="1" stop-color="#161b23"/></linearGradient>
 <linearGradient id="fade" x2="0" y2="1"><stop stop-color="#161b23" stop-opacity="0"/><stop offset="1" stop-color="#161b23"/></linearGradient>
 <radialGradient id="onyx" cx=".3" cy=".17" r=".86"><stop stop-color="#556971"/><stop offset=".52" stop-color="#182633"/><stop offset="1" stop-color="#070e15"/></radialGradient>
 <radialGradient id="ivory" cx=".34" cy=".18" r=".85"><stop stop-color="#fffdf0"/><stop offset=".68" stop-color="#eadbbb"/><stop offset="1" stop-color="#af936b"/></radialGradient>
 <path id="fir" d="M0 -100l-8 29 4 -1 -10 23 8 -3 -14 27 11 -4 -15 29H24L8 -29 18 -25 6 -51 14 -49 4 -72 8 -71Z"/>
 <g id="tower"><path fill="#1c3342" d="M-22 0v-93h44V0"/><path fill="#f5d69e" d="M-20 -91H4V0H-20Z"/><path fill="#ad7952" d="M4 -91H19V0H4Z"/>
 <path fill="#233946" d="M-26 -92l7 -9L0 -147 18 -102 26 -92Z"/><path fill="#913a30" d="M0 -147l-8 45 -11 3Z"/><path fill="#cc6744" d="M-8 -102L0 -147 3 -102Z"/>
 <path stroke="#203342" stroke-width="4" d="M-12 -78v15m9 -15v15m14 -15v15m-24 21v13M-2 -42v13"/>
 <path stroke="#744933" stroke-width="2" d="M-23 -88h45m-42 35h39"/>
 </g>
 <g id="standard"><path stroke="#48352d" stroke-width="2" d="M0 0v-49"/><path class="pennon" fill="#992938" d="M0 -47C16 -56 28 -40 53 -48L40 -37 51 -29C28 -19 22 -39 0 -28Z"/><circle cy="-50" r="3" fill="#ab744a"/></g>
 <g id="wing"><path d="M0 0q9 0 13 7Q17 -1 29 -2" fill="none" stroke="#283d42" stroke-width="2.6"/></g>
</defs>
<path fill="url(#sky)" d="M0 0h480v640H0Z"/>
<circle cx="242" cy="317" r="127" fill="#edb35d"/>
<circle cx="242" cy="317" r="134" fill="none" stroke="#bc8b51"/>
<path fill="#ffedc9" d="M0 215h54l19 6 74 4 -25 6H0ZM480 265h-65l-17 6 -86 3 61 7h107ZM0 280h62l32 8h102l-47 6H0Z"/>
<g class="birds"><use href="#wing" transform="translate(65 259) scale(.72)"/><use href="#wing" transform="translate(101 246) scale(.45)"/><use href="#wing" transform="translate(87 234) scale(.39)"/></g>
<path fill="#89a1a1" d="M0 309l52 -27 31 27 15 -8 37 38 58 -53 43 36 38 -29 42 28 42 -52 17 16 31 -54 74 77v142H0Z"/>
<path fill="#f7e6c7" d="M31 293l21 -11 31 27 -26 -11 -3 15 -7 -15 -24 8ZM347 285l11 -16 17 16 31 -54 49 52 -37 -20 3 16 -16 -14 -6 23 -5 -10 -21 21 -15 -19Z"/>
<path fill="url(#valley)" d="M0 280l57 53 36 -11 42 37 81 17 100 -36 23 2 45 -37 15 9 81 -50v215H0Z"/>
<path fill="#32545b" d="M0 312l77 59 41 -11 56 37 140 -4 40 -32 40 -9 86 -47v175H0Z"/>
<path fill="#a2b6a4" d="M0 389l84 8 71 -2 -20 11 -135 8Zm480 -16l-99 17 56 1 -119 15 162 -6Z"/>
<path fill="#213743" d="M0 358l142 77 130 -17 80 16 128 -71v137H0Z"/>
<path fill="#ac7b52" d="M66 478l57 -37 30 -59 153 -17 49 61 60 57Z"/>
<path fill="#5c5045" d="M91 475l49 -51 27 -31 -12 44 26 -13 -22 51Zm183 -83 40 12 53 66 -92 -20Z"/>
<g transform="translate(233 365)">
 <path fill="#263743" d="M-41 0v-104h82V0Z"/>
 <path fill="#fae0ae" d="M-38 -99H4V0H-38Z"/><path fill="#bf8d5c" d="M4 -99h33V0H4Z"/>
 <path fill="#273747" d="M-48 -102l9 -11 17 -45h38l23 45 8 11Z"/>
 <path fill="#953636" d="M-39 -113l17 -45h38l-12 45Z"/>
 <path fill="#e17c4d" d="M-39 -113l17 -45h8l-17 45Z"/>
 <use href="#standard" x="-4" y="-158"/>
 <path stroke="#2a3744" stroke-width="6" d="M-28 -86v23m11 -23v23m11 -23v23m22 -23v23m11 -23v23"/>
 <path fill="#96313a" d="M-24 -50H-3v42L-14 3l-10 -11Z"/>
</g>
<use href="#tower" transform="translate(174 374) scale(.79)"/><use href="#tower" transform="translate(298 372) scale(.93)"/>
<use href="#standard" transform="translate(298 236) scale(.67)"/>
<path fill="#d8ad76" d="M149 347h175v61H149Z"/>
<g transform="translate(156 348)" fill="#e7bd84">${battlements}</g>
<path stroke="#774b37" stroke-width="4" d="M150 355h165M150 397h165"/>
<use href="#tower" transform="translate(148 410) scale(.63)"/><use href="#tower" transform="translate(334 411) scale(.61)"/>
<path fill="#723232" d="M179 359h17v29l-9 8 -8 -8ZM285 359h16v29l-8 8 -8 -8Z"/>
<path fill="#efd19c" d="M207 416v-75h-4v-18h10v8h9v-8h12v8h10v-8h12v8h10v-8h10v18h-4v75Z"/>
<path fill="#162734" d="M219 416v-33q0 -17 20 -27 21 10 21 27v33Z"/>
<path stroke="#673f33" stroke-width="3" d="M209 344h61"/>
<path fill="#efc282" d="M221 412h37l-50 25 88 8 -37 43h-66l68 -36 -90 -11Z"/>
<g fill="#162830">${trees}</g>
<path fill="url(#slope)" d="M0 451L126 473 237 482 357 470 480 444V640H0Z"/>
<path d="M0 493H480M0 511H480M0 537H480M0 573H480M0 626H480${paving}" stroke="#c9ae78" stroke-width="1.3" opacity=".51" fill="none"/>
<g transform="translate(240 528)">
 <ellipse cx="7" cy="13" rx="48" ry="20" fill="#080e15" opacity=".84"/>
 <ellipse rx="45" ry="25" fill="url(#onyx)" stroke="#080e15" stroke-width="2"/>
 <ellipse cy="-5" rx="36" ry="17" fill="none" stroke="#d4ad65" stroke-width="2"/>
 <path fill="#dfb678" d="M-14 -14h6v4h5v-4h6v4h5v-4h6l-3 7 2 10H4v-5h-8v5h-9l2 -10Z"/>
</g>
<ellipse cx="153" cy="509" rx="32" ry="15" fill="#131c24"/><ellipse cx="150" cy="501" rx="32" ry="17" fill="url(#ivory)"/>
<ellipse cx="335" cy="509" rx="32" ry="15" fill="#131c24"/><ellipse cx="332" cy="501" rx="32" ry="17" fill="url(#ivory)"/>
<path fill="url(#fade)" d="M0 545h480v95H0Z"/>
</svg>`;
