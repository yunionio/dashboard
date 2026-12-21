<template>
  <div class="route-model-picker">
    <div v-if="!models.length" class="route-model-picker-empty">
      <a-empty :description="$t('aice.aiproxy.route_models_empty')">
        <a-button type="primary" @click="$emit('go-provider')">{{ $t('aice.aiproxy.add_provider') }}</a-button>
      </a-empty>
    </div>
    <template v-else>
      <div class="route-model-picker-toolbar mb-2">
        <a-radio-group v-model="sourceKind" size="small" button-style="solid">
          <a-radio-button v-for="opt in sourceOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }} ({{ opt.count }})
          </a-radio-button>
        </a-radio-group>
        <a-input
          v-model="search"
          allow-clear
          class="route-model-search"
          :placeholder="searchPlaceholder" />
      </div>
      <div class="route-model-picker-body">
        <template v-if="activeProviderGroup">
          <div class="route-model-provider-toolbar mb-2">
            <a-button type="link" size="small" icon="arrow-left" class="route-model-back-btn" @click="backToProviders">
              {{ $t('aice.aiproxy.route_models_back_to_providers') }}
            </a-button>
          </div>
          <div class="route-model-provider-title mb-2">
            <strong>{{ activeProviderGroup.providerName }}</strong>
            <a-tag :color="kindColor(activeProviderGroup.providerKind)">{{ kindLabel(activeProviderGroup.providerKind) }}</a-tag>
            <span class="text-color-help">{{ $t('aice.aiproxy.route_models_provider_model_count', [activeProviderGroup.totalCount]) }}</span>
            <a-tag v-if="activeProviderGroup.selectedCount > 0" color="blue">
              {{ $t('aice.aiproxy.route_models_provider_selected_count', [activeProviderGroup.selectedCount]) }}
            </a-tag>
          </div>
          <div v-if="!activeProviderGroup.models.length" class="route-model-picker-empty">
            <a-empty :description="$t('aice.aiproxy.set_models_search_empty')" />
          </div>
          <div v-else class="route-model-list">
            <div
              v-for="model in activeProviderGroup.models"
              :key="model.id"
              class="route-model-row"
              :class="{ 'is-selected': selectedSet.has(model.id), 'is-disabled': !model.available }"
              @click="toggleModel(model)">
              <a-checkbox
                :checked="selectedSet.has(model.id)"
                :disabled="!model.available || (!selectedSet.has(model.id) && selectedSet.size >= maxTargets)"
                @click.stop
                @change="toggleModel(model)" />
              <div class="route-model-main">
                <div class="route-model-key">
                  <span>{{ model.model_key }}</span>
                  <span v-if="model.name && model.name !== model.model_key" class="text-color-help ml-2">{{ model.name }}</span>
                </div>
                <div class="route-model-meta">
                  <a-tag v-if="model.category">{{ categoryLabel(model.category) }}</a-tag>
                  <span class="mr-3">{{ $t('aice.aiproxy.context_window') }}: {{ formatContextWindow(model.context_window) }}</span>
                </div>
                <div v-if="!model.available" class="route-model-unavailable">
                  <a-tag color="red">{{ reasonLabel(model.unavailableReason) }}</a-tag>
                  <a-button
                    type="link"
                    size="small"
                    @click.stop="$emit('configure-provider', model.providerId, model.unavailableReason)">
                    {{ $t('aice.aiproxy.go_provider_config') }}
                  </a-button>
                </div>
              </div>
            </div>
          </div>
        </template>
        <template v-else>
          <div v-if="!providerGroups.length" class="route-model-picker-empty">
            <a-empty :description="$t('aice.aiproxy.set_models_search_empty')" />
          </div>
          <div
            v-for="group in providerGroups"
            :key="group.providerId"
            class="route-model-provider-row"
            @click="openProvider(group)">
            <div class="route-model-provider-main">
              <div class="route-model-provider-name">{{ group.providerName }}</div>
              <div class="route-model-provider-meta">
                <a-tag :color="kindColor(group.providerKind)">{{ kindLabel(group.providerKind) }}</a-tag>
                <span class="text-color-help">{{ $t('aice.aiproxy.route_models_provider_model_count', [group.totalCount]) }}</span>
                <a-tag v-if="group.selectedCount > 0" color="blue">
                  {{ $t('aice.aiproxy.route_models_provider_selected_count', [group.selectedCount]) }}
                </a-tag>
              </div>
            </div>
            <a-icon type="right" class="route-model-provider-arrow" />
          </div>
        </template>
      </div>
    </template>
  </div>
