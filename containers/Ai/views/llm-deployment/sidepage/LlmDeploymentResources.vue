<template>
  <div v-if="showSection" class="llm-deployment-resources">
    <div class="resources-header">
      <div class="resources-title">{{ $t('aice.llm_deployment.resources.title') }}</div>
      <div v-if="summary" class="resources-summary">
        {{ $t('aice.llm_deployment.resources.summary', {
          instances: summary.instance_count,
          gpus: summary.gpu_count,
        }) }}
      </div>
      <a-button size="small" icon="reload" :loading="loading" @click="fetchData()" />
    </div>

    <a-alert v-if="error" type="error" show-icon :message="error" />

    <a-spin :spinning="loading">
      <a-table
        v-if="rows.length"
        size="small"
        row-key="key"
        :columns="columns"
        :data-source="rows"
        :pagination="false"
        :scroll="{ x: 850 }">
        <template v-slot:gpu="text, row">
          <template v-if="row.gpu">
            <div class="resources-gpu-name">
              <a @click="openGpu(row)">{{ gpuName(row.gpu) }}</a>
            </div>
            <div class="resources-sub">{{ formatAllocation(row.gpu) }}</div>
          </template>
          <span v-else>-</span>
        </template>
        <template v-slot:host="text, row">
          <a v-if="row.instance.host_id" @click="openHost(row)">{{ row.instance.host_name || row.instance.host_id }}</a>
          <span v-else>{{ row.instance.host_name || '-' }}</span>
        </template>
        <template v-slot:instance="text, row">
          <a v-if="row.instance.id" @click="openInstance(row)">{{ row.instance.name || row.instance.id }}</a>
          <div class="resources-sub resources-instance-status">
            <status v-if="row.instance.status" :status="row.instance.status" status-module="server" />
            <span v-if="formatRole(row.instance) !== '-'" class="resources-role">{{ formatRole(row.instance) }}</span>
          </div>
        </template>
        <template v-slot:containers="text, row">
          <div v-if="row.containers.length" class="resources-container-list">
            <div v-for="container in row.containers" :key="container.id" class="resources-container-item">
              <a @click="openContainer(row, container)">{{ container.name }}</a>
              <status v-if="container.status" :status="container.status" status-module="container" />
            </div>
          </div>
          <span v-else>-</span>
        </template>
        <template v-slot:actions="text, row">
          <div class="resources-actions">
            <a-dropdown v-if="row.containers.length > 1">
              <a-button size="small" :disabled="!canExec(row)">
                {{ $t('aice.llm_deployment.resources.terminal') }}
                <a-icon type="down" />
              </a-button>
              <a-menu slot="overlay" @click="onExecMenuClick(row, $event)">
                <a-menu-item
                  v-for="container in row.containers"
                  :key="container.id"
                  :disabled="!isContainerRunning(container)">
                  {{ container.name }}
                </a-menu-item>
              </a-menu>
            </a-dropdown>
            <a-button
              v-else
              size="small"
              :disabled="!canExec(row)"
              @click="openExec(row, row.containers[0] && row.containers[0].id)">
              {{ $t('aice.llm_deployment.resources.terminal') }}
            </a-button>
            <a-button
              size="small"
              :disabled="!row.instance.server_id"
              @click="openLogs(row)">
              {{ $t('aice.llm_deployment.resources.logs') }}
            </a-button>
          </div>
        </template>
      </a-table>
      <a-empty v-else-if="!loading && !error" :description="$t('aice.llm_deployment.resources.no_data')" />
    </a-spin>

    <a-modal
      :visible="logVisible"
      :title="logTitle"
      :footer="null"
      width="92vw"
      wrap-class-name="llm-deployment-log-modal"
      :destroy-on-close="true"
      @cancel="closeLogs">
      <log
        v-if="logVisible && logGuestId"
        :key="logGuestId"
        :data="{ guest_id: logGuestId }"
        :height="logHeight" />
    </a-modal>
  </div>
