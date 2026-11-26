<template>
  <div class="playground-tts">
    <a-card size="small" class="mb-3">
      <div class="d-flex align-items-center justify-content-between mb-2">
        <div class="playground-section-title">{{ $t('aice.aiproxy.playground.tts.input') }}</div>
        <a-button size="small" icon="delete" :disabled="loading" @click="reset">
          {{ $t('aice.aiproxy.playground.clear') }}
        </a-button>
      </div>

      <a-alert
        v-if="inferredTaskType"
        type="info"
        show-icon
        class="mb-3"
        :message="taskTypeHint" />

      <a-textarea
        v-model="inputText"
        class="playground-limited"
        :rows="5"
        :placeholder="$t('aice.aiproxy.playground.tts.input_placeholder')" />

      <a-row :gutter="16" class="mt-3">
        <a-col v-if="showVoice" :span="8">
          <div class="playground-field-label">{{ $t('aice.aiproxy.playground.tts.voice') }}</div>
          <a-auto-complete
            v-model="voice"
            style="width: 100%"
            :data-source="voiceHints"
            :placeholder="$t('aice.aiproxy.playground.tts.voice_placeholder')"
            allow-clear />
        </a-col>
        <a-col v-if="showRefAudio" :span="8">
          <div class="playground-field-label">{{ $t('aice.aiproxy.playground.tts.ref_audio') }}</div>
          <a-input
            v-model="refAudio"
            :placeholder="$t('aice.aiproxy.playground.tts.ref_audio_placeholder')"
            allow-clear />
        </a-col>
        <a-col v-if="showInstructionsPrimary" :span="8">
          <div class="playground-field-label">{{ $t('aice.aiproxy.playground.tts.instructions') }}</div>
          <a-input
            v-model="instructions"
            :placeholder="$t('aice.aiproxy.playground.tts.instructions_placeholder')"
            allow-clear />
        </a-col>
        <a-col :span="8">
          <div class="playground-field-label">{{ $t('aice.aiproxy.playground.tts.response_format') }}</div>
          <a-select v-model="responseFormat" style="width: 100%">
            <a-select-option value="mp3">mp3</a-select-option>
            <a-select-option value="wav">wav</a-select-option>
            <a-select-option value="pcm">pcm</a-select-option>
          </a-select>
        </a-col>
        <a-col :span="8" class="d-flex align-items-end">
          <a-button type="primary" :loading="loading" @click="submit">
            {{ $t('aice.aiproxy.playground.submit') }}
          </a-button>
        </a-col>
      </a-row>

      <template v-if="showRefAudio">
        <a-row :gutter="16" class="mt-3">
          <a-col :span="24">
            <a-checkbox v-model="xVectorOnlyMode">
              {{ $t('aice.aiproxy.playground.tts.x_vector_only_mode') }}
            </a-checkbox>
            <div class="playground-tts__hint">{{ $t('aice.aiproxy.playground.tts.x_vector_only_mode_hint') }}</div>
          </a-col>
        </a-row>
        <a-row v-if="!xVectorOnlyMode" :gutter="16" class="mt-3">
          <a-col :span="24">
            <div class="playground-field-label">{{ $t('aice.aiproxy.playground.tts.ref_text') }}</div>
            <a-textarea
              v-model="refText"
              :rows="2"
              :placeholder="$t('aice.aiproxy.playground.tts.ref_text_placeholder')" />
          </a-col>
        </a-row>
      </template>

      <a-collapse class="mt-3" :bordered="false">
        <a-collapse-panel key="advanced" :header="$t('aice.aiproxy.playground.tts.advanced')">
          <a-row :gutter="16">
            <a-col :span="8">
              <div class="playground-field-label">{{ $t('aice.aiproxy.playground.tts.task_type') }}</div>
              <a-select
                v-model="taskType"
                style="width: 100%"
                allow-clear
                :placeholder="$t('aice.aiproxy.playground.optional')">
                <a-select-option value="CustomVoice">CustomVoice</a-select-option>
                <a-select-option value="VoiceDesign">VoiceDesign</a-select-option>
                <a-select-option value="Base">Base</a-select-option>
              </a-select>
            </a-col>
            <a-col :span="8">
              <div class="playground-field-label">{{ $t('aice.aiproxy.playground.tts.language') }}</div>
              <a-input
                v-model="language"
                :placeholder="$t('aice.aiproxy.playground.optional')"
                allow-clear />
            </a-col>
            <a-col v-if="!showInstructionsPrimary" :span="8">
              <div class="playground-field-label">{{ $t('aice.aiproxy.playground.tts.instructions') }}</div>
              <a-input
                v-model="instructions"
                :placeholder="$t('aice.aiproxy.playground.optional')"
                allow-clear />
            </a-col>
          </a-row>
        </a-collapse-panel>
      </a-collapse>
    </a-card>

    <a-alert v-if="errorMessage" type="error" show-icon :message="errorMessage" class="mb-3" />

    <template v-if="audioUrl">
      <a-card size="small" class="mb-3">
        <div class="d-flex align-items-center justify-content-between flex-wrap">
          <div class="playground-tts__player">
            <audio :src="audioUrl" controls autoplay class="playground-tts__audio" />
          </div>
          <div class="playground-doc-actions">
            <a-button size="small" class="mr-2" icon="download" @click="downloadAudio">
              {{ $t('aice.aiproxy.playground.tts.download') }}
            </a-button>
            <a-button size="small" @click="toggleCode">
              {{ $t('aice.aiproxy.playground.view_code') }}
            </a-button>
          </div>
        </div>
      </a-card>

      <a-collapse v-model="codePanel" class="mb-3">
        <a-collapse-panel v-if="codeVisible" key="code" :header="$t('aice.aiproxy.playground.view_code')">
          <a-tabs v-model="codeTab" size="small">
            <a-tab-pane key="curl" tab="curl">
              <pre class="playground-code">{{ code.curl }}</pre>
            </a-tab-pane>
            <a-tab-pane key="python" tab="Python">
              <pre class="playground-code">{{ code.python }}</pre>
            </a-tab-pane>
            <a-tab-pane key="node" tab="Node.js">
              <pre class="playground-code">{{ code.node }}</pre>
            </a-tab-pane>
          </a-tabs>
        </a-collapse-panel>
      </a-collapse>
    </template>
  </div>
