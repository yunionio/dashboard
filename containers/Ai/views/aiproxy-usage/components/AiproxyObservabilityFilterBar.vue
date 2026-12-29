<template>
  <a-form-model layout="inline" class="observability-filters mb-2">
    <template v-if="mode === 'requests'">
      <a-form-model-item v-if="isFieldLocked('route_id')" :label="$t('aice.aiproxy.routing')">
        <a-input :value="lockedFieldLabel('route_id')" disabled style="width: 190px" />
      </a-form-model-item>
      <a-form-model-item v-else-if="!isFieldHidden('route_id')" :label="$t('aice.aiproxy.routing')">
        <base-select
          :value="draft.route_id || undefined"
          resource="ai_routings"
          :params="routeSelectParams"
          filterable
          version="v2"
          style="width: 190px"
          :select-props="{ allowClear: true, placeholder: $t('common.tips.select', [$t('aice.aiproxy.routing')]) }"
          @change="v => setField('route_id', v || '')" />
      </a-form-model-item>
      <a-form-model-item v-if="lockedTargetLabel" :label="$t('aice.aiproxy.observability.target_model')">
        <a-input :value="lockedTargetLabel" disabled style="width: 220px" />
      </a-form-model-item>
      <a-form-model-item v-if="isFieldLocked('api_key_id')" :label="$t('aice.aiproxy.virtual_key')">
        <a-input :value="lockedFieldLabel('api_key_id')" disabled style="width: 190px" />
      </a-form-model-item>
      <a-form-model-item v-else-if="!isFieldHidden('api_key_id')" :label="$t('aice.aiproxy.virtual_key')">
        <base-select
          :value="draft.api_key_id || undefined"
          resource="ai_virtual_keys"
          :params="virtualKeySelectParams"
          filterable
          version="v2"
          style="width: 190px"
          :select-props="{ allowClear: true, placeholder: $t('common.tips.select', [$t('aice.aiproxy.virtual_key')]) }"
          @change="v => setField('api_key_id', v || '')" />
      </a-form-model-item>
      <a-form-model-item v-if="isFieldLocked('credential_id')" :label="$t('aice.aiproxy.observability.credential')">
        <a-input :value="lockedFieldLabel('credential_id')" disabled style="width: 190px" />
      </a-form-model-item>
      <a-form-model-item v-else-if="!isFieldHidden('credential_id')" :label="$t('aice.aiproxy.observability.credential')">
        <base-select
          :value="draft.credential_id || undefined"
          resource="ai_keys"
          :params="credentialSelectParams"
          filterable
          version="v2"
          style="width: 190px"
          :select-props="{ allowClear: true, placeholder: $t('common.tips.select', [$t('aice.aiproxy.observability.credential')]) }"
          @change="v => setField('credential_id', v || '')" />
      </a-form-model-item>
      <a-form-model-item v-if="isFieldLocked('provider_id')" :label="$t('aice.aiproxy.provider')">
        <a-input :value="lockedFieldLabel('provider_id')" disabled style="width: 190px" />
      </a-form-model-item>
      <a-form-model-item v-else-if="!isFieldHidden('provider_id')" :label="$t('aice.aiproxy.provider')">
        <base-select
          :value="draft.provider_id || undefined"
          resource="ai_providers"
          :params="providerSelectParams"
          filterable
          version="v2"
          style="width: 190px"
          :select-props="{ allowClear: true, placeholder: $t('common.tips.select', [$t('aice.aiproxy.provider')]) }"
          @change="v => setField('provider_id', v || '')" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.observability.status')">
        <a-select v-model="draft.status" allow-clear :options="statusOptions" style="width: 110px" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.observability.fallback')">
        <a-select v-model="draft.has_fallback" allow-clear :options="boolOptions" style="width: 90px" />
      </a-form-model-item>
      <template v-if="advancedOpen">
        <a-form-model-item :label="$t('aice.aiproxy.trace_id')">
          <a-input v-model="draft.trace_id" allow-clear style="width: 150px" @pressEnter="handleSearch" />
        </a-form-model-item>
        <a-form-model-item :label="$t('aice.aiproxy.request_id')">
          <a-input v-model="draft.request_id" allow-clear style="width: 170px" @pressEnter="handleSearch" />
        </a-form-model-item>
        <a-form-model-item :label="$t('aice.aiproxy.observability.upstream_request_id')">
          <a-input v-model="draft.upstream_request_id" allow-clear style="width: 150px" @pressEnter="handleSearch" />
        </a-form-model-item>
        <a-form-model-item :label="$t('aice.aiproxy.model')">
          <base-select
            :value="draft.model_id || undefined"
            resource="ai_models"
            :params="modelSelectParams"
            filterable
            version="v2"
            style="width: 190px"
            :select-props="{ allowClear: true, placeholder: $t('common.tips.select', [$t('aice.aiproxy.model')]) }"
            @change="v => setField('model_id', v || '')" />
        </a-form-model-item>
        <a-form-model-item :label="$t('aice.aiproxy.observability.error_code')">
          <a-input v-model="draft.error_code" allow-clear style="width: 130px" @pressEnter="handleSearch" />
        </a-form-model-item>
        <a-form-model-item :label="$t('aice.aiproxy.observability.is_test')">
          <a-select v-model="draft.is_test" allow-clear :options="boolOptions" style="width: 90px" />
        </a-form-model-item>
      </template>
    </template>
    <template v-else>
      <a-form-model-item :label="$t('aice.aiproxy.observability.scope_type.label')">
        <a-select
          v-model="draft.scope_type"
          allow-clear
          :options="scopeTypeOptions"
          style="width: 150px"
          @change="onScopeTypeChange" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.observability.scope_id')">
        <base-select
          v-if="scopeIdResource"
          :value="draft.scope_id || undefined"
          :resource="scopeIdResource"
          :params="scopeIdSelectParams"
          filterable
          version="v2"
          style="width: 200px"
          :select-props="{ allowClear: true, placeholder: scopeIdPlaceholder }"
          @change="v => setField('scope_id', v || '')" />
        <a-input
          v-else
          :value="''"
          disabled
          :placeholder="scopeIdPlaceholder"
          style="width: 200px" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.observability.event_type')">
        <a-select
          v-model="draft.event_type"
          allow-clear
          show-search
          option-filter-prop="label"
          :options="eventTypeOptions"
          style="width: 190px" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.observability.reason_class')">
        <a-select
          v-model="draft.reason_class"
          allow-clear
          show-search
          option-filter-prop="label"
          :options="reasonClassOptions"
          style="width: 160px" />
      </a-form-model-item>
      <a-form-model-item :label="$t('aice.aiproxy.request_id')">
        <a-input v-model="draft.request_id" allow-clear style="width: 170px" @pressEnter="handleSearch" />
      </a-form-model-item>
    </template>
    <slot name="extra-filters" />
    <a-form-model-item>
      <a-button type="primary" :loading="loading" @click="handleSearch">
        {{ $t('aice.aiproxy.observability.search') }}
      </a-button>
      <a-button class="ml-2" :disabled="loading" @click="handleReset">
        {{ $t('aice.aiproxy.observability.reset') }}
      </a-button>
      <a-button
        v-if="mode === 'requests'"
        type="link"
        class="ml-2"
        @click="advancedOpen = !advancedOpen">
        {{ advancedOpen ? $t('aice.aiproxy.observability.less_filters') : $t('aice.aiproxy.observability.more_filters') }}
        <template v-if="!advancedOpen && activeAdvancedCount"> ({{ activeAdvancedCount }})</template>
      </a-button>
    </a-form-model-item>
  </a-form-model>
