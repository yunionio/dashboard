<template>
  <div class="aiproxy-client-access-detail">
    <template v-if="protocol === 'anthropic' && anthropicBlocked">
      <a-alert type="warning" show-icon>
        <template slot="message">{{ $t('aice.aiproxy.provider_client_hint.anthropic_unsupported') }}</template>
      </a-alert>
    </template>
    <template v-else>
      <a-tabs v-model="activeDetailTab" size="small" class="access-detail-tabs">
        <a-tab-pane key="access" :tab="$t('aice.aiproxy.access_detail_tab_access')">
          <a-alert
            v-if="showAccessSuggestionAlert"
            type="info"
            show-icon
            class="access-inline-notice">
            <template slot="message">{{ $t('aice.aiproxy.provider_client_hint.title') }}</template>
            <template slot="description">
              <p v-if="clientHintKey" class="mb-0">{{ $t(clientHintKey, { model: displayModel }) }}</p>
              <p
                v-if="protocol === 'anthropic'"
                :class="clientHintKey ? 'mb-0 access-suggestion-extra-line' : 'mb-0'">
                {{ $t('aice.aiproxy.anthropic_base_url_hint') }}
              </p>
            </template>
          </a-alert>
          <div class="access-code-panel access-info-panel">
            <div class="access-code-panel__head">
              <span class="access-code-panel__title">{{ $t('aice.aiproxy.routing_access') }}</span>
            </div>
            <div class="access-param-sheet">
              <div
                v-for="field in fields"
                :key="field.id"
                class="access-lrow access-lrow--param">
                <div class="access-lrow-label">
                  <a-icon v-if="field.icon" :type="field.icon" class="mr-1" />
                  <span>{{ $t(field.labelKey) }}</span>
                </div>
                <div class="access-lrow-body">
                  <span
                    v-if="canCopy(field)"
                    class="access-param-copyable">
                    <span class="access-param-value-text">{{ fieldValue(field) }}</span>
                    <copy :message="fieldValue(field)" class="access-param-copy-icon" />
                  </span>
                  <span
                    v-else
                    class="access-param-value-text"
                    :class="{ 'is-placeholder': isPlaceholder(field) }">{{ fieldValue(field) }}</span>
                </div>
              </div>
            </div>
          </div>
          <div class="access-tab-block">
            <div class="access-code-panel">
              <div class="access-code-panel__head">
                <span class="access-code-panel__title">{{ $t('aice.aiproxy.endpoint_example') }}</span>
                <copy class="access-code-panel__copy" :message="curlExample" />
              </div>
              <pre class="access-code-panel__body mb-0">{{ curlExample }}</pre>
            </div>
          </div>
        </a-tab-pane>
        <a-tab-pane
          v-if="showAgentCliTab"
          key="agent-cli"
          :tab="agentCliTabLabel">
          <div class="agent-cli-pane">
            <template v-if="protocol === 'openai'">
              <a-alert type="info" show-icon class="access-inline-notice">
                <template slot="message">{{ $t('aice.aiproxy.codex_config_title') }}</template>
                <template slot="description">
                  <p class="mb-0">{{ $t('aice.aiproxy.codex_config_hint') }}</p>
                </template>
              </a-alert>
              <div class="access-code-panel">
                <div class="access-code-panel__head access-code-panel__head--end">
                  <copy class="access-code-panel__copy" :message="codexClimcExample" />
                </div>
                <pre class="access-code-panel__body access-shell-script mb-0"><span
                  v-for="(line, index) in codexScriptLines"
                  :key="index"
                  class="access-shell-line"
                  :class="{
                    'access-shell-comment': line.type === 'comment',
                    'access-shell-blank': !String(line.text || '').length,
                  }">{{ line.text }}</span></pre>
              </div>
            </template>
            <template v-else-if="protocol === 'anthropic'">
              <template v-if="showClaudeModelMapping">
                <a-alert type="info" show-icon class="access-inline-notice">
                  <template slot="message">{{ $t('aice.aiproxy.claude_code_model_mapping') }}</template>
                  <template slot="description">
                    <p class="mb-0">{{ $t('aice.aiproxy.claude_code_model_mapping_hint') }}</p>
                  </template>
                </a-alert>
                <div class="claude-env-sheet access-inline-notice-block">
                  <div
                    v-for="field in claudeEnvModelFields"
                    :key="field.key"
                    class="access-lrow access-lrow--param">
                    <div class="access-lrow-label">{{ $t(field.labelKey) }}</div>
                    <div class="access-lrow-body">
                      <a-select
                        v-model="claudeEnvSelections[field.key]"
                        class="claude-env-select"
                        style="width: 100%;">
                        <a-select-option
                          v-for="opt in clientModelOptions"
                          :key="opt.id"
                          :value="opt.id">
                          {{ opt.id }}
                        </a-select-option>
                      </a-select>
                    </div>
                  </div>
                </div>
              </template>
              <a-alert type="info" show-icon class="access-inline-notice">
                <template slot="message">{{ $t('aice.aiproxy.claude_code_config_title') }}</template>
                <template slot="description">
                  <p class="mb-0">{{ $t('aice.aiproxy.claude_code_config_hint') }}</p>
                </template>
              </a-alert>
              <div class="access-code-panel">
                <div class="access-code-panel__head access-code-panel__head--end">
                  <copy class="access-code-panel__copy" :message="claudeCodeEnvExample" />
                </div>
                <pre class="access-code-panel__body mb-0">{{ claudeCodeEnvExample }}</pre>
              </div>
            </template>
          </div>
        </a-tab-pane>
      </a-tabs>
    </template>
  </div>
