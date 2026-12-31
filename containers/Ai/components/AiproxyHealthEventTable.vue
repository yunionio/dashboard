<template>
  <div class="aiproxy-health-event-table">
    <page-list
      :list="list"
      :columns="columns"
      :export-data-options="exportDataOptions"
      :show-searchbox="true"
      :show-single-actions="false"
      :group-actions="[]">
      <template v-if="showToolbarDateTime" v-slot:group-actions-prepend>
        <base-select
          v-if="showProviderCredentialFilter"
          v-model="providerCredentialFilterValue"
          class="aiproxy-health-event-credential-select ml-2"
          resource="ai_keys"
          :params="providerCredentialSelectParams"
          filterable
          version="v2"
          option-label-prop="children"
          :select-props="providerCredentialSelectProps"
          @change="onProviderCredentialFilterChange">
          <template #optionLabelTemplate="{ item }">
            <playground-select-option-label
              :prefix="credentialFilterLabel"
              :text="item.name" />
          </template>
        </base-select>
        <date-time
          ref="healthEventDateTime"
          :key="healthEventDateTimeKey"
          class="aiproxy-health-event-date-time ml-2"
          start="start"
          end="end"
          :timeOpts="healthEventTimeOpts"
          :defaultDateMode="healthEventDefaultDateMode"
          :defaultTime="healthEventDefaultTime"
          :disableLocalTime="true"
          :disableLocalTimeSet="true"
          :timeToEnd="false"
          :canSelectTodayAfter="false"
          paramTimeFormatter="custom"
          :timeFormatter="formatHealthEventTime"
          @update:getParams="onHealthEventDateParamsChange"
          @refresh="onHealthEventDateRefresh" />
      </template>
    </page-list>
  </div>
</template>

<script>
import moment from 'moment'
import DateTime from '@/components/DateTime'
import { Manager } from '@/utils/manager'
import ListMixin from '@/mixins/list'
import WindowsMixin from '@/mixins/windows'
import { getTimeTableColumn } from '@/utils/common/tableColumn'
import { getAiproxyResourceScope } from '@Ai/constants/aiproxyResources'
import {
  healthEventColor,
  healthEventTypeLabel,
  reasonClassLabel,
  scopeTypeLabel,
} from '@Ai/utils/aiproxyFormat'
import PlaygroundSelectOptionLabel from '@Ai/sections/ResourcePlayground/PlaygroundSelectOptionLabel'
import {
  buildAiproxyHealthEventFilterOptions,
  defaultAiproxyHealthEventListFilter,
  mergeAiproxyHealthEventQueryParams,
  omittedAiproxyHealthEventFilterKeys,
} from '@Ai/utils/aiproxyHealthEventListFilters'

