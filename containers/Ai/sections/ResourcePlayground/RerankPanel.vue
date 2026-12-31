<template>
  <div class="playground-rerank">
    <div class="playground-rerank-body">
      <section class="playground-rerank-main">
        <div class="playground-rerank-block playground-rerank-block--query">
          <div class="playground-rerank-section-head">
            <div class="playground-section-title playground-rerank-section-head__title">
              {{ $t('aice.aiproxy.playground.rerank.query') }}
            </div>
          </div>
          <div class="playground-doc-card playground-doc-card--rerank playground-query-card">
            <div class="playground-doc-card__head">
              <a-input
                v-model="query"
                class="playground-query-card__input"
                :placeholder="$t('aice.aiproxy.playground.rerank.query_placeholder')"
                @pressEnter="submit" />
              <div class="playground-doc-card__actions playground-query-card__actions">
                <a-icon
                  v-show="query"
                  type="close-circle"
                  theme="filled"
                  class="playground-doc-card__clear"
                  @mousedown.prevent
                  @click="clearQuery" />
                <button
                  type="button"
                  class="playground-query-card__submit"
                  :disabled="loading"
                  :aria-label="$t('ai.mcp.send')"
                  @mousedown.prevent
                  @click="submit">
                  <a-icon v-if="loading" type="loading" />
                  <icon v-else type="agent-send" class="playground-query-card__send-icon" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="playground-rerank-block playground-rerank-block--docs">
          <div class="playground-rerank-section-head">
            <div class="playground-section-title playground-rerank-section-head__title">
              {{ $t('aice.aiproxy.playground.rerank.documents') }}
            </div>
            <div class="playground-doc-actions playground-rerank-section-head__actions playground-rerank-toolbar">
              <span class="playground-rerank-config-label">{{ $t('aice.aiproxy.playground.batch_mode') }}</span>
              <a-switch v-model="batchMode" @change="onBatchModeChange" />
            </div>
          </div>

          <div class="playground-rerank-panel__docs-body">
            <a-textarea
              v-if="batchMode"
              v-model="batchText"
              allow-clear
              class="playground-rerank-full-width playground-rerank-batch-textarea"
              :auto-size="{ minRows: 6 }"
              :placeholder="$t('aice.aiproxy.playground.batch_placeholder')"
              @change="clearScores" />
            <div v-else class="playground-doc-list playground-rerank-full-width">
              <div
                v-for="(row, index) in documents"
                :key="row.key"
                class="playground-doc-card playground-doc-card--rerank">
                <div
                  class="playground-doc-card__head"
                  :class="{ 'playground-doc-card__head--multiline': docMultiline[row.key] }">
                  <a-textarea
                    v-model="row.text"
                    :auto-size="{ minRows: 1 }"
                    :placeholder="$t('aice.aiproxy.playground.rerank.document_placeholder')"
                    @input="onDocTextInput(row, $event)"
                    @change="clearScores" />
                  <div
                    class="playground-doc-card__actions"
                    :class="{ 'playground-doc-card__actions--multiline': docMultiline[row.key] }">
                    <a-button
                      class="playground-doc-card__remove"
                      type="link"
                      icon="delete"
                      :disabled="documents.length <= 2"
                      @mousedown.prevent
                      @click="removeDocument(index)" />
                    <a-icon
                      v-show="row.text"
                      type="close-circle"
                      theme="filled"
                      class="playground-doc-card__clear"
                      @mousedown.prevent
                      @click="clearDocText(row)" />
                  </div>
                </div>
                <div v-if="scoreMeta[row.key]" class="playground-doc-card__footer">
                  <div class="playground-doc-card__bar">
                    <div
                      class="playground-doc-card__bar-fill"
                      :style="{ width: scoreBarWidth(scoreMeta[row.key].score) }" />
                  </div>
                  <div class="playground-doc-card__meta">
                    <span class="playground-doc-card__rank">
                      {{ $t('aice.aiproxy.playground.rerank.rank') }}: {{ scoreMeta[row.key].rank }}
                    </span>
                    <span class="playground-doc-card__score">
                      {{ $t('aice.aiproxy.playground.rerank.score_label') }}:
                      {{ formatScore(scoreMeta[row.key].score) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <div v-if="!batchMode" class="playground-rerank-docs-actions">
              <a-button icon="plus" @click="addDocument">
                {{ $t('aice.aiproxy.playground.rerank.add_document') }}
              </a-button>
              <a-button icon="delete" @click="reset">
                {{ $t('aice.aiproxy.playground.clear') }}
              </a-button>
            </div>
          </div>
        </div>
      </section>

      <aside class="playground-rerank-params">
        <div class="playground-rerank-params__header">
          <div class="playground-rerank-params__title">
            {{ $t('aice.aiproxy.playground.chat.params') }}
          </div>
        </div>
        <div class="playground-rerank-params__body">
          <div class="playground-rerank-params__field">
            <div class="playground-rerank-params__label">
              {{ $t('aice.aiproxy.playground.rerank.top_n') }}
              <span class="playground-rerank-params__optional">({{ $t('aice.aiproxy.playground.optional') }})</span>
            </div>
            <a-input
              allow-clear
              class="playground-rerank-config-topn playground-rerank-params__topn"
              :value="topNDisplay"
              :placeholder="$t('aice.aiproxy.playground.optional')"
              @change="onTopNInputChange" />
          </div>
          <div class="playground-rerank-params__field playground-rerank-params__field--row">
            <span class="playground-rerank-params__label playground-rerank-params__label--inline">
              {{ $t('aice.aiproxy.playground.rerank.return_documents') }}
            </span>
            <a-switch v-model="returnDocuments" />
          </div>
          <div v-if="promptTokens" class="playground-rerank-params__field playground-rerank-params__field--usage">
            <div class="playground-rerank-params__label">{{ $t('aice.aiproxy.playground.token_usage') }}</div>
            <div class="playground-rerank-params__usage-value">{{ promptTokens }}</div>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<script>
import { buildCodeSnippets, buildRerankPayload } from '@Ai/utils/playgroundCode'
import { buildRerankUrl, rewriteAiproxyUrlForBrowser } from '@Ai/utils/aiproxyEndpoint'
import { uuid } from '@/utils/utils'
export default {
  name: 'ResourcePlaygroundRerankPanel',
  props: {
    selection: {
      type: Object,
      default: null,
    },
  },
  data () {
    return {
      query: this.$t('aice.aiproxy.playground.rerank.sample_query'),
      documents: this.buildSampleDocuments(),
      batchMode: false,
      batchText: this.$t('aice.aiproxy.playground.rerank.sample_batch'),
      topN: undefined,
      returnDocuments: true,
      loading: false,
      rawResponse: null,
      // key -> { rank, score }; filled after a successful rerank
      scoreMeta: {},
      docMultiline: {},
    }
  },
  computed: {
    docTexts () {
      if (this.batchMode) {
        return String(this.batchText || '')
          .split('\n')
          .map(s => s.trim())
          .filter(Boolean)
      }
      return this.documents.map(d => String(d.text || '').trim()).filter(Boolean)
    },
    endpoint () {
      return this.selection?.openaiBase ? buildRerankUrl(this.selection.openaiBase) : ''
    },
    payload () {
      return buildRerankPayload({
        model: this.selection?.model,
        query: this.query,
        documents: this.docTexts,
        topN: this.topN,
        returnDocuments: this.returnDocuments,
      })
    },
    promptTokens () {
      return this.rawResponse?.usage?.prompt_tokens ?? this.rawResponse?.usage?.total_tokens ?? 0
    },
    code () {
      return buildCodeSnippets({
        endpoint: this.endpoint,
        virtualKey: this.selection?.virtualKey,
        payload: this.payload,
        kind: 'rerank',
      })
    },
    topNDisplay () {
      if (this.topN === undefined || this.topN === null || this.topN === '') return ''
      return String(this.topN)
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
  },
  mounted () {
    this.$nextTick(() => this.refreshAllDocLayouts())
  },
  methods: {
    onDocTextInput (row, e) {
      this.updateDocLayout(row, e)
      this.reflowDocTextarea(e?.target)
    },
    updateDocLayout (row, e) {
      if (!row?.key) return
      const text = String(row.text ?? e?.target?.value ?? '')
      const multiline = text.includes('\n')
      if (!!this.docMultiline[row.key] === multiline) return
      this.$set(this.docMultiline, row.key, multiline)
    },
    reflowDocTextarea (ta) {
      if (!ta) return
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          ta.style.minHeight = '0px'
          ta.style.height = 'auto'
          const next = ta.scrollHeight
          if (next > 0) {
            ta.style.height = `${next}px`
          }
          this.invokeAntTextareaResize(ta)
        })
      })
    },
    invokeAntTextareaResize (ta) {
      if (!ta) return
      let el = ta.parentElement
      for (let i = 0; i < 8 && el; i++) {
        const vm = el.__vue__
        if (vm && typeof vm.resizeTextarea === 'function') {
          vm.resizeTextarea()
          return
        }
        el = el.parentElement
      }
    },
    clearQuery () {
      this.query = ''
    },
    clearDocText (row) {
      row.text = ''
      this.clearScores()
      this.$set(this.docMultiline, row.key, false)
      this.$nextTick(() => {
        const ta = this.getDocTextareaByKey(row.key)
        if (ta) this.reflowDocTextarea(ta)
      })
    },
    getDocTextareaByKey (key) {
      if (!this.$el || !key) return null
      const heads = this.$el.querySelectorAll('.playground-doc-card--rerank .playground-doc-card__head')
      for (let i = 0; i < heads.length; i++) {
        if (this.documents[i]?.key !== key) continue
        return heads[i].querySelector('textarea')
      }
      return null
    },
    refreshAllDocLayouts () {
      if (!this.$el) return
      const items = this.$el.querySelectorAll('.playground-doc-card--rerank .playground-doc-card__head')
      items.forEach((head, index) => {
        const row = this.documents[index]
        const ta = head.querySelector('textarea')
        if (!row || !ta) return
        this.updateDocLayout(row, { target: ta })
      })
    },
    buildSampleDocuments () {
      return [1, 2, 3].map(i => ({
        key: uuid(),
        text: this.$t(`aice.aiproxy.playground.rerank.sample_doc_${i}`),
      }))
    },
    /**
     * Resolve the virtual key, waiting for a pending secret fetch. The toolbar
     * emits the key id synchronously and the secret asynchronously, so a submit
     * landing in between would otherwise report "select a virtual key first".
     * Returns the usable secret ('' when none is available).
     */
    async ensureVirtualKeyReady () {
      const pending = this.selection?.virtualKeyFetchPromise
      if (pending) {
        try {
          const secret = await pending
          if (secret) return secret
        } catch (e) {
          // the mixin already reset the key on failure
        }
      }
      return this.selection?.virtualKey || ''
    },
    scoreBarWidth (score) {
      const n = Math.max(0, Math.min(1, Number(score) || 0))
      return `${(n * 100).toFixed(1)}%`
    },
    formatScore (score) {
      const n = Number(score)
      if (!Number.isFinite(n)) return '-'
      return n.toFixed(2)
    },
    clearScores () {
      this.rawResponse = null
      this.scoreMeta = {}
    },
    onTopNInputChange (e) {
      const raw = String(e?.target?.value ?? '').trim()
      if (!raw) {
        this.topN = undefined
        return
      }
      const n = parseInt(raw, 10)
      this.topN = Number.isFinite(n) && n >= 1 ? n : undefined
    },
    onBatchModeChange (checked) {
      this.clearScores()
      if (checked) {
        this.batchText = this.documents
          .map(d => String(d.text || '').trim())
          .filter(Boolean)
          .join('\n') || this.$t('aice.aiproxy.playground.rerank.sample_batch')
      } else {
        const lines = String(this.batchText || '')
          .split('\n')
          .map(s => s.trim())
          .filter(Boolean)
        if (lines.length >= 2) {
          this.documents = lines.map(text => ({ key: uuid(), text }))
        }
      }
    },
    addDocument () {
      this.clearScores()
      this.documents.push({ key: uuid(), text: '' })
      this.$nextTick(() => this.refreshAllDocLayouts())
    },
    removeDocument (index) {
      if (this.documents.length <= 2) return
      this.clearScores()
      const row = this.documents[index]
      if (row?.key) {
        this.$delete(this.docMultiline, row.key)
      }
      this.documents.splice(index, 1)
      this.$nextTick(() => this.refreshAllDocLayouts())
    },
    /**
     * Apply API results: attach rank/score by original index, then reorder
     * documents high-score-first for display.
     */
    applyRerankResults (response) {
      const rows = Array.isArray(response?.results) ? response.results : []
      const scored = this.documents.map((doc, index) => {
        const hit = rows.find((row, i) => {
          const idx = Number.isFinite(Number(row.index)) ? Number(row.index) : i
          return idx === index
        })
        return {
          doc,
          score: hit != null ? Number(hit.relevance_score ?? hit.score ?? 0) : null,
        }
      })
      scored.sort((a, b) => {
        if (a.score == null && b.score == null) return 0
        if (a.score == null) return 1
        if (b.score == null) return -1
        return b.score - a.score
      })
      const meta = {}
      let rank = 0
      scored.forEach((item) => {
        if (item.score != null) {
          rank += 1
          meta[item.doc.key] = { rank, score: item.score }
        }
      })
      this.documents = scored.map(item => item.doc)
      this.scoreMeta = meta
      this.rawResponse = response
    },
    reset () {
      this.clearScores()
      this.batchMode = false
      this.query = this.$t('aice.aiproxy.playground.rerank.sample_query')
      this.documents = this.buildSampleDocuments()
      this.batchText = this.$t('aice.aiproxy.playground.rerank.sample_batch')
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
      if (!String(this.query || '').trim() || !this.docTexts.length) {
        this.$message.warning(this.$t('aice.aiproxy.playground.rerank.input_required'))
        return
      }

      // Batch mode: materialize lines into cards so scores can render inline.
      if (this.batchMode) {
        const lines = this.docTexts
        this.documents = lines.map(text => ({ key: uuid(), text }))
        this.batchMode = false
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
        this.applyRerankResults(JSON.parse(text))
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
@import '~@/styles/less/theme.less';
@import './playground-shared.less';

.playground-rerank {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  padding-bottom: 16px;
}

.playground-rerank-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: row;
  align-items: stretch;
}

.playground-rerank-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  padding: 12px 16px;
  overflow-x: hidden;
  overflow-y: auto;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-right: none;
  border-radius: 8px 0 0 8px;
}

.playground-rerank-block {
  &--docs {
    padding-top: 40px;
  }
}

.playground-rerank-params {
  width: 280px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: #fafbfc;
  border: 1px solid #e8e8e8;
  border-left: none;
  border-radius: 0 8px 8px 0;

  &__header {
    flex: none;
    display: flex;
    align-items: center;
    min-height: 48px;
    padding: 8px 16px;
    border-bottom: 1px solid #eceff3;
  }

  &__title {
    font-size: 14px;
    font-weight: 500;
    color: rgba(0, 0, 0, 0.85);
  }

  &__body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 16px;
  }

  &__field {
    margin-bottom: 20px;

    &--row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    &--usage {
      margin-bottom: 0;
    }
  }

  &__label {
    display: block;
    margin-bottom: 8px;
    font-size: 14px;
    line-height: 1.5715;
    color: rgba(0, 0, 0, 0.65);

    &--inline {
      margin-bottom: 0;
      flex: 1;
      min-width: 0;
    }
  }

  &__optional {
    color: rgba(0, 0, 0, 0.45);
    font-weight: normal;
  }

  &__topn {
    width: 100%;
  }

  &__usage-value {
    font-size: 14px;
    line-height: 1.5715;
    color: #fa8c16;
  }

  .playground-rerank-config-topn {
    ::v-deep .ant-input-affix-wrapper .ant-input-clear-icon {
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.15s ease;
    }

    ::v-deep .ant-input-affix-wrapper:hover .ant-input-clear-icon,
    ::v-deep .ant-input-affix-wrapper.ant-input-affix-wrapper-focused .ant-input-clear-icon {
      opacity: 1;
      pointer-events: auto;
    }
  }
}

