export const EVAL_RUNNING_STATES = ['pending', 'queued', 'running']

export const EVAL_TERMINAL_STATES = ['completed', 'stopped', 'error']

export const EVAL_DEFAULTS = {
  seed: 42,
  eval_batch_size: 8,
  few_shot_num: 0,
  repeats: 1,
  limit: 0,
  max_duration_seconds: 0,
  generation_config: '{"temperature":0}',
  keep_runner: false,
  skip_preflight: false,
  ignore_errors: false,
  runner_cpu: 0,
  runner_memory_mb: 0,
}

// Friendly scale presets → EvalScope --limit (0 = full suite).
export const EVAL_MODE_LIMITS = {
  smoke: 20,
  sample: 100,
  full: 0,
}

export const EVAL_MODE_ORDER = ['smoke', 'sample', 'full', 'custom']

/** Default per-subset sample count when switching to custom scale. */
export const EVAL_CUSTOM_LIMIT_DEFAULT = 50

/** Map a stored --limit back to the create-form scale preset when possible. */
export function resolveEvalMode (limit) {
  const value = Number(limit)
  if (Number.isNaN(value) || value <= 0) return 'full'
  if (value === EVAL_MODE_LIMITS.smoke) return 'smoke'
  if (value === EVAL_MODE_LIMITS.sample) return 'sample'
  return 'custom'
}

/** Cap for max_duration_seconds (72h), matches backend validation. */
export const EVAL_TIMEOUT_MAX_SECONDS = 72 * 3600

export const EVAL_TIMEOUT_UNIT_SECONDS = {
  second: 1,
  minute: 60,
  hour: 3600,
}

export const EVAL_TIMEOUT_UNITS = ['second', 'minute', 'hour']

export function evalTimeoutUnitFactor (unit) {
  return EVAL_TIMEOUT_UNIT_SECONDS[unit] || 1
}

/** Pick a display unit that divides seconds cleanly; prefer larger units. */
export function secondsToEvalTimeoutDisplay (seconds) {
  const value = Number(seconds)
  if (Number.isNaN(value) || value <= 0) {
    return { value: 0, unit: 'minute' }
  }
  if (value % 3600 === 0) return { value: value / 3600, unit: 'hour' }
  if (value % 60 === 0) return { value: value / 60, unit: 'minute' }
  return { value, unit: 'second' }
}

export function evalTimeoutDisplayToSeconds (value, unit) {
  const n = Number(value)
  if (Number.isNaN(n) || n <= 0) return 0
  return Math.round(n * evalTimeoutUnitFactor(unit))
}

export function evalTimeoutMaxForUnit (unit) {
  return Math.floor(EVAL_TIMEOUT_MAX_SECONDS / evalTimeoutUnitFactor(unit))
}

/** Format max_duration_seconds for detail/list; 0 means auto. */
export function formatEvalTimeoutLabel (seconds, t, te) {
  const value = Number(seconds)
  if (Number.isNaN(value) || value <= 0) {
    return te('aice.llm_eval.max_duration_seconds.auto')
      ? t('aice.llm_eval.max_duration_seconds.auto')
      : 'auto'
  }
  const display = secondsToEvalTimeoutDisplay(value)
  const unitKey = {
    second: 'common.second_unit',
    minute: 'common.minute_unit',
    hour: 'common.hour_unit',
  }[display.unit]
  const unitLabel = unitKey && te(unitKey) ? t(unitKey) : display.unit
  return `${display.value}${unitLabel}`
}

/**
 * Human-readable eval scale for list/detail.
 * Prefer named presets; otherwise "每子集 N 题" instead of raw limit=N.
 */
export function formatEvalModeLabel (limit, t, te) {
  const mode = resolveEvalMode(limit)
  if ((mode === 'smoke' || mode === 'sample' || mode === 'full') && te(`aice.llm_eval.create.mode.${mode}`)) {
    return t(`aice.llm_eval.create.mode.${mode}`)
  }
  const value = Number(limit)
  if (Number.isNaN(value) || value <= 0) {
    return te('aice.llm_eval.create.mode.full') ? t('aice.llm_eval.create.mode.full') : '-'
  }
  if (te('aice.llm_eval.create.mode.per_subset')) {
    return t('aice.llm_eval.create.mode.per_subset', [value])
  }
  return String(value)
}

