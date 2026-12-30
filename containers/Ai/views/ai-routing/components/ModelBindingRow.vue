<template>
  <div>
    <a-row :gutter="8" class="mb-1 text-color-secondary routing-binding-labels">
      <a-col :span="5">{{ $t('aice.aiproxy.provider_kind') }}</a-col>
      <a-col :span="7">{{ providerFieldLabel }}</a-col>
      <a-col :span="7">{{ $t('aice.aiproxy.model') }}</a-col>
      <a-col :span="3">{{ $t('aice.aiproxy.priority') }}</a-col>
      <a-col :span="2" />
    </a-row>
    <a-row :gutter="8" class="mb-2" type="flex" align="middle">
      <a-col :span="5">
        <a-select
          v-model="item.provider_kind"
          :options="providerKindOptions"
          :placeholder="$t('aice.aiproxy.routing_binding_provider_kind_placeholder')"
          style="width: 100%"
          @change="() => onProviderKindChange(item)" />
      </a-col>
      <a-col :span="7">
        <a-tooltip :title="providerListTooltip">
          <span class="d-block w-100">
            <base-select
              :key="`provider-${item._key}-${item.provider_kind}`"
              v-model="item.ai_provider_id"
              :resource="providerListResource"
              :params="stackProviderParams(item)"
              :extra-opts="providerExtraOpts(item)"
              :disabled="providerSelectFieldDisabled"
              :select-props="{ placeholder: providerPlaceholder(item) }"
              :label-format="providerLabelFormat"
              option-label-prop="label"
              filterable
              version="v2"
              need-params
              @change="() => onProviderChange(item)" />
          </span>
        </a-tooltip>
      </a-col>
      <a-col :span="7">
        <base-select
          :key="`model-${item._key}-${item.ai_provider_id}`"
          v-model="item.ai_model_id"
          resource="ai_models"
          :params="modelParams(item)"
          :extra-opts="modelExtraOpts(item)"
          :select-props="modelSelectProps(item)"
          :label-format="modelLabelFormat"
          filterable
          version="v2"
          need-params
          :disabled="!item.ai_provider_id"
          @update:item="modelItem => onModelItemSelected(item, modelItem)"
          @change="() => onModelChange(item)" />
      </a-col>
      <a-col :span="3">
        <a-input-number
          v-model="item.priority"
          :min="0"
          :placeholder="$t('aice.aiproxy.routing_binding_priority_placeholder')"
          style="width:100%" />
      </a-col>
      <a-col :span="2">
        <a-button shape="circle" size="small" @click="$emit('remove', index)">
          <icon type="minus" />
        </a-button>
      </a-col>
    </a-row>
  </div>
</template>

<script>
import { getAiproxySelectParams } from '@Ai/constants/aiproxyResources'
import {
  PROVIDER_KIND_DEFAULT,
  PROVIDER_KIND_DEPLOYMENT,
  deploymentProviderLabelFormat,
  getProviderSelectParams,
  providerKindOptions,
} from '@Ai/utils/aiProviderKind'
import { getAiproxyStackAccessMeta } from '@Ai/utils/aiproxyStackAccess'

export default {
  name: 'AiRoutingModelBindingRow',
  props: {
    item: { type: Object, required: true },
    index: { type: Number, required: true },
    stackAccessEnforced: { type: Boolean, default: false },
  },
  computed: {
    providerAccess () {
      return getAiproxyStackAccessMeta('provider')
    },
    providerListResource () {
      if (!this.stackAccessEnforced) return 'ai_providers'
      return this.providerAccess.listOk ? 'ai_providers' : ''
    },
    providerListTooltip () {
      if (!this.stackAccessEnforced) return ''
      if (!this.providerAccess.listOk && this.providerAccess.listTooltipKey) {
        return this.$t(this.providerAccess.listTooltipKey)
      }
      return ''
    },
    providerSelectFieldDisabled () {
      if (this.stackAccessEnforced && !this.providerAccess.listOk) return true
      return false
    },
    providerKindOptions () {
      return providerKindOptions(this)
    },
    providerFieldLabel () {
      return this.isDeploymentKind(this.item)
        ? this.$t('aice.aiproxy.provider_kind.deployment')
        : this.$t('aice.aiproxy.provider')
    },
  },
  methods: {
    deploymentProviderLabelFormat,
    providerLabelFormat (providerItem) {
      if (this.isDeploymentKind(this.item)) {
        return deploymentProviderLabelFormat(providerItem)
      }
      return providerItem?.name || providerItem?.id || ''
    },
    isDeploymentKind (item) {
      return item.provider_kind === PROVIDER_KIND_DEPLOYMENT
    },
    providerParams (item) {
      return getProviderSelectParams(this, item.provider_kind || PROVIDER_KIND_DEFAULT)
    },
    stackProviderParams (item) {
      if (this.stackAccessEnforced && !this.providerAccess.listOk) return null
      return this.providerParams(item)
    },
    providerPlaceholder (item) {
      if (this.isDeploymentKind(item)) {
        return this.$t('aice.aiproxy.routing_binding_deployment_placeholder')
      }
      return this.$t('aice.aiproxy.routing_binding_public_provider_placeholder')
    },
    modelPlaceholder (item) {
      if (!item.ai_provider_id) {
        return this.$t('aice.aiproxy.routing_binding_model_placeholder_select_provider')
      }
      return this.$t('aice.aiproxy.routing_binding_model_placeholder')
    },
    providerExtraOpts (item) {
      if (!item.ai_provider_id || !item._provider_extra) return []
      return [item._provider_extra]
    },
    modelExtraOpts (item) {
      if (!item.ai_model_id || !item._model_extra) return []
      return [item._model_extra]
    },
    modelParams (item) {
      if (!item.ai_provider_id) return {}
      return getAiproxySelectParams(this, 'ai_models', {
        ai_provider_id: item.ai_provider_id,
      })
    },
    modelSelectProps (item) {
      return {
        placeholder: this.modelPlaceholder(item),
        disabled: !item.ai_provider_id,
      }
    },
    modelLabelFormat (item) {
      if (!item) return ''
      return item.model_key || item.name || item.id || ''
    },
    onModelItemSelected (item, modelItem) {
      if (!modelItem?.id) return
      item._model_extra = {
        id: modelItem.id,
        name: this.modelLabelFormat(modelItem),
        model_key: modelItem.model_key || '',
      }
      if (modelItem.model_key) {
        this.$emit('model-key-suggest', modelItem.model_key)
      }
    },
    onModelChange (item) {
      if (!item.ai_model_id) {
        item._model_extra = null
      }
    },
    onProviderKindChange (item) {
      item.ai_provider_id = ''
      item.ai_model_id = ''
      item._provider_extra = null
      item._model_extra = null
    },
    onProviderChange (item) {
      item.ai_model_id = ''
      item._model_extra = null
    },
  },
}
</script>

<style lang="less" scoped>
.routing-binding-labels {
  font-size: 12px;
}
</style>
