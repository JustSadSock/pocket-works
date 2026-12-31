import { bodyMap } from './body-map.mjs'
import { slots, grafts } from './grafts.mjs'
import { weapons, mods, capacity } from './arms.mjs'

// The same amber corner marks a new find on the tab, probe and pocket.
// No item names or descriptions are read from storage.
const stamp = (tag) => (tag ? '<i class="fresh-tab" aria-label="Новая находка"></i>' : '')
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const path = (d, fill = 'none', width = 1.5) => `<path d="${d}" fill="${fill}" stroke-width="${width}"/>`
const rivet = (x, y, r = 3) =>
  `<circle cx="${x}" cy="${y}" r="${r}"/>` +
  path(`M${x - r * 0.63} ${y + r * 0.63}l${r * 1.26} ${-r * 1.26}`, 'none', 0.95)
const mirror = (draw) =>
  [-1, 1].map((s) => `<g transform="translate(60 0) scale(${s} 1)">${draw(s)}</g>`).join('')
const engrave = 'url(#wb-grain)'
const cut = (shape, lines) => path(shape, engrave, 2) + path(lines, 'none', 1.6)

// Specimen drawings in 120x100 plate coordinates, right and left mirrored anatomically.
function specimen(slot) {
  if (slot < 2)
    return (
      cut(
        'M12 56Q51 1 109 52Q64 101 12 56ZM20 40Q60 1 99 39M24 73Q59 98 96 74',
        'M26 54Q55 22 96 53Q59 79 26 54M47 28A26 26 0 1 0 75 28M50 36A16 16 0 1 0 71 36M20 50L9 45M26 44L20 35M34 38L28 28M40 34L36 22M48 29L45 18M58 27V14M67 27L69 16M78 30L83 20M86 34L92 24M95 39L100 30',
      ) +
      '<circle cx="60" cy="49" r="10" fill="currentColor"/><circle cx="65" cy="43" r="3.5" fill="#ede1bd"/>' +
      repeat(19, (i) => `<g transform="rotate(${(i * 360) / 19} 60 49)">${path('M60 31l-1 -5')}</g>`)
    )
  if (slot === 2)
    return mirror(() =>
      cut(
        'M2 18Q14 -3 26 14Q43 16 41 30Q56 38 49 51Q55 63 42 68Q41 80 29 79Q17 94 3 78Z',
        'M26 14Q23 30 9 24M41 30Q37 23 30 34L17 38Q9 42 16 52M2 56Q16 53 19 65Q22 70 14 73M42 68Q32 72 29 61Q26 54 35 49Q40 43 38 36M29 79L27 68M47 52L39 56M9 24Q2 31 14 35M4 42Q12 45 8 51M17 38L19 26M16 52Q31 55 27 41M4 66Q12 66 7 60M22 49Q15 44 20 42M38 64L32 58M24 19Q14 20 15 14M32 40Q39 46 28 49M10 82L10 90L5 98',
      ),
    )
  if (slot === 3)
    return cut(
      'M32 36C22 -2 92 -6 92 34Q94 51 72 74Q59 101 43 91Q35 87 35 73L42 61L30 49Z',
      'M38 35C26 7 80 0 85 30Q89 48 65 69M40 46Q35 39 50 37L41 25Q62 9 72 30Q90 54 53 76Q47 88 45 78M46 60C69 62 66 40 50 37M72 30Q54 27 58 39Q74 50 60 63M44 27L53 27L52 22M37 52Q53 40 53 52L43 57M57 74L69 64',
    )
  if (slot === 4)
    return cut(
      'M34 23L32 7L41 6L46 23L51 21L49 9L56 9L57 17L61 15L61 5L68 4L67 16L72 16L76 8L82 10L78 21Q89 27 81 41Q102 56 85 90Q80 99 52 85Q20 70 22 49Q20 29 34 23Z',
      'M34 22L38 38L50 47L48 28L54 22M37 38Q65 42 65 80M27 35Q42 43 34 63M37 49L25 58M34 59L53 81M58 55L78 39Q76 24 64 27L57 37M62 62L74 61L88 52M71 85Q70 59 82 58M63 71L76 78L83 89M38 36L62 32Q78 9 88 23M48 28L32 30M61 52L64 39L78 38M82 70L82 59M62 62L47 72M42 25L46 42M77 43L81 52L90 50M66 51L63 46',
    )
  if (slot === 5)
    return mirror(() =>
      cut(
        'M9 21C33 -2 49 51 50 82Q49 95 40 88L9 77Q1 70 7 48Z',
        'M4 5V30L19 47L26 62L28 75M0 5V34L15 49L22 63L25 73M16 47L26 35L25 25M25 36L30 31M21 52L38 44M30 47L32 54L40 61M33 55L36 50M25 63L39 65L43 72M25 65L18 73M15 53L13 61L9 62M26 36L23 30M0 12H4M0 17H4M0 22H4M26 74L31 69',
      ),
    )
  if (slot === 6)
    return cut(
      'M54 39L48 22L58 33L60 12L66 33L85 22L72 39L95 44L73 48L88 62L64 53L62 78L55 54L31 66L46 48L24 43Z',
      'M58 40Q66 37 66 44T58 48ZM61 12L52 3M61 12L67 4L77 5M85 22L101 18L112 28M101 18L104 8M95 44L104 39L114 46M105 40L112 35M88 62L93 79L110 83M93 79L82 90M62 78L64 97M60 74L59 95M58 81L66 81M58 87L66 87M31 66L22 84L10 84M22 84L27 93M24 43L9 51L8 63M24 43L6 33M48 22L36 9L27 8M38 10L35 22M15 49L17 58',
    )
  if (slot === 7)
    return repeat(
      7,
      (i) =>
        `<g transform="translate(${58 + Math.sin(i * 0.95) * 5} ${6 + i * 13})">${cut(
          'M-15 2L-25 1L-28 5L-11 9L-7 13H9L15 8L27 5L25 1L15 3L9 -1L1 1L-9 0Z',
          'M-8 3L1 6L8 3L11 4L8 9L-7 10L-10 7ZM-23 4L-17 6M16 5L22 4',
        )}</g>`,
    )
  if (slot < 10)
    return cut(
      'M34 2L31 32L16 49L12 66L18 67L33 51L33 83L40 93L80 86L84 78L81 39L75 26L77 4Z',
      'M40 23L38 7M53 22L47 4M67 21L70 7M39 24L60 35L76 25M41 40L54 78M40 42L34 35L21 48L17 59M37 39L33 44L38 48L52 84M47 38L53 36L62 74L56 76ZM57 38L64 35L71 72L64 73ZM66 35L72 32L79 69L74 72ZM45 78L80 73M40 83L78 77M38 27L61 23M61 22L58 28M40 29L42 39M49 29L50 36M66 29L67 22M74 30L70 26',
    )
  return cut(
    'M39 4L38 41L21 59L17 74L20 81L46 76L81 87L105 81Q112 74 103 71L74 59L57 40L62 5Z',
    'M41 5L45 45L35 49L28 63L46 66L59 57L49 44L48 6M57 6L51 42L53 47L58 44M28 62L22 71L25 76L41 71L46 65M50 71L61 63L91 73L83 76ZM53 62L58 57L64 60L62 65M68 71L74 66L99 73L95 77L82 78M90 79L94 74L103 76M50 75L69 82L79 80M32 61L38 58M36 67L28 72',
  )
}