</template>

<script>
import { buildCodeSnippets, buildSpeechPayload, inferTtsTaskType } from '@Ai/utils/playgroundCode'
import { buildAudioSpeechUrl, rewriteAiproxyUrlForBrowser } from '@Ai/utils/aiproxyEndpoint'
import { pcmToWavBlob } from '@Ai/utils/pcmToWav'

const OPENAI_VOICE_HINTS = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer']
const QWEN_CUSTOM_VOICE_HINTS = ['Vivian', 'Serena', 'Uncle_Fu', 'Dylan', 'Eric', 'Ryan', 'Aiden', 'Ono_Anna', 'Sohee']

export default {
  name: 'ResourcePlaygroundTtsPanel',
  props: {
    selection: {
      type: Object,
      default: null,
    },
  },
  data () {
    return {
      inputText: this.$t('aice.aiproxy.playground.tts.sample_input'),
      voice: '',
      responseFormat: 'mp3',
      taskType: '',
      language: '',
      instructions: '',
      refAudio: '',
      refText: '',
      xVectorOnlyMode: true,
      loading: false,
      errorMessage: '',
      audioUrl: '',
      audioBlob: null,
      downloadName: 'speech.mp3',
      codeVisible: false,
      codePanel: [],
      codeTab: 'curl',
    }
  },
  computed: {
    inferredTaskType () {
      return inferTtsTaskType(this.selection?.model)
    },
    effectiveTaskType () {
      return String(this.taskType || '').trim()
    },
    showVoice () {
      const tt = this.effectiveTaskType
      return !tt || tt === 'CustomVoice'
    },
    showRefAudio () {
      return this.effectiveTaskType === 'Base'
    },
    showInstructionsPrimary () {
      return this.effectiveTaskType === 'VoiceDesign'
    },
    voiceHints () {
      if (this.effectiveTaskType === 'CustomVoice' || this.inferredTaskType === 'CustomVoice') {
        return QWEN_CUSTOM_VOICE_HINTS
      }
      return [...OPENAI_VOICE_HINTS, ...QWEN_CUSTOM_VOICE_HINTS]
    },
    taskTypeHint () {
      const key = {
        Base: 'aice.aiproxy.playground.tts.hint_base',
        CustomVoice: 'aice.aiproxy.playground.tts.hint_custom_voice',
        VoiceDesign: 'aice.aiproxy.playground.tts.hint_voice_design',
      }[this.inferredTaskType]
      return key ? this.$t(key) : ''
    },
    endpoint () {
      return this.selection?.openaiBase ? buildAudioSpeechUrl(this.selection.openaiBase) : ''
    },
    payload () {
      return buildSpeechPayload({
        model: this.selection?.model,
        input: this.inputText,
        voice: this.showVoice ? this.voice : '',
        responseFormat: this.responseFormat,
        taskType: this.taskType,
        language: this.language,
        instructions: this.instructions,
        refAudio: this.showRefAudio ? this.refAudio : '',
        refText: this.showRefAudio && !this.xVectorOnlyMode ? this.refText : '',
        xVectorOnlyMode: this.showRefAudio ? this.xVectorOnlyMode : undefined,
      })
    },
    code () {
      return buildCodeSnippets({
        endpoint: this.endpoint,
        virtualKey: this.selection?.virtualKey,
        payload: this.payload,
        kind: 'speech',
      })
    },
  },
  watch: {
    'selection.model': {
      immediate: true,
      handler (model) {
        this.applyInferredTaskType(model)
      },
    },
  },
  beforeDestroy () {
    this.revokeAudioUrl()
  },
  methods: {
    applyInferredTaskType (model) {
      const inferred = inferTtsTaskType(model)
      this.taskType = inferred
      if (inferred === 'CustomVoice') {
        if (!this.voice) this.voice = 'Vivian'
      } else if (inferred === 'Base' || inferred === 'VoiceDesign') {
        this.voice = ''
      }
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
    revokeAudioUrl () {
      if (this.audioUrl) {
        URL.revokeObjectURL(this.audioUrl)
        this.audioUrl = ''
      }
      this.audioBlob = null
    },
    reset () {
      this.revokeAudioUrl()
      this.errorMessage = ''
      this.codeVisible = false
      this.codePanel = []
      this.refAudio = ''
      this.refText = ''
      this.xVectorOnlyMode = true
      this.instructions = ''
      this.language = ''
      this.applyInferredTaskType(this.selection?.model)
    },
    toggleCode () {
      this.codeVisible = !this.codeVisible
      this.codePanel = this.codeVisible ? ['code'] : []
    },
    downloadAudio () {
      if (!this.audioBlob || !this.audioUrl) return
      const a = document.createElement('a')
      a.href = this.audioUrl
      a.download = this.downloadName
      a.click()
    },
    async submit () {
      this.errorMessage = ''
      if (!this.endpoint) {
        this.errorMessage = this.$t('aice.aiproxy.playground.endpoint_missing')
        return
      }
      const virtualKey = await this.ensureVirtualKeyReady()
      if (!virtualKey) {
        this.errorMessage = this.$t('aice.aiproxy.playground.vk_missing')
        return
      }
      if (!this.selection?.model) {
        this.errorMessage = this.$t('aice.aiproxy.playground.model_missing')
        return
      }
      if (!String(this.inputText || '').trim()) {
        this.errorMessage = this.$t('aice.aiproxy.playground.tts.input_required')
        return
      }
      if (this.showRefAudio && !String(this.refAudio || '').trim()) {
        this.errorMessage = this.$t('aice.aiproxy.playground.tts.ref_audio_required')
        return
      }
      if (this.showRefAudio && !this.xVectorOnlyMode && !String(this.refText || '').trim()) {
        this.errorMessage = this.$t('aice.aiproxy.playground.tts.ref_text_required')
        return
      }
      if (this.showInstructionsPrimary && !String(this.instructions || '').trim()) {
        this.errorMessage = this.$t('aice.aiproxy.playground.tts.instructions_required')
        return
      }
      this.loading = true
      this.revokeAudioUrl()
      try {
        const apiBase = this.$http.defaults.baseURL || process.env.VUE_APP_BASE_API || '/api'
        const feedUrl = rewriteAiproxyUrlForBrowser(this.endpoint, apiBase)
        const response = await fetch(feedUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${virtualKey}`,
          },
          credentials: 'include',
          body: JSON.stringify(this.payload),
        })
        const contentType = String(response.headers.get('Content-Type') || '').toLowerCase()
        const buffer = await response.arrayBuffer()
        if (!response.ok) {
          this.errorMessage = this.extractErrorFromBuffer(buffer, response.status)
          return
        }
        if (contentType.includes('application/json') || contentType.includes('text/')) {
          this.errorMessage = this.extractErrorFromBuffer(buffer, response.status)
          return
        }
        let blob
        let name
        if (this.responseFormat === 'pcm' || contentType.includes('audio/pcm')) {
          blob = pcmToWavBlob(buffer)
          name = 'speech.wav'
        } else if (this.responseFormat === 'wav' || contentType.includes('audio/wav') || contentType.includes('audio/wave')) {
          blob = new Blob([buffer], { type: 'audio/wav' })
          name = 'speech.wav'
        } else {
          blob = new Blob([buffer], { type: contentType || 'audio/mpeg' })
          name = 'speech.mp3'
        }
        this.audioBlob = blob
        this.downloadName = name
        this.audioUrl = URL.createObjectURL(blob)
      } catch (e) {
        this.errorMessage = String(e?.message || e)
      } finally {
        this.loading = false
      }
    },
    extractErrorFromBuffer (buffer, status) {
      let raw = ''
      try {
        raw = new TextDecoder().decode(buffer || new ArrayBuffer(0)).trim()
      } catch (e) {
        return `HTTP ${status}`
      }
      if (raw) {
        try {
          const data = JSON.parse(raw)
          const msg = data?.error?.message || data?.message
          if (msg) return msg
        } catch (e) {
          // not JSON
        }
        return raw.length > 300 ? raw.slice(0, 300) : raw
      }
      return `HTTP ${status}`
    },
  },
}
</script>

<style lang="less" scoped>
@import './playground-shared.less';

.playground-tts__player {
  flex: 1;
  min-width: 240px;
  margin-right: 12px;
}
.playground-tts__audio {
  width: 100%;
  max-width: 480px;
  vertical-align: middle;
}
.playground-tts__hint {
  margin-top: 4px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  line-height: 1.5;
}
</style>
