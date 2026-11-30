<template>
  <div ref="root" class="llm-sku-grid">
    <a-spin :spinning="loading" class="llm-sku-grid__spin">
      <a-empty v-if="!loading && items.length === 0" />
      <div v-else class="catalog-grid-scroll" :style="scrollStyle">
        <div class="catalog-grid">
        <a-card
          v-for="item in items"
          :key="item.id"
          hoverable
          class="catalog-card"
          :class="{ 'catalog-card--selected': isSelected(item) }"
          @click="handleCardClick(item, $event)">
          <div class="catalog-card-header">
            <img
              v-if="getCardIcon(item)"
              :src="getCardIcon(item)"
              class="catalog-icon"
              alt="" />
            <div
              v-else
              class="catalog-icon catalog-icon-name"
              :title="getCardIconKey(item)">
              {{ getCardIconLabel(item) }}
            </div>
            <div class="catalog-card-title">
              <div class="catalog-card-name">
                <list-body-cell-wrap
                  copy
                  hide-field
                  field="name"
                  :row="item"
                  :message="item.name"
                  :on-manager="onManager"
                  :edit="true"
                  :form-rules="skuNameRules"
                  :steady-status="steadyStatus">
                  <span class="catalog-card-name-text">{{ item.name }}</span>
                </list-body-cell-wrap>
              </div>
              <div
                class="catalog-subtitle"
                :class="{ 'catalog-subtitle--importing': item.status === 'importing_model' }">
                <llm-sku-import-status v-if="item.status" :row="item" />
                <span v-if="item.llm_type" class="llm-type-text">{{ llmTypeLabel(item.llm_type) }}</span>
              </div>
            </div>
          </div>
          <div class="catalog-meta">
            <div class="meta-row meta-row--specs">
              <span>CPU {{ item.cpu || '-' }}</span>
              <span>{{ $t('aice.memory') }} {{ formatMemory(item.memory) }}</span>
              <span>{{ $t('aice.disk') }} {{ formatDisk(item) }}</span>
              <span v-if="!isApplyType && item.bandwidth != null">
                {{ $t('aice.bandwidth') }} {{ formatBandwidth(item.bandwidth) }}
              </span>
            </div>
            <div
              v-if="item.source"
              class="meta-row meta-ellipsis"
              :title="formatSkuSource(item.source)">
              {{ $t('aice.llm_deployment.source') }}：{{ formatSkuSource(item.source) }}
            </div>
            <!-- Serving category decides which API the SKU's models answer on. -->
            <div
              v-if="showCategories"
              class="meta-row meta-row--categories"
              :title="categoryText(item)">
              <span class="meta-label">{{ $t('aice.llm_sku.categories') }}：</span>
              <a-tag
                v-for="(cat, idx) in skuCategories(item)"
                :key="idx"
                class="llm-sku-category-tag"
                :color="categoryTagColor(cat)">
                {{ categoryLabel(cat) }}
              </a-tag>
              <span v-if="!skuCategories(item).length">-</span>
            </div>
            <div
              v-if="isDesktopType && item.app_name"
              class="meta-row meta-ellipsis"
              :title="item.app_name">
              {{ $t('aice.llm_image.app_name') }}：{{ item.app_name }}
            </div>
            <div v-if="item.image" class="meta-row meta-row--copy" @click.stop>
              <span class="meta-label">{{ $t('aice.image') }}：</span>
              <list-body-cell-wrap
                copy
                hide-field
                field="image"
                :row="item"
                :message="item.image">
                <side-page-trigger
                  permission="llm_images_get"
                  name="LlmImageSidePage"
                  :id="item.llm_image_id"
                  :vm="vm">
                  <span class="meta-ellipsis-text">{{ item.image }}</span>
                </side-page-trigger>
              </list-body-cell-wrap>
            </div>
            <div
              v-if="isApplyType && mountedModelText(item)"
              class="meta-row meta-ellipsis"
              :title="mountedModelText(item)">
              {{ $t('aice.model') }}：{{ mountedModelText(item) }}
            </div>
            <div
              v-if="!isApplyType && deviceText(item)"
              class="meta-row meta-ellipsis"
              :title="deviceText(item)">
              {{ $t('aice.device') }}：{{ deviceText(item) }}
            </div>
            <llm-sku-mounted-models
              v-if="!isApplyType && !isDesktopType"
              :row="item"
              :vm="vm" />
            <div v-if="item.description" class="catalog-desc">{{ shortDesc(item.description) }}</div>
            <div v-if="item.tenant || domainName(item)" class="meta-row meta-scope" @click.stop>
              <list-body-cell-wrap
                v-if="item.tenant"
                copy
                field="tenant"
                :row="{ tenant: item.tenant }" />
              <list-body-cell-wrap
                v-if="domainName(item)"
                hide-field
                copy
                field="domain"
                :row="{ domain: domainName(item) }">
                <span class="text-weak">{{ domainName(item) }}</span>
              </list-body-cell-wrap>
            </div>
          </div>
          <div class="catalog-card-footer" @click.stop>
            <a-checkbox
              :checked="isSelected(item)"
              @change="() => $emit('toggle-select', item)" />
            <actions
              class="catalog-card-actions"
              :options="singleActions"
              :row="item"
              button-type="link"
              button-size="small" />
          </div>
        </a-card>
        </div>
      </div>
    </a-spin>
  </div>
