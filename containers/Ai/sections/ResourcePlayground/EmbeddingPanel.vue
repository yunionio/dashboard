<template>
  <playground-kind-layout>
    <div class="playground-kind-block">
      <playground-doc-text-list
        :title="$t('aice.aiproxy.playground.embedding.input')"
        :batch-mode.sync="batchMode"
        :batch-text.sync="batchText"
        :items="inputs"
        :default-batch-text="$t('aice.aiproxy.playground.embedding.sample_batch')"
        :row-placeholder="$t('aice.aiproxy.playground.embedding.input_placeholder')"
        :batch-placeholder="$t('aice.aiproxy.playground.batch_placeholder')"
        :add-button-text="$t('aice.aiproxy.playground.embedding.add_input')"
        :clear-all-disabled="loading"
        :disabled="loading"
        @update:items="onInputsReplace"
        @batch-mode-change="onBatchModeChange"
        @change="rawResponse = null"
        @add="addInput"
        @remove="removeInput"
        @clear-all="reset">
        <template #footer-actions>
          <a-button type="primary" :loading="loading" @click="submit">
            {{ $t('aice.aiproxy.playground.submit') }}
          </a-button>
          <a-button v-if="batchMode" icon="delete" :disabled="loading" @click="reset">
            {{ $t('aice.aiproxy.playground.clear') }}
          </a-button>
        </template>
      </playground-doc-text-list>
    </div>

    <template #params>
      <div class="playground-kind__params-field">
        <div class="playground-kind__params-label">
          {{ $t('aice.aiproxy.playground.embedding.dimensions') }}
          <span class="playground-kind__params-optional">({{ $t('aice.aiproxy.playground.optional') }})</span>
        </div>
        <a-input-number
          v-model="dimensions"
          :min="1"
          style="width: 100%"
          :placeholder="$t('aice.aiproxy.playground.optional')" />
      </div>
      <div class="playground-kind__params-field playground-kind__params-field--last">
        <div class="playground-kind__params-label">
          {{ $t('aice.aiproxy.playground.embedding.encoding_format') }}
        </div>
        <a-select v-model="encodingFormat" style="width: 100%">
          <a-select-option value="float">float</a-select-option>
          <a-select-option value="base64">base64</a-select-option>
        </a-select>
      </div>
    </template>

    <template v-if="result" #footer>
      <div class="playground-kind-result-meta mb-3">
        <span class="mr-4">{{ $t('aice.aiproxy.playground.embedding.vectors') }}: {{ result.vectors }}</span>
        <span class="mr-4">{{ $t('aice.aiproxy.playground.embedding.dimension') }}: {{ result.dimension || '-' }}</span>
        <span>{{ $t('aice.aiproxy.playground.token_usage') }}: {{ result.promptTokens }}</span>
      </div>
      <div class="playground-kind-result-card">
        <a-tabs v-model="resultTab" size="small">
          <a-tab-pane key="chart" :tab="$t('aice.aiproxy.playground.embedding.chart')">
            <a-alert
              v-if="!canVisualize"
              type="info"
              show-icon
              :message="$t('aice.aiproxy.playground.embedding.visualize_unsupported')" />
            <template v-else>
              <e-chart
                :options="chartOptions"
                :autoresize="true"
                style="width: 100%; height: 360px;" />
              <div class="playground-chart-caption text-color-help mt-2">
                <p class="mb-1">{{ $t('aice.aiproxy.playground.embedding.chart_hint_pca') }}</p>
                <p class="mb-0">{{ $t('aice.aiproxy.playground.embedding.chart_hint_similarity') }}</p>
              </div>
            </template>
          </a-tab-pane>
          <a-tab-pane key="json" :tab="'JSON'">
            <pre class="playground-code">{{ jsonText }}</pre>
          </a-tab-pane>
        </a-tabs>
      </div>
    </template>
  </playground-kind-layout>
</template>

<script>
import 'echarts/lib/chart/scatter'
import 'echarts/lib/component/tooltip'
import 'echarts/lib/component/grid'
import EChart from '@/components/EChart'
import { computePca2D } from '@Ai/utils/pca'
import { buildCodeSnippets, buildEmbeddingPayload } from '@Ai/utils/playgroundCode'
import { buildEmbeddingsUrl, rewriteAiproxyUrlForBrowser } from '@Ai/utils/aiproxyEndpoint'
import { uuid } from '@/utils/utils'
import PlaygroundKindLayout from './PlaygroundKindLayout.vue'
import PlaygroundDocTextList from './PlaygroundDocTextList.vue'

