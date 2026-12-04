<template>
  <a-input-group compact class="llm-eval-timeout-field">
    <a-input-number
      v-model="displayValue"
      :min="0"
      :max="maxForUnit"
      :step="1"
      :precision="0"
      class="llm-eval-timeout-field__number"
      @change="emitSeconds" />
    <a-select v-model="unit" class="llm-eval-timeout-field__unit" @change="onUnitChange">
      <a-select-option
        v-for="item in units"
        :key="item"
        :value="item">
        {{ unitLabel(item) }}
      </a-select-option>
    </a-select>
  </a-input-group>
</template>

<script>
import {
  EVAL_TIMEOUT_MAX_SECONDS,
  EVAL_TIMEOUT_UNITS,
  evalTimeoutDisplayToSeconds,
  evalTimeoutMaxForUnit,
  secondsToEvalTimeoutDisplay,
} from '../constants'

export default {
  name: 'LlmEvalTimeoutField',
  props: {
    // Stored / emitted value is always seconds (0 = auto).
    value: {
      type: Number,
      default: 0,
    },
  },
  data () {
    const initial = secondsToEvalTimeoutDisplay(this.value)
    return {
      units: EVAL_TIMEOUT_UNITS,
      displayValue: initial.value,
      unit: initial.unit,
    }
  },
  computed: {
    maxForUnit () {
      return evalTimeoutMaxForUnit(this.unit)
    },
  },
  watch: {
    value (seconds) {
      const next = Number(seconds) || 0
      const current = evalTimeoutDisplayToSeconds(this.displayValue, this.unit)
      if (next === current) return
      const display = secondsToEvalTimeoutDisplay(next)
      this.displayValue = display.value
      this.unit = display.unit
    },
  },
  methods: {
    unitLabel (unit) {
      const key = {
        second: 'common.second_unit',
        minute: 'common.minute_unit',
        hour: 'common.hour_unit',
      }[unit]
      return this.$t(key)
    },
    emitSeconds () {
      let seconds = evalTimeoutDisplayToSeconds(this.displayValue, this.unit)
      if (seconds > EVAL_TIMEOUT_MAX_SECONDS) {
        seconds = EVAL_TIMEOUT_MAX_SECONDS
        const display = secondsToEvalTimeoutDisplay(seconds)
        this.displayValue = display.value
        this.unit = display.unit
      }
      this.$emit('input', seconds)
      this.$emit('change', seconds)
    },
    onUnitChange () {
      // Keep the typed number and reinterpret it in the new unit
      // (2 + minute → hour = 2h). Converting absolute seconds here turns
      // "2 then switch to hour" into 0, which is how a 2h timeout was saved as 0.
      this.emitSeconds()
    },
  },
}
</script>

<style scoped>
.llm-eval-timeout-field {
  display: inline-block;
  width: 220px;
  max-width: 100%;
  vertical-align: middle;
}
.llm-eval-timeout-field__number {
  width: 140px !important;
}
.llm-eval-timeout-field__unit {
  width: 80px !important;
}
</style>
