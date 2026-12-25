<template>
  <div class="resource-playground">
    <div class="resource-playground__kinds">
      <a-radio-group v-model="activeKind" size="small" button-style="solid" class="playground-kind-switch">
        <a-radio-button
          v-for="k in allKinds"
          :key="k"
          :value="k"
          :disabled="!availableKinds.includes(k)">
          {{ kindLabel(k) }}
        </a-radio-button>
      </a-radio-group>
    </div>

    <div v-if="activeKind === 'chat'" class="resource-playground__chat">
      <ai-chat
        :key="chatKey"
        mode="chatTest"
        :data="data"
        :res-id="resId"
        :initial-virtual-key-id="initialVirtualKeyId"
        :initial-virtual-key="initialVirtualKey"
        :initial-chat-model="initialModel" />
    </div>

    <div v-else class="resource-playground__body">
      <playground-toolbar
        :key="`toolbar-${activeKind}`"
        locked
        :kind="activeKind"
        :locked-target="data"
        :locked-target-type="targetType"
        :initial-model="initialModel"
        :initial-virtual-key-id="initialVirtualKeyId"
        @change="onToolbarChange" />
      <embedding-panel
        v-if="activeKind === 'embedding'"
        :selection="selection" />
      <rerank-panel
        v-else-if="activeKind === 'rerank'"
        :selection="selection" />
      <tts-panel
        v-else-if="activeKind === 'tts'"
        :selection="selection" />
      <stt-panel
        v-else-if="activeKind === 'stt'"
        :selection="selection" />
      <image-panel
        v-else-if="activeKind === 'image'"
        :selection="selection" />
    </div>
  </div>
</template>

<script>
import AiChat from '@Ai/sections/Chat'
import { categoriesMatchKind } from '@Ai/utils/playgroundTargets'
import PlaygroundToolbar from './PlaygroundToolbar'
import EmbeddingPanel from './EmbeddingPanel'
import RerankPanel from './RerankPanel'
import TtsPanel from './TtsPanel'
import SttPanel from './SttPanel'
import ImagePanel from './ImagePanel'

const ALL_KINDS = ['chat', 'embedding', 'rerank', 'tts', 'stt', 'image']

export default {
  name: 'ResourcePlayground',
  components: {
    AiChat,
    PlaygroundToolbar,
    EmbeddingPanel,
    RerankPanel,
    TtsPanel,
    SttPanel,
    ImagePanel,
  },
  props: {
    data: {
      type: Object,
      required: true,
    },
    resId: {
      type: String,
      required: true,
    },
    /** 'deployment' | 'routing' — how openaiBase / models are resolved. */
    targetType: {
      type: String,
      default: 'deployment',
      validator: v => ['deployment', 'routing'].includes(v),
    },
    initialKind: {
      type: String,
      default: '',
    },
    initialVirtualKeyId: {
      type: String,
      default: '',
    },
    initialVirtualKey: {
      type: String,
      default: '',
    },
    initialModel: {
      type: String,
      default: '',
    },
  },
  data () {
    return {
      allKinds: ALL_KINDS,
      activeKind: 'chat',
      selection: null,
    }
  },
  computed: {
    availableKinds () {
      const cats = this.data?.categories
      const kinds = ALL_KINDS.filter(k => categoriesMatchKind(cats, k))
      return kinds.length ? kinds : ['chat']
    },
    chatKey () {
      return `${this.targetType}:${this.resId}`
    },
  },
  watch: {
    availableKinds: {
      immediate: true,
      handler (kinds) {
        this.ensureActiveKind(kinds)
      },
    },
    initialKind (val) {
      this.ensureActiveKind(this.availableKinds, val)
    },
  },
  methods: {
    kindLabel (kind) {
      return this.$t(`aice.aiproxy.playground.kind.${kind}`)
    },
    ensureActiveKind (kinds, preferred) {
      const list = Array.isArray(kinds) && kinds.length ? kinds : ['chat']
      const want = String(preferred || this.initialKind || this.activeKind || '').trim()
      if (want && list.includes(want)) {
        this.activeKind = want
        return
      }
      if (!list.includes(this.activeKind)) {
        this.activeKind = list[0]
      }
    },
    onToolbarChange (selection) {
      this.selection = selection
    },
  },
}
</script>

<style lang="less" scoped>
@import '~@/styles/less/theme.less';

.resource-playground {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;

  &__kinds {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    margin-bottom: 10px;
  }

  &__chat {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;

    > .mcp-chat-container {
      flex: 1;
      min-height: 0;
      height: auto;
    }
  }

  &__body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding-right: 2px;
  }
}

.playground-kind-switch {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;

  /deep/ .ant-radio-button-wrapper {
    height: 30px;
    line-height: 28px;
    padding: 0 14px;
    border: 1px solid transparent;
    border-radius: 6px !important;
    background: transparent;
    color: rgba(0, 0, 0, 0.65);
    font-size: 13px;
    transition: all 0.2s;

    &:not(:first-child)::before {
      display: none;
    }

    &:hover {
      color: @primary-color;
      background: #f5f7fa;
    }
  }

  /deep/ .ant-radio-button-wrapper-checked:not(.ant-radio-button-wrapper-disabled) {
    color: @primary-color;
    background: #eef5ff;
    border-color: transparent;
    box-shadow: none;
    font-weight: 500;

    &::before {
      display: none;
    }

    &:hover {
      color: @primary-color;
      background: #e6f0ff;
    }
  }

  /deep/ .ant-radio-button-wrapper-disabled {
    color: rgba(0, 0, 0, 0.25);
    background: transparent;
  }
}
</style>
