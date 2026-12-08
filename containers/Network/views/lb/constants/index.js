import i18n from '@/locales'
export const surpportLb = ['onecloud', 'aliyun', 'qcloud', 'huawei', 'aws', 'openstack', 'azure', 'google']

export const CHARGE_TYPE = {
  postpaid: i18n.t('network.text_256'),
  prepaid: i18n.t('network.text_257'),
  bandwidth: i18n.t('network.text_194'),
  traffic: i18n.t('network.text_193'),
}

// Aliyun create-time instance types (传统型 CLB / 网络型 NLB)
export const LB_ALIYUN_INSTANCE_TYPES = [
  { key: 'clb', label: i18n.t('network.lb.aliyun.instance_type.clb') },
  { key: 'Network', label: i18n.t('network.lb.aliyun.instance_type.nlb') },
]

export const LB_SPEC = {
  aliyun: [
    ...LB_ALIYUN_INSTANCE_TYPES,
    // legacy synced performance tiers (display only)
    { key: '', label: i18n.t('network.lb.aliyun.instance_type.clb') },
    { key: 'slb.s1.small', label: i18n.t('network.text_260') },
    { key: 'slb.s2.small', label: i18n.t('network.text_261') },
    { key: 'slb.s2.medium', label: i18n.t('network.text_262') },
    { key: 'slb.s3.small', label: i18n.t('network.text_263') },
    { key: 'slb.s3.medium', label: i18n.t('network.text_264') },
    { key: 'slb.s3.large', label: i18n.t('network.text_265') },
  ],
  aws: [
    { key: 'application', label: i18n.t('network.text_266') },
    { key: 'network', label: i18n.t('network.text_267') },
  ],
  google: [
    { key: 'regional_http_lb', label: i18n.t('network.lb.google.spec.regional_http_lb') },
    { key: 'regional_udp', label: i18n.t('network.lb.google.spec.regional_udp') },
    { key: 'regional_tcp', label: i18n.t('network.lb.google.spec.regional_tcp') },
  ],
}
