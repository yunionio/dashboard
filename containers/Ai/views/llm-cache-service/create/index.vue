<template>
  <div>
    <page-header :title="$t('aice.llm_cache_service_create')" />
    <page-body needMarginBottom>
      <a-form :form="form.fc" :label-col="{ span: 4 }" :wrapper-col="{ span: 16 }" class="mt-4">
        <a-form-item :label="$t('common.name')">
          <a-input v-decorator="decorators.name" :placeholder="$t('validator.llmResourceName')" />
        </a-form-item>
        <a-form-item :label="$t('aice.llm_image')" :extra="$t('aice.llm_cache_service.version_hint')">
          <llm-image-select
            v-decorator="decorators.llm_image_id"
            :params="imageParams"
            :select-props="{ placeholder: $t('common.tips.select', [$t('aice.llm_image')]) }" />
        </a-form-item>
        <a-form-item :label="$t('compute.text_104')">
          <base-select
            v-decorator="decorators.network_id"
            resource="networks"
            :params="networkParams"
            :select-props="{ placeholder: $t('common.tips.select', [$t('compute.text_104')]) }" />
        </a-form-item>
        <a-form-item :label="$t('aice.local_path_import.prefer_hosts')">
          <base-select
            v-decorator="decorators.prefer_hosts"
            resource="hosts"
            :params="hostParams"
            :select-props="{
              mode: 'multiple',
              placeholder: $t('common.tips.select', [$t('dictionary.host')]),
            }" />
        </a-form-item>
        <a-form-item :label="$t('aice.memory')" :extra="$t('aice.llm_cache_service.memory_hint')">
          <span>
            <a-input-number v-decorator="decorators.memory" :min="1" :precision="0" />
            <span class="ml-1">GB</span>
          </span>
        </a-form-item>
        <a-form-item :label="$t('aice.llm_cache_service.chunk_size')">
          <a-input-number v-decorator="decorators.chunk_size" :min="1" :precision="0" />
        </a-form-item>
        <a-form-item :label="$t('aice.llm_cache_service.enable_p2p')" :extra="$t('aice.llm_cache_service.enable_p2p_hint')">
          <a-switch v-decorator="decorators.enable_p2p" />
        </a-form-item>
        <a-form-item :label="$t('aice.llm_cache_service.isolated_ipc')" :extra="$t('aice.llm_cache_service.isolated_ipc_hint')">
          <a-switch v-decorator="decorators.isolated_ipc" />
        </a-form-item>
        <a-form-item :label="$t('aice.llm_cache_service.eviction_policy')">
          <a-input v-decorator="decorators.eviction_policy" placeholder="LRU" />
        </a-form-item>
        <a-form-item :label="$t('aice.llm_cache_service.eviction_trigger_watermark')">
          <a-input-number
            v-decorator="decorators.eviction_trigger_watermark"
            :min="0"
            :max="1"
            :step="0.01"
            :precision="2" />
        </a-form-item>
        <a-form-item :label="$t('aice.llm_cache_service.eviction_ratio')">
          <a-input-number
            v-decorator="decorators.eviction_ratio"
            :min="0"
            :max="1"
            :step="0.01"
            :precision="2" />
        </a-form-item>
      </a-form>
    </page-body>
    <page-footer>
      <template v-slot:right>
        <form-actions
          :loading="loading"
          :ok-text="$t('common.create')"
          @ok="handleSubmit"
          @cancel="$router.back()" />
      </template>
    </page-footer>
  </div>
</template>

<script>
import LlmImageSelect from '@Ai/sections/LlmImageSelect'
import { Manager } from '@/utils/manager'
import validateForm from '@/utils/validate'

export default {
  name: 'LlmCacheServiceCreate',
  components: { LlmImageSelect },
  data () {
    return {
      loading: false,
      manager: new Manager('llm_cache_services'),
      form: {
        fc: this.$form.createForm(this),
      },
      decorators: {
        name: ['name', {
          rules: [
            { required: true, message: this.$t('common.tips.input', [this.$t('common.name')]) },
            { validator: validateForm('llmResourceName') },
          ],
        }],
        llm_image_id: ['llm_image_id', {
          rules: [{ required: true, message: this.$t('common.tips.select', [this.$t('aice.llm_image')]) }],
        }],
        network_id: ['network_id', {
          rules: [{ required: true, message: this.$t('common.tips.select', [this.$t('compute.text_104')]) }],
        }],
        prefer_hosts: ['prefer_hosts'],
        memory: ['memory', { initialValue: 20 }],
        chunk_size: ['chunk_size'],
        enable_p2p: ['enable_p2p', { valuePropName: 'checked', initialValue: false }],
        isolated_ipc: ['isolated_ipc', { valuePropName: 'checked', initialValue: false }],
        eviction_policy: ['eviction_policy'],
        eviction_trigger_watermark: ['eviction_trigger_watermark'],
        eviction_ratio: ['eviction_ratio'],
      },
    }
  },
  computed: {
    imageParams () {
      return { scope: this.$store.getters.scope, limit: 20, llm_type: 'lmcache' }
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
    hostParams () {
      return {
        limit: 20,
        scope: this.$store.getters.scope,
        host_status: 'online',
        host_type: 'container',
      }
    },
  },
  methods: {
    async handleSubmit () {
      const values = await this.form.fc.validateFields()
      this.loading = true
      try {
        const data = {
          name: values.name,
          llm_image_id: values.llm_image_id,
          network_id: values.network_id,
          memory: (values.memory || 20) * 1024,
          enable_p2p: !!values.enable_p2p,
          isolated_ipc: !!values.isolated_ipc,
        }
        if (values.prefer_hosts && values.prefer_hosts.length) {
          data.prefer_hosts = values.prefer_hosts
        }
        if (values.chunk_size) {
          data.chunk_size = Number(values.chunk_size)
        }
        if (values.eviction_policy) {
          data.eviction_policy = values.eviction_policy
        }
        if (values.eviction_trigger_watermark !== undefined && values.eviction_trigger_watermark !== null) {
          data.eviction_trigger_watermark = Number(values.eviction_trigger_watermark)
        }
        if (values.eviction_ratio !== undefined && values.eviction_ratio !== null) {
          data.eviction_ratio = Number(values.eviction_ratio)
        }
        await this.manager.create({ data })
        this.$message.success(this.$t('common.success'))
        this.$router.push({ name: 'LlmCacheServiceList' })
      } finally {
        this.loading = false
      }
    },
  },
}
</script>
