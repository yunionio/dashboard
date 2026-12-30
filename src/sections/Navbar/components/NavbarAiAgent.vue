<template>
  <div
    v-if="showIcon"
    class="navbar-item-icon ai-icon-wrap"
    :class="itemClass">
    <a-tooltip :title="$t('navbar.button.ai')" placement="right">
      <div
        class="trigger d-flex align-items-center justify-content-center h-100"
        @click.stop="handleOpenAI">
        <icon type="ai" style="font-size: 22px;" class="ai-icon" />
      </div>
    </a-tooltip>
    <mcp-agent-chat-drawer
      :visible="mcpAgentDrawerVisible"
      :agent-data="mcpAgentDrawerData"
      @close="closeMcpAgentChatDrawer"
      @after-close="onMcpAgentChatDrawerAfterClose"
      @config="openMcpAgentConfigFromDrawer" />
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import McpAgentChatDrawer from '@Ai/sections/McpAgentChatDrawer'
import navbarMcpAgentMixin from '../mixins/navbarMcpAgent'

export default {
  name: 'NavbarAiAgent',
  components: {
    McpAgentChatDrawer,
  },
  mixins: [navbarMcpAgentMixin],
  props: {
    showMenuMap: {
      type: Object,
      required: true,
    },
  },
  computed: {
    ...mapGetters(['permission', 'scopeResource', 'globalMcpAgentConfigured']),
    itemClass () {
      return this.globalMcpAgentConfigured
        ? 'ai-icon-wrap--ready primary-color'
        : 'ai-icon-wrap--idle primary-color-hover'
    },
    showIcon () {
      return !!(this.enableAi && this.showMenuMap.ai)
    },
  },
}
</script>

<style lang="less" scoped>
.trigger {
  cursor: pointer;
  width: 100%;
  height: 100%;
}

.ai-icon-wrap {
  cursor: pointer;

  .ai-icon {
    transform-origin: center center;
  }

  &--ready .ai-icon {
    animation: ai-icon-pulse 1.5s ease-in-out infinite;
  }

  &--ready:hover .ai-icon {
    animation: ai-icon-pulse 0.8s ease-in-out infinite;
  }

  &--idle .ai-icon {
    animation: none;
  }
}

@keyframes ai-icon-pulse {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.85;
    transform: scale(1.1);
  }
}
</style>
