<template>
  <div>
    <a-alert
      v-if="status === 'revoked'"
      type="error"
      show-icon
      class="mb-3"
      :message="$t('aice.aiproxy.revoked_alert')" />
    <a-alert
      v-else-if="status === 'expired'"
      type="warning"
      show-icon
      class="mb-3"
      :message="$t('aice.aiproxy.expired_alert')" />
    <detail :onManager="onManager" :data="data" :base-info="baseInfo" resource="ai_virtual_keys" />
    <template v-if="quota">
      <a-divider orientation="left">{{ $t('aice.aiproxy.quota_usage') }}</a-divider>
      <div class="px-2 mb-3">
        <a-progress :percent="quotaPct" :status="quotaPct >= 100 ? 'exception' : 'normal'" />
        <div class="mt-1">
          <span class="mr-3">{{ $t('aice.aiproxy.quota_used_label', [formatQuotaAmount(quota.unit, data.quota_used), formatQuotaAmount(quota.unit, data.quota_amount), quotaUnitLabel]) }}</span>
          <span v-if="data.quota_remaining != null" class="mr-3 text-color-help">{{ $t('aice.aiproxy.quota_remaining_label', [formatQuotaAmount(quota.unit, data.quota_remaining)]) }}</span>
          <span v-if="data.quota_reset_at" class="text-color-help">{{ $t('aice.aiproxy.quota_reset_at_label', [formatTime(data.quota_reset_at)]) }}</span>
        </div>
        <div v-if="quotaPct >= 90" class="text-color-help mt-1">{{ $t('aice.aiproxy.quota_low_hint') }}</div>
      </div>
    </template>
  </div>
</template>

<script>
import { hasPermission } from '@/utils/auth'
import { getEnabledTableColumn, getProjectTableColumn, getTimeTableColumn } from '@/utils/common/tableColumn'
import WindowsMixin from '@/mixins/windows'
import {
  getAiproxyCurrentProjectId,
  getAiproxyResourceProjectId,
} from '@Ai/constants/aiproxyResources'
import { openAiRoutingSidepage } from '@Ai/utils/aiproxyRoutingLinkColumns'
import { revealVirtualKey } from '@Ai/utils/aiproxyVirtualKeyApi'
import { normalizeRouteIds, virtualKeyAllowsAllRoutes } from '@Ai/utils/aiproxyVirtualKeyForm'
import {
  extractAiproxyError,
  formatQuotaAmount,
  quotaPercent,
  virtualKeyStatusMeta,
} from '@Ai/utils/aiproxyFormat'
import { fetchAiRoutingNameMap, getAiRoutingDisplayName } from '@Ai/utils/aiRoutingNames'

