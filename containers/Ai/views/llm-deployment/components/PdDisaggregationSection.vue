<!--
  PD (Prefill/Decode) disaggregation form section.
  Shared by SKU create and Catalog/HF deploy forms via v-model.
  When showSwitch is false (create tab mode), fields are always visible
  and enabled is forced true by the parent.
-->
<template>
  <div>
    <a-form-item
      v-if="showSwitch"
      :label="$t('aice.llm_deployment.pd')"
      :extra="pdSwitchHint">
      <a-switch
        :checked="inner.enabled"
        :disabled="pdSwitchDisabled"
        @change="handleEnabledChange" />
    </a-form-item>
    <div v-else class="text-color-help mb-3">
      {{ pdSwitchHint }}
    </div>

    <template v-if="fieldsVisible">
      <a-form-item :label="$t('aice.llm_deployment.pd.mode')">
        <a-select :value="inner.mode" @change="patch({ mode: $event })">
          <a-select-option :value="PD_MODE_VLLM_NIXL">
            {{ $t('aice.llm_deployment.pd.mode.vllm-nixl') }}
          </a-select-option>
        </a-select>
      </a-form-item>

      <a-form-item
        :label="$t('aice.llm_deployment.pd.router_image')"
        :extra="$t('aice.llm_deployment.pd.router_image_hint')">
        <llm-image-select
          :value="inner.router_image_id || undefined"
          :params="routerImageParams"
          :select-props="{
            allowClear: true,
            placeholder: $t('common.tips.select', [$t('aice.llm_deployment.pd.router_image')]),
          }"
          @change="patch({ router_image_id: $event || '' })" />
      </a-form-item>

      <a-row :gutter="16">
        <a-col :span="12" v-for="role in roleOrder" :key="role">
          <div class="mb-2">{{ $t(`aice.llm_deployment.pd.${role}`) }}</div>
          <a-form-item :label="$t('aice.llm_deployment.replicas')">
            <a-input-number
              :value="inner[`${role}_replicas`]"
              :min="1"
              :precision="0"
              @change="onReplicasChange(role, $event)" />
          </a-form-item>
          <a-form-item :label="$t('aice.llm_deployment.pd.tp')" :extra="$t('aice.llm_deployment.pd.tp_hint')">
            <a-input-number
              :value="inner[`${role}_tp`]"
              :min="1"
              :precision="0"
              :placeholder="$t('aice.llm_deployment.pd.same_as_sku_gpus')"
              @change="patch({ [`${role}_tp`]: $event || null })" />
          </a-form-item>
          <a-form-item :label="$t('aice.llm_deployment.pd.pp')" :extra="$t('aice.llm_deployment.pd.pp_hint')">
            <a-input-number
              :value="inner[`${role}_pp`]"
              :min="2"
              :precision="0"
              :placeholder="$t('aice.llm_deployment.pd.role_nnodes_auto')"
              @change="onPpChange(role, $event)" />
          </a-form-item>
          <template v-if="manual">
            <div v-for="(unit, index) in inner[`${role}_units`]" :key="`${role}-${index}`" class="mb-3">
              <a-form-item :label="unitLabel(index)">
                <base-select
                  resource="hosts"
                  :value="unit.host_id || undefined"
                  :params="hostParams"
                  :select-props="{ allowClear: true, placeholder: $t('common.tips.select', [$t('dictionary.host')]) }"
                  @change="setRank(role, index, null, { host_id: $event || '', device_ids: [] })" />
              </a-form-item>
              <a-form-item
                v-if="unit.host_id"
                :label="$t('aice.llm_deployment.pd.unit_devices')"
                :extra="$t('aice.llm_deployment.pd.unit_devices_hint')">
                <base-select
                  resource="isolated_devices"
                  :value="unit.device_ids"
                  :params="deviceParams(unit.host_id)"
                  :select-props="{ mode: 'multiple', allowClear: true }"
                  @change="setRank(role, index, null, { device_ids: $event || [] })" />
              </a-form-item>
              <div v-for="(follower, followerIndex) in unit.followers" :key="`${role}-${index}-f${followerIndex}`">
                <a-form-item :label="followerLabel(followerIndex)">
                  <base-select
                    resource="hosts"
                    :value="follower.host_id || undefined"
                    :params="hostParams"
                    :select-props="{ allowClear: true, placeholder: $t('common.tips.select', [$t('dictionary.host')]) }"
                    @change="setRank(role, index, followerIndex, { host_id: $event || '', device_ids: [] })" />
                </a-form-item>
                <a-form-item
                  v-if="follower.host_id"
                  :label="$t('aice.llm_deployment.pd.unit_devices')"
                  :extra="$t('aice.llm_deployment.pd.unit_devices_hint')">
                  <base-select
                    resource="isolated_devices"
                    :value="follower.device_ids"
                    :params="deviceParams(follower.host_id)"
                    :select-props="{ mode: 'multiple', allowClear: true }"
                    @change="setRank(role, index, followerIndex, { device_ids: $event || [] })" />
                </a-form-item>
              </div>
            </div>
          </template>
        </a-col>
      </a-row>

      <a-form-item :label="$t('aice.llm_deployment.pd.kv_load_failure_policy')">
        <a-select
          :value="inner.kv_load_failure_policy"
          @change="patch({ kv_load_failure_policy: $event })">
          <a-select-option :value="PD_KV_LOAD_POLICIES.FAIL">
            {{ $t('aice.llm_deployment.pd.kv_load_failure_policy.fail') }}
          </a-select-option>
          <a-select-option :value="PD_KV_LOAD_POLICIES.RECOMPUTE">
            {{ $t('aice.llm_deployment.pd.kv_load_failure_policy.recompute') }}
          </a-select-option>
        </a-select>
      </a-form-item>
    </template>
  </div>
