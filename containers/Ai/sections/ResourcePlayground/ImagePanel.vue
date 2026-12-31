<template>
  <playground-kind-layout class="playground-image">
    <div class="playground-kind-block">
      <div class="playground-image-top-bar">
        <div class="playground-image-top-bar__start">
          <a-radio-group
            v-model="operation"
            :disabled="loading"
            class="playground-image-mode-group">
            <a-radio-button value="generate">
              {{ $t('aice.aiproxy.playground.image.op_generate') }}
            </a-radio-button>
            <a-radio-button value="edit">
              {{ $t('aice.aiproxy.playground.image.op_edit') }}
            </a-radio-button>
          </a-radio-group>
          <template v-if="isEdit">
            <a-upload
              accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
              :show-upload-list="false"
              :before-upload="beforeUploadSource"
              :disabled="loading">
              <a-button icon="upload" :disabled="loading">
                {{ $t('aice.aiproxy.playground.image.upload_source') }}
              </a-button>
            </a-upload>
            <a-button
              v-if="sourceFile"
              icon="delete"
              :disabled="loading"
              @click="clearSourceImage">
              {{ $t('aice.aiproxy.playground.image.clear_source') }}
            </a-button>
          </template>
        </div>
        <div v-if="isEdit && sourcePreviewUrl" class="playground-image-top-bar__mask-tools">
          <span class="playground-image__brush-label">{{ $t('aice.aiproxy.playground.image.brush_size') }}</span>
          <a-slider
            v-model="brushRadius"
            class="playground-image__brush-slider"
            :min="8"
            :max="48"
            :disabled="loading" />
          <a-button :disabled="loading" @click="clearMask">
            {{ $t('aice.aiproxy.playground.image.mask_clear') }}
          </a-button>
          <a-button :disabled="loading" @click="invertMask">
            {{ $t('aice.aiproxy.playground.image.mask_invert') }}
          </a-button>
          <a-button :disabled="loading" @click="exportMask">
            {{ $t('aice.aiproxy.playground.image.mask_export') }}
          </a-button>
          <a-upload
            accept="image/png,image/jpeg,.png,.jpg,.jpeg"
            :show-upload-list="false"
            :before-upload="beforeUploadMask"
            :disabled="loading">
            <a-button icon="upload" :disabled="loading">
              {{ $t('aice.aiproxy.playground.image.mask_upload') }}
            </a-button>
          </a-upload>
        </div>
      </div>

      <template v-if="isEdit">
        <div v-if="sourcePreviewUrl" class="playground-image__editor mt-3">
          <div class="playground-image__editor-hint text-color-help">
            {{ $t('aice.aiproxy.playground.image.brush_hint') }}
          </div>
          <div class="playground-image__editor-stage-wrap">
            <div
              ref="editorWrap"
              class="playground-image__editor-stage"
              :style="{ width: editorWidth + 'px', height: editorHeight + 'px' }">
              <img
                :src="sourcePreviewUrl"
                class="playground-image__editor-bg"
                alt=""
                draggable="false" />
              <canvas
                ref="maskCanvas"
                class="playground-image__editor-canvas"
                :width="editorWidth"
                :height="editorHeight"
                @mousedown="onBrushStart"
                @mousemove="onBrushMove"
                @mouseup="onBrushEnd"
                @mouseleave="onBrushEnd"
                @touchstart.prevent="onBrushStart"
                @touchmove.prevent="onBrushMove"
                @touchend.prevent="onBrushEnd" />
            </div>
          </div>
        </div>
      </template>

      <div class="playground-kind-section-head playground-image-prompt-head">
        <div class="playground-section-title playground-kind-section-head__title mb-0">
          {{ $t('aice.aiproxy.playground.image.prompt') }}
        </div>
        <div class="playground-kind-section-head__actions">
          <a-button icon="sync" :disabled="loading" @click="randomPrompt">
            {{ $t('aice.aiproxy.playground.image.random_prompt') }}
          </a-button>
        </div>
      </div>
      <playground-batch-textarea
        v-model="prompt"
        :placeholder="isEdit
          ? $t('aice.aiproxy.playground.image.edit_prompt_placeholder')
          : $t('aice.aiproxy.playground.image.prompt_placeholder')" />
      <div class="playground-kind-main-actions">
        <a-button type="primary" :loading="loading" @click="submit">
          {{ $t('aice.aiproxy.playground.submit') }}
        </a-button>
        <a-button icon="delete" :disabled="loading" @click="clearPrompt">
          {{ $t('aice.aiproxy.playground.image.clear_prompt') }}
        </a-button>
      </div>
    </div>

    <template #params>
      <div class="playground-kind__params-field">
        <div class="playground-kind__params-label">{{ $t('aice.aiproxy.playground.image.size') }}</div>
        <a-select v-model="size" style="width: 100%">
          <a-select-option v-for="opt in sizeOptions" :key="opt" :value="opt">
            {{ opt === 'custom' ? $t('aice.aiproxy.playground.image.size_custom') : opt }}
          </a-select-option>
        </a-select>
      </div>
      <template v-if="size === 'custom'">
        <div class="playground-kind__params-field">
          <div class="playground-kind__params-label">{{ $t('aice.aiproxy.playground.image.width') }}</div>
          <a-input-number v-model="customWidth" :min="256" :max="2048" :step="64" style="width: 100%" />
        </div>
        <div class="playground-kind__params-field">
          <div class="playground-kind__params-label">{{ $t('aice.aiproxy.playground.image.height') }}</div>
          <a-input-number v-model="customHeight" :min="256" :max="2048" :step="64" style="width: 100%" />
        </div>
      </template>
      <div class="playground-kind__params-field">
        <div class="playground-kind__params-label">{{ $t('aice.aiproxy.playground.image.n') }}</div>
        <a-input-number v-model="n" :min="1" :max="4" style="width: 100%" />
      </div>
      <div class="playground-kind__params-field">
        <div class="playground-kind__params-label">{{ $t('aice.aiproxy.playground.image.seed') }}</div>
        <a-input-number
          v-model="seed"
          :disabled="randomSeed"
          :min="0"
          :max="2147483647"
          style="width: 100%"
          :placeholder="$t('aice.aiproxy.playground.optional')" />
      </div>
      <div class="playground-kind__params-field playground-kind__params-field--row playground-kind__params-field--last">
        <span class="playground-kind__params-label playground-kind__params-label--inline">
          {{ $t('aice.aiproxy.playground.image.random_seed') }}
        </span>
        <a-switch v-model="randomSeed" />
      </div>
    </template>

    <template #footer>
      <div v-if="loading && !images.length" class="playground-kind-result-card mb-3">
        <div class="playground-image__generating">
          <a-spin size="small" class="mr-2" />
          <span>{{ $t('aice.aiproxy.playground.image.generating') }}</span>
        </div>
      </div>
      <div v-if="images.length" class="playground-kind-result-card">
        <div class="playground-section-title mb-2">{{ $t('aice.aiproxy.playground.image.result') }}</div>
        <a-row :gutter="16">
          <a-col
            v-for="(item, index) in images"
            :key="item.key"
            :span="images.length === 1 ? 24 : 12"
            class="mb-3">
            <div class="playground-image__thumb">
              <div v-if="item.loading" class="playground-image__placeholder">
                <a-spin />
              </div>
              <template v-else-if="item.src">
                <img
                  :src="item.src"
                  class="playground-image__img"
                  alt=""
                  @click="openPreview(item.src)" />
                <div class="playground-image__actions">
                  <a-button size="small" icon="download" class="mr-2" @click="downloadImage(item, index)">
                    {{ $t('aice.aiproxy.playground.image.download') }}
                  </a-button>
                  <a-button size="small" :disabled="loading" @click="useAsEditSource(item)">
                    {{ $t('aice.aiproxy.playground.image.use_as_edit_source') }}
                  </a-button>
                </div>
              </template>
              <div v-else class="playground-image__placeholder text-color-help">
                {{ $t('aice.aiproxy.playground.image.empty') }}
              </div>
            </div>
          </a-col>
        </a-row>
      </div>
    </template>

    <a-modal
      :visible="!!previewSrc"
      :footer="null"
      :width="720"
      destroy-on-close
      @cancel="previewSrc = ''">
      <img v-if="previewSrc" :src="previewSrc" class="playground-image__preview" alt="" />
    </a-modal>
  </playground-kind-layout>
