<template>
  <base-dialog @cancel="cancelDialog">
    <div slot="header">{{$t('compute.text_1116')}}</div>
    <div slot="body">
      <a-alert class="mb-2" type="warning" :message="message" />
      <dialog-selected-tips :name="$t('dictionary.server')" :count="params.data.length" :action="$t('compute.text_1116')" />
      <dialog-table v-if="params.columns && params.columns.length > 0" :data="params.data" :columns="(params.columns || []).slice(0, 3)" />
      <loader loading v-if="!(bindedSecgroupsLoaded && formReady)" />
      <a-form :form="form.fc" hideRequiredMark v-show="bindedSecgroupsLoaded && formReady" v-bind="formItemLayout">
        <a-form-item v-if="isGoogle" :label="$t('compute.text_175')">
          <a-radio-group v-decorator="decorators.secgroup_type" @change="handleTypeChange">
            <a-radio-button :value="secgroupTypeBind">{{ $t('compute.text_36') }}</a-radio-button>
            <a-radio-button :value="secgroupTypeNetworkTag">{{ $t('compute.network_tag') }}</a-radio-button>
          </a-radio-group>
        </a-form-item>
        <a-form-item v-if="params.type === 'vminstance' && !isNetworkTagMode" :label="$t('compute.nic')" :extra="$t('compute.nic_empty_secgroups_tip')">
          <base-select
            class="w-100"
            v-decorator="decorators.nic"
            :options="nicOptions"
            :select-props="{ allowClear: true, placeholder: $t('compute.text_193') }"
            @change="handleNicChange" />
        </a-form-item>
        <a-form-item v-if="!isNetworkTagMode" :label="$t('compute.text_105')">
          <div slot="extra">{{$t('compute.text_1242', [max])}}
            <dialog-trigger :vm="params.vm" :extParams="{ tenant, domain }" :name="$t('compute.text_189')" value="CreateSecgroupDialog" resource="secgroups" @success="successCallback" />
          </div>
          <base-select
            ref="secgroupRef"
            class="w-100"
            remote
            show-sync
            v-decorator="decorators.secgroups"
            resource="secgroups"
            :resList.sync="secgroupOptions"
            :mapper="mapperSecgroups"
            :params="secgroupsParams"
            :init-loaded.sync="secgroupsInitLoaded"
            :select-props="{ allowClear: true, placeholder: $t('compute.text_190'), mode: 'multiple' }" />
        </a-form-item>
        <a-form-item v-else :label="$t('compute.network_tag')">
          <div slot="extra">{{ $t('validator.secgroupNetworkTag') }}</div>
          <a-select
            class="w-100"
            v-decorator="decorators.network_tags"
            mode="tags"
            allow-clear
            :show-arrow="false"
            :placeholder="$t('compute.network_tag_placeholder')"
            :token-separators="[',']" />
        </a-form-item>
      </a-form>
    </div>
    <div slot="footer">
      <form-actions :loading="loading" @ok="handleConfirm" @cancel="cancelDialog" />
    </div>
  </base-dialog>
</template>

<script>
import { mapGetters } from 'vuex'
import * as R from 'ramda'
import { SECGROUP_OPTIONS_MAP } from '@Compute/constants'
import { getNetworkTags, isServerNetworkTagMode } from '@Compute/utils/secgroupDisplay'
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import { HYPERVISORS_MAP, isUcloudLikeProvider } from '@/constants'
import { SECGROUP_LIST_FOR_VMINSTANCE_SIDEPAGE_REFRESH } from '@/constants/event-bus'
import { validate } from '@/utils/validate'

