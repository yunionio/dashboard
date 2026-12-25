import { formatProviderProtocolsLabel } from '../aiproxyProviderApiMode'

const vm = { $t: key => key }

describe('aiproxyProviderApiMode', () => {
  it('formats custom provider protocol list', () => {
    expect(formatProviderProtocolsLabel(vm, 'custom', {
      openai_base_url: 'https://llm.example.com/v1',
      anthropic_base_url: 'https://llm.example.com/anthropic',
      gemini_base_url: 'https://llm.example.com/v1beta',
    })).toBe([
      'aice.aiproxy.api_mode.openai',
      'aice.aiproxy.api_mode.anthropic',
      'aice.aiproxy.api_mode.gemini',
    ].join(' + '))
    expect(formatProviderProtocolsLabel(vm, 'custom', {
      base_url: 'https://llm.example.com/anthropic',
      api_mode: 'anthropic',
    })).toBe('aice.aiproxy.api_mode.anthropic')
    expect(formatProviderProtocolsLabel(vm, 'custom', {})).toBe('-')
  })

  it('formats built-in auto dual providers', () => {
    expect(formatProviderProtocolsLabel(vm, 'deepseek', {})).toBe('aice.aiproxy.api_mode.auto_dual')
    expect(formatProviderProtocolsLabel(vm, 'moonshot', {})).toBe('aice.aiproxy.api_mode.auto_dual')
    expect(formatProviderProtocolsLabel(vm, 'zhipu', {})).toBe('aice.aiproxy.api_mode.auto_dual')
    expect(formatProviderProtocolsLabel(vm, 'opencode-go', {})).toBe('aice.aiproxy.api_mode.auto_dual')
  })
})
