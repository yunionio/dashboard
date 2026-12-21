<template>
  <div class="usage-card api-key-distribution-card">
    <div class="usage-card-header">
      <div class="usage-card-title">{{ $t('aice.aiproxy.usage.api_key_distribution') }}</div>
      <a-radio-group :value="stackMode" size="small" buttonStyle="solid" @change="onStackModeChange">
        <a-radio-button value="provider">{{ $t('aice.aiproxy.usage.stack_by_provider') }}</a-radio-button>
        <a-radio-button value="model">{{ $t('aice.aiproxy.usage.stack_by_model') }}</a-radio-button>
      </a-radio-group>
    </div>
    <a-spin :spinning="loading">
      <div v-if="rows.length" class="key-list">
        <div v-for="row in rows" :key="row.id" class="key-item">
          <div class="key-header">
            <div
              class="key-title-wrap"
              :class="{ 'is-clickable': !!row.filters }"
              :title="row.label"
              @click="applyFilters(row.filters)">
              <span class="key-label-wrap">
                <i class="key-dot" :style="{ background: row.color }" />
                <span class="key-label">{{ row.label }}</span>
              </span>
              <span class="key-meta">
                {{ formatCompact(row.token_count) }} ·
                {{ formatInt(row.request_count) }} {{ $t('aice.aiproxy.usage.request_count_short') }} ·
                {{ formatShareRate(row.share) }}
              </span>
            </div>
            <a-button v-if="row.providers.length" type="link" size="small" @click="toggleExpanded(row)">
              {{ isExpanded(row) ? $t('aice.aiproxy.usage.collapse_detail') : $t('aice.aiproxy.usage.expand_detail') }}
            </a-button>
          </div>
          <div class="key-bar">
            <div class="key-bar-fill" :style="barFillStyle(row)">
              <div
                v-for="segment in row.segments"
                :key="segment.key"
                class="key-segment"
                :class="{ 'is-clickable': !!segment.filters }"
                :style="segmentStyle(segment)"
                :title="segmentTitle(segment, row)"
                @click.stop="applyFilters(segment.filters)" />
            </div>
          </div>
          <div v-if="!row.providers.length" class="key-empty-hint">
            {{ $t('aice.aiproxy.usage.api_key_detail_unavailable') }}
          </div>
          <div v-if="row.providers.length && isExpanded(row)" class="key-detail">
            <div
              v-for="provider in row.providers"
              :key="provider.key"
              class="provider-row"
              :class="{ 'is-clickable': !!provider.filters }"
              :title="provider.title"
              @click.stop="applyFilters(provider.filters)">
              <div class="detail-row-main">
                <span class="detail-label provider-label">
                  <i class="provider-dot" :style="{ background: provider.color }" />
                  {{ provider.label }}
                </span>
                <span class="detail-value">
                  {{ formatCompact(provider.token_count) }} ·
                  {{ formatInt(provider.request_count) }} ·
                  {{ formatShareRate(provider.share) }}
                </span>
              </div>
              <div
                v-for="model in provider.models"
                :key="model.key"
                class="model-row"
                :class="{ 'is-clickable': !!model.filters }"
                :title="model.title"
                @click.stop="applyFilters(model.filters)">
                <div class="detail-row-main">
                  <span class="detail-label model-label">
                    <i class="model-dot" :style="{ background: model.color }" />
                    {{ model.label }}
                  </span>
                  <span class="detail-value">
                    {{ formatCompact(model.token_count) }} ·
                    {{ formatInt(model.request_count) }} ·
                    {{ formatShareRate(model.share) }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-else class="usage-empty">{{ $t('aice.aiproxy.usage.no_events') }}</div>
    </a-spin>
  </div>
</template>

<script>
import {
  formatCompact,
  formatInt,
  formatProviderText,
  formatShareRate,
  isUnattributedProvider,
  toNumber,
} from '../utils/usageFormat'
import { buildApiKeyColorMap } from '../utils/usageColors'

const SEGMENT_VARIANTS = [
  { weight: 0, target: '#ffffff' },
  { weight: 0.22, target: '#ffffff' },
  { weight: 0.1, target: '#000000' },
  { weight: 0.4, target: '#ffffff' },
  { weight: 0.2, target: '#000000' },
]
const OTHER_COLOR = '#D9D9D9'
const TOP_SEGMENT_LIMIT = 5

function hexToRgb (hex) {
  const value = String(hex || '').replace('#', '')
  if (value.length !== 6) return { r: 24, g: 144, b: 255 }
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  }
}

function mixRgb (base, target, weight) {
  return {
    r: Math.round(base.r + (target.r - base.r) * weight),
    g: Math.round(base.g + (target.g - base.g) * weight),
    b: Math.round(base.b + (target.b - base.b) * weight),
  }
}

function rgbToHex ({ r, g, b }) {
  return `#${[r, g, b].map(value => Math.max(0, Math.min(255, value)).toString(16).padStart(2, '0')).join('')}`
}

