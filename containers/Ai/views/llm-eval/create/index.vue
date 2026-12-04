<template>
  <div>
    <page-header :title="$t('aice.llm_eval_create')" />
    <page-body needMarginBottom>
      <a-form-model
        ref="form"
        :model="form"
        :rules="rules"
        :label-col="{ span: 4 }"
        :wrapper-col="{ span: 16 }"
        class="mt-4">
        <a-form-model-item :label="$t('common.name')" prop="name">
          <a-input v-model="form.name" :placeholder="$t('validator.resourceName')" />
        </a-form-model-item>

        <a-form-model-item :label="$t('aice.llm_eval.target_type')">
          <a-radio-group v-model="form.target_type">
            <a-radio value="internal">{{ $t('aice.llm_eval.target.internal') }}</a-radio>
            <a-radio value="external">{{ $t('aice.llm_eval.target.external') }}</a-radio>
          </a-radio-group>
          <template v-slot:extra>{{ $t('aice.llm_eval.create.target_help') }}</template>
        </a-form-model-item>

        <a-form-model-item
          v-if="form.target_type === 'internal'"
          :label="$t('aice.llm_eval.deployment')"
          prop="llm_deployment_id">
          <base-select
            v-model="form.llm_deployment_id"
            resource="llm_deployments"
            version="v2"
            :params="deploymentParams"
            :mapper="deploymentMapper"
            :label-format="deploymentLabelFormat"
            filterable
            @change="handleDeploymentChange" />
        </a-form-model-item>

        <template v-else>
          <a-form-model-item :label="$t('aice.llm_eval.target_url')" prop="target_url">
            <a-input v-model="form.target_url" placeholder="http://host:8000/v1" />
            <template v-slot:extra>{{ $t('aice.llm_eval.create.target_url_help') }}</template>
          </a-form-model-item>
          <a-form-model-item :label="$t('aice.llm_eval.api_key')">
            <a-input v-model="form.api_key" type="password" autocomplete="new-password" />
          </a-form-model-item>
          <a-form-model-item :label="$t('aice.llm_eval.model')" prop="model">
            <a-row :gutter="8" type="flex">
              <a-col flex="auto">
                <a-select
                  v-model="form.model"
                  class="w-100"
                  show-search
                  allow-clear
                  :filter-option="false"
                  :placeholder="$t('aice.llm_eval.create.model_placeholder')"
                  @search="onModelSearch">
                  <a-select-option v-for="item in modelSelectOptions" :key="item" :value="item">
                    {{ item }}
                  </a-select-option>
                </a-select>
              </a-col>
              <a-col>
                <a-button :loading="modelsLoading" @click="loadModels">
                  {{ $t('aice.llm_eval.create.load_models') }}
                </a-button>
              </a-col>
            </a-row>
            <template v-slot:extra>{{ $t('aice.llm_eval.create.model_help') }}</template>
          </a-form-model-item>
          <a-form-model-item :label="$t('aice.llm_eval.network')" prop="network_id">
            <a-radio-group v-model="form.network_mode" @change="onNetworkModeChange">
              <a-radio value="auto">{{ $t('aice.llm_eval.create.network_mode.auto') }}</a-radio>
              <a-radio value="manual">{{ $t('aice.llm_eval.create.network_mode.manual') }}</a-radio>
            </a-radio-group>
            <base-select
              v-if="form.network_mode === 'manual'"
              v-model="form.network_id"
              class="mt-2"
              resource="networks"
              filterable
              :params="networkParams"
              :mapper="networkMapper"
              :label-format="networkLabelFormat"
              :select-props="{ placeholder: $t('common.tips.select', [$t('aice.llm_eval.network')]) }"
              @change="onNetworkChange" />
            <template v-slot:extra>{{ $t('aice.llm_eval.create.network_help') }}</template>
          </a-form-model-item>
        </template>

        <a-form-model-item :label="$t('aice.llm_eval.datasets')" prop="datasets">
          <div
            v-for="group in datasetGroups"
            :key="group.capability"
            class="eval-dataset-group">
            <div class="eval-dataset-group__title">
              {{ $t(`aice.llm_eval.capability.${group.capability}`) }}
            </div>
            <div class="eval-dataset-group__grid">
              <a-tooltip
                v-for="item in group.items"
                :key="item.id"
                placement="topLeft"
                :title="$t(`aice.llm_eval.dataset.${item.id}.desc`)">
                <div
                  class="eval-dataset-tile"
                  :class="{ 'is-checked': form.datasets.includes(item.id) }"
                  @click="toggleDataset(item.id, !form.datasets.includes(item.id))">
                  <a-checkbox
                    :checked="form.datasets.includes(item.id)"
                    @click.stop
                    @change="e => toggleDataset(item.id, e.target.checked)" />
                  <div class="eval-dataset-tile__body">
                    <div class="eval-dataset-tile__name">
                      {{ $t(`aice.llm_eval.dataset.${item.id}`) }}
                    </div>
                    <div class="eval-dataset-tile__desc">
                      {{ $t(`aice.llm_eval.dataset.${item.id}.desc`) }}
                    </div>
                  </div>
                </div>
              </a-tooltip>
            </div>
          </div>
          <template v-slot:extra>{{ $t('aice.llm_eval.create.datasets_help') }}</template>
        </a-form-model-item>

        <a-form-model-item :label="$t('aice.llm_eval.create.mode')" prop="eval_mode">
          <a-radio-group v-model="form.eval_mode">
            <a-radio-button value="smoke">{{ $t('aice.llm_eval.create.mode.smoke') }}</a-radio-button>
            <a-radio-button value="sample">{{ $t('aice.llm_eval.create.mode.sample') }}</a-radio-button>
            <a-radio-button value="full">{{ $t('aice.llm_eval.create.mode.full') }}</a-radio-button>
            <a-radio-button value="custom">{{ $t('aice.llm_eval.create.mode.custom') }}</a-radio-button>
          </a-radio-group>
          <template v-slot:extra>{{ modeHelp }}</template>
        </a-form-model-item>
        <a-form-model-item
          v-if="form.eval_mode === 'custom'"
          :label="$t('aice.llm_eval.create.custom_limit')"
          prop="custom_limit">
          <a-input-number
            v-model="form.custom_limit"
            :min="1"
            :max="100000"
            :step="1"
            class="w-100" />
          <template v-slot:extra>{{ $t('aice.llm_eval.create.custom_limit_help') }}</template>
        </a-form-model-item>
        <a-form-model-item :label="$t('aice.llm_eval.max_duration_seconds')" prop="max_duration_seconds">
          <llm-eval-timeout-field v-model="form.max_duration_seconds" />
          <template v-slot:extra>{{ $t('aice.llm_eval.create.max_duration_seconds_help') }}</template>
        </a-form-model-item>
      </a-form-model>
    </page-body>
    <page-footer>
      <template v-slot:right>
        <a-button type="primary" :loading="loading" @click="handleSubmit">{{ $t('common.create') }}</a-button>
        <a-button class="ml-2" @click="handleCancel">{{ $t('dialog.cancel') }}</a-button>
      </template>
    </page-footer>
  </div>
