<script>
import { h } from 'vue'
import * as R from 'ramda'
import { hasPermission } from '@/utils/auth'
import { getListSelectMeta } from '@/utils/common/tableActions'

export default {
  name: 'PageListActionButton',
  props: {
    item: {
      type: Object,
    },
    row: {
      type: Object,
    },
    rows: {
      type: Array,
    },
    buttonType: {
      type: String,
      default: 'link',
    },
    buttonSize: {
      type: String,
      default: 'default',
    },
    buttonStyle: {
      type: Object,
    },
    buttonBlock: {
      type: Boolean,
      default: false,
    },
    popoverTrigger: Boolean,
  },
  computed: {
    label () {
      return this.item && this.item.label
    },
    actionMeta () {
      return this.normalizeMeta(this.item && this.item.meta)
    },
    extraMeta () {
      return this.normalizeMeta(this.item && this.item.extraMeta)
    },
    requireListSelectOptions () {
      if (this.row || !this.item) return null
      const flag = this.item.requireListSelect
      if (!flag) return null
      if (flag === true) return {}
      if (typeof flag === 'object' && !Array.isArray(flag)) return flag
      return null
    },
    listSelectMeta () {
      const opts = this.requireListSelectOptions
      if (!opts) return { validate: true }
      return getListSelectMeta(this.rows, opts)
    },
    disabled () {
      if (!this.item) return true
      const actionMeta = this.actionMeta
      const isListSelect = this.listSelectMeta.validate
      const isValidate = actionMeta.validate
      const isExtraValidate = this.extraMeta && this.extraMeta.validate
      let isPermission = true
      if (this.item.permission && this.row) {
        isPermission = hasPermission({ key: this.item.permission, resourceData: this.row })
      }
      if (this.item.permission && !this.row && this.rows && this.rows.length && actionMeta.buttonType !== 'primary') {
        isPermission = this.rows.every(item => {
          return hasPermission({ key: this.item.permission, resourceData: item })
        })
      }
      if (this.item.permission && !this.row && ((!this.rows || !this.rows.length) || actionMeta.buttonType === 'primary')) {
        isPermission = hasPermission({ key: this.item.permission, resourceData: null })
      }
      return !isListSelect || !isValidate || !isPermission || !isExtraValidate
    },
    tooltip () {
      if (!this.listSelectMeta.validate && this.listSelectMeta.tooltip) {
        return this.listSelectMeta.tooltip
      }
      return this.actionMeta.tooltip || (this.extraMeta && this.extraMeta.tooltip)
    },
    hasTooltip () {
      const t = this.tooltip
      return !(t == null || t === false || t === '')
    },
    tooltipTitle () {
      const t = this.tooltip
      if (!t) return null
      if (typeof t === 'string') {
        return (
          <div class="page-list-action-tooltip-title">
            { t }
          </div>
        )
      }
      return t
    },
  },
  methods: {
    isVueComponentInstance (val) {
      if (!val || typeof val !== 'object' || Array.isArray(val)) return false
      if (val.$ != null) return true
      if (val.$el != null || val.$props != null || val.$emit != null) return true
      return false
    },
    normalizeMeta (metaField) {
      let raw = null
      try {
        raw = R.is(Function, metaField) ? metaField(this.row) : null
      } catch (e) {
        return { validate: true }
      }
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return { validate: true }
      }
      if (this.isVueComponentInstance(raw)) {
        return { validate: true }
      }
      const meta = {
        validate: Object.prototype.hasOwnProperty.call(raw, 'validate') ? !!raw.validate : true,
      }
      if (raw.tooltip != null && raw.tooltip !== false && raw.tooltip !== '') {
        meta.tooltip = raw.tooltip
      }
      if (raw.buttonType) meta.buttonType = raw.buttonType
      return meta
    },
    handleClick (e) {
      e.stopPropagation()
      if (this.disabled || !this.item) return
      this.$emit('hidden-popover', e)
      if (R.is(Function, this.item.action)) {
        this.item.action(this.row)
      }
    },
    handlePopoverClick (e) {
      e.stopPropagation()
      this.$emit('click', e)
    },
    getTooltipPopupContainer (node) {
      return (node && node.parentElement) || document.body
    },
  },
  render () {
    if (!this.item) return null
    const actionMeta = this.actionMeta || { validate: true }
    const btnType = actionMeta.buttonType || this.buttonType
    let action
    if (this.popoverTrigger) {
      action = <a-button class={ btnType === 'primary' ? 'page-list-action-dropdown-btn' : '' } style={ this.buttonStyle } block={ this.buttonBlock } size={ this.buttonSize } type={ btnType } disabled={ this.disabled } onClick={ this.handlePopoverClick }>{ this.label }<icon class='ml-1 page-list-action-dropdown-icon' type='pull-down' /></a-button>
    } else {
      action = <a-button style={ this.buttonStyle } block={ this.buttonBlock } size={ this.buttonSize } type={ btnType } disabled={ this.disabled } onClick={ this.handleClick }>{ this.label }</a-button>
    }
    if (!this.popoverTrigger) {
      const triggerStyle = this.buttonBlock
        ? { display: 'block', width: '100%', textAlign: 'center' }
        : { display: 'inline-block' }
      const trigger = <span class="page-list-action-tooltip-trigger" style={ triggerStyle }>{ action }</span>
      action = <a-tooltip
        placement="left"
        destroyTooltipOnHide={ false }
        getPopupContainer={ this.getTooltipPopupContainer }
        trigger={ this.hasTooltip ? ['hover'] : [] }
        title={ this.hasTooltip ? this.tooltipTitle : undefined }>{ trigger }</a-tooltip>
    }
    if (this.item.render) {
      action = this.item.render(this.row, { style: this.buttonStyle, block: this.buttonBlock, size: this.buttonSize, type: btnType, disabled: this.disabled, onClick: this.handleClick }, h)
    }
    return action
  },
}
</script>

<style lang="less" scoped>
.page-list-action-dropdown-btn {
  .page-list-action-dropdown-icon {
    color: inherit;
  }
}
</style>
