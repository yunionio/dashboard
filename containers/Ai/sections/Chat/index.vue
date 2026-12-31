<template>
  <div
    class="mcp-chat-container"
    :class="{
      'is-chat-test': isChatTest,
      'is-playground-chat': isPlaygroundChatTest,
      'is-mcp-resource': isMcpResource,
      'is-mcp-navbar-drawer': showMcpComposerConfig,
    }">
    <div
      v-if="isChatTest"
      class="chat-header"
      :class="{ 'chat-header--playground': isPlaygroundChatTest }">
      <h3 v-if="!isPlaygroundChatTest">{{ $t('ai.mcp.chat') }}</h3>
      <div
        class="chat-test-header-config"
        :class="{ 'chat-test-header-config--left': isPlaygroundChatTest }">
        <template v-if="isPlaygroundChatTest">
          <a-select
            class="chat-playground-select chat-playground-select--scenario"
            option-label-prop="children"
            dropdown-class-name="oc-select-dropdown"
            :value="playgroundKind"
            :dropdown-match-select-width="false"
            :placeholder="playgroundSelectPlaceholder('aice.aiproxy.playground.scenario')"
            @change="onPlaygroundKindChange">
            <a-select-option
              v-for="k in chatPlaygroundKindOptions"
              :key="k"
              :value="k"
              :disabled="!availablePlaygroundKinds.includes(k)">
              <playground-select-option-label
                :prefix="$t('aice.aiproxy.playground.scenario')"
                :text="playgroundKindLabel(k)" />
            </a-select-option>
          </a-select>
          <a-select
            v-model="chatProtocol"
            class="chat-playground-select chat-playground-select--protocol"
            option-label-prop="children"
            dropdown-class-name="oc-select-dropdown"
            :placeholder="playgroundSelectPlaceholder('ai.mcp.chat_test.protocol')"
            @change="onChatProtocolChange">
            <a-select-option
              v-for="item in chatProtocolOptions"
              :key="item.value"
              :value="item.value">
              <playground-select-option-label
                :prefix="$t('ai.mcp.chat_test.protocol')"
                :text="item.label" />
            </a-select-option>
          </a-select>
          <div class="chat-test-vk-model">
            <div class="chat-test-field-vk">
              <base-select
                v-model="playgroundVirtualKeyId"
                resource="ai_virtual_keys"
                :params="virtualKeySelectParams"
                :extra-opts="virtualKeyExtraOpts"
                filterable
                version="v2"
                min-width="0"
                option-label-prop="children"
                class="chat-test-vk-select chat-playground-select"
                :mapper="virtualKeySelectMapper"
                :select-props="virtualKeySelectProps"
                @change="onVirtualKeySelectChange"
                @update:item="onVirtualKeyItemSelected">
                <template #optionLabelTemplate="{ item }">
                  <playground-select-option-label
                    :prefix="$t('aice.aiproxy.virtual_key')"
                    :text="item.name" />
                </template>
              </base-select>
              <div v-if="virtualKeyRevealError" class="chat-test-vk-error text-color-danger">{{ virtualKeyRevealError }}</div>
            </div>
            <a-select
              v-if="showChatModelSelect"
              v-model="playgroundChatModelId"
              class="chat-playground-select chat-playground-select--model"
              option-label-prop="children"
              dropdown-class-name="oc-select-dropdown"
              allow-clear
              :loading="chatModelsLoading"
              :dropdown-match-select-width="false"
              :placeholder="playgroundSelectPlaceholder('aice.aiproxy.client_model_select')"
              @change="onChatModelChange">
              <a-select-option
                v-for="opt in chatModelOptions"
                :key="opt.id"
                :value="opt.id">
                <playground-select-option-label
                  :prefix="$t('aice.aiproxy.client_model_select')"
                  :text="opt.id" />
              </a-select-option>
            </a-select>
          </div>
        </template>
        <template v-else>
          <div class="chat-test-field">
            <div class="chat-test-field-label">{{ $t('ai.mcp.chat_test.protocol') }}</div>
            <a-select
              v-model="chatProtocol"
              class="chat-test-protocol-select"
              @change="onChatProtocolChange">
              <a-select-option
                v-for="item in chatProtocolOptions"
                :key="item.value"
                :value="item.value">
                {{ item.label }}
              </a-select-option>
            </a-select>
          </div>
          <div class="chat-test-vk-model">
            <div class="chat-test-field chat-test-field-vk">
              <div class="chat-test-field-label">{{ $t('aice.aiproxy.virtual_key') }}</div>
              <base-select
                v-model="selectedVirtualKeyId"
                resource="ai_virtual_keys"
                :params="virtualKeySelectParams"
                :extra-opts="virtualKeyExtraOpts"
                filterable
                version="v2"
                class="chat-test-vk-select"
                :mapper="virtualKeySelectMapper"
                :select-props="virtualKeySelectProps"
                @change="onVirtualKeySelectChange"
                @update:item="onVirtualKeyItemSelected" />
              <div v-if="virtualKeyRevealError" class="chat-test-vk-error text-color-danger">{{ virtualKeyRevealError }}</div>
            </div>
            <div v-if="showChatModelSelect" class="chat-test-field chat-test-field-model">
              <div class="chat-test-field-label">{{ $t('aice.aiproxy.client_model_select') }}</div>
              <a-select
                v-model="selectedChatModelId"
                class="chat-test-model-select"
                :loading="chatModelsLoading"
                :placeholder="$t('aice.aiproxy.client_model_select')"
                :dropdown-match-select-width="false"
                @change="onChatModelChange">
                <a-select-option
                  v-for="opt in chatModelOptions"
                  :key="opt.id"
                  :value="opt.id">
                  {{ opt.id }}
                </a-select-option>
              </a-select>
            </div>
          </div>
        </template>
        <playground-view-code
          button-class="chat-view-code-btn"
          :snippets="chatCodeSnippets" />
      </div>
    </div>

    <div class="chat-body" :class="{ 'chat-body--with-params': isChatTest }">
      <a-alert
        v-if="isMcpResource && mcpNeedsRoutingUpdate"
        type="warning"
        show-icon
        class="mcp-chat-alert"
        :message="$t('ai.mcp.update_routing_required_hint')" />
      <div class="chat-main">
        <div v-if="isChatTest && !isPlaygroundChatTest" class="chat-system-prompt">
          <a-collapse v-model="systemPromptPanel" :bordered="false">
            <a-collapse-panel key="system" :header="$t('aice.aiproxy.playground.chat.system_prompt')">
              <a-textarea
                v-model="systemPrompt"
                :rows="3"
                :placeholder="$t('aice.aiproxy.playground.chat.system_prompt_placeholder')"
                @change="onChatParamsChange" />
            </a-collapse-panel>
          </a-collapse>
        </div>

        <div class="chat-messages" ref="messagesContainer">
          <div
            v-for="(message, index) in messages"
            :key="index"
            :class="['message-item', message.role, { 'is-error': message.isError }]">
            <div class="message-avatar">
              <a-icon v-if="message.role === 'user'" type="user" />
              <icon v-else type="ai" class="message-avatar-ai" />
            </div>
            <div class="message-content">
              <template v-if="isChatTest && message.role === 'assistant'">
                <div
                  v-if="message.reasoning"
                  class="message-reasoning"
                  :class="{ 'is-expanded': isReasoningExpanded(index) }">
                  <a-icon
                    class="reasoning-arrow"
                    :type="isReasoningExpanded(index) ? 'down' : 'right'"
                    @click="toggleReasoning(index)" />
                  <div class="reasoning-content" @click="toggleReasoning(index)">
                    <vue-markdown :source="getMessageContent(message.reasoning)" />
                  </div>
                </div>
                <div v-if="message.content" class="message-text">
                  <vue-markdown :source="getMessageContent(message.content)" />
                </div>
              </template>
              <div
                v-else-if="isMcpResource && message.isIntro"
                class="message-text message-intro-greeting">
                <template v-if="mcpTools.length && mcpIntroParts">
                  <span>{{ mcpIntroParts.before }}</span>
                  <a-popover
                    v-model="toolsPopoverVisible"
                    :title="$t('ai.mcp.available_tools')"
                    placement="topLeft"
                    trigger="click"
                    :overlay-style="{ maxWidth: '400px', maxHeight: '400px' }">
                    <template slot="content">
                      <div class="tools-list">
                        <div
                          v-for="tool in mcpTools"
                          :key="tool.name"
                          class="tool-item"
                          @click="insertToolExample(tool)">
                          <div class="tool-name">{{ tool.name }}</div>
                          <div class="tool-desc">{{ tool.description }}</div>
                        </div>
                      </div>
                    </template>
                    <button type="button" class="mcp-tools-inline-link">
                      {{ mcpToolsLinkLabel }}
                    </button>
                  </a-popover>
                  <span>{{ mcpIntroParts.after }}</span>
                </template>
                <span v-else>{{ mcpGreetingBase }}</span>
              </div>
              <div v-else-if="message.content" class="message-text message-text-stream">
                <!-- 流式阶段用纯文本；白空格保留真实换行，但不强制断词 -->
                <div
                  v-if="loading && index === streamingMessageIndex"
                  class="stream-plain">{{ message.content }}</div>
                <vue-markdown v-else :source="getMessageContent(message.content)" />
              </div>
              <div v-if="!message.isIntro" class="message-footer">
                <div class="message-time">{{ $moment(message.time).format('YYYY-MM-DD HH:mm:ss') }}</div>
                <button
                  v-if="(isMcpResource || isPlaygroundChatTest) && message.content && !message.isError"
                  type="button"
                  class="message-copy-btn message-copy-btn--text"
                  @click="copyMessage(message)">
                  {{ $t('aice.aiproxy.playground.chat.copy') }}
                </button>
                <a-button
                  v-else-if="message.content && !message.isError"
                  type="link"
                  size="small"
                  class="message-copy-btn"
                  @click="copyMessage(message)">
                  {{ $t('aice.aiproxy.playground.chat.copy') }}
                </a-button>
              </div>
            </div>
          </div>
          <div v-if="showThinking" class="message-item assistant">
            <div class="message-avatar">
              <icon type="ai" class="message-avatar-ai" />
            </div>
            <div class="message-content">
              <div class="message-text">
                <a-spin size="small" />
                <span class="ml-2">{{ $t('ai.mcp.thinking') }}</span>
              </div>
            </div>
          </div>
        </div>

        <div v-if="isMcpResource || isPlaygroundChatTest" class="mcp-composer-wrap">
          <div
            class="mcp-composer"
            :class="{ 'mcp-composer--idle': mcpComposerIdle }">
            <div
              class="mcp-composer-input-wrap"
              @mousedown="onMcpComposerSurfaceMouseDown">
              <div
                v-show="mcpComposerIdle"
                class="mcp-composer-placeholder-hint"
                aria-hidden="true">
                {{ composerPlaceholder }}
              </div>
              <textarea
                ref="mcpComposerInput"
                v-model="inputMessage"
                class="mcp-composer-native"
                rows="1"
                :disabled="composerDisabled"
                :aria-label="composerPlaceholder"
                @input="syncMcpComposerHeight"
                @keydown="handleMcpComposerKeydown" />
            </div>
            <div
              class="mcp-composer-footer"
              @mousedown="onMcpComposerSurfaceMouseDown">
              <a-tooltip
                v-if="showMcpComposerConfig && !isAdminMode"
                :title="$t('ai.mcp.agent_config_admin_only')">
                <span class="mcp-composer-config-btn-wrap">
                  <button type="button" class="mcp-composer-config-btn" disabled>
                    <icon type="setting" class="mcp-composer-config-btn__icon" />
                    <span class="mcp-composer-config-btn__text">{{ $t('ai.mcp.composer_config') }}</span>
                  </button>
                </span>
              </a-tooltip>
              <button
                v-else-if="showMcpComposerConfig"
                type="button"
                class="mcp-composer-config-btn"
                :disabled="loading"
                @click.stop="$emit('config')">
                <icon type="setting" class="mcp-composer-config-btn__icon" />
                <span class="mcp-composer-config-btn__text">{{ $t('ai.mcp.composer_config') }}</span>
              </button>
              <div class="mcp-composer-footer-spacer" />
              <button
                type="button"
                class="mcp-composer-clear"
                :disabled="loading || !hasComposerClearableHistory"
                @click="handleComposerClear">
                {{ composerClearLabel }}
              </button>
              <button
                type="button"
                class="mcp-composer-action"
                :class="{ 'is-ready': mcpCanSubmit, 'is-stop': loading }"
                :disabled="!loading && !mcpCanSubmit"
                :aria-label="loading ? $t('common.cancel') : $t('ai.mcp.send')"
                @click="onMcpComposerAction">
                <span v-if="loading" class="mcp-composer-stop-mark" />
                <icon v-else type="agent-send" class="mcp-composer-action-send" />
              </button>
            </div>
          </div>
        </div>
        <div v-else-if="isChatTest" class="chat-input-area">
          <a-textarea
            v-model="inputMessage"
            :placeholder="chatTestInputPlaceholder"
            :auto-size="{ minRows: 2, maxRows: 6 }"
            @keydown.ctrl.enter="handleSend"
            @keydown.meta.enter="handleSend"
            :disabled="loading || mcpNeedsRoutingUpdate" />
          <div class="input-actions">
            <a-button
              v-if="loading"
              type="danger"
              @click="handleStop">
              {{ $t('aice.aiproxy.playground.chat.stop') }}
            </a-button>
            <a-button
              v-else
              type="primary"
              :disabled="!inputMessage.trim() || !canSend"
              @click="handleSend">
              {{ $t('ai.mcp.send') }}
            </a-button>
            <a-button
              v-if="messages.length > 0"
              :disabled="loading"
              @click="handleClear">
              {{ $t('ai.mcp.clear') }}
            </a-button>
          </div>
        </div>
      </div>

      <chat-params-sidebar
        v-if="isChatTest"
        :temperature.sync="chatTemperature"
        :top-p.sync="chatTopP"
        :max-tokens.sync="chatMaxTokens"
        :system-prompt.sync="systemPrompt"
        @reset="handleResetParams"
        @update:temperature="onChatParamsChange"
        @update:topP="onChatParamsChange"
        @update:maxTokens="onChatParamsChange"
        @update:systemPrompt="onChatParamsChange" />
    </div>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import VueMarkdown from 'vue-markdown'