</template>

<script>
import { getModelIcon, getModelIconLabel } from '@Ai/utils/index'
import { aiModelCategoryI18nKey, aiModelCategoryTagColor, normalizeAiModelCategory } from '@Ai/constants/aiModelCategory'
import { getDesktopAppIcon } from '@Ai/utils/communityImages'
import { formatDevicesDisplay } from '@Ai/utils/deviceFormUtils'
import { sizestr } from '@/utils/utils'
import { getLlmSkuListSteadyStatuses } from '@Ai/utils/llmSkuStatus'
import Actions from '@/components/PageList/Actions'
import LlmSkuImportStatus from './LlmSkuImportStatus.vue'
import LlmSkuMountedModels from './LlmSkuMountedModels.vue'
import { getLlmSkuSourceLabel } from '../utils/skuSourceDisplay'
import { LLM_TYPE_OPTIONS } from '../constants/llmTypeConfig'

const INFERENCE_LLM_TYPES = ['vllm', 'ollama', 'sglang']

export default {
  name: 'LlmSkuGrid',
  components: {
    Actions,
    LlmSkuImportStatus,
    LlmSkuMountedModels,
  },
  props: {
    items: {
      type: Array,
      default: () => [],
    },
    loading: {
      type: Boolean,
      default: false,
    },
    isApplyType: {
      type: Boolean,
      default: false,
    },
    isDesktopType: {
      type: Boolean,
      default: false,
    },
    selected: {
      type: Array,
      default: () => [],
    },
    singleActions: {
      type: Array,
      default: () => [],
    },
    onManager: {
      type: Function,
    },
    vm: {
      type: Object,
    },
  },
  computed: {
    steadyStatus () {
      return getLlmSkuListSteadyStatuses()
    },
    scrollStyle () {
      return {
        height: '100%',
        overflowY: 'auto',
        overflowX: 'hidden',
      }
    },
    /** Inference SKUs serve models, so their category matters; apps/desktops do not have one. */
    showCategories () {
      return !this.isApplyType && !this.isDesktopType
    },
    /**
     * Inline rename rules. Without this the generic Edit form falls back to
     * `resourceName`, which rejects the dots in names like `qwen3.8-vl`.
     */
    skuNameRules () {
      return [
        { required: true, message: this.$t('common.tips.input', [this.$t('common.name')]) },
        { validator: this.$validate('llmResourceName') },
      ]
    },
  },
  methods: {
    getModelIcon,
    getModelIconLabel,
    getMountedModelIconKey (item) {
      const mounted = item.mounted_model_details || []
      if (!mounted.length) return ''
      const first = mounted.find(v => v && v.fullname)
      return first ? String(first.fullname) : ''
    },
    getCardIconKey (item) {
      if (!item) return ''
      if (this.isApplyType) {
        return this.getMountedModelIconKey(item) || item.llm_type || item.name || ''
      }
      const llmType = item.llm_type
      const spec = item.llm_spec
      if (spec && typeof spec === 'object' && !Array.isArray(spec)) {
        if (llmType && spec[llmType] && spec[llmType].preferred_model) {
          return String(spec[llmType].preferred_model)
        }
        for (let i = 0; i < INFERENCE_LLM_TYPES.length; i++) {
          const key = INFERENCE_LLM_TYPES[i]
          const block = spec[key]
          if (block && block.preferred_model) {
            return String(block.preferred_model)
          }
        }
      }
      const fromMounted = this.getMountedModelIconKey(item)
      if (fromMounted) return fromMounted
      if (item.preferred_model) return String(item.preferred_model)
      return item.llm_model_name || item.image || item.name || ''
    },
    getCardIcon (item) {
      if (this.isDesktopType) {
        return getDesktopAppIcon(item && item.app_name)
      }
      return getModelIcon(this.getCardIconKey(item))
    },
    getCardIconLabel (item) {
      if (this.isDesktopType) {
        return getModelIconLabel((item && item.app_name) || this.getCardIconKey(item))
      }
      return getModelIconLabel(this.getCardIconKey(item))
    },
    isSelected (item) {
      return this.selected.includes(item.id)
    },
    domainName (item) {
      return item.project_domain || item.domain
    },
    llmTypeLabel (type) {
      const opt = LLM_TYPE_OPTIONS.find(o => o.id === type)
      return opt ? this.$t(opt.name) : type
    },
    /** Normalized categories of a SKU; same shape the list/detail column uses. */
    skuCategories (item) {
      const raw = Array.isArray(item?.categories) ? item.categories : []
      const out = []
      raw.forEach(c => {
        const v = normalizeAiModelCategory(c)
        if (v && !out.includes(v)) out.push(v)
      })
      return out
    },
    categoryLabel (cat) {
      return this.$t(aiModelCategoryI18nKey(cat))
    },
    categoryTagColor (cat) {
      return aiModelCategoryTagColor(cat)
    },
    categoryText (item) {
      return this.skuCategories(item).map(c => this.categoryLabel(c)).join('、')
    },
    formatMemory (memory) {
      if (memory == null) return '-'
      return sizestr(memory, 'M', 1024)
    },
    formatDisk (item) {
      const volumes = item.volumes || []
      if (!volumes.length) return '-'
      let size = 0
      volumes.forEach(v => { size += v.size_mb || 0 })
      return sizestr(size, 'M', 1024)
    },
    formatBandwidth (bandwidth) {
      if (bandwidth === 0) return `0(${this.$t('common.not_limited')})`
      return `${bandwidth}M`
    },
    formatSkuSource (source) {
      return getLlmSkuSourceLabel(source) || source || '-'
    },
    mountedModelText (item) {
      const list = item.mounted_model_details || []
      if (!list.length) return ''
      return list.map(v => v.fullname).join(', ')
    },
    deviceText (item) {
      const text = formatDevicesDisplay(item?.devices, { fallbackMemoryMb: item?.vram_claim_mb })
      return text === '-' ? '' : text
    },
    shortDesc (s) {
      if (!s) return ''
      const trimmed = String(s).trim()
      return trimmed.length > 80 ? trimmed.slice(0, 77) + '…' : trimmed
    },
    handleCardClick (item, e) {
      const target = e && e.target
      if (target && target.closest) {
        const ignore = target.closest(
          '.catalog-card-footer, .meta-row--copy, .meta-scope, .edit-icon, .copy-icon',
        )
        if (ignore) return
      }
      this.$emit('open-sidepage', item)
    },
  },
}
</script>

