import { revealAiKey } from '../aiproxyKeyApi'

const mockPerformAction = jest.fn()
jest.mock('@/utils/manager', () => ({
  Manager: jest.fn().mockImplementation(() => ({
    performAction: (...args) => mockPerformAction(...args),
  })),
}), { virtual: true })

describe('aiproxyKeyApi', () => {
  beforeEach(() => {
    mockPerformAction.mockReset()
  })

  it('calls reveal on every request and returns the upstream secret without caching', async () => {
    mockPerformAction.mockResolvedValue({
      data: {
        id: 'key-1',
        name: 'deepseek-prod-key',
        ai_provider_id: 'prov-1',
        secret: 'custom-provider-secret',
      },
    })
    const first = await revealAiKey('key-1')
    expect(first).toEqual({
      id: 'key-1',
      name: 'deepseek-prod-key',
      aiProviderId: 'prov-1',
      secret: 'custom-provider-secret',
    })
    const second = await revealAiKey('key-1')
    expect(second.secret).toBe('custom-provider-secret')
    expect(mockPerformAction).toHaveBeenCalledTimes(2)
    expect(mockPerformAction).toHaveBeenLastCalledWith({
      id: 'key-1',
      action: 'reveal',
      data: {},
    })
  })

  it('accepts empty and nested response shapes', async () => {
    mockPerformAction.mockResolvedValue({
      data: {
        ai_key: {
          id: 'key-2',
          name: 'nested-key',
          ai_provider_id: 'prov-2',
          secret: 'nested-secret',
        },
      },
    })
    await expect(revealAiKey('key-2')).resolves.toEqual({
      id: 'key-2',
      name: 'nested-key',
      aiProviderId: 'prov-2',
      secret: 'nested-secret',
    })
  })

  it('rejects responses without a secret', async () => {
    mockPerformAction.mockResolvedValue({
      data: { id: 'key-3', secret: '   ' },
    })
    await expect(revealAiKey('key-3')).rejects.toThrow('ai key secret unavailable')
  })

  it('propagates API errors and does not call API for empty id', async () => {
    mockPerformAction.mockRejectedValue(new Error('forbidden'))
    await expect(revealAiKey('key-4')).rejects.toThrow('forbidden')
    await expect(revealAiKey('')).rejects.toThrow('ai key id is required')
    expect(mockPerformAction).toHaveBeenCalledTimes(1)
  })
})
