import { POD_MONITOR } from '@Compute/views/vminstance-container/constants'
import i18n from '@/locales'

// Re-export container pod panels so LLM monitor can keep them alongside engine metrics.
export { POD_MONITOR }

const latencyPanel = (field, labelKey) => ({
  name: 'llm_engine',
  label: i18n.t(labelKey),
  seleteItem: field,
  fromItem: 'llm_engine',
  unit: 's',
  transfer: 1,
  metric: `llm_engine.${field}`,
})

// Resource panels shared by inference engine and KV cache instance monitor pages.
export const LLM_RESOURCE_MONITOR = [
  {
    name: 'llm_resource',
    label: i18n.t('aice.llm.monitor.cpu_usage_rate'),
    seleteItem: 'cpu_usage_rate',
    fromItem: 'llm_resource',
    unit: '%',
    transfer: 1,
    metric: 'llm_resource.cpu_usage_rate',
  },
  {
    name: 'llm_resource',
    label: i18n.t('aice.llm.monitor.mem_usage_rate'),
    seleteItem: 'mem_usage_rate',
    fromItem: 'llm_resource',
    unit: '%',
    transfer: 1,
    metric: 'llm_resource.mem_usage_rate',
  },
  {
    name: 'llm_resource',
    label: i18n.t('aice.llm.monitor.gpu_util'),
    seleteItem: 'gpu_util',
    fromItem: 'llm_resource',
    unit: '%',
    transfer: 1,
    metric: 'llm_resource.gpu_util',
  },
  {
    name: 'llm_resource',
    label: i18n.t('aice.llm.monitor.gpu_mem_util'),
    seleteItem: 'gpu_mem_util',
    fromItem: 'llm_resource',
    unit: '%',
    transfer: 1,
    metric: 'llm_resource.gpu_mem_util',
  },
  {
    name: 'llm_resource',
    label: i18n.t('aice.llm.monitor.gpu_mem_used_mb'),
    seleteItem: 'gpu_mem_used_mb',
    fromItem: 'llm_resource',
    unit: 'MB',
    transfer: 1,
    metric: 'llm_resource.gpu_mem_used_mb',
  },
]

const cachePanel = (field, labelKey, unit = '') => ({
  name: 'llm_cache',
  label: i18n.t(labelKey),
  seleteItem: field,
  fromItem: 'llm_cache',
  unit,
  transfer: 1,
  metric: `llm_cache.${field}`,
})

