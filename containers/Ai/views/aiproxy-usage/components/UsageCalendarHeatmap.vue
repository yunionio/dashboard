<template>
  <div class="usage-card heatmap-card">
    <div class="usage-card-header">
      <div class="usage-card-title">{{ $t('aice.aiproxy.usage.heatmap') }}</div>
      <div class="heatmap-controls">
        <span class="heatmap-metric">{{ metricLabel }}</span>
        <a-button class="heatmap-nav-btn" size="small" icon="left" :title="$t('aice.aiproxy.usage.heatmap_prev')" @click="shiftWindow(-1)" />
        <span class="calendar-range">{{ rangeLabel }}</span>
        <a-button class="heatmap-nav-btn" size="small" icon="right" :title="$t('aice.aiproxy.usage.heatmap_next')" :disabled="!canShiftNext" @click="shiftWindow(1)" />
        <a-button v-if="!isLatestWindow" type="link" size="small" @click="$emit('reset-window')">{{ $t('aice.aiproxy.usage.heatmap_latest') }}</a-button>
      </div>
    </div>
    <a-alert v-if="error" type="error" show-icon :message="error">
      <a-button size="small" @click="$emit('retry')">{{ $t('aice.aiproxy.usage.heatmap_retry') }}</a-button>
    </a-alert>
    <div v-if="truncated" class="heatmap-warning">{{ $t('aice.aiproxy.usage.heatmap_truncated') }}</div>
    <a-spin :spinning="loading">
      <div v-if="!hasAnyData" class="usage-empty">{{ $t('aice.aiproxy.usage.no_events') }}</div>
      <template v-else>
        <div class="heatmap-body">
          <div class="heatmap-main">
            <div class="heatmap-calendar-wrap">
              <div class="heatmap-calendar">
                <div class="heatmap-months">
                  <span
                    v-for="marker in calendar.monthMarkers"
                    :key="marker.weekIndex + '-' + marker.month"
                    class="month-label"
                    :style="{ gridColumn: marker.weekIndex + 2 }">{{ marker.label }}</span>
                </div>
                <div class="calendar-grid">
                  <div class="heatmap-weekdays">
                    <span
                      v-for="(label, idx) in weekdayLabels"
                      :key="idx"
                      class="weekday-label">{{ label }}</span>
                  </div>
                  <div
                    v-for="(week, wi) in calendar.weeks"
                    :key="wi"
                    class="calendar-week">
                    <template v-for="(cell, di) in week">
                      <div
                        v-if="cell"
                        :key="cell.key"
                        class="calendar-cell"
                        :class="cellClasses(cell)"
                        :title="cellTitle(cell)"
                        :aria-label="cellTitle(cell)"
                        @mouseenter="onCellEnter(cell, $event)"
                        @mouseleave="onCellLeave"
                        @click="onCellClick(cell, $event)" />
                      <div v-else :key="'placeholder-' + wi + '-' + di" class="calendar-cell is-placeholder" />
                    </template>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="heatmap-side">
            <div class="heatmap-stats">
              <div class="stat-card">
                <div class="stat-label">{{ $t('aice.aiproxy.usage.heatmap_total') }}</div>
                <div class="stat-value">{{ totalText }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">{{ $t('aice.aiproxy.usage.heatmap_active_days') }}</div>
                <div class="stat-value">{{ summary.activeDays }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">{{ $t('aice.aiproxy.usage.heatmap_current_streak') }}</div>
                <div class="stat-value">{{ summary.currentStreak }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">{{ $t('aice.aiproxy.usage.heatmap_longest_streak') }}</div>
                <div class="stat-value">{{ summary.longestStreak }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">{{ $t('aice.aiproxy.usage.heatmap_best_day') }}</div>
                <div class="stat-value">{{ bestDayText }}</div>
                <div class="stat-sub">{{ bestDayDate }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">{{ $t('aice.aiproxy.usage.heatmap_daily_average') }}</div>
                <div class="stat-value">{{ dailyAverageText }}</div>
              </div>
            </div>
            <div class="heatmap-legend">
              <span>{{ $t('aice.aiproxy.usage.heatmap_less') }}</span>
              <i class="legend-cell level-0" />
              <i class="legend-cell level-1" />
              <i class="legend-cell level-2" />
              <i class="legend-cell level-3" />
              <i class="legend-cell level-4" />
              <span>{{ $t('aice.aiproxy.usage.heatmap_more') }}</span>
            </div>
          </div>
        </div>
      </template>
    </a-spin>
    <div v-if="hoverCell" class="heatmap-tooltip" :style="tooltipStyle">
      <div class="tooltip-date">{{ hoverCell.key }}</div>
      <div>{{ metricLabel }}: <b>{{ formatCellValue(hoverCell.value) }}</b></div>
      <div>{{ $t('aice.aiproxy.usage.request_count_short') }}: {{ formatInt(hoverCell.request_count) }}</div>
      <div>{{ $t('aice.aiproxy.usage.token_count') }}: {{ formatInt(hoverCell.token_count) }}</div>
      <div>{{ $t('aice.aiproxy.usage.success_rate_short') }}: {{ formatRate(successRateOf(hoverCell)) }}</div>
    </div>
  </div>
</template>

<script>
import moment from 'moment'
import {
  buildUsageHeatmapCalendar,
  getHeatmapDateWindow,
  summarizeUsageHeatmap,
} from '../utils/usageHeatmap'
import { formatCompact, formatInt, formatRate } from '../utils/usageFormat'

const DATE_FORMAT = 'YYYY-MM-DD'

export default {
  name: 'AiproxyUsageCalendarHeatmap',
  props: {
    loading: {
      type: Boolean,
      default: false,
    },
    error: {
      type: String,
      default: '',
    },
    data: {
      type: Object,
      default: () => ({}),
    },
    filters: {
      type: Object,
      default: () => ({}),
    },
    valueKey: {
      type: String,
      default: 'request_count',
    },
    windowEnd: {
      type: String,
      default: '',
    },
    canShiftNext: {
      type: Boolean,
      default: false,
    },
    isLatestWindow: {
      type: Boolean,
      default: true,
    },
  },
  data () {
    return {
      anchorDate: '',
      hoverCell: null,
      tooltipStyle: {},
    }
  },
  computed: {
    metricLabel () {
      if (this.valueKey === 'token_count') return this.$t('aice.aiproxy.usage.metric_token_count')
      return this.$t('aice.aiproxy.usage.request_count_short')
    },
    days () {
      return (this.data && Array.isArray(this.data.days)) ? this.data.days : []
    },
    hasAnyData () {
      return this.days.some(day => Number(day.request_count) > 0 || Number(day.token_count) > 0)
    },
    truncated () {
      return !!(this.data && this.data.truncated)
    },
    rangeWindow () {
      const window = getHeatmapDateWindow(this.windowEnd || moment().format(DATE_FORMAT), 53)
      return window
    },
    rangeLabel () {
      if (!this.calendar.startDate || !this.calendar.endDate) return ''
      return `${this.calendar.startDate} ~ ${this.calendar.endDate}`
    },
    calendar () {
      return buildUsageHeatmapCalendar(this.days, {
        valueKey: this.valueKey,
        startDate: this.rangeWindow.startDate,
        endDate: this.rangeWindow.endDate,
        weeks: 53,
        today: moment().format(DATE_FORMAT),
      })
    },
    summary () {
      return summarizeUsageHeatmap(this.days, this.valueKey)
    },
    totalText () {
      if (this.valueKey === 'token_count') return formatCompact(this.summary.total)
      return formatInt(this.summary.total)
    },
    bestDay () {
      let best = null
      let bestValue = 0
      this.days.forEach(day => {
        const value = Number(day && day[this.valueKey]) || 0
        if (value > bestValue) {
          bestValue = value
          best = { ...day, value }
        }
      })
      return best
    },
    bestDayText () {
      if (!this.bestDay) return '-'
      return this.formatCellValue(this.bestDay.value)
    },
    bestDayDate () {
      return this.bestDay ? (this.bestDay.date || '-') : '-'
    },
    dailyAverageText () {
      if (!this.summary.activeDays) return '-'
      return this.formatCellValue(Math.round(this.summary.total / this.summary.activeDays))
    },
    weekdayLabels () {
      const base = moment.utc('2026-01-04', DATE_FORMAT, true)
      return Array.from({ length: 7 }, (_, index) => {
        if (![1, 3, 5].includes(index)) return ''
        return base.clone().add(index, 'days').format('dd')
      })
    },
    selectedRange () {
      if (this.filters.range !== 'custom' || !this.filters.start || !this.filters.end) return null
      const start = moment(this.filters.start).format(DATE_FORMAT)
      const end = moment(this.filters.end).format(DATE_FORMAT)
      if (end < start) return null
      return { start, end }
    },
  },
  methods: {
    formatInt,
    formatRate,
    formatCellValue (value) {
      if (this.valueKey === 'token_count') return formatCompact(value)
      return formatInt(value)
    },
    successRateOf (cell) {
      const total = Number(cell.request_count) || 0
      if (!total) return 0
      return (Number(cell.success_count) || 0) / total
    },
    cellClasses (cell) {
      return [
        'level-' + cell.level,
        {
          'is-selected': this.isSelected(cell),
          'is-today': cell.isToday,
        },
      ]
    },
    cellTitle (cell) {
      const value = this.formatCellValue(cell.value)
      return `${cell.key} · ${this.metricLabel} ${value}`
    },
    isSelected (cell) {
      if (!cell || !this.selectedRange) return false
      return cell.key >= this.selectedRange.start && cell.key <= this.selectedRange.end
    },
    onCellEnter (cell, evt) {
      if (!cell) return
      this.hoverCell = {
        key: cell.key,
        value: cell.value,
        request_count: cell.request_count,
        token_count: cell.token_count,
        success_count: cell.success_count,
      }
      const target = evt && evt.currentTarget
      const root = this.$el
      if (target && target.getBoundingClientRect && root && root.getBoundingClientRect) {
        const cellRect = target.getBoundingClientRect()
        const rootRect = root.getBoundingClientRect()
        this.tooltipStyle = {
          left: `${cellRect.left - rootRect.left + cellRect.width / 2}px`,
          top: `${cellRect.top - rootRect.top - 8}px`,
        }
      }
    },
    onCellLeave () {
      this.hoverCell = null
    },
    onCellClick (cell, evt) {
      if (!cell || !cell.key) return
      let startKey = cell.key
      let endKey = cell.key
      if (evt && evt.shiftKey && this.anchorDate) {
        if (this.anchorDate > cell.key) {
          startKey = cell.key
          endKey = this.anchorDate
        } else {
          startKey = this.anchorDate
          endKey = cell.key
        }
      } else {
        this.anchorDate = cell.key
      }
      this.$emit('select-range', {
        range: 'custom',
        start: moment(startKey, DATE_FORMAT).startOf('day').utc().format('YYYY-MM-DDTHH:mm:ss[Z]'),
        end: moment(endKey, DATE_FORMAT).endOf('day').utc().format('YYYY-MM-DDTHH:mm:ss[Z]'),
      })
    },
    shiftWindow (direction) {
      this.$emit('shift-window', direction)
    },
  },
}
</script>

<style lang="less" scoped>
.usage-card {
  position: relative;
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  padding: 12px 16px;
  margin-bottom: 12px;
  min-width: 0;
}
.usage-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}
.usage-card-title {
  font-size: 14px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.85);
}
.heatmap-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.heatmap-metric {
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
.calendar-range {
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
.heatmap-warning {
  margin-bottom: 8px;
  padding: 6px 10px;
  border-radius: 4px;
  background: #fffbe6;
  color: #ad6800;
  font-size: 12px;
}
.heatmap-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 280px;
  gap: 16px;
  align-items: start;
}
.heatmap-main {
  min-width: 0;
}
.heatmap-side {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.heatmap-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.stat-card {
  padding: 8px 10px;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  background: #fafafa;
  min-width: 0;
}
.stat-label {
  color: rgba(0, 0, 0, 0.45);
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.stat-value {
  margin-top: 4px;
  color: rgba(0, 0, 0, 0.85);
  font-size: 18px;
  line-height: 22px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.stat-sub {
  margin-top: 2px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 11px;
  white-space: nowrap;
}
.heatmap-calendar-wrap {
  display: flex;
  overflow-x: auto;
  padding-bottom: 4px;
}
.heatmap-calendar {
  flex: 1;
  min-width: 828px;
}
.heatmap-months {
  display: grid;
  grid-template-columns: 18px repeat(53, minmax(0, 1fr));
  column-gap: 3px;
  height: 18px;
  margin-bottom: 2px;
  overflow: hidden;
}
.month-label {
  grid-row: 1;
  font-size: 10px;
  color: rgba(0, 0, 0, 0.45);
  white-space: nowrap;
}
.calendar-grid {
  display: grid;
  grid-template-columns: 18px repeat(53, minmax(0, 1fr));
  column-gap: 3px;
  width: 100%;
}
.heatmap-weekdays {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.weekday-label {
  flex: 1;
  display: flex;
  align-items: center;
  min-height: 0;
  line-height: 1;
  font-size: 10px;
  color: rgba(0, 0, 0, 0.45);
}
.calendar-week {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.calendar-cell {
  width: 100%;
  aspect-ratio: 1;
  height: auto;
  border-radius: 2px;
  cursor: pointer;
  box-sizing: border-box;
  transition: transform 0.1s;
  &:hover {
    transform: scale(1.25);
    outline: 1px solid #1890ff;
    z-index: 1;
    position: relative;
  }
  &.is-placeholder {
    cursor: default;
    background: transparent;
    &:hover {
      transform: none;
      outline: none;
    }
  }
  &.is-selected {
    border: 1px solid #fa8c16;
  }
  &.is-today {
    box-shadow: 0 0 0 1px #1890ff;
  }
}
.calendar-cell,
.legend-cell {
  &.level-0 { background: #ebedf0; }
  &.level-1 { background: #9be9a8; }
  &.level-2 { background: #40c463; }
  &.level-3 { background: #30a14e; }
  &.level-4 { background: #216e39; }
}
.heatmap-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 6px;
}
.heatmap-legend {
  display: flex;
  align-items: center;
  gap: 3px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 11px;
}
.legend-cell {
  width: 11px;
  height: 11px;
  border-radius: 2px;
  display: inline-block;
}
.heatmap-tooltip {
  position: absolute;
  z-index: 10;
  transform: translate(-50%, -100%);
  pointer-events: none;
  min-width: 150px;
  padding: 8px 10px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.85);
  color: #fff;
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
  .tooltip-date {
    font-weight: 600;
    margin-bottom: 2px;
  }
}
@media (max-width: 1100px) {
  .heatmap-body {
    grid-template-columns: minmax(0, 1fr);
  }
  .heatmap-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
.usage-empty {
  min-height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
</style>
