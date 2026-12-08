<!--
  Host pins for standard and distributed deployments.
  One unit per replica. Distributed units add followers when nnodes >= 2.
-->
<template>
  <div>
    <div v-if="distributed && followerSlots < 0" class="text-color-help mb-2">
      {{ $t('aice.llm_deployment.manual_nnodes_required') }}
    </div>
    <div v-for="(unit, index) in rows" :key="index" class="mb-3">
      <a-form-item :label="unitLabel(index)">
        <base-select
          resource="hosts"
          :value="unit.host_id || undefined"
          :params="hostParams"
          :select-props="{ allowClear: true, placeholder: $t('common.tips.select', [$t('dictionary.host')]) }"
          @change="setRank(index, null, { host_id: $event || '', device_ids: [] })" />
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
          @change="setRank(index, null, { device_ids: $event || [] })" />
      </a-form-item>
      <div v-for="(follower, followerIndex) in unit.followers" :key="`${index}-f${followerIndex}`">
        <a-form-item :label="followerLabel(followerIndex)">
          <base-select
            resource="hosts"
            :value="follower.host_id || undefined"
            :params="hostParams"
            :select-props="{ allowClear: true, placeholder: $t('common.tips.select', [$t('dictionary.host')]) }"
            @change="setRank(index, followerIndex, { host_id: $event || '', device_ids: [] })" />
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
            @change="setRank(index, followerIndex, { device_ids: $event || [] })" />
        </a-form-item>
      </div>
    </div>
  </div>
</template>

<script>
import { blankManualUnit, resizePdUnits } from '../utils/pdConfig'

export default {
  name: 'ManualPlacementFields',
  props: {
    value: {
      type: Array,
      default: () => [],
    },
    distributed: {
      type: Boolean,
      default: false,
    },
    nnodes: {
      type: Number,
      default: 0,
    },
    replicas: {
      type: Number,
      default: 1,
    },
  },
  computed: {
    followerSlots () {
      if (!this.distributed) return 0
      const n = Number(this.nnodes)
      if (!Number.isFinite(n) || n < 2) return -1
      return Math.floor(n) - 1
    },
    rows () {
      return this.sized(this.value)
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
    replicas () {
      this.emitSized(this.value)
    },
    followerSlots () {
      this.emitSized(this.value)
    },
  },
  methods: {
    sized (units) {
      const count = Math.max(1, Number(this.replicas) || 1)
      const pp = this.followerSlots >= 0 ? this.followerSlots + 1 : null
      const base = Array.isArray(units) && units.length ? units : [blankManualUnit()]
      if (!this.distributed || this.followerSlots < 0) {
        return Array.from({ length: count }, (_, i) => {
          const unit = base[i] || blankManualUnit()
          return { host_id: unit.host_id || '', device_ids: unit.device_ids || [], followers: [] }
        })
      }
      return resizePdUnits(base, count, pp)
    },
    emitSized (units) {
      this.$emit('input', this.sized(units))
    },
    setRank (unitIndex, followerIndex, partial) {
      const units = this.sized(this.value)
      const unit = { ...units[unitIndex] }
      if (followerIndex == null) {
        Object.assign(unit, partial)
      } else {
        const followers = unit.followers.slice()
        followers[followerIndex] = { ...followers[followerIndex], ...partial }
        unit.followers = followers
      }
      units.splice(unitIndex, 1, unit)
      this.$emit('input', units)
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
