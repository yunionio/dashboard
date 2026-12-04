<template>
  <div>
    <page-header :title="$t('monitor.action.update', [$t('dictionary.commonalert')])" />
    <page-body needMarginBottom>
      <alert ref="alertRef" :isUpdate="true" :commonalertId="$route.params.id" :loading.sync="loading" />
    </page-body>
    <page-footer>
      <div slot="right">
        <form-actions :loading="loading" :ok-text="$t('common.save')" :cancel-text="$t('common.cancel')" @ok="handleConfirm" @cancel="cancel" />
      </div>
    </page-footer>
  </div>
</template>

<script>
import Alert from '../components/new-alert'

export default {
  name: 'CommonalertUpdate',
  components: {
    Alert,
  },
  data () {
    return {
      loading: false,
    }
  },
  methods: {
    handleConfirm () {
      this.$refs.alertRef.submit()
    },
    reset () {
      this.$refs.alertRef.reset()
    },
    cancel () {
      this.$refs.alertRef.cancel()
    },
  },
}
</script>