</template>

<script>
import {
  getAgentAccessFields,
  getProviderClientHintKey,
  isAnthropicProtocolBlocked,
  resolveAgentAccessFieldValue,
} from '@Ai/constants/agentAiproxyAccessConfig'
import {
  CLAUDE_CODE_ENV_MODEL_FIELDS,
  defaultClaudeEnvModelSelections,
} from '@Ai/utils/aiproxyClientModelId'
import {
  buildAiproxyCurlExample,
  buildAnthropicCurlExample,
  buildAudioSpeechCurlExample,
  buildAudioTranscriptionsCurlExample,
  buildClaudeCodeEnvExample,
  buildCodexClimcExample,
  buildEmbeddingsCurlExample,
  buildImagesGenerationsCurlExample,
  buildRerankCurlExample,
  isPlaceholderApiKey,
  parseShellScriptLines,
} from '@Ai/utils/aiproxyEndpoint'
import { normalizeAiModelCategory } from '@Ai/constants/aiModelCategory'

export default {
  name: 'AiproxyClientAccessDetail',
  props: {
    protocol: {
      type: String,
      default: 'openai',
      validator: v => ['openai', 'anthropic'].includes(v),
    },
    openaiBaseUrl: {
      type: String,
      default: '',
    },
    anthropicBaseUrl: {
      type: String,
      default: '',
    },
    openaiEndpointUrl: {
      type: String,
      default: '',
    },
    anthropicMessagesUrl: {
      type: String,
      default: '',
    },
    virtualKey: {
      type: String,
      default: '',
    },
    virtualKeyRef: {
      type: String,
      default: '',
    },
    model: {
      type: String,
      default: '',
    },
    providerKey: {
      type: String,
      default: '',
    },
    clientModelOptions: {
      type: Array,
      default: () => [],
    },
    routing: {
      type: Object,
      default: () => ({}),
    },
    routingRef: {
      type: String,
      default: '',
    },
    /** Model category of the currently selected client model (drives endpoint/sample). */
    category: {
      type: String,
      default: '',
    },
  },
  data () {
    return {
      activeDetailTab: 'access',
      claudeEnvSelections: defaultClaudeEnvModelSelections(),
    }
  },
  computed: {
    normalizedCategory () {
      return normalizeAiModelCategory(this.category)
    },
    isEmbeddingModel () {
      return this.normalizedCategory === 'embedding'
    },
    isRerankModel () {
      return this.normalizedCategory === 'reranker'
    },
    isTtsModel () {
      return this.normalizedCategory === 'text_to_speech'
    },
    isSttModel () {
      return this.normalizedCategory === 'speech_to_text'
    },
    isImageModel () {
      return this.normalizedCategory === 'image'
    },
    /** Non-chat categories do not serve chat or Anthropic Messages. */
    isChatProtocolApplicable () {
      return !this.isEmbeddingModel &&
        !this.isRerankModel &&
        !this.isTtsModel &&
        !this.isSttModel &&
        !this.isImageModel
    },
    showAgentCliTab () {
      // Codex / Claude Code only apply to chat (llm) models.
      return this.isChatProtocolApplicable
    },
    agentCliTabLabel () {
      if (this.protocol === 'anthropic') {
        return this.$t('aice.aiproxy.claude_code_config_title')
      }
      return this.$t('aice.aiproxy.codex_config_title')
    },
    showAccessSuggestionAlert () {
      return Boolean(this.clientHintKey) || this.protocol === 'anthropic'
    },
    claudeEnvModelFields () {
      return CLAUDE_CODE_ENV_MODEL_FIELDS
    },
    showClaudeModelMapping () {
      return this.protocol === 'anthropic' && this.clientModelOptions.length > 1
    },
    displayModel () {
      return this.model || 'your-model'
    },
    anthropicBlocked () {
      return isAnthropicProtocolBlocked(this.providerKey)
    },
    clientHintKey () {
      return getProviderClientHintKey(this.providerKey, this.protocol)
    },
    fields () {
      return getAgentAccessFields(this.protocol)
    },
    valueContext () {
      return {
        protocol: this.protocol,
        baseUrl: this.openaiBaseUrl,
        anthropicBaseUrl: this.anthropicBaseUrl,
        apiKey: this.virtualKey,
        model: this.model,
      }
    },
    curlExample () {
      const endpoint = this.openaiEndpointUrl
      const model = this.displayModel
      const virtualKey = this.virtualKey
      if (this.isEmbeddingModel) {
        return buildEmbeddingsCurlExample({ endpoint, model, virtualKey })
      }
      if (this.isRerankModel) {
        return buildRerankCurlExample({ endpoint, model, virtualKey })
      }
      if (this.isTtsModel) {
        return buildAudioSpeechCurlExample({ endpoint, model, virtualKey })
      }
      if (this.isSttModel) {
        return buildAudioTranscriptionsCurlExample({ endpoint, model, virtualKey })
      }
      if (this.isImageModel) {
        return buildImagesGenerationsCurlExample({ endpoint, model, virtualKey })
      }
      if (this.protocol === 'anthropic') {
        return buildAnthropicCurlExample({
          endpoint: this.anthropicMessagesUrl,
          model,
          virtualKey,
          clientModelOptions: this.clientModelOptions,
        })
      }
      return buildAiproxyCurlExample({ endpoint, model, virtualKey })
    },
    claudeCodeEnvExample () {
      const env = this.showClaudeModelMapping
        ? this.claudeEnvSelections
        : defaultClaudeEnvModelSelections({
          options: this.clientModelOptions,
          selectedModel: this.displayModel,
          routing: this.routing,
        })
      return buildClaudeCodeEnvExample({
        anthropicBaseUrl: this.anthropicBaseUrl,
        virtualKey: this.virtualKey,
        model: env.model || this.displayModel,
        opusModel: env.opusModel,
        sonnetModel: env.sonnetModel,
        haikuModel: env.haikuModel,
        subagentModel: env.subagentModel,
        clientModelOptions: this.clientModelOptions,
      })
    },
    codexClimcExample () {
      return buildCodexClimcExample({
        virtualKeyRef: this.virtualKeyRef,
        model: this.displayModel,
        routingRef: this.routingRef,
        comments: {
          mkdir: this.$t('aice.aiproxy.codex_cmd_comment.mkdir'),
          climc: this.$t('aice.aiproxy.codex_cmd_comment.climc'),
          launch: this.$t('aice.aiproxy.codex_cmd_comment.launch'),
        },
      })
    },
    codexScriptLines () {
      return parseShellScriptLines(this.codexClimcExample)
    },
  },
  watch: {
    protocol () {
      this.activeDetailTab = 'access'
    },
    isChatProtocolApplicable (ok) {
      if (!ok && this.activeDetailTab === 'agent-cli') {
        this.activeDetailTab = 'access'
      }
    },
    clientModelOptions: {
      handler () {
        this.resetClaudeEnvSelections()
      },
      deep: true,
    },
    routing: {
      handler () {
        this.resetClaudeEnvSelections()
      },
      deep: true,
    },
    model (val) {
      if (!this.showClaudeModelMapping) return
      const next = String(val || '').trim()
      if (next) {
        this.claudeEnvSelections.model = next
      }
    },
  },
  methods: {
    resetClaudeEnvSelections () {
      this.claudeEnvSelections = defaultClaudeEnvModelSelections({
        options: this.clientModelOptions,
        selectedModel: this.model,
        routing: this.routing,
      })
    },
    fieldValue (field) {
      return resolveAgentAccessFieldValue(field.valueKey, this.valueContext)
    },
    isPlaceholder (field) {
      const value = this.fieldValue(field)
      if (field.valueKey === 'apiKey') {
        return isPlaceholderApiKey(value)
      }
      if (field.valueKey === 'model') {
        return !this.model
      }
      return !value
    },
    canCopy (field) {
      if (this.isPlaceholder(field)) return false
      return !!String(this.fieldValue(field) || '').trim()
    },
  },
}
</script>

