import expectStatus from '@/constants/expectStatus'

export function getLlmCacheSteadyStatus () {
  return {
    cache_status: [
      ...(expectStatus.llmCache?.success || []),
      ...(expectStatus.llmCache?.warning || []),
      ...(expectStatus.llmCache?.danger || []),
    ],
    version_probe_status: [
      ...(expectStatus.llmCacheVersionProbe?.success || []),
      ...(expectStatus.llmCacheVersionProbe?.danger || []),
    ],
  }
}
