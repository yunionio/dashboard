<template>
  <base-dialog @cancel="cancelDialog" :width="400">
    <div slot="header">{{ $t('compute.bmc_console') }}</div>
    <div slot="body">
      <a-spin :spinning="detecting || loading">
        <div class="bmc-console-body">
          <template v-if="!detecting && consoleOptions.length">
            <div
              v-for="item in consoleOptions"
              :key="item.key"
              class="bmc-console-item"
              @click="handleOpen(item.key)">
              <div class="bmc-console-item__icon">
                <span class="bmc-console-item__badge">{{ item.badge }}</span>
              </div>
              <div class="bmc-console-item__content">
                <div class="bmc-console-item__title">{{ item.title }}</div>
                <div class="bmc-console-item__desc">{{ item.desc }}</div>
              </div>
              <a-icon type="right" class="bmc-console-item__arrow" />
            </div>
          </template>
          <a-empty
            v-else-if="!detecting && !consoleOptions.length"
            :image="simpleImage"
            :description="$t('compute.bmc_console_unsupported')" />
          <div v-else class="bmc-console-placeholder" />
        </div>
      </a-spin>
    </div>
    <div slot="footer">
      <a-button @click="cancelDialog">{{ $t('dialog.cancel') }}</a-button>
    </div>
  </base-dialog>
</template>

<script>
import { Empty } from 'ant-design-vue'
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'

export default {
  name: 'BmcConsoleDialog',
  mixins: [DialogMixin, WindowsMixin],
  data () {
    return {
      detecting: true,
      loading: false,
      simpleImage: Empty.PRESENTED_IMAGE_SIMPLE,
      consoleOptions: [],
    }
  },
  created () {
    this.detectConsoles()
  },
  methods: {
    isEnabled (val) {
      return val === true || val === 'true' || val === 1 || val === '1'
    },
    buildOptions (payload = {}) {
      const options = []
      if (this.isEnabled(payload.sol)) {
        options.push({
          key: 'sol',
          badge: 'SOL',
          title: this.$t('compute.text_342'),
          desc: this.$t('compute.bmc_console.sol_tip'),
        })
      }
      if (this.isEnabled(payload.jnlp)) {
        options.push({
          key: 'jnlp',
          badge: 'JNLP',
          title: this.$t('compute.text_351'),
          desc: this.$t('compute.bmc_console.jnlp_tip'),
        })
      }
      if (this.isEnabled(payload.h5)) {
        options.push({
          key: 'h5',
          badge: 'H5',
          title: this.$t('compute.html5_console'),
          desc: this.$t('compute.bmc_console.h5_tip'),
        })
      }
      if (this.isEnabled(payload.pikvm)) {
        options.push({
          key: 'pikvm',
          badge: 'PiKVM',
          title: this.$t('compute.pikvm_console'),
          desc: this.$t('compute.bmc_console.pikvm_tip'),
        })
      }
      return options
    },
    async detectConsoles () {
      this.detecting = true
      try {
        const { data } = await this.params.manager.performAction({
          id: this.params.host.id,
          action: 'detect-bmc-consoles',
        })
        // 兼容直接返回或包在 data 字段中的结构
        const payload = (data && typeof data === 'object' && (data.h5 !== undefined || data.jnlp !== undefined || data.sol !== undefined || data.pikvm !== undefined))
          ? data
          : ((data && data.data) || {})
        this.consoleOptions = this.buildOptions(payload)
      } catch (error) {
        this.consoleOptions = []
      } finally {
        this.detecting = false
      }
    },
    handleOpen (key) {
      if (key === 'sol') return this.openSol()
      if (key === 'jnlp') return this.openJnlp()
      if (key === 'h5') return this.openHtml5()
      if (key === 'pikvm') return this.openPiKvm()
    },
    async openSol () {
      if (!this.params.webconsoleManager || !this.params.openWebConsole) return
      this.loading = true
      try {
        const host = this.params.host
        const hostId = host.host_id || host.id
        const { data } = await this.params.webconsoleManager.objectRpc({
          methodname: 'DoBaremetalConnect',
          objId: hostId,
        })
        this.params.openWebConsole(host, {
          ...data,
          extra_param_str: `&instance_name=SOL ${host.name}&ips=${host.ips}`,
        })
        this.cancelDialog()
      } catch (error) {
        throw error
      } finally {
        this.loading = false
      }
    },
    async openJnlp () {
      this.loading = true
      try {
        const res = await this.params.manager.getSpecific({
          id: this.params.host.id,
          spec: 'jnlp',
        })
        const blob = new Blob([res.data.jnlp], { type: 'application/x-java-jnlp-file' })
        const url = window.URL.createObjectURL(blob)
        const fileName = `${this.params.host.name}.jnlp`
        const linkDom = document.createElement('a')
        linkDom.href = url
        linkDom.setAttribute('download', fileName)
        document.body.appendChild(linkDom)
        linkDom.click()
        document.body.removeChild(linkDom)
        window.URL.revokeObjectURL(url)
        this.cancelDialog()
      } catch (error) {
        throw error
      } finally {
        this.loading = false
      }
    },
    async openHtml5 () {
      this.loading = true
      try {
        const res = await this.params.manager.getSpecific({
          id: this.params.host.id,
          spec: 'html5-console',
        })
        const url = typeof res.data === 'string' ? res.data : (res.data && (res.data.url || res.data.html5_console))
        if (url) {
          window.open(url, '_blank')
        }
        this.cancelDialog()
      } catch (error) {
        throw error
      } finally {
        this.loading = false
      }
    },
    async openPiKvm () {
      this.loading = true
      try {
        const success = () => {
          const params = {}
          this.params.webconsoleManager.performAction({
            id: 'baremetal',
            action: this.params.host.id,
            data: params,
          }).then(({ data }) => {
            this.openWebConsole(this.params.host, data)
          })
        }
        if (this.enableMFA) {
          this.createDialog('SecretVertifyDialog', {
            success,
          })
        } else {
          success()
        }
      } catch (error) {
        throw error
      } finally {
        this.loading = false
      }
    },
    openWebConsole (obj, data, protocol) {
      this.$openWebConsole(data)
    },
  },
}
</script>

<style lang="less" scoped>
.bmc-console-body {
  min-height: 96px;
}
.bmc-console-placeholder {
  min-height: 96px;
}
.bmc-console-item {
  display: flex;
  align-items: center;
  padding: 12px 14px;
  margin-bottom: 10px;
  border: 1px solid #e8e8e8;
  border-radius: 6px;
  cursor: pointer;
  transition: all .2s;
  &:last-child {
    margin-bottom: 0;
  }
  &:hover {
    border-color: #1890ff;
    background: #f5f9ff;
  }
  &__icon {
    flex-shrink: 0;
    width: 48px;
    height: 40px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: 12px;
    color: #595959;
    background: #f5f5f5;
    border: 1px solid #e8e8e8;
  }
  &__badge {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.5px;
    line-height: 1;
    color: #8c8c8c;
  }
  &__content {
    flex: 1;
    min-width: 0;
    overflow: hidden;
  }
  &__title {
    font-size: 14px;
    font-weight: 500;
    color: rgba(0, 0, 0, .85);
    line-height: 22px;
  }
  &__desc {
    font-size: 12px;
    color: rgba(0, 0, 0, .45);
    line-height: 20px;
    margin-top: 2px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  &__arrow {
    flex-shrink: 0;
    color: rgba(0, 0, 0, .25);
    margin-left: 8px;
  }
}
</style>
