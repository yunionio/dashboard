<template>
  <span>
    <span class="text-color-secondary option-prefix">{{ prefix }}: </span>{{ displayText }}
  </span>
</template>

<script>
/** Selection box label; `.oc-select-dropdown` hides `.option-prefix` in the menu. */
export default {
  name: 'PlaygroundSelectOptionLabel',
  props: {
    prefix: {
      type: String,
      required: true,
    },
    text: {
      type: String,
      default: '',
    },
  },
  computed: {
    displayText () {
      return String(this.text ?? '').trim()
    },
  },
}
</script>
