/**
 * Virtual API Key API helpers.
 * Secrets are never cached in the browser: each explicit Reveal action calls the API.
 */

import { Manager } from '@/utils/manager'
import { unwrapAiproxyActionData } from './aiproxyFormat'

export function isValidApiKeySecret (secret) {
  return /^sk-\S{8,}$/.test(String(secret || '').trim())
}

/**
 * Call ai_virtual_keys/{id}/reveal and return { id, name, secret, secretPrefix, expiresAt }.
 * The response is always validated and never cached.
 */
export async function revealVirtualKey (id) {
  const keyId = String(id || '').trim()
  if (!keyId) throw new Error('virtual key id is required')
  const res = await new Manager('ai_virtual_keys').performAction({
    id: keyId,
    action: 'reveal',
    data: {},
  })
  const result = unwrapAiproxyActionData(res, 'ai_virtual_key') || {}
  const secret = String(result.virtual_key || '').trim()
  if (!isValidApiKeySecret(secret)) {
    throw new Error('virtual key secret unavailable')
  }
  return {
    id: String(result.id || keyId),
    name: String(result.name || '').trim(),
    secret,
    secretPrefix: String(result.secret_prefix || '').trim(),
    expiresAt: result.expires_at || '',
  }
}
