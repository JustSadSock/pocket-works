import { village, extent, roads, homes, streams } from './village-data.js'
import { northBearing, houses, crossingZ } from './terrain.js'
import { extraWalls } from './architecture.js'

// One local metre per SVG unit. Keep label offsets in this frame too so
// inverse screen CTMs can be used for picking through labels and paper folds.
const box = '-720 -1210 1440 2220'
const relief = new URL('./land/atlas-relief.webp', import.meta.url).href
const path = points => 'M' + points.map(([x, z]) => Math.round(x) + ',' + Math.round(z)).join('L')
const polygon = points => path(points) + 'Z'
const label = (x, z, angle, name) =>
  `<text transform="translate(${x} ${z}) rotate(${angle})">${name}</text>`

function footprint([x, z, w, d, yaw]) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i, j]) => [
    x + (i * w * c + j * d * s) / 2, z + (j * d * c - i * w * s) / 2
  ])
}

function ink() {
  const buildings = [...houses, ...extraWalls.map(footprint), ...homes.map(h => h.ring)]
  const museum = homes.find(h => h.kind === 'museum').ring
  const x = museum.reduce((sum, p) => sum + p[0], 0) / museum.length
  const z = museum.reduce((sum, p) => sum + p[1], 0) / museum.length
  const water = streams.map(w => polygon(w.rim)).join('')
  // Consolidate paths by width rather than emitting hundreds of SVG elements.
  const roadGroups = new Map()
  for (const road of roads) {
    const width = road.type === 2 ? 5 : road.w > 6 ? 17 : road.w >= 4 ? 12 : 8
    roadGroups.set(width, (roadGroups.get(width) || '') + path(road.path))
  }
  const roadsInk = [...roadGroups.entries()].map(([w, d]) =>
    `<path d="${d}" stroke-width="${w + 5}" ${w === 5 ? 'stroke-dasharray="9 14"' : ''}/>`)
  const roadsFill = [...roadGroups.entries()].filter(([w]) => w !== 5).map(([w, d]) =>
    `<path d="${d}" stroke-width="${w}"/>`)

  return `<defs>
    <pattern id="at-grid" width="200" height="200" patternUnits="userSpaceOnUse">
      <path d="M0 200V0H200" fill="none" stroke="#716045" stroke-width="3" opacity=".28"/>
    </pattern>
    <pattern id="at-waves" width="40" height="20" patternUnits="userSpaceOnUse">
      <rect width="40" height="20" fill="#94b5b7"/>
      <path d="M2 4h21m4 9h10" stroke="#cee0cc" stroke-width="2" opacity=".45"/>
    </pattern>
  </defs>
  <image href="${relief}" x="-720" y="-1210" width="1440" height="2220" opacity=".77"/>
  <path d="${water}" fill="url(#at-waves)" stroke="#527e83" stroke-width="4" stroke-linejoin="round"/>
  <rect x="-720" y="-1210" width="1440" height="2220" fill="url(#at-grid)"/>
  <path d="${homes.filter(h => h.lot.length).map(h => polygon(h.lot)).join('')}"
    fill="#dbb57f" fill-opacity=".37" stroke="#936840" stroke-opacity=".65" stroke-width="1.7"/>
  <path d="${buildings.map(polygon).join('')}" fill="#594739" stroke="#3c3529" stroke-width="2.5"/>
  <g stroke-linecap="round" stroke-linejoin="round" fill="none">
    <g stroke="#705637">${roadsInk.join('')}</g>
    <g stroke="#fff5d2">${roadsFill.join('')}</g>
    <path d="${path([[75.4, crossingZ(75.4)], [112.7, crossingZ(112.7)]])}" stroke="#704126" stroke-width="11"/>
  </g>
  <path d="M-720-1210H720V1010H-720Z${polygon(extent)}" fill-rule="evenodd" fill="#e1cfaa" fill-opacity=".36"/>
  <path d="${polygon(village)}" fill="none" stroke="#8f4d28" stroke-dasharray="28 11 5 11" stroke-width="4.5" opacity=".82"/>
  <g font-family="oswald, sans-serif" fill="#382b20" text-anchor="middle">
    <g font-size="47" stroke="#f3e3c0" stroke-width="10" stroke-linejoin="round" paint-order="stroke">
      ${label(-405, -525, -44, 'Лугова')}
      ${label(-30, -578, 12, 'Плютовська')}
      ${label(-184, -447, 48, 'Сосновий')}
      ${label(-63, 98, -89, 'Андрія Малишка')}
      ${label(-345, 326, 49, 'Київська')}
      ${label(-543, -58, 61, 'Лісова')}
      <g fill="#812d18">
        <path d="M${x} ${z}l69 64h133" fill="none" stroke="#812d18" stroke-width="4"/>
        <circle cx="${x}" cy="${z}" r="15" stroke-width="7"/>
        ${label(397, -471, 0, 'Музей')}
        <path d="M112.7 ${crossingZ(112.7)}l150 78h143" fill="none" stroke="#812d18" stroke-width="4"/>
        ${label(337, 113, 0, 'Місток')}
      </g>
    </g>
    <g transform="translate(-507 -1070)">
      <text font-size="84" letter-spacing="9">ПЛЮТИ</text>
      <path d="M-141 22h282" stroke="#604932" stroke-width="5"/>
      <text y="76" font-size="40" letter-spacing="3">Київська обл.</text>
    </g>
    <g transform="translate(553 788) rotate(${-northBearing})">
      <text y="-99" font-size="44">С</text>
      <circle r="52" fill="none" stroke="#51412b" stroke-width="4"/>
      <path d="M0-88L25 39 0 16-25 39Z" stroke="#412f22" stroke-width="4" fill="#f7e7c0"/>
      <path d="M0-88L25 39 0 16Z" fill="#412f22"/>
    </g>
    <g transform="translate(-617 882)" font-size="43">
      <path d="M0 0H400V18H0Z" fill="#fff1d0" stroke="#493823" stroke-width="4"/>
      <path d="M0 0H100V18H0ZM200 0H300V18H200Z" fill="#493823"/>
      <text y="-16">0</text><text x="200" y="-16">200</text><text x="400" y="-16">400 м</text>
    </g>
    <text x="-637" y="968" text-anchor="start" font-family="ibm-plex-mono, monospace"
      font-size="35" fill="#3f321f">© OpenStreetMap contributors</text>
  </g>
  <rect x="-714" y="-1204" width="1428" height="2208" fill="none" stroke="#69583b" stroke-width="7"/>`
}

let printed
export function atlas({p}) {
  printed ??= ink()
  return `<svg id="atlas" role="img" aria-label="Плюты. Ваше положение и направление движения" viewBox="${box}" xmlns="http://www.w3.org/2000/svg">
    ${printed}
    <g transform="translate(${p.x} ${p.z}) rotate(${-p.yaw * 180 / Math.PI})">
      <circle r="37" fill="#1c4556" opacity=".2"/>
      <path d="M0-48L26 25 0 13-26 25Z" fill="#143e59" stroke="#fff7df" stroke-width="8" stroke-linejoin="round"/>
    </g>
  </svg>`
}
