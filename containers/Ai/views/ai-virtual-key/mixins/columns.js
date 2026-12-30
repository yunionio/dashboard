import {
  getNameDescriptionTableColumn,
  getEnabledTableColumn,
  getProjectTableColumn,
  getTimeTableColumn,
} from '@/utils/common/tableColumn'
import { formatLimitsSummary, virtualKeyStatusMeta } from '@Ai/utils/aiproxyFormat'
import { normalizeRouteIds, virtualKeyAllowsAllRoutes } from '@Ai/utils/aiproxyVirtualKeyForm'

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
      {
        field: 'lifecycle_status',
        title: this.$t('aice.aiproxy.virtual_key_status.title'),
        minWidth: 130,
        slots: {
          default: ({ row }) => {
            const meta = virtualKeyStatusMeta(row)
            return [<a-tag color={meta.color}>{this.$t(meta.labelKey)}</a-tag>]
          },
        },
        formatter: ({ row }) => {
          const meta = virtualKeyStatusMeta(row)
          return this.$t(meta.labelKey)
        },
      },
      {
        field: 'secret_prefix',
        title: this.$t('aice.aiproxy.secret_prefix'),
        minWidth: 160,
        slots: {
          default: ({ row }) => {
            if (!row.secret_prefix) return <span>-</span>
            return [
              <side-page-trigger onTrigger={() => this.handleOpenSidepage(row)}>
                {`${row.secret_prefix}…`}
              </side-page-trigger>,
            ]
          },
        },
        formatter: ({ row }) => (row.secret_prefix ? `${row.secret_prefix}…` : '-'),
      },
      {
        field: 'allow_all_routes',
        title: this.$t('aice.aiproxy.route_authorization'),
        minWidth: 140,
        formatter: ({ row }) => {
          if (virtualKeyAllowsAllRoutes(row)) return this.$t('aice.aiproxy.allow_all_routes_short')
          const count = normalizeRouteIds(row.authorized_route_ids).length
          return this.$t('aice.aiproxy.authorized_routes_count', [count])
        },
        slots: {
          default: ({ row }) => {
            if (virtualKeyAllowsAllRoutes(row)) {
              return [<a-tag color="blue">{this.$t('aice.aiproxy.allow_all_routes_short')}</a-tag>]
            }
            const count = normalizeRouteIds(row.authorized_route_ids).length
            return [<a-tag>{this.$t('aice.aiproxy.authorized_routes_count', [count])}</a-tag>]
          },
        },
      },
      { field: 'owner_name', title: this.$t('aice.aiproxy.owner'), minWidth: 100 },
      {
        field: 'limits',
        title: this.$t('aice.aiproxy.limits'),
        minWidth: 160,
        formatter: ({ row }) => formatLimitsSummary(row.limits),
      },
      {
        field: 'last_used_at',
        title: this.$t('aice.aiproxy.last_used_at'),
        minWidth: 150,
        formatter: ({ row }) => (row.last_used_at ? this.$moment(row.last_used_at).format('YYYY-MM-DD HH:mm:ss') : '-'),
      },
      {
        field: 'expires_at',
        title: this.$t('aice.aiproxy.expires_at'),
        minWidth: 150,
        formatter: ({ row }) => (row.expires_at ? this.$moment(row.expires_at).format('YYYY-MM-DD HH:mm:ss') : '-'),
      },
      getProjectTableColumn(),
      getTimeTableColumn(),
    ]
  },
  methods: {
    handleOpenSidepage (row) {
      this.sidePageTriggerHandle(this, 'AiVirtualKeySidePage', {
        id: row.id,
        resource: 'ai_virtual_keys',
        getParams: this.getParam,
      }, { list: this.list })
    },
  },
}
