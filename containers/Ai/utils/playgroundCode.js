/**
 * Code snippets ("View Code") for the AI playground, mirroring GPUStack's
 * playground (curl / Python / Node.js).
 */

import { resolveAnthropicMaxTokens } from './aiproxyEndpoint'

function jsonText (payload) {
  return JSON.stringify(payload, null, 2)
}

/**
 * Non-streaming chat/completions (or Anthropic messages) body for View Code.
 * Optional temperature / top_p / max_tokens are omitted when empty.
 */
export function buildChatPayload ({
  model,
  messages,
  system,
  temperature,
  topP,
  maxTokens,
  protocol = 'openai',
  contextWindow,
} = {}) {
  const m = model || 'your-model'
  const sys = String(system || '').trim()
  const baseMessages = Array.isArray(messages) && messages.length
    ? messages
      .filter(item => item && (item.role === 'user' || item.role === 'assistant' || item.role === 'system'))
      .map(item => ({ role: item.role, content: String(item.content || '') }))
      .filter(item => item.content)
    : [{ role: 'user', content: 'hello' }]

  if (protocol === 'anthropic') {
    const body = {
      model: m,
      max_tokens: resolveAnthropicMaxTokens({ contextWindow, requested: maxTokens }),
      messages: baseMessages.filter(item => item.role !== 'system'),
    }
    if (sys) body.system = sys
    if (temperature !== undefined && temperature !== null && temperature !== '') {
      const t = Number(temperature)
      if (Number.isFinite(t)) body.temperature = t
    }
    if (topP !== undefined && topP !== null && topP !== '') {
      const p = Number(topP)
      if (Number.isFinite(p)) body.top_p = p
    }
    return body
  }

  const msgs = [...baseMessages]
  if (sys && !msgs.some(item => item.role === 'system')) {
    msgs.unshift({ role: 'system', content: sys })
  }
  const body = {
    model: m,
    messages: msgs,
  }
  if (temperature !== undefined && temperature !== null && temperature !== '') {
    const t = Number(temperature)
    if (Number.isFinite(t)) body.temperature = t
  }
  if (topP !== undefined && topP !== null && topP !== '') {
    const p = Number(topP)
    if (Number.isFinite(p)) body.top_p = p
  }
  if (maxTokens !== undefined && maxTokens !== null && maxTokens !== '') {
    const mt = Number(maxTokens)
    if (Number.isFinite(mt) && mt > 0) body.max_tokens = Math.floor(mt)
  }
  return body
}

/** curl / Python / Node snippets for chat playground (non-stream example). */
export function buildChatCodeSnippets ({
  endpoint,
  virtualKey = '<YOUR_API_KEY>',
  model,
  messages,
  system,
  temperature,
  topP,
  maxTokens,
  protocol = 'openai',
  contextWindow,
} = {}) {
  const url = endpoint || (protocol === 'anthropic'
    ? '<endpoint>/ai/anthropic/v1/messages'
    : '<endpoint>/ai/openai/v1/chat/completions')
  const key = virtualKey || '<YOUR_API_KEY>'
  const body = buildChatPayload({
    model,
    messages,
    system,
    temperature,
    topP,
    maxTokens,
    protocol,
    contextWindow,
  })
  const bodyOneLine = JSON.stringify(body)
  const bodyPretty = jsonText(body)
  const note = '# Streaming: add "stream": true to the JSON body'
  const baseUrl = protocol === 'anthropic'
    ? url.replace(/\/v1\/messages$/i, '')
    : url.replace(/\/chat\/completions$/i, '')

  const python = protocol === 'anthropic'
    ? [
      'import requests',
      '',
      note,
      `resp = requests.post('${url}',`,
      `  headers={'Authorization': 'Bearer ${key}', 'Content-Type': 'application/json'},`,
      `  json=${bodyPretty.replace(/\n/g, '\n  ')})`,
      'print(resp.json())',
    ].join('\n')
    : [
      'from openai import OpenAI',
      '',
      note,
      `client = OpenAI(base_url="${baseUrl}", api_key="${key}")`,
      'resp = client.chat.completions.create(',
      `    model="${body.model || 'your-model'}",`,
      `    messages=${jsonText(body.messages).replace(/\n/g, '\n    ')},`,
      ...(body.temperature != null ? [`    temperature=${body.temperature},`] : []),
      ...(body.top_p != null ? [`    top_p=${body.top_p},`] : []),
      ...(body.max_tokens != null ? [`    max_tokens=${body.max_tokens},`] : []),
      ')',
      'print(resp.choices[0].message.content)',
    ].join('\n')

  // Drop trailing comma on last kwarg for OpenAI python (before closing paren line).
  let pythonFixed = python
  if (protocol !== 'anthropic') {
    const lines = python.split('\n')
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      if (lines[i] === ')') {
        if (i > 0 && lines[i - 1].endsWith(',')) {
          lines[i - 1] = lines[i - 1].slice(0, -1)
        }
        break
      }
    }
    pythonFixed = lines.join('\n')
  }

  return {
    curl: [
      `curl -X POST '${url}' \\`,
      `  -H 'Authorization: Bearer ${key}' \\`,
      '  -H \'Content-Type: application/json\' \\',
      `  -d '${bodyOneLine}'`,
    ].join('\n'),
    python: pythonFixed,
    node: [
      '// Streaming: set stream: true in the JSON body',
      `const res = await fetch('${url}', {`,
      '  method: \'POST\',',
      `  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ${key}' },`,
      `  body: JSON.stringify(${bodyPretty.replace(/\n/g, '\n  ')}),`,
      '})',
      'console.log(await res.json())',
    ].join('\n'),
  }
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
 * OpenAI-compatible /v1/images/generations body.
 * Always sets response_format=b64_json (GPUStack / GPUWorks playground parity).
 */