export default {
  name: 'ResourcePlaygroundEmbeddingPanel',
  components: { EChart, PlaygroundKindLayout, PlaygroundDocTextList },
  props: {
    selection: {
      type: Object,
      default: null,
    },
  },
  data () {
    return {
      inputs: [1, 2, 3, 4, 5].map(i => ({
        key: uuid(),
        text: this.$t(`aice.aiproxy.playground.embedding.sample_input_${i}`),
      })),
      batchMode: false,
      batchText: this.$t('aice.aiproxy.playground.embedding.sample_batch'),
      dimensions: undefined,
      encodingFormat: 'float',
      loading: false,
      rawResponse: null,
      resultTab: 'chart',
    }
  },
  computed: {
    texts () {
      if (this.batchMode) {
        return String(this.batchText || '')
          .split('\n')
          .map(s => s.trim())
          .filter(Boolean)
      }
      return this.inputs.map(i => String(i.text || '').trim()).filter(Boolean)
    },
    endpoint () {
      return this.selection?.openaiBase ? buildEmbeddingsUrl(this.selection.openaiBase) : ''
    },
    payload () {
      return buildEmbeddingPayload({
        model: this.selection?.model,
        input: this.texts,
        dimensions: this.dimensions,
        encodingFormat: this.encodingFormat,
      })
    },
    result () {
      const resp = this.rawResponse
      if (!resp) return null
      const data = Array.isArray(resp.data) ? resp.data : []
      const first = data[0]?.embedding
      return {
        vectors: data.length,
        dimension: Array.isArray(first) ? first.length : 0,
        promptTokens: resp.usage?.prompt_tokens ?? resp.usage?.total_tokens ?? 0,
        isBase64: typeof first === 'string',
      }
    },
    canVisualize () {
      return this.result && !this.result.isBase64 && this.result.dimension > 0 && this.texts.length > 1
    },
    chartOptions () {
      const vectors = (this.rawResponse?.data || []).map(d => d.embedding).filter(Array.isArray)
      const points = computePca2D(vectors)
      return {
        tooltip: {
          formatter: params => {
            const p = params.data
            return `${p.name}<br/>x=${p.value[0].toFixed(4)}<br/>y=${p.value[1].toFixed(4)}`
          },
        },
        xAxis: { type: 'value', name: 'PC1', scale: true },
        yAxis: { type: 'value', name: 'PC2', scale: true },
        series: [{
          type: 'scatter',
          symbolSize: 12,
          data: points.map((p, idx) => ({
            name: this.texts[idx] || `#${idx + 1}`,
            value: [p.x, p.y],
          })),
        }],
      }
    },
    jsonText () {
      return JSON.stringify(this.rawResponse || {}, null, 2)
    },
    code () {
      return buildCodeSnippets({
        endpoint: this.endpoint,
        virtualKey: this.selection?.virtualKey,
        payload: this.payload,
        kind: 'embeddings',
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
  methods: {
    onInputsReplace (next) {
      this.inputs = next
    },
    onBatchModeChange () {
      this.rawResponse = null
    },
    async ensureVirtualKeyReady () {
      const pending = this.selection?.virtualKeyFetchPromise
      if (pending) {
        try {
          const secret = await pending
          if (secret) return secret
        } catch (e) {
          // handled in mixin
        }
      }
      return this.selection?.virtualKey || ''
    },
    addInput () {
      this.inputs.push({ key: uuid(), text: '' })
    },
    removeInput (index) {
      if (this.inputs.length <= 2) return
      this.inputs.splice(index, 1)
      this.rawResponse = null
    },
    reset () {
      this.rawResponse = null
    },
    async submit () {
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
      if (!this.texts.length) {
        this.$message.warning(this.$t('aice.aiproxy.playground.embedding.input_required'))
        return
      }
      this.loading = true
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
        const text = await response.text()
        if (!response.ok) {
          this.$message.error(this.extractError(text, response.status))
          return
        }
        this.rawResponse = JSON.parse(text)
      } catch (e) {
        this.$message.error(String(e?.message || e))
      } finally {
        this.loading = false
      }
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
.playground-chart-caption {
  font-size: 12px;
  line-height: 1.6;
}

.playground-kind-result-meta {
  font-size: 13px;
  color: rgba(0, 0, 0, 0.65);
}

.playground-kind-result-card {
  padding: 12px 16px;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
}
</style>
