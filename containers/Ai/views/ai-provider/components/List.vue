<template>
  <div>
    <div v-if="isEmpty" class="provider-empty-state">
      <a-empty :description="$t('aice.aiproxy.provider_empty_hint')">
        <a-button type="primary" @click="createProvider">{{ $t('aice.aiproxy.add_provider') }}</a-button>
      </a-empty>
    </div>
    <page-list
      v-else
      :list="list"
      :columns="columns"
      :group-actions="groupActions"
      :single-actions="singleActions"
      :export-data-options="exportDataOptions" />
  </div>
</template>

<script>
import WindowsMixin from '@/mixins/windows'
import ListMixin from '@/mixins/list'
import { getAiproxyResourceScope } from '@Ai/constants/aiproxyResources'
import { getAiproxyBatchEnabledActions } from '@Ai/utils/aiproxyEnabledActions'
import SingleActionsMixin from '../mixins/singleActions'
import ColumnsMixin from '../mixins/columns'

export default {
  name: 'AiProviderList',
  mixins: [WindowsMixin, ListMixin, ColumnsMixin, SingleActionsMixin],
  props: {
    id: String,
    getParams: { type: Object, default: () => ({}) },
  },
  data () {
    return {
      emptyLoaded: false,
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'ai_providers',
        getParams: this.getParam,
        filterOptions: {
          name: { label: this.$t('common.name'), filter: true, formatter: val => `name.contains(${val})` },
          provider_key: { label: this.$t('aice.aiproxy.provider_key'), filter: true, formatter: val => `provider_key.contains(${val})` },
        },
      }),
      exportDataOptions: {
        items: [
          { label: 'ID', key: 'id' },
          { label: this.$t('common.name'), key: 'name' },
          { label: this.$t('aice.aiproxy.provider_key'), key: 'provider_key' },
        ],
      },
      groupActions: [
        {
          label: this.$t('aice.aiproxy.add_provider'),
          permission: 'ai_providers_create',
          action: () => this.$router.push({ name: 'AiProviderCreate' }),
          meta: () => ({ buttonType: 'primary', validate: true }),
        },
        {
          label: this.$t('common.batchAction'),
          requireListSelect: true,
          actions: () => [
            ...getAiproxyBatchEnabledActions(this, 'ai_providers', this.$t('aice.aiproxy.provider')),
            {
              label: this.$t('table.action.delete'),
              permission: 'ai_providers_delete',
              requireListSelect: true,
              action: () => {
                this.createDialog('DeleteResDialog', {
                  vm: this,
                  data: this.list.selectedItems,
                  columns: this.columns,
                  title: this.$t('table.action.delete'),
                  name: this.$t('aice.aiproxy.provider'),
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
    this.initSidePageTab('detail')
    this.list.fetchData().then(() => {
      this.emptyLoaded = true
      const id = this.$route.query.id
      if (id) {
        this.$nextTick(() => this.handleOpenSidepage({ id }, this.$route.query.tab))
      }
    })
  },
  methods: {
    createProvider () {
      this.$router.push({ name: 'AiProviderCreate' })
    },
    getParam () {
      return {
        ...this.getParams,
        details: true,
        scope: getAiproxyResourceScope('ai_providers', this),
        filter: ['llm_deployment_id.isnullorempty()'],
      }
    },
    handleOpenSidepage (row, tab = '') {
      this.sidePageTriggerHandle(this, 'AiProviderSidePage', {
        id: row.id,
        resource: 'ai_providers',
        getParams: this.getParam,
      }, { list: this.list, tab: tab || undefined })
    },
  },
}
</script>

<style lang="less" scoped>
.provider-empty-state {
  padding: 64px 16px;
  background: #fff;
  border-radius: 4px;
}
</style>
