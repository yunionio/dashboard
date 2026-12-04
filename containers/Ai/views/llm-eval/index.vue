<template>
  <div>
    <page-header :title="$t('aice.llm_eval')" />
    <page-body><list :id="listId" /></page-body>
  </div>
</template>

<script>
import List from './components/List'

export default {
  name: 'LlmEvalIndex',
  components: { List },
  data () {
    return {
      listId: 'LlmEvalList',
    }
  },
}
</script>