.playground-rerank-panel__docs-body {
  display: block;
}

.playground-rerank-docs-actions {
  flex-shrink: 0;
  display: flex;
  flex-wrap: nowrap;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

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

.playground-rerank-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;

  &__title {
    flex-shrink: 0;
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
  }

  &__actions {
    margin-left: auto;
  }

  .playground-rerank-config {
    margin-left: auto;
  }
}

.playground-rerank-config {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 12px 16px;
}

.playground-rerank-config-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.playground-rerank-toolbar {
  gap: 8px 12px;
}

.playground-rerank-config-label {
  font-size: 13px;
  line-height: 20px;
  color: rgba(0, 0, 0, 0.65);
  white-space: nowrap;
}

.playground-doc-card--rerank {
  background: #fff;
  transition: border-color 0.2s ease;

  &:hover,
  &:focus-within {
    border-color: @primary-color;
  }

  .playground-doc-card__head {
    position: relative;
    display: block;

    &:hover,
    &:focus-within {
      .playground-doc-card__clear {
        opacity: 1;
        pointer-events: auto;
      }

      .playground-doc-card__remove:not(.ant-btn-disabled) {
        opacity: 1;
        pointer-events: auto;
      }
    }

    ::v-deep textarea.ant-input {
      padding: 6px 48px 6px 8px;
      line-height: 1.5;
      background: transparent;
      border: none !important;
      resize: none;
      overflow: hidden;
      box-shadow: none !important;

      &:focus {
        border: none !important;
        box-shadow: none !important;
      }
    }
  }

  .playground-doc-card__actions {
    position: absolute;
    right: 8px;
    z-index: 3;
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    gap: 8px;
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;

    > * {
      pointer-events: auto;
    }

    &--multiline {
      top: 8px;
      bottom: 8px;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      transform: none;

      .playground-doc-card__clear {
        order: 1;
      }

      .playground-doc-card__remove {
        order: 2;
        margin-top: auto;
      }
    }
  }

  .playground-doc-card__clear,
  .playground-doc-card__remove {
    box-sizing: border-box;
    width: 14px;
    height: 14px;
    min-width: 14px;
    padding: 0;
    line-height: 1;
    flex-shrink: 0;
  }

  .playground-doc-card__clear {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    color: rgba(0, 0, 0, 0.25);
    cursor: pointer;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s ease, color 0.15s ease;

    svg {
      display: block;
    }

    &:hover {
      color: rgba(0, 0, 0, 0.45);
    }
  }

  .playground-doc-card__remove {
    position: static;
    display: inline-flex !important;
    align-items: center;
    justify-content: center;
    margin: 0;
    color: #ff4d4f;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s ease;

    ::v-deep .anticon {
      display: block;
      margin: 0;
      font-size: 12px;
      line-height: 1;
    }

    &:hover,
    &:focus {
      color: #ff4d4f;
    }

    &.ant-btn-disabled {
      opacity: 0 !important;
      pointer-events: none;
    }
  }
}

