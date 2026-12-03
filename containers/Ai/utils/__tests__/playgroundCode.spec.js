import {
  buildChatCodeSnippets,
  buildChatPayload,
  buildCodeSnippets,
  buildImagesEditCodeSnippets,
  buildImagesPayload,
  buildSpeechPayload,
  buildTranscriptionCodeSnippets,
  inferTtsTaskType,
} from '../playgroundCode'

jest.mock('@/utils/manager', () => ({ Manager: class {} }), { virtual: true })
jest.mock('@Ai/constants/aiproxyResources', () => ({ getAiproxyResourceScope: () => '' }), { virtual: true })

describe('buildChatPayload', () => {
  it('builds openai body with system and optional sampling', () => {
    expect(buildChatPayload({
      model: 'm1',
      system: 'be nice',
      temperature: 0.7,
      topP: 0.95,
      maxTokens: 64,
      messages: [{ role: 'user', content: 'hi' }],
    })).toEqual({
      model: 'm1',
      messages: [
        { role: 'system', content: 'be nice' },
        { role: 'user', content: 'hi' },
      ],
      temperature: 0.7,
      top_p: 0.95,
      max_tokens: 64,
    })
  })

  it('puts anthropic system at top level and defaults max_tokens', () => {
    const body = buildChatPayload({
      model: 'claude',
      protocol: 'anthropic',
      system: 'sys',
      messages: [{ role: 'user', content: 'hello' }],
    })
    expect(body.system).toBe('sys')
    expect(body.max_tokens).toBe(1024)
    expect(body.messages).toEqual([{ role: 'user', content: 'hello' }])
  })
})

describe('buildChatCodeSnippets', () => {
  it('returns curl python and node for chat', () => {
    const snippets = buildChatCodeSnippets({
      endpoint: 'https://example.com/ai/openai/v1/chat/completions',
      virtualKey: 'sk-test',
      model: 'm1',
      system: 'be brief',
      temperature: 1,
    })
    expect(snippets.curl).toContain('/chat/completions')
    expect(snippets.curl).toContain('sk-test')
    expect(snippets.curl).toContain('"role":"system"')
    expect(snippets.python).toContain('chat.completions.create')
    expect(snippets.node).toContain('fetch(')
  })
})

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

  it('sets stream true when enabled', () => {
    expect(buildSpeechPayload({
      model: 'tts-1',
      input: 'hello',
      responseFormat: 'pcm',
      stream: true,
    })).toEqual({
      model: 'tts-1',
      input: 'hello',
      response_format: 'pcm',
      stream: true,
    })
    expect(buildSpeechPayload({
      model: 'tts-1',
      input: 'hello',
      stream: false,
    }).stream).toBeUndefined()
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

describe('buildTranscriptionCodeSnippets', () => {
  it('writes multipart curl and transcriptions.create', () => {
    const snippets = buildTranscriptionCodeSnippets({
      endpoint: 'https://example.com/ai/openai/v1/audio/transcriptions',
      virtualKey: 'sk-test',
      model: 'whisper-large',
      language: 'zh',
      fileName: 'sample.wav',
    })
    expect(snippets.curl).toContain('/audio/transcriptions')
    expect(snippets.curl).toContain("-F file='@sample.wav;type=audio/wav'")
    expect(snippets.curl).toContain("-F language='zh'")
    expect(snippets.python).toContain('client.audio.transcriptions.create')
    expect(snippets.python).toContain('base_url="https://example.com/ai/openai/v1"')
    expect(snippets.node).toContain("form.append('file'")
  })
})

describe('buildImagesPayload', () => {
  it('forces b64_json and keeps size/seed/n', () => {
    expect(buildImagesPayload({
      model: 'flux',
      prompt: 'a cat',
      n: 2,
      size: '1024x1024',
      seed: 42,
    })).toEqual({
      model: 'flux',
      prompt: 'a cat',
      n: 2,
      size: '1024x1024',
      response_format: 'b64_json',
      seed: 42,
    })
  })

  it('defaults n and prompt when empty', () => {
    expect(buildImagesPayload({ model: 'flux', prompt: '  ' })).toEqual({
      model: 'flux',
      prompt: 'a cat',
      n: 1,
      response_format: 'b64_json',
    })
  })
})

describe('buildCodeSnippets images', () => {
  it('writes images.generate snippets', () => {
    const snippets = buildCodeSnippets({
      endpoint: 'https://example.com/ai/openai/v1/images/generations',
      virtualKey: 'sk-test',
      kind: 'images',
      payload: {
        model: 'flux',
        prompt: 'a cat',
        n: 1,
        size: '1024x1024',
        response_format: 'b64_json',
        seed: 7,
      },
    })
    expect(snippets.curl).toContain('/images/generations')
    expect(snippets.curl).toContain('b64_json')
    expect(snippets.python).toContain('client.images.generate')
    expect(snippets.python).toContain('base_url="https://example.com/ai/openai/v1"')
    expect(snippets.python).toContain('extra_body={"seed": 7}')
    expect(snippets.node).toContain("writeFileSync('image.png'")
  })
})

describe('buildImagesEditCodeSnippets', () => {
  it('writes multipart curl with optional mask', () => {
    const withMask = buildImagesEditCodeSnippets({
      endpoint: 'https://example.com/ai/openai/v1/images/edits',
      virtualKey: 'sk-test',
      model: 'edit-model',
      prompt: 'make it sunny',
      size: '512x512',
      n: 1,
      seed: 9,
      hasMask: true,
    })
    expect(withMask.curl).toContain('/images/edits')
    expect(withMask.curl).toContain("-F image='@image.png'")
    expect(withMask.curl).toContain("-F mask='@mask.png'")
    expect(withMask.curl).toContain("-F seed='9'")
    expect(withMask.python).toContain('files = {')
    expect(withMask.python).toContain("'mask': open('mask.png', 'rb')")
    expect(withMask.node).toContain("form.append('mask'")

    const noMask = buildImagesEditCodeSnippets({
      endpoint: 'https://example.com/ai/openai/v1/images/edits',
      virtualKey: 'sk-test',
      model: 'edit-model',
      prompt: 'make it sunny',
      hasMask: false,
    })
    expect(noMask.curl).not.toContain('mask=')
    expect(noMask.python).not.toContain("'mask'")
  })
})