function buildFilters (base, extra) {
  const filters = { ...base }
  Object.keys(extra || {}).forEach(key => {
    const value = extra[key]
    if (value != null && String(value).trim() !== '') {
      filters[key] = String(value).trim()
    }
  })
  return Object.keys(filters).length ? filters : null
}

export default {
  name: 'AiproxyUsageApiKeyDistribution',
  props: {
    loading: {
      type: Boolean,
      default: false,
    },
    data: {
      type: Object,
      default: null,
    },
    filters: {
      type: Object,
      default: () => ({}),
    },
  },
  data () {
    return {
      stackMode: 'provider',
      expandedKeys: {},
    }
  },
  computed: {
    rawKeys () {
      const list = (this.data && this.data.api_key_composition) || []
      return Array.isArray(list) ? list : []
    },
    keyColorMap () {
      const ids = this.rawKeys.map((row, idx) => row.id || row.name || row.label || `key-${idx}`)
      return buildApiKeyColorMap(ids)
    },
    rows () {
      const total = this.rawKeys.reduce((sum, row) => sum + toNumber(row.token_count), 0)
      return this.rawKeys
        .map((row, idx) => this.normalizeKey(row, idx, total, this.keyColorMap))
        .filter(row => row.token_count > 0)
        .sort((a, b) => b.token_count - a.token_count)
    },
  },
  methods: {
    formatCompact,
    formatInt,
    formatShareRate,
    providerColorKey (provider) {
      return String(provider.provider || provider.provider_id || provider.id || provider.provider_name || 'unknown')
    },
    providerLabel (provider) {
      if (isUnattributedProvider(provider)) return this.$t('aice.aiproxy.usage.provider_unattributed')
      let label = formatProviderText(provider, this)
      if (provider.provider_deleted && !label.includes(`(${this.$t('aice.aiproxy.usage.provider_deleted')})`)) {
        label = `${label} (${this.$t('aice.aiproxy.usage.provider_deleted')})`
      }
      return label
    },
    shadeColor (color, variantIndex) {
      const variant = SEGMENT_VARIANTS[variantIndex % SEGMENT_VARIANTS.length]
      if (!variant.weight) return color
      const base = hexToRgb(color)
      return rgbToHex(mixRgb(base, hexToRgb(variant.target), variant.weight))
    },
    normalizeKey (row, idx, totalTokens, keyColorMap) {
      const keyId = row.id || row.name || row.label || `key-${idx}`
      const keyColor = keyColorMap[keyId] || '#1890FF'
      const keyTokens = toNumber(row.token_count)
      const keyRequests = toNumber(row.request_count)
      const keyFilterId = keyId === 'unknown' ? '' : keyId
      const baseFilters = keyFilterId ? { api_key_id: keyFilterId } : {}
      let modelIndex = 0
      const providers = (row.children || []).map((provider, pIdx) => {
        const providerTokens = toNumber(provider.token_count)
        const providerKey = this.providerColorKey(provider)
        const pLabel = this.providerLabel(provider)
        const providerColor = this.shadeColor(keyColor, pIdx)
        const providerFilters = buildFilters(baseFilters, {
          provider: provider.provider || (provider.provider_id !== '__unattributed__' ? provider.provider_id : '__unattributed__'),
        })
        const models = (provider.children || []).map((model, mIdx) => {
          const modelTokens = toNumber(model.token_count)
          const modelKey = model.model || model.name || model.id || 'unknown'
          const modelColor = this.shadeColor(keyColor, modelIndex + 1)
          modelIndex++
          const modelFilters = buildFilters(baseFilters, {
            provider: provider.provider || (provider.provider_id !== '__unattributed__' ? provider.provider_id : '__unattributed__'),
            model: modelKey,
          })
          return {
            key: `${providerKey}-${modelKey}-${mIdx}`,
            label: modelKey,
            title: `${pLabel} / ${modelKey}`,
            color: modelColor,
            token_count: modelTokens,
            request_count: toNumber(model.request_count),
            share: keyTokens > 0 ? modelTokens / keyTokens : 0,
            filters: modelFilters,
          }
        })
        return {
          key: `${providerKey}-${pIdx}`,
          label: pLabel,
          title: pLabel,
          color: providerColor,
          token_count: providerTokens,
          request_count: toNumber(provider.request_count),
          share: keyTokens > 0 ? providerTokens / keyTokens : 0,
          filters: providerFilters,
          models,
        }
      })
      return {
        id: keyId,
        label: row.name || row.label || keyId,
        color: keyColor,
        token_count: keyTokens,
        request_count: keyRequests,
        share: totalTokens > 0 ? keyTokens / totalTokens : 0,
        filters: buildFilters(baseFilters),
        providers,
        segments: this.buildSegments(providers, keyTokens),
      }
    },
    buildSegments (providers, keyTokens) {
      let segments = []
      if (this.stackMode === 'provider') {
        segments = providers.map(provider => ({
          key: provider.key,
          label: provider.label,
          color: provider.color,
          token_count: provider.token_count,
          share: provider.share,
          filters: provider.filters,
        }))
      } else {
        providers.forEach(provider => {
          provider.models.forEach(model => {
            segments.push({
              key: model.key,
              label: `${provider.label} / ${model.label}`,
              color: model.color,
              token_count: model.token_count,
              share: model.share,
              filters: model.filters,
            })
          })
        })
      }
      segments = segments.filter(segment => segment.token_count > 0).sort((a, b) => b.token_count - a.token_count)
      if (segments.length <= TOP_SEGMENT_LIMIT) return segments
      const top = segments.slice(0, TOP_SEGMENT_LIMIT)
      const rest = segments.slice(TOP_SEGMENT_LIMIT)
      const restTokens = rest.reduce((sum, segment) => sum + segment.token_count, 0)
      top.push({
        key: '__other__',
        label: this.$t('aice.aiproxy.usage.other'),
        color: OTHER_COLOR,
        token_count: restTokens,
        share: keyTokens > 0 ? restTokens / keyTokens : 0,
        filters: null,
        isOther: true,
      })
      return top
    },
    barFillStyle (row) {
      const share = Math.max(0, Math.min(1, toNumber(row && row.share)))
      return {
        width: `${(share * 100).toFixed(3)}%`,
      }
    },
    segmentStyle (segment) {
      return {
        width: `${(toNumber(segment && segment.share) * 100).toFixed(3)}%`,
        background: (segment && segment.color) || OTHER_COLOR,
      }
    },
    segmentTitle (segment, row) {
      if (!segment) return ''
      if (segment.isOther) return segment.label
      return `${segment.label} · ${formatCompact(segment.token_count)} · ${formatShareRate(segment.share)} · ${this.$t('aice.aiproxy.usage.share_of_key')}`
    },
    isExpanded (row) {
      return !!this.expandedKeys[row.id]
    },
    toggleExpanded (row) {
      if (!row || !row.providers || !row.providers.length) return
      this.expandedKeys = {
        ...this.expandedKeys,
        [row.id]: !this.expandedKeys[row.id],
      }
    },
    onStackModeChange (e) {
      this.stackMode = e.target.value
    },
    applyFilters (filters) {
      if (!filters || !Object.keys(filters).length) return
      this.$emit('apply-filter', { filters })
    },
  },
}
</script>

