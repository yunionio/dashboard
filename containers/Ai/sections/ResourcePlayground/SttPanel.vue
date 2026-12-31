<template>
  <playground-kind-layout>
    <div class="playground-kind-block">
      <div class="playground-kind-section-head">
        <div class="playground-section-title playground-kind-section-head__title">
          {{ $t('aice.aiproxy.playground.stt.audio') }}
        </div>
      </div>
      <div class="playground-stt-main">
        <a-upload
          :before-upload="beforeUpload"
          :file-list="fileList"
          :remove="onRemoveFile"
          accept="audio/*,.wav,.mp3,.m4a,.ogg,.flac,.webm"
          :disabled="loading || recording">
          <a-button icon="upload" :disabled="loading || recording">
            {{ $t('aice.aiproxy.playground.stt.upload') }}
          </a-button>
        </a-upload>
        <div v-if="audioFile" class="playground-stt__file mt-2">
          {{ audioFile.name }} ({{ formatSize(audioFile.size) }})
        </div>
        <div class="playground-stt-record mt-3">
          <a-button
            :type="recording ? 'danger' : 'default'"
            :icon="recording ? 'pause-circle' : 'audio'"
            :disabled="loading"
            @click="toggleRecord">
            {{ recording ? $t('aice.aiproxy.playground.stt.stop_record') : $t('aice.aiproxy.playground.stt.record') }}
          </a-button>
        </div>
      </div>
      <div class="playground-kind-main-actions">
        <a-button type="primary" :loading="loading" :disabled="recording" @click="submit">
          {{ $t('aice.aiproxy.playground.submit') }}
        </a-button>
        <a-button icon="delete" :disabled="loading || recording" @click="reset">
          {{ $t('aice.aiproxy.playground.clear') }}
        </a-button>
      </div>
      <div v-if="resultText" class="playground-kind-block playground-stt-result">
        <div class="playground-kind-section-head">
          <div class="playground-section-title playground-kind-section-head__title">
            {{ $t('aice.aiproxy.playground.stt.result') }}
          </div>
          <div class="playground-kind-section-head__actions">
            <a-button icon="copy" @click="copyResult">
              {{ $t('aice.aiproxy.playground.stt.copy') }}
            </a-button>
          </div>
        </div>
        <div class="playground-doc-card playground-doc-card--playground playground-stt-result-card">
          <a-textarea :value="resultText" :auto-size="{ minRows: 4, maxRows: 12 }" read-only />
        </div>
      </div>
    </div>

    <template #params>
      <div class="playground-kind__params-field">
        <div class="playground-kind__params-label">
          {{ $t('aice.aiproxy.playground.stt.language') }}
          <span class="playground-kind__params-optional">({{ $t('aice.aiproxy.playground.optional') }})</span>
        </div>
        <a-auto-complete
          v-model="language"
          style="width: 100%"
          :data-source="languageHints"
          :placeholder="$t('aice.aiproxy.playground.optional')"
          allow-clear />
      </div>
    </template>
  </playground-kind-layout>
</template>

<script>
import { buildTranscriptionCodeSnippets } from '@Ai/utils/playgroundCode'
import { buildAudioTranscriptionsUrl, rewriteAiproxyUrlForBrowser } from '@Ai/utils/aiproxyEndpoint'
import PlaygroundKindLayout from './PlaygroundKindLayout.vue'

const LANGUAGE_HINTS = ['zh', 'en', 'ja', 'ko', 'de', 'fr', 'es']

