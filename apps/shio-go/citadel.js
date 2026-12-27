// The two counters and engraved branches share the light of the valley.
const leaves = Array.from(
  { length: 7 },
  (_, i) =>
    `<path transform="translate(${18 + i * 15} ${-4 + i * 0.8}) scale(${0.55 + i * 0.09})" d="M0 0Q-7 -10 -17 -10Q-12 -1 0 0M0 3Q-9 12 -19 11Q-10 4 0 3"/>`,
).join('');
export const frontispiece = `<svg aria-hidden="true" class="seal" viewBox="0 0 340 62">
<defs>
<linearGradient id="gilt" x2=".22" y2="1"><stop stop-color="#fff9d8"/><stop offset=".3" stop-color="#eeb65e"/><stop offset=".48" stop-color="#9b6026"/><stop offset=".7" stop-color="#ffebad"/><stop offset="1" stop-color="#b9813c"/></linearGradient>
<radialGradient id="jet" cx=".28" cy=".23" r=".8"><stop stop-color="#94a1b1"/><stop offset=".28" stop-color="#323b4b"/><stop offset=".8" stop-color="#03060b"/><stop offset="1" stop-color="#272a35"/></radialGradient>
<radialGradient id="pearl" cx=".28" cy=".23" r=".8"><stop stop-color="#fff"/><stop offset=".4" stop-color="#fff8e4"/><stop offset=".87" stop-color="#b8a489"/><stop offset="1" stop-color="#f7e7c5"/></radialGradient>
<g id="sprig" fill="url(#gilt)"><path d="M0 -6Q65 1 121 0L137 2L123 4Q40 2 0 -6"/>${leaves}<path d="M113 1Q90 -26 76 -12Q69 -5 80 -4Q75 -14 90 -11Q98 -10 113 1M119 2L128 -6L137 2L128 10Z"/></g>
</defs>
<use href="#sprig" transform="translate(0 30)"/><use href="#sprig" transform="translate(340 30) scale(-1 1)"/>
<g stroke="url(#gilt)" stroke-width="2"><circle cx="184" cy="29" r="19" fill="url(#pearl)"/><circle cx="155" cy="34" r="21" fill="url(#jet)"/></g>
<path fill="url(#gilt)" d="M145 44L148 30L145 27V23H149V26H153V23H157V26H161V23H165V27L162 30L165 44H158V39A3 3 0 0 0 152 39V44Z"/>
</svg>`;
export const tools = {
  archive: 'M5 5h22v5H5zM7 11v15h18V11M13 15h6',
  rules:
    'M3 6q7 -2 13 2q6 -4 13 -2v19q-6 -2 -13 2q-7 -4 -13 -2ZM16 8v19M7 11l5 1m-5 4 5 1m8 -5 5 -1m-5 6 5 -1',
  settings:
    'M13 3h6l1 4 3 1 4 -1 3 5 -4 3v3l3 3 -3 5 -4 -2 -3 2 -1 4h-5l-1 -5 -3 -1 -4 1 -3 -5 4 -3v-3l-3 -3 3 -5 4 2 3 -1ZM21 16a5 5 0 1 1 -10 0a5 5 0 1 1 10 0',
};
