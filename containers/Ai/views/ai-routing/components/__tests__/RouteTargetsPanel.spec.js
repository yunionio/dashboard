import { shallowMount } from '@vue/test-utils'
import RouteTargetsPanel from '../RouteTargetsPanel.vue'

jest.mock('../RouteTargetsEditor.vue', () => ({
  name: 'RouteTargetsEditor',
  props: ['value', 'models', 'maxTargets'],
  template: '<div class="route-targets-editor-stub" />',
}))

describe('RouteTargetsPanel.vue', () => {
  it('passes targets to the row editor and forwards input and provider config events', () => {
    const wrapper = shallowMount(RouteTargetsPanel, {
      propsData: {
        value: [{ _key: 'target-m1-0', ai_model_id: 'm1', priority: 10, weight: 5 }],
        models: [{ id: 'm1', model_key: 'gpt-4o', providerId: 'p1', providerName: 'OpenAI', available: true }],
        maxTargets: 4,
      },
      mocks: { $t: key => key },
      stubs: { 'a-tag': { template: '<span><slot /></span>' } },
    })
    expect(wrapper.vm.selectedIds).toEqual(['m1'])
    expect(wrapper.findComponent({ name: 'RouteTargetsEditor' }).exists()).toBe(true)
    expect(wrapper.text()).toContain('1 / 4')

    wrapper.vm.onTargetsChange([{ _key: 'target-m2', ai_model_id: 'm2', priority: 20, weight: 3 }])
    expect(wrapper.emitted().input[0][0]).toEqual([
      { _key: 'target-m2', ai_model_id: 'm2', priority: 20, weight: 3 },
    ])
    wrapper.vm.onConfigureProvider('p1', 'no_usable_credential')
    expect(wrapper.emitted()['configure-provider'][0]).toEqual(['p1', 'no_usable_credential'])
    wrapper.destroy()
  })

  it('shows provider empty state when there are no models and no selected targets', () => {
    const wrapper = shallowMount(RouteTargetsPanel, {
      propsData: { value: [], models: [], maxTargets: 4 },
      mocks: { $t: key => key },
      stubs: {
        'a-empty': { props: ['description'], template: '<div>{{ description }}<slot /></div>' },
        'a-button': { template: '<button @click="$emit(\'click\')"><slot /></button>' },
      },
    })
    expect(wrapper.text()).toContain('aice.aiproxy.route_models_empty')
    wrapper.find('button').trigger('click')
    expect(wrapper.emitted()['go-provider']).toBeTruthy()
    wrapper.destroy()
  })
})
