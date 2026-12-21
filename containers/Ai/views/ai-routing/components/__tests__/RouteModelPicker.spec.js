import { shallowMount } from '@vue/test-utils'
import RouteModelPicker from '../RouteModelPicker.vue'

jest.mock('@Ai/constants/aiModelCategory', () => ({
  aiModelCategoryI18nKey: value => `category.${value}`,
  normalizeAiModelCategory: value => String(value || '').trim().toLowerCase(),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  formatContextWindow: value => (value ? String(value) : '-'),
  modelModalitiesLabel: () => 'Text',
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyRouteCreate', () => ({
  ROUTE_TARGET_SOURCE: {
    ALL: 'all',
    PUBLIC: 'public',
    DEPLOYMENT: 'deployment',
  },
  groupRouteModelsByProvider: models => {
    const groups = []
    const map = new Map()
    ;(models || []).forEach(model => {
      if (!map.has(model.providerId)) {
        const group = { providerId: model.providerId, providerName: model.providerName, models: [] }
        map.set(model.providerId, group)
        groups.push(group)
      }
      map.get(model.providerId).models.push(model)
    })
    return groups
  },
  routeModelReasonLabelKey: reason => `reason.${reason}`,
}), { virtual: true })

const STUBS = {
  'a-radio-group': { template: '<div><slot /></div>' },
  'a-radio-button': { props: ['value'], template: '<button><slot /></button>' },
  'a-input': true,
  'a-empty': true,
  'a-button': { template: '<button><slot /></button>' },
  'a-checkbox': true,
  'a-tag': { template: '<span><slot /></span>' },
  'a-icon': true,
}

function mountPicker (models, value = []) {
  return shallowMount(RouteModelPicker, {
    propsData: { models, value, maxTargets: 2 },
    mocks: { $t: key => key, $te: () => true, $message: { warning: jest.fn() } },
    stubs: STUBS,
  })
}

