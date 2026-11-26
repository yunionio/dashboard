/**
 * Wrap raw PCM (s16le mono) bytes in a WAV container so <audio> can play it.
 * Default sample rate matches GPUStack/Qwen3-TTS PCM stream docs (24 kHz).
 */
export function pcmToWavBlob (pcmBuffer, { sampleRate = 24000, numChannels = 1, bitsPerSample = 16 } = {}) {
  const pcm = pcmBuffer instanceof ArrayBuffer
    ? new Uint8Array(pcmBuffer)
    : new Uint8Array(pcmBuffer.buffer, pcmBuffer.byteOffset, pcmBuffer.byteLength)
  const dataSize = pcm.byteLength
  const header = new ArrayBuffer(44)
  const view = new DataView(header)
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * numChannels * (bitsPerSample / 8), true)
  view.setUint16(32, numChannels * (bitsPerSample / 8), true)
  view.setUint16(34, bitsPerSample, true)
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)
  return new Blob([header, pcm], { type: 'audio/wav' })
}