</template>

<script>
import WindowsMixin from '@/mixins/windows'
import Log from '@Compute/views/pod-container/sidepage/Log'

const RESOURCE_POLL_INTERVAL = 5000
const PENDING_CONTAINER_STATUSES = new Set(['creating', 'starting', 'probing', 'restarting', 'start_restart'])
const PENDING_INSTANCE_STATUSES = new Set(['creating', 'starting', 'probing', 'deploying', 'syncing', 'restarting', 'start_restart', 'start_syncstatus'])
const PENDING_DEPLOYMENT_STATUSES = new Set(['creating', 'deploying', 'syncing', 'restarting', 'importing_model', 'creating_sku'])

export default {
  name: 'LlmDeploymentResources',
  components: {
    Log,
  },
  mixins: [WindowsMixin],
  props: {
    data: {
      type: Object,
      required: true,
    },
  },
  data () {
    return {
      loading: false,
      error: '',
      resources: null,
      requestSeq: 0,
      pollTimer: null,
      viewportHeight: typeof window !== 'undefined' ? window.innerHeight : 900,
      logVisible: false,
      logGuestId: '',
      logTitle: '',
      columns: [
        {
          title: this.$t('aice.llm_deployment.resources.gpu'),
          key: 'gpu',
          width: 170,
          scopedSlots: { customRender: 'gpu' },
        },
        {
          title: this.$t('aice.llm_deployment.resources.host'),
          key: 'host',
          width: 140,
          scopedSlots: { customRender: 'host' },
        },
        {
          title: this.$t('aice.llm_deployment.resources.instance'),
          key: 'instance',
          width: 170,
          scopedSlots: { customRender: 'instance' },
        },
        {
          title: this.$t('aice.llm_deployment.resources.containers'),
          key: 'containers',
          width: 190,
          scopedSlots: { customRender: 'containers' },
        },
        {
          title: this.$t('aice.llm_deployment.resources.actions'),
          key: 'actions',
          width: 180,
          scopedSlots: { customRender: 'actions' },
        },
      ],
    }
  },
  computed: {
    deploymentId () {
      return this.data && this.data.id
    },
    deploymentStatus () {
      return this.data && this.data.status
    },
    deploymentStatusPending () {
      return PENDING_DEPLOYMENT_STATUSES.has(this.deploymentStatus)
    },
    summary () {
      return this.resources && this.resources.summary
    },
    hasAllocatedResources () {
      if (this.summary && Number(this.summary.gpu_count) > 0) return true
      const gpus = this.resources && this.resources.resources && this.resources.resources.gpus
      return Array.isArray(gpus) && gpus.length > 0
    },
    showSection () {
      return this.hasAllocatedResources || Boolean(this.error)
    },
    logHeight () {
      return Math.max(420, this.viewportHeight - 280)
    },
    rows () {
      const resourceSet = this.resources && this.resources.resources
      if (!resourceSet) return []
      const instances = Array.isArray(resourceSet.instances) ? resourceSet.instances : []
      const gpus = Array.isArray(resourceSet.gpus) ? resourceSet.gpus : []
      const containers = Array.isArray(resourceSet.containers) ? resourceSet.containers : []
      const gpuByInstance = {}
      gpus.forEach(gpu => {
        if (!gpuByInstance[gpu.instance_id]) gpuByInstance[gpu.instance_id] = []
        gpuByInstance[gpu.instance_id].push(gpu)
      })
      const containerByInstance = {}
      containers.forEach(container => {
        if (!containerByInstance[container.instance_id]) containerByInstance[container.instance_id] = []
        containerByInstance[container.instance_id].push(container)
      })
      const rows = []
      instances.forEach(instance => {
        const list = gpuByInstance[instance.id] || []
        const instanceContainers = containerByInstance[instance.id] || []
        if (!list.length) {
          rows.push({
            key: `${instance.id}-none`,
            instance,
            gpu: null,
            containers: instanceContainers,
          })
          return
        }
        list.forEach(gpu => {
          rows.push({
            key: `${instance.id}-${gpu.isolated_device_id}`,
            instance,
            gpu,
            containers: instanceContainers,
          })
        })
      })
      return rows
    },
  },
  watch: {
    deploymentId (val) {
      this.clearPoll()
      if (val) this.fetchData()
    },
    deploymentStatus (val, oldVal) {
      if (val && val !== oldVal) {
        this.fetchData(true)
      }
    },
  },
  mounted () {
    if (this.deploymentId) this.fetchData()
    window.addEventListener('resize', this.handleViewportResize)
  },
  beforeDestroy () {
    this.clearPoll()
    window.removeEventListener('resize', this.handleViewportResize)
  },
  methods: {
    handleViewportResize () {
      this.viewportHeight = window.innerHeight
    },
    clearPoll () {
      if (this.pollTimer) {
        clearTimeout(this.pollTimer)
        this.pollTimer = null
      }
    },
    shouldPoll () {
      if (!this.deploymentId) return false
      const resourceSet = this.resources && this.resources.resources
      if (resourceSet) {
        const containers = Array.isArray(resourceSet.containers) ? resourceSet.containers : []
        if (containers.some(container => PENDING_CONTAINER_STATUSES.has(container && container.status))) {
          return true
        }
        const instances = Array.isArray(resourceSet.instances) ? resourceSet.instances : []
        if (instances.some(instance => PENDING_INSTANCE_STATUSES.has(instance && instance.status))) {
          return true
        }
      }
      return this.deploymentStatusPending
    },
    schedulePoll () {
      this.clearPoll()
      if (this._isDestroyed || !this.shouldPoll()) return
      this.pollTimer = setTimeout(() => {
        this.pollTimer = null
        if (this._isDestroyed) return
        this.fetchData(true)
      }, RESOURCE_POLL_INTERVAL)
    },
    async fetchData (silent = false) {
      if (typeof silent !== 'boolean') silent = false
      const id = this.deploymentId
      if (!id) return
      const seq = ++this.requestSeq
      if (!silent) {
        this.clearPoll()
        this.loading = true
        this.error = ''
      }
      try {
        const res = await new this.$Manager('llm_deployments').getSpecific({
          id,
          spec: 'resources',
        })
        if (seq !== this.requestSeq) return
        this.resources = res.data || null
        this.error = ''
      } catch (e) {
        if (seq !== this.requestSeq) return
        if (!silent) {
          this.resources = null
          this.error = this.$t('aice.llm_deployment.resources.load_failed')
        }
      } finally {
        if (seq === this.requestSeq) {
          if (!silent) this.loading = false
          this.schedulePoll()
        }
      }
    },
    gpuName (gpu) {
      const name = gpu.model || gpu.name || gpu.isolated_device_id
      if (gpu.index !== undefined && gpu.index !== null && Number(gpu.index) >= 0) {
        return `${name} #${gpu.index}`
      }
      return name
    },
    formatGiB (mb) {
      const value = Number(mb || 0)
      if (!value) return '-'
      return (value / 1024).toFixed(1) + ' GiB'
    },
    formatAllocation (gpu) {
      const total = Number(gpu.memory_size_mb || 0)
      const allocated = Number(gpu.allocated_memory_mb || 0)
      if (allocated > 0 && total > 0 && allocated < total) {
        const mode = gpu.sharing_mode ? `${gpu.sharing_mode} ${this.$t('aice.llm_deployment.resources.slice')}：` : ''
        return `${mode}${this.$t('aice.llm_deployment.resources.memory')} ${this.formatGiB(allocated)} / ${this.formatGiB(total)}`
      }
      if (total > 0) {
        return `${this.$t('aice.llm_deployment.resources.whole_card')} ${this.formatGiB(total)}`
      }
      return allocated > 0 ? this.formatGiB(allocated) : '-'
    },
    formatRole (instance) {
      const parts = []
      if (instance.dist_role === 'leader') {
        parts.push(this.$t('aice.llm_deployment.dist_role.leader_option'))
      } else if (instance.dist_role === 'follower') {
        parts.push(this.$t('aice.llm_deployment.dist_role.follower_option'))
      }
      if (instance.pd_role) {
        const key = `aice.llm_deployment.pd.role.${instance.pd_role}`
        parts.push(this.$te(key) ? this.$t(key) : instance.pd_role)
      }
      return parts.length ? parts.join(' · ') : '-'
    },
    isContainerRunning (container) {
      return !container.status || container.status === 'running' || container.status === 'probing'
    },
    canExec (row) {
      return row.containers.some(container => this.isContainerRunning(container))
    },
    onExecMenuClick (row, event) {
      this.openExec(row, event && event.key)
    },
    async openExec (row, containerId) {
      if (!containerId) return
      try {
        const { data } = await new this.$Manager('webconsole', 'v1').objectRpc({
          methodname: 'DoContainerExec',
          params: {
            container_id: containerId,
          },
        })
        this.$openWebConsole({
          ...data,
          extra_param_str: '&resource=containers',
        })
      } catch (e) {
        this.$message.error(this.$t('aice.llm_deployment.resources.exec_failed'))
      }
    },
    openLogs (row) {
      if (!row.instance.server_id) return
      this.logGuestId = row.instance.server_id
      this.logTitle = this.$t('aice.llm_deployment.resources.logs_title', {
        name: row.instance.name || row.instance.id,
      })
      this.logVisible = true
    },
    closeLogs () {
      this.logVisible = false
      this.logGuestId = ''
      this.logTitle = ''
    },
    openContainer (row, container) {
      if (!container || !container.id) return
      this.sidePageTriggerHandle(this, 'VmPodContainerSidePage', {
        id: container.id,
        resource: 'containers',
        getParams: () => ({ details: true, with_meta: true }),
      })
    },
    openGpu (row) {
      if (!row.gpu || !row.gpu.isolated_device_id) return
      this.sidePageTriggerHandle(this, 'GpuSidePage', {
        id: row.gpu.isolated_device_id,
        resource: 'isolated_devices',
        getParams: () => ({ details: true, with_meta: true }),
        showMonitor: true,
      })
    },
    openHost (row) {
      if (!row.instance.host_id) return
      this.sidePageTriggerHandle(this, 'HostSidePage', {
        id: row.instance.host_id,
        resource: 'hosts',
      })
    },
    openInstance (row) {
      if (!row.instance.id) return
      this.sidePageTriggerHandle(this, 'LlmSidePage', {
        id: row.instance.id,
        resource: 'llms',
        getParams: () => ({
          scope: this.$store.getters.scope,
          details: true,
        }),
      })
    },
  },
}
</script>

<style lang="less" scoped>
.llm-deployment-resources {
  margin: 0 0 16px;
  padding: 12px 16px;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 4px;
}
.resources-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}
.resources-title {
  color: #303133;
  font-size: 14px;
  font-weight: 500;
}
.resources-summary {
  margin-left: auto;
  color: #606266;
  font-size: 12px;
}
.resources-gpu-name {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}
.resources-sub {
  margin-top: 2px;
  color: #909399;
  font-size: 12px;
}
.resources-instance-status {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}
.resources-role {
  color: #606266;
}
.resources-container-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.resources-container-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}
.resources-container-item > a {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.resources-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
</style>

<style lang="less">
.llm-deployment-log-modal {
  .ant-modal {
    max-width: 1600px;
    top: 24px;
    padding-bottom: 24px;
  }
  .ant-modal-body {
    max-height: calc(100vh - 140px);
    overflow: auto;
  }
  #k8s-xterm {
    margin-top: 12px;
  }
}
</style>