export function buildImagesPayload ({
  model,
  prompt,
  n,
  size,
  seed,
} = {}) {
  const payload = {
    model: model || 'your-model',
    prompt: String(prompt || '').trim() || 'a cat',
    n: Number(n) > 0 ? Number(n) : 1,
    response_format: 'b64_json',
  }
  const sz = String(size || '').trim()
  if (sz) payload.size = sz
  if (seed !== undefined && seed !== null && seed !== '') {
    const s = Number(seed)
    if (Number.isFinite(s)) payload.seed = s
  }
  return payload
}

/** Multipart /v1/images/edits View Code snippets (GPUStack parity). */
export function buildImagesEditCodeSnippets ({
  endpoint,
  virtualKey = '<YOUR_API_KEY>',
  model,
  prompt,
  size,
  n,
  seed,
  hasMask = false,
  imageFile = 'image.png',
  maskFile = 'mask.png',
} = {}) {
  const url = endpoint || '<endpoint>'
  const key = virtualKey || '<YOUR_API_KEY>'
  const m = model || 'your-model'
  const p = String(prompt || '').trim() || 'make it sunny'
  const sz = String(size || '').trim() || '1024x1024'
  const count = Number(n) > 0 ? Number(n) : 1
  const file = imageFile || 'image.png'
  const mask = maskFile || 'mask.png'

  const curlLines = [
    `curl -X POST '${url}' \\`,
    `  -H 'Authorization: Bearer ${key}' \\`,
    `  -F model='${m}' \\`,
    `  -F prompt='${p}' \\`,
    `  -F size='${sz}' \\`,
    `  -F n='${count}' \\`,
    "  -F response_format='b64_json' \\",
    `  -F image='@${file}'`,
  ]
  if (seed != null && seed !== '' && Number.isFinite(Number(seed))) {
    curlLines[curlLines.length - 1] += ' \\'
    curlLines.push(`  -F seed='${Number(seed)}'`)
  }
  if (hasMask) {
    curlLines[curlLines.length - 1] += ' \\'
    curlLines.push(`  -F mask='@${mask}'`)
  }

  const pyLines = [
    'import base64',
    'import requests',
    '',
    'files = {',
    `    'image': open('${file}', 'rb'),`,
  ]
  if (hasMask) {
    pyLines.push(`    'mask': open('${mask}', 'rb'),`)
  }
  pyLines.push('}')
  pyLines.push('data = {')
  pyLines.push(`    'model': '${m}',`)
  pyLines.push(`    'prompt': ${JSON.stringify(p)},`)
  pyLines.push(`    'size': '${sz}',`)
  pyLines.push(`    'n': '${count}',`)
  pyLines.push("    'response_format': 'b64_json',")
  if (seed != null && seed !== '' && Number.isFinite(Number(seed))) {
    pyLines.push(`    'seed': '${Number(seed)}',`)
  }
  pyLines.push('}')
  pyLines.push(`resp = requests.post('${url}', headers={'Authorization': 'Bearer ${key}'}, data=data, files=files)`)
  pyLines.push('b64 = resp.json()["data"][0]["b64_json"]')
  pyLines.push('open("edited.png", "wb").write(base64.b64decode(b64))')

  const nodeLines = [
    "const fs = require('fs')",
    "const FormData = require('form-data') // or global FormData in browsers",
    'const form = new FormData()',
    `form.append('model', '${m}')`,
    `form.append('prompt', ${JSON.stringify(p)})`,
    `form.append('size', '${sz}')`,
    `form.append('n', '${count}')`,
    "form.append('response_format', 'b64_json')",
  ]
  if (seed != null && seed !== '' && Number.isFinite(Number(seed))) {
    nodeLines.push(`form.append('seed', '${Number(seed)}')`)
  }
  nodeLines.push(`form.append('image', fs.createReadStream('${file}'))`)
  if (hasMask) {
    nodeLines.push(`form.append('mask', fs.createReadStream('${mask}'))`)
  }
  nodeLines.push(
    `const res = await fetch('${url}', {`,
    "  method: 'POST',",
    `  headers: { Authorization: 'Bearer ${key}', ...form.getHeaders?.() },`,
    '  body: form,',
    '})',
    'const data = await res.json()',
    "require('fs').writeFileSync('edited.png', Buffer.from(data.data[0].b64_json, 'base64'))",
  )

  return {
    curl: curlLines.join('\n'),
    python: pyLines.join('\n'),
    node: nodeLines.join('\n'),
  }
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
  stream,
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
  if (stream) {
    payload.stream = true
  }
  return payload
}

