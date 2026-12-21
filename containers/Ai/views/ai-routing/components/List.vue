<template>
  <div>
    <div v-if="isEmpty" class="routing-empty-state">
      <a-empty :description="emptyDescription">
        <a-button type="primary" @click="handleEmptyCta">{{ emptyCtaLabel }}</a-button>
      </a-empty>
    </div>
    <page-list
      v-else
      :list="list"
      :columns="columns"
      :group-actions="groupActions"
      :single-actions="singleActions" />
  </div>
</template>

<script>
import { Manager } from '@/utils/manager'
import WindowsMixin from '@/mixins/windows'
import ListMixin from '@/mixins/list'
import AiproxyLlmLinkListMixin from '@Ai/mixins/aiproxyLlmLinkListMixin'
import { getAiproxyBatchEnabledActions } from '@Ai/utils/aiproxyEnabledActions'
import { getSetPublicAction } from '@/utils/common/tableActions'
import { getAiproxyProjectScopedParams } from '@Ai/constants/aiproxyResources'
import { fetchAiModelBriefMap } from '@Ai/utils/aiModelNames'
import SingleActionsMixin from '../mixins/singleActions'
import ColumnsMixin from '../mixins/columns'

export default {
  name: 'AiRoutingList',
  mixins: [WindowsMixin, ListMixin, AiproxyLlmLinkListMixin, ColumnsMixin, SingleActionsMixin],
  props: { id: String, getParams: { type: Object, default: () => ({}) } },
  data () {
    return {
      decisionModelMap: {},
      emptyLoaded: false,
      projectHasModels: true,
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'ai_routings',
        getParams: this.getParam,
        filterOptions: {
          name: { label: this.$t('common.name'), filter: true, formatter: val => `name.contains(${val})` },
          model_key: { label: this.$t('aice.aiproxy.model_key'), filter: true, formatter: val => `model_key.contains(${val})` },
        },
        fetchDataCb: async response => {
          await this.enrichRowsWithAiproxyLlmLinks(response, { withDeployment: true })
          const rows = response?.data?.data || []
          const modelIds = rows.map(row => row?.strategy?.model_id).filter(Boolean)
          if (!modelIds.length) return
          const map = await fetchAiModelBriefMap(modelIds, { vm: this })
          this.decisionModelMap = { ...this.decisionModelMap, ...map }
        },
      }),
      groupActions: [
        {
          label: this.$t('aice.aiproxy.create_route'),
          permission: 'ai_routings_create',
          action: () => this.$router.push({ name: 'AiRoutingCreate' }),
          meta: () => ({ buttonType: 'primary', validate: true }),
        },
        {
          label: this.$t('common.batchAction'),
          requireListSelect: true,
          actions: () => [
            getSetPublicAction(this, {
              name: this.$t('aice.aiproxy.routing'),
              scope: 'project',
              resource: 'ai_routings',
            }, {
              permission: 'ai_routings_perform_public,ai_routings_perform_private',
              requireListSelect: true,
            }),
            ...getAiproxyBatchEnabledActions(this, 'ai_routings', this.$t('aice.aiproxy.routing')),
            {
              label: this.$t('table.action.delete'),
              permission: 'ai_routings_delete',
              requireListSelect: true,
              action: () => {
                this.createDialog('DeleteResDialog', {
                  vm: this,
                  data: this.list.selectedItems,
                  columns: this.columns,
                  title: this.$t('table.action.delete'),
                  name: this.$t('aice.aiproxy.routing'),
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
    emptyDescription () {
      return this.projectHasModels
        ? this.$t('aice.aiproxy.route_empty_hint')
        : this.$t('aice.aiproxy.route_empty_no_models_hint')
    },
    emptyCtaLabel () {
      return this.projectHasModels
        ? this.$t('aice.aiproxy.create_route')
        : this.$t('aice.aiproxy.add_provider')
    },
  },
  created () {
    this.initSidePageTab('detail')
    this.list.fetchData().then(async () => {
      this.emptyLoaded = true
      if (this.list.total === 0) {
        await this.loadProjectModelCount()
      }
      const id = this.$route.query.id
      if (id) {
        const tab = this.$route.query.tab
        this.$nextTick(() => this.handleOpenSidepage({ id }, tab))
      }
    })
  },
  activated () {
    this.syncAiproxyLlmLinkNamesForList({ withDeployment: true })
  },
  methods: {
    async loadProjectModelCount () {
      try {
        const res = await new Manager('ai_models').list({
          params: getAiproxyProjectScopedParams(this, 'ai_models', { limit: 1 }),
        })
        const body = (res && res.data) || {}
        const total = Number(body.total != null ? body.total : (Array.isArray(body.data) ? body.data.length : 0))
        this.projectHasModels = total > 0
      } catch (e) {
        this.projectHasModels = true
      }
    },
    handleEmptyCta () {
      if (this.projectHasModels) {
        this.$router.push({ name: 'AiRoutingCreate' })
      } else {
        this.$router.push({ name: 'AiProviderCreate' })
      }
    },
    getParam () {
      return {
        ...this.getParams,
        details: true,
        scope: this.$store.getters.scope,
      }
    },
  },
}
</script>

<style lang="less" scoped>
.routing-empty-state {
  padding: 64px 16px;
  background: #fff;
  border-radius: 4px;
}
</style>
