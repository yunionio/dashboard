<template>
  <div>
    <page-header :title="$t('dictionary.explorer')" />
    <page-body>
      <monitor-index />
    </page-body>
    <!-- <page-footer>
      <div slot="right">
        <form-actions :loading="loading" :ok-text="$t('common.save')" :cancel-text="$t('common.reset')" @ok="handleConfirm" @cancel="reset" />
      </div>
    </page-footer> -->
  </div>
</template>

<script>
import MonitorIndex from './components/index'

export default {
  name: 'Monitor',
  components: {
    MonitorIndex,
  },
  data () {
    return {
      loading: false,
    }
  },
  methods: {
    handleConfirm () {},
    reset () {},
  },
}
</script>
