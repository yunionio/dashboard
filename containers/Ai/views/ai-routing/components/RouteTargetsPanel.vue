<template>
  <div class="route-targets-panel">
    <div v-if="showHeader" class="route-targets-panel-header">
      <div class="route-targets-panel-title">
        <span class="route-targets-panel-title-text">{{ $t('aice.aiproxy.route_targets_panel_title') }}</span>
      </div>
    </div>
    <div v-if="!models.length && !selectedIds.length" class="route-targets-empty">
      <a-empty :description="$t('aice.aiproxy.route_models_empty')">
        <a-button type="primary" @click="$emit('go-provider')">{{ $t('aice.aiproxy.add_provider') }}</a-button>
      </a-empty>
    </div>
    <route-targets-editor
      v-else
      :value="value"
      :models="models"
      :max-targets="maxTargets"
      :append-button-block="appendButtonBlock"
      @input="onTargetsChange"
      @configure-provider="onConfigureProvider" />
  </div>
</template>

<script>
import RouteTargetsEditor from './RouteTargetsEditor.vue'

export default {
  name: 'AiRouteTargetsPanel',
  components: {
    RouteTargetsEditor,
  },
  props: {
    value: {
      type: Array,
      default: () => [],
    },
    models: {
      type: Array,
      default: () => [],
    },
    maxTargets: {
      type: Number,
      default: 32,
    },
    showHeader: {
      type: Boolean,
      default: true,
    },
    appendButtonBlock: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    selectedIds () {
      return (Array.isArray(this.value) ? this.value : [])
        .map(item => item && item.ai_model_id)
        .filter(Boolean)
    },
  },
  methods: {
    onTargetsChange (targets) {
      this.$emit('input', Array.isArray(targets) ? targets : [])
    },
    onConfigureProvider (providerId, reason) {
      this.$emit('configure-provider', providerId, reason)
    },
  },
}
</script>

<style lang="less" scoped>
.route-targets-panel-header {
  margin-bottom: 14px;
}
.route-targets-panel-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.route-targets-panel-title-text {
  font-size: 14px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.85);
}
.route-targets-count-badge {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border: 1px solid #91d5ff;
  border-radius: 11px;
  background: #e6f7ff;
  color: #1890ff;
  font-size: 12px;
  line-height: 1;
}
.route-targets-empty {
  padding: 16px 0;
}
</style>
