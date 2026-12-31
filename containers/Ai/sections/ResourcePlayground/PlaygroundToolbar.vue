<template>
  <div
    class="playground-toolbar"
    :class="{ 'playground-toolbar--header': usePlaygroundHeaderStyle }">
    <div class="playground-toolbar__inner">
      <div class="playground-toolbar__filters">
        <a-select
          v-if="showScenarioSelect"
          :value="kind"
          class="playground-toolbar-select playground-toolbar-select--scenario"
          :option-label-prop="usePlaygroundHeaderStyle ? 'children' : undefined"
          :dropdown-class-name="usePlaygroundHeaderStyle ? 'oc-select-dropdown' : undefined"
          :dropdown-match-select-width="false"
          :placeholder="playgroundSelectPlaceholder('aice.aiproxy.playground.scenario')"
          @change="onKindChange">
          <a-select-option
            v-for="k in scenarioKindOptions"
            :key="k"
            :value="k"
            :disabled="!availableKinds.includes(k)">
            <playground-select-option-label
              v-if="usePlaygroundHeaderStyle"
              :prefix="$t('aice.aiproxy.playground.scenario')"
              :text="kindOptionLabel(k)" />
            <template v-else>{{ kindOptionLabel(k) }}</template>
          </a-select-option>
        </a-select>
        <template v-if="!locked">
          <div class="playground-toolbar__field playground-toolbar__field--target">
            <div class="playground-field-label">{{ $t('aice.aiproxy.playground.target') }}</div>
            <a-radio-group v-model="targetType" size="small" button-style="solid" @change="onTargetTypeChange">
              <a-radio-button value="deployment">{{ $t('aice.llm_deployment') }}</a-radio-button>
              <a-radio-button value="routing">{{ $t('aice.aiproxy.routing') }}</a-radio-button>
            </a-radio-group>
          </div>
          <div class="playground-toolbar__field">
            <div class="playground-field-label">
              {{ targetType === 'deployment'
                ? $t('aice.aiproxy.playground.select_deployment')
                : $t('aice.aiproxy.playground.select_routing') }}
            </div>
            <base-select
              v-model="selectedTargetId"
              :resource="targetType === 'routing' ? 'ai_routings' : 'llm_deployments'"
              :options="targetSelectOptions"
              filterable
              version="v2"
              :select-props="{ placeholder: $t('common.tips.select', [$t('aice.aiproxy.playground.target')]), loading: targetsLoading }"
              @change="onTargetChange" />
          </div>
        </template>
        <div
          v-if="!usePlaygroundHeaderStyle"
          class="playground-toolbar__field">
          <div class="playground-field-label">{{ $t('aice.aiproxy.client_model_select') }}</div>
          <a-select
            v-model="playgroundModelId"
            style="width: 100%"
            :loading="modelsLoading"
            :dropdown-match-select-width="false"
            :placeholder="modelSelectPlaceholder"
            :not-found-content="modelsEmptyText"
            @change="onModelChange">
            <a-select-option v-for="opt in filteredModelOptions" :key="opt.id" :value="opt.id">
              {{ opt.id }}
            </a-select-option>
          </a-select>
        </div>
        <div
          v-if="!usePlaygroundHeaderStyle"
          class="playground-toolbar__field">
          <div class="playground-field-label">{{ $t('aice.aiproxy.virtual_key') }}</div>
          <base-select
            v-model="selectedVirtualKeyId"
            resource="ai_virtual_keys"
            :params="virtualKeySelectParams"
            :extra-opts="virtualKeyExtraOpts"
            filterable
            version="v2"
            class="flex-fill"
            :mapper="virtualKeySelectMapper"
            :select-props="{ placeholder: $t('common.tips.select', [$t('aice.aiproxy.virtual_key')]), loading: virtualKeyLoading }"
            @change="onVirtualKeyChange" />
          <div v-if="virtualKeyRevealError" class="text-color-danger mt-1">{{ virtualKeyRevealError }}</div>
        </div>
        <div
          v-else
          class="playground-toolbar__vk-model playground-toolbar__vk-model--header">
          <a-select
            v-model="playgroundModelId"
            class="playground-toolbar-select playground-toolbar-select--model"
            option-label-prop="children"
            dropdown-class-name="oc-select-dropdown"
            :loading="modelsLoading"
            :dropdown-match-select-width="false"
            :placeholder="modelSelectPlaceholder"
            :not-found-content="modelsEmptyText"
            @change="onModelChange">
            <a-select-option
              v-for="opt in filteredModelOptions"
              :key="opt.id"
              :value="opt.id">
              <playground-select-option-label
                :prefix="$t('aice.aiproxy.client_model_select')"
                :text="opt.id" />
            </a-select-option>
          </a-select>
          <div class="playground-toolbar__field-vk">
            <base-select
              v-model="playgroundVirtualKeyId"
              resource="ai_virtual_keys"
              :params="virtualKeySelectParams"
              :extra-opts="virtualKeyExtraOpts"
              filterable
              version="v2"
              min-width="0"
              option-label-prop="children"
              class="playground-toolbar-select playground-toolbar-select--vk"
              :mapper="virtualKeySelectMapper"
              :select-props="virtualKeySelectProps"
              @change="onVirtualKeyChange">
              <template #optionLabelTemplate="{ item }">
                <playground-select-option-label
                  :prefix="$t('aice.aiproxy.virtual_key')"
                  :text="item.name" />
              </template>
            </base-select>
            <div v-if="virtualKeyRevealError" class="playground-toolbar__vk-error text-color-danger">
              {{ virtualKeyRevealError }}
            </div>
          </div>
        </div>
      </div>
      <div v-if="$slots.actions" class="playground-toolbar__actions">
        <slot name="actions" />
      </div>
    </div>
    <a-alert
      v-if="!locked && noCategoryTargetHint"
      class="mt-3 mb-0"
      type="warning"
      show-icon
      :message="noCategoryTargetHint" />
    <a-alert
      v-if="noCategoryModelHint"
      class="mt-3 mb-0"
      type="warning"
      show-icon
      :message="noCategoryModelHint" />
  </div>
