<template>
  <div class="llm-monitor-signals mb-3">
    <a-row :gutter="12">
      <a-col v-for="item in cards" :key="item.key" :span="6" class="mb-2">
        <a-card size="small" :bordered="true">
          <div class="signal-label">{{ item.label }}</div>
          <div class="signal-value" :class="item.className">
            {{ item.display }}
          </div>
        </a-card>
      </a-col>
    </a-row>
    <div v-if="scrapeHint" class="signal-scrape-hint" :class="scrapeOk ? 'ok' : 'bad'">
      {{ scrapeHint }}
    </div>
  </div>
</template>

<script>
export default {
  name: 'LlmMonitorSignalCards',
  props: {
    llmId: {
      type: String,
      required: true,
    },
    scrapeCapable: {
      type: Boolean,
      default: true,
    },
    isLmcache: {
      type: Boolean,
      default: false,
    },
  },
  data () {
    return {
      loading: false,
      metrics: null,
      scrape: false,
      timer: null,
    }
  },
  computed: {
    m () {
      return this.metrics || {}
    },
    scrapeOk () {
      if (!this.scrapeCapable) return null
      if (this.m.scrape_status == null) return null
      return Number(this.m.scrape_status) >= 1
    },
    scrapeHint () {
      const key = (name) => `aice.llm.monitor.signal.${this.isLmcache ? `cache_${name}` : name}`
      if (!this.scrapeCapable) {
        return this.$t(key('scrape_na'))
      }
      if (this.m.scrape_status == null) {
        return this.$t(key('scrape_unknown'))
      }
      if (this.scrapeOk) {
        const ms = this.m.scrape_duration_ms
        return ms != null
          ? this.$t(key('scrape_ok_ms'), [this.formatNumber(ms, 0)])
          : this.$t(key('scrape_ok'))
      }
      return this.$t(key('scrape_failed'))
    },
    cards () {
      if (this.isLmcache) {
        return [
          this.card('cache_hit_rate', 'aice.llm.monitor.cache.hit_rate', this.m.cache_hit_rate, 1, '%'),
          this.card('cache_l1_usage_ratio', 'aice.llm.monitor.cache.l1_usage_ratio', this.m.cache_l1_usage_ratio, 1, '%'),
          this.card('cache_l1_usage_bytes', 'aice.llm.monitor.cache.l1_usage_bytes', this.m.cache_l1_usage_bytes, 2, '', this.formatBytes),
          this.card('cache_l2_usage_bytes', 'aice.llm.monitor.cache.l2_usage_bytes', this.m.cache_l2_usage_bytes, 2, '', this.formatBytes),
          this.card('cache_lookup_requested_tokens_per_second', 'aice.llm.monitor.cache.lookup_requested_tokens_per_second', this.m.cache_lookup_requested_tokens_per_second, 0),
          this.card('cache_lookup_hit_tokens_per_second', 'aice.llm.monitor.cache.lookup_hit_tokens_per_second', this.m.cache_lookup_hit_tokens_per_second, 0),
          this.card('cache_l0_l1_store_throughput_gb_per_second_avg', 'aice.llm.monitor.cache.l0_l1_store_throughput', this.m.cache_l0_l1_store_throughput_gb_per_second_avg, 2, 'GB/s'),
          this.card('cache_l0_l1_load_throughput_gb_per_second_avg', 'aice.llm.monitor.cache.l0_l1_load_throughput', this.m.cache_l0_l1_load_throughput_gb_per_second_avg, 2, 'GB/s'),
        ]
      }
      return [
        this.card('running', 'aice.llm.monitor.requests_running', this.m.requests_running, 0),
        this.card('waiting', 'aice.llm.monitor.requests_waiting', this.m.requests_waiting, 0),
        this.card('kv', 'aice.llm.monitor.kv_cache_usage', this.m.kv_cache_usage, 3),
        this.card('gen', 'aice.llm.monitor.generation_tokens_per_second', this.m.generation_tokens_per_second, 1),
        this.card('ttft_p95', 'aice.llm.monitor.ttft_seconds_p95', this.m.ttft_seconds_p95, 3, 's'),
        this.card('tpot_p95', 'aice.llm.monitor.tpot_seconds_p95', this.m.tpot_seconds_p95, 3, 's'),
        this.card('gpu', 'aice.llm.monitor.gpu_util', this.m.gpu_util, 1, '%'),
        this.card('prefix', 'aice.llm.monitor.prefix_cache_hit_rate', this.m.prefix_cache_hit_rate, 3),
        this.card('external_prefix', 'aice.llm.monitor.external_prefix_cache_hit_rate', this.m.external_prefix_cache_hit_rate, 1, '%'),
      ]
    },
  },
  watch: {
    llmId: {
      immediate: true,
      handler (id) {
        this.clearTimer()
        if (id) {
          this.fetchMetrics()
          this.timer = setInterval(this.fetchMetrics, 30000)
        } else {
          this.metrics = null
        }
      },
    },
  },
  beforeDestroy () {
    this.clearTimer()
  },
  methods: {
    clearTimer () {
      if (this.timer) {
        clearInterval(this.timer)
        this.timer = null
      }
    },
    formatNumber (val, digits = 2) {
      if (val == null || Number.isNaN(Number(val))) return null
      return Number(val).toFixed(digits)
    },
    formatBytes (val) {
      if (val == null || Number.isNaN(Number(val))) return null
      const units = ['B', 'KB', 'MB', 'GB', 'TB']
      let n = Number(val)
      let idx = 0
      while (n >= 1024 && idx < units.length - 1) {
        n /= 1024
        idx++
      }
      return `${n.toFixed(2)} ${units[idx]}`
    },
    card (key, labelKey, value, digits, unit = '', formatter = null) {
      const formatted = formatter ? formatter.call(this, value) : this.formatNumber(value, digits)
      return {
        key,
        label: this.$t(labelKey),
        display: formatted == null
          ? this.$t('aice.llm.monitor.signal.not_collected')
          : (unit ? `${formatted} ${unit}` : formatted),
        className: formatted == null ? 'muted' : '',
      }
    },
    async fetchMetrics () {
      if (!this.llmId || this.loading) return
      this.loading = true
      try {
        const { data } = await new this.$Manager('llms', 'v2').getSpecific({
          id: this.llmId,
          spec: 'metrics',
        })
        this.metrics = data?.metrics || {}
        this.scrape = !!data?.scrape
      } catch (e) {
        // Keep last good snapshot; signal cards show "not collected" when empty.
      } finally {
        this.loading = false
      }
    },
  },
}
</script>

<style scoped>
.llm-monitor-signals .signal-label {
  color: #8c8c8c;
  font-size: 12px;
  margin-bottom: 4px;
}
.llm-monitor-signals .signal-value {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
}
.llm-monitor-signals .signal-value.muted {
  color: #bfbfbf;
  font-weight: 400;
  font-size: 14px;
}
.llm-monitor-signals .signal-scrape-hint {
  margin-top: 4px;
  font-size: 12px;
}
.llm-monitor-signals .signal-scrape-hint.ok {
  color: #52c41a;
}
.llm-monitor-signals .signal-scrape-hint.bad {
  color: #f5222d;
}
</style>
