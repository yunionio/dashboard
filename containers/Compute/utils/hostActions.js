import i18n from '@/locales'
import { commonUnabled } from '../views/vminstance/utils'
import { getStartAction as getBaremetalStartAction } from '../views/baremetal/utils/startActions'
import { hostsNoIpmiTip, baremetalNoIpmiTip } from './ipmi'
export function hostCommonActions (hostList) {
  return [
    {
      label: hostList.$t('compute.text_272'),
      permission: 'hosts_perform_start',
      requireListSelect: {
        tooltip: () => hostList.$t('compute.text_823'),
      },
      action: (obj) => {
        hostList.list.batchPerformAction('start', null, hostList.list.steadyStatus)
      },
      meta: () => {
        const noIpmi = hostsNoIpmiTip(hostList.list.selectedItems)
        if (noIpmi) return noIpmi
        for (let i = 0; i < hostList.list.selectedItems.length; i++) {
          const obj = hostList.list.selectedItems[i]
          if (!obj.is_baremetal) {
            return {
              validate: false,
              tooltip: hostList.$t('compute.text_823'),
            }
          }
          if (obj.server_id && obj.host_type === 'baremetal') {
            return {
              validate: false,
              tooltip: hostList.$t('compute.tooltip.host_already_assigned'),
            }
          }
          if (obj.status !== 'ready') {
            return {
              validate: false,
              tooltip: hostList.$t('compute.text_823'),
            }
          }
        }
        return {
          validate: true,
        }
      },
    },
    {
      label: hostList.$t('compute.text_273'),
      permission: 'hosts_perform_stop',
      requireListSelect: true,
      action: (obj) => {
        hostList.list.batchPerformAction('stop', null, hostList.list.steadyStatus)
      },
      meta: () => {
        const noIpmi = hostsNoIpmiTip(hostList.list.selectedItems)
        if (noIpmi) return noIpmi
        for (let i = 0; i < hostList.list.selectedItems.length; i++) {
          const obj = hostList.list.selectedItems[i]
          if (!obj.is_baremetal) {
            return {
              validate: false,
              tooltip: hostList.$t('compute.text_824'),
            }
          }
          if (obj.server_id && obj.host_type === 'baremetal') {
            return {
              validate: false,
              tooltip: hostList.$t('compute.tooltip.host_already_assigned'),
            }
          }
          if (obj.status !== 'running') {
            return {
              validate: false,
              tooltip: hostList.$t('compute.text_824'),
            }
          }
        }
        return {
          validate: true,
        }
      },
    },
    {
      label: hostList.$t('compute.text_274'),
      permission: 'hosts_perform_reset',
      requireListSelect: true,
      action: (obj) => {
        hostList.list.batchPerformAction('reset', null, hostList.list.steadyStatus)
      },
      meta: () => {
        const noIpmi = hostsNoIpmiTip(hostList.list.selectedItems)
        if (noIpmi) return noIpmi
        for (let i = 0; i < hostList.list.selectedItems.length; i++) {
          const obj = hostList.list.selectedItems[i]
          if (!obj.is_baremetal) {
            return {
              validate: false,
              tooltip: hostList.$t('compute.text_824'),
            }
          }
          if (obj.server_id && obj.host_type === 'baremetal') {
            return {
              validate: false,
              tooltip: hostList.$t('compute.tooltip.host_already_assigned'),
            }
          }
          if (obj.status !== 'running') {
            return {
              validate: false,
              tooltip: hostList.$t('compute.text_824'),
            }
          }
        }
        return {
          validate: true,
        }
      },
    },
    {
      label: hostList.$t('compute.text_550'),
      permission: 'hosts_perform_maintenance',
      requireListSelect: true,
      action: () => {
        hostList.list.batchPerformAction('maintenance', null, hostList.list.steadyStatus)
      },
      meta: () => {
        const noIpmi = hostsNoIpmiTip(hostList.list.selectedItems)
        if (noIpmi) return noIpmi
        for (let i = 0; i < hostList.list.selectedItems.length; i++) {
          const obj = hostList.list.selectedItems[i]
          if (!obj.is_baremetal) {
            return {
              validate: false,
              tooltip: hostList.$t('compute.tooltip.only_baremetal'),
            }
          }
          if (!obj.server_id && !obj.server) {
            return {
              validate: false,
              tooltip: hostList.$t('compute.tooltip.host_guest_unassigned'),
            }
          }
          if (obj.is_maintenance) {
            return {
              validate: false,
              tooltip: hostList.$t('compute.tooltip.already_in_maintenance'),
            }
          }
          if (['running', 'ready'].indexOf(obj.status) < 0) {
            return {
              validate: false,
              tooltip: hostList.$t('compute.text_853'),
            }
          }
        }
        return {
          validate: true,
        }
      },
    },
    {
      label: hostList.$t('compute.text_559'),
      permission: 'hosts_perform_unmaintenance',
      requireListSelect: true,
      action: () => {
        hostList.list.batchPerformAction('unmaintenance', null, hostList.list.steadyStatus)
      },
      meta: () => {
        const noIpmi = hostsNoIpmiTip(hostList.list.selectedItems)
        if (noIpmi) return noIpmi
        for (let i = 0; i < hostList.list.selectedItems.length; i++) {
          const obj = hostList.list.selectedItems[i]
          if (!obj.is_baremetal) {
            return {
              validate: false,
              tooltip: hostList.$t('compute.tooltip.only_baremetal'),
            }
          }
          if (!obj.server_id && !obj.server) {
            return {
              validate: false,
              tooltip: hostList.$t('compute.tooltip.host_guest_unassigned'),
            }
          }
          if (!obj.is_maintenance) {
            return {
              validate: false,
              tooltip: hostList.$t('compute.tooltip.need_maintenance'),
            }
          }
          if (['running', 'ready'].indexOf(obj.status) < 0) {
            return {
              validate: false,
              tooltip: hostList.$t('compute.text_853'),
            }
          }
        }
        return {
          validate: true,
        }
      },
    },
    {
      label: hostList.$t('compute.perform_sync_status'),
      permission: 'hosts_perform_syncstatus',
      requireListSelect: true,
      action: () => {
        hostList.list.batchPerformAction('syncstatus', null, hostList.list.steadyStatus)
      },
      meta: () => {
        const noIpmi = hostsNoIpmiTip(hostList.list.selectedItems)
        if (noIpmi) return noIpmi
        for (let i = 0; i < hostList.list.selectedItems.length; i++) {
          const obj = hostList.list.selectedItems[i]
          if (!obj.is_baremetal) {
            return {
              validate: false,
              tooltip: hostList.$t('compute.tooltip.only_baremetal'),
            }
          }
        }
        return {
          validate: true,
        }
      },
    },
  ]
}

