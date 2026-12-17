<template>
  <div>
    <page-header :title="$t('aice.llm_cache_service')" />
    <page-body>
      <list :id="listId" />
    </page-body>
  </div>
</template>

<script>
import List from './components/List'

export default {
  name: 'LlmCacheServiceIndex',
  components: { List },
  data () {
    return { listId: 'LlmCacheServiceList' }
  },
}
</script>
