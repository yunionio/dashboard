<template>
  <div>
    <a-form-model-item :label="$t('aice.aiproxy.route_authorization')">
      <a-radio-group v-model="routeAccessMode">
        <a-radio value="all">{{ $t('aice.aiproxy.allow_all_routes') }}</a-radio>
        <a-radio value="selected">{{ $t('aice.aiproxy.authorized_routes_only') }}</a-radio>
      </a-radio-group>
      <template slot="extra">
        <span class="text-color-help">{{ routeAccessHint }}</span>
      </template>
    </a-form-model-item>
    <a-form-model-item v-if="!form.allow_all_routes" :label="$t('aice.aiproxy.authorized_routes')">
      <a-select
        v-model="form.route_ids"
        mode="multiple"
        option-filter-prop="label"
        option-label-prop="label"
        show-search
        allow-clear
        :loading="routeLoading"
        :placeholder="$t('aice.aiproxy.authorized_routes_placeholder')"
        style="width: 100%">
        <a-select-option
          v-for="route in routeOptions"
          :key="route.value"
          :value="route.value"
          :label="route.label">
          <div class="virtual-key-route-option">
            <span class="virtual-key-route-option-logo">
              <img
                v-if="route.logo"
                :src="route.logo"
                class="virtual-key-route-option-img"
                alt="" />
              <span v-else class="virtual-key-route-option-fallback">{{ route.iconLabel }}</span>
            </span>
            <div class="virtual-key-route-option-main">
              <div class="virtual-key-route-option-head">
                <span class="virtual-key-route-option-name">{{ route.name }}</span>
                <span v-if="route.modelKey" class="virtual-key-route-option-model">{{ route.modelKey }}</span>
              </div>
              <div class="virtual-key-route-option-meta">
                <span class="virtual-key-route-option-tag">{{ route.strategyLabel }}</span>
                <span v-if="route.statusLabel" class="virtual-key-route-option-status" :class="`is-${route.statusColor}`">{{ route.statusLabel }}</span>
                <span v-if="route.targetCount" class="virtual-key-route-option-count">
                  {{ $t('aice.aiproxy.route_models_provider_model_count', [route.targetCount]) }}
                </span>
                <span v-if="route.primaryTargetLabel" class="virtual-key-route-option-target">{{ route.primaryTargetLabel }}</span>
              </div>
            </div>
          </div>
        </a-select-option>
      </a-select>
    </a-form-model-item>
    <a-form-model-item :label="$t('aice.aiproxy.expires_at')" :extra="expiresHint">
      <a-date-picker
        v-model="form.expires_at"
        show-time
        :format="dateTimeFormat"
        :value-format="isoFormat"
        :placeholder="$t('aice.aiproxy.expires_at_placeholder')"
        style="width: 100%" />
    </a-form-model-item>
    <a-form-model-item :label="$t('aice.aiproxy.max_tokens_per_request')" :extra="$t('aice.aiproxy.limit_unlimited_hint')">
      <a-input-number v-model="form.max_tokens_per_request" :min="0" style="width: 100%" />
    </a-form-model-item>
    <a-form-model-item :label="$t('aice.aiproxy.requests_per_minute')" :extra="$t('aice.aiproxy.limit_unlimited_hint')">
      <a-input-number v-model="form.requests_per_minute" :min="0" style="width: 100%" />
    </a-form-model-item>
    <a-form-model-item :label="$t('aice.aiproxy.tokens_per_minute')" :extra="$t('aice.aiproxy.soft_limit_hint')">
      <a-input-number v-model="form.tokens_per_minute" :min="0" style="width: 100%" />
    </a-form-model-item>
  </div>
</template>

<script>
import { Manager } from '@/utils/manager'
import {
  getAiproxyProjectScopedParams,
  getAiproxyResourceProjectId,
} from '@Ai/constants/aiproxyResources'
import { effectiveStatusMeta, strategyTypeOf } from '@Ai/utils/aiproxyFormat'
import { fetchAiModelBriefMap } from '@Ai/utils/aiModelNames'
import { getModelIcon, getModelIconLabel } from '@Ai/utils/index'

