<template>
  <base-side-page
    @cancel="cancelSidePage"
    :title="$t('aice.llm_deployment')"
    icon="res-llm-deployment"
    :res-name="detailData.name"
    :current-tab="params.windowData.currentTab"
    :tabs="detailTabs"
    :loaded="loaded"
    @tab-change="handleTabChange">
    <template v-slot:actions>
      <actions
        :options="singleActions"
        :row="detailData"
        button-type="link"
        button-size="small" />
    </template>
    <component
      :is="params.windowData.currentTab"
      v-bind="playgroundTabProps"
      :res-id="data.id"
      :id="listId"
      :data="detailData"
      :getParams="getParams"
      :on-manager="onManager"
      :columns="columns" />
  </base-side-page>
</template>

<script>
import SidePageMixin from '@/mixins/sidePage'
import WindowsMixin from '@/mixins/windows'
import Actions from '@/components/PageList/Actions'
import PlaygroundTab from '@Ai/sections/ResourcePlayground/PlaygroundTab'
import Detail from './Detail'
import InstancesList from './InstancesList'
import AiproxyAccessPanel from './AiproxyAccessPanel'
import Monitor from './Monitor'
import SingleActionsMixin from '../mixins/singleActions'
import ColumnsMixin from '../mixins/columns'

export default {
  name: 'LlmDeploymentSidePage',
  components: {
    Detail,
    InstancesList,
    'instances-list': InstancesList,
    AiproxyAccessPanel,
    playground: PlaygroundTab,
    Monitor,
    Actions,
  },
  mixins: [SidePageMixin, WindowsMixin, ColumnsMixin, SingleActionsMixin],
  data () {
    return {
      detailTabs: [
        { label: this.$t('common_386'), key: 'detail' },
        { label: this.$t('aice.llm_deployment.aiproxy_access'), key: 'aiproxy-access-panel' },
        { label: this.$t('aice.aiproxy.playground.title'), key: 'playground' },
        { label: this.$t('aice.llm_deployment.instances'), key: 'instances-list' },
        { label: this.$t('compute.text_608'), key: 'monitor' },
        { label: this.$t('aice.event'), key: 'event-drawer' },
      ],
    }
  },
  computed: {
    getParams () {
      return null
    },
    listId () {
      switch (this.params.windowData.currentTab) {
        case 'event-drawer':
          return 'EventListForLlmDeploymentSidePage'
        case 'instances-list':
          return 'LlmDeploymentInstancesList'
        default:
          return ''
      }
    },
    playgroundTabProps () {
      if (this.params.windowData.currentTab === 'playground') {
        return { targetType: 'deployment' }
      }
      return {}
    },
  },
}
</script>
