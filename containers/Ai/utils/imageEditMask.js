/**
 * GPUStack-style image-edit mask helpers.
 * Painted (alpha > 0) pixels become white (edit); the rest stay black (keep).
 */

/**
 * Convert an RGBA ImageData buffer (overlay strokes) into a black/white mask
 * ImageData of the same size. Mutates and returns `out` when provided.
 */
export function strokesToBlackWhiteMask (srcData, width, height, out) {
  const w = Number(width) || 0
  const h = Number(height) || 0
  const src = srcData instanceof Uint8ClampedArray ? srcData : new Uint8ClampedArray(srcData || [])
  const dest = out instanceof Uint8ClampedArray && out.length >= w * h * 4
    ? out
    : new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    const painted = src[o + 3] > 0
    const v = painted ? 255 : 0
    dest[o] = v
    dest[o + 1] = v
    dest[o + 2] = v
    dest[o + 3] = 255
  }
  return dest
}

/** Invert a black/white mask ImageData in place (or into `out`). */
export function invertBlackWhiteMask (srcData, width, height, out) {
  const w = Number(width) || 0
  const h = Number(height) || 0
  const src = srcData instanceof Uint8ClampedArray ? srcData : new Uint8ClampedArray(srcData || [])
  const dest = out instanceof Uint8ClampedArray && out.length >= w * h * 4
    ? out
    : new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    const white = src[o] > 127
    const v = white ? 0 : 255
    dest[o] = v
    dest[o + 1] = v
    dest[o + 2] = v
    dest[o + 3] = 255
  }
  return dest
}

/** True when any pixel has alpha > 0 (user painted something). */
export function hasPaintStrokes (srcData) {
  const src = srcData instanceof Uint8ClampedArray ? srcData : new Uint8ClampedArray(srcData || [])
  for (let i = 3; i < src.length; i += 4) {
    if (src[i] > 0) return true
  }
  return false
}

/**
 * Draw black/white mask pixels back onto an overlay canvas as semi-transparent
 * blue strokes (alpha 0.3) for white mask cells.
 */
export function applyMaskToOverlay (ctx, maskData, width, height) {
  if (!ctx || !maskData) return
  const w = Number(width) || 0
  const h = Number(height) || 0
  const src = maskData instanceof Uint8ClampedArray ? maskData : new Uint8ClampedArray(maskData || [])
  const overlay = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    if (src[o] > 127) {
      overlay[o] = 0
      overlay[o + 1] = 0
      overlay[o + 2] = 255
      overlay[o + 3] = 76 // ~0.3 * 255
    }
  }
  ctx.clearRect(0, 0, w, h)
  ctx.putImageData(new ImageData(overlay, w, h), 0, 0)
}

/** Export overlay canvas strokes as a PNG Blob (black/white mask). */
export function exportMaskPngBlob (overlayCanvas) {
  if (!overlayCanvas) return Promise.resolve(null)
  const w = overlayCanvas.width
  const h = overlayCanvas.height
  if (!w || !h) return Promise.resolve(null)
  const ctx = overlayCanvas.getContext('2d')
  if (!ctx) return Promise.resolve(null)
  const strokes = ctx.getImageData(0, 0, w, h)
  if (!hasPaintStrokes(strokes.data)) return Promise.resolve(null)

  const off = document.createElement('canvas')
  off.width = w
  off.height = h
  const offCtx = off.getContext('2d')
  const mask = strokesToBlackWhiteMask(strokes.data, w, h)
  offCtx.putImageData(new ImageData(mask, w, h), 0, 0)
  return new Promise((resolve) => {
    off.toBlob((blob) => resolve(blob || null), 'image/png')
  })
}

/** Invert overlay strokes in place (painted ↔ unpainted). */
export function invertOverlayStrokes (overlayCanvas) {
  if (!overlayCanvas) return
  const w = overlayCanvas.width
  const h = overlayCanvas.height
  if (!w || !h) return
  const ctx = overlayCanvas.getContext('2d')
  if (!ctx) return
  const strokes = ctx.getImageData(0, 0, w, h)
  const mask = strokesToBlackWhiteMask(strokes.data, w, h)
  const inverted = invertBlackWhiteMask(mask, w, h)
  applyMaskToOverlay(ctx, inverted, w, h)
}

/**
 * Convert an uploaded mask image RGBA buffer into an opaque black/white mask.
 * Pixels with luminance (or R channel) > 127 become white (edit).
 */
export function uploadedRgbaToWhiteMask (srcData, width, height, out) {
  const w = Number(width) || 0
  const h = Number(height) || 0
  const src = srcData instanceof Uint8ClampedArray ? srcData : new Uint8ClampedArray(srcData || [])
  const dest = out instanceof Uint8ClampedArray && out.length >= w * h * 4
    ? out
    : new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    const lum = (src[o] + src[o + 1] + src[o + 2]) / 3
    const v = lum > 127 ? 255 : 0
    dest[o] = v
    dest[o + 1] = v
    dest[o + 2] = v
    dest[o + 3] = 255
  }
  return dest
}

/** Load a mask image file onto the overlay canvas (scaled to canvas size). */
export function loadMaskFileOntoOverlay (file, overlayCanvas) {
  if (!file || !overlayCanvas) return Promise.resolve(false)
  const w = overlayCanvas.width
  const h = overlayCanvas.height
  if (!w || !h) return Promise.resolve(false)
  const ctx = overlayCanvas.getContext('2d')
  if (!ctx) return Promise.resolve(false)

  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const tmp = document.createElement('canvas')
        tmp.width = w
        tmp.height = h
        const tctx = tmp.getContext('2d')
        tctx.drawImage(img, 0, 0, w, h)
        const raw = tctx.getImageData(0, 0, w, h)
        const mask = uploadedRgbaToWhiteMask(raw.data, w, h)
        applyMaskToOverlay(ctx, mask, w, h)
        resolve(true)
      } catch (e) {
        resolve(false)
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(false)
    }
    img.src = url
  })
}

/** Convert a data URL or http(s) image URL into a File for edit source. */
export async function srcToImageFile (src, filename = 'image.png') {
  const raw = String(src || '').trim()
  if (!raw) return null
  let blob
  if (raw.startsWith('data:')) {
    const res = await fetch(raw)
    blob = await res.blob()
  } else {
    const res = await fetch(raw)
    if (!res.ok) return null
    blob = await res.blob()
  }
  const type = blob.type || 'image/png'
  const name = filename || 'image.png'
  return new File([blob], name, { type })
}
