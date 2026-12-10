// Panel artwork and geometry extracted from the accepted B6.2 mobile overview.
// Dynamic labels are HTML-escaped by the caller. Native buttons own input.
export function settlementOverview({name, kind, population, food}) {
  return `<section class="settlement-overview" aria-label="Обзор поселения">
  <svg viewBox="514 60 316 174" width="316" height="174" role="img"
       aria-label="${name}. ${kind}. Жители: ${population}. Еда на складе: ${food}.">
    <defs>
      <linearGradient id="d21-leather" x2=".85" y2="1"><stop stop-color="#3c2720"/><stop offset=".55" stop-color="#2c1b16"/><stop offset="1" stop-color="#211511"/></linearGradient>
      <linearGradient id="d21-button" x2="0" y2="1"><stop stop-color="#493025"/><stop offset="1" stop-color="#2a1b15"/></linearGradient>
      <linearGradient id="d21-metal" x2="1" y2="1"><stop stop-color="#d3ad72"/><stop offset=".42" stop-color="#8b6947"/><stop offset=".66" stop-color="#b18c57"/><stop offset="1" stop-color="#614831"/></linearGradient>
      <pattern id="d21-grain-leather" width="15" height="13" patternUnits="userSpaceOnUse">
      <path d="m1 2 2 1m5 3 1-2m2 6 2 1m-9-2 1 2m1-10 2 1" stroke="#d8a975" stroke-opacity=".10" fill="none" stroke-width=".75"/>
      <path d="m2 6 2-1m8-3 2 1m-6 9 1-1" stroke="#0e0806" stroke-opacity=".48" fill="none" stroke-width=".8"/>
    </pattern>
      <g id="d21-corner"><path d="M0 21V5L5 0h16v4H8L4 8v13Z" fill="url(#d21-metal)"/><path d="M2 15V6l4-4h9" fill="none" stroke="#e5c38d" stroke-width=".7"/><circle cx="8.5" cy="8.5" r="1.25" fill="#cfab71"/></g>
      <symbol id="d21-i-people" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="3"/><path d="M6 21v-3a6 6 0 0 1 12 0v3M4 11a2.5 2.5 0 0 0 0 5l-1 3m17-8a2.5 2.5 0 0 1 0 5l1 3"/></g></symbol>
      <symbol id="d21-i-food" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13h18l-3 6H6Zm4 7h10M8 10c-3-3 3-3 1-6m4 6c-3-3 3-3 1-6"/></g></symbol>
      <symbol id="d21-i-back" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H4m6-6-6 6 6 6"/></g></symbol>
      <clipPath id="d21-name-clip"><rect x="575" y="83" width="240" height="29"/></clipPath>
    </defs>
    <path d="M514 70l10-10h296l10 10v106l-10 10h-296l-10-10Z" fill="url(#d21-leather)" stroke="url(#d21-metal)" stroke-width="1.5"/>
    <path d="M514 70l10-10h296l10 10v106l-10 10h-296l-10-10Z" fill="url(#d21-grain-leather)"/>
    <rect x="522" y="68" width="300" height="110" fill="none" stroke="#96734e" stroke-opacity=".55" stroke-width=".75"/>
    <use href="#d21-corner" transform="translate(516 62) scale(1 1)"/>
    <use href="#d21-corner" transform="translate(828 62) scale(-1 1)"/>
    <use href="#d21-corner" transform="translate(516 184) scale(1 -1)"/>
    <use href="#d21-corner" transform="translate(828 184) scale(-1 -1)"/>
    <use href="#d21-i-back" x="535.5" y="78.5" width="17" height="17" style="color:#d5aa72"/>
    <text x="575" y="81" font-size="11" class="label bronze" text-anchor="start">ОБЗОР ПОСЕЛЕНИЯ</text>
    <text x="575" y="102" font-size="17" class="serif" text-anchor="start" data-overview-field="name" clip-path="url(#d21-name-clip)">${name}</text>
    <path d="M529 113L815 113" stroke="#9a7952" opacity=".8" fill="none"/>
    <text x="529" y="134" font-size="12" class="muted" text-anchor="start" data-overview-field="kind">${kind}</text>
    <use href="#d21-i-people" x="529" y="146" width="18" height="18" style="color:#d5aa72"/>
    <text x="555" y="160" font-size="12" class="muted" text-anchor="start">Жители</text>
    <text x="609" y="160" font-size="14" class="num" text-anchor="start" data-overview-field="population">${population}</text>
    <use href="#d21-i-food" x="674" y="146" width="18" height="18" style="color:#d5aa72"/>
    <text x="699" y="160" font-size="12" class="muted" text-anchor="start">Еда на складе</text>
    <text x="814" y="160" font-size="14" class="num" text-anchor="end" data-overview-field="food">${food}</text>
    <rect class="button" x="602" y="190" width="112" height="44" rx="2"/>
    <text x="658" y="217" font-size="13" text-anchor="middle" class="num">Рынок</text>
    <rect class="button" x="718" y="190" width="112" height="44" rx="2"/>
    <text x="774" y="217" font-size="13" text-anchor="middle" class="num">Развитие</text>
  </svg>
  <button type="button" class="settlement-overview-close" data-act="close" aria-label="Закрыть обзор поселения"></button>
  <button type="button" class="settlement-overview-market" data-act="citypage" data-value="market" aria-label="Рынок"></button>
  <button type="button" class="settlement-overview-economy" data-act="citypage" data-value="economy" aria-label="Развитие"></button>
</section>`;
}
