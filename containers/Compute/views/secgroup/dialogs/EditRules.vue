<template>
  <base-dialog @cancel="cancelDialog">
    <div slot="header">{{params.title === 'edit' ? $t('compute.text_982') : params.title === 'create' ? $t('compute.perform_create') : $t('compute.text_983')}}{{$t('compute.rule')}}</div>
    <div slot="body">
      <a-form
        v-bind="formItemLayout"
        :form="form.fc">
        <a-form-item :label="$t('compute.text_175')" v-if="params.title !== 'edit'">
          <a-select
            v-decorator="decorators.type"
            :disabled="typeDisabled"
            :placeholder="$t('compute.text_219')"
            @change="typeChange">
            <a-select-option v-for="item in typeOptions" :key="item.value" :value="item.value">
              {{item.label}}
            </a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item :label="targetTypeLabel">
          <a-select v-decorator="decorators.target_type" @change="targetTypeChange">
            <a-select-option v-for="item in targetTypeOptions" :key="item.value" :value="item.value">
              {{item.label}}
            </a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item :label="decLabel" :extra="sourcePromptText">
          <base-select v-if="targetType === 'ip_set'"
            v-decorator="decorators.ip_set_id"
            version="v2"
            resource="ipsets"
            filterable
            :params="ipsetParams"
            :isDefaultSelect="true"
            :select-props="{ placeholder: $t('compute.secgroup.source.ip_set.placeholder') }" />
          <a-select v-else-if="targetType === 'cidr'"
            mode="tags"
            :token-separators="cidrTokenSeparators"
            option-filter-prop="children"
            :placeholder="$t('compute.secgroup.source.placeholder')"
            v-decorator="decorators.source"
            @dropdownVisibleChange="onSourceDropdownVisibleChange">
            <a-select-option v-for="item in cidrSelectOptions" :key="item.value" :value="item.value">
              {{item.label}}
            </a-select-option>
            <!-- <a-select-opt-group>
              <span slot="label">{{$t('dictionary.secgroup')}}</span>
              <a-select-option v-for="item in secgroupOpts" :key="item.id" :value="item.name">
              {{item.name}}
              </a-select-option>
            </a-select-opt-group> -->
          </a-select>
          <span v-else>ALL</span>
          <!--a-checkbox v-if="cidrCheckedShow" class="right-checkbox" @change="cidrChange" :checked="cidrChecked">{{$t('compute.any_cidr.text')}}</a-checkbox-->
        </a-form-item>
        <a-form-item :label="$t('compute.text_980')">
          <a-select v-decorator="decorators.protocol" @change="protocolChange" :disabled="protocolDisabled || cidrDisabled">
            <a-select-option v-for="item in protocolOptions" :key="item.value" :value="item.value">
              {{item.label}}
            </a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item :label="$t('compute.text_998')" :extra="portExtra">
          <a-input :disabled="portsDisabled || cidrDisabled" v-decorator="decorators.ports" :placeholder="$t('compute.text_350')" />
          <a-checkbox class="right-checkbox" @change="portsChange" :checked="portsChecked" :disabled="portsCheckboxDisabled || cidrDisabled">{{$t('compute.text_1000')}}</a-checkbox>
        </a-form-item>
        <a-form-item :label="$t('compute.text_694')">
          <a-select v-decorator="decorators.action" :disabled="!isPrioritySupport || cidrDisabled">
            <a-select-option v-for="item in actionOptions" :key="item.value" :value="item.value">
              {{item.label}}
            </a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item v-if="isPrioritySupport" :label="$t('compute.text_1001')" :extra="priorityExtra">
          <a-input-number :min="priorityMin" :max="priorityMax" :disabled="priorityDisabled || cidrDisabled" v-decorator="decorators.priority" />
        </a-form-item>
        <a-form-item :extra="isAws ? $t('compute.use_en_comment') : ''">
          <span slot="label">{{$t('compute.text_312')}}</span>
          <a-input v-decorator="decorators.description" :placeholder="$t('common_367')" />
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
import { isUcloudLikeProvider } from '@/constants'
import { REGEXP } from '@/utils/validate'
import DialogMixin from '@/mixins/dialog'
import WindowsMixin from '@/mixins/windows'
import { priorityRuleMap } from '../constants'

