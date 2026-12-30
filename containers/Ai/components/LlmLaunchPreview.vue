<template>
  <a-card size="small" class="llm-launch-preview">
    <template slot="title">
      <span>{{ $t('aice.llm_deployment.launch_preview.title') }}</span>
      <span v-if="result && result.engine" class="ml-2 text-color-help">
        {{ result.engine }}<template v-if="result.backend_version"> · {{ result.backend_version }}</template>
      </span>
      <span v-if="loading" class="launch-preview-updating">
        <a-icon type="loading" spin />
        {{ $t('aice.llm_deployment.launch_preview.updating') }}
      </span>
    </template>
    <template slot="extra">
      <div class="launch-preview-actions">
        <a-button size="small" :disabled="!envs.length" @click="copyEnv">
          {{ $t('aice.llm_deployment.launch_preview.copy_env') }}
        </a-button>
        <a-button size="small" :disabled="!result || !result.command" @click="copyCommand">
          {{ $t('aice.llm_deployment.launch_preview.copy') }}
        </a-button>
      </div>
    </template>

    <div v-if="!hasSource" class="text-color-help">
      {{ $t('aice.llm_deployment.launch_preview.select_sku') }}
    </div>
    <template v-else>
      <div class="text-color-help mb-2">{{ $t('aice.llm_deployment.launch_preview.help') }}</div>
      <a-alert v-if="requestError" type="error" show-icon :message="requestError" class="mb-2" />
      <template v-if="result">
        <div v-if="result.errors && result.errors.length" class="mb-2">
          <a-alert
            v-for="(err, idx) in result.errors"
            :key="`err-${idx}`"
            type="error"
            show-icon
            :message="err.message || err.code" />
        </div>
        <div v-if="result.warnings && result.warnings.length" class="mb-2">
          <div v-for="(warn, idx) in result.warnings" :key="`warn-${idx}`" class="launch-preview-warning-item">
            <a-alert type="warning" show-icon :message="warningMessage(warn)" />
          </div>
        </div>
        <div v-if="result.command" class="launch-preview-section mb-3">
          <div class="launch-preview-section-title">{{ $t('aice.llm_deployment.launch_preview.command') }}</div>
          <pre class="launch-preview-code">{{ result.command }}</pre>
        </div>
        <div v-if="envs.length || result" class="launch-preview-section mb-3">
          <div class="launch-preview-section-title">
            <span>{{ $t('aice.llm_deployment.launch_preview.envs') }}</span>
            <span class="launch-preview-count">{{ envs.length }}</span>
          </div>
          <div class="launch-preview-env-list">
            <div v-for="env in envs" :key="env.key" class="launch-preview-env-row">
              <code class="launch-preview-env-key">{{ env.key }}</code>
              <div class="launch-preview-env-value">
                <a-textarea
                  v-if="!env.locked"
                  size="small"
                  class="launch-preview-value-input"
                  :auto-size="{ minRows: 1, maxRows: 8 }"
                  :value="currentEnvValue(env)"
                  @change="onEnvValueChange(env, $event.target.value)" />
                <template v-else>
                  <code v-if="env.value !== '' && env.value != null">{{ env.value }}</code>
                  <span v-else class="text-color-help">{{ $t('aice.llm_deployment.launch_preview.env_runtime') }}</span>
                </template>
              </div>
              <div class="launch-preview-param-meta">
                <a-tag :color="sourceColor(env.source)">{{ sourceLabel(env.source) }}</a-tag>
                <a-tag v-if="env.locked">{{ $t('aice.llm_deployment.launch_preview.locked') }}</a-tag>
                <a-tooltip v-if="env.reason" :title="env.reason">
                  <a-icon type="question-circle" class="text-color-help" />
                </a-tooltip>
                <a-button
                  v-if="!env.locked && hasEnvOverride(env.key)"
                  type="link"
                  size="small"
                  @click="removeEnvOverride(env.key)">
                  {{ $t('aice.llm_deployment.launch_preview.reset') }}
                </a-button>
              </div>
            </div>
          </div>
          <div class="launch-preview-add-row">
            <a-input
              v-model="newEnvKey"
              size="small"
              class="launch-preview-key-input"
              :placeholder="$t('aice.llm_deployment.launch_preview.env_key')" />
            <a-input
              v-model="newEnvValue"
              size="small"
              class="launch-preview-value-input"
              :placeholder="$t('aice.llm_deployment.launch_preview.env_value')" />
            <a-button type="dashed" size="small" @click="addEnv">
              <a-icon type="plus" />
              {{ $t('aice.llm_deployment.launch_preview.add') }}
            </a-button>
          </div>
          <div v-if="envOverrideKeys.length" class="mt-2">
            <a-button type="link" size="small" @click="resetEnvs">
              {{ $t('aice.llm_deployment.launch_preview.reset_envs') }}
            </a-button>
          </div>
        </div>
        <div class="launch-preview-args">
          <div class="launch-preview-section-title">{{ $t('aice.llm_deployment.launch_preview.args') }}</div>
          <div v-for="arg in visibleArgs" :key="arg.key" class="launch-preview-param-row">
            <div class="launch-preview-param-key">
              <code class="launch-preview-flag">{{ arg.flag }}</code>
            </div>
            <div class="launch-preview-param-value">
              <a-textarea
                v-if="arg.overridable"
                size="small"
                class="launch-preview-value-input"
                :auto-size="{ minRows: 1, maxRows: 8 }"
                :value="currentValue(arg)"
                @change="onArgChange(arg, $event.target.value)" />
              <span v-else class="launch-preview-locked-value">{{ arg.value || '-' }}</span>
            </div>
            <div class="launch-preview-param-meta">
              <a-tag :color="sourceColor(arg.source)">{{ sourceLabel(arg.source) }}</a-tag>
              <a-tag v-if="arg.locked">{{ $t('aice.llm_deployment.launch_preview.locked') }}</a-tag>
              <a-tooltip v-if="arg.reason" :title="arg.reason">
                <a-icon type="question-circle" class="text-color-help" />
              </a-tooltip>
              <a-button
                v-if="arg.overridable && hasOverride(arg.key)"
                type="link"
                size="small"
                @click="removeOverride(arg.key)">
                {{ $t('aice.llm_deployment.launch_preview.reset') }}
              </a-button>
            </div>
          </div>
        </div>
        <div class="launch-preview-custom mt-3">
          <div class="launch-preview-section-title">{{ $t('aice.llm_deployment.launch_preview.custom_args') }}</div>
          <div v-for="key in customKeys" :key="`custom-${key}`" class="launch-preview-param-row">
            <div class="launch-preview-param-key">
              <code class="launch-preview-flag">--{{ key }}</code>
            </div>
            <div class="launch-preview-param-value">
              <a-textarea
                size="small"
                class="launch-preview-value-input"
                :auto-size="{ minRows: 1, maxRows: 8 }"
                :value="overrideMap[key]"
                @change="onCustomValueChange(key, $event.target.value)" />
            </div>
            <div class="launch-preview-param-meta">
              <a-button type="link" size="small" @click="removeOverride(key)">
                {{ $t('aice.llm_deployment.launch_preview.remove') }}
              </a-button>
            </div>
          </div>
          <div class="launch-preview-add-row">
            <a-input
              v-model="newKey"
              size="small"
              class="launch-preview-key-input"
              :placeholder="$t('aice.llm_deployment.launch_preview.param_key')" />
            <a-input
              v-model="newValue"
              size="small"
              class="launch-preview-value-input"
              :placeholder="$t('aice.llm_deployment.launch_preview.param_value')" />
            <a-button type="dashed" size="small" @click="addCustom">
              <a-icon type="plus" />
              {{ $t('aice.llm_deployment.launch_preview.add') }}
            </a-button>
          </div>
          <div v-if="value && value.length" class="mt-2">
            <a-button type="link" size="small" @click="resetAll">
              {{ $t('aice.llm_deployment.launch_preview.reset_all') }}
            </a-button>
          </div>
        </div>
      </template>
      <div v-else-if="!requestError" class="text-color-help">{{ $t('aice.llm_deployment.launch_preview.empty') }}</div>
    </template>
  </a-card>
