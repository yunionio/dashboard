<template>
  <div
    v-if="scores.length"
    class="capability-overview">
    <div
      v-if="radarReady"
      class="capability-overview__chart">
      <e-chart
        :key="chartKey"
        :dom-id="chartDomId"
        :options="chartOptions"
        :autoresize="true"
        :ignore-auto-label-style="true"
        :chart-style="chartStyle"
        class="capability-overview__echart" />
    </div>
    <div class="capability-overview__list">
      <div
        v-for="item in scores"
        :key="item.capability"
        class="capability-overview__row">
        <div class="capability-overview__meta">
          <div class="capability-overview__label">
            {{ capabilityLabel(item.capability) }}
          </div>
          <a-rate
            class="capability-overview__stars"
            :value="item.stars"
            disabled
            allow-half />
        </div>
        <a-progress
          class="capability-overview__bar"
          :percent="item.percent"
          size="small"
          status="normal"
          :format="percent => `${Number(percent).toFixed(1)}%`" />
      </div>
      <div class="capability-overview__hint text-color-help">
        {{ $t('aice.llm_eval.capability_overview_hint') }}
      </div>
    </div>
  </div>
</template>

<script>
import 'echarts/lib/chart/radar'
import 'echarts/lib/component/radar'
import 'echarts/lib/component/tooltip'
import EChart from '@/components/EChart'
import { uuid } from '@/utils/utils'
import { aggregateCapabilityScores } from '../constants'

const CAPABILITY_SHORT = {
  knowledge: 'aice.llm_eval.capability_short.knowledge',
  examination: 'aice.llm_eval.capability_short.examination',
  reasoning: 'aice.llm_eval.capability_short.reasoning',
  language: 'aice.llm_eval.capability_short.language',
  understanding: 'aice.llm_eval.capability_short.understanding',
}

export default {
  name: 'LlmEvalCapabilityOverview',
  components: {
    EChart,
  },
  props: {
    datasets: {
      type: Array,
      default: () => [],
    },
  },
  data () {
    return {
      chartDomId: `llm-eval-radar-${uuid()}`,
    }
  },
  computed: {
    scores () {
      return aggregateCapabilityScores(this.datasets)
    },
    radarReady () {
      return this.scores.length >= 3
    },
    chartKey () {
      return `${this.chartDomId}:${this.scores.map(item => `${item.capability}:${item.percent}`).join('|')}`
    },
    chartStyle () {
      return {
        width: '100%',
        height: '280px',
      }
    },
    chartOptions () {
      const indicators = this.scores.map(item => ({
        name: this.capabilityShortLabel(item.capability),
        max: 100,
      }))
      const values = this.scores.map(item => item.percent)
      return {
        tooltip: {
          trigger: 'item',
          formatter: () => {
            return this.scores.map((item) => {
              return `${this.capabilityLabel(item.capability)}: ${Number(item.percent || 0).toFixed(1)}%`
            }).join('<br/>')
          },
        },
        radar: {
          indicator: indicators,
          center: ['50%', '52%'],
          radius: '62%',
          splitNumber: 5,
          name: {
            textStyle: {
              color: '#606266',
              fontSize: 12,
            },
          },
          splitArea: {
            areaStyle: {
              color: ['#ffffff', '#f5f7fa'],
            },
          },
          axisLine: {
            lineStyle: {
              color: '#dcdfe6',
            },
          },
          splitLine: {
            lineStyle: {
              color: '#e4e7ed',
            },
          },
        },
        series: [
          {
            name: this.$t('aice.llm_eval.capability_overview'),
            type: 'radar',
            symbol: 'circle',
            symbolSize: 6,
            data: [
              {
                value: values,
                name: this.$t('aice.llm_eval.capability_overview'),
                areaStyle: {
                  color: 'rgba(24, 144, 255, 0.25)',
                },
                lineStyle: {
                  width: 2,
                  color: '#1890ff',
                },
                itemStyle: {
                  color: '#1890ff',
                },
              },
            ],
          },
        ],
      }
    },
  },
  methods: {
    capabilityLabel (capability) {
      const key = `aice.llm_eval.capability.${capability}`
      return this.$te(key) ? this.$t(key) : capability
    },
    capabilityShortLabel (capability) {
      const key = CAPABILITY_SHORT[capability]
      if (key && this.$te(key)) return this.$t(key)
      return this.capabilityLabel(capability)
    },
  },
}
</script>

<style scoped>
.capability-overview {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: flex-start;
  gap: 16px 24px;
  max-width: 720px;
}
.capability-overview__chart {
  flex: 0 0 320px;
  width: 320px;
  height: 280px;
}
.capability-overview__echart {
  width: 100%;
  height: 280px;
  display: block;
}
.capability-overview__list {
  flex: 0 1 320px;
  width: 320px;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 12px;
  padding-top: 4px;
}
.capability-overview__row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.capability-overview__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.capability-overview__label {
  font-size: 13px;
  color: #303133;
  line-height: 1.4;
}
.capability-overview__stars {
  flex-shrink: 0;
  font-size: 14px;
  line-height: 1;
}
.capability-overview__bar {
  margin: 0;
}
.capability-overview__hint {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.5;
}
</style>
