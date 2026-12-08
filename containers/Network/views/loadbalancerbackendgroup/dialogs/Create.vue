<template>
  <base-dialog @cancel="cancelDialog" :width="1000">
    <div slot="header">{{params.title}}</div>
    <div slot="body">
      <a-form-model
        :model="form"
        ref="form">
        <a-form-model-item :label="$t('network.text_21')" prop="name" :rules="rules.name" v-bind="formItemLayout">
          <a-input v-model="form.name" :placeholder="$t('validator.resourceName')" />
        </a-form-model-item>
        <a-form-model-item v-if="!isCloudflare" :label="$t('network.text_249')" v-bind="formItemLayout">
          <a-radio-group v-model="form.backend_type">
            <a-radio-button value="guest">{{ $t('network.text_341') }}</a-radio-button>
            <a-radio-button value="address">{{ $t('network.ip_or_domain') }}</a-radio-button>
          </a-radio-group>
        </a-form-model-item>
        <a-form-model-item v-if="form.backends.length" class="mb-0" :label="$t('network.text_140')" prop="backends" :rules="rules.backends" v-bind="formItemLayout">
          <div v-for="(backend, idx) in form.backends" :key="idx" class="d-flex align-items-center">
            <a-form-model-item v-if="isAddressBackend" class="mb-0" style="flex: 0 0 24%" :prop="`backends[${idx}].name`" :rules="rules.lname" v-bind="inlineItemLayout">
              <a-input v-model="backend.name" :placeholder="$t('common.name')" />
            </a-form-model-item>
            <a-form-model-item v-if="isAddressBackend" class="mb-0 ml-2" style="flex: 0 0 28%" :prop="`backends[${idx}].address`" :rules="rules.address" v-bind="inlineItemLayout">
              <a-input v-model="backend.address" :placeholder="$t('network.ip_or_domain')" />
            </a-form-model-item>
            <a-form-model-item v-else class="mb-0" style="flex: 0 0 52%" :prop="`backends[${idx}].id`" :rules="rules.guest" v-bind="inlineItemLayout">
              <base-select
                class="w-100"
                v-model="backend.id"
                resource="servers"
                need-params
                filterable
                remote
                :remote-fn="q => ({ search: q })"
                :params="serverParams"
                :mapper="serverlistMapper"
                :select-props="{ placeholder: $t('network.text_334', [$t('dictionary.server')]) }" />
            </a-form-model-item>
            <a-form-model-item class="mb-0 ml-2" style="flex: 0 0 15%" :prop="`backends[${idx}].port`" :rules="rules.port" v-bind="inlineItemLayout">
              <a-input v-model="backend.port" :placeholder="$t('network.text_165')" />
            </a-form-model-item>
            <a-form-model-item class="mb-0 ml-2" style="flex: 0 0 15%" :prop="`backends[${idx}].weight`" :rules="rules.weight" v-bind="inlineItemLayout">
              <a-input-number style="width:100%" v-model="backend.weight" :min="1" :max="100" :placeholder="$t('network.text_166')" />
            </a-form-model-item>
            <a-form-model-item class="mb-0 ml-2" v-bind="inlineItemLayout">
              <a-button @click="handleRemove(idx)" shape="circle" icon="minus" size="small" :disabled="form.backends.length === 1 && isCloudflare" />
            </a-form-model-item>
          </div>
        </a-form-model-item>
        <a-button type="link" @click="addRule">{{ $t('network.add_backend_server') }}</a-button>
        <a-form-model-item class="mt-2" v-if="isCloudflare" :label="$t('network.enable_health_check')" prop="enable_health_check" v-bind="formItemLayout">
          <a-switch v-model="form.enable_health_check" />
        </a-form-model-item>
        <a-form-model-item v-if="form.enable_health_check" :label="$t('network.health_check')" prop="health_check" :rules="rules.health_check" v-bind="formItemLayout">
          <base-select v-model="form.health_check" resource="loadbalancer_health_checks" isDefaultSelect :params="healthCheckParams" />
        </a-form-model-item>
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
import regexp from '@/utils/regexp'
import { validateModelForm } from '@/utils/validate'
export default {
  name: 'LoadbalancerbackendgroupsCreateDialog',
  mixins: [DialogMixin, WindowsMixin],
  data () {
    return {
      loading: false,
      form: {
        name: undefined,
        backend_type: this.params.lbData?.provider === 'Cloudflare' ? 'address' : 'guest',
        backends: [
          {
            id: undefined,
            name: undefined,
            address: undefined,
            port: undefined,
            weight: undefined,
          },
        ],
        enable_health_check: false,
        health_check: undefined,
      },
      rules: {
        name: [
          { required: true, validator: this.$validate('resourceName') },
        ],
        backends: [
          { required: true, message: this.$t('network.text_141') },
        ],
        lname: [
          { required: true, validator: this.$validate('resourceName') },
        ],
        address: [
          {
            validator: (rule, value, callback) => {
              if (this.form.backend_type !== 'address') return callback()
              if (!value || !regexp.isIPOrDomain(value)) {
                return callback(new Error(this.$t('common.tips.input', [this.$t('network.ip_or_domain')])))
              }
              callback()
            },
          },
        ],
        guest: [
          {
            validator: (rule, value, callback) => {
              if (this.form.backend_type !== 'guest') return callback()
              if (!value) return callback(new Error(this.$t('network.text_344')))
              callback()
            },
          },
        ],
        port: [
          { required: true, message: this.$t('network.text_165') },
        ],
        weight: [
          { required: true, message: this.$t('network.text_166') },
        ],
        health_check: [
          { required: true, message: this.$t('network.health_check') },
        ],
      },
      formItemLayout: {
        wrapperCol: {
          span: 21,
        },
        labelCol: {
          span: 3,
        },
      },
      // Nested inline fields must not inherit labelCol, or each control leaves a gap.
      inlineItemLayout: {
        labelCol: { span: 0 },
        wrapperCol: { span: 24 },
      },
    }
  },
  computed: {
    isCloudflare () {
      return this.params.lbData?.provider === 'Cloudflare'
    },
    isAddressBackend () {
      return this.form.backend_type === 'address'
    },
    serverParams () {
      const lb = this.params.lbData || {}
      const params = {
        'filter.0': 'status.equals(running,ready)',
        scope: this.$store.getters.scope,
      }
      if (lb.cloudregion_id) params.region = lb.cloudregion_id
      if (lb.tenant_id) params.project = lb.tenant_id
      if (lb.vpc_id) params.vpc = lb.vpc_id
      return params
    },
    healthCheckParams () {
      return {
        scope: this.$store.getters.scope,
        limit: 20,
        provider: this.params.lbData?.provider,
      }
    },
  },
  methods: {
    serverlistMapper (list) {
      return list.filter(v => {
        if (v.nics) {
          return v.nics.some(n => n.is_exit === false)
        }
        return true
      })
    },
    addRule () {
      this.form.backends.push({
        id: undefined,
        name: undefined,
        address: undefined,
        port: undefined,
        weight: undefined,
      })
    },
    handleRemove (idx) {
      this.form.backends = this.form.backends.filter((_, i) => i !== idx)
    },
    async doCreate () {
      const data = {
        name: this.form.name,
        loadbalancer: this.params.loadbalancer,
      }
      if (this.form.backends.length) {
        data.backends = this.form.backends.map(backend => {
          const port = Number(backend.port)
          if (this.form.backend_type === 'guest') {
            return {
              id: backend.id,
              port,
              weight: backend.weight,
              backend_type: 'guest',
            }
          }
          return {
            name: backend.name,
            address: backend.address,
            port,
            weight: backend.weight,
            backend_type: 'address',
          }
        })
      }
      if (this.form.enable_health_check && this.form.health_check) {
        data.loadbalancer_health_check_id = this.form.health_check
      }
      await new this.$Manager('loadbalancerbackendgroups').create({
        data,
      })
    },
    async handleConfirm () {
      this.loading = true
      try {
        await validateModelForm(this.$refs.form)
        await this.doCreate()
        this.loading = false
        this.cancelDialog()
        this.params.refresh()
      } catch (error) {
        this.loading = false
      }
    },
  },
}
</script>
