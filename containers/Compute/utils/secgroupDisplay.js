import Vue from 'vue'
import i18n from '@/locales'

const __renderHVm = new Vue()
const createElement = (...args) => __renderHVm.$createElement(...args)

export function getNetworkTags (row) {
  if (!row) return []
  if (row.network_tags?.length) return row.network_tags
  if (row.config_info?.network_tags?.length) return row.config_info.network_tags
  const meta = row.metadata?.network_tags
  if (meta) {
    return String(meta).split(',').map(t => t.trim()).filter(Boolean)
  }
  return []
}

function getSecgroupNameSet (row) {
  const names = new Set()
  ;(row?.secgroups || []).forEach(item => {
    const name = typeof item === 'string' ? item : item?.name
    if (name) names.add(name)
  })
  return names
}

/** GCP tags that have no matching associated security group (by name / tag). */
export function getUnmatchedNetworkTags (row) {
  const tags = getNetworkTags(row)
  if (!tags.length) return []
  const names = getSecgroupNameSet(row)
  if (!names.size) return tags
  return tags.filter(tag => !names.has(tag))
}

export function formatNetworkTagText (tags) {
  if (!tags?.length) return ''
  return `${i18n.t('compute.network_tag')}：${tags.join(', ')}`
}

export function formatServerSecgroupText (row) {
  const parts = []
  if (row?.secgroups?.length) {
    parts.push(row.secgroups.map(item => (typeof item === 'string' ? item : item.name)).join(', '))
  }
  const unmatched = getUnmatchedNetworkTags(row)
  if (unmatched.length) {
    parts.push(`${i18n.t('compute.network_tag_unmatched')}：${unmatched.join(', ')}`)
  }
  if (parts.length) return parts.join('; ')
  const networkTags = getNetworkTags(row)
  if (networkTags.length) return formatNetworkTagText(networkTags)
  return ''
}

export function isServerNetworkTagMode (row) {
  return getNetworkTags(row).length > 0 && !(row?.secgroups?.length)
}

export function renderNetworkTagNodes (tags, options = {}) {
  if (!tags?.length) return null
  const { unmatched = false, showLabel = true } = options
  const nodes = []
  if (showLabel) {
    nodes.push(unmatched
      ? `${i18n.t('compute.network_tag_unmatched')}：`
      : `${i18n.t('compute.network_tag')}：`)
  }
  tags.forEach(tag => {
    nodes.push(createElement('a-tag', {
      class: 'mb-2 mr-1',
      key: unmatched ? `unmatched-${tag}` : tag,
      attrs: unmatched ? { color: 'orange' } : { color: 'blue' },
      props: unmatched ? { color: 'orange' } : { color: 'blue' },
    }, tag))
  })
  return nodes
}

export function renderServerSecgroupNodes (row, h = createElement) {
  const nodes = []
  if (row?.secgroups?.length) {
    row.secgroups.forEach(item => {
      const name = typeof item === 'string' ? item : item.name
      if (!name) return
      nodes.push(h('a-tag', { class: 'mb-2 mr-1', key: `sg-${name}`, props: { color: 'blue' } }, name))
    })
  }
  const unmatched = getUnmatchedNetworkTags(row)
  if (unmatched.length) {
    unmatched.forEach(tag => {
      nodes.push(h('a-tooltip', {
        key: `tip-${tag}`,
        props: { title: i18n.t('compute.network_tag_unmatched_tip') },
      }, [
        h('a-tag', { class: 'mb-2 mr-1', props: { color: 'orange' } }, tag),
      ]))
    })
  }
  if (nodes.length) return nodes
  return null
}
