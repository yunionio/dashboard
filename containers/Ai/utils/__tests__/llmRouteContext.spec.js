import {
  isApplyLlmType,
  isDesktopLlmType,
  supportsLlmMonitor,
  resolveLlmSidePageState,
} from '../llmRouteContext'

const ROUTE_CTX = {
  isApplyType: false,
  isDesktopType: false,
  isInferenceType: true,
}

describe('llmRouteContext resource type helpers', () => {
  it('detects agent and desktop llm types', () => {
    expect(isApplyLlmType('hermes-agent')).toBe(true)
    expect(isApplyLlmType('openclaw')).toBe(true)
    expect(isApplyLlmType('comfyui')).toBe(true)
    expect(isApplyLlmType('dify')).toBe(true)
    expect(isApplyLlmType('vllm')).toBe(false)
    expect(isDesktopLlmType('desktop')).toBe(true)
    expect(isDesktopLlmType('vllm')).toBe(false)
  })

  it('supports monitor only for inference and cache backends', () => {
    expect(supportsLlmMonitor('vllm')).toBe(true)
    expect(supportsLlmMonitor('sglang')).toBe(true)
    expect(supportsLlmMonitor('ollama')).toBe(true)
    expect(supportsLlmMonitor('lmcache')).toBe(true)
    expect(supportsLlmMonitor('', 'llm_cache_service')).toBe(true)
    expect(supportsLlmMonitor('hermes-agent')).toBe(false)
    expect(supportsLlmMonitor('openclaw')).toBe(false)
    expect(supportsLlmMonitor('comfyui')).toBe(false)
    expect(supportsLlmMonitor('dify')).toBe(false)
    expect(supportsLlmMonitor('desktop')).toBe(false)
  })
})

describe('resolveLlmSidePageState', () => {
  it('shows model and monitor for inference instances', () => {
    for (const llmType of ['vllm', 'sglang', 'ollama']) {
      const state = resolveLlmSidePageState(llmType, '', ROUTE_CTX)
      expect(state.showModel).toBe(true)
      expect(state.showMonitor).toBe(true)
      expect(state.isApplyType).toBe(false)
      expect(state.isDesktopType).toBe(false)
    }
  })

  it('hides model and monitor for agent instances', () => {
    for (const llmType of ['hermes-agent', 'openclaw', 'dify']) {
      const state = resolveLlmSidePageState(llmType, '', ROUTE_CTX)
      expect(state.isApplyType).toBe(true)
      expect(state.showModel).toBe(false)
      expect(state.showMonitor).toBe(false)
    }
  })

  it('keeps model but hides monitor for comfyui agent instances', () => {
    const state = resolveLlmSidePageState('comfyui', '', ROUTE_CTX)
    expect(state.isApplyType).toBe(true)
    expect(state.showModel).toBe(true)
    expect(state.showMonitor).toBe(false)
  })

  it('hides model and monitor for desktop instances', () => {
    const state = resolveLlmSidePageState('desktop', '', ROUTE_CTX)
    expect(state.isDesktopType).toBe(true)
    expect(state.showModel).toBe(false)
    expect(state.showMonitor).toBe(false)
  })

  it('keeps monitor and hides model for lmcache instances', () => {
    const lmcache = resolveLlmSidePageState('lmcache', '', ROUTE_CTX)
    expect(lmcache.showModel).toBe(false)
    expect(lmcache.showMonitor).toBe(true)

    const cachePod = resolveLlmSidePageState('', 'llm_cache_service', ROUTE_CTX)
    expect(cachePod.showModel).toBe(false)
    expect(cachePod.showMonitor).toBe(true)
  })

  it('classifies resources by llm_type instead of the current route', () => {
    const agent = resolveLlmSidePageState('openclaw', '', ROUTE_CTX)
    expect(agent.isApplyType).toBe(true)
    expect(agent.showModel).toBe(false)
    expect(agent.showMonitor).toBe(false)

    const desktop = resolveLlmSidePageState('desktop', '', ROUTE_CTX)
    expect(desktop.isDesktopType).toBe(true)
    expect(desktop.showModel).toBe(false)
    expect(desktop.showMonitor).toBe(false)

    const inference = resolveLlmSidePageState('vllm', '', ROUTE_CTX)
    expect(inference.isApplyType).toBe(false)
    expect(inference.isDesktopType).toBe(false)
    expect(inference.showMonitor).toBe(true)
  })

  it('falls back to route classification before detail data loads', () => {
    expect(resolveLlmSidePageState('', '', { ...ROUTE_CTX, isApplyType: true, isInferenceType: false }).showMonitor).toBe(false)
    expect(resolveLlmSidePageState('', '', { ...ROUTE_CTX, isDesktopType: true, isInferenceType: false }).showMonitor).toBe(false)
    expect(resolveLlmSidePageState('', '', ROUTE_CTX).showMonitor).toBe(true)
  })
})
