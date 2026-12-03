<template>
  <div>
    <div class="mb-2 d-flex align-items-center">
      <a-button class="mr-2" :disabled="loading" @click="loadArtifacts">
        <a-icon type="sync" :spin="loading" />
      </a-button>
      <a-tooltip :title="batchDownloadTooltip">
        <span class="d-inline-block">
          <a-button
            type="primary"
            :disabled="!selectedRecords.length || downloading"
            :loading="downloading"
            @click="downloadSelected">
            {{ $t('aice.llm_eval.download_selected') }}
          </a-button>
        </span>
      </a-tooltip>
    </div>
    <vxe-grid
      ref="grid"
      resizable
      stripe
      row-id="path"
      :data="items"
      :columns="columns"
      :checkbox-config="{ highlight: true }"
      :max-height="600"
      @checkbox-change="handleCheckboxChange"
      @checkbox-all="handleCheckboxChange">
      <template v-slot:empty>
        <loader :loading="loading" />
      </template>
    </vxe-grid>
  </div>
</template>

<script>
import { getCopyWithContentTableColumn } from '@/utils/common/tableColumn'
import { downloadEvalArtifact, listEvalArtifacts } from '../utils/artifacts'

export default {
  name: 'LlmEvalArtifacts',
  props: {
    data: {
      type: Object,
      required: true,
    },
  },
  data () {
    return {
      loading: false,
      downloading: false,
      items: [],
      selectedRecords: [],
    }
  },
  computed: {
    batchDownloadTooltip () {
      return this.selectedRecords.length ? '' : this.$t('aice.llm_eval.download_selected_tip')
    },
    columns () {
      return [
        {
          type: 'checkbox',
          width: 44,
          align: 'center',
          showHeaderOverflow: false,
          resizable: false,
        },
        getCopyWithContentTableColumn({
          field: 'filename',
          title: this.$t('aice.llm_eval.artifact_filename'),
          sortable: true,
          minWidth: 180,
          message: (row) => row.filename || (row.path && row.path.split('/').pop()) || '-',
        }),
        getCopyWithContentTableColumn({
          field: 'path',
          title: this.$t('aice.llm_eval.artifact_path'),
          sortable: true,
          minWidth: 260,
          message: (row) => row.path || row.filename || '-',
        }),
        {
          field: 'category',
          title: this.$t('aice.llm_eval.artifact_category'),
          width: 120,
          formatter: ({ row }) => this.formatCategory(row.category),
        },
        {
          field: '_action',
          title: this.$t('table.title._action'),
          width: 100,
          slots: {
            default: ({ row }) => {
              return [
                <a-button type="link" size="small" onClick={() => this.downloadArtifact(row)}>
                  {this.$t('aice.llm_eval.download')}
                </a-button>,
              ]
            },
          },
        },
      ]
    },
  },
  watch: {
    'data.id': {
      immediate: true,
      handler (id) {
        if (id) this.loadArtifacts()
      },
    },
  },
  methods: {
    formatCategory (category) {
      if (!category) return '-'
      const key = `aice.llm_eval.artifact_category.${category}`
      return this.$te(key) ? this.$t(key) : category
    },
    handleCheckboxChange () {
      const records = this.$refs.grid?.getCheckboxRecords?.() || []
      this.selectedRecords = records
    },
    resolveDownloadKey (item) {
      const path = item?.path || item?.filename
      if (!path) return ''
      if (['log', 'spec', 'target-snapshot'].includes(path)) return path
      if (path === 'evalscope.log') return 'log'
      if (path === 'spec.json') return 'spec'
      if (path === 'target_snapshot.json') return 'target-snapshot'
      return path
    },
    async loadArtifacts () {
      if (!this.data?.id) return
      this.loading = true
      this.selectedRecords = []
      try {
        const result = await listEvalArtifacts(this, this.data.id)
        this.items = result.artifacts || []
      } catch (e) {
        this.items = []
      } finally {
        this.loading = false
      }
    },
    async downloadArtifact (item) {
      const key = this.resolveDownloadKey(item)
      if (!key) return
      try {
        await downloadEvalArtifact(this, this.data.id, key)
      } catch (e) {
        // downloadEvalArtifact already toasts
      }
    },
    async downloadSelected () {
      if (!this.selectedRecords.length || this.downloading) return
      this.downloading = true
      try {
        for (const item of this.selectedRecords) {
          await this.downloadArtifact(item)
        }
      } finally {
        this.downloading = false
      }
    },
  },
}
</script>
