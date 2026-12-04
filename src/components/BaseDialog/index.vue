<template>
  <!-- 默认支持拖拽 -->
  <a-modal
    v-if="drag"
    wrap-class-name="base-dialog-wrap"
    v-dialogDrag
    :visible="true"
    :destroy-on-close="true"
    :keyboard="false"
    :zIndex="zIndex"
    :width="width"
    :mask-closable="false"
    @cancel="cancel"
    v-bind="resolvedModalProps">
    <template v-slot:title>
      <div class="base-dialog-header">
        <slot name="header">Dialog default header</slot>
      </div>
    </template>
    <div class="base-dialog-body scroll-dialog-body">
      <slot name="body">
        Dialog default body
      </slot>
    </div>
    <template v-slot:footer>
      <div class="base-dialog-footer">
        <slot name="footer" />
      </div>
    </template>
  </a-modal>
  <!-- 不支持支持拖拽 -->
  <a-modal
    v-else
    wrap-class-name="base-dialog-wrap"
    :visible="true"
    :destroy-on-close="true"
    :keyboard="false"
    :zIndex="zIndex"
    :width="width"
    :mask-closable="false"
    @cancel="cancel"
    v-bind="resolvedModalProps">
    <template v-slot:title>
      <div class="base-dialog-header">
        <slot name="header">Dialog default header</slot>
      </div>
    </template>
    <div class="base-dialog-body scroll-dialog-body">
      <slot name="body">
        Dialog default body
      </slot>
    </div>
    <template v-slot:footer>
      <div class="base-dialog-footer">
        <slot name="footer" />
      </div>
    </template>
  </a-modal>
</template>

<script>
export default {
  name: 'BaseDialog',
  inject: {
    getDialogSubmitting: { default: null },
  },
  props: {
    width: {
      type: [Number, String],
      default: 800,
    },
    modalProps: {
      type: Object,
      default: () => ({}),
    },
    zIndex: {
      type: Number,
      default: 1000,
    },
    drag: {
      type: Boolean,
      default: true,
    },
  },
  provide: {
    inBaseDialog: true,
  },
  computed: {
    isSubmitting () {
      return this.getDialogSubmitting ? this.getDialogSubmitting() : false
    },
    resolvedModalProps () {
      if (!this.isSubmitting) {
        return this.modalProps
      }
      return {
        ...this.modalProps,
        closable: false,
      }
    },
  },
  methods: {
    cancel () {
      if (this.isSubmitting) {
        return
      }
      this.$emit('cancel')
    },
  },
}
</script>
