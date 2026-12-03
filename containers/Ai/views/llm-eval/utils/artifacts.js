import { download } from '@/utils/utils'

const SHORT_ARTIFACTS = {
  log: { type: 'log', filename: 'evalscope.log', mime: 'text/plain' },
  spec: { type: 'spec', filename: 'spec.json', mime: 'application/json' },
  'target-snapshot': {
    type: 'target-snapshot',
    filename: 'target_snapshot.json',
    mime: 'application/json',
  },
}

// Gateway GetSpecific unwraps llm_eval_task; a direct /api/s/llm call may still
// return the wrapped body. Accept either shape. Streaming /artifacts/<type>
// (after apigateway proxy) returns plain text/blob and is tried first for logs.
function unwrapEvalArtifactBody (body) {
  if (!body || typeof body !== 'object') return {}
  if (Array.isArray(body.artifacts) || body.content != null || body.storage) {
    return body
  }
  const nested = body.llm_eval_task
  if (nested && typeof nested === 'object') return nested
  return body
}

function artifactErrorMessage (err) {
  if (!err) return ''
  const data = err.response && err.response.data
  if (data) {
    if (typeof data === 'string' && data.trim()) return data
    if (data.details) return data.details
    if (data.message) return data.message
  }
  return err.message || err.details || String(err)
}

function notifyArtifactError (vm, err) {
  const msg = artifactErrorMessage(err)
  if (vm && vm.$message && msg) {
    vm.$message.error(msg)
  }
}

function uniqueParams (params = {}) {
  return {
    ...params,
    // Avoid the global GET dedupe cancel: list and download share the same
    // URL path and would otherwise abort each other silently.
    $t: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  }
}

function decodeArtifactContent (body) {
  const content = body?.content
  if (content == null) return ''
  if (body.encoding === 'base64') {
    const binary = window.atob(content)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return bytes
  }
  return content
}

async function fetchEvalArtifactPayload (vm, id, params = {}) {
  const { data } = await new vm.$Manager('llm_eval_tasks', 'v1').getSpecific({
    id,
    spec: 'artifacts',
    params: uniqueParams(params),
  })
  return unwrapEvalArtifactBody(data)
}

async function fetchStreamingArtifact (vm, id, suffix, params = {}, responseType = 'text') {
  const res = await vm.$http.get(`/v1/llm_eval_tasks/${id}/artifacts/${suffix}`, {
    responseType,
    params: uniqueParams(params),
  })
  return res.body != null ? res.body : res.data
}

export async function listEvalArtifacts (vm, id) {
  try {
    const body = await fetchEvalArtifactPayload(vm, id)
    return {
      artifacts: body.artifacts || [],
      storage: body.storage || '',
      storage_message: body.storage_message || '',
    }
  } catch (err) {
    notifyArtifactError(vm, err)
    throw err
  }
}

export async function fetchEvalLog (vm, id) {
  try {
    try {
      const data = await fetchStreamingArtifact(vm, id, 'log', {}, 'text')
      if (typeof data === 'string') return data
      const body = unwrapEvalArtifactBody(data)
      if (body && body.content != null) {
        return typeof body.content === 'string'
          ? body.content
          : new TextDecoder().decode(decodeArtifactContent(body))
      }
    } catch (streamErr) {
      // Proxy may not be deployed yet; fall back to GetSpecific ?type=log.
      if (!(streamErr && streamErr.response && [404, 400].includes(streamErr.response.status))) {
        throw streamErr
      }
    }
    const body = await fetchEvalArtifactPayload(vm, id, { type: 'log' })
    const content = decodeArtifactContent(body)
    return typeof content === 'string' ? content : new TextDecoder().decode(content)
  } catch (err) {
    notifyArtifactError(vm, err)
    throw err
  }
}

export async function downloadEvalArtifact (vm, id, typeOrPath) {
  const short = SHORT_ARTIFACTS[typeOrPath]
  try {
    if (short) {
      if (short.type === 'log') {
        const content = await fetchEvalLog(vm, id)
        download(content, short.filename, short.mime)
        return
      }
      try {
        const data = await fetchStreamingArtifact(vm, id, short.type, {}, 'blob')
        download(data, short.filename, short.mime)
        return
      } catch (streamErr) {
        if (!(streamErr && streamErr.response && [404, 400].includes(streamErr.response.status))) {
          throw streamErr
        }
      }
      const body = await fetchEvalArtifactPayload(vm, id, { type: short.type })
      download(decodeArtifactContent(body), body.filename || short.filename, body.content_type || short.mime)
      return
    }
    const path = String(typeOrPath || '').replace(/^\.\//, '')
    if (!path) return
    try {
      const data = await fetchStreamingArtifact(vm, id, 'file', { path }, 'blob')
      download(data, path.split('/').pop() || 'artifact', 'application/octet-stream')
      return
    } catch (streamErr) {
      if (!(streamErr && streamErr.response && [404, 400].includes(streamErr.response.status))) {
        throw streamErr
      }
    }
    const body = await fetchEvalArtifactPayload(vm, id, { path })
    const filename = body.filename || path.split('/').pop() || 'artifact'
    const mime = body.content_type || 'application/octet-stream'
    download(decodeArtifactContent(body), filename, mime)
  } catch (err) {
    notifyArtifactError(vm, err)
    throw err
  }
}
