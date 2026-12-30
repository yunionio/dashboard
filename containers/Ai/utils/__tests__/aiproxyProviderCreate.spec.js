import {
  buildProviderConfigFromForm,
  buildProviderCreatePayload,
  defaultProviderCreateForm,
  defaultProviderConnectionForm,
  defaultProviderCredentialName,
  providerConnectionFormFromData,
  showApiModeForForm,
  syncProviderModelSelection,
} from '../aiproxyProviderCreate'
import { effectiveProviderBaseURL, formatProviderBaseURLs } from '../aiproxyProviderDefaults'

describe('aiproxyProviderCreate', () => {
  it('builds one-shot provider payload with initial credential and selected models only', () => {
    const form = {
      ...defaultProviderCreateForm(),
      generate_name: 'deepseek-prod',
      provider_key: 'deepseek',
      key_name: 'primary',
      secret: 'sk-secret',
    }
    const { payload } = buildProviderCreatePayload(form, {
      models: [
        { model_key: 'deepseek-chat', category: 'llm', context_window: 1000000, source: 'upstream', input_modalities: ['text', 'image'] },
        { model_key: 'deepseek-chat', source: 'catalog' },
      ],
    })
    expect(payload.generate_name).toBe('deepseek-prod')
    expect(payload.provider_key).toBe('deepseek')
    expect(payload.key).toEqual({
      name: 'primary',
      secret: 'sk-secret',
    })
    expect(payload.models).toEqual([{
      model_key: 'deepseek-chat',
      source: 'upstream',
      category: 'llm',
      context_window: 1000000,
      input_modalities: ['text', 'image'],
    }])
  })

  it('derives the credential name from the provider name when blank', () => {
    const form = {
      ...defaultProviderCreateForm(),
      generate_name: 'openai-prod',
      provider_key: 'openai',
      key_name: '   ',
      secret: 'sk-secret',
    }
    const { payload } = buildProviderCreatePayload(form, {
      models: [{ model_key: 'gpt-4o', source: 'upstream' }],
    })
    expect(payload.key).toEqual({
      name: 'openai-prod-key',
      secret: 'sk-secret',
    })
  })

  it('builds default credential names from provider names', () => {
    expect(defaultProviderCredentialName('')).toBe('')
    expect(defaultProviderCredentialName('   ')).toBe('')
    expect(defaultProviderCredentialName(' deepseek-prod ')).toBe('deepseek-prod-key')
    const longName = 'a'.repeat(130)
    expect(defaultProviderCredentialName(longName)).toHaveLength(120)
    expect(defaultProviderCredentialName(longName).endsWith('-key')).toBe(true)
  })

  it('requires the initial credential secret', () => {
    const base = {
      ...defaultProviderCreateForm(),
      generate_name: 'provider',
      provider_key: 'openai',
    }
    expect(buildProviderCreatePayload(base).error).toBe('aice.aiproxy.credential_secret_required')
    expect(buildProviderCreatePayload({ ...base, secret: '   ' }).error).toBe('aice.aiproxy.credential_secret_required')
  })

  it('requires at least one selected model', () => {
    const form = {
      ...defaultProviderCreateForm(),
      generate_name: 'provider',
      provider_key: 'openai',
      secret: 'sk-secret',
    }
    expect(buildProviderCreatePayload(form).error).toBe('aice.aiproxy.provider_create_models_required')
    expect(buildProviderCreatePayload(form, { models: [] }).error).toBe('aice.aiproxy.provider_create_models_required')
    const { payload } = buildProviderCreatePayload(form, {
      models: [{ model_key: 'gpt-4o', source: 'upstream' }],
    })
    expect(payload.key).toEqual({
      name: 'provider-key',
      secret: 'sk-secret',
    })
    expect(payload.models).toEqual([{ model_key: 'gpt-4o', source: 'upstream' }])
    expect(payload.config).toBeUndefined()
  })

  it('validates connection and proxy URL', () => {
    expect(buildProviderCreatePayload({ ...defaultProviderCreateForm(), provider_key: 'openai' }).error).toBe('aice.aiproxy.provider_name_required')
    expect(buildProviderCreatePayload({ ...defaultProviderCreateForm(), generate_name: 'x' }).error).toBe('aice.aiproxy.provider_key_required')
    expect(buildProviderCreatePayload({ ...defaultProviderCreateForm(), generate_name: 'x', provider_type: 'custom' }).error).toBe('aice.aiproxy.custom_api_url_required')
    expect(buildProviderCreatePayload({ ...defaultProviderCreateForm(), generate_name: 'x', provider_key: 'openai', proxy_url: 'ftp://proxy' }).error).toBe('aice.aiproxy.proxy_url_invalid')
  })

  it('builds custom and moonshot connection configs', () => {
    expect(buildProviderConfigFromForm({
      ...defaultProviderConnectionForm(),
      provider_type: 'custom',
      openai_base_url: 'https://llm.example.com/v1',
      anthropic_base_url: 'https://llm.example.com/anthropic',
      gemini_base_url: 'https://llm.example.com/v1beta',
      proxy_url: ' http://proxy:8080 ',
    })).toEqual({
      openai_base_url: 'https://llm.example.com/v1',
      anthropic_base_url: 'https://llm.example.com/anthropic',
      gemini_base_url: 'https://llm.example.com/v1beta',
      proxy_url: 'http://proxy:8080',
    })
    expect(buildProviderConfigFromForm({
      ...defaultProviderConnectionForm(),
      provider_key: 'moonshot',
      moonshot_region: 'global',
      proxy_url: '',
    })).toEqual({ base_url: 'https://api.moonshot.ai' })
  })

  it('maps legacy custom provider config into protocol fields', () => {
    const openaiForm = providerConnectionFormFromData({
      name: 'custom-openai',
      provider_key: 'custom',
      config: { base_url: 'https://llm.example.com/v1', api_mode: 'openai' },
    })
    expect(openaiForm.openai_base_url).toBe('https://llm.example.com/v1')
    expect(openaiForm.anthropic_base_url).toBe('')
    expect(openaiForm.gemini_base_url).toBe('')
    const anthropicForm = providerConnectionFormFromData({
      name: 'custom-anthropic',
      provider_key: 'custom',
      config: { base_url: 'https://llm.example.com/anthropic', api_mode: 'anthropic' },
    })
    expect(anthropicForm.anthropic_base_url).toBe('https://llm.example.com/anthropic')
    const multiForm = providerConnectionFormFromData({
      name: 'custom-multi',
      provider_key: 'custom',
      config: {
        openai_base_url: 'https://llm.example.com/v1',
        anthropic_base_url: 'https://llm.example.com/anthropic',
        gemini_base_url: 'https://llm.example.com/v1beta',
      },
    })
    expect(multiForm.openai_base_url).toBe('https://llm.example.com/v1')
    expect(multiForm.anthropic_base_url).toBe('https://llm.example.com/anthropic')
    expect(multiForm.gemini_base_url).toBe('https://llm.example.com/v1beta')
  })

  it('maps existing provider data into the shared connection form', () => {
    const form = providerConnectionFormFromData({
      name: 'ds',
      provider_key: 'deepseek',
      config: { base_url: 'https://api.deepseek.com/anthropic', api_mode: 'anthropic', proxy_url: 'http://proxy:8080' },
    })
    expect(form.provider_type).toBe('builtin')
    expect(form.name).toBe('ds')
    expect(form.provider_key).toBe('deepseek')
    expect(form.api_mode).toBe('openai')
    expect(form.base_url).toBe('https://api.deepseek.com')
    expect(form.proxy_url).toBe('http://proxy:8080')
  })

  it('hides api_mode for built-in dual providers and keeps it for custom', () => {
    for (const key of ['deepseek', 'moonshot', 'zhipu', 'opencode-go']) {
      expect(showApiModeForForm({ ...defaultProviderConnectionForm(), provider_key: key })).toBe(false)
      const config = buildProviderConfigFromForm({
        ...defaultProviderConnectionForm(),
        provider_key: key,
        api_mode: 'anthropic',
      })
      expect(config.api_mode).toBeUndefined()
    }
    expect(showApiModeForForm({
      ...defaultProviderConnectionForm(),
      provider_type: 'custom',
      provider_key: 'custom',
    })).toBe(false)
    expect(showApiModeForForm({ ...defaultProviderConnectionForm(), provider_key: 'openai' })).toBe(false)
  })

  it('normalizes built-in dual provider base urls and ignores legacy api_mode', () => {
    expect(effectiveProviderBaseURL('deepseek', 'anthropic', 'https://api.deepseek.com/anthropic')).toBe('https://api.deepseek.com')
    expect(effectiveProviderBaseURL('deepseek', 'anthropic', 'https://api.deepseek.com')).toBe('https://api.deepseek.com')
    expect(effectiveProviderBaseURL('moonshot', 'anthropic', 'https://api.moonshot.ai/anthropic')).toBe('https://api.moonshot.ai')
    expect(effectiveProviderBaseURL('zhipu', 'anthropic', 'https://open.bigmodel.cn/api/anthropic')).toBe('https://open.bigmodel.cn/api/paas/v4')
    expect(effectiveProviderBaseURL('opencode-go', 'anthropic', 'https://opencode.ai/inference/go/anthropic')).toBe('https://opencode.ai/inference/go/openai')
    expect(effectiveProviderBaseURL('opencode-go', 'openai', '')).toBe('https://opencode.ai/inference/go/openai')
    const opencodeForm = providerConnectionFormFromData({
      provider_key: 'opencode-go',
      config: { base_url: 'https://opencode.ai/inference/go/anthropic', api_mode: 'anthropic' },
    })
    expect(opencodeForm.base_url).toBe('https://opencode.ai/inference/go/openai')
    expect(opencodeForm.api_mode).toBe('openai')
    expect(effectiveProviderBaseURL('custom', 'anthropic', 'https://llm.example.com/v1')).toBe('https://llm.example.com/v1')
    expect(effectiveProviderBaseURL('custom', 'openai', '', {
      openai_base_url: 'https://llm.example.com/v1',
      anthropic_base_url: 'https://llm.example.com/anthropic',
    })).toBe('https://llm.example.com/v1')
    expect(formatProviderBaseURLs('custom', {
      openai_base_url: 'https://llm.example.com/v1',
      anthropic_base_url: 'https://llm.example.com/anthropic',
      gemini_base_url: 'https://llm.example.com/v1beta',
    })).toBe('openai: https://llm.example.com/v1 · anthropic: https://llm.example.com/anthropic · gemini: https://llm.example.com/v1beta')
    const zhipuForm = providerConnectionFormFromData({
      name: 'zp',
      provider_key: 'zhipu',
      config: { base_url: 'https://open.bigmodel.cn/api/anthropic', api_mode: 'anthropic' },
    })
    expect(zhipuForm.api_mode).toBe('openai')
    expect(zhipuForm.base_url).toBe('https://open.bigmodel.cn/api/paas/v4')
  })
})

describe('aiproxyProviderCreate model linkage', () => {
  const models = [
    { model_key: 'gpt-4o' },
    { model_key: 'gpt-4o-mini' },
    { model_key: 'deepseek-chat' },
  ]

  it('preserves only still-available selected model keys after retesting', () => {
    expect(syncProviderModelSelection(['gpt-4o', 'stale', 'gpt-4o-mini'], models))
      .toEqual(['gpt-4o', 'gpt-4o-mini'])
    expect(syncProviderModelSelection(['stale'], models)).toEqual([])
    expect(syncProviderModelSelection(['gpt-4o'], [])).toEqual([])
  })
})
