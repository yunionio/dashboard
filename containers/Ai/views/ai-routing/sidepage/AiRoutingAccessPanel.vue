<template>
  <div class="ai-routing-access-panel">
    <section class="access-section access-section--setup">
      <div v-if="chatProtocolAvailable" class="access-lrow">
        <div class="access-lrow-label">{{ $t('aice.aiproxy.access_protocol') }}</div>
        <div class="access-lrow-body">
          <a-radio-group
            v-model="activeProtocol">
            <a-radio-button value="openai">
              {{ $t('aice.aiproxy.protocol.openai') }}
            </a-radio-button>
            <a-radio-button value="anthropic">
              {{ $t('aice.aiproxy.protocol.anthropic') }}
            </a-radio-button>
          </a-radio-group>
        </div>
      </div>
      <p v-if="chatProtocolAvailable" class="access-lrow-hint">{{ $t('aice.aiproxy.access_protocol_hint') }}</p>

      <div class="access-lrow">
        <div class="access-lrow-label">{{ $t('aice.llm_deployment.aiproxy_access_select_vk') }}</div>
        <div class="access-lrow-body">
          <div class="access-vk-toolbar d-flex align-items-center">
            <base-select
              v-model="selectedVirtualKeyId"
              resource="ai_virtual_keys"
              :params="virtualKeySelectParams"
              :mapper="virtualKeySelectMapper"
              :extra-opts="virtualKeyExtraOpts"
              filterable
              version="v2"
              allow-clear
              class="virtual-key-select"
              :select-props="{ placeholder: $t('common.select'), loading: virtualKeyLoading }"
              @change="onVirtualKeyChange" />
            <a-button
              type="link"
              size="small"
              class="ml-2 flex-shrink-0"
              @click="openQuickTest">
              {{ $t('aice.aiproxy.route_test.tab') }}
            </a-button>
          </div>
          <div v-if="virtualKeyRevealError" class="text-color-danger mt-1">{{ virtualKeyRevealError }}</div>
        </div>
      </div>
      <p class="access-lrow-hint">{{ $t('aice.aiproxy.routing_access_hint') }}</p>
    </section>

    <aiproxy-client-access-detail
      class="routing-access-detail"
      :protocol="activeProtocol"
      :openai-base-url="openaiBaseUrl"
      :anthropic-base-url="anthropicBaseUrl"
      :openai-endpoint-url="endpointUrl"
      :anthropic-messages-url="anthropicMessagesUrl"
      :virtual-key="selectedVirtualKey || '<YOUR_API_KEY>'"
      :virtual-key-ref="selectedVirtualKeyRef"
      :model="displayModel"
      :provider-key="providerKey"
      :client-model-options="clientModelOptions"
      :category="selectedModelCategory"
      :routing="data"
      :routing-ref="data.name || data.id" />
  </div>
</template>

<script>
import { Manager } from '@/utils/manager'
import WindowsMixin from '@/mixins/windows'
import { getAiproxyResourceScope, getAiproxyVirtualKeySelectParams } from '@Ai/constants/aiproxyResources'
import { filterVirtualKeysForRouting } from '@Ai/utils/aiproxyVirtualKeyForm'
import AiproxyVirtualKeySelectMixin from '@Ai/mixins/aiproxyVirtualKeySelectMixin'
import AiproxyClientAccessDetail from '@Ai/sections/AiproxyClientAccessDetail'
import { fetchRoutingClientModelOptions } from '@Ai/utils/aiproxyClientModelId'
import {
  buildOpenAIEndpointUrl,
  resolveAiproxyAnthropicBaseUrl,
  resolveAiproxyAnthropicMessagesUrl,
  resolveAiproxyOpenAIBaseUrl,
} from '@Ai/utils/aiproxyEndpoint'

