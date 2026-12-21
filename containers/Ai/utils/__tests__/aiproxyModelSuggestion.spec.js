import { fetchModelContextWindowSuggestion, enrichModelContextWindowSuggestions } from '../aiproxyModelSuggestion'

const mockList = jest.fn()

jest.mock('@/utils/manager', () => ({
  Manager: jest.fn().mockImplementation(() => ({
    list: mockList,
  })),
}))
jest.mock('@Ai/constants/aiproxyResources', () => ({
  getAiproxyResourceScope: () => 'project',
}), { virtual: true })

describe('aiproxyModelSuggestion', () => {
  beforeEach(() => {
    mockList.mockReset()
  })

  it('parses wrapped suggestion responses', async () => {
    mockList.mockResolvedValue({
      data: {
        ai_proxy_model_suggestion: {
          model_key: 'moonshot-v1-128k',
          context_window: 128000,
          description: 'Moonshot v1 128K',
        },
      },
    })
    const suggestion = await fetchModelContextWindowSuggestion('moonshot-v1-128k', { vm: {} })
    expect(mockList).toHaveBeenCalledWith({
      params: { model_key: 'moonshot-v1-128k', scope: 'project' },
    })
    expect(suggestion).toEqual({
      model_key: 'moonshot-v1-128k',
      context_window: 128000,
      description: 'Moonshot v1 128K',
    })
  })

  it('returns null for empty model keys and failed requests', async () => {
    expect(await fetchModelContextWindowSuggestion('')).toBeNull()
    mockList.mockRejectedValue(new Error('network'))
    expect(await fetchModelContextWindowSuggestion('unknown-model')).toBeNull()
  })

  it('fills missing context windows for connectivity rows', async () => {
    mockList.mockResolvedValue({
      data: {
        ai_proxy_model_suggestion: {
          model_key: 'gpt-4o',
          context_window: 128000,
        },
      },
    })
    const rows = [
      { model_key: 'gpt-4o', context_window: 0 },
      { model_key: 'moonshot-v1-128k', context_window: 128000 },
    ]
    const result = await enrichModelContextWindowSuggestions(rows, { vm: {} })
    expect(result).toBe(rows)
    expect(rows[0].context_window).toBe(128000)
    expect(rows[1].context_window).toBe(128000)
  })
})