// Side elevations. Each drawing has named attachment points in its own plate.
const sockets = ['Затвор', 'Прицел', 'Ствол', 'Рукоять', 'Магазин', 'Патрон', 'Контур']
export const socketOf = (id) => mods.find((o) => o.id === id)?.slot
const mount = [
  [
    [125, 43],
    [201, 28],
    [304, 49],
    [116, 108],
    [100, 145],
    [186, 57],
    [246, 72],
  ],
  [
    [120, 54],
    [191, 40],
    [318, 58],
    [93, 115],
    [151, 77],
    [185, 61],
    [267, 79],
  ],
  [
    [101, 77],
    [161, 60],
    [342, 69],
    [65, 121],
    [142, 92],
    [199, 73],
    [266, 85],
  ],
  [
    [116, 68],
    [158, 43],
    [337, 78],
    [85, 124],
    [193, 135],
    [170, 77],
    [280, 90],
  ],
  [],
  [
    [100, 69],
    [172, 54],
    [323, 70],
    [77, 126],
    [153, 129],
    [197, 75],
    [268, 90],
  ],
]
const gear = (x, y, count, dy, skew = 0, step = 5) =>
  repeat(count, (i) => path(`M${x + i * step} ${y}l${skew} ${dy}`, 'none', 1.65))