export default {
  name: 'AiRoutingAccessPanel',
  components: { AiproxyClientAccessDetail },
  mixins: [WindowsMixin, AiproxyVirtualKeySelectMixin],
  props: {
    data: {
      type: Object,
      required: true,
    },
  },
  data () {
    return {
      activeProtocol: 'openai',
      openaiBaseUrl: '',
      anthropicBaseUrl: '',
      anthropicMessagesUrl: '',
      endpointLoading: false,
      providerKey: '',
      clientModelOptions: [],
    }
  },
  computed: {
    routingId () {
      return this.data?.id || ''
    },
    displayModel () {
      return this.data?.model_key || 'your-model'
    },
    /** Category of the route client model, when known. */
    selectedModelCategory () {
      return this.clientModelOptions[0]?.category || ''
    },
    /** Category-specific OpenAI inference URL for the selected client model. */
    endpointUrl () {
      return buildOpenAIEndpointUrl(this.openaiBaseUrl, this.selectedModelCategory)
    },
    /** Non-chat categories only speak their own OpenAI endpoint (no Anthropic). */
    chatProtocolAvailable () {
      const cat = String(this.selectedModelCategory || '').trim().toLowerCase()
      return !['embedding', 'reranker', 'text_to_speech', 'speech_to_text', 'image'].includes(cat)
    },
    virtualKeySelectParams () {
      return getAiproxyVirtualKeySelectParams(this, { enabled: true, limit: 200 }, this.data)
    },
  },
  watch: {
    selectedModelCategory () {
      if (!this.chatProtocolAvailable) {
        this.activeProtocol = 'openai'
      }
    },
    routingId () {
      this.loadRoutingModels()
      this.loadEndpoint()
    },
    'data.model_key' () {
      this.loadRoutingModels()
    },
  },
  mounted () {
    this.loadEndpoint()
    this.loadRoutingModels()
  },
  methods: {
    virtualKeySelectMapper (list) {
      return filterVirtualKeysForRouting(list, this.routingId)
    },
    async loadEndpoint () {
      if (!this.routingId) {
        this.openaiBaseUrl = ''
        this.anthropicBaseUrl = ''
        this.anthropicMessagesUrl = ''
        return
      }
      this.endpointLoading = true
      try {
        const routingId = this.routingId
        const [openaiBase, anthropicBase, anthropicMessages] = await Promise.all([
          resolveAiproxyOpenAIBaseUrl(this, { routingId }),
          resolveAiproxyAnthropicBaseUrl(this, { routingId }),
          resolveAiproxyAnthropicMessagesUrl(this, { routingId }),
        ])
        this.openaiBaseUrl = openaiBase
        this.anthropicBaseUrl = anthropicBase
        this.anthropicMessagesUrl = anthropicMessages
      } catch (e) {
        this.openaiBaseUrl = ''
        this.anthropicBaseUrl = ''
        this.anthropicMessagesUrl = ''
      } finally {
        this.endpointLoading = false
      }
    },
    async loadRoutingModels () {
      if (!this.routingId) {
        this.clientModelOptions = []
        this.providerKey = ''
        return
      }
      try {
        const { options } = await fetchRoutingClientModelOptions(this.routingId, this.data, this)
        this.clientModelOptions = options

        const manager = new Manager('ai_routing_models')
        const { data: { data = [] } } = await manager.list({
          params: {
            ai_routing_id: this.routingId,
            scope: getAiproxyResourceScope('ai_routing_models', this),
            enabled: true,
            limit: 50,
          },
        })
        const rows = [...(data || [])].sort((a, b) => (a.priority || 0) - (b.priority || 0))
        const modelId = rows[0]?.ai_model_id
        if (modelId) {
          const modelManager = new Manager('ai_models')
          const { data: model } = await modelManager.get({
            id: modelId,
            params: { scope: getAiproxyResourceScope('ai_models', this), details: true },
          })
          const providerId = String(model?.ai_provider_id || '').trim()
          if (providerId) {
            const providerManager = new Manager('ai_providers')
            const { data: provider } = await providerManager.get({
              id: providerId,
              params: { scope: getAiproxyResourceScope('ai_providers', this) },
            })
            this.providerKey = String(provider?.provider_key || '').trim().toLowerCase()
          } else {
            this.providerKey = ''
          }
        } else {
          this.providerKey = ''
        }
      } catch (e) {
        this.clientModelOptions = []
        this.providerKey = ''
      }
    },
    openQuickTest () {
      if (!this.routingId) return
      this.createDialog('AiRoutingTestCallDialog', {
        resId: this.routingId,
        data: this.data,
      })
    },
  },
}
</script>

<style lang="less" scoped>
.ai-routing-access-panel {
  padding: 16px 20px 20px;
}

.access-section--setup {
  margin-bottom: 0;
}

.routing-access-detail {
  margin-top: 24px;
}

.access-lrow {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr);
  gap: 12px 16px;
  align-items: flex-start;
  margin-bottom: 4px;

  &:last-of-type {
    margin-bottom: 0;
  }
}

.access-lrow-label {
  padding-top: 6px;
  font-size: 14px;
  line-height: 1.5;
  color: rgba(0, 0, 0, 0.65);
  word-break: break-word;
}

.access-lrow-body {
  min-width: 0;
}

.access-lrow-hint {
  margin: 4px 0 16px 136px;
  font-size: 14px;
  line-height: 1.6;
  color: rgba(0, 0, 0, 0.45);

  &:last-child {
    margin-bottom: 0;
  }
}

.access-vk-toolbar {
  flex-wrap: wrap;
  max-width: 100%;
}

.virtual-key-select {
  flex: 0 0 auto;
  width: 360px;
  max-width: 100%;
}
</style>