// 由 起始IP + 掩码 计算网段 CIDR，如 172.17.224.1 + 20 => 172.17.224.0/20
function ipMaskToCidr (ip, mask) {
  const parts = String(ip || '').split('.').map(Number)
  if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return ''
  const m = Number(mask)
  if (!Number.isInteger(m) || m < 0 || m > 32) return ''
  const ipInt = ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
  const maskInt = m === 0 ? 0 : (0xFFFFFFFF << (32 - m)) >>> 0
  const netInt = (ipInt & maskInt) >>> 0
  return `${(netInt >>> 24) & 255}.${(netInt >>> 16) & 255}.${(netInt >>> 8) & 255}.${netInt & 255}/${m}`
}

export default {
  name: 'EditRulesDialog',
  mixins: [DialogMixin, WindowsMixin],
  data () {
    const selectItem = this.params.data[0]
    const { brand, cloud_env } = this.params
    const item = brand ? priorityRuleMap[brand.toLowerCase()] || {} : {}
    const priorityMin = !item.priorityNoSupport ? item.min : 1
    const priorityMax = !item.priorityNoSupport ? item.max : 1
    let cidrChecked = JSON.stringify(selectItem) === '{}' ? true : !selectItem.cidr
    let cidrCheckedShow = true
    if (cloud_env === 'public') {
      cidrCheckedShow = false
      cidrChecked = false
    }
    let initTargetType = 'all'
    if (selectItem && selectItem.target_type && (selectItem.target_type !== 'cidr' || selectItem.CIDR || selectItem.cidr)) {
      initTargetType = selectItem.target_type
    }
    return {
      loading: false,
      form: {
        fc: this.$form.createForm(this),
      },
      decorators: {
        type: [
          'type',
          {
            initialValue: this.params.title !== 'edit' ? 'custom' : undefined,
          },
        ],
        target_type: [
          'target_type',
          {
            initialValue: initTargetType,
          },
        ],
        source: [
          'source',
          {
            validateFirst: true,
            // tags 多选：值为 CIDR 数组；编辑时把已有规则的 cidr（可能逗号分隔）拆成多个 chip
            initialValue: selectItem.cidr
              ? String(selectItem.cidr).split(',').map(item => item.trim()).filter(item => item.length > 0)
              : (JSON.stringify(selectItem) === '{}' ? ['0.0.0.0/0'] : []),
            rules: [
              { validator: this.validateCIDR, required: this.targetType === 'cidr' },
            ],
          },
        ],
        ip_set_id: [
          'ip_set_id',
          {
            initialValue: selectItem.cidr || '',
            rules: [
              { required: this.targetType === 'ip_set' },
            ],
          },
        ],
        protocol: [
          'protocol',
          {
            initialValue: selectItem.protocol || 'tcp',
          },
        ],
        ports: [
          'ports',
          {
            validateFirst: true,
            initialValue: JSON.stringify(selectItem) === '{}' ? '' : selectItem.ports ? selectItem.ports : 'ALL',
            rules: [
              { required: true, message: this.$t('compute.text_347') },
              { validator: this.validatePorts },
            ],
          },
        ],
        action: [
          'action',
          {
            initialValue: selectItem.action || 'allow',
            rules: [
              { required: true },
            ],
          },
        ],
        priority: [
          'priority',
          {
            initialValue: selectItem.priority || priorityMin,
          },
        ],
        description: [
          'description',
          {
            initialValue: selectItem.description || '',
            rules: [
              {
                validator: (rule, value, callback) => {
                  if (value && (this.isKsyun || this.isAws)) {
                    if (/[\u4e00-\u9fff]/.test(value)) {
                      callback(new Error(this.$t('scope.text_339')))
                    }
                  }
                  callback()
                },
              },
            ],
          },
        ],
      },
      formItemLayout: {
        wrapperCol: {
          span: 15,
        },
        labelCol: {
          span: 3,
        },
      },
      typeOptions: [
        { label: this.$t('compute.text_144'), value: 'custom', description: '' },
        { label: this.$t('compute.text_1003'), value: 'windows', description: this.$t('compute.text_1004') },
        { label: 'SSH (22)', value: 'linux', description: this.$t('compute.text_1005') },
        { label: 'HTTP（80）', value: 'http', description: this.$t('compute.text_1006') },
        { label: 'HTTPS（443）', value: 'https', description: this.$t('compute.text_1007') },
        { label: 'Ping', value: 'ping', description: this.$t('compute.text_1008') },
      ],
      actionOptions: [
        { label: this.$t('compute.text_976'), value: 'allow' },
        { label: this.$t('compute.text_977'), value: 'deny' },
      ],
      cidrOptions: [
        // { label: this.$t('compute.any_cidr.text'), value: '' },
        { label: '0.0.0.0/0', value: '0.0.0.0/0' },
        { label: '10.0.0.0/8', value: '10.0.0.0/8' },
        { label: '172.16.0.0/12', value: '172.16.0.0/12' },
        { label: '192.168.0.0/16', value: '192.168.0.0/16' },
        { label: '::/0', value: '::/0' },
        { label: 'fd::/64', value: 'fd::/64' },
      ],
      secgroupOpts: [
      ],
      cidrChecked,
      cidrCheckedShow,
      typeDisabled: false,
      portsDisabled: JSON.stringify(selectItem) === '{}' ? false : !selectItem.ports,
      portsCheckboxDisabled: selectItem.protocol === 'any' || selectItem.protocol === 'icmp',
      portsChecked: JSON.stringify(selectItem) === '{}' ? false : !selectItem.ports,
      targetTypeLabel: (this.params.type === 'in' ? this.$t('compute.text_979') : this.$t('compute.text_978')) + this.$t('compute.text_175'),
      decLabel: this.params.type === 'in' ? this.$t('compute.text_979') : this.$t('compute.text_978'),
      targetType: initTargetType,
      protocolDisabled: false,
      priorityMin,
      priorityMax,
      isPrioritySupport: !item.priorityNoSupport,
      priorityItem: item,
      cloud_env,
      // CIDR 候选项：本 VPC 网段、交换机网段、我的IP（首次展开下拉时懒加载）
      vpcCidr: '',
      networkCidrs: [],
      myIp: '',
      cidrSuggestionsLoaded: false,
      cidrTokenSeparators: [',', '，', ';', '；'],
    }
  },
  computed: {
    ...mapGetters(['scope']),
    // tags 多选下拉的候选项：任何位置 / 我的IP / 本VPC网段 / 交换机网段 + 常用 CIDR
    cidrSelectOptions () {
      const options = []
      const seen = new Set()
      const push = (value, desc) => {
        if (!value || seen.has(value)) return
        seen.add(value)
        options.push({ label: desc ? `${value} (${desc})` : value, value })
      }
      push('0.0.0.0/0', this.$t('compute.secgroup.source.anywhere'))
      if (this.myIp) {
        push(this.myIp, this.$t('compute.secgroup.source.my_ip'))
      }
      if (this.vpcCidr) {
        push(this.vpcCidr, this.$t('compute.secgroup.source.vpc'))
      }
      this.networkCidrs.forEach(cidr => push(cidr, this.$t('compute.secgroup.source.network')))
      this.cidrOptions.forEach(opt => push(opt.value, ''))
      return options
    },
    priorityExtra () {
      if (this.priorityItem.priorityNoSupport) {
        return ''
      } else if (this.priorityItem.max) {
        return `${this.priorityItem.min}-${this.priorityItem.max}, ${this.priorityItem.isMaxHigh ? this.$t('compute.secgroup_priority_tip2') : this.$t('compute.secgroup_priority_tip')}${this.priorityItem.noRepeat ? ', ' + this.$t('compute.secgroup_priority_no_repeat') : ''}`
      }
      return this.$t('compute.text_1002')
    },
    portExtra () {
      if (!this.isEdit || this.priorityItem.portSupportComma) {
        return this.$t('compute.text_999')
      }
      return this.$t('compute.text_999_1')
    },
    isAws () {
      return this.params.brand === 'Aws'
    },
    isKsyun () {
      return this.params.brand === 'Ksyun'
    },
    isKvm () {
      return this.params.brand === 'OneCloud'
    },
    supportsIpSet () {
      const brand = (this.params.brand || '').toLowerCase()
      return ['onecloud', 'cloudpods', 'qcloud', 'aliyun'].includes(brand)
    },
    targetTypeOptions () {
      const ret = [
        { label: this.$t('compute.secgroup.rule.target_type.all'), value: 'all' },
        { label: this.$t('compute.secgroup.rule.target_type.cidr'), value: 'cidr' },
        // { label: this.$t('compute.title.ipsetGroup'), value: 'ip_set_group' },
        // { label: this.$t('dictionary.secgroup'), value: 'security_group' },
      ]
      if (this.supportsIpSet) {
        ret.push({ label: this.$t('compute.secgroup.rule.target_type.ip_set'), value: 'ip_set' })
      }
      if (this.isEdit) {
        return ret.filter(item => {
          if (this.targetType === 'all' || this.targetType === 'cidr') {
            return item.value === 'all' || item.value === 'cidr'
          } else {
            return item.value === this.targetType
          }
        })
      } else {
        return ret
      }
    },
    protocolOptions () {
      let ret = [
        { label: 'TCP', value: 'tcp' },
        { label: 'UDP', value: 'udp' },
        { label: 'ICMP', value: 'icmp' },
        { label: this.$t('compute.any_protocol.text'), value: 'any' },
      ]
      if (this.params.brand && isUcloudLikeProvider(this.params.brand)) {
        ret = ret.filter(item => item.value !== 'any')
      }
      return ret
    },
    cidrDisabled () {
      if (this.params.title === 'edit' && ['ctyun'].includes(this.params.brand.toLowerCase())) {
        return true
      }
      return false
    },
    isEdit () {
      return this.params.title === 'edit'
    },
    priorityDisabled () {
      return this.params.title === 'edit' && ['qcloud'].includes(this.params.brand.toLowerCase())
    },
    ipsetParams () {
      const params = {
        scope: this.scope,
      }
      const cloudregionId = this.params.cloudregion_id
      const managerId = this.params.manager_id
      const isQcloud = (this.params.brand || '').toLowerCase() === 'qcloud'
      if (cloudregionId && !isQcloud) {
        params.cloudregion_id = cloudregionId
      }
      if (managerId) {
        params.manager_id = managerId
      } else {
        // local IDC / onpremise: only unmanaged ipsets
        params.is_managed = false
      }
      return params
    },
    sourcePromptText () {
      if (this.targetType === 'ip_set') {
        return this.$t('compute.secgroup.secrule.source.ip_set.prompt')
      } else if (this.targetType === 'cidr') {
        return this.$t('compute.secgroup.secrule.source.prompt')
      } else {
        return this.$t('compute.secgroup.secrule.source.all.prompt')
      }
    },
  },
  created () {
    // this.fetchSecgroups('')
  },
  methods: {
    validatePorts (rule, value, callback) {
      const portReg = /^\d+$/
      if (value === 'ALL') {
        callback()
        return
      }
      if (!value) {
        callback(new Error(this.$t('validator.ports')))
        return
      }
      if (this.isEdit && !this.priorityItem.portSupportComma && value.indexOf(',') !== -1) {
        callback(new Error(this.$t('validator.ports')))
        return
      }
      if (value.indexOf(',') !== -1) {
        const ports = value.split(',')
        if (ports.some(item => !portReg.test(item) || +item < 0 || +item > 65535)) {
          callback(new Error(this.$t('validator.ports')))
          return
        }
      } else if (value.indexOf('-') !== -1) {
        const ports = value.split('-')
        if (ports.length !== 2 || ports.some(item => !portReg.test(item) || +item < 0 || +item > 65535) || +ports[0] > +ports[1]) {
          callback(new Error(this.$t('validator.ports')))
          return
        }
      } else if (!portReg.test(value) || +value < 0 || +value > 65535) {
        callback(new Error(this.$t('validator.ports')))
        return
      }
      callback()
    },
    validateCIDR (rule, value, callback) {
      const items = (Array.isArray(value) ? value : String(value || '').split(','))
        .map(item => String(item).trim())
        .filter(item => item.length > 0)
      if (!this.cidrCheckedShow && items.length === 0) {
        return callback(new Error(this.$t('common.tips.input', [this.decLabel])))
      }
      for (const item of items) {
        if (!REGEXP.IPv6.regexp.test(item) && !REGEXP.IPv4.regexp.test(item) && !REGEXP.cidr.regexp.test(item) && !REGEXP.cidr6.regexp.test(item)) {
          return callback(new Error(this.$t('common.tips.input', ['IPv4/IPv6'])))
        }
      }
      return callback()
    },
    onSourceDropdownVisibleChange (visible) {
      if (!visible || this.cidrSuggestionsLoaded) return
      this.cidrSuggestionsLoaded = true
      this.fetchCidrSuggestions()
      this.fetchMyIp()
    },
    async fetchCidrSuggestions () {
      const vpcId = this.params.vpc_id
      if (!vpcId) return
      try {
        const { data: vpc } = await new this.$Manager('vpcs').get({ id: vpcId })
        if (vpc && vpc.cidr_block) {
          this.vpcCidr = vpc.cidr_block
        }
      } catch (e) {
        // 拉取失败仅影响候选项展示
      }
      try {
        const { data } = await new this.$Manager('networks').list({
          params: {
            vpc_id: vpcId,
            scope: this.scope,
          },
        })
        const cidrs = (data || [])
          .map(item => ipMaskToCidr(item.guest_ip_start, item.guest_ip_mask))
          .filter(cidr => cidr.length > 0)
        this.networkCidrs = [...new Set(cidrs)]
      } catch (e) {
        // 拉取失败仅影响候选项展示
      }
    },
    async fetchMyIp () {
      // 浏览器侧获取公网出口 IP 作为「我的IP」候选项；无外网时失败则不展示该候选项
      try {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 5000)
        const res = await fetch('https://api.ipify.org?format=json', { signal: controller.signal })
        clearTimeout(timer)
        if (!res.ok) return
        const json = await res.json()
        const ip = json && json.ip
        if (ip && REGEXP.IPv4.regexp.test(ip)) {
          this.myIp = ip
        }
      } catch (e) {
        // ignore
      }
    },
    changeCidrChecked (bool) {
      this.cidrChecked = this.cidrCheckedShow ? bool : this.cidrCheckedShow
    },
    typeChange (e) {
      if (e === 'windows') {
        this.form.fc.setFieldsValue({ ports: '3389', protocol: 'tcp' })
        this.changeCidrChecked(true)
        this.portsChecked = false
        this.portsDisabled = true
        this.portsCheckboxDisabled = true
        this.protocolDisabled = true
      } else if (e === 'linux') {
        this.form.fc.setFieldsValue({ ports: '22', protocol: 'tcp' })
        this.changeCidrChecked(true)
        this.portsChecked = false
        this.portsDisabled = true
        this.portsCheckboxDisabled = true
        this.protocolDisabled = true
      } else if (e === 'http') {
        this.form.fc.setFieldsValue({ ports: '80', protocol: 'tcp' })
        this.changeCidrChecked(true)
        this.portsChecked = false
        this.portsDisabled = true
        this.portsCheckboxDisabled = true
        this.protocolDisabled = true
      } else if (e === 'https') {
        this.form.fc.setFieldsValue({ ports: '443', protocol: 'tcp' })
        this.changeCidrChecked(true)
        this.portsChecked = false
        this.portsDisabled = true
        this.portsCheckboxDisabled = true
        this.protocolDisabled = true
      } else if (e === 'ping') {
        this.form.fc.setFieldsValue({ ports: 'ALL', protocol: 'icmp' })
        this.changeCidrChecked(true)
        this.portsChecked = true
        this.portsDisabled = true
        this.portsCheckboxDisabled = true
        this.protocolDisabled = true
      } else {
        this.changeCidrChecked(true)
        this.portsChecked = false
        this.portsDisabled = false
        this.form.fc.resetFields(['ports'])
        this.portsCheckboxDisabled = false
        this.protocolDisabled = false
      }
    },
    protocolChange (e) {
      if (e === 'icmp') {
        this.portsChecked = true
        this.portsDisabled = true
        this.$nextTick(() => {
          this.form.fc.setFieldsValue({ ports: 'ALL' })
        })
        this.portsCheckboxDisabled = true
      } else {
        if (e === 'any') {
          this.portsChecked = true
          this.$nextTick(() => {
            this.form.fc.setFieldsValue({ ports: 'ALL' })
          })
          this.portsCheckboxDisabled = true
          this.portsDisabled = true
          this.typeDisabled = true
        } else {
          this.portsCheckboxDisabled = false
          this.typeDisabled = false
        }
      }
    },
    // async fetchSecgroups (value) {
    // const params = {
    //   filter: [
    //     `id.notequals("${this.params.secgroup}")`,
    //   ],
    //   scope: this.scope,
    //   limit: 10,
    // }
    // if (value.length > 0) {
    //   params.filter.push(`name.contains("${value}")`)
    // }
    // await new this.$Manager('secgroups').list({ params })
    //   .then(({ data: { data = [] } }) => {
    //     this.secgroupOpts.splice(0, this.secgroupOpts.length, ...data)
    //   })
    // },
    targetTypeChange (e) {
      this.targetType = e
    },
    portsChange (e) {
      this.portsChecked = !this.portsChecked
      this.portsDisabled = !this.portsDisabled
      if (e.target.checked) {
        this.$nextTick(() => {
          this.form.fc.setFieldsValue({ ports: 'ALL' })
        })
      } else {
        this.$nextTick(() => {
          this.form.fc.setFieldsValue({ ports: '' })
        })
      }
    },
    cidrChange (e) {
      this.cidrChecked = !this.cidrChecked
      if (e.target.checked) {
        this.$nextTick(() => {
          this.form.fc.setFieldsValue({ source: 'ALL', target_type: 'cidr' })
        })
      } else {
        this.$nextTick(() => {
          this.form.fc.setFieldsValue({ source: '0.0.0.0/0', target_type: 'cidr' })
        })
      }
    },
    saveEdit (data) {
      if (this.params.title === 'clone') {
        let description = ''
        this.typeOptions.forEach((item) => {
          if (item.value === data.type) {
            description = item.description
          }
        })
        const params = {
          ...this.params.data[0],
          ...data,
          secgroup: this.params.secgroup,
          description: data.description && data.description.length > 0 ? data.description : description,
        }
        return new this.$Manager('secgrouprules').create({
          data: params,
        })
      } else if (this.params.title === 'create') {
        let description = ''
        this.typeOptions.forEach((item) => {
          if (item.value === data.type) {
            description = item.description
          }
        })
        const params = {
          ...data,
          secgroup: this.params.secgroup,
          description: data.description && data.description.length > 0 ? data.description : description,
          direction: this.params.type,
        }
        return new this.$Manager('secgrouprules').create({
          data: params,
        })
      } else {
        const id = this.params.data[0].id
        return new this.$Manager('secgrouprules').update({
          id,
          data,
        })
      }
    },
    async handleConfirm () {
      this.loading = true
      try {
        const values = await this.form.fc.validateFields()
        if (values.ports === 'ALL') {
          values.ports = ''
        }
        if (this.targetType === 'all') {
          values.target_type = 'cidr'
          values.cidr = ''
        } else if (this.targetType === 'cidr') {
          values.target_type = 'cidr'
          values.cidr = (Array.isArray(values.source) ? values.source : String(values.source || '').split(','))
            .map(item => String(item).trim())
            .filter(item => item.length > 0)
            .join(',')
        } else if (this.targetType === 'ip_set') {
          values.target_type = 'ip_set'
          values.cidr = values.ip_set_id
        }
        delete values.source
        delete values.ip_set_id
        if (this.params.title === 'create' && this.targetType === 'cidr') {
          // 创建时支持多个 CIDR：逐个 CIDR 各创建一条安全组规则
          const cidrs = values.cidr ? values.cidr.split(',') : ['']
          for (const cidr of cidrs) {
            await this.saveEdit({ ...values, cidr })
          }
        } else {
          await this.saveEdit(values)
        }
        this.loading = false
        this.params.refresh && this.params.refresh()
        this.cancelDialog()
      } catch (e) {
        this.loading = false
        throw e
      }
    },
  },
}
</script>

<style lang="less" scoped>
.right-checkbox {
  width: 100px;
  height: 40px;
  left: 500px;
  font-size: 12px!important;
  color: #ccc;
  position: absolute;
}
</style>
