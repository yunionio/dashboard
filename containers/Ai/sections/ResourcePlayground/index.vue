<template>
  <div class="resource-playground">
    <div v-if="activeKind === 'chat'" class="resource-playground__chat">
      <ai-chat
        :key="chatKey"
        mode="chatTest"
        chat-test-layout="playground"
        :data="data"
        :res-id="resId"
        :playground-kinds="allKinds"
        :playground-kind="activeKind"
        :available-playground-kinds="availableKinds"
        :initial-virtual-key-id="initialVirtualKeyId"
        :initial-virtual-key="initialVirtualKey"
        :initial-chat-model="initialModel"
        :target-type="targetType"
        @update:playgroundKind="onKindChange" />
    </div>

    <div
      v-else
      class="resource-playground__body"
      :class="{ 'resource-playground__body--fill': activeKind !== 'chat' }">
      <playground-toolbar
        :key="`toolbar-${activeKind}`"
        locked
        show-scenario-select
        :kind="activeKind"
        :all-kinds="allKinds"
        :available-kinds="availableKinds"
        :locked-target="data"
        :locked-target-type="targetType"
        :initial-model="initialModel"
        :initial-virtual-key-id="initialVirtualKeyId"
        @update:kind="onKindChange"
        @change="onToolbarChange">
        <template #actions>
          <playground-view-code
            button-class="playground-toolbar__view-code"
            :snippets="kindCodeSnippets" />
        </template>
      </playground-toolbar>
      <embedding-panel
        v-if="activeKind === 'embedding'"
        :selection="selection"
        @code-snippets-change="onKindCodeSnippetsChange" />
      <rerank-panel
        v-else-if="activeKind === 'rerank'"
        :selection="selection"
        @code-snippets-change="onKindCodeSnippetsChange" />
      <tts-panel
        v-else-if="activeKind === 'tts'"
        :selection="selection"
        @code-snippets-change="onKindCodeSnippetsChange" />
      <stt-panel
        v-else-if="activeKind === 'stt'"
        :selection="selection"
        @code-snippets-change="onKindCodeSnippetsChange" />
      <image-panel
        v-else-if="activeKind === 'image'"
        :selection="selection"
        @code-snippets-change="onKindCodeSnippetsChange" />
    </div>
  </div>
</template>

<script>
import AiChat from '@Ai/sections/Chat'
import { categoriesMatchKind } from '@Ai/utils/playgroundTargets'
import PlaygroundToolbar from './PlaygroundToolbar'
import PlaygroundViewCode from './PlaygroundViewCode.vue'
import EmbeddingPanel from './EmbeddingPanel'
import RerankPanel from './RerankPanel'
import TtsPanel from './TtsPanel'
import SttPanel from './SttPanel'
import ImagePanel from './ImagePanel'

const ALL_KINDS = ['chat', 'embedding', 'rerank', 'tts', 'stt', 'image']

/** QA：试验场全场景可切换；测完后改回 false 恢复按能力分类禁用 */
const PLAYGROUND_UNLOCK_ALL_SCENARIOS_FOR_QA = false

export default {
  name: 'ResourcePlayground',
  components: {
    AiChat,
    PlaygroundToolbar,
    PlaygroundViewCode,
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
      kindCodeSnippets: { curl: '', python: '', node: '' },
    }
  },
  computed: {
    availableKinds () {
      if (PLAYGROUND_UNLOCK_ALL_SCENARIOS_FOR_QA) {
        return ALL_KINDS
      }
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
    onKindChange (kind) {
      const next = String(kind || '').trim()
      if (!next || !this.availableKinds.includes(next)) return
      this.activeKind = next
      this.kindCodeSnippets = { curl: '', python: '', node: '' }
    },
    onToolbarChange (selection) {
      this.selection = selection
    },
    onKindCodeSnippetsChange (snippets) {
      this.kindCodeSnippets = snippets || { curl: '', python: '', node: '' }
    },
  },
}
</script>

<style lang="less" scoped>
.resource-playground {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;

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

    &--fill {
      display: flex;
      flex-direction: column;
      overflow: hidden;

      > .playground-toolbar {
        flex-shrink: 0;
      }

      .playground-rerank,
      .playground-kind {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
      }
    }
  }
}
</style>
