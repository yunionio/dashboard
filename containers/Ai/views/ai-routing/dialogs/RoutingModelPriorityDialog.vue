<template>
  <base-dialog :width="560" @cancel="cancelDialog">
    <div slot="header">{{ $t('aice.aiproxy.routing_model_priority.title') }}</div>
    <div slot="body">
      <a-form-model :label-col="{ span: 7 }" :wrapper-col="{ span: 16 }">
        <a-form-model-item :label="$t('aice.aiproxy.model')">
          <div class="routing-model-target-name">{{ targetLabel }}</div>
        </a-form-model-item>
        <a-form-model-item :label="$t('aice.aiproxy.target_priority_short')" required>
          <a-input-number v-model="priority" :min="1" :precision="0" style="width: 100%" />
          <div class="text-color-help mt-1">{{ $t('aice.aiproxy.routing_model_priority.priority_hint') }}</div>
        </a-form-model-item>
        <a-form-model-item :label="$t('aice.aiproxy.target_weight_short')" required>
          <a-input-number v-model="weight" :min="1" :max="100" :precision="0" style="width: 100%" />
          <div class="text-color-help mt-1">{{ $t('aice.aiproxy.target_weight_hint') }}</div>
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

function normalizePriority (value) {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : 100
}

function normalizeWeight (value) {
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n : 1
}

export default {
  name: 'AiRoutingModelPriorityDialog',
  mixins: [DialogMixin, WindowsMixin],
  data () {
    const target = (this.params.data && this.params.data[0]) || {}
    return {
      loading: false,
      target,
      priority: normalizePriority(target.priority),
      weight: normalizeWeight(target.weight),
    }
  },
  computed: {
    targetLabel () {
      const model = this.target.ai_model_name || this.target.model_key || this.target.ai_model_id || '-'
      const provider = this.target.ai_provider_name || this.target.provider_name || ''
      return provider ? `${model} · ${provider}` : model
    },
  },
  methods: {
    async handleConfirm () {
      const priority = Number(this.priority)
      if (!Number.isInteger(priority) || priority <= 0) {
        this.$message.warning(this.$t('aice.aiproxy.routing_model_priority.priority_invalid'))
        return
      }
      const weight = Number(this.weight)
      if (!Number.isInteger(weight) || weight < 1 || weight > 100) {
        this.$message.warning(this.$t('aice.aiproxy.routing_binding_weight_invalid'))
        return
      }
      if (!this.target.id) {
        this.$message.warning(this.$t('common.error'))
        return
      }
      this.loading = true
      try {
        await this.params.onManager('update', {
          id: this.target.id,
          managerArgs: {
            data: {
              priority,
              weight,
            },
          },
        })
        this.$message.success(this.$t('common.success'))
        this.cancelDialog()
        this.params.refresh && this.params.refresh()
      } catch (e) {
        this.$message.error((e && e.message) || this.$t('common.error'))
      } finally {
        this.loading = false
      }
    },
  },
}
</script>

<style lang="less" scoped>
.routing-model-target-name {
  color: rgba(0, 0, 0, 0.85);
  font-weight: 500;
  word-break: break-all;
}
</style>
