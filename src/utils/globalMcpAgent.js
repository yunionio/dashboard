import { hasPermission } from '@/utils/auth'

export function isGlobalMcpAgentConfigured (agentData) {
  if (!agentData || !agentData.id) return false
  if (!String(agentData.aiproxy_routing_id || '').trim()) return false
  if (!String(agentData.aiproxy_virtual_key_id || '').trim()) return false
  if (!String(agentData.model || '').trim()) return false
  return true
}

/** 全局唯一 Agent：优先 default_agent，否则列表第一条 */
export function pickGlobalMcpAgentSummary (rows) {
  if (!rows || !rows.length) return null
  const marked = rows.find(r => r && r.default_agent)
  return marked || rows[0] || null
}

export async function refreshGlobalMcpAgentInStore (vm) {
  if (!vm?.$store) return null
  if (!hasPermission({ key: 'mcp_agents_list' })) return null
  const scope = vm.$store.getters.scope
  try {
    const response = await new vm.$Manager('mcp_agents', 'v2').list({
      params: { scope, limit: 100, $t: 1 },
    })
    const rows = response.data?.data || response.data || []
    const summary = pickGlobalMcpAgentSummary(rows)
    vm.$store.commit('common/SET_GLOBAL_MCP_AGENT', summary)
    if (summary?.id) {
      const detailRes = await new vm.$Manager('mcp_agents', 'v2').get({
        id: summary.id,
        params: { scope, details: true },
      })
      vm.$store.commit('common/SET_GLOBAL_MCP_AGENT_DETAIL', detailRes.data || summary)
      return detailRes.data || summary
    }
    vm.$store.commit('common/SET_GLOBAL_MCP_AGENT_DETAIL', null)
    return null
  } catch (error) {
    console.error('Failed to refresh global MCP agent:', error)
    return null
  }
}
