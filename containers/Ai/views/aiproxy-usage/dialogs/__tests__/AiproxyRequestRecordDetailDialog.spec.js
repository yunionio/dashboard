import { shallowMount } from '@vue/test-utils'
import AiproxyRequestRecordDetailDialog from '../AiproxyRequestRecordDetailDialog.vue'

jest.mock('@/mixins/dialog', () => ({
  props: ['params'],
  methods: { cancelDialog: jest.fn() },
}), { virtual: true })
jest.mock('@/mixins/windows', () => ({
  data: () => ({}),
  methods: {},
}), { virtual: true })
jest.mock('@Ai/utils/aiproxyFormat', () => jest.requireActual('../../../../utils/aiproxyFormat'), { virtual: true })

const AllSlotsStub = {
  render (h) {
    const children = Object.keys(this.$slots).reduce((acc, name) => acc.concat(this.$slots[name]), [])
    return h('div', children)
  },
}

const DescriptionsItemStub = {
  props: ['label'],
  render (h) {
    const children = Object.keys(this.$slots).reduce((acc, name) => acc.concat(this.$slots[name]), [])
    return h('div', [this.label, ...children])
  },
}

const STUBS = {
  'base-dialog': AllSlotsStub,
  'a-spin': AllSlotsStub,
  'a-divider': AllSlotsStub,
  'a-descriptions': AllSlotsStub,
  'a-descriptions-item': DescriptionsItemStub,
  'a-tag': AllSlotsStub,
  'a-button': AllSlotsStub,
  'a-collapse': AllSlotsStub,
  'a-collapse-panel': AllSlotsStub,
  copy: { render: h => h('span') },
}

const LABELS = {
  'aice.aiproxy.observability.error_class.rate_limit': '限流',
  'aice.aiproxy.observability.status_failure': '失败',
  'aice.aiproxy.observability.status_success': '成功',
  'aice.aiproxy.observability.status_degraded': '降级',
  'aice.aiproxy.observability.fallback_reason': '回退原因',
  'aice.aiproxy.observability.fallback_reason.stream_started_no_fallback': '响应已开始，无法回退',
  'aice.aiproxy.observability.usage_source.upstream': '上游返回',
  'aice.aiproxy.observability.stage.resolve': '目标解析',
  'aice.aiproxy.observability.request_method': '请求方法',
  'aice.aiproxy.observability.request_path': '请求路径',
  'aice.aiproxy.observability.forward_mode': '转发模式',
  'aice.aiproxy.observability.forward_mode.direct': '直连',
  'aice.aiproxy.observability.forward_mode.translated': '转换',
  'aice.aiproxy.observability.forward_adapter': '转换适配器',
  'aice.aiproxy.observability.performance': '性能指标',
  'aice.aiproxy.observability.speed': '输出速度',
  'aice.aiproxy.observability.ttft': '首 Token 延迟',
  'aice.aiproxy.observability.latency': '延迟',
  'aice.aiproxy.observability.request_duration': '请求耗时',
  'aice.aiproxy.observability.generation_time': '生成耗时',
  'aice.aiproxy.observability.cache_hit_rate': '缓存命中率',
  'aice.aiproxy.observability.speed_unavailable.not_success': '请求未成功',
  'aice.aiproxy.observability.speed_unavailable.non_stream': '非流式请求无首 Token 延迟',
  'aice.aiproxy.observability.speed_unavailable.too_few_tokens': '输出不足 100 Tokens',
  'aice.aiproxy.observability.speed_unavailable.no_ttft': '无首 Token 计时',
  'aice.aiproxy.observability.speed_unavailable.generation_too_short': '生成时间过短或无法计算',
  'aice.aiproxy.observability.speed_unavailable.too_fast': '速度异常（疑似缓冲突发）',
  'aice.aiproxy.observability.cache_hit_rate_tip': '缓存命中 {0} / 可缓存 {1} Tokens',
}

function mountDialog (row = {}) {
  return shallowMount(AiproxyRequestRecordDetailDialog, {
    propsData: {
      params: {
        data: {
          request_id: 'req-1',
          method: 'POST',
          path: '/v1/chat/completions',
          forward_mode: 'translated',
          forward_adapter: 'messages_to_openai_chat',
          status: 'failure',
          error_code: 'rate_limit_exceeded',
          error_class: 'rate_limit',
          usage_source: 'upstream',
          cost_micro: 1234000,
          currency: 'CNY',
          attempts_json: JSON.stringify([
            {
              seq: 1,
              outcome: 'failure',
              stage: 'resolve',
              error_code: '429',
              error_class: 'rate_limit',
            },
          ]),
          ...row,
        },
      },
    },
    mocks: {
      $t: key => LABELS[key] || key,
      $te: () => true,
      $moment: () => ({ format: () => '2026-12-23 00:00:00' }),
    },
    stubs: STUBS,
  })
}

