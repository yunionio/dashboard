<template>
  <resource-playground
    :key="playgroundKey"
    :target-type="targetType"
    :data="data"
    :res-id="resId"
    :initial-kind="initialKind"
    :initial-virtual-key-id="initialVirtualKeyId"
    :initial-virtual-key="initialVirtualKey"
    :initial-model="initialModel" />
</template>

<script>
import ResourcePlayground from './index.vue'

export default {
  name: 'ResourcePlaygroundTab',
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
    targetType: {
      type: String,
      default: 'deployment',
      validator: v => ['deployment', 'routing'].includes(v),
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
    initialModel: {
      type: String,
      default: '',
    },
  },
  computed: {
    // Remount when deep-link inputs change so kind / VK / model apply cleanly.
    playgroundKey () {
      return [
        this.targetType,
        this.resId || (this.data && this.data.id) || '',
        this.initialKind || '',
        this.initialVirtualKeyId || '',
        this.initialModel || '',
      ].join(':')
    },
  },
}
</script>
