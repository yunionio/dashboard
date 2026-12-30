import { shallowMount } from '@vue/test-utils'
import WindowsMixin from '@/mixins/windows'
import Detail from '../Detail.vue'

const mockFetchAiRoutingNameMap = jest.fn()

jest.mock('@/utils/auth', () => ({
  hasPermission: () => true,
}), { virtual: true })
jest.mock('@/utils/common/tableColumn', () => ({
  getEnabledTableColumn: () => ({ field: 'enabled', title: 'enabled' }),
  getProjectTableColumn: () => ({ field: 'project', title: 'project' }),
  getTimeTableColumn: () => ({ field: 'created_at', title: 'created_at' }),
}), { virtual: true })
jest.mock('@/utils/utils', () => ({
  uuid: () => 'test-uuid',
}), { virtual: true })
jest.mock('@/locales', () => ({
  __esModule: true,
  default: { t: key => key },
}), { virtual: true })
jest.mock('@Ai/constants/aiproxyResources', () => jest.requireActual('../../../../constants/aiproxyResources'), { virtual: true })
jest.mock('@Ai/utils/aiproxyRoutingLinkColumns', () => jest.requireActual('../../../../utils/aiproxyRoutingLinkColumns'), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => jest.requireActual('../../../../utils/aiproxyFormat'), { virtual: true })
jest.mock('@Ai/utils/aiRoutingNames', () => {
  const actual = jest.requireActual('../../../../utils/aiRoutingNames')
  return {
    ...actual,
    fetchAiRoutingNameMap: (...args) => mockFetchAiRoutingNameMap(...args),
  }
}, { virtual: true })
jest.mock('@Ai/utils/aiproxyVirtualKeyApi', () => ({
  revealVirtualKey: jest.fn().mockResolvedValue({ secret: 'sk-0123456789abcdef' }),
}), { virtual: true })

const DETAIL_STUB = {
  props: ['data', 'baseInfo', 'extraInfo', 'onManager', 'resource'],
  render (h) {
    const fields = (this.baseInfo || [])
      .filter(item => item.slots && item.slots.default)
      .map(item => h('div', { class: `field-${item.field}` }, item.slots.default({ row: this.data })))
    return h('div', { class: 'detail-stub' }, fields)
  },
}

const STUBS = {
  detail: DETAIL_STUB,
  'side-page-trigger': {
    props: ['permission', 'name', 'id', 'vm', 'options'],
    render (h) {
      return h('a', {
        class: 'route-trigger',
        attrs: { 'data-permission': this.permission },
        on: { click: () => this.$emit('trigger') },
      }, this.$slots.default)
    },
  },
  'a-tag': { render (h) { return h('span', this.$slots.default) } },
  'a-button': { render (h) { return h('button', this.$slots.default) } },
  copy: true,
}

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0))

function makeStore () {
  const windows = {}
  const dispatch = jest.fn((type, payload) => {
    const id = typeof payload === 'string' ? payload : payload && payload.id
    if (type === 'window/create') {
      windows[id] = { ...payload, sidePageIds: [], dialogIds: [] }
    } else if (type === 'window/update') {
      Object.assign(windows[id] || (windows[id] = {}), payload)
    } else if (type === 'window/destroy') {
      delete windows[id]
    }
    return Promise.resolve(id)
  })
  return {
    getters: {
      scope: 'system',
      windows,
      userInfo: { projectId: 'proj-current' },
    },
    state: { auth: { tenant: 'proj-current' } },
    dispatch,
  }
}

const wrappers = []

function mountDetail (data) {
  const store = makeStore()
  const wrapper = shallowMount(Detail, {
    propsData: {
      data,
      onManager: jest.fn(),
    },
    mocks: {
      $t: (key, args) => (args ? `${key}:${args.join(',')}` : key),
      $te: () => true,
      $store: store,
      $moment: () => ({ format: () => '2026-12-23 00:00:00' }),
    },
    stubs: STUBS,
  })
  wrappers.push(wrapper)
  return { wrapper, store }
}

describe('AiVirtualKeyDetail', () => {
  beforeEach(() => {
    mockFetchAiRoutingNameMap.mockReset().mockResolvedValue({
      r1: 'Route A',
      r2: 'Route B',
    })
  })

  afterEach(() => {
    wrappers.splice(0).forEach(wrapper => wrapper.destroy())
  })

  it('renders authorized route names instead of ids with id fallback', async () => {
    const { wrapper } = mountDetail({
      id: 'vk-1',
      name: 'key-1',
      tenant_id: 'proj-key',
      allow_all_routes: false,
      authorized_route_ids: ['r1', 'r2', 'r3'],
    })
    await flushPromises()
    await wrapper.vm.$nextTick()

    expect(mockFetchAiRoutingNameMap).toHaveBeenCalledWith(['r1', 'r2', 'r3'], expect.objectContaining({
      vm: wrapper.vm,
      projectId: 'proj-key',
      useCache: false,
    }))
    const fieldText = wrapper.find('.field-route_authorization').text()
    expect(fieldText).not.toContain('aice.aiproxy.authorized_routes_count')
    const triggers = wrapper.findAll('.field-route_authorization .route-trigger')
    expect(triggers).toHaveLength(3)
    expect(triggers.wrappers.map(item => item.text())).toEqual(['Route A', 'Route B', 'r3'])
    expect(triggers.wrappers.every(item => item.attributes('data-permission') === 'ai_routings_get')).toBe(true)
    expect(fieldText).not.toContain('r1')
  })

  it('opens routing detail sidepage with the route id and project on click', async () => {
    const { wrapper, store } = mountDetail({
      id: 'vk-1',
      name: 'key-1',
      tenant_id: 'proj-key',
      allow_all_routes: false,
      authorized_route_ids: ['r1', 'r2'],
    })
    await flushPromises()
    await wrapper.vm.$nextTick()

    expect(Detail.mixins).toContain(WindowsMixin)
    expect(typeof wrapper.vm.sidePageTriggerHandle).toBe('function')

    wrapper.findAll('.field-route_authorization .route-trigger').at(1).trigger('click')
    await flushPromises()
    await flushPromises()
    await wrapper.vm.$nextTick()

    const createCall = store.dispatch.mock.calls.find(([type]) => type === 'sidePage/create')
    expect(createCall).toBeTruthy()
    const payload = createCall[1]
    expect(payload.name).toBe('AiRoutingSidePage')
    expect(payload.parentWindowId).toBe(wrapper.vm.windowId)
    expect(payload.params.options).toEqual(expect.objectContaining({
      id: 'r2',
      resource: 'ai_routings',
    }))
    expect(payload.params.options.getParams()).toEqual({
      scope: 'system',
      details: true,
      project_id: 'proj-key',
    })
  })

  it('does not render the OpenAI compatible endpoint section', async () => {
    const { wrapper } = mountDetail({
      id: 'vk-1',
      name: 'key-1',
      tenant_id: 'proj-key',
      allow_all_routes: true,
      authorized_route_ids: ['r1', 'r2'],
    })
    await flushPromises()
    await wrapper.vm.$nextTick()

    const html = wrapper.html()
    expect(html).not.toContain('aice.aiproxy.endpoint_hint')
    expect(html).not.toContain('aice.aiproxy.virtual_key_dual_protocol_hint')
    expect(html).not.toContain('aiproxy-client-access-detail')
    expect(wrapper.vm.accessProtocol).toBeUndefined()
    expect(mockFetchAiRoutingNameMap).not.toHaveBeenCalled()
    expect(wrapper.find('.field-route_authorization .route-trigger').exists()).toBe(false)
  })
})
