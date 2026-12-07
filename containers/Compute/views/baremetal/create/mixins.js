import * as R from 'ramda'
import _ from 'lodash'
import { mapGetters } from 'vuex'
import { LOGIN_TYPES_MAP, NETWORK_OPTIONS_MAP, FORECAST_FILTERS_MAP } from '@Compute/constants'
import OsSelect from '@Compute/sections/OsSelect'
import ServerPassword from '@Compute/sections/ServerPassword'
import ServerNetwork from '@Compute/sections/ServerNetwork'
import SchedPolicy from '@Compute/sections/SchedPolicy'
import { checkIpV6, getIpv6Start } from '@Compute/utils/createServer'
import {
  resolveDraftLoginType,
} from '@Compute/utils/baremetalCreateDraft'
import {
  BAREMETAL_CREATE_FORM_DRAFT_FIELD,
  BAREMETAL_CREATE_FORM_DRAFT_FIELDS,
  BAREMETAL_CREATE_FORM_DRAFT_FC_BINDINGS,
  getBaremetalCreateFormDraftScope,
} from '@Compute/utils/baremetalCreateFormDraft'
import DomainProject from '@/sections/DomainProject'
import CloudregionZone from '@/sections/CloudregionZone'
import Tag from '@/sections/Tag'
import validateForm, { isRequired, isWithinRange } from '@/utils/validate'
import { IMAGES_TYPE_MAP } from '@/constants/compute'
import { sizestr, uuid } from '@/utils/utils'
import { WORKFLOW_TYPES } from '@/constants/workflow'
import i18n from '@/locales'
import createFormDraftMixin from '@/mixins/createFormDraft'
import BottomBar from './BottomBar'
function checkIpInSegment (i, networkData) {
  return (rule, value, cb) => {
    const isIn = isWithinRange(value, networkData.guest_ip_start, networkData.guest_ip_end)
    if (isIn) {
      cb()
    } else {
      cb(new Error(i18n.t('compute.text_205')))
    }
  }
}

