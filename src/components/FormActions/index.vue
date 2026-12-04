<template>
  <div class="form-actions">
    <a-button
      v-if="showOk"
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
