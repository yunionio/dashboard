<template>
  <resource-playground
    :key="playgroundKey"
    target-type="routing"
    :data="data"
    :res-id="resId" />
</template>

<script>
import ResourcePlayground from '@Ai/sections/ResourcePlayground'

export default {
  name: 'AiRoutingPlayground',
  components: {
    ResourcePlayground,
  },
  props: {
    data: {
      type: Object,
      required: true,
    },
    resId: {
      type: String,
      required: true,
    },
  },
  computed: {
    playgroundKey () {
      return `routing:${this.resId || this.data?.id || ''}`
    },
  },
}
</script>
