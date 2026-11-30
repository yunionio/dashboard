import { pcmToWavBlob } from '../pcmToWav'

describe('pcmToWavBlob', () => {
  it('prefixes a 44-byte WAV header', () => {
    const pcm = new Uint8Array([0, 0, 1, 0, 2, 0, 3, 0])
    const blob = pcmToWavBlob(pcm.buffer)
    expect(blob.type).toBe('audio/wav')
    expect(blob.size).toBe(44 + pcm.byteLength)
  })
})
