<template>
  <base-dialog :width="760" @cancel="cancelDialog">
    <div slot="header">{{ params.type === 'edit' ? $t('table.action.modify') : $t('common.create') }}</div>
    <div slot="body">
      <a-form-model ref="form" :model="form" :rules="rules" :label-col="{ span: 5 }" :wrapper-col="{ span: 17 }">
        <a-form-model-item v-if="params.type !== 'edit'" :label="$t('common.name')" prop="generate_name">
          <a-input v-model="form.generate_name" />
        </a-form-model-item>
        <virtual-key-policy-fields :form="form" :is-edit="params.type === 'edit'" :project-id="projectId" />
      </a-form-model>
    </div>
    <div slot="footer">
      <form-actions :loading="loading" @ok="handleConfirm" @cancel="cancelDialog" />
    </div>
  </base-dialog>
</template>

<script>
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import { validateModelForm } from '@/utils/validate'
import { Manager } from '@/utils/manager'
import { isValidApiKeySecret } from '@Ai/utils/aiproxyVirtualKeyApi'
import { getAiproxyCurrentProjectId, getAiproxyResourceProjectId } from '@Ai/constants/aiproxyResources'
import { unwrapAiproxyActionData, extractAiproxyError } from '@Ai/utils/aiproxyFormat'
import {
  buildVirtualKeyCreatePayload,
  buildVirtualKeyUpdatePayload,
  normalizeRouteIds,
  shouldSetRoutesAfterCreate,
  shouldSetRoutesAfterUpdate,
  virtualKeyFormFromData,
} from '@Ai/utils/aiproxyVirtualKeyForm'
import VirtualKeyPolicyFields from '../components/VirtualKeyPolicyFields'

export default {
  name: 'AiVirtualKeyFormDialog',
  components: { VirtualKeyPolicyFields },
  mixins: [DialogMixin, WindowsMixin],
  data () {
    const original = this.params.type === 'edit' ? (this.params.data[0] || {}) : {}
    const form = virtualKeyFormFromData(original)
    if (this.params.type === 'edit') {
      form.generate_name = original.name || ''
    }
    const presetRoutes = normalizeRouteIds(this.params.route_ids || this.params.routeIds || [])
    if (this.params.type !== 'edit' && presetRoutes.length) {
      form.route_ids = presetRoutes
      form.allow_all_routes = false
    }
    if (this.params.type !== 'edit' && this.params.allow_all_routes) {
      form.allow_all_routes = true
      form.route_ids = []
    }
    return {
      loading: false,
      original,
      form,
      rules: {
        generate_name: this.params.type === 'edit' ? [] : [{ required: true, validator: this.$validate('resourceName') }],
      },
    }
  },
  computed: {
    projectId () {
      if (this.params.type === 'edit') {
        return getAiproxyResourceProjectId(this.original) || getAiproxyCurrentProjectId(this)
      }
      return getAiproxyCurrentProjectId(this)
    },
  },
  methods: {
    async authorizeRoutes (id, routes) {
      if (!id) return true
      try {
        await new Manager('ai_virtual_keys').performAction({
          id,
          action: 'set-routes',
          data: { routes: routes || [] },
        })
        return true
      } catch (e) {
        this.$message.warning(this.$t('aice.aiproxy.set_routes_after_create_failed', [extractAiproxyError(e) || this.$t('common.error')]))
        return false
      }
    },
    async handleCreate () {
      const built = buildVirtualKeyCreatePayload(this.form)
      if (built.error) {
        this.$message.warning(this.$t('aice.aiproxy.quota_amount_required'))
        return
      }
      const res = await this.params.onManager('create', { managerArgs: { data: built.data } })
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
        })
      } else if (created.id) {
        this.$message.warning(this.$t('aice.aiproxy.virtual_key_unavailable_hint'))
      }
    },
    async handleEdit () {
      const built = buildVirtualKeyUpdatePayload(this.form)
      if (built.error) {
        this.$message.warning(this.$t('aice.aiproxy.quota_amount_required'))
        return false
      }
      const turningOffAllowAll = this.original.allow_all_routes === true && !this.form.allow_all_routes
      if (turningOffAllowAll) {
        const ok = await this.authorizeRoutes(this.original.id, [...this.form.route_ids])
        if (!ok) return false
      }
      await this.params.onManager('update', {
        id: this.original.id,
        managerArgs: { data: built.data },
      })
      if (!turningOffAllowAll && shouldSetRoutesAfterUpdate(this.form, this.original)) {
        await this.authorizeRoutes(this.original.id, [...this.form.route_ids])
      }
      return true
    },
    async handleConfirm () {
      await validateModelForm(this.$refs.form)
      this.loading = true
      try {
        let shouldClose = true
        if (this.params.type === 'edit') {
          shouldClose = await this.handleEdit()
        } else {
          await this.handleCreate()
        }
        if (!shouldClose) return
        this.cancelDialog()
        this.params.refresh && this.params.refresh()
      } finally {
        this.loading = false
      }
    },
  },
}
</script>
