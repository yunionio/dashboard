<template>
  <div class="provider-create-wizard bootstrap-panel-form" :class="{ 'provider-create-wizard--compact': compact }">
    <div v-if="showWizardBody">
      <a-steps :current="currentStep" size="small" class="mb-4">
        <a-step :title="$t('aice.aiproxy.wizard.step_connection')" />
        <a-step :title="$t('aice.aiproxy.wizard.select_models')" />
      </a-steps>
      <a-alert
        v-if="submitError"
        type="error"
        show-icon
        class="mb-3"
        :message="submitError" />
      <a-form-model
        ref="form"
        :model="form"
        :rules="rules"
        :label-col="formLabelCol"
        :wrapper-col="formWrapperCol">
        <div v-show="currentStep === 0" class="provider-create-connection-step">
          <a-divider orientation="left">{{ $t('aice.aiproxy.wizard.step_connection') }}</a-divider>
          <provider-connection-fields :form="form" />

          <a-divider orientation="left">{{ $t('aice.aiproxy.initial_credential') }}</a-divider>
          <a-alert
            type="info"
            show-icon
            class="mb-3"
            :message="$t('aice.aiproxy.initial_credential_hint')" />
          <a-form-model-item :label="$t('aice.aiproxy.credential_name')">
            <a-input v-model="form.key_name" :placeholder="$t('aice.aiproxy.credential_name_default')" />
          </a-form-model-item>
          <a-form-model-item :label="$t('aice.aiproxy.secret')" prop="secret">
            <a-input-password v-model="form.secret" />
          </a-form-model-item>
          <a-alert
            v-if="connectivity.error"
            type="error"
            show-icon
            class="mb-3"
            :message="connectivity.error" />
          <p class="text-color-help mb-0">{{ $t('aice.aiproxy.test_connection_hint') }}</p>
        </div>

        <div v-if="currentStep === 1" class="provider-create-models-step">
          <a-alert
            type="success"
            show-icon
            class="mb-3"
            :message="$t('aice.aiproxy.test_connection_ok')">
            <template v-slot:description>
              {{ connectivitySummary }}
            </template>
          </a-alert>
          <a-descriptions size="small" :column="2" class="provider-create-connection-summary mb-3">
            <a-descriptions-item
              v-for="item in connectionSummaryItems"
              :key="item.label"
              :label="item.label">
              {{ item.value }}
            </a-descriptions-item>
          </a-descriptions>
          <a-button type="link" size="small" class="px-0 mb-2" @click="backToConnection">{{ $t('aice.aiproxy.wizard.edit_connection') }}</a-button>
          <a-alert
            v-if="modelsSource === 'catalog'"
            type="info"
            show-icon
            class="mb-3"
            :message="$t('aice.aiproxy.connectivity_models_catalog_hint')" />
          <provider-model-picker
            v-model="selectedModelKeys"
            :models="availableModels"
            :scroll-y="compact ? 240 : 280" />
          <p class="text-color-help mt-2 mb-0">{{ $t('aice.aiproxy.wizard.no_default_select_hint') }}</p>
        </div>
      </a-form-model>
    </div>

    <a-card v-else-if="showDoneCard" class="provider-create-done">
      <a-alert type="success" show-icon :message="$t('aice.aiproxy.wizard.done_title')" class="mb-3">
        <template v-slot:description>
          {{ $t('aice.aiproxy.wizard.done_provider', [createdProvider.name || form.generate_name]) }}
        </template>
      </a-alert>
      <p v-if="createdProvider.selectedCount" class="mb-3">
        {{ $t('aice.aiproxy.wizard.done_models', [createdProvider.selectedCount]) }}
      </p>
      <slot name="done-actions" :created-provider="createdProvider" />
    </a-card>
  </div>
</template>

<script>
import { validateModelForm } from '@/utils/validate'
import { Manager } from '@/utils/manager'
import { getAiproxyResourceScope } from '@Ai/constants/aiproxyResources'
import {
  buildProviderConnectionPayload,
  buildProviderCreatePayload,
  defaultProviderCreateForm,
  defaultProviderCredentialName,
  hasCustomProtocolBaseURL,
  normalizeConnectivityModels,
  syncProviderModelSelection,
} from '@Ai/utils/aiproxyProviderCreate'
import { extractAiproxyError } from '@Ai/utils/aiproxyFormat'
import { enrichModelContextWindowSuggestions } from '@Ai/utils/aiproxyModelSuggestion'
import ProviderConnectionFields from './ProviderConnectionFields'
import ProviderModelPicker from './ProviderModelPicker'