const isMacOSBaremetal = (server) => String(server && server.os_type).toLowerCase() === 'macos'

const macOSPowerDisabled = () => ({
  validate: false,
  tooltip: i18n.t('compute.tooltip.macos_baremetal_restart_only'),
})

export function hostServerActions (manager, obj, objList, isHostServer) {
  const startAction = getBaremetalStartAction(objList, obj, manager, isHostServer)
  if (isMacOSBaremetal(obj)) {
    startAction.meta = macOSPowerDisabled
  }
  return [
    startAction,
    {
      label: i18n.t('compute.text_273'),
      permission: 'server_perform_stop',
      action: () => {
        objList.createDialog('VmShutDownDialog', {
          data: [obj],
          columns: objList.columns,
          onManager: manager,
          isHostServer: isHostServer,
          name: i18n.t('compute.text_92'),
          hideAdvancedOptions: true,
        })
      },
      meta: () => {
        if (isMacOSBaremetal(obj)) return macOSPowerDisabled()
        // 托管物理机分配的裸金属，且不含 ipmi 信息时禁用
        return baremetalNoIpmiTip(obj) || {
          validate: obj.status === 'running' && !commonUnabled(obj),
        }
      },
      hidden: () => objList.$isScopedPolicyMenuHidden('baremetal_hidden_menus.server_perform_stop'),
    },
    {
      label: i18n.t('compute.text_274'),
      permission: 'server_perform_restart',
      action: () => {
        objList.createDialog('VmRestartDialog', {
          data: [obj],
          columns: objList.columns,
          onManager: manager,
          isHostServer: isHostServer,
        })
      },
      meta: () => {
        // 托管物理机分配的裸金属，且不含 ipmi 信息时禁用
        return baremetalNoIpmiTip(obj) || {
          validate: (obj.status === 'running' || obj.status === 'stop_fail') && !commonUnabled(obj),
        }
      },
      hidden: () => objList.$isScopedPolicyMenuHidden('baremetal_hidden_menus.server_perform_restart'),
    },
  ]
}
