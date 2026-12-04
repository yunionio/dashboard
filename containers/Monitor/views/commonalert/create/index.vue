<template>
  <div>
    <page-header :title="$t('monitor.text_13')" />
    <page-body needMarginBottom>
      <alert ref="alertRef" :loading.sync="loading" />
    </page-body>
    <page-footer>
      <div slot="right">
        <form-actions :loading="loading" :ok-text="$t('common.create')" :cancel-text="$t('common.cancel')" @ok="handleConfirm" @cancel="cancel" />
      </div>
    </page-footer>
  </div>
</template>

<script>
import Alert from '../components/new-alert'

export default {
  name: 'CommonalertCreate',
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
    cancel () {
      this.$refs.alertRef.cancel()
    },
    reset () {
      this.$refs.alertRef.reset()
    },
  },
}
</script>