const plate = (d, shaded = false) => path(d, shaded ? 'url(#wb-scratch)' : 'var(--blue)', 2.35)
const bright = (d) => path(d, 'currentColor', 1)

function gunDrawing(index) {
  let slider = '',
    frame = '',
    barrel = '',
    grip = '',
    magazine = ''
  const firing = (x, y, size) =>
    `<g transform="translate(${x} ${y}) scale(${size})">` +
    plate('M-2 0L13 36Q16 41 23 41H59Q70 41 74 29L78 2L73 3L69 27Q68 36 59 36H26Q19 36 18 32L10 3Z') +
    bright('M41 0Q29 18 47 31Q37 28 34 22Q27 14 30 0Z') +
    '</g>'
  if (index === 0 || index === 1) {
    const pistol = index === 0
    grip =
      `<g transform="translate(${pistol ? 20 : -3} 0)">` +
      plate('M89 59L135 63L135 85L104 144L108 154L52 151L50 145L79 83Q82 75 76 70L60 69L64 63Z') +
      plate('M88 77L126 81L99 143L58 142Z', true) +
      path('M94 82L116 84L94 136H68ZM64 146L94 148M92 109L99 111L95 117H87L84 112Z') +
      rivet(100, 92) +
      rivet(87, 128) +
      '</g>'
    frame =
      firing(pistol ? 145 : 112, 68, pistol ? 0.82 : 1) +
      plate('M102 53L90 38L78 36L76 43L86 50L83 63L99 77H177L199 65Z') +
      rivet(104, 64)
    if (pistol) {
      slider =
        plate('M90 53L89 41L103 29L288 29L303 41V58H94Z', true) +
        plate('M102 33H288L299 43V53H100Z') +
        gear(106, 31, 9, 22, 6) +
        path('M160 36H226V51H160ZM245 43H299') +
        plate('M159 34H214V41H159Z', true)
      barrel =
        plate('M228 36H305V56H230L222 43Z') +
        plate('M102 58H301V71H209L189 77H150L150 73H104Z', true) +
        bright('M103 29V22H123L127 29ZM276 29V20H280L285 29Z') +
        path('M156 66H297M166 62H198') +
        rivet(147, 65)
    } else {
      slider =
        plate('M92 45L104 39L106 32H131L134 41H190L196 61L187 85H120L103 76Z') +
        plate('M122 45H185V86H122Z', true) +
        path('M128 47V82M179 46V83') +
        repeat(3, (i) => plate(`M139 ${49 + i * 13}h31q6 5 0 7h-31q-5 -2 0 -7Z`))
      barrel =
        plate('M161 43H319V69L314 77H210L200 82H187V45Z', true) +
        plate('M192 46H320V62H192Z') +
        bright('M292 45L309 33H316V45Z') +
        path('M193 51H316M219 68H313M212 62V75M314 47V60') +
        rivet(196, 72)
    }
  }
  if (index === 2) {
    grip =
      plate('M21 141Q43 105 41 91L68 62L103 88L87 103L59 146Q43 164 21 141Z', true) +
      path('M27 142Q56 107 46 95L64 74M40 144L81 85M51 142L74 105M27 134L58 147')
    barrel =
      plate('M143 60H343V78H306V82H140Z') +
      path('M151 65H342M160 75H341M331 60V78') +
      bright('M316 60L324 54H332V60Z') +
      plate('M135 77H299L304 83L283 98H172L163 90H137Z', true) +
      gear(179, 81, 16, 13, 0, 6) +
      path('M177 94H281M222 80V96')
    slider =
      plate('M55 69L73 58H169V87L154 92H94L74 83L54 81Z', true) +
      plate('M76 65H156V82H77Z') +
      rivet(88, 74) +
      rivet(145, 73) +
      path('M100 70H134V77H100Z')
    frame = firing(86, 87, 0.84)
  }
  if (index === 3 || index === 5) {
    grip =
      plate('M82 77L66 143L70 149H103L110 95L120 87Z', true) +
      path('M83 90L74 139H98L104 94M68 142L102 145') +
      rivet(86, 130) +
      rivet(95, 101)
    frame = firing(110, 90, 0.75)
    if (index === 3) {
      grip += plate('M77 55H32L28 59V109L32 112L73 90V83L34 99V65H74Z') + path('M41 61H65M32 75V104')
      slider =
        plate('M64 50H221V90H174L164 99H111L96 93H64Z', true) +
        plate('M72 58H215V80H72Z') +
        path('M99 64H179V73H99ZM87 87H156') +
        bright('M72 50L76 40H86V50ZM112 55L125 40H159V54H155V45H128L118 55Z') +
        rivet(82, 70) +
        rivet(107, 89)
      barrel =
        plate('M207 53H294L301 62H336V82H299L291 93H207Z', true) +
        plate('M216 59H289V85H216Z') +
        gear(224, 63, 9, 16, 0, 7) +
        path('M309 64V81M327 64V81M298 68H332') +
        bright('M264 53L274 44H281V53Z')
      magazine =
        plate('M167 91L203 89Q204 126 219 150L188 161Q171 135 167 91Z', true) +
        path('M173 100Q180 137 191 152M180 98Q187 132 196 151M189 99Q195 137 203 149M184 156L215 144')
    } else {
      magazine =
        plate('M129 88Q122 121 141 142L158 152L181 149L202 132L196 86Z', true) +
        path(
          'M146 100Q122 146 164 140T188 118L162 113L153 124L163 133L180 128M177 139Q184 121 154 107M178 94Q200 110 188 134',
        )
      slider =
        plate(
          'M71 72L80 58L100 51H157L175 54Q212 44 250 59L281 91Q232 129 177 101L128 97L103 104L68 90Z',
          true,
        ) +
        path(
          'M104 57L101 78L119 87L144 83L151 60M182 59Q143 72 176 94T254 89M181 57L156 73L176 81M201 111L235 83',
        ) +
        repeat(7, (i) => plate(`M${146 + 14 * i} 53q-28 23 1 49l5 -3q-20 -23 3 -45Z`)) +
        plate('M74 70Q109 33 139 72Q108 113 74 70Z') +
        '<circle cx="108" cy="72" r="14"/><circle cx="108" cy="72" r="7" fill="currentColor"/>' +
        path('M71 80Q48 79 60 116Q65 137 32 144M87 59Q81 30 45 49L64 48Q67 77 36 68M77 58Q56 23 38 39')
      barrel =
        plate(
          'M225 56Q268 47 286 56L311 42L301 57L327 62L320 75L330 87H299L309 104L280 93L259 97L224 91Z',
          true,
        ) +
        gear(268, 59, 5, 32, -8) +
        path('M312 64L306 80L283 76M312 71L297 79')
    }
  }
  if (index === 4)
    return (
      `<g transform="rotate(-11 200 95)">` +
      plate('M24 88L79 78L242 82L353 87L352 114L258 107L86 101L39 113Z', true) +
      path('M33 94Q111 88 221 92M99 96L238 100M51 105L61 85') +
      gear(155, 81, 12, 23, -6, 6) +
      plate('M265 64L265 21Q293 16 343 20L336 75Q325 115 358 171Q272 186 192 157L229 130Z') +
      plate('M231 130Q276 152 342 145L356 169Q252 179 195 156Z', true) +
      path('M238 127Q283 144 331 137M252 95L328 103M272 64L276 26H331L328 68L302 90Z') +
      rivet(302, 59, 11) +
      '</g>'
    )
  return grip + frame + barrel + slider + magazine
}

