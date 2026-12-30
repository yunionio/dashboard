<template>
  <div>
    <page-header :title="$t('aice.llm_deployment_create')" />
    <page-body needMarginBottom>
      <a-form
        :form="form.fc"
        :label-col="{ span: 4 }"
        :wrapper-col="{ span: 16 }"
        class="mt-4">
        <a-form-item :label="$t('common.name')">
          <a-input v-decorator="decorators.name" :placeholder="$t('validator.llmResourceName')" />
          <template v-slot:extra>
            <name-repeated res="llm_deployments" :name="form.fd.name" />
          </template>
        </a-form-item>

        <a-form-item :label="$t('aice.llm_sku')">
          <llm-sku-select
            v-decorator="decorators.llm_sku_id"
            :params="skuParams"
            :select-props="{
              placeholder: $t('common.tips.select', [$t('aice.llm_sku')]),
            }"
            @change="handleSkuChange" />
        </a-form-item>

        <a-form-item
          v-if="showPreferHosts"
          :label="$t('aice.local_path_import.prefer_hosts')"
          :extra="isLocalPathSku ? $t('aice.local_path_import.prefer_hosts_deploy_hint') : $t('aice.llm_deployment.prefer_hosts_distributed_hint')">
          <base-select
            v-decorator="decorators.prefer_hosts"
            resource="hosts"
            :params="localPathHostParams"
            :select-props="{
              mode: 'multiple',
              placeholder: $t('common.tips.select', [$t('dictionary.host')]),
            }" />
        </a-form-item>

        <a-divider orientation="left">{{ $t('aice.llm_deployment.create.deployment') }}</a-divider>

        <a-form-item :label="$t('compute.text_104')" class="mb-0">
          <server-network
            :form="form"
            :decorator="decorators.network"
            :network-list-params="networkParams"
            :schedtag-params="resourcesParams.schedtag"
            :network-resource-mapper="networkResourceMapper"
            :hiddenNetworkOptions="['schedtag']"
            defaultNetworkType="default"
            :hiddenAdd="true"
            :isDialog="true" />
        </a-form-item>

        <a-form-item :label="$t('aice.llm_deployment.pd.placement')">
          <a-radio-group v-decorator="decorators.placement_mode">
            <a-radio-button value="auto">{{ $t('aice.llm_deployment.pd.placement.auto') }}</a-radio-button>
            <a-radio-button value="manual">{{ $t('aice.llm_deployment.pd.placement.manual') }}</a-radio-button>
          </a-radio-group>
        </a-form-item>
        <a-form-item v-if="!manualPlacement" :label="$t('aice.llm_deployment.placement_strategy')">
          <a-select v-decorator="decorators.placement_strategy">
            <a-select-option value="spread">{{ $t('aice.llm_deployment.placement_strategy.spread') }}</a-select-option>
            <a-select-option value="binpack">{{ $t('aice.llm_deployment.placement_strategy.binpack') }}</a-select-option>
          </a-select>
        </a-form-item>

        <a-form-item :label="$t('aice.llm_deployment.mode')" class="mb-0">
          <a-tabs :activeKey="deployMode" type="card" @change="handleDeployModeChange">
            <a-tab-pane key="standard" :tab="$t('aice.llm_deployment.mode.standard')">
              <div class="text-color-help mt-2">{{ $t('aice.llm_deployment.mode.standard_hint') }}</div>
              <manual-placement-fields
                v-if="manualPlacement"
                class="mt-3"
                v-model="manualUnits" />
            </a-tab-pane>
            <a-tab-pane
              key="distributed"
              :tab="$t('aice.llm_deployment.distributed_inference')"
              :disabled="distributedTabDisabled"
              forceRender>
              <div class="text-color-help mt-2 mb-3">{{ deployModeHint }}</div>
              <a-form-item :label="$t('aice.llm_deployment.parallel_mode')" :extra="parallelModeHint">
                <a-select v-decorator="decorators.parallel_mode" @change="handleParallelModeChange">
                  <a-select-option
                    v-for="opt in parallelModeOptions"
                    :key="opt.value"
                    :value="opt.value"
                    :disabled="opt.disabled"
                    :title="opt.disabled ? opt.disabledReason : opt.hint">
                    {{ opt.label }}
                    <span v-if="opt.disabled" class="text-color-help">({{ opt.disabledReason }})</span>
                  </a-select-option>
                </a-select>
              </a-form-item>
              <a-form-item :label="$t('aice.llm_deployment.nnodes')" :extra="$t('aice.llm_deployment.nnodes_hint')">
                <a-input-number
                  v-decorator="decorators.nnodes"
                  :min="2"
                  :precision="0"
                  :placeholder="$t('aice.llm_deployment.nnodes_auto')" />
              </a-form-item>
              <a-form-item v-if="pipelineParallelVisible" :label="$t('aice.llm_deployment.pipeline_parallel_size')" :extra="$t('aice.llm_deployment.pipeline_parallel_size_hint')">
                <a-input-number
                  v-decorator="decorators.pipeline_parallel_size"
                  :min="1"
                  :precision="0"
                  :placeholder="$t('aice.llm_deployment.pipeline_parallel_size_auto')" />
              </a-form-item>
              <manual-placement-fields
                v-if="manualPlacement && deployMode === 'distributed'"
                v-model="manualUnits"
                :distributed="true"
                :nnodes="Number(form.fd.nnodes) || 0" />
              <a-form-item class="mb-0">
                <topology-preview-card
                  :sku-manager="skuManager"
                  :sku-id="form.fd.llm_sku_id"
                  :sku-detail="selectedSkuDetail"
                  :distributed-inference="true"
                  :parallel-mode="form.fd.parallel_mode"
                  :nnodes="form.fd.nnodes"
                  :pipeline-parallel-size="form.fd.pipeline_parallel_size"
                  :placement-strategy="form.fd.placement_strategy"
                  :prefer-hosts="form.fd.prefer_hosts" />
              </a-form-item>
            </a-tab-pane>
            <a-tab-pane
              key="pd"
              :tab="$t('aice.llm_deployment.pd')"
              :disabled="pdTabDisabled"
              forceRender>
              <pd-disaggregation-section
                class="mt-2"
                v-model="pdForm"
                :llm-type="selectedSkuDetail && selectedSkuDetail.llm_type"
                :show-switch="false"
                :manual="manualPlacement" />
            </a-tab-pane>
          </a-tabs>
        </a-form-item>

        <a-divider orientation="left">{{ $t('aice.llm_deployment.extended_kv_cache') }}</a-divider>
        <extended-kv-cache-section
          v-model="extendedKvForm"
          :llm-type="selectedSkuDetail && selectedSkuDetail.llm_type" />
      </a-form>
      <llm-launch-preview
        v-model="launchPreviewParameters"
        :backend-envs.sync="launchPreviewEnvs"
        :payload="launchPreviewPayload"
        class="mt-4" />
    </page-body>
    <page-footer>
      <template v-slot:right>
        <form-actions :loading="loading" :ok-text="$t('common.create')" :cancel-text="$t('common.cancel')" @ok="handleSubmit" @cancel="handleCancel" />
        <side-errors
          :error-title="$t('aice.llm_deployment.create.schedulable_check.title')"
          :errors="errors"
          @update:errors="errors = {}" />
      </template>
    </page-footer>
  </div>