export default {
  name: 'AiVirtualKeyPolicyFields',
  props: {
    form: {
      type: Object,
      required: true,
    },
    isEdit: {
      type: Boolean,
      default: false,
    },
    projectId: {
      type: String,
      default: '',
    },
  },
  data () {
    return {
      routeLoading: false,
      routeOptions: [],
      dateTimeFormat: 'YYYY-MM-DD HH:mm:ss',
      isoFormat: 'YYYY-MM-DDTHH:mm:ssZ',
    }
  },
  computed: {
    routeAccessMode: {
      get () {
        return this.form.allow_all_routes ? 'all' : 'selected'
      },
      set (value) {
        this.form.allow_all_routes = value === 'all'
      },
    },
    routeAccessHint () {
      return this.form.allow_all_routes
        ? this.$t('aice.aiproxy.allow_all_routes_hint')
        : this.$t('aice.aiproxy.authorized_routes_hint')
    },
    expiresHint () {
      if (this.isEdit) return this.$t('aice.aiproxy.expires_at_edit_hint')
      return this.$t('aice.aiproxy.expires_at_hint')
    },
  },
  created () {
    this.loadRoutes()
  },
  methods: {
    buildRouteOption (row, modelMap = {}) {
      const targets = (Array.isArray(row && row.routing_models) ? row.routing_models : [])
        .filter(item => item && item.ai_model_id)
        .slice()
        .sort((a, b) => {
          const pa = Number(a.priority)
          const pb = Number(b.priority)
          return (Number.isFinite(pa) ? pa : 0) - (Number.isFinite(pb) ? pb : 0)
        })
      const primaryTarget = targets[0] || null
      const primaryMeta = primaryTarget ? modelMap[primaryTarget.ai_model_id] : null
      const iconKey = (primaryMeta && (primaryMeta.model_key || primaryMeta.name)) ||
        row.model_key || row.name || row.id
      const strategy = strategyTypeOf(row)
      const statusMeta = effectiveStatusMeta(row.effective_status)
      const name = row.name || row.model_key || row.id
      const modelKey = row.model_key || ''
      const primaryTargetLabel = primaryMeta
        ? [
          primaryMeta.model_key || primaryMeta.name || primaryMeta.id,
          primaryMeta.providerName || primaryMeta.providerKey || '',
        ].filter(Boolean).join(' · ')
        : (primaryTarget ? primaryTarget.ai_model_id : '')
      return {
        value: row.id,
        label: modelKey && modelKey !== name ? `${name} · ${modelKey}` : name,
        name,
        modelKey,
        logo: getModelIcon(iconKey || ''),
        iconLabel: getModelIconLabel(iconKey || ''),
        strategyLabel: this.$t(strategy === 'decision'
          ? 'aice.aiproxy.strategy.type.decision'
          : 'aice.aiproxy.strategy.type.priority'),
        statusLabel: statusMeta ? this.$t(statusMeta.labelKey) : '',
        statusColor: statusMeta ? statusMeta.color : '',
        targetCount: targets.length,
        primaryTargetLabel,
      }
    },
    async loadRoutes () {
      this.routeLoading = true
      try {
        const params = getAiproxyProjectScopedParams(this, 'ai_routings', {
          limit: 200,
          details: true,
        }, this.projectId)
        const projectId = String(this.projectId || (params.project_ids && params.project_ids[0]) || '').trim()
        if (!projectId) {
          this.routeOptions = []
          return
        }
        const res = await new Manager('ai_routings').list({ params })
        const body = (res && res.data) || {}
        const rows = (Array.isArray(body) ? body : (body.data || body.ai_routings || []))
          .filter(row => row && row.id && (!getAiproxyResourceProjectId(row) || getAiproxyResourceProjectId(row) === projectId))
        const modelIds = []
        rows.forEach(row => {
          ;(Array.isArray(row.routing_models) ? row.routing_models : []).forEach(item => {
            if (item && item.ai_model_id) modelIds.push(item.ai_model_id)
          })
        })
        let modelMap = {}
        if (modelIds.length) {
          try {
            modelMap = await fetchAiModelBriefMap(modelIds, { vm: this })
          } catch (e) {
            modelMap = {}
          }
        }
        this.routeOptions = rows.map(row => this.buildRouteOption(row, modelMap))
      } catch (e) {
        this.routeOptions = []
      } finally {
        this.routeLoading = false
      }
    },
  },
}
</script>

<style lang="less" scoped>
.virtual-key-route-option {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 3px 0;
  line-height: 1.4;
  white-space: normal;
}
.virtual-key-route-option-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  border-radius: 4px;
  background: #f7f8fa;
  overflow: hidden;
}
.virtual-key-route-option-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.virtual-key-route-option-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: #f0f1f5;
  color: #666;
  font-size: 10px;
  font-weight: 600;
}
.virtual-key-route-option-main {
  flex: 1;
  min-width: 0;
}
.virtual-key-route-option-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.virtual-key-route-option-name {
  color: rgba(0, 0, 0, 0.85);
  font-weight: 500;
}
.virtual-key-route-option-model {
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
.virtual-key-route-option-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
.virtual-key-route-option-tag {
  display: inline-flex;
  align-items: center;
  padding: 0 5px;
  border-radius: 2px;
  background: #f0f5ff;
  color: #2f54eb;
  font-size: 11px;
  line-height: 18px;
}
.virtual-key-route-option-status {
  display: inline-flex;
  align-items: center;
  padding: 0 5px;
  border-radius: 2px;
  font-size: 11px;
  line-height: 18px;
  &.is-green {
    background: #f6ffed;
    color: #52c41a;
  }
  &.is-orange {
    background: #fff7e6;
    color: #fa8c16;
  }
  &.is-red {
    background: #fff1f0;
    color: #f5222d;
  }
  &.is-default {
    background: #f5f5f5;
    color: #666;
  }
}
.virtual-key-route-option-target {
  color: rgba(0, 0, 0, 0.65);
}
</style>
