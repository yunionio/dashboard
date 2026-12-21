<template>
  <base-dialog :width="620" @cancel="cancelDialog">
    <div slot="header">{{ $t('aice.aiproxy.rotate.title') }}</div>
    <div slot="body">
      <a-alert type="info" show-icon class="mb-3" :message="$t('aice.aiproxy.rotate.hint')" />
      <a-form-model :label-col="{ span: 7 }" :wrapper-col="{ span: 16 }">
        <a-form-model-item :label="$t('aice.aiproxy.rotate.grace_period')">
          <a-radio-group v-model="mode">
            <a-radio :value="3600">{{ $t('aice.aiproxy.rotate.grace_1h') }}</a-radio>
            <a-radio :value="0">{{ $t('aice.aiproxy.rotate.grace_0') }}</a-radio>
            <a-radio value="custom">{{ $t('aice.aiproxy.rotate.grace_custom') }}</a-radio>
          </a-radio-group>
          <div v-if="mode === 'custom'" class="mt-2 d-flex align-items-center">
            <a-input-number v-model="customSeconds" :min="0" :max="86400" style="width: 180px" />
            <span class="text-color-help ml-2">{{ $t('aice.aiproxy.rotate.grace_seconds_unit') }}</span>
          </div>
          <div class="text-color-help mt-2">{{ $t('aice.aiproxy.rotate.grace_hint') }}</div>
        </a-form-model-item>
      </a-form-model>
    </div>
    <div slot="footer">
      <form-actions :loading="loading" @ok="handleConfirm" @cancel="cancelDialog" />
    </div>
  </base-dialog>
</template>

<script>
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import { Manager } from '@/utils/manager'
import { isValidApiKeySecret } from '@Ai/utils/aiproxyVirtualKeyApi'
import { extractAiproxyError, unwrapAiproxyActionData } from '@Ai/utils/aiproxyFormat'

export default {
  name: 'AiVirtualKeyRotateDialog',
  mixins: [DialogMixin, WindowsMixin],
  data () {
    return {
      loading: false,
      mode: 3600,
      customSeconds: 1800,
    }
  },
  computed: {
    target () {
      return (this.params.data && this.params.data[0]) || {}
    },
    graceSeconds () {
      return this.mode === 'custom' ? Number(this.customSeconds) : Number(this.mode)
    },
  },
  methods: {
    async handleConfirm () {
      const seconds = this.graceSeconds
      if (!Number.isFinite(seconds) || seconds < 0 || seconds > 86400) {
        this.$message.warning(this.$t('aice.aiproxy.rotate.grace_invalid'))
        return
      }
      this.loading = true
      try {
        const res = await new Manager('ai_virtual_keys').performAction({
          id: this.target.id,
          action: 'rotate',
          data: { grace_period_seconds: seconds },
        })
        const result = unwrapAiproxyActionData(res, 'ai_virtual_key')
        const secret = result.virtual_key || ''
        if (isValidApiKeySecret(secret)) {
          this.createDialog('AiVirtualKeySecretDialog', {
            secret,
            secretPrefix: result.secret_prefix || '',
            name: result.name || this.target.name || '',
            title: this.$t('aice.aiproxy.rotate.secret_title'),
            hint: this.$t('aice.aiproxy.rotate.secret_hint'),
            previousExpiresAt: result.previous_expires_at || '',
            expiresAt: result.expires_at || '',
          })
        } else if (seconds > 0) {
          this.$message.warning(this.$t('aice.aiproxy.virtual_key_unavailable_hint'))
        }
        this.$message.success(seconds === 0
          ? this.$t('aice.aiproxy.rotate.success_immediate')
          : this.$t('aice.aiproxy.rotate.success_grace', [seconds]))
        this.cancelDialog()
        this.params.refresh && this.params.refresh()
      } catch (e) {
        this.$message.error(extractAiproxyError(e) || this.$t('common.error'))
      } finally {
        this.loading = false
      }
    },
  },
}
</script>
