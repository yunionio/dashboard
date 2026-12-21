import { shallowMount } from '@vue/test-utils'
import AiKeyFormFields from '../AiKeyFormFields.vue'
import { defaultAiKeyForm } from '../../../../utils/aiproxyKeyForm'

jest.mock('@Ai/utils/aiModelNames', () => ({
  fetchProviderModelKeyOptions: jest.fn().mockResolvedValue([]),
}), { virtual: true })
jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxySelectParams: () => ({}),
}), { virtual: true })

const InputNumberStub = {
  name: 'AInputNumber',
  props: ['value', 'min', 'max', 'precision', 'placeholder'],
  template: '<div class="input-number" :data-value="value" :data-min="min" :data-max="max" :data-precision="precision" />',
}

describe('AiKeyFormFields.vue', () => {
  it('shows credential scheduling fields with defaults 100 and 1', () => {
    const form = defaultAiKeyForm()
    const wrapper = shallowMount(AiKeyFormFields, {
      propsData: { form, isEdit: false },
      mocks: { $t: key => key },
      stubs: {
        'a-form-model-item': { props: ['label', 'extra'], template: '<div class="form-item"><slot /></div>' },
        'a-divider': { template: '<div class="divider"><slot /></div>' },
        'a-input': true,
        'a-input-password': true,
        'a-select': true,
        'base-select': true,
        'a-input-number': InputNumberStub,
      },
    })
    const inputs = wrapper.findAll('.input-number')
    expect(inputs.length).toBe(2)
    expect(inputs.at(0).attributes('data-value')).toBe('100')
    expect(inputs.at(0).attributes('data-min')).toBe('1')
    expect(inputs.at(0).attributes('data-max')).toBe('1000')
    expect(inputs.at(1).attributes('data-value')).toBe('1')
    expect(inputs.at(1).attributes('data-min')).toBe('1')
    expect(inputs.at(1).attributes('data-max')).toBe('100')
    expect(wrapper.text()).toContain('aice.aiproxy.key_scheduling.title')
    expect(wrapper.text()).toContain('aice.aiproxy.key_scheduling.hint')
    wrapper.destroy()
  })

  it('renders explicit priority and weight values', () => {
    const form = { ...defaultAiKeyForm(), priority: 10, weight: 80 }
    const wrapper = shallowMount(AiKeyFormFields, {
      propsData: { form, isEdit: true, fixedProviderId: 'provider-1' },
      mocks: { $t: key => key },
      stubs: {
        'a-form-model-item': { props: ['label', 'extra'], template: '<div class="form-item"><slot /></div>' },
        'a-divider': { template: '<div class="divider"><slot /></div>' },
        'a-input': true,
        'a-input-password': true,
        'a-select': true,
        'base-select': true,
        'a-input-number': InputNumberStub,
      },
    })
    const inputs = wrapper.findAll('.input-number')
    expect(inputs.at(0).attributes('data-value')).toBe('10')
    expect(inputs.at(1).attributes('data-value')).toBe('80')
    wrapper.destroy()
  })
})
