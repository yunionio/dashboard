<template>
  <detail :onManager="onManager" :data="data" :base-info="baseInfo" resource="ai_models" />
</template>

<script>
import AiproxyProviderLinkDetailMixin from '@Ai/mixins/aiproxyProviderLinkDetailMixin'
import { getAiProviderDetailField } from '@Ai/utils/aiproxyLlmLinkColumns'
import { aiModelCategoryI18nKey, normalizeAiModelCategory } from '@Ai/constants/aiModelCategory'
import { formatContextWindow } from '@Ai/utils/aiproxyFormat'
import { getEnabledTableColumn, getProjectTableColumn, getTimeTableColumn } from '@/utils/common/tableColumn'

export default {
  name: 'AiModelDetail',
  mixins: [AiproxyProviderLinkDetailMixin],
  props: {
    data: { type: Object, required: true },
    onManager: { type: Function, required: true },
  },
  computed: {
    category () {
      return normalizeAiModelCategory(this.data.config?.category)
    },
    baseInfo () {
      const info = [
        getEnabledTableColumn(),
        getAiProviderDetailField(this, {
          providerName: this.aiProviderDetailName,
          providerKey: this.aiProviderDetailKey,
        }),
        { field: 'model_key', title: this.$t('aice.aiproxy.model_key') },
        {
          field: 'category',
          title: this.$t('aice.aiproxy.category'),
          formatter: () => (this.category ? this.$t(aiModelCategoryI18nKey(this.category)) : '-'),
        },
        {
          field: 'context_window',
          title: this.$t('aice.aiproxy.context_window'),
          formatter: ({ row }) => formatContextWindow(row.context_window),
        },
      ]
      info.push(getProjectTableColumn(), getTimeTableColumn())
      return info
    },
  },
}
</script>
