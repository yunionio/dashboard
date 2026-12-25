<template>
  <div class="mcp-chat-container" :class="{ 'is-chat-test': isChatTest }">
    <div class="chat-header" :class="{ 'chat-header--mcp': isMcpResource }">
      <template v-if="isChatTest">
        <div class="chat-toolbar">
          <div class="chat-toolbar-field chat-toolbar-field--model">
            <div class="chat-toolbar-label">{{ $t('aice.aiproxy.client_model_select') }}</div>
            <a-select
              v-model="selectedChatModelId"
              class="chat-test-model-select"
              :loading="chatModelsLoading"
              :placeholder="$t('aice.aiproxy.client_model_select')"
              :dropdownMatchSelectWidth="false"
              @change="onChatModelChange">
              <a-select-option
                v-for="opt in chatModelOptions"
                :key="opt.id"
                :value="opt.id">
                {{ opt.id }}
              </a-select-option>
            </a-select>
          </div>
          <div class="chat-toolbar-field chat-toolbar-field--protocol">
            <div class="chat-toolbar-label">{{ $t('ai.mcp.chat_test.protocol') }}</div>
            <a-radio-group
              v-model="chatProtocol"
              size="small"
              button-style="solid"
              class="chat-test-protocol-select"
              @change="onChatProtocolChange">
              <a-radio-button
                v-for="item in chatProtocolOptions"
                :key="item.value"
                :value="item.value">
                {{ item.label }}
              </a-radio-button>
            </a-radio-group>
          </div>
          <div class="chat-toolbar-field chat-toolbar-field--vk">
            <div class="chat-toolbar-label">{{ $t('aice.aiproxy.virtual_key') }}</div>
            <base-select
              v-model="selectedVirtualKeyId"
              resource="ai_virtual_keys"
              :params="virtualKeySelectParams"
              :extra-opts="virtualKeyExtraOpts"
              filterable
              version="v2"
              class="chat-test-vk-select"
              :select-props="virtualKeySelectProps"
              @change="onVirtualKeySelectChange"
              @update:item="onVirtualKeyItemSelected" />
            <div v-if="virtualKeyRevealError" class="chat-toolbar-error">{{ virtualKeyRevealError }}</div>
          </div>
          <div class="chat-toolbar-actions">
            <a-tooltip :title="$t('aice.aiproxy.playground.chat.params')">
              <a-button
                class="chat-toolbar-icon-btn"
                :type="showParams ? 'primary' : 'default'"
                icon="control"
                :aria-label="$t('aice.aiproxy.playground.chat.params')"
                @click="showParams = !showParams" />
            </a-tooltip>
            <playground-view-code
              button-class="chat-view-code-btn"
              icon="code"
              :snippets="chatCodeSnippets" />
            <a-tooltip :title="$t('aice.aiproxy.playground.chat.clear')">
              <a-button
                class="chat-toolbar-icon-btn"
                icon="delete"
                :disabled="!messages.length || loading"
                :aria-label="$t('aice.aiproxy.playground.chat.clear')"
                @click="handleClear" />
            </a-tooltip>
          </div>
        </div>
      </template>
      <template v-else>
        <div class="chat-header-title">
          <h3>{{ $t('ai.mcp.chat') }}</h3>
          <a-popover
            v-if="isMcpResource && mcpTools.length > 0"
            v-model="toolsPopoverVisible"
            :title="$t('ai.mcp.available_tools')"
            placement="bottomRight"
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
            <a-button
              size="small"
              type="link">
              {{ $t('ai.mcp.show_tools') }} ({{ mcpTools.length }})
            </a-button>
          </a-popover>
        </div>
        <div class="chat-toolbar-actions">
          <a-tooltip :title="$t('ai.mcp.clear')">
            <a-button
              class="chat-toolbar-icon-btn"
              icon="delete"
              :disabled="!messages.length || loading"
              :aria-label="$t('ai.mcp.clear')"
              @click="handleClear" />
          </a-tooltip>
        </div>
      </template>
    </div>

    <a-alert
      v-if="mcpNeedsRoutingUpdate"
      type="warning"
      show-icon
      class="mb-2"
      :message="$t('ai.mcp.update_routing_required_hint')" />

    <div class="chat-body" :class="{ 'chat-body--with-params': isChatTest && showParams }">
      <div class="chat-main">
        <div class="chat-messages" ref="messagesContainer">
          <div class="chat-messages-inner">
            <div v-if="showWelcome" class="chat-welcome">
              <div class="chat-welcome-icon">
                <icon type="ai" />
              </div>
              <h2 class="chat-welcome-title">{{ $t('aice.aiproxy.playground.chat.welcome_title') }}</h2>
              <p class="chat-welcome-desc">{{ $t('aice.aiproxy.playground.chat.welcome_desc') }}</p>
              <div v-if="getChatTestModel()" class="chat-welcome-model">
                <span class="chat-welcome-model-label">{{ $t('aice.aiproxy.client_model_select') }}</span>
                <a-tag color="blue">{{ getChatTestModel() }}</a-tag>
              </div>
              <div class="chat-welcome-samples">
                <button
                  v-for="(sample, sampleIndex) in welcomeSamples"
                  :key="sampleIndex"
                  type="button"
                  class="chat-welcome-sample"
                  @click="selectSamplePrompt(sample)">
                  <span>{{ sample }}</span>
                  <a-icon type="arrow-right" />
                </button>
              </div>
              <div v-if="!canSend && chatTestConfigMissingReason" class="chat-welcome-hint">
                <a-icon type="info-circle" />
                <span>{{ chatTestConfigMissingReason }}</span>
              </div>
            </div>

            <template v-else>
              <div
                v-for="(message, index) in messages"
                :key="index"
                :class="['message-item', message.role, { 'is-error': message.isError, 'is-streaming': loading && index === streamingMessageIndex }]">
                <div v-if="message.role === 'assistant'" class="message-avatar">
                  <icon type="ai" class="message-avatar-ai" />
                </div>
                <div class="message-content">
                  <div v-if="message.role === 'assistant'" class="message-meta">
                    <span class="message-sender">{{ message.model || $t('aice.aiproxy.playground.chat.assistant') }}</span>
                    <span v-if="loading && index === streamingMessageIndex" class="message-streaming-state">
                      <a-icon type="loading" />
                      {{ $t('ai.mcp.thinking') }}
                    </span>
                  </div>
                  <template v-if="isChatTest && message.role === 'assistant'">
                    <div
                      v-if="message.reasoning"
                      class="message-reasoning"
                      :class="{ 'is-expanded': isReasoningExpanded(index) }">
                      <button type="button" class="reasoning-toggle" @click="toggleReasoning(index)">
                        <a-icon class="reasoning-arrow" :type="isReasoningExpanded(index) ? 'down' : 'right'" />
                        <span>{{ $t('ai.mcp.chat_test.reasoning') }}</span>
                      </button>
                      <div v-if="isReasoningExpanded(index)" class="reasoning-content">
                        <vue-markdown :source="getMessageContent(message.reasoning)" />
                      </div>
                    </div>
                    <div v-if="message.content" class="message-text">
                      <vue-markdown :source="getMessageContent(message.content)" />
                    </div>
                  </template>
                  <template v-else-if="message.content">
                    <div class="message-text message-text-stream">
                      <!-- 流式阶段用纯文本；白空格保留真实换行，但不强制断词 -->
                      <div
                        v-if="loading && index === streamingMessageIndex"
                        class="stream-plain">{{ message.content }}</div>
                      <vue-markdown v-else :source="getMessageContent(message.content)" />
                    </div>
                  </template>
                  <div
                    v-if="loading && index === streamingMessageIndex && !message.content && !message.reasoning"
                    class="message-thinking">
                    <span class="thinking-dots"><i /><i /><i /></span>
                    <span>{{ $t('ai.mcp.thinking') }}</span>
                  </div>
                  <div v-if="message.content && !message.isError" class="message-footer">
                    <div class="message-time">{{ $moment(message.time).format('HH:mm') }}</div>
                    <a-button
                      type="link"
                      size="small"
                      class="message-copy-btn"
                      icon="copy"
                      @click="copyMessage(message)">
                      {{ $t('aice.aiproxy.playground.chat.copy') }}
                    </a-button>
                  </div>
                  <div v-else-if="message.isError" class="message-footer message-footer--error">
                    <div class="message-time">{{ $moment(message.time).format('HH:mm') }}</div>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </div>

        <div class="chat-composer-wrap">
          <div class="chat-composer" :class="{ 'is-disabled': composerDisabled }">
            <a-textarea
              ref="composerInput"
              v-model="inputMessage"
              class="chat-composer-input"
              :placeholder="chatTestInputPlaceholder"
              :auto-size="{ minRows: 2, maxRows: 8 }"
              :disabled="composerDisabled"
              @keydown="handleComposerKeydown" />
            <div class="chat-composer-footer">
              <div class="chat-composer-hint" :class="{ 'is-warning': composerHintWarning }">
                <a-icon v-if="composerHintWarning" type="info-circle" />
                <span>{{ composerHint }}</span>
              </div>
              <div class="chat-composer-actions">
                <a-button
                  v-if="loading"
                  class="chat-send-btn chat-stop-btn"
                  icon="stop"
                  @click="handleStop">
                  {{ $t('aice.aiproxy.playground.chat.stop') }}
                </a-button>
                <a-button
                  v-else
                  type="primary"
                  class="chat-send-btn"
                  icon="send"
                  :disabled="!canSubmit"
                  @click="handleSend">
                  {{ $t('ai.mcp.send') }}
                </a-button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <chat-params-sidebar
        v-if="isChatTest && showParams"
        :temperature.sync="chatTemperature"
        :top-p.sync="chatTopP"
        :max-tokens.sync="chatMaxTokens"
        :system-prompt.sync="systemPrompt"
        @update:temperature="onChatParamsChange"
        @update:topP="onChatParamsChange"
        @update:maxTokens="onChatParamsChange"
        @update:systemPrompt="onChatParamsChange"
        @close="showParams = false"
        @reset="handleResetParams" />
    </div>
  </div>