</template>

<script>
import { getAiproxyResourceScope } from '@Ai/constants/aiproxyResources'
import {
  HEALTH_EVENT_TYPES,
  REASON_CLASSES,
  healthEventTypeLabel,
  reasonClassLabel,
  requestStatusLabel,
  scopeTypeLabel,
} from '@Ai/utils/aiproxyFormat'

export default {
  name: 'AiproxyObservabilityFilterBar',
  props: {
    mode: {
      type: String,
      default: 'requests',
      validator: v => ['requests', 'events'].includes(v),
    },
    value: {
      type: Object,
      default: () => ({}),
    },
    loading: {
      type: Boolean,
      default: false,
    },
    hiddenFields: {
      type: Array,
      default: () => [],
    },
    lockedFields: {
      type: Object,
      default: () => ({}),
    },
    credentialParams: {
      type: Object,
      default: () => ({}),
    },
  },
  data () {
    return {
      draft: this.emptyDraft(),
      advancedOpen: false,
    }
  },
  computed: {
    routeSelectParams () {
      return this.selectParams('ai_routings')
    },
    virtualKeySelectParams () {
      return this.selectParams('ai_virtual_keys')
    },
    credentialSelectParams () {
      return {
        ...this.selectParams('ai_keys'),
        ...(this.credentialParams || {}),
      }
    },
    lockedTargetLabel () {
      return this.lockedFieldLabel('attempt_target_id') || this.lockedFieldLabel('target_id')
    },
    modelSelectParams () {
      return this.selectParams('ai_models')
    },
    providerSelectParams () {
      return this.selectParams('ai_providers')
    },
    scopeIdResource () {
      if (this.draft.scope_type === 'key') return 'ai_keys'
      if (this.draft.scope_type === 'route_strategy') return 'ai_routings'
      return ''
    },
    scopeIdSelectParams () {
      return this.scopeIdResource ? this.selectParams(this.scopeIdResource) : {}
    },
    scopeIdPlaceholder () {
      if (!this.draft.scope_type) {
        return this.$t('aice.aiproxy.observability.scope_id_placeholder')
      }
      return this.$t('common.tips.select', [this.$t('aice.aiproxy.observability.scope_id')])
    },
    statusOptions () {
      return ['success', 'degraded', 'failure'].map(value => ({
        value,
        label: requestStatusLabel(value, this),
      }))
    },
    boolOptions () {
      return [
        { value: 'true', label: this.$t('aice.aiproxy.observability.bool_yes') },
        { value: 'false', label: this.$t('aice.aiproxy.observability.bool_no') },
      ]
    },
    scopeTypeOptions () {
      return ['key', 'route_strategy'].map(value => ({
        value,
        label: scopeTypeLabel(value, this),
      }))
    },
    eventTypeOptions () {
      return HEALTH_EVENT_TYPES.map(value => ({
        value,
        label: healthEventTypeLabel(value, this),
      }))
    },
    reasonClassOptions () {
      return REASON_CLASSES.map(value => ({
        value,
        label: reasonClassLabel(value, this),
      }))
    },
    activeAdvancedCount () {
      if (this.mode !== 'requests') return 0
      return ['request_id', 'trace_id', 'upstream_request_id', 'model_id', 'error_code', 'is_test']
        .filter(key => {
          if (this.isFieldHidden(key) || this.isFieldLocked(key)) return false
          const value = this.draft[key]
          return value !== '' && value !== undefined && value !== null
        })
        .length
    },
  },
  watch: {
    value: {
      deep: true,
      immediate: true,
      handler (val) {
        this.draft = { ...this.emptyDraft(), ...(val || {}) }
      },
    },
  },
  methods: {
    isFieldHidden (key) {
      return Array.isArray(this.hiddenFields) && this.hiddenFields.includes(key)
    },
    isFieldLocked (key) {
      return !!(this.lockedFields && this.lockedFields[key] != null && this.lockedFields[key] !== '')
    },
    lockedFieldLabel (key) {
      return this.isFieldLocked(key) ? String(this.lockedFields[key]) : ''
    },
    emptyDraft () {
      if (this.mode === 'requests') {
        return {
          request_id: '',
          trace_id: '',
          upstream_request_id: '',
          route_id: '',
          api_key_id: '',
          credential_id: '',
          model_id: '',
          provider_id: '',
          status: '',
          error_code: '',
          is_test: '',
          has_fallback: '',
        }
      }
      return {
        scope_type: '',
        scope_id: '',
        event_type: '',
        reason_class: '',
        request_id: '',
      }
    },
    selectParams (resource) {
      return {
        scope: getAiproxyResourceScope(resource, this),
        details: true,
        limit: 100,
      }
    },
    setField (key, val) {
      this.draft = { ...this.draft, [key]: val }
    },
    onScopeTypeChange () {
      this.setField('scope_id', '')
    },
    handleSearch () {
      this.$emit('search', { ...this.draft })
    },
    handleReset () {
      this.draft = this.emptyDraft()
      this.$emit('reset')
    },
  },
}
</script>

<style lang="less" scoped>
.observability-filters ::v-deep .ant-form-item {
  margin-bottom: 12px;
}
</style>