import WindowsMixin from '@/mixins/windows'
import { resolveModelCategoryFromList } from '@Ai/constants/aiModelCategory'
import AiproxyVirtualKeySelectMixin from '@Ai/mixins/aiproxyVirtualKeySelectMixin'
import { filterVirtualKeysForRouting } from '@Ai/utils/aiproxyVirtualKeyForm'
import { getAiproxyVirtualKeySelectParams } from '@Ai/constants/aiproxyResources'
import {
  buildAnthropicChatTestRequestConfig,
  buildChatTestRequestConfig,
  isPlaceholderApiKey,
  resolveAiproxyAnthropicMessagesUrl,
  resolveAiproxyChatCompletionsUrl,
  rewriteAiproxyUrlForBrowser,
} from '@Ai/utils/aiproxyEndpoint'
import {
  appendAnthropicStreamLine,
  extractAnthropicResponseText,
} from '@Ai/utils/anthropicStream'
import { extractUpstreamErrorMessage, splitThinkingContent, normalizeMarkdownTables } from '@Ai/utils/chatContent'
import {
  buildDeploymentClientModelOptions,
  defaultClientModelOption,
  fetchCategoryMapsForBindings,
  fetchRoutingClientModelOptions,
  filterClientModelOptionsByCategory,
  mergeClientModelOptions,
} from '@Ai/utils/aiproxyClientModelId'
import { buildChatCodeSnippets } from '@Ai/utils/playgroundCode'
import PlaygroundViewCode from '@Ai/sections/ResourcePlayground/PlaygroundViewCode.vue'
import PlaygroundSelectOptionLabel from '@Ai/sections/ResourcePlayground/PlaygroundSelectOptionLabel.vue'
import ChatParamsSidebar from './ParamsSidebar.vue'

const MCP_GREETING_TOOLS_TOKEN = '[[tools]]'

