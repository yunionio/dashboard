<template>
  <a-form-model
    ref="form"
    :model="form"
    :rules="rules"
    class="mcp-config-form"
    :label-col="labelCol"
    :wrapper-col="wrapperCol">
    <a-form-model-item v-if="showName" :label="$t('table.title.name')" prop="generate_name">
      <a-input v-model="form.generate_name" :disabled="configLocked" :placeholder="$t('common.placeholder')" />
    </a-form-model-item>
    <a-form-model-item :label="$t('aice.aiproxy.virtual_key')" prop="virtual_key_id" required>
      <a-tooltip :title="virtualKeyListTooltip">
        <span class="d-block w-100">
          <base-select
            v-model="form.virtual_key_id"
            :resource="virtualKeyListResource"
            version="v2"
            filterable
            :params="virtualKeySelectParams"
            :extra-opts="virtualKeyExtraOpts"
            :disabled="virtualKeySelectFieldDisabled"
            :select-props="{ placeholder: $t('ai.mcp.select_aiproxy_virtual_key_placeholder') }"
            style="width: 100%"
            @change="onVirtualKeyChange" />
        </span>
      </a-tooltip>
      <div v-if="$slots['virtual-key-extra']" slot="extra">
        <slot name="virtual-key-extra" />
      </div>
    </a-form-model-item>
    <a-form-model-item :label="$t('aice.aiproxy.routing')" prop="aiproxy_routing_id" required>
      <a-tooltip :title="routingListTooltip">
        <span class="d-block w-100">
          <base-select
            v-model="form.aiproxy_routing_id"
            :resource="routingListResource"
            version="v2"
            filterable
            :params="routingSelectParams"
            :extra-opts="routingExtraOpts"
            :disabled="routingSelectDisabled"
            :select-props="{ placeholder: $t('ai.mcp.select_aiproxy_routing_placeholder') }"
            style="width: 100%"
            @update:item="onRoutingItemSelected" />
        </span>
      </a-tooltip>
      <div v-if="showRoutingFieldExtra" slot="extra" class="text-color-help">
        <template v-if="routingExtraLimited">
          {{ $t('ai.mcp.agent_routing_hint_limited', [virtualKeyAuthorizedRouteCount]) }}
        </template>
        <slot v-else name="routing-extra" />
      </div>
    </a-form-model-item>
  </a-form-model>
</template>

<script>
import { Manager } from '@/utils/manager'
import { validateModelForm } from '@/utils/validate'
import { getAiproxyResourceScope, getAiproxyVirtualKeySelectParams } from '@Ai/constants/aiproxyResources'
import AiproxyVirtualKeySelectMixin from '@Ai/mixins/aiproxyVirtualKeySelectMixin'
import { defaultClientModelOption, fetchRoutingClientModelOptions } from '@Ai/utils/aiproxyClientModelId'
import { resolveAiproxyOpenAIBaseUrl } from '@Ai/utils/aiproxyEndpoint'
import { getAiproxyStackAccessMeta } from '@Ai/utils/aiproxyStackAccess'
import { normalizeRouteIds, virtualKeyAllowsAllRoutes } from '@Ai/utils/aiproxyVirtualKeyForm'

function buildFormFromSource (source = {}) {
  return {
    generate_name: source.name || source.generate_name || undefined,
    aiproxy_routing_id: source.aiproxy_routing_id || undefined,
    virtual_key_id: source.aiproxy_virtual_key_id || source.virtual_key_id || undefined,
    model: source.model || undefined,
  }
}

function routingRecordLabel (record = {}) {
  return record.name || record.generate_name || record.model_key || record.id || ''
}

function virtualKeyRecordLabel (record = {}) {
  return record.name || record.generate_name || record.id || ''
}

