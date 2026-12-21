import moment from 'moment'
import {
  buildUsageHeatmapCalendar,
  computeHeatmapThresholds,
  getHeatmapDateWindow,
  heatmapLevelOf,
  parseHeatmapDate,
  summarizeUsageHeatmap,
} from '../usageHeatmap'

describe('aiproxy usage heatmap helpers', () => {
  it('builds a rolling 53 week window aligned to Sunday', () => {
    const window = getHeatmapDateWindow('2026-12-25', 53)
    expect(window.endDate).toBe('2026-12-25')
    const start = parseHeatmapDate(window.startDate)
    expect(start.day()).toBe(0)
    expect(start.isAfter(parseHeatmapDate(window.endDate))).toBe(false)
    expect(moment.utc(window.endDate).diff(start, 'weeks')).toBe(52)
  })

  it('builds a 53 x 7 calendar with month markers and levels', () => {
    const window = getHeatmapDateWindow('2026-12-25', 53)
    const days = [
      { date: '2026-12-20', request_count: 1, token_count: 10, success_count: 1, failure_count: 0 },
      { date: '2026-12-21', request_count: 2, token_count: 20, success_count: 2, failure_count: 0 },
      { date: '2026-12-22', request_count: 3, token_count: 30, success_count: 2, failure_count: 1 },
      { date: '2026-12-23', request_count: 10, token_count: 100, success_count: 10, failure_count: 0 },
      { date: '2026-12-24', request_count: 0, token_count: 0, success_count: 0, failure_count: 0 },
    ]
    const calendar = buildUsageHeatmapCalendar(days, {
      ...window,
      weeks: 53,
      valueKey: 'request_count',
      today: '2026-12-25',
    })
    expect(calendar.weeks.length).toBe(53)
    calendar.weeks.forEach(week => expect(week.length).toBe(7))
    expect(calendar.monthMarkers.length).toBeGreaterThan(0)
    const cells = calendar.weeks.flat().filter(Boolean)
    const day23 = cells.find(cell => cell.key === '2026-12-23')
    expect(day23.value).toBe(10)
    expect(day23.level).toBe(4)
    const day20 = cells.find(cell => cell.key === '2026-12-20')
    expect(day20.level).toBeGreaterThan(0)
    expect(day20.level).toBeLessThan(4)
  })

  it('uses quartile thresholds for levels', () => {
    const thresholds = computeHeatmapThresholds([1, 2, 3, 4])
    expect(thresholds).toEqual([1.75, 2.5, 3.25])
    expect(heatmapLevelOf(0, thresholds)).toBe(0)
    expect(heatmapLevelOf(1, thresholds)).toBe(1)
    expect(heatmapLevelOf(2, thresholds)).toBe(2)
    expect(heatmapLevelOf(3, thresholds)).toBe(3)
    expect(heatmapLevelOf(4, thresholds)).toBe(4)
  })

  it('summarizes totals and streaks for the selected metric', () => {
    const days = [
      { date: '2026-12-20', request_count: 2, token_count: 20 },
      { date: '2026-12-21', request_count: 3, token_count: 0 },
      { date: '2026-12-22', request_count: 0, token_count: 50 },
      { date: '2026-12-23', request_count: 4, token_count: 40 },
      { date: '2026-12-24', request_count: 5, token_count: 60 },
    ]
    expect(summarizeUsageHeatmap(days, 'request_count')).toEqual({
      total: 14,
      activeDays: 4,
      currentStreak: 2,
      longestStreak: 2,
    })
    expect(summarizeUsageHeatmap(days, 'token_count')).toEqual({
      total: 170,
      activeDays: 4,
      currentStreak: 3,
      longestStreak: 3,
    })
  })
})
