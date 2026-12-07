import i18n from '@/locales'
import store from '@/store'

export function solWebConsole (manager, host, onData, createDialog) {
  var hostId = host.host_id // if it is a baremetal server
  if (!hostId) {
    hostId = host.id
  }
  return {
    label: i18n.t('compute.text_342'),
    permission: 'hosts_get_ipmi',
    action: () => {
      const success = () => {
        manager.objectRpc({
          methodname: 'DoBaremetalConnect',
          objId: hostId,
        }).then(({ data }) => {
          onData(host, { ...data, extra_param_str: `&instance_name=SOL ${host.name}&ips=${host.ips}` })
        })
      }
      if (store.getters.userInfo.enable_mfa && store.state.auth.auth.system_totp_on && createDialog) {
        createDialog('SecretVertifyDialog', {
          success,
        })
      } else {
        success()
      }
    },
    meta: () => {
      const ret = {
        validate: host.status === 'running',
      }
      return ret
    },
  }
}

// 获取 server 的 ssh 端口（接口返回 { port: 0 } 表示未配置），RDP 复用该端口
export async function getServerSshPort (manager, id, fallback = { username: '', port: 22 }) {
  if (!manager || !id) return fallback
  try {
    const { data } = await manager.getSpecific({ id, spec: 'sshport' })
    return data || fallback
  } catch (e) {
    // 接口不可用时忽略，使用默认端口
  }
  return fallback
}

function withMfa (createDialog, success) {
  if (store.getters.userInfo.enable_mfa && store.state.auth.auth.system_totp_on && createDialog) {
    createDialog('SecretVertifyDialog', {
      success,
    })
  } else {
    success()
  }
}

export function jnlpConsole (manager, host, createDialog, options = {}) {
  return {
    label: i18n.t('compute.bmc_console'),
    action: () => {
      withMfa(createDialog, () => {
        // 立即弹出对话框，由对话框内请求 detect-bmc-consoles 并展示 loading
        createDialog('BmcConsoleDialog', {
          host,
          manager,
          webconsoleManager: options.webconsoleManager,
          openWebConsole: options.openWebConsole,
        })
      })
    },
  }
}
