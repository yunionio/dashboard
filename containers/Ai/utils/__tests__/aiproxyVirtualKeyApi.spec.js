import { isValidApiKeySecret, revealVirtualKey } from '../aiproxyVirtualKeyApi'

const mockPerformAction = jest.fn()
jest.mock('@/utils/manager', () => ({
  Manager: jest.fn().mockImplementation(() => ({
    performAction: (...args) => mockPerformAction(...args),
  })),
}), { virtual: true })

describe('aiproxyVirtualKeyApi', () => {
  beforeEach(() => {
    mockPerformAction.mockReset()
  })

  it('validates API key secret shape', () => {
    expect(isValidApiKeySecret('sk-1234567890')).toBe(true)
    expect(isValidApiKeySecret('sk-short')).toBe(false)
    expect(isValidApiKeySecret('')).toBe(false)
  })

  it('calls reveal on every request and returns the secret without caching', async () => {
    const response = {
      data: {
        ai_virtual_key: {
          id: 'vk-1',
          name: 'app-key',
          virtual_key: 'sk-0123456789abcdef',
          secret_prefix: 'sk-01234',
          expires_at: '2027-01-01T00:00:00Z',
        },
      },
    }
    mockPerformAction.mockResolvedValue(response)
    const first = await revealVirtualKey('vk-1')
    expect(first).toEqual({
      id: 'vk-1',
      name: 'app-key',
      secret: 'sk-0123456789abcdef',
      secretPrefix: 'sk-01234',
      expiresAt: '2027-01-01T00:00:00Z',
    })
    const second = await revealVirtualKey('vk-1')
    expect(second.secret).toBe('sk-0123456789abcdef')
    expect(mockPerformAction).toHaveBeenCalledTimes(2)
    expect(mockPerformAction).toHaveBeenLastCalledWith({
      id: 'vk-1',
      action: 'reveal',
      data: {},
    })
  })

  it('rejects responses without a valid secret', async () => {
    mockPerformAction.mockResolvedValue({
      data: { ai_virtual_key: { id: 'vk-2', virtual_key: 'not-a-key' } },
    })
    await expect(revealVirtualKey('vk-2')).rejects.toThrow('virtual key secret unavailable')
  })

  it('propagates API errors and does not call API for empty id', async () => {
    mockPerformAction.mockRejectedValue(new Error('forbidden'))
    await expect(revealVirtualKey('vk-3')).rejects.toThrow('forbidden')
    await expect(revealVirtualKey('')).rejects.toThrow('virtual key id is required')
    expect(mockPerformAction).toHaveBeenCalledTimes(1)
  })
})