<style lang="less" scoped>
@import '@/styles/less/theme.less';

.llm-sku-grid {
  height: 100%;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.llm-sku-grid__spin {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.llm-sku-grid__spin ::v-deep .ant-spin-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.catalog-grid-scroll {
  flex: 1;
  min-height: 0;
  overflow-x: hidden;
}
.catalog-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  min-width: 0;
}
@media (max-width: 1200px) {
  .catalog-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 992px) {
  .catalog-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 576px) {
  .catalog-grid { grid-template-columns: 1fr; }
}
.catalog-card {
  height: 100%;
  display: flex;
  flex-direction: column;
  cursor: pointer;
}
.catalog-card--selected {
  border-color: @primary-color;
}
.catalog-card-header {
  display: flex;
  align-items: flex-start;
  margin-bottom: 8px;
}
.catalog-icon {
  width: 40px;
  height: 40px;
  border-radius: 4px;
  margin-right: 12px;
  object-fit: contain;
  background: #fafafa;
  flex-shrink: 0;
}
.catalog-icon-name {
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f0f1f5;
  color: #666;
  font-weight: 600;
  font-size: 12px;
}
.catalog-card-title {
  flex: 1;
  min-width: 0;
}
.catalog-card-name {
  font-size: 14px;
  font-weight: 600;
  min-width: 0;
}
.catalog-card-name-text {
  cursor: pointer;
}
.catalog-card-name ::v-deep .list-body-cell-wrap {
  min-width: 0;
}
.catalog-card-name ::v-deep .slot-wrap {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.catalog-subtitle {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 6px;
  margin-top: 4px;
  min-width: 0;
}
.catalog-subtitle--importing {
  flex-wrap: wrap;
  align-items: flex-start;
}
.catalog-subtitle--importing ::v-deep .llm-sku-import-status {
  flex: 1 1 100%;
  width: 100%;
  min-width: 0;
  max-width: 100%;
}
.catalog-subtitle ::v-deep .status-wrapper {
  width: auto;
  flex: 0 0 auto;
}
.catalog-subtitle ::v-deep .status-wrapper > .d-flex {
  width: auto;
}
.catalog-subtitle ::v-deep .status-wrapper .flex-fill {
  flex: 0 0 auto;
}
.llm-type-text {
  flex-shrink: 0;
  font-size: 12px;
  color: #999;
  white-space: nowrap;
}
.catalog-meta {
  flex: 1;
}
.meta-row {
  font-size: 12px;
  color: #666;
  line-height: 20px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.meta-row--copy {
  align-items: center;
  flex-wrap: nowrap;
  min-width: 0;
}
.meta-row--copy ::v-deep .list-body-cell-wrap {
  flex: 1;
  min-width: 0;
}
.meta-label {
  flex-shrink: 0;
}
.meta-row--categories {
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
}
.llm-sku-category-tag {
  margin: 0;
  padding: 0 6px;
  font-size: 12px;
  line-height: 18px;
  height: 20px;
}
.meta-ellipsis-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: inline-block;
  max-width: 100%;
  vertical-align: bottom;
}
.meta-ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: block;
}
.meta-row--specs {
  flex-wrap: wrap;
}
.meta-scope {
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.meta-scope ::v-deep .list-body-cell-wrap {
  display: inline-flex;
}
.catalog-desc {
  font-size: 12px;
  color: #888;
  margin-top: 6px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.catalog-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid #f0f0f0;
}
.catalog-card-actions {
  flex: 1;
  justify-content: flex-end;
}
</style>
