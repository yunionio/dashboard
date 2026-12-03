/**
 * Streaming PCM player (24kHz / 16-bit LE / mono by default).
 * Ported from gpustack-ui usePCMStreamPlayer for the Vue TTS playground.
 */

const JITTER_DELAY = 0.1

function toFloat32 (pcm) {
  const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength)
  const numSamples = Math.floor(pcm.length / 2)
  const float32 = new Float32Array(numSamples)
  for (let i = 0; i < numSamples; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768
  }
  return float32
}

export function createPcmStreamPlayer ({
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16,
} = {}) {
  let audioContext = null
  let leftover = null
  let nextStartTime = 0
  const sources = new Set()
  const frameSize = (bitsPerSample / 8) * numChannels

  async function initialize () {
    if (audioContext) return
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) {
      throw new Error('Web Audio API is not available')
    }
    audioContext = new Ctx({ sampleRate })
    if (audioContext.state === 'suspended') {
      await audioContext.resume()
    }
    leftover = null
    nextStartTime = 0
    sources.clear()
  }

  function convertPcm (pcmData) {
    let pcm = pcmData
    if (leftover && leftover.length) {
      const merged = new Uint8Array(leftover.length + pcm.length)
      merged.set(leftover)
      merged.set(pcm, leftover.length)
      pcm = merged
    }
    const usableLength = Math.floor(pcm.length / frameSize) * frameSize
    leftover = pcm.slice(usableLength)
    if (!usableLength) return new Float32Array(0)
    return toFloat32(pcm.slice(0, usableLength))
  }

  function scheduleBuffer (floatData) {
    if (!audioContext || !floatData.length) return
    const frames = floatData.length / numChannels
    const buffer = audioContext.createBuffer(numChannels, frames, sampleRate)
    if (numChannels === 1) {
      buffer.copyToChannel(floatData, 0)
    } else {
      for (let ch = 0; ch < numChannels; ch++) {
        const channelData = new Float32Array(frames)
        for (let i = 0; i < frames; i++) {
          channelData[i] = floatData[i * numChannels + ch]
        }
        buffer.copyToChannel(channelData, ch)
      }
    }
    const source = audioContext.createBufferSource()
    source.buffer = buffer
    source.connect(audioContext.destination)
    const now = audioContext.currentTime
    if (nextStartTime < now) {
      nextStartTime = now + JITTER_DELAY
    }
    const begin = nextStartTime
    source.start(begin)
    nextStartTime = begin + buffer.duration
    sources.add(source)
    source.onended = () => {
      sources.delete(source)
      try {
        source.disconnect()
      } catch (e) {
        // ignore
      }
    }
  }

  function addChunk (pcmChunk) {
    if (!audioContext) return
    const bytes = pcmChunk instanceof Uint8Array
      ? pcmChunk
      : new Uint8Array(pcmChunk)
    const floatData = convertPcm(bytes)
    if (!floatData.length) return
    scheduleBuffer(floatData)
  }

  function stop () {
    sources.forEach((source) => {
      try {
        source.onended = null
        source.stop()
        source.disconnect()
      } catch (e) {
        // ignore
      }
    })
    sources.clear()
    if (audioContext) {
      try {
        audioContext.close()
      } catch (e) {
        // ignore
      }
      audioContext = null
    }
    leftover = null
    nextStartTime = 0
  }

  return {
    initialize,
    addChunk,
    stop,
  }
}