// LLM instance metrics written by host-agent as llm_* (tag: llm_id).
// See onecloud docs/llm/llm-monitoring.md.
export const LLM_ENGINE_MONITOR = [
  ...LLM_RESOURCE_MONITOR,
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.requests_running'),
    seleteItem: 'requests_running',
    fromItem: 'llm_engine',
    unit: '',
    transfer: 1,
    metric: 'llm_engine.requests_running',
  },
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.requests_waiting'),
    seleteItem: 'requests_waiting',
    fromItem: 'llm_engine',
    unit: '',
    transfer: 1,
    metric: 'llm_engine.requests_waiting',
  },
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.kv_cache_usage'),
    seleteItem: 'kv_cache_usage',
    fromItem: 'llm_engine',
    unit: '',
    transfer: 1,
    metric: 'llm_engine.kv_cache_usage',
  },
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.prefix_cache_hit_rate'),
    seleteItem: 'prefix_cache_hit_rate',
    fromItem: 'llm_engine',
    unit: '',
    transfer: 1,
    metric: 'llm_engine.prefix_cache_hit_rate',
  },
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.external_prefix_cache_hit_rate'),
    seleteItem: 'external_prefix_cache_hit_rate',
    fromItem: 'llm_engine',
    unit: '%',
    transfer: 1,
    metric: 'llm_engine.external_prefix_cache_hit_rate',
  },
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.prompt_tokens_per_second'),
    seleteItem: 'prompt_tokens_per_second',
    fromItem: 'llm_engine',
    unit: '',
    transfer: 1,
    metric: 'llm_engine.prompt_tokens_per_second',
  },
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.generation_tokens_per_second'),
    seleteItem: 'generation_tokens_per_second',
    fromItem: 'llm_engine',
    unit: '',
    transfer: 1,
    metric: 'llm_engine.generation_tokens_per_second',
  },
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.request_success_per_second'),
    seleteItem: 'request_success_per_second',
    fromItem: 'llm_engine',
    unit: '',
    transfer: 1,
    metric: 'llm_engine.request_success_per_second',
  },
  latencyPanel('ttft_seconds_avg', 'aice.llm.monitor.ttft_seconds_avg'),
  latencyPanel('ttft_seconds_p95', 'aice.llm.monitor.ttft_seconds_p95'),
  latencyPanel('tpot_seconds_avg', 'aice.llm.monitor.tpot_seconds_avg'),
  latencyPanel('tpot_seconds_p95', 'aice.llm.monitor.tpot_seconds_p95'),
  latencyPanel('e2e_seconds_avg', 'aice.llm.monitor.e2e_seconds_avg'),
  latencyPanel('e2e_seconds_p95', 'aice.llm.monitor.e2e_seconds_p95'),
  latencyPanel('itl_seconds_avg', 'aice.llm.monitor.itl_seconds_avg'),
  latencyPanel('queue_seconds_avg', 'aice.llm.monitor.queue_seconds_avg'),
  latencyPanel('queue_seconds_p95', 'aice.llm.monitor.queue_seconds_p95'),
  latencyPanel('prefill_seconds_avg', 'aice.llm.monitor.prefill_seconds_avg'),
  latencyPanel('decode_seconds_avg', 'aice.llm.monitor.decode_seconds_avg'),
  {
    name: 'llm_scrape',
    label: i18n.t('aice.llm.monitor.scrape_duration_ms'),
    seleteItem: 'duration_ms',
    fromItem: 'llm_scrape',
    unit: 'ms',
    transfer: 1,
    metric: 'llm_scrape.duration_ms',
  },
]

// Deployment-level panels: filter by llm_deployment_id, one series per llm_id.
export const LLM_DEPLOYMENT_MONITOR = [
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.requests_running'),
    seleteItem: 'requests_running',
    fromItem: 'llm_engine',
    unit: '',
    transfer: 1,
    metric: 'llm_engine.requests_running',
    groupBy: ['llm_id'],
  },
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.requests_waiting'),
    seleteItem: 'requests_waiting',
    fromItem: 'llm_engine',
    unit: '',
    transfer: 1,
    metric: 'llm_engine.requests_waiting',
    groupBy: ['llm_id'],
  },
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.kv_cache_usage'),
    seleteItem: 'kv_cache_usage',
    fromItem: 'llm_engine',
    unit: '',
    transfer: 1,
    metric: 'llm_engine.kv_cache_usage',
    groupBy: ['llm_id'],
  },
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.generation_tokens_per_second'),
    seleteItem: 'generation_tokens_per_second',
    fromItem: 'llm_engine',
    unit: '',
    transfer: 1,
    metric: 'llm_engine.generation_tokens_per_second',
    groupBy: ['llm_id'],
  },
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.prompt_tokens_per_second'),
    seleteItem: 'prompt_tokens_per_second',
    fromItem: 'llm_engine',
    unit: '',
    transfer: 1,
    metric: 'llm_engine.prompt_tokens_per_second',
    groupBy: ['llm_id'],
  },
  {
    ...latencyPanel('ttft_seconds_p95', 'aice.llm.monitor.ttft_seconds_p95'),
    groupBy: ['llm_id'],
  },
  {
    ...latencyPanel('tpot_seconds_p95', 'aice.llm.monitor.tpot_seconds_p95'),
    groupBy: ['llm_id'],
  },
  {
    ...latencyPanel('e2e_seconds_p95', 'aice.llm.monitor.e2e_seconds_p95'),
    groupBy: ['llm_id'],
  },
  {
    ...latencyPanel('queue_seconds_p95', 'aice.llm.monitor.queue_seconds_p95'),
    groupBy: ['llm_id'],
  },
  {
    name: 'llm_resource',
    label: i18n.t('aice.llm.monitor.gpu_util'),
    seleteItem: 'gpu_util',
    fromItem: 'llm_resource',
    unit: '%',
    transfer: 1,
    metric: 'llm_resource.gpu_util',
    groupBy: ['llm_id'],
  },
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.external_prefix_cache_hit_rate'),
    seleteItem: 'external_prefix_cache_hit_rate',
    fromItem: 'llm_engine',
    unit: '%',
    transfer: 1,
    metric: 'llm_engine.external_prefix_cache_hit_rate',
    groupBy: ['llm_id'],
  },
]

