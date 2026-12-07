<template>
  <div class="form-actions">
    <a-tooltip v-if="showOk && okTooltip" :title="okTooltip" :placement="okTooltipPlacement || 'top'">
      <span class="form-actions-ok-wrap">
        <a-button
          v-bind="okButtonProps"
          :type="okType"
          :loading="loading"
          :disabled="okDisabled"
          @click="$emit('ok')">
          {{ displayOkText }}
        </a-button>
      </span>
    </a-tooltip>
    <a-button
      v-else-if="showOk"
      v-bind="okButtonProps"
      :type="okType"
      :loading="loading"
      :disabled="okDisabled"
      @click="$emit('ok')">
      {{ displayOkText }}
    </a-button>
    <slot name="between" />
    <a-button v-if="showCancel" :disabled="loading" @click="$emit('cancel')">
      {{ displayCancelText }}
    </a-button>
  </div>
</template>

<script>
export default {
  name: 'FormActions',
  props: {
    loading: {
      type: Boolean,
      default: false,
    },
    okText: {
      type: String,
      default: '',
    },
    cancelText: {
      type: String,
      default: '',
    },
    okType: {
      type: String,
      default: 'primary',
    },
    okDisabled: {
      type: Boolean,
      default: false,
    },
    okButtonProps: {
      type: Object,
      default: () => ({}),
    },
    showCancel: {
      type: Boolean,
      default: true,
    },
    showOk: {
      type: Boolean,
      default: true,
    },
    okTooltip: {
      type: String,
      default: '',
    },
    okTooltipPlacement: {
      type: String,
      default: '',
    },
  },
  computed: {
    displayOkText () {
      return this.okText || this.$t('dialog.ok')
    },
    displayCancelText () {
      return this.cancelText || this.$t('dialog.cancel')
    },
  },
}
</script>

<style lang="less" scoped>
/* ant-modal-footer 的 button+button 间距只作用于 footer 直接子节点；
   FormActions 包一层后需自行补齐（dialog / page-footer 共用） */
.form-actions {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

/* disabled 按钮无法触发 hover，tooltip 需包一层可聚焦节点 */
.form-actions-ok-wrap {
  display: inline-block;
}
</style>