</template>

<script>
import WindowsMixin from '@/mixins/windows'
import { validateModelForm } from '@/utils/validate'
import LlmEvalTimeoutField from '../components/TimeoutField'
import {
  EVAL_CUSTOM_LIMIT_DEFAULT,
  EVAL_DEFAULTS,
  EVAL_MODE_LIMITS,
  EVAL_TERMINAL_STATES,
  EVAL_TIMEOUT_MAX_SECONDS,
  getEvalDataset,
  groupEvalDatasetsByCapability,
  isEvalableDeployment,
  normalizeEvalDatasetIds,
} from '../constants'

export default {
  name: 'LlmEvalCreate',
  components: {
    LlmEvalTimeoutField,
  },
  mixins: [WindowsMixin],
  data () {
    return {
      loading: false,
      modelsLoading: false,
      modelOptions: [],
      modelSearch: '',
      datasetGroups: groupEvalDatasetsByCapability(),
      form: {
        name: '',
        target_type: 'internal',
        llm_deployment_id: undefined,
        target_url: '',
        model: '',
        api_key: '',
        network_mode: 'auto',
        network_id: undefined,
        datasets: ['general_mcq'],
        eval_mode: 'smoke',
        custom_limit: EVAL_CUSTOM_LIMIT_DEFAULT,
        max_duration_seconds: EVAL_DEFAULTS.max_duration_seconds,
      },
      rules: {
        name: [{ required: true, validator: this.$validate('resourceName') }],
        llm_deployment_id: [{ validator: this.validateDeployment }],
        target_url: [{ validator: this.validateTargetUrl }],
        model: [{ validator: this.validateExternalModel }],
        network_id: [{ validator: this.validateNetwork }],
        datasets: [{ required: true, validator: this.validateDatasets }],
        custom_limit: [{ validator: this.validateCustomLimit }],
        max_duration_seconds: [{ validator: this.validateMaxDuration }],
      },
    }
  },
  computed: {
    deploymentParams () {
      return {
        details: true,
        scope: this.$store.getters.scope,
      }
    },
    networkParams () {
      // host_type=container means "wires reachable from a container host", NOT
      // "pod-usable subnets". When those hosts have OVN, region also unions
      // every non-default VPC wire — hundreds of cloud overlays that cannot
      // schedule a local runner. Keep classic underlay guest/hostlocal only.
      return {
        scope: this.$store.getters.scope,
        limit: 20,
        host_type: 'container',
        server_type: ['guest', 'hostlocal'],
        is_classic: true,
      }
    },
    modeHelp () {
      const key = `aice.llm_eval.create.mode.${this.form.eval_mode}_help`
      return this.$te(key) ? this.$t(key) : ''
    },
    modelSelectOptions () {
      const opts = [...this.modelOptions]
      const typed = (this.modelSearch || '').trim()
      if (typed && !opts.includes(typed)) opts.unshift(typed)
      const current = (this.form.model || '').trim()
      if (current && !opts.includes(current)) opts.unshift(current)
      return opts
    },
  },
  watch: {
    'form.eval_mode' (mode) {
      if (mode === 'custom' && !(this.form.custom_limit > 0)) {
        this.form.custom_limit = EVAL_CUSTOM_LIMIT_DEFAULT
      }
    },
    'form.datasets' () {
      if (this.$refs.form) {
        this.$refs.form.validateField('datasets')
      }
    },
    'form.target_url' () {
      this.resetModelOptions()
    },
    'form.api_key' () {
      this.resetModelOptions()
    },
  },
  methods: {
    deploymentMapper (list = []) {
      return list.filter(isEvalableDeployment)
    },
    deploymentLabelFormat (item = {}) {
      return [item.name || item.id, item.backend, item.llm_sku].filter(Boolean).join(' / ')
    },
    networkMapper (list = []) {
      return (list || []).filter((item) => {
        const typeOk = item.server_type === 'guest' || item.server_type === 'hostlocal'
        const classicOk = item.is_classic === true || item.is_classic === 'true' || item.vpc_id === 'default'
        return typeOk && classicOk
      })
    },
    networkLabelFormat (item = {}) {
      const cidr = item.guest_ip_start && item.guest_ip_mask
        ? `${item.guest_ip_start}/${item.guest_ip_mask}`
        : ''
      return [item.name || item.id, item.server_type, cidr].filter(Boolean).join(' / ')
    },
    validateDeployment (rule, value, callback) {
      if (this.form.target_type === 'external' || value) return callback()
      callback(new Error(this.$t('common.tips.select', [this.$t('aice.llm_eval.deployment')])))
    },
    validateTargetUrl (rule, value, callback) {
      if (this.form.target_type !== 'external') return callback()
      const url = (value || '').trim()
      if (/^https?:\/\/.+/i.test(url)) return callback()
      callback(new Error(this.$t('common.tips.input', [this.$t('aice.llm_eval.target_url')])))
    },
    validateExternalModel (rule, value, callback) {
      if (this.form.target_type !== 'external' || (value || '').trim()) return callback()
      callback(new Error(this.$t('common.tips.input', [this.$t('aice.llm_eval.model')])))
    },
    resetModelOptions () {
      this.modelOptions = []
      this.modelSearch = ''
      this.form.model = ''
    },
    onModelSearch (value) {
      this.modelSearch = value
    },
    async loadModels () {
      const url = (this.form.target_url || '').trim()
      const apiKey = this.form.api_key || ''
      if (!/^https?:\/\/.+/i.test(url)) {
        this.$message.warning(this.$t('common.tips.input', [this.$t('aice.llm_eval.target_url')]))
        return
      }
      this.modelsLoading = true
      try {
        // Reuse the OpenAI-compatible list-models probe already exposed by
        // llm_benchmarks; eval targets use the same /v1 contract.
        const data = { target_url: url }
        if (apiKey) data.api_key = apiKey
        const { data: result } = await new this.$Manager('llm_benchmarks').performClassAction({
          action: 'list-models',
          data,
          timeout: 20000,
        })
        if ((this.form.target_url || '').trim() !== url || (this.form.api_key || '') !== apiKey) return
        const models = (result && result.models) || []
        this.modelOptions = models
        this.form.model = models.length === 1 ? models[0] : ''
      } finally {
        this.modelsLoading = false
      }
    },
    clearNetworkValidate () {
      this.$nextTick(() => {
        this.$refs.form && this.$refs.form.clearValidate('network_id')
      })
    },
    onNetworkModeChange () {
      if (this.form.network_mode !== 'manual') {
        this.form.network_id = undefined
      }
      // Don't validate immediately when switching to manual — that flashes a
      // red error before the user has a chance to pick a subnet. Re-check only
      // after a selection (or on submit).
      this.clearNetworkValidate()
    },
    onNetworkChange () {
      this.$nextTick(() => {
        this.$refs.form && this.$refs.form.validateField('network_id')
      })
    },
    validateNetwork (rule, value, callback) {
      if (this.form.target_type !== 'external' || this.form.network_mode !== 'manual') return callback()
      if (value || this.form.network_id) return callback()
      callback(new Error(this.$t('common.tips.select', [this.$t('aice.llm_eval.network')])))
    },
    validateDatasets (rule, value, callback) {
      const datasets = normalizeEvalDatasetIds(value)
      if (!datasets.length) {
        callback(new Error(this.$t('aice.llm_eval.create.datasets_required')))
        return
      }
      const raw = Array.isArray(value) ? value : []
      if (raw.some(id => !datasets.includes(id))) {
        callback(new Error(this.$t('aice.llm_eval.create.datasets_unknown')))
        return
      }
      callback()
    },
    toggleDataset (id, checked) {
      const next = normalizeEvalDatasetIds(this.form.datasets)
      const idx = next.indexOf(id)
      if (checked && idx < 0) next.push(id)
      if (!checked && idx >= 0) next.splice(idx, 1)
      this.form.datasets = next
    },
    handleDeploymentChange (val) {
      if (!val || this.form.name) return
      this.form.name = `eval-${val}`
    },
    handleCancel () {
      this.$router.push({ name: 'LlmEvalList' })
    },
    validateCustomLimit (rule, value, callback) {
      if (this.form.eval_mode !== 'custom') return callback()
      const n = Number(value)
      if (!Number.isInteger(n) || n < 1) {
        callback(new Error(this.$t('common.tips.input', [this.$t('aice.llm_eval.create.custom_limit')])))
        return
      }
      callback()
    },
    validateMaxDuration (rule, value, callback) {
      if (value == null || value === '') return callback()
      const n = Number(value)
      if (!Number.isInteger(n) || n < 0 || n > EVAL_TIMEOUT_MAX_SECONDS) {
        callback(new Error(this.$t('aice.llm_eval.create.max_duration_seconds_invalid')))
        return
      }
      callback()
    },
    buildPayload () {
      const datasets = normalizeEvalDatasetIds(this.form.datasets)
      const payload = {
        name: this.form.name,
        datasets,
        seed: EVAL_DEFAULTS.seed,
        repeats: EVAL_DEFAULTS.repeats,
        eval_batch_size: EVAL_DEFAULTS.eval_batch_size,
        // Keep official-aligned defaults off the form: temperature=0 for
        // deterministic rule grading; few_shot_num=0 leaves EvalScope dataset defaults.
        few_shot_num: EVAL_DEFAULTS.few_shot_num,
        generation_config: EVAL_DEFAULTS.generation_config,
      }
      if (this.form.eval_mode === 'custom') {
        payload.limit = Number(this.form.custom_limit) || EVAL_CUSTOM_LIMIT_DEFAULT
      } else {
        const limit = EVAL_MODE_LIMITS[this.form.eval_mode]
        if (limit > 0) payload.limit = limit
      }
      const timeout = Number(this.form.max_duration_seconds)
      if (timeout > 0) payload.max_duration_seconds = timeout
      // Offline catalog entries ship inside the evalscope image; point EvalScope
      // at the local jsonl so it does not try (and fail) to fetch modelscope/<id>.
      const datasetArgs = {}
      datasets.forEach((id) => {
        const meta = getEvalDataset(id)
        if (meta && meta.offline) {
          datasetArgs[id] = { local_path: `/opt/evalscope/datasets/${id}.jsonl` }
        }
      })
      if (Object.keys(datasetArgs).length) {
        payload.dataset_args = JSON.stringify(datasetArgs)
      }
      if (this.form.target_type === 'external') {
        payload.target_url = this.form.target_url.trim()
        payload.model = this.form.model.trim()
        if (this.form.network_mode === 'manual' && this.form.network_id) {
          payload.network_id = this.form.network_id
        }
        if (this.form.api_key) payload.api_key = this.form.api_key
        return payload
      }
      payload.llm_deployment_id = this.form.llm_deployment_id
      return payload
    },
    async handleSubmit () {
      await validateModelForm(this.$refs.form)
      this.loading = true
      try {
        const manager = new this.$Manager('llm_eval_tasks')
        const { data } = await manager.create({ data: this.buildPayload() })
        this.$router.push({ name: 'LlmEvalList' })
        if (data?.id) {
          this.sidePageTriggerHandle(this, 'LlmEvalSidePage', {
            id: data.id,
            resource: 'llm_eval_tasks',
            steadyStatus: { state: EVAL_TERMINAL_STATES },
            getParams: () => ({ details: true, scope: this.$store.getters.scope }),
          })
        }
      } finally {
        this.loading = false
      }
    },
  },
}
</script>

<style scoped>
.eval-dataset-group {
  margin-bottom: 12px;
}
.eval-dataset-group__title {
  font-weight: 500;
  margin-bottom: 6px;
  color: rgba(0, 0, 0, 0.65);
}
.eval-dataset-group__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.eval-dataset-tile {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.eval-dataset-tile:hover {
  border-color: #91d5ff;
}
.eval-dataset-tile.is-checked {
  border-color: #1890ff;
  background: #f0f7ff;
}
.eval-dataset-tile__body {
  min-width: 0;
  flex: 1;
}
.eval-dataset-tile__name {
  font-weight: 500;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.eval-dataset-tile__desc {
  margin-top: 2px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
@media (max-width: 992px) {
  .eval-dataset-group__grid {
    grid-template-columns: 1fr;
  }
}
</style>
