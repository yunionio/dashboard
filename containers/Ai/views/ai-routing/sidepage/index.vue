<template>
  <base-side-page
    @cancel="cancelSidePage"
    :title="$t('aice.aiproxy.routing')"
    icon="res-ai-routing"
    :res-name="detailData.name"
    :current-tab="params.windowData.currentTab"
    :tabs="detailTabs"
    :loaded="loaded"
    @tab-change="onTabChange">
    <template v-slot:actions>
      <actions :options="singleActions" :row="detailData" button-type="link" button-size="small" />
    </template>
    <component
      :is="params.windowData.currentTab"
      v-bind="playgroundTabProps"
      :res-id="data.id"
      :id="listId"
      :data="detailData"
      :on-manager="onManager"
      :detail-on-manager="onManager"
      :columns="columns"
      :params="tabParams"
      :fixed-filter-labels="fixedFilterLabels"
      :hide-scope="params.windowData.currentTab !== 'health-event-table'"
      @go-tab="handleTabChange"
      @view-requests="handleViewTrafficTargetRequests" />
  </base-side-page>
</template>

<script>
import SidePageMixin from '@/mixins/sidePage'
import WindowsMixin from '@/mixins/windows'
import Actions from '@/components/PageList/Actions'
import AiproxyRequestRecordsPanel from '@Ai/views/aiproxy-usage/components/AiproxyRequestRecordsPanel'
import AiproxyHealthEventTable from '@Ai/components/AiproxyHealthEventTable'
import PlaygroundTab from '@Ai/sections/ResourcePlayground/PlaygroundTab'
import Detail from './Detail'
import AiRoutingAccessPanel from './AiRoutingAccessPanel'
import RoutingModelsList from './RoutingModelsList'
import SingleActionsMixin from '../mixins/singleActions'
import ColumnsMixin from '../mixins/columns'

export default {
  name: 'AiRoutingSidePage',
  components: {
    Detail,
    'routing-access-panel': AiRoutingAccessPanel,
    playground: PlaygroundTab,
    'request-record-table': AiproxyRequestRecordsPanel,
    'health-event-table': AiproxyHealthEventTable,
    RoutingModelsList,
    Actions,
  },
  mixins: [SidePageMixin, WindowsMixin, ColumnsMixin, SingleActionsMixin],
  data () {
    return {
      requestTargetId: '',
      requestAttemptTargetId: '',
      requestTargetLabel: '',
      detailTabs: [
        { label: this.$t('aice.aiproxy.detail'), key: 'detail' },
        { label: this.$t('aice.aiproxy.routing_access'), key: 'routing-access-panel' },
        { label: this.$t('aice.aiproxy.playground.title'), key: 'playground' },
        { label: this.$t('aice.aiproxy.routing_targets_tab'), key: 'routing-models-list' },
        { label: this.$t('aice.aiproxy.request_records'), key: 'request-record-table' },
        { label: this.$t('aice.aiproxy.health_events'), key: 'health-event-table' },
        { label: this.$t('aice.event'), key: 'event-drawer' },
      ],
    }
  },
  computed: {
    listId () {
      switch (this.params.windowData.currentTab) {
        case 'event-drawer':
          return 'EventListForAiRoutingSidePage'
        case 'routing-models-list':
          return 'AiRoutingModelsListForSidePage'
        case 'request-record-table':
          return 'AiRoutingRequestRecordTableForSidePage'
        case 'health-event-table':
          return 'AiRoutingHealthEventTableForSidePage'
        default:
          return ''
      }
    },
    tabParams () {
      if (this.params.windowData.currentTab === 'request-record-table') {
        return {
          route_id: this.data.id,
          ...(this.requestTargetId ? { target_id: this.requestTargetId } : {}),
          ...(this.requestAttemptTargetId ? { attempt_target_id: this.requestAttemptTargetId } : {}),
        }
      }
      if (this.params.windowData.currentTab === 'health-event-table') {
        return { route_id: this.data.id }
      }
      return {}
    },
    fixedFilterLabels () {
      if (this.params.windowData.currentTab !== 'request-record-table') return {}
      const labels = {}
      const routeId = this.data?.id
      if (routeId) {
        labels.route_id = String(this.detailData?.name || this.detailData?.model_key || routeId)
      }
      const targetId = this.requestTargetId || this.requestAttemptTargetId
      if (targetId) {
        const key = this.requestTargetId ? 'target_id' : 'attempt_target_id'
        labels[key] = String(this.requestTargetLabel || targetId)
      }
      return labels
    },
    playgroundTabProps () {
      if (this.params.windowData.currentTab === 'playground') {
        return { targetType: 'routing' }
      }
      return {}
    },
  },
  watch: {
    'data.id' () {
      this.requestTargetId = ''
      this.requestAttemptTargetId = ''
      this.requestTargetLabel = ''
    },
  },
  methods: {
    onTabChange (tab) {
      if (tab !== 'request-record-table') {
        this.requestTargetId = ''
        this.requestAttemptTargetId = ''
        this.requestTargetLabel = ''
      }
      this.handleTabChange(tab)
    },
    handleViewTrafficTargetRequests (payload) {
      let targetId = ''
      let mode = 'final'
      let targetLabel = ''
      if (payload && typeof payload === 'object') {
        targetId = payload.targetId || ''
        mode = payload.mode || 'final'
        targetLabel = payload.targetLabel || ''
      } else {
        targetId = payload || ''
      }
      this.requestTargetId = mode === 'attempt' ? '' : targetId
      this.requestAttemptTargetId = mode === 'attempt' ? targetId : ''
      this.requestTargetLabel = String(targetLabel || '').trim()
      this.handleTabChange('request-record-table')
    },
  },
}
</script>
