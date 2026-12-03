<template>
  <aside class="chat-params-sidebar">
    <div class="chat-params-title">{{ $t('aice.aiproxy.playground.chat.params') }}</div>
    <div class="chat-params-field">
      <div class="chat-params-label">{{ $t('aice.aiproxy.playground.chat.temperature') }}</div>
      <a-slider
        :min="0"
        :max="2"
        :step="0.01"
        :value="temperature"
        @change="onTemperature" />
      <a-input-number
        :min="0"
        :max="2"
        :step="0.01"
        :value="temperature"
        style="width: 100%"
        @change="onTemperature" />
    </div>
    <div class="chat-params-field">
      <div class="chat-params-label">{{ $t('aice.aiproxy.playground.chat.top_p') }}</div>
      <a-slider
        :min="0"
        :max="1"
        :step="0.01"
        :value="topP"
        @change="onTopP" />
      <a-input-number
        :min="0"
        :max="1"
        :step="0.01"
        :value="topP"
        style="width: 100%"
        @change="onTopP" />
    </div>
    <div class="chat-params-field">
      <div class="chat-params-label">
        {{ $t('aice.aiproxy.playground.chat.max_tokens') }}
        <span class="chat-params-optional">({{ $t('aice.aiproxy.playground.optional') }})</span>
      </div>
      <a-input-number
        :min="1"
        :value="maxTokens"
        style="width: 100%"
        :placeholder="$t('aice.aiproxy.playground.optional')"
        @change="onMaxTokens" />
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
  },
  methods: {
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
  width: 220px;
  flex-shrink: 0;
  padding: 12px 14px;
  background: #fff;
  border-left: 1px solid #e8e8e8;
  overflow-y: auto;
}

.chat-params-title {
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 12px;
  color: rgba(0, 0, 0, 0.85);
}

.chat-params-field {
  margin-bottom: 16px;
}

.chat-params-label {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.65);
  margin-bottom: 6px;
}

.chat-params-optional {
  color: rgba(0, 0, 0, 0.45);
  font-weight: normal;
}
</style>
