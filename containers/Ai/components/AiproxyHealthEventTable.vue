<template>
  <page-list
    :list="list"
    :columns="columns"
    :show-searchbox="false"
    :show-single-actions="false"
    :group-actions="[]" />
</template>

<script>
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

export default {
  name: 'AiproxyHealthEventTable',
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
  },
  data () {
    return {
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'ai_health_events',
        getParams: () => ({
          ...(this.params || {}),
          scope: getAiproxyResourceScope('ai_health_events', this),
          limit: 100,
          details: true,
        }),
      }),
      columns: [],
    }
  },
  watch: {
    params: {
      deep: true,
      handler () {
        this.refresh()
      },
    },
  },
  created () {
    this.buildColumns()
    this.list.fetchData()
  },
  methods: {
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
