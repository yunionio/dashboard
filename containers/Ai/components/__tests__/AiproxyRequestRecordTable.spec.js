import { shallowMount } from '@vue/test-utils'
import AiproxyRequestRecordTable from '../AiproxyRequestRecordTable.vue'

const mockCreateList = jest.fn()
const mockFetchData = jest.fn()
const mockCreateDialog = jest.fn()

jest.mock('@Ai/utils/aiproxyFormat', () => {
  const actual = jest.requireActual('../../utils/aiproxyFormat')
  return {
    ...actual,
    errorClassLabel: value => value || '',
    forwardModeLabel: value => ({ direct: '直连', translated: '转换' }[value] || value || '-'),
    forwardAdapterLabel: value => (value === 'messages_to_openai_chat' ? 'Anthropic Messages → OpenAI Chat' : value || '-'),
    httpRequestLabel: row => {
      const method = String(row?.method || (row?.path ? 'POST' : '')).toUpperCase()
      const path = row?.path || row?.endpoint || ''
      if (!path) return method || '-'
      return method ? `${method} ${path}` : path
    },
    parseJsonSafe: value => {
      if (!value) return null
      if (typeof value === 'object') return value
      try { return JSON.parse(value) } catch (e) { return null }
    },
    requestStatusLabel: status => status || '-',
    requestTargetLabel: row => {
      const model = row?.model_key || row?.model_id || ''
      const provider = row?.provider_key || row?.provider_id || ''
      if (model && provider) return `${model} (${provider})`
      return model || provider || row?.target_id || '-'
    },
  }
}, { virtual: true })
jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxyResourceScope: () => 'system',
}), { virtual: true })
jest.mock('@/utils/common/tableColumn', () => ({
  getTimeTableColumn: () => ({ field: 'started_at' }),
}), { virtual: true })
jest.mock('@/mixins/windows', () => ({
  name: 'WindowsMixinMock',
  data: () => ({}),
  methods: {
    createDialog: (...args) => mockCreateDialog(...args),
  },
}), { virtual: true })

function makeStore () {
  return {
    getters: {
      scope: 'system',
      windows: {},
      dialogs: {},
    },
    dispatch: jest.fn(() => Promise.resolve()),
  }
}