</template>

<script>
import {
  buildCodeSnippets,
  buildImagesEditCodeSnippets,
  buildImagesPayload,
} from '@Ai/utils/playgroundCode'
import {
  buildImagesEditsUrl,
  buildImagesGenerationsUrl,
  rewriteAiproxyUrlForBrowser,
} from '@Ai/utils/aiproxyEndpoint'
import {
  exportMaskPngBlob,
  hasPaintStrokes,
  invertOverlayStrokes,
  loadMaskFileOntoOverlay,
  srcToImageFile,
} from '@Ai/utils/imageEditMask'
import { uuid } from '@/utils/utils'
import PlaygroundKindLayout from './PlaygroundKindLayout.vue'
import PlaygroundBatchTextarea from './PlaygroundBatchTextarea.vue'

const SIZE_PRESETS = [
  '512x512',
  '512x1024',
  '768x1024',
  '1024x768',
  '1024x576',
  '576x1024',
  '1024x1024',
  '2048x2048',
  'custom',
]

const SEED_MAX = 2147483647
const SAMPLE_PROMPT_KEYS = [1, 2, 3, 4, 5].map(i => `aice.aiproxy.playground.image.sample_prompt_${i}`)
const MAX_EDITOR_WIDTH = 560

function randomSeedValue () {
  return Math.floor(Math.random() * (SEED_MAX + 1))
}