const SPEECH_STD_KEYS = new Set(['model', 'input', 'voice', 'response_format'])

/** Multipart /v1/audio/transcriptions View Code snippets. */
export function buildTranscriptionCodeSnippets ({
  endpoint,
  virtualKey = '<YOUR_API_KEY>',
  model,
  language,
  fileName = 'audio.wav',
} = {}) {
  const url = endpoint || '<endpoint>'
  const key = virtualKey || '<YOUR_API_KEY>'
  const m = model || 'your-model'
  const lang = String(language || '').trim()
  const file = fileName || 'audio.wav'
  const baseUrl = url.replace(/\/audio\/transcriptions$/i, '')

  const curlLines = [
    `curl -X POST '${url}' \\`,
    `  -H 'Authorization: Bearer ${key}' \\`,
    `  -F model='${m}' \\`,
    `  -F file='@${file};type=audio/wav'`,
  ]
  if (lang) {
    curlLines[curlLines.length - 1] += ' \\'
    curlLines.push(`  -F language='${lang}'`)
  }

  const pyLines = [
    'from openai import OpenAI',
    '',
    `client = OpenAI(base_url="${baseUrl}", api_key="${key}")`,
    'with open("' + file + '", "rb") as f:',
    '    resp = client.audio.transcriptions.create(',
    `        model="${m}",`,
    '        file=f,',
  ]
  if (lang) {
    pyLines.push(`        language="${lang}",`)
  }
  // Drop trailing comma on last kwarg.
  const last = pyLines.length - 1
  if (pyLines[last].endsWith(',')) {
    pyLines[last] = pyLines[last].slice(0, -1)
  }
  pyLines.push('    )')
  pyLines.push('print(resp.text)')

  const nodeLines = [
    "const fs = require('fs')",
    "const FormData = require('form-data') // or global FormData in browsers",
    'const form = new FormData()',
    `form.append('model', '${m}')`,
    `form.append('file', fs.createReadStream('${file}'))`,
  ]
  if (lang) {
    nodeLines.push(`form.append('language', '${lang}')`)
  }
  nodeLines.push(
    `const res = await fetch('${url}', {`,
    "  method: 'POST',",
    `  headers: { Authorization: 'Bearer ${key}', ...form.getHeaders?.() },`,
    '  body: form,',
    '})',
    'console.log(await res.json())',
  )

  return {
    curl: curlLines.join('\n'),
    python: pyLines.join('\n'),
    node: nodeLines.join('\n'),
  }
}

export function buildCodeSnippets ({ endpoint, virtualKey = '<YOUR_API_KEY>', payload, kind = 'embeddings' } = {}) {
  const url = endpoint || '<endpoint>'
  const key = virtualKey || '<YOUR_API_KEY>'
  const body = payload || {}
  const baseUrl = url.replace(/\/[^/]+$/, '').replace(/\/audio$/, '')

  if (kind === 'transcription') {
    return buildTranscriptionCodeSnippets({
      endpoint: url,
      virtualKey: key,
      model: body.model,
      language: body.language,
      fileName: body.fileName || 'audio.wav',
    })
  }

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

  if (kind === 'images') {
    const imagesBaseUrl = url.replace(/\/images\/generations$/i, '')
    const pyLines = [
      'from openai import OpenAI',
      'import base64',
      '',
      `client = OpenAI(base_url="${imagesBaseUrl}", api_key="${key}")`,
      'resp = client.images.generate(',
      `    model="${body.model || 'your-model'}",`,
      `    prompt=${JSON.stringify(body.prompt || 'a cat')},`,
      `    n=${Number(body.n) > 0 ? Number(body.n) : 1},`,
    ]
    if (body.size) pyLines.push(`    size="${body.size}",`)
    if (body.response_format) pyLines.push(`    response_format="${body.response_format}",`)
    if (body.seed != null) pyLines.push(`    extra_body={"seed": ${Number(body.seed)}},`)
    const last = pyLines.length - 1
    if (pyLines[last].endsWith(',')) {
      pyLines[last] = pyLines[last].slice(0, -1)
    }
    pyLines.push(')')
    pyLines.push('b64 = resp.data[0].b64_json')
    pyLines.push('open("image.png", "wb").write(base64.b64decode(b64))')
    return {
      curl: [
        `curl -X POST '${url}' \\`,
        `  -H 'Authorization: Bearer ${key}' \\`,
        '  -H \'Content-Type: application/json\' \\',
        `  -d '${JSON.stringify(body)}'`,
      ].join('\n'),
      python: pyLines.join('\n'),
      node: [
        `const res = await fetch('${url}', {`,
        '  method: \'POST\',',
        `  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ${key}' },`,
        `  body: JSON.stringify(${jsonText(body).replace(/\n/g, '\n  ')}),`,
        '})',
        'const data = await res.json()',
        'const b64 = data.data[0].b64_json',
        "require('fs').writeFileSync('image.png', Buffer.from(b64, 'base64'))",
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
