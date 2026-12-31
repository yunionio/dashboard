<template>
  <div class="playground-rerank-doc-text-list">
    <div class="playground-rerank-section-head">
      <div class="playground-section-title playground-rerank-section-head__title">
        {{ title }}
      </div>
      <div class="playground-doc-actions playground-rerank-section-head__actions playground-rerank-toolbar">
        <span class="playground-rerank-config-label">{{ $t('aice.aiproxy.playground.batch_mode') }}</span>
        <a-switch :checked="batchMode" :disabled="disabled" @change="onBatchModeChange" />
      </div>
    </div>

    <div class="playground-rerank-panel__docs-body">
      <a-textarea
        v-if="batchMode"
        :value="batchText"
        allow-clear
        class="playground-rerank-full-width playground-rerank-batch-textarea"
        :auto-size="batchAutoSize"
        :placeholder="batchPlaceholder"
        :disabled="disabled"
        @input="onBatchInput"
        @change="$emit('change')" />
      <div v-else class="playground-doc-list playground-rerank-full-width">
        <div
          v-for="(row, index) in items"
          :key="row.key"
          class="playground-doc-card playground-doc-card--rerank">
          <div
            class="playground-doc-card__head"
            :class="{ 'playground-doc-card__head--multiline': docMultiline[row.key] }">
            <a-textarea
              v-model="row.text"
              :auto-size="{ minRows: 1 }"
              :placeholder="rowPlaceholder"
              :disabled="disabled"
              @input="onDocTextInput(row, $event)"
              @change="$emit('change')" />
            <div
              class="playground-doc-card__actions"
              :class="{ 'playground-doc-card__actions--multiline': docMultiline[row.key] }">
              <a-button
                class="playground-doc-card__remove"
                type="link"
                icon="delete"
                :disabled="items.length <= minItems || disabled"
                @mousedown.prevent
                @click="$emit('remove', index)" />
              <a-icon
                v-show="row.text"
                type="close-circle"
                theme="filled"
                class="playground-doc-card__clear"
                @mousedown.prevent
                @click="clearDocText(row)" />
            </div>
          </div>
          <slot name="row-footer" :row="row" :index="index" />
        </div>
      </div>
      <div v-if="showActionRow" class="playground-rerank-docs-actions">
        <template v-if="!batchMode && showFooterActions">
          <a-button icon="plus" :disabled="disabled" @click="$emit('add')">
            {{ addButtonText }}
          </a-button>
          <a-button icon="delete" :disabled="clearAllDisabled || disabled" @click="$emit('clear-all')">
            {{ $t('aice.aiproxy.playground.clear') }}
          </a-button>
        </template>
        <slot name="footer-actions" />
      </div>
    </div>
  </div>
</template>

<script>
import { uuid } from '@/utils/utils'

export default {
  name: 'PlaygroundDocTextList',
  props: {
    title: {
      type: String,
      required: true,
    },
    batchMode: {
      type: Boolean,
      default: false,
    },
    batchText: {
      type: String,
      default: '',
    },
    items: {
      type: Array,
      default: () => [],
    },
    minItems: {
      type: Number,
      default: 2,
    },
    rowPlaceholder: {
      type: String,
      default: '',
    },
    batchPlaceholder: {
      type: String,
      default: '',
    },
    defaultBatchText: {
      type: String,
      default: '',
    },
    addButtonText: {
      type: String,
      required: true,
    },
    clearAllDisabled: {
      type: Boolean,
      default: false,
    },
    disabled: {
      type: Boolean,
      default: false,
    },
    /** 批量模式自动增高，不设 maxRows 即不限制最大行数 */
    batchAutoSize: {
      type: Object,
      default () {
        return { minRows: 6 }
      },
    },
    showFooterActions: {
      type: Boolean,
      default: true,
    },
  },
  data () {
    return {
      docMultiline: {},
    }
  },
  computed: {
    showActionRow () {
      if (this.batchMode) {
        return Boolean(this.$slots['footer-actions'])
      }
      return this.showFooterActions || Boolean(this.$slots['footer-actions'])
    },
  },
  watch: {
    items: {
      handler () {
        this.$nextTick(() => this.refreshAllDocLayouts())
      },
      deep: true,
    },
  },
  mounted () {
    this.$nextTick(() => this.refreshAllDocLayouts())
  },
  methods: {
    onBatchModeChange (checked) {
      this.$emit('update:batchMode', checked)
      if (checked) {
        const joined = this.items
          .map(d => String(d.text || '').trim())
          .filter(Boolean)
          .join('\n')
        this.$emit('update:batchText', joined || this.defaultBatchText)
      } else {
        const lines = String(this.batchText || '')
          .split('\n')
          .map(s => s.trim())
          .filter(Boolean)
        if (lines.length >= this.minItems) {
          this.$emit('update:items', lines.map(text => ({ key: uuid(), text })))
        }
      }
      this.$emit('batch-mode-change', checked)
      this.$nextTick(() => this.refreshAllDocLayouts())
    },
    onBatchInput (e) {
      this.$emit('update:batchText', e.target.value)
      this.$emit('change')
    },
    onDocTextInput (row, e) {
      this.updateDocLayout(row, e)
      this.reflowDocTextarea(e?.target)
      this.$emit('change')
    },
    updateDocLayout (row, e) {
      if (!row?.key) return
      const text = String(row.text ?? e?.target?.value ?? '')
      const multiline = text.includes('\n')
      if (!!this.docMultiline[row.key] === multiline) return
      this.$set(this.docMultiline, row.key, multiline)
    },
    reflowDocTextarea (ta) {
      if (!ta) return
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          ta.style.minHeight = '0px'
          ta.style.height = 'auto'
          const next = ta.scrollHeight
          if (next > 0) {
            ta.style.height = `${next}px`
          }
          this.invokeAntTextareaResize(ta)
        })
      })
    },
    invokeAntTextareaResize (ta) {
      if (!ta) return
      let el = ta.parentElement
      for (let i = 0; i < 8 && el; i++) {
        const vm = el.__vue__
        if (vm && typeof vm.resizeTextarea === 'function') {
          vm.resizeTextarea()
          return
        }
        el = el.parentElement
      }
    },
    clearDocText (row) {
      row.text = ''
      this.$set(this.docMultiline, row.key, false)
      this.$emit('change')
      this.$nextTick(() => {
        const ta = this.getDocTextareaByKey(row.key)
        if (ta) this.reflowDocTextarea(ta)
      })
    },
    getDocTextareaByKey (key) {
      if (!this.$el || !key) return null
      const heads = this.$el.querySelectorAll('.playground-doc-card--rerank .playground-doc-card__head')
      for (let i = 0; i < heads.length; i++) {
        if (this.items[i]?.key !== key) continue
        return heads[i].querySelector('textarea')
      }
      return null
    },
    refreshAllDocLayouts () {
      if (!this.$el || this.batchMode) return
      const items = this.$el.querySelectorAll('.playground-doc-card--rerank .playground-doc-card__head')
      items.forEach((head, index) => {
        const row = this.items[index]
        const ta = head.querySelector('textarea')
        if (!row || !ta) return
        this.updateDocLayout(row, { target: ta })
      })
    },
  },
}
</script>

