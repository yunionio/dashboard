<template>
  <div class="usage-toolbar">
    <div class="toolbar-row">
      <date-time
        ref="dateTime"
        :key="dateTimeKey"
        class="usage-date-time"
        start="start"
        end="end"
        :timeOpts="timeOpts"
        :defaultDateMode="defaultDateMode"
        :defaultTime="defaultTime"
        :disableLocalTime="true"
        :disableLocalTimeSet="true"
        :timeToEnd="false"
        :canSelectTodayAfter="false"
        paramTimeFormatter="custom"
        :timeFormatter="formatUsageTime"
        @update:getParams="onDateParamsChange" />
      <div class="toolbar-spacer" />
      <a-button
        v-if="!timeOnly && hasActiveFilters"
        type="link"
        size="small"
        class="reset-btn"
        @click="onReset">{{ $t('aice.aiproxy.observability.reset') }}</a-button>
      <a-button
        :loading="loading"
        icon="sync"
        size="small"
        :title="$t('aice.aiproxy.usage.range')"
        @click="onRefreshClick" />
    </div>
    <div v-if="!timeOnly" class="toolbar-row toolbar-filters">
      <div class="filter-item">
        <span class="filter-label">{{ $t('aice.aiproxy.usage.api_key') }}</span>
        <a-select
          :value="filters.api_key_id || undefined"
          allow-clear
          show-search
          option-filter-prop="label"
          :loading="optionsLoading"
          :placeholder="$t('common.tips.select', [$t('aice.aiproxy.usage.api_key')])"
          style="width: 180px"
          @change="value => updateField('api_key_id', value || '')">
          <a-select-option
            v-for="item in apiKeyOptions"
            :key="item.value"
            :value="item.value"
            :label="item.label">{{ item.label }}</a-select-option>
        </a-select>
      </div>
      <div class="filter-item">
        <span class="filter-label">{{ $t('aice.aiproxy.usage.provider') }}</span>
        <a-select
          :value="filters.provider || undefined"
          allow-clear
          show-search
          option-filter-prop="label"
          :loading="optionsLoading"
          :placeholder="$t('common.tips.select', [$t('aice.aiproxy.usage.provider')])"
          style="width: 150px"
          @change="value => updateField('provider', value || '')">
          <a-select-option
            v-for="item in providerSelectOptions"
            :key="item.value"
            :value="item.value"
            :label="item.label">{{ item.label }}</a-select-option>
        </a-select>
      </div>
      <div class="filter-item">
        <span class="filter-label">{{ $t('aice.aiproxy.usage.model') }}</span>
        <a-select
          :value="filters.model || undefined"
          allow-clear
          show-search
          option-filter-prop="label"
          :loading="optionsLoading"
          :placeholder="$t('common.tips.select', [$t('aice.aiproxy.usage.model')])"
          style="width: 190px"
          @change="value => updateField('model', value || '')">
          <a-select-option
            v-for="item in modelOptions"
            :key="item"
            :value="item"
            :label="item">{{ item }}</a-select-option>
        </a-select>
      </div>
      <div class="filter-item">
        <span class="filter-label">{{ $t('aice.aiproxy.usage.source') }}</span>
        <a-select
          :value="filters.source || undefined"
          allow-clear
          show-search
          option-filter-prop="label"
          :loading="optionsLoading"
          :placeholder="$t('common.tips.select', [$t('aice.aiproxy.usage.source')])"
          style="width: 180px"
          @change="value => updateField('source', value || '')">
          <a-select-option
            v-for="item in sourceOptions"
            :key="item"
            :value="item"
            :label="item">{{ item }}</a-select-option>
        </a-select>
      </div>
      <div class="filter-item">
        <span class="filter-label">{{ $t('aice.aiproxy.usage.result') }}</span>
        <a-select
          :value="filters.result || ''"
          style="width: 100px"
          @change="value => updateField('result', value || '')">
          <a-select-option
            v-for="item in resultOptions"
            :key="item.value"
            :value="item.value">{{ item.label }}</a-select-option>
        </a-select>
      </div>
    </div>
  </div>
