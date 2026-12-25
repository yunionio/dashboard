<template>
  <base-dialog :width="860" @cancel="cancelDialog">
    <div slot="header">{{ $t('aice.aiproxy.route_test.tab') }}</div>
    <div slot="body">
      <routing-test v-if="params.resId" :res-id="params.resId" :data="params.data || {}" />
    </div>
    <div slot="footer">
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
}
</script>
