// Validates optional provider egress proxy URL for the console form.
// Returns an empty string when valid, otherwise an error key.
export function validateProviderProxyUrl (value) {
  const raw = String(value == null ? '' : value).trim()
  if (!raw) return ''
  let url
  try {
    url = new URL(raw)
  } catch (e) {
    return 'aice.aiproxy.proxy_url_invalid'
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return 'aice.aiproxy.proxy_url_invalid'
  }
  if (url.username || url.password) {
    return 'aice.aiproxy.proxy_url_userinfo_invalid'
  }
  return ''
}
