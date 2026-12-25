import { shallowMount } from '@vue/test-utils'
import FormDialog from '../FormDialog.vue'

jest.mock('@/mixins/dialog', () => ({
  props: ['params'],
  methods: { cancelDialog: jest.fn() },
}), { virtual: true })
jest.mock('@/mixins/windows', () => ({
  data: () => ({}),
  methods: {},
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyRoutingStrategy', () => ({
  ROUTE_STRATEGY_MAX_TARGETS: 32,
}), { virtual: true })
const mockValidate = jest.fn(() => '')
jest.mock('@Ai/utils/aiproxyRouteCreate', () => ({
  fetchRouteModels: jest.fn().mockResolvedValue([
    { id: 'm1', model_key: 'gpt-4o', providerId: 'p1', providerName: 'OpenAI', available: true },
    { id: 'm2', model_key: 'qwen3-8b', providerId: 'p2', providerName: 'Qwen3', available: true },
  ]),
  buildRouteTargetsPayload: targets => (targets || [])
    .filter(item => item && String(item.ai_model_id || '').trim())
    .map(item => ({
      ai_model_id: String(item.ai_model_id).trim(),
      priority: Number.isInteger(Number(item.priority)) ? Number(item.priority) : 0,
      weight: Number.isFinite(Number(item.weight)) ? Number(item.weight) : 1,
    })),
  validateRouteTargetsForm: (...args) => mockValidate(...args),
}), { virtual: true })
jest.mock('@Ai/utils/aiProviderKind', () => ({
  fetchRoutingModelsForRouting: jest.fn().mockResolvedValue([]),
}), { virtual: true })
jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxyResourceProjectId: () => 'proj-1',
}), { virtual: true })
jest.mock('../../components/RouteTargetsPanel.vue', () => ({
  name: 'RouteTargetsPanel',
  props: ['value', 'models', 'maxTargets'],
  template: '<div class="route-targets-panel-stub" />',
}))

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0))

function mountDialog () {
  const warning = jest.fn()
  const onManager = jest.fn().mockResolvedValue({})
  const refresh = jest.fn()
  const wrapper = shallowMount(FormDialog, {
    propsData: {
      params: {
        data: [{
          id: 'route-1',
          name: 'route-a',
          model_key: 'route-a',
          strategy: { type: 'priority', max_attempts: 3 },
          routing_models: [{ id: 't1', ai_model_id: 'm1', priority: 1, weight: 10 }],
        }],
        onManager,
        refresh,
      },
    },
    mocks: {
      $t: key => key,
      $message: { warning },
      $router: { push: jest.fn() },
    },
    stubs: {
      'base-dialog': true,
      'a-spin': { template: '<div><slot /></div>' },
      'form-actions': true,
      'route-targets-panel-stub': { template: '<div><slot /></div>' },
    },
  })
  return { wrapper, warning, onManager, refresh }
}

describe('AiRoutingFormDialog set targets', () => {
  beforeEach(() => {
    mockValidate.mockReset().mockReturnValue('')
  })

  it('loads existing targets and appends one blank target row', async () => {
    const { wrapper } = mountDialog()
    await flushPromises()
    expect(wrapper.vm.routeModels).toHaveLength(2)
    expect(wrapper.vm.targets).toHaveLength(2)
    expect(wrapper.vm.targets[0]).toMatchObject({ _key: 't1', ai_model_id: 'm1', priority: 1, weight: 10 })
    expect(wrapper.vm.targets[1]).toMatchObject({
      _key: 'local-target-blank',
      _provider_kind: '',
      _provider_id: '',
      ai_model_id: '',
      priority: 100,
      weight: 1,
    })
    expect(wrapper.findComponent({ name: 'RouteTargetsPanel' }).exists()).toBe(true)
    wrapper.destroy()
  })

  it('ignores an empty appended row when modifying existing targets', async () => {
    const { wrapper, onManager, refresh } = mountDialog()
    await flushPromises()
    wrapper.vm.targets = [
      { _key: 't1', ai_model_id: 'm1', priority: 5, weight: 20 },
      { _key: 'local-target-blank', _provider_kind: '', _provider_id: '', ai_model_id: '', priority: 100, weight: 1 },
    ]
    await wrapper.vm.handleConfirm()
    expect(onManager).toHaveBeenCalledWith('performAction', {
      id: 'route-1',
      steadyStatus: [''],
      managerArgs: {
        action: 'set-models',
        data: {
          models: [{ ai_model_id: 'm1', priority: 5, weight: 20 }],
        },
      },
    })
    expect(refresh).toHaveBeenCalled()
    wrapper.destroy()
  })

  it('rejects submission when no target model is selected', async () => {
    const { wrapper, warning, onManager } = mountDialog()
    await flushPromises()
    wrapper.vm.targets = [wrapper.vm.blankTarget()]
    await wrapper.vm.handleConfirm()
    expect(warning).toHaveBeenCalledWith('aice.aiproxy.route_target_model_required')
    expect(onManager).not.toHaveBeenCalled()
    wrapper.destroy()
  })

  it('submits complete target rows through set-models without updating route strategy', async () => {
    const { wrapper, onManager, refresh } = mountDialog()
    await flushPromises()
    wrapper.vm.targets = [
      { _key: 't1', ai_model_id: 'm1', priority: 1, weight: 10 },
      { _key: 'local-target-blank', _provider_kind: 'public', _provider_id: 'p2', ai_model_id: 'm2', priority: 2, weight: 5 },
    ]
    await wrapper.vm.handleConfirm()
    expect(onManager).toHaveBeenCalledTimes(1)
    expect(onManager).toHaveBeenCalledWith('performAction', {
      id: 'route-1',
      steadyStatus: [''],
      managerArgs: {
        action: 'set-models',
        data: {
          models: [
            { ai_model_id: 'm1', priority: 1, weight: 10 },
            { ai_model_id: 'm2', priority: 2, weight: 5 },
          ],
        },
      },
    })
    expect(refresh).toHaveBeenCalled()
    wrapper.destroy()
  })
})
