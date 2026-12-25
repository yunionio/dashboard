<template>
  <div>
    <div v-if="isEmpty" class="virtual-key-empty-state">
      <a-empty :description="$t('aice.aiproxy.virtual_key_empty_hint')">
        <a-button type="primary" @click="createVirtualKey">{{ $t('common.create') }}</a-button>
      </a-empty>
    </div>
    <page-list
      v-else
      :list="list"
      :columns="columns"
      :group-actions="groupActions"
      :single-actions="singleActions" />
  </div>
</template>

<script>
import WindowsMixin from '@/mixins/windows'
import ListMixin from '@/mixins/list'
import { getAiproxyBatchEnabledActions } from '@Ai/utils/aiproxyEnabledActions'
import SingleActionsMixin from '../mixins/singleActions'
import ColumnsMixin from '../mixins/columns'

export default {
  name: 'AiVirtualKeyList',
  mixins: [WindowsMixin, ListMixin, ColumnsMixin, SingleActionsMixin],
  props: { id: String, getParams: { type: Object, default: () => ({}) } },
  data () {
    return {
      emptyLoaded: false,
      list: this.$list.createList(this, {
        id: this.id,
        resource: 'ai_virtual_keys',
        getParams: this.getParam,
        filterOptions: {
          name: { label: this.$t('common.name'), filter: true, formatter: val => `name.contains(${val})` },
        },
      }),
      groupActions: [
        {
          label: this.$t('common.create'),
          permission: 'ai_virtual_keys_create',
          action: () => this.$router.push({ name: 'AiVirtualKeyCreate' }),
          meta: () => ({ buttonType: 'primary', validate: true }),
        },
        {
          label: this.$t('common.batchAction'),
          requireListSelect: true,
          actions: () => [
            ...getAiproxyBatchEnabledActions(this, 'ai_virtual_keys', this.$t('aice.aiproxy.virtual_key')),
            {
              label: this.$t('table.action.delete'),
              permission: 'ai_virtual_keys_delete',
              requireListSelect: true,
              action: () => {
                this.createDialog('DeleteResDialog', {
                  vm: this,
                  data: this.list.selectedItems,
                  columns: this.columns,
                  title: this.$t('table.action.delete'),
                  name: this.$t('aice.aiproxy.virtual_key'),
                  onManager: this.onManager,
                })
              },
              meta: () => this.$getDeleteResult(this.list.selectedItems),
            },
          ],
        },
      ],
    }
  },
  computed: {
    isEmpty () {
      return this.emptyLoaded && !this.list.loading && this.list.total === 0
    },
  },
  created () {
    this.initSidePageTab('detail')
    this.list.fetchData().then(() => {
      this.emptyLoaded = true
      this.$nextTick(() => {
        const id = this.$route.query.id
        if (id) {
          this.handleOpenSidepage({ id })
        }
      })
    })
  },
  methods: {
    createVirtualKey () {
      this.$router.push({ name: 'AiVirtualKeyCreate' })
    },
    getParam () {
      return {
        ...this.getParams,
        details: true,
        scope: this.$store.getters.scope,
      }
    },
  },
}
</script>

<style lang="less" scoped>
.virtual-key-empty-state {
  padding: 48px 16px;
}
</style>
