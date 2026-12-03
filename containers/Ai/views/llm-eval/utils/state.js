import { EVAL_RUNNING_STATES, EVAL_TERMINAL_STATES } from '../constants'

const STATE_CLASS_MAP = {
  completed: 'status-success',
  stopped: 'status-warning',
  error: 'status-danger',
}

export function formatEvalState (vm, state) {
  const key = `aice.llm_eval.state.${state}`
  return vm.$te(key) ? vm.$t(key) : state
}

export function getEvalSpecifyStatus (vm, state) {
  const text = formatEvalState(vm, state)
  if (EVAL_RUNNING_STATES.includes(state)) {
    return { class: '', text }
  }
  return {
    class: STATE_CLASS_MAP[state] || 'status-info',
    text,
  }
}

export function renderEvalState (h, vm, state) {
  if (!state) return '-'
  return <status status={state} specifyStatus={getEvalSpecifyStatus(vm, state)} />
}

export { EVAL_RUNNING_STATES, EVAL_TERMINAL_STATES }