export default {
  name: 'ResourcePlaygroundSttPanel',
  components: { PlaygroundKindLayout },
  props: {
    selection: {
      type: Object,
      default: null,
    },
  },
  data () {
    return {
      audioFile: null,
      fileList: [],
      language: '',
      languageHints: LANGUAGE_HINTS,
      loading: false,
      recording: false,
      mediaRecorder: null,
      recordedChunks: [],
      resultText: '',
    }
  },
  computed: {
    endpoint () {
      return this.selection?.openaiBase ? buildAudioTranscriptionsUrl(this.selection.openaiBase) : ''
    },
    code () {
      return buildTranscriptionCodeSnippets({
        endpoint: this.endpoint,
        virtualKey: this.selection?.virtualKey,
        model: this.selection?.model,
        language: this.language,
        fileName: this.audioFile?.name || 'audio.wav',
      })
    },
  },
  watch: {
    code: {
      handler (val) {
        this.$emit('code-snippets-change', val)
      },
      immediate: true,
    },
  },
  beforeDestroy () {
    this.stopRecorder()
  },
  methods: {
    formatSize (n) {
      const size = Number(n) || 0
      if (size < 1024) return `${size} B`
      if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
      return `${(size / (1024 * 1024)).toFixed(1)} MB`
    },
    beforeUpload (file) {
      this.audioFile = file
      this.fileList = [{ uid: '-1', name: file.name, status: 'done' }]
      return false
    },
    onRemoveFile () {
      this.audioFile = null
      this.fileList = []
      return true
    },
    async toggleRecord () {
      if (this.recording) {
        this.stopRecorder()
        return
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        this.$message.warning(this.$t('aice.aiproxy.playground.stt.mic_unsupported'))
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : ''
        const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream)
        this.recordedChunks = []
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) this.recordedChunks.push(e.data)
        }
        recorder.onstop = () => {
          stream.getTracks().forEach(t => t.stop())
          const blob = new Blob(this.recordedChunks, { type: recorder.mimeType || 'audio/webm' })
          const ext = (blob.type || '').includes('webm') ? 'webm' : 'wav'
          const file = new File([blob], `recording.${ext}`, { type: blob.type || 'audio/webm' })
          this.audioFile = file
          this.fileList = [{ uid: '-1', name: file.name, status: 'done' }]
          this.mediaRecorder = null
        }
        this.mediaRecorder = recorder
        recorder.start()
        this.recording = true
      } catch (e) {
        this.$message.error(this.$t('aice.aiproxy.playground.stt.mic_denied'))
      }
    },
    stopRecorder () {
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop()
      }
      this.recording = false
    },
    async ensureVirtualKeyReady () {
      const pending = this.selection?.virtualKeyFetchPromise
      if (pending) {
        try {
          const secret = await pending
          if (secret) return secret
        } catch (e) {
          // mixin resets the key on failure
        }
      }
      return this.selection?.virtualKey || ''
    },
    reset () {
      this.stopRecorder()
      this.audioFile = null
      this.fileList = []
      this.language = ''
      this.resultText = ''
    },
    async copyResult () {
      const text = String(this.resultText || '')
      if (!text) return
      try {
        await navigator.clipboard.writeText(text)
        this.$message.success(this.$t('aice.aiproxy.playground.chat.copied'))
      } catch (e) {
        this.$message.error(this.$t('aice.aiproxy.playground.chat.copy_failed'))
      }
    },
    async submit () {
      this.resultText = ''
      if (!this.endpoint) {
        this.$message.error(this.$t('aice.aiproxy.playground.endpoint_missing'))
        return
      }
      const virtualKey = await this.ensureVirtualKeyReady()
      if (!virtualKey) {
        this.$message.error(this.$t('aice.aiproxy.playground.vk_missing'))
        return
      }
      if (!this.selection?.model) {
        this.$message.error(this.$t('aice.aiproxy.playground.model_missing'))
        return
      }
      if (!this.audioFile) {
        this.$message.warning(this.$t('aice.aiproxy.playground.stt.audio_required'))
        return
      }
      this.loading = true
      try {
        const apiBase = this.$http.defaults.baseURL || process.env.VUE_APP_BASE_API || '/api'
        const feedUrl = rewriteAiproxyUrlForBrowser(this.endpoint, apiBase)
        const form = new FormData()
        form.append('model', this.selection.model)
        form.append('file', this.audioFile, this.audioFile.name || 'audio.wav')
        const lang = String(this.language || '').trim()
        if (lang) form.append('language', lang)

        const response = await fetch(feedUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${virtualKey}`,
          },
          credentials: 'include',
          body: form,
        })
        const raw = await response.text()
        if (!response.ok) {
          this.$message.error(this.extractError(raw, response.status))
          return
        }
        try {
          const data = JSON.parse(raw)
          this.resultText = data?.text != null ? String(data.text) : raw
        } catch (e) {
          this.resultText = raw
        }
      } catch (e) {
        this.$message.error(String(e?.message || e))
      } finally {
        this.loading = false
      }
    },
    extractError (raw, status) {
      const text = String(raw || '').trim()
      if (text) {
        try {
          const data = JSON.parse(text)
          const msg = data?.error?.message || data?.message
          if (msg) return msg
        } catch (e) {
          // not JSON
        }
        return text.length > 300 ? text.slice(0, 300) : text
      }
      return `HTTP ${status}`
    },
  },
}
</script>

<style lang="less" scoped>
.playground-stt__file {
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}

.playground-stt-result {
  padding-top: 24px;
}

.playground-stt-result-card {
  ::v-deep textarea.ant-input {
    border: none !important;
    box-shadow: none !important;
    background: transparent;
  }
}
</style>
