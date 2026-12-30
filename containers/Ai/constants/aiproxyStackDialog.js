export const AIPROXY_STACK_ENTRIES = Object.freeze({
  agent: 'agent',
  routing: 'routing',
  virtualKey: 'virtualKey',
  provider: 'provider',
})

export const STACK_TITLE_MAP = Object.freeze({
  agent: { titleKey: 'ai.mcp.navbar_setup_title' },
  routing: { titleKey: 'aice.aiproxy.routing' },
  virtualKey: { titleKey: 'aice.aiproxy.virtual_key' },
  provider: { titleKey: 'aice.aiproxy.provider' },
})

export function normalizeAiproxyStackEntry (entry) {
  const key = String(entry || AIPROXY_STACK_ENTRIES.agent).trim()
  if (Object.prototype.hasOwnProperty.call(STACK_TITLE_MAP, key)) {
    return key
  }
  return AIPROXY_STACK_ENTRIES.agent
}

export function openAiproxyStackCreateDialog (vm, entry, { refresh, onSuccess, ...rest } = {}) {
  if (!vm?.createDialog) return
  vm.createDialog('AiproxyStackDialog', {
    entry: normalizeAiproxyStackEntry(entry),
    refresh,
    onSuccess,
    ...rest,
  })
}

/** Navbar / 抽屉配置 / MCP Agent 表单（栈内可新建路由、API Key、供应商） */
export function openAiproxyAgentSetupDialog (vm, { agentData, onSuccess, ...rest } = {}) {
  if (!vm?.createDialog) return
  vm.createDialog('AiproxyStackDialog', {
    entry: AIPROXY_STACK_ENTRIES.agent,
    agentData: agentData || null,
    onSuccess,
    ...rest,
  })
}

/** 兼容原 McpConfigDialog 入参 */
export function openMcpAgentAiproxyStackDialog (vm, params = {}) {
  if (!vm?.createDialog) return
  const agent = params.agentData ||
    (params.data && params.data.length ? params.data[0] : null) ||
    null
  const initialConfig = params.initialConfig || {}
  const mergedAgent = agent || (Object.keys(initialConfig).length ? initialConfig : null)
  vm.createDialog('AiproxyStackDialog', {
    entry: AIPROXY_STACK_ENTRIES.agent,
    navbarSetup: !!params.navbarSetup,
    type: params.type,
    agentData: mergedAgent,
    onSuccess: params.onSuccess,
    onOk: params.onOk,
    onManager: params.onManager,
    refresh: params.refresh,
    columns: params.columns,
  })
}