</template>

<script>
import moment from 'moment'
import DateTime from '@/components/DateTime'
import {
  DEFAULT_USAGE_RANGE,
  USAGE_RANGE_OPTIONS,
  USAGE_RESULT_OPTIONS,
  buildDefaultFilters,
  buildUsageQueryParams,
} from '../constants'
import { UNATTRIBUTED_PROVIDER_ID } from '../utils/usageFormat'

export default {
  name: 'AiproxyUsageToolbar',
  components: { DateTime },
  props: {
    filters: {
      type: Object,
      required: true,
    },
    loading: {
      type: Boolean,
      default: false,
    },
    timeOnly: {
      type: Boolean,
      default: false,
    },
  },
  data () {
    return {
      manager: null,
      optionsLoading: false,
      apiKeyOptions: [],
      providerOptions: [],
      modelOptions: [],
      sourceOptions: [],
      dateTimeReady: false,
      ignoreDateTimeEmit: false,
    }
  },
  computed: {
    timeOpts () {
      return USAGE_RANGE_OPTIONS.map(item => ({
        key: item.value,
        label: this.$t(item.labelKey),
      }))
    },
    resultOptions () {
      return USAGE_RESULT_OPTIONS.map(item => ({
        value: item.value,
        label: this.$t(item.labelKey),
      }))
    },
    defaultDateMode () {
      if (this.filters.range === 'custom' && moment(this.filters.start).isValid() && moment(this.filters.end).isValid()) {
        return 'custom'
      }
      if (USAGE_RANGE_OPTIONS.some(item => item.value === this.filters.range)) {
        return this.filters.range
      }
      return DEFAULT_USAGE_RANGE
    },
    dateTimeKey () {
      if (this.defaultDateMode === 'custom') {
        return `custom:${this.filters.start}:${this.filters.end}`
      }
      return this.defaultDateMode
    },
    defaultTime () {
      if (this.filters.range === 'custom' && this.filters.start && this.filters.end) {
        return {
          start: moment(this.filters.start),
          end: moment(this.filters.end),
        }
      }
      return { start: null, end: null }
    },
    hasActiveFilters () {
      const keys = ['api_key_id', 'model', 'provider', 'source', 'result', 'auth_index']
      return keys.some(key => !!this.filters[key])
    },
    providerSelectOptions () {
      return this.providerOptions.map(item => ({
        value: item,
        label: item === UNATTRIBUTED_PROVIDER_ID
          ? this.$t('aice.aiproxy.usage.provider_unattributed')
          : item,
      }))
    },
  },
  watch: {
    dateTimeKey () {
      this.ignoreDateTimeEmit = true
      this.$nextTick(() => {
        this.ignoreDateTimeEmit = false
      })
    },
    timeOnly (value) {
      if (!value) this.loadOptions()
    },
  },
  created () {
    this.manager = new this.$Manager('ai_proxy_usage', 'v2')
    if (!this.timeOnly) this.loadOptions()
  },
  mounted () {
    // DateTime emits its initial update:getParams during created; the page
    // already loads once on mount, so only react to user interactions.
    this.$nextTick(() => {
      this.dateTimeReady = true
    })
  },
  beforeDestroy () {
    this.manager = null
  },
  methods: {
    emitFilters (patch) {
      this.$emit('update:filters', { ...this.filters, ...patch })
    },
    updateField (key, value) {
      this.emitFilters({ [key]: value })
    },
    onReset () {
      this.$emit('update:filters', buildDefaultFilters())
    },
    formatUsageTime (time) {
      const m = moment(time)
      if (!m.isValid()) return ''
      return m.utc().format('YYYY-MM-DDTHH:mm:ss[Z]')
    },
    buildRelativeTimeRange (dateMode) {
      const matched = /^(\d+)(h|d|M)$/.exec(dateMode)
      if (!matched) return null
      const amount = parseInt(matched[1], 10)
      const unitMap = { h: 'hours', d: 'days', M: 'months' }
      const end = moment()
      const start = moment().subtract(amount, unitMap[matched[2]])
      return {
        start: start.utc().format('YYYY-MM-DDTHH:mm:ss[Z]'),
        end: end.utc().format('YYYY-MM-DDTHH:mm:ss[Z]'),
      }
    },
    sameTime (left, right) {
      if (!left || !right) return left === right
      const leftMoment = moment(left)
      const rightMoment = moment(right)
      if (leftMoment.isValid() && rightMoment.isValid()) {
        return leftMoment.valueOf() === rightMoment.valueOf()
      }
      return left === right
    },
    emitTimeFilters ({ start, end, range }) {
      if (!start || !end || start === 'Invalid date' || end === 'Invalid date') return false
      if (this.sameTime(start, this.filters.start) && this.sameTime(end, this.filters.end) && range === this.filters.range) {
        return false
      }
      this.emitFilters({ start, end, range })
      return true
    },
    onDateParamsChange (params = {}) {
      if (!this.dateTimeReady || this.ignoreDateTimeEmit) return
      const dateMode = (this.$refs.dateTime && this.$refs.dateTime.time && this.$refs.dateTime.time.dateMode) || this.defaultDateMode
      const relative = this.buildRelativeTimeRange(dateMode)
      if (relative) {
        this.emitTimeFilters({ ...relative, range: dateMode })
        return
      }
      this.emitTimeFilters({
        start: params.start || '',
        end: params.end || '',
        range: 'custom',
      })
    },
    onRefreshClick () {
      const dateMode = (this.$refs.dateTime && this.$refs.dateTime.time && this.$refs.dateTime.time.dateMode) || this.defaultDateMode
      const relative = this.buildRelativeTimeRange(dateMode)
      if (relative) {
        const changed = this.emitTimeFilters({ ...relative, range: dateMode })
        if (!changed) this.$emit('refresh')
        return
      }
      this.$emit('refresh')
    },
    async loadOptions () {
      if (!this.manager || this.timeOnly) return
      this.optionsLoading = true
      const baseFilters = {
        ...this.filters,
        api_key_id: '',
        api_key_label: '',
        model: '',
        provider: '',
        source: '',
        result: '',
        auth_index: '',
      }
      const scope = this.$store.getters.scope
      const params = buildUsageQueryParams(baseFilters, {}, scope)
      const getDistinct = field => this.manager.getSpecific({
        id: 'events',
        spec: 'distinct-field',
        params: {
          ...params,
          scope,
          field,
          $t: `usage-distinct-${field}`,
        },
      }).then(res => (res && res.data && res.data[field]) || []).catch(() => [])
      const [keyRes, provider, model, source] = await Promise.all([
        this.manager.get({ id: 'api-keys-options', params }).then(res => (res && res.data) || {}).catch(() => ({})),
        getDistinct('provider'),
        getDistinct('model'),
        getDistinct('source'),
      ])
      const keyMap = {}
      ;[].concat(keyRes.overview || [], keyRes.analysis || []).forEach(item => {
        if (!item || !item.id) return
        keyMap[item.id] = item.name || item.label || item.display_key || item.id
      })
      this.apiKeyOptions = Object.keys(keyMap).sort().map(id => ({ value: id, label: keyMap[id] }))
      this.providerOptions = provider
      this.modelOptions = model
      this.sourceOptions = source
      this.optionsLoading = false
    },
  },
}
</script>

<style lang="less" scoped>
.usage-toolbar {
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  padding: 10px 12px;
  margin-bottom: 12px;
}
.toolbar-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.toolbar-filters {
  margin-top: 8px;
}
.usage-date-time {
  max-width: 100%;
  overflow-x: auto;
}
.toolbar-spacer {
  flex: 1;
}
.filter-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.filter-label {
  color: rgba(0, 0, 0, 0.65);
  font-size: 12px;
  white-space: nowrap;
}
.reset-btn {
  padding: 0 4px;
}
</style>
