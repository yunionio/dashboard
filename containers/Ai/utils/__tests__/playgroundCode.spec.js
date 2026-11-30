import { buildCodeSnippets, buildSpeechPayload, inferTtsTaskType } from '../playgroundCode'

describe('inferTtsTaskType', () => {
  it('detects Qwen3-TTS checkpoint kinds from model names', () => {
    expect(inferTtsTaskType('test-tts-Qwen3-TTS-12Hz-1.7B-Base')).toBe('Base')
    expect(inferTtsTaskType('Qwen3-TTS-12Hz-1.7B-CustomVoice')).toBe('CustomVoice')
    expect(inferTtsTaskType('qwen3_tts_voice_design')).toBe('VoiceDesign')
    expect(inferTtsTaskType('tts-1')).toBe('')
    expect(inferTtsTaskType('')).toBe('')
  })
})

describe('buildSpeechPayload', () => {
  it('omits empty optional fields', () => {
    expect(buildSpeechPayload({
      model: 'tts-1',
      input: 'hello',
      voice: '',
      responseFormat: 'mp3',
      taskType: '  ',
    })).toEqual({
      model: 'tts-1',
      input: 'hello',
      response_format: 'mp3',
    })
  })

  it('keeps advanced passthrough fields when set', () => {
    expect(buildSpeechPayload({
      model: 'qwen3-tts',
      input: '你好',
      voice: 'Vivian',
      responseFormat: 'wav',
      taskType: 'CustomVoice',
      language: 'Auto',
      instructions: 'speak gently',
      refAudio: 'https://example.com/ref.wav',
    })).toEqual({
      model: 'qwen3-tts',
      input: '你好',
      voice: 'Vivian',
      response_format: 'wav',
      task_type: 'CustomVoice',
      language: 'Auto',
      instructions: 'speak gently',
      ref_audio: 'https://example.com/ref.wav',
    })
  })

  it('includes Base cloning fields', () => {
    expect(buildSpeechPayload({
      model: 'qwen3-base',
      input: 'hello',
      responseFormat: 'mp3',
      taskType: 'Base',
      refAudio: 'https://example.com/ref.wav',
      xVectorOnlyMode: true,
    })).toEqual({
      model: 'qwen3-base',
      input: 'hello',
      response_format: 'mp3',
      task_type: 'Base',
      ref_audio: 'https://example.com/ref.wav',
      x_vector_only_mode: true,
    })

    expect(buildSpeechPayload({
      model: 'qwen3-base',
      input: 'hello',
      taskType: 'Base',
      refAudio: 'https://example.com/ref.wav',
      refText: 'this is the reference transcript',
      xVectorOnlyMode: false,
    })).toEqual({
      model: 'qwen3-base',
      input: 'hello',
      task_type: 'Base',
      ref_audio: 'https://example.com/ref.wav',
      ref_text: 'this is the reference transcript',
      x_vector_only_mode: false,
    })
  })
})

describe('buildCodeSnippets speech', () => {
  it('writes curl --output and python extra_body', () => {
    const snippets = buildCodeSnippets({
      endpoint: 'https://example.com/ai/openai/v1/audio/speech',
      virtualKey: 'sk-test',
      kind: 'speech',
      payload: {
        model: 'qwen3-tts',
        input: 'hi',
        voice: 'Vivian',
        response_format: 'mp3',
        task_type: 'CustomVoice',
        language: 'Auto',
      },
    })
    expect(snippets.curl).toContain('--output speech.mp3')
    expect(snippets.curl).toContain('Content-Type: application/json')
    expect(snippets.python).toContain('client.audio.speech.create')
    expect(snippets.python).toContain('extra_body=')
    expect(snippets.python).toContain('CustomVoice')
    expect(snippets.python).toContain('base_url="https://example.com/ai/openai/v1"')
    expect(snippets.node).toContain('writeFileSync')
  })
})
