<template>
  <base-dialog :width="720" @cancel="cancelDialog">
    <div slot="header">{{ params.type === 'edit' ? $t('table.action.modify') : $t('common.create') }}</div>
    <div slot="body">
      <a-form-model ref="form" :model="form" :rules="rules" :label-col="{ span: 5 }" :wrapper-col="{ span: 17 }">
        <provider-connection-fields :form="form" :is-edit="params.type === 'edit'" />
      </a-form-model>
    </div>
    <div slot="footer">
      <form-actions :loading="loading" @ok="handleConfirm" @cancel="cancelDialog" />
    </div>
  </base-dialog>
</template>

<script>
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import { validateModelForm } from '@/utils/validate'
import {
  buildProviderConnectionPayload,
  hasCustomProtocolBaseURL,
  providerConnectionFormFromData,
} from '@Ai/utils/aiproxyProviderCreate'
import ProviderConnectionFields from '../components/ProviderConnectionFields'

export default {
  name: 'AiProviderFormDialog',
  components: { ProviderConnectionFields },
  mixins: [DialogMixin, WindowsMixin],
  data () {
    const data = this.params.type === 'edit' ? (this.params.data[0] || {}) : {}
    return {
      loading: false,
      form: providerConnectionFormFromData(data),
      rules: {
        generate_name: this.params.type === 'edit' ? [] : [{ required: true, validator: this.$validate('resourceName') }],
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
      },
    }
  },
  computed: {
    isBuiltin () {
      return this.form.provider_type !== 'custom'
    },
  },
  methods: {
    buildPayload () {
      const built = buildProviderConnectionPayload(this.form)
      if (built.error) return built
      const payload = { ...built.payload }
      if (this.params.type !== 'edit') {
        payload.generate_name = this.form.generate_name
      }
      return { payload }
    },
    async handleConfirm () {
      await validateModelForm(this.$refs.form)
      const built = this.buildPayload()
      if (built.error) {
        this.$message.warning(this.$t(built.error))
        return
      }
      this.loading = true
      try {
        if (this.params.type === 'edit') {
          await this.params.onManager('update', { id: this.params.data[0].id, managerArgs: { data: built.payload } })
        } else {
          await this.params.onManager('create', { managerArgs: { data: built.payload } })
        }
        this.cancelDialog()
        this.params.refresh && this.params.refresh()
      } finally {
        this.loading = false
      }
    },
  },
}
</script>
