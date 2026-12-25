<template>
  <div>
    <page-header :title="$t('aice.aiproxy.add_provider')" />
    <page-body needMarginBottom>
      <div class="provider-create-page">
        <template v-if="!completed">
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
            :label-col="{ span: 4 }"
            :wrapper-col="{ span: 16 }">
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

            <div class="d-flex align-items-center mb-2">
              <a-button :loading="testing" @click="testConnectivity">{{ $t('aice.aiproxy.test_connection') }}</a-button>
              <span class="text-color-help ml-3">{{ $t('aice.aiproxy.test_connection_hint') }}</span>
            </div>
            <a-alert
              v-if="connectivity.tested && connectivity.ok"
              type="success"
              show-icon
              class="mb-3"
              :message="$t('aice.aiproxy.test_connection_ok')">
              <template v-slot:description>
                {{ connectivitySummary }}
              </template>
            </a-alert>
            <a-alert
              v-if="connectivity.error"
              type="error"
              show-icon
              class="mb-3"
              :message="connectivity.error" />
            <a-alert
              v-if="!connectivity.tested && !connectivity.error"
              type="warning"
              show-icon
              class="mb-3"
              :message="$t('aice.aiproxy.connectivity_not_tested')" />

            <template v-if="connectivity.tested && connectivity.ok">
              <a-divider orientation="left">{{ $t('aice.aiproxy.wizard.select_models') }}</a-divider>
              <a-alert
                v-if="modelsSource === 'catalog'"
                type="info"
                show-icon
                class="mb-3"
                :message="$t('aice.aiproxy.connectivity_models_catalog_hint')" />
              <provider-model-picker
                v-model="selectedModelKeys"
                :models="availableModels"
                :scroll-y="280" />
              <p class="text-color-help mt-2">{{ $t('aice.aiproxy.wizard.no_default_select_hint') }}</p>
            </template>

            <p class="text-color-help mb-0">{{ $t('aice.aiproxy.provider_create_draft_hint') }}</p>
          </a-form-model>
        </template>

        <a-card v-else class="provider-create-done">
          <a-alert type="success" show-icon :message="$t('aice.aiproxy.wizard.done_title')" class="mb-3">
            <template v-slot:description>
              {{ $t('aice.aiproxy.wizard.done_provider', [createdProvider.name || form.generate_name]) }}
            </template>
          </a-alert>
          <p v-if="createdProvider.selectedCount" class="mb-3">
            {{ $t('aice.aiproxy.wizard.done_models', [createdProvider.selectedCount]) }}
          </p>
          <div class="d-flex flex-wrap">
            <a-button
              type="primary"
              class="mr-2"
              @click="goCreateRoute">
              {{ $t('aice.aiproxy.create_route') }}
            </a-button>
            <a-button @click="goProviderDetail()">
              {{ $t('aice.aiproxy.view_provider_detail') }}
            </a-button>
          </div>
        </a-card>
      </div>
    </page-body>
    <page-footer v-if="!completed">
      <template v-slot:left>
        <a-button @click="handleCancel">{{ $t('dialog.cancel') }}</a-button>
      </template>
      <template v-slot:right>
        <a-button type="primary" :loading="loading" @click="handleSubmit">{{ $t('aice.aiproxy.wizard.create_provider') }}</a-button>
      </template>
    </page-footer>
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
  hasCustomProtocolBaseURL,
  normalizeConnectivityModels,
  syncProviderModelSelection,
} from '@Ai/utils/aiproxyProviderCreate'
import { extractAiproxyError } from '@Ai/utils/aiproxyFormat'
import { enrichModelContextWindowSuggestions } from '@Ai/utils/aiproxyModelSuggestion'
import ProviderConnectionFields from '../components/ProviderConnectionFields'
import ProviderModelPicker from '../components/ProviderModelPicker'

export default {
  name: 'AiProviderCreate',
  components: { ProviderConnectionFields, ProviderModelPicker },
  data () {
    return {
      loading: false,
      testing: false,
      completed: false,
      submitError: '',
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
    isBuiltin () {
      return this.form.provider_type !== 'custom'
    },
    connectivitySummary () {
      const count = this.connectivity.models.length
      if (this.connectivity.modelsSource === 'catalog') {
        return this.$t('aice.aiproxy.connectivity_models_catalog_found', [count])
      }
      return this.$t('aice.aiproxy.connectivity_models_found', [count])
    },
  },
  methods: {
    handleCancel () {
      this.$router.push('/ai-provider')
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
      const built = this.buildTestConnectivityPayload()
      if (built.error) {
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
      this.connectivity = { tested: false, ok: false, modelsSource: '', models: [], error: '' }
      try {
        const res = await new Manager('ai_providers').performClassAction({
          action: 'test-connectivity',
          data: built.data,
          timeout: 65000,
        })
        const raw = (res && res.data) || {}
        const body = raw.ai_provider || raw.ai_providers || raw
        const models = await enrichModelContextWindowSuggestions(
          normalizeConnectivityModels(body.models || [], body.models_source || ''),
          { vm: this },
        )
        this.modelsSource = body.models_source || ''
        this.applyConnectivityModels(models)
        this.connectivity = {
          tested: true,
          ok: true,
          modelsSource: this.modelsSource,
          models,
          error: '',
        }
      } catch (e) {
        this.connectivity = {
          tested: true,
          ok: false,
          modelsSource: '',
          models: [],
          error: extractAiproxyError(e) || this.$t('aice.aiproxy.test_connection_failed'),
        }
        this.clearConnectivityModels()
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
        this.createdProvider = {
          id: providerId,
          name: created.name || this.form.generate_name,
          modelIds,
          selectedCount: modelSpecs.length,
        }
        this.completed = true
      } catch (e) {
        const message = extractAiproxyError(e) || this.$t('aice.aiproxy.provider_create_verify_failed')
        this.submitError = message
        this.$message.error(message)
      } finally {
        this.loading = false
      }
    },
    goCreateRoute () {
      if (!this.createdProvider.id) return
      this.$router.push({
        name: 'AiRoutingCreate',
        query: {
          provider_id: this.createdProvider.id,
          model_ids: this.createdProvider.modelIds.join(','),
        },
      })
    },
    goProviderDetail (tab = '') {
      if (!this.createdProvider.id) return
      const query = { id: this.createdProvider.id }
      if (tab) query.tab = tab
      this.$router.push({ name: 'AiProviderList', query })
    },
  },
}
</script>

<style lang="less" scoped>
.provider-create-page {
  max-width: 1080px;
}
.provider-create-done {
  max-width: 780px;
}
</style>