</template>

<script>
import LlmImageSelect from '@Ai/sections/LlmImageSelect'
import {
  createDefaultPdForm,
  isPdSupportedBackend,
  PD_MODE_VLLM_NIXL,
  PD_KV_LOAD_POLICIES,
  resizePdUnits,
} from '../utils/pdConfig'

export default {
  name: 'PdDisaggregationSection',
  components: { LlmImageSelect },
  props: {
    value: {
      type: Object,
      default: () => createDefaultPdForm(),
    },
    llmType: {
      type: String,
      default: '',
    },
    /** Catalog keeps the switch; create page uses tabs and hides it. */
    showSwitch: {
      type: Boolean,
      default: true,
    },
    /** Parent deployment placement_mode is manual. */
    manual: {
      type: Boolean,
      default: false,
    },
  },
  data () {
    return {
      PD_MODE_VLLM_NIXL,
      PD_KV_LOAD_POLICIES,
      roleOrder: ['decode', 'prefill'],
    }
  },
  computed: {
    inner () {
      return { ...createDefaultPdForm(), ...(this.value || {}) }
    },
    pdSupported () {
      return isPdSupportedBackend(this.llmType)
    },
    pdSwitchDisabled () {
      return !!this.llmType && !this.pdSupported
    },
    pdSwitchHint () {
      if (this.pdSwitchDisabled) {
        return this.$t('aice.llm_deployment.pd_unsupported')
      }
      return this.$t('aice.llm_deployment.pd_hint')
    },
    fieldsVisible () {
      if (!this.showSwitch) return true
      return !!this.inner.enabled
    },
    routerImageParams () {
      return {
        limit: 20,
        scope: this.$store.getters.scope,
        details: true,
        llm_type: 'vllm',
        capability: 'vllm-router',
        filter: ['status.equals(ready)'],
      }
    },
    hostParams () {
      return {
        limit: 20,
        scope: this.$store.getters.scope,
        host_status: 'online',
        host_type: 'container',
      }
    },
  },
  watch: {
    llmType (type) {
      if (this.showSwitch && this.inner.enabled && !isPdSupportedBackend(type)) {
        this.patch({ enabled: false })
      }
    },
    manual (on) {
      if (!on) return
      const next = { ...this.inner }
      next.decode_units = resizePdUnits(next.decode_units, next.decode_replicas, next.decode_pp)
      next.prefill_units = resizePdUnits(next.prefill_units, next.prefill_replicas, next.prefill_pp)
      this.emitValue(next)
    },
  },
  methods: {
    emitValue (next) {
      this.$emit('input', next)
      this.$emit('change', next)
    },
    patch (partial) {
      this.emitValue({ ...this.inner, ...partial })
    },
    handleEnabledChange (checked) {
      if (checked && !this.pdSupported) return
      this.patch({ enabled: !!checked })
    },
    onReplicasChange (role, value) {
      const replicas = value || 1
      const next = { ...this.inner, [`${role}_replicas`]: replicas }
      next[`${role}_units`] = resizePdUnits(next[`${role}_units`], replicas, next[`${role}_pp`])
      this.emitValue(next)
    },
    onPpChange (role, value) {
      const pp = value || null
      const next = { ...this.inner, [`${role}_pp`]: pp }
      next[`${role}_units`] = resizePdUnits(next[`${role}_units`], next[`${role}_replicas`], pp)
      this.emitValue(next)
    },
    setRank (role, unitIndex, followerIndex, partial) {
      const units = resizePdUnits(this.inner[`${role}_units`], this.inner[`${role}_replicas`], this.inner[`${role}_pp`])
      const unit = { ...units[unitIndex] }
      if (followerIndex == null) {
        Object.assign(unit, partial)
      } else {
        const followers = unit.followers.slice()
        followers[followerIndex] = { ...followers[followerIndex], ...partial }
        unit.followers = followers
      }
      units.splice(unitIndex, 1, unit)
      this.patch({ [`${role}_units`]: units })
    },
    deviceParams (hostId) {
      return {
        scope: this.$store.getters.scope,
        limit: 50,
        host_id: hostId,
        gpu: true,
        unused: true,
      }
    },
    unitLabel (index) {
      return `${this.$t('aice.llm_deployment.pd.unit_host')} ${index + 1}`
    },
    followerLabel (index) {
      return `${this.$t('aice.llm_deployment.pd.follower_host')} ${index + 1}`
    },
  },
}
</script>