function toImageSrc (item) {
  if (!item || typeof item !== 'object') return ''
  const b64 = String(item.b64_json || '').trim()
  if (b64) {
    if (b64.startsWith('data:')) return b64
    return `data:image/png;base64,${b64}`
  }
  return String(item.url || '').trim()
}

export default {
  name: 'ResourcePlaygroundImagePanel',
  components: { PlaygroundKindLayout, PlaygroundBatchTextarea },
  props: {
    selection: {
      type: Object,
      default: null,
    },
  },
  data () {
    return {
      operation: 'generate',
      prompt: this.$t('aice.aiproxy.playground.image.sample_prompt_1'),
      size: '512x512',
      sizeOptions: SIZE_PRESETS,
      customWidth: 512,
      customHeight: 512,
      n: 1,
      seed: randomSeedValue(),
      randomSeed: true,
      loading: false,
      errorMessage: '',
      images: [],
      previewSrc: '',
      abortController: null,
      sourceFile: null,
      sourcePreviewUrl: '',
      sourceFileList: [],
      editorWidth: 0,
      editorHeight: 0,
      brushing: false,
      brushRadius: 14,
      lastBrushPoint: null,
      maskPainted: false,
    }
  },
  computed: {
    isEdit () {
      return this.operation === 'edit'
    },
    endpoint () {
      if (!this.selection?.openaiBase) return ''
      return this.isEdit
        ? buildImagesEditsUrl(this.selection.openaiBase)
        : buildImagesGenerationsUrl(this.selection.openaiBase)
    },
    resolvedSize () {
      if (this.size === 'custom') {
        const w = Number(this.customWidth) || 512
        const h = Number(this.customHeight) || 512
        return `${w}x${h}`
      }
      return this.size
    },
    generatePayload () {
      return buildImagesPayload({
        model: this.selection?.model,
        prompt: this.prompt,
        n: this.n,
        size: this.resolvedSize,
        seed: this.seed,
      })
    },
    code () {
      if (this.isEdit) {
        return buildImagesEditCodeSnippets({
          endpoint: this.endpoint,
          virtualKey: this.selection?.virtualKey,
          model: this.selection?.model,
          prompt: this.prompt,
          size: this.resolvedSize,
          n: this.n,
          seed: this.seed,
          hasMask: this.maskPainted,
        })
      }
      return buildCodeSnippets({
        endpoint: this.endpoint,
        virtualKey: this.selection?.virtualKey,
        payload: this.generatePayload,
        kind: 'images',
      })
    },
  },
  watch: {
    code: {
      handler (val) {
        this.$emit('code-snippets-change', val)
      },
      immediate: true,
      deep: true,
    },
    operation () {
      this.errorMessage = ''
      this.images = []
      this.maskPainted = false
    },
  },
  beforeDestroy () {
    this.abortInFlight()
    this.revokeSourcePreview()
  },
  methods: {
    async ensureVirtualKeyReady () {
      const pending = this.selection?.virtualKeyFetchPromise
      if (pending) {
        try {
          const secret = await pending
          if (secret) return secret
        } catch (e) {
          // mixin already reset the key on failure
        }
      }
      return this.selection?.virtualKey || ''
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
    revokeSourcePreview () {
      if (this.sourcePreviewUrl) {
        URL.revokeObjectURL(this.sourcePreviewUrl)
        this.sourcePreviewUrl = ''
      }
    },
    beforeUploadSource (file) {
      this.revokeSourcePreview()
      this.sourceFile = file
      this.sourcePreviewUrl = URL.createObjectURL(file)
      this.sourceFileList = []
      this.$nextTick(() => this.setupEditor(file))
      return false
    },
    onRemoveSource () {
      this.sourceFile = null
      this.sourceFileList = []
      this.revokeSourcePreview()
      this.editorWidth = 0
      this.editorHeight = 0
      this.maskPainted = false
      return true
    },
    clearSourceImage () {
      this.onRemoveSource()
    },
    clearPrompt () {
      this.prompt = ''
    },
    setupEditor (file) {
      const url = URL.createObjectURL(file)
      const img = new Image()
      img.onload = () => {
        const naturalW = img.naturalWidth || img.width || 512
        const naturalH = img.naturalHeight || img.height || 512
        const scale = Math.min(1, MAX_EDITOR_WIDTH / naturalW)
        this.editorWidth = Math.max(1, Math.round(naturalW * scale))
        this.editorHeight = Math.max(1, Math.round(naturalH * scale))
        this.$nextTick(() => this.clearMask())
        URL.revokeObjectURL(url)
      }
      img.onerror = () => {
        URL.revokeObjectURL(url)
      }
      img.src = url
    },
    getBrushPoint (event) {
      const canvas = this.$refs.maskCanvas
      if (!canvas) return null
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return null
      const scaleX = canvas.width / rect.width
      const scaleY = canvas.height / rect.height
      const src = event.touches && event.touches[0] ? event.touches[0] : event
      return {
        x: (src.clientX - rect.left) * scaleX,
        y: (src.clientY - rect.top) * scaleY,
      }
    },
    getBrushRadius () {
      return Number(this.brushRadius) || 14
    },
    paintBrushDot (point) {
      const canvas = this.$refs.maskCanvas
      if (!canvas || !point) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const r = this.getBrushRadius()
      ctx.fillStyle = 'rgba(0, 0, 255, 0.3)'
      ctx.beginPath()
      ctx.arc(point.x, point.y, r, 0, Math.PI * 2)
      ctx.fill()
      this.maskPainted = true
    },
    paintBrushSegment (from, to) {
      const canvas = this.$refs.maskCanvas
      if (!canvas || !to) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const r = this.getBrushRadius()
      ctx.strokeStyle = 'rgba(0, 0, 255, 0.3)'
      ctx.lineWidth = r * 2
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      if (from) {
        ctx.moveTo(from.x, from.y)
        ctx.lineTo(to.x, to.y)
      } else {
        ctx.moveTo(to.x, to.y)
        ctx.lineTo(to.x, to.y)
      }
      ctx.stroke()
      this.maskPainted = true
    },
    onBrushStart (event) {
      if (this.loading) return
      this.brushing = true
      const point = this.getBrushPoint(event)
      this.paintBrushDot(point)
      this.lastBrushPoint = point
    },
    onBrushMove (event) {
      if (!this.brushing) return
      const point = this.getBrushPoint(event)
      if (!point) return
      if (this.lastBrushPoint) {
        this.paintBrushSegment(this.lastBrushPoint, point)
      } else {
        this.paintBrushDot(point)
      }
      this.lastBrushPoint = point
    },
    onBrushEnd () {
      this.brushing = false
      this.lastBrushPoint = null
    },
    clearMask () {
      const canvas = this.$refs.maskCanvas
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      this.maskPainted = false
    },
    invertMask () {
      invertOverlayStrokes(this.$refs.maskCanvas)
      this.syncMaskPainted()
    },
    syncMaskPainted () {
      const canvas = this.$refs.maskCanvas
      if (!canvas || !canvas.width || !canvas.height) {
        this.maskPainted = false
        return
      }
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        this.maskPainted = false
        return
      }
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
      this.maskPainted = hasPaintStrokes(data.data)
    },
    async exportMask () {
      const blob = await exportMaskPngBlob(this.$refs.maskCanvas)
      if (!blob) {
        this.errorMessage = this.$t('aice.aiproxy.playground.image.mask_empty')
        return
      }
      this.errorMessage = ''
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'mask.png'
      a.click()
      URL.revokeObjectURL(url)
    },
    beforeUploadMask (file) {
      this.$nextTick(async () => {
        const ok = await loadMaskFileOntoOverlay(file, this.$refs.maskCanvas)
        if (!ok) {
          this.errorMessage = this.$t('aice.aiproxy.playground.image.mask_empty')
          this.maskPainted = false
        } else {
          this.errorMessage = ''
          this.maskPainted = true
        }
      })
      return false
    },
    randomPrompt () {
      const idx = Math.floor(Math.random() * SAMPLE_PROMPT_KEYS.length)
      this.prompt = this.$t(SAMPLE_PROMPT_KEYS[idx])
    },
    async useAsEditSource (item) {
      if (!item?.src) return
      this.errorMessage = ''
      try {
        const file = await srcToImageFile(item.src, `edit-source-${Date.now()}.png`)
        if (!file) {
          this.errorMessage = this.$t('aice.aiproxy.playground.image.source_required')
          return
        }
        this.operation = 'edit'
        await this.$nextTick()
        this.beforeUploadSource(file)
        await this.$nextTick()
        const wrap = this.$refs.editorWrap
        if (wrap && typeof wrap.scrollIntoView === 'function') {
          wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
        }
      } catch (e) {
        this.errorMessage = String(e?.message || e)
      }
    },
    reset () {
      this.abortInFlight()
      this.errorMessage = ''
      this.images = []
      this.previewSrc = ''
      this.prompt = this.$t('aice.aiproxy.playground.image.sample_prompt_1')
      this.size = '512x512'
      this.customWidth = 512
      this.customHeight = 512
      this.n = 1
      this.randomSeed = true
      this.seed = randomSeedValue()
      this.brushRadius = 14
      this.maskPainted = false
      this.onRemoveSource()
    },
    openPreview (src) {
      this.previewSrc = src || ''
    },
    downloadImage (item, index) {
      if (!item?.src) return
      const a = document.createElement('a')
      a.href = item.src
      a.download = `image-${index + 1}.png`
      a.click()
    },
    buildSubmitPayload () {
      const seed = this.randomSeed ? randomSeedValue() : this.seed
      if (this.randomSeed) {
        this.seed = seed
      }
      return buildImagesPayload({
        model: this.selection?.model,
        prompt: this.prompt,
        n: this.n,
        size: this.resolvedSize,
        seed,
      })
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
      if (!String(this.prompt || '').trim()) {
        this.errorMessage = this.$t('aice.aiproxy.playground.image.prompt_required')
        return
      }
      if (this.isEdit && !this.sourceFile) {
        this.errorMessage = this.$t('aice.aiproxy.playground.image.source_required')
        return
      }

      this.abortInFlight()
      this.loading = true
      const count = Math.min(4, Math.max(1, Number(this.n) || 1))
      this.images = Array.from({ length: count }, () => ({
        key: uuid(),
        loading: true,
        src: '',
      }))
      const body = this.buildSubmitPayload()
      const controller = new AbortController()
      this.abortController = controller

      try {
        const apiBase = this.$http.defaults.baseURL || process.env.VUE_APP_BASE_API || '/api'
        const feedUrl = rewriteAiproxyUrlForBrowser(this.endpoint, apiBase)
        let response
        if (this.isEdit) {
          response = await this.submitEdit(feedUrl, virtualKey, body, controller.signal)
        } else {
          response = await fetch(feedUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${virtualKey}`,
            },
            credentials: 'include',
            body: JSON.stringify(body),
            signal: controller.signal,
          })
        }
        const text = await response.text()
        if (!response.ok) {
          this.images = []
          this.errorMessage = this.extractError(text, response.status)
          return
        }
        let data
        try {
          data = JSON.parse(text)
        } catch (e) {
          this.images = []
          this.errorMessage = this.$t('aice.aiproxy.playground.image.invalid_response')
          return
        }
        const rows = Array.isArray(data?.data) ? data.data : []
        if (!rows.length) {
          this.images = []
          this.errorMessage = this.$t('aice.aiproxy.playground.image.empty')
          return
        }
        this.images = rows.map((row) => ({
          key: uuid(),
          loading: false,
          src: toImageSrc(row),
        }))
        if (!this.images.some(img => img.src)) {
          this.images = []
          this.errorMessage = this.$t('aice.aiproxy.playground.image.empty')
        }
      } catch (e) {
        if (e && e.name === 'AbortError') {
          // cancelled
        } else {
          this.images = []
          this.errorMessage = String(e?.message || e)
        }
      } finally {
        if (this.abortController === controller) {
          this.abortController = null
        }
        this.loading = false
      }
    },
    async submitEdit (feedUrl, virtualKey, body, signal) {
      const form = new FormData()
      form.append('model', body.model)
      form.append('prompt', body.prompt)
      form.append('n', String(body.n))
      form.append('size', body.size)
      form.append('response_format', 'b64_json')
      if (body.seed != null) form.append('seed', String(body.seed))
      form.append('image', this.sourceFile, this.sourceFile.name || 'image.png')

      const maskBlob = await exportMaskPngBlob(this.$refs.maskCanvas)
      this.maskPainted = !!maskBlob
      if (maskBlob) {
        form.append('mask', maskBlob, 'mask.png')
      }

      return fetch(feedUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${virtualKey}`,
        },
        credentials: 'include',
        body: form,
        signal,
      })
    },
    extractError (text, status) {
      const raw = String(text || '').trim()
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
@import '~@/styles/less/theme.less';
@import './playground-shared.less';

.playground-image-top-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  margin-bottom: 12px;
}

.playground-image-top-bar__start {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.playground-image-top-bar__mask-tools {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-left: auto;
}

.playground-image-mode-group {
  flex: none;

  ::v-deep .ant-radio-button-wrapper-checked:not(.ant-radio-button-wrapper-disabled) {
    color: @primary-color;
    background: #fff;
    border-color: @primary-color;
    box-shadow: -1px 0 0 0 @primary-color;

    &::before {
      background-color: @primary-color !important;
    }
  }

  ::v-deep .ant-radio-button-wrapper-checked:not(.ant-radio-button-wrapper-disabled):hover {
    color: @primary-color;
  }
}

.playground-image__generating {
  display: flex;
  align-items: center;
  min-height: 32px;
  color: rgba(0, 0, 0, 0.65);
}
.playground-image__thumb {
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  overflow: hidden;
  background: #fafafa;
}
.playground-image__placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}
.playground-image__img {
  display: block;
  width: 100%;
  max-height: 480px;
  object-fit: contain;
  cursor: zoom-in;
  background: #fff;
}
.playground-image__actions {
  padding: 8px;
  text-align: right;
  background: #fff;
}
.playground-image__preview {
  display: block;
  width: 100%;
  max-height: 70vh;
  object-fit: contain;
}
.playground-image__brush-label {
  color: rgba(0, 0, 0, 0.65);
  font-size: 14px;
  line-height: 22px;
  white-space: nowrap;
}

.playground-image__brush-slider {
  width: 120px;
  margin: 0;
}

.playground-image__editor-hint {
  width: 100%;
  margin-bottom: 8px;
  font-size: 12px;
  line-height: 20px;
}

.playground-image__editor-stage-wrap {
  display: flex;
  justify-content: center;
  width: 100%;
}

.playground-image__editor-stage {
  position: relative;
  max-width: 100%;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  overflow: hidden;
  background: #f5f5f5;
}
.playground-image__editor-bg {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: fill;
  user-select: none;
  pointer-events: none;
}
.playground-image__editor-canvas {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  cursor: crosshair;
  touch-action: none;
}
</style>
