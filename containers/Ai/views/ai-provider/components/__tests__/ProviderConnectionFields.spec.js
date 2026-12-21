import { shallowMount } from '@vue/test-utils'
import ProviderConnectionFields from '../ProviderConnectionFields.vue'

jest.mock('@Ai/components/AiproxyProviderKeyAutoComplete', () => ({ name: 'AiproxyProviderKeyAutoComplete', template: '<div />' }), { virtual: true })
jest.mock('@Ai/components/AiproxyProviderLabel', () => ({ name: 'AiproxyProviderLabel', template: '<div />' }), { virtual: true })
jest.mock('@Ai/utils/aiproxyProviderApiMode', () => ({
  getApiModeOptions: () => [],
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyProviderTypes', () => ({
  CUSTOM_PROVIDER_KEY: 'custom',
  PROVIDER_TYPE_CUSTOM: 'custom',
  getProviderTypeOptions: () => [],
  isCustomProviderKey: key => String(key || '').toLowerCase() === 'custom',
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyMoonshotRegion', () => ({
  MOONSHOT_REGION_CN: 'cn',
  getMoonshotBaseURL: () => 'https://api.moonshot.cn',
  getMoonshotRegionOptions: () => [],
  isMoonshotProviderKey: () => false,
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyProviderDefaults', () => ({
  getDefaultPublicBaseURL: () => '',
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyProviderCreate', () => ({
  showApiModeForForm: () => false,
  showBaseUrlForForm: () => false,
  showBuiltinProviderConfig: () => false,
  showMoonshotRegionForForm: () => false,
}), { virtual: true })

const STUBS = {
  'a-form-model-item': { props: ['label'], template: '<div class="form-item">{{ label }}<slot /></div>' },
  'a-input': { props: ['value'], template: '<input :value="value" />' },
  'a-select': true,
  'a-radio-group': true,
  'aiproxy-provider-key-auto-complete': true,
  'aiproxy-provider-label': true,
}

describe('ProviderConnectionFields custom provider', () => {
  it('renders protocol base URL inputs without a single api_mode selector', () => {
    const wrapper = shallowMount(ProviderConnectionFields, {
      propsData: {
        form: {
          provider_type: 'custom',
          provider_key: 'custom',
          openai_base_url: 'https://llm.example.com/v1',
          anthropic_base_url: 'https://llm.example.com/anthropic',
          gemini_base_url: 'https://llm.example.com/v1beta',
        },
      },
      mocks: { $t: key => key },
      stubs: STUBS,
    })
    expect(wrapper.findAll('.form-item')).toHaveLength(5)
    expect(wrapper.text()).toContain('aice.aiproxy.openai_base_url')
    expect(wrapper.text()).toContain('aice.aiproxy.anthropic_base_url')
    expect(wrapper.text()).toContain('aice.aiproxy.gemini_base_url')
    expect(wrapper.text()).toContain('aice.aiproxy.custom_protocol_url_hint')
    expect(wrapper.text()).not.toContain('aice.aiproxy.api_mode')
    wrapper.destroy()
  })
})
