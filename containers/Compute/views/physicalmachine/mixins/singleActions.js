import { mapGetters } from 'vuex'
import qs from 'qs'
import { SMART_SSH_FORM_DECORATORS } from '@Compute/constants'
import expectStatus from '@/constants/expectStatus'
import { getDomainChangeOwnerAction, getSetPublicAction, getEnabledSwitchActions } from '@/utils/common/tableActions'
import i18n from '@/locales'
import { canIpmiProbe } from '../utils/status'
import { jnlpConsole, getServerSshPort } from '../../../utils/webconsole'
import { hostNoIpmiTip } from '../../../utils/ipmi'
// import { Base64 } from 'js-base64'
export default {
  destroyed () {
    this.manager = null
  },
  computed: {
    ...mapGetters(['userInfo', 'auth', 'common']),
    enableMFA () {
      return this.userInfo.enable_mfa && this.auth.auth.system_totp_on
    },
    enableWaterMark () {
      const { globalConfig = {} } = this.common
      const { enable_watermark = true } = globalConfig
      return enable_watermark
    },
  },
  created () {
    this.webconsoleManager = new this.$Manager('webconsole', 'v1')
    this.singleActions = [
      {
        label: i18n.t('compute.text_567'),
        permission: 'hosts_perform_login_info',
        actions: obj => {
          const ret = []
          let ips = (obj.server_ips || '').split(',').filter(item => !!item)
          if (obj.access_ip) {
            ips = [obj.access_ip, ...ips]
          }
          const buildSshParams = (ip, extra = {}) => ({
            id: 'ssh',
            action: obj.id,
            data: {
              id: obj.id,
              ip,
              type: 'host',
              ...extra,
            },
          })
          const openWebConsole = async (params) => {
            const reqParams = { ...params, data: { ...params.data } }
            if (reqParams.data.port == null) {
              const sshParams = (await getServerSshPort(new this.$Manager('hosts'), params.action))
              reqParams.data.port = sshParams.port || 22
              reqParams.data.username = sshParams.username || ''
              if (reqParams.data.username) {
                reqParams.data.keep_username = true
              }
            }
            this.webconsoleManager.performAction(reqParams).then(({ data }) => {
              const connectParams = qs.parse(data.connect_params)
              // 验证账号密码
              if (connectParams.is_need_login === 'true') {
                this.createDialog('SshAuthDialog', {
                  manager: this.webconsoleManager,
                  params: reqParams,
                  errorMsg: connectParams.login_error_message,
                  data: { name: obj.name, ip: params.data?.ip },
                  success: (data) => {
                    this.openWebConsole(obj, data, 'ws')
                  },
                })
                return
              }
              // 无需验证账号密码
              this.openWebConsole(obj, data, 'ws')
            })
          }
          const actionGenerator = ip => {
            return (_) => {
              const success = () => {
                openWebConsole(buildSshParams(ip))
              }
              if (this.enableMFA) {
                this.createDialog('SecretVertifyDialog', {
                  success,
                })
              } else {
                success()
              }
            }
          }
          Array.from(new Set(ips)).forEach(ip => {
            const meta = () => ({ validate: true })
            ret.push({
              label: `SSH ${ip}`,
              action: actionGenerator(ip),
              meta,
              render: (obj, params, h) => {
                let styleObj = {
                  padding: '0 10px',
                  fontSize: '12px',
                }
                const isRunning = obj.status === 'running'
                if (!isRunning) {
                  styleObj = {
                    ...styleObj,
                    cursor: 'not-allowed',
                    color: 'rgba(0, 0, 0, 0.25)',
                  }
                }
                const sshConnectHandle = () => {
                  const success = () => {
                    openWebConsole(buildSshParams(ip))
                  }
                  if (this.enableMFA) {
                    this.createDialog('SecretVertifyDialog', {
                      success,
                    })
                  } else {
                    success()
                  }
                }
                const sshSettingInfoHandle = () => {
                  this.createDialog('SmartFormDialog', {
                    title: i18n.t('compute.custom_ssh_connect', ['SSH']),
                    data: [obj],
                    callback: async (data) => {
                      openWebConsole(buildSshParams(ip, {
                        port: data.port,
                        username: data.username,
                        password: data.password,
                      }))
                    },
                    decorators: SMART_SSH_FORM_DECORATORS,
                  })
                }
                return <a-tooltip placement="left" title={!isRunning ? i18n.t('compute.text_1282') : ''}>
                  <span style={styleObj} class='d-flex justify-content-between align-items-center'>
                    <span onClick={isRunning ? sshConnectHandle : () => { }}>{`SSH ${ip}`}</span>
                    {
                      isRunning ? <span>
                        <a-tooltip title={i18n.t('compute.custom_ssh_connect', ['SSH'])}>
                          <a-icon class="ml-2" type="edit" onClick={isRunning ? sshSettingInfoHandle : () => { }} />
                        </a-tooltip>
                      </span> : null
                    }
                  </span>
                </a-tooltip>
              },
            })
          })
          const jnlpAction = {
            ...jnlpConsole(new this.$Manager('hosts', 'v2'), obj, this.createDialog, {
              webconsoleManager: this.webconsoleManager,
              openWebConsole: this.openWebConsole,
            }),
            permission: 'server_get_jnlp',
          }
          ret.push({
            ...jnlpAction,
            meta: () => { return { validate: true } },
          })
          return ret
        },
      },
      {
        label: i18n.t('compute.text_352'),
        actions: (obj) => {
          const noIpmi = hostNoIpmiTip(obj)
          return [
            ...getEnabledSwitchActions(Object.assign({}, this, { resource: 'physicalmachine' }), obj, ['hosts_perform_enable', 'hosts_perform_disable'], { resourceName: this.$t('dictionary.physicalmachine') }).map(item => ({
              ...item,
              meta: (rowItem) => noIpmi || item.meta(rowItem),
            })),
            {
              label: i18n.t('compute.text_541'),
              permission: 'hosts_perform_set_schedtag',
              action: () => {
                this.createDialog('HostsAdjustLabelDialog', {
                  data: [obj],
                  columns: this.columns,
                  name: this.$t('dictionary.physicalmachine'),
                })
              },
              meta: () => noIpmi || { validate: true },
            },
            {
              label: i18n.t('compute.perform_sync_status'),
              permission: 'hosts_perform_syncstatus',
              action: () => {
                this.onManager('performAction', {
                  id: obj.id,
                  steadyStatus: Object.values(expectStatus.host).flat(),
                  managerArgs: {
                    action: 'syncstatus',
                  },
                })
              },
              meta: () => {
                return {
                  validate: true,
                }
              },
            },
            getDomainChangeOwnerAction(this, {
              name: this.$t('dictionary.physicalmachine'),
              resource: 'hosts',
            }, {
              permission: 'hosts_perform_change_owner',
            }),
            getSetPublicAction(this, {
              name: this.$t('dictionary.physicalmachine'),
              scope: 'domain',
              resource: 'hosts',
            }, {
              permission: 'hosts_perform_public',
            }),
            {
              label: i18n.t('compute.text_299'),
              permission: 'server_create',
              action: () => {
                if (obj.is_import) {
                  this.createDialog('CreateFromImportBaremetal', {
                    data: [obj],
                    columns: this.columns,
                    onManager: this.onManager,
                  })
                  return
                }
                let wire_id = ''
                if (obj.nic_info) {
                  const arr = obj.nic_info.filter(item => {
                    return item.nic_type !== 'ipmi' && item.wire_id
                  })
                  arr.map(item => {
                    wire_id += `${item.wire_id},`
                  })
                  wire_id = wire_id.substr(0, wire_id.length - 1)
                }
                this.$router.push({
                  path: '/baremetal/create',
                  query: {
                    id: obj.id,
                    type: 'baremetal',
                    zone_id: obj.zone_id,
                    host_id: obj.id,
                    region_id: obj.cloudregion_id,
                    domain_id: obj.domain_id,
                    wire_id,
                    cloud_env: obj.cloud_env || 'onpremise',
                  },
                })
              },
              meta: () => {
                if (noIpmi) return noIpmi
                if (obj.is_import) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.tooltip.check_fake_baremetal_server'),
                  }
                }
                if (!obj.is_baremetal) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.host_is_not_baremetal'),
                  }
                }
                if (obj.host_type !== 'baremetal') {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.host_is_not_baremetal'),
                  }
                }
                if (obj.server_id) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.host_is_occupied'),
                  }
                }
                if (!obj.enabled) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.text_851'),
                  }
                }
                if (['running', 'ready'].indexOf(obj.status) < 0) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.text_852'),
                  }
                }
                return {
                  validate: true,
                  tooltip: i18n.t('compute.text_298'),
                }
              },
            },
            {
              label: i18n.t('compute.text_828'),
              permission: 'hosts_perform_convert_hypervisor',
              action: () => {
                this.createDialog('HostsConvertDialog', {
                  data: [obj],
                  columns: this.columns,
                  onManager: this.onManager,
                  refresh: this.refresh,
                })
              },
              meta: () => {
                if (noIpmi) return noIpmi
                if (!obj.is_baremetal && obj.host_type !== 'baremetal') {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.tooltip.only_baremetal'),
                  }
                }
                if (obj.server_id) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.tooltip.host_already_assigned'),
                  }
                }
                if (!obj.enabled) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.text_851'),
                  }
                }
                if (['running', 'ready'].indexOf(obj.status) < 0) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.text_852'),
                  }
                }
                if (obj.spec && !obj.spec.disk) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.host_convert'),
                  }
                }
                return {
                  validate: true,
                }
              },
            },
            {
              label: i18n.t('compute.host_oob_set'),
              permission: 'hosts_update',
              action: () => {
                this.createDialog('HostSetOobDialog', {
                  data: [obj],
                  columns: this.columns,
                  refresh: this.refresh,
                })
              },
              meta: () => ({ validate: true }),
            },
            {
              label: i18n.t('compute.host_ipmi_probe'),
              permission: 'hosts_perform_ipmi_probe',
              action: () => {
                this.onManager('performAction', {
                  id: obj.id,
                  steadyStatus: Object.values(expectStatus.host).flat(),
                  managerArgs: {
                    action: 'ipmi-probe',
                  },
                })
              },
              meta: () => { return { validate: canIpmiProbe(obj) } },
            },
            {
              label: i18n.t('compute.host_prepare'),
              permission: 'hosts_perform_prepare',
              action: () => {
                this.onManager('performAction', {
                  id: obj.id,
                  steadyStatus: Object.values(expectStatus.host).flat(),
                  managerArgs: {
                    action: 'prepare',
                  },
                })
              },
              meta: () => {
                if (noIpmi) return noIpmi
                return {
                  validate: !!obj.can_prepare,
                  tooltip: obj.can_prepare ? null : i18n.t('compute.tooltip.cannot_prepare'),
                }
              },
            },
            {
              label: i18n.t('compute.text_272'),
              permission: 'hosts_perform_start',
              action: () => {
                this.onManager('performAction', {
                  id: obj.id,
                  steadyStatus: Object.values(expectStatus.host).flat(),
                  managerArgs: {
                    action: 'start',
                  },
                })
              },
              meta: () => {
                if (noIpmi) return noIpmi
                if (obj.server_id && obj.host_type === 'baremetal') {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.tooltip.host_already_assigned'),
                  }
                }
                return {
                  validate: obj.status === 'ready',
                  tooltip: obj.status === 'ready' ? null : i18n.t('compute.text_823'),
                }
              },
            },
            {
              label: i18n.t('compute.text_273'),
              permission: 'hosts_perform_stop',
              action: () => {
                this.onManager('performAction', {
                  id: obj.id,
                  steadyStatus: Object.values(expectStatus.host).flat(),
                  managerArgs: {
                    action: 'stop',
                  },
                })
              },
              meta: () => {
                if (noIpmi) return noIpmi
                if (!obj.is_baremetal) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.tooltip.only_baremetal'),
                  }
                }
                if (obj.server_id && obj.host_type === 'baremetal') {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.tooltip.host_already_assigned'),
                  }
                }
                if (obj.status !== 'running') {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.text_824'),
                  }
                }
                return {
                  validate: true,
                }
              },
            },
            {
              label: i18n.t('compute.text_550'),
              permission: 'hosts_perform_maintenance',
              action: () => {
                this.onManager('performAction', {
                  id: obj.id,
                  steadyStatus: Object.values(expectStatus.host).flat(),
                  managerArgs: {
                    action: 'maintenance',
                  },
                })
              },
              meta: () => {
                if (noIpmi) return noIpmi
                if (!obj.is_baremetal) {
                  return {
                    validate: false,
                  }
                }
                if (!obj.server_id) {
                  return {
                    validate: false,
                  }
                }
                if (obj.is_maintenance) {
                  return {
                    validate: false,
                  }
                }
                if (['running', 'ready'].indexOf(obj.status) < 0) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.text_853'),
                  }
                }
                return {
                  validate: true,
                }
              },
            },
            {
              label: i18n.t('compute.text_559'),
              permission: 'hosts_perform_unmaintenance',
              action: () => {
                this.onManager('performAction', {
                  id: obj.id,
                  steadyStatus: Object.values(expectStatus.host).flat(),
                  managerArgs: {
                    action: 'unmaintenance',
                  },
                })
              },
              meta: () => {
                if (noIpmi) return noIpmi
                if (!obj.is_baremetal) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.tooltip.only_baremetal'),
                  }
                }
                if (!obj.server_id && !obj.server) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.tooltip.host_guest_unassigned'),
                  }
                }
                if (!obj.is_maintenance) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.tooltip.need_maintenance'),
                  }
                }
                if (['running', 'ready'].indexOf(obj.status) < 0) {
                  return {
                    validate: false,
                    tooltip: i18n.t('compute.text_853'),
                  }
                }
                return {
                  validate: true,
                }
              },
            },
            {
              label: i18n.t('compute.perform_delete'),
              permission: 'hosts_delete',
              action: () => {
                this.createDialog('DeleteResDialog', {
                  name: this.$t('dictionary.physicalmachine'),
                  vm: this,
                  data: [obj],
                  columns: this.columns,
                  onManager: this.onManager,
                  title: i18n.t('compute.perform_delete'),
                })
              },
              meta: () => {
                return {
                  validate: this.$getDeleteResult(obj).validate,
                  tooltip: this.$getDeleteResult(obj).validate ? '' : i18n.t('compute.text_854'),
                }
              },
            },
          ]
        },
      },
    ]
  },
  methods: {
    openWebConsole (obj, data, protocol) {
      this.$openWebConsole(data)
    },
  },
}
