/**
 * Provider credential API helpers.
 * Secrets are never cached in the browser: each explicit Reveal action calls the API.
 */

import { Manager } from '@/utils/manager'
import { unwrapAiproxyActionData } from './aiproxyFormat'

/**
 * Call ai_keys/{id}/reveal and return { id, name, aiProviderId, secret }.
 * Upstream API keys do not have a fixed prefix, so only non-empty content is required.
 */
export async function revealAiKey (id) {
  const keyId = String(id || '').trim()
  if (!keyId) throw new Error('ai key id is required')
  const res = await new Manager('ai_keys').performAction({
    id: keyId,
    action: 'reveal',
    data: {},
  })
  const result = unwrapAiproxyActionData(res, 'ai_key') || {}
  const secret = String(result.secret || '').trim()
  if (!secret) {
    throw new Error('ai key secret unavailable')
  }
  return {
    id: String(result.id || keyId),
    name: String(result.name || '').trim(),
    aiProviderId: String(result.ai_provider_id || '').trim(),
    secret,
  }
}