<style lang="less" scoped>
@access-label-col: 120px;

.aiproxy-client-access-detail {
  // side-page-container 内 ant-tabs-bar margin-bottom 为 0，pane 顶距在此补齐
  .access-detail-tabs {
    ::v-deep .ant-tabs-tabpane {
      padding-top: 16px;
    }
  }

  .access-tab-block {
    margin-top: 16px;
  }

  .access-section-desc {
    margin: 0 0 12px;
    font-size: 14px;
    line-height: 1.6;
    color: rgba(0, 0, 0, 0.45);

    &--tight {
      margin-bottom: 8px;
    }
  }

  .access-inline-notice {
    margin: 0 0 16px;
  }

  .access-inline-notice-block {
    margin-bottom: 16px;
  }

  .access-suggestion-extra-line {
    margin-top: 8px;
  }

  .agent-cli-pane {
    .access-code-panel {
      margin-top: 0;
    }
  }

  .access-info-panel {
    .access-param-sheet {
      border: none;
      border-radius: 0;
    }
  }

  .access-param-sheet {
    border: 1px solid #f0f0f0;
    border-radius: 4px;
    background: #fafafa;
    overflow: hidden;
  }

  .access-lrow {
    display: grid;
    grid-template-columns: @access-label-col minmax(0, 1fr);
    gap: 8px 16px;
    align-items: flex-start;
    padding: 10px 14px;
    background: #fff;

    &--param + &--param {
      border-top: 1px solid #f0f0f0;
    }
  }

  .access-lrow-label {
    display: flex;
    align-items: center;
    font-size: 14px;
    line-height: 1.5;
    color: rgba(0, 0, 0, 0.65);
    word-break: break-word;
  }

  .access-lrow-body {
    min-width: 0;
    padding-top: 1px;
    line-height: 1.5;
  }

  .access-param-value-text {
    font-family: SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
    font-size: 14px;
    color: rgba(0, 0, 0, 0.85);
    word-break: break-all;

    &.is-placeholder {
      color: rgba(0, 0, 0, 0.45);
    }
  }

  .access-param-copyable {
    display: inline-flex;
    align-items: flex-start;
    gap: 4px;
    max-width: 100%;
    vertical-align: top;
  }

  .access-param-copyable .access-param-value-text {
    min-width: 0;
  }

  .access-param-copy-icon {
    flex-shrink: 0;
    margin-top: 2px;
    line-height: 1;
    opacity: 0;
    visibility: hidden;
    transition: opacity 0.15s ease;
  }

  .access-param-copyable:hover .access-param-copy-icon {
    opacity: 1;
    visibility: visible;
  }

  .access-code-panel {
    border: 1px solid #f0f0f0;
    border-radius: 4px;
    background: #fafafa;
    overflow: hidden;
  }

  .access-code-panel__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 12px;
    border-bottom: 1px solid #f0f0f0;
    background: #fff;

    &--end {
      justify-content: flex-end;
      border-bottom: none;
      padding: 4px 8px 0;
      background: transparent;
    }
  }

  .access-code-panel__title {
    font-size: 14px;
    font-weight: 500;
    color: rgba(0, 0, 0, 0.85);
  }

  .access-code-panel__copy {
    flex-shrink: 0;
    line-height: 1;
  }

  .access-code-panel__body {
    margin: 0;
    padding: 12px 14px;
    white-space: pre-wrap;
    word-break: break-all;
    font-family: SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
    font-size: 14px;
    line-height: 1.6;
    color: rgba(0, 0, 0, 0.85);
    background: transparent;
  }

  .access-code-panel__body.access-shell-script {
    padding: 8px 12px;
    line-height: 1.45;
  }

  .access-shell-script {
    .access-shell-line {
      display: block;
    }

    .access-shell-comment {
      color: rgba(0, 0, 0, 0.45);

      &:not(:first-child) {
        margin-top: 6px;
      }
    }

    .access-shell-blank {
      height: 4px;
      line-height: 0;
      overflow: hidden;
    }
  }

  .access-subsection {
    margin-bottom: 16px;
  }

  .access-subsection-title {
    margin-bottom: 4px;
    font-size: 14px;
    font-weight: 500;
    color: rgba(0, 0, 0, 0.85);
  }

  .claude-env-sheet {
    margin-top: 8px;
    border: 1px solid #f0f0f0;
    border-radius: 4px;
    background: #fafafa;
    overflow: hidden;
  }

  @media (max-width: 576px) {
    .access-lrow {
      grid-template-columns: 1fr;
      gap: 6px;
    }

    .access-lrow-label {
      padding-top: 0;
    }
  }
}
</style>
