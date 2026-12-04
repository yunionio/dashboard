import * as R from 'ramda'

export default {
  props: ['params'],
  provide () {
    return {
      getDialogSubmitting: () => this.isDialogSubmitting(),
    }
  },
  computed: {
    dialogData () {
      return this.$store.getters.dialogs[this.windowId]
    },
  },
  methods: {
    isDialogSubmitting () {
      if (typeof this.loading === 'boolean') {
        return this.loading
      }
      if (typeof this.submitting === 'boolean') {
        return this.submitting
      }
      return false
    },
    cancelDialog () {
      // 提交中仅禁用 footer「取消」按钮（FormActions :loading）；右上角关闭始终可走本方法。
      if (this.params && R.is(Function, this.params.cancel)) {
        this.params.cancel()
      }
      // DialogMixin 通常与 WindowsMixin 一起使用（提供 destroyDialog/windowId）。
      // 但也存在未注入 WindowsMixin 的弹窗场景，此时应允许弹窗正常关闭而不是抛错。
      if (R.is(Function, this.destroyDialog) && this.windowId) {
        this.destroyDialog(this.windowId)
        return
      }
      // 兜底：交由外层 dialog 容器处理关闭
      this.$emit && this.$emit('cancel')
    },
    async runSubmit (fn) {
      if (this.isDialogSubmitting()) {
        return
      }
      if (typeof this.loading !== 'boolean') {
        return fn()
      }
      this.loading = true
      try {
        return await fn()
      } finally {
        this.loading = false
      }
    },
  },
}
