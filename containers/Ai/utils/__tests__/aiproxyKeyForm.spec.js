import {
  AI_KEY_DEFAULT_PRIORITY,
  AI_KEY_DEFAULT_WEIGHT,
  aiKeyFormFromData,
  buildAiKeyPayload,
  buildAiKeyRules,
  defaultAiKeyForm,
  validateAiKeyPriority,
  validateAiKeyWeight,
} from '../aiproxyKeyForm'

describe('aiproxyKeyForm', () => {
  it('uses default priority 100 and weight 1', () => {
    const form = defaultAiKeyForm()
    expect(form.priority).toBe(AI_KEY_DEFAULT_PRIORITY)
    expect(form.weight).toBe(AI_KEY_DEFAULT_WEIGHT)
    expect(form.priority).toBe(100)
    expect(form.weight).toBe(1)
    expect(aiKeyFormFromData({}).priority).toBe(100)
    expect(aiKeyFormFromData({ priority: 10, weight: 80 })).toMatchObject({
      priority: 10,
      weight: 80,
    })
  })

  it('validates priority 1-1000 and weight 1-100 integers', () => {
    expect(validateAiKeyPriority(1)).toBe('')
    expect(validateAiKeyPriority(1000)).toBe('')
    expect(validateAiKeyPriority(100)).toBe('')
    expect(validateAiKeyPriority(0)).toBe('aice.aiproxy.key_priority_invalid')
    expect(validateAiKeyPriority(1001)).toBe('aice.aiproxy.key_priority_invalid')
    expect(validateAiKeyPriority(1.5)).toBe('aice.aiproxy.key_priority_invalid')
    expect(validateAiKeyPriority('')).toBe('aice.aiproxy.key_priority_invalid')

    expect(validateAiKeyWeight(1)).toBe('')
    expect(validateAiKeyWeight(100)).toBe('')
    expect(validateAiKeyWeight(0)).toBe('aice.aiproxy.key_weight_invalid')
    expect(validateAiKeyWeight(101)).toBe('aice.aiproxy.key_weight_invalid')
    expect(validateAiKeyWeight(2.5)).toBe('aice.aiproxy.key_weight_invalid')
    expect(validateAiKeyWeight(null)).toBe('aice.aiproxy.key_weight_invalid')
  })

  it('builds create payload with priority and weight', () => {
    const built = buildAiKeyPayload({
      ...defaultAiKeyForm(),
      generate_name: 'key-1',
      ai_provider_id: 'prov-1',
      secret: 'sk-secret',
      priority: 10,
      weight: 80,
    })
    expect(built.error).toBeUndefined()
    expect(built.data).toEqual({
      generate_name: 'key-1',
      ai_provider_id: 'prov-1',
      secret: 'sk-secret',
      priority: 10,
      weight: 80,
      allowed_model_keys: [],
      blocked_model_keys: [],
    })
  })

  it('always sends priority/weight on update and omits blank secret', () => {
    const built = buildAiKeyPayload({
      ai_provider_id: 'prov-1',
      secret: '',
      priority: 200,
      weight: 20,
      allowed_model_keys: ['m'],
      blocked_model_keys: ['x'],
    }, { isEdit: true })
    expect(built.error).toBeUndefined()
    expect(built.data).toEqual({
      ai_provider_id: 'prov-1',
      priority: 200,
      weight: 20,
      allowed_model_keys: ['m'],
      blocked_model_keys: ['x'],
    })
  })

  it('rejects invalid scheduling values before submit', () => {
    expect(buildAiKeyPayload({ ...defaultAiKeyForm(), priority: 0 }).error).toBe('aice.aiproxy.key_priority_invalid')
    expect(buildAiKeyPayload({ ...defaultAiKeyForm(), priority: 1001 }).error).toBe('aice.aiproxy.key_priority_invalid')
    expect(buildAiKeyPayload({ ...defaultAiKeyForm(), weight: 0 }).error).toBe('aice.aiproxy.key_weight_invalid')
    expect(buildAiKeyPayload({ ...defaultAiKeyForm(), weight: 101 }).error).toBe('aice.aiproxy.key_weight_invalid')
  })

  it('builds matching form rules for create and edit', () => {
    const vm = {
      $t: key => key,
      $validate: () => (rule, value, callback) => callback(),
    }
    const createRules = buildAiKeyRules(vm, { isEdit: false })
    expect(createRules.generate_name.length).toBe(1)
    expect(createRules.secret.length).toBe(1)
    expect(createRules.priority.length).toBe(1)
    expect(createRules.weight.length).toBe(1)
    const editRules = buildAiKeyRules(vm, { isEdit: true, fixedProviderId: 'p1' })
    expect(editRules.generate_name).toEqual([])
    expect(editRules.secret).toEqual([])
    expect(editRules.ai_provider_id).toEqual([])
    expect(editRules.priority.length).toBe(1)
    expect(editRules.weight.length).toBe(1)
  })
})
