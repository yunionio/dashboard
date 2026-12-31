import { shallowMount } from '@vue/test-utils'
import RouteTargetsEditor from '../RouteTargetsEditor.vue'

jest.mock('@Ai/constants/aiModelCategory', () => ({
  aiModelCategoryI18nKey: value => `category.${value}`,
  normalizeAiModelCategory: value => String(value || '').trim().toLowerCase(),
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => ({
  formatContextWindow: value => (value ? String(value) : '-'),
}), { virtual: true })
jest.mock('@Ai/utils/index', () => ({
  getModelIcon: name => (String(name || '').includes('gpt') ? 'gpt.svg' : ''),
  getModelIconLabel: name => String(name || '').slice(0, 2).toUpperCase(),
}), { virtual: true })
jest.mock('@Ai/components/AiproxyProviderIcon', () => ({
  name: 'AiproxyProviderIcon',
  props: ['providerKey', 'size'],
  template: '<span class="provider-icon-stub" :data-provider-key="providerKey" />',
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyRouteCreate', () => ({
  ROUTE_TARGET_SOURCE: {
    PUBLIC: 'public',
    DEPLOYMENT: 'deployment',
  },
  routeModelReasonLabelKey: reason => `aice.aiproxy.route_model_reason.${reason}`,
  formatRouteTargetsOrderSummary: (targets = [], resolveModelName = () => '-') => {
    const rows = (Array.isArray(targets) ? targets : [])
      .filter(item => item && String(item.ai_model_id || '').trim())
    if (!rows.length) return '-'
    const sorted = rows.slice().sort((a, b) => (Number(a.priority) || 0) - (Number(b.priority) || 0))
    return resolveModelName(sorted[0])
  },
}), { virtual: true })

const STUBS = {
  'a-select': {
    props: ['value', 'disabled', 'placeholder', 'optionLabelProp'],
    template: '<div class="select-stub" :data-value="value" :data-disabled="disabled" :data-placeholder="placeholder" :data-option-label-prop="optionLabelProp"><slot /></div>',
  },
  'a-select-opt-group': {
    props: ['label'],
    template: '<div class="opt-group-stub" :data-label="label"><slot /></div>',
  },
  'a-select-option': {
    props: ['value', 'label', 'disabled'],
    template: '<div class="option-stub" :data-value="value" :data-label="label" :data-disabled="disabled"><slot /></div>',
  },
  'a-input-number': true,
  'a-button': {
    props: ['disabled', 'title'],
    template: '<button :disabled="disabled" :title="title" @click="$emit(\'click\')"><slot /></button>',
  },
  'a-tag': { template: '<span><slot /></span>' },
  'a-tooltip': { template: '<div><slot /></div>' },
  'a-icon': true,
  'aiproxy-provider-icon': {
    props: ['providerKey', 'size'],
    template: '<span class="provider-icon-stub" :data-provider-key="providerKey" />',
  },
}

const MODELS = [
  {
    id: 'm1',
    model_key: 'gpt-4o',
    name: 'GPT 4o',
    providerId: 'p1',
    providerKey: 'openai',
    providerName: 'OpenAI',
    providerKind: 'public',
    providerMissing: false,
    available: true,
    unavailableReason: '',
    category: 'llm',
    context_window: 128000,
    input_modalities: ['text', 'image'],
  },
  {
    id: 'm2',
    model_key: 'gpt-4.1',
    name: 'GPT 4.1',
    providerId: 'p1',
    providerKey: 'openai',
    providerName: 'OpenAI',
    providerKind: 'public',
    providerMissing: false,
    available: false,
    unavailableReason: 'no_usable_credential',
    category: 'llm',
    context_window: 128000,
    input_modalities: ['text'],
  },
  {
    id: 'm3',
    model_key: 'deepseek-chat',
    name: 'DeepSeek Chat',
    providerId: 'p2',
    providerKey: 'deepseek',
    providerName: 'DeepSeek',
    providerKind: 'public',
    providerMissing: false,
    available: true,
    unavailableReason: '',
    category: 'llm',
    context_window: 100000,
    input_modalities: ['text'],
  },
]

function mountEditor (value = [], props = {}) {
  const warning = jest.fn()
  const wrapper = shallowMount(RouteTargetsEditor, {
    propsData: {
      value,
      models: MODELS,
      maxTargets: 4,
      ...props,
    },
    mocks: {
      $t: key => key,
      $te: () => true,
      $message: { warning },
    },
    stubs: STUBS,
  })
  return { wrapper, warning }
}

function lastEmitted (wrapper) {
  const events = wrapper.emitted().input || []
  return events[events.length - 1][0]
}

describe('RouteTargetsEditor', () => {
  it('starts with one blank target row and requires a model before adding next row', () => {
    const { wrapper, warning } = mountEditor()
    expect(wrapper.vm.normalizedTargets).toHaveLength(1)
    expect(wrapper.vm.providerOptions.map(provider => provider.providerId)).toEqual(['p1', 'p2'])
    expect(wrapper.findAll('.route-target-card')).toHaveLength(1)
    expect(wrapper.find('.route-target-meta-hint').text()).toContain('aice.aiproxy.route_targets_priority_weight_hint')
    const selects = wrapper.findAll('.select-stub')
    expect(selects).toHaveLength(3)
    expect(selects.at(0).attributes('data-disabled')).toBeUndefined()
    expect(selects.at(1).attributes('data-disabled')).toBe('true')
    expect(selects.at(2).attributes('data-disabled')).toBe('true')
    selects.wrappers.forEach(select => {
      expect(select.attributes('data-option-label-prop')).toBe('label')
    })

    wrapper.vm.addTargetAfter(0)
    expect(warning).toHaveBeenCalledWith('aice.aiproxy.route_target_model_required')
    expect(wrapper.emitted().input).toBeUndefined()
    wrapper.destroy()
  })

  it('links provider type, provider and model in three levels', async () => {
    const internalModel = {
      id: 'm-internal',
      model_key: 'qwen3-8b',
      name: 'Qwen3 8B',
      providerId: 'p-internal',
      providerKey: 'vllm',
      providerName: 'Qwen3-8B Deployment',
      providerKind: 'deployment',
      providerMissing: false,
      available: true,
      unavailableReason: '',
      category: 'llm',
      context_window: 32000,
      input_modalities: ['text'],
    }
    const { wrapper } = mountEditor([], { models: [...MODELS, internalModel] })
    expect(wrapper.vm.providerKindOptions.map(option => option.value)).toEqual(['public', 'deployment'])
    expect(wrapper.vm.externalProviderOptions.map(provider => provider.providerId).sort()).toEqual(['p1', 'p2'])
    expect(wrapper.vm.internalProviderOptions.map(provider => provider.providerId)).toEqual(['p-internal'])

    wrapper.vm.onProviderTypeChange(0, 'deployment')
    let emitted = lastEmitted(wrapper)
    expect(emitted[0]).toMatchObject({ _provider_kind: 'deployment', _provider_id: '', ai_model_id: '' })
    await wrapper.setProps({ value: emitted })
    expect(wrapper.vm.rowProviderKind(emitted[0])).toBe('deployment')
    expect(wrapper.vm.rowProviderOptions(emitted[0]).map(provider => provider.providerId)).toEqual(['p-internal'])
    expect(wrapper.findAll('.provider-icon-stub').at(0).attributes('data-provider-key')).toBe('vllm')
    expect(wrapper.findAll('.select-stub').at(1).attributes('data-disabled')).toBeUndefined()
    expect(wrapper.findAll('.select-stub').at(2).attributes('data-disabled')).toBe('true')

    wrapper.vm.onProviderChange(0, 'p-internal')
    emitted = lastEmitted(wrapper)
    expect(emitted[0]).toMatchObject({ _provider_kind: 'deployment', _provider_id: 'p-internal', ai_model_id: '' })
    await wrapper.setProps({ value: emitted })
    expect(wrapper.vm.rowModelOptions(emitted[0], 0).map(model => model.id)).toEqual(['m-internal'])
    expect(wrapper.findAll('.select-stub').at(2).attributes('data-disabled')).toBeUndefined()

    wrapper.vm.onModelChange(0, 'm-internal')
    emitted = lastEmitted(wrapper)
    expect(emitted[0]).toMatchObject({ _provider_kind: 'deployment', _provider_id: 'p-internal', ai_model_id: 'm-internal' })
    await wrapper.setProps({ value: emitted })

    wrapper.vm.onProviderTypeChange(0, 'public')
    emitted = lastEmitted(wrapper)
    expect(emitted[0]).toMatchObject({ _provider_kind: 'public', _provider_id: '', ai_model_id: '' })
    wrapper.destroy()
  })

  it('links provider and model dropdowns and clears model when provider changes', async () => {
    const { wrapper } = mountEditor()
    wrapper.vm.onProviderTypeChange(0, 'public')
    await wrapper.setProps({ value: lastEmitted(wrapper) })
    wrapper.vm.onProviderChange(0, 'p1')
    let emitted = lastEmitted(wrapper)
    expect(emitted[0]).toMatchObject({ _provider_kind: 'public', _provider_id: 'p1', ai_model_id: '' })
    await wrapper.setProps({ value: emitted })

    expect(wrapper.vm.rowModelOptions(emitted[0], 0).map(model => model.id)).toEqual(['m1', 'm2'])
    expect(wrapper.findAll('.select-stub').at(2).attributes('data-disabled')).toBeUndefined()
    expect(wrapper.findAll('.route-target-option-img').length).toBeGreaterThan(0)
    expect(wrapper.text()).toContain('aice.aiproxy.context_window')
    expect(wrapper.text()).toContain('aice.aiproxy.modality.text')

    wrapper.vm.onModelChange(0, 'm1')
    emitted = lastEmitted(wrapper)
    expect(emitted[0]).toMatchObject({ _provider_id: 'p1', ai_model_id: 'm1' })
    await wrapper.setProps({ value: emitted })
    expect(wrapper.vm.orderSummary).toBe('gpt-4o')

    wrapper.vm.onProviderChange(0, 'p2')
    emitted = lastEmitted(wrapper)
    expect(emitted[0]).toMatchObject({ _provider_kind: 'public', _provider_id: 'p2', ai_model_id: '' })
    wrapper.destroy()
  })

  it('disables unavailable models and models already added in another row', async () => {
    const { wrapper } = mountEditor([
      { _key: 't1', ai_model_id: 'm1', priority: 1, weight: 1 },
      { _key: 't2', ai_model_id: '', priority: 2, weight: 1 },
    ])
    const firstModel = wrapper.vm.modelById('m2')
    expect(wrapper.vm.modelOptionDisabled(firstModel, {}, 0)).toBe(true)
    expect(wrapper.vm.reasonLabel(firstModel.unavailableReason)).toBe('aice.aiproxy.route_model_reason.no_usable_credential')

    await wrapper.setProps({
      value: [
        { _key: 't1', ai_model_id: 'm1', priority: 1, weight: 1 },
        { _key: 't2', _provider_id: 'p1', ai_model_id: '', priority: 2, weight: 1 },
      ],
    })
    const m1 = wrapper.vm.modelById('m1')
    expect(wrapper.vm.isUsedElsewhere(m1, wrapper.vm.normalizedTargets[1], 1)).toBe(true)
    expect(wrapper.vm.modelOptionDisabled(m1, wrapper.vm.normalizedTargets[1], 1)).toBe(true)
    wrapper.destroy()
  })

  it('adds the next row after a completed target and removes rows', async () => {
    const { wrapper } = mountEditor([
      { _key: 't1', _provider_id: 'p1', ai_model_id: 'm1', priority: 10, weight: 5 },
    ])
    wrapper.vm.addTargetAfter(0)
    const emitted = lastEmitted(wrapper)
    expect(emitted).toHaveLength(2)
    expect(emitted[0]).toMatchObject({ _key: 't1', _provider_id: 'p1', ai_model_id: 'm1', priority: 10, weight: 5 })
    expect(emitted[1]).toMatchObject({ _provider_id: '', ai_model_id: '', priority: 100, weight: 1 })
    expect(emitted[1]._key).not.toBe('t1')
    await wrapper.setProps({ value: emitted })

    wrapper.vm.updateTarget(0, 'weight', 8)
    expect(lastEmitted(wrapper)[0]).toMatchObject({ ai_model_id: 'm1', priority: 10, weight: 8 })

    wrapper.vm.removeTarget(0)
    expect(lastEmitted(wrapper)).toHaveLength(1)
    expect(lastEmitted(wrapper)[0].ai_model_id).toBe('')

    const limited = mountEditor([
      { _key: 't1', _provider_id: 'p1', ai_model_id: 'm1', priority: 1, weight: 1 },
    ], { maxTargets: 1 })
    limited.wrapper.vm.addTargetAfter(0)
    expect(limited.warning).toHaveBeenCalledWith('aice.aiproxy.models_too_many')
    limited.wrapper.destroy()
    wrapper.destroy()
  })

  it('shows a deleted-provider target and allows removal', () => {
    const orphanModels = [{
      id: 'm-orphan',
      model_key: 'orphan-model',
      name: 'orphan-model',
      providerId: '70ea855c-12bc-4b60-8a9c-7f09ebfe8a84',
      providerName: '',
      providerKind: 'public',
      providerMissing: true,
      available: false,
      unavailableReason: 'provider_missing',
      category: '',
      context_window: 0,
    }]
    const { wrapper } = mountEditor([
      { _key: 'target-orphan', ai_model_id: 'm-orphan', priority: 100, weight: 1 },
    ], { models: orphanModels })
    expect(wrapper.vm.isDeletedProviderRow(wrapper.vm.normalizedTargets[0])).toBe(true)
    expect(wrapper.text()).toContain('aice.aiproxy.route_target_provider_deleted')
    expect(wrapper.text()).toContain('orphan-model')
    expect(wrapper.text()).not.toContain('70ea855c-12bc-4b60-8a9c-7f09ebfe8a84')
    wrapper.vm.removeTarget(0)
    expect(wrapper.emitted().input[0]).toEqual([[]])
    wrapper.destroy()
  })
})
