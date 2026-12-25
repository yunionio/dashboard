<template>
  <aside class="chat-params-sidebar">
    <div class="chat-params-header">
      <div class="chat-params-title">{{ $t('aice.aiproxy.playground.chat.params') }}</div>
      <a-button
        type="link"
        size="small"
        icon="close"
        class="chat-params-close"
        :aria-label="$t('aice.aiproxy.playground.chat.params_close')"
        @click="$emit('close')" />
    </div>
    <div class="chat-params-body">
      <div class="chat-params-field">
        <div class="chat-params-label">{{ $t('aice.aiproxy.playground.chat.system_prompt') }}</div>
        <a-textarea
          :value="systemPrompt"
          :rows="4"
          :placeholder="$t('aice.aiproxy.playground.chat.system_prompt_placeholder')"
          class="chat-params-system-input"
          @change="onSystemPrompt" />
      </div>
      <div class="chat-params-divider" />
      <div class="chat-params-field">
        <div class="chat-params-field-head">
          <div class="chat-params-label">{{ $t('aice.aiproxy.playground.chat.temperature') }}</div>
          <a-input-number
            class="chat-params-number"
            size="small"
            :min="0"
            :max="2"
            :step="0.01"
            :value="temperature"
            @change="onTemperature" />
        </div>
        <a-slider
          :min="0"
          :max="2"
          :step="0.01"
          :value="temperature"
          @change="onTemperature" />
      </div>
      <div class="chat-params-field">
        <div class="chat-params-field-head">
          <div class="chat-params-label">{{ $t('aice.aiproxy.playground.chat.top_p') }}</div>
          <a-input-number
            class="chat-params-number"
            size="small"
            :min="0"
            :max="1"
            :step="0.01"
            :value="topP"
            @change="onTopP" />
        </div>
        <a-slider
          :min="0"
          :max="1"
          :step="0.01"
          :value="topP"
          @change="onTopP" />
      </div>
      <div class="chat-params-field">
        <div class="chat-params-label">
          {{ $t('aice.aiproxy.playground.chat.max_tokens') }}
          <span class="chat-params-optional">({{ $t('aice.aiproxy.playground.optional') }})</span>
        </div>
        <a-input-number
          size="small"
          :min="1"
          :value="maxTokens"
          style="width: 100%"
          :placeholder="$t('aice.aiproxy.playground.optional')"
          @change="onMaxTokens" />
      </div>
      <div class="chat-params-footer">
        <a-button size="small" icon="reload" @click="$emit('reset')">
          {{ $t('aice.aiproxy.playground.chat.reset_params') }}
        </a-button>
      </div>
    </div>
  </aside>
</template>

<script>
export default {
  name: 'ChatParamsSidebar',
  props: {
    temperature: {
      type: Number,
      default: 1,
    },
    topP: {
      type: Number,
      default: 1,
    },
    maxTokens: {
      type: Number,
      default: undefined,
    },
    systemPrompt: {
      type: String,
      default: '',
    },
  },
  methods: {
    onSystemPrompt (event) {
      const value = event && event.target ? event.target.value : event
      this.$emit('update:systemPrompt', value === undefined || value === null ? '' : String(value))
    },
    onTemperature (val) {
      const n = Number(val)
      this.$emit('update:temperature', Number.isFinite(n) ? n : 1)
    },
    onTopP (val) {
      const n = Number(val)
      this.$emit('update:topP', Number.isFinite(n) ? n : 1)
    },
    onMaxTokens (val) {
      if (val === null || val === undefined || val === '') {
        this.$emit('update:maxTokens', undefined)
        return
      }
      const n = Number(val)
      this.$emit('update:maxTokens', Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined)
    },
  },
}
</script>

<style lang="less" scoped>
@import '~@/styles/less/theme.less';

.chat-params-sidebar {
  width: 280px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: #fafbfc;
  border-left: 1px solid #eceff3;
}

.chat-params-header {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 44px;
  padding: 0 12px 0 16px;
  border-bottom: 1px solid #eceff3;
}

.chat-params-title {
  font-size: 13px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.85);
}

.chat-params-close {
  color: rgba(0, 0, 0, 0.45);
  padding: 0 4px;

  &:hover {
    color: rgba(0, 0, 0, 0.75);
  }
}

.chat-params-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 16px 16px;
}

.chat-params-field {
  margin-bottom: 16px;
}

.chat-params-field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;

  .chat-params-label {
    margin-bottom: 0;
  }
}

.chat-params-label {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.6);
  margin-bottom: 6px;
}

.chat-params-number {
  width: 88px;
}

.chat-params-optional {
  color: rgba(0, 0, 0, 0.4);
  font-weight: normal;
}

.chat-params-system-input {
  resize: vertical;
}

.chat-params-divider {
  height: 1px;
  margin: 0 0 16px;
  background: #eceff3;
}

.chat-params-footer {
  padding-top: 2px;
}

.chat-params-field /deep/ .ant-slider {
  margin: 6px 4px 0;
}
</style>