</template>

<script>
function parseRawArg (raw) {
  let text = String(raw || '').trim()
  if (!text) return null
  text = text.replace(/^--/, '')
  let key = text
  let value = ''
  const eq = text.indexOf('=')
  if (eq >= 0) {
    key = text.slice(0, eq).trim()
    value = text.slice(eq + 1)
  } else {
    const space = text.search(/\s/)
    if (space >= 0) {
      key = text.slice(0, space).trim()
      value = text.slice(space + 1).trim()
    }
  }
  if (!key) return null
  return { key, value }
}

function rawRowsToMap (rows) {
  const map = {}
  ;(rows || []).forEach(item => {
    const parsed = typeof item === 'string' ? parseRawArg(item) : item
    if (parsed && parsed.key) map[parsed.key] = parsed.value == null ? '' : String(parsed.value)
  })
  return map
}

function envRowsToMap (rows) {
  const map = {}
  ;(rows || []).forEach(item => {
    if (!item) return
    const key = String(item.key || '').trim()
    if (!key) return
    map[key] = item.value == null ? '' : String(item.value)
  })
  return map
}

function shellQuoteEnv (value) {
  const text = value == null ? '' : String(value)
  if (/^[A-Za-z0-9_@%+=:,./-]+$/.test(text)) return text
  return `'${text.replace(/'/g, "'\\''")}'`
}

