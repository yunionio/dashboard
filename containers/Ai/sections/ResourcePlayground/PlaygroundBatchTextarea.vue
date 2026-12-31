<template>
  <a-textarea
    :value="value"
    :placeholder="placeholder"
    :disabled="disabled"
    :read-only="readOnly"
    allow-clear
    :auto-size="autoSize"
    class="playground-rerank-full-width playground-rerank-batch-textarea"
    :class="textareaClass"
    @input="onInput"
    @change="onChange" />
</template>

<script>
export default {
  name: 'PlaygroundBatchTextarea',
  props: {
    value: {
      type: String,
      default: '',
    },
    placeholder: {
      type: String,
      default: '',
    },
    disabled: {
      type: Boolean,
      default: false,
    },
    readOnly: {
      type: Boolean,
      default: false,
    },
    textareaClass: {
      type: [String, Object, Array],
      default: '',
    },
    autoSize: {
      type: Object,
      default () {
        return { minRows: 6 }
      },
    },
  },
  methods: {
    onInput (e) {
      this.$emit('input', e.target.value)
    },
    onChange (e) {
      this.$emit('change', e.target.value)
    },
  },
}
</script>

<style lang="less" scoped>
@import '~@/styles/less/theme.less';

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
</style>
