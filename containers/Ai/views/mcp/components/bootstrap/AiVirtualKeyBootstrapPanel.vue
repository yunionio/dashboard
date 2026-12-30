<template>
  <a-form-model
    ref="form"
    :model="form"
    :rules="rules"
    class="bootstrap-panel-form"
    :label-col="{ span: 4 }"
    :wrapper-col="{ span: 20 }">
    <a-form-model-item :label="$t('common.name')" prop="generate_name">
      <a-input v-model="form.generate_name" />
    </a-form-model-item>
    <a-divider orientation="left">{{ $t('aice.aiproxy.policy_and_limits') }}</a-divider>
    <virtual-key-policy-fields :form="form" :project-id="projectId" />
  </a-form-model>
</template>

<script>
import WindowsMixin from '@/mixins/windows'
import { validateModelForm } from '@/utils/validate'
import { Manager } from '@/utils/manager'
import { getAiproxyCurrentProjectId } from '@Ai/constants/aiproxyResources'
import { unwrapAiproxyActionData, extractAiproxyError } from '@Ai/utils/aiproxyFormat'
import { isValidApiKeySecret } from '@Ai/utils/aiproxyVirtualKeyApi'
import {
  buildVirtualKeyCreatePayload,
  normalizeRouteIds,
  shouldSetRoutesAfterCreate,
  virtualKeyFormFromData,
} from '@Ai/utils/aiproxyVirtualKeyForm'
import VirtualKeyPolicyFields from '@Ai/views/ai-virtual-key/components/VirtualKeyPolicyFields'

export default {
  name: 'AiVirtualKeyBootstrapPanel',
  components: { VirtualKeyPolicyFields },
  mixins: [WindowsMixin],
  props: {
    presetRouteId: {
      type: String,
      default: '',
    },
  },
  data () {
    const form = virtualKeyFormFromData({})
    const routeId = String(this.presetRouteId || '').trim()
    if (routeId) {
      form.route_ids = normalizeRouteIds([routeId])
      form.allow_all_routes = false
    }
    return {
      loading: false,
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
  watch: {
    presetRouteId (routeId) {
      const id = String(routeId || '').trim()
      if (!id) return
      this.form.route_ids = normalizeRouteIds([id])
      this.form.allow_all_routes = false
    },
  },
  methods: {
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
    async submit () {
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
        const result = {
          ...created,
          generate_name: created.generate_name || created.name || this.form.generate_name,
        }
        if (created.id && isValidApiKeySecret(created.virtual_key)) {
          this.createDialog('AiVirtualKeySecretDialog', {
            secret: created.virtual_key,
            secretPrefix: created.secret_prefix || '',
            name: created.name || '',
            expiresAt: created.expires_at || '',
            cancel: () => {
              this.$emit('created', result)
            },
          })
          return result
        }
        if (created.id && !isValidApiKeySecret(created.virtual_key)) {
          this.$message.warning(this.$t('aice.aiproxy.virtual_key_unavailable_hint'))
        }
        this.$emit('created', result)
        return result
      } finally {
        this.loading = false
      }
    },
  },
}
</script>

<style lang="less" scoped>
.bootstrap-panel-form ::v-deep .ant-form-item {
  margin-bottom: 16px;
}
</style>