.playground-query-card {
  width: 100%;

  .playground-doc-card__head {
    ::v-deep .playground-query-card__input.ant-input {
      padding: 6px 58px 6px 8px;
      line-height: 1.5;
      height: auto;
      min-height: 0;
      background: transparent;
      border: none !important;
      box-shadow: none !important;

      &:focus {
        border: none !important;
        box-shadow: none !important;
      }
    }
  }

  &__actions {
    gap: 6px;
  }

  &__submit {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 24px;
    height: 24px;
    margin: 0;
    padding: 0;
    border: none;
    border-radius: 4px;
    background: @primary-color;
    color: #fff;
    cursor: pointer;
    transition: filter 0.15s ease, opacity 0.15s ease;

    &:hover:not(:disabled) {
      filter: brightness(1.06);
    }

    &:active:not(:disabled) {
      filter: brightness(0.98);
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.65;
    }
  }

  &__send-icon {
    font-size: 14px;
    line-height: 1;
  }
}

.playground-doc-card__footer {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
}
.playground-doc-card__bar {
  flex: 1;
  min-width: 0;
  height: 3px;
  background: #e6f7ff;
  border-radius: 2px;
  overflow: hidden;
}
.playground-doc-card__bar-fill {
  height: 100%;
  background: #1890ff;
  border-radius: 2px;
  transition: width 0.2s ease;
}
.playground-doc-card__meta {
  display: flex;
  flex-shrink: 0;
  gap: 12px;
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
}
.playground-doc-card__rank {
  color: #1890ff;
}
.playground-doc-card__score {
  color: #fa8c16;
}
</style>
