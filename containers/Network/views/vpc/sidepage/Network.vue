<template>
  <network-list
    :hidden-columns="['brand', 'region', 'account', 'tenant']"
    :hidden-filter-options="['vpc']"
    :id="id"
    :getParams="getParams"
    :cloud-env="cloudEnv"
    :create-query="createQuery" />
</template>

<script>
import NetworkList from '@Network/views/network/components/List'

export default {
  name: 'NetworkListForVpcSidepage',
  components: {
    NetworkList,
  },
  props: {
    id: String,
    getParams: [Function, Object],
    data: {
      type: Object,
      default: () => ({}),
    },
  },
  computed: {
    cloudEnv () {
      return this.data.cloud_env
    },
    createQuery () {
      const vpc = this.data || {}
      const query = {
        vpc: vpc.id,
        domain: vpc.domain_id,
        project: vpc.tenant_id || vpc.project_id,
        cloudregion: vpc.region_id || vpc.cloudregion_id,
        provider: vpc.provider || vpc.brand,
        type: vpc.cloud_env === 'onpremise' ? 'idc' : vpc.cloud_env,
      }
      if (vpc.zone_id) {
        query.zone = vpc.zone_id
      }
      Object.keys(query).forEach(key => {
        if (query[key] === undefined || query[key] === null || query[key] === '') {
          delete query[key]
        }
      })
      return query
    },
  },
}
</script>
