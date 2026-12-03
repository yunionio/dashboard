<template>
  <div class="playground-tts">
    <a-card size="small" class="mb-3">
      <div class="d-flex align-items-center justify-content-between mb-2">
        <div class="playground-section-title">{{ $t('aice.aiproxy.playground.tts.input') }}</div>
        <div class="playground-doc-actions">
          <a-button size="small" icon="delete" class="mr-2" :disabled="loading" @click="reset">
            {{ $t('aice.aiproxy.playground.clear') }}
          </a-button>
          <playground-view-code :snippets="code" />
        </div>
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
          <a-select
            v-model="responseFormat"
            style="width: 100%"
            :disabled="streamEnabled">
            <a-select-option value="mp3">mp3</a-select-option>
            <a-select-option value="wav">wav</a-select-option>
            <a-select-option value="pcm">pcm</a-select-option>
          </a-select>
        </a-col>
        <a-col :span="8" class="d-flex align-items-end flex-wrap">
          <a-button type="primary" :loading="loading" class="mr-3" @click="submit">
            {{ $t('aice.aiproxy.playground.submit') }}
          </a-button>
          <a-checkbox v-model="autoplayEnabled" class="mr-3">
            {{ $t('aice.aiproxy.playground.tts.autoplay') }}
          </a-checkbox>
          <a-checkbox v-model="streamEnabled">
            {{ $t('aice.aiproxy.playground.tts.stream') }}
          </a-checkbox>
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

    <a-card v-if="showStreamStatus" size="small" class="mb-3">
      <div class="playground-tts__stream-status">
        <a-spin size="small" class="mr-2" />
        <span>{{ streamStatusText }}</span>
      </div>
    </a-card>

    <template v-if="audioUrl">
      <a-card size="small" class="mb-3">
        <div class="d-flex align-items-center justify-content-between flex-wrap">
          <div class="playground-tts__player">
            <audio
              :src="audioUrl"
              controls
              :autoplay="resultAutoplay"
              class="playground-tts__audio" />
          </div>
          <div class="playground-doc-actions">
            <a-button size="small" icon="download" @click="downloadAudio">
              {{ $t('aice.aiproxy.playground.tts.download') }}
            </a-button>
          </div>
        </div>
      </a-card>
    </template>
  </div>
</template>

<script>
import { buildCodeSnippets, buildSpeechPayload, inferTtsTaskType } from '@Ai/utils/playgroundCode'
import { buildAudioSpeechUrl, rewriteAiproxyUrlForBrowser } from '@Ai/utils/aiproxyEndpoint'
import { pcmToWavBlob } from '@Ai/utils/pcmToWav'
import { createPcmStreamPlayer } from '@Ai/utils/pcmStreamPlayer'
import { createSpeechSseParser, looksLikeSpeechSse } from '@Ai/utils/speechStreamSse'
import PlaygroundViewCode from './PlaygroundViewCode.vue'

const OPENAI_VOICE_HINTS = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer']
const QWEN_CUSTOM_VOICE_HINTS = ['Vivian', 'Serena', 'Uncle_Fu', 'Dylan', 'Eric', 'Ryan', 'Aiden', 'Ono_Anna', 'Sohee']

