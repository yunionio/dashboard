<template>
  <detail
    :on-manager="onManager"
    :data="data"
    :base-info="baseInfo"
    status-module="llmCache"
    status-key="cache_status"
    resource="llm_cache_services" />
</template>

<script>
import { sizestr } from '@/utils/utils'
import WindowsMixin from '@/mixins/windows'
import { fetchHostNameMap } from '@Ai/utils/hostNames'

export default {
  name: 'LlmCacheServiceDetail',
  mixins: [WindowsMixin],
  props: {
    data: {
      type: Object,
      required: true,
    },
    onManager: {
      type: Function,
      required: true,
    },
  },
  data () {
    return {
      hostNamesMap: {},
    }
  },
  computed: {
    baseInfo () {
      return [
        {
          field: 'version',
          title: this.$t('aice.llm_cache_service.version'),
          formatter: ({ row }) => row.version || '-',
        },
        {
          field: 'version_probe_status',
          title: this.$t('aice.llm_cache_service.version_probe_status'),
          slots: {
            default: ({ row }) => {
              if (!row.version_probe_status) return '-'
              return [<status status={row.version_probe_status} statusModule="llmCacheVersionProbe" />]
            },
          },
        },
        {
          field: 'version_probe_message',
          title: this.$t('aice.llm_cache_service.version_probe_message'),
          formatter: ({ row }) => row.version_probe_message || '-',
        },
        {
          field: 'llm_image_name',
          title: this.$t('aice.llm_image'),
          slots: {
            default: ({ row }) => {
              const text = row.llm_image_name || row.llm_image_id || '-'
              if (!row.llm_image_id) return text
              return [
                <list-body-cell-wrap copy hideField={true} field="llm_image_name" row={row} message={text}>
                  <side-page-trigger permission="llm_images_get" name="LlmImageSidePage" id={row.llm_image_id} vm={this}>{text}</side-page-trigger>
                </list-body-cell-wrap>,
              ]
            },
          },
        },
        {
          field: 'memory',
          title: this.$t('aice.memory'),
          formatter: ({ row }) => row.memory != null ? sizestr(row.memory, 'M', 1024) : '-',
        },
        {
          field: 'chunk_size',
          title: this.$t('aice.llm_cache_service.chunk_size'),
          formatter: ({ row }) => row.chunk_size || '-',
        },
        {
          field: 'enable_p2p',
          title: this.$t('aice.llm_cache_service.enable_p2p'),
          formatter: ({ row }) => row.enable_p2p ? this.$t('common.true') : this.$t('common.false'),
        },
        {
          field: 'isolated_ipc',
          title: this.$t('aice.llm_cache_service.isolated_ipc'),
          formatter: ({ row }) => row.isolated_ipc ? this.$t('common.true') : this.$t('common.false'),
        },
        {
          field: 'eviction_policy',
          title: this.$t('aice.llm_cache_service.eviction_policy'),
          formatter: ({ row }) => row.eviction_policy || '-',
        },
        {
          field: 'eviction_trigger_watermark',
          title: this.$t('aice.llm_cache_service.eviction_trigger_watermark'),
          formatter: ({ row }) => {
            if (row.eviction_trigger_watermark === undefined || row.eviction_trigger_watermark === null) return '-'
            return row.eviction_trigger_watermark
          },
        },
        {
          field: 'eviction_ratio',
          title: this.$t('aice.llm_cache_service.eviction_ratio'),
          formatter: ({ row }) => {
            if (row.eviction_ratio === undefined || row.eviction_ratio === null) return '-'
            return row.eviction_ratio
          },
        },
        {
          field: 'prefer_hosts',
          title: this.$t('aice.local_path_import.prefer_hosts'),
          slots: {
            default: ({ row }) => {
              const hosts = row.prefer_hosts
              if (!Array.isArray(hosts) || !hosts.length) return '-'
              return (
                <div>
                  {hosts.map(id => (
                    <div key={id}>
                      <side-page-trigger permission="hosts_get" name="HostSidePage" id={id} vm={this}>
                        {this.hostNamesMap[id] || id}
                      </side-page-trigger>
                    </div>
                  ))}
                </div>
              )
            },
          },
        },
        {
          field: 'network_id',
          title: this.$t('compute.text_104'),
          slots: {
            default: ({ row }) => {
              const text = row.network || row.network_id || '-'
              if (!row.network_id) return text
              return [
                <list-body-cell-wrap copy hideField={true} field="network" row={row} message={text}>
                  <side-page-trigger permission="networks_get" name="NetworkSidePage" id={row.network_id} vm={this}>{text}</side-page-trigger>
                </list-body-cell-wrap>,
              ]
            },
          },
        },
        {
          field: 'ready_servers',
          title: this.$t('aice.llm_cache_service.ready_servers'),
          formatter: ({ row }) => `${row.ready_servers || 0}/${row.desired_servers || 0}`,
        },
        {
          field: 'coordinator_ready',
          title: this.$t('aice.llm_cache_service.coordinator_ready'),
          formatter: ({ row }) => {
            if (!row.enable_p2p) return '-'
            return row.coordinator_ready ? this.$t('common.true') : this.$t('common.false')
          },
        },
        {
          field: 'child_count',
          title: this.$t('aice.llm_cache_service.child_count'),
          formatter: ({ row }) => row.child_count || 0,
        },
      ]
    },
  },
  watch: {
    'data.prefer_hosts': {
      handler () {
        this.fetchPreferHostNames()
      },
      deep: true,
    },
  },
  created () {
    this.fetchPreferHostNames()
  },
  methods: {
    async fetchPreferHostNames () {
      const hosts = this.data?.prefer_hosts
      if (!Array.isArray(hosts) || hosts.length === 0) {
        this.hostNamesMap = {}
        return
      }
      const map = await fetchHostNameMap(hosts, { scope: this.$store.getters.scope })
      this.hostNamesMap = map
    },
  },
}
</script>
