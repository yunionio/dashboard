<template>
  <base-dialog :width="1000" @cancel="cancelDialog">
    <div slot="header">{{ $t('aice.llm_deployment.launch_config.title') }}</div>
    <div slot="body">
      <a-spin :spinning="loading">
        <div class="text-color-help mb-2">{{ $t('aice.llm_deployment.launch_config.help') }}</div>
        <a-alert v-if="loadError" type="error" show-icon :message="loadError" class="mb-2" />
        <llm-launch-preview
          v-if="deployment"
          v-model="launchParameters"
          :backend-envs.sync="launchEnvs"
          :payload="launchPreviewPayload" />
        <div v-if="deployment" class="mt-3">
          <a-checkbox v-model="restartInstances">
            {{ $t('aice.llm_deployment.launch_config.restart_after_save') }}
          </a-checkbox>
          <div class="text-color-help mt-1">
            {{ $t('aice.llm_deployment.launch_config.restart_after_save_hint') }}
          </div>
        </div>
      </a-spin>
    </div>
    <div slot="footer">
      <form-actions
        :loading="saving"
        :ok-disabled="loading || !!loadError || !deployment"
        :ok-text="$t('aice.llm_deployment.launch_config.save')"
        @ok="handleConfirm"
        @cancel="cancelDialog" />
    </div>
  </base-dialog>
</template>

<script>
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import LlmLaunchPreview from '@Ai/components/LlmLaunchPreview'

function normalizeParameters (rows) {
  if (!Array.isArray(rows)) return []
  return rows.map(item => String(item || '').trim()).filter(Boolean)
}

function normalizeEnvs (rows) {
  if (!Array.isArray(rows)) return []
  return rows
    .map(item => ({
      key: String(item?.key || '').trim(),
      value: item?.value == null ? '' : String(item.value),
    }))
    .filter(item => item.key)
}

export default {
  name: 'LlmDeploymentLaunchConfigDialog',
  components: { LlmLaunchPreview },
  mixins: [DialogMixin, WindowsMixin],
  data () {
    return {
      loading: false,
      saving: false,
      loadError: '',
      deployment: null,
      launchParameters: [],
      launchEnvs: [],
      initialParametersSignature: '',
      initialEnvsSignature: '',
      restartInstances: true,
    }
  },
  computed: {
    launchPreviewPayload () {
      const dep = this.deployment
      if (!dep) return {}
      return {
        llm_deployment_id: dep.id,
        llm_sku_id: dep.llm_sku_id || dep.llm_sku,
        backend_parameters: this.launchParameters,
        backend_envs: this.launchEnvs,
      }
    },
  },
  created () {
    this.loadDeployment()
  },
  methods: {
    applyDeployment (dep) {
      this.deployment = dep
      this.launchParameters = normalizeParameters(dep?.backend_parameters)
      this.launchEnvs = normalizeEnvs(dep?.backend_envs)
      this.initialParametersSignature = JSON.stringify(this.launchParameters)
      this.initialEnvsSignature = JSON.stringify(this.launchEnvs)
    },
    async loadDeployment () {
      const row = (this.params?.data || [])[0]
      if (!row?.id) {
        this.loadError = this.$t('aice.llm_deployment.launch_config.no_deployment')
        return
      }
      this.loading = true
      this.loadError = ''
      try {
        const manager = new this.$Manager('llm_deployments')
        const { data } = await manager.get({ id: row.id, params: { details: true } })
        this.applyDeployment(data || row)
      } catch (error) {
        if (row.llm_sku_id) {
          this.applyDeployment(row)
        } else {
          this.loadError = error?.response?.data?.error?.message || error?.message || this.$t('aice.llm_deployment.launch_config.load_failed')
        }
      } finally {
        this.loading = false
      }
    },
    async handleConfirm () {
      if (!this.deployment) return
      this.saving = true
      try {
        const data = { restart_instances: !!this.restartInstances }
        if (JSON.stringify(this.launchParameters || []) !== this.initialParametersSignature) {
          data.backend_parameters = this.launchParameters || []
        }
        if (JSON.stringify(this.launchEnvs || []) !== this.initialEnvsSignature) {
          data.backend_envs = this.launchEnvs || []
        }
        await this.params.onManager('update', {
          id: this.deployment.id,
          managerArgs: { data },
        })
        this.$message.success(this.$t('common.success'))
        this.cancelDialog()
      } catch (error) {
        throw error
      } finally {
        this.saving = false
      }
    },
  },
}
</script>