// Fixed P1 catalog: rule-graded EvalScope datasets only (no code sandbox /
// LLM-as-judge). Capability tags follow CompassRank primary axes used in
// docs/llm/llm-capability-evaluation.md.
//
// offline=true means a real in-image jsonl under /opt/evalscope/datasets and
// must set dataset_args.local_path. Hub datasets are prefetched into the
// ModelScope snapshot cache at image build time (prefetch_datasets.py); they
// stay offline at runtime WITHOUT local_path. Pointing local_path at a fake
// *.jsonl makes EvalScope treat the path as a ModelScope repo id and fail with
// NotExistError (modelscope//opt/evalscope/datasets/<id>.jsonl).
export const EVAL_DATASETS = [
  {
    id: 'general_mcq',
    capability: 'smoke',
    offline: true,
    needsNetwork: false,
  },
  {
    id: 'mmlu',
    capability: 'knowledge',
    offline: false,
    needsNetwork: false,
  },
  {
    id: 'mmlu_pro',
    capability: 'knowledge',
    offline: false,
    needsNetwork: false,
  },
  {
    id: 'ceval',
    capability: 'examination',
    offline: false,
    needsNetwork: false,
  },
  {
    id: 'cmmlu',
    capability: 'knowledge',
    offline: false,
    needsNetwork: false,
  },
  {
    id: 'gsm8k',
    capability: 'reasoning',
    offline: false,
    needsNetwork: false,
  },
  {
    id: 'math_500',
    capability: 'reasoning',
    offline: false,
    needsNetwork: false,
  },
  {
    id: 'gpqa_diamond',
    capability: 'reasoning',
    offline: false,
    needsNetwork: false,
  },
  {
    id: 'ifeval',
    capability: 'language',
    offline: false,
    needsNetwork: false,
  },
  {
    id: 'hellaswag',
    capability: 'understanding',
    offline: false,
    needsNetwork: false,
  },
  {
    id: 'boolq',
    capability: 'understanding',
    offline: false,
    needsNetwork: false,
  },
  {
    id: 'longbench_v2',
    capability: 'understanding',
    offline: false,
    needsNetwork: false,
  },
]

export const EVAL_DATASET_IDS = EVAL_DATASETS.map(item => item.id)

export const EVAL_CAPABILITY_ORDER = [
  'smoke',
  'knowledge',
  'examination',
  'reasoning',
  'language',
  'understanding',
]

export function isEvalRunning (state) {
  return EVAL_RUNNING_STATES.includes(state)
}

export function isEvalableDeployment (row = {}) {
  return (row.ready_replicas || 0) > 0 || (row.running_instances || 0) > 0
}

export function formatScoreRatio (value) {
  if (value == null || value === '') return '-'
  const val = Number(value)
  if (Number.isNaN(val)) return value
  return `${(val * 100).toFixed(2)}%`
}

export function getEvalDataset (id) {
  return EVAL_DATASETS.find(item => item.id === id)
}

// Axes shown on the capability radar / star overview. Smoke is a plumbing
// check, not a CompassRank primary axis, so it stays out of the chart.
export const EVAL_CAPABILITY_CHART_ORDER = EVAL_CAPABILITY_ORDER.filter(item => item !== 'smoke')

/**
 * Aggregate per-dataset primary scores into capability axes.
 * Weight by sample count so a 1-item smoke subset cannot drown a full MMLU run.
 * @param {Array<{dataset?: string, score?: number, num?: number}>} datasets
 * @returns {Array<{capability: string, score: number, percent: number, stars: number, datasets: number, samples: number}>}
 */
export function aggregateCapabilityScores (datasets = []) {
  const buckets = {}
  EVAL_CAPABILITY_CHART_ORDER.forEach((capability) => {
    buckets[capability] = { sum: 0, weight: 0, count: 0 }
  })
  ;(Array.isArray(datasets) ? datasets : []).forEach((row) => {
    const meta = getEvalDataset(row && row.dataset)
    if (!meta || !buckets[meta.capability]) return
    const score = Number(row.score)
    if (Number.isNaN(score)) return
    const weight = Math.max(Number(row.num) || 0, 1)
    const bucket = buckets[meta.capability]
    bucket.sum += score * weight
    bucket.weight += weight
    bucket.count += 1
  })
  return EVAL_CAPABILITY_CHART_ORDER
    .map((capability) => {
      const bucket = buckets[capability]
      if (!bucket.weight) return null
      const score = bucket.sum / bucket.weight
      return {
        capability,
        score,
        percent: Math.round(score * 1000) / 10,
        // Half-star granularity on a 0–5 scale.
        stars: Math.round(score * 10) / 2,
        datasets: bucket.count,
        samples: bucket.weight,
      }
    })
    .filter(Boolean)
}

/** Radar needs ≥3 capability axes; otherwise hide the whole overview card. */
export function hasCapabilityRadar (datasets = []) {
  return aggregateCapabilityScores(datasets).length >= 3
}

export function parseEvalDatasetList (raw) {
  if (Array.isArray(raw)) return raw.map(item => String(item || '').trim()).filter(Boolean)
  if (raw == null || raw === '') return []
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.map(item => String(item || '').trim()).filter(Boolean)
      }
    } catch (e) {
      return [String(raw).trim()].filter(Boolean)
    }
  }
  return []
}

export function normalizeEvalDatasetIds (raw) {
  const list = parseEvalDatasetList(raw)
  const selected = {}
  list.forEach((item) => {
    const id = String(item || '').trim()
    if (id && EVAL_DATASET_IDS.includes(id)) selected[id] = true
  })
  // Keep catalog order so create payloads are deterministic.
  return EVAL_DATASET_IDS.filter(id => selected[id])
}

export function getEvalReportDatasets (row = {}) {
  const report = row.report || {}
  return Array.isArray(report.datasets) ? report.datasets : []
}

export function groupEvalDatasetsByCapability () {
  const groups = EVAL_CAPABILITY_ORDER.map(capability => ({
    capability,
    items: EVAL_DATASETS.filter(item => item.capability === capability),
  }))
  return groups.filter(group => group.items.length)
}