describe('AiProxyRequestRecordDetailDialog labels', () => {
  it('renders translated request and attempt error classes instead of i18n keys', () => {
    const wrapper = mountDialog()
    const text = wrapper.text()
    expect(text).toContain('限流')
    expect(text).toContain('失败')
    expect(text).toContain('上游返回')
    expect(text).toContain('目标解析')
    expect(text).toContain('请求方法')
    expect(text).toContain('POST')
    expect(text).toContain('请求路径')
    expect(text).toContain('/v1/chat/completions')
    expect(text).toContain('转发模式')
    expect(text).toContain('转换')
    expect(text).toContain('转换适配器')
    expect(text).toContain('Anthropic Messages → OpenAI Chat')
    expect(text).not.toContain('aice.aiproxy.observability.error_class.rate_limit')
    expect(text).not.toContain('aice.aiproxy.observability.status_failure')
    expect(text).not.toContain('aice.aiproxy.observability.usage_source.upstream')
    expect(text).not.toContain('aice.aiproxy.observability.stage.resolve')
    expect(text).not.toContain('aice.aiproxy.observability.cost')
    expect(text).not.toContain('1.234')
    wrapper.destroy()
  })

  it('explains fallback skipped after stream response started', () => {
    const wrapper = mountDialog({
      status: 'failure',
      success: false,
      fallback_reason: 'stream_started_no_fallback',
      attempts_json: JSON.stringify([
        {
          seq: 1,
          outcome: 'failure',
          error_code: 'api_error',
          error_class: 'upstream_stream_error',
          error_message: 'Upstream returned an invalid tool call: MALFORMED_FUNCTION_CALL',
          fallback_reason: 'stream_started_no_fallback',
        },
      ]),
    })
    expect(wrapper.text()).toContain('响应已开始，无法回退')
    wrapper.destroy()
  })

  it('renders degraded request status label', () => {
    const wrapper = mountDialog({ status: 'degraded', success: true, has_fallback: true, fallback_count: 1 })
    expect(wrapper.text()).toContain('降级')
    wrapper.destroy()
  })

  it('falls back to POST for historical records without method', () => {
    const wrapper = mountDialog({ method: undefined, path: '/v1/embeddings', forward_mode: undefined, forward_adapter: undefined })
    expect(wrapper.vm.requestMethod).toBe('POST')
    expect(wrapper.vm.requestPath).toBe('/v1/embeddings')
    expect(wrapper.text()).toContain('/v1/embeddings')
    expect(wrapper.text()).toContain('转发模式')
    expect(wrapper.text()).not.toContain('aice.aiproxy.observability.forward_adapter')
    wrapper.destroy()
  })

  it('shows direct forward mode without translation adapter', () => {
    const wrapper = mountDialog({ forward_mode: 'direct', forward_adapter: '' })
    expect(wrapper.text()).toContain('直连')
    expect(wrapper.text()).not.toContain('转换适配器')
    wrapper.destroy()
  })

  it('keeps unknown error classes readable', () => {
    const wrapper = mountDialog({ error_class: 'custom_class', attempts_json: '[]' })
    expect(wrapper.vm.errorClassLabel('custom_class')).toBe('custom_class')
    expect(wrapper.text()).toContain('custom_class')
    wrapper.destroy()
  })

  it('shows performance metrics for eligible requests', () => {
    const wrapper = mountDialog({
      status: 'success',
      stream: true,
      error_code: '',
      error_class: '',
      output_tokens: 500,
      latency_ms: 3000,
      ttft_ms: 500,
      uncached_input_tokens: 1000,
      cached_read_tokens: 4000,
      cache_write_tokens: 1000,
    })
    const text = wrapper.text()
    expect(text).toContain('性能指标')
    expect(text).toContain('输出速度')
    expect(text).toContain('200 tok/s')
    expect(text).toContain('首 Token 延迟')
    expect(text).toContain('500ms')
    expect(text).toContain('请求耗时')
    expect(text).toContain('3000ms')
    expect(text).toContain('生成耗时')
    expect(text).toContain('2500ms')
    expect(text).toContain('缓存命中率')
    expect(text).toContain('66.6%')
    wrapper.destroy()
  })

  it('shows speed unavailable reason when output is too short', () => {
    const wrapper = mountDialog({
      status: 'success',
      stream: true,
      output_tokens: 50,
      latency_ms: 3000,
      ttft_ms: 500,
    })
    expect(wrapper.vm.speedText).toBe('输出不足 100 Tokens')
    expect(wrapper.text()).toContain('输出不足 100 Tokens')
    wrapper.destroy()
  })

  it('hides TTFT and speed for non-streaming requests', () => {
    const wrapper = mountDialog({
      status: 'success',
      stream: false,
      output_tokens: 500,
      latency_ms: 3000,
      ttft_ms: 3000,
    })
    expect(wrapper.vm.speedText).toBe('非流式请求无首 Token 延迟')
    expect(wrapper.vm.ttftText).toBe('-')
    expect(wrapper.text()).toContain('非流式请求无首 Token 延迟')
    wrapper.destroy()
  })
})
