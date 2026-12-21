<template>
  <base-dialog :width="620" @cancel="cancelDialog">
    <div slot="header">{{ dialogTitle }}</div>
    <div slot="body">
      <a-alert v-if="hint" type="warning" show-icon class="mb-3" :message="hint" />
      <div v-if="secretName" class="mb-2">
        <span class="text-color-secondary mr-1">{{ $t('common.name') }}:</span>
        <span>{{ secretName }}</span>
      </div>
      <div v-if="previousExpiresAt" class="mb-2">
        <span class="text-color-secondary mr-1">{{ $t('aice.aiproxy.rotate.previous_expires_at') }}:</span>
        <span>{{ formatTime(previousExpiresAt) }}</span>
      </div>
      <div v-if="expiresAt" class="mb-2">
        <span class="text-color-secondary mr-1">{{ $t('aice.aiproxy.expires_at') }}:</span>
        <span>{{ formatTime(expiresAt) }}</span>
      </div>
      <div v-if="secretPrefix" class="mb-2">
        <span class="text-color-secondary mr-1">{{ $t('aice.aiproxy.secret_prefix') }}:</span>
        <span>{{ secretPrefix }}</span>
      </div>
      <div class="access-code-block">
        <copy class="access-code-copy" :message="secret" />
        <pre class="mb-0 access-code">{{ secret }}</pre>
      </div>
    </div>
    <div slot="footer">
      <a-button type="primary" @click="cancelDialog">{{ $t('aice.aiproxy.secret_dialog_close') }}</a-button>
    </div>
  </base-dialog>
</template>

<script>
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'

export default {
  name: 'AiVirtualKeySecretDialog',
  mixins: [DialogMixin, WindowsMixin],
  computed: {
    secret () {
      return (this.params && this.params.secret) || ''
    },
    secretPrefix () {
      return (this.params && this.params.secretPrefix) || ''
    },
    secretName () {
      return (this.params && this.params.name) || ''
    },
    dialogTitle () {
      if (this.params && this.params.title) return this.params.title
      return this.$t('aice.aiproxy.virtual_key_secret_dialog_title')
    },
    hint () {
      return (this.params && this.params.hint) || ''
    },
    previousExpiresAt () {
      return (this.params && this.params.previousExpiresAt) || ''
    },
    expiresAt () {
      return (this.params && this.params.expiresAt) || ''
    },
  },
  methods: {
    formatTime (val) {
      return val ? this.$moment(val).format('YYYY-MM-DD HH:mm:ss') : '-'
    },
  },
}
</script>

<style lang="less" scoped>
.access-code-block {
  position: relative;
  padding: 12px 36px 12px 12px;
  background: #f5f5f5;
  border-radius: 4px;
}
.access-code-copy {
  position: absolute;
  top: 8px;
  right: 8px;
}
.access-code {
  white-space: pre-wrap;
  word-break: break-all;
  background: transparent;
  font-size: 13px;
}
</style>
