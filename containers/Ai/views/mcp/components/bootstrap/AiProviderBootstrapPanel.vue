<template>
  <div class="bootstrap-panel-form">
    <provider-create-wizard
      ref="wizard"
      compact
      emit-on-create
      :show-done-card="false"
      @created="$emit('created', $event)"
      @step-change="onWizardStepChange"
      @busy-change="onBusyChange"
      @footer-state-change="syncFooterState" />
  </div>
</template>

<script>
import ProviderCreateWizard from '@Ai/views/ai-provider/components/ProviderCreateWizard'

export default {
  name: 'AiProviderBootstrapPanel',
  components: { ProviderCreateWizard },
  data () {
    return {
      currentStep: 0,
      testing: false,
      loading: false,
      createDisabled: true,
      canProceedWithTestedConnection: false,
    }
  },
  mounted () {
    this.$nextTick(() => this.syncFooterState())
  },
  methods: {
    getWizard () {
      return this.$refs.wizard
    },
    emitFooterMeta () {
      this.$emit('footer-meta', {
        currentStep: this.currentStep,
        testing: this.testing,
        loading: this.loading,
        createDisabled: this.createDisabled,
        canProceedWithTestedConnection: this.canProceedWithTestedConnection,
      })
    },
    onWizardStepChange (step) {
      this.currentStep = step
      this.$nextTick(() => this.syncFooterState())
    },
    onBusyChange ({ testing, loading }) {
      this.testing = testing
      this.loading = loading
      this.emitFooterMeta()
    },
    syncFooterState () {
      const wizard = this.getWizard()
      if (!wizard) return
      this.createDisabled = wizard.createDisabled
      this.canProceedWithTestedConnection = wizard.canProceedWithTestedConnection
      this.emitFooterMeta()
    },
    backToConnection () {
      const wizard = this.getWizard()
      if (wizard) wizard.backToConnection()
      this.$nextTick(() => this.syncFooterState())
    },
    async handleTestOrNext () {
      const wizard = this.getWizard()
      if (wizard) await wizard.handleTestConnection()
      this.$nextTick(() => this.syncFooterState())
    },
    async handleCreateSubmit () {
      const wizard = this.getWizard()
      if (wizard) await wizard.handleSubmit()
      this.$nextTick(() => this.syncFooterState())
    },
  },
}
</script>
