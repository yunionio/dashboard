/**
 * Parse OpenAI/vLLM-style speech streaming SSE.
 *
 * Example frame:
 *   event: speech.audio.delta
 *   data: {"type":"speech.audio.delta","audio":"<base64>"}
 */

function base64ToUint8Array (b64) {
  const raw = String(b64 || '').trim()
  if (!raw) return new Uint8Array(0)
  const bin = atob(raw)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i)
  }
  return out
}

function extractAudioBase64 (payload) {
  if (!payload || typeof payload !== 'object') return ''
  if (typeof payload.audio === 'string') return payload.audio
  if (typeof payload.delta === 'string') return payload.delta
  return ''
}

/**
 * Incremental SSE parser for speech streams.
 * Call push(textChunk) as bytes decode; call flush() at end.
 * onAudio(uint8) for each decoded audio delta; onEvent(obj) for every JSON data frame.
 */
export function createSpeechSseParser ({ onAudio, onEvent, onError } = {}) {
  let buffer = ''
  let currentEvent = ''
  let done = false

  function handleBlock (block) {
    const lines = String(block || '').split(/\r?\n/)
    let eventName = currentEvent
    const dataLines = []
    for (const line of lines) {
      if (!line || line.startsWith(':')) continue
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim()
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart())
      }
    }
    currentEvent = ''
    if (!dataLines.length) return
    const dataStr = dataLines.join('\n').trim()
    if (!dataStr || dataStr === '[DONE]') {
      done = true
      return
    }
    let payload
    try {
      payload = JSON.parse(dataStr)
    } catch (e) {
      if (onError) onError(e)
      return
    }
    const type = String(payload?.type || eventName || '').trim()
    if (onEvent) onEvent(payload, type)
    if (
      type === 'speech.audio.delta' ||
      type === 'response.audio.delta' ||
      type.endsWith('audio.delta')
    ) {
      const b64 = extractAudioBase64(payload)
      if (b64) {
        const bytes = base64ToUint8Array(b64)
        if (bytes.length && onAudio) onAudio(bytes)
      }
    }
    if (
      type === 'speech.audio.done' ||
      type === 'response.audio.done' ||
      type.endsWith('audio.done') ||
      type === 'error'
    ) {
      if (type === 'error') {
        const msg = payload?.error?.message || payload?.message || 'speech stream error'
        if (onError) onError(new Error(msg))
      }
      done = true
    }
  }

  function push (text) {
    if (!text) return
    buffer += text
    // SSE events are separated by a blank line.
    while (true) {
      const idx = buffer.search(/\r?\n\r?\n/)
      if (idx < 0) break
      const match = buffer.slice(idx).match(/^\r?\n\r?\n/)
      const sepLen = match ? match[0].length : 2
      const block = buffer.slice(0, idx)
      buffer = buffer.slice(idx + sepLen)
      if (block.trim()) handleBlock(block)
    }
  }

  function flush () {
    if (buffer.trim()) {
      handleBlock(buffer)
      buffer = ''
    }
  }

  return {
    push,
    flush,
    isDone: () => done,
  }
}

function bytesToAsciiPreview (bytes, max = 64) {
  const slice = bytes.slice(0, max)
  let out = ''
  for (let i = 0; i < slice.length; i++) {
    out += String.fromCharCode(slice[i])
  }
  return out
}

/** True if Content-Type or first bytes look like SSE speech stream. */
export function looksLikeSpeechSse (contentType, firstBytes) {
  const ct = String(contentType || '').toLowerCase()
  if (ct.includes('text/event-stream')) return true
  if (!firstBytes || !firstBytes.length) return false
  return /^\s*(event:|data:)/.test(bytesToAsciiPreview(firstBytes))
}

/** Decode a complete SSE body (e.g. when proxy buffered the whole stream). */
export function decodeSpeechSseBody (text) {
  const chunks = []
  let error = null
  const parser = createSpeechSseParser({
    onAudio: (bytes) => chunks.push(bytes),
    onError: (err) => { error = err },
  })
  parser.push(String(text || ''))
  parser.flush()
  if (error) throw error
  const total = chunks.reduce((n, c) => n + c.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of chunks) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}