export default {
  name: 'ProviderCreateWizard',
  components: { ProviderConnectionFields, ProviderModelPicker },
  props: {
    compact: {
      type: Boolean,
      default: false,
    },
    /** 栈弹窗：创建成功后直接 emit，不展示完成页 */
    emitOnCreate: {
      type: Boolean,
      default: false,
    },
    showDoneCard: {
      type: Boolean,
      default: true,
    },
  },
  data () {
    return {
      loading: false,
      testing: false,
      completed: false,
      submitError: '',
      currentStep: 0,
      testedPayloadSignature: '',
      autoCredentialName: '',
      form: defaultProviderCreateForm(),
      availableModels: [],
      selectedModelKeys: [],
      modelsSource: '',
      connectivity: {
        tested: false,
        ok: false,
        modelsSource: '',
        models: [],
        error: '',
      },
      createdProvider: {
        id: '',
        name: '',
        modelIds: [],
        selectedCount: 0,
      },
      rules: {
        generate_name: [{ required: true, validator: this.$validate('resourceName') }],
        provider_key: [{ required: true, message: this.$t('common.tips.input', [this.$t('aice.aiproxy.provider_key')]) }],
        base_url: [{
          validator: (rule, value, callback) => {
            if (this.isBuiltin) return callback()
            if (!hasCustomProtocolBaseURL(this.form)) {
              return callback(new Error(this.$t('aice.aiproxy.custom_api_url_required')))
            }
            callback()
          },
          trigger: 'blur',
        }],
        secret: [{
          required: true,
          validator: (rule, value, callback) => {
            if (!String(value || '').trim()) {
              return callback(new Error(this.$t('aice.aiproxy.credential_secret_required')))
            }
            callback()
          },
          trigger: 'blur',
        }],
      },
    }
  },
  computed: {
    formLabelCol () {
      if (this.compact) {
        return { span: 4 }
      }
      return { md: { span: 6 }, xl: { span: 4 }, xxl: { span: 2 } }
    },
    formWrapperCol () {
      if (this.compact) {
        return { span: 20 }
      }
      return { md: { span: 18 }, xl: { span: 20 }, xxl: { span: 22 } }
    },
    showWizardBody () {
      return !(this.showDoneCard && this.completed)
    },
    isBuiltin () {
      return this.form.provider_type !== 'custom'
    },
    connectionSignature () {
      const built = this.buildTestConnectivityPayload()
      if (built.error) return `error:${built.error}`
      return JSON.stringify(built.data)
    },
    canProceedWithTestedConnection () {
      return Boolean(
        this.connectivity.tested &&
        this.connectivity.ok &&
        this.testedPayloadSignature &&
        this.connectionSignature === this.testedPayloadSignature,
      )
    },
    connectionSummaryItems () {
      const urls = this.isBuiltin
        ? [this.form.base_url]
        : [this.form.openai_base_url, this.form.anthropic_base_url, this.form.gemini_base_url]
      const apiUrl = urls.map(value => String(value || '').trim()).filter(Boolean).join(' / ') || '-'
      return [
        { label: this.$t('common.name'), value: this.form.generate_name || '-' },
        { label: this.$t('aice.aiproxy.provider_key'), value: this.form.provider_key || '-' },
        { label: this.$t('aice.aiproxy.api_url'), value: apiUrl },
        {
          label: this.$t('aice.aiproxy.credential_name'),
          value: this.form.key_name || defaultProviderCredentialName(this.form.generate_name) || '-',
        },
      ]
    },
    createDisabled () {
      return !this.connectivity.tested || !this.connectivity.ok || !this.selectedModelKeys.length
    },
    connectivitySummary () {
      const count = this.connectivity.models.length
      if (this.connectivity.modelsSource === 'catalog') {
        return this.$t('aice.aiproxy.connectivity_models_catalog_found', [count])
      }
      return this.$t('aice.aiproxy.connectivity_models_found', [count])
    },
  },
  watch: {
    'form.generate_name' (name) {
      const nextDefault = defaultProviderCredentialName(name)
      if (!this.form.key_name || this.form.key_name === this.autoCredentialName) {
        this.form.key_name = nextDefault
        this.autoCredentialName = nextDefault
      }
    },
    connectionSignature () {
      if (this.connectivity.tested || this.connectivity.error) {
        this.invalidateConnectivity()
        this.submitError = ''
      }
      if (this.currentStep !== 0) {
        this.setCurrentStep(0)
      }
    },
    currentStep (step) {
      this.$emit('step-change', step)
    },
    testing () {
      this.emitBusyChange()
    },
    loading () {
      this.emitBusyChange()
    },
    completed (val) {
      this.$emit('completed-change', val)
    },
    createDisabled () {
      this.emitFooterStateChange()
    },
    canProceedWithTestedConnection () {
      this.emitFooterStateChange()
    },
  },
  created () {
    this.$emit('step-change', this.currentStep)
    this.emitBusyChange()
  },
  methods: {
    emitBusyChange () {
      this.$emit('busy-change', { testing: this.testing, loading: this.loading })
    },
    emitFooterStateChange () {
      this.$emit('footer-state-change')
    },
    setCurrentStep (step) {
      this.currentStep = step
    },
    requestCancel () {
      this.$emit('cancel')
    },
    backToConnection () {
      this.setCurrentStep(0)
      this.submitError = ''
    },
    invalidateConnectivity () {
      this.connectivity = {
        tested: false,
        ok: false,
        modelsSource: '',
        models: [],
        error: '',
      }
      this.testedPayloadSignature = ''
      this.clearConnectivityModels()
    },
    async handleTestConnection () {
      if (this.canProceedWithTestedConnection) {
        this.setCurrentStep(1)
        return
      }
      try {
        await validateModelForm(this.$refs.form)
      } catch (e) {
        return
      }
      await this.testConnectivity()
    },
    buildTestConnectivityPayload () {
      const secret = String(this.form.secret || '').trim()
      if (!secret) return { error: 'aice.aiproxy.connectivity_secret_required' }
      const built = buildProviderConnectionPayload(this.form)
      if (built.error) {
        return { error: built.error }
      }
      const payload = built.payload
      return {
        data: {
          provider_key: payload.provider_key,
          secret,
          config: payload.config,
        },
      }
    },
    clearConnectivityModels () {
      this.availableModels = []
      this.selectedModelKeys = []
      this.modelsSource = ''
    },
    applyConnectivityModels (models) {
      this.availableModels = models
      this.selectedModelKeys = syncProviderModelSelection(this.selectedModelKeys, models)
    },
    async testConnectivity () {
      const requestSignature = this.connectionSignature
      const built = this.buildTestConnectivityPayload()
      if (built.error) {
        this.testedPayloadSignature = ''
        this.setCurrentStep(0)
        this.connectivity = {
          tested: false,
          ok: false,
          modelsSource: '',
          models: [],
          error: this.$t(built.error),
        }
        this.clearConnectivityModels()
        return
      }
      this.testing = true
      this.testedPayloadSignature = ''
      this.setCurrentStep(0)
      this.connectivity = { tested: false, ok: false, modelsSource: '', models: [], error: '' }
      try {
        const res = await new Manager('ai_providers').performClassAction({
          action: 'test-connectivity',
          data: built.data,
          timeout: 65000,
        })
        if (this.connectionSignature !== requestSignature) {
          return
        }
        const raw = (res && res.data) || {}
        const body = raw.ai_provider || raw.ai_providers || raw
        const models = await enrichModelContextWindowSuggestions(
          normalizeConnectivityModels(body.models || [], body.models_source || ''),
          { vm: this },
        )
        if (this.connectionSignature !== requestSignature) {
          return
        }
        this.modelsSource = body.models_source || ''
        this.applyConnectivityModels(models)
        this.testedPayloadSignature = requestSignature
        this.connectivity = {
          tested: true,
          ok: true,
          modelsSource: this.modelsSource,
          models,
          error: '',
        }
        this.setCurrentStep(1)
      } catch (e) {
        if (this.connectionSignature !== requestSignature) {
          return
        }
        this.connectivity = {
          tested: true,
          ok: false,
          modelsSource: '',
          models: [],
          error: extractAiproxyError(e) || this.$t('aice.aiproxy.test_connection_failed'),
        }
        this.clearConnectivityModels()
        this.setCurrentStep(0)
      } finally {
        this.testing = false
      }
    },
    selectedModelSpecs () {
      const wanted = new Set(this.selectedModelKeys)
      return this.availableModels.filter(item => wanted.has(item.model_key))
    },
    async listProviderChildren (managerName, scopeName, providerId) {
      if (!providerId) return []
      try {
        const manager = new Manager(managerName)
        const res = await manager.list({
          params: {
            scope: getAiproxyResourceScope(scopeName, this),
            ai_provider_id: providerId,
            details: true,
            limit: 500,
          },
        })
        const body = (res && res.data) || {}
        if (Array.isArray(body)) return body
        return body.data || body[managerName] || []
      } catch (e) {
        return []
      }
    },
    async loadCreatedModelIds (providerId) {
      if (!providerId || !this.selectedModelKeys.length) return []
      const rows = await this.listProviderChildren('ai_models', 'ai_models', providerId)
      const wanted = new Set(this.selectedModelKeys.map(key => String(key).toLowerCase()))
      return (rows || []).filter(row => wanted.has(String(row?.model_key || '').toLowerCase())).map(row => row.id).filter(Boolean)
    },
    async loadCreatedKeys (providerId) {
      if (!providerId) return []
      return this.listProviderChildren('ai_keys', 'ai_keys', providerId)
    },
    throwVerifyError () {
      throw new Error(this.$t('aice.aiproxy.provider_create_verify_failed'))
    },
    async verifyCreatedResources (providerId, created, expectedKeyCount, expectedModelCount) {
      let verifiedModelIds = null
      if (expectedKeyCount > 0) {
        const hasKeyCount = created.key_count !== undefined
        const hasUsableCount = created.usable_key_count !== undefined
        if (hasKeyCount && Number(created.key_count) < expectedKeyCount) {
          this.throwVerifyError()
        }
        if (hasUsableCount && Number(created.usable_key_count) <= 0) {
          this.throwVerifyError()
        }
        if (!hasKeyCount && !hasUsableCount) {
          const keys = await this.loadCreatedKeys(providerId)
          if (keys.length < expectedKeyCount) {
            this.throwVerifyError()
          }
        }
      }
      if (expectedModelCount > 0) {
        const hasModelCount = created.model_count !== undefined
        const hasEnabledModelCount = created.enabled_model_count !== undefined
        if (hasModelCount && Number(created.model_count) < expectedModelCount) {
          this.throwVerifyError()
        }
        if (hasEnabledModelCount && Number(created.enabled_model_count) <= 0) {
          this.throwVerifyError()
        }
        if (!hasModelCount && !hasEnabledModelCount) {
          verifiedModelIds = await this.loadCreatedModelIds(providerId)
          if (verifiedModelIds.length < expectedModelCount) {
            this.throwVerifyError()
          }
        }
      }
      return verifiedModelIds
    },
    async handleSubmit () {
      try {
        await validateModelForm(this.$refs.form)
      } catch (e) {
        return
      }
      const modelSpecs = this.selectedModelSpecs()
      const built = buildProviderCreatePayload(this.form, { models: modelSpecs })
      if (built.error) {
        this.$message.warning(this.$t(built.error))
        return
      }
      this.submitError = ''
      this.loading = true
      try {
        const res = await new Manager('ai_providers').create({ data: built.payload })
        const raw = (res && res.data) || {}
        const created = raw.ai_provider || raw
        const providerId = created.id || created.ai_provider_id || ''
        if (!providerId) {
          this.throwVerifyError()
        }
        const expectedKeyCount = built.payload.key ? 1 : 0
        const expectedModelCount = modelSpecs.length
        const verifiedModelIds = await this.verifyCreatedResources(
          providerId,
          created,
          expectedKeyCount,
          expectedModelCount,
        )
        const modelIds = verifiedModelIds || await this.loadCreatedModelIds(providerId)
        const result = {
          ...created,
          id: providerId,
          name: created.name || this.form.generate_name,
          modelIds,
          selectedCount: modelSpecs.length,
        }
        this.createdProvider = result
        if (this.emitOnCreate) {
          this.$emit('created', result)
          return result
        }
        this.completed = true
        return result
      } catch (e) {
        const message = extractAiproxyError(e) || this.$t('aice.aiproxy.provider_create_verify_failed')
        this.submitError = message
        this.$message.error(message)
      } finally {
        this.loading = false
      }
    },
    /** dialogViewStack / 弹窗底栏 */
    async submit () {
      if (this.currentStep === 0) {
        return this.handleTestConnection()
      }
      return this.handleSubmit()
    },
  },
}
</script>
