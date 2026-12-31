<template>
  <a-spin :spinning="modelsLoading">
    <a-form-model
      ref="form"
      :model="form"
      :rules="rules"
      class="bootstrap-panel-form"
      :label-col="{ span: 4 }"
      :wrapper-col="{ span: 20 }">
      <a-form-model-item :label="$t('common.name')" prop="generate_name">
        <a-input v-model="form.generate_name" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.model_key')" prop="model_key">
        <a-input v-model="form.model_key" :placeholder="modelKeyPlaceholder" />
        <template slot="extra">
          <span class="text-color-help">{{ $t('aice.aiproxy.routing_model_key_tip') }}</span>
        </template>
      </a-form-model-item>

      <a-form-model-item :label="$t('aice.aiproxy.strategy.max_attempts')">
        <a-input-number
          v-model="strategyForm.max_attempts"
          :min="1"
          :max="8"
          style="width: 100%" />
        <template slot="extra">
          <span class="text-color-help">{{ $t('aice.aiproxy.strategy.max_attempts_hint') }}</span>
        </template>
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.strategy.request_timeout_seconds')">
        <a-input-number
          v-model="strategyForm.request_timeout_seconds"
          :min="0"
          :max="3600"
          style="width: 100%" />
        <template slot="extra">
          <span class="text-color-help">{{ $t('aice.aiproxy.strategy.request_timeout_hint') }}</span>
        </template>
      </a-form-model-item>

      <a-form-model-item :label="$t('aice.aiproxy.routing_models')" class="routing-models-section">
        <route-targets-panel
          v-if="!modelsLoading"
          v-model="targets"
          :models="routeModels"
          :max-targets="maxTargets"
          :show-header="false"
          append-button-block
          @go-provider="$emit('create-provider')"
          @configure-provider="onConfigureProvider" />
        <template v-if="showProviderLink" slot="extra">
          <routing-binding-provider-hint
            class="text-color-help"
            :use-stack-create-link="stackAccessEnforced"
            @create-provider="$emit('create-provider')" />
        </template>
      </a-form-model-item>
    </a-form-model>
  </a-spin>
</template>

<script>
import { validateModelForm } from '@/utils/validate'
import {
  buildStrategyFormPayload,
  defaultStrategyForm,
  ROUTE_STRATEGY_MAX_TARGETS,
} from '@Ai/utils/aiproxyRoutingStrategy'
import {
  buildRouteCreatePayload,
  fetchRouteModels,
  validateRouteTargetsForm,
} from '@Ai/utils/aiproxyRouteCreate'
import { PROVIDER_KIND_PUBLIC } from '@Ai/utils/aiProviderKind'
import RoutingBindingProviderHint from '@Ai/components/RoutingBindingProviderHint'
import RouteTargetsPanel from '@Ai/views/ai-routing/components/RouteTargetsPanel'

export default {
  name: 'AiRoutingBootstrapPanel',
  components: {
    RouteTargetsPanel,
    RoutingBindingProviderHint,
  },
  props: {
    presetProviderId: { type: String, default: '' },
    showProviderLink: { type: Boolean, default: true },
    stackAccessEnforced: { type: Boolean, default: false },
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
    selectedModelIds () {
      return this.targets.map(item => item.ai_model_id).filter(Boolean)
    },
    modelKeyPlaceholder () {
      return this.$t('aice.aiproxy.routing_model_key_tip')
    },
  },
  watch: {
    presetProviderId: {
      immediate: true,
      handler (id) {
        this.applyPresetProvider(id)
      },
    },
    routeModels () {
      this.applyPresetProvider(this.presetProviderId)
    },
    targets: {
      deep: true,
      handler () {
        this.maybeSuggestModelKey()
      },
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
    maybeSuggestModelKey () {
      if (String(this.form.model_key || '').trim()) return
      const id = this.selectedModelIds[0]
      if (!id) return
      const model = this.routeModels.find(item => item.id === id)
      if (model && model.model_key) {
        this.form.model_key = model.model_key
      }
    },
    applyPresetProvider (providerId) {
      const id = String(providerId || '').trim()
      if (!id || !this.routeModels.length) return
      const sample = this.routeModels.find(model => model.providerId === id)
      const kind = sample && sample.providerKind ? sample.providerKind : PROVIDER_KIND_PUBLIC
      const hasPreset = (this.targets || []).some(row => String(row._provider_id || '').trim() === id)
      if (hasPreset) return
      if (this.selectedModelIds.length) return
      this.targets = [{
        _key: `preset-provider-${id}`,
        _provider_kind: kind,
        _provider_id: id,
        ai_model_id: '',
        priority: 100,
        weight: 1,
      }]
    },
    onConfigureProvider (providerId, reason) {
      this.$emit('configure-provider', providerId, reason)
      if (this.stackAccessEnforced) {
        this.$message.info(this.$t('aice.aiproxy.go_provider_config'))
      }
    },
    async submit () {
      await validateModelForm(this.$refs.form)
      if (!this.targets.length) {
        this.$message.warning(this.$t('aice.aiproxy.wizard.select_models_required'))
        throw new Error('models required')
      }
      const targetErr = validateRouteTargetsForm(this.targets)
      if (targetErr) {
        this.$message.warning(this.$t(`aice.aiproxy.${targetErr}`))
        throw new Error(targetErr)
      }
      const strategyBuilt = buildStrategyFormPayload(this.strategyForm)
      if (strategyBuilt.error) {
        this.$message.warning(this.$t(`aice.aiproxy.${strategyBuilt.error}`))
        throw new Error(strategyBuilt.error)
      }
      const built = buildRouteCreatePayload(this.form, this.targets, this.strategyForm)
      if (built.error) {
        const key = built.error.startsWith('aice.') ? built.error : `aice.aiproxy.${built.error}`
        this.$message.warning(this.$t(key))
        throw new Error(built.error)
      }
      this.loading = true
      try {
        const { data } = await new this.$Manager('ai_routings').create({ data: built.payload })
        this.$emit('created', {
          ...data,
          generate_name: data?.generate_name || data?.name || this.form.generate_name,
          model_key: data?.model_key || this.form.model_key,
        })
        return data
      } finally {
        this.loading = false
      }
    },
  },
}
</script>

<style lang="less" scoped>
.bootstrap-panel-form ::v-deep .ant-form-item {
  margin-bottom: 16px;
}

.routing-models-section ::v-deep .ant-form-item-control-wrapper {
  width: 100%;
}
</style>
