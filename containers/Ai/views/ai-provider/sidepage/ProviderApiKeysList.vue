<template>
  <div>
    <div v-if="isEmpty" class="provider-tab-empty">
      <a-empty :description="$t('aice.aiproxy.provider_keys_empty')">
        <a-button type="primary" @click="openAddCredential">{{ $t('aice.aiproxy.add_credential') }}</a-button>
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
import {
  getNameDescriptionTableColumn,
  getEnabledTableColumn,
  getTimeTableColumn,
} from '@/utils/common/tableColumn'
import SingleActionsMixin from '../../ai-key/mixins/singleActions'
import { getAiKeyHealthColumns, getAiKeyModelRestrictionsSummary, getAiKeySourceColumn } from '../../ai-key/mixins/columns'

export default {
  name: 'AiProviderApiKeysList',
  mixins: [WindowsMixin, ListMixin, SingleActionsMixin],
  props: {
    data: { type: Object, required: true },
    id: String,
  },
  data () {
    return {
      emptyLoaded: false,
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'ai_keys',
        getParams: () => ({
          ai_provider_id: this.data.id,
          scope: getAiproxyResourceScope('ai_keys', this),
          details: true,
        }),
      }),
      columns: [
        getNameDescriptionTableColumn({
          onManager: this.onManager,
          hideField: true,
          slotCallback: row => (
            <side-page-trigger onTrigger={() => this.handleOpenSidepage(row)}>{row.name}</side-page-trigger>
          ),
        }),
        getEnabledTableColumn(),
        ...getAiKeyHealthColumns(this),
        {
          field: 'priority',
          title: this.$t('aice.aiproxy.credential_priority'),
          minWidth: 210,
          formatter: ({ row }) => (row.priority || 100),
        },
        {
          field: 'weight',
          title: this.$t('aice.aiproxy.credential_weight'),
          minWidth: 230,
          formatter: ({ row }) => (row.weight || 1),
        },
        {
          field: 'model_restrictions',
          title: this.$t('aice.aiproxy.model_restrictions'),
          minWidth: 160,
          formatter: ({ row }) => getAiKeyModelRestrictionsSummary(row),
        },
        getAiKeySourceColumn(this),
        getTimeTableColumn(),
      ],
      groupActions: [
        {
          label: this.$t('aice.aiproxy.add_credential'),
          permission: 'ai_keys_create',
          action: () => this.openAddCredential(),
          meta: () => ({ buttonType: 'primary', validate: true }),
        },
        {
          label: this.$t('common.batchAction'),
          requireListSelect: true,
          actions: () => [
            ...getAiproxyBatchEnabledActions(this, 'ai_keys', this.$t('aice.aiproxy.api_key')),
            {
              label: this.$t('table.action.delete'),
              permission: 'ai_keys_delete',
              requireListSelect: true,
              action: () => {
                this.createDialog('DeleteResDialog', {
                  vm: this,
                  data: this.list.selectedItems,
                  columns: this.columns,
                  title: this.$t('table.action.delete'),
                  name: this.$t('aice.aiproxy.api_key'),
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
    isEmpty () {
      return this.emptyLoaded && !this.list.loading && this.list.total === 0
    },
  },
  created () {
    this.list.fetchData().then(() => {
      this.emptyLoaded = true
    })
  },
  methods: {
    openAddCredential () {
      this.createDialog('AiKeyFormDialog', {
        type: 'create',
        ai_provider_id: this.data.id,
        onManager: this.onManager,
        refresh: () => this.list.fetchData(),
      })
    },
    handleOpenSidepage (row) {
      this.sidePageTriggerHandle(this, 'AiKeySidePage', {
        id: row.id,
        resource: 'ai_keys',
        getParams: () => ({
          ai_provider_id: this.data.id,
          scope: getAiproxyResourceScope('ai_keys', this),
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
