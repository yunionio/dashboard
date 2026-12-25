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
    <a-divider orientation="left">{{ $t('aice.aiproxy.endpoint_hint') }}</a-divider>
    <p class="text-color-help mb-2">{{ $t('aice.aiproxy.virtual_key_dual_protocol_hint') }}</p>
    <div class="mb-3">
      <div class="mb-1">{{ $t('aice.aiproxy.access_protocol') }}</div>
      <a-radio-group v-model="accessProtocol" button-style="solid" size="small">
        <a-radio-button value="openai">{{ $t('aice.aiproxy.protocol.openai') }}</a-radio-button>
        <a-radio-button value="anthropic">{{ $t('aice.aiproxy.protocol.anthropic') }}</a-radio-button>
      </a-radio-group>
    </div>
    <aiproxy-client-access-detail
      :protocol="accessProtocol"
      :openai-base-url="openaiBaseUrl"
      :anthropic-base-url="anthropicBaseUrl"
      :openai-endpoint-url="openaiEndpointUrl"
      :anthropic-messages-url="anthropicMessagesUrl"
      :virtual-key="virtualKey"
      :virtual-key-ref="virtualKeyRef"
      model="your-model" />
  </div>
</template>

<script>
import { hasPermission } from '@/utils/auth'
import { getEnabledTableColumn, getProjectTableColumn, getTimeTableColumn } from '@/utils/common/tableColumn'
import AiproxyClientAccessDetail from '@Ai/sections/AiproxyClientAccessDetail'
import {
  buildAnthropicBaseUrl,
  buildAnthropicMessagesUrl,
  buildChatCompletionsUrl,
  buildOpenAIBaseUrl,
  resolveAiproxyBaseUrl,
} from '@Ai/utils/aiproxyEndpoint'
import { revealVirtualKey } from '@Ai/utils/aiproxyVirtualKeyApi'
import {
  extractAiproxyError,
  formatQuotaAmount,
  quotaPercent,
  virtualKeyStatusMeta,
} from '@Ai/utils/aiproxyFormat'

export default {
  name: 'AiVirtualKeyDetail',
  components: { AiproxyClientAccessDetail },
  props: {
    data: { type: Object, required: true },
    onManager: { type: Function, required: true },
  },
  data () {
    return {
      accessProtocol: 'openai',
      endpointBase: '',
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
            if (row.allow_all_routes) return this.$t('aice.aiproxy.allow_all_routes_short')
            const count = (row.authorized_route_ids || []).length
            return count ? this.$t('aice.aiproxy.authorized_routes_count', [count]) : '-'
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
    virtualKey () {
      return this.revealedSecret || '<YOUR_API_KEY>'
    },
    virtualKeyRef () {
      return this.data.name || this.data.id || '<virtual-key>'
    },
    openaiBaseUrl () {
      return this.endpointBase ? buildOpenAIBaseUrl(this.endpointBase) : ''
    },
    anthropicBaseUrl () {
      return this.endpointBase ? buildAnthropicBaseUrl(this.endpointBase) : ''
    },
    openaiEndpointUrl () {
      return this.endpointBase ? buildChatCompletionsUrl(this.endpointBase) : ''
    },
    anthropicMessagesUrl () {
      return this.endpointBase ? buildAnthropicMessagesUrl(this.endpointBase) : ''
    },
  },
  watch: {
    'data.id' (id, prev) {
      if (id !== prev) {
        this.revealedSecret = ''
        this.revealError = ''
      }
    },
  },
  mounted () {
    this.loadEndpoint()
  },
  beforeDestroy () {
    this.revealedSecret = ''
  },
  methods: {
    renderRouteAuthorization (row) {
      if (row.allow_all_routes) {
        return [<a-tag color="blue">{this.$t('aice.aiproxy.allow_all_routes_short')}</a-tag>]
      }
      const ids = row.authorized_route_ids || []
      if (!ids.length) return [<span>-</span>]
      const nodes = [<span class="mr-1">{`${this.$t('aice.aiproxy.authorized_routes_count', [ids.length])}:`}</span>]
      ids.forEach((id, idx) => {
        nodes.push(
          <side-page-trigger permission="ai_routings_get" name="AiRoutingSidePage" id={id} vm={this}>
            {id}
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
    async loadEndpoint () {
      try {
        this.endpointBase = await resolveAiproxyBaseUrl(this)
      } catch (e) {
        this.endpointBase = ''
      }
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
