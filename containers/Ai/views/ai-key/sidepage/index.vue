<template>
  <base-side-page
    @cancel="cancelSidePage"
    :title="$t('aice.aiproxy.api_key')"
    icon="res-server"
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
      :hide-scope="true" />
  </base-side-page>
</template>

<script>
import SidePageMixin from '@/mixins/sidePage'
import WindowsMixin from '@/mixins/windows'
import Actions from '@/components/PageList/Actions'
import AiproxyHealthEventTable from '@Ai/components/AiproxyHealthEventTable'
import Detail from './Detail'
import SingleActionsMixin from '../mixins/singleActions'
import ColumnsMixin from '../mixins/columns'

export default {
  name: 'AiKeySidePage',
  components: {
    Detail,
    Actions,
    'health-event-table': AiproxyHealthEventTable,
  },
  mixins: [SidePageMixin, WindowsMixin, ColumnsMixin, SingleActionsMixin],
  data () {
    return {
      detailTabs: [
        { label: this.$t('common_386'), key: 'detail' },
        { label: this.$t('aice.aiproxy.health_events'), key: 'health-event-table' },
        { label: this.$t('aice.event'), key: 'event-drawer' },
      ],
    }
  },
  computed: {
    listId () {
      switch (this.params.windowData.currentTab) {
        case 'event-drawer':
          return 'EventListForAiKeySidePage'
        case 'health-event-table':
          return 'AiKeyHealthEventTableForSidePage'
        default:
          return ''
      }
    },
    tabParams () {
      if (this.params.windowData.currentTab === 'health-event-table') {
        return { scope_type: 'key', scope_id: this.data.id }
      }
      return {}
    },
  },
}
</script>
