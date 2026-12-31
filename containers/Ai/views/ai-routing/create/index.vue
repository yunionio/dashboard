<template>
  <div>
    <page-header :title="$t('aice.aiproxy.create_route')" />
    <page-body needMarginBottom>
      <div class="route-create-page">
        <a-spin :spinning="modelsLoading">
          <a-form-model
            ref="routeForm"
            class="mt-3"
            :model="form"
            :rules="rules"
            :label-col="{ md: { span: 6 }, xl: { span: 4 }, xxl: { span: 2 } }"
            :wrapper-col="{ md: { span: 18 }, xl: { span: 20 }, xxl: { span: 22 } }"
            hide-required-mark>
            <a-form-model-item :label="$t('common.name')" prop="generate_name">
              <a-input v-model="form.generate_name" />
            </a-form-model-item>
            <a-form-model-item :label="$t('aice.aiproxy.model_key')" prop="model_key">
              <a-input v-model="form.model_key" />
              <template slot="extra">
                <span class="text-color-help">{{ $t('aice.aiproxy.routing_model_key_tip') }}</span>
              </template>
            </a-form-model-item>

            <route-strategy-fields
              v-model="strategyForm"
              :target-model-ids="targetModelIds"
              :models="availableRouteModels" />

            <a-form-model-item :label="$t('aice.aiproxy.routing_models')">
              <route-targets-panel
                v-if="!modelsLoading"
                v-model="targets"
                :models="routeModels"
                :max-targets="maxTargets"
                :show-header="false"
                @go-provider="goProviderCreate"
                @configure-provider="goProvider" />
              <template slot="extra">
                <routing-binding-provider-hint
                  class="text-color-help"
                  :use-stack-create-link="false"
                  link-deployment
                  @create-provider="goProviderCreate" />
              </template>
            </a-form-model-item>
          </a-form-model>
        </a-spin>
      </div>
    </page-body>
    <page-footer>
      <template v-slot:right>
        <a-button type="primary" class="mr-2" :loading="loading" @click="handleSubmit">{{ $t('aice.aiproxy.create_route') }}</a-button>
        <a-button @click="handleCancel">{{ $t('dialog.cancel') }}</a-button>
      </template>
    </page-footer>
  </div>
</template>

<script>
import { validateModelForm } from '@/utils/validate'
import { Manager } from '@/utils/manager'
import {
  buildStrategyFormPayload,
  defaultStrategyForm,
  ROUTE_STRATEGY_MAX_TARGETS,
  strategyTargetError,
} from '@Ai/utils/aiproxyRoutingStrategy'
import {
  buildRouteCreatePayload,
  fetchRouteModels,
  mergeRouteTargets,
  parsePresetModelIds,
  validateRouteTargetsForm,
} from '@Ai/utils/aiproxyRouteCreate'
import RoutingBindingProviderHint from '@Ai/components/RoutingBindingProviderHint'
import RouteTargetsPanel from '../components/RouteTargetsPanel'
import RouteStrategyFields from '../components/RouteStrategyFields'

export default {
  name: 'AiRoutingCreate',
  components: {
    RouteTargetsPanel,
    RouteStrategyFields,
    RoutingBindingProviderHint,
  },
  data () {
    return {
      loading: false,
      modelsLoading: false,
      maxTargets: ROUTE_STRATEGY_MAX_TARGETS,
      routeModels: [],
      targets: [],
      strategyForm: defaultStrategyForm(),
      form: {
        generate_name: '',
        model_key: '',
      },
      rules: {
        generate_name: [{ required: true, validator: this.$validate('resourceName') }],
        model_key: [{ required: true, validator: this.validateModelKey }],
      },
    }
  },
  computed: {
    availableRouteModels () {
      return this.routeModels.filter(model => model.available)
    },
    selectedModelIds () {
      return this.targets.map(item => item.ai_model_id).filter(Boolean)
    },
    targetModelIds () {
      return this.selectedModelIds
    },
    modelKeyPlaceholder () {
      if (this.strategyForm.type === 'decision') {
        return this.$t('aice.aiproxy.routing_model_key_auto_tip')
      }
      return this.$t('aice.aiproxy.routing_model_key_tip')
    },
  },
  watch: {
    'strategyForm.type' (val) {
      if (val === 'decision' && !String(this.form.model_key || '').trim()) {
        this.form.model_key = 'auto'
      }
    },
  },
  created () {
    this.loadRouteModels()
  },
  methods: {
    async loadRouteModels () {
      this.modelsLoading = true
      try {
        this.routeModels = await fetchRouteModels(this)
        const preset = parsePresetModelIds(this.$route.query.model_ids || this.$route.query.modelIds)
        if (preset.length) {
          const availableIds = new Set(this.availableRouteModels.map(model => model.id))
          const selected = preset.filter(id => availableIds.has(id))
          this.targets = mergeRouteTargets([], selected)
          if (selected.length !== preset.length) {
            this.$message.warning(this.$t('aice.aiproxy.route_preset_project_filtered'))
          }
        }
      } catch (e) {
        this.routeModels = []
      } finally {
        this.modelsLoading = false
      }
    },
    validateModelKey (rule, value, callback) {
      if (String(value || '').trim()) {
        callback()
        return
      }
      callback(new Error(this.$t('aice.aiproxy.routing_model_key_required')))
    },
    handleCancel () {
      this.$router.push('/ai-routing')
    },
    async handleSubmit () {
      await validateModelForm(this.$refs.routeForm)
      if (!this.targets.length) {
        this.$message.warning(this.$t('aice.aiproxy.wizard.select_models_required'))
        return
      }
      const targetErr = validateRouteTargetsForm(this.targets)
      if (targetErr) {
        this.$message.warning(this.$t(`aice.aiproxy.${targetErr}`))
        return
      }
      const strategyBuilt = buildStrategyFormPayload(this.strategyForm)
      if (strategyBuilt.error) {
        this.$message.warning(this.$t(`aice.aiproxy.${strategyBuilt.error}`))
        return
      }
      const conflict = strategyTargetError(this.strategyForm, this.targetModelIds)
      if (conflict) {
        this.$message.warning(this.$t(`aice.aiproxy.${conflict}`))
        return
      }
      const built = buildRouteCreatePayload(this.form, this.targets, this.strategyForm)
      if (built.error) {
        const key = built.error.startsWith('aice.') ? built.error : `aice.aiproxy.${built.error}`
        this.$message.warning(this.$t(key))
        return
      }
      this.loading = true
      try {
        await new Manager('ai_routings').create({ data: built.payload })
        this.$router.push({ name: 'AiRoutingList' })
      } finally {
        this.loading = false
      }
    },
    goProviderCreate () {
      this.$router.push({ name: 'AiProviderCreate' })
    },
    goProvider (providerId, reason = '') {
      const tab = reason === 'model_disabled' ? 'provider-models-list' : 'provider-api-keys-list'
      const query = providerId ? { id: providerId, tab } : {}
      this.$router.push({ name: 'AiProviderList', query })
    },
  },
}
</script>
