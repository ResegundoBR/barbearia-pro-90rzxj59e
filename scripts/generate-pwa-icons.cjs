// Gera os ícones PWA (192, 512 e icon-maskable-512) em public/icons/.
// PNG escrito à mão: IHDR + IDAT (zlib do Node) + IEND, sem dependências.
// Ícone: fundo azul petróleo (#072227), navalha estilizada dourada (#D99426).
// Rodado automaticamente antes de cada build (script "prebuild").
const zlib = require('zlib')
const fs = require('fs')
const path = require('path')

const OUT = path.join(__dirname, '..', 'public', 'icons')
fs.mkdirSync(OUT, { recursive: true })

function generatePwaIcons() {
  writePng('icon-192.png', 192, (set, s) => drawIcon(set, s, false))
  writePng('icon-512.png', 512, (set, s) => drawIcon(set, s, false))
  writePng('icon-maskable-512.png', 512, (set, s) => drawIcon(set, s, true))
  console.log('ícones PWA gerados em public/icons/')
}

// Exportável: pode ser invocado por outros scripts.
module.exports = { generatePwaIcons }

if (require.main === module) {
  generatePwaIcons()
}

function crc32(buf) {
  let c
  const table = []
  for (let n = 0; n < 256; n++) {
    c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  let crc = 0 ^ -1
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff]
  return (crc ^ -1) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function writePng(file, size, draw) {
  const px = Buffer.alloc(size * size * 4, 0)
  const set = (x, y, r, g, b, a) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const i = (y * size + x) * 4
    px[i] = r
    px[i + 1] = g
    px[i + 2] = b
    px[i + 3] = a
  }
  draw(set, size)

  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0 // filter: none
    px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
  fs.writeFileSync(path.join(OUT, file), png)
  console.log('gerado', file, png.length, 'bytes')
}

const PETROLEO = [7, 34, 39]
const PETROLEO_2 = [10, 48, 54]
const GOLD = [217, 148, 38]
const GOLD_LIGHT = [240, 190, 90]

// Teste ponto-em-polígono (ray casting) — funciona para qualquer polígono simples.
function pointInPoly(px, py, pts) {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]
    const [xj, yj] = pts[j]
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

// Preenche um polígono por scanline (bounding box + ray casting).
const fillPoly = (set, pts, color) => {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const [px, py] of pts) {
    if (px < minX) minX = px
    if (px > maxX) maxX = px
    if (py < minY) minY = py
    if (py > maxY) maxY = py
  }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
      if (pointInPoly(x + 0.5, y + 0.5, pts)) set(x, y, color[0], color[1], color[2], 255)
    }
  }
}

// Desenha o logo: círculo petróleo com borda dourada + navalha estilizada.
function drawIcon(set, size, maskable) {
  const cx = size / 2
  const cy = size / 2
  const R = maskable ? size * 0.5 : size * 0.48 // maskable: fundo até a borda (safe zone 80%)
  const contentR = maskable ? size * 0.4 : R

  // Fundo: gradiente radial sutil petróleo
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx
      const dy = y - cy
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d <= R) {
        const t = d / R
        const c = t < 0.7 ? PETROLEO_2 : PETROLEO
        set(x, y, c[0], c[1], c[2], 255)
      }
    }
  }

  // Borda dourada (anel)
  const ringOuter = contentR
  const ringInner = contentR * 0.93
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx
      const dy = y - cy
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d <= ringOuter && d >= ringInner) set(x, y, GOLD[0], GOLD[1], GOLD[2], 255)
    }
  }

  // Navalha estilizada: lâmina (triângulo com ponta para baixo) + cabo
  const s = contentR / 100 // unidade relativa ao raio de conteúdo

  // Lâmina: triângulo com ponta para baixo
  fillPoly(
    set,
    [
      [cx - 42 * s, cy - 50 * s],
      [cx + 42 * s, cy - 50 * s],
      [cx, cy + 8 * s],
    ],
    GOLD_LIGHT,
  )

  // Furo central da lâmina (petróleo por cima, dá o desenho da navalha)
  fillPoly(
    set,
    [
      [cx - 22 * s, cy - 30 * s],
      [cx + 22 * s, cy - 30 * s],
      [cx, cy - 6 * s],
    ],
    PETROLEO_2,
  )

  // Cabo: retângulo dourado descendo da lâmina, com leve afinamento
  fillPoly(
    set,
    [
      [cx - 7 * s, cy + 6 * s],
      [cx + 7 * s, cy + 6 * s],
      [cx + 4 * s, cy + 58 * s],
      [cx - 4 * s, cy + 58 * s],
    ],
    GOLD,
  )
}
