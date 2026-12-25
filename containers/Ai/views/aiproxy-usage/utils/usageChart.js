import moment from 'moment'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

function utcBucketMs (timestamp, bucketMs) {
  const m = moment.utc(timestamp)
  if (!m.isValid()) return null
  return (bucketMs <= HOUR_MS ? m.startOf('hour') : m.startOf('day')).valueOf()
}

/**
 * Convert backend usage series into uPlot data with a regular time axis.
 * Handles both hourly (<=24h) and daily (>24h) backend buckets.
 */
export function buildUsageTrendUPlot (series, options = {}) {
  const points = Array.isArray(series) ? series : []
  const fields = options.fields || []
  const colors = options.colors || ['#1890ff', '#52c41a', '#ff4d4f', '#faad14', '#722ed1', '#13c2c2']
  if (!points.length || !fields.length) {
    return { data: [], seriesMeta: [], bucketMs: HOUR_MS }
  }

  const rawTimes = points.map(p => moment(p.timestamp).valueOf()).filter(t => !Number.isNaN(t))
  if (!rawTimes.length) return { data: [], seriesMeta: [], bucketMs: HOUR_MS }
  const minTime = Math.min(...rawTimes)
  const maxTime = Math.max(...rawTimes)
  const span = Math.max(0, maxTime - minTime)
  const bucketMs = options.start && options.end
    ? (moment(options.end).valueOf() - moment(options.start).valueOf() <= DAY_MS ? HOUR_MS : DAY_MS)
    : (span <= DAY_MS ? HOUR_MS : DAY_MS)

  const firstBucket = options.start ? utcBucketMs(options.start, bucketMs) : utcBucketMs(minTime, bucketMs)
  let lastBucket = options.end ? utcBucketMs(options.end, bucketMs) : utcBucketMs(maxTime, bucketMs)
  if (firstBucket == null || lastBucket == null) return { data: [], seriesMeta: [], bucketMs }
  if (lastBucket < firstBucket) lastBucket = firstBucket

  const byBucket = {}
  points.forEach(point => {
    const bucket = utcBucketMs(point.timestamp, bucketMs)
    if (bucket == null) return
    byBucket[bucket] = options.transform ? options.transform(point) : point
  })

  const timesSec = []
  for (let t = firstBucket; t <= lastBucket; t += bucketMs) {
    timesSec.push(Math.floor(t / 1000))
  }
  const data = [timesSec]
  const seriesMeta = fields.map((field, index) => {
    const row = timesSec.map(sec => {
      const point = byBucket[sec * 1000]
      if (!point) return null
      const value = point[field.key]
      if (value == null || value === '') return null
      const num = Number(value)
      return Number.isNaN(num) ? null : num
    })
    data.push(row)
    return {
      key: field.key,
      label: field.label,
      stroke: colors[index % colors.length],
      unit: field.unit || '',
    }
  })

  const hasValue = data.some((row, idx) => idx > 0 && row.some(v => v != null))
  if (!hasValue) return { data: [], seriesMeta, bucketMs }
  return { data, seriesMeta, bucketMs }
}

export function buildTrendDateLabel (timestampSec, bucketMs) {
  const m = moment(timestampSec * 1000)
  if (bucketMs <= HOUR_MS) {
    return m.format('MM-DD HH:00')
  }
  return m.format('MM-DD')
}

export function aggregateDailySeries (series, valueKey) {
  const daily = {}
  ;(series || []).forEach(point => {
    const m = moment(point.timestamp)
    if (!m.isValid()) return
    const key = m.format('YYYY-MM-DD')
    const val = Number(point[valueKey])
    if (!Number.isFinite(val)) return
    if (!daily[key]) daily[key] = 0
    daily[key] += val
  })
  return daily
}

/**
 * Build clickable token buckets for the Token usage bar chart.
 * Each bucket carries the exact UTC window used to query per-bucket composition.
 */
export function buildUsageTokenBuckets (series, timeRange = {}) {
  const points = Array.isArray(series) ? series : []
  if (!points.length) return []
  const rawTimes = points.map(p => moment(p.timestamp).valueOf()).filter(t => !Number.isNaN(t))
  if (!rawTimes.length) return []
  const startMs = timeRange.start ? moment(timeRange.start).valueOf() : Math.min(...rawTimes)
  const endMs = timeRange.end ? moment(timeRange.end).valueOf() : Math.max(...rawTimes)
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return []
  const bucketMs = endMs - startMs <= DAY_MS ? HOUR_MS : DAY_MS
  const firstBucket = utcBucketMs(startMs, bucketMs)
  let lastBucket = utcBucketMs(endMs, bucketMs)
  if (firstBucket == null || lastBucket == null) return []
  if (lastBucket < firstBucket) lastBucket = firstBucket

  const byBucket = {}
  points.forEach(point => {
    const bucket = utcBucketMs(point.timestamp, bucketMs)
    if (bucket != null) byBucket[bucket] = point
  })

  const buckets = []
  for (let t = firstBucket; t <= lastBucket; t += bucketMs) {
    const point = byBucket[t] || {}
    const start = moment(t)
    const end = moment(t + bucketMs)
    const isHourly = bucketMs <= HOUR_MS
    const label = isHourly
      ? (start.hour() === 0 ? start.format('MM-DD') : start.format('HH:00'))
      : start.format('MM-DD')
    const tooltipLabel = isHourly
      ? `${start.format('YYYY-MM-DD HH:00')} ~ ${end.format('HH:00')}`
      : start.format('YYYY-MM-DD')
    buckets.push({
      key: String(t),
      timestamp: Math.floor(t / 1000),
      bucketStartMs: t,
      bucketEndMs: t + bucketMs,
      start: moment.utc(t).format('YYYY-MM-DDTHH:mm:ss[Z]'),
      end: moment.utc(t + bucketMs).format('YYYY-MM-DDTHH:mm:ss[Z]'),
      label,
      tooltipLabel,
      rangeLabel: tooltipLabel,
      token_count: Number(point.token_count) || 0,
      input_tokens: Number(point.input_tokens) || 0,
      output_tokens: Number(point.output_tokens) || 0,
      request_count: Number(point.request_count) || 0,
    })
  }
  return buckets
}