</template>

<script>
import { Manager } from '@/utils/manager'
import {
  getAiproxyResourceProjectId,
  getAiproxyResourceScope,
} from '@Ai/constants/aiproxyResources'
import AiproxyVirtualKeySelectMixin from '@Ai/mixins/aiproxyVirtualKeySelectMixin'
import { resolveModelCategoryFromList } from '@Ai/constants/aiModelCategory'
import {
  buildDeploymentClientModelOptions,
  defaultClientModelOption,
  fetchCategoryMapsForBindings,
  fetchRoutingClientModelOptions,
  filterClientModelOptionsByCategory,
} from '@Ai/utils/aiproxyClientModelId'
import { resolveAiproxyBaseUrl } from '@Ai/utils/aiproxyEndpoint'
import {
  filterTargetsByKind,
  fetchTargetOptions,
} from '@Ai/utils/playgroundTargets'
import { filterVirtualKeysForRouting } from '@Ai/utils/aiproxyVirtualKeyForm'
import PlaygroundSelectOptionLabel from './PlaygroundSelectOptionLabel.vue'

const CATEGORY_KIND_LABEL = {
  chat: 'chat',
  embedding: 'embedding',
  rerank: 'rerank',
  tts: 'tts',
  stt: 'stt',
  image: 'image',
}

/**
 * Shared playground controls: target (routing/deployment), virtual key and a
 * model dropdown filtered by the current playground kind.
 * When `locked` is set, target switching is hidden and the provided resource is used.
 */