</template>

<script>
import { aiModelCategoryI18nKey, normalizeAiModelCategory } from '@Ai/constants/aiModelCategory'
import { formatContextWindow } from '@Ai/utils/aiproxyFormat'
import {
  ROUTE_TARGET_SOURCE,
  groupRouteModelsByProvider,
  routeModelReasonLabelKey,
} from '@Ai/utils/aiproxyRouteCreate'

export default {
  name: 'AiRouteModelPicker',
  props: {
    models: {
      type: Array,
      default: () => [],
    },
    value: {
      type: Array,
      default: () => [],
    },
    maxTargets: {
      type: Number,
      default: 32,
    },
  },
  data () {
    return {
      search: '',
      sourceKind: ROUTE_TARGET_SOURCE.ALL,
      activeProviderId: '',
    }
  },
  computed: {
    selectedSet () {
      return new Set(Array.isArray(this.value) ? this.value : [])
    },
    normalizedModels () {
      return (this.models || [])
        .filter(model => !model.providerMissing)
        .map(model => ({
          ...model,
          providerKind: this.modelSource(model),
        }))
    },
    sourceCounts () {
      const counts = {
        [ROUTE_TARGET_SOURCE.ALL]: 0,
        [ROUTE_TARGET_SOURCE.PUBLIC]: 0,
        [ROUTE_TARGET_SOURCE.DEPLOYMENT]: 0,
      }
      this.normalizedModels.forEach(model => {
        counts[ROUTE_TARGET_SOURCE.ALL] += 1
        counts[model.providerKind] += 1
      })
      return counts
    },
    sourceOptions () {
      return [
        { value: ROUTE_TARGET_SOURCE.ALL, label: this.$t('aice.aiproxy.route_target_source.all') },
        { value: ROUTE_TARGET_SOURCE.PUBLIC, label: this.kindLabel(ROUTE_TARGET_SOURCE.PUBLIC) },
        { value: ROUTE_TARGET_SOURCE.DEPLOYMENT, label: this.kindLabel(ROUTE_TARGET_SOURCE.DEPLOYMENT) },
      ].map(opt => ({ ...opt, count: this.sourceCounts[opt.value] || 0 }))
    },
    sourceFilteredModels () {
      return this.normalizedModels.filter(model => (
        this.sourceKind === ROUTE_TARGET_SOURCE.ALL || model.providerKind === this.sourceKind
      ))
    },
    matchingModels () {
      const q = String(this.search || '').trim().toLowerCase()
      return this.sourceFilteredModels.filter(model => this.modelMatchesSearch(model, q))
    },
    allProviderGroups () {
      return this.buildProviderGroups(groupRouteModelsByProvider(this.sourceFilteredModels))
    },
    providerGroups () {
      const q = String(this.search || '').trim().toLowerCase()
      const models = q
        ? this.sourceFilteredModels.filter(model => this.modelMatchesSearch(model, q))
        : this.sourceFilteredModels
      const baseMap = {}
      this.allProviderGroups.forEach(group => {
        baseMap[group.providerId] = group
      })
      return this.buildProviderGroups(groupRouteModelsByProvider(models)).map(group => {
        const base = baseMap[group.providerId]
        if (!base) return group
        return {
          ...group,
          providerKind: base.providerKind,
          totalCount: base.totalCount,
          selectedCount: base.selectedCount,
        }
      })
    },
    activeProviderGroup () {
      if (!this.activeProviderId) return null
      const base = this.allProviderGroups.find(group => group.providerId === this.activeProviderId)
      if (!base) return null
      const q = String(this.search || '').trim().toLowerCase()
      const models = q
        ? base.models.filter(model => this.modelMatchesSearch(model, q))
        : base.models
      return {
        ...base,
        models,
      }
    },
    searchPlaceholder () {
      return this.activeProviderGroup
        ? this.$t('aice.aiproxy.route_models_provider_search_placeholder')
        : this.$t('aice.aiproxy.route_models_search_placeholder')
    },
  },
  watch: {
    sourceKind () {
      this.activeProviderId = ''
    },
    models () {
      if (this.activeProviderId && !this.allProviderGroups.some(group => group.providerId === this.activeProviderId)) {
        this.activeProviderId = ''
      }
    },
  },
  methods: {
    formatContextWindow,

    modelMatchesSearch (model, q) {
      if (!q) return true
      const haystack = [
        model.model_key,
        model.name,
        model.providerName,
        model.providerId,
        model.category,
        this.kindLabel(model.providerKind),
      ].map(v => String(v || '').toLowerCase()).join(' ')
      return haystack.includes(q)
    },
    buildProviderGroups (rawGroups) {
      return (rawGroups || []).map(group => {
        const first = group.models[0] || {}
        return {
          ...group,
          providerKind: this.modelSource(first),
          totalCount: group.models.length,
          selectedCount: group.models.filter(model => this.selectedSet.has(model.id)).length,
        }
      })
    },
    openProvider (group) {
      if (!group || !group.providerId) return
      this.activeProviderId = group.providerId
    },
    backToProviders () {
      this.activeProviderId = ''
    },

    modelSource (model) {
      return model && model.providerKind === ROUTE_TARGET_SOURCE.DEPLOYMENT
        ? ROUTE_TARGET_SOURCE.DEPLOYMENT
        : ROUTE_TARGET_SOURCE.PUBLIC
    },
    kindLabel (kind) {
      return this.$t(kind === ROUTE_TARGET_SOURCE.DEPLOYMENT
        ? 'aice.aiproxy.route_target_source.deployment'
        : 'aice.aiproxy.route_target_source.public')
    },
    kindColor (kind) {
      return kind === ROUTE_TARGET_SOURCE.DEPLOYMENT ? 'purple' : 'blue'
    },
    categoryLabel (category) {
      const value = normalizeAiModelCategory(category)
      return value ? this.$t(aiModelCategoryI18nKey(value)) : '-'
    },
    reasonLabel (reason) {
      const key = routeModelReasonLabelKey(reason)
      return key && this.$te(key) ? this.$t(key) : '-'
    },
    toggleModel (model) {
      if (!model || !model.available) return
      const selected = new Set(this.selectedSet)
      if (selected.has(model.id)) {
        selected.delete(model.id)
      } else {
        if (selected.size >= this.maxTargets) {
          this.$message.warning(this.$t('aice.aiproxy.models_too_many'))
          return
        }
        selected.add(model.id)
      }
      this.$emit('input', Array.from(selected))
    },
  },
}
</script>

