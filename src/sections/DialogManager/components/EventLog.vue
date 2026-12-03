<template>
  <base-dialog @cancel="cancelDialog" width="1000px">
    <div slot="header">{{$t('common.text00093')}}</div>
    <div class="clearfix pr-2" slot="body">
      <div class="info-wrapper d-flex flex-wrap pb-3" v-if="params.currentData">
        <div class="info-item" v-for="(item, index) in columns" :key="index">
          <div class="label">{{ item.title }}</div>
          <div class="value">{{ item.formatter ? item.formatter({ row: currentData }) : currentData[item.field] }}</div>
        </div>
      </div>
      <div class="event-log-codemirror-wrap">
        <code-mirror
          v-model="showData"
          class="event-log-codemirror"
          :options="cmOptions"
          ref="codeMirrorRef" />
        <div class="event-log-codemirror-actions event-log-codemirror-actions--top">
          <a-tooltip v-if="sessionId" :title="$t('common.view_scheduler_log')">
            <span class="event-log-icon-btn" @click.stop="showLog">
              <a-icon type="file-text" />
            </span>
          </a-tooltip>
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
      <div v-if="screenShotId" class="float-right mt-2">
        <a-button type="link" size="small" @click="viewScreenshot">{{ $t('common.view_screenshot') }}</a-button>
      </div>
      <div v-if="screenshotUrl" class="screenshot-wrapper mt-5">
        <img style="width: 100%" :src="screenshotUrl" />
        <div class="btn-wrapper">
          <div class="screen-download" @click="downloadScreenshot">{{ $t('common.download_screenshot') }}</div>
        </div>
      </div>
    </div>
    <div slot="footer" class="d-flex justify-content-between" v-if="params.currentData">
      <a-button :disabled="prevDisabled" @click="changeCurrentData('prev')"> <a-icon type="left" />{{ $t('common.prev_one') }}</a-button>
      <a-button :disabled="nextDisabled" @click="changeCurrentData('next')">{{ $t('common.next_one') }} <a-icon type="right" /></a-button>
    </div>
    <div slot="footer" v-else>
      <a-button type="primary" @click="cancelDialog">{{ $t('dialog.ok') }}</a-button>
    </div>
  </base-dialog>
</template>

<script>
import get from 'lodash/get'
import 'codemirror/theme/3024-day.css'
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import {
  getTimeTableColumn,
} from '@/utils/common/tableColumn'
import { formatEventLogNotes } from '@/utils/common/eventLogNotes'