export default {
  name: 'PlaygroundToolbar',
  components: {
    PlaygroundSelectOptionLabel,
  },
  mixins: [AiproxyVirtualKeySelectMixin],
  props: {
    kind: {
      type: String,
      default: 'chat',
      validator: v => ['chat', 'embedding', 'rerank', 'tts', 'stt', 'image'].includes(v),
    },
    locked: {
      type: Boolean,
      default: false,
    },
    lockedTarget: {
      type: Object,
      default: null,
    },
    lockedTargetType: {
      type: String,
      default: 'deployment',
      validator: v => ['deployment', 'routing'].includes(v),
    },
    showScenarioSelect: {
      type: Boolean,
      default: false,
    },
    allKinds: {
      type: Array,
      default: () => [],
    },
    availableKinds: {
      type: Array,
      default: () => ['chat'],
    },
    initialTargetType: {
      type: String,
      default: 'deployment',
    },
    initialTargetId: {
      type: String,
      default: '',
    },
    initialModel: {
      type: String,
      default: '',
    },
    initialVirtualKeyId: {
      type: String,
      default: '',
    },
  },
  data () {
    return {
      targetType: this.locked
        ? (this.lockedTargetType === 'routing' ? 'routing' : 'deployment')
        : (this.initialTargetType === 'routing' ? 'routing' : 'deployment'),
      selectedTargetId: this.locked
        ? String(this.lockedTarget?.id || '')
        : (this.initialTargetId || ''),
      targetRecord: this.locked ? (this.lockedTarget || null) : null,
      targetOptions: [],
      targetsLoading: false,
      selectedModelId: this.initialModel || '',
      modelOptions: [],
      modelsLoading: false,
      openaiBase: '',
    }
  },
  computed: {
    usePlaygroundHeaderStyle () {
      return this.locked && this.showScenarioSelect
    },
    scenarioKindOptions () {
      if (Array.isArray(this.allKinds) && this.allKinds.length) return this.allKinds
      return ['chat', 'embedding', 'rerank', 'tts', 'stt', 'image']
    },
    playgroundModelId: {
      get () {
        if (!this.usePlaygroundHeaderStyle) return this.selectedModelId
        return this.selectedModelId || undefined
      },
      set (val) {
        this.selectedModelId = val || ''
      },
    },
    playgroundVirtualKeyId: {
      get () {
        if (!this.usePlaygroundHeaderStyle) return this.selectedVirtualKeyId
        return this.selectedVirtualKeyId || undefined
      },
      set (val) {
        this.selectedVirtualKeyId = val || ''
      },
    },
    modelSelectPlaceholder () {
      if (this.usePlaygroundHeaderStyle) {
        return this.playgroundSelectPlaceholder('aice.aiproxy.client_model_select')
      }
      return this.$t('aice.aiproxy.client_model_select')
    },
    virtualKeySelectProps () {
      return {
        placeholder: this.playgroundSelectPlaceholder('aice.aiproxy.virtual_key'),
        allowClear: true,
        loading: this.virtualKeyLoading,
        dropdownClassName: this.usePlaygroundHeaderStyle ? 'oc-select-dropdown' : undefined,
      }
    },
    /** Same owner scoping as gateway access panels (project_ids + enabled). */
    virtualKeyOwner () {
      return this.targetRecord || this.lockedTarget || null
    },
    playgroundRoutingId () {
      if (this.locked) {
        if (this.lockedTargetType !== 'routing') return ''
        return String(this.lockedTarget?.id || '').trim()
      }
      if (this.targetType !== 'routing') return ''
      return String(this.selectedTargetId || '').trim()
    },
    virtualKeySelectMapper () {
      if (!this.playgroundRoutingId) return undefined
      const routingId = this.playgroundRoutingId
      return list => filterVirtualKeysForRouting(list, routingId)
    },
    /** Targets that can serve the current kind (embedding playground lists embedding targets only). */
    kindTargetOptions () {
      return filterTargetsByKind(this.targetOptions, this.kind)
    },
    /**
     * BaseSelect `options` prop: only targets that serve the current kind. A deep
     * linked target (`?routing=` / `?deployment=`) is kept so its name renders
     * instead of a raw id; the category mismatch gets its own hint.
     */
    targetSelectOptions () {
      const list = this.kindTargetOptions.map(t => ({ id: t.id, name: t.name }))
      if (this.selectedTargetId && !list.some(t => t.id === this.selectedTargetId)) {
        const selected = this.targetOptions.find(t => t.id === this.selectedTargetId)
        if (selected) list.unshift({ id: selected.id, name: selected.name })
      }
      return list
    },
    /** The selected target exists but cannot serve the current kind. */
    selectedTargetMismatch () {
      const id = String(this.selectedTargetId || '').trim()
      if (!id) return false
      return !this.kindTargetOptions.some(t => t.id === id)
    },
    noCategoryTargetHint () {
      if (this.targetsLoading) return ''
      if (this.selectedTargetMismatch) {
        return this.$t('aice.aiproxy.playground.selected_target_mismatch', {
          kind: this.kindLabel,
          target: this.targetLabel,
        })
      }
      if (this.kindTargetOptions.length) return ''
      return this.$t('aice.aiproxy.playground.no_category_targets', {
        kind: this.kindLabel,
        target: this.targetLabel,
      })
    },
    kindLabel () {
      return this.$t(`aice.aiproxy.playground.kind.${CATEGORY_KIND_LABEL[this.kind] || 'chat'}`)
    },
    targetLabel () {
      return this.targetType === 'routing'
        ? this.$t('aice.aiproxy.routing')
        : this.$t('aice.llm_deployment')
    },
    filteredModelOptions () {
      return filterClientModelOptionsByCategory(this.modelOptions, this.kind)
    },
    modelsEmptyText () {
      return this.$t('aice.aiproxy.playground.no_models')
    },
    noCategoryModelHint () {
      if (!this.modelOptions.length) return ''
      if (this.filteredModelOptions.length) return ''
      return this.$t('aice.aiproxy.playground.no_category_models', {
        kind: this.kindLabel,
      })
    },
    selectedModelOption () {
      return this.modelOptions.find(o => o.id === this.selectedModelId) || null
    },
  },
  watch: {
    kind () {
      this.applyModelSelection()
    },
    selectedVirtualKeyId () {
      this.emitChange()
    },
    // emitChange does not fire when only the secret resolves; consumers such as
    // the embedding submit button need the resolved key, so re-emit on it.
    selectedVirtualKey () {
      this.emitChange()
    },
    virtualKeyOwner (next, prev) {
      const nextProject = getAiproxyResourceProjectId(next)
      const prevProject = getAiproxyResourceProjectId(prev)
      // Skip first owner bind (null → target) so deep-linked keys stay selected.
      if (!prevProject || nextProject === prevProject) return
      // Drop a key that belongs to another project once the target changes.
      if (this.selectedVirtualKeyId) {
        this.clearVirtualKeySelection()
        this.emitChange()
      }
    },
    lockedTarget: {
      deep: true,
      handler (val) {
        if (!this.locked) return
        this.targetRecord = val || null
        this.selectedTargetId = String(val?.id || '')
        this.reloadLockedTarget()
      },
    },
    initialModel (val) {
      if (!val) return
      if (this.filteredModelOptions.some(o => o.id === val)) {
        this.selectedModelId = val
        this.emitChange()
      }
    },
  },
  mounted () {
    if (this.initialVirtualKeyId) {
      this.onVirtualKeyChange(this.initialVirtualKeyId)
    }
    if (this.locked) {
      this.reloadLockedTarget()
    } else {
      this.loadTargetOptions(this.selectedTargetId)
    }
  },
  methods: {
    playgroundSelectPlaceholder (i18nKey) {
      return this.$t('common.tips.select', [this.$t(i18nKey)])
    },
    kindOptionLabel (kind) {
      return this.$t(`aice.aiproxy.playground.kind.${CATEGORY_KIND_LABEL[kind] || 'chat'}`)
    },
    onKindChange (value) {
      const next = String(value || '').trim()
      if (next && next !== this.kind) {
        this.$emit('update:kind', next)
      }
    },
    async reloadLockedTarget () {
      if (!this.locked) return
      this.targetType = this.lockedTargetType === 'routing' ? 'routing' : 'deployment'
      this.targetRecord = this.lockedTarget || null
      this.selectedTargetId = String(this.lockedTarget?.id || '')
      if (!this.targetRecord) {
        this.modelOptions = []
        this.selectedModelId = ''
        this.openaiBase = ''
        this.emitChange()
        return
      }
      this.modelsLoading = true
      try {
        await this.loadModelOptions()
        await this.loadOpenaiBase()
      } finally {
        this.modelsLoading = false
        this.emitChange()
      }
    },
    onTargetTypeChange () {
      this.selectedTargetId = ''
      this.targetRecord = null
      this.targetOptions = []
      this.modelOptions = []
      this.selectedModelId = ''
      this.openaiBase = ''
      this.emitChange()
      this.loadTargetOptions('')
    },
    async loadTargetOptions (keepId) {
      this.targetsLoading = true
      try {
        this.targetOptions = await fetchTargetOptions(this.targetType, this)
      } catch (e) {
        this.targetOptions = []
      } finally {
        this.targetsLoading = false
      }
      // A preselected target keeps loading even when it is filtered out, so the
      // deep link still shows its own warning instead of silently doing nothing.
      if (keepId) {
        await this.loadTarget()
      }
    },
    async onTargetChange (id) {
      this.selectedTargetId = String(id || '')
      await this.loadTarget()
    },
    async loadTarget () {
      const id = this.selectedTargetId
      if (!id) {
        this.targetRecord = null
        this.modelOptions = []
        this.selectedModelId = ''
        this.emitChange()
        return
      }
      this.modelsLoading = true
      try {
        const resource = this.targetType === 'routing' ? 'ai_routings' : 'llm_deployments'
        const manager = new Manager(resource)
        const { data } = await manager.get({
          id,
          params: {
            scope: getAiproxyResourceScope(resource, this),
            details: true,
          },
        })
        this.targetRecord = data || null
        await this.loadModelOptions()
        await this.loadOpenaiBase()
      } catch (e) {
        this.targetRecord = null
        this.modelOptions = []
        this.selectedModelId = ''
        this.openaiBase = ''
      } finally {
        this.modelsLoading = false
        this.emitChange()
      }
    },
    async loadModelOptions () {
      const record = this.targetRecord || {}
      const bindings = Array.isArray(record.aiproxy_bindings) ? record.aiproxy_bindings : []
      if (this.targetType === 'deployment' || bindings.length) {
        const { byModelKey, byProvider } = await fetchCategoryMapsForBindings(bindings, this)
        this.modelOptions = buildDeploymentClientModelOptions(bindings, byModelKey, {
          categoryByProvider: byProvider,
          fallbackCategory: resolveModelCategoryFromList(record.categories),
        })
      } else {
        const routingId = record.aiproxy_routing_id || record.id
        if (!routingId) {
          this.modelOptions = []
          return
        }
        const { options } = await fetchRoutingClientModelOptions(routingId, record, this)
        this.modelOptions = options || []
      }
      this.applyModelSelection()
    },
    async loadOpenaiBase () {
      const record = this.targetRecord || {}
      const routingId = this.targetType === 'routing'
        ? (record.id || '')
        : (record.aiproxy_routing_id || '')
      this.openaiBase = await resolveAiproxyBaseUrl(this, { routingId })
    },
    applyModelSelection () {
      const initial = String(this.initialModel || '').trim()
      const candidates = this.filteredModelOptions
      if (initial && candidates.some(o => o.id === initial)) {
        this.selectedModelId = initial
        this.emitChange()
        return
      }
      if (this.selectedModelId && candidates.some(o => o.id === this.selectedModelId)) {
        this.emitChange()
        return
      }
      this.selectedModelId = defaultClientModelOption(candidates) || ''
      this.emitChange()
    },
    onModelChange () {
      this.emitChange()
    },
    emitChange () {
      this.$emit('change', {
        kind: this.kind,
        targetType: this.targetType,
        target: this.targetRecord,
        model: this.selectedModelId,
        modelOption: this.selectedModelOption,
        virtualKey: this.selectedVirtualKey,
        virtualKeyId: this.selectedVirtualKeyId,
        virtualKeyLoading: this.virtualKeyLoading,
        // Expose the pending secret request so a submit handler can await it.
        virtualKeyFetchPromise: this.virtualKeyFetchPromise,
        openaiBase: this.openaiBase,
      })
    },
  },
}
</script>

