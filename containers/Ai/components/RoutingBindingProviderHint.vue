<template>
  <span>
    {{ $t('ai.mcp.routing_binding_hint_provider_before') }}
    <stack-create-link
      v-if="useStackCreateLink"
      kind="provider"
      :label="$t('aice.aiproxy.add_provider')"
      @create="$emit('create-provider')" />
    <a v-else href="#" @click.prevent="$emit('create-provider')">{{ $t('aice.aiproxy.add_provider') }}</a>
    {{ $t('ai.mcp.routing_binding_hint_deployment_before') }}
    <router-link v-if="deploymentLink" :to="deploymentLink">{{ deploymentBracketLabel }}</router-link>
    <span v-else>{{ deploymentBracketLabel }}</span>
    {{ $t('ai.mcp.routing_binding_hint_deployment_after') }}
  </span>
</template>

<script>
import StackCreateLink from '@Ai/components/StackCreateLink'

export default {
  name: 'RoutingBindingProviderHint',
  components: { StackCreateLink },
  props: {
    useStackCreateLink: {
      type: Boolean,
      default: true,
    },
    linkDeployment: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    deploymentLink () {
      return this.linkDeployment ? { name: 'LlmDeploymentList' } : null
    },
    deploymentBracketLabel () {
      return `【${this.$t('aice.llm_deployment')}】`
    },
  },
}
</script>
