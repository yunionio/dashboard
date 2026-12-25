<template>
  <div>
    <div v-if="isEmpty" class="provider-tab-empty">
      <a-empty :description="$t('aice.aiproxy.provider_models_empty')">
        <a-button type="primary" @click="openAddModels">{{ $t('aice.aiproxy.add_model') }}</a-button>
      </a-empty>
    </div>
    <page-list
      v-else
      :list="list"
      :columns="columns"
      :group-actions="groupActions"
      :single-actions="singleActions"
      :show-searchbox="false" />
  </div>
</template>

<script>
import WindowsMixin from '@/mixins/windows'
import ListMixin from '@/mixins/list'
import { getAiproxyResourceScope } from '@Ai/constants/aiproxyResources'
import { getAiproxyBatchEnabledActions } from '@Ai/utils/aiproxyEnabledActions'
import { formatContextWindow } from '@Ai/utils/aiproxyFormat'
import {
  getNameDescriptionTableColumn,
  getEnabledTableColumn,
  getTimeTableColumn,
} from '@/utils/common/tableColumn'
import AiproxyLlmLinkListMixin from '@Ai/mixins/aiproxyLlmLinkListMixin'
import { getAiModelCategoryTableColumn } from '@Ai/views/ai-model/mixins/columns'
import SingleActionsMixin from '../../ai-model/mixins/singleActions'

export default {
  name: 'AiProviderModelsList',
  mixins: [WindowsMixin, ListMixin, AiproxyLlmLinkListMixin, SingleActionsMixin],
  props: {
    data: { type: Object, required: true },
    id: String,
  },
  data () {
    return {
      emptyLoaded: false,
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'ai_models',
        getParams: () => ({
          ai_provider_id: this.data.id,
          scope: getAiproxyResourceScope('ai_models', this),
          details: true,
        }),
      }),
      groupActions: [
        {
          label: this.$t('aice.aiproxy.add_model'),
          permission: 'ai_providers_perform_set_models',
          action: () => this.openAddModels(),
          meta: () => ({ buttonType: 'primary', validate: true }),
        },
        {
          label: this.$t('common.batchAction'),
          requireListSelect: true,
          actions: () => [
            ...getAiproxyBatchEnabledActions(this, 'ai_models', this.$t('aice.aiproxy.model')),
            {
              label: this.$t('table.action.delete'),
              permission: 'ai_models_delete',
              requireListSelect: true,
              action: () => {
                this.createDialog('DeleteResDialog', {
                  vm: this,
                  data: this.list.selectedItems,
                  columns: this.columns,
                  title: this.$t('table.action.delete'),
                  name: this.$t('aice.aiproxy.model'),
                  onManager: this.onManager,
                })
              },
              meta: () => this.$getDeleteResult(this.list.selectedItems),
            },
          ],
        },
      ],
    }
  },
  computed: {
    columns () {
      const cols = [
        getNameDescriptionTableColumn({
          onManager: this.onManager,
          hideField: true,
          slotCallback: row => (
            <side-page-trigger onTrigger={() => this.handleOpenSidepage(row)}>{row.name}</side-page-trigger>
          ),
        }),
        getEnabledTableColumn(),
        { field: 'model_key', title: this.$t('aice.aiproxy.model_key'), minWidth: 140 },
        getAiModelCategoryTableColumn(this),
        {
          field: 'context_window',
          title: this.$t('aice.aiproxy.context_window'),
          minWidth: 120,
          formatter: ({ row }) => formatContextWindow(row.context_window),
        },
      ]
      cols.push(getTimeTableColumn())
      return cols
    },
    isEmpty () {
      return this.emptyLoaded && !this.list.loading && this.list.total === 0
    },
  },
  created () {
    this.list.fetchData().then(() => {
      this.emptyLoaded = true
    })
    this.list.$watch('data', () => this.syncAiProviderNamesForList(), { deep: true })
  },
  activated () {
    this.syncAiProviderNamesForList()
  },
  methods: {
    openAddModels () {
      this.createDialog('AiProviderSetModelsDialog', {
        data: [this.data],
        refresh: () => this.list.fetchData(),
      })
    },
    handleOpenSidepage (row) {
      this.sidePageTriggerHandle(this, 'AiModelSidePage', {
        id: row.id,
        resource: 'ai_models',
        getParams: () => ({
          ai_provider_id: this.data.id,
          scope: getAiproxyResourceScope('ai_models', this),
          details: true,
        }),
      }, { list: this.list })
    },
  },
}
</script>

<style lang="less" scoped>
.provider-tab-empty {
  padding: 48px 16px;
}
</style>
