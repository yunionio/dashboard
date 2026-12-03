const JSON_MODE = 'application/json'
const PLAIN_MODE = 'text/plain'

/** 去掉尾随逗号等常见非标准 JSON 写法后再 parse */
function tryParseJson (raw) {
  if (raw == null || raw === '') return null
  const candidates = [
    raw,
    String(raw).replace(/,\s*([}\]])/g, '$1'),
  ]
  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate)
    } catch (e) {
      // continue
    }
  }
  return null
}

const JSON_INDENT = 2

function prettyJson (value) {
  return JSON.stringify(value, null, JSON_INDENT)
}

/** 从 notes 中取首个 { 或 [ 起，向后截断尝试 JSON.parse */
function parseEmbeddedJson (raw) {
  for (const opener of ['{', '[']) {
    const start = raw.indexOf(opener)
    if (start < 0) continue
    const slice = raw.slice(start).trim()
    for (let end = slice.length; end > 1; end--) {
      try {
        return {
          prefix: raw.slice(0, start).trim(),
          value: JSON.parse(slice.slice(0, end)),
        }
      } catch (e) {
        // continue
      }
    }
  }
  return null
}

/** 解析 action 日志中常见的 a=>b: detail 结构 */
function parseArrowDetail (raw) {
  const matched = raw.match(/^([^=]+)=>([^:]+):\s*([\s\S]+)$/)
  if (!matched) return null
  const detail = matched[3].trim()
  const embedded = parseEmbeddedJson(detail)
  if (embedded) {
    return {
      from: matched[1].trim(),
      to: matched[2].trim(),
      ...((typeof embedded.value === 'object' && embedded.value !== null && !Array.isArray(embedded.value))
        ? embedded.value
        : { detail: embedded.value }),
    }
  }
  return {
    from: matched[1].trim(),
    to: matched[2].trim(),
    detail,
  }
}

/**
 * 将操作日志 notes 格式化为可读的展示文本，并返回 CodeMirror mode。
 * @param {string} notes
 * @returns {{ text: string, mode: string }}
 */
export function formatEventLogNotes (notes) {
  if (notes == null || notes === '') {
    return { text: '{\n}', mode: JSON_MODE }
  }
  if (typeof notes === 'object') {
    return { text: prettyJson(notes), mode: JSON_MODE }
  }
  const raw = String(notes).trim()
  if (!raw) {
    return { text: '{\n}', mode: JSON_MODE }
  }

  let parsed = tryParseJson(raw)
  if (parsed != null) {
    if (typeof parsed === 'string') {
      const inner = tryParseJson(parsed)
      if (inner != null) {
        parsed = inner
      }
    }
    return { text: prettyJson(parsed), mode: JSON_MODE }
  }

  const embedded = parseEmbeddedJson(raw)
  if (embedded) {
    let display
    if (embedded.prefix) {
      const prefix = embedded.prefix.replace(/:\s*$/, '').trim()
      display = {
        message: prefix,
        ...((typeof embedded.value === 'object' && embedded.value !== null && !Array.isArray(embedded.value))
          ? embedded.value
          : { data: embedded.value }),
      }
    } else {
      display = embedded.value
    }
    return { text: prettyJson(display), mode: JSON_MODE }
  }

  const arrowObj = parseArrowDetail(raw)
  if (arrowObj) {
    return { text: prettyJson(arrowObj), mode: JSON_MODE }
  }

  // 形似 JSON 但未能解析时，再尝试整段宽松解析后重排版
  if (/^[[{]/.test(raw)) {
    const relaxed = tryParseJson(raw.replace(/\n/g, ' ').replace(/\s+/g, ' '))
    if (relaxed != null) {
      return { text: prettyJson(relaxed), mode: JSON_MODE }
    }
  }

  return { text: raw, mode: PLAIN_MODE }
}
