import {
  DEFAULT_ANTHROPIC_MAX_TOKENS,
  buildAnthropicChatTestRequestConfig,
  buildChatTestRequestConfig,
  isPlaceholderApiKey,
  resolveAnthropicMaxTokens,
} from '../aiproxyEndpoint'

jest.mock('@/utils/manager', () => ({ Manager: class {} }), { virtual: true })
jest.mock('@Ai/constants/aiproxyResources', () => ({ getAiproxyResourceScope: () => '' }), { virtual: true })

describe('resolveAnthropicMaxTokens', () => {
  it('defaults to 1024 when context is unknown', () => {
    expect(resolveAnthropicMaxTokens()).toBe(DEFAULT_ANTHROPIC_MAX_TOKENS)
    expect(DEFAULT_ANTHROPIC_MAX_TOKENS).toBe(1024)
  })

  it('does not consume a 4096-token vLLM context window', () => {
    expect(resolveAnthropicMaxTokens({
      contextWindow: 4096,
      requested: 4096,
    })).toBeLessThan(4096)
    expect(resolveAnthropicMaxTokens({
      contextWindow: 4096,
    })).toBe(1024)
  })

  it('clamps requested tokens when context is small', () => {
    expect(resolveAnthropicMaxTokens({
      contextWindow: 1024,
      requested: 1024,
    })).toBe(768)
  })
})

describe('buildAnthropicChatTestRequestConfig', () => {
  it('sets a prompt-safe max_tokens', () => {
    const cfg = buildAnthropicChatTestRequestConfig({
      endpoint: 'https://example/ai/anthropic/v1/messages',
      model: 'qwen38-Qwen3.8-27B-NVFP4',
      virtualKey: 'sk-test',
      contextWindow: 4096,
    })
    expect(cfg.body.max_tokens).toBe(1024)
    expect(cfg.protocol).toBe('anthropic')
  })

  it('attaches system and sampling params', () => {
    const cfg = buildAnthropicChatTestRequestConfig({
      endpoint: 'https://example/ai/anthropic/v1/messages',
      model: 'claude',
      virtualKey: 'sk-test',
      system: 'be brief',
      temperature: 0.2,
      topP: 0.9,
      maxTokens: 256,
      contextWindow: 8192,
    })
    expect(cfg.body.system).toBe('be brief')
    expect(cfg.body.temperature).toBe(0.2)
    expect(cfg.body.top_p).toBe(0.9)
    expect(cfg.body.max_tokens).toBe(256)
  })
})

describe('buildChatTestRequestConfig', () => {
  it('prepends system and optional sampling fields', () => {
    const cfg = buildChatTestRequestConfig({
      endpoint: 'https://example/ai/openai/v1/chat/completions',
      model: 'gpt-test',
      virtualKey: 'sk-test',
      system: 'you are helpful',
      temperature: 0.5,
      topP: 0.8,
      maxTokens: 128,
    })
    expect(cfg.body.messages[0]).toEqual({ role: 'system', content: 'you are helpful' })
    expect(cfg.body.temperature).toBe(0.5)
    expect(cfg.body.top_p).toBe(0.8)
    expect(cfg.body.max_tokens).toBe(128)
  })

  it('omits empty max_tokens for openai', () => {
    const cfg = buildChatTestRequestConfig({
      endpoint: 'https://example/ai/openai/v1/chat/completions',
      model: 'gpt-test',
      virtualKey: 'sk-test',
    })
    expect(cfg.body.max_tokens).toBeUndefined()
  })
})

describe('isPlaceholderApiKey', () => {
  it('recognizes UI placeholder variants', () => {
    expect(isPlaceholderApiKey('Bearer <YOUR_API_KEY>')).toBe(true)
    expect(isPlaceholderApiKey('<API Key>')).toBe(true)
    expect(isPlaceholderApiKey('Bearer sk-1234567890')).toBe(false)
  })
})