function partDrawing(name) {
  if (name === 'Ствол')
    return (
      cut(
        'M10 36H26V29H40V33H95L110 40V61L95 70H40V74H26V68H10Z',
        'M10 42H110M10 58H110M24 35V65M36 34V70M95 36V67M88 36V68M41 50H81',
      ) +
      gear(45, 36, 7, 5, 0, 6) +
      gear(45, 60, 7, 5, 0, 6)
    )
  if (name === 'Прицел')
    return (
      cut(
        'M10 31H26L39 40H80L96 27H110V67H96L80 55H39L26 63H10ZM47 36V31H65V36M45 56L38 69V73H76V69L68 56',
        'M16 31V63M24 31V63M100 27V66M106 28V67M80 40V55M38 40V55M45 48H65M47 60H69M42 68H73',
      ) + rivet(57, 48, 6)
    )
  if (name === 'Патрон')
    return repeat(
      3,
      (i) =>
        `<g transform="translate(${i * 30 + 21} 2)">${cut(
          'M0 77H17V82H0ZM1 75V30H16V75ZM2 30V22L6 9H11L15 21V30Z',
          'M7 20V28M4 35V70M14 35V70M2 42H14',
        )}</g>`,
    )
  if (name === 'Затвор')
    return (
      cut(
        'M10 36H45V24H101L110 45L98 60H59L49 70H28V59H36V52H10Z',
        'M17 39V49M23 39V49M30 39V49M52 30H95L103 43L94 51H50ZM33 60H45M52 60L61 54M74 31V51',
      ) +
      gear(54, 32, 4, 16, 0, 5) +
      rivet(89, 40, 7)
    )
  if (name === 'Рукоять')
    return (
      cut(
        'M44 9H96V24L81 28L67 78L74 85L24 88L21 81L43 30Z',
        'M45 16H91M23 80H64M49 23L72 26L57 72H32ZM50 39L42 61M47 62L61 41',
      ) +
      rivet(58, 33) +
      rivet(46, 68)
    )
  if (name === 'Магазин')
    return (
      cut(
        'M32 8H76Q75 36 94 77L54 93Q32 58 32 8Z',
        'M33 19H77M35 25H76M39 31L68 33L48 45L76 47L55 60L82 63L62 78M51 84L90 69',
      ) + rivet(42, 13)
    )
  return (
    cut(
      'M25 18H94V80H25ZM40 31H79V67H40Z',
      'M61 36L47 52H59L55 63L73 46H63ZM25 24H20M25 70H20M93 31H101L106 25M93 65H101L106 71',
    ) +
    gear(32, 7, 10, 11, 0, 6) +
    gear(32, 80, 10, 11, 0, 6) +
    rivet(34, 26) +
    rivet(86, 73)
  )
}