</template>

<script>
import * as R from 'ramda'
import ServerNetwork from '@Compute/sections/ServerNetwork'
import { NETWORK_OPTIONS_MAP } from '@Compute/constants'
import LlmSkuSelect from '@Ai/sections/LlmSkuSelect'
import { normalizePreferHosts } from '@Ai/utils/localPathImport'
import { checkSkuSchedulable, getSchedulableCheckErrors } from '@Ai/utils/skuSchedulableCheck'
import NameRepeated from '@/sections/NameRepeated'
import SideErrors from '@/sections/SideErrors'
import { Manager } from '@/utils/manager'
import { uuid } from '@/utils/utils'
import validateForm from '@/utils/validate'
import LlmLaunchPreview from '@Ai/components/LlmLaunchPreview'
import TopologyPreviewCard from '../components/TopologyPreviewCard'
import PdDisaggregationSection from '../components/PdDisaggregationSection'
import ExtendedKvCacheSection from '../components/ExtendedKvCacheSection'
import ManualPlacementFields from '../components/ManualPlacementFields'
import { createDefaultPdForm, buildPdConfigPayload, buildManualUnitsPayload, blankManualUnit, isPdSupportedBackend } from '../utils/pdConfig'
import { createDefaultExtendedKvForm, buildExtendedKvCachePayload } from '../utils/extendedKvCache'
import { getParallelModeOptions, PARALLEL_MODES } from '../utils/topology'

