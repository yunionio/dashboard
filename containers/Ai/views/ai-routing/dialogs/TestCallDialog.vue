<template>
  <base-dialog :width="860" @cancel="cancelDialog">
    <div slot="header">{{ $t('aice.aiproxy.route_test.tab') }}</div>
    <div slot="body">
      <routing-test
        v-if="params.resId"
        ref="testPanel"
        :res-id="params.resId"
        :data="params.data || {}"
        @loading-change="testLoading = $event" />
    </div>
    <div slot="footer">
      <a-button
        type="primary"
        class="mr-2"
        :loading="testLoading"
        :disabled="!params.resId"
        @click="handleRunTest">
        {{ $t('aice.aiproxy.route_test.run') }}
      </a-button>
      <a-button @click="cancelDialog">{{ $t('aice.aiproxy.dialog_close') }}</a-button>
    </div>
  </base-dialog>
</template>

<script>
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import TestCall from '../sidepage/TestCall'

export default {
  name: 'AiRoutingTestCallDialog',
  components: { 'routing-test': TestCall },
  mixins: [DialogMixin, WindowsMixin],
  data () {
    return {
      testLoading: false,
    }
  },
  methods: {
    handleRunTest () {
      const panel = this.$refs.testPanel
      if (panel && typeof panel.runTest === 'function') {
        panel.runTest()
      }
    },
  },
}
</script>
