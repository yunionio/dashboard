import i18n from '@/locales'
import store from '@/store'

function getSelectedData (row, vm) {
  return row ? [row] : (vm.list && vm.list.selectedItems) || []
}

export function resolveBatchTooltip ({ tooltip } = {}) {
  let resolved = tooltip
  if (typeof tooltip === 'function') {
    try {
      resolved = tooltip()
    } catch (e) {
      resolved = null
    }
  }
  if (resolved) return resolved
  return i18n.t('common_278', [i18n.t('common_92')])
}

export function hasBatchSelection (rows) {
  if (!rows) return false
  if (Array.isArray(rows)) return rows.length > 0
  if (rows.selectedItems && rows.selectedItems.length > 0) return true
  if (rows.selected && rows.selected.length > 0) return true
  return false
}

/** PageList `requireListSelect`：未选禁用 meta（rows 为 Header 传入的 selectedItems） */
export function getListSelectMeta (rows, options = {}) {
  if (!hasBatchSelection(rows)) {
    return {
      validate: false,
      tooltip: resolveBatchTooltip(options),
    }
  }
  return { validate: true }
}

export function disableDeleteAction (params = {}, dialogParams = {}) {
  const { name = i18n.t('common_92'), hidden } = dialogParams
  const list = params.list
  const onManager = params.onManager
  const columns = params.columns
  const createDialog = params.createDialog
  const permission = params.permission || dialogParams.permission
  const extraMeta = params.extraMeta || dialogParams.extraMeta
  const getData = (row) => row ? [row] : (list && list.selectedItems)
  const options = {
    label: i18n.t('common_277'),
    action: (row) => {
      createDialog('ChangeDisableDelete', {
        name,
        data: getData(row),
        onManager,
        columns,
      })
    },
    meta: row => {
      if (dialogParams.meta) {
        const ret = dialogParams.meta(row)
        if (ret && !ret.validate) {
          return ret
        }
      }
      const validate = getData(row) && getData(row).length > 0
      return {
        validate: validate,
        tooltip: !validate && i18n.t('common_278', [name]),
      }
    },
    hidden,
  }
  if (permission) options.permission = permission
  if (extraMeta) options.extraMeta = extraMeta
  let requireListSelect = params.requireListSelect || dialogParams.requireListSelect
  if (requireListSelect === true) {
    requireListSelect = { tooltip: () => i18n.t('common_278', [name]) }
  }
  if (requireListSelect) options.requireListSelect = requireListSelect
  const passthroughKeys = ['label', 'permission', 'hidden', 'extraMeta', 'requireListSelect']
  Object.keys(params).forEach((key) => {
    if (passthroughKeys.includes(key)) return
    if (['list', 'onManager', 'columns', 'createDialog'].includes(key)) return
    if (options[key] === undefined && params[key] !== undefined) {
      options[key] = params[key]
    }
  })
  return options
}

// 更改域
export function getDomainChangeOwnerAction (vm, dialogParams = {}, params = {}) {
  if (!vm) {
    throw Error('not found vm instance')
  }
  const { name = i18n.t('common_92'), resource, apiVersion = 'v2', hiddenExtra } = dialogParams
  const options = {
    label: i18n.t('common_279') + i18n.t('dictionary.domain'),
    action: row => {
      vm.createDialog('DomainChangeOwenrDialog', {
        vm,
        name,
        data: getSelectedData(row, vm),
        onManager: vm.onManager,
        columns: vm.columns,
        refresh: vm.refresh,
        resource,
        apiVersion,
        hiddenExtra,
      })
    },
    meta: row => {
      if (params.meta) {
        const ret = params.meta(row)
        if (ret && !ret.validate) {
          return ret
        }
      }
      const data = getSelectedData(row, vm)
      const ret = {
        validate: data && data.length > 0,
        tooltip: data && data.length > 0 ? null : resolveBatchTooltip(),
      }
      if (!store.getters.l3PermissionEnable || !store.getters.isAdminMode) {
        ret.validate = false
        ret.tooltip = !store.getters.l3PermissionEnable
          ? i18n.t('common_281')
          : i18n.t('common_716')
      }
      if (data.some(item => item.is_public && item.public_scope !== 'none')) {
        ret.validate = false
        ret.tooltip = i18n.t('common_280')
      }
      return ret
    },
  }
  if (params.permission) {
    options.permission = params.permission
  }
  if (params.extraMeta) options.extraMeta = params.extraMeta
  if (params.requireListSelect) options.requireListSelect = params.requireListSelect
  return options
}

// 设置域资源共享
export function getSetPublicAction (vm, dialogParams = {}, params = {}) {
  if (!vm) {
    throw Error('not found vm instance')
  }
  const { name = i18n.t('common_92'), scope, resource, apiVersion, noCandidateDomains, projectExtraParams = {}, ignorel3PermissionEnable = false } = dialogParams
  const options = {
    label: i18n.t('common_100'),
    action: row => {
      vm.createDialog('SetPublicDialog', {
        vm,
        name,
        data: getSelectedData(row, vm),
        onManager: vm.onManager,
        refresh: vm.refresh,
        columns: vm.columns,
        scope,
        resource,
        apiVersion,
        noCandidateDomains,
        projectExtraParams,
      })
    },
    meta: row => {
      if (!ignorel3PermissionEnable && !store.getters.l3PermissionEnable && (scope === 'domain' || (store.getters.scopeResource && store.getters.scopeResource.domain.includes(resource)))) {
        return {
          validate: false,
          tooltip: i18n.t('common_281'),
        }
      }
      if (params.meta) {
        const ret = params.meta(row)
        if (ret && !ret.validate) {
          return ret
        }
      }
      const data = getSelectedData(row, vm)
      const ret = {
        validate: data && data.length > 0,
        tooltip: data && data.length > 0 ? null : resolveBatchTooltip(),
      }
      if (!ret.validate) return ret
      // 如果是域资源则只有管理员可以设置
      if (scope === 'domain') {
        if (!store.getters.isAdminMode) {
          ret.validate = false
          ret.tooltip = i18n.t('common_716')
          return ret
        }
      }
      if (store.getters.isAdminMode) {
        ret.validate = true
        return ret
      }
      if (store.getters.isDomainMode) {
        const selfDomain = store.getters.userInfo.projectDomain
        const isSelfDomain = data.every(item => item.project_domain === selfDomain)
        if (isSelfDomain) {
          ret.validate = true
          return ret
        }
      }
      ret.validate = false
      ret.tooltip = i18n.t('common_716')
      return ret
    },
  }
  if (params.permission) options.permission = params.permission
  if (params.extraMeta) options.extraMeta = params.extraMeta
  if (params.hidden) options.hidden = params.hidden
  if (params.requireListSelect) options.requireListSelect = params.requireListSelect
  return options
}

