<template>
  <div class="playground-kind">
    <div class="playground-kind__body">
      <section class="playground-kind__main">
        <slot />
      </section>
      <aside v-if="$slots.params" class="playground-kind__params">
        <div class="playground-kind__params-header">
          <div class="playground-kind__params-title">{{ resolvedParamsTitle }}</div>
          <slot name="params-header" />
        </div>
        <div class="playground-kind__params-body">
          <slot name="params" />
        </div>
      </aside>
    </div>
    <div v-if="$slots.footer" class="playground-kind__footer">
      <slot name="footer" />
    </div>
  </div>
</template>

<script>
export default {
  name: 'PlaygroundKindLayout',
  props: {
    paramsTitle: {
      type: String,
      default: '',
    },
  },
  computed: {
    resolvedParamsTitle () {
      return this.paramsTitle || this.$t('aice.aiproxy.playground.chat.params')
    },
  },
}
</script>

<style lang="less">
@import './playground-shared.less';
@import './playground-kind-layout.less';
</style>
