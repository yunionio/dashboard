import { shallowMount } from '@vue/test-utils'
import RoutingModelPriorityDialog from '../RoutingModelPriorityDialog.vue'

jest.mock('@/mixins/dialog', () => ({
  props: ['params'],
  methods: { cancelDialog: jest.fn() },
}), { virtual: true })
jest.mock('@/mixins/windows', () => ({
  data: () => ({}),
  methods: {},
}), { virtual: true })

function mountDialog (row = {}) {
  const warning = jest.fn()
  const success = jest.fn()
  const error = jest.fn()
  const onManager = jest.fn().mockResolvedValue({})
  const refresh = jest.fn()
  const wrapper = shallowMount(RoutingModelPriorityDialog, {
    propsData: {
      params: {
        data: [{
          id: 'target-1',
          ai_model_id: 'm1',
          ai_model_name: 'gpt-4o',
          ai_provider_name: 'OpenAI',
          priority: 2,
          weight: 10,
          ...row,
        }],
        onManager,
        refresh,
      },
    },
    mocks: {
      $t: key => key,
      $message: { warning, success, error },
    },
    stubs: {
      'base-dialog': true,
      'a-form-model': { template: '<form><slot /></form>' },
      'a-form-model-item': { props: ['label'], template: '<div>{{ label }}<slot /></div>' },
      'a-input-number': true,
      'form-actions': true,
    },
  })
  return { wrapper, warning, success, error, onManager, refresh }
}

describe('AiRoutingModelPriorityDialog', () => {
  it('prefills current priority, weight and target label', () => {
    const { wrapper } = mountDialog()
    expect(wrapper.vm.priority).toBe(2)
    expect(wrapper.vm.weight).toBe(10)
    expect(wrapper.vm.targetLabel).toBe('gpt-4o · OpenAI')
    wrapper.destroy()
  })

  it('validates priority and weight before saving', async () => {
    const { wrapper, warning, onManager } = mountDialog()
    wrapper.vm.priority = 0
    await wrapper.vm.handleConfirm()
    expect(warning).toHaveBeenCalledWith('aice.aiproxy.routing_model_priority.priority_invalid')
    expect(onManager).not.toHaveBeenCalled()

    warning.mockClear()
    wrapper.vm.priority = 5
    wrapper.vm.weight = 101
    await wrapper.vm.handleConfirm()
    expect(warning).toHaveBeenCalledWith('aice.aiproxy.routing_binding_weight_invalid')
    expect(onManager).not.toHaveBeenCalled()
    wrapper.destroy()
  })

  it('updates priority and weight and refreshes the list', async () => {
    const { wrapper, onManager, refresh, success } = mountDialog()
    wrapper.vm.priority = 1
    wrapper.vm.weight = 30
    await wrapper.vm.handleConfirm()
    expect(onManager).toHaveBeenCalledWith('update', {
      id: 'target-1',
      managerArgs: { data: { priority: 1, weight: 30 } },
    })
    expect(refresh).toHaveBeenCalled()
    expect(success).toHaveBeenCalledWith('common.success')
    wrapper.destroy()
  })
})