export default {
  name: 'AiChat',
  components: {
    VueMarkdown,
    ChatParamsSidebar,
    PlaygroundViewCode,
    PlaygroundSelectOptionLabel,
  },
  mixins: [WindowsMixin, AiproxyVirtualKeySelectMixin],
  props: {
    mode: {
      type: String,
      default: 'mcpResource',
      validator: value => ['mcpResource', 'chatTest'].includes(value),
    },
    data: {
      type: Object,
      default: () => ({}),
    },
    resId: {
      type: String,
      default: '',
    },
    initialVirtualKeyId: {
      type: String,
      default: '',
    },
    initialVirtualKey: {
      type: String,
      default: '',
    },
    initialChatModel: {
      type: String,
      default: '',
    },
    chatTestLayout: {
      type: String,
      default: 'default',
      validator: value => ['default', 'playground'].includes(value),
    },
    playgroundKinds: {
      type: Array,
      default: () => [],
    },
    playgroundKind: {
      type: String,
      default: 'chat',
    },
    availablePlaygroundKinds: {
      type: Array,
      default: () => ['chat'],
    },
    /** Navbar 抽屉会话：输入框底栏展示配置入口（对齐 v3） */
    showMcpComposerConfig: {
      type: Boolean,
      default: false,
    },
    /** Playground context: 'routing' | 'deployment' — routing filters VK by authorized_route_ids. */
    targetType: {
      type: String,
      default: 'deployment',
      validator: v => ['deployment', 'routing'].includes(v),
    },
  },
  data () {
    return {
      messages: [],
      inputMessage: '',
      loading: false,
      streamingMessageIndex: -1,
      mcpTools: [],
      toolsPopoverVisible: false,
      endpointUrl: '',
      endpointLoading: false,
      chatTestConfig: null,
      chatProtocol: 'openai',
      anthropicStreamState: {},
      abortController: null,
      expandedReasoningMap: {},
      chatTestGreetingShown: false,
      selectedChatModelId: '',
      chatModelOptions: [],
      chatModelsLoading: false,
      systemPrompt: '',
      systemPromptPanel: [],
      chatTemperature: 1,
      chatTopP: 1,
      chatMaxTokens: undefined,
    }
  },
  computed: {
    ...mapGetters(['isAdminMode']),
    isMcpResource () {
      return this.mode === 'mcpResource'
    },
    isChatTest () {
      return this.mode === 'chatTest'
    },
    isPlaygroundChatTest () {
      return this.isChatTest && this.chatTestLayout === 'playground'
    },
    chatPlaygroundKindOptions () {
      if (Array.isArray(this.playgroundKinds) && this.playgroundKinds.length) {
        return this.playgroundKinds
      }
      return ['chat', 'embedding', 'rerank', 'tts', 'stt', 'image']
    },
    chatCodeSnippets () {
      if (!this.isChatTest) {
        return { curl: '', python: '', node: '' }
      }
      const model = this.getChatTestModel()
      const selectedOpt = (this.chatModelOptions || []).find(opt => opt && opt.id === model)
      const historyMsgs = (this.messages || [])
        .filter(m => m && !m.isError && (m.role === 'user' || m.role === 'assistant') && m.content)
        .map(m => ({ role: m.role, content: m.content }))
        .slice(-6)
      return buildChatCodeSnippets({
        endpoint: this.endpointUrl,
        virtualKey: this.selectedVirtualKey || '<API Key>',
        model: model || 'your-model',
        messages: historyMsgs.length ? historyMsgs : undefined,
        system: this.systemPrompt,
        temperature: this.chatTemperature,
        topP: this.chatTopP,
        maxTokens: this.chatMaxTokens,
        protocol: this.chatProtocol,
        contextWindow: selectedOpt?.contextWindow,
      })
    },
    // 已有增量内容时不再盖「思考中」，否则用户会感觉整段一次性返回
    showThinking () {
      if (!this.loading) return false
      if (this.streamingMessageIndex < 0) return true
      const msg = this.messages[this.streamingMessageIndex]
      return !(msg && msg.content)
    },
    canSend () {
      if (this.mcpNeedsRoutingUpdate) return false
      if (this.isChatTest) return !!this.chatTestConfig
      return true
    },
    mcpNeedsRoutingUpdate () {
      return this.isMcpResource && !String(this.data?.aiproxy_routing_id || '').trim()
    },
    mcpGreetingBase () {
      return this.$t('ai.mcp.greeting')
    },
    mcpGreetingIntroFull () {
      return `${this.mcpGreetingBase}${this.$t('ai.mcp.greeting_tools_suffix')}`
    },
    mcpIntroParts () {
      const full = this.mcpGreetingIntroFull
      if (!full.includes(MCP_GREETING_TOOLS_TOKEN)) return null
      const idx = full.indexOf(MCP_GREETING_TOOLS_TOKEN)
      return {
        before: full.slice(0, idx),
        after: full.slice(idx + MCP_GREETING_TOOLS_TOKEN.length),
      }
    },
    mcpToolsLinkLabel () {
      const count = this.mcpTools.length
      return this.$t('ai.mcp.tools_inline', { count })
    },
    mcpComposerPlaceholder () {
      if (this.mcpNeedsRoutingUpdate) {
        return this.$t('ai.mcp.update_routing_required_hint')
      }
      return this.$t('ai.mcp.input_placeholder')
    },
    composerPlaceholder () {
      if (this.isPlaygroundChatTest) {
        return this.chatTestInputPlaceholder
      }
      return this.mcpComposerPlaceholder
    },
    composerDisabled () {
      return this.loading || this.mcpNeedsRoutingUpdate
    },
    composerClearLabel () {
      if (this.isPlaygroundChatTest) {
        return this.$t('ai.mcp.clear')
      }
      return this.$t('ai.mcp.clear_messages')
    },
    mcpComposerIdle () {
      return !String(this.inputMessage || '').trim()
    },
    mcpCanSubmit () {
      return !this.loading && !!String(this.inputMessage || '').trim() && this.canSend
    },
    hasMcpClearableHistory () {
      return this.messages.some(
        m => !m.isIntro && (m.role === 'user' || (m.role === 'assistant' && String(m.content || '').trim())),
      )
    },
    hasComposerClearableHistory () {
      if (this.isPlaygroundChatTest) {
        return this.messages.length > 0
      }
      return this.hasMcpClearableHistory
    },
    chatTestInputPlaceholder () {
      if (this.mcpNeedsRoutingUpdate) {
        return this.$t('ai.mcp.update_routing_required_hint')
      }
      if (!this.isChatTest || this.canSend) {
        return this.$t('ai.mcp.input_placeholder')
      }
      return this.chatTestConfigMissingReason || this.$t('ai.mcp.chat_test.api_key_required')
    },
    chatTestConfigMissingReason () {
      if (!this.isChatTest || this.canSend) return ''
      if (!this.selectedVirtualKeyId) {
        return this.$t('aice.llm_deployment.chat_test_select_vk')
      }
      if (this.virtualKeyLoading || this.endpointLoading) {
        return this.$t('common.loading')
      }
      if (this.virtualKeyRevealError) {
        return this.virtualKeyRevealError
      }
      if (!this.selectedVirtualKey) {
        return this.$t('ai.mcp.chat_test.api_key_required')
      }
      if (!this.getChatTestModel()) {
        return this.$t('aice.aiproxy.routing_model_key_required')
      }
      if (!this.endpointUrl) {
        return this.$t('ai.mcp.chat_test.config_required')
      }
      return this.$t('ai.mcp.chat_test.api_key_required')
    },
    virtualKeySelectParams () {
      return getAiproxyVirtualKeySelectParams(
        this,
        { enabled: true, limit: 100 },
        this.isChatTest ? this.data : null,
      )
    },
    playgroundRoutingId () {
      if (!this.isChatTest || this.targetType !== 'routing') return ''
      return String(this.data?.id || this.resId || '').trim()
    },
    virtualKeySelectMapper () {
      if (!this.playgroundRoutingId) return undefined
      const routingId = this.playgroundRoutingId
      return list => filterVirtualKeysForRouting(list, routingId)
    },
    virtualKeySelectProps () {
      const vkTitle = this.$t('aice.aiproxy.virtual_key')
      return {
        placeholder: this.isPlaygroundChatTest
          ? this.$t('common.tips.select', [vkTitle])
          : this.$t('aice.llm_deployment.chat_test_select_vk'),
        allowClear: true,
        loading: this.virtualKeyLoading,
        dropdownClassName: this.isPlaygroundChatTest ? 'oc-select-dropdown' : undefined,
      }
    },
    chatProtocolOptions () {
      return [
        { value: 'openai', label: this.$t('aice.aiproxy.protocol.openai') },
        { value: 'anthropic', label: this.$t('aice.aiproxy.protocol.anthropic') },
      ]
    },
    showChatModelSelect () {
      return this.chatModelOptions.length > 0
    },
    playgroundVirtualKeyId: {
      get () {
        return this.selectedVirtualKeyId || undefined
      },
      set (val) {
        this.selectedVirtualKeyId = val || ''
      },
    },
    playgroundChatModelId: {
      get () {
        return this.selectedChatModelId || undefined
      },
      set (val) {
        this.selectedChatModelId = val || ''
      },
    },
  },
  watch: {
    initialVirtualKeyId (val) {
      if (this.isChatTest && val) {
        this.applyInitialVirtualKey(val, this.initialVirtualKey)
      }
    },
    initialVirtualKey (val) {
      if (this.isChatTest && this.initialVirtualKeyId && val) {
        this.applyInitialVirtualKey(this.initialVirtualKeyId, val)
      }
    },
    initialChatModel (val) {
      if (this.isChatTest && val) {
        this.applyChatTestModelSelection()
        this.applyChatTestConfig()
      }
    },
    selectedChatModelId () {
      if (this.isChatTest) {
        this.applyChatTestConfig()
      }
    },
    'data.aiproxy_routing_id' () {
      if (this.isChatTest) {
        this.loadChatTestEndpoint()
        this.loadChatTestModels()
      }
    },
    'data.id' () {
      if (this.isChatTest && !this.data?.aiproxy_routing_id) {
        this.loadChatTestEndpoint()
        this.loadChatTestModels()
      }
    },
    'data.model_key' () {
      if (this.isChatTest) {
        this.loadChatTestModels()
      }
    },
    'data.aiproxy_bindings' () {
      if (this.isChatTest) {
        this.loadChatTestModels()
      }
    },
    endpointUrl () {
      if (this.isChatTest) {
        this.applyChatTestConfig()
      }
    },
    selectedVirtualKey () {
      if (this.isChatTest) {
        this.applyChatTestConfig()
      }
    },
    virtualKeyRevealError () {
      if (this.isChatTest) {
        this.applyChatTestConfig()
      }
    },
  },
  mounted () {
    if (this.isMcpResource || this.isPlaygroundChatTest) {
      this.$nextTick(() => this.syncMcpComposerHeight())
    }
  },
  created () {
    if (this.isMcpResource) {
      this.initGreetingMessage()
      this.fetchMcpTools()
    } else {
      this.loadChatTestEndpoint()
      this.loadChatTestModels()
      if (this.initialVirtualKeyId) {
        this.applyInitialVirtualKey(this.initialVirtualKeyId, this.initialVirtualKey)
      }
    }
  },
  beforeDestroy () {
    this.abortRequest()
  },
  methods: {
    initGreetingMessage () {
      const greetingMessage = {
        role: 'assistant',
        content: this.mcpGreetingBase,
        isIntro: true,
        time: new Date(),
      }
      this.messages.push(greetingMessage)
      this.$nextTick(() => {
        this.scrollToBottom()
      })
    },
    // initChatTestGreetingMessage () {
    //   if (!this.isChatTest || this.chatTestGreetingShown || !this.chatTestConfig) return
    //   const greetingText = this.$t('ai.mcp.greeting')
    //   const hasGreeting = this.messages.some(
    //     item => item.role === 'assistant' && item.content === greetingText,
    //   )
    //   this.chatTestGreetingShown = true
    //   if (hasGreeting) return
    //   this.initGreetingMessage()
    // },
    async fetchMcpTools () {
      if (!this.isMcpResource || !this.resId) return

      try {
        const response = await new this.$Manager(`mcp_agents/${this.resId}/mcp-tools`, 'v2').list({
          params: {
            scope: this.$store.getters.scope,
          },
        })
        if (response.data && Array.isArray(response.data)) {
          this.mcpTools = response.data
        }
      } catch (error) {
        console.error('Failed to fetch MCP tools:', error)
      }
    },
    async handleSend () {
      if (!this.inputMessage.trim() || this.loading) return
      if (this.mcpNeedsRoutingUpdate) {
        this.$message.warning(this.$t('ai.mcp.update_routing_required_hint'))
        return
      }
      if (this.isChatTest && !this.canSend) {
        this.$message.warning(this.chatTestConfigMissingReason || this.$t('ai.mcp.chat_test.api_key_required'))
        return
      }

      const userMessage = {
        role: 'user',
        content: this.inputMessage.trim(),
        time: new Date(),
      }
      this.messages.push(userMessage)
      this.inputMessage = ''
      if (this.isMcpResource) {
        this.syncMcpComposerHeight()
      }
      this.loading = true

      const assistantMessage = {
        role: 'assistant',
        content: '',
        ...(this.isChatTest ? { reasoning: '', rawContent: '' } : {}),
        time: new Date(),
      }
      this.messages.push(assistantMessage)
      const assistantMessageIndex = this.messages.length - 1
      this.streamingMessageIndex = assistantMessageIndex
      const userMessageIndex = assistantMessageIndex - 1
      let history = []
      if (this.isMcpResource) {
        history = this.messages
          .slice(0, userMessageIndex)
          .filter(m => !m.isError && !m.isIntro)
          .slice(-6)
      } else {
        const greetingText = this.$t('ai.mcp.greeting')
        history = this.messages
          .slice(0, userMessageIndex)
          .filter(item => !item.isError)
          .map(item => ({
            role: item.role,
            content: item.role === 'assistant' ? (item.content || '') : item.content,
          }))
          .filter(item => item.content)
          .filter(item => !(item.role === 'assistant' && item.content === greetingText))
          .slice(-6)
      }

      this.$nextTick(() => {
        this.scrollToBottom()
      })

      try {
        await this.streamChatResponse(userMessage, assistantMessageIndex, history)
      } catch (error) {
        console.error('Chat error:', error)
        if (error.name !== 'AbortError') {
          const detail = String(error.message || '').trim() || this.$t('ai.mcp.error_occurred')
          this.$set(this.messages[assistantMessageIndex], 'isError', true)
          this.$set(this.messages[assistantMessageIndex], 'content', detail)
          const toast = detail.length > 300 ? `${detail.slice(0, 300)}…` : detail
          this.$message.error(toast)
        }
      } finally {
        this.loading = false
        this.streamingMessageIndex = -1
        this.$nextTick(() => {
          this.scrollToBottom()
        })
      }
    },
    async streamChatResponse (message, assistantMessageIndex, history = []) {
      this.abortController = new AbortController()

      try {
        if (this.isChatTest) {
          await this.streamChatTestResponse(message, assistantMessageIndex, history)
          return
        }
        await this.streamMcpChatResponse(message, assistantMessageIndex, history)
      } catch (error) {
        if (error.name === 'AbortError') {
          throw error
        }
        throw error
      } finally {
        this.abortController = null
      }
    },
    async throwFailedChatResponse (response) {
      let body = ''
      try {
        body = await response.text()
      } catch (e) {
        body = ''
      }
      throw new Error(extractUpstreamErrorMessage(body, response.status))
    },
    async streamMcpChatResponse (message, assistantMessageIndex, history = []) {
      const baseURL = this.$http.defaults.baseURL || process.env.VUE_APP_BASE_API || ''
      const apiVersion = 'v1'
      const resource = 'mcp_agents'
      const action = 'chat-stream'
      const url = `${baseURL}/${apiVersion}/${resource}/${this.resId}/${action}`

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          Accept: 'text/event-stream; charset=utf-8',
          'Accept-Charset': 'utf-8',
        },
        credentials: 'include',
        body: JSON.stringify({
          message: {
            role: message.role,
            content: message.content,
          },
          history,
        }),
        signal: this.abortController.signal,
      })

      if (!response.ok) {
        await this.throwFailedChatResponse(response)
      }

      // 与 chatTest 共用按行解析，支持后端 token 级增量 SSE（data: xxx\n\n）
      await this.consumeStreamResponse(response, assistantMessageIndex, 'mcp')
    },
    async streamChatTestResponse (message, assistantMessageIndex, history = []) {
      const { url, headers, body: bodyTemplate, protocol = 'openai' } = this.chatTestConfig
      let messages = [
        ...history.map(item => ({ role: item.role, content: item.content })),
        { role: message.role, content: message.content },
      ]
      const sys = String(this.systemPrompt || '').trim()
      if (protocol === 'openai' && sys) {
        messages = [{ role: 'system', content: sys }, ...messages]
      }
      const requestBody = {
        ...bodyTemplate,
        messages,
        stream: true,
      }
      if (protocol === 'anthropic') {
        if (sys) {
          requestBody.system = sys
        } else {
          delete requestBody.system
        }
      }

      this.anthropicStreamState = {}

      const apiBase = this.$http.defaults.baseURL || process.env.VUE_APP_BASE_API || '/api'
      const fetchUrl = rewriteAiproxyUrlForBrowser(url, apiBase)
      const response = await fetch(fetchUrl, {
        method: 'POST',
        headers: {
          Accept: 'text/event-stream',
          ...headers,
        },
        credentials: 'include',
        body: JSON.stringify(requestBody),
        signal: this.abortController.signal,
      })

      if (!response.ok) {
        await this.throwFailedChatResponse(response)
      }

      const streamFormat = protocol === 'anthropic' ? 'anthropic' : 'openai'
      await this.consumeStreamResponse(response, assistantMessageIndex, streamFormat)
    },
    async consumeStreamResponse (response, assistantMessageIndex, format = 'mcp') {
      const contentType = response.headers.get('content-type') || ''
      if (contentType.includes('text/event-stream') || contentType.includes('application/stream+json') || contentType.includes('application/json')) {
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })

          if (format === 'mcp') {
            // 按 SSE 事件（\n\n）解析；同一事件内多个 data: 行用 \n 拼接
            const events = buffer.split('\n\n')
            buffer = events.pop() || ''
            for (const event of events) {
              this.appendMcpSseEvent(event, assistantMessageIndex)
            }
          } else {
            const chunks = buffer.split('\n')
            buffer = chunks.pop() || ''
            for (const line of chunks) {
              this.appendStreamLine(line, assistantMessageIndex, format)
            }
          }

          this.$nextTick(() => {
            this.scrollToBottom()
          })
        }

        if (buffer.trim()) {
          if (format === 'mcp') {
            this.appendMcpSseEvent(buffer, assistantMessageIndex)
          } else {
            this.appendStreamLine(buffer, assistantMessageIndex, format)
          }
        }
      } else {
        const text = await response.text()
        try {
          const data = JSON.parse(text)
          let raw = ''
          if (format === 'anthropic') {
            raw = extractAnthropicResponseText(data)
          } else {
            raw = this.extractOpenAiContent(data) || data.content || data.text || data.message || text
          }
          if (format === 'openai' || format === 'anthropic') {
            this.applyChatTestContent(assistantMessageIndex, raw)
          } else {
            this.$set(this.messages[assistantMessageIndex], 'content', raw)
          }
        } catch (e) {
          if (format === 'openai' || format === 'anthropic') {
            this.applyChatTestContent(assistantMessageIndex, text)
          } else {
            this.$set(this.messages[assistantMessageIndex], 'content', text)
          }
        }
      }
    },
    appendMcpSseEvent (event, assistantMessageIndex) {
      if (!event || !event.trim()) return
      const dataLines = event.split('\n').filter(line => line.startsWith('data:'))
      if (!dataLines.length) return // 忽略 : comment 等
      const payload = dataLines.map(line => {
        let p = line.slice(5)
        if (p.startsWith(' ')) p = p.slice(1)
        return p
      }).join('\n')
      const newContent = (this.messages[assistantMessageIndex].content || '') + payload
      this.$set(this.messages[assistantMessageIndex], 'content', newContent)
      this.$nextTick(() => {
        this.scrollToBottom()
      })
    },
    appendStreamLine (line, assistantMessageIndex, format) {
      if (format === 'openai') {
        this.appendOpenAiStreamLine(line, assistantMessageIndex)
        return
      }
      if (format === 'anthropic') {
        this.appendAnthropicStreamLine(line, assistantMessageIndex)
        return
      }
      // 非 mcp 兜底：按单行 data: 追加
      if (!line.startsWith('data:')) return
      let payload = line.slice(5)
      if (payload.startsWith(' ')) payload = payload.slice(1)
      const newContent = (this.messages[assistantMessageIndex].content || '') + payload
      this.$set(this.messages[assistantMessageIndex], 'content', newContent)
    },
    appendOpenAiStreamLine (line, assistantMessageIndex) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) return

      const payload = trimmed.slice(5).trim()
      if (!payload || payload === '[DONE]') return

      try {
        const data = JSON.parse(payload)
        const delta = this.extractOpenAiContent(data)
        if (delta) {
          this.appendChatTestDelta(assistantMessageIndex, delta)
        }
      } catch (e) {
        // ignore malformed chunk
      }
    },
    appendAnthropicStreamLine (line, assistantMessageIndex) {
      const { delta, state } = appendAnthropicStreamLine(line, this.anthropicStreamState)
      this.anthropicStreamState = state
      if (delta) {
        this.appendChatTestDelta(assistantMessageIndex, delta)
      }
    },
    extractOpenAiContent (data) {
      return data?.choices?.[0]?.delta?.content ||
        data?.choices?.[0]?.message?.content ||
        ''
    },
    appendChatTestDelta (assistantMessageIndex, delta) {
      const message = this.messages[assistantMessageIndex]
      const rawContent = (message.rawContent || '') + delta
      this.applyChatTestContent(assistantMessageIndex, rawContent, rawContent)
    },
    applyChatTestContent (assistantMessageIndex, rawContent, rawContentToStore = rawContent) {
      const { reasoning, content } = splitThinkingContent(rawContent)
      this.$set(this.messages[assistantMessageIndex], 'rawContent', rawContentToStore)
      this.$set(this.messages[assistantMessageIndex], 'reasoning', reasoning)
      this.$set(this.messages[assistantMessageIndex], 'content', content)
    },
    getChatTestReadyBindings () {
      const bindings = Array.isArray(this.data?.aiproxy_bindings) ? this.data.aiproxy_bindings : []
      return bindings.filter(item => {
        if (!item?.client_model_alias) return false
        return item.sync_status === 'synced' || !item.sync_status
      })
    },
    getLegacyChatTestModel () {
      const modelKey = String(this.data?.model_key || '').trim()
      if (modelKey) return modelKey
      return this.getChatTestReadyBindings()[0]?.client_model_alias || ''
    },
    getChatTestModel () {
      const selected = String(this.selectedChatModelId || '').trim()
      if (selected) return selected
      return this.getLegacyChatTestModel()
    },
    applyChatTestModelSelection (reset = false) {
      const initial = String(this.initialChatModel || '').trim()
      if (initial && this.chatModelOptions.some(opt => opt.id === initial)) {
        this.selectedChatModelId = initial
        return
      }
      if (!reset && this.selectedChatModelId && this.chatModelOptions.some(opt => opt.id === this.selectedChatModelId)) {
        return
      }
      const modelKey = String(this.data?.model_key || '').trim()
      if (modelKey && this.chatModelOptions.some(opt => opt.id === modelKey)) {
        this.selectedChatModelId = modelKey
        return
      }
      const fromOptions = defaultClientModelOption(this.chatModelOptions)
      if (fromOptions) {
        this.selectedChatModelId = fromOptions
        return
      }
      this.selectedChatModelId = this.getLegacyChatTestModel()
    },
    async loadChatTestModels () {
      if (!this.isChatTest) return
      this.chatModelsLoading = true
      try {
        const bindings = Array.isArray(this.data?.aiproxy_bindings) ? this.data.aiproxy_bindings : []
        let options = []
        if (bindings.length) {
          const readyBindings = this.getChatTestReadyBindings()
          const { byModelKey, byProvider } = await fetchCategoryMapsForBindings(readyBindings, this)
          const deploymentOptions = buildDeploymentClientModelOptions(readyBindings, byModelKey, {
            categoryByProvider: byProvider,
            fallbackCategory: resolveModelCategoryFromList(this.data?.categories),
          })
          const routingId = String(this.data?.aiproxy_routing_id || '').trim()
          let routingOptions = []
          if (routingId) {
            const result = await fetchRoutingClientModelOptions(routingId, {}, this)
            routingOptions = result.options || []
          }
          options = mergeClientModelOptions(deploymentOptions, routingOptions)
        } else {
          const routingId = this.getChatTestRoutingId()
          const result = await fetchRoutingClientModelOptions(routingId, this.data, this)
          options = result.options || []
        }
        // Chat test only lists chat-capable models; embedding/reranker rows are
        // rejected by the backend on /chat/completions.
        const chatOptions = filterClientModelOptionsByCategory(options, 'chat')
        if (chatOptions.length) {
          this.chatModelOptions = chatOptions
        } else {
          // Legacy deployments where every row has no category: keep the list so
          // the chat test does not become unusable.
          this.chatModelOptions = options
        }
        this.applyChatTestModelSelection()
      } catch (e) {
        const fallback = buildDeploymentClientModelOptions(this.getChatTestReadyBindings(), {}, {
          fallbackCategory: resolveModelCategoryFromList(this.data?.categories),
        })
        this.chatModelOptions = filterClientModelOptionsByCategory(fallback, 'chat')
        if (!this.chatModelOptions.length) {
          this.chatModelOptions = fallback
        }
        this.applyChatTestModelSelection(true)
      } finally {
        this.chatModelsLoading = false
        this.applyChatTestConfig()
      }
    },
    onChatModelChange () {
      this.applyChatTestConfig()
    },
    getChatTestRoutingId () {
      return this.data?.aiproxy_routing_id || this.data?.id || ''
    },
    async loadChatTestEndpoint () {
      this.endpointLoading = true
      try {
        const routingId = this.getChatTestRoutingId()
        if (this.chatProtocol === 'anthropic') {
          this.endpointUrl = await resolveAiproxyAnthropicMessagesUrl(this, { routingId })
        } else {
          this.endpointUrl = await resolveAiproxyChatCompletionsUrl(this, { routingId })
        }
      } catch (e) {
        this.endpointUrl = ''
      } finally {
        this.endpointLoading = false
        this.applyChatTestConfig()
      }
    },
    onChatProtocolChange () {
      this.loadChatTestEndpoint()
    },
    onPlaygroundKindChange (value) {
      const next = String(value || '').trim()
      if (!next || next === this.playgroundKind) return
      this.$emit('update:playgroundKind', next)
    },
    playgroundKindLabel (kind) {
      return this.$t(`aice.aiproxy.playground.kind.${kind}`)
    },
    playgroundSelectPlaceholder (i18nKey) {
      return this.$t('common.tips.select', [this.$t(i18nKey)])
    },
    async onVirtualKeySelectChange (id) {
      await this.onVirtualKeyChange(id)
      this.applyChatTestConfig()
    },
    onVirtualKeyItemSelected (item) {
      if (!this.isChatTest || !item?.id) return
      if (item.name) {
        this.virtualKeyExtraOpts = [{ id: item.id, name: item.name }]
      }
    },
    applyChatTestConfig () {
      const model = this.getChatTestModel()
      if (!this.endpointUrl || !this.selectedVirtualKey || !model) {
        this.chatTestConfig = null
        return
      }
      if (isPlaceholderApiKey(`Bearer ${this.selectedVirtualKey}`)) {
        this.chatTestConfig = null
        return
      }
      const builder = this.chatProtocol === 'anthropic'
        ? buildAnthropicChatTestRequestConfig
        : buildChatTestRequestConfig
      const selectedOpt = (this.chatModelOptions || []).find(opt => opt && opt.id === model)
      const config = builder({
        endpoint: this.endpointUrl,
        model,
        virtualKey: this.selectedVirtualKey,
        contextWindow: selectedOpt?.contextWindow,
        temperature: this.chatTemperature,
        topP: this.chatTopP,
        maxTokens: this.chatMaxTokens,
        system: this.systemPrompt,
      })
      this.chatTestConfig = config || null
    },
    onChatParamsChange () {
      if (this.isChatTest) {
        this.applyChatTestConfig()
      }
    },
    handleResetParams () {
      this.chatTemperature = 1
      this.chatTopP = 1
      this.chatMaxTokens = undefined
      this.systemPrompt = ''
      this.onChatParamsChange()
    },
    handleStop () {
      this.abortRequest()
    },
    async copyMessage (message) {
      const text = String((message && message.content) || '')
      if (!text) return
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text)
        } else {
          const ta = document.createElement('textarea')
          ta.value = text
          ta.setAttribute('readonly', '')
          ta.style.position = 'absolute'
          ta.style.left = '-9999px'
          document.body.appendChild(ta)
          ta.select()
          document.execCommand('copy')
          document.body.removeChild(ta)
        }
        this.$message.success(this.$t('aice.aiproxy.playground.chat.copied'))
      } catch (e) {
        this.$message.error(this.$t('aice.aiproxy.playground.chat.copy_failed'))
      }
    },
    async applyInitialVirtualKey (virtualKeyId, virtualKey = '') {
      const id = this.resolveVirtualKeyId(virtualKeyId)
      if (!id) return
      if (virtualKey && !isPlaceholderApiKey(`Bearer ${virtualKey}`)) {
        this.selectedVirtualKeyId = id
        this.selectedVirtualKey = virtualKey
        this.applyChatTestConfig()
        return
      }
      await this.onVirtualKeyChange(id)
      this.applyChatTestConfig()
    },
    abortRequest () {
      if (this.abortController) {
        this.abortController.abort()
        this.abortController = null
      }
    },
    handleClear () {
      this.messages = []
      this.inputMessage = ''
      this.expandedReasoningMap = {}
      this.anthropicStreamState = {}
      this.chatTestGreetingShown = false
      // if (this.isChatTest && this.chatTestConfig) {
      //   this.initChatTestGreetingMessage()
      // }
      this.abortRequest()
    },
    handleMcpClearMessages () {
      this.handleClear()
      if (this.isMcpResource) {
        this.initGreetingMessage()
        this.syncMcpComposerHeight()
      }
    },
    handleComposerClear () {
      if (this.isPlaygroundChatTest) {
        this.handleClear()
        this.syncMcpComposerHeight()
        return
      }
      this.handleMcpClearMessages()
    },
    handleMcpComposerKeydown (event) {
      if (!event || event.isComposing || event.keyCode === 229) return
      if (event.key !== 'Enter') return
      if (event.shiftKey) return
      if (!this.mcpCanSubmit && !this.loading) return
      event.preventDefault()
      if (this.loading) {
        this.handleStop()
        return
      }
      this.handleSend()
    },
    onMcpComposerAction () {
      if (this.loading) {
        this.handleStop()
        return
      }
      this.handleSend()
    },
    onMcpComposerSurfaceMouseDown (event) {
      if (!event) return
      const target = event.target
      if (target && target.closest && target.closest('button')) return
      const tag = String((target && target.tagName) || '').toUpperCase()
      if (tag === 'TEXTAREA') return
      event.preventDefault()
      this.focusMcpComposerInput()
    },
    focusMcpComposerInput () {
      this.$nextTick(() => {
        const el = this.$refs.mcpComposerInput
        if (el && typeof el.focus === 'function') {
          el.focus()
        }
      })
    },
    syncMcpComposerHeight () {
      this.$nextTick(() => {
        const el = this.$refs.mcpComposerInput
        if (!el) return
        const lineHeight = 22
        const maxHeight = lineHeight * 8
        el.style.height = `${lineHeight}px`
        const next = Math.min(el.scrollHeight, maxHeight)
        el.style.height = `${next}px`
        el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden'
      })
    },
    scrollToBottom () {
      const container = this.$refs.messagesContainer
      if (container) {
        container.scrollTop = container.scrollHeight
      }
    },
    getMessageContent (content) {
      if (!content) return ''
      const normalized = String(content)
        .replace(/\\r\\n/g, '\n')
        .replace(/\\n/g, '\n')
      return normalizeMarkdownTables(normalized.replace(/\n+$/, '').replace(/[ \t]+$/, ''))
    },
    isReasoningExpanded (index) {
      return !!this.expandedReasoningMap[index]
    },
    toggleReasoning (index) {
      this.$set(this.expandedReasoningMap, index, !this.expandedReasoningMap[index])
    },
    insertToolExample (tool) {
      const example = `${this.$t('ai.mcp.use_tool')} ${tool.name}: ${tool.description}`
      this.inputMessage = example
      this.toolsPopoverVisible = false
    },
  },
}
</script>