<style lang="less" scoped>
.playground-toolbar {
  margin-bottom: 12px;

  .playground-field-label {
    margin-bottom: 4px;
    font-size: 12px;
    color: rgba(0, 0, 0, 0.45);
  }

  &__inner {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  &__filters {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 16px;
    row-gap: 12px;
  }

  &__actions {
    flex-shrink: 0;
    margin-left: auto;
    align-self: center;
  }

  &__vk-model--header {
    flex: 1 1 360px;
    min-width: 0;
    max-width: 100%;
    display: flex;
    gap: 12px;
    align-items: center;
  }

  &__field-vk {
    flex: 1 1 160px;
    min-width: 0;
    max-width: 280px;
    overflow: hidden;

    ::v-deep .base-select-wrap,
    ::v-deep .ant-select {
      width: 100%;
      max-width: 100%;
      min-width: 0;
    }
  }

  &__vk-error {
    margin-top: 4px;
    font-size: 12px;
    line-height: 1.4;
  }

  &__field {
    flex: 0 1 260px;
    min-width: 180px;
    max-width: 320px;

    ::v-deep .ant-select {
      width: 100%;
    }

    &--target {
      flex: 0 0 auto;
      min-width: 0;
      max-width: none;
    }
  }

  &--header {
    margin-bottom: 16px;

    .playground-toolbar-select {
      flex-shrink: 0;

      &--scenario {
        width: 180px;
      }

      &--model {
        flex: 1 1 200px;
        min-width: 0;
        max-width: 360px;
      }

      &--vk {
        width: 100%;
      }

    }

  }

  &__view-code {
    flex-shrink: 0;
  }
}
</style>
