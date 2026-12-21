import {
  getNameDescriptionTableColumn,
  getEnabledTableColumn,
  getProjectTableColumn,
  getTimeTableColumn,
} from '@/utils/common/tableColumn'
import { getAiProviderLinkColumn } from '@Ai/utils/aiproxyLlmLinkColumns'
import { aiModelCategoryI18nKey, aiModelCategoryTagColor, normalizeAiModelCategory } from '@Ai/constants/aiModelCategory'
import { formatContextWindow, formatMicros } from '@Ai/utils/aiproxyFormat'

export const getAiModelCategoryTableColumn = (vm) => ({
  field: 'category',
  title: vm.$t('aice.aiproxy.category'),
  minWidth: 110,
  formatter: ({ row }) => {
    const category = normalizeAiModelCategory(row.config?.category) || normalizeAiModelCategory(row.category)
    return category || '-'
  },
  slots: {
    default: ({ row }) => {
      const category = normalizeAiModelCategory(row.config?.category) || normalizeAiModelCategory(row.category)
      if (!category) return '-'
      return [vm.$createElement('a-tag', {
        props: { color: aiModelCategoryTagColor(category) },
      }, [vm.$t(aiModelCategoryI18nKey(category))])]
    },
  },
})

export function formatModelPricingSummary (row = {}) {
  const p = row.pricing || {}
  const currency = p.currency || ''
  const parts = []
  if (p.input_per_million_micros) parts.push(`in ${formatMicros(p.input_per_million_micros, currency)}`)
  if (p.output_per_million_micros) parts.push(`out ${formatMicros(p.output_per_million_micros, currency)}`)
  if (p.cache_read_per_million_micros) parts.push(`cache-read ${formatMicros(p.cache_read_per_million_micros, currency)}`)
  if (p.cache_write_per_million_micros) parts.push(`cache-write ${formatMicros(p.cache_write_per_million_micros, currency)}`)
  if (p.reasoning_per_million_micros) parts.push(`reasoning ${formatMicros(p.reasoning_per_million_micros, currency)}`)
  if (p.per_request_micros) parts.push(`request ${formatMicros(p.per_request_micros, currency)}`)
  return parts.join(' / ')
}

export function tierLabel (vm, tier) {
  if (!tier) return vm.$t('aice.aiproxy.tier_auto')
  const key = `aice.aiproxy.tier.${tier}`
  return vm.$te(key) ? vm.$t(key) : tier
}

export default {
  created () {
    this.columns = [
      getNameDescriptionTableColumn({
        onManager: this.onManager,
        hideField: true,
        slotCallback: row => (
          <side-page-trigger onTrigger={() => this.handleOpenSidepage(row)}>{row.name}</side-page-trigger>
        ),
      }),
      getEnabledTableColumn(),
      getAiProviderLinkColumn(this),
      { field: 'model_key', title: this.$t('aice.aiproxy.model_key'), minWidth: 140 },
      getAiModelCategoryTableColumn(this),
      {
        field: 'context_window',
        title: this.$t('aice.aiproxy.context_window'),
        minWidth: 120,
        formatter: ({ row }) => formatContextWindow(row.context_window),
      },
      getProjectTableColumn(),
      getTimeTableColumn(),
    ]
  },
  methods: {
    handleOpenSidepage (row) {
      this.sidePageTriggerHandle(this, 'AiModelSidePage', {
        id: row.id,
        resource: 'ai_models',
        getParams: this.getParam,
      }, { list: this.list })
    },
  },
}