<style lang="less" scoped>
@import '~@/styles/less/theme.less';
@import './playground-shared.less';

.playground-rerank-panel__docs-body {
  display: block;
}

.playground-rerank-docs-actions {
  flex-shrink: 0;
  display: flex;
  flex-wrap: nowrap;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

.playground-rerank-full-width {
  width: 100%;
}

.playground-rerank-batch-textarea {
  min-height: 160px;

  ::v-deep .ant-input-affix-wrapper {
    min-height: 160px;
    border-radius: 6px;
    transition: border-color 0.2s ease;

    &:hover,
    &.ant-input-affix-wrapper-focused {
      border-color: @primary-color;
    }

    textarea.ant-input {
      min-height: 160px;
      border-radius: 6px;
      padding: 8px 12px;
      line-height: 2;
    }
  }

  ::v-deep textarea.ant-input {
    min-height: 160px;
    max-height: none !important;
    border-radius: 6px;
    padding: 8px 12px;
    line-height: 2;
    overflow-y: hidden;
    transition: border-color 0.2s ease;

    &:hover,
    &:focus {
      border-color: @primary-color;
    }
  }
}

.playground-rerank-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;

  &__title {
    flex-shrink: 0;
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
  }

  &__actions {
    margin-left: auto;
  }
}

.playground-rerank-toolbar {
  gap: 8px 12px;
}

.playground-rerank-config-label {
  font-size: 13px;
  line-height: 20px;
  color: rgba(0, 0, 0, 0.65);
  white-space: nowrap;
}

/* 与 RerankPanel scoped 一致：仅外层卡片描边，内层 textarea 无边框 */
.playground-doc-card--rerank {
  background: #fff;
  transition: border-color 0.2s ease;

  &:hover,
  &:focus-within {
    border-color: @primary-color;
  }

  .playground-doc-card__head {
    position: relative;
    display: block;

    &:hover,
    &:focus-within {
      .playground-doc-card__clear {
        opacity: 1;
        pointer-events: auto;
      }

      .playground-doc-card__remove:not(.ant-btn-disabled) {
        opacity: 1;
        pointer-events: auto;
      }
    }

    ::v-deep textarea.ant-input {
      padding: 6px 48px 6px 8px;
      line-height: 1.5;
      background: transparent;
      border: none !important;
      resize: none;
      overflow: hidden;
      box-shadow: none !important;

      &:focus {
        border: none !important;
        box-shadow: none !important;
      }
    }
  }

  .playground-doc-card__actions {
    position: absolute;
    right: 8px;
    z-index: 3;
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    gap: 8px;
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;

    > * {
      pointer-events: auto;
    }

    &--multiline {
      top: 8px;
      bottom: 8px;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      transform: none;

      .playground-doc-card__clear {
        order: 1;
      }

      .playground-doc-card__remove {
        order: 2;
        margin-top: auto;
      }
    }
  }

  .playground-doc-card__clear,
  .playground-doc-card__remove {
    box-sizing: border-box;
    width: 14px;
    height: 14px;
    min-width: 14px;
    padding: 0;
    line-height: 1;
    flex-shrink: 0;
  }

  .playground-doc-card__clear {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    color: rgba(0, 0, 0, 0.25);
    cursor: pointer;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s ease, color 0.15s ease;

    ::v-deep svg {
      display: block;
    }

    &:hover {
      color: rgba(0, 0, 0, 0.45);
    }
  }

  .playground-doc-card__remove {
    position: static;
    display: inline-flex !important;
    align-items: center;
    justify-content: center;
    margin: 0;
    color: #ff4d4f;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s ease;

    &.ant-btn-link {
      width: 14px;
      height: 14px;
      min-width: 14px !important;
      padding: 0;
      border: none;
    }

    ::v-deep .anticon {
      display: block;
      margin: 0;
      font-size: 12px;
      line-height: 1;
    }

    &:hover,
    &:focus {
      color: #ff4d4f;
    }

    &.ant-btn-disabled {
      opacity: 0 !important;
      pointer-events: none;
    }
  }
}
</style>
