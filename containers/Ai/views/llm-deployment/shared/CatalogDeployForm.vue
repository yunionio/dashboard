<!--
  模型目录 / HuggingFace 部署共用表单（名称、镜像、网络、GPU、资源等）
-->
<template>
  <a-form-model
    ref="formRef"
    :model="deployForm"
    :rules="deployRules"
    :label-col="{ span: 6 }"
    :wrapper-col="{ span: 18 }">
    <a-form-model-item :label="$t('common.name')" prop="name">
      <a-input
        v-model="deployForm.name"
        :placeholder="$t('validator.llmResourceName')" />
      <template v-slot:extra>
        <name-repeated res="llm_deployments" :name="deployForm.name" />
      </template>
    </a-form-model-item>
    <a-form-model-item :label="$t('aice.llm_image')" prop="llm_image_id">
      <llm-image-select
        v-model="deployForm.llm_image_id"
        :params="imageParams"
        :select-props="{ placeholder: $t('common.tips.select', [$t('aice.llm_image')]) }"
        @change="onLlmImageChange" />
      <a-alert
        v-if="showOmniImageWarning"
        class="mt-2"
        type="warning"
        show-icon
        :message="$t('aice.llm_image.omni_required_warning')" />
    </a-form-model-item>
    <a-form-model-item :label="$t('compute.text_104')" prop="network">
      <base-select
        v-model="deployForm.network"
        resource="networks"
        :params="networkParams"
        :select-props="{ placeholder: $t('common.tips.select', [$t('compute.text_104')]) }" />
    </a-form-model-item>
    <a-form-model-item :label="$t('aice.llm_deployment.create.devices')" prop="deviceRows">
      <llm-gpu-devices-editor
        v-model="deployForm.deviceRows" />
      <div class="text-color-help">
        {{ $t('aice.llm_deployment.create.devices.help') }}
      </div>
    </a-form-model-item>
    <a-form-model-item label="CPU">
      <a-input-number v-model="deployForm.cpu" :min="1" :max="128" />
    </a-form-model-item>
    <a-form-model-item :label="$t('compute.text_300')">
      <a-input-number v-model="deployForm.memory" :min="512" :step="512" /> MB
    </a-form-model-item>
    <a-form-model-item :label="$t('aice.llm_deployment.create.disk_size')">
      <a-input-number v-model="deployForm.disk_size" :min="1024" :step="1024" /> MB
    </a-form-model-item>
  </a-form-model>
</template>

<script>
import LlmImageSelect from '@Ai/sections/LlmImageSelect'
import LlmGpuDevicesEditor from '@Ai/sections/LlmGpuDevicesEditor'
import NameRepeated from '@/sections/NameRepeated'
import { getParamsForType } from '@Ai/views/llm-sku/constants/llmTypeConfig'
import { isValidDeviceRows, deviceRowNeedsVendor, isMultiCardMthreadsHamiRow, isOffBucketMthreadsHamiMemory } from '@Ai/utils/deviceFormUtils'
import { categoriesNeedOmniImage, llmImageHasOmniCapability } from '@Ai/constants/aiModelCategory'

export default {
  name: 'CatalogDeployForm',
  components: {
    LlmImageSelect,
    LlmGpuDevicesEditor,
    NameRepeated,
  },
  props: {
    deployForm: {
      type: Object,
      required: true,
    },
    llmType: {
      type: String,
      default: 'vllm',
    },
    categories: {
      type: Array,
      default: () => [],
    },
  },
  data () {
    return {
      selectedImageHasOmni: false,
    }
  },
  computed: {
    needsOmniImage () {
      return this.llmType === 'vllm' && categoriesNeedOmniImage(this.categories)
    },
    showOmniImageWarning () {
      return this.needsOmniImage && !this.selectedImageHasOmni
    },
    deployRules () {
      return {
        name: [
          { required: true, message: this.$t('common.tips.input', [this.$t('common.name')]) },
          { validator: this.$validate('llmResourceName') },
        ],
        llm_image_id: [{ required: true, message: this.$t('common.tips.select', [this.$t('aice.llm_image')]) }],
        network: [{ required: true, message: this.$t('common.tips.select', [this.$t('compute.text_104')]) }],
        deviceRows: [{
          required: true,
          type: 'array',
          validator: (rule, value, callback) => {
            const pciModelTypes = this.podPciModels
            if (!isValidDeviceRows(value, { allowEmpty: false, pciModelTypes })) {
              if (Array.isArray(value) && value.some(row => isMultiCardMthreadsHamiRow(row, pciModelTypes))) {
                callback(new Error(this.$t('aice.devices.mthreads_sgpu_single_card')))
                return
              }
              if (Array.isArray(value) && value.some(row => isOffBucketMthreadsHamiMemory(row, pciModelTypes))) {
                callback(new Error(this.$t('compute.pci.memory_request.mthreads_sgpu_bucket')))
                return
              }
              if (Array.isArray(value) && value.some(row => deviceRowNeedsVendor(row, pciModelTypes))) {
                callback(new Error(this.$t('aice.devices.vendor.required')))
                return
              }
              callback(new Error(this.$t('common.tips.select', [this.$t('aice.llm_deployment.create.devices')])))
              return
            }
            callback()
          },
        }],
      }
    },
    podPciModels () {
      return Object.values(this.$store.getters.capability?.pci_model_types || {}).filter(item => item.hypervisor === 'pod')
    },
    imageParams () {
      return {
        limit: 20,
        scope: this.$store.getters.scope,
        details: true,
        $t: 1,
        ...getParamsForType(this.llmType),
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
  },
  watch: {
    categories: {
      immediate: true,
      handler () {
        this.$nextTick(() => this.ensureOmniImageSelected())
      },
    },
    llmType () {
      this.$nextTick(() => this.ensureOmniImageSelected())
    },
    'deployForm.llm_image_id' (id) {
      this.refreshSelectedImageOmni(id)
    },
  },
  methods: {
    onLlmImageChange (id) {
      this.refreshSelectedImageOmni(id)
    },
    async refreshSelectedImageOmni (id) {
      const imageId = id || this.deployForm?.llm_image_id
      if (!imageId) {
        this.selectedImageHasOmni = false
        return
      }
      try {
        const manager = new this.$Manager('llm_images')
        const { data } = await manager.get({
          id: imageId,
          params: { details: true, scope: this.$store.getters.scope },
        })
        this.selectedImageHasOmni = llmImageHasOmniCapability(data)
      } catch (e) {
        this.selectedImageHasOmni = false
      }
    },
    async ensureOmniImageSelected () {
      if (!this.needsOmniImage) {
        this.selectedImageHasOmni = false
        return
      }
      await this.refreshSelectedImageOmni()
      if (this.selectedImageHasOmni) return
      try {
        const manager = new this.$Manager('llm_images')
        const { data: { data = [] } } = await manager.list({
          params: {
            scope: this.$store.getters.scope,
            details: true,
            limit: 20,
            llm_type: 'vllm',
            capability: 'omni',
          },
        })
        const first = (data || []).find(row => row && row.id)
        if (!first) return
        this.$set(this.deployForm, 'llm_image_id', first.id)
        this.selectedImageHasOmni = true
      } catch (e) {
        // leave warning visible
      }
    },
    validate () {
      return this.$refs.formRef.validate()
    },
    clearValidate () {
      if (this.$refs.formRef) {
        this.$refs.formRef.clearValidate()
      }
    },
  },
}
</script>