export default {
  name: 'EventLogDialog',
  mixins: [DialogMixin, WindowsMixin],
  data () {
    const notes = get(this.params, 'currentData.notes', this.params.data)
    const { text, mode } = formatEventLogNotes(notes)
    return {
      cmOptions: {
        tabSize: 4,
        indentUnit: 4,
        smartIndent: true,
        lineNumbers: true,
        readOnly: true,
        theme: '3024-day',
        // 关闭自动换行：长 JSON 值换行时续行会从最左列开始，看起来像 value 未缩进
        lineWrapping: mode === 'text/plain',
        mode,
      },
      showData: text,
      currentData: this.params.currentData || {},
      columns: [
        {
          field: 'id',
          title: '#ID',
        },
        getTimeTableColumn({
          field: 'start_time',
          title: this.$t('common_156'),
        }),
        {
          field: 'obj_type',
          title: this.$t('scope.text_653'),
          formatter: ({ row }) => {
            const { _i18n = {} } = row
            return _i18n.obj_type || (this.$te(`dictionary.${row.obj_type}`) ? this.$t(`dictionary.${row.obj_type}`) : row.obj_type)
          },
        },
        {
          field: 'obj_name',
          title: this.$t('table.title.res_name'),
        },
        {
          field: 'action',
          title: this.$t('common.operation_type'),
          formatter: ({ row }) => {
            const action = get(row, '_i18n.action', row.action)
            return action
          },
        },
        {
          field: 'severity',
          title: this.$t('common_log_table_key.severity'),
        },
        {
          field: 'service',
          title: this.$t('table.title.service'),
          formatter: ({ row }) => {
            return row._i18n?.service || row.service
          },
        },
        {
          field: 'kind',
          title: this.$t('common_log_table_key.kind'),
        },
        {
          field: 'success',
          title: this.$t('table.title.action_result'),
          formatter: ({ row }) => {
            const txt = row.success ? this.$t('common_159') : this.$t('common_160')
            return txt
          },
        },
        {
          field: 'user',
          title: this.$t('table.title.sponsor'),
        },
        {
          field: 'owner_tenant',
          title: this.$t('table.title.owner_project'),
          formatter: ({ row }) => {
            let txt = row.owner_tenant || '-'
            if (row.owner_domain) {
              txt += `(${row.owner_domain})`
            }
            return txt
          },
        },
      ],
      screenshotUrl: '',
      canvas: null,
    }
  },
  computed: {
    sessionId () {
      if (this.showData && this.showData.includes('=>sched_fail') && this.showData.includes('session_id=')) {
        const str = this.showData.replaceAll('\\', '')
        return str.match(/session_id="(.*?)"/)[1]
      }
      return ''
    },
    dataList () {
      const list = Object.keys(this.params.listData || {}).map(key => {
        return this.params.listData[key]
      })
      list.sort((a, b) => a.index - b.index)
      return list.map(item => item.data)
    },
    currentIndex () {
      return this.dataList.findIndex(item => item.id === this.currentData.id)
    },
    prevDisabled () {
      return this.currentIndex === 0
    },
    nextDisabled () {
      return this.currentIndex === this.dataList.length - 1
    },
    screenShotId () {
      if (this.currentData?.action === 'guest_panicked') {
        try {
          const notes = JSON.parse(get(this.params, 'currentData.notes', this.params.data) || '{}')
          return notes.screen_dump_name || ''
        } catch (e) {
          return ''
        }
      }
      return ''
    },
  },
  created () {
    if (this.params.handleSelect) {
      this.params.handleSelect(this.currentData)
    }
    if (this.screenShotId) {
      this.viewScreenshot()
    }
  },
  methods: {
    ppmToPNGDataURL (base64Data) {
      // 解码 Base64
      const binaryStr = atob(base64Data)
      // 解析 PPM 头信息
      const lines = binaryStr.split('\n')
      let width = 720
      let height = 400
      if (lines.length > 3) {
        const size = lines[1].split(' ')
        if (size.length === 2) {
          width = parseInt(size[0])
          height = parseInt(size[1])
        }
      }
      // 创建 Canvas
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      const imageData = ctx.createImageData(width, height)
      // 找到像素数据开始位置（跳过3行头部）
      let dataStart = 0
      let lineCount = 0
      for (let i = 0; i < binaryStr.length; i++) {
        if (binaryStr[i] === '\n') {
          lineCount++
          if (lineCount === 3) {
            dataStart = i + 1
            break
          }
        }
      }
      // 解析 RGB 像素数据
      const pixelData = new Uint8Array(binaryStr.length - dataStart)
      for (let i = 0; i < pixelData.length; i++) {
        pixelData[i] = binaryStr.charCodeAt(dataStart + i)
      }
      // 填充到 ImageData
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const idx = (y * width + x) * 4
          const pixelIdx = (y * width + x) * 3
          if (pixelIdx + 2 < pixelData.length) {
            imageData.data[idx] = pixelData[pixelIdx] // R
            imageData.data[idx + 1] = pixelData[pixelIdx + 1] // G
            imageData.data[idx + 2] = pixelData[pixelIdx + 2] // B
            imageData.data[idx + 3] = 255 // Alpha
          }
        }
      }
      ctx.putImageData(imageData, 0, 0)
      this.canvas = canvas
      // 转换为 PNG Data URL
      return canvas.toDataURL('image/png')
    },
    changeCurrentData (type) {
      const index = this.currentIndex + (type === 'prev' ? -1 : 1)
      this.currentData = this.dataList[index]
      this.params.handleSelect(this.currentData)
      const { text, mode } = formatEventLogNotes(this.currentData.notes)
      this.showData = this.params.getShowData ? this.params.getShowData(this.currentData) : text
      this.setCodeMirrorMode(mode)
    },
    setCodeMirrorMode (mode) {
      if (this._isDestroyed) return
      const wrap = mode === 'text/plain'
      if (this.cmOptions.mode === mode && this.cmOptions.lineWrapping === wrap) return
      this.cmOptions.mode = mode
      this.cmOptions.lineWrapping = wrap
      const cm = this.$refs.codeMirrorRef?.cminstance
      if (cm) {
        cm.setOption('mode', mode)
        cm.setOption('lineWrapping', wrap)
      }
    },
    showLog () {
      this.createDialog('SchedulerLogDialog', {
        data: {
          sessionId: this.sessionId,
        },
      })
    },
    copySuccess (evt) {
      this.$message.success(this.$t('common.text00095'))
    },
    copyError () {
      this.$message.error(this.$t('common.text00096'))
    },
    async viewScreenshot () {
      try {
        const res = await new this.$Manager(`servers/${this.currentData.obj_id}/screen-dump-show`, 'v2').list({
          params: {
            object_name: this.screenShotId,
          },
        })
        if (res.data?.screen_dump) {
          this.screenshotUrl = this.ppmToPNGDataURL(res.data.screen_dump.replace('data:application/octet-stream;base64,', ''))
        } else {
          this.$message.error(this.$t('common.screenshot_error'))
        }
      } catch (e) {
        this.$message.error(this.$t('common.screenshot_error'))
        throw e
      }
    },
    downloadScreenshot () {
      const that = this
      if (this.canvas) {
        this.canvas.toBlob(function (blob) {
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = `server-panicked-screenshot-${that.currentData.obj_id}.png`
          a.click()
          URL.revokeObjectURL(url)
        }, 'image/png')
      }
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
<style lang="less" scoped>
.info-item {
  width: 50%;
  padding: 10px 10px;
  flex: 0 0 50%;
  display: flex;
  .label, .value {
    flex: 0 0 40%;
    padding-right: 10px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .label {
    font-weight: bold;
  }
  .value {
    flex: 1 1 auto;
  }
}
.screenshot-wrapper {
  position: relative;
  width: 100%;
  min-height: 200px;
  .btn-wrapper {
    position: absolute;
    right: 10px;
    top: 10px;
    z-index: 1000;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    font-size: 12px;
    .screen-download {
      padding: 5px 10px;
      cursor: pointer;
      background-color: #fff;
      border-radius: 5px;
      margin-right: 10px;
      display: none;
    }
    .screen-view {
      padding: 5px 10px;
      cursor: pointer;
      background-color: #fff;
      border-radius: 5px;
      display: none;
    }
  }
}
.screenshot-wrapper:hover {
  .btn-wrapper {
    .screen-download {
      display: block;
    }
    .screen-view {
      display: block;
    }
  }
}
</style>
