import {
  getNameDescriptionTableColumn,
  getStatusTableColumn,
  getProjectTableColumn,
  getTimeTableColumn,
} from '@/utils/common/tableColumn'
import { sizestr } from '@/utils/utils'

export default {
  created () {
    this.columns = [
      getNameDescriptionTableColumn({
        onManager: this.onManager,
        hideField: true,
        slotCallback: row => {
          return (
            <side-page-trigger onTrigger={() => this.handleOpenSidepage(row)}>{row.name}</side-page-trigger>
          )
        },
      }),
      getStatusTableColumn({
        field: 'cache_status',
        title: this.$t('aice.llm_cache_service.cache_status'),
        statusModule: 'llmCache',
      }),
      {
        field: 'version',
        title: this.$t('aice.llm_cache_service.version'),
        formatter: ({ row }) => row.version || '-',
      },
      getStatusTableColumn({
        field: 'version_probe_status',
        title: this.$t('aice.llm_cache_service.version_probe_status'),
        statusModule: 'llmCacheVersionProbe',
      }),
      {
        field: 'enable_p2p',
        title: this.$t('aice.llm_cache_service.enable_p2p'),
        formatter: ({ row }) => row.enable_p2p ? this.$t('common.true') : this.$t('common.false'),
      },
      {
        field: 'memory',
        title: this.$t('aice.memory'),
        formatter: ({ row }) => sizestr(row.memory, 'M', 1024),
      },
      {
        field: 'ready_servers',
        title: this.$t('aice.llm_cache_service.ready_servers'),
        formatter: ({ row }) => `${row.ready_servers || 0}/${row.desired_servers || 0}`,
      },
      {
        field: 'child_count',
        title: this.$t('aice.llm_cache_service.child_count'),
        formatter: ({ row }) => row.child_count || 0,
      },
      {
        field: 'llm_image_name',
        title: this.$t('aice.llm_image'),
      },
      getProjectTableColumn(),
      getTimeTableColumn(),
    ]
  },
}
