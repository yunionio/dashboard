<template>
  <base-dialog :width="920" @cancel="cancelDialog">
    <div slot="header">{{ $t('aice.aiproxy.preview.tab') }}</div>
    <div slot="body">
      <routing-preview v-if="params.resId" :res-id="params.resId" :data="params.data || {}" />
    </div>
    <div slot="footer">
      <a-button @click="cancelDialog">{{ $t('aice.aiproxy.dialog_close') }}</a-button>
    </div>
  </base-dialog>
</template>

<script>
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import Preview from '../sidepage/Preview'

export default {
  name: 'AiRoutingPreviewDialog',
  components: { 'routing-preview': Preview },
  mixins: [DialogMixin, WindowsMixin],
}
</script>
