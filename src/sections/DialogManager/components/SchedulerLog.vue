<template>
  <base-dialog @cancel="cancelDialog" width="1000px">
    <div slot="header">{{$t('common.scheduler_log')}}</div>
    <div class="clearfix pr-2" slot="body">
      <div class="event-log-codemirror-wrap">
        <code-mirror
          v-model="showData"
          class="event-log-codemirror"
          :options="cmOptions"
          ref="codeMirrorRef"
          :is-scroll="true" />
        <div class="event-log-codemirror-actions event-log-codemirror-actions--top">
          <a-tooltip :title="$t('common.text00094')">
            <span
              class="event-log-icon-btn"
              v-clipboard:copy="showData"
              v-clipboard:success="copySuccess"
              v-clipboard:error="copyError">
              <a-icon type="copy" />
            </span>
          </a-tooltip>
        </div>
      </div>
    </div>
    <div slot="footer">
      <a-button type="primary" :loading="loading" @click="cancelDialog">{{ $t('dialog.ok') }}</a-button>
    </div>
  </base-dialog>
</template>

<script>
import * as R from 'ramda'
import yaml from 'js-yaml'
import 'codemirror/theme/3024-day.css'
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'

export default {
  name: 'SchedulerLogDialog',
  mixins: [DialogMixin, WindowsMixin],
  data () {
    return {
      loading: false,
      cmOptions: {
        tabSize: 4,
        indentUnit: 4,
        smartIndent: true,
        lineNumbers: true,
        readOnly: true,
        fixedGutter: false,
        theme: '3024-day',
        lineWrapping: false,
        mode: 'application/json',
        gutters: ['CodeMirror-lint-markers'],
        lint: true,
      },
      showData: '',
    }
  },
  created () {
    this.fetchSchedFailData()
  },
  methods: {
    fetchSchedFailData () {
      this.loading = true
      new this.$Manager('schedulers', 'v1').rpc({
        methodname: 'PostHistoryShow',
        params: {
          session_id: this.params.data.sessionId,
          log: true,
          raw: true,
        },
      }).then(res => {
        if (R.is(Object, res.data)) {
          const data = {}
          for (const key in res.data) {
            let value = res.data[key]
            if (key.startsWith('{\\') && key.endWith('}')) {
              try {
                const v = JSON.parse(value)
                value = v
              } catch (err) {}
            }
            data[key] = value
          }
          const yamlData = yaml.dump(data)
          this.cmOptions.mode = 'text/x-yaml'
          this.showData = yamlData
        } else {
          this.showData = JSON.stringify(res.data)
        }
        this.loading = false
      }).catch(err => {
        this.showData = 'No log found'
        this.loading = false
        throw err
      })
    },
    copySuccess (evt) {
      this.$message.success(this.$t('common.text00095'))
    },
    copyError () {
      this.$message.error(this.$t('common.text00096'))
    },
  },
}
</script>

<style lang="less">
@event-log-cm-line-height: 22px;
@event-log-cm-min-lines: 5;

.event-log-codemirror-wrap {
  position: relative;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  overflow: hidden;
  &:hover .event-log-codemirror-actions--top {
    opacity: 1;
    pointer-events: auto;
  }
}
.event-log-codemirror-actions--top {
  position: absolute;
  z-index: 5;
  top: 8px;
  right: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;
}
.event-log-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  cursor: pointer;
  color: rgba(0, 0, 0, 0.65);
  line-height: 1;
  &:hover {
    color: var(--antd-wave-shadow-color, #1890ff);
    border-color: var(--antd-wave-shadow-color, #1890ff);
  }
}
.event-log-codemirror {
  .CodeMirror {
    background: #f7f7f7;
    color: #3a3432;
    min-height: @event-log-cm-line-height * @event-log-cm-min-lines + 12px;
    height: auto;
  }
  .CodeMirror-scroll {
    min-height: @event-log-cm-line-height * @event-log-cm-min-lines + 12px;
    overflow-x: auto !important;
  }
  .cm-s-3024-day.CodeMirror,
  .cm-s-3024-day .CodeMirror-gutters {
    background: #f7f7f7;
    border-right: 0;
  }
  .cm-s-3024-day span {
    color: #3a3432 !important;
    background: transparent !important;
  }
  .cm-s-3024-day span.cm-error,
  .cm-s-3024-day span.cm-string {
    color: #3a3432 !important;
  }
  .cm-s-3024-day span.cm-comment {
    color: #6b6563 !important;
  }
  .cm-s-3024-day .CodeMirror-lint-line-error,
  .cm-s-3024-day .CodeMirror-lint-line-warning {
    background-color: transparent !important;
  }
}
</style>
