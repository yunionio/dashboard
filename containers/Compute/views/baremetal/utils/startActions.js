/**
 * 裸金属开机桥接（Compute 同步目录）
 * 优先加载 scope 自定义开机预检；缺失则回退原逻辑
 */
import i18n from '@/locales'
import { commonUnabled } from '../../vminstance/utils'
import { baremetalNoIpmiTip, baremetalsNoIpmiTip } from '../../../utils/ipmi'

function loadScopeStartModule () {
  try {
    const ctx = require.context('../../../../../scope', true, /[/\\]utils[/\\]serverStartActions\.js$/)
    const key = (ctx.keys() || []).find(k => /serverStartActions\.js$/.test(k))
    if (key) return ctx(key)
  } catch (e) { /* dashboard 无 GPU 扩展时忽略 */ }
  return null
}

const scopeStart = loadScopeStartModule()

function getDefaultStartAction (objList, obj, manager, isHostServer) {
  return {
    label: objList.$t('compute.text_272'),
    permission: 'server_perform_start',
    action: () => {
      objList.createDialog('VmStartDialog', {
        data: [obj],
        columns: objList.columns,
        onManager: manager,
        isHostServer,
        name: i18n.t('compute.text_92'),
        hideAdvancedOptions: true,
      })
    },
    meta: () => {
      // 托管物理机分配的裸金属，且不含 ipmi 信息时禁用
      return baremetalNoIpmiTip(obj) || {
        validate: obj.status === 'ready' && !commonUnabled(obj),
      }
    },
    hidden: () => objList.$isScopedPolicyMenuHidden('baremetal_hidden_menus.server_perform_start'),
  }
}

function getDefaultBatchStartAction (vm) {
  return {
    label: vm.$t('compute.text_272'),
    permission: 'server_perform_start',
    requireListSelect: true,
    action: () => {
      vm.createDialog('VmStartDialog', {
        data: vm.list.selectedItems,
        columns: vm.columns,
        onManager: vm.onManager,
        name: i18n.t('compute.text_92'),
        hideAdvancedOptions: true,
      })
    },
    meta: () => {
      // 选中项中有 托管物理机分配且不含 ipmi 信息 的裸金属时禁用
      const noIpmi = baremetalsNoIpmiTip(vm.list.selectedItems)
      if (noIpmi) return noIpmi
      let ret = {
        validate: true,
        tooltip: null,
      }
      ret = vm.$isValidateResourceLock(vm.list.selectedItems, () => {
        const batchOk = vm.list.selectedItems.every(item => item.status === 'ready')
        ret.validate = batchOk
        if (!batchOk && !ret.tooltip) {
          ret.tooltip = i18n.t('compute.text_1397')
        }
        return ret
      })
      return ret
    },
    hidden: () => vm.$isScopedPolicyMenuHidden('baremetal_hidden_menus.server_perform_start'),
  }
}

export function getStartAction (objList, obj, manager, isHostServer) {
  if (scopeStart && typeof scopeStart.getBaremetalStartAction === 'function') {
    try {
      const custom = scopeStart.getBaremetalStartAction(objList, obj, manager, isHostServer)
      if (custom) return custom
    } catch (e) { /* fallback */ }
  }
  return getDefaultStartAction(objList, obj, manager, isHostServer)
}

export function getBatchStartAction (vm) {
  if (scopeStart && typeof scopeStart.getBaremetalBatchStartAction === 'function') {
    try {
      const custom = scopeStart.getBaremetalBatchStartAction(vm)
      if (custom) return custom
    } catch (e) { /* fallback */ }
  }
  return getDefaultBatchStartAction(vm)
}
