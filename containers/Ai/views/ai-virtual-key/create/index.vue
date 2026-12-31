<template>
  <div>
    <page-header :title="$t('common.create') + $t('aice.aiproxy.virtual_key')" />
    <page-body needMarginBottom>
      <div class="virtual-key-create-page">
        <a-form-model
          ref="form"
          class="mt-3"
          :model="form"
          :rules="rules"
          :label-col="{ md: { span: 6 }, xl: { span: 4 }, xxl: { span: 2 } }"
          :wrapper-col="{ md: { span: 18 }, xl: { span: 20 }, xxl: { span: 22 } }"
          hide-required-mark>
          <a-form-model-item :label="$t('common.name')" prop="generate_name">
            <a-input v-model="form.generate_name" />
          </a-form-model-item>
          <a-divider orientation="left">{{ $t('aice.aiproxy.policy_and_limits') }}</a-divider>
          <virtual-key-policy-fields :form="form" :project-id="projectId" />
        </a-form-model>
      </div>
    </page-body>
    <page-footer>
      <template v-slot:right>
        <form-actions :loading="loading" :ok-text="$t('common.create')" :cancel-text="$t('dialog.cancel')" @ok="handleSubmit" @cancel="handleCancel" />
      </template>
    </page-footer>
  </div>
</template>

<script>
import WindowsMixin from '@/mixins/windows'
import { validateModelForm } from '@/utils/validate'
import { Manager } from '@/utils/manager'
import { isValidApiKeySecret } from '@Ai/utils/aiproxyVirtualKeyApi'
import { getAiproxyCurrentProjectId } from '@Ai/constants/aiproxyResources'
import { unwrapAiproxyActionData, extractAiproxyError } from '@Ai/utils/aiproxyFormat'
import {
  buildVirtualKeyCreatePayload,
  normalizeRouteIds,
  shouldSetRoutesAfterCreate,
  virtualKeyFormFromData,
} from '@Ai/utils/aiproxyVirtualKeyForm'
import VirtualKeyPolicyFields from '../components/VirtualKeyPolicyFields'

export default {
  name: 'AiVirtualKeyCreate',
  components: { VirtualKeyPolicyFields },
  mixins: [WindowsMixin],
  data () {
    const form = virtualKeyFormFromData({})
    const queryRoute = this.$route.query.route_id || this.$route.query.routeId
    if (queryRoute) {
      form.route_ids = normalizeRouteIds(Array.isArray(queryRoute) ? queryRoute : [queryRoute])
      form.allow_all_routes = false
    }
    return {
      loading: false,
      routeId: queryRoute ? String(Array.isArray(queryRoute) ? queryRoute[0] : queryRoute).trim() : '',
      form,
      rules: {
        generate_name: [{ required: true, validator: this.$validate('resourceName') }],
      },
    }
  },
  computed: {
    projectId () {
      return getAiproxyCurrentProjectId(this)
    },
  },
  methods: {
    handleCancel () {
      if (this.routeId) {
        this.$router.push({ name: 'AiRoutingList', query: { id: this.routeId, tab: 'routing-access-panel' } })
        return
      }
      this.$router.push('/ai-virtual-key')
    },
    async authorizeRoutes (id, routes) {
      if (!id || !routes.length) return
      try {
        await new Manager('ai_virtual_keys').performAction({
          id,
          action: 'set-routes',
          data: { routes },
        })
      } catch (e) {
        this.$message.warning(this.$t('aice.aiproxy.set_routes_after_create_failed', [extractAiproxyError(e) || this.$t('common.error')]))
      }
    },
    async handleSubmit () {
      await validateModelForm(this.$refs.form)
      const built = buildVirtualKeyCreatePayload(this.form)
      if (built.error) {
        this.$message.warning(this.$t('aice.aiproxy.quota_amount_required'))
        return
      }
      this.loading = true
      try {
        const res = await new Manager('ai_virtual_keys').create({ data: built.data })
        const created = unwrapAiproxyActionData(res, 'ai_virtual_key')
        if (created.id && shouldSetRoutesAfterCreate(this.form)) {
          await this.authorizeRoutes(created.id, [...this.form.route_ids])
        }
        if (created.id && isValidApiKeySecret(created.virtual_key)) {
          this.createDialog('AiVirtualKeySecretDialog', {
            secret: created.virtual_key,
            secretPrefix: created.secret_prefix || '',
            name: created.name || '',
            expiresAt: created.expires_at || '',
            cancel: () => {
              this.handleCancel()
            },
          })
          return
        } else {
          this.$message.warning(this.$t('aice.aiproxy.virtual_key_unavailable_hint'))
        }
        this.handleCancel()
      } finally {
        this.loading = false
      }
    },
  },
}
</script>
