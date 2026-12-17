<template>
  <div>
    <llm-deployment-resources :data="data" />
    <div class="llm-deployment-detail-info">
      <detail
        :on-manager="onManager"
        :data="data"
        :base-info="baseInfo"
        :extra-info="extraInfo"
        status-module="llmDeployment"
        resource="llm_deployments" />
    </div>
  </div>
</template>

<script>
import AiproxyRoutingLinkDetailMixin from '@Ai/mixins/aiproxyRoutingLinkDetailMixin'
import { getAiRoutingDetailField } from '@Ai/utils/aiproxyRoutingLinkColumns'
import {
  getReplicasTableColumn,
  getBackendTableColumn,
  getDeploymentCategoriesTableColumn,
  getLLMSkuTableColumn,
  getPlacementStrategyTableColumn,
  getTopologyBadgeTableColumn,
  getPdTableColumn,
} from '../utils/columns'
import {
  deploymentPlacementMode,
  formatPdMembershipStatus,
  formatPdRoleParallel,
  formatPdUnits,
  isPdEnabled,
} from '../utils/pdConfig'
import DistTopology from './DistTopology'
import LlmDeploymentResources from './LlmDeploymentResources'

export default {
  name: 'LlmDeploymentDetail',
  components: {
    LlmDeploymentResources,
  },
  mixins: [AiproxyRoutingLinkDetailMixin],
  props: {
    data: {
      type: Object,
      required: true,
    },
    onManager: {
      type: Function,
      required: true,
    },
  },
  computed: {
    baseInfo () {
      return [
        getLLMSkuTableColumn({ vm: this }),
        getBackendTableColumn(),
        getDeploymentCategoriesTableColumn(),
        getReplicasTableColumn(),
        getPlacementStrategyTableColumn(),
        {
          field: 'placement_mode',
          title: this.$t('aice.llm_deployment.pd.placement'),
          formatter: ({ row }) => this.$t(`aice.llm_deployment.pd.placement.${deploymentPlacementMode(row)}`),
        },
        {
          field: 'manual_units',
          title: this.$t('aice.llm_deployment.pd.units'),
          hidden: row => isPdEnabled(row) || deploymentPlacementMode(row) !== 'manual',
          formatter: ({ row }) => formatPdUnits({ units: row.manual_units }),
        },
        getTopologyBadgeTableColumn({ vm: this }),
        {
          field: 'distributed_inference',
          title: this.$t('aice.llm_deployment.distributed_inference'),
          formatter: ({ row }) => {
            if (row.distributed_inference === null || row.distributed_inference === undefined) return '-'
            return row.distributed_inference ? this.$t('common.true') : this.$t('common.false')
          },
        },
        {
          field: 'extended_kv_cache',
          title: this.$t('aice.llm_deployment.extended_kv_cache'),
          formatter: ({ row }) => {
            const cfg = row.extended_kv_cache
            if (!cfg || !cfg.enabled) return this.$t('common.false')
            const id = cfg.cache_service_id || '-'
            return `${this.$t('common.true')} (${id})`
          },
        },
      ]
    },
    extraInfo () {
      const sections = [
        {
          title: this.$t('aice.llm_deployment.overview.runtime'),
          items: [
            {
              field: 'restart_on_error',
              title: this.$t('aice.llm_deployment.restart_on_error'),
              formatter: ({ row }) => {
                if (row.restart_on_error === null || row.restart_on_error === undefined) return '-'
                return row.restart_on_error ? this.$t('common.true') : this.$t('common.false')
              },
            },
            {
              field: 'source',
              title: this.$t('aice.llm_deployment.source'),
              formatter: ({ row }) => row.source || '-',
            },
            {
              field: 'huggingface_repo_id',
              title: this.$t('aice.llm_deployment.huggingface_repo_id'),
              hidden: row => !row.huggingface_repo_id,
              formatter: ({ row }) => row.huggingface_repo_id,
            },
            {
              field: 'auto_register_aiproxy',
              title: this.$t('aice.llm_deployment.auto_register_aiproxy'),
              formatter: ({ row }) => {
                if (row.auto_register_aiproxy === null || row.auto_register_aiproxy === undefined) return '-'
                return row.auto_register_aiproxy ? this.$t('common.true') : this.$t('common.false')
              },
            },
            {
              field: 'aiproxy_sync_status',
              title: this.$t('aice.llm_deployment.aiproxy_sync_status'),
              formatter: ({ row }) => {
                const status = row.aiproxy_sync_status
                if (!status) return '-'
                const key = `status.llmDeploymentAiproxy.${status}`
                return this.$te(key) ? this.$t(key) : status
              },
            },
            getAiRoutingDetailField(this, { routingName: this.aiRoutingName }),
          ],
        },
      ]
      if (this.data && this.data.distributed_inference) {
        sections.push({
          title: this.$t('aice.llm_deployment.dist_topology.title'),
          items: [
            {
              field: 'nnodes',
              title: this.$t('aice.llm_deployment.nnodes'),
              formatter: ({ row }) => row.nnodes || this.$t('aice.llm_deployment.nnodes_auto'),
            },
            {
              field: 'pipeline_parallel_size',
              title: this.$t('aice.llm_deployment.pipeline_parallel_size'),
              formatter: ({ row }) => row.pipeline_parallel_size || this.$t('aice.llm_deployment.pipeline_parallel_size_auto'),
            },
            {
              field: 'distributed_nnodes',
              title: this.$t('aice.llm_deployment.dist_topology.nnodes'),
              formatter: ({ row }) => row.distributed_nnodes || '-',
            },
            {
              field: 'gpus_per_node',
              title: this.$t('aice.llm_deployment.dist_topology.gpus_per_node'),
              formatter: ({ row }) => row.gpus_per_node || '-',
            },
            {
              field: 'dist_groups',
              slots: {
                default: ({ row }) => this.$createElement(DistTopology, {
                  props: { groups: row.dist_groups, vm: this },
                }),
              },
            },
          ],
        })
      }
      if (this.data && isPdEnabled(this.data)) {
        sections.push({
          title: this.$t('aice.llm_deployment.pd'),
          items: [
            getPdTableColumn(),
            {
              field: 'pd_membership_status',
              title: this.$t('aice.llm_deployment.pd.membership'),
              formatter: ({ row }) => formatPdMembershipStatus(row.pd_membership_status, this.$t.bind(this)),
            },
            {
              field: 'pd_config.prefill',
              title: this.$t('aice.llm_deployment.pd.prefill'),
              formatter: ({ row }) => formatPdRoleParallel(row.pd_config?.prefill, this.$t.bind(this)),
            },
            {
              field: 'pd_config.decode',
              title: this.$t('aice.llm_deployment.pd.decode'),
              formatter: ({ row }) => formatPdRoleParallel(row.pd_config?.decode, this.$t.bind(this)),
            },
            {
              field: 'pd_config.prefill.units',
              title: this.$t('aice.llm_deployment.pd.units'),
              hidden: row => deploymentPlacementMode(row) !== 'manual',
              formatter: ({ row }) => {
                const prefill = formatPdUnits(row.pd_config?.prefill)
                const decode = formatPdUnits(row.pd_config?.decode)
                return `${this.$t('aice.llm_deployment.pd.prefill')} ${prefill} / ${this.$t('aice.llm_deployment.pd.decode')} ${decode}`
              },
            },
            {
              field: 'pd_config.router_image_id',
              title: this.$t('aice.llm_deployment.pd.router_image'),
              formatter: ({ row }) => {
                const id = String(row.pd_config?.router_image_id || '').trim()
                return id || this.$t('aice.llm_deployment.pd.router_image_same_as_sku')
              },
            },
          ],
        })
      }
      return sections
    },
  },
}
</script>

<style lang="less" scoped>
.llm-deployment-detail-info {
  display: flow-root;
}
</style>
