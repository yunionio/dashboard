<template>
  <div>
    <a-form-item
      :label="$t('aice.llm_deployment.extended_kv_cache')"
      :extra="switchHint">
      <a-switch
        :checked="inner.enabled"
        :disabled="switchDisabled"
        @change="handleEnabledChange" />
    </a-form-item>

    <template v-if="inner.enabled">
      <a-form-item
        :label="$t('aice.llm_deployment.extended_kv_cache.service')"
        :extra="$t('aice.llm_deployment.extended_kv_cache.service_hint')">
        <base-select
          resource="llm_cache_services"
          :value="inner.cache_service_id || undefined"
          :params="serviceParams"
          :mapper="serviceMapper"
          :select-props="{
            allowClear: true,
            placeholder: $t('common.tips.select', [$t('aice.llm_cache_service')]),
          }"
          @change="patch({ cache_service_id: $event || '' })" />
      </a-form-item>
      <div class="text-color-help mb-3">
        {{ $t('aice.llm_deployment.extended_kv_cache.pd_hint') }}
      </div>
      <div class="text-color-help mb-3">
        {{ $t('aice.llm_deployment.extended_kv_cache.local_hint') }}
      </div>
    </template>
  </div>
</template>

<script>
import { createDefaultExtendedKvForm, isExtendedKvSupportedBackend } from '../utils/extendedKvCache'

export default {
  name: 'ExtendedKvCacheSection',
  props: {
    value: {
      type: Object,
      default: () => createDefaultExtendedKvForm(),
    },
    llmType: {
      type: String,
      default: '',
    },
  },
  computed: {
    inner () {
      return { ...createDefaultExtendedKvForm(), ...(this.value || {}) }
    },
    supported () {
      return isExtendedKvSupportedBackend(this.llmType)
    },
    switchDisabled () {
      return !!this.llmType && !this.supported
    },
    switchHint () {
      if (this.switchDisabled) {
        return this.$t('aice.llm_deployment.extended_kv_cache.unsupported')
      }
      return this.$t('aice.llm_deployment.extended_kv_cache.hint')
    },
    serviceParams () {
      return {
        scope: this.$store.getters.scope,
        limit: 20,
        details: true,
      }
    },
  },
  methods: {
    serviceMapper (list) {
      // Only version-probed cache services can be attached.
      const notReadyLabel = this.$t('aice.llm_cache_service.not_ready')
      const currentId = this.inner.cache_service_id
      return (list || []).map(item => {
        // Keep the already-selected service selectable even if it is no longer
        // ready, so an existing attachment can still be edited.
        const ready = item.version_probe_status === 'ready' || item.id === currentId
        return {
          ...item,
          __disabled: !ready,
          name: ready ? item.name : `${item.name} (${notReadyLabel})`,
        }
      })
    },
    patch (partial) {
      this.$emit('input', { ...this.inner, ...partial })
    },
    handleEnabledChange (checked) {
      this.patch({ enabled: !!checked })
    },
  },
}
</script>