// LMCache KV cache service instance metrics (measurement: llm_cache, tag: llm_id).
// CPU/memory/GPU resource panels are intentionally not mixed into this tab;
// pod resources remain available under the container resources tab.
export const LLM_CACHE_MONITOR = [
  cachePanel('cache_hit_rate', 'aice.llm.monitor.cache.hit_rate', '%'),
  cachePanel('cache_l1_usage_ratio', 'aice.llm.monitor.cache.l1_usage_ratio', '%'),
  cachePanel('cache_l1_usage_bytes', 'aice.llm.monitor.cache.l1_usage_bytes', 'B'),
  cachePanel('cache_l2_usage_bytes', 'aice.llm.monitor.cache.l2_usage_bytes', 'B'),
  cachePanel('cache_lookup_requested_tokens_per_second', 'aice.llm.monitor.cache.lookup_requested_tokens_per_second', ''),
  cachePanel('cache_lookup_hit_tokens_per_second', 'aice.llm.monitor.cache.lookup_hit_tokens_per_second', ''),
  cachePanel('cache_l0_l1_store_throughput_gb_per_second_avg', 'aice.llm.monitor.cache.l0_l1_store_throughput', 'GB/s'),
  cachePanel('cache_l0_l1_load_throughput_gb_per_second_avg', 'aice.llm.monitor.cache.l0_l1_load_throughput', 'GB/s'),
  cachePanel('cache_l2_store_throughput_gb_per_second_avg', 'aice.llm.monitor.cache.l2_store_throughput', 'GB/s'),
  cachePanel('cache_l2_load_throughput_gb_per_second_avg', 'aice.llm.monitor.cache.l2_load_throughput', 'GB/s'),
  cachePanel('cache_l1_evicted_chunks_per_second', 'aice.llm.monitor.cache.l1_evicted_chunks_per_second', 'cps'),
  {
    name: 'llm_scrape',
    label: i18n.t('aice.llm.monitor.scrape_duration_ms'),
    seleteItem: 'duration_ms',
    fromItem: 'llm_scrape',
    unit: 'ms',
    transfer: 1,
    metric: 'llm_scrape.duration_ms',
  },
]

// Cache service detail monitor: one series per server instance (groupBy llm_id).
export const LLM_CACHE_SERVICE_MONITOR = LLM_CACHE_MONITOR.map(item => ({
  ...item,
  groupBy: ['llm_id'],
}))

// Engine-side external (shared KV) cache hit rate of deployments attached to
// a cache service. The engine series carries llm_cache_service_id when attached.
export const LLM_CACHE_SERVICE_ATTACHED_MONITOR = [
  {
    name: 'llm_engine',
    label: i18n.t('aice.llm.monitor.external_prefix_cache_hit_rate'),
    seleteItem: 'external_prefix_cache_hit_rate',
    fromItem: 'llm_engine',
    unit: '%',
    transfer: 1,
    metric: 'llm_engine.external_prefix_cache_hit_rate',
    groupBy: ['llm_id'],
  },
]
