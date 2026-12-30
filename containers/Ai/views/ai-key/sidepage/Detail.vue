<template>
  <detail :onManager="onManager" :data="data" :base-info="baseInfo" resource="ai_keys" />
</template>

<script>
import AiproxyProviderLinkDetailMixin from '@Ai/mixins/aiproxyProviderLinkDetailMixin'
import { getAiProviderDetailField } from '@Ai/utils/aiproxyLlmLinkColumns'
import { getEnabledTableColumn, getProjectTableColumn, getTimeTableColumn } from '@/utils/common/tableColumn'
import { hasPermission } from '@/utils/auth'
import { revealAiKey } from '@Ai/utils/aiproxyKeyApi'
import { credentialSourceLabel, extractAiproxyError, keyHealthStatusMeta } from '@Ai/utils/aiproxyFormat'

export default {
  name: 'AiKeyDetail',
  mixins: [AiproxyProviderLinkDetailMixin],
  props: {
    data: { type: Object, required: true },
    onManager: { type: Function, required: true },
  },
  data () {
    return {
      revealedSecret: '',
      revealLoading: false,
      revealError: '',
    }
  },
  computed: {
    canRevealKey () {
      return hasPermission({ key: 'ai_keys_perform_reveal' })
    },
    baseInfo () {
      return [
        getEnabledTableColumn(),
        {
          field: 'health_status',
          title: this.$t('aice.aiproxy.health_status.title'),
          slots: {
            default: ({ row }) => {
              const meta = keyHealthStatusMeta(row)
              return [this.$createElement('a-tag', { props: { color: meta.color } }, [this.$t(meta.labelKey)])]
            },
          },
          formatter: ({ row }) => {
            const meta = keyHealthStatusMeta(row)
            return this.$t(meta.labelKey)
          },
        },
        getAiProviderDetailField(this, {
          providerName: this.aiProviderDetailName,
          providerKey: this.aiProviderDetailKey,
        }),
        {
          field: 'priority',
          title: this.$t('aice.aiproxy.credential_priority'),
          formatter: ({ row }) => (row.priority || 100),
        },
        {
          field: 'weight',
          title: this.$t('aice.aiproxy.credential_weight'),
          formatter: ({ row }) => (row.weight || 1),
        },
        {
          field: 'source',
          title: this.$t('aice.aiproxy.credential_source.title'),
          formatter: ({ row }) => credentialSourceLabel(row.source || 'manual', this),
        },
        {
          field: 'secret',
          title: this.$t('aice.aiproxy.secret'),
          slots: {
            default: () => this.renderSecretCell(),
          },
          formatter: () => (this.revealedSecret ? '••••••••' : '-'),
        },
        {
          field: 'allowed_model_keys',
          title: this.$t('aice.aiproxy.allowed_model_keys'),
          formatter: ({ row }) => (row.allowed_model_keys || []).join(', ') || '-',
        },
        {
          field: 'blocked_model_keys',
          title: this.$t('aice.aiproxy.blocked_model_keys'),
          formatter: ({ row }) => (row.blocked_model_keys || []).join(', ') || '-',
        },
        {
          field: 'health_reason_class',
          title: this.$t('aice.aiproxy.health_reason_class'),
          formatter: ({ row }) => row.health_reason_class || '-',
        },
        {
          field: 'consecutive_failures',
          title: this.$t('aice.aiproxy.consecutive_failures'),
          formatter: ({ row }) => row.consecutive_failures || 0,
        },
        {
          field: 'cooldown_until',
          title: this.$t('aice.aiproxy.cooldown_until'),
          formatter: ({ row }) => this.formatTime(row.cooldown_until),
        },
        {
          field: 'last_status_code',
          title: this.$t('aice.aiproxy.last_status_code'),
          formatter: ({ row }) => row.last_status_code || '-',
        },
        {
          field: 'last_error',
          title: this.$t('aice.aiproxy.last_error'),
          slots: {
            default: ({ row }) => {
              if (!row.last_error) return <span>-</span>
              return [
                <span class="text-truncate d-inline-block align-middle" style="max-width: 280px" title={row.last_error}>{row.last_error}</span>,
                <copy class="ml-1" message={row.last_error} />,
              ]
            },
          },
          formatter: ({ row }) => {
            if (!row.last_error) return '-'
            return row.last_status_code ? `HTTP ${row.last_status_code}: ${row.last_error}` : row.last_error
          },
        },
        {
          field: 'last_success_at',
          title: this.$t('aice.aiproxy.last_success_at'),
          formatter: ({ row }) => this.formatTime(row.last_success_at),
        },
        {
          field: 'last_failure_at',
          title: this.$t('aice.aiproxy.last_failure_at'),
          formatter: ({ row }) => this.formatTime(row.last_failure_at),
        },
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
  },
  beforeDestroy () {
    this.revealedSecret = ''
  },
  methods: {
    renderSecretCell () {
      const nodes = []
      if (this.revealedSecret) {
        nodes.push(<span class="secret-value">{this.revealedSecret}</span>)
        nodes.push(<copy class="ml-1" message={this.revealedSecret} />)
      } else {
        nodes.push(<span>••••••••</span>)
      }
      if (this.revealError) {
        nodes.push(<span class="text-color-danger ml-2">{this.revealError}</span>)
      }
      if (this.canRevealKey) {
        nodes.push(
          <a-button
            type="link"
            size="small"
            loading={this.revealLoading}
            onClick={() => this.toggleReveal()}>
            {this.revealedSecret ? this.$t('aice.aiproxy.hide_credential_secret') : this.$t('aice.aiproxy.reveal_credential_secret')}
          </a-button>,
        )
      }
      return nodes
    },
    toggleReveal () {
      if (this.revealedSecret) {
        this.revealedSecret = ''
        this.revealError = ''
        return
      }
      this.handleReveal()
    },
    async handleReveal () {
      if (!this.canRevealKey || !this.data?.id) return ''
      this.revealLoading = true
      this.revealError = ''
      try {
        const entry = await revealAiKey(this.data.id)
        this.revealedSecret = entry.secret
        return entry.secret
      } catch (e) {
        this.revealedSecret = ''
        const message = extractAiproxyError(e) || this.$t('aice.aiproxy.reveal_credential_failed')
        this.revealError = message
        if (this.$message && typeof this.$message.error === 'function') {
          this.$message.error(message)
        }
        return ''
      } finally {
        this.revealLoading = false
      }
    },
    formatTime (value) {
      return value ? this.$moment(value).format('YYYY-MM-DD HH:mm:ss') : '-'
    },
  },
}
</script>
