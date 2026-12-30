/**
 * 单 Modal 内视图栈：push / pop、子页 submit、header 返回。
 * 用法：data 里 stackEntryKey、stackTitleMap；实现 getStackPanelRefMap()。
 */
export default {
  data () {
    return {
      subViewSubmitting: false,
      view: '',
      viewStack: [],
    }
  },
  computed: {
    stackRoot () {
      return this.viewStack[0] || ''
    },
    showStackBack () {
      return this.viewStack.length > 1
    },
    isCurrentStackRoot () {
      return this.view === this.stackRoot
    },
  },
  methods: {
    initViewStack (entry) {
      const root = String(entry || '').trim() || 'main'
      this.view = root
      this.viewStack = [root]
    },
    pushView (name) {
      if (!name || this.view === name) return
      this.viewStack.push(name)
      this.view = name
    },
    popView () {
      if (this.viewStack.length <= 1) return
      this.viewStack.pop()
      this.view = this.viewStack[this.viewStack.length - 1] || this.stackRoot
    },
    stackTitle (viewKey, titleMap = {}) {
      const meta = titleMap[viewKey] || {}
      const labelKey = meta.titleKey
      if (!labelKey) return ''
      if (viewKey === 'agent') {
        return this.$t(labelKey)
      }
      return this.$t('common.create') + this.$t(labelKey)
    },
    getStackPanelRef () {
      const map = typeof this.getStackPanelRefMap === 'function'
        ? this.getStackPanelRefMap()
        : {}
      return map[this.view] || null
    },
    async handleStackPanelConfirm () {
      const ref = this.getStackPanelRef()
      if (!ref || typeof ref.submit !== 'function') return
      this.subViewSubmitting = true
      try {
        await ref.submit()
      } finally {
        this.subViewSubmitting = false
      }
    },
  },
}