</template>

<script>
import VueMarkdown from 'vue-markdown'
import WindowsMixin from '@/mixins/windows'
import { resolveModelCategoryFromList } from '@Ai/constants/aiModelCategory'
import { getAiproxyVirtualKeySelectParams } from '@Ai/constants/aiproxyResources'
import { revealVirtualKey } from '@Ai/utils/aiproxyVirtualKeyApi'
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
import { hasPermission } from '@/utils/auth'
import { extractAiproxyError } from '@Ai/utils/aiproxyFormat'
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
import ChatParamsSidebar from './ParamsSidebar.vue'

export default {
  name: 'AiChat',
  components: {
    VueMarkdown,
    ChatParamsSidebar,
    PlaygroundViewCode,
  },
  mixins: [WindowsMixin],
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
  },
  data () {
    return {
      messages: [],
      inputMessage: '',
      loading: false,
      streamingMessageIndex: -1,
      mcpTools: [],
      toolsPopoverVisible: false,
      selectedVirtualKeyId: '',
      selectedVirtualKey: '',
      virtualKeyExtraOpts: [],
      virtualKeyRevealError: '',
      virtualKeyFetchPromise: null,
      virtualKeyRequestSeq: 0,
      endpointUrl: '',
      endpointLoading: false,
      virtualKeyLoading: false,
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
      showParams: true,
      chatTemperature: 1,
      chatTopP: 1,
      chatMaxTokens: undefined,
    }
  },
  computed: {
    isMcpResource () {
      return this.mode === 'mcpResource'
    },
    isChatTest () {
      return this.mode === 'chatTest'
    },
    canRevealVirtualKey () {
      return hasPermission({ key: 'ai_virtual_keys_perform_reveal' })
    },
    selectedVirtualKeyKnown () {
      return !!this.selectedVirtualKey && !isPlaceholderApiKey(`Bearer ${this.selectedVirtualKey}`)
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
        virtualKey: this.selectedVirtualKey || '<YOUR_API_KEY>',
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
    showWelcome () {
      return this.isChatTest && this.messages.length === 0 && !this.loading
    },
    welcomeSamples () {
      return [1, 2, 3].map(i => this.$t(`aice.aiproxy.playground.chat.sample_prompt_${i}`))
    },
    canSend () {
      if (this.mcpNeedsRoutingUpdate) return false
      if (this.isChatTest) return !!this.chatTestConfig
      return true
    },
    composerDisabled () {
      return this.loading || this.mcpNeedsRoutingUpdate
    },
    canSubmit () {
      return !this.loading && !!String(this.inputMessage || '').trim() && this.canSend
    },
    composerHint () {
      if (this.mcpNeedsRoutingUpdate) {
        return this.$t('ai.mcp.update_routing_required_hint')
      }
      if (this.isChatTest && !this.canSend) {
        return this.chatTestConfigMissingReason || this.$t('ai.mcp.chat_test.api_key_required')
      }
      return this.$t('aice.aiproxy.playground.chat.shortcut_hint')
    },
    composerHintWarning () {
      return this.mcpNeedsRoutingUpdate || (this.isChatTest && !this.canSend)
    },
    mcpNeedsRoutingUpdate () {
      return this.isMcpResource && !String(this.data?.aiproxy_routing_id || '').trim()
    },
    chatTestInputPlaceholder () {
      if (this.isChatTest) {
        return this.$t('aice.aiproxy.playground.chat.input_placeholder')
      }
      return this.$t('ai.mcp.input_placeholder')
    },
    chatTestConfigMissingReason () {
      if (!this.isChatTest || this.canSend) return ''
      if (!this.selectedVirtualKeyId) {
        return this.$t('aice.llm_deployment.chat_test_select_vk')
      }
      if (this.virtualKeyLoading || this.endpointLoading) {
        return this.$t('common.loading')
      }
      if (!this.selectedVirtualKeyKnown) {
        if (this.virtualKeyRevealError) return this.virtualKeyRevealError
        if (!this.canRevealVirtualKey) return this.$t('aice.aiproxy.virtual_key_unavailable_hint')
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
    virtualKeySelectProps () {
      return {
        placeholder: this.$t('aice.llm_deployment.chat_test_select_vk'),
        allowClear: true,
        loading: this.virtualKeyLoading,
      }
    },
    chatProtocolOptions () {
      return [
        { value: 'openai', label: this.$t('aice.aiproxy.protocol.openai') },
        { value: 'anthropic', label: this.$t('aice.aiproxy.protocol.anthropic') },
      ]
    },
  },
  watch: {
    initialVirtualKeyId (val) {
      if (this.isChatTest && val) {
        this.applyInitialVirtualKey(val)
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
  },
  created () {
    if (this.isMcpResource) {
      this.initGreetingMessage()
      this.fetchMcpTools()
    } else {
      this.loadChatTestEndpoint()
      this.loadChatTestModels()
      if (this.initialVirtualKeyId) {
        this.applyInitialVirtualKey(this.initialVirtualKeyId)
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
        content: this.$t('ai.mcp.greeting'),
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
      this.loading = true

      const assistantMessage = {
        role: 'assistant',
        content: '',
        ...(this.isChatTest ? { model: this.getChatTestModel(), reasoning: '', rawContent: '' } : {}),
        time: new Date(),
      }
      this.messages.push(assistantMessage)
      const assistantMessageIndex = this.messages.length - 1
      this.streamingMessageIndex = assistantMessageIndex
      const userMessageIndex = assistantMessageIndex - 1
      let history = []
      if (this.isMcpResource) {
        const greetingText = this.$t('ai.mcp.greeting')
        history = this.messages
          .slice(0, userMessageIndex)
          .filter(m => !m.isError)
          .filter(m => !(m.role === 'assistant' && m.content === greetingText))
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
    onVirtualKeySelectChange (id) {
      this.onVirtualKeyChange(id)
    },
    onVirtualKeyItemSelected (item) {
      if (!this.isChatTest || !item?.id) return
      if (item.name) {
        this.virtualKeyExtraOpts = [{ id: item.id, name: item.name }]
      }
    },
    resolveVirtualKeyId (id) {
      if (!id) return ''
      if (typeof id === 'object') {
        return String(id.key || id.id || '').trim()
      }
      return String(id).trim()
    },
    onVirtualKeyChange (id) {
      const virtualKeyId = this.resolveVirtualKeyId(id)
      this.virtualKeyRequestSeq += 1
      this.selectedVirtualKeyId = virtualKeyId
      this.selectedVirtualKey = ''
      this.virtualKeyRevealError = ''
      this.virtualKeyFetchPromise = null
      this.virtualKeyLoading = false
      if (!virtualKeyId) {
        this.virtualKeyExtraOpts = []
        this.applyChatTestConfig()
        return Promise.resolve('')
      }
      return this.fetchVirtualKeySecret(virtualKeyId)
    },
    async fetchVirtualKeySecret (id) {
      const virtualKeyId = this.resolveVirtualKeyId(id)
      if (!virtualKeyId) {
        this.selectedVirtualKey = ''
        this.virtualKeyExtraOpts = []
        this.virtualKeyRevealError = ''
        this.virtualKeyFetchPromise = null
        this.applyChatTestConfig()
        return ''
      }
      if (!this.canRevealVirtualKey) {
        this.selectedVirtualKey = ''
        this.virtualKeyRevealError = this.$t('aice.aiproxy.virtual_key_unavailable_hint')
        this.applyChatTestConfig()
        return ''
      }
      const seq = ++this.virtualKeyRequestSeq
      this.virtualKeyLoading = true
      this.selectedVirtualKey = ''
      this.virtualKeyRevealError = ''
      this.applyChatTestConfig()
      const task = Promise.resolve().then(async () => {
        try {
          const entry = await revealVirtualKey(virtualKeyId)
          if (seq !== this.virtualKeyRequestSeq) return ''
          this.selectedVirtualKey = entry.secret
          if (entry.name) {
            this.virtualKeyExtraOpts = [{ id: virtualKeyId, name: entry.name }]
          }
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
          this.applyChatTestConfig()
        }
      })
      this.virtualKeyFetchPromise = task
      return task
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
    handleComposerKeydown (event) {
      if (!event || event.isComposing || event.keyCode === 229) return
      if (event.key !== 'Enter') return
      if (event.shiftKey) return
      if (!this.canSubmit) return
      event.preventDefault()
      this.handleSend()
    },
    selectSamplePrompt (sample) {
      const text = String(sample || '').trim()
      if (!text) return
      this.inputMessage = text
      this.$nextTick(() => {
        const input = this.$refs.composerInput
        if (input && typeof input.focus === 'function') {
          input.focus()
        }
      })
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
    applyInitialVirtualKey (virtualKeyId) {
      const id = this.resolveVirtualKeyId(virtualKeyId)
      if (!id) return Promise.resolve('')
      this.virtualKeyExtraOpts = []
      return this.onVirtualKeyChange(id)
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

.mcp-chat-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: #f6f8fb;
  color: rgba(0, 0, 0, 0.85);
}

.chat-header {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 60px;
  padding: 10px 16px;
  background: #fff;
  border-bottom: 1px solid #eceff3;

  h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: rgba(0, 0, 0, 0.85);
  }
}

.chat-header-title {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.chat-toolbar {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  width: 100%;
  flex-wrap: wrap;
}

.chat-toolbar-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;

  &--model {
    flex: 1 1 200px;
  }

  &--protocol {
    flex: 0 0 auto;
  }

  &--vk {
    flex: 1.2 1 190px;
  }
}

.chat-toolbar-label {
  font-size: 12px;
  line-height: 1.2;
  color: rgba(0, 0, 0, 0.5);
  white-space: nowrap;
}

.chat-test-model-select,
.chat-test-vk-select {
  width: 100%;
  min-width: 0;
}

.chat-test-protocol-select {
  display: flex;

  /deep/ .ant-radio-button-wrapper {
    height: 32px;
    line-height: 30px;
    padding: 0 12px;
    font-size: 13px;
  }
}

.chat-toolbar-error {
  color: #ff4d4f;
  font-size: 12px;
  line-height: 1.2;
}

.chat-toolbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
  padding-bottom: 1px;

  .chat-toolbar-icon-btn {
    width: 32px;
    height: 32px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .chat-view-code-btn {
    height: 32px;
    padding: 0 12px;
    display: inline-flex;
    align-items: center;
  }
}

.chat-body {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  position: relative;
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
  position: relative;
}

.chat-messages {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 20px 8px;
}

.chat-messages-inner {
  width: 100%;
  max-width: 920px;
  min-height: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
}

.chat-welcome {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 32px 12px 24px;
}

.chat-welcome-icon {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: linear-gradient(135deg, #e6f4ff, #d6e9ff);
  color: @primary-color;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  margin-bottom: 16px;
}

.chat-welcome-title {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.85);
}

.chat-welcome-desc {
  margin: 0 0 14px;
  max-width: 520px;
  font-size: 13px;
  line-height: 1.6;
  color: rgba(0, 0, 0, 0.55);
}

.chat-welcome-model {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
  font-size: 12px;
  color: rgba(0, 0, 0, 0.5);
}

.chat-welcome-model-label {
  white-space: nowrap;
}

.chat-welcome-samples {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  max-width: 680px;
  margin-bottom: 14px;
}

.chat-welcome-sample {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  max-width: 100%;
  border: 1px solid #e5e9f0;
  border-radius: 10px;
  background: #fff;
  color: rgba(0, 0, 0, 0.75);
  font-size: 13px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    border-color: fade(@primary-color, 45%);
    color: @primary-color;
    box-shadow: 0 2px 8px fade(@primary-color, 10%);
  }

  .anticon {
    font-size: 11px;
    color: rgba(0, 0, 0, 0.35);
    flex-shrink: 0;
  }

  &:hover .anticon {
    color: @primary-color;
  }
}

.chat-welcome-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #d48806;
}

.message-item {
  display: flex;
  align-items: flex-start;
  margin-bottom: 22px;

  &.user {
    justify-content: flex-end;

    .message-content {
      max-width: 78%;
      margin-left: 80px;
      padding: 10px 14px;
      background: #eaf3ff;
      color: rgba(0, 0, 0, 0.85);
      border-radius: 12px 12px 4px 12px;
    }

    .message-text {
      line-height: 1.65;
    }

    .message-footer {
      margin-top: 4px;
    }

    .message-time,
    .message-copy-btn {
      color: rgba(0, 0, 0, 0.45);
    }
  }

  &.assistant {
    .message-avatar {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: #eef5ff;
      color: @primary-color;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      margin-top: 2px;

      .message-avatar-ai {
        font-size: 16px;
        color: @primary-color;
      }
    }

    .message-content {
      flex: 1;
      min-width: 0;
      margin-left: 12px;
      padding: 0;
      background: transparent;
    }
  }

  &.is-error .message-content {
    background: #fff2f0;
    border: 1px solid #ffccc7;
    border-radius: 8px;
    padding: 10px 12px;
  }
}

.message-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 20px;
  margin-bottom: 4px;
}

.message-sender {
  font-size: 13px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.78);
}

.message-streaming-state {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: @primary-color;
}

.message-reasoning {
  margin: 6px 0 10px;
  border: 1px solid #e9edf2;
  border-radius: 8px;
  background: #fafbfc;
  overflow: hidden;
}

.reasoning-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 8px 10px;
  border: 0;
  background: transparent;
  color: rgba(0, 0, 0, 0.55);
  font-size: 12px;
  text-align: left;
  cursor: pointer;

  &:hover {
    color: rgba(0, 0, 0, 0.8);
  }
}

.reasoning-arrow {
  font-size: 10px;
  color: rgba(0, 0, 0, 0.4);
}

.reasoning-content {
  padding: 8px 12px 10px;
  border-top: 1px solid #eef1f5;
  max-height: 320px;
  overflow-y: auto;
  font-size: 12px;
  line-height: 1.6;
  color: rgba(0, 0, 0, 0.55);
}

.message-text {
  font-size: 14px;
  line-height: 1.7;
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

  /deep/ p:first-child,
  /deep/ h1:first-child,
  /deep/ h2:first-child,
  /deep/ h3:first-child,
  /deep/ h4:first-child,
  /deep/ h5:first-child,
  /deep/ h6:first-child,
  /deep/ ul:first-child,
  /deep/ ol:first-child,
  /deep/ blockquote:first-child,
  /deep/ pre:first-child,
  /deep/ table:first-child {
    margin-top: 0;
  }

  /deep/ p:last-child,
  /deep/ h1:last-child,
  /deep/ h2:last-child,
  /deep/ h3:last-child,
  /deep/ h4:last-child,
  /deep/ h5:last-child,
  /deep/ h6:last-child,
  /deep/ ul:last-child,
  /deep/ ol:last-child,
  /deep/ blockquote:last-child,
  /deep/ pre:last-child,
  /deep/ table:last-child {
    margin-bottom: 0;
  }

  /deep/ h1,
  /deep/ h2,
  /deep/ h3,
  /deep/ h4,
  /deep/ h5,
  /deep/ h6 {
    margin: 16px 0 8px;
    font-weight: 600;
    line-height: 1.4;
    color: rgba(0, 0, 0, 0.85);
  }

  /deep/ h1 { font-size: 1.5em; }
  /deep/ h2 { font-size: 1.3em; }
  /deep/ h3 { font-size: 1.1em; }

  /deep/ p {
    margin: 8px 0;
  }

  /deep/ ul,
  /deep/ ol {
    margin: 8px 0;
    padding-left: 24px;
  }

  /deep/ li {
    margin: 4px 0;
  }

  /deep/ blockquote {
    margin: 10px 0;
    padding: 4px 12px;
    border-left: 3px solid #c9d4e3;
    background: #f8fafc;
    color: rgba(0, 0, 0, 0.6);
  }

  /deep/ code {
    padding: 2px 5px;
    background: #f2f4f7;
    border: 1px solid #e5e9f0;
    border-radius: 4px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
    font-size: 0.9em;
    color: #b42318;
  }

  /deep/ pre {
    margin: 12px 0;
    padding: 12px 14px;
    background: #1f242c;
    border-radius: 8px;
    overflow-x: auto;
    color: #e6edf3;

    code {
      padding: 0;
      border: 0;
      background: transparent;
      color: inherit;
      font-size: 13px;
      line-height: 1.6;
    }
  }

  /deep/ a {
    color: @primary-color;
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
    border: 1px solid #e8ecf1;
    border-radius: 6px;
    background: #fff;
    font-size: 13px;
    line-height: 1.5;

    th,
    td {
      border: 1px solid #e8ecf1;
      padding: 8px 12px;
      text-align: left;
      white-space: nowrap;
      vertical-align: top;
    }

    th {
      background: #f7f9fc;
      font-weight: 600;
      color: rgba(0, 0, 0, 0.85);
    }

    tr:nth-child(even) td {
      background: #fcfdff;
    }
  }

  /deep/ hr {
    margin: 16px 0;
    border: none;
    border-top: 1px solid #e8ecf1;
  }

  /deep/ img {
    max-width: 100%;
    height: auto;
    border-radius: 6px;
    margin: 8px 0;
  }
}

.message-item.is-error .message-text {
  color: #cf1322;
}

.message-thinking {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 0;
  font-size: 13px;
  color: rgba(0, 0, 0, 0.5);
}

.thinking-dots {
  display: inline-flex;
  gap: 4px;

  i {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: @primary-color;
    opacity: 0.35;
    animation: chat-thinking-bounce 1.2s infinite ease-in-out;

    &:nth-child(2) {
      animation-delay: 0.15s;
    }

    &:nth-child(3) {
      animation-delay: 0.3s;
    }
  }
}

@keyframes chat-thinking-bounce {
  0%,
  80%,
  100% {
    opacity: 0.25;
    transform: translateY(0);
  }

  40% {
    opacity: 1;
    transform: translateY(-2px);
  }
}

.message-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 6px;
  min-height: 22px;
}

.message-time {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.38);
}

.message-copy-btn {
  padding: 0;
  height: auto;
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
  opacity: 0;
  transition: opacity 0.2s;

  .anticon {
    font-size: 12px;
    margin-right: 4px;
  }

  &:hover {
    color: @primary-color;
  }
}

.message-item:hover .message-copy-btn,
.message-item.is-streaming .message-copy-btn {
  opacity: 1;
}

.chat-composer-wrap {
  flex: none;
  padding: 8px 20px 16px;
}

.chat-composer {
  max-width: 920px;
  margin: 0 auto;
  padding: 10px 12px 8px;
  background: #fff;
  border: 1px solid #dfe4ea;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
  transition: border-color 0.2s, box-shadow 0.2s;

  &:focus-within {
    border-color: fade(@primary-color, 65%);
    box-shadow: 0 0 0 2px fade(@primary-color, 10%), 0 2px 10px rgba(15, 23, 42, 0.06);
  }

  &.is-disabled {
    opacity: 0.9;
  }

  /deep/ textarea {
    padding: 2px 2px 4px;
    border: 0 !important;
    box-shadow: none !important;
    resize: none;
    background: transparent;
    font-size: 14px;
    line-height: 1.6;
    color: rgba(0, 0, 0, 0.85);
  }
}

.chat-composer-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 4px;
}

.chat-composer-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
  line-height: 1.4;
  color: rgba(0, 0, 0, 0.42);

  &.is-warning {
    color: #d48806;
  }
}

.chat-composer-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.chat-send-btn {
  height: 32px;
  padding: 0 14px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.chat-stop-btn {
  color: #cf1322;
  border-color: #ffccc7;
  background: #fff2f0;

  &:hover,
  &:focus {
    color: #a8071a;
    border-color: #ffa39e;
    background: #fff1f0;
  }
}

.mcp-chat-container > .ant-alert {
  flex: none;
  margin: 12px 16px 0;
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
    color: @primary-color;
    margin-bottom: 4px;
  }

  .tool-desc {
    font-size: 12px;
    color: #666;
    line-height: 1.4;
  }
}

@media (max-width: 960px) {
  .chat-header {
    padding: 10px 12px;
  }

  .chat-messages {
    padding: 16px 12px 8px;
  }

  .chat-composer-wrap {
    padding: 8px 12px 12px;
  }

  .chat-params-sidebar {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    z-index: 10;
    width: 280px;
    max-width: 86%;
    height: 100%;
    box-shadow: -4px 0 16px rgba(15, 23, 42, 0.12);
  }
}
</style>
