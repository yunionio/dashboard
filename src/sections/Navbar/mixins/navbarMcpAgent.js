import { hasPermission } from '@/utils/auth'
import {
  isGlobalMcpAgentConfigured,
  refreshGlobalMcpAgentInStore,
} from '@/utils/globalMcpAgent'
import WindowsMixin from '@/mixins/windows'
import { isCE } from '@/utils/utils'
import { openAiproxyAgentSetupDialog } from '@Ai/constants/aiproxyStackDialog'

/**
 * Navbar：全局默认 MCP Agent（配置弹窗 + 右侧 Drawer 对话）
 */
export default {
  mixins: [WindowsMixin],
  data () {
    return {
      mcpAgentDrawerVisible: false,
      mcpAgentDrawerData: null,
    }
  },
  computed: {
    enableAi () {
      if (!this.permission || !this.scopeResource) return false
      return hasPermission({ key: 'mcp_agents_list' }) && !isCE() && !this.$store.getters.isSysCE
    },
    shouldFetchMcpAgents () {
      return !!(process.env.VUE_APP_IS_PRIVATE && !this.$store.getters.isSysCE && this.enableAi && this.showMenuMap?.ai)
    },
  },
  watch: {
    shouldFetchMcpAgents: {
      handler (val) {
        if (val) {
          this.refreshGlobalMcpAgent()
        }
      },
      immediate: true,
    },
  },
  created () {
    if (typeof this.$bus !== 'undefined' && this.$bus) {
      this.$bus.$on('default-mcp-agent-updated', this.refreshGlobalMcpAgent)
    }
  },
  beforeDestroy () {
    if (typeof this.$bus !== 'undefined' && this.$bus) {
      this.$bus.$off('default-mcp-agent-updated', this.refreshGlobalMcpAgent)
    }
  },
  methods: {
    refreshGlobalMcpAgent () {
      return refreshGlobalMcpAgentInStore(this)
    },
    openNavbarAgentSetupDialog (agentData) {
      if (!this.$store.getters.isAdminMode) {
        this.$message.warning(this.$t('ai.mcp.agent_config_admin_only'))
        return
      }
      openAiproxyAgentSetupDialog(this, {
        agentData: agentData || null,
        navbarSetup: true,
        onSuccess: () => this.handleOpenAI({ skipSetup: true }),
      })
    },
    async handleOpenAI ({ skipSetup = false } = {}) {
      if (!skipSetup && this.mcpAgentDrawerVisible) {
        this.closeMcpAgentChatDrawer()
        return
      }
      const agentData = await this.refreshGlobalMcpAgent()
      if (!skipSetup && !isGlobalMcpAgentConfigured(agentData)) {
        this.openNavbarAgentSetupDialog(agentData)
        return
      }
      if (!agentData?.id) {
        if (!skipSetup) {
          this.openNavbarAgentSetupDialog(null)
          return
        }
        return
      }
      this.openMcpAgentChatDrawer(agentData)
    },
    openMcpAgentChatDrawer (agentData) {
      this.mcpAgentDrawerData = agentData
      this.mcpAgentDrawerVisible = true
    },
    closeMcpAgentChatDrawer () {
      this.mcpAgentDrawerVisible = false
    },
    onMcpAgentChatDrawerAfterClose () {
      if (!this.mcpAgentDrawerVisible) {
        this.mcpAgentDrawerData = null
      }
    },
    openMcpAgentConfigFromDrawer () {
      if (!this.$store.getters.isAdminMode) {
        this.$message.warning(this.$t('ai.mcp.agent_config_admin_only'))
        return
      }
      const row = this.mcpAgentDrawerData
      if (!row?.id) return
      openAiproxyAgentSetupDialog(this, {
        agentData: row,
        onSuccess: async () => {
          const next = await this.refreshGlobalMcpAgent()
          if (next?.id) {
            this.mcpAgentDrawerData = next
          }
        },
      })
    },
  },
}