<style lang="less" scoped>
.usage-card {
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  padding: 12px 16px;
  margin-bottom: 12px;
  min-width: 0;
}
.usage-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}
.usage-card-title {
  font-size: 14px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.85);
}
.key-list {
  max-height: 460px;
  overflow: auto;
  padding-right: 4px;
}
.key-item {
  padding: 10px 0;
  border-bottom: 1px solid #f0f0f0;
  &:last-child {
    border-bottom: none;
  }
}
.key-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.key-title-wrap {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 10px;
  min-width: 0;
  &.is-clickable {
    cursor: pointer;
    &:hover .key-label {
      color: #1890FF;
    }
  }
}
.key-label-wrap {
  display: inline-flex;
  align-items: center;
  min-width: 0;
}
.key-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 6px;
  flex-shrink: 0;
  display: inline-block;
}
.key-label {
  color: rgba(0, 0, 0, 0.85);
  font-size: 13px;
  font-weight: 600;
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.key-meta {
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.key-bar {
  width: 100%;
  height: 14px;
  margin-top: 6px;
  border-radius: 3px;
  overflow: hidden;
  background: #f5f5f5;
}
.key-bar-fill {
  display: flex;
  height: 100%;
  overflow: hidden;
  border-radius: 3px;
  transition: width 0.2s;
}
.key-segment {
  height: 100%;
  min-width: 1px;
  box-sizing: border-box;
  transition: opacity 0.15s;
  &.is-clickable {
    cursor: pointer;
  }
  &:hover {
    opacity: 0.8;
  }
  & + .key-segment {
    border-left: 1px solid #fff;
  }
}
.key-empty-hint {
  margin-top: 6px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
.key-detail {
  margin-top: 8px;
  padding: 6px 10px;
  border-radius: 4px;
  background: #fafafa;
}
.provider-row,
.model-row {
  margin: 0 -6px;
  border-radius: 4px;
  transition: background-color 0.15s;
  &.is-clickable {
    cursor: pointer;
  }
  &:hover {
    background: #E6F7FF;
    .detail-label,
    .detail-value {
      color: #1890FF;
    }
    .detail-value {
      font-weight: 600;
    }
  }
}
.provider-row {
  padding: 4px 6px;
}
.model-row {
  padding: 3px 6px 3px 24px;
}
.detail-row-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
}
.detail-label {
  display: inline-flex;
  align-items: center;
  min-width: 0;
  color: rgba(0, 0, 0, 0.75);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.provider-dot,
.model-dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  margin-right: 6px;
  flex-shrink: 0;
  display: inline-block;
}
.model-dot {
  width: 6px;
  height: 6px;
  opacity: 0.75;
}
.model-label {
  color: rgba(0, 0, 0, 0.65);
}
.detail-value {
  white-space: nowrap;
  color: rgba(0, 0, 0, 0.55);
  font-variant-numeric: tabular-nums;
}
.usage-empty {
  min-height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
</style>