function plateArt(slot, gun) {
  return `<svg class="etch" viewBox="0 0 120 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
    <defs><pattern id="wb-grain" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M-1 5L5 -1M0 9L9 0" stroke-width=".85" opacity=".52"/></pattern></defs>
    <g transform="${!gun && [0, 8, 10].includes(slot) ? 'translate(120 0) scale(-1 1)' : ''}">${gun ? partDrawing(slot) : specimen(slot)}</g>
  </svg>`
}

function weaponPlate(index, selected, equipped) {
  const tops = [66, 200, 334],
    lows = [51, 150, 250, 349]
  const points = mount[index]
  const addons = points
    .map(([x, y], i) => {
      const id = equipped[i]?.id
      if (!id) return ''
      let diagram = ''
      if (i === 1) {
        diagram =
          id === 'optic'
            ? plate('M-3 6V-12H4V6Z')
            : plate('M-22 -16H19L28 -20H32V-4H23L17 -6H9L14 3H-11L-7 -6H-22Z', true) +
              path('M-16 -16V-6M16 -16V-6M-8 -13H10')
      } else if (i === 2) {
        diagram =
          plate('M-6 -10L6 -10V-14H31L38 -10V10L31 14H6V10H-6Z', true) +
          path('M6 -7H38M6 7H38') +
          gear(11, -6, 5, 11) +
          (id === 'torch'
            ? path('M22 13V21L-21 31L-49 27M16 16V20L-23 28L-34 23', 'none', 3)
            : id === 'split'
              ? plate('M22 -9L37 -22L44 -15L33 -7M23 10L40 21L46 14L32 6')
              : '')
      } else if (i === 4) {
        diagram =
          id === 'drum'
            ? '<circle r="22" fill="var(--blue)" stroke-width="2.5"/><circle r="15"/>' + rivet(0, 0, 8)
            : plate('M-8 -10H8L11 14H-10Z', true) + path('M-7 -7L7 -4L-7 0L8 4L-7 9L6 12')
      } else if (i === 6) {
        diagram =
          plate('M-28 1H20V17H-28Z', true) +
          path('M-17 2V-5H-40V8H-63M9 16L-2 30L-32 30L-59 14') +
          rivet(0, 10, 4)
      } else if (i === 3) {
        diagram = `<g transform="rotate(19)">${plate('M-14 -16H13V23H-14Z', true) + gear(-10, -13, 5, 30, 0, 5)}</g>`
      } else diagram = plate('M-11 -6H9L12 0L9 6H-11Z', true) + gear(-8, -5, 4, 10)
      return `<g transform="translate(${x} ${y})" class="wb-metal">${diagram}</g>`
    })
    .join('')
  const leads = points.map(([x, y], i) => {
    const top = i < 3,
      to = top ? tops[i] : lows[i - 3],
      end = top ? -400 : 650
    const highlight = sockets[i] === selected
    const route = `M${x} ${y}L${to} ${top ? 14 : 160}V${end}`
    return `<g class="wire ${highlight ? 'chosen' : ''} ${equipped[i] ? 'filled' : ''}">
      <path d="${route}" stroke="#121b19" stroke-width="4"/>${path(route)}
      <circle cx="${x}" cy="${y}" r="4.2" stroke="#18231f" stroke-width="2" fill="currentColor"/>
      ${highlight ? `<circle cx="${x}" cy="${y}" r="12" stroke-width="2" stroke-dasharray="4 2"/>` : ''}
    </g>`
  })
  if (points.length) leads.push(leads.splice(sockets.indexOf(selected), 1)[0])
  return `<svg class="wb-weapon" viewBox="0 0 400 175" preserveAspectRatio="${index === 4 ? 'xMidYMid meet' : 'none'}" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <defs><pattern id="wb-scratch" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="var(--blue)" stroke="none"/><path d="M-2 6L6 -2M0 10L10 0" opacity=".44" stroke-width="1"/></pattern></defs>
    ${gunDrawing(index)}${addons}${leads.join('')}
  </svg>`
}