export default {
  name: 'AiVirtualKeyDetail',
  mixins: [WindowsMixin],
  props: {
    data: { type: Object, required: true },
    onManager: { type: Function, required: true },
  },
  data () {
    return {
      aiRoutingNameMap: {},
      routeNamesSeq: 0,
      revealedSecret: '',
      revealLoading: false,
      revealError: '',
    }
  },
  computed: {
    status () {
      return virtualKeyStatusMeta(this.data).status
    },
    canRevealVirtualKey () {
      return hasPermission({ key: 'ai_virtual_keys_perform_reveal' })
    },
    quota () {
      return this.data.limits && this.data.limits.quota ? this.data.limits.quota : null
    },
    quotaPct () {
      if (!this.quota) return 0
      return quotaPercent(this.data.quota_used, this.data.quota_amount || this.quota.amount)
    },
    quotaUnitLabel () {
      const unit = this.quota && this.quota.unit === 'tokens' ? 'tokens' : 'cost'
      return this.$t(`aice.aiproxy.quota_unit.${unit}`)
    },
    authorizedRouteIds () {
      return this.data.authorized_route_ids || []
    },
    routeProjectId () {
      return getAiproxyResourceProjectId(this.data) || getAiproxyCurrentProjectId(this)
    },
    routeNamesLoadKey () {
      if (this.data.allow_all_routes) return ''
      return `${this.data.id || ''}:${this.routeProjectId}:${this.authorizedRouteIds.join(',')}`
    },
    baseInfo () {
      return [
        getEnabledTableColumn(),
        {
          field: 'lifecycle_status',
          title: this.$t('aice.aiproxy.virtual_key_status.title'),
          slots: {
            default: () => {
              const meta = virtualKeyStatusMeta(this.data)
              return [this.$createElement('a-tag', { props: { color: meta.color } }, [this.$t(meta.labelKey)])]
            },
          },
          formatter: () => {
            const meta = virtualKeyStatusMeta(this.data)
            return this.$t(meta.labelKey)
          },
        },
        {
          field: 'secret',
          title: this.$t('aice.aiproxy.virtual_key_field'),
          slots: {
            default: () => this.renderSecretCell(),
          },
          formatter: () => (this.revealedSecret ? '••••••••' : (this.data.secret_prefix ? `${this.data.secret_prefix}…` : '-')),
        },
        {
          field: 'route_authorization',
          title: this.$t('aice.aiproxy.route_authorization'),
          slots: {
            default: ({ row }) => this.renderRouteAuthorization(row),
          },
          formatter: ({ row }) => {
            if (virtualKeyAllowsAllRoutes(row)) return this.$t('aice.aiproxy.allow_all_routes_short')
            const count = normalizeRouteIds(row.authorized_route_ids).length
            return this.$t('aice.aiproxy.authorized_routes_count', [count])
          },
        },
        {
          field: 'limits.max_tokens_per_request',
          title: this.$t('aice.aiproxy.max_tokens_per_request'),
          formatter: ({ row }) => row.limits?.max_tokens_per_request || '-',
        },
        {
          field: 'limits.requests_per_minute',
          title: this.$t('aice.aiproxy.requests_per_minute'),
          formatter: ({ row }) => row.limits?.requests_per_minute || '-',
        },
        {
          field: 'limits.tokens_per_minute',
          title: this.$t('aice.aiproxy.tokens_per_minute'),
          formatter: ({ row }) => row.limits?.tokens_per_minute || '-',
        },
        {
          field: 'limits.allowed_ai_provider_ids',
          title: this.$t('aice.aiproxy.allowed_ai_provider_ids'),
          formatter: ({ row }) => (row.limits?.allowed_ai_provider_ids || []).join(', ') || '-',
        },
        {
          field: 'last_used_at',
          title: this.$t('aice.aiproxy.last_used_at'),
          formatter: ({ row }) => this.formatTime(row.last_used_at),
        },
        {
          field: 'expires_at',
          title: this.$t('aice.aiproxy.expires_at'),
          formatter: ({ row }) => this.formatTime(row.expires_at),
        },
        {
          field: 'revoked_at',
          title: this.$t('aice.aiproxy.revoked_at'),
          formatter: ({ row }) => this.formatTime(row.revoked_at),
        },
        { field: 'owner_name', title: this.$t('aice.aiproxy.owner') },
        getProjectTableColumn(),
        getTimeTableColumn(),
      ]
    },
  },
  watch: {
    'data.id' (id, prev) {
      if (id !== prev) {
        this.revealedSecret = ''
        this.revealError = ''
      }
    },
    routeNamesLoadKey: {
      immediate: true,
      handler () {
        this.loadAuthorizedRouteNames()
      },
    },
  },
  beforeDestroy () {
    this.revealedSecret = ''
  },
  methods: {
    renderRouteAuthorization (row) {
      if (virtualKeyAllowsAllRoutes(row)) {
        return [<a-tag color="blue">{this.$t('aice.aiproxy.allow_all_routes_short')}</a-tag>]
      }
      const ids = normalizeRouteIds(row.authorized_route_ids)
      const nodes = [<span class="mr-1">{`${this.$t('aice.aiproxy.authorized_routes_count', [ids.length])}:`}</span>]
      ids.forEach((id, idx) => {
        const text = getAiRoutingDisplayName({ ai_routing_id: id }, this.aiRoutingNameMap)
        nodes.push(
          <side-page-trigger
            permission="ai_routings_get"
            onTrigger={() => openAiRoutingSidepage(this, id, { projectId: this.routeProjectId })}>
            {text}
          </side-page-trigger>,
        )
        if (idx !== ids.length - 1) nodes.push(<span class="mx-1">,</span>)
      })
      return nodes
    },
    renderSecretCell () {
      const nodes = []
      if (this.revealedSecret) {
        nodes.push(<span class="secret-value">{this.revealedSecret}</span>)
        nodes.push(<copy class="ml-1" message={this.revealedSecret} />)
      } else {
        nodes.push(<span>{this.data.secret_prefix ? `${this.data.secret_prefix}…` : '-'}</span>)
      }
      if (this.revealError) {
        nodes.push(<span class="text-color-danger ml-2">{this.revealError}</span>)
      }
      if (this.canRevealVirtualKey && this.status !== 'revoked') {
        nodes.push(
          <a-button
            type="link"
            size="small"
            loading={this.revealLoading}
            onClick={() => this.toggleReveal()}>
            {this.revealedSecret ? this.$t('aice.aiproxy.hide_api_key') : this.$t('aice.aiproxy.reveal_api_key')}
          </a-button>,
        )
      }
      return nodes
    },
    toggleReveal () {
      if (this.revealedSecret) {
        this.revealedSecret = ''
        return
      }
      this.handleReveal(true)
    },
    async handleReveal (notify) {
      if (!this.canRevealVirtualKey || !this.data?.id) return ''
      this.revealLoading = true
      this.revealError = ''
      try {
        const entry = await revealVirtualKey(this.data.id)
        this.revealedSecret = entry.secret
        return entry.secret
      } catch (e) {
        this.revealedSecret = ''
        const message = extractAiproxyError(e) || this.$t('aice.aiproxy.reveal_failed')
        this.revealError = message
        if (notify) this.$message.error(message)
        return ''
      } finally {
        this.revealLoading = false
      }
    },
    formatTime (value) {
      return value ? this.$moment(value).format('YYYY-MM-DD HH:mm:ss') : '-'
    },
    formatQuotaAmount,
    async loadAuthorizedRouteNames () {
      const seq = ++this.routeNamesSeq
      const ids = this.data.allow_all_routes ? [] : this.authorizedRouteIds.filter(Boolean)
      if (!ids.length) {
        this.aiRoutingNameMap = {}
        return
      }
      const map = await fetchAiRoutingNameMap(ids, {
        vm: this,
        projectId: this.routeProjectId,
        useCache: false,
      })
      if (seq !== this.routeNamesSeq || this._isDestroyed) return
      this.aiRoutingNameMap = map
    },
  },
}
</script>

<style lang="less" scoped>
.secret-value {
  font-family: SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
  word-break: break-all;
}
</style>
