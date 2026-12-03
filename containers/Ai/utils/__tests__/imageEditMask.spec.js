import {
  hasPaintStrokes,
  invertBlackWhiteMask,
  strokesToBlackWhiteMask,
  uploadedRgbaToWhiteMask,
} from '../imageEditMask'

function rgba (pixels) {
  // pixels: [{r,g,b,a}, ...]
  const out = new Uint8ClampedArray(pixels.length * 4)
  pixels.forEach((p, i) => {
    const o = i * 4
    out[o] = p.r
    out[o + 1] = p.g
    out[o + 2] = p.b
    out[o + 3] = p.a
  })
  return out
}

describe('strokesToBlackWhiteMask', () => {
  it('maps painted alpha to white and empty to black', () => {
    const src = rgba([
      { r: 0, g: 0, b: 255, a: 76 },
      { r: 0, g: 0, b: 0, a: 0 },
    ])
    const mask = strokesToBlackWhiteMask(src, 2, 1)
    expect([...mask.slice(0, 4)]).toEqual([255, 255, 255, 255])
    expect([...mask.slice(4, 8)]).toEqual([0, 0, 0, 255])
  })
})

describe('invertBlackWhiteMask', () => {
  it('flips white and black', () => {
    const src = rgba([
      { r: 255, g: 255, b: 255, a: 255 },
      { r: 0, g: 0, b: 0, a: 255 },
    ])
    const inverted = invertBlackWhiteMask(src, 2, 1)
    expect([...inverted.slice(0, 4)]).toEqual([0, 0, 0, 255])
    expect([...inverted.slice(4, 8)]).toEqual([255, 255, 255, 255])
  })
})

describe('hasPaintStrokes', () => {
  it('detects any non-zero alpha', () => {
    expect(hasPaintStrokes(rgba([{ r: 0, g: 0, b: 0, a: 0 }]))).toBe(false)
    expect(hasPaintStrokes(rgba([{ r: 0, g: 0, b: 255, a: 10 }]))).toBe(true)
  })
})

describe('uploadedRgbaToWhiteMask', () => {
  it('maps bright pixels to white edit region and dark to black', () => {
    const src = rgba([
      { r: 255, g: 255, b: 255, a: 255 },
      { r: 10, g: 10, b: 10, a: 255 },
      { r: 200, g: 180, b: 160, a: 255 },
    ])
    const mask = uploadedRgbaToWhiteMask(src, 3, 1)
    expect([...mask.slice(0, 4)]).toEqual([255, 255, 255, 255])
    expect([...mask.slice(4, 8)]).toEqual([0, 0, 0, 255])
    expect([...mask.slice(8, 12)]).toEqual([255, 255, 255, 255])
  })
})