export default {
  name: 'VmSetSecgroupDialog',
  mixins: [DialogMixin, WindowsMixin],
  data () {
    const server = this.params.data[0] || {}
    const initialType = (server.hypervisor === HYPERVISORS_MAP.google.key && isServerNetworkTagMode(server))
      ? SECGROUP_OPTIONS_MAP.networkTag.key
      : SECGROUP_OPTIONS_MAP.bind.key
    const validateSecgroups = (rule, value, callback) => {
      if (this.isNetworkTagMode) {
        return callback()
      }
      const maxError = this.isBindOne ? this.$t('compute.text_1243') : this.$t('compute.text_191', [this.max])
      const minError = this.$t('compute.text_192')
      const max = this.max
      const list = value || []
      if (list.length > max) {
        return callback(maxError)
      }
      if (this.params.type === 'vminstance' && this.form.fd.nic) {
        return callback()
      }
      if (list.length < 1) {
        return callback(minError)
      }
      return callback()
    }
    const validateNetworkTags = (rule, value, callback) => {
      if (!this.isNetworkTagMode) {
        return callback()
      }
      const tags = (value || []).map(t => String(t).trim()).filter(Boolean)
      const invalidTag = tags.find(tag => validate(tag, 'secgroupNetworkTag') !== true)
      if (invalidTag) {
        return callback(this.$t('validator.secgroupNetworkTag'))
      }
      return callback()
    }

    return {
      loading: false,
      form: {
        fc: this.$form.createForm(this, {
          onValuesChange: (props, values) => {
            Object.keys(values).forEach((key) => {
              this.form.fd[key] = values[key]
            })
          },
        }),
        fd: {
          nic: null,
          secgroup_type: initialType,
        },
      },
      decorators: {
        secgroup_type: [
          'secgroup_type',
          {
            initialValue: initialType,
          },
        ],
        nic: [
          'nic',
          {
            initialValue: undefined,
            rules: [
              { required: false, message: this.$t('compute.text_193') },
            ],
          },
        ],
        secgroups: [
          'secgroups',
          {
            initialValue: server.secgroups && server.secgroups.map(item => item.id),
            validateFirst: true,
            rules: [
              { validator: validateSecgroups, trigger: 'change' },
            ],
          },
        ],
        network_tags: [
          'network_tags',
          {
            initialValue: getNetworkTags(server),
            rules: [
              { validator: validateNetworkTags, trigger: 'change' },
            ],
          },
        ],
      },
      formItemLayout: {
        wrapperCol: {
          span: 20,
        },
        labelCol: {
          span: 4,
        },
      },
      secgroupsInitLoaded: false,
      bindedSecgroups: [],
      bindedSecgroupsLoaded: false,
      secgroupOptions: [],
      nicOptions: [],
      secgroupTypeBind: SECGROUP_OPTIONS_MAP.bind.key,
      secgroupTypeNetworkTag: SECGROUP_OPTIONS_MAP.networkTag.key,
    }
  },
  computed: {
    selectedNic () {
      if (!this.form.fd.nic) return null
      return this.nicOptions.find(item => item.value === this.form.fd.nic)
    },
    ...mapGetters(['isAdminMode', 'scope']),
    isGoogle () {
      return this.params.data[0].hypervisor === HYPERVISORS_MAP.google.key ||
        this.params.data[0].provider === HYPERVISORS_MAP.google.provider
    },
    isNetworkTagMode () {
      return this.isGoogle && this.form.fd.secgroup_type === SECGROUP_OPTIONS_MAP.networkTag.key
    },
    formReady () {
      return this.isNetworkTagMode || this.secgroupsInitLoaded
    },
    isAzure () {
      return this.params.data[0].provider === HYPERVISORS_MAP.azure.provider
    },
    isUCloud () {
      return isUcloudLikeProvider(this.params.data[0].provider)
    },
    isZStack () {
      return this.params.data[0].provider === HYPERVISORS_MAP.zstack.provider
    },
    isAliyun () {
      return this.params.data[0].provider === HYPERVISORS_MAP.aliyun.provider ||
        this.params.data[0].hypervisor === HYPERVISORS_MAP.aliyun.key
    },
    isBindOne () {
      return this.isAzure || this.isUCloud || this.isZStack
    },
    message () {
      if (this.isNetworkTagMode) {
        return this.$t('compute.network_tag_set_tip')
      }
      if (this.isBindOne) {
        return this.$t('compute.text_1246')
      }
      return this.$t('compute.secgroup_bind_max_tip', [this.max])
    },
    href () {
      const url = this.$router.resolve('/secgroup')
      return url.href
    },
    max () {
      if (this.isBindOne) {
        return 1
      }
      if (this.isAliyun) {
        return 10
      }
      return 5
    },
    domain () {
      return this.params.data[0].domain_id
    },
    tenant () {
      return this.params.data[0].tenant_id
    },
    secgroupsParams () {
      const params = { limit: 20 }
      if (this.isAdminMode) {
        params.project_domain = this.params.data[0].domain_id
      } else {
        params.scope = this.scope
      }
      if (this.params.data[0] && this.params.data[0].vpc_id) {
        params.vpc_id = this.params.data[0].vpc_id.split(',')[0]
      }
      return params
    },
  },
  created () {
    this.initNicOptions()
    this.fetchBindedSecgroups()
  },
  methods: {
    handleTypeChange (e) {
      this.form.fd.secgroup_type = e.target.value
      this.$nextTick(() => {
        this.form.fc.validateFields(['secgroups', 'network_tags'])
      })
    },
    initNicOptions () {
      const nics = this.params.data[0].nics || []
      this.nicOptions = nics.map(nic => {
        const label = `${this.$t('compute.text_193')}${nic.index} (${nic.ip_addr || nic.mac})`
        return {
          label,
          value: nic.mac,
          ...nic,
        }
      })
    },
    async handleNicChange (value) {
      this.form.fd.nic = value
      this.form.fc.setFieldsValue({ secgroups: [] })
      await this.$nextTick()
      await this.fetchBindedSecgroups()
      if (this.$refs.secgroupRef) {
        await this.$refs.secgroupRef.loadOpts()
      }
      await this.$nextTick()
      if (this.selectedNic) {
        const bindedSecgroupIds = this.getBindedSecgroupIds()
        if (bindedSecgroupIds.length > 0) {
          this.form.fc.setFieldsValue({ secgroups: bindedSecgroupIds })
        }
      } else {
        const defaultSecgroupIds = this.params.data[0].secgroups && this.params.data[0].secgroups.map(item => item.id)
        if (defaultSecgroupIds && defaultSecgroupIds.length > 0) {
          this.form.fc.setFieldsValue({ secgroups: defaultSecgroupIds })
        }
      }
    },
    getBindedSecgroupIds () {
      if (!this.selectedNic) {
        return []
      }
      const selectedMac = this.selectedNic.value
      const networkSecgroups = this.params.data[0].network_secgroups || []
      const currentNicSecgroup = networkSecgroups.find(item => item.mac === selectedMac)
      if (currentNicSecgroup && currentNicSecgroup.secgroups) {
        return currentNicSecgroup.secgroups.map(item => item.id)
      }
      return []
    },
    mapperSecgroups (data) {
      let newData = [...data, ...this.bindedSecgroups]
      newData = R.uniqBy(item => item.id, newData)
      return newData
    },
    async fetchBindedSecgroups () {
      let bindedSecgroupIds = []
      if (this.selectedNic) {
        bindedSecgroupIds = this.getBindedSecgroupIds()
      } else {
        bindedSecgroupIds = this.params.data[0].secgroups ? this.params.data[0].secgroups.map(item => item.id) : []
      }

      if (bindedSecgroupIds.length > 0) {
        const manager = new this.$Manager('secgroups')
        try {
          const { data: { data = [] } } = await manager.list({
            params: {
              scope: this.scope,
              filter: `id.in(${bindedSecgroupIds.join(',')})`,
            },
          })
          this.bindedSecgroups = data
        } catch (error) {
          console.error('Failed to fetch secgroups:', error)
          this.bindedSecgroups = []
        }
      } else {
        this.bindedSecgroups = []
      }

      this.decorators.secgroups[1].initialValue = bindedSecgroupIds
      this.bindedSecgroupsLoaded = true
      if (this.isNetworkTagMode) {
        this.secgroupsInitLoaded = true
      }
    },
    async handleConfirm () {
      this.loading = true
      try {
        const values = await this.form.fc.validateFields()
        const manager = new this.$Manager('servers')
        if (this.selectedNic) {
          const data = {
            network_index: this.selectedNic.index,
            guest: this.params.data[0].id,
            secgroup_ids: values.secgroups,
          }
          await manager.performAction({
            id: this.params.data[0].id,
            action: 'set-network-secgroup',
            data,
          })
        } else {
          const ids = this.params.data.map(item => item.id)
          const data = this.isNetworkTagMode
            ? { network_tags: values.network_tags || [] }
            : { secgroup_ids: values.secgroups }
          await manager.batchPerformAction({
            ids,
            action: 'set-secgroup',
            data,
          })
        }
        this.params.refresh && this.params.refresh()
        this.$bus.$emit(SECGROUP_LIST_FOR_VMINSTANCE_SIDEPAGE_REFRESH)
        this.cancelDialog()
        this.$message.success(this.$t('common_360'))
      } finally {
        this.loading = false
      }
    },
    async successCallback () {
      await this.$refs.secgroupRef.loadOpts()
      const secgroups = this.form.fc.getFieldValue('secgroups') || []
      const newSecgroup = this.secgroupOptions[0]
      secgroups.push(newSecgroup.id)
      this.form.fc.setFieldsValue({ secgroups: secgroups })
    },
  },
}
</script>