<style lang="less" scoped>
.route-model-picker-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.route-model-search {
  flex: 1;
  min-width: 180px;
  max-width: 320px;
}
.route-model-picker-body {
  max-height: 500px;
  overflow-y: auto;
  padding-right: 4px;
}
.route-model-provider-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  margin-bottom: 8px;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  background: #fff;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
  &:hover {
    border-color: #91d5ff;
    background: #fafcff;
  }
}
.route-model-provider-main {
  min-width: 0;
}
.route-model-provider-name {
  margin-bottom: 6px;
  font-size: 14px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.85);
  word-break: break-all;
}
.route-model-provider-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.route-model-provider-arrow {
  color: rgba(0, 0, 0, 0.35);
  font-size: 12px;
}
.route-model-provider-toolbar {
  line-height: 1;
}
.route-model-back-btn {
  padding: 0;
}
.route-model-provider-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  background: #fafafa;
}
.route-model-list {
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  overflow: hidden;
  background: #fff;
}
.route-model-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 12px;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  &:last-child {
    border-bottom: 0;
  }
  &:hover {
    background: #fafafa;
  }
  &.is-selected {
    background: #f6ffed;
  }
  &.is-disabled {
    cursor: not-allowed;
    opacity: 0.72;
  }
}
.route-model-main {
  flex: 1;
  min-width: 0;
}
.route-model-key {
  font-weight: 500;
  word-break: break-all;
}
.route-model-meta {
  margin-top: 4px;
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
}
.route-model-unavailable {
  margin-top: 4px;
}
.route-model-picker-empty {
  padding: 24px 0;
}
</style>
