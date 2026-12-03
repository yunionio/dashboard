<template>
  <div class="playground-image">
    <a-card size="small" class="mb-3">
      <div class="d-flex align-items-center justify-content-between mb-2">
        <a-radio-group v-model="operation" size="small" button-style="solid" :disabled="loading">
          <a-radio-button value="generate">
            {{ $t('aice.aiproxy.playground.image.op_generate') }}
          </a-radio-button>
          <a-radio-button value="edit">
            {{ $t('aice.aiproxy.playground.image.op_edit') }}
          </a-radio-button>
        </a-radio-group>
        <div class="playground-doc-actions">
          <a-button size="small" icon="delete" class="mr-2" :disabled="loading" @click="reset">
            {{ $t('aice.aiproxy.playground.clear') }}
          </a-button>
          <playground-view-code :snippets="code" />
        </div>
      </div>

      <template v-if="isEdit">
        <div class="playground-field-label mb-1">{{ $t('aice.aiproxy.playground.image.source') }}</div>
        <a-upload
          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
          :before-upload="beforeUploadSource"
          :file-list="sourceFileList"
          :remove="onRemoveSource"
          list-type="picture"
          :disabled="loading">
          <a-button icon="upload" :disabled="loading">
            {{ $t('aice.aiproxy.playground.image.upload_source') }}
          </a-button>
        </a-upload>

        <div v-if="sourcePreviewUrl" class="playground-image__editor mt-3">
          <div class="playground-image__editor-toolbar mb-2">
            <span class="text-color-help mr-3">{{ $t('aice.aiproxy.playground.image.brush_hint') }}</span>
            <span class="playground-image__brush-label mr-2">{{ $t('aice.aiproxy.playground.image.brush_size') }}</span>
            <a-slider
              v-model="brushRadius"
              class="playground-image__brush-slider mr-3"
              :min="8"
              :max="48"
              :disabled="loading" />
            <a-button size="small" class="mr-2" :disabled="loading" @click="clearMask">
              {{ $t('aice.aiproxy.playground.image.mask_clear') }}
            </a-button>
            <a-button size="small" class="mr-2" :disabled="loading" @click="invertMask">
              {{ $t('aice.aiproxy.playground.image.mask_invert') }}
            </a-button>
            <a-button size="small" class="mr-2" :disabled="loading" @click="exportMask">
              {{ $t('aice.aiproxy.playground.image.mask_export') }}
            </a-button>
            <a-upload
              accept="image/png,image/jpeg,.png,.jpg,.jpeg"
              :show-upload-list="false"
              :before-upload="beforeUploadMask"
              :disabled="loading">
              <a-button size="small" icon="upload" :disabled="loading">
                {{ $t('aice.aiproxy.playground.image.mask_upload') }}
              </a-button>
            </a-upload>
          </div>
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
      </template>

      <div class="d-flex align-items-center justify-content-between mt-3 mb-1">
        <div class="playground-field-label mb-0">{{ $t('aice.aiproxy.playground.image.prompt') }}</div>
        <a-button size="small" icon="sync" :disabled="loading" @click="randomPrompt">
          {{ $t('aice.aiproxy.playground.image.random_prompt') }}
        </a-button>
      </div>
      <a-textarea
        v-model="prompt"
        class="playground-limited"
        :rows="4"
        :placeholder="isEdit
          ? $t('aice.aiproxy.playground.image.edit_prompt_placeholder')
          : $t('aice.aiproxy.playground.image.prompt_placeholder')" />

      <a-row :gutter="16" class="mt-3">
        <a-col :span="8">
          <div class="playground-field-label">{{ $t('aice.aiproxy.playground.image.size') }}</div>
          <a-select v-model="size" style="width: 100%">
            <a-select-option v-for="opt in sizeOptions" :key="opt" :value="opt">
              {{ opt === 'custom' ? $t('aice.aiproxy.playground.image.size_custom') : opt }}
            </a-select-option>
          </a-select>
        </a-col>
        <a-col :span="8">
          <div class="playground-field-label">{{ $t('aice.aiproxy.playground.image.n') }}</div>
          <a-input-number v-model="n" :min="1" :max="4" style="width: 100%" />
        </a-col>
        <a-col :span="8" class="d-flex align-items-end">
          <a-button type="primary" :loading="loading" @click="submit">
            {{ $t('aice.aiproxy.playground.submit') }}
          </a-button>
        </a-col>
      </a-row>

      <a-row v-if="size === 'custom'" :gutter="16" class="mt-3">
        <a-col :span="8">
          <div class="playground-field-label">{{ $t('aice.aiproxy.playground.image.width') }}</div>
          <a-input-number
            v-model="customWidth"
            :min="256"
            :max="2048"
            :step="64"
            style="width: 100%" />
        </a-col>
        <a-col :span="8">
          <div class="playground-field-label">{{ $t('aice.aiproxy.playground.image.height') }}</div>
          <a-input-number
            v-model="customHeight"
            :min="256"
            :max="2048"
            :step="64"
            style="width: 100%" />
        </a-col>
      </a-row>

      <a-row :gutter="16" class="mt-3">
        <a-col :span="8">
          <div class="playground-field-label">{{ $t('aice.aiproxy.playground.image.seed') }}</div>
          <a-input-number
            v-model="seed"
            :disabled="randomSeed"
            :min="0"
            :max="2147483647"
            style="width: 100%"
            :placeholder="$t('aice.aiproxy.playground.optional')" />
        </a-col>
        <a-col :span="8" class="d-flex align-items-end">
          <a-checkbox v-model="randomSeed">
            {{ $t('aice.aiproxy.playground.image.random_seed') }}
          </a-checkbox>
        </a-col>
      </a-row>
    </a-card>

    <a-alert v-if="errorMessage" type="error" show-icon :message="errorMessage" class="mb-3" />

    <a-card v-if="loading && !images.length" size="small" class="mb-3">
      <div class="playground-image__generating">
        <a-spin size="small" class="mr-2" />
        <span>{{ $t('aice.aiproxy.playground.image.generating') }}</span>
      </div>
    </a-card>

    <template v-if="images.length">
      <a-card size="small" class="mb-3">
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
      </a-card>
    </template>

    <a-modal
      :visible="!!previewSrc"
      :footer="null"
      :width="720"
      destroy-on-close
      @cancel="previewSrc = ''">
      <img v-if="previewSrc" :src="previewSrc" class="playground-image__preview" alt="" />
    </a-modal>
  </div>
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
import PlaygroundViewCode from './PlaygroundViewCode.vue'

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
  components: { PlaygroundViewCode },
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
      this.sourceFileList = [{
        uid: String(file.uid || Date.now()),
        name: file.name,
        status: 'done',
        url: this.sourcePreviewUrl,
      }]
      this.$nextTick(() => this.setupEditor(file))
      return false
    },
    onRemoveSource () {
      this.sourceFile = null
      this.sourceFileList = []
      this.revokeSourcePreview()
      this.editorWidth = 0
      this.editorHeight = 0
      return true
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
      const src = event.touches && event.touches[0] ? event.touches[0] : event
      return {
        x: src.clientX - rect.left,
        y: src.clientY - rect.top,
      }
    },
    paintAt (point) {
      const canvas = this.$refs.maskCanvas
      if (!canvas || !point) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.fillStyle = 'rgba(0, 0, 255, 0.3)'
      ctx.beginPath()
      ctx.arc(point.x, point.y, Number(this.brushRadius) || 14, 0, Math.PI * 2)
      ctx.fill()
      this.maskPainted = true
    },
    onBrushStart (event) {
      if (this.loading) return
      this.brushing = true
      this.paintAt(this.getBrushPoint(event))
    },
    onBrushMove (event) {
      if (!this.brushing) return
      this.paintAt(this.getBrushPoint(event))
    },
    onBrushEnd () {
      this.brushing = false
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
@import './playground-shared.less';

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
.playground-image__editor-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
}
.playground-image__brush-label {
  color: rgba(0, 0, 0, 0.65);
  font-size: 12px;
  white-space: nowrap;
}
.playground-image__brush-slider {
  width: 120px;
  margin: 0;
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
