import { createSpeechSseParser, decodeSpeechSseBody, looksLikeSpeechSse } from '../speechStreamSse'

describe('speechStreamSse', () => {
  it('detects event-stream content type and SSE head bytes', () => {
    expect(looksLikeSpeechSse('text/event-stream', null)).toBe(true)
    const head = Uint8Array.from(Buffer.from('event: speech.audio.delta\n', 'utf8'))
    expect(looksLikeSpeechSse('application/octet-stream', head)).toBe(true)
    expect(looksLikeSpeechSse('audio/pcm', Uint8Array.from([0, 1]))).toBe(false)
  })

  it('decodes speech.audio.delta base64 into pcm bytes', () => {
    // "AQID" -> 0x01 0x02 0x03
    const body = [
      'event: speech.audio.delta',
      'data: {"type":"speech.audio.delta","audio":"AQID"}',
      '',
      'event: speech.audio.done',
      'data: {"type":"speech.audio.done"}',
      '',
    ].join('\n')
    const pcm = decodeSpeechSseBody(body)
    expect(Array.from(pcm)).toEqual([1, 2, 3])
  })

  it('parses incremental chunks across event boundaries', () => {
    const parts = []
    const parser = createSpeechSseParser({
      onAudio: (bytes) => parts.push(Array.from(bytes)),
    })
    parser.push('event: speech.audio.delta\ndata: {"type":"speech.audio.delta","audio":"AQ')
    parser.push('ID"}\n\n')
    parser.flush()
    expect(parts).toEqual([[1, 2, 3]])
  })
})