describe('RouteModelPicker.vue', () => {
  const models = [
    { id: 'm1', model_key: 'gpt-4o', providerId: 'p1', providerName: 'OpenAI', providerKind: 'public', available: true, unavailableReason: '', category: 'llm', context_window: 128000, input_modalities: ['text', 'image'] },
    { id: 'm2', model_key: 'deepseek-chat', providerId: 'p2', providerName: 'DeepSeek', providerKind: 'public', available: false, unavailableReason: 'no_usable_credential', category: 'llm', context_window: 1000000, input_modalities: ['text'] },
    { id: 'm3', model_key: 'qwen-vl', providerId: 'p3', providerName: 'Internal Deployment A', providerKind: 'deployment', available: true, unavailableReason: '', category: 'llm', context_window: 32000, input_modalities: ['text'] },
  ]

  it('lists providers first and drills down into provider models', async () => {
    const wrapper = mountPicker(models)
    expect(wrapper.find('.modal-stub').exists()).toBe(false)
    expect(wrapper.vm.sourceCounts).toEqual({ all: 3, public: 2, deployment: 1 })
    expect(wrapper.vm.providerGroups.map(group => group.providerId)).toEqual(['p1', 'p2', 'p3'])
    expect(wrapper.text()).toContain('OpenAI')
    expect(wrapper.text()).toContain('DeepSeek')
    expect(wrapper.text()).toContain('Internal Deployment A')
    expect(wrapper.text()).not.toContain('gpt-4o')
    expect(wrapper.text()).not.toContain('qwen-vl')

    await wrapper.find('.route-model-provider-row').trigger('click')
    expect(wrapper.vm.activeProviderGroup.providerId).toBe('p1')
    expect(wrapper.vm.activeProviderGroup.models.map(model => model.id)).toEqual(['m1'])
    expect(wrapper.text()).toContain('gpt-4o')
    expect(wrapper.text()).not.toContain('qwen-vl')

    wrapper.vm.backToProviders()
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.activeProviderGroup).toBeNull()
    expect(wrapper.text()).toContain('Internal Deployment A')
    wrapper.destroy()
  })

  it('filters providers and models by source and search', async () => {
    const wrapper = mountPicker(models)
    await wrapper.setData({ sourceKind: 'deployment' })
    expect(wrapper.vm.providerGroups.map(group => group.providerId)).toEqual(['p3'])

    await wrapper.setData({ sourceKind: 'all', search: 'Internal Deployment' })
    expect(wrapper.vm.providerGroups.map(group => group.providerId)).toEqual(['p3'])
    expect(wrapper.vm.matchingModels.map(model => model.id)).toEqual(['m3'])

    await wrapper.setData({ search: 'deepseek' })
    expect(wrapper.vm.providerGroups.map(group => group.providerId)).toEqual(['p2'])
    wrapper.vm.openProvider(wrapper.vm.providerGroups[0])
    expect(wrapper.vm.activeProviderGroup.models.map(model => model.id)).toEqual(['m2'])

    await wrapper.setData({ sourceKind: 'deployment' })
    expect(wrapper.vm.activeProviderId).toBe('')
    wrapper.destroy()
  })

  it('keeps selected count and selection when switching provider views', async () => {
    const wrapper = mountPicker(models, ['m1'])
    expect(wrapper.vm.allProviderGroups.find(group => group.providerId === 'p1').selectedCount).toBe(1)
    expect(wrapper.vm.allProviderGroups.find(group => group.providerId === 'p3').selectedCount).toBe(0)

    await wrapper.setData({ search: 'gpt-4o' })
    expect(wrapper.vm.providerGroups.map(group => group.providerId)).toEqual(['p1'])
    wrapper.vm.openProvider(wrapper.vm.providerGroups[0])
    expect(wrapper.vm.activeProviderGroup.models.map(model => model.id)).toEqual(['m1'])

    await wrapper.setData({ search: 'not-found' })
    expect(wrapper.vm.activeProviderGroup.providerId).toBe('p1')
    expect(wrapper.vm.activeProviderGroup.models).toEqual([])
    expect(wrapper.vm.selectedSet.has('m1')).toBe(true)
    wrapper.destroy()
  })

  it('hides models whose provider no longer exists', () => {
    const orphan = {
      id: 'm-orphan',
      model_key: 'orphan-model',
      providerId: '70ea855c-12bc-4b60-8a9c-7f09ebfe8a84',
      providerName: '',
      providerKind: 'public',
      providerMissing: true,
      available: false,
      unavailableReason: 'provider_missing',
      category: 'llm',
      context_window: 0,
      input_modalities: ['text'],
    }
    const wrapper = mountPicker([...models, orphan])
    expect(wrapper.vm.sourceCounts).toEqual({ all: 3, public: 2, deployment: 1 })
    expect(wrapper.vm.matchingModels.map(model => model.id)).not.toContain('m-orphan')
    expect(wrapper.text()).not.toContain('70ea855c-12bc-4b60-8a9c-7f09ebfe8a84')
    wrapper.destroy()
  })

  it('selects only available models and preserves selection while filtering', async () => {
    const wrapper = mountPicker(models, ['m1'])
    wrapper.vm.openProvider(wrapper.vm.providerGroups.find(group => group.providerId === 'p2'))
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('reason.no_usable_credential')
    expect(wrapper.vm.selectedSet.size).toBe(1)
    wrapper.vm.toggleModel(models[1])
    expect(wrapper.emitted().input).toBeUndefined()
    wrapper.vm.toggleModel(models[0])
    expect(wrapper.emitted().input[0]).toEqual([[]])
    wrapper.vm.toggleModel(models[2])
    expect(wrapper.emitted().input[1]).toEqual([['m1', 'm3']])
    await wrapper.setData({ search: 'not-found' })
    expect(wrapper.vm.selectedSet.has('m1')).toBe(true)
    wrapper.destroy()
  })
})
