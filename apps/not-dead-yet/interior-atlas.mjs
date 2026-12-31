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
  tile(1, '#edc091')
  for (let i = 0; i < 850; i++) {
    const a = r() * 512,
      f = r() * 6,
      j = r() * 12
    g.beginPath()
    for (let y = 0; y < 525; y += 12) g.lineTo(a + Math.cos(y / 72 + f) * j + Math.sin(y / 36) * 3, y)
    g.strokeStyle = r() > 0.65 ? '#fff2d93c' : '#3e1e101d'
    g.lineWidth = 1 + r() * 6
    g.stroke()
  }
  for (let i = 0; i < 68; i++) line('#ffebc759', r() * 2, r() * 512, i * 8, r() * 512, i * 8 + r() * 8)
  tile(2, '#f1dfbd')
  for (let x = 0; x < 512; x += 32) {
    rect('#82551e29', x, 0, 6, 512)
    rect('#f8edca99', x + 7, 0, 2, 512)
  }
  for (let x = 0; x <= 512; x += 64)
    for (let y = (x % 128 === 0 ? 0 : 128) - 128; y <= 640; y += 256) {
      for (const sign of [-1, 1]) {
        g.save()
        g.translate(x, y)
        g.scale(sign, 1.333)
        g.beginPath()
        g.moveTo(0, -94)
        g.bezierCurveTo(5, -50, 64, -36, 64, 0)
        g.bezierCurveTo(64, 36, 7, 50, 0, 94)
        g.strokeStyle = '#ac8f5e'
        g.lineWidth = 2
        g.stroke()
        for (let j = 0; j < 4; j++) oval('#aa916d', 13 + j * 6, 19 - j * 10, 4 + j * 0.5, 19 - j * 2, 0.8)
        for (let j = 0; j < 3; j++) oval('#b8a074', 14 + j * 9, -44 + j * 7, 3, 9, -0.9)
        oval('#aa916d', 54, 0, 3, 6)
        g.restore()
      }
      oval('#a0835c', x, y - 24, 5, 17)
      oval('#aa916d', x, y + 45, 3, 10)
    }
  for (let i = 0; i < 55; i++) {
    const x = r() * 512,
      y = r() * 512
    for (let j = 0; j < 34; j++) oval('#87705728', x + r() * 24, y + r() * 35, r() * 3, r() * 7)
    if (i % 9 === 0) cracks(x, y, 8)
  }
  age(85)
  tile(3, '#4e2d1c')
  // Interlocked herringbone in a 16 x 16 repeat.
  function slat(x, y, rot) {
    g.save()
    g.translate(x, y)
    g.rotate(rot)
    rect(
      ['#be8b5b', '#ad7344', '#da9d69', '#915e40', '#c69568', '#af7e5c'][Math.floor(r() * 6)],
      1,
      1,
      126,
      30,
    )
    line('#efc58e', 1.5, 1, 31, 1, 1, 126, 1)
    for (let i = 0; i < 16; i++) {
      const h = r() * 28
      line(i % 3 ? '#3e210e46' : '#fcddad51', r() * 2.4, 1 + r() * 30, 2 + h, 66, h, 90 + r() * 35, h + 2)
    }
    g.restore()
  }
  for (let i = -4; i < 20; i++)
    for (let j = -4; j < 4; j++) {
      const x = (i + j * 8) * 32,
        y = i * 32
      slat(x, y, 0)
      slat(x + 160, y - 96, Math.PI / 2)
    }
  for (let i = 0; i < 400; i++) {
    const x = r() * 512,
      y = r() * 512
    line('#fde7bd66', r() * 1.2, x, y, x + r() * 20, y - r() * 11)
  }
  tile(4, '#702021')
  // Knotted medallion. Horizontal and vertical borders have different repeat counts.
  const navy = '#172329',
    madder = '#a3331f',
    blush = '#d88854',
    sky = '#6e9791'
  function rosette(x, y, a) {
    star(x, y, 8, navy, a, 0.69)
    star(x, y, 8, bone, a * 0.88, 0.64)
    star(x, y, 8, madder, a * 0.7)
    star(x, y, 4, sky, a * 0.45)
  }
  for (let i = 0; i < 13; i++) {
    const t = [5, 8, 11, 16, 21, 24, 49, 52, 58, 62, 66, 72, 76][i]
    const c = [navy, blush, navy, madder, bone, navy, navy, bone, navy, blush, navy, bone, navy][i]
    g.strokeStyle = c
    g.lineWidth = 3
    g.strokeRect(t, t, 512 - 2 * t, 512 - 2 * t)
  }
  for (let i = 0; i < 4; i++) {
    for (let j = 40; j < 505; j += 27) rosette(j, 36, 14)
    for (let j = 10; j < 510; j += 11) star(j, 16, 4, bone, 3)
    g.translate(512, 0)
    g.rotate(Math.PI / 2)
  }
  for (let x = 84; x < 432; x += 19)
    for (let y = 84; y < 432; y += 19) star(x, y, 4, (x + y) % 2 ? blush : navy, 7)
  for (const x of [80, 432])
    for (const y of [80, 432]) {
      g.save()
      g.beginPath()
      g.rect(77, 77, 358, 358)
      g.clip()
      star(x, y, 16, navy, 126, 0.75)
      star(x, y, 16, blush, 121, 0.75)
      star(x, y, 16, madder, 113, 0.75)
      rosette(x, y, 94)
      g.restore()
    }
  for (const [s, c] of [
    [170, navy],
    [164, bone],
    [158, navy],
    [119, blush],
    [112, navy],
    [102, madder],
    [95, navy],
  ])
    star(256, 256, 12, c, s, 0.76)
  for (let n = 0; n < 12; n++)
    rosette(256 + Math.sin((n * Math.PI) / 6) * 114, 256 + Math.cos((n * Math.PI) / 6) * 114, 20)
  rosette(256, 256, 91)
  rosette(256, 256, 33)
  for (let n = 0; n < 512; n += 3) rect('#1206084d', 0, n, 512, 1)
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
  label(ink, 251, 357, 326, '17', 'Arial')
  label(red, 256, 421, 54, 'П Я Т Н И Ц А')
  for (let i = 0; i < 5; i++) rect(olive, 36 + i * 7, 449 + i * 9, 435 - i * 22, 3)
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
  tile(10, '#6b89a0')
  for (let i = 0; i < 6; i++) {
    const x = i * 96 - 26,
      y = 65 + r() * 200
    rect('#253646', x, y, 92, 512)
    rect('#162936', x - 2, y, 100, 6)
    for (let k = 0; k < 5; k++)
      for (let j = 0; j < 16; j++) {
        rect(
          r() > 0.83 ? (r() > 0.6 ? '#f0cb88' : '#87acb8') : '#182630',
          x + 6 + 17 * k,
          y + 18 + j * 26,
          10,
          16,
        )
      }
  }
  for (let i = 0; i < 7; i++) line('#06131b', 2, 0, 66 + i * 32, 278, 144 + i * 32, 512, 176 + i * 32)
  for (let i = 0; i < 720; i++) {
    const x = r() * 512,
      y = r() * 512
    line('#b7dee842', r() * 2, x, y, x - 1, y + r() * 75)
  }
  tile(11, '#7fa3ad')
  for (let i = 0; i < 10000; i++) rect(r() > 0.42 ? '#d1f6ff' : '#233644', r() * 512, r() * 512, r() * 20, 4)
  for (let i = 0; i < 512; i += 6) rect('#15121b88', 0, i, 512, 2)
  tile(12, '#bbaa8b')
  // Studio portrait with high side lighting, facial details lost in the emulsion.
  for (let i = 0; i < 110; i++) oval('#4a362210', 90 + r() * 370, r() * 512, 100, 60, r() * 2)
  for (const [x, y, f] of [
    [150, 177, 0.95],
    [355, 182, 0.9],
    [258, 341, 0.69],
  ]) {
    g.save()
    g.translate(x, y)
    g.scale(f, f)
    oval(ink, 0, 245, 174, 118)
    rect('#88684d', -40, 72, 80, 82)
    oval('#35271c', 0, -8, 92, 115)
    oval('#bb9066', 8, 12, 78, 99)
    oval('#312318', -10, -71, 90, 45, -0.23)
    oval('#18100c', -70, -12, 19, 59)
    oval('#3b2b22', -41, 9, 27, 10, 0.17)
    oval('#3b2b22', 32, 9, 27, 9, -0.15)
    line('#694832', 7, 0, 20, -12, 50, 5, 50)
    line('#493025', 6, -25, 72, 18, 72)
    oval('#3b221d55', -33, 11, 48, 91, -0.15)
    for (const sign of [-1, 1]) line('#e7d7b8', 17, sign * 58, 122, 0, 180)
    g.restore()
  }
  age(48)
  tile(13, '#cfc0a1')
  label(ink, 256, 94, 91, 'ВЕСТИ')
  rect(ink, 22, 105, 468, 6)
  label(ink, 256, 147, 33, 'В доме гаснет свет')
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 47; j++) rect(ink, i * 158 + 23, 165 + j * 7, 144 - r() * 13, 4)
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
