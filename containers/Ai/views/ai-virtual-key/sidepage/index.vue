<template>
  <base-side-page
    @cancel="cancelSidePage"
    :title="$t('aice.aiproxy.virtual_key')"
    icon="res-ai-virtual-key"
    :res-name="detailData.name"
    :current-tab="params.windowData.currentTab"
    :tabs="detailTabs"
    :loaded="loaded"
    @tab-change="handleTabChange">
    <template v-slot:actions>
      <actions :options="singleActions" :row="detailData" button-type="link" button-size="small" />
    </template>
    <component
      :is="params.windowData.currentTab"
      :res-id="data.id"
      :id="listId"
      :data="detailData"
      :on-manager="onManager"
      :columns="columns"
      :params="tabParams"
      :fixed-filter-labels="fixedFilterLabels" />
  </base-side-page>
</template>

<script>
import SidePageMixin from '@/mixins/sidePage'
import WindowsMixin from '@/mixins/windows'
import Actions from '@/components/PageList/Actions'
import AiproxyRequestRecordsPanel from '@Ai/views/aiproxy-usage/components/AiproxyRequestRecordsPanel'
import Detail from './Detail'
import SingleActionsMixin from '../mixins/singleActions'
import ColumnsMixin from '../mixins/columns'

export default {
  name: 'AiVirtualKeySidePage',
  components: {
    Detail,
    Actions,
    'request-record-table': AiproxyRequestRecordsPanel,
  },
  mixins: [SidePageMixin, WindowsMixin, ColumnsMixin, SingleActionsMixin],
  data () {
    return {
      detailTabs: [
        { label: this.$t('common_386'), key: 'detail' },
        { label: this.$t('aice.aiproxy.request_records'), key: 'request-record-table' },
        { label: this.$t('aice.event'), key: 'event-drawer' },
      ],
    }
  },
  computed: {
    listId () {
      switch (this.params.windowData.currentTab) {
        case 'event-drawer':
          return 'EventListForAiVirtualKeySidePage'
        case 'request-record-table':
          return 'AiVirtualKeyRequestRecordTableForSidePage'
        default:
          return ''
      }
    },
    tabParams () {
      if (this.params.windowData.currentTab === 'request-record-table') {
        return { api_key_id: this.data.id }
      }
      return {}
    },
    fixedFilterLabels () {
      if (this.params.windowData.currentTab !== 'request-record-table') return {}
      const id = this.data?.id || this.detailData?.id
      const label = this.detailData?.name || this.detailData?.display_key || id
      return id ? { api_key_id: label } : {}
    },
  },
}
</script>
