// Mineral pigments are mapped from the same warped noise field for fast in-place recolouring.
export const stones = [
  ['Малахит', '#02191e', '#035552', '#2a9e8c', '#c5f3d2'],
  ['Лазурит', '#070d31', '#19397a', '#387dc2', '#bcdefa'],
  ['Аметист', '#200e34', '#5e316e', '#b679b3', '#ffdfef'],
  ['Гранат', '#320b17', '#901e33', '#d9655a', '#ffdbc0'],
  ['Янтарь', '#501c0b', '#c66519', '#ffb73b', '#fff1ab'],
  ['Оникс', '#0a0d12', '#272733', '#565363', '#b1a9b9'],
  ['Опал', '#516b77', '#98bdc8', '#efe5d5', '#ffffff'],
  ['Сосна', '#081e12', '#245633', '#78a64f', '#eae6aa'],
]
export const metals = [
  ['Золото', '#3b1e0c', '#9f5e23', '#e3ab55', '#fff0b3', '#fffcec'],
  ['Серебро', '#16202d', '#76808b', '#c1cddd', '#f6ffff', '#ffffff'],
  ['Медь', '#421c18', '#a65237', '#d8865a', '#ffcfab', '#fff5db'],
  ['Графит', '#090e12', '#28303a', '#55616e', '#9ca7ab', '#dbe2e4'],
]
export const finishes = ['Жилы', 'Дымка', 'Шёлк']
export const styles = ['Классика', 'Шпиль', 'Кристалл', 'Печать']
export const scripts = ['Антиква', 'Гротеск', 'Курсив']
export const starter = {
  setting: 0,
  width: 30,
  style: 0,
  height: 100,
  trim: 16,
  stone: 0,
  metal: 0,
  finish: 0,
  font: 0,
  scale: 95,
  ink: 0,
  seed: 372,
}
export const clone = (x) => JSON.parse(JSON.stringify(x))
export function valid(d) {
  return (
    !!d &&
    Object.entries({
      setting: [0, 2],
      width: [0, 100],
      style: [0, 3],
      height: [65, 155],
      trim: [0, 100],
      stone: [0, 7],
      metal: [0, 3],
      finish: [0, 2],
      font: [0, 2],
      scale: [70, 115],
      ink: [0, 2],
      seed: [0, 999999],
    }).every(([k, [a, b]]) => Number.isInteger(d[k]) && d[k] >= a && d[k] <= b)
  )
}
export function randomize(last) {
  const int = (n) => Math.floor(Math.random() * n)
  const stone = (last.stone + 1 + int(7)) % 8,
    metal = int(3)
  return {
    setting: int(3),
    width: 10 + int(80),
    style: (last.style + 1 + int(3)) % 4,
    height: 76 + int(66),
    trim: int(94),
    stone,
    metal,
    finish: int(3),
    font: int(3),
    scale: 85 + int(24),
    ink: stone === 6 || stone === 4 ? 2 : int(2),
    seed: int(1000000),
  }
}
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const side = 512
let field
const atlases = new Map()
const lerp = (x, y, t) => x + (y - x) * t
const smooth = (t) => t * t * (3 - 2 * t)
const limit = (t) => Math.min(1, Math.max(0, t))
function createField() {
  const rnd = random(34981)
  const table = Float32Array.from({ length: 65536 }, rnd)
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = smooth(x - i),
      v = smooth(y - j)
    const k = (i + j * 256) & 65535
    return lerp(
      lerp(table[k], table[(k + 1) & 65535], u),
      lerp(table[(k + 256) & 65535], table[(k + 257) & 65535], u),
      v,
    )
  }
  function fbm(x, y) {
    let t = 0,
      w = 0.52
    for (let k = 0; k < 7; k++) {
      t += noise(x, y) * w
      const a = x * 1.64 + y * 1.23
      y = y * 1.64 - x * 1.23
      x = a
      w *= 0.49
    }
    return t
  }
  field = new Float32Array(side * side * 3)
  for (let i = 0; i < side * side; i++) {
    const x = ((i % side) / side) * 4,
      y = ((i >> 9) / side) * 4
    const a = fbm(x, y),
      b = fbm(x + 13, y + 41)
    const k = fbm(x + 3 * b, y + 3 * a)
    const vein = Math.abs(Math.sin(16 * a + 9 * b + 7 * k + y * 1.5))
    const grain = (rnd() - 0.5) * 0.08
    field[i * 3] = limit(0.42 + 1.4 * (k - 0.5) + 0.72 * (a - 0.5) + 0.37 * Math.exp(-vein * 18) + grain)
    field[i * 3 + 1] = limit(0.45 + 2.1 * (a - 0.5) + 0.5 * (b - 0.5) + grain)
    field[i * 3 + 2] = limit(0.5 + 0.17 * Math.cos(2 * x + y) + 0.08 * (b - 0.5) + grain * 0.45)
  }
}
export function texture(d) {
  const key = d.stone * 3 + d.finish
  if (atlases.has(key)) return atlases.get(key)
  if (!field) createField()
  const rgb = stones[d.stone].slice(1).map((c) =>
    c
      .slice(1)
      .match(/../g)
      .map((t) => parseInt(t, 16)),
  )
  const tile = document.createElement('canvas')
  tile.width = tile.height = side
  const ctx = tile.getContext('2d'),
    im = ctx.createImageData(side, side)
  for (let i = 0; i < side * side; i++) {
    const x = field[i * 3 + d.finish] * 3,
      j = Math.min(2, Math.floor(x))
    for (let k = 0; k < 3; k++) im.data[4 * i + k] = lerp(rgb[j][k], rgb[j + 1][k], x - j)
    im.data[4 * i + 3] = 255
  }
  ctx.putImageData(im, 0, 0)
  if (d.finish !== 2) {
    const rnd = random(4850)
    for (let i = 0; i < 1650; i++) {
      const x = rnd() * side,
        y = rnd() * side,
        w = 0.25 + Math.pow(rnd(), 9) * 3
      ctx.fillStyle = i % 2 ? '#fff7cf99' : '#ffd080ad'
      ctx.beginPath()
      ctx.moveTo(x - w, y)
      ctx.lineTo(x + w, y - w)
      ctx.lineTo(x + 0.6 * w, y + w * 0.42)
      ctx.closePath()
      ctx.fill()
    }
  }
  if (atlases.size >= 8) atlases.delete(atlases.keys().next().value)
  atlases.set(key, tile)
  return tile
}