export default {
  name: 'LlmDeploymentCreate',
  components: { LlmSkuSelect, ServerNetwork, NameRepeated, SideErrors, TopologyPreviewCard, PdDisaggregationSection, ExtendedKvCacheSection, ManualPlacementFields, LlmLaunchPreview },
  provide () {
    return {
      form: this.form,
    }
  },
  data () {
    return {
      loading: false,
      selectedSkuDetail: null,
      // standard | distributed | pd — exclusive mode via tabs
      deployMode: 'standard',
      pdForm: createDefaultPdForm(),
      extendedKvForm: createDefaultExtendedKvForm(),
      manualUnits: [blankManualUnit()],
      launchPreviewParameters: [],
      launchPreviewEnvs: [],
      errors: {},
      form: {
        fc: this.$form.createForm(this, {
          onValuesChange: (props, values) => {
            Object.keys(values).forEach((key) => {
              this.$set(this.form.fd, key, values[key])
            })
          },
        }),
        fd: {},
        fi: {
          networkList: [],
          capability: { max_nic_count: 8 },
        },
      },
      decorators: {
        name: ['name', {
          validateTrigger: 'blur',
          validateFirst: true,
          rules: [
            { required: true, message: this.$t('common.tips.input', [this.$t('common.name')]) },
            { validator: this.$validate('llmResourceName') },
          ],
        }],
        llm_sku_id: ['llm_sku_id', {
          rules: [{ required: true, message: this.$t('common.tips.select', [this.$t('aice.llm_sku')]) }],
        }],
        prefer_hosts: [
          'prefer_hosts',
          {
            initialValue: [],
            rules: [
              {
                validator: (rule, value, callback) => {
                  if (!this.showPreferHosts) {
                    callback()
                    return
                  }
                  // local_path models require a host whitelist; for distributed
                  // inference the list is an optional placement hint.
                  if (!this.isLocalPathSku) {
                    callback()
                    return
                  }
                  const hosts = normalizePreferHosts(value)
                  if (hosts.length === 0) {
                    callback(this.$t('aice.local_path_import.prefer_hosts_required'))
                    return
                  }
                  callback()
                },
              },
            ],
          },
        ],
        parallel_mode: ['parallel_mode', {
          initialValue: PARALLEL_MODES.PP,
        }],
        placement_mode: ['placement_mode', {
          initialValue: 'auto',
        }],
        placement_strategy: ['placement_strategy', {
          initialValue: 'spread',
        }],
        nnodes: ['nnodes'],
        pipeline_parallel_size: ['pipeline_parallel_size'],
        network: {
          networkType: ['networkType', { initialValue: NETWORK_OPTIONS_MAP.default.key }],
          networkConfig: {
            vpcs: i => [`vpcs[${i}]`, {
              validateTrigger: ['change', 'blur'],
              rules: [{ required: true, message: this.$t('compute.text_194') }],
            }],
            networks: i => [`networks[${i}]`, {
              validateTrigger: ['change', 'blur'],
              rules: [{ required: true, message: this.$t('compute.text_217') }],
            }],
            ips: () => [`networkIps[${uuid()}]`, {
              validateFirst: true,
              validateTrigger: ['blur', 'change'],
              rules: [{ validator: validateForm('IPv4') }],
            }],
            macs: () => [`networkMacs[${uuid()}]`, {
              validateFirst: true,
              validateTrigger: ['blur', 'change'],
              rules: [{ validator: validateForm('mac') }],
            }],
          },
          networkSchedtag: {
            schedtags: i => [`networkSchedtags[${i}]`, {
              validateTrigger: ['change', 'blur'],
              rules: [{ required: true, message: this.$t('compute.text_123') }],
            }],
            policys: i => [`networkPolicys[${i}]`, {
              validateTrigger: ['blur', 'change'],
              rules: [{ required: true, message: this.$t('common_256') }],
            }],
          },
        },
      },
      manager: new Manager('llm_deployments'),
      skuManager: new Manager('llm_skus'),
    }
  },
  computed: {
    launchPreviewPayload () {
      const skuId = this.form.fd.llm_sku_id || this.selectedSkuDetail?.id
      if (!skuId) return {}
      const values = {
        ...this.form.fc.getFieldsValue(),
        ...this.form.fd,
        llm_sku_id: skuId,
      }
      try {
        const payload = this.buildPayload(values)
        payload.llm_sku_id = skuId
        return payload
      } catch (e) {
        return {
          llm_sku_id: skuId,
          backend_parameters: this.launchPreviewParameters,
          backend_envs: this.launchPreviewEnvs,
        }
      }
    },
    isLocalPathSku () {
      return this.selectedSkuDetail?.source === 'local_path'
    },
    distributedOn () {
      return this.deployMode === 'distributed'
    },
    manualPlacement () {
      return this.form.fd.placement_mode === 'manual'
    },
    pdEnabled () {
      return this.deployMode === 'pd' && isPdSupportedBackend(this.selectedSkuDetail?.llm_type)
    },
    distributedSupported () {
      const llmType = this.selectedSkuDetail?.llm_type
      return llmType === 'vllm' || llmType === 'sglang'
    },
    pdSupported () {
      return isPdSupportedBackend(this.selectedSkuDetail?.llm_type)
    },
    // Disable advanced tabs only after a SKU is chosen and known unsupported.
    distributedTabDisabled () {
      return !!this.selectedSkuDetail && !this.distributedSupported
    },
    pdTabDisabled () {
      return !!this.selectedSkuDetail && !this.pdSupported
    },
    deployModeHint () {
      if (this.deployMode === 'distributed') {
        if (this.distributedTabDisabled) {
          return this.$t('aice.llm_deployment.distributed_inference_unsupported')
        }
        return this.$t('aice.llm_deployment.distributed_inference_hint')
      }
      if (this.deployMode === 'pd') {
        if (this.pdTabDisabled) {
          return this.$t('aice.llm_deployment.pd_unsupported')
        }
        return this.$t('aice.llm_deployment.pd_hint')
      }
      return this.$t('aice.llm_deployment.mode.standard_hint')
    },
    parallelModeOptions () {
      return getParallelModeOptions(this.selectedSkuDetail?.llm_type)
    },
    parallelModeHint () {
      const mode = this.form.fd.parallel_mode || PARALLEL_MODES.PP
      const opt = this.parallelModeOptions.find(o => o.value === mode)
      return opt?.hint || ''
    },
    pipelineParallelVisible () {
      const mode = this.form.fd.parallel_mode || PARALLEL_MODES.PP
      return this.distributedOn && mode === PARALLEL_MODES.PP
    },
    showPreferHosts () {
      return this.isLocalPathSku || this.distributedOn
    },
    localPathHostParams () {
      return {
        limit: 20,
        scope: this.$store.getters.scope,
        host_status: 'online',
        host_type: 'container',
      }
    },
    skuParams () {
      return {
        scope: this.$store.getters.scope,
        details: true,
        limit: 20,
        filter: [
          'status.equals(ready)',
          'llm_type.in(vllm,ollama,sglang)',
        ],
      }
    },
    networkParams () {
      return {
        scope: this.$store.getters.scope,
        limit: 20,
        usable: true,
        host_type: 'container',
        filter: 'server_type.in(guest,hostlocal)',
      }
    },
    resourcesParams () {
      return {
        schedtag: {
          limit: 1024,
          filter: ['resource_type.equals(networks)'],
        },
      }
    },
  },
  created () {
    const skuId = this.$route.query.from_sku
    if (skuId) {
      this.applyFromSku(skuId)
    }
  },
  methods: {
    async loadSkuDetail (skuId) {
      if (!skuId) {
        this.selectedSkuDetail = null
        this.form.fc.setFieldsValue({ prefer_hosts: [] })
        return
      }
      try {
        const { data } = await this.skuManager.get({ id: skuId })
        this.selectedSkuDetail = data
        const llmType = data?.llm_type
        const distOk = llmType === 'vllm' || llmType === 'sglang'
        const pdOk = isPdSupportedBackend(llmType)
        // Fall back to standard when the current tab is unsupported for this SKU.
        if ((this.deployMode === 'distributed' && !distOk) || (this.deployMode === 'pd' && !pdOk)) {
          this.applyDeployMode('standard')
        } else if (this.deployMode === 'pd' && pdOk) {
          this.pdForm = { ...createDefaultPdForm(), ...this.pdForm, enabled: true }
        }
        if (data?.source === 'local_path') {
          const hosts = normalizePreferHosts(data.prefer_hosts)
          this.$nextTick(() => {
            this.form.fc.setFieldsValue({ prefer_hosts: hosts })
          })
        } else {
          this.form.fc.setFieldsValue({ prefer_hosts: [] })
        }
      } catch (error) {
        this.selectedSkuDetail = null
        throw error
      }
    },
    handleSkuChange (skuId) {
      this.errors = {}
      this.launchPreviewParameters = []
      this.launchPreviewEnvs = []
      this.loadSkuDetail(skuId)
    },
    handleDeployModeChange (mode) {
      if (mode === 'distributed' && this.distributedTabDisabled) return
      if (mode === 'pd' && this.pdTabDisabled) return
      this.applyDeployMode(mode)
    },
    applyDeployMode (mode) {
      this.deployMode = mode
      if (mode === 'distributed') {
        this.pdForm = createDefaultPdForm()
        return
      }
      if (mode === 'pd') {
        this.clearDistributedFields()
        this.pdForm = { ...createDefaultPdForm(), ...this.pdForm, enabled: true }
        return
      }
      // standard
      this.clearDistributedFields()
      this.pdForm = createDefaultPdForm()
    },
    clearDistributedFields () {
      this.form.fc.setFieldsValue({
        nnodes: null,
        parallel_mode: PARALLEL_MODES.PP,
        pipeline_parallel_size: null,
      })
      this.$set(this.form.fd, 'nnodes', null)
      this.$set(this.form.fd, 'parallel_mode', PARALLEL_MODES.PP)
      this.$set(this.form.fd, 'pipeline_parallel_size', null)
    },
    // Pipeline parallelism is only configurable in PP mode; drop a stale pin
    // when the user switches to DP so it is never submitted.
    handleParallelModeChange (mode) {
      if (mode === PARALLEL_MODES.DP) {
        this.form.fc.setFieldsValue({ pipeline_parallel_size: null })
        this.$set(this.form.fd, 'pipeline_parallel_size', null)
      }
    },
    applyFromSku (skuId) {
      this.launchPreviewParameters = []
      this.launchPreviewEnvs = []
      this.$nextTick(() => {
        this.form.fc.setFieldsValue({ llm_sku_id: skuId })
        this.loadSkuDetail(skuId)
      })
    },
    networkResourceMapper (list) {
      return (list || []).filter(val => val.server_type === 'guest' || val.server_type === 'hostlocal')
    },
    genNetworks (values) {
      const networkType = this.form.fd.networkType
      if (networkType === NETWORK_OPTIONS_MAP.manual.key) {
        const ret = []
        R.forEachObjIndexed((value, key) => {
          const obj = { network: value }
          if (values.networkIps?.[key]) obj.address = values.networkIps[key]
          if (values.networkMacs?.[key]) obj.mac = values.networkMacs[key]
          ret.push(obj)
        }, values.networks || {})
        return ret
      }
      if (networkType === NETWORK_OPTIONS_MAP.schedtag.key) {
        const ret = []
        R.forEachObjIndexed((value, key) => {
          const obj = { id: value }
          const strategy = values.networkPolicys?.[key]
          if (strategy) obj.strategy = strategy
          ret.push({ schedtags: [obj] })
        }, values.networkSchedtags || {})
        return ret
      }
      return [{ exit: false }]
    },
    buildPayload (values) {
      const manual = values.placement_mode === 'manual'
      const pdConfig = this.pdEnabled
        ? buildPdConfigPayload({ ...this.pdForm, enabled: true, manual })
        : undefined
      const distributedInference = this.distributedOn && this.distributedSupported
      const payload = {
        name: values.name,
        llm_sku_id: values.llm_sku_id,
        // PD keeps deployment-level replicas at 1; role counts live in pd_config.
        replicas: 1,
        placement_mode: manual ? 'manual' : 'auto',
        placement_strategy: values.placement_strategy || 'spread',
        access_policy: 'authed',
        distributed_inference: distributedInference,
        nets: this.genNetworks(values),
      }
      if (manual && !this.pdEnabled) {
        payload.manual_units = buildManualUnitsPayload(this.manualUnits, {
          distributed: distributedInference,
          nnodes: values.nnodes,
        })
      }
      if (pdConfig) {
        payload.pd_config = pdConfig
      }
      const extendedKv = this.extendedKvForm && this.extendedKvForm.enabled
        ? buildExtendedKvCachePayload(this.extendedKvForm)
        : undefined
      if (extendedKv) {
        payload.extended_kv_cache = extendedKv
      }
      if (distributedInference && values.nnodes != null && Number(values.nnodes) > 0) {
        payload.nnodes = Number(values.nnodes)
      }
      const parallelMode = values.parallel_mode || PARALLEL_MODES.PP
      // Pipeline parallelism is only configurable in PP mode; omit it for DP.
      if (distributedInference && parallelMode === PARALLEL_MODES.PP && values.pipeline_parallel_size != null && Number(values.pipeline_parallel_size) > 0) {
        payload.pipeline_parallel_size = Number(values.pipeline_parallel_size)
      }
      if (distributedInference) {
        payload.parallel_mode = parallelMode
      }
      if (this.showPreferHosts) {
        const preferHosts = normalizePreferHosts(values.prefer_hosts)
        if (preferHosts.length > 0) {
          payload.prefer_hosts = preferHosts
        }
      }
      if (this.launchPreviewParameters && this.launchPreviewParameters.length > 0) {
        payload.backend_parameters = this.launchPreviewParameters
      }
      if (this.launchPreviewEnvs && this.launchPreviewEnvs.length > 0) {
        payload.backend_envs = this.launchPreviewEnvs
      }
      return payload
    },
    handleCancel () {
      this.$router.back()
    },
    async handleSubmit () {
      try {
        const values = await this.form.fc.validateFields()
        this.loading = true
        this.errors = {}
        const payload = this.buildPayload(values)
        if (payload.placement_mode !== 'manual') {
          const { data: check } = await checkSkuSchedulable(this.skuManager, values.llm_sku_id, {
            distributed_inference: !!payload.distributed_inference,
            parallel_mode: payload.parallel_mode || 'pp',
            prefer_hosts: payload.prefer_hosts || [],
            placement_strategy: payload.placement_strategy,
            nnodes: payload.nnodes || 0,
            pipeline_parallel_size: payload.pipeline_parallel_size || 0,
          })
          if (!check.schedulable) {
            this.errors = getSchedulableCheckErrors(check)
            return
          }
        }
        await this.manager.create({ data: payload })
        this.$message.success(this.$t('common.success'))
        this.$router.push({ name: 'LlmDeploymentList' })
      } catch (error) {
        this.loading = false
        throw error
      } finally {
        this.loading = false
      }
    },
  },
}
</script>
