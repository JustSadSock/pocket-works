// Printed matter and surfaces in a single procedural colour atlas. No remote images.
import * as T from './three.mjs'

export function interiorAtlas() {
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = 2048
  const g = atlas.getContext('2d', { alpha: false })
  let seed = 55921
  const r = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const ink = '#30251f',
    bone = '#e7cd95',
    olive = '#676144',
    red = '#8b241c'
  function tile(id, c) {
    g.restore()
    g.save()
    g.translate((id % 4) * 512, (id >> 2) * 512)
    g.beginPath()
    g.rect(0, 0, 512, 512)
    g.clip()
    rect(c, 0, 0, 512, 512)
  }
  function rect(c, x, y, w, h) {
    g.fillStyle = c
    g.fillRect(x, y, w, h)
  }
  function line(c, w, ...xy) {
    g.beginPath()
    for (let i = 0; i < xy.length; i += 2) g.lineTo(xy[i], xy[i + 1])
    g.strokeStyle = c
    g.lineWidth = w
    g.stroke()
  }
  // Layers of printed ink, emulsion and glass. A path is always authored in tile space.
  function shape(c, d) {
    g.fillStyle = c
    g.fill(new Path2D(d))
  }
  function shade(x, y, endX, endY, ...colors) {
    const grad = g.createLinearGradient(x, y, endX, endY)
    colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c))
    return grad
  }
  function halo(x, y, radius, ...colors) {
    const grad = g.createRadialGradient(x, y, 0, x, y, radius)
    colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c))
    return grad
  }
  function oval(c, x, y, a, b, theta = 0) {
    g.beginPath()
    g.ellipse(x, y, a, b, theta, 0, Math.PI * 2)
    g.fillStyle = c
    g.fill()
  }
  function label(c, x, y, s, t, font = 'Georgia') {
    g.font = 'bold ' + s + 'px ' + font
    g.textAlign = 'center'
    g.fillStyle = c
    g.fillText(t, x, y)
  }
  function star(x, y, n, c, size, ratio = 0.47) {
    g.beginPath()
    for (let i = 0; i < n * 2; i++) {
      const a = (i * Math.PI) / n,
        R = (i % 2 ? ratio : 1) * size
      g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R)
    }
    g.fillStyle = c
    g.fill()
  }
  function cracks(x, y, len) {
    for (let n = 0; n < len; n++) {
      const X = x + r() * 18 - 12,
        Y = y + r() * 8
      line('#231b1388', 1.2, x, y, X, Y)
      if (r() > 0.88) line('#211e1850', 1.3, X, Y, X + 10, Y + 12, X + 14, Y + 23)
      x = X
      y = Y
    }
  }
  function age(n) {
    for (let i = 0; i < n; i++) {
      const x = r() * 512,
        y = r() * 512,
        L = 5 + r() * 80
      oval('#2116050c', x, y, L, L * 0.6, r() * 3)
      if (i % 5 === 0) line('#30180326', r() * 4, x, y, x - 1, y + L)
    }
  }
  tile(0, '#fffdf7')
  for (let i = 0; i < 210; i++) oval('#5b443316', r() * 512, r() * 512, r() * 16, r() * 2, r())
  tile(1, '#efc397')
  // Fibres arc around knots in the veneer.
  const knots = [
    [82, 371, 19, 81],
    [309, 126, 14, 55],
    [429, 307, 6, 22],
  ]
  function grain(x, y) {
    let X = x + Math.sin(y * 0.014 + x * 0.013) * 8 + Math.sin(y * 0.022 - x * 0.035) * 3
    for (const [a, b, w, h] of knots) {
      const u = (x - a) / w,
        v = (y - b) / h
      if (Math.abs(u) < 4 && Math.abs(v) < 2.4) X += (w * u) / (0.19 + u * u + v * v)
    }
    return X
  }
  for (let i = -22; i < 538; i++) {
    const x = i + r() * 0.72
    const width = r() * 4 + 0.5
    const c = i % 3 ? '#fff1d937' : '#4b211435'
    g.beginPath()
    for (let y = 0; y < 530; y += 16) g.lineTo(grain(x, y) + r() * 0.5, y)
    g.strokeStyle = c
    g.lineWidth = width
    g.stroke()
  }
  for (const [a, b, w, h] of knots) {
    const x = grain(a, b)
    oval('#f5d4a77f', x, b, w * 0.78, h * 0.67, -0.04)
    oval('#8f563194', x + 1, b, w * 0.63, h * 0.54, -0.04)
    oval('#dca575b5', x, b + 1, w * 0.47, h * 0.43, -0.04)
    oval('#6131148c', x, b, w * 0.31, h * 0.29, -0.02)
  }
  for (let j = 0; j < 520; j++) {
    const x = r() * 512,
      y = r() * 512
    line(j % 3 ? '#51271149' : '#fff0be66', r() * 1.5, x, y, x + 0.8, y + 4 + r() * 23)
  }
  for (let i = 0; i < 31; i++) {
    const x = r() * 512,
      y = r() * 512
    line('#ffebc786', r() * 1.8, x, y, x + r() * 54, y + r() * 5)
  }
  tile(2, '#f2e0bf')
  for (let x = 0; x < 512; x += 32) {
    rect('#82551e16', x, 0, 7, 512)
    rect('#ffedca9a', x + 8, 0, 2, 512)
    rect('#82551e18', x + 19, 0, 2, 512)
  }
  // Two misregistered inks on faded, flocked paper.
  const sprig = new Path2D(
    'M0 -124 C7 -72 84 -46 60 20 Q56 38 47 30 Q49 12 59 9 C61 -20 52 -31 39 -29 Q28 -25 32 -12 Q46 -5 38 -21 Q48 -20 43 -8 Q35 2 28 -9 C17 -29 39 -46 52 -29 C40 -59 8 -78 0 -105 Z M0 100 C8 77 46 58 49 35 Q28 49 25 58 Q23 47 38 32 Q15 37 13 58 L10 47 Q4 61 8 77 Z',
  )
  const plume = new Path2D(
    'M0 43 C1 8 41 22 55 -3 Q63 23 37 26 Q52 34 18 35 Q11 35 0 43 M1 17 Q15 8 19 -27 Q31 1 8 13Z M0 -44 Q0 -63 14 -75 Q17 -55 0 -44 M0 -36 Q20 -53 29 -51 Q20 -28 0 -36',
  )
  for (let x = 0; x <= 512; x += 64) {
    for (let y = x % 128 ? -128 : 0; y <= 640; y += 256) {
      g.save()
      g.translate(x, y)
      for (const sign of [-1, 1]) {
        g.save()
        g.scale(sign, 1)
        for (const ornament of [sprig, plume]) {
          g.translate(2, 2)
          g.fillStyle = '#fff1ccaa'
          g.fill(ornament)
          g.translate(-2, -2)
          g.fillStyle = ornament === sprig ? '#bba179' : '#ae9063'
          g.fill(ornament)
        }
        g.restore()
      }
      oval('#b39164', 0, -9, 6, 24)
      oval('#d6bd92', 0, -16, 2.5, 9)
      oval('#aa8d65', 0, 58, 3, 8)
      star(0, 112, 4, '#c2a47a', 10, 0.5)
      g.restore()
    }
  }
  rect('#67432542', 252, 0, 2, 512)
  rect('#fff3dc91', 254, 0, 2, 512)
  for (let i = 0; i < 41; i++) {
    const x = r() * 512,
      y = r() * 512
    for (let j = 0; j < 24; j++) oval('#694b3422', x + r() * 23, y + r() * 35, r() * 2, r() * 6)
    if (i % 12 === 0) cracks(x, y, 7)
  }
  age(65)
  rect('#f9e8c42a', 0, 0, 512, 512)
  tile(3, '#553321')
  // A 4:1 herringbone block. Generate the shifted edge copies with the
  // same grain and colour, so no blade of parquet changes at a tile seam.
  function slat(x, y, rot) {
    g.save()
    g.translate(x, y)
    g.rotate(rot)
    const c = ['#be8b5b', '#ab714a', '#c58857', '#9b643e', '#c69568', '#ae7a54'][Math.floor(r() * 6)]
    rect(c, 0.8, 0.75, 126.3, 30.6)
    rect(shade(0, 1, 0, 31, '#f7e0b929', '#b68a5213', '#2c130e43'), 1, 1, 126, 30)
    line('#efc58eaa', 1.4, 1, 31, 1, 1, 127, 1)
    let knot = r() * 98 + 12
    let heart = r() * 22 + 4
    for (let i = 0; i < 17; i++) {
      const h = 2 + i * 1.56 + r() * 1.1
      const side = Math.sign(h - heart)
      let amp = side * (4 - Math.min(4, Math.abs(h - heart) * 0.27))
      g.beginPath()
      g.moveTo(2 + r() * 15, h)
      g.bezierCurveTo(knot - 26, h - 1, knot - 12, h + amp, knot, h + amp)
      g.bezierCurveTo(knot + 16, h + amp, knot + 18, h - 1, 126 - r() * 6, h + 0.7)
      g.strokeStyle = i % 3 ? '#381f1243' : '#ffddaf64'
      g.lineWidth = 0.33 + r() * 1.4
      g.stroke()
    }
    if (r() < 0.3) oval('#4e241439', knot, heart, 8, 2)
    for (let i = 0; i < 6; i++) {
      let x = r() * 86,
        y = r() * 25 + 3
      line('#33180f6e', r(), x + 2, y, x + 9 + r() * 27, y + 0.3)
    }
    g.restore()
  }
  for (let i = -4; i < 20; i++)
    for (let j = -4; j < 4; j++) {
      const x = (i + j * 8) * 32,
        y = i * 32
      if (x < -159 || x > 511) continue
      // Repeat and tint are keyed to the wrapped position of each pair.
      const repeat = (i & 15) * 2 + (j & 1)
      seed = Math.imul(repeat + 21, 0x5bd1e995) >>> 0
      slat(x, y, 0)
      slat(x + 160, y - 96, Math.PI / 2)
    }
  seed = 9714
  for (let i = 0; i < 330; i++) {
    const x = r() * 512,
      y = r() * 512
    line('#fde7bd5b', r() * 1.2, x, y, x + r() * 18, y - r() * 10)
  }
  tile(4, '#872a21')
  // A knotted medallion: four scrolling palmettes bracket each branch.
  const navy = '#192330',
    madder = '#992e23',
    wine = '#60191f',
    blush = '#db8353',
    sky = '#74968e'
  const petals = new Path2D(
    'M0 -7 Q-3 -10 -9 -16 Q-5 -14 -3 -15 Q-9 -21 0 -27 Q9 -21 3 -15 Q5 -14 9 -16 Q3 -10 0 -7Z',
  )
  function flower(x, y, scale, petal, core) {
    g.save()
    g.translate(x, y)
    g.scale(scale, scale)
    g.fillStyle = petal
    for (let i = 0; i < 8; i++) {
      g.fill(petals)
      g.rotate(Math.PI / 4)
    }
    star(0, 0, 8, core, 13, 0.71)
    star(0, 0, 4, petal, 7, 0.6)
    g.restore()
  }
  for (const [t, c] of [
    [1, navy],
    [9, bone],
    [12, blush],
    [15, madder],
    [24, bone],
    [28, navy],
    [54, bone],
    [57, madder],
    [64, blush],
    [67, navy],
    [71, bone],
    [74, wine],
    [78, madder],
  ]) {
    rect(c, t, t, 512 - 2 * t, 512 - 2 * t)
  }
  for (let side = 0; side < 4; side++) {
    for (let j = 0; j < 13; j++) {
      const x = 40 + 36 * j
      if (j % 2 === 0) {
        flower(x, 41, 0.53, blush, wine)
        star(x, 41, 8, bone, 5, 0.6)
      } else {
        oval(sky, x - 13, 40, 7, 2.7, 0.6)
        oval(sky, x + 13, 40, 7, 2.7, -0.6)
        flower(x, 41, 0.41, bone, madder)
      }
    }
    for (let j = 0; j < 28; j++) {
      const x = 24 + j * 17
      star(x, 19, 4, bone, 5, 0.73)
      line(navy, 1.3, x + 4, 19, x + 8, 22, x + 13, 19)
    }
    for (let j = 0; j < 37; j++) oval(bone, 58 + j * 11, 60, 2.5, 1.1)
    g.translate(512, 0)
    g.rotate(Math.PI * 0.5)
  }
  g.save()
  g.beginPath()
  g.rect(75, 75, 362, 362)
  g.clip()
  for (let x = 80; x < 449; x += 32)
    for (let y = 80; y < 449; y += 32) {
      const sway = (x + y) % 64 === 0
      line(wine, 2, x - 13, y + 11, x + 13, y - 11)
      oval(sway ? sky : blush, x - 11, y + 5, 4, 2, 0.56)
      oval(sway ? blush : navy, x + 11, y - 5, 4, 2, 0.56)
      flower(x, y, 0.33, sway ? bone : navy, sway ? wine : blush)
    }
  for (let i = 0; i < 4; i++) {
    for (const [size, c] of [
      [147, navy],
      [142, bone],
      [137, navy],
      [119, sky],
      [111, navy],
      [99, blush],
      [92, wine],
      [61, navy],
    ])
      star(72, 72, 16, c, size, 0.857)
    for (let k = 1; k <= 6; k++) {
      const a = (k * Math.PI) / 14
      flower(72 + Math.cos(a) * 71, 72 + Math.sin(a) * 71, 0.51, bone, navy)
    }
    flower(105, 105, 0.92, blush, madder)
    g.translate(512, 0)
    g.rotate(Math.PI / 2)
  }
  g.restore()
  g.translate(256, 256)
  for (const [size, c] of [
    [172, wine],
    [168, bone],
    [163, navy],
    [142, blush],
    [139, wine],
    [134, sky],
    [129, navy],
    [107, bone],
    [101, wine],
    [97, madder],
    [82, navy],
  ]) {
    star(0, 0, 12, c, size, 0.78)
  }
  for (let i = 0; i < 12; i++) {
    flower(0, -130, 0.51, bone, wine)
    flower(0, -91, 0.37, blush, navy)
    g.rotate(Math.PI / 6)
  }
  for (let i = 0; i < 8; i++) {
    g.fillStyle = sky
    g.fill(new Path2D('M0 -26 Q-25 -29 -11 -56 L-9 -47 Q-3 -49 0 -67 Q3 -49 9 -47 L11 -56Q25 -29 0 -26'))
    flower(0, -43, 0.46, bone, wine)
    g.rotate(Math.PI / 4)
  }
  star(0, 0, 8, bone, 31, 0.71)
  star(0, 0, 8, navy, 27, 0.67)
  flower(0, 0, 0.81, blush, madder)
  g.translate(-256, -256)
  for (let n = 0; n < 512; n += 3) rect('#12060848', 0, n, 512, 1)
  for (let k = 0; k < 15; k++) {
    const y = r() * 500
    rect(shade(0, y, 512, y, '#e6d9b200', '#e6d9b214', '#e6d9b200'), 0, y, 512, 1 + r() * 14)
  }
  tile(5, '#524A3b')
  for (let x = 0; x < 512; x += 64)
    for (let y = 0; y < 512; y += 64) {
      rect(r() < 0.8 ? '#efeee5' : '#dbdcd7', x + 2, y + 2, 61, 61)
      line('#fff', 2, x + 3, y + 61, x + 3, y + 3, x + 61, y + 3)
      line('#969d95', 3, x + 4, y + 61, x + 61, y + 61, x + 61, y + 5)
      if (r() < 0.09) cracks(x + 42, y, 12)
      if (r() < 0.15) rect('#7d4b1835', x + 52, y + 3, 9, 60)
    }
  age(65)
  tile(6, '#d5b68d')
  for (let x = 0; x < 512; x += 64)
    for (let y = 0; y < 512; y += 64) {
      g.strokeStyle = '#775e45'
      g.lineWidth = 1.3
      g.strokeRect(x, y, 64, 64)
      if ((x + y) % 128 === 0) {
        star(x + 32, y + 32, 4, '#916e56', 32, 0.7)
        star(x + 32, y + 32, 8, '#b59471', 24, 0.6)
        star(x + 32, y + 32, 4, '#593931', 11)
      }
    }
  age(90)
  tile(7, '#e5e2cf')
  age(75)
  for (let i = 0; i < 8; i++) cracks(r() * 512, r() * 512, 15)
  tile(8, '#f1d59e')
  rect('#792319', 0, 0, 512, 69)
  label('#f6d999', 256, 53, 48, 'ОКТЯБРЬ   1997')
  rect('#542e2154', 18, 74, 472, 2)
  label(ink, 251, 357, 326, '17', 'Arial')
  label(red, 256, 421, 54, 'П Я Т Н И Ц А')
  line(red, 3, 27, 439, 482, 439)
  label(ink, 134, 478, 22, 'День 290-й')
  label(ink, 348, 478, 22, 'Осталось 75 дней')
  rect(shade(0, 0, 0, 510, '#261e1b42', '#fff1cd00', '#301a100c'), 0, 0, 512, 512)
  shape('#816645', 'M423 512L512 418L512 512Z')
  shape(shade(423, 509, 496, 455, '#c19e68', '#f5e4bb', '#dfc894'), 'M423 512L448 433L512 418Z')
  age(20)
  tile(9, '#331f17')
  for (let i = 0; i < 4; i++)
    oval(['#100e0c', '#b48b55', '#483529', '#ead29f'][i], 256, 256, 255 - i * 10, 255 - i * 10)
  for (let i = 0; i < 60; i++) {
    const x = Math.sin((i * Math.PI) / 30),
      y = -Math.cos((i * Math.PI) / 30)
    line(ink, i % 5 ? 2 : 6, 256 + 209 * x, 256 + 209 * y, 256 + 220 * x, 256 + 220 * y)
    if (i % 5 === 0) label(ink, 256 + 177 * x, 274 + 177 * y, 49, String(i / 5 || 12))
  }
  label(ink, 256, 177, 24, 'Янтарь')
  line(ink, 14, 256, 256, 184, 335)
  line(ink, 9, 256, 256, 407, 143)
  line(red, 4, 256, 302, 254, 56)
  oval(ink, 256, 256, 12, 12)
  tile(10, shade(0, 0, 0, 480, '#18263e', '#515e80', '#a48a94', '#798ba1'))
  // A view through a double pane. The alternating sections of each stairwell
  // cast continuous shadows, so the lit kitchens read against the unlit flats.
  const amber = '#ffcb7c',
    blue = '#b4d5e4'
  for (let i = 0; i < 35; i++) {
    const y = 40 + r() * 148
    oval('#232e4b1f', r() * 512, y, 50 + r() * 92, r() * 19, 0.075)
  }
  function flats(x, y, floors, units, scale, lean) {
    g.save()
    g.translate(x, y)
    g.transform(scale, lean, 0, scale, 0, 0)
    const width = units * 36 + 12
    const distant = scale < 0.5,
      edgeL = -x / scale,
      edgeR = (512 - x) / scale,
      bottom = (512 - y) / scale
    rect('#243849', 0, 0, width, floors * 43)
    rect('#1a2838', width, 0, 44, floors * 43)
    rect('#182534', -2, -5, width + 48, 6)
    rect('#394659', 19, -14, 31, 8)
    line('#243643', 3, 43, 0, 43, -41)
    line('#243643', 2, 27, -32, 62, -32)
    for (let i = 0; i < units; i++) {
      let stairs = i % 6 === 3
      for (let j = 0; j < floors; j++) {
        let x = i * 36 + 8,
          y = j * 43 + (stairs ? 15 : 8)
        let lit = stairs ? j % 3 === 1 : r() > 0.79
        const hue = r() < 0.23 ? blue : amber
        const open = lit && r() > 0.5,
          sill = lit && r() > 0.6
        if (x + 41 < edgeL || x - 32 > edgeR || y - 39 > bottom) continue
        if (distant) {
          rect(lit ? hue : '#0d1b29', x, y, 21, 20)
          continue
        }
        if (stairs) rect('#142638', x - 6, j * 43, 36, 43)
        line('#1019259e', 1, x - 6, y - 8, x - 6, y + 35, x + 30, y + 35)
        rect('#172331', x - 2, y - 1, 26, 25)
        rect(lit ? hue : '#0c1623', x, y, 21, 20)
        if (lit) {
          rect(halo(x + 9, y + 9, 30, hue + '5b', hue + '00'), x - 21, y - 21, 60, 60)
          if (open) rect('#35273999', x + 11, y + 5, 11, 14)
          if (sill) rect('#17101d', x + 2, y + 16, 8, 4)
        }
        rect('#1a2d3c', x + 10, y, 2, 20)
        rect('#466476', x - 2, y + 20, 26, 2)
        if (!stairs && i % 3 === 1) {
          rect('#28394a', x - 4, y + 13, 32, 19)
          rect('#415262', x - 6, y + 10, 34, 4)
          rect('#142331', x - 6, y + 31, 34, 6)
          for (let u = 0; u < 4; u++) rect('#3b5468', x + u * 7, y + 15, 3, 14)
        }
      }
    }
    g.restore()
  }
  for (let x = -8; x < 550; x += 97) flats(x, 136 + r() * 53, 14, 8, 0.31, 0)
  rect(shade(0, 130, 0, 310, '#7c8dad42', '#818a9bca'), 0, 110, 512, 402)
  // Distant chimneys with warning lights rise through the inversion.
  for (let n = 0; n < 2; n++) {
    const x = 156 + n * 26
    for (let k = 0; k < 8; k++) rect(k % 2 ? '#514b5e' : '#38394d', x - k * 0.3, 65 + k * 14, 8 + k * 0.6, 15)
    rect('#fd8e57', x + 2, 62, 3, 3)
    oval(halo(x + 3, 65, 16, '#ff7e484a', '#ff7e4800'), x + 3, 65, 16, 16)
  }
  flats(112, 218, 11, 9, 0.62, 0.024)
  flats(320, 171, 10, 9, 0.85, 0.035)
  flats(-134, 112, 12, 7, 1.11, -0.026)
  rect(shade(0, 220, 0, 531, '#60759100', '#37475993'), 0, 220, 512, 312)
  for (let y of [53, 59, 121]) {
    g.beginPath()
    g.moveTo(-15, y)
    g.quadraticCurveTo(195, y + 102, 530, y + 22)
    g.strokeStyle = '#101823'
    g.lineWidth = 1.95
    g.stroke()
  }
  // Twig silhouettes keep the skyline outside the domestic plane.
  function twig(x, y, a, len, depth) {
    const dx = x + len * Math.cos(a),
      dy = y + len * Math.sin(a)
    line('#0d1b25dd', 0.7 + depth * depth * 0.3, x, y, dx, dy)
    if (depth) {
      twig(dx, dy, a + 0.48 * (r() - 0.5), len * (0.61 + r() * 0.32), depth - 1)
      twig(dx, dy, a + (r() > 0.5 ? 1 : -1) * (0.38 + r() * 0.58), len * 0.61, depth - 1)
    }
  }
  twig(34, 550, -1.23, 105, 6)
  twig(480, 522, -2.11, 125, 5)
  shape('#3a455471', 'M0 468L65 426L152 479L239 435L302 475L397 443L512 463L512 522L0 522Z')
  rect(halo(221, 395, 77, '#ffd58edd', '#ffc67947', '#ffb53f00'), 140, 311, 170, 170)
  line('#273746', 4, 198, 512, 198, 412, 222, 395)
  oval('#ffefc8', 221, 395, 9, 4)
  // A smear near the pane edges, condensation trails and ghost highlights.
  rect(halo(254, 222, 343, '#96b7cf00', '#bddfed00', '#9eccdb99'), 0, 0, 512, 512)
  shape('#eabb7f12', 'M52 0L133 0L347 512L246 512Z')
  shape('#ffe5bb10', 'M146 0L163 0L384 512L367 512Z')
  shape('#ffc38c17', 'M316 57L379 57L405 125L292 125Z')
  oval('#ffcf861d', 350, 124, 56, 7)
  for (let i = 0; i < 67; i++) {
    let x = r() * 512,
      y = r() * 480
    if (x > 115 && x < 422 && y < 387 && y > 80 && r() < 0.87) continue
    let end = y + 23 + 85 * r()
    line('#caebfb33', r() * 3, x, y, x + 1, end - 15, x, end)
    oval('#061c368b', x, end, 1.9, 3.7)
    oval('#d9e6ed8c', x - 1, end, 1, 1.6)
  }
  for (let i = 0; i < 720; i++) {
    let x = r() * 512,
      y = r() * 512
    if (x > 96 && x < 439 && y > 61 && y < 372 && r() > 0.16) continue
    oval('#b3cddb62', x, y, r() * 1.5, r() * 3.1)
  }
  // Overcast bloom behind one sodium-lit stairwell.
  rect(halo(247, 278, 68, '#ffba594a', '#ffb56300'), 179, 210, 136, 136)
  tile(11, '#283643')
  // Two horizontal sync bands cut through a CRT's white snow.
  for (let i = 0; i < 6800; i++) {
    const x = r() * 512,
      y = r() * 512
    rect(i % 4 ? '#b2dbe8' : '#668393', x, y, 3 + r() * 16, 3)
  }
  for (let y of [93, 356]) rect(shade(0, y, 0, y + 68, '#fff0', '#f6fdff6e', '#21313cba'), 0, y, 512, 68)
  for (let i = 0; i < 512; i += 6) rect('#15121b88', 0, i, 512, 2)
  tile(12, '#ebdfc2')
  // Faded silver print. A high source on the left shapes the three faces.
  g.save()
  g.beginPath()
  g.rect(17, 17, 478, 467)
  g.clip()
  rect(halo(357, 236, 405, '#f0dec1', '#c7b499', '#685749'), 0, 0, 512, 512)
  for (let x = 0; x < 490; x += 39)
    rect(shade(x, 0, x + 39, 0, '#32221112', '#eee6d600', '#32221104'), x, 0, 39, 512)
  const soot = '#211f1b',
    umber = '#5f4939',
    skin = '#e2c498',
    ivory = '#f6e5be'
  // Dinner jacket, lapels, tie and a brooch on a dark Sunday dress.
  shape(
    shade(0, 260, 140, 365, '#665c50', '#322e29', '#191813'),
    'M-40 486L5 305Q8 276 53 262L110 234L186 225L260 266L302 520Z',
  )
  shape(ivory, 'M112 222L188 222L206 257L171 416L99 256Z')
  shape(umber, 'M119 214L182 220L186 248L152 273L122 239Z')
  shape(soot, 'M136 280L168 275L180 293L169 307L195 442L145 429L156 308Z')
  shape('#857157', 'M102 256L149 301L159 282L194 295L204 236L186 280L154 272L143 289Z')
  shape('#51483b', 'M109 227L58 275L96 274L62 297L181 453L120 268Z')
  shape('#403830', 'M187 230L239 267L208 272L237 281L174 436L202 280Z')
  line('#ae9b7c', 2, 109, 233, 157, 383)
  shape(
    shade(349, 277, 514, 420, '#574b41', '#25221e', '#191614'),
    'M209 482L236 314Q243 263 319 247L396 241Q465 250 493 277Q520 287 553 505Z',
  )
  shape(skin, 'M325 185L322 251L303 262Q308 311 369 320Q408 299 411 247L389 241L383 199Z')
  shape('#a07d60', 'M383 202L389 248L363 280L334 243L332 215Z')
  for (let i = 0; i < 18; i++) {
    const t = i / 17
    oval(ivory, 299 + 121 * t, 266 + 55 * Math.sin(t * 3.15) - 12 * t, 3.6, 3.1)
  }
  star(447, 294, 7, '#bb9e78', 21)
  oval(ivory, 447, 294, 6, 6)
  // Backlit hair, distinct heads, torsos and eye lines.
  function face(x, y, scale, role) {
    const girl = role === 2,
      woman = role === 1
    g.save()
    g.translate(x, y)
    g.scale(scale, scale)
    g.rotate(girl ? -0.026 : woman ? 0.08 : -0.054)
    if (woman) {
      shape(
        soot,
        'M-72 58Q-111 66 -94 12C-133 -39 -74 -140 9 -124Q84 -126 95 -50Q110 -41 90 4Q121 57 76 83L41 59L-14 -12Z',
      )
      shape('#6d5843', 'M-93 -36Q-40 -139 37 -104Q-39 -113 -93 -36M-71 -48Q-9 -112 47 -95Q-13 -99 -71 -48')
    }
    if (girl) {
      oval(soot, 0, -11, 101, 111)
      for (const sign of [-1, 1]) {
        oval(soot, sign * 91, 53, 31, 72, -sign * 0.35)
        g.save()
        g.scale(sign, 1)
        g.translate(0, 6)
        shape(ivory, 'M80 -50Q87 -91 79 -105Q101 -112 121 -75L97 -48Q120 -66 145 -42L138 -13L85 -30L72 -2Z')
        line('#968369', 4, 93, -41, 109, -79)
        oval('#d2bca1', 87, -40, 16, 9)
        g.restore()
      }
      shape(skin, 'M-44 72L-42 119L0 147L48 116L40 71Z')
      shape('#e1d0ae', 'M-104 234L-111 165L-45 96L50 103L126 148L165 229Z')
      shape(soot, 'M-164 230L-157 166Q-153 139 -70 120L5 168L61 120Q146 124 159 172L183 232Z')
      shape(ivory, 'M-55 88L-91 129L-29 192L4 148L44 191L96 127L48 85Z')
      oval('#bba784', 2, 175, 11, 11)
    }
    for (const sign of [-1, 1]) {
      oval(sign === 1 ? umber : '#ba9072', sign * 73, 14, 11, 22, -0.18 * sign)
      if (woman) oval(ivory, sign * 73, 38, 5, 7)
    }
    const profile = girl
      ? 'M-82 -34Q-95 63 -21 96Q11 109 44 84Q85 55 80 -45Q21 -128 -82 -34'
      : 'M-73 -31Q-72 40 -47 69L-19 95Q-4 103 18 96L56 67L74 8L63 -64Q-12 -116 -73 -31'
    shape(shade(-72, 0, 78, -8, '#b19476', ivory, '#dab793', '#a5876c', '#503d2f'), profile)
    if (!girl && !woman) {
      shape(
        soot,
        'M-76 2Q-91 -21 -79 -65C-123 -108 -8 -130 55 -96Q99 -91 78 -7L63 9L65 -33L51 -69Q-29 -42 -65 -49L-64 -12Z',
      )
      shape('#71604c', 'M-82 -76Q-79 -112 39 -99Q-37 -96 -82 -76M-62 -63Q-41 -85 39 -90Q-13 -80 -62 -63')
      shape('#765941', 'M-72 -37L-64 -4L-53 -49L-7 -44L-65 -43Z')
    } else if (woman) {
      shape(soot, 'M-90 2L-91 -46L-43 -75L44 -97L75 -64L84 -22Q29 -21 4 -55Q-19 -19 -73 -9L-68 16L-73 13Z')
      shape('#675543', 'M-69 -25Q-31 -39 -6 -66Q-22 -37 -69 -25M5 -72L44 -44L31 -59Z')
    } else {
      shape(
        soot,
        'M-93 -11Q-91 -104 -4 -97Q83 -95 96 2L73 -14L71 -35Q47 -36 34 -48L37 -29L12 -37L10 -53L4 -30L-24 -33L-17 -55L-27 -33L-69 -22L-80 0Z',
      )
    }
    g.save()
    g.clip(new Path2D(profile))
    oval(halo(-32, 35, 48, '#fcf0d464', '#eef1cf00'), -30, 34, 54, 47)
    oval(halo(40, 41, 41, '#a460303f', '#a8602d00'), 38, 39, 45, 43)
    if (!girl) shape('#4f30202e', 'M14 -28L60 -47L85 6L64 94L-2 119L15 79L42 52L41 30L22 31Z')
    for (const sign of [-1, 1]) {
      g.save()
      g.scale(sign, 1)
      g.translate(girl ? 6 : 7, girl ? 11 : 2)
      g.scale(girl ? 0.79 : 0.83, woman ? 0.87 : girl ? 0.87 : 0.78)
      oval(halo(33, 0, 34, '#382719ca', '#46332c00'), 35, 1, 37, 20, -0.13)
      if (girl) shape('#513a28', 'M5 -12Q39 -24 56 -10Q35 -15 8 -6Z')
      else shape(woman ? '#503b2e' : soot, 'M11 -9Q36 -24 59 -11Q43 -17 17 -2Z')
      shape(soot, 'M9 9Q27 -5 53 2L60 0Q42 22 9 9')
      shape('#d0bba1', 'M13 9Q27 3 49 4Q37 17 13 9')
      oval(soot, 31 - sign * (woman ? 5 : girl ? 0 : 2), 7, 7, 7)
      oval('#fff5dd', 29 - sign * (woman ? 5 : girl ? 0 : 2), 5, 2, 2)
      shape('#826444', 'M15 14L47 13L27 18Z')
      if (!girl && !woman) {
        line('#362b23', 3, 58, 9, 51, 12, 48, 14)
        line('#725741', 2, 52, 20, 44, 25)
      }
      g.restore()
    }
    g.save()
    if (girl) {
      g.translate(0, 19)
      g.scale(0.77, 0.59)
    }
    shape('#846247', 'M7 2Q8 24 20 39L-3 45L-11 40L10 39Z')
    shape(ivory, 'M-7 26L2 8L4 38L-9 39Z')
    oval('#47352b', 10, 42, 6, 2)
    oval(umber, -8, 42, 4, 2)
    g.restore()
    g.save()
    if (girl) g.scale(0.77, 1)
    shape(woman ? '#713e30' : '#563a30', 'M-26 58L-9 54L0 56L7 54L26 57Q0 76 -26 58')
    line('#38291d', 1.8, -23, 58, -2, 60, 24, 57)
    oval('#e4c199', 0, 63, 10, 1.4)
    if (!girl && !woman) {
      shape('#472f24', 'M-34 60Q-22 45 -4 46L3 49L8 46L24 49L32 58L9 55L7 52L1 56L-19 54Z')
      line(umber, 2, 22, 47, 31, 55, 38, 70)
    }
    g.restore()
    oval('#f6dfb446', -7, 80, 18, 8)
    g.restore()
    // Uneven comb tracks in the light-catching edge of the hair.
    for (let i = 0; i < 14; i++) {
      const h = r() * 41
      g.beginPath()
      g.moveTo(-68, -67 + h)
      g.quadraticCurveTo(-38, -96 + h, -9 + r() * 49, -89 + h * 0.59)
      g.strokeStyle = girl ? '#dfbb7b21' : '#dfbb7b37'
      g.lineWidth = 0.6 + r() * 2
      g.stroke()
    }
    g.restore()
  }
  face(148, 149, 1, 0)
  face(356, 164, 0.92, 1)
  face(249, 346, 0.72, 2)
  rect(halo(230, 242, 344, '#d7c5a416', '#d8c49a06', '#2717079c'), 0, 0, 512, 512)
  for (let i = 0; i < 185; i++) oval('#f9ebd268', r() * 512, r() * 512, r() * 2, r())
  line('#f5eed698', 2, 3, 374, 32, 385, 62, 391, 112, 416, 176, 433)
  line('#f7eed6a1', 1, 372, 16, 419, 58, 476, 88, 497, 100)
  g.restore()
  label(umber, 381, 506, 21, 'май 1968')
  tile(13, '#d6c89f')
  rect(ink, 19, 18, 474, 4)
  label(red, 147, 95, 86, 'ВЕСТИ')
  label(ink, 388, 47, 21, '17  ОКТЯБРЯ')
  label(ink, 388, 76, 20, '№ 197 (8550)')
  rect(ink, 18, 104, 476, 7)
  label(ink, 256, 148, 37, 'В доме гаснет свет')
  for (let i = 0; i < 3; i++) {
    for (let j = i > 0 ? 0 : 18; j < 48; j++) {
      const y = 166 + j * 6.9,
        x = 158 * i + 19
      rect(ink, x, y, 144 - r() * (j % 13 ? 13 : 67), 3.8)
      for (let w = 0; w < 4; w++) rect('#eee4baad', x + r() * 128, y, 4, 4)
    }
    if (i) rect('#3b2d23ab', i * 158 + 11, 166, 1.6, 329)
  }
  rect('#907455', 20, 166, 145, 116)
  // Newsprint photo of the same housing estate.
  for (let i = 0; i < 3; i++) {
    const x = 21 + 49 * i,
      y = [202, 183, 221][i]
    rect(ink, x, y, 45, 281 - y)
    for (let k = 0; k < 3; k++)
      for (let l = 0; l < 4; l++) rect(r() > 0.5 ? bone : olive, x + 5 + 9 * l, y + 6 + 13 * k, 5, 8)
  }
  for (let i = 0; i < 24; i++) rect('#ddcca759', 20, 166 + 5 * i, 145, 1.6)
  rect(shade(194, 0, 286, 0, '#ffeecc00', '#1b0f0c43', '#fff0d730', '#ffeecc00'), 188, 0, 110, 512)
  rect(shade(0, 215, 0, 315, '#ffeecc00', '#24180e40', '#fff1ce2f', '#ffeecc00'), 0, 201, 512, 119)
  tile(14, '#352821')
  for (let i = 0; i < 512; i += 8) {
    rect('#b89666', i, 0, 3, 512)
    rect('#1b1511', 0, i, 512, 3)
  }
  tile(15, '#d6c7ae')
  for (let i = 0; i < 512; i += 64) {
    rect('#b8a17f', i, 0, 18, 512)
    rect('#765d41', i + 21, 0, 2, 512)
    rect('#7a66474e', 0, i, 512, 21)
    rect('#f8eed288', 0, i + 23, 512, 3)
  }
  for (let i = 0; i < 512; i += 5) {
    rect('#57403021', i, 0, 1, 512)
    rect('#ffffed30', 0, i, 512, 1)
  }
  g.restore()
  const fleck = document.createElement('canvas')
  fleck.width = fleck.height = 256
  const f = fleck.getContext('2d'),
    pixels = f.createImageData(256, 256)
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = r() * 255
    pixels.data[i + 3] = 48
  }
  f.putImageData(pixels, 0, 0)
  g.globalCompositeOperation = 'overlay'
  rect(g.createPattern(fleck, 'repeat'), 0, 0, 2048, 2048)
  const map = new T.CanvasTexture(atlas)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = T.NearestFilter
  return map
}