export default {
  name: 'ResourcePlaygroundTtsPanel',
  components: { PlaygroundViewCode },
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
      autoplayEnabled: true,
      streamEnabled: false,
      /** Applied to the final <audio>; false after live stream playback to avoid restart. */
      resultAutoplay: true,
      /** '' | 'receiving' | 'playing' — visible feedback while streaming. */
      streamPhase: '',
      loading: false,
      errorMessage: '',
      audioUrl: '',
      audioBlob: null,
      downloadName: 'speech.mp3',
      abortController: null,
      pcmPlayer: null,
      streamPhaseClearTimer: null,
    }
  },
  computed: {
    showStreamStatus () {
      return this.streamPhase === 'receiving' || this.streamPhase === 'playing'
    },
    streamStatusText () {
      if (this.streamPhase === 'playing') {
        return this.$t('aice.aiproxy.playground.tts.stream_playing')
      }
      if (this.streamPhase === 'receiving') {
        return this.$t('aice.aiproxy.playground.tts.stream_receiving')
      }
      return ''
    },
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
        stream: this.streamEnabled,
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
    streamEnabled (on) {
      if (on) {
        this.responseFormat = 'pcm'
      }
    },
  },
  beforeDestroy () {
    this.abortInFlight()
    this.stopPcmPlayer()
    this.revokeAudioUrl()
    this.clearStreamPhase()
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
        } catch (err) {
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
    abortInFlight () {
      if (this.abortController) {
        try {
          this.abortController.abort()
        } catch (e) {
          // ignore
        }
        this.abortController = null
      }
    },
    stopPcmPlayer () {
      if (this.pcmPlayer) {
        try {
          this.pcmPlayer.stop()
        } catch (e) {
          // ignore
        }
        this.pcmPlayer = null
      }
    },
    clearStreamPhaseTimer () {
      if (this.streamPhaseClearTimer) {
        clearTimeout(this.streamPhaseClearTimer)
        this.streamPhaseClearTimer = null
      }
    },
    clearStreamPhase () {
      this.clearStreamPhaseTimer()
      this.streamPhase = ''
    },
    /** First PCM chunk with autoplay → show playing; yield so the status can paint. */
    async markStreamPlaying () {
      if (this.streamPhase !== 'receiving') return false
      if (!this.autoplayEnabled) return false
      this.streamPhase = 'playing'
      await this.$nextTick()
      return true
    },
    /**
     * Keep "正在流式播放…" visible while Web Audio drains scheduled buffers.
     * 16-bit mono @ 24kHz → 48000 bytes/sec.
     */
    scheduleClearStreamPhaseAfterPlayback (pcmByteLength) {
      this.clearStreamPhaseTimer()
      const bytes = Number(pcmByteLength) || 0
      const ms = bytes > 0 ? Math.ceil((bytes / 48000) * 1000) + 300 : 300
      this.streamPhaseClearTimer = setTimeout(() => {
        this.streamPhaseClearTimer = null
        if (this.streamPhase === 'playing') {
          this.streamPhase = ''
        }
      }, ms)
    },
    reset () {
      this.abortInFlight()
      this.stopPcmPlayer()
      this.revokeAudioUrl()
      this.clearStreamPhase()
      this.errorMessage = ''
      this.refAudio = ''
      this.refText = ''
      this.xVectorOnlyMode = true
      this.instructions = ''
      this.language = ''
      this.applyInferredTaskType(this.selection?.model)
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

      this.abortInFlight()
      this.stopPcmPlayer()
      this.loading = true
      this.clearStreamPhase()
      this.revokeAudioUrl()
      const controller = new AbortController()
      this.abortController = controller

      try {
        const apiBase = this.$http.defaults.baseURL || process.env.VUE_APP_BASE_API || '/api'
        const feedUrl = rewriteAiproxyUrlForBrowser(this.endpoint, apiBase)
        if (this.streamEnabled) {
          this.streamPhase = 'receiving'
          await this.submitStream(feedUrl, virtualKey, controller.signal)
        } else {
          await this.submitBuffered(feedUrl, virtualKey, controller.signal)
        }
      } catch (e) {
        if (e && e.name === 'AbortError') {
          // cancelled
        } else {
          this.errorMessage = String(e?.message || e)
        }
      } finally {
        if (this.abortController === controller) {
          this.abortController = null
        }
        this.loading = false
        // Keep "playing" until scheduled PCM drain finishes; clear other phases now.
        if (this.streamPhase !== 'playing') {
          this.clearStreamPhase()
        }
      }
    },
    async submitBuffered (feedUrl, virtualKey, signal) {
      const response = await fetch(feedUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${virtualKey}`,
        },
        credentials: 'include',
        body: JSON.stringify(this.payload),
        signal,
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
      this.resultAutoplay = this.autoplayEnabled
      this.audioUrl = URL.createObjectURL(blob)
    },
    concatUint8 (parts) {
      const total = parts.reduce((n, c) => n + c.length, 0)
      const out = new Uint8Array(total)
      let offset = 0
      for (const part of parts) {
        out.set(part, offset)
        offset += part.length
      }
      return out
    },
    finishPcmResult (pcmBytes, livePlay) {
      if (!pcmBytes || !pcmBytes.length) {
        this.errorMessage = this.$t('aice.aiproxy.playground.tts.stream_empty')
        this.clearStreamPhase()
        return
      }
      const blob = pcmToWavBlob(pcmBytes.buffer.slice(
        pcmBytes.byteOffset,
        pcmBytes.byteOffset + pcmBytes.byteLength,
      ))
      this.audioBlob = blob
      this.downloadName = 'speech.wav'
      // Live Web Audio already played; avoid restarting via <audio autoplay>.
      this.resultAutoplay = livePlay ? false : this.autoplayEnabled
      this.audioUrl = URL.createObjectURL(blob)
      if (livePlay) {
        this.streamPhase = 'playing'
        this.scheduleClearStreamPhaseAfterPlayback(pcmBytes.length)
      } else {
        this.clearStreamPhase()
      }
    },
    async submitStream (feedUrl, virtualKey, signal) {
      const response = await fetch(feedUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${virtualKey}`,
          Accept: 'text/event-stream, application/octet-stream, */*',
        },
        credentials: 'include',
        body: JSON.stringify(this.payload),
        signal,
      })
      if (!response.ok) {
        const buffer = await response.arrayBuffer()
        this.errorMessage = this.extractErrorFromBuffer(buffer, response.status)
        return
      }
      const contentType = String(response.headers.get('Content-Type') || '').toLowerCase()
      // Plain JSON error body (not SSE).
      if (contentType.includes('application/json') && !contentType.includes('event-stream')) {
        const buffer = await response.arrayBuffer()
        this.errorMessage = this.extractErrorFromBuffer(buffer, response.status)
        return
      }
      if (!response.body || typeof response.body.getReader !== 'function') {
        const buffer = await response.arrayBuffer()
        this.finishPcmResult(new Uint8Array(buffer), false)
        return
      }

      const livePlay = this.autoplayEnabled
      let player = null
      const ensurePlayer = async () => {
        if (!livePlay || player) return player
        player = createPcmStreamPlayer()
        this.pcmPlayer = player
        await player.initialize()
        return player
      }

      const reader = response.body.getReader()
      const first = await reader.read()
      if (first.done) {
        this.errorMessage = this.$t('aice.aiproxy.playground.tts.stream_empty')
        return
      }
      const firstChunk = first.value instanceof Uint8Array
        ? first.value
        : new Uint8Array(first.value || [])

      // vLLM / OpenAI speech stream often returns text/event-stream with
      // speech.audio.delta + base64 PCM; older paths return raw PCM bytes.
      const useSse = looksLikeSpeechSse(contentType, firstChunk)
      if (useSse) {
        await this.consumeSpeechSseStream(reader, firstChunk, ensurePlayer, livePlay)
        return
      }
      if (contentType.includes('text/') && !contentType.includes('event-stream')) {
        this.errorMessage = this.extractErrorFromBuffer(firstChunk.buffer, response.status)
        return
      }
      await this.consumeRawPcmStream(reader, firstChunk, ensurePlayer, livePlay)
    },
    async consumeSpeechSseStream (reader, firstChunk, ensurePlayer, livePlay) {
      const player = await ensurePlayer()
      const pcmParts = []
      let streamError = null
      let playingMarked = false
      const decoder = new TextDecoder()
      const parser = createSpeechSseParser({
        onAudio: (bytes) => {
          pcmParts.push(bytes)
          if (player) player.addChunk(bytes)
        },
        onError: (err) => {
          streamError = err
        },
      })
      parser.push(decoder.decode(firstChunk, { stream: true }))
      if (livePlay && pcmParts.length && !playingMarked) {
        playingMarked = true
        await this.markStreamPlaying()
      }
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        if (!value || !value.length) continue
        const chunk = value instanceof Uint8Array ? value : new Uint8Array(value)
        const before = pcmParts.length
        parser.push(decoder.decode(chunk, { stream: true }))
        if (livePlay && !playingMarked && pcmParts.length > before) {
          playingMarked = true
          await this.markStreamPlaying()
        }
        if (streamError) break
      }
      parser.push(decoder.decode())
      parser.flush()
      if (livePlay && !playingMarked && pcmParts.length) {
        await this.markStreamPlaying()
      }
      if (streamError) {
        this.errorMessage = String(streamError?.message || streamError)
        this.clearStreamPhase()
        return
      }
      this.finishPcmResult(this.concatUint8(pcmParts), livePlay)
    },
    async consumeRawPcmStream (reader, firstChunk, ensurePlayer, livePlay) {
      const player = await ensurePlayer()
      const chunks = []
      let playingMarked = false
      const push = async (chunk) => {
        if (!chunk || !chunk.length) return
        chunks.push(chunk)
        if (player) player.addChunk(chunk)
        if (livePlay && !playingMarked) {
          playingMarked = true
          await this.markStreamPlaying()
        }
      }
      await push(firstChunk)
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        if (!value || !value.length) continue
        await push(value instanceof Uint8Array ? value : new Uint8Array(value))
      }
      this.finishPcmResult(this.concatUint8(chunks), livePlay)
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
.playground-tts__stream-status {
  display: flex;
  align-items: center;
  min-height: 32px;
  color: rgba(0, 0, 0, 0.65);
}
</style>