<style lang="less" scoped>
@import '~@/styles/less/theme.less';

@mcp-chat-link: #1677ff;
@mcp-chat-link-hover: #4096ff;

.mcp-chat-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #f5f5f5;
}

.chat-body {
  display: flex;
  flex: 1;
  min-height: 0;
}

.chat-body--with-params {
  align-items: stretch;
}

.chat-main {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  min-height: 0;
}

.chat-system-prompt {
  background: #fff;
  border-bottom: 1px solid #e8e8e8;
  padding: 0 8px;

  /deep/ .ant-collapse-borderless {
    background: transparent;
  }

  /deep/ .ant-collapse-item {
    border-bottom: none;
  }

  /deep/ .ant-collapse-header {
    padding: 8px 12px !important;
    font-size: 13px;
  }

  /deep/ .ant-collapse-content-box {
    padding: 0 12px 12px !important;
  }
}

.chat-view-code-btn {
  flex-shrink: 0;
  margin-left: auto;
  align-self: center;
}

.chat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 0;
  background: #fff;
  border-bottom: 1px solid #e8e8e8;

  h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 500;
  }

  &--playground {
    justify-content: flex-start;
    border-bottom: none;

    .chat-view-code-btn {
      margin-left: auto;
      align-self: center;
      flex-shrink: 0;
    }
  }

  .chat-test-header-config {
    flex: 1;
    max-width: 760px;
    margin-left: 16px;
    display: flex;
    gap: 16px;
    align-items: flex-end;
    flex-wrap: wrap;

    &--left {
      flex: 1;
      min-width: 0;
      max-width: none;
      margin-left: 0;
      justify-content: flex-start;
      align-items: center;
      flex-wrap: wrap;
      row-gap: 12px;
    }

    .chat-playground-select {
      flex-shrink: 0;

      &--scenario,
      &--protocol {
        width: 180px;
      }

      &--model {
        flex: 1 1 200px;
        min-width: 0;
        max-width: 360px;
      }
    }

    .chat-test-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .chat-test-field-label {
      font-size: 12px;
      color: var(--color-text-2, rgba(0, 0, 0, 0.65));
      white-space: nowrap;
      line-height: 1.2;
    }

    .chat-test-protocol-select {
      width: 160px;
      flex-shrink: 0;
    }

    .chat-test-vk-model {
      flex: 1 1 360px;
      min-width: 0;
      max-width: 100%;
      display: flex;
      gap: 12px;
      align-items: center;
    }

    .chat-test-field-vk {
      flex: 1 1 160px;
      min-width: 0;
      max-width: 280px;
      overflow: hidden;

      .chat-test-vk-select {
        width: 100%;
        min-width: 0;
        max-width: 100%;

        ::v-deep .base-select-wrap,
        ::v-deep .ant-select {
          width: 100%;
          max-width: 100%;
          min-width: 0;
        }
      }

      .chat-test-vk-error {
        margin-top: 4px;
        font-size: 12px;
        line-height: 1.4;
      }
    }

    .chat-test-vk-model:not(:has(.chat-test-field-model)) .chat-test-field-vk {
      flex: 0 1 280px;
      max-width: 320px;
    }

    .chat-test-field-model {
      flex: 1 1 200px;
      min-width: 0;
      max-width: 360px;
      overflow: hidden;

      .chat-test-model-select {
        width: 100%;
        min-width: 0;
        max-width: 100%;
      }
    }

    .chat-header--playground .chat-view-code-btn {
      align-self: center;
    }
  }
}