describe('AiproxyRequestRecordTable', () => {
  beforeEach(() => {
    mockCreateList.mockReset()
    mockFetchData.mockReset()
    mockCreateDialog.mockReset()
    mockCreateList.mockImplementation(() => ({
      fetchData: mockFetchData,
      refresh: jest.fn(),
      data: {},
    }))
  })

  it('uses request_id as list row key and forwards route filter params', () => {
    const wrapper = shallowMount(AiproxyRequestRecordTable, {
      provide: { inBaseSidePage: true },
      propsData: {
        id: 'AiRoutingRequestRecordTableForSidePage',
        params: { route_id: 'route-1' },
      },
      mocks: {
        $t: key => key,
        $te: () => true,
        $list: { createList: mockCreateList },
        $store: makeStore(),
      },
      stubs: {
        'page-list': true,
      },
    })
    expect(mockCreateList).toHaveBeenCalled()
    const options = mockCreateList.mock.calls[0][1]
    expect(options.resource).toBe('ai_request_records')
    expect(options.idKey).toBe('request_id')
    expect(options.getParams()).toEqual(expect.objectContaining({
      route_id: 'route-1',
      scope: 'system',
      limit: 50,
      details: true,
    }))
    expect(mockFetchData).toHaveBeenCalled()
    wrapper.destroy()
  })

  it('uses the same unified columns for route, api key and provider request records', () => {
    const contexts = [
      { route_id: 'route-1' },
      { api_key_id: 'key-1' },
      { provider_id: 'provider-1' },
      {},
    ]
    const fieldLists = contexts.map(params => {
      const wrapper = shallowMount(AiproxyRequestRecordTable, {
        provide: { inBaseSidePage: true },
        propsData: {
          id: `request-records-${JSON.stringify(params)}`,
          params,
        },
        mocks: {
          $t: key => key,
          $te: () => true,
          $list: { createList: mockCreateList },
          $store: makeStore(),
        },
        stubs: { 'page-list': true },
      })
      const fields = wrapper.vm.columns.map(col => col.field)
      wrapper.destroy()
      return fields
    })
    fieldLists.forEach(fields => {
      expect(fields).toEqual(fieldLists[0])
      expect(fields).toContain('credential_id')
      expect(fields).toContain('final_target')
      expect(fields).toContain('status_error')
    })
  })

  it('shows request method and path and omits cost column', () => {
    const wrapper = shallowMount(AiproxyRequestRecordTable, {
      provide: { inBaseSidePage: true },
      propsData: {
        id: 'AiRoutingRequestRecordTableForSidePage',
        params: { route_id: 'route-1' },
      },
      mocks: {
        $t: key => key,
        $te: () => true,
        $list: { createList: mockCreateList },
        $store: makeStore(),
      },
      stubs: {
        'page-list': true,
      },
    })
    const columns = wrapper.vm.columns
    const requestColumn = columns.find(col => col.field === 'path')
    expect(requestColumn).toBeTruthy()
    expect(requestColumn.formatter({ row: { path: '/v1/chat/completions', method: 'post' } })).toBe('POST /v1/chat/completions')
    expect(requestColumn.formatter({ row: { path: '/v1/embeddings' } })).toBe('POST /v1/embeddings')
    expect(columns.some(col => col.field === 'cost_micro')).toBe(false)
    expect(columns.some(col => col.field === 'request_id')).toBe(false)
    expect(columns.some(col => col.field === 'actions')).toBe(false)
    const forwardColumn = columns.find(col => col.field === 'forward_mode')
    expect(forwardColumn).toBeTruthy()
    expect(forwardColumn.formatter({ row: { forward_mode: 'direct' } })).toBe('直连')
    expect(forwardColumn.formatter({ row: { forward_mode: 'translated' } })).toBe('转换')
    expect(forwardColumn.formatter({ row: {} })).toBe('-')

    const ttftColumn = columns.find(col => col.field === 'ttft_ms')
    const fields = columns.map(col => col.field)
    const credentialIndex = fields.indexOf('credential_id')
    const apiKeyIndex = fields.indexOf('api_key_id')
    expect(credentialIndex).toBeGreaterThan(apiKeyIndex)
    expect(fields).toContain('final_target')
    expect(fields).toContain('status_error')
    expect(fields).not.toContain('model_key')
    expect(fields).not.toContain('provider_key')
    expect(fields).not.toContain('target_id')
    expect(fields).not.toContain('http_status')
    expect(fields).not.toContain('error_code')
    const credentialColumn = columns[credentialIndex]
    expect(credentialColumn.formatter({ row: { credential_name: 'main-key', credential_id: 'cred-1' } })).toBe('main-key')
    expect(credentialColumn.formatter({ row: { credential_id: 'cred-1' } })).toBe('cred-1')
    expect(credentialColumn.formatter({ row: {} })).toBe('-')

    const finalTargetColumn = columns.find(col => col.field === 'final_target')
    expect(finalTargetColumn.formatter({
      row: { model_key: 'qwen-max', provider_name: 'Alibaba', target_id: 't-1' },
    })).toBe('qwen-max / Alibaba')
    expect(finalTargetColumn.formatter({
      row: { provider_name: 'Alibaba', provider_id: '__unattributed__' },
    })).toBe('aice.aiproxy.usage.provider_unattributed')
    expect(finalTargetColumn.formatter({ row: { target_id: 't-1' } })).toBe('t-1')
    expect(finalTargetColumn.formatter({ row: {} })).toBe('-')
    expect(wrapper.vm.finalTargetView({ model_key: 'qwen-max', provider_key: 'qwen-max', target_id: 't-1' })).toEqual({
      model: 'qwen-max',
      provider: '',
      targetId: 't-1',
    })

    const statusErrorColumn = columns.find(col => col.field === 'status_error')
    expect(statusErrorColumn.formatter({ row: { http_status: 200 } })).toBe('200')
    expect(statusErrorColumn.formatter({
      row: { http_status: 429, error_code: 'rate_limit_exceeded', error_class: 'rate_limit' },
    })).toBe('429 / rate_limit_exceeded / rate_limit')
    expect(statusErrorColumn.formatter({ row: {} })).toBe('-')

    expect(ttftColumn.formatter({ row: { stream: true, ttft_ms: 123 } })).toBe('123ms')
    expect(ttftColumn.formatter({ row: { stream: false, ttft_ms: 123 } })).toBe('-')
    expect(ttftColumn.formatter({ row: { stream: true, ttft_ms: 0 } })).toBe('-')

    const speedColumn = columns.find(col => col.field === 'output_speed')
    expect(speedColumn.formatter({
      row: { status: 'success', stream: true, output_tokens: 500, latency_ms: 3000, ttft_ms: 500 },
    })).toBe('200 tok/s')
    expect(speedColumn.formatter({
      row: { status: 'success', stream: false, output_tokens: 500, latency_ms: 3000, ttft_ms: 500 },
    })).toBe('-')
    expect(speedColumn.formatter({
      row: { status: 'success', stream: true, output_tokens: 99, latency_ms: 3000, ttft_ms: 500 },
    })).toBe('-')

    const cacheColumn = columns.find(col => col.field === 'cache_hit_rate')
    expect(cacheColumn.formatter({
      row: { cached_read_tokens: 4, uncached_input_tokens: 6 },
    })).toBe('40.0%')
    expect(cacheColumn.formatter({
      row: { cached_read_tokens: 0, uncached_input_tokens: 0 },
    })).toBe('-')
    wrapper.destroy()
  })

  it('extracts the last per-attempt error message for error tooltip', () => {
    const wrapper = shallowMount(AiproxyRequestRecordTable, {
      provide: { inBaseSidePage: true },
      propsData: {
        id: 'AiRoutingRequestRecordTableForSidePage',
        params: { route_id: 'route-1' },
      },
      mocks: {
        $t: key => key,
        $te: () => true,
        $list: { createList: mockCreateList },
        $store: makeStore(),
      },
      stubs: {
        'page-list': true,
      },
    })
    const msg = wrapper.vm.lastAttemptErrorMessage({
      attempts_json: JSON.stringify([
        { seq: 1, error_message: 'rate limit exceeded' },
        { seq: 2, error_message: 'connection reset by peer' },
      ]),
    })
    expect(msg).toBe('connection reset by peer')
    expect(wrapper.vm.fallbackReasonLabel('stream_started_no_fallback')).toBe('aice.aiproxy.observability.fallback_reason.stream_started_no_fallback')
    const chain = wrapper.vm.attemptChainItems({
      attempts_json: JSON.stringify([
        { seq: 1, stage: 'business', outcome: 'failure', model_key: 'moonshot-v1-128k', http_status: 429, error_class: 'rate_limit', fallback_reason: 'target_failover', next_model_key: 'Qwen3-0.6B' },
        { seq: 2, stage: 'business', outcome: 'success', model_key: 'Qwen3-0.6B', http_status: 200 },
      ]),
    })
    expect(chain.map(item => item.label)).toEqual([
      'moonshot-v1-128k(429 rate_limit)',
      'Qwen3-0.6B(200)',
    ])
    wrapper.destroy()
  })

  it('shows attempted target filter label from attempt chain rows', async () => {
    const wrapper = shallowMount(AiproxyRequestRecordTable, {
      provide: { inBaseSidePage: true },
      propsData: {
        id: 'AiRoutingRequestRecordTableForSidePage',
        params: { route_id: 'route-1', attempt_target_id: 'target-moonshot' },
      },
      mocks: {
        $t: (key, args) => args ? `${key}:${args.join(',')}` : key,
        $te: () => true,
        $list: { createList: mockCreateList },
        $store: makeStore(),
      },
      stubs: {
        'page-list': true,
        'a-alert': true,
      },
    })
    wrapper.vm.updateAttemptFilterLabel({
      data: {
        data: [{
          request_id: 'req-1',
          attempts_json: JSON.stringify([
            { seq: 1, target_id: 'target-moonshot', model_key: 'moonshot-v1-128k', provider_key: 'moonshot' },
            { seq: 2, target_id: 'target-qwen', model_key: 'Qwen3-0.6B', provider_key: 'vllm' },
          ]),
        }],
      },
    })
    expect(wrapper.vm.attemptFilterLabel).toBe('moonshot-v1-128k (moonshot)')
    expect(wrapper.vm.hasAttemptFilter).toBe(true)
    expect(wrapper.vm.attemptFilterMessage).toContain('moonshot-v1-128k (moonshot)')
    wrapper.destroy()
  })

  it('updates truncated state from list responses', () => {
    const wrapper = shallowMount(AiproxyRequestRecordTable, {
      provide: { inBaseSidePage: true },
      propsData: {
        id: 'AiRoutingRequestRecordTableForSidePage',
        params: { route_id: 'route-1' },
      },
      mocks: {
        $t: key => key,
        $te: () => true,
        $list: { createList: mockCreateList },
        $store: makeStore(),
      },
      stubs: {
        'page-list': true,
        'a-alert': true,
      },
    })
    wrapper.vm.updateTruncated({ data: { truncated: true } })
    expect(wrapper.vm.truncated).toBe(true)
    wrapper.vm.updateTruncated({ data: { truncated: false } })
    expect(wrapper.vm.truncated).toBe(false)
    wrapper.destroy()
  })

  it('opens request detail when a row is clicked', () => {
    const PageListStub = {
      name: 'PageListStub',
      props: ['rowClick'],
      render (h) {
        return h('div')
      },
    }
    const wrapper = shallowMount(AiproxyRequestRecordTable, {
      provide: { inBaseSidePage: true },
      propsData: {
        id: 'AiRoutingRequestRecordTableForSidePage',
        params: { route_id: 'route-1' },
      },
      mocks: {
        $t: key => key,
        $te: () => true,
        $list: { createList: mockCreateList },
        $store: makeStore(),
      },
      stubs: {
        'page-list': PageListStub,
        'a-alert': true,
      },
    })
    const pageList = wrapper.findComponent(PageListStub)
    const rowClick = pageList.props('rowClick')
    expect(typeof rowClick).toBe('function')
    const row = { request_id: 'req-1', path: '/v1/chat/completions' }
    rowClick(row)
    expect(mockCreateDialog).toHaveBeenCalledWith('AiProxyRequestRecordDetailDialog', {
      data: row,
    })
    wrapper.destroy()
  })
})