export default {
  mixins: [createFormDraftMixin],
  props: {
    cloudEnv: {
      type: String,
      required: true,
    },
    initFormData: {
      type: Object,
      default: () => ({}),
    },
    isInitForm: {
      type: Boolean,
      default: false,
    },
  },
  components: {
    BottomBar,
    CloudregionZone,
    OsSelect,
    ServerPassword,
    ServerNetwork,
    SchedPolicy,
    DomainProject,
    Tag,
  },
  data () {
    const initData = (this.isInitForm && this.initFormData) || {}
    const initPreferZone = (Array.isArray(initData.prefer_zones) && initData.prefer_zones[0]) ||
      initData.prefer_zone ||
      initData.prefer_zone_id ||
      ''
    const imageTypeInitValue = initData.extraData?.image_type || IMAGES_TYPE_MAP.standard.key
    let initImage = ''
    if (initData.disks) {
      initData.disks.forEach(item => {
        if (item.image_id) {
          initImage = item.image_id
        }
      })
    }
    if (initData.extraData?.image) {
      initImage = initData.extraData.image
    }
    const initLoginType = this.isInitForm ? resolveDraftLoginType(initData) : 'random'
    let initNetworkType = NETWORK_OPTIONS_MAP.default.key
    let initBonding = !!(initData.extraData && initData.extraData.isBonding)
    if (initData.nets) {
      if (initData.nets[0] && initData.nets[0].hasOwnProperty('exit') && !initData.nets[0].exit) {
        if (initData.nets[0].require_teaming) {
          initBonding = true
        }
        initNetworkType = NETWORK_OPTIONS_MAP.default.key
      } else if (initData.nets[0] && initData.nets[0].hasOwnProperty('network') && initData.extraData?.extraNets && initData.extraData?.extraNets[0] && initData.extraData?.extraNets[0].hasOwnProperty('network')) {
        initNetworkType = NETWORK_OPTIONS_MAP.manual.key
        if (initData.nets[0].require_teaming) {
          initBonding = true
        }
      } else if (initData.nets.length) {
        initNetworkType = NETWORK_OPTIONS_MAP.schedtag.key
        if (initData.nets[0].schedtags && initData.nets[0].schedtags.length && initData.nets[0].schedtags[0].require_teaming) {
          initBonding = true
        }
      }
    }
    let initSchedPolicyType = 'default'
    if (initData.prefer_host) {
      initSchedPolicyType = 'host'
    }
    const seedSchedtags = initData.schedtags || initData.extraData?.schedtags
    if (seedSchedtags && seedSchedtags.length) {
      initSchedPolicyType = 'schedtag'
    }
    const initFakeCreateFromBmImport = (() => {
      const flag = initData.fake_create_from_bm_import ?? initData.extraData?.fake_create_from_bm_import
      return flag === true || flag === 'true' || flag === 1
    })()
    return {
      _initFormPromise: null,
      _initFormDone: false,
      submiting: false,
      addingToCart: false,
      errors: {},
      formItemLayout: {
        wrapperCol: {
          md: { span: 18 },
          xl: { span: 20 },
          xxl: { span: 22 },
        },
        labelCol: {
          md: { span: 6 },
          xl: { span: 4 },
          xxl: { span: 2 },
        },
      },
      offsetFormItemLayout: {
        wrapperCol: {
          md: { span: 18, offset: 6 },
          xl: { span: 20, offset: 4 },
          xxl: { span: 22, offset: 2 },
        },
      },
      form: {
        fc: this.$form.createForm(this, {
          onValuesChange: (props, values) => {
            this.$bus.$emit('updateForm', values)
            if (values.hasOwnProperty('cloudregion') && values.cloudregion.key) {
              this.cloudregion = values.cloudregion.key
            }
            if (values.hasOwnProperty('zone') && values.zone.key) {
              this.capability(values.zone.key)
              this.zone = values.zone.key
            }
            if (values.hasOwnProperty('imageType')) {
              if (values.imageType === 'iso') {
                this.capability(this.zone, true)
              } else {
                this.capability(this.zone)
              }
            }
            if (values.domain) {
              this.project_domain = values.domain.key
              this.params.region = {
                ...this.params.region,
                project_domain: values.domain.key,
              }
            }
            this.syncBaremetalCreateFormFcDrafts(values)
          },
        }),
        fi: {
          capability: {},
          imageMsg: {},
          networkList: [],
          createType: 'baremetal',
        },
      },
      decorators: {
        domain: [
          'domain',
          {
            initialValue: initData.extraData?.domain_id || this.$route.query.domain_id || '',
            rules: [
              { validator: isRequired(), message: i18n.t('rules.domain'), trigger: 'change' },
            ],
          },
        ],
        project: [
          'project',
          {
            initialValue: initData.project_id || '',
            rules: [
              { validator: isRequired(), message: i18n.t('rules.project'), trigger: 'change' },
            ],
          },
        ],
        name: [
          'name',
          {
            initialValue: initData.generate_name || '',
            validateTrigger: 'blur',
            validateFirst: true,
            rules: [
              { required: true, message: i18n.t('compute.text_210') },
              { validator: this.$validate('resourceCreateName') },
            ],
          },
        ],
        regionZone: {
          cloudregion: [
            'cloudregion',
            {
              initialValue: { key: initData.prefer_region || '', label: '' },
              rules: [
                { required: true, message: i18n.t('compute.text_212') },
              ],
            },
          ],
          zone: [
            'zone',
            {
              initialValue: { key: initPreferZone || '', label: '' },
              rules: [
                { required: true, message: i18n.t('compute.text_213') },
              ],
            },
          ],
        },
        count: [
          'count',
          {
            initialValue: initData.__count__ || initData.count || 1,
          },
        ],
        imageOS: {
          os: [
            'os',
            {
              initialValue: initData.extraData?.os || '',
              rules: [
                { required: true, message: i18n.t('compute.text_153') },
              ],
            },
          ],
          image: [
            'image',
            {
              initialValue: { key: initImage || '', label: '' },
              rules: [
                { validator: isRequired(), message: i18n.t('compute.text_214') },
              ],
            },
          ],
          imageType: [
            'imageType',
            {
              initialValue: imageTypeInitValue,
            },
          ],
        },
        specifications: [
          'specifications',
          {
            initialValue: initData.extraData?.specifications || '',
            rules: [
              { required: true, message: i18n.t('compute.text_313') },
            ],
          },
        ],
        loginConfig: {
          loginType: [
            'loginType',
            {
              initialValue: initLoginType,
            },
          ],
          keypair: [
            'loginKeypair',
            {
              initialValue: initData.keypair || '',
              rules: [
                { required: true, message: i18n.t('compute.text_203') },
              ],
            },
          ],
          password: [
            'loginPassword',
            {
              // 草稿不回填明文密码
              initialValue: (this.isInitForm && initData.password) || '',
              validateFirst: true,
              rules: [
                { required: true, message: i18n.t('compute.text_204') },
                { validator: validateForm('sshPassword') },
              ],
            },
          ],
        },
        deploy_telegraf: [
          'deploy_telegraf',
          {
            valuePropName: 'checked',
            initialValue: !(initData && initData.extraData && !initData.deploy_telegraf),
          },
        ],
        network: {
          networkType: [
            'networkType',
            {
              initialValue: initNetworkType,
            },
          ],
          networkConfig: {
            vpcs: i => [
              `vpcs[${i}]`,
              {
                validateTrigger: ['change', 'blur'],
                rules: [{
                  required: true,
                  message: i18n.t('compute.text_194'),
                }],
              },
            ],
            networks: i => [
              `networks[${i}]`,
              {
                validateTrigger: ['change', 'blur'],
                rules: [{
                  required: true,
                  message: i18n.t('compute.text_217'),
                }],
              },
            ],
            ips: (i, networkData) => [
              `networkIps[${i}]`,
              {
                validateFirst: true,
                validateTrigger: ['blur', 'change'],
                rules: [{
                  required: true,
                  message: this.$t('compute.text_218'),
                }, {
                  validator: checkIpInSegment(i, networkData),
                }],
              },
            ],
            ips6: (i, networkData) => [
              `networkIpsAddress6[${i}]`,
              {
                validateFirst: true,
                validateTrigger: ['blur', 'change'],
                rules: [
                  {
                    required: true,
                    message: this.$t('compute.complete_ipv6_address'),
                  },
                  {
                    validator: checkIpV6(i, networkData),
                  },
                ],
              },
            ],
            ipv6_mode: (i, networkData) => [
              `networkIPv6Modes[${i}]`,
              {
                initialValue: 'all',
              },
            ],
            ipv6s: (i, networkData) => [
              `networkIPv6s[${i}]`,
              {
                validateFirst: true,
                validateTrigger: ['blur', 'change'],
              },
            ],
          },
          networkSchedtag: {
            schedtags: i => [
              `networkSchedtags[${i}]`,
              {
                validateTrigger: ['change', 'blur'],
                rules: [{
                  required: true,
                  message: i18n.t('compute.text_123'),
                }],
              },
            ],
            policys: (i, networkData) => [
              `networkPolicys[${i}]`,
              {
                validateTrigger: ['blur', 'change'],
                rules: [{
                  required: true,
                  message: i18n.t('compute.text_123'),
                }],
              },
            ],
          },
        },
        schedPolicy: {
          schedPolicyType: [
            'schedPolicyType',
            {
              initialValue: initSchedPolicyType,
            },
          ],
          schedPolicyHost: [
            'schedPolicyHost',
            {
              initialValue: initData.prefer_host,
              rules: [
                { required: true, message: i18n.t('compute.text_314') },
              ],
            },
          ],
          policySchedtag: {
            schedtags: i => [
              `policySchedtagSchedtags[${i}]`,
              {
                validateTrigger: ['change', 'blur'],
                rules: [{
                  required: true,
                  message: i18n.t('compute.text_123'),
                }],
              },
            ],
            policys: (i, networkData) => [
              `policySchedtagPolicys[${i}]`,
              {
                validateTrigger: ['blur', 'change'],
                rules: [{
                  required: true,
                  message: i18n.t('compute.text_123'),
                }],
              },
            ],
          },
        },
        description: [
          'description',
          {
            initialValue: initData.description || '',
          },
        ],
        __meta__: [
          '__meta__',
          {
            initialValue: initData.__meta__ || {},
            rules: [
              { validator: validateForm('tagName') },
            ],
          },
        ],
      },
      zone: '',
      cloudregion: '',
      params: {
        zone: {},
        region: {
          usable: true,
          is_on_premise: true,
          scope: this.$store.getters.scope,
        },
        policySchedtag: {
          limit: 1024,
          'filter.0': 'resource_type.equals(hosts)',
          scope: this.$store.getters.scope,
        },
        policyHostParams: {
          enabled: 1,
          usable: true,
          is_empty: true,
          host_type: 'baremetal',
          scope: this.$store.getters.scope,
        },
        vpcParams: {
          usable: true,
          scope: this.$store.getters.scope,
          // limit: 0,
          // show_emulated: true,
          filter: 'id.equals("default")',
        },
      },
      selectedImage: {},
      specOptions: [],
      selectedSpecItem: {},
      resourceType: 'shared',
      policyHostDisabled: [],
      diskData: {},
      diskOptionsDate: [],
      chartSettings: {
        limitShowNum: 5,
        radius: 50,
        selectedMode: 'single',
        labelLine: {
          normal: {
            show: true,
          },
        },
        label: {
          position: 'inside',
        },
        itemStyle: {
          color: function (params) {
            const colorList = ['#afa3f5', '#00d488', '#3feed4', '#3bafff', '#f1bb4c', 'rgba(250,250,250,0.5)']
            if (params.data.name === i18n.t('compute.text_315')) {
              return '#e3e3e3'
            } else {
              return colorList[params.dataIndex]
            }
          },
        },
        offsetY: 100,
        dataType: function (v) {
          return v + ' G'
        },
      },
      isBonding: initBonding,
      isShowFalseIcon: false,
      // 从托管物理机新建：隐藏 OS/磁盘/密码/网络且不传相关参数
      fakeCreateFromBmImport: initFakeCreateFromBmImport,
      count: 1,
      hostData: [],
      filterHostData: [],
      isSupportIso: false,
      project_domain: '',
      projectId: '',
      domainId: '',
      osSelectImageType: imageTypeInitValue,
      wires: [],
      tagDefaultChecked: {},
    }
  },
  computed: {
    createFormDraftOptions () {
      return {
        formScope: getBaremetalCreateFormDraftScope({ type: this.cloudEnv }),
        disableWhen: () => this.shouldDisableCreateFormDraft,
      }
    },
    baremetalDraftFields () {
      return BAREMETAL_CREATE_FORM_DRAFT_FIELDS
    },
    shouldDisableCreateFormDraft () {
      if (this.isInitForm) return true
      if (this.isModifyWorkflow) return true
      if (this.isModifyShopCartOrder) return true
      if (this.$route.query.host_id) return true
      return false
    },
    ignoreLocalFormStorage () {
      return this.shouldDisableCreateFormDraft
    },
    ...mapGetters([
      'isAdminMode',
      'scope',
      'isDomainMode',
    ]),
    isFormBackfill () {
      return this.isInitForm
    },
    effectiveInitFormData () {
      return this.isInitForm ? this.initFormData : {}
    },
    schedPolicyInitSchedtags () {
      // 仅工单；普通草稿由 SchedPolicy 自管
      if (!this.isInitForm) return []
      const data = this.initFormData
      if (!data) return []
      return data.schedtags || data.extraData?.schedtags || []
    },
    workflowInitPreferHost () {
      if (!this.isInitForm) return ''
      return this.initFormData?.prefer_host || this.initFormData?.extraData?.prefer_host || ''
    },
    preserveAdvanceInitProps () {
      return this.isFormBackfill || this.canUseCreateFormDraft
    },
    routerQuery () {
      return this.$route.query
    },
    policySchedtagParams () {
      const ret = {
        limit: 1024,
        'filter.0': 'resource_type.equals(hosts)',
        scope: this.$store.getters.scope,
      }
      const zone = this.zone
      if (zone) {
        ret.zone_id = zone
      }
      return ret
    },
    imageParams () {
      return {
        status: 'active',
        details: true,
        limit: 0,
        'filter.0': 'disk_format.notin(iso,tgz)',
        scope: this.$store.getters.scope,
        is_standard: true,
      }
    },
    networkParam () {
      let ret = {
        zone: this.zone,
        usable: true,
        filter: ['server_type.notin(hostlocal, container)'],
      }
      if (this.isInstallOperationSystem) {
        if (this.$route.query.wire_id) ret.filter = `wire_id.in(${this.$route.query.wire_id})`
        ret = {
          ...ret,
          scope: this.$store.getters.scope,
          host: this.$route.query.host_id,
        }
        return ret
      } else {
        ret = {
          ...ret,
          ...this.scopeParams,
        }
      }
      if (!R.isEmpty(this.wires)) {
        ret.filter.push(`wire_id.in(${this.wires.join(',')})`)
      }
      return ret
    },
    vpcResource () {
      if (this.isInstallOperationSystem) {
        return 'vpcs'
      }
      // 区域未选时不拼空 id；有值后 OcSelect watch resource 再请求
      if (!this.cloudregion) return ''
      return `cloudregions/${this.cloudregion}/vpcs`
    },
    scopeParams () {
      if (this.isDomainMode) {
        return {
          scope: this.scope,
        }
      }
      return { project_domain: this.project_domain || this.projectId }
    },
    hasMeterService () { // 是否有计费的服务
      const { services } = this.$store.getters.userInfo
      const meterService = services.find(val => val.type === 'meter')
      if (meterService && meterService.status === true) {
        return true
      }
      return false
    },
    // 非「从托管物理机新建」时展示操作系统/硬盘/密码/网络
    showBaremetalInstallFields () {
      return !this.fakeCreateFromBmImport
    },
    isInstallOperationSystem () { // 是否是安装操作系统
      if (this.$route.query.host_id) {
        return true
      }
      return false
    },
    osSelectTypes () {
      const types = ['standard', 'customize']
      if (this.isInstallOperationSystem && this.isSupportIso) {
        types.push('iso')
      }
      if (!this.isInstallOperationSystem) {
        types.push('iso')
      }
      return types
    },
    isOpenWorkflow () {
      return this.checkWorkflowEnabled(WORKFLOW_TYPES.APPLY_MACHINE)
    },
    isOpenOrderSetWorkflow () {
      return this.checkWorkflowEnabled(WORKFLOW_TYPES.EXECUTE_RESOURCE_ORDER_SET)
    },
    isModifyWorkflow () {
      return !!this.$route.query.workflow
    },
    isModifyShopCartOrder () {
      const { workflow, order_set_id } = this.$route.query
      return !!(workflow && order_set_id)
    },
    isCheckedIso () {
      return this.osSelectImageType === 'iso'
    },
    osType () {
      const img = this.selectedImage || {}
      let os_type = _.get(img, 'info.properties.os_type') || _.get(img, 'properties.os_type') || img.os_type
      if (!os_type) {
        const os = this.form.fc?.getFieldValue?.('os')
        if (os) os_type = os
      }
      if (!os_type) return ''
      if (this.isWindows) return 'windows'
      return String(os_type).toLowerCase()
    },
    isArm () {
      const props = this.selectedImage?.info?.properties || this.selectedImage?.properties || {}
      const arch = props.os_arch || ''
      return arch === 'aarch64' || arch === 'arm64'
    },
    isShowAgent () {
      if (!this.showBaremetalInstallFields) return false
      if (this.isCheckedIso || !this.osType) return false
      if (this.isWindows) {
        return !this.isArm
      }
      return true
    },
    isWindows () {
      const img = this.selectedImage || {}
      const osType = (_.get(img, 'info.properties.os_type') || _.get(img, 'properties.os_type') || img.os_type || '').toLowerCase()
      const os = (this.form.fc?.getFieldValue?.('os') || '').toLowerCase()
      const osKey = (img.os || '').toLowerCase()
      return [osType, os, osKey].some(v => v && v.indexOf('windows') >= 0)
    },
    loginTypes () { // 主机模板隐藏手工输入密码
      const maps = R.clone(LOGIN_TYPES_MAP)
      if (this.isWindows) {
        delete maps.keypair
      }
      const loginTypes = Object.keys(maps)
      return loginTypes
    },
  },
  provide () {
    return {
      form: this.form,
      fi: this.form.fi,
      getCreateFormDraftScope: () => this.getCreateFormDraftScope(),
      canUseCreateFormFieldDraft: () => this.canRestoreCreateFormDraft,
      canRestoreCreateFormFieldDraft: () => this.canRestoreCreateFormDraft,
      canBackupCreateFormFieldDraft: () => this.canBackupCreateFormDraft,
      canBackupCreateFormFieldDraftOnSubmit: () => this.canBackupCreateFormDraftOnSubmit,
      registerCreateFormFieldDraftFlush: (fn) => this.registerCreateFormFieldDraftFlush(fn),
      readCreateFormFieldDraft: (key) => this.readCreateFormFieldDraft(key),
      writeCreateFormFieldDraft: (key, data, options) => this.writeCreateFormFieldDraft(key, data, options),
      bindCreateFormFieldDraft: (spec) => this.bindCreateFormFieldDraft(spec),
      isCreateFormFieldTouched: (key) => this.isCreateFormFieldTouched(key),
      markCreateFormFieldTouched: (key) => this.markCreateFormFieldTouched(key),
      isCreateFormFieldDraftFromLocal: (key) => this.isCreateFormFieldDraftFromLocal(key),
    }
  },
  watch: {
    isBonding (val) {
      if (!this.canUseCreateFormDraft || this.isFormBackfill) return
      if (!this.createFormDraftUserInteracted) return
      this.writeCreateFormFieldDraft(BAREMETAL_CREATE_FORM_DRAFT_FIELD.IS_BONDING, !!val)
    },
    diskOptionsDate: {
      handler (val) {
        let isDistribution = false
        let isDiff = false // 是否存在不通的raid盘
        for (var i = 0; i < this.diskOptionsDate.length; i++) {
          // 每一项是否有分配磁盘
          if (i > 0) {
            const rowsLength = this.diskOptionsDate[i].chartData.rows.length
            if ((rowsLength === 1 && this.diskOptionsDate[i].chartData.rows[0].name !== i18n.t('compute.text_315')) || (rowsLength > 1)) {
              isDistribution = true
            }
          }
          if (this.diskOptionsDate[0].diskInfo[1] !== this.diskOptionsDate[i].diskInfo[1]) {
            isDiff = true
          }
          if (isDiff && this.diskOptionsDate[0].remainder > 0 && isDistribution) {
            this.isShowFalseIcon = true
          } else {
            this.isShowFalseIcon = false
          }
        }
      },
      deep: true,
    },
    project_domain (newVal, oldVal) {
      if (this.isInstallOperationSystem) this.fetchSpec()
      this.capability(this.zone)
    },
    isShowAgent (val) {
      this.$nextTick(() => {
        if (!this.form?.fc) return
        if (!val) {
          this.form.fc.setFieldsValue({ deploy_telegraf: false })
          return
        }
        if (this.canUseCreateFormDraft) {
          const draft = this.readCreateFormFieldDraft(this.baremetalDraftFields.deployTelegraf)
          if (draft !== null && draft !== undefined) {
            this.form.fc.setFieldsValue({ deploy_telegraf: !!draft })
            return
          }
        }
        this.form.fc.setFieldsValue({ deploy_telegraf: true })
      })
    },
    fakeCreateFromBmImport (val) {
      if (!this.isInstallOperationSystem && this.canUseCreateFormDraft && !this.isFormBackfill && this.createFormDraftUserInteracted) {
        this.writeCreateFormFieldDraft(BAREMETAL_CREATE_FORM_DRAFT_FIELD.FAKE_CREATE_FROM_BM_IMPORT, !!val)
      }
      if (this.isInstallOperationSystem) return
      const hosts = this.form?.fi?.capability?.specs?.hosts
      if (!hosts || R.isEmpty(hosts)) return
      this._refreshSpecOptionsFromHosts()
    },
  },
  created () {
    this.zonesM2 = new this.$Manager('zones')
    this.serverM = new this.$Manager('servers')
    this.schedulerM = new this.$Manager('schedulers', 'v1')
    this.fetchSpec = _.debounce(this._fetchSpec, 500)
    this._baremetalDiskDraftApplied = false
    this._baremetalDiskDraftRestoring = false
    if (this.$route.query.id) {
      this.fetchSpec()
      this.hostDetail()
    }
    if (this.$route.query.zone_id) {
      this.zone = this.$route.query.zone_id
      this.capability(this.$route.query.zone_id)
    }
    if (this.scope !== 'project') {
      this.loadHostOpt()
    }
    this.bindCreateFormFieldDraft({
      key: BAREMETAL_CREATE_FORM_DRAFT_FIELD.IS_BONDING,
      kind: 'selection',
      get: () => this.isBonding,
      set: (val) => {
        this.isBonding = !!val
      },
    })
    this.bindCreateFormFieldDraft({
      key: BAREMETAL_CREATE_FORM_DRAFT_FIELD.FAKE_CREATE_FROM_BM_IMPORT,
      kind: 'selection',
      get: () => !!this.fakeCreateFromBmImport,
      set: (val) => {
        this.fakeCreateFromBmImport = !!val
      },
    })
    // 规格：selection 双写；回填在 _loadSpecificationOptions 对照 options
    this.bindCreateFormFieldDraft({
      key: BAREMETAL_CREATE_FORM_DRAFT_FIELD.SPECIFICATIONS,
      kind: 'selection',
      get: () => {
        const v = this.form?.fc?.getFieldValue?.('specifications')
        return (v === undefined || v === null || v === '') ? undefined : v
      },
    })
    // 磁盘：composite 仅 session → 同 tab 落盘/回填；跨 tab 无 local，保持不回填
    this.bindCreateFormFieldDraft({
      key: BAREMETAL_CREATE_FORM_DRAFT_FIELD.DISK,
      kind: 'composite',
      get: () => {
        if (!Array.isArray(this.diskOptionsDate) || !this.diskOptionsDate.length) return null
        try {
          return JSON.parse(JSON.stringify(this.diskOptionsDate))
        } catch (e) {
          return undefined
        }
      },
    })
    this.rememberAllCreateFormFieldDraftLocalOrigins()
    this.bindBaremetalCreateFormFcDrafts()
  },
  mounted () {
    this.initForm()
  },
  methods: {
    async getCapability (v, data) { // 可用区查询
      const params = {
        show_emulated: true,
        resource_type: this.resourceType,
        host_type: 'baremetal',
        ...this.scopeParams,
        $t: 1,
      }
      if (this.$store.getters.isAdminMode) {
        params.project_domain = data?.extraData?.domain_id
      }
      return this.zonesM2.get({ id: `${v}/capability`, params })
    },
    async initForm () {
      if (this._initFormPromise) return this._initFormPromise
      this._initFormPromise = this._runInitForm()
      try {
        await this._initFormPromise
      } finally {
        this._initFormPromise = null
      }
    },
    async _runInitForm () {
      const initData = this.isInitForm ? this.initFormData : null
      let cData = {}
      const canInit = !!(this.isInitForm && initData?.extraData)
      if (!canInit || !this.form?.fc) return
      if (this._initFormDone) return
      this._initFormDone = true
      const preferZone = (Array.isArray(initData.prefer_zones) && initData.prefer_zones[0]) ||
        initData.prefer_zone ||
        initData.prefer_zone_id
      // 尽早写入 zone，保证调度标签列表 params（zone_id）正确，避免回填后被清空
      if (preferZone) {
        this.zone = preferZone
      }
      if (initData.prefer_region) {
        this.cloudregion = initData.prefer_region
      }
      try {
        if (preferZone) {
          const { data: capabilityData } = await this.getCapability(preferZone, initData)
          this.form.fi.capability = capabilityData
          cData = capabilityData
        }
      } catch (error) {
        throw error
      }
      this.$nextTick(() => {
        const fromBmImport = !!(initData.fake_create_from_bm_import ?? initData.extraData?.fake_create_from_bm_import)
        // 从托管物理机新建：无操作系统/磁盘/网络，跳过安装相关回填
        if (fromBmImport) {
          this.fakeCreateFromBmImport = true
          if (cData?.specs?.hosts) {
            this._loadSpecificationOptions(cData.specs.hosts)
          }
          this.backfillSchedPolicyFromInitData(initData)
          if (initData.__meta__) {
            const ret = {}
            R.forEachObjIndexed((value, key) => {
              ret[key] = R.is(Array, value) ? value : [value]
            }, initData.__meta__)
            this.tagDefaultChecked = ret
          }
          return
        }
        // 初始化磁盘
        if (initData.baremetal_disk_configs && initData.baremetal_disk_configs.length) {
          let diskData = null
          if (initData.extraData?.specifications && cData?.specs?.hosts) {
            const keys = Object.keys(cData.specs.hosts)
            for (const key of keys) {
              if (key.replace(/model:.+\//, '') === initData.extraData?.specifications) {
                diskData = cData.specs.hosts[key].disk
              }
            }
          }
          if (diskData) {
            initData.baremetal_disk_configs.forEach(item => {
              const key = `${item.driver}.adapter${item.adapter}`
              const info = _.get(diskData, key) || []
              if (info.length) {
                const opt1 = `${info[0].type}:${sizestr(info[0].size, 'M', 1024)}`
                this.addDiskCallBack({
                  computeCount: item.count, // TODO
                  count: item.count,
                  start_index: item.range[0],
                  end_index: info[0].index,
                  option: [`${item.driver}:adapter${item.adapter}`, opt1, item.conf],
                })
              }
            })
          }
        }
        // 初始化网络
        if (this.$refs.networkRef && initData.nets) {
          let initNetworkType = NETWORK_OPTIONS_MAP.default.key
          if (initData.nets[0] && initData.nets[0].hasOwnProperty('exit') && !initData.nets[0].exit) {
            initNetworkType = NETWORK_OPTIONS_MAP.default.key
          } else if (initData.nets[0] && initData.nets[0].hasOwnProperty('network') && initData.extraData?.extraNets && initData.extraData?.extraNets[0] && initData.extraData?.extraNets[0].hasOwnProperty('network')) {
            initNetworkType = NETWORK_OPTIONS_MAP.manual.key
          } else if (initData.nets.length) {
            initNetworkType = NETWORK_OPTIONS_MAP.schedtag.key
          }
          this.form.fc.setFieldsValue({
            networkType: initNetworkType,
          })
          this.$refs.networkRef.change({ target: { value: initNetworkType }, name: 'default' })
          if (initNetworkType === NETWORK_OPTIONS_MAP.manual.key) {
            this.$nextTick(() => {
              if (this.$refs.networkRef.$refs.networkConfigRef) {
                this.$refs.networkRef.$refs.networkConfigRef.initData(initData.extraData.extraNets)
              }
            })
          }
          if (initNetworkType === NETWORK_OPTIONS_MAP.schedtag.key) {
            this.$nextTick(() => {
              if (this.$refs.networkRef.$refs.networkSchedtagRef) {
                this.$refs.networkRef.$refs.networkSchedtagRef.initData(initData.nets)
              }
            })
          }
        }
        // 高级配置：调度策略（指定调度标签）
        this.backfillSchedPolicyFromInitData(initData)
        // 初始化标签
        if (initData.__meta__) {
          const ret = {}
          R.forEachObjIndexed((value, key) => {
            ret[key] = R.is(Array, value) ? value : [value]
          }, initData.__meta__)
          this.tagDefaultChecked = ret
        }
      })
    },
    /**
     * 回填调度策略：等待 PolicySchedtag 挂载后再 initData（只调一次，避免反复换 key）
     */
    backfillSchedPolicyFromInitData (initData) {
      if (!initData || !this.$refs.schedPolicyRef) return
      if (initData.prefer_host) {
        this.form.fc.setFieldsValue({ schedPolicyType: 'host' })
        this.$refs.schedPolicyRef.change({ target: { value: 'host' }, name: 'default' })
        const preferHost = initData.prefer_host
        const applyHost = () => {
          if (!this.form?.fc || !preferHost) return
          this.form.fc.setFieldsValue({
            schedPolicyType: 'host',
            schedPolicyHost: preferHost,
          })
          if (this.form.fd) this.$set(this.form.fd, 'schedPolicyHost', preferHost)
        }
        applyHost()
        ;[500, 1500, 3000].forEach(ms => setTimeout(applyHost, ms))
        return
      }
      if (!initData.schedtags || !initData.schedtags.length) {
        // 兼容只写在 extraData 的草稿
        if (initData.extraData?.schedtags?.length) {
          initData.schedtags = initData.extraData.schedtags
        } else {
          return
        }
      }
      this.form.fc.setFieldsValue({ schedPolicyType: 'schedtag' })
      this.$refs.schedPolicyRef.change({ target: { value: 'schedtag' }, name: 'default' })
      let applied = false
      const tryInit = () => {
        if (applied) return true
        const ref = this.$refs.schedPolicyRef && this.$refs.schedPolicyRef.$refs.policySchedtagRef
        if (ref && ref.initData) {
          ref.initData(initData.schedtags)
          applied = true
          return true
        }
        return false
      }
      this.$nextTick(() => {
        if (tryInit()) return
        setTimeout(tryInit, 300)
        setTimeout(tryInit, 1000)
      })
    },
    vpcResourceMapper (list) {
      return list.filter(val => val.id === 'default')
    },
    // CloudregionZone 程序化 setFieldsValue 不走 onValuesChange，用 update 事件同步
    onCloudregionUpdate (item) {
      this.cloudregion = item?.id || ''
    },
    onZoneUpdate (item) {
      const zoneId = item?.id || ''
      this.zone = zoneId
      if (zoneId) this.capability(zoneId)
    },
    setSelectedImage ({ imageMsg }) {
      this.selectedImage = imageMsg || {}
      if (this.form?.fi) {
        this.$set(this.form.fi, 'imageMsg', imageMsg || {})
      }
    },
    // 过滤network数据
    networkResourceMapper (data) {
      data = data.filter((d) => d.server_type !== 'ipmi' && d.server_type !== 'pxe')
      return data
    },
    // 指定物理机改变
    hostChange (e) {
      this.hostDetail(e)
    },
    // 规格变动
    specificationChange (value) {
      const str = value.replace(/\//g, ',')
      const arr = str.split(',')
      const obj = {}
      for (var i = 0; i < arr.length; i++) {
        const arr2 = arr[i].split(':')
        obj[arr2[0]] = arr2[1]
      }
      this.selectedSpecItem = obj
      const currentSpec = this.form.fi.capability.specs.hosts[value]
      if (R.has('isolated_devices')(currentSpec)) {
        this.selectedSpecItem.isolated_devices = currentSpec.isolated_devices
      }
      this.diskData = this.form.fi.capability.specs.hosts[value].disk
      // 过滤包含此规格的物理机
      this.hostResourceMapper(this.hostData)
      // 获取此规格的包含的wire
      this.getSpecWire(value)
      // 规格变动清空历史硬盘配置（工单/草稿磁盘回填期间保留）
      if (!this.isFormBackfill && !this._baremetalDiskDraftRestoring) {
        this.diskOptionsDate = []
      }
    },
    // 获取物理机数据
    loadHostOpt () {
      const manager = new this.$Manager('hosts')
      const params = { ...this.params.policyHostParams }
      manager.list({ params })
        .then(({ data: { data = [] } }) => {
          this.hostData = data
          this.filterHostData = data
        })
        .catch((error) => {
          throw error
        })
    },
    // 如果是安装操作系统--查询物理机详情
    hostDetail (hostId) {
      const hostManager = new this.$Manager('hosts')
      hostManager.get({ id: this.$route.query.id || hostId })
        .then(({ data }) => {
          if (data.ipmi_info && data.ipmi_info.cdrom_boot) {
            this.isSupportIso = true
          } else {
            this.isSupportIso = false
          }
        })
    },
    // 如果有指定物理机的情况下过滤物理机数据
    hostResourceMapper (data) {
      this.filterHostData = data.filter((d) => R.equals(d.spec.disk, this.diskData))
    },
    // 安装操作系统下获取规格
    _fetchSpec () {
      const manager = new this.$Manager('specs')
      const params = { host_type: 'baremetal', filter: `id.equals(${this.$route.query.id})`, ...this.scopeParams }
      manager.rpc({ methodname: 'GetHostSpecs', params }).then(res => {
        const specs = res.data
        this.$set(this.form.fi.capability, 'specs', {
          hosts: specs,
        })
        if (!R.isNil(specs) && !R.isEmpty(specs)) {
          this._loadSpecificationOptions(specs)
        } else {
          this.specOptions = []
          // 清空选中规格
          this.$nextTick(() => {
            this.form.fc.setFieldsValue({ specifications: '' })
          })
        }
      })
    },
    capability (v, isIso = false) { // 可用区查询
      if (!v) return // 避免 zones//capability
      const data = {
        show_emulated: true,
        resource_type: this.resourceType,
        host_type: 'baremetal',
        ...this.scopeParams,
      }
      if (isIso) {
        data.cdrom_boot = true
      }
      // init 虚拟化平台并默认选择第一项
      this.zonesM2.get({
        id: `${v}/capability`,
        params: data,
      }).then(({ data = {} }) => {
        data.hypervisors = Array.from(new Set(data.hypervisors))
        const specs = data.specs.hosts
        // 如果是安装操作系统，只需要拿取public_network_count
        if (this.isInstallOperationSystem) {
          this.form.fi.capability = {
            ...this.form.fi.capability,
            public_network_count: data.public_network_count,
            auto_alloc_network_count: data.auto_alloc_network_count,
          }
        } else {
          this.form.fi.capability = {
            ...data,
          }
          if (!R.isNil(specs) && !R.isEmpty(specs)) {
            this._loadSpecificationOptions(specs)
          } else {
            this.specOptions = []
            // 清空选中规格
            this.$nextTick(() => {
              this.form.fc.setFieldsValue({ specifications: '' })
            })
          }
        }
      })
    },
    isImportBaremetalSpec (spec) {
      const flag = spec?.create_from_import_baremetal
      return flag === true || flag === 'true' || flag === 1
    },
    _loadSpecificationOptions (data) {
      const specs = {}
      let entries = Object.entries(data)
      entries = entries.map(item => {
        const newKey = item[0].replace(/model:.+\//, '')
        return [newKey, item[1]]
      })
      entries.forEach(item => {
        specs[item[0]] = item[1]
      })
      this.form.fi.capability.specs.hosts = specs
      this._refreshSpecOptionsFromHosts()
    },
    // 按「从托管物理机新建」过滤规格下拉；hosts 全量保留以便切换开关时重筛
    _refreshSpecOptionsFromHosts () {
      const specs = this.form.fi.capability.specs.hosts || {}
      const options = []
      for (const k in specs) {
        if (!this.isInstallOperationSystem) {
          const isImport = this.isImportBaremetalSpec(specs[k])
          if (this.fakeCreateFromBmImport ? !isImport : isImport) continue
        }
        options.push({
          text: this.__getSpecification(specs[k]),
          value: k,
        })
      }
      this.specOptions = this.__ignoreModel(options)
      if (this.specOptions && this.specOptions.length) {
        // 工单/同 tab 草稿：优先已选规格，避免被默认第一项覆盖
        let preferSpec = ''
        if (this.isFormBackfill) {
          preferSpec = this.effectiveInitFormData?.extraData?.specifications ||
            this.form.fc.getFieldValue('specifications') || ''
        } else if (this.canRestoreCreateFormDraft) {
          const draftSpec = this.readCreateFormFieldDraft(BAREMETAL_CREATE_FORM_DRAFT_FIELD.SPECIFICATIONS)
          preferSpec = draftSpec || this.form.fc.getFieldValue('specifications') || ''
        } else {
          preferSpec = this.form.fc.getFieldValue('specifications') || ''
        }
        const matched = preferSpec
          ? this.specOptions.find(o => o.value === preferSpec)
          : null
        const selectedOption = matched || this.specOptions[0]
        this.$nextTick(() => {
          this.form.fc.setFieldsValue({ specifications: selectedOption.value })
        })
        // 存储选中规格中的信息
        this.diskData = this.form.fi.capability.specs.hosts[selectedOption.value].disk
        this.hostResourceMapper(this.hostData)
        // 根据规格读取wire数据
        this.getSpecWire(selectedOption.value)
        const originalValue = selectedOption.value
        const str = selectedOption.value.replace(/\//g, ',')
        const arr = str.split(',')
        const obj = {}
        for (var i = 0; i < arr.length; i++) {
          const arr2 = arr[i].split(':')
          obj[arr2[0]] = arr2[1]
        }
        obj.value = originalValue
        this.selectedSpecItem = obj
        const currentSpec = this.form.fi.capability.specs.hosts[originalValue]
        if (R.has('isolated_devices')(currentSpec)) {
          this.selectedSpecItem.isolated_devices = currentSpec.isolated_devices
        }
        this.$nextTick(() => this.restoreBaremetalDiskDraft())
      } else {
        this.specOptions = []
        this.$nextTick(() => {
          this.form.fc.setFieldsValue({ specifications: '' })
        })
        this.diskData = {}
        this.selectedSpecItem = {}
      }
    },
    /**
     * 同 tab（session）回填磁盘配置；跨 tab（仅 local）跳过，保持不回填
     */
    restoreBaremetalDiskDraft () {
      if (this._baremetalDiskDraftApplied) return
      if (!this.canRestoreCreateFormDraft || this.isInitForm) return
      const diskKey = BAREMETAL_CREATE_FORM_DRAFT_FIELD.DISK
      // 跨 tab：不回填磁盘（与虚机数据盘策略一致）
      if (this.isCreateFormFieldDraftFromLocal(diskKey)) return
      const draft = this.readCreateFormFieldDraft(diskKey)
      if (!Array.isArray(draft) || !draft.length) return
      this._baremetalDiskDraftApplied = true
      this._baremetalDiskDraftRestoring = true
      try {
        this.diskOptionsDate = JSON.parse(JSON.stringify(draft))
      } catch (e) {
        this.diskOptionsDate = draft
      }
      this.$nextTick(() => {
        this._baremetalDiskDraftRestoring = false
      })
    },
    __getSpecification (spec) {
      const cpu = spec.cpu
      const mem = sizestr(spec.mem, 'M', 1024)
      // 按类型和容量归并磁盘信息
      const disksObj = {}
      _.forEach(spec.disk, function (adapters, driver) {
        _.forEach(adapters, function (disks, adapter) {
          _.forEach(disks, function (disk) {
            disksObj[disk.type] = disksObj[disk.type] || {}
            disksObj[disk.type][disk.size] = disksObj[disk.type][disk.size] || 0
            disksObj[disk.type][disk.size] += disk.count
          })
        })
      })
      // disk string
      let disks = ''
      _.forEach(disksObj, function (caps, d) {
        disks += '_' + d
        const sizes = []
        _.forEach(caps, function (num, cap) {
          sizes.push(sizestr(cap, 'M', 1024) + 'x' + num)
        })
        disks += sizes.join('_')
      })
      // isolated_devices 根据 model 去重并添加count字段
      if (spec.isolated_devices && spec.isolated_devices.length > 0) {
        const gpuList = R.clone(spec.isolated_devices)
        for (let i = 0; i < gpuList.length; i++) {
          gpuList[i].count = 1
          for (let j = i + 1; j < gpuList.length; j++) {
            if (gpuList[i].model === gpuList[j].model) {
              gpuList[i].count++
              gpuList.splice(j, 1)
            }
          }
        }
        // gpu string
        let gpuString = '_'
        gpuList.map(item => {
          gpuString += `${item.model}X${item.count}、`
        })
        gpuString = gpuString.substr(0, gpuString.length - 1)
        return `${cpu}C${mem}${disks}${gpuString}`
      }
      return `${cpu}C${mem}${disks}`
    },
    __ignoreModel (options) {
      options = options.map(item => {
        return {
          text: item.text,
          value: item.value.replace(/model:.+\//, ''),
        }
      })
      return this.uniqueArr(options, 'value')
    },
    uniqueArr (arr, field) {
      if (field) {
        const obj = {}
        arr.forEach(item => {
          if (!obj[item[field]]) {
            obj[item[field]] = item
          }
        })
        const newArr = Object.values(obj)
        return Array.from(new Set(newArr))
      } else {
        return Array.from(new Set(arr))
      }
    },
    // 添加硬盘配置
    addDisk () {
      this.createDialog('BaremetalCreateDiskDialog', {
        title: i18n.t('compute.perform_create'),
        list: this.list,
        diskData: this.diskData,
        diskOptionsDate: this.diskOptionsDate,
        updateData: (data) => {
          this.addDiskCallBack(data)
        },
      })
    },
    _isNoneRaid (raidOpt) {
      return raidOpt === 'none'
    },
    // 添加硬盘配置后的回调
    addDiskCallBack (data) {
      let arr = []
      // data.option format: `["HPSARaid:adapter0", "HDD:279G", "raid10"]`
      data.option.forEach(item => {
        arr = arr.concat(item.split(':'))
      })
      // arr format: `["HPSARaid", "adapter0", "HDD", "279G", "raid10"]`
      const raidOpt = data.option[2]
      const raidType = arr[0]
      const adapter = arr[1]
      const diskType = arr[2]
      const diskSize = arr[3]

      let range = []
      let k = data.start_index
      if (this._isNoneRaid(raidOpt)) {
        range = [data.start_index]
      } else {
        while (k < data.start_index + data.count) {
          range.push(k)
          k++
        }
      }

      let sizeNumber = 0
      let n = 0
      if (diskSize.substr(diskSize.length - 1, 1) === 'T') {
        n = Number(diskSize.substr(0, diskSize.length - 1)) * 1024
      } else {
        n = Number(diskSize.substr(0, diskSize.length - 1))
      }
      if (this._isNoneRaid(raidOpt)) {
        sizeNumber = n
      } else {
        sizeNumber = this.raidUtil(n, raidOpt, data.count)
      }
      const option = {
        title: diskSize + ' ' + diskType + ' X ' + `${raidOpt === 'none' ? 1 : data.count}`,
        size: sizestr(sizeNumber, 'G', 1024),
        unitSize: sizestr(n, 'G', 1024),
        chartData: {
          columns: ['name', 'size'],
          rows: [],
        },
        diskInfo: [raidType, adapter, raidOpt],
        count: this._isNoneRaid(raidOpt) ? 1 : data.count,
        type: diskType,
        range,
      }
      if (this.diskOptionsDate.length === 0) {
        const defaultSize = 30
        const imageDiskSize = this.selectedImage.min_disk / 1024
        if (imageDiskSize >= defaultSize) {
          sizeNumber = sizeNumber - imageDiskSize
          option.chartData.rows.push({ name: i18n.t('compute.text_316'), size: imageDiskSize })
        } else {
          sizeNumber = sizeNumber - defaultSize
          option.chartData.rows.push({ name: '/', size: defaultSize })
        }
      }
      option.remainder = sizeNumber
      option.chartData.rows.push({ name: i18n.t('compute.text_315'), size: sizeNumber })
      this.diskOptionsDate.push(option)
      data.computeCount--
      if (this._isNoneRaid(raidOpt) && data.computeCount > 0) {
        data.start_index += 1
        this.addDiskCallBack(data)
      }
    },
    handleDiskItemRemove (idx) {
      this.diskOptionsDate.splice(idx, 1)
    },
    chartFun (idx) {
      return {
        click: (e, index) => this.handleChartEvents(e, idx),
      }
    },
    handleChartEvents (e, idx) {
      const selectedArea = this.diskOptionsDate[idx].chartData.rows.filter(item => item.name === e.name)
      let nameArr = []
      this.diskOptionsDate.forEach(item => {
        nameArr = nameArr.concat(item.chartData.rows)
      })
      nameArr = nameArr.filter(item => item.name !== i18n.t('compute.text_315'))
      this.createDialog('DiskOptionsUpdateDialog', {
        title: e.name === i18n.t('compute.text_315') ? i18n.t('compute.text_317') : i18n.t('compute.text_318'),
        list: this.list,
        item: this.diskOptionsDate[idx],
        nameArr,
        selectedArea: selectedArea[0],
        updateData: (values) => {
          const updateItem = this.diskOptionsDate[idx].chartData.rows
          if (e.name === i18n.t('compute.text_315')) {
            // 创建新分区
            updateItem.unshift({ name: values.name, size: values.size, format: values.format })
            if (values.size === this.diskOptionsDate[idx].remainder || values.method === 'autoextend') {
              this.diskOptionsDate[idx].remainder = 0
              updateItem.pop()
              return
            }
            this.diskOptionsDate[idx].remainder = this.diskOptionsDate[idx].remainder - values.size
            updateItem[updateItem.length - 1].size = updateItem[updateItem.length - 1].size - values.size
          } else {
            // 更新分区
            let oldSize = 0
            updateItem.forEach(item => {
              if (item.name === e.name) {
                item.name = values.name
                oldSize = item.size
                item.size = values.size
              }
            })
            // 如何剩余比更新的大
            if (this.diskOptionsDate[idx].remainder > values.size) {
              updateItem[updateItem.length - 1].size = updateItem[updateItem.length - 1].size + oldSize - values.size
              this.diskOptionsDate[idx].remainder = this.diskOptionsDate[idx].remainder + oldSize - values.size
              if (updateItem[updateItem.length - 1].name === i18n.t('compute.text_315')) {
                updateItem[updateItem.length - 1].size = this.diskOptionsDate[idx].remainder
              } else {
                updateItem.push({ name: i18n.t('compute.text_315'), size: this.diskOptionsDate[idx].remainder })
              }
            } else {
              if (values.method === 'autoextend') {
                this.diskOptionsDate[idx].remainder = 0
                updateItem.pop()
                return
              }
              this.diskOptionsDate[idx].remainder = (oldSize - values.size) + this.diskOptionsDate[idx].remainder
              if (this.diskOptionsDate[idx].remainder === 0) return
              if (updateItem[updateItem.length - 1].name === i18n.t('compute.text_315')) {
                updateItem[updateItem.length - 1].size = this.diskOptionsDate[idx].remainder
              } else {
                updateItem.push({ name: i18n.t('compute.text_315'), size: this.diskOptionsDate[idx].remainder })
              }
            }
          }
        },
      })
    },
    /**
     * 从表单 / PolicySchedtag 组件收集调度标签
     */
    collectSchedtagsForDraft (values = {}) {
      const schedtags = []
      const pushItem = (idVal, strategyVal) => {
        const id = typeof idVal === 'object' ? (idVal?.key || idVal?.id) : idVal
        if (!id) return
        const strategy = typeof strategyVal === 'object' ? (strategyVal?.key || strategyVal?.id) : strategyVal
        schedtags.push({ id, strategy })
      }
      if (values.policySchedtagSchedtags && typeof values.policySchedtagSchedtags === 'object') {
        Object.keys(values.policySchedtagSchedtags).forEach(key => {
          pushItem(values.policySchedtagSchedtags[key], values.policySchedtagPolicys?.[key])
        })
      } else {
        Object.keys(values).forEach(k => {
          const m = /^policySchedtagSchedtags\[(.+)\]$/.exec(k)
          if (!m || !values[k]) return
          pushItem(values[k], values[`policySchedtagPolicys[${m[1]}]`])
        })
      }
      if (!schedtags.length) {
        const list = this.$refs.schedPolicyRef?.$refs?.policySchedtagRef?.schedtagPolicyList
        if (Array.isArray(list)) {
          list.forEach(item => {
            if (item?.schedtag) pushItem(item.schedtag, item.policy)
          })
        }
      }
      return schedtags
    },
    validateForm () {
      return new Promise((resolve, reject) => {
        this.form.fc.validateFields((err, values) => {
          if (!err) {
            resolve(values)
          } else {
            reject(err)
          }
        })
      })
    },
    // raid计算大小公式
    raidUtil (n, raid, m) {
      let size = 0
      switch (raid) {
        case 'raid0':
          size = n * m
          break
        case 'raid1':
          size = n * m / m
          break
        case 'raid5':
          size = n * (m - 1)
          break
        case 'raid10':
          size = n * m / 2
          break
      }
      return size
    },
    async handleConfirm (e, action = 'submit') {
      if (e && e.preventDefault) e.preventDefault()
      const diskConfigs = []
      const values = await this.validateForm()
      const disks = []
      const nets = []
      const fromBmImport = !!this.fakeCreateFromBmImport
      const extraData = {
        formType: this.cloudEnv,
        __resource_type__: 'baremetal',
        domain_id: values.domain?.key || this.$store.getters.userInfo.projectDomainId,
        specifications: values.specifications,
        extraNets: [],
        isBonding: this.isBonding,
      }
      if (!fromBmImport) {
        extraData.image_type = values.imageType
        extraData.os = values.os
        extraData.image = values.image && values.image.key
        extraData.loginType = values.loginType
      } else {
        extraData.fake_create_from_bm_import = true
      }
      // 判断数据盘是否合法（从托管物理机新建不校验磁盘）
      if (!fromBmImport && this.diskOptionsDate.length > 0) {
        if (this.isShowFalseIcon) {
          this.$message.error(i18n.t('compute.text_319'))
          throw new Error(i18n.t('compute.text_319'))
        }
        // 将系统盘放置首位
        const systemDisk = this.diskOptionsDate[0].chartData.rows.pop()
        this.diskOptionsDate[0].chartData.rows.unshift(systemDisk)
        for (var i = 0; i < this.diskOptionsDate.length; i++) {
          const rows = this.diskOptionsDate[i].chartData.rows
          const adapter = Number(this.diskOptionsDate[i].diskInfo[1].charAt(this.diskOptionsDate[i].diskInfo[1].length - 1))
          const configOption = {
            conf: this.diskOptionsDate[i].diskInfo[2],
            driver: this.diskOptionsDate[i].diskInfo[0],
            count: this.diskOptionsDate[i].count,
            range: this.diskOptionsDate[i].range,
            adapter,
            type: this.diskOptionsDate[i].type === 'HDD' ? 'rotate' : 'ssd',
          }
          diskConfigs.push(configOption)
          for (var j = 0; j < rows.length; j++) {
            let option = {
              size: rows[j].size * 1024,
              fs: rows[j].format,
              mountpoint: rows[j].name,
            }
            if (i === 0 && j === 0) {
              // 判断是否是iso导入
              if (values.imageType === 'iso') {
                option = {
                  size: rows[j].size * 1024,
                }
              } else {
                option = {
                  size: rows[j].size * 1024,
                  image_id: values.image.key,
                }
              }
            }
            if (j === rows.length - 1) {
              option.size = -1
              if (!rows[j].format) {
                Reflect.deleteProperty(option, 'fs')
              }
              if (rows[j].name === i18n.t('compute.text_315')) {
                Reflect.deleteProperty(option, 'mountpoint')
              }
            }
            disks.push(option)
          }
        }
        // 根据adapter排序diskConfigs
        diskConfigs.sort((a, b) => { return a.adapter - b.adapter })
      }
      if (!fromBmImport) {
        if (values.networks) {
          const networks = values.networks
          for (const key in networks) {
            const option = {
              network: networks[key],
            }
            if (!R.isNil(values.networkIps) && !R.isEmpty(values.networkIps)) {
              option.address = values.networkIps[key]
            }
            if (values.networkIPv6s && values.networkIPv6s[key]) {
              option.require_ipv6 = true
            }
            if (values.networkIpsAddress6 && values.networkIpsAddress6[key]) {
              const ipv6Last = values.networkIpsAddress6[key]
              const target = this.form.fi.networkList.filter(item => item.key === key)
              const ipv6First = getIpv6Start(target[0]?.network?.guest_ip6_start)
              option.address6 = ipv6First + ipv6Last
            }
            if (values.networkIPv6Modes && values.networkIPv6Modes[key] === 'only' && option.require_ipv6) {
              option.strict_ipv6 = true
            }
            // 是否启用bonding
            if (this.isBonding) {
              option.require_teaming = true
              if (this.isInstallOperationSystem) option.private = false
              nets.push(option)
              if (values.vpcs && values.vpcs[key]) {
                const extraOption = { ...option, vpc: values.vpcs[key] }
                extraData.extraNets.push(extraOption)
              } else {
                extraData.extraNets.push(option)
              }
            } else {
              nets.push(option)
              if (values.vpcs && values.vpcs[key]) {
                const extraOption = { ...option, vpc: values.vpcs[key] }
                extraData.extraNets.push(extraOption)
              } else {
                extraData.extraNets.push(option)
              }
            }
          }
        } else if (values.networkSchedtags) {
          R.forEachObjIndexed((value, key) => {
            const obj = {
              id: value,
            }
            if (this.isBonding) {
              obj.require_teaming = true
            }
            const strategy = values.networkPolicys[key]
            if (strategy) {
              obj.strategy = strategy
            }
            nets.push({
              schedtags: [obj],
            })
          }, values.networkSchedtags)
        } else {
          // 是否启用bonding
          if (this.isBonding) {
            nets.push({ exit: false, require_teaming: true })
          } else {
            nets.push({ exit: false })
          }
        }
      }
      // 判断是否是安装操作系统
      const params = {
        project_id: this.projectId?.key,
        count: values.count,
        vmem_size: Number(this.selectedSpecItem.mem.substr(0, this.selectedSpecItem.mem.length - 1)),
        vcpu_count: Number(this.selectedSpecItem.cpu),
        generate_name: values.name,
        hypervisor: 'baremetal',
        provider: this.cloudEnv === 'private' ? 'Cloudpods' : 'OneCloud',
        auto_start: true,
        vdi: 'vnc',
        prefer_host: this.isInstallOperationSystem ? this.$route.query.id : values.schedPolicyHost,
        description: values.description,
        prefer_region: values.cloudregion ? values.cloudregion.key : this.$route.query.region_id,
        prefer_zone: values.zone ? values.zone.key : this.$route.query.zone_id,
        __meta__: values.__meta__,
      }
      if (fromBmImport) {
        params.fake_create_from_bm_import = true
      } else {
        params.disks = disks
        params.baremetal_disk_configs = diskConfigs
        params.nets = nets
      }
      if (values.policySchedtagSchedtags) {
        const schedtags = []
        for (const key in values.policySchedtagSchedtags) {
          if (values.policySchedtagSchedtags[key]) {
            schedtags.push({
              id: values.policySchedtagSchedtags[key],
              strategy: values.policySchedtagPolicys[key],
            })
          }
        }
        params.schedtags = schedtags
        extraData.schedtags = schedtags
      } else {
        const schedtags = this.collectSchedtagsForDraft(values)
        if (schedtags.length) {
          params.schedtags = schedtags
          extraData.schedtags = schedtags
        }
      }
      if (!fromBmImport) {
        if (values.loginPassword) params.password = values.loginPassword
        if (values.loginKeypair) params.keypair = values.loginKeypair.key
        if (values.loginType === 'image') params.reset_password = false
        // 判断是否是iso导入
        if (values.imageType === 'iso' && values.image && values.image.key) {
          params.cdrom = values.image.key
        }
        if (this.isShowAgent && values.deploy_telegraf) {
          params.deploy_telegraf = true
        }
      }
      if (this.selectedSpecItem.isolated_devices) params.isolated_devices = this.selectedSpecItem.isolated_devices
      if (this.isInstallOperationSystem) {
        // Reflect.deleteProperty(params, 'project_id')
        this.createBaremetal(params)
      } else if (action === 'addCart') {
        const workflowParams = {
          ...params,
          extraData,
        }
        await this.checkCreateData(workflowParams)
        await this.checkForecast(workflowParams)
        const shopCart = this.buildShopCartParameter(workflowParams)
        this.$message.success(this.$t('common.success'))
        this.$store.commit('shopcart/ADD_SHOP_CART', shopCart)
        this.flushCreateFormFieldDrafts()
      } else if (this.isModifyShopCartOrder || this.isOpenWorkflow || this.isModifyWorkflow) {
        const workflowParams = {
          ...params,
          extraData,
        }
        await this.checkCreateData(workflowParams)
        await this.checkForecast(workflowParams)
        const variables = {
          process_definition_key: WORKFLOW_TYPES.APPLY_MACHINE,
          initiator: this.$store.getters.userInfo.id,
          'server-create-paramter': JSON.stringify(workflowParams),
          project: this.projectId?.key,
          project_domain: this.domainId?.key || this.$store.getters.userInfo.projectDomainId,
        }
        await this.doCreateWorkflow(variables, workflowParams)
      } else if (this.isOpenOrderSetWorkflow) {
        const workflowParams = {
          ...params,
          extraData,
        }
        await this.doCreateOrderSetWorkflow(workflowParams)
      } else { // 创建裸金属
        this.doForecast(params)
      }
    },
    buildShopCartParameter (workflowParams) {
      const { count, ...parameter } = workflowParams
      const shopCart = {
        action: 'create',
        auto_execute: true,
        count: count || 1,
        resource: 'servers',
        user_id: this.$store.getters.userInfo.id,
        parameter,
        project: this.projectId?.key || this.$store.getters.userInfo.projectId,
        project_domain: this.domainId?.label || this.domainId?.key || this.$store.getters.userInfo.projectDomain,
      }
      return shopCart
    },
    async checkCreateData (data) {
      return new this.$Manager('servers').create({ data: { ...data, dry_run: true } })
    },
    async checkForecast (params) {
      const res = await this.schedulerM.rpc({ methodname: 'DoForecast', params })
      if (res.data.can_create) {
        return params
      }
      this.errors = this.getForecastErrors(res.data)
      throw this.errors
    },
    async addShopCart () {
      if (this.isInstallOperationSystem || this.addingToCart) return
      this.addingToCart = true
      try {
        await this.handleConfirm(null, 'addCart')
      } catch (error) {
        throw error
      } finally {
        this.addingToCart = false
      }
    },
    async doCreateOrderSetWorkflow (workflowParams) {
      this.submiting = true
      try {
        await this.checkCreateData(workflowParams)
        await this.checkForecast(workflowParams)
        const { displayname, name } = this.$store.getters.userInfo
        const shopCart = this.buildShopCartParameter(workflowParams)
        const orderSetRes = await new this.$Manager('resource_order_sets').create({
          data: {
            auto_execute: false,
            name: this.$t('common.shopcart_workflow_name', [displayname || name, this.$moment().format('YYYY-MM-DD'), uuid()]),
            parameters: [shopCart],
          },
        })
        const variables = {
          process_definition_key: WORKFLOW_TYPES.EXECUTE_RESOURCE_ORDER_SET,
          initiator: this.$store.getters.userInfo.id,
          ids: orderSetRes.data.id,
          parameter: '{}',
          project: shopCart.project,
          project_domain: shopCart.project_domain,
        }
        await new this.$Manager('process-instances', 'v1').create({ data: { variables } })
        this.$message.success(i18n.t('compute.text_320', [workflowParams.generate_name]))
        this.$router.push('/workflow')
      } catch (error) {
        throw error
      } finally {
        this.submiting = false
      }
    },
    // 创建/修改工单
    async doCreateWorkflow (variables, params) {
      const { workflow = '', order_set_id = '', order_set_idx = '' } = this.$route.query
      this.submiting = true
      try {
        if (order_set_id && workflow) {
          const idx = Number(order_set_idx)
          const res = await new this.$Manager('resource_order_sets').get({ id: order_set_id })
          const existing = res.data?.parameters?.[idx]
          if (!existing) {
            this.$message.error(this.$t('common.failed'))
            throw new Error('resource order set item not found')
          }
          const { count, ...parameter } = params
          const parameters = [...res.data.parameters]
          parameters[idx] = {
            ...existing,
            count: count || existing.count || 1,
            parameter,
          }
          await new this.$Manager('resource_order_sets').update({ id: order_set_id, data: { parameters } })
          this.$message.success(this.$t('common.success'))
          this.$router.push('/workflow')
          return
        }
        if (workflow) {
          await new this.$Manager('historic-process-instances', 'v1')
            .update({ id: `${workflow}/variables`, data: { variables } })
          this.$message.success(i18n.t('compute.text_320', [params.name || params.generate_name]))
          this.$router.push('/workflow')
          return
        }
        await new this.$Manager('process-instances', 'v1')
          .create({ data: { variables } })
        this.$message.success(i18n.t('compute.text_320', [params.name || params.generate_name]))
        this.$router.push('/workflow')
      } catch (error) {
        throw error
      } finally {
        this.submiting = false
      }
    },
    doForecast (params) {
      this.submiting = true
      this.schedulerM.rpc({ methodname: 'DoForecast', params })
        .then(res => {
          if (res.data.can_create) {
            this.createBaremetal(params)
          } else {
            this.errors = this.getForecastErrors(res.data)
            this.submiting = false
          }
        })
        .catch(err => {
          this.$message.error(i18n.t('compute.text_321', [err]))
          this.submiting = false
        })
    },
    // 创建裸金属
    createBaremetal (data) {
      const { count } = data
      const onSuccess = () => {
        this.submiting = false
        this.flushCreateFormFieldDrafts()
        this.$message.success(i18n.t('compute.text_322'))
        if (this.isInstallOperationSystem) {
          this.$router.push('/physicalmachine')
        } else {
          this.$router.push('/baremetal')
        }
      }
      if (count > 1) {
        this.serverM.batchCreate({ data, count })
          .then(res => {
            onSuccess()
          })
          .catch(() => {
            this.submiting = false
          })
      } else {
        this.serverM.create({ data })
          .then(res => {
            onSuccess()
          })
          .catch(() => {
            this.submiting = false
          })
      }
    },
    getForecastErrors (data) {
      const errors = []
      if (data.filtered_candidates && data.filtered_candidates.length > 0) {
        for (let i = 0, len = data.filtered_candidates.length; i < len; i++) {
          const item = data.filtered_candidates[i]
          let message = `${i18n.t('dictionary.physicalmachine')}【${item.name}】`
          const filterMapItem = FORECAST_FILTERS_MAP[item.filter_name]
          if (filterMapItem) {
            message += filterMapItem
          } else {
            message += this.$t('compute.text_1325', [item.filter_name])
          }
          errors.push({
            message,
            children: item.reasons,
          })
        }
      } else {
        errors.push({
          message: i18n.t('compute.text_227'),
        })
      }
      return {
        errors,
        allow_count: data.allow_count,
        req_count: data.req_count,
        not_allow_reasons: data.not_allow_reasons,
      }
    },
    getSpecWire (currentSpec) {
      const manager = new this.$Manager('specs')
      const params = { host_type: 'baremetal', kind: 'hosts', key: currentSpec, ...this.scopeParams }
      manager.rpc({ methodname: 'GetObjects', params }).then(res => {
        const hosts = res.data || []
        this.wires = []
        for (const host of hosts) {
          let nicInfos = host.nic_info || []
          nicInfos = nicInfos.filter(item => !['ipmi', 'pxe'].includes(item.nic_type) && item.wire_id)
          const wireIds = nicInfos.map(item => item.wire_id)
          const newWireIds = Array.from(new Set(wireIds))
          this.wires = newWireIds
        }
      })
    },
    handleCancel () {
      this.$router.push({ name: 'Baremetal' })
    },
    bindBaremetalCreateFormFcDrafts () {
      this._baremetalCreateFormFcDraftMap = Object.create(null)
      ;(BAREMETAL_CREATE_FORM_DRAFT_FC_BINDINGS || []).forEach((item) => {
        if (!item?.key || !item.formField) return
        this._baremetalCreateFormFcDraftMap[item.formField] = item.key
        this.bindFormFcFieldDraft(item.key, { formField: item.formField })
      })
    },
    syncBaremetalCreateFormFcDrafts (newField) {
      if (!this.canUseCreateFormDraft || !newField || typeof newField !== 'object') return
      // 仅用户交互后落盘，避免程序化 setFieldsValue 污染草稿
      if (!this.createFormDraftUserInteracted) return
      const map = this._baremetalCreateFormFcDraftMap || {}
      Object.keys(newField).forEach((formField) => {
        const draftKey = map[formField]
        if (!draftKey) return
        this.writeCreateFormFieldDraft(draftKey, newField[formField])
      })
    },
  },
}
