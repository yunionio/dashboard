import { getEnabledSwitchActions } from '@/utils/common/tableActions'
import i18n from '@/locales'

export function getAiproxyBatchEnabledActions (vm, resource, resourceName) {
  return getEnabledSwitchActions(vm, undefined, [`${resource}_perform_enable`, `${resource}_perform_disable`], {
    resourceName,
    metas: [
      () => {
        const isEnable = !!vm.list.selectedItems.find(item => item.enabled)
        const validate = vm.list.selectedItems.length && !isEnable
        return {
          validate,
          tooltip: validate ? null : (isEnable ? i18n.t('cloudenv.text_368', [i18n.t('status.enabled.true')]) : null),
        }
      },
      () => {
        const isDisable = !!vm.list.selectedItems.find(item => !item.enabled)
        const validate = vm.list.selectedItems.length && !isDisable
        return {
          validate,
          tooltip: validate ? null : (isDisable ? i18n.t('cloudenv.text_368', [i18n.t('status.enabled.false')]) : null),
        }
      },
    ],
  })
}

export function getAiproxyRowEnabledActions (vm, row, resource, resourceName) {
  return getEnabledSwitchActions(vm, row, [`${resource}_perform_enable`, `${resource}_perform_disable`], {
    resourceName,
    metas: [
      (obj) => {
        const validate = !obj.enabled
        return {
          validate,
          tooltip: validate ? null : i18n.t('cloudenv.text_368', [i18n.t('status.enabled.true')]),
        }
      },
      (obj) => {
        const validate = obj.enabled
        return {
          validate,
          tooltip: validate ? null : i18n.t('cloudenv.text_368', [i18n.t('status.enabled.false')]),
        }
      },
    ],
  })
}
