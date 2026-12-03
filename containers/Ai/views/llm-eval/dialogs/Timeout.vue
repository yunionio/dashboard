<template>
  <base-dialog @cancel="cancelDialog">
    <div slot="header">{{ $t('aice.llm_eval.edit_timeout') }}</div>
    <div slot="body">
      <dialog-selected-tips
        :name="$t('aice.llm_eval')"
        :count="params.data.length"
        :action="$t('aice.llm_eval.edit_timeout')" />
      <a-form-model
        ref="form"
        :model="form"
        :rules="rules"
        :label-col="{ span: 8 }"
        :wrapper-col="{ span: 14 }"
        class="mt-3">
        <a-form-model-item :label="$t('aice.llm_eval.max_duration_seconds')" prop="max_duration_seconds">
          <llm-eval-timeout-field v-model="form.max_duration_seconds" />
          <template v-slot:extra>{{ $t('aice.llm_eval.create.max_duration_seconds_help') }}</template>
        </a-form-model-item>
      </a-form-model>
      <dialog-table class="mt-2" :data="params.data" :columns="params.columns.slice(0, 3)" />
    </div>
    <div slot="footer">
      <a-button type="primary" :loading="loading" @click="handleConfirm">{{ $t('dialog.ok') }}</a-button>
      <a-button @click="cancelDialog">{{ $t('dialog.cancel') }}</a-button>
    </div>
  </base-dialog>
</template>

<script>
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import { validateModelForm } from '@/utils/validate'
import LlmEvalTimeoutField from '../components/TimeoutField'
import { EVAL_TIMEOUT_MAX_SECONDS } from '../constants'

export default {
  name: 'LlmEvalTimeoutDialog',
  components: {
    LlmEvalTimeoutField,
  },
  mixins: [DialogMixin, WindowsMixin],
  data () {
    const row = (this.params.data && this.params.data[0]) || {}
    return {
      loading: false,
      form: {
        max_duration_seconds: Number(row.max_duration_seconds) > 0 ? Number(row.max_duration_seconds) : 0,
      },
      rules: {
        max_duration_seconds: [{ validator: this.validateMaxDuration }],
      },
    }
  },
  methods: {
    validateMaxDuration (rule, value, callback) {
      if (value == null || value === '') return callback()
      const n = Number(value)
      if (!Number.isInteger(n) || n < 0 || n > EVAL_TIMEOUT_MAX_SECONDS) {
        callback(new Error(this.$t('aice.llm_eval.create.max_duration_seconds_invalid')))
        return
      }
      callback()
    },
    async handleConfirm () {
      await validateModelForm(this.$refs.form)
      this.loading = true
      try {
        await this.params.onManager('update', {
          id: this.params.data[0].id,
          managerArgs: {
            data: {
              max_duration_seconds: Number(this.form.max_duration_seconds) || 0,
            },
          },
        })
        this.cancelDialog()
      } finally {
        this.loading = false
      }
    },
  },
}
</script>