// 设置应用范围
export function getSetApplicationScopeAction (vm, dialogParams = {}, params = {}) {
  if (!vm) {
    throw Error('not found vm instance')
  }
  const { name = i18n.t('common_92'), scope, resource, apiVersion, ignorel3PermissionEnable = false } = dialogParams
  const options = {
    label: i18n.t('cloudenv.text_423'),
    action: row => {
      vm.createDialog('SetApplicationScopeDialog', {
        name,
        data: getSelectedData(row, vm),
        columns: vm.columns,
        onManager: vm.onManager,
        refresh: vm.refresh,
        scope,
        resource,
        apiVersion,
      })
    },
    meta: row => {
      if (!ignorel3PermissionEnable && !store.getters.l3PermissionEnable && (scope === 'domain' || (store.getters.scopeResource && store.getters.scopeResource.domain.includes(resource)))) {
        return {
          validate: false,
          tooltip: i18n.t('common_281'),
        }
      }
      if (params.meta) {
        const ret = params.meta(row)
        if (ret && !ret.validate) {
          return ret
        }
      }
      const data = getSelectedData(row, vm)
      const ret = {
        validate: data && data.length > 0,
        tooltip: data && data.length > 0 ? null : resolveBatchTooltip(),
      }
      if (!ret.validate) return ret
      if (scope === 'domain') {
        if (!store.getters.isAdminMode) {
          ret.validate = false
          ret.tooltip = i18n.t('common_716')
          return ret
        }
      }
      if (store.getters.isAdminMode) {
        ret.validate = true
        return ret
      }
      if (store.getters.isDomainMode) {
        const selfDomain = store.getters.userInfo.projectDomain
        const isSelfDomain = data.every(item => item.project_domain === selfDomain)
        if (isSelfDomain) {
          ret.validate = true
          return ret
        }
      }
      ret.validate = false
      ret.tooltip = i18n.t('common_716')
      return ret
    },
  }
  if (params.permission) options.permission = params.permission
  if (params.extraMeta) options.extraMeta = params.extraMeta
  if (params.hidden) options.hidden = params.hidden
  if (params.requireListSelect) options.requireListSelect = params.requireListSelect
  return options
}

export function getEnabledSwitchActions (vm, row, permissions = [], params = {}) {
  if (!vm) {
    throw Error('not found vm instance')
  }
  const {
    resourceName = '',
    fields,
    actions,
    metas,
    extraMetas,
    resource: paramResource,
    requireListSelect: requireListSelectParam,
  } = params
  let requireListSelect = true
  if (requireListSelectParam === false) {
    requireListSelect = null
  } else if (requireListSelectParam != null) {
    requireListSelect = requireListSelectParam
  }
  const openDialog = (rowItem, type, index) => {
    const { list = {} } = vm
    const { resource } = list
    const dialogParams = {
      fields,
      resourceName,
      vm,
      data: rowItem ? [rowItem] : getSelectedData(row, vm),
      resource: paramResource || vm.resource || resource,
      onManager: vm.onManager,
      refresh: vm.refresh,
      columns: vm.columns,
      action: type,
    }
    if (actions && actions.length > 0 && actions[index]) {
      dialogParams.onOk = () => actions[index](rowItem)
    }
    if (!dialogParams.data || dialogParams.data.length === 0) {
      dialogParams.data = [rowItem]
    }
    vm.createDialog('EnabledSwitchDialog', dialogParams)
  }
  const btns = ['enable', 'disable'].map((type, index) => {
    const _permissions = permissions || []
    const data = getSelectedData(row, vm)
    const btn = {
      permission: _permissions[index],
      label: i18n.t('status.enabled')[type],
      action: (rowItem) => openDialog(rowItem, type, index),
      meta: (rowItem) => {
        if (metas && metas.length > 0) {
          const meta = metas[index]
          return meta && meta(rowItem)
        }
        const item = (data && data.length === 1) ? data[0] : rowItem
        if (item) {
          const validate = index ? item.enabled : !item.enabled
          let tooltip = null
          if (!validate) {
            tooltip = index
              ? i18n.t('common.enabled_switch.already_disabled')
              : i18n.t('common.enabled_switch.already_enabled')
          }
          return {
            validate,
            tooltip,
          }
        }
        return {
          validate: true,
        }
      },
      extraMeta: (rowItem) => {
        if (extraMetas && extraMetas.length > 0) {
          const extraMeta = extraMetas[index]
          return extraMeta && extraMeta(rowItem)
        }
        return { validate: true }
      },
    }
    if (requireListSelect) {
      btn.requireListSelect = requireListSelect
    }
    return btn
  })
  return btns
}
