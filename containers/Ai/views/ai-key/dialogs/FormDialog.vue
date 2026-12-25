<template>
  <base-dialog :width="760" @cancel="cancelDialog">
    <div slot="header">{{ params.type === 'edit' ? $t('table.action.modify') : $t('common.create') }}</div>
    <div slot="body">
      <a-form-model ref="form" :model="form" :rules="rules" :label-col="{ span: 5 }" :wrapper-col="{ span: 17 }">
        <ai-key-form-fields
          :form="form"
          :is-edit="params.type === 'edit'"
          :fixed-provider-id="fixedProviderId" />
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
  aiKeyFormFromData,
  buildAiKeyPayload,
  buildAiKeyRules,
} from '@Ai/utils/aiproxyKeyForm'
import AiKeyFormFields from '../components/AiKeyFormFields'

export default {
  name: 'AiKeyFormDialog',
  components: { AiKeyFormFields },
  mixins: [DialogMixin, WindowsMixin],
  data () {
    const isEdit = this.params.type === 'edit'
    const original = isEdit ? (this.params.data[0] || {}) : {}
    const fixedProviderId = this.params.ai_provider_id || ''
    return {
      loading: false,
      fixedProviderId,
      form: aiKeyFormFromData(original, { fixedProviderId }),
      rules: buildAiKeyRules(this, { isEdit, fixedProviderId }),
    }
  },
  methods: {
    async handleConfirm () {
      await validateModelForm(this.$refs.form)
      const isEdit = this.params.type === 'edit'
      const built = buildAiKeyPayload(this.form, { isEdit })
      if (built.error) {
        this.$message.warning(this.$t(built.error))
        return
      }
      this.loading = true
      try {
        if (isEdit) {
          await this.params.onManager('update', {
            id: this.params.data[0].id,
            managerArgs: { data: built.data },
          })
        } else {
          await this.params.onManager('create', { managerArgs: { data: built.data } })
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
