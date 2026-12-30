<template>
  <a-tooltip v-if="!createOk" :title="tooltipText">
    <span :class="linkClass" @click.prevent>{{ displayLabel }}</span>
  </a-tooltip>
  <a
    v-else
    href="javascript:;"
    :class="linkClass"
    @click.prevent.stop="$emit('create')">{{ displayLabel }}</a>
</template>

<script>
import { getAiproxyStackAccessMeta } from '@Ai/utils/aiproxyStackAccess'

export default {
  name: 'StackCreateLink',
  props: {
    kind: {
      type: String,
      required: true,
    },
    label: {
      type: String,
      default: '',
    },
  },
  computed: {
    displayLabel () {
      const text = String(this.label || '').trim()
      if (text) return text
      if (this.kind === 'provider') return this.$t('aice.aiproxy.add_provider')
      return this.$t('cloudenv.go_create')
    },
    accessMeta () {
      return getAiproxyStackAccessMeta(this.kind)
    },
    createOk () {
      return this.accessMeta.createOk
    },
    tooltipText () {
      const key = this.accessMeta.createTooltipKey || 'ai.mcp.aiproxy_no_create'
      return this.$t(key)
    },
    linkClass () {
      return this.createOk ? '' : 'text-color-help aiproxy-stack-link--disabled'
    },
  },
}
</script>

<style lang="less" scoped>
.aiproxy-stack-link--disabled {
  cursor: not-allowed;
}
</style>
