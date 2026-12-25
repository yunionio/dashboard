export const AI_KEY_DEFAULT_PRIORITY = 100
export const AI_KEY_MIN_PRIORITY = 1
export const AI_KEY_MAX_PRIORITY = 1000
export const AI_KEY_DEFAULT_WEIGHT = 1
export const AI_KEY_MIN_WEIGHT = 1
export const AI_KEY_MAX_WEIGHT = 100

function normalizeDisplayInt (value, fallback) {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : fallback
}

export function defaultAiKeyForm () {
  return {
    generate_name: '',
    ai_provider_id: '',
    secret: '',
    priority: AI_KEY_DEFAULT_PRIORITY,
    weight: AI_KEY_DEFAULT_WEIGHT,
    allowed_model_keys: [],
    blocked_model_keys: [],
  }
}

export function aiKeyFormFromData (data = {}, { fixedProviderId = '' } = {}) {
  const form = defaultAiKeyForm()
  return {
    ...form,
    generate_name: '',
    ai_provider_id: data.ai_provider_id || fixedProviderId || '',
    priority: normalizeDisplayInt(data.priority, AI_KEY_DEFAULT_PRIORITY),
    weight: normalizeDisplayInt(data.weight, AI_KEY_DEFAULT_WEIGHT),
    allowed_model_keys: Array.isArray(data.allowed_model_keys) ? [...data.allowed_model_keys] : [],
    blocked_model_keys: Array.isArray(data.blocked_model_keys) ? [...data.blocked_model_keys] : [],
  }
}

export function validateAiKeyPriority (value) {
  if (value === '' || value == null) return 'aice.aiproxy.key_priority_invalid'
  const n = Number(value)
  if (!Number.isInteger(n) || n < AI_KEY_MIN_PRIORITY || n > AI_KEY_MAX_PRIORITY) {
    return 'aice.aiproxy.key_priority_invalid'
  }
  return ''
}

export function validateAiKeyWeight (value) {
  if (value === '' || value == null) return 'aice.aiproxy.key_weight_invalid'
  const n = Number(value)
  if (!Number.isInteger(n) || n < AI_KEY_MIN_WEIGHT || n > AI_KEY_MAX_WEIGHT) {
    return 'aice.aiproxy.key_weight_invalid'
  }
  return ''
}

export function buildAiKeyRules (vm, { isEdit = false, fixedProviderId = '' } = {}) {
  const validatorFor = validate => (rule, value, callback) => {
    const errKey = validate(value)
    if (errKey) {
      callback(new Error(vm.$t(errKey)))
      return
    }
    callback()
  }
  return {
    generate_name: isEdit ? [] : [{ required: true, validator: vm.$validate('resourceName') }],
    ai_provider_id: fixedProviderId
      ? []
      : [{ required: true, message: vm.$t('common.tips.select', [vm.$t('aice.aiproxy.provider')]) }],
    secret: isEdit
      ? []
      : [{ required: true, message: vm.$t('common.tips.input', [vm.$t('aice.aiproxy.secret')]) }],
    priority: [{ required: true, validator: validatorFor(validateAiKeyPriority) }],
    weight: [{ required: true, validator: validatorFor(validateAiKeyWeight) }],
  }
}

// Builds the ai_key create/update payload. Priority/weight are always sent on
// update so the backend can distinguish omission from explicit invalid values.
export function buildAiKeyPayload (form = {}, { isEdit = false } = {}) {
  const priorityErr = validateAiKeyPriority(form.priority)
  if (priorityErr) return { error: priorityErr }
  const weightErr = validateAiKeyWeight(form.weight)
  if (weightErr) return { error: weightErr }

  const data = {
    ai_provider_id: String(form.ai_provider_id || '').trim(),
    priority: Number(form.priority),
    weight: Number(form.weight),
    allowed_model_keys: Array.isArray(form.allowed_model_keys) ? [...form.allowed_model_keys] : [],
    blocked_model_keys: Array.isArray(form.blocked_model_keys) ? [...form.blocked_model_keys] : [],
  }
  const secret = String(form.secret || '')
  if (secret) data.secret = secret
  if (!isEdit) data.generate_name = String(form.generate_name || '').trim()
  return { data }
}