.tools-list {
  max-height: 350px;
  overflow-y: auto;
  padding: 4px 0;
}

.tool-item {
  padding: 8px 12px;
  margin-bottom: 4px;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.2s;

  &:hover {
    background: #f5f5f5;
  }

  .tool-name {
    font-weight: 500;
    color: #1890ff;
    margin-bottom: 4px;
  }

  .tool-desc {
    font-size: 12px;
    color: #666;
    line-height: 1.4;
  }
}

.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 16px;

  .message-item {
    display: flex;
    margin-bottom: 16px;

    &.user {
      flex-direction: row-reverse;

      .message-content {
        background: #1890ff;
        color: #fff;
        margin-right: 12px;
        margin-left: 60px;
      }
    }

    &.assistant {
      .message-content {
        background: #fff;
        margin-left: 12px;
        margin-right: 60px;
      }
    }

    .message-avatar {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #f0f0f0;
      flex-shrink: 0;

      .anticon {
        font-size: 16px;
        color: #666;
      }

      .message-avatar-ai {
        font-size: 18px;
        color: #666;
      }
    }

    .message-content {
      padding: 12px 16px;
      border-radius: 8px;
      max-width: 85%;
      word-wrap: break-word;

      .message-reasoning {
        display: flex;
        align-items: flex-start;
        gap: 6px;
        margin-bottom: 12px;
        padding-bottom: 12px;
        border-bottom: 1px dashed #e8e8e8;

        .reasoning-arrow {
          flex-shrink: 0;
          margin-top: 4px;
          color: #bbb;
          font-size: 10px;
          cursor: pointer;
        }

        .reasoning-content {
          flex: 1;
          min-width: 0;
          font-size: 12px;
          line-height: 1.5;
          color: #999;
          cursor: pointer;
          overflow: hidden;
          display: -webkit-box;
          -webkit-line-clamp: 1;
          -webkit-box-orient: vertical;
        }

        &.is-expanded .reasoning-content {
          display: block;
          overflow: visible;
          -webkit-line-clamp: unset;
          color: #666;
        }
      }

      .message-text {
        line-height: 1.6;
        overflow-wrap: anywhere;
        word-break: normal;

        .stream-plain {
          margin: 0;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
          word-break: normal;
          font-family: inherit;
          font-size: inherit;
        }

        /deep/ h1, /deep/ h2, /deep/ h3, /deep/ h4, /deep/ h5, /deep/ h6 {
          margin: 12px 0 8px 0;
          font-weight: 600;
          line-height: 1.4;
        }

        /deep/ h1 { font-size: 1.5em; }
        /deep/ h2 { font-size: 1.3em; }
        /deep/ h3 { font-size: 1.1em; }

        /deep/ p {
          margin: 8px 0;
        }

        /deep/ ul, /deep/ ol {
          margin: 8px 0;
          padding-left: 24px;
        }

        /deep/ li {
          margin: 4px 0;
        }

        /deep/ blockquote {
          margin: 8px 0;
          padding: 8px 16px;
          border-left: 4px solid #ddd;
          background: #f5f5f5;
          color: #666;
        }

        /deep/ code {
          padding: 2px 6px;
          background: #f5f5f5;
          border-radius: 3px;
          font-family: 'Courier New', monospace;
          font-size: 0.9em;
        }

        /deep/ pre {
          margin: 12px 0;
          padding: 12px;
          background: #f5f5f5;
          border-radius: 4px;
          overflow-x: auto;

          code {
            padding: 0;
            background: transparent;
          }
        }

        /deep/ a {
          color: #1890ff;
          text-decoration: none;

          &:hover {
            text-decoration: underline;
          }
        }

        /deep/ table {
          border-collapse: collapse;
          margin: 12px 0;
          width: 100%;
          overflow-x: auto;
          display: block;
          border: 1px solid #e8e8e8;
          border-radius: 4px;
          background: #fff;
          font-size: 13px;
          line-height: 1.5;

          th,
          td {
            border: 1px solid #e8e8e8;
            padding: 8px 12px;
            text-align: left;
            white-space: nowrap;
            vertical-align: top;
          }

          th {
            background: #fafafa;
            font-weight: 600;
            color: rgba(0, 0, 0, 0.85);
          }

          tr:nth-child(even) td {
            background: #fcfcfc;
          }
        }

        /deep/ hr {
          margin: 16px 0;
          border: none;
          border-top: 1px solid #e8e8e8;
        }

        /deep/ img {
          max-width: 100%;
          height: auto;
          border-radius: 4px;
          margin: 8px 0;
        }
      }

      .message-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: 4px;
      }

      .message-time {
        font-size: 12px;
        opacity: 0.7;
      }

      .message-copy-btn {
        padding: 0;
        height: auto;
        font-size: 12px;
        opacity: 0.85;
      }
    }

    &.user .message-copy-btn {
      color: rgba(255, 255, 255, 0.9);
    }
  }
}

