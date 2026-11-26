<template>
  <resource-playground
    :key="playgroundKey"
    target-type="deployment"
    :data="data"
    :res-id="resId"
    :initial-kind="initialKind"
    :initial-virtual-key-id="initialVirtualKeyId"
    :initial-virtual-key="initialVirtualKey"
    :initial-model="initialChatModel" />
</template>

<script>
import ResourcePlayground from '@Ai/sections/ResourcePlayground'

export default {
  name: 'LlmDeploymentChatTest',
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
    initialKind: {
      type: String,
      default: '',
    },
    initialVirtualKeyId: {
      type: String,
      default: '',
    },
    initialVirtualKey: {
      type: String,
      default: '',
    },
    initialChatModel: {
      type: String,
      default: '',
    },
  },
  computed: {
    // Remount when deep-link inputs change so kind / VK / model apply cleanly.
    playgroundKey () {
      return [
        this.resId,
        this.initialKind || '',
        this.initialVirtualKeyId || '',
        this.initialChatModel || '',
      ].join(':')
    },
  },
}
</script>
