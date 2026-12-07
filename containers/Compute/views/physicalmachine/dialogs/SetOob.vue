<template>
  <base-dialog @cancel="cancelDialog" :width="560">
    <div slot="header">{{ $t('compute.host_oob_set') }}</div>
    <div slot="body">
      <dialog-selected-tips :name="$t('dictionary.physicalmachine')" :count="params.data.length" :action="$t('compute.host_oob_set')" />
      <dialog-table :data="params.data" :columns="params.columns.slice(0, 3)" />
      <a-spin :spinning="loading">
      <a-form :form="form.fc" v-bind="formItemLayout">
        <a-form-item :label="$t('compute.oob_protocol')">
          <a-radio-group v-decorator="decorators.ipmi_protocol">
            <a-radio-button value="ipmi">{{ $t('compute.oob_protocol_ipmi') }}</a-radio-button>
            <a-radio-button value="pikvm">{{ $t('compute.oob_protocol_pikvm') }}</a-radio-button>
          </a-radio-group>
        </a-form-item>
        <a-form-item :label="$t('compute.oob_addr')">
          <a-input v-decorator="decorators.ipmi_ip_addr" :placeholder="$t('compute.oob_addr_placeholder')" />
        </a-form-item>
        <a-form-item :label="$t('compute.oob_username')">
          <a-input v-decorator="decorators.ipmi_username" />
        </a-form-item>
        <a-form-item :label="$t('compute.oob_password')">
          <a-input-password v-decorator="decorators.ipmi_password" />
        </a-form-item>
      </a-form>
      </a-spin>
    </div>
    <div slot="footer">
      <a-button type="primary" @click="handleConfirm" :loading="loading">{{ $t('dialog.ok') }}</a-button>
      <a-button @click="cancelDialog">{{ $t('dialog.cancel') }}</a-button>
    </div>
  </base-dialog>
</template>

<script>
import { REGEXP } from '@/utils/validate'
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'

export default {
  name: 'HostSetOobDialog',
  mixins: [DialogMixin, WindowsMixin],
  data () {
    return {
      loading: false,
      form: {
        fc: this.$form.createForm(this),
      },
      formItemLayout: {
        wrapperCol: {
          span: 18,
        },
        labelCol: {
          span: 5,
        },
      },
      decorators: {
        ipmi_protocol: [
          'ipmi_protocol',
          {
            initialValue: 'ipmi',
            rules: [
              { required: true, message: this.$t('compute.oob_protocol_required') },
            ],
          },
        ],
        ipmi_ip_addr: [
          'ipmi_ip_addr',
          {
            initialValue: '',
            validateFirst: true,
            rules: [
              { required: true, message: this.$t('compute.oob_addr_required') },
              { validator: this.validateAddr },
            ],
          },
        ],
        ipmi_username: [
          'ipmi_username',
          {
            initialValue: '',
            rules: [
              { required: true, message: this.$t('compute.oob_username_required') },
            ],
          },
        ],
        ipmi_password: [
          'ipmi_password',
          {
            rules: [
              { required: true, message: this.$t('compute.oob_password_required') },
            ],
          },
        ],
      },
    }
  },
  created () {
    this.fetchIpmi()
  },
  methods: {
    async fetchIpmi () {
      const host = this.params.data && this.params.data[0]
      if (!host || !host.id) return
      this.loading = true
      try {
        const { data } = await new this.$Manager('hosts').getSpecific({
          id: host.id,
          spec: 'ipmi',
        })
        this.fillIpmi(data || {})
      } catch (error) {
        // 读取失败时保留空表单，仍允许手工填写
      } finally {
        this.loading = false
      }
    },
    fillIpmi (info) {
      const protocolRaw = info.ipmi_protocol || info.protocol
      const fields = {}
      if (protocolRaw) {
        fields.ipmi_protocol = String(protocolRaw).toLowerCase() === 'pikvm' ? 'pikvm' : 'ipmi'
      }
      const addr = info.ipmi_ip_addr || info.ipmi_ip || info.ip_addr
      if (addr) fields.ipmi_ip_addr = addr
      const username = info.ipmi_username || info.username
      if (username) fields.ipmi_username = username
      const password = info.ipmi_password || info.password
      if (password) fields.ipmi_password = password
      if (!Object.keys(fields).length) return
      this.$nextTick(() => {
        this.form.fc.setFieldsValue(fields)
      })
    },
    validateAddr (rule, value, callback) {
      const addr = String(value || '').trim()
      if (!addr) return callback()
      if (REGEXP.IPv4.regexp.test(addr) || REGEXP.domain.regexp.test(addr)) {
        return callback()
      }
      return callback(new Error(this.$t('compute.oob_addr_invalid')))
    },
    async handleConfirm () {
      this.loading = true
      try {
        const values = await this.form.fc.validateFields()
        const host = this.params.data[0]
        await new this.$Manager('hosts').update({
          id: host.id,
          data: {
            ipmi_protocol: values.ipmi_protocol,
            ipmi_ip_addr: String(values.ipmi_ip_addr).trim(),
            ipmi_username: values.ipmi_username,
            ipmi_password: values.ipmi_password,
          },
        })
        this.params.refresh && this.params.refresh()
        this.cancelDialog()
      } catch (error) {
        throw error
      } finally {
        this.loading = false
      }
    },
  },
}
</script>
