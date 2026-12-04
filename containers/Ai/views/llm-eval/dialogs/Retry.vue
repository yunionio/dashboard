<template>
  <base-dialog @cancel="cancelDialog">
    <div slot="header">{{ $t('aice.llm_eval.retry') }}</div>
    <div slot="body">
      <dialog-selected-tips :name="$t('aice.llm_eval')" :count="params.data.length" :action="$t('aice.llm_eval.retry')" />
      <p class="mb-2">{{ $t('aice.llm_eval.retry_confirm') }}</p>
      <a-checkbox v-if="hasRunner" v-model="reuseRunner" class="d-block mb-2">{{ $t('aice.llm_eval.reuse_runner') }}</a-checkbox>
      <a-checkbox
        v-if="hasRunner"
        v-model="regradeOnly"
        :disabled="!reuseRunner"
        class="d-block mb-2">
        {{ $t('aice.llm_eval.regrade_only') }}
      </a-checkbox>
      <div v-if="regradeOnly && !hasRunner" class="text-warning mb-2">{{ $t('aice.llm_eval.regrade_requires_runner') }}</div>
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
import { EVAL_RUNNING_STATES } from '../constants'

export default {
  name: 'LlmEvalRetryDialog',
  mixins: [DialogMixin, WindowsMixin],
  data () {
    return {
      loading: false,
      reuseRunner: false,
      regradeOnly: false,
    }
  },
  computed: {
    hasRunner () {
      return !!this.params.data[0]?.runner_server_id
    },
  },
  watch: {
    reuseRunner (val) {
      if (!val) this.regradeOnly = false
    },
  },
  methods: {
    async handleConfirm () {
      if (this.regradeOnly && !this.reuseRunner) {
        this.$message.warning(this.$t('aice.llm_eval.regrade_requires_runner'))
        return
      }
      this.loading = true
      try {
        await this.params.onManager('performAction', {
          id: this.params.data[0].id,
          steadyStatus: { state: EVAL_RUNNING_STATES },
          managerArgs: {
            action: 'retry',
            data: {
              reuse_runner: this.hasRunner && this.reuseRunner,
              regrade_only: this.hasRunner && this.reuseRunner && this.regradeOnly,
            },
          },
        })
        if (this.params.vm?.refresh) {
          this.params.vm.refresh()
        }
        this.cancelDialog()
      } finally {
        this.loading = false
      }
    },
  },
}
</script>