.chat-input-area {
  padding: 16px 0;
  background: #fff;
  border-top: 1px solid #e8e8e8;

  .input-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 8px;
  }
}

.mcp-chat-container.is-mcp-resource {
  min-height: 0;
  height: 100%;
  background: transparent;

  .chat-body {
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }

  .chat-main {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  &.is-mcp-navbar-drawer .chat-messages {
    padding-top: 4px;
  }

  .chat-messages {
    padding: 12px 16px 8px;

    .message-item {
      &.assistant .message-content {
        background: #f5f5f5;
        color: rgba(0, 0, 0, 0.88);
        border: 1px solid #f0f0f0;
      }

      &.user .message-content {
        background: @primary-color;
        color: #fff;
        border: none;

        .message-time {
          color: rgba(255, 255, 255, 0.72);
        }

        .message-copy-btn--text {
          color: rgba(255, 255, 255, 0.88);

          &:hover {
            color: #fff;
          }
        }
      }

      &.is-error .message-content {
        background: #fff2f0;
        border: 1px solid #ffccc7;
        color: rgba(0, 0, 0, 0.88);

        .message-text,
        .stream-plain {
          color: @error-color;
        }
      }

      .message-avatar {
        background: #f0f0f0;

        .anticon,
        .message-avatar-ai {
          color: rgba(0, 0, 0, 0.45);
        }
      }

      &.user .message-avatar {
        background: fade(@primary-color, 14%);

        .anticon {
          color: @primary-color;
        }
      }

      .message-time {
        color: rgba(0, 0, 0, 0.45);
        opacity: 1;
      }

      .message-copy-btn--text {
        padding: 0;
        border: none;
        background: transparent;
        font-size: 12px;
        line-height: 1.5;
        color: rgba(0, 0, 0, 0.45);
        cursor: pointer;

        &:hover {
          color: rgba(0, 0, 0, 0.65);
        }
      }

      .message-text /deep/ a {
        color: @mcp-chat-link;

        &:hover {
          color: @mcp-chat-link-hover;
        }
      }
    }

    .message-intro-greeting {
      color: rgba(0, 0, 0, 0.88);
    }
  }
}

.mcp-chat-container.is-playground-chat {
  min-height: 0;
  height: 100%;
  padding-bottom: 16px;
  background: #fff;

  .chat-header {
    flex-shrink: 0;
    padding: 0;
    margin-bottom: 16px;
    background: #fff;
    border-bottom: none;
  }

  .chat-test-header-config--left {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: center;
    flex-wrap: wrap;
    gap: 16px;
    row-gap: 12px;
  }

  .chat-body--with-params {
    flex: 1;
    min-height: 0;
    flex-direction: row;
    align-items: stretch;
    padding: 0;
    gap: 0;
  }

  .chat-main {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    border: 1px solid #e8e8e8;
    border-right: none;
    border-radius: 8px 0 0 8px;
    background: #fff;
    overflow: hidden;
  }

  .chat-messages {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 12px 16px 8px;

    .message-item {
      &.assistant .message-content {
        background: #f5f5f5;
        color: rgba(0, 0, 0, 0.88);
        border: 1px solid #f0f0f0;
      }

      &.user .message-content {
        background: @primary-color;
        color: #fff;
        border: none;

        .message-time {
          color: rgba(255, 255, 255, 0.72);
        }

        .message-copy-btn--text {
          color: rgba(255, 255, 255, 0.72);

          &:hover {
            color: rgba(255, 255, 255, 0.92);
          }
        }
      }

      &.is-error .message-content {
        background: #fff2f0;
        border: 1px solid #ffccc7;
        color: rgba(0, 0, 0, 0.88);

        .message-text,
        .stream-plain {
          color: @error-color;
        }
      }

      .message-avatar {
        background: #f0f0f0;

        .anticon,
        .message-avatar-ai {
          color: rgba(0, 0, 0, 0.45);
        }
      }

      &.user .message-avatar {
        background: fade(@primary-color, 14%);

        .anticon {
          color: @primary-color;
        }
      }

      .message-time {
        color: rgba(0, 0, 0, 0.45);
        opacity: 1;
      }

      .message-copy-btn--text {
        padding: 0;
        border: none;
        background: transparent;
        font-size: 12px;
        line-height: 1.5;
        color: rgba(0, 0, 0, 0.45);
        cursor: pointer;

        &:hover {
          color: rgba(0, 0, 0, 0.65);
        }
      }
    }
  }

  .mcp-composer-wrap {
    flex-shrink: 0;
    padding: 4px 16px 14px;
    background: #fff;
  }

  /deep/ .chat-params-sidebar {
    flex-shrink: 0;
    align-self: stretch;
    min-height: 0;
    background: #fafbfc;
    border: 1px solid #e8e8e8;
    border-left: none;
    border-radius: 0 8px 8px 0;
  }
}

.mcp-chat-alert {
  flex-shrink: 0;
  margin: 12px 16px 0;
}

.message-intro-greeting {
  line-height: 1.6;
  font-size: 14px;
  color: rgba(0, 0, 0, 0.85);
}

.mcp-tools-inline-link {
  display: inline;
  margin: 0;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  line-height: inherit;
  color: @mcp-chat-link;
  cursor: pointer;
  vertical-align: baseline;

  &:hover,
  &:focus {
    color: @mcp-chat-link-hover;
    text-decoration: underline;
  }
}

.mcp-composer-wrap {
  flex-shrink: 0;
  padding: 4px 16px 14px;
  background: transparent;
}

.mcp-composer {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 12px;
  min-height: 54px;
  border: 1px solid #e8e8e8;
  border-radius: 18px;
  background: #fff;
  color: rgba(0, 0, 0, 0.85);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:focus-within {
    border-color: #e8e8e8;
    box-shadow: none;
  }

  &--idle {
    .mcp-composer-input-wrap {
      height: 22px;
      min-height: 22px;
      max-height: 22px;
    }

    .mcp-composer-native {
      height: 22px !important;
      max-height: 22px !important;
      overflow: hidden !important;
    }
  }
}

.mcp-composer-input-wrap {
  position: relative;
  width: 100%;
  min-width: 0;
  cursor: text;
}

.mcp-composer-placeholder-hint {
  position: absolute;
  z-index: 1;
  top: 0;
  left: 0;
  right: 0;
  height: 22px;
  line-height: 22px;
  font-size: 14px;
  color: rgba(0, 0, 0, 0.4);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  user-select: none;
}

.mcp-composer-native {
  position: relative;
  z-index: 2;
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  min-height: 22px;
  max-height: 176px;
  margin: 0;
  padding: 0;
  border: none;
  outline: none;
  resize: none;
  overflow: hidden;
  background: transparent;
  box-shadow: none;
  font-family: inherit;
  font-size: 14px;
  line-height: 22px;
  color: rgba(0, 0, 0, 0.85);

  &::-webkit-resizer {
    display: none !important;
    width: 0 !important;
    height: 0 !important;
  }

  &:focus {
    outline: none;
    box-shadow: none;
  }

  &:disabled {
    cursor: not-allowed;
    color: rgba(0, 0, 0, 0.25);
    background: transparent;
  }
}

.mcp-composer-footer {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 28px;
  cursor: text;
}

.mcp-composer-footer-spacer {
  flex: 1 1 auto;
  min-width: 8px;
}

.mcp-composer-config-btn-wrap {
  display: inline-flex;
}

.mcp-composer-config-btn {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 28px;
  margin: 0;
  padding: 0 2px;
  border: none;
  background: transparent;
  font-size: 11px;
  line-height: 1;
  color: rgba(0, 0, 0, 0.45);
  cursor: pointer;
  transition: color 0.15s ease, opacity 0.15s ease;

  &:hover:not(:disabled) {
    color: rgba(0, 0, 0, 0.65);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }
}

.mcp-composer-config-btn__icon {
  width: 12px !important;
  height: 12px !important;
  font-size: 12px !important;
}

.mcp-composer-config-btn__text {
  font-size: 11px;
}

.mcp-composer-clear {
  flex-shrink: 0;
  height: 28px;
  margin: 0;
  padding: 0 2px;
  border: none;
  background: transparent;
  font-size: 12px;
  line-height: 28px;
  color: rgba(0, 0, 0, 0.45);
  cursor: pointer;
  position: relative;
  z-index: 1;
  transition: color 0.15s ease, opacity 0.15s ease;

  &:hover:not(:disabled) {
    color: rgba(0, 0, 0, 0.65);
  }

  &:disabled {
    color: rgba(0, 0, 0, 0.25);
    cursor: not-allowed;
  }
}

.mcp-composer-action {
  flex-shrink: 0;
  position: relative;
  z-index: 1;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  cursor: not-allowed;
  color: rgba(0, 0, 0, 0.3);
  background: #f0f0f0;
  transition: background 0.2s ease, color 0.2s ease, transform 0.15s ease;

  &.is-ready,
  &.is-stop {
    cursor: pointer;
    color: #fff;
    background: @primary-color;
  }

  &.is-ready:hover,
  &.is-stop:hover {
    filter: brightness(1.06);
  }

  &.is-ready:active,
  &.is-stop:active {
    transform: scale(0.96);
  }

  &[disabled]:not(.is-stop) {
    cursor: not-allowed;
  }
}

.mcp-composer-stop-mark {
  display: block;
  width: 7px;
  height: 7px;
  border-radius: 2px;
  background: currentColor;
}

.mcp-composer-action-send {
  font-size: 18px;
  line-height: 1;
}
</style>
