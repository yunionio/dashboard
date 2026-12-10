import i18n from '@/locales'
import { formatHostGPU } from '@Compute/views/gpu/utils/columns'

export const getIsolatedDeviceCountColumns = () => {
  return {
    field: 'isolated_device_count',
    title: i18n.t('compute.passthrough_device_count'),
    minWidth: 80,
    showOverflow: 'title',
    formatter: ({ row }) => {
      return row.isolated_device_count || '-'
    },
  }
}

export const getHostGPUColumn = () => {
  return {
    field: 'gpu_models',
    title: i18n.t('compute.host.gpu_models.title'),
    minWidth: 220,
    showOverflow: 'title',
    slots: {
      default: ({ row }, h) => {
        const text = formatHostGPU(row)
        if (text === '-') return [h('span', '-')]
        return [
          h('div', {
            style: { whiteSpace: 'pre-line', lineHeight: '1.4' },
            attrs: { title: text },
          }, text),
        ]
      },
    },
    formatter: ({ row }) => formatHostGPU(row),
  }
}