function pocket(o, owned, active, fresh, description, kind, used) {
  const fitted = o.id === active?.id
  const action = fitted ? 'Снять' : active ? 'Заменить' : 'Установить'
  return `<div class="wb-pocket ${fitted ? 'installed' : owned ? 'found' : 'missing'}">
    <div><strong>${o.name}${owned ? stamp(fresh) : ''}</strong><p>${used ? 'Сработал этой ночью. Повторная установка не перезапустит сердце.' : description(o)}</p></div>
    ${owned ? `<button id="${kind}${o.id}" aria-label="${action} · ${o.name}">${action}</button>` : '<span>Не найдено</span>'}
  </div>`
}
function dossier({ p, title, name, graphic, kit, fitted, description, gun, caption }) {
  const storage = gun ? p.parts : p.bag
  // A second tap in the same place should undo the first one.
  const group = (o) => (storage.includes(o.id) ? 0 : 1)
  const pockets = kit
    .slice()
    .sort((a, b) => group(a) - group(b))
    .map((o) =>
      pocket(
        o,
        storage.includes(o.id),
        fitted,
        p.fresh?.includes(o.id),
        description,
        gun ? 'part' : 'graft',
        o.id === 'heart' && p.used,
      ),
    )
    .join('')
  return `<section class="wb-paper">
      <div class="wb-record">
        ${graphic}
        <div><small>${title}</small><h2>${name}</h2><div class="wb-fitted">${fitted ? `Установлено · <b>${fitted.name}</b>` : caption}</div></div>
      </div>
      <div class="wb-pockets">${pockets}</div>
    </section>`
}

function anatomy(p, slot, description) {
  const kit = grafts.filter((g) => g.slot === slot),
    fitted = kit.find((g) => p.body[slot] === g.id)
  const marks = slots.map((_, i) => {
    const here = grafts.filter((g) => g.slot === i && p.bag.includes(g.id))
    return {
      fitted: here.find((g) => p.body[i] === g.id)?.name,
      fresh: here.some((g) => p.fresh?.includes(g.id)),
      available: here.length,
    }
  })
  const record = dossier({
    p,
    title: 'Импланты · ' + p.body.filter(Boolean).length + ' / ' + slots.length,
    name: slots[slot],
    graphic: plateArt(slot, false),
    kit,
    fitted,
    description,
    caption: 'Без импланта',
  })
  return `<div class="wb-board wb-body">
    ${bodyMap(slot, p.body, marks)}
  </div>${record}`
}

