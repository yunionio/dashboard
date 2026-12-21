import moment from 'moment'

const DATE_FORMAT = 'YYYY-MM-DD'

export function resolveBrowserTimezone () {
  try {
    if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (tz) return tz
    }
  } catch (e) {
    // ignore and fall back to UTC
  }
  return 'UTC'
}

export function parseHeatmapDate (value) {
  if (!value) return null
  const m = moment.utc(String(value).slice(0, 10), DATE_FORMAT, true)
  return m.isValid() ? m : null
}

export function getHeatmapDateWindow (endDate, weeks = 53) {
  const today = moment().format(DATE_FORMAT)
  const end = parseHeatmapDate(endDate || today) || moment.utc(today, DATE_FORMAT, true)
  const endWeekStart = end.clone().subtract(end.day(), 'days')
  const start = endWeekStart.clone().subtract((weeks - 1) * 7, 'days')
  return {
    startDate: start.format(DATE_FORMAT),
    endDate: end.format(DATE_FORMAT),
  }
}

function percentile (sortedValues, ratio) {
  if (!sortedValues.length) return 0
  const pos = (sortedValues.length - 1) * ratio
  const low = Math.floor(pos)
  const high = Math.ceil(pos)
  if (low === high) return sortedValues[low]
  return sortedValues[low] + (sortedValues[high] - sortedValues[low]) * (pos - low)
}

export function computeHeatmapThresholds (values) {
  const positives = (values || []).map(value => Number(value)).filter(value => Number.isFinite(value) && value > 0).sort((a, b) => a - b)
  if (!positives.length) return []
  return [
    percentile(positives, 0.25),
    percentile(positives, 0.5),
    percentile(positives, 0.75),
  ]
}

export function heatmapLevelOf (value, thresholds) {
  const num = Number(value) || 0
  if (num <= 0 || !thresholds || !thresholds.length) return 0
  if (num >= thresholds[2]) return 4
  if (num >= thresholds[1]) return 3
  if (num >= thresholds[0]) return 2
  return 1
}

export function buildUsageHeatmapCalendar (days, options = {}) {
  const list = Array.isArray(days) ? days : []
  const valueKey = options.valueKey || 'request_count'
  const todayKey = options.today || moment().format(DATE_FORMAT)
  const dayMap = {}
  list.forEach(item => {
    if (!item || !item.date) return
    dayMap[String(item.date).slice(0, 10)] = item
  })
  const validDates = Object.keys(dayMap).sort()
  const startDate = options.startDate || validDates[0]
  const endDate = options.endDate || validDates[validDates.length - 1]
  const start = parseHeatmapDate(startDate) || parseHeatmapDate(todayKey)
  const end = parseHeatmapDate(endDate) || start
  if (!start || !end) {
    return { weeks: [], monthMarkers: [], thresholds: [], startDate: '', endDate: '' }
  }
  const gridStart = start.clone().subtract(start.day(), 'days')
  const totalDays = end.diff(gridStart, 'days') + 1
  const weekCount = options.weeks || Math.max(1, Math.ceil(totalDays / 7))

  const rawWeeks = []
  const allValues = []
  for (let w = 0; w < weekCount; w++) {
    const week = []
    for (let d = 0; d < 7; d++) {
      const date = gridStart.clone().add(w * 7 + d, 'days')
      const key = date.format(DATE_FORMAT)
      if (date.isBefore(start, 'day') || date.isAfter(end, 'day')) {
        week.push(null)
        continue
      }
      const item = dayMap[key] || {}
      const value = Number(item[valueKey]) || 0
      if (value > 0) allValues.push(value)
      week.push({
        key,
        value,
        level: 0,
        isToday: key === todayKey,
        request_count: Number(item.request_count) || 0,
        token_count: Number(item.token_count) || 0,
        success_count: Number(item.success_count) || 0,
        failure_count: Number(item.failure_count) || 0,
      })
    }
    rawWeeks.push(week)
  }
  const thresholds = computeHeatmapThresholds(allValues)
  const weeks = rawWeeks.map(week => week.map(cell => {
    if (!cell) return null
    return {
      ...cell,
      level: heatmapLevelOf(cell.value, thresholds),
    }
  }))

  const monthMarkers = []
  let lastMonth = null
  weeks.forEach((week, weekIndex) => {
    let markerCell = week.find(cell => cell && cell.key.slice(8, 10) === '01')
    if (!markerCell && weekIndex === 0) {
      markerCell = week.find(Boolean)
    }
    if (!markerCell) return
    const markerDate = parseHeatmapDate(markerCell.key)
    if (!markerDate) return
    const monthKey = `${markerDate.year()}-${markerDate.month()}`
    if (monthKey === lastMonth) return
    lastMonth = monthKey
    monthMarkers.push({
      weekIndex,
      year: markerDate.year(),
      month: markerDate.month() + 1,
      label: markerDate.clone().startOf('month').format('MMM'),
    })
  })

  return {
    weeks,
    monthMarkers,
    thresholds,
    startDate: start.format(DATE_FORMAT),
    endDate: end.format(DATE_FORMAT),
  }
}

export function summarizeUsageHeatmap (days, valueKey = 'request_count') {
  const list = Array.isArray(days) ? days : []
  let total = 0
  let activeDays = 0
  let longestStreak = 0
  let runningStreak = 0
  const values = list.map(item => {
    const value = Number(item && item[valueKey])
    return Number.isFinite(value) && value > 0 ? value : 0
  })
  values.forEach(value => {
    total += value
    if (value > 0) {
      activeDays++
      runningStreak++
      if (runningStreak > longestStreak) longestStreak = runningStreak
    } else {
      runningStreak = 0
    }
  })
  let currentStreak = 0
  for (let i = values.length - 1; i >= 0; i--) {
    if (values[i] <= 0) break
    currentStreak++
  }
  return {
    total,
    activeDays,
    currentStreak,
    longestStreak,
  }
}

export function heatmapDayRange (dateKey) {
  const m = parseHeatmapDate(dateKey)
  if (!m) return null
  return {
    start: m.format(DATE_FORMAT),
    end: m.format(DATE_FORMAT),
  }
}