function orderArgsByPrevious (args, previousKeys) {
  const list = Array.isArray(args) ? args : []
  const byKey = new Map()
  const resultKeys = []
  list.forEach(arg => {
    if (!arg || !arg.key) return
    if (!byKey.has(arg.key)) resultKeys.push(arg.key)
    // Keep the last occurrence so a deployment override wins over a platform row.
    byKey.set(arg.key, arg)
  })
  const ordered = []
  const seen = new Set()
  ;(previousKeys || []).forEach(key => {
    if (byKey.has(key) && !seen.has(key)) {
      ordered.push(byKey.get(key))
      seen.add(key)
    }
  })
  resultKeys.forEach(key => {
    if (!seen.has(key)) {
      ordered.push(byKey.get(key))
      seen.add(key)
    }
  })
  return ordered
}

export default {
  name: 'LlmLaunchPreview',
  props: {
    payload: {
      type: Object,
      default: () => ({}),
    },
    value: {
      type: Array,
      default: () => [],
    },
    backendEnvs: {
      type: Array,
      default: () => [],
    },
  },
  data () {
    return {
      timer: null,
      loading: false,
      requestError: '',
      result: null,
      overrideMap: {},
      localCustomKeys: [],
      argOrder: [],
      lastPreviewTarget: '',
      envOverrideMap: {},
      newKey: '',
      newValue: '',
      newEnvKey: '',
      newEnvValue: '',
      requestSeq: 0,
      lastRequestSignature: '',
    }
  },
  computed: {
    hasSource () {
      return !!(this.payload && (
        this.payload.llm_deployment_id ||
        this.payload.llm_sku_id ||
        (this.payload.sku_spec && this.payload.sku_spec.llm_type)
      ))
    },
    envs () {
      const rows = (Array.isArray(this.result?.envs) ? this.result.envs : []).map(env => {
        if (!env.locked && Object.prototype.hasOwnProperty.call(this.envOverrideMap, env.key)) {
          return { ...env, value: this.envOverrideMap[env.key], source: 'deployment_override' }
        }
        return env
      })
      const known = new Set(rows.map(env => env.key))
      Object.keys(this.envOverrideMap).forEach(key => {
        if (!known.has(key)) {
          rows.push({ key, value: this.envOverrideMap[key], source: 'deployment_override', locked: false })
        }
      })
      return rows
    },
    envOverrideKeys () {
      return Object.keys(this.envOverrideMap)
    },
    knownEditableKeys () {
      const keys = new Set()
      ;(this.result?.args || []).forEach(arg => {
        if (arg.overridable) keys.add(arg.key)
      })
      return keys
    },
    allKnownKeys () {
      const keys = new Set()
      ;(this.result?.args || []).forEach(arg => keys.add(arg.key))
      return keys
    },
    customKeys () {
      const keys = Object.keys(this.overrideMap)
      const custom = new Set(this.localCustomKeys)
      keys.forEach(key => {
        if (!this.allKnownKeys.has(key)) custom.add(key)
      })
      return keys.filter(key => custom.has(key))
    },
    customKeySet () {
      return new Set(this.customKeys)
    },
    visibleArgs () {
      const custom = this.customKeySet
      const args = Array.isArray(this.result?.args) ? this.result.args : []
      return args.filter(arg => !custom.has(arg.key))
    },
  },
  watch: {
    value: {
      immediate: true,
      deep: true,
      handler (rows) {
        this.overrideMap = rawRowsToMap(rows)
        this.localCustomKeys = this.localCustomKeys.filter(key => Object.prototype.hasOwnProperty.call(this.overrideMap, key))
        this.scheduleRequest()
      },
    },
    backendEnvs: {
      immediate: true,
      deep: true,
      handler (rows) {
        this.envOverrideMap = envRowsToMap(rows)
        this.scheduleRequest()
      },
    },
    payload: {
      deep: true,
      handler () {
        this.scheduleRequest()
      },
    },
    hasSource () {
      this.scheduleRequest()
    },
  },
  mounted () {
    this.scheduleRequest()
  },
  beforeDestroy () {
    if (this.timer) clearTimeout(this.timer)
  },
  methods: {
    sourceLabel (source) {
      const key = `aice.llm_deployment.launch_preview.source.${source}`
      return this.$te(key) ? this.$t(key) : source
    },
    sourceColor (source) {
      return {
        platform: 'blue',
        model_preset: 'green',
        engine_default: 'cyan',
        sku: 'purple',
        deployment_override: 'orange',
        auto: 'gold',
      }[source] || 'default'
    },
    warningMessage (warn) {
      const key = `aice.llm_deployment.launch_preview.warning.${warn.code}`
      return this.$te(key) ? this.$t(key) : (warn.message || warn.code)
    },
    hasOverride (key) {
      return Object.prototype.hasOwnProperty.call(this.overrideMap, key)
    },
    hasEnvOverride (key) {
      return Object.prototype.hasOwnProperty.call(this.envOverrideMap, key)
    },
    currentValue (arg) {
      if (this.hasOverride(arg.key)) return this.overrideMap[arg.key]
      return arg.Value || arg.value || ''
    },
    currentEnvValue (env) {
      if (this.hasEnvOverride(env.key)) return this.envOverrideMap[env.key]
      return env.value == null ? '' : String(env.value)
    },
    serializeOverrides (map) {
      return Object.keys(map).map(key => {
        const val = map[key]
        return val === '' || val == null ? `--${key}` : `--${key}=${val}`
      })
    },
    serializeEnvOverrides (map) {
      return Object.keys(map).map(key => ({ key, value: map[key] }))
    },
    serializeEnvExports () {
      return this.envs.map(env => `export ${env.key}=${shellQuoteEnv(env.value)}`).join('\n')
    },
    emitEnvs (map) {
      this.envOverrideMap = map
      this.$emit('update:backendEnvs', this.serializeEnvOverrides(map))
    },
    onEnvValueChange (env, nextValue) {
      const map = { ...this.envOverrideMap }
      const normalized = nextValue == null ? '' : String(nextValue)
      if (!this.hasEnvOverride(env.key) && env.source !== 'deployment_override') {
        const baseline = env.value == null ? '' : String(env.value)
        if (normalized === baseline) {
          delete map[env.key]
          this.emitEnvs(map)
          return
        }
      }
      map[env.key] = normalized
      this.emitEnvs(map)
    },
    removeEnvOverride (key) {
      const map = { ...this.envOverrideMap }
      delete map[key]
      this.emitEnvs(map)
    },
    addEnv () {
      const key = String(this.newEnvKey || '').trim()
      if (!key) return
      const value = this.newEnvValue == null ? '' : String(this.newEnvValue)
      this.newEnvKey = ''
      this.newEnvValue = ''
      this.emitEnvs({ ...this.envOverrideMap, [key]: value })
    },
    resetEnvs () {
      this.emitEnvs({})
    },
    emitOverrides (map) {
      this.overrideMap = map
      this.$emit('input', this.serializeOverrides(map))
    },
    onArgChange (arg, nextValue) {
      const map = { ...this.overrideMap }
      const normalized = nextValue == null ? '' : String(nextValue)
      // Only compare with baseline while no override exists: once overridden,
      // the preview result reflects the override value itself, so treating an
      // empty/equal input as "restore default" would drop the override mid-edit.
      if (!this.hasOverride(arg.key) && arg.source !== 'deployment_override') {
        const baseline = arg.Value || arg.value || ''
        if (normalized === baseline) {
          delete map[arg.key]
          this.emitOverrides(map)
          return
        }
      }
      map[arg.key] = normalized
      this.emitOverrides(map)
    },
    onCustomValueChange (key, value) {
      const map = { ...this.overrideMap, [key]: value == null ? '' : String(value) }
      this.emitOverrides(map)
    },
    removeOverride (key) {
      const map = { ...this.overrideMap }
      delete map[key]
      this.localCustomKeys = this.localCustomKeys.filter(item => item !== key)
      this.emitOverrides(map)
    },
    addCustom () {
      const key = String(this.newKey || '').trim().replace(/^--/, '')
      if (!key) return
      if (!this.allKnownKeys.has(key) && !this.localCustomKeys.includes(key)) {
        this.localCustomKeys = [...this.localCustomKeys, key]
      }
      const value = this.newValue == null ? '' : String(this.newValue).trim()
      const map = { ...this.overrideMap, [key]: value }
      this.newKey = ''
      this.newValue = ''
      this.emitOverrides(map)
    },
    resetAll () {
      this.localCustomKeys = []
      this.$emit('input', [])
    },
    scheduleRequest () {
      if (this.timer) clearTimeout(this.timer)
      this.requestSeq += 1
      this.timer = setTimeout(() => this.requestPreview(), 350)
    },
    buildPreviewRequest () {
      const payload = this.payload || {}
      const deploymentId = String(payload.llm_deployment_id || '').trim()
      const skuId = String(payload.llm_sku_id || '').trim()
      const skuType = String((payload.sku_spec && payload.sku_spec.llm_type) || '').trim()
      if (!deploymentId && !skuId && !skuType) return null
      return {
        ...payload,
        ...(deploymentId ? { llm_deployment_id: deploymentId } : {}),
        ...(skuId ? { llm_sku_id: skuId } : {}),
        ...(skuType ? { sku_spec: { ...(payload.sku_spec || {}), llm_type: skuType } } : {}),
        backend_parameters: this.serializeOverrides(this.overrideMap),
        backend_envs: this.serializeEnvOverrides(this.envOverrideMap),
      }
    },
    async requestPreview () {
      const request = this.buildPreviewRequest()
      if (!request) {
        this.requestSeq += 1
        this.loading = false
        this.result = null
        this.argOrder = []
        this.lastPreviewTarget = ''
        this.requestError = ''
        this.lastRequestSignature = ''
        return
      }
      const signature = JSON.stringify(request)
      if (signature === this.lastRequestSignature && !this.requestError) {
        this.loading = false
        return
      }
      this.lastRequestSignature = signature
      const target = String(request.llm_deployment_id || request.llm_sku_id || (request.sku_spec && request.sku_spec.llm_type) || '')
      const seq = ++this.requestSeq
      this.loading = true
      this.requestError = ''
      try {
        const res = await this.$http.post('/v1/llm_deployments/launch-preview', request)
        if (seq !== this.requestSeq) return
        const data = res.data != null ? res.data : res.body
        if (!data) {
          this.result = null
          return
        }
        if (target !== this.lastPreviewTarget) {
          this.lastPreviewTarget = target
          this.argOrder = []
        }
        const orderedArgs = orderArgsByPrevious(data.args, this.argOrder)
        this.argOrder = orderedArgs.map(arg => arg.key)
        this.result = { ...data, args: orderedArgs }
      } catch (error) {
        if (seq !== this.requestSeq) return
        const message = error?.response?.data?.error?.message || error?.response?.data?.message || error?.message || ''
        this.requestError = message || this.$t('aice.llm_deployment.launch_preview.failed')
      } finally {
        if (seq === this.requestSeq) {
          this.loading = false
        }
      }
    },
    copyText (text) {
      if (!text) return
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => this.$message.success(this.$t('common.success')))
      }
    },
    copyCommand () {
      this.copyText(String(this.result?.command || ''))
    },
    copyEnv () {
      this.copyText(this.serializeEnvExports())
    },
  },
}
</script>

