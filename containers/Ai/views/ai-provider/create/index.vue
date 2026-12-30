<template>
  <div>
    <page-header :title="$t('aice.aiproxy.add_provider')" />
    <page-body needMarginBottom>
      <div class="provider-create-page">
        <provider-create-wizard
          ref="wizard"
          :show-done-card="true"
          @step-change="onWizardStepChange"
          @busy-change="onWizardBusy"
          @footer-state-change="syncWizardFooterState"
          @completed-change="completed = $event"
          @cancel="handleCancel">
          <template v-slot:done-actions="{ createdProvider }">
            <div class="d-flex flex-wrap">
              <a-button
                type="primary"
                class="mr-2"
                @click="goCreateRoute(createdProvider)">
                {{ $t('aice.aiproxy.create_route') }}
              </a-button>
              <a-button @click="goProviderDetail(createdProvider)">
                {{ $t('aice.aiproxy.view_provider_detail') }}
              </a-button>
            </div>
          </template>
        </provider-create-wizard>
      </div>
    </page-body>
    <page-footer v-if="!completed">
      <template v-slot:left>
        <a-button v-if="wizardCurrentStep === 0" @click="handleCancel">{{ $t('dialog.cancel') }}</a-button>
        <a-button v-else @click="wizardBack">{{ $t('aice.aiproxy.wizard.prev_step') }}</a-button>
      </template>
      <template v-slot:right>
        <a-button
          v-if="wizardCurrentStep === 0"
          type="primary"
          :loading="wizardTesting"
          @click="wizardTestOrNext">
          {{ wizardStep0PrimaryLabel }}
        </a-button>
        <a-button
          v-else
          type="primary"
          :loading="wizardLoading"
          :disabled="wizardCreateDisabled"
          @click="wizardSubmit">
          {{ $t('aice.aiproxy.wizard.create_provider') }}
        </a-button>
      </template>
    </page-footer>
  </div>
</template>

<script>
import ProviderCreateWizard from '../components/ProviderCreateWizard'

export default {
  name: 'AiProviderCreate',
  components: { ProviderCreateWizard },
  data () {
    return {
      completed: false,
      wizardCurrentStep: 0,
      wizardTesting: false,
      wizardLoading: false,
      wizardCreateDisabled: true,
      wizardCanProceed: false,
    }
  },
  computed: {
    wizardStep0PrimaryLabel () {
      return this.wizardCanProceed
        ? this.$t('aice.aiproxy.wizard.next_step')
        : this.$t('aice.aiproxy.test_connection')
    },
  },
  mounted () {
    this.$nextTick(() => this.syncWizardFooterState())
  },
  methods: {
    getWizard () {
      return this.$refs.wizard
    },
    syncWizardFooterState () {
      const wizard = this.getWizard()
      if (!wizard) return
      this.wizardCreateDisabled = wizard.createDisabled
      this.wizardCanProceed = wizard.canProceedWithTestedConnection
    },
    onWizardStepChange (step) {
      this.wizardCurrentStep = step
      this.$nextTick(() => this.syncWizardFooterState())
    },
    onWizardBusy ({ testing, loading }) {
      this.wizardTesting = testing
      this.wizardLoading = loading
    },
    handleCancel () {
      this.$router.push('/ai-provider')
    },
    wizardBack () {
      const wizard = this.getWizard()
      if (wizard) wizard.backToConnection()
    },
    async wizardTestOrNext () {
      const wizard = this.getWizard()
      if (wizard) await wizard.handleTestConnection()
      this.$nextTick(() => this.syncWizardFooterState())
    },
    async wizardSubmit () {
      const wizard = this.getWizard()
      if (wizard) await wizard.handleSubmit()
      this.$nextTick(() => this.syncWizardFooterState())
    },
    goCreateRoute (createdProvider) {
      if (!createdProvider || !createdProvider.id) return
      this.$router.push({
        name: 'AiRoutingCreate',
        query: {
          provider_id: createdProvider.id,
          model_ids: (createdProvider.modelIds || []).join(','),
        },
      })
    },
    goProviderDetail (createdProvider, tab = '') {
      if (!createdProvider || !createdProvider.id) return
      const query = { id: createdProvider.id }
      if (tab) query.tab = tab
      this.$router.push({ name: 'AiProviderList', query })
    },
  },
}
</script>

<style lang="less" scoped>
.provider-create-page {
  max-width: 1080px;
}
</style>
