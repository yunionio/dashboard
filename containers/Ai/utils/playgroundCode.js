/**
 * Code snippets ("View Code") for the AI playground, mirroring GPUStack's
 * playground (curl / Python / Node.js).
 */

function jsonText (payload) {
  return JSON.stringify(payload, null, 2)
}

export function buildEmbeddingPayload ({ model, input, dimensions, encodingFormat } = {}) {
  const payload = {
    model: model || 'your-model',
    input: Array.isArray(input) && input.length ? input : ['hello world'],
  }
  if (dimensions > 0) payload.dimensions = dimensions
  if (encodingFormat) payload.encoding_format = encodingFormat
  return payload
}

export function buildRerankPayload ({ model, query, documents, topN, returnDocuments } = {}) {
  const payload = {
    model: model || 'your-model',
    query: query || 'hello',
    documents: Array.isArray(documents) && documents.length ? documents : ['hello', 'world'],
  }
  if (topN > 0) payload.top_n = topN
  if (typeof returnDocuments === 'boolean') payload.return_documents = returnDocuments
  return payload
}

/**
 * Infer Qwen3-TTS style task_type from a served model / SKU name.
 * Returns '' when the name does not look like a typed checkpoint (e.g. OpenAI tts-1).
 */
export function inferTtsTaskType (model) {
  const name = String(model || '').trim()
  if (!name) return ''
  const compact = name.replace(/[_-\s]/g, '').toLowerCase()
  if (compact.includes('customvoice')) return 'CustomVoice'
  if (compact.includes('voicedesign')) return 'VoiceDesign'
  // Match "...-Base" / "..._Base" / "... Base" without eating CustomVoice.
  if (/(^|[^a-z0-9])base([^a-z0-9]|$)/i.test(name)) return 'Base'
  return ''
}

/** OpenAI-compatible /v1/audio/speech body. Empty optional fields are omitted. */
export function buildSpeechPayload ({
  model,
  input,
  voice,
  responseFormat,
  taskType,
  language,
  instructions,
  refAudio,
  refText,
  xVectorOnlyMode,
} = {}) {
  const payload = {
    model: model || 'your-model',
    input: String(input || '').trim() || 'Hello',
  }
  const v = String(voice || '').trim()
  if (v) payload.voice = v
  const fmt = String(responseFormat || '').trim()
  if (fmt) payload.response_format = fmt
  const tt = String(taskType || '').trim()
  if (tt) payload.task_type = tt
  const lang = String(language || '').trim()
  if (lang) payload.language = lang
  const instr = String(instructions || '').trim()
  if (instr) payload.instructions = instr
  const ref = String(refAudio || '').trim()
  if (ref) payload.ref_audio = ref
  const rt = String(refText || '').trim()
  if (rt) payload.ref_text = rt
  if (typeof xVectorOnlyMode === 'boolean') {
    payload.x_vector_only_mode = xVectorOnlyMode
  }
  return payload
}

const SPEECH_STD_KEYS = new Set(['model', 'input', 'voice', 'response_format'])

export function buildCodeSnippets ({ endpoint, virtualKey = '<API Key>', payload, kind = 'embeddings' } = {}) {
  const url = endpoint || '<endpoint>'
  const key = virtualKey || '<API Key>'
  const body = payload || {}
  const baseUrl = url.replace(/\/[^/]+$/, '').replace(/\/audio$/, '')

  if (kind === 'speech') {
    const extraBody = {}
    Object.keys(body).forEach((k) => {
      if (!SPEECH_STD_KEYS.has(k) && body[k] !== '' && body[k] != null) {
        extraBody[k] = body[k]
      }
    })
    const fmt = body.response_format === 'wav' || body.response_format === 'pcm'
      ? body.response_format
      : 'mp3'
    const outFile = `speech.${fmt}`
    const pyLines = [
      'from openai import OpenAI',
      '',
      `client = OpenAI(base_url="${baseUrl}", api_key="${key}")`,
      'resp = client.audio.speech.create(',
      `    model="${body.model || 'your-model'}",`,
      `    input=${JSON.stringify(body.input || 'Hello')},`,
    ]
    if (body.voice) pyLines.push(`    voice="${body.voice}",`)
    if (body.response_format) pyLines.push(`    response_format="${body.response_format}",`)
    if (Object.keys(extraBody).length) {
      pyLines.push(`    extra_body=${jsonText(extraBody).replace(/\n/g, '\n    ')},`)
    }
    // Drop trailing comma on the last kwarg line before closing paren.
    const last = pyLines.length - 1
    if (pyLines[last].endsWith(',')) {
      pyLines[last] = pyLines[last].slice(0, -1)
    }
    pyLines.push(')')
    pyLines.push(`resp.write_to_file("${outFile}")`)
    return {
      curl: [
        `curl -X POST '${url}' \\`,
        `  -H 'Authorization: Bearer ${key}' \\`,
        '  -H \'Content-Type: application/json\' \\',
        `  -d '${JSON.stringify(body)}' \\`,
        `  --output ${outFile}`,
      ].join('\n'),
      python: pyLines.join('\n'),
      node: [
        `const res = await fetch('${url}', {`,
        '  method: \'POST\',',
        `  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ${key}' },`,
        `  body: JSON.stringify(${jsonText(body).replace(/\n/g, '\n  ')}),`,
        '})',
        'const buf = Buffer.from(await res.arrayBuffer())',
        `require('fs').writeFileSync('${outFile}', buf)`,
      ].join('\n'),
    }
  }

  const python = kind === 'rerank'
    ? [
      'import requests',
      '',
      `resp = requests.post('${url}',`,
      `  headers={'Authorization': 'Bearer ${key}', 'Content-Type': 'application/json'},`,
      `  json=${jsonText(body).replace(/\n/g, '\n  ')})`,
      'print(resp.json())',
    ].join('\n')
    : [
      'from openai import OpenAI',
      '',
      `client = OpenAI(base_url="${baseUrl}", api_key="${key}")`,
      'resp = client.embeddings.create(',
      `    model="${body.model || 'your-model'}",`,
      `    input=${JSON.stringify(body.input || ['hello world'])}${body.dimensions > 0 ? ',' : ''}`,
      ...(body.dimensions > 0 ? [`    dimensions=${body.dimensions},`] : []),
      ')',
      'print(len(resp.data), len(resp.data[0].embedding))',
    ].join('\n')
  return {
    curl: [
      `curl -X POST '${url}' \\`,
      `  -H 'Authorization: Bearer ${key}' \\`,
      '  -H \'Content-Type: application/json\' \\',
      `  -d '${JSON.stringify(body)}'`,
    ].join('\n'),
    python,
    node: [
      `const res = await fetch('${url}', {`,
      '  method: \'POST\',',
      `  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ${key}' },`,
      `  body: JSON.stringify(${jsonText(body).replace(/\n/g, '\n  ')}),`,
      '})',
      'console.log(await res.json())',
    ].join('\n'),
  }
}
