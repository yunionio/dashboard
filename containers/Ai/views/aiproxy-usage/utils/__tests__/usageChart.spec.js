import moment from 'moment'
import { buildUsageTrendUPlot, aggregateDailySeries, buildUsageTokenBuckets } from '../usageChart'
import { buildUsageQueryParams, resolveUsageTimeRange } from '../../constants'

describe('aiproxy usage chart helpers', () => {
  it('builds hourly buckets for a 24h range and fills empty buckets', () => {
    const start = '2026-12-23T10:00:00Z'
    const end = '2026-12-23T13:00:00Z'
    const series = [
      { timestamp: '2026-12-23T10:00:00Z', request_count: 2, success_count: 2, failure_count: 0 },
      { timestamp: '2026-12-23T12:00:00Z', request_count: 1, success_count: 0, failure_count: 1 },
    ]
    const chart = buildUsageTrendUPlot(series, {
      start,
      end,
      fields: [
        { key: 'request_count', label: 'req' },
        { key: 'failure_count', label: 'fail' },
      ],
    })
    expect(chart.bucketMs).toBe(3600000)
    expect(chart.data[0].length).toBe(4)
    expect(chart.data[1]).toEqual([2, null, 1, null])
    expect(chart.data[2]).toEqual([0, null, 1, null])
    expect(chart.seriesMeta.map(item => item.key)).toEqual(['request_count', 'failure_count'])
  })

  it('builds daily buckets for a >24h range', () => {
    const chart = buildUsageTrendUPlot([
      { timestamp: '2026-12-20T00:00:00Z', token_count: 100 },
      { timestamp: '2026-12-22T00:00:00Z', token_count: 50 },
    ], {
      start: '2026-12-20T00:00:00Z',
      end: '2026-12-22T23:59:59Z',
      fields: [{ key: 'token_count', label: 'tokens' }],
    })
    expect(chart.bucketMs).toBe(86400000)
    expect(chart.data[0].length).toBe(3)
    expect(chart.data[1]).toEqual([100, null, 50])
  })

  it('aggregates daily series values', () => {
    const data = aggregateDailySeries([
      { timestamp: '2026-12-20T10:00:00Z', request_count: 2 },
      { timestamp: '2026-12-20T11:00:00Z', request_count: 3 },
    ], 'request_count')
    const keys = Object.keys(data)
    expect(keys.length).toBe(1)
    expect(data[keys[0]]).toBe(5)
  })
})

describe('aiproxy usage query params', () => {
  it('uses backend range for supported presets and explicit window for 1h', () => {
    const params = buildUsageQueryParams({ range: '24h', provider: 'deepseek' })
    expect(params.range).toBe('24h')
    expect(params.provider).toBe('deepseek')
    expect(params.start).toBeUndefined()

    const oneHour = buildUsageQueryParams({ range: '1h' })
    expect(oneHour.range).toBeUndefined()
    expect(moment(oneHour.end).diff(moment(oneHour.start), 'hours')).toBe(1)
  })

  it('resolves custom range from filter start/end', () => {
    const range = resolveUsageTimeRange({
      range: 'custom',
      start: '2026-12-01T00:00:00Z',
      end: '2026-12-02T00:00:00Z',
    })
    expect(range).toEqual({
      start: '2026-12-01T00:00:00Z',
      end: '2026-12-02T00:00:00Z',
    })
  })

  it('builds clickable token buckets with exact bucket windows', () => {
    const buckets = buildUsageTokenBuckets([
      { timestamp: '2026-12-23T10:00:00Z', token_count: 12, input_tokens: 8, output_tokens: 4, request_count: 2 },
      { timestamp: '2026-12-23T12:00:00Z', token_count: 6, input_tokens: 4, output_tokens: 2, request_count: 1 },
    ], {
      start: '2026-12-23T10:00:00Z',
      end: '2026-12-23T12:30:00Z',
    })
    expect(buckets.length).toBe(3)
    expect(buckets[0].token_count).toBe(12)
    expect(buckets[1].token_count).toBe(0)
    expect(buckets[2].token_count).toBe(6)
    expect(buckets[0].start).toBe('2026-12-23T10:00:00Z')
    expect(buckets[0].end).toBe('2026-12-23T11:00:00Z')
    expect(buckets[1].start).toBe('2026-12-23T11:00:00Z')
    expect(buckets[2].required).toBeUndefined()
    expect(buckets[2].input_tokens).toBe(4)
  })
})
