import {
  getNameDescriptionTableColumn,
  getEnabledTableColumn,
  getProjectTableColumn,
  getTimeTableColumn,
} from '@/utils/common/tableColumn'
import { getAiProviderLinkColumn } from '@Ai/utils/aiproxyLlmLinkColumns'
import { credentialSourceLabel, keyHealthStatusMeta } from '@Ai/utils/aiproxyFormat'

export function getAiKeyHealthColumns (vm) {
  return [
    {
      field: 'health_status',
      title: vm.$t('aice.aiproxy.health_status.title'),
      width: 130,
      slots: {
        default: ({ row }) => {
          const meta = keyHealthStatusMeta(row)
          return [vm.$createElement('a-tag', { props: { color: meta.color } }, [vm.$t(meta.labelKey)])]
        },
      },
      formatter: ({ row }) => {
        const meta = keyHealthStatusMeta(row)
        return vm.$t(meta.labelKey)
      },
    },
    {
      field: 'cooldown_until',
      title: vm.$t('aice.aiproxy.cooldown_until'),
      minWidth: 160,
      formatter: ({ row }) => {
        if (!row.cooldown_until) return '-'
        if (vm && typeof vm.$moment === 'function') {
          return vm.$moment(row.cooldown_until).format('YYYY-MM-DD HH:mm:ss')
        }
        return row.cooldown_until
      },
    },
    {
      field: 'last_error',
      title: vm.$t('aice.aiproxy.health_error'),
      minWidth: 180,
      showOverflow: 'tooltip',
      formatter: ({ row }) => {
        if (!row.last_error) return '-'
        return row.last_status_code ? `HTTP ${row.last_status_code}: ${row.last_error}` : row.last_error
      },
    },
  ]
}

export function getAiKeySourceColumn (vm) {
  return {
    field: 'source',
    title: vm.$t('aice.aiproxy.credential_source.title'),
    minWidth: 130,
    formatter: ({ row }) => credentialSourceLabel(row.source || 'manual', vm),
  }
}

export function getAiKeyModelRestrictionsSummary (row = {}) {
  const allowed = row.allowed_model_keys || []
  const blocked = row.blocked_model_keys || []
  const parts = []
  if (allowed.length) parts.push(`+${allowed.length}`)
  if (blocked.length) parts.push(`-${blocked.length}`)
  return parts.length ? parts.join(' ') : '-'
}

export default {
  created () {
    this.columns = [
      getNameDescriptionTableColumn({
        onManager: this.onManager,
        hideField: true,
        slotCallback: row => (
          <side-page-trigger onTrigger={() => this.handleOpenSidepage(row)}>{row.name}</side-page-trigger>
        ),
      }),
      getEnabledTableColumn(),
      ...getAiKeyHealthColumns(this),
      getAiProviderLinkColumn(this),
      {
        field: 'priority',
        title: this.$t('aice.aiproxy.credential_priority'),
        minWidth: 210,
        formatter: ({ row }) => (row.priority || 100),
      },
      {
        field: 'weight',
        title: this.$t('aice.aiproxy.credential_weight'),
        minWidth: 230,
        formatter: ({ row }) => (row.weight || 1),
      },
      {
        field: 'model_restrictions',
        title: this.$t('aice.aiproxy.model_restrictions'),
        minWidth: 160,
        formatter: ({ row }) => getAiKeyModelRestrictionsSummary(row),
      },
      getAiKeySourceColumn(this),
      getProjectTableColumn(),
      getTimeTableColumn(),
    ]
  },
  methods: {
    handleOpenSidepage (row) {
      this.sidePageTriggerHandle(this, 'AiKeySidePage', {
        id: row.id,
        resource: 'ai_keys',
        getParams: this.getParam,
      }, { list: this.list })
    },
  },
}