<style scoped>
.llm-launch-preview {
  min-width: 0;
  width: 100%;
}
.launch-preview-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
.launch-preview-updating {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 8px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  font-weight: 400;
}
.launch-preview-warning-item + .launch-preview-warning-item {
  margin-top: 8px;
}
.launch-preview-section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 500;
  margin-bottom: 6px;
}
.launch-preview-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: #f0f2f5;
  color: rgba(0, 0, 0, 0.55);
  font-size: 12px;
  font-weight: 400;
}
.launch-preview-code {
  height: 96px;
  margin: 0;
  padding: 12px 14px;
  border: 1px solid #30363d;
  border-radius: 8px;
  background: #101828;
  color: #e6edf3;
  font: 12px/1.6 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  white-space: pre-wrap;
  overflow: auto;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.launch-preview-env-list,
.launch-preview-args {
  min-width: 0;
}
.launch-preview-env-row,
.launch-preview-param-row {
  display: grid;
  grid-template-columns: minmax(150px, 240px) minmax(0, 1fr) auto;
  gap: 8px 12px;
  align-items: start;
  min-width: 0;
  padding: 8px 0;
  border-bottom: 1px solid #f0f0f0;
}
.launch-preview-env-row:last-child,
.launch-preview-param-row:last-child {
  border-bottom: 0;
}
.launch-preview-env-key,
.launch-preview-flag {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.launch-preview-env-key {
  padding-top: 1px;
}
.launch-preview-env-value {
  min-width: 0;
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.launch-preview-env-value code {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
  color: rgba(0, 0, 0, 0.75);
}
.launch-preview-param-key {
  min-width: 0;
  padding-top: 3px;
}
.launch-preview-param-value {
  min-width: 0;
}
.launch-preview-value-input {
  width: 100%;
}
.launch-preview-locked-value {
  display: block;
  min-width: 0;
  padding: 3px 0;
  color: rgba(0, 0, 0, 0.65);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.launch-preview-param-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
  padding-top: 2px;
}
.launch-preview-param-meta .ant-tag {
  margin-right: 0;
}
.launch-preview-add-row {
  display: grid;
  grid-template-columns: minmax(150px, 240px) minmax(0, 1fr) auto;
  gap: 8px 12px;
  align-items: center;
  margin-top: 8px;
}
.launch-preview-key-input {
  width: 100%;
}
@media (max-width: 768px) {
  .launch-preview-env-row,
  .launch-preview-param-row,
  .launch-preview-add-row {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
  .launch-preview-param-key {
    padding-top: 0;
  }
}
</style>