export default {
  name: 'AiproxyHealthEventTable',
  components: { DateTime, PlaygroundSelectOptionLabel },
  mixins: [WindowsMixin, ListMixin],
  props: {
    id: {
      type: String,
      default: 'AiproxyHealthEventTable',
    },
    params: {
      type: Object,
      default: () => ({}),
    },
    hideScope: {
      type: Boolean,
      default: false,
    },
    /** External time window (e.g. usage analysis); when set, toolbar DateTime is hidden. */
    timeFilters: {
      type: Object,
      default: null,
    },
    refreshKey: {
      type: Number,
      default: 0,
    },
  },
  data () {
    return {
      healthEventTimeFilters: this.resolveInitialTimeFilters(),
      healthEventDateTimeReady: false,
      ignoreHealthEventDateTimeEmit: false,
      healthEventCredentialNameToId: {},
      providerCredentialId: '',
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'ai_health_events',
        filter: defaultAiproxyHealthEventListFilter(),
        filterOptions: buildAiproxyHealthEventFilterOptions(this, {
          omitKeys: omittedAiproxyHealthEventFilterKeys(this.params, { hideScope: this.hideScope }),
        }),
        genParamsCb: params => this.genListFilterParams(params),
        getParams: () => this.getHealthEventDistinctParams(),
      }),
      columns: [],
    }
  },
  computed: {
    showToolbarDateTime () {
      return this.timeFilters == null
    },
    showProviderCredentialFilter () {
      return !!(this.params && this.params.provider_id)
    },
    credentialFilterLabel () {
      return this.$t('aice.aiproxy.observability.credential')
    },
    providerCredentialSelectParams () {
      return {
        ai_provider_id: this.params.provider_id,
        details: true,
        limit: 100,
        scope: getAiproxyResourceScope('ai_keys', this),
      }
    },
    providerCredentialSelectProps () {
      return {
        allowClear: true,
        placeholder: this.$t('common.tips.select', [this.credentialFilterLabel]),
        dropdownClassName: 'oc-select-dropdown',
      }
    },
    providerCredentialFilterValue: {
      get () {
        return this.providerCredentialId || undefined
      },
      set (val) {
        this.providerCredentialId = val || ''
      },
    },
    healthEventTimeOpts () {
      return [
        { key: '1h', label: this.$t('monitor.text00001') },
        { key: '6h', label: this.$t('monitor.text00003') },
        { key: '12h', label: this.$t('monitor.text00003_1') },
        { key: '1d', label: this.$t('monitor.text00004') },
        { key: '7d', label: this.$t('monitor.text00005_1') },
        { key: '1M', label: this.$t('monitor.text00005_2') },
      ]
    },
    healthEventDefaultDateMode () {
      const filters = this.effectiveTimeFilters() || {}
      if (filters.range === 'custom' && moment(filters.start).isValid() && moment(filters.end).isValid()) {
        return 'custom'
      }
      if (this.healthEventTimeOpts.some(item => item.key === filters.range)) {
        return filters.range
      }
      return '1d'
    },
    healthEventDateTimeKey () {
      const filters = this.effectiveTimeFilters() || {}
      if (this.healthEventDefaultDateMode === 'custom') {
        return `custom:${filters.start}:${filters.end}`
      }
      return this.healthEventDefaultDateMode
    },
    healthEventDefaultTime () {
      const filters = this.effectiveTimeFilters() || {}
      if (filters.range === 'custom' && filters.start && filters.end) {
        return {
          start: moment(filters.start),
          end: moment(filters.end),
        }
      }
      return { start: null, end: null }
    },
    exportDataOptions () {
      return {
        downloadType: 'local',
        title: this.$t('aice.aiproxy.health_events'),
        items: this.columns,
      }
    },
  },
  watch: {
    params: {
      deep: true,
      handler (next, prev) {
        const nextProviderId = next?.provider_id || ''
        const prevProviderId = prev?.provider_id || ''
        if (nextProviderId !== prevProviderId) {
          this.providerCredentialId = ''
        }
        this.syncListFilterOptions()
        this.refresh()
      },
    },
    hideScope () {
      this.syncListFilterOptions()
    },
    timeFilters: {
      deep: true,
      handler (val) {
        if (val == null) return
        this.applyExternalTimeFilters(val)
      },
    },
    refreshKey () {
      this.refresh()
    },
  },
  created () {
    this.buildColumns()
    this.list.fetchData()
  },
  mounted () {
    this.$nextTick(() => {
      this.healthEventDateTimeReady = true
    })
  },
  methods: {
    resolveInitialTimeFilters () {
      const base = { range: '1d', start: '', end: '', timezone: '' }
      if (this.timeFilters && typeof this.timeFilters === 'object') {
        return { ...base, ...this.timeFilters }
      }
      return base
    },
    effectiveTimeFilters () {
      return this.timeFilters != null ? this.timeFilters : this.healthEventTimeFilters
    },
    applyExternalTimeFilters (val) {
      this.healthEventTimeFilters = {
        range: '1d',
        start: '',
        end: '',
        timezone: '',
        ...(val || {}),
      }
      this.ignoreHealthEventDateTimeEmit = true
      this.$nextTick(() => {
        this.ignoreHealthEventDateTimeEmit = false
        this.refresh()
      })
    },
    syncListFilterOptions () {
      if (!this.list) return
      this.list.filterOptions = buildAiproxyHealthEventFilterOptions(this, {
        omitKeys: omittedAiproxyHealthEventFilterKeys(this.params, { hideScope: this.hideScope }),
      })
    },
    fixedListBaseParams () {
      const base = { ...(this.params || {}) }
      if (this.showProviderCredentialFilter && this.providerCredentialId) {
        base.scope_type = 'key'
        base.scope_id = this.providerCredentialId
      }
      return base
    },
    onProviderCredentialFilterChange () {
      this.refresh()
    },
    getHealthEventDistinctParams () {
      const base = {
        scope: getAiproxyResourceScope('ai_health_events', this),
        limit: 100,
        details: true,
      }
      const timeQuery = mergeAiproxyHealthEventQueryParams({}, {
        baseParams: this.fixedListBaseParams(),
        timeFilters: this.showToolbarDateTime ? this.healthEventTimeFilters : this.timeFilters,
      })
      return {
        ...base,
        ...this.fixedListBaseParams(),
        ...(timeQuery.since ? { since: timeQuery.since } : {}),
        ...(timeQuery.until ? { until: timeQuery.until } : {}),
      }
    },
    formatHealthEventTime (time) {
      const m = moment(time)
      if (!m.isValid()) return ''
      return m.utc().format('YYYY-MM-DDTHH:mm:ss[Z]')
    },
    buildRelativeHealthEventTimeRange (dateMode) {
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
    sameHealthEventTime (left, right) {
      if (!left || !right) return left === right
      const leftMoment = moment(left)
      const rightMoment = moment(right)
      if (leftMoment.isValid() && rightMoment.isValid()) {
        return leftMoment.valueOf() === rightMoment.valueOf()
      }
      return left === right
    },
    applyHealthEventTimeFilters (patch) {
      const next = { ...this.healthEventTimeFilters, ...patch }
      const changed = !this.sameHealthEventTime(next.start, this.healthEventTimeFilters.start) ||
        !this.sameHealthEventTime(next.end, this.healthEventTimeFilters.end) ||
        next.range !== this.healthEventTimeFilters.range
      this.healthEventTimeFilters = next
      if (changed) this.refresh()
      return changed
    },
    onHealthEventDateParamsChange (params = {}) {
      if (!this.healthEventDateTimeReady || this.ignoreHealthEventDateTimeEmit) return
      const dateMode = (this.$refs.healthEventDateTime && this.$refs.healthEventDateTime.time &&
        this.$refs.healthEventDateTime.time.dateMode) || this.healthEventDefaultDateMode
      const relative = this.buildRelativeHealthEventTimeRange(dateMode)
      if (relative) {
        this.applyHealthEventTimeFilters({ ...relative, range: dateMode })
        return
      }
      const start = params.start || ''
      const end = params.end || ''
      if (!start || !end || start === 'Invalid date' || end === 'Invalid date') return
      this.applyHealthEventTimeFilters({ start, end, range: 'custom' })
    },
    onHealthEventDateRefresh () {
      const dateMode = (this.$refs.healthEventDateTime && this.$refs.healthEventDateTime.time &&
        this.$refs.healthEventDateTime.time.dateMode) || this.healthEventDefaultDateMode
      const relative = this.buildRelativeHealthEventTimeRange(dateMode)
      if (relative) {
        const changed = this.applyHealthEventTimeFilters({ ...relative, range: dateMode })
        if (!changed) this.refresh()
        return
      }
      this.refresh()
    },
    genListFilterParams (params) {
      const timeSource = this.showToolbarDateTime ? this.healthEventTimeFilters : this.timeFilters
      const query = mergeAiproxyHealthEventQueryParams(this.list.filter || {}, {
        baseParams: this.fixedListBaseParams(),
        timeFilters: timeSource,
        nameResolvers: {
          credentialIdForName: name => this.healthEventCredentialNameToId[name],
        },
      })
      return {
        scope: params.scope,
        details: params.details,
        limit: params.limit,
        offset: params.offset,
        ...query,
      }
    },
    refresh () {
      if (this.list) this.list.refresh()
    },
    healthEventReason (row) {
      if (!row) return '-'
      if (row.reason && row.reason !== 'upstream success') return row.reason
      if (row.event_type === 'recovered' || row.reason === 'upstream success') {
        return this.$t('aice.aiproxy.observability.event_reason.recovered')
      }
      if (row.reason_class) return reasonClassLabel(row.reason_class, this)
      return '-'
    },
    buildColumns () {
      const cols = [
        getTimeTableColumn({
          field: 'created_at',
          title: this.$t('aice.aiproxy.observability.time'),
          minWidth: 150,
          vm: this,
        }),
      ]
      if (!this.hideScope) {
        cols.push(
          {
            field: 'scope_type',
            title: this.$t('aice.aiproxy.observability.scope_type'),
            width: 130,
            formatter: ({ row }) => scopeTypeLabel(row.scope_type, this),
          },
          {
            field: 'scope_id',
            title: this.$t('aice.aiproxy.observability.scope'),
            minWidth: 180,
            slots: {
              default: ({ row }) => {
                const label = row.scope_name || row.scope_id || '-'
                let trigger = null
                if (row.scope_id && row.scope_type === 'key') {
                  trigger = (
                    <side-page-trigger permission="ai_keys_get" name="AiKeySidePage" id={row.scope_id} vm={this}>
                      {label}
                    </side-page-trigger>
                  )
                } else if (row.scope_id && row.scope_type === 'provider') {
                  trigger = (
                    <side-page-trigger permission="ai_providers_get" name="AiProviderSidePage" id={row.scope_id} vm={this}>
                      {label}
                    </side-page-trigger>
                  )
                } else if (row.scope_id && row.scope_type === 'model') {
                  trigger = (
                    <side-page-trigger permission="ai_models_get" name="AiModelSidePage" id={row.scope_id} vm={this}>
                      {label}
                    </side-page-trigger>
                  )
                } else if (row.scope_id && (row.scope_type === 'route' || row.scope_type === 'route_strategy')) {
                  trigger = (
                    <side-page-trigger permission="ai_routings_get" name="AiRoutingSidePage" id={row.scope_id} vm={this}>
                      {label}
                    </side-page-trigger>
                  )
                }
                if (!trigger) return [<span>{label}</span>]
                if (label === row.scope_id) return [trigger]
                return [
                  <a-tooltip title={`${this.$t('aice.aiproxy.observability.scope_id')}: ${row.scope_id}`}>
                    {trigger}
                  </a-tooltip>,
                ]
              },
            },
            formatter: ({ row }) => row.scope_name || row.scope_id || '-',
          },
        )
      }
      cols.push(
        {
          field: 'event_type',
          title: this.$t('aice.aiproxy.observability.event_type'),
          minWidth: 170,
          slots: {
            default: ({ row }) => [
              <a-tag color={healthEventColor(row.event_type)}>
                {healthEventTypeLabel(row.event_type, this)}
              </a-tag>,
            ],
          },
          formatter: ({ row }) => healthEventTypeLabel(row.event_type, this),
        },
        {
          field: 'reason_class',
          title: this.$t('aice.aiproxy.observability.reason_class'),
          minWidth: 120,
          formatter: ({ row }) => reasonClassLabel(row.reason_class, this),
        },
        {
          field: 'reason',
          title: this.$t('aice.aiproxy.observability.reason'),
          minWidth: 220,
          showOverflow: 'tooltip',
          formatter: ({ row }) => this.healthEventReason(row),
        },
        {
          field: 'until',
          title: this.$t('aice.aiproxy.observability.until'),
          minWidth: 150,
          formatter: ({ row }) => (row.until ? this.$moment(row.until).format('YYYY-MM-DD HH:mm:ss') : '-'),
        },
        {
          field: 'request_id',
          title: 'Request ID',
          minWidth: 170,
          slots: {
            default: ({ row }) => {
              if (!row.request_id) return <span>-</span>
              return [
                <a onClick={() => this.openRequest(row)}>{row.request_id}</a>,
                <copy class="ml-1" message={row.request_id} />,
              ]
            },
          },
          formatter: ({ row }) => row.request_id || '-',
        },
      )
      if (!this.hideScope) {
        cols.push({
          field: 'project_id',
          title: this.$t('res.project'),
          minWidth: 140,
          formatter: ({ row }) => row.project_name || row.project_id || '-',
        })
      }
      this.columns = cols
    },
    async openRequest (row) {
      if (!row || !row.request_id) return
      try {
        const params = {
          request_id: row.request_id,
          scope: getAiproxyResourceScope('ai_request_records', this),
          limit: 1,
        }
        const createdAt = row.created_at ? new Date(row.created_at) : null
        if (createdAt && !Number.isNaN(createdAt.getTime())) {
          params.since = new Date(createdAt.getTime() - 60 * 60 * 1000).toISOString()
          params.until = new Date(createdAt.getTime() + 60 * 60 * 1000).toISOString()
        }
        const res = await new Manager('ai_request_records').list({ params })
        const body = (res && res.data) || {}
        const rows = Array.isArray(body) ? body : (body.data || body.ai_request_records || [])
        const record = rows[0]
        if (!record) {
          this.$message.warning(this.$t('aice.aiproxy.observability.request_not_found'))
          return
        }
        this.createDialog('AiProxyRequestRecordDetailDialog', { data: record })
      } catch (e) {
        this.$message.warning(this.$t('aice.aiproxy.observability.request_not_found'))
      }
    },
  },
}
</script>

<style lang="less" scoped>
.aiproxy-health-event-credential-select {
  flex-shrink: 0;
  width: 200px;

  ::v-deep .base-select-wrap {
    width: 100%;
  }
}

.aiproxy-health-event-date-time {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
}
</style>
