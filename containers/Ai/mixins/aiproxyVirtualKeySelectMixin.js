import { getAiproxyVirtualKeySelectParams } from '@Ai/constants/aiproxyResources'
import { hasPermission } from '@/utils/auth'
import { isPlaceholderApiKey } from '@Ai/utils/aiproxyEndpoint'
import { revealVirtualKey } from '@Ai/utils/aiproxyVirtualKeyApi'
import { extractAiproxyError } from '@Ai/utils/aiproxyFormat'

/** Shared virtual key selector: selecting a key automatically fetches its secret. */
export default {
  data () {
    return {
      selectedVirtualKeyId: '',
      selectedVirtualKey: '',
      virtualKeyExtraOpts: [],
      virtualKeyLoading: false,
      virtualKeyRevealError: '',
      // Pending secret request, so consumers can await the auto-fetch.
      virtualKeyFetchPromise: null,
      virtualKeyRequestSeq: 0,
    }
  },
  computed: {
    /**
     * Resource used to scope virtual-key listing (usually deployment/routing).
     * Access panels expose `data`; playground can override with `virtualKeyOwner`.
     */
    virtualKeyOwnerSource () {
      return this.virtualKeyOwner || this.data || null
    },
    virtualKeySelectParams () {
      return getAiproxyVirtualKeySelectParams(this, { enabled: true, limit: 100 }, this.virtualKeyOwnerSource)
    },
    canRevealVirtualKey () {
      return hasPermission({ key: 'ai_virtual_keys_perform_reveal' })
    },
    selectedVirtualKeyKnown () {
      return !!this.selectedVirtualKey && !isPlaceholderApiKey(`Bearer ${this.selectedVirtualKey}`)
    },
    hasConfiguredApiKey () {
      return this.selectedVirtualKeyKnown
    },
    selectedVirtualKeyRef () {
      if (this.selectedVirtualKeyId) return this.selectedVirtualKeyId
      return '<virtual-key>'
    },
  },
  methods: {
    resolveVirtualKeyId (id) {
      if (!id) return ''
      if (typeof id === 'object') return String(id.key || id.id || '').trim()
      return String(id).trim()
    },
    clearVirtualKeySelection () {
      this.virtualKeyRequestSeq += 1
      this.selectedVirtualKeyId = ''
      this.selectedVirtualKey = ''
      this.virtualKeyExtraOpts = []
      this.virtualKeyRevealError = ''
      this.virtualKeyFetchPromise = null
      this.virtualKeyLoading = false
    },
    onVirtualKeyChange (id) {
      const virtualKeyId = this.resolveVirtualKeyId(id)
      this.virtualKeyRequestSeq += 1
      this.selectedVirtualKeyId = virtualKeyId
      this.selectedVirtualKey = ''
      this.virtualKeyExtraOpts = []
      this.virtualKeyRevealError = ''
      this.virtualKeyFetchPromise = null
      this.virtualKeyLoading = false
      if (!virtualKeyId) {
        this.clearVirtualKeySelection()
        return Promise.resolve('')
      }
      return this.fetchVirtualKeySecret(virtualKeyId)
    },
    async fetchVirtualKeySecret (id) {
      const virtualKeyId = this.resolveVirtualKeyId(id)
      if (!virtualKeyId) {
        this.selectedVirtualKey = ''
        this.virtualKeyRevealError = ''
        this.virtualKeyFetchPromise = null
        return ''
      }
      if (!this.canRevealVirtualKey) {
        this.selectedVirtualKey = ''
        this.virtualKeyRevealError = this.$t('aice.aiproxy.virtual_key_unavailable_hint')
        return ''
      }
      const seq = ++this.virtualKeyRequestSeq
      this.virtualKeyLoading = true
      this.selectedVirtualKey = ''
      this.virtualKeyRevealError = ''
      const task = Promise.resolve().then(async () => {
        try {
          const entry = await revealVirtualKey(virtualKeyId)
          if (seq !== this.virtualKeyRequestSeq) return ''
          this.selectedVirtualKey = entry.secret
          this.virtualKeyExtraOpts = entry.name
            ? [{ id: virtualKeyId, name: entry.name }]
            : []
          return entry.secret
        } catch (e) {
          if (seq === this.virtualKeyRequestSeq) {
            this.selectedVirtualKey = ''
            this.virtualKeyRevealError = extractAiproxyError(e) || this.$t('aice.aiproxy.reveal_failed')
          }
          return ''
        } finally {
          if (seq === this.virtualKeyRequestSeq) {
            this.virtualKeyLoading = false
            this.virtualKeyFetchPromise = null
          }
        }
      })
      this.virtualKeyFetchPromise = task
      return task
    },
  },
}
