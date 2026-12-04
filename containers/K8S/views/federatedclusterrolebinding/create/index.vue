<template>
  <div>
    <page-header :title="$t('k8s.text_387')" />
    <page-body needMarginBottom>
      <role-form @submit="submit" ref="formRef" />
    </page-body>
    <page-footer>
      <template class="content" #right>
        <form-actions :loading="loading" :ok-text="$t('common.create')" :cancel-text="$t('dialog.cancel')" @ok="handleConfirm" @cancel="handleCancel" />
      </template>
    </page-footer>
  </div>
</template>

<script>
import RoleForm from '../form'

export default {
  name: 'RbacroleCreate',
  components: {
    RoleForm,
  },
  data () {
    return {
      loading: false,
    }
  },
  methods: {
    handleConfirm () {
      this.$refs.formRef.doCreate()
    },
    handleCancel () {
      this.$router.push('/k8s-federatedclusterrolebinding')
    },
    async submit (data) {
      try {
        this.loading = true
        await new this.$Manager('federatedclusterrolebindings', 'v1').create({ data })
        this.$message.success(this.$t('k8s.text_46'))
        this.loading = false
        this.handleCancel()
      } catch (error) {
        this.loading = false
        throw error
      }
    },
  },
}
</script>
