<template>
  <span class="playground-view-code">
    <a-button
      size="small"
      :class="buttonClass"
      :icon="icon"
      :disabled="disabled"
      @click="open">
      {{ $t('aice.aiproxy.playground.view_code') }}
    </a-button>
    <a-modal
      :title="$t('aice.aiproxy.playground.view_code')"
      :visible="visible"
      :footer="null"
      :width="760"
      destroy-on-close
      @cancel="close">
      <a-tabs v-model="activeTab" size="small" class="playground-view-code__tabs">
        <a-tab-pane key="curl" tab="curl" />
        <a-tab-pane key="python" tab="Python" />
        <a-tab-pane key="node" tab="Node.js" />
      </a-tabs>
      <div class="playground-view-code__card">
        <div class="playground-view-code__header">
          <span class="playground-view-code__lang">{{ langLabel }}</span>
          <copy class="playground-view-code__copy" :message="activeSnippet" />
        </div>
        <div class="playground-view-code__body">
          <code-mirror
            v-if="visible"
            :key="activeTab"
            :value="activeSnippet"
            :options="activeCmOptions" />
        </div>
      </div>
    </a-modal>
  </span>
</template>

<script>
import 'codemirror/mode/shell/shell'
import 'codemirror/mode/python/python'
import 'codemirror/mode/javascript/javascript'
import 'codemirror/theme/material-darker.css'

const TAB_META = {
  curl: { mode: 'shell', label: 'bash' },
  python: { mode: 'python', label: 'python' },
  node: { mode: 'javascript', label: 'javascript' },
}

export default {
  name: 'PlaygroundViewCode',
  props: {
    snippets: {
      type: Object,
      default: () => ({ curl: '', python: '', node: '' }),
    },
    buttonClass: {
      type: String,
      default: '',
    },
    icon: {
      type: String,
      default: '',
    },
    disabled: {
      type: Boolean,
      default: false,
    },
  },
  data () {
    return {
      visible: false,
      activeTab: 'curl',
    }
  },
  computed: {
    activeSnippet () {
      const key = this.activeTab
      return String((this.snippets && this.snippets[key]) || '')
    },
    langLabel () {
      return (TAB_META[this.activeTab] && TAB_META[this.activeTab].label) || 'bash'
    },
    activeCmOptions () {
      const meta = TAB_META[this.activeTab] || TAB_META.curl
      return {
        mode: meta.mode,
        theme: 'material-darker',
        readOnly: true,
        lineNumbers: false,
        lineWrapping: true,
        tabSize: 2,
        styleActiveLine: false,
        cursorBlinkRate: -1,
        viewportMargin: Infinity,
      }
    },
  },
  methods: {
    open () {
      this.activeTab = 'curl'
      this.visible = true
    },
    close () {
      this.visible = false
    },
  },
}
</script>

<style lang="less" scoped>
.playground-view-code__tabs {
  margin-bottom: 0;
}

.playground-view-code__card {
  margin-top: 8px;
  border-radius: 6px;
  overflow: hidden;
  background: #282c34;
  border: 1px solid rgba(0, 0, 0, 0.2);
}

.playground-view-code__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 32px;
  padding: 0 12px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.65);
  background: #21252b;
}

.playground-view-code__lang {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
  letter-spacing: 0.02em;
  text-transform: lowercase;
}

.playground-view-code__copy {
  line-height: 1;
  cursor: pointer;
  color: rgba(255, 255, 255, 0.75);

  /deep/ .copy-icon,
  /deep/ svg,
  /deep/ .anticon {
    color: rgba(255, 255, 255, 0.75) !important;
    fill: rgba(255, 255, 255, 0.75);
  }

  &:hover {
    color: #fff;

    /deep/ .copy-icon,
    /deep/ svg,
    /deep/ .anticon {
      color: #fff !important;
      fill: #fff;
    }
  }
}

.playground-view-code__body {
  /deep/ .CodeMirror {
    height: auto;
    min-height: 220px;
    max-height: 420px;
    padding: 12px 16px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
    font-size: 13px;
    line-height: 1.55;
    color: #abb2bf;
    background: #282c34;
  }

  /deep/ .CodeMirror-scroll {
    max-height: 420px;
    min-height: 196px;
  }

  /deep/ .CodeMirror-gutters {
    display: none;
  }

  /* Atom One Dark–ish tweaks on material-darker tokens */
  /deep/ .cm-s-material-darker.CodeMirror {
    background: #282c34;
    color: #abb2bf;
  }

  /deep/ .cm-s-material-darker .CodeMirror-cursor {
    border-left-color: transparent;
  }

  /deep/ .cm-s-material-darker span.cm-comment {
    color: #5c6370;
    font-style: italic;
  }

  /deep/ .cm-s-material-darker span.cm-keyword {
    color: #c678dd;
  }

  /deep/ .cm-s-material-darker span.cm-string,
  /deep/ .cm-s-material-darker span.cm-string-2 {
    color: #98c379;
  }

  /deep/ .cm-s-material-darker span.cm-number {
    color: #d19a66;
  }

  /deep/ .cm-s-material-darker span.cm-atom,
  /deep/ .cm-s-material-darker span.cm-builtin {
    color: #56b6c2;
  }

  /deep/ .cm-s-material-darker span.cm-def,
  /deep/ .cm-s-material-darker span.cm-variable-2,
  /deep/ .cm-s-material-darker span.cm-property {
    color: #61aeee;
  }

  /deep/ .cm-s-material-darker span.cm-variable,
  /deep/ .cm-s-material-darker span.cm-variable-3 {
    color: #e06c75;
  }

  /deep/ .cm-s-material-darker span.cm-operator {
    color: #abb2bf;
  }

  /deep/ .cm-s-material-darker span.cm-meta {
    color: #61aeee;
  }
}
</style>