export default {
  name: 'McpAgentAiproxyConfigForm',
  mixins: [AiproxyVirtualKeySelectMixin],
  props: {
    source: { type: Object, default: () => ({}) },
    showName: { type: Boolean, default: false },
    compact: { type: Boolean, default: false },
    editMode: { type: Boolean, default: false },
    configLocked: { type: Boolean, default: false },
  },
  data () {
    return {
      modelOptionsLoading: false,
      clientModelOptions: [],
      routingExtraOpts: [],
      selectedRouting: null,
      selectedVirtualKey: null,
      virtualKeyPolicyLoaded: false,
      form: buildFormFromSource(this.source),
      rules: {
        generate_name: [{ required: true, message: this.$t('common.tips.input', [this.$t('table.title.name')]), trigger: ['blur', 'change'] }],
        aiproxy_routing_id: [{ required: true, message: this.$t('common.tips.select', [this.$t('aice.aiproxy.routing')]), trigger: ['change', 'blur'] }],
        virtual_key_id: [{ required: true, message: this.$t('common.tips.select', [this.$t('aice.aiproxy.virtual_key')]), trigger: ['change', 'blur'] }],
      },
    }
  },
  computed: {
    labelCol () {
      return this.compact ? { span: 5 } : { span: 4 }
    },
    wrapperCol () {
      return this.compact ? { span: 19 } : { span: 20 }
    },
    routingAccess () { return getAiproxyStackAccessMeta('routing') },
    virtualKeyAccess () { return getAiproxyStackAccessMeta('virtualKey') },
    routingListResource () {
      return this.routingAccess.listOk ? 'ai_routings' : ''
    },
    virtualKeyListResource () {
      return this.virtualKeyAccess.listOk ? 'ai_virtual_keys' : ''
    },
    routingListTooltip () {
      if (this.configLocked) return this.$t('ai.mcp.agent_config_admin_only')
      if (!this.form.virtual_key_id && this.routingAccess.listOk) {
        return this.$t('common.tips.select', [this.$t('aice.aiproxy.virtual_key')])
      }
      if (!this.routingAccess.listOk && this.routingAccess.listTooltipKey) {
        return this.$t(this.routingAccess.listTooltipKey)
      }
      return ''
    },
    virtualKeyListTooltip () {
      if (this.configLocked) return this.$t('ai.mcp.agent_config_admin_only')
      if (!this.virtualKeyAccess.listOk && this.virtualKeyAccess.listTooltipKey) {
        return this.$t(this.virtualKeyAccess.listTooltipKey)
      }
      return ''
    },
    routingSelectDisabled () {
      if (this.configLocked) return true
      if (!this.routingAccess.listOk) return true
      if (!this.form.virtual_key_id) return true
      return false
    },
    virtualKeyAllowAllRoutes () {
      if (!this.form.virtual_key_id) return true
      if (!this.selectedVirtualKey || this.selectedVirtualKey.id !== this.form.virtual_key_id) return true
      return virtualKeyAllowsAllRoutes(this.selectedVirtualKey)
    },
    virtualKeyAuthorizedRouteIds () {
      if (!this.selectedVirtualKey || this.selectedVirtualKey.id !== this.form.virtual_key_id) {
        return []
      }
      return normalizeRouteIds(this.selectedVirtualKey.authorized_route_ids || [])
    },
    virtualKeyAuthorizedRouteCount () {
      return this.virtualKeyAuthorizedRouteIds.length
    },
    routingExtraLimited () {
      return Boolean(this.form.virtual_key_id && this.virtualKeyPolicyLoaded && !this.virtualKeyAllowAllRoutes)
    },
    showRoutingFieldExtra () {
      if (this.routingExtraLimited) return true
      return Boolean(this.$slots['routing-extra'])
    },
    routingSelectParams () {
      if (!this.routingAccess.listOk) return null
      const params = {
        scope: getAiproxyResourceScope('ai_routings', this),
        enabled: true,
        limit: 100,
      }
      if (this.virtualKeyPolicyLoaded && !this.virtualKeyAllowAllRoutes) {
        const ids = this.virtualKeyAuthorizedRouteIds
        if (!ids.length) {
          params.filter = 'id.in(\'\')'
        } else {
          params.filter = `id.in(${ids.map(id => `'${id}'`).join(',')})`
        }
      }
      return params
    },
    virtualKeySelectFieldDisabled () {
      if (this.configLocked) return true
      if (!this.virtualKeyAccess.listOk) return true
      return false
    },
    virtualKeySelectParams () {
      if (!this.virtualKeyAccess.listOk) return null
      // API Key 先于路由选择，列表不按当前路由项目收窄，避免改路由时清空已选 Key
      return getAiproxyVirtualKeySelectParams(this, { enabled: true, limit: 100 })
    },
  },
  watch: {
    source: {
      deep: true,
      handler (val) {
        this.form = buildFormFromSource(val)
        this.bootstrapFromSource()
      },
    },
    'form.aiproxy_routing_id' (val, oldVal) {
      if (val === oldVal) return
      const isInitialEditFill = this.editMode && !oldVal
      if (!val) {
        this.selectedRouting = null
        this.routingExtraOpts = []
        this.form.model = undefined
        this.clientModelOptions = []
        return
      }
      this.ensureRoutingExtraOpt(val)
      if (isInitialEditFill) return
      this.form.model = undefined
      this.clientModelOptions = []
      this.loadClientModels(val)
    },
    'form.virtual_key_id' (val, oldVal) {
      if (val === oldVal) return
      if (!val) {
        this.selectedVirtualKey = null
        this.virtualKeyPolicyLoaded = false
        this.form.aiproxy_routing_id = undefined
        this.routingExtraOpts = []
        this.selectedRouting = null
      }
    },
  },
  created () {
    this.bootstrapFromSource()
  },
  methods: {
    async bootstrapFromSource () {
      const source = this.source || {}
      const routingId = this.form.aiproxy_routing_id
      const virtualKeyId = this.form.virtual_key_id
      if (routingId) {
        const routingFallback = routingRecordLabel({
          id: routingId,
          name: source.ai_routing_name || source.routing_name,
        })
        await this.ensureRoutingExtraOpt(routingId, routingFallback)
        await this.loadClientModels(routingId, { keepCurrent: true })
      }
      if (virtualKeyId) {
        const vkFallback = virtualKeyRecordLabel({
          id: virtualKeyId,
          name: source.virtual_key_name || source.aiproxy_virtual_key_name,
        })
        this.seedVirtualKeyExtraOpt({ id: virtualKeyId, name: vkFallback })
        this.form.virtual_key_id = virtualKeyId
        await this.ensureVirtualKeyExtraOpt(virtualKeyId, vkFallback)
      }
    },
    syncRoutingAfterVirtualKeyChange () {
      if (!this.form.virtual_key_id || !this.selectedVirtualKey) return
      if (this.virtualKeyAllowAllRoutes) return
      const allowed = new Set(this.virtualKeyAuthorizedRouteIds)
      const routingId = String(this.form.aiproxy_routing_id || '').trim()
      if (routingId && !allowed.has(routingId)) {
        this.form.aiproxy_routing_id = undefined
        this.selectedRouting = null
        this.routingExtraOpts = []
        this.form.model = undefined
        this.clientModelOptions = []
      }
      this.loadAuthorizedRoutingExtraOpts()
    },
    async loadAuthorizedRoutingExtraOpts () {
      if (this.virtualKeyAllowAllRoutes) return
      const ids = this.virtualKeyAuthorizedRouteIds
      if (!ids.length) {
        this.routingExtraOpts = []
        return
      }
      if (!this.routingAccess.listOk) {
        this.routingExtraOpts = ids.map(id => ({ id, name: id }))
        return
      }
      try {
        const manager = new Manager('ai_routings', 'v2')
        const res = await manager.list({
          params: {
            scope: getAiproxyResourceScope('ai_routings', this),
            enabled: true,
            limit: ids.length,
            filter: `id.in(${ids.map(id => `'${id}'`).join(',')})`,
          },
        })
        const body = (res && res.data) || {}
        const rows = (Array.isArray(body) ? body : (body.data || body.ai_routings || []))
          .filter(row => row && row.id)
        this.routingExtraOpts = rows.map(row => ({
          id: row.id,
          name: routingRecordLabel(row),
        }))
        ids.forEach(id => {
          if (!this.routingExtraOpts.some(item => item.id === id)) {
            this.routingExtraOpts.push({ id, name: id })
          }
        })
      } catch (e) {
        this.routingExtraOpts = ids.map(id => ({ id, name: id }))
      }
    },
    onRoutingItemSelected (item) {
      this.selectedRouting = item || null
      if (item?.id) this.ensureRoutingExtraOpt(item.id)
    },
    seedRoutingExtraOpt (record) {
      if (!record?.id) return
      const name = routingRecordLabel(record)
      this.routingExtraOpts = [{ id: record.id, name }]
      this.selectedRouting = { ...record, name: record.name || name }
    },
    seedVirtualKeyExtraOpt (record) {
      if (!record?.id) return
      const name = virtualKeyRecordLabel(record)
      this.virtualKeyExtraOpts = [{ id: record.id, name }]
      this.selectedVirtualKey = { ...record, name: record.name || name }
    },
    async applyCreatedRouting (record) {
      if (!record?.id) return
      this.seedRoutingExtraOpt(record)
      this.form.aiproxy_routing_id = record.id
      await this.ensureRoutingExtraOpt(record.id, routingRecordLabel(record))
      await this.loadClientModels(record.id)
    },
    async applyCreatedVirtualKey (record) {
      if (!record?.id) return
      this.seedVirtualKeyExtraOpt(record)
      this.form.virtual_key_id = record.id
      await this.ensureVirtualKeyExtraOpt(record.id, virtualKeyRecordLabel(record))
    },
    async ensureVirtualKeyExtraOpt (id, fallbackLabel) {
      const keyId = String(id || '').trim()
      if (!keyId) return
      if (keyId === String(this.form.virtual_key_id || '').trim()) {
        this.virtualKeyPolicyLoaded = false
      }
      const fallback = String(fallbackLabel || keyId).trim() || keyId
      if (!this.virtualKeyExtraOpts.some(o => o.id === keyId)) {
        this.virtualKeyExtraOpts = [{ id: keyId, name: fallback }]
      }
      if (!this.virtualKeyAccess.listOk) return
      try {
        const manager = new Manager('ai_virtual_keys', 'v2')
        const { data } = await manager.get({ id: keyId, params: getAiproxyVirtualKeySelectParams(this, {}) })
        if (data?.id) {
          this.virtualKeyExtraOpts = [{ id: data.id, name: data.name || data.generate_name || data.id }]
          this.selectedVirtualKey = {
            ...data,
            allow_all_routes: data.allow_all_routes === true,
            authorized_route_ids: normalizeRouteIds(data.authorized_route_ids || []),
          }
          this.virtualKeyPolicyLoaded = true
        }
      } catch (e) {
        if (!this.virtualKeyExtraOpts.some(o => o.id === keyId)) {
          this.virtualKeyExtraOpts = [{ id: keyId, name: fallback }]
        }
      }
      await this.syncRoutingAfterVirtualKeyChange()
    },
    async onVirtualKeyChange (id) {
      if (!id) {
        this.virtualKeyExtraOpts = []
        this.selectedVirtualKey = null
        this.virtualKeyPolicyLoaded = false
        return
      }
      await this.ensureVirtualKeyExtraOpt(id)
    },
    async ensureRoutingExtraOpt (routingId, fallbackLabel) {
      const id = String(routingId || '').trim()
      if (!id) return
      const fallback = String(fallbackLabel || id).trim() || id
      if (!this.routingExtraOpts.some(o => o.id === id)) {
        this.routingExtraOpts = [{ id, name: fallback }]
      }
      if (!this.routingAccess.listOk) return
      try {
        const manager = new Manager('ai_routings', 'v2')
        const { data } = await manager.get({ id, params: { scope: getAiproxyResourceScope('ai_routings', this) } })
        if (data?.id) {
          this.routingExtraOpts = [{ id: data.id, name: data.name || data.generate_name || data.model_key || data.id }]
          this.selectedRouting = data
        }
      } catch (e) {
        if (!this.routingExtraOpts.some(o => o.id === id)) {
          this.routingExtraOpts = [{ id, name: fallback }]
        }
      }
    },
    async loadClientModels (routingId, { keepCurrent = false } = {}) {
      const id = String(routingId || '').trim()
      if (!id) { this.clientModelOptions = []; return }
      this.modelOptionsLoading = true
      try {
        const { options } = await fetchRoutingClientModelOptions(id, {}, this)
        this.clientModelOptions = options || []
        const current = keepCurrent ? this.form.model : ''
        this.form.model = (current && this.clientModelOptions.some(o => o.id === current))
          ? current
          : (defaultClientModelOption(this.clientModelOptions) || undefined)
      } catch (e) {
        this.clientModelOptions = []
        this.form.model = undefined
      } finally {
        this.modelOptionsLoading = false
      }
    },
    async resolveModelForRouting (routingId) {
      const id = String(routingId || '').trim()
      if (!id) return ''
      const current = String(this.form.model || '').trim()
      if (current && this.clientModelOptions.some(opt => opt.id === current)) {
        return current
      }
      await this.loadClientModels(id, { keepCurrent: !!current })
      const model = String(this.form.model || '').trim()
      return model || defaultClientModelOption(this.clientModelOptions)
    },
    async validateAndBuild () {
      await validateModelForm(this.$refs.form)
      if (!this.selectedVirtualKey && this.form.virtual_key_id) await this.ensureVirtualKeyExtraOpt(this.form.virtual_key_id)
      const routingId = String(this.form.aiproxy_routing_id || '').trim()
      if (this.virtualKeyPolicyLoaded && !this.virtualKeyAllowAllRoutes) {
        const allowed = new Set(this.virtualKeyAuthorizedRouteIds)
        if (routingId && !allowed.has(routingId)) {
          this.$message.error(this.$t('ai.mcp.agent_routing_hint_limited', [this.virtualKeyAuthorizedRouteCount]))
          throw new Error('routing not authorized for virtual key')
        }
      }
      const model = await this.resolveModelForRouting(routingId)
      if (!model) {
        this.$message.error(this.$t('ai.mcp.aiproxy_model_resolve_failed'))
        throw new Error('model resolve failed')
      }
      this.form.model = model
      const llmUrl = await resolveAiproxyOpenAIBaseUrl(this, { routingId })
      if (!llmUrl) {
        this.$message.error(this.$t('ai.mcp.aiproxy_endpoint_resolve_failed'))
        throw new Error('resolve endpoint failed')
      }
      return {
        llm_driver: 'openai',
        llm_url: llmUrl,
        model,
        aiproxy_routing_id: routingId,
        aiproxy_virtual_key_id: String(this.form.virtual_key_id || '').trim(),
      }
    },
  },
}
</script>

<style lang="less" scoped>
.mcp-config-form ::v-deep .ant-form-item {
  margin-bottom: 24px;
}

.mcp-config-form ::v-deep .ant-form-item-label {
  label {
    font-weight: 500;
  }
}

.mcp-config-form ::v-deep .ant-form-item:last-child {
  margin-bottom: 0;
}
</style>
