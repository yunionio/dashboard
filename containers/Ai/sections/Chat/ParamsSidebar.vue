<template>
  <aside class="chat-params-sidebar">
    <div class="chat-params-header">
      <div class="chat-params-title">{{ $t('aice.aiproxy.playground.chat.params') }}</div>
      <a-button type="link" class="chat-params-reset" @click="$emit('reset')">
        {{ $t('aice.aiproxy.playground.chat.reset') }}
      </a-button>
    </div>
    <div class="chat-params-body">
      <div class="chat-params-field">
        <div class="chat-params-label">{{ $t('aice.aiproxy.playground.chat.system_prompt') }}</div>
        <a-textarea
          :value="systemPrompt"
          :rows="4"
          :placeholder="$t('aice.aiproxy.playground.chat.system_prompt_placeholder')"
          @change="onSystemPrompt" />
      </div>
      <div class="chat-params-divider" />
      <div class="chat-params-field">
        <div class="chat-params-field-head">
          <div class="chat-params-label">{{ $t('aice.aiproxy.playground.chat.temperature') }}</div>
          <a-input-number
            class="chat-params-number"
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
      <div class="chat-params-field chat-params-field--last">
        <div class="chat-params-label">
          {{ $t('aice.aiproxy.playground.chat.max_tokens') }}
          <span class="chat-params-optional">({{ $t('aice.aiproxy.playground.optional') }})</span>
        </div>
        <a-input-number
          class="chat-params-max-tokens"
          :min="1"
          :value="maxTokens"
          :placeholder="$t('aice.aiproxy.playground.optional')"
          @change="onMaxTokens" />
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
  gap: 8px;
  min-height: 48px;
  padding: 8px 12px 8px 16px;
  border-bottom: 1px solid #eceff3;
}

.chat-params-title {
  font-size: 14px;
  font-weight: 500;
  color: rgba(0, 0, 0, 0.85);
}

.chat-params-reset {
  flex-shrink: 0;
  height: auto;
  padding: 0 4px;
  font-size: 14px;
}

.chat-params-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px;
}

.chat-params-field {
  margin-bottom: 20px;

  &--last {
    margin-bottom: 0;
  }
}

.chat-params-field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;

  .chat-params-label {
    margin-bottom: 0;
  }
}

.chat-params-label {
  display: block;
  font-size: 14px;
  color: rgba(0, 0, 0, 0.65);
  margin-bottom: 8px;
  line-height: 1.5715;
}

.chat-params-number {
  width: 96px;
}

.chat-params-max-tokens {
  width: 100%;
}

.chat-params-optional {
  color: rgba(0, 0, 0, 0.45);
  font-weight: normal;
}

.chat-params-divider {
  height: 1px;
  margin: 4px 0 20px;
  background: #eceff3;
}

.chat-params-field /deep/ .ant-slider {
  margin: 0 6px;
}

.chat-params-field /deep/ .ant-input-number,
.chat-params-field /deep/ .ant-input {
  font-size: 14px;
}
</style>