function rack(p, partSlot, description) {
  const a = p.arms,
    i = a.index,
    weapon = weapons[i]
  const slot =
    partSlot || socketOf(p.fresh?.find((id) => p.parts.includes(id))) || socketOf(p.parts[0]) || 'Ствол'
  const occupied = sockets.map((s) => mods.find((m) => m.slot === s && a.mods.includes(m.id)))
  const socket = (s, k) => {
    const items = mods.filter((m) => m.slot === s && p.parts.includes(m.id))
    const text = occupied[k]?.name
    return `<button data-socket="${s}" aria-pressed="${s === slot}" class="${text ? 'filled' : items.length ? 'loaded' : ''}">
      <b>${s}</b>${text ? `<span>${text}</span>` : ''}${stamp(items.some((m) => p.fresh?.includes(m.id)))}
    </button>`
  }
  const armory = [...a.owned]
    .sort((a, b) => a - b)
    .map(
      (n) => `<button id="gun${n}" aria-pressed="${n === i}" aria-label="${weapons[n].name}">
    <span>${n + 1}</span>
    <svg viewBox="0 0 400 175" stroke="currentColor" stroke-width="6" stroke-linejoin="round" fill="none" aria-hidden="true">${gunDrawing(n)}</svg>
    ${stamp(p.fresh?.includes('gun' + n))}
  </button>`,
    )
    .join('')
  const kit = mods.filter((m) => m.slot === slot),
    active = occupied[sockets.indexOf(slot)]
  const record =
    i === 4
      ? axe(p)
      : dossier({
          p,
          title: 'Обвес всех стволов · ' + a.mods.length + ' / ' + sockets.length,
          name: slot,
          graphic: plateArt(slot, true),
          kit,
          fitted: active,
          description,
          gun: true,
          caption: 'Штатная деталь',
        })
  const socketsHTML = sockets.map(socket)
  return `<div class="wb-board wb-rack">
    <div class="wb-gunname"><b>${weapon.name}</b><span>${i === 4 ? 'Ближний бой' : a.mag[i] + ' / ' + capacity(a) + ' · Запас ' + a.reserve}</span></div>
    <div class="wb-assembly">
      ${i === 4 ? '' : `<div class="wb-mounts">${socketsHTML.slice(0, 3).join('')}</div>`}
      <div class="wb-diagram">${weaponPlate(i, slot, occupied)}</div>
      ${i === 4 ? '' : `<div class="wb-mounts">${socketsHTML.slice(3).join('')}</div>`}
    </div>
    <nav class="wb-ribbon" aria-label="Оружие в руках">${armory}</nav>
  </div>${record}`
}

// The cleaver is affected by hand implants, never by firearm parts.
function axe(p) {
  return `<section class="wb-paper">
    <div class="wb-record">${plateArt(8, false)}<div><small>Ближний бой</small><h2>Колун</h2><div class="wb-fitted">Без обвеса</div></div></div>
    <div class="wb-pockets">
      <div class="wb-pocket"><div><strong>Удар по дуге</strong><p>Рубит всех в радиусе двух метров перед вами. Не требует патронов.</p></div></div>
      ${['arc', 'blast']
        .map((id) => {
          const o = grafts.find((g) => g.id === id)
          return `<div class="wb-pocket"><div><strong>${o.name}</strong><p>${o.desc}</p></div><span>${p.body.includes(id) ? 'Установлен' : p.bag.includes(id) ? slots[o.slot] : 'Не найдено'}</span></div>`
        })
        .join('')}
    </div>
  </section>`
}

export function bench({ p, tab, slot, description, partSlot }) {
  const fresh = p.fresh || []
  const tags = [
    p.bag.some((id) => fresh.includes(id)),
    p.parts.some((id) => fresh.includes(id)) || p.arms.owned.some((i) => fresh.includes('gun' + i)),
  ]
  return `<div class="wb">
    <nav class="wb-tabs" aria-label="Снаряжение">
      <button id="body" aria-pressed="${!tab}">Тело${stamp(tags[0])}</button>
      <button id="guns" aria-pressed="${!!tab}">Оружие${stamp(tags[1])}</button>
      <button id="resume">К игре<svg viewBox="0 0 22 18" aria-hidden="true"><path d="M1 9H20M12 1L20 9L12 17"/></svg></button>
    </nav>
    <div class="wb-spread ${tab ? 'wb-arms' : ''}">${tab ? rack(p, partSlot, description) : anatomy(p, slot, description)}</div>
  </div>`
}

export function emblem(id) {
  const body = grafts.find((g) => g.id === id)
  const socket = socketOf(id)
  if (body || socket) return plateArt(body?.slot ?? socket, !!socket).replaceAll('wb-grain', 'loot-grain')
  if (/^gun[0-5]$/.test(id))
    return (
      '<svg viewBox="0 0 400 175" stroke="currentColor" stroke-width="6" stroke-linejoin="round" fill="none" aria-hidden="true">' +
      gunDrawing(+id[3]).replaceAll('url(#wb-scratch)', 'none') +
      '</svg>'
    )
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/></svg>'
}
