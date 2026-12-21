<template>
  <base-dialog :width="1080" @cancel="cancelDialog">
    <div slot="header">{{ $t('aice.aiproxy.edit_route_targets') }}</div>
    <div slot="body">
      <a-spin :spinning="initializing">
        <route-targets-panel
          v-model="targets"
          :models="routeModels"
          :max-targets="maxTargets"
          @go-provider="goProviderList"
          @configure-provider="goProvider" />
      </a-spin>
    </div>
    <div slot="footer">
      <form-actions :loading="loading" @ok="handleConfirm" @cancel="cancelDialog" />
    </div>
  </base-dialog>
</template>

<script>
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import { ROUTE_STRATEGY_MAX_TARGETS } from '@Ai/utils/aiproxyRoutingStrategy'
import {
  buildRouteTargetsPayload,
  fetchRouteModels,
  validateRouteTargetsForm,
} from '@Ai/utils/aiproxyRouteCreate'
import { fetchRoutingModelsForRouting } from '@Ai/utils/aiProviderKind'
import { getAiproxyResourceProjectId } from '@Ai/constants/aiproxyResources'
import RouteTargetsPanel from '../components/RouteTargetsPanel'

export default {
  name: 'AiRoutingFormDialog',
  components: { RouteTargetsPanel },
  mixins: [DialogMixin, WindowsMixin],
  data () {
    const data = this.params.data[0] || {}
    return {
      loading: false,
      initializing: true,
      original: data,
      maxTargets: ROUTE_STRATEGY_MAX_TARGETS,
      targets: [],
      routeModels: [],
    }
  },
  created () {
    this.loadInitial()
  },
  methods: {
    blankTarget () {
      return {
        _key: 'local-target-blank',
        _provider_kind: '',
        _provider_id: '',
        ai_model_id: '',
        priority: 100,
        weight: 1,
      }
    },
    async loadInitial () {
      const routing = this.original
      try {
        let rows = Array.isArray(this.params.routingModels) ? this.params.routingModels : []
        if (!rows.length) rows = routing.routing_models || []
        if (!rows.length && routing.id) {
          rows = await fetchRoutingModelsForRouting(routing.id, this)
        }
        const routeModels = await fetchRouteModels(this, getAiproxyResourceProjectId(routing))
        this.routeModels = routeModels
        const existing = (rows || []).map((row, index) => ({
          _key: row.id || `target-${row.ai_model_id || index}-${index}`,
          ai_model_id: row.ai_model_id || '',
          priority: row.priority || 100,
          weight: row.weight || 1,
        })).filter(item => item.ai_model_id)
        if (existing.length < this.maxTargets) {
          existing.push(this.blankTarget())
        }
        this.targets = existing
      } catch (e) {
        this.routeModels = []
        this.targets = [this.blankTarget()]
      } finally {
        this.initializing = false
      }
    },
    warnError (code, raw = false) {
      const key = raw ? code : `aice.aiproxy.${code}`
      this.$message.warning(this.$t(key))
    },
    goProviderList () {
      this.cancelDialog()
      this.$router.push({ name: 'AiProviderList' })
    },
    goProvider (providerId, reason = '') {
      const tab = reason === 'model_disabled' ? 'provider-models-list' : 'provider-api-keys-list'
      this.cancelDialog()
      this.$router.push({ name: 'AiProviderList', query: providerId ? { id: providerId, tab } : {} })
    },
    async handleConfirm () {
      const rows = Array.isArray(this.targets) ? this.targets : []
      const targetErr = validateRouteTargetsForm(rows, this.maxTargets)
      if (targetErr) {
        this.warnError(targetErr)
        return
      }
      const models = buildRouteTargetsPayload(rows)
      if (!models.length) {
        this.warnError('route_target_model_required')
        return
      }
      this.loading = true
      try {
        await this.params.onManager('performAction', {
          id: this.original.id,
          steadyStatus: [''],
          managerArgs: {
            action: 'set-models',
            data: { models },
          },
        })
        this.cancelDialog()
        this.params.refresh && this.params.refresh()
      } finally {
        this.loading = false
      }
    },
  },
}
</script>
