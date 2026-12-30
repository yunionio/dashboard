<template>
  <div class="mcp-agent-chat-drawer-host">
    <a-drawer
      v-if="visible || agentData"
      :wrap-class-name="drawerWrapClassName"
      :visible="visible"
      :mask="false"
      :mask-closable="false"
      :closable="false"
      :destroy-on-close="false"
      :z-index="drawerZIndex"
      :width="panelWidth"
      :drawer-style="drawerContentWrapperStyle"
      :wrap-style="drawerWrapStyle"
      placement="right"
      @close="emitClose"
      @afterVisibleChange="onDrawerVisibleChange">
      <div v-if="agentData && agentData.id" class="mcp-agent-chat-panel">
        <div
          class="mcp-agent-chat-resize-handle"
          title="拖动调整宽度"
          @mousedown.prevent.stop="onResizeStart" />
        <div class="mcp-agent-chat-panel-header">
          <div class="mcp-agent-chat-panel-name">{{ agentDisplayName }}</div>
          <a-icon type="close" class="mcp-agent-chat-close" @click.stop="emitClose" />
        </div>
        <div class="mcp-agent-chat-panel-body">
          <ai-chat
            :key="agentData.id"
            mode="mcpResource"
            show-mcp-composer-config
            :data="agentData"
            :res-id="agentData.id"
            @config="$emit('config')" />
        </div>
      </div>
    </a-drawer>
  </div>
</template>

<script>
import { mapState } from 'vuex'
import AiChat from '@Ai/sections/Chat'

/** 与 BaseSidePage `.side-page-wrap` 一致（无实测时的兜底） */
const DEFAULT_SIDEPAGE_LEFT = 500
const NAVBAR_HEIGHT = 60
const PANEL_WIDTH_RATIO = 0.5
const MIN_PANEL_WIDTH = 320
/** 与 `scope/layouts/Sidebar/Menu.vue` `.level-2-wrap` 一致 */
const L2_MENU_WIDTH = 160
/** 高于顶栏 Navbar（99），避免被导航 stacking context 挡住 */
const DRAWER_Z_INDEX = 100

export default {
  name: 'McpAgentChatDrawer',
  components: {
    AiChat,
  },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    agentData: {
      type: Object,
      default: null,
    },
  },
  data () {
    return {
      panelWidthPx: null,
      measuredContentLeft: null,
      measuredL2Width: null,
      measuredWrapAvailable: null,
      layoutSyncRaf: null,
      drawerWrapResizeObserver: null,
      resizing: false,
      resizeStartX: 0,
      resizeStartWidth: 0,
      appPageResizeObserver: null,
    }
  },
  computed: {
    ...mapState('sidePage', {
      sidepageLeft: state => state.sidepageLeft,
    }),
    ...mapState('common', {
      cloudShellHeight: state => state.openCloudShell ? state.cloudShellHeight : 0,
    }),
    ...mapState('setting', {
      l2MenuVisible: state => state.l2MenuVisible,
    }),
    l2OccupiedWidth () {
      if (this.measuredL2Width != null) return this.measuredL2Width
      return this.l2MenuVisible ? L2_MENU_WIDTH : 0
    },
    viewportMaxPanelWidth () {
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1920
      return Math.max(vw - this.l2OccupiedWidth, MIN_PANEL_WIDTH)
    },
    sidepageOpen () {
      return this.$store.getters['sidePage/isSidepageOpen']
    },
    panelInsetLeft () {
      const fromStore = this.sidepageLeft
      if (this.sidepageOpen && fromStore && fromStore > 0) return fromStore
      if (this.measuredContentLeft != null) return this.measuredContentLeft
      return DEFAULT_SIDEPAGE_LEFT
    },
    contentAreaInsetStyle () {
      const bottom = this.cloudShellHeight || 0
      return {
        top: `${NAVBAR_HEIGHT}px`,
        left: `${this.panelInsetLeft}px`,
        right: 0,
        bottom: `${bottom}px`,
      }
    },
    drawerZIndex () {
      return DRAWER_Z_INDEX
    },
    drawerWrapStyle () {
      return {
        position: 'fixed',
        zIndex: DRAWER_Z_INDEX,
        overflow: 'hidden',
        pointerEvents: 'none',
        ...this.contentAreaInsetStyle,
      }
    },
    maxPanelWidth () {
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1920
      const wrapFromInset = Math.max(vw - this.panelInsetLeft, 0)
      const wrapAvailable = this.measuredWrapAvailable != null
        ? this.measuredWrapAvailable
        : wrapFromInset
      const viewportCap = this.viewportMaxPanelWidth
      const cap = Math.min(viewportCap, wrapAvailable)
      return cap > 0 ? cap : MIN_PANEL_WIDTH
    },
    panelWidth () {
      const fallback = this.getDefaultPanelWidth()
      const raw = this.panelWidthPx != null ? this.panelWidthPx : fallback
      return this.clampPanelWidth(raw)
    },
    drawerContentWrapperStyle () {
      const w = this.panelWidth
      return {
        width: `${w}px`,
        maxWidth: '100%',
        minWidth: 0,
      }
    },
    drawerWrapClassName () {
      return this.resizing
        ? 'mcp-agent-chat-drawer-wrap is-resizing'
        : 'mcp-agent-chat-drawer-wrap'
    },
    agentDisplayName () {
      const row = this.agentData || {}
      return row.name || row.generate_name || this.$t('navbar.button.ai')
    },
  },
  watch: {
    visible: {
      handler (val) {
        this.syncOutsideCloseListener(val)
        if (val) {
          this.$nextTick(() => {
            this.scheduleLayoutSync()
            this.setupDrawerWrapResizeObserver()
          })
        } else {
          this.teardownAppPageResizeObserver()
          this.teardownDrawerWrapResizeObserver()
        }
      },
    },
    panelInsetLeft () {
      this.scheduleLayoutSync()
    },
    maxPanelWidth () {
      this.scheduleLayoutSync()
    },
    panelWidth () {
      this.syncDrawerContentWidth()
    },
    '$store.state.setting.l2MenuVisible' () {
      this.$nextTick(() => this.scheduleLayoutSync())
    },
    '$store.state.sidePage.sidePageIds' () {
      this.$nextTick(() => this.scheduleLayoutSync())
    },
  },
  mounted () {
    window.addEventListener('resize', this.onWindowResize)
  },
  beforeDestroy () {
    this.cancelLayoutSync()
    this.syncOutsideCloseListener(false)
    this.teardownResizeDrag()
    this.teardownAppPageResizeObserver()
    this.teardownDrawerWrapResizeObserver()
    window.removeEventListener('resize', this.onWindowResize)
  },
  methods: {
    getDefaultPanelWidth () {
      if (typeof window === 'undefined') return 480
      const available = this.maxPanelWidth
      const target = Math.floor(available * PANEL_WIDTH_RATIO)
      return this.clampPanelWidth(Math.max(target, MIN_PANEL_WIDTH))
    },
    clampPanelWidth (width) {
      const max = this.maxPanelWidth
      const min = Math.min(MIN_PANEL_WIDTH, max)
      return Math.min(Math.max(Math.round(width), min), max)
    },
    measureContentAreaLeft () {
      if (typeof document === 'undefined') return
      const el = document.getElementById('app-page')
      if (el) {
        const rect = el.getBoundingClientRect()
        this.measuredContentLeft = Math.max(Math.round(rect.left), 0)
        this.setupAppPageResizeObserver(el)
      }
      this.measureL2MenuWidth()
    },
    measureL2MenuWidth () {
      if (typeof document === 'undefined') return
      const l2 = document.querySelector('.level-2-wrap')
      if (!l2) {
        this.measuredL2Width = this.l2MenuVisible ? L2_MENU_WIDTH : 0
        return
      }
      this.measuredL2Width = Math.max(Math.round(l2.getBoundingClientRect().width), 0)
    },
    measureDrawerWrapAvailable () {
      if (typeof document === 'undefined') return
      const wrap = document.querySelector('.mcp-agent-chat-drawer-wrap.ant-drawer-open')
      if (!wrap) {
        this.measuredWrapAvailable = null
        return
      }
      this.measuredWrapAvailable = Math.max(Math.round(wrap.getBoundingClientRect().width), 0)
    },
    cancelLayoutSync () {
      if (this.layoutSyncRaf != null) {
        cancelAnimationFrame(this.layoutSyncRaf)
        this.layoutSyncRaf = null
      }
    },
    scheduleLayoutSync () {
      if (!this.visible || this.resizing) return
      this.cancelLayoutSync()
      this.layoutSyncRaf = requestAnimationFrame(() => {
        this.layoutSyncRaf = null
        this.measureContentAreaLeft()
        this.measureDrawerWrapAvailable()
        this.syncPanelWidthToViewport()
        this.$nextTick(() => {
          this.measureDrawerWrapAvailable()
          this.syncPanelWidthToViewport()
          this.syncDrawerContentWidth()
        })
      })
    },
    setupDrawerWrapResizeObserver () {
      if (typeof window === 'undefined' || typeof window.ResizeObserver === 'undefined') return
      this.teardownDrawerWrapResizeObserver()
      this.$nextTick(() => {
        const wrap = document.querySelector('.mcp-agent-chat-drawer-wrap.ant-drawer')
        if (!wrap) return
        this.drawerWrapResizeObserver = new window.ResizeObserver(() => {
          this.scheduleLayoutSync()
        })
        this.drawerWrapResizeObserver.observe(wrap)
      })
    },
    teardownDrawerWrapResizeObserver () {
      if (this.drawerWrapResizeObserver) {
        this.drawerWrapResizeObserver.disconnect()
        this.drawerWrapResizeObserver = null
      }
    },
    setupAppPageResizeObserver (el) {
      if (typeof window === 'undefined' || typeof window.ResizeObserver === 'undefined') return
      if (this.appPageResizeObserver) return
      this.appPageResizeObserver = new window.ResizeObserver(() => {
        this.scheduleLayoutSync()
      })
      this.appPageResizeObserver.observe(el)
    },
    teardownAppPageResizeObserver () {
      if (this.appPageResizeObserver) {
        this.appPageResizeObserver.disconnect()
        this.appPageResizeObserver = null
      }
    },
    syncPanelWidthToViewport () {
      if (!this.visible) return
      const clamped = this.clampPanelWidth(
        this.panelWidthPx != null ? this.panelWidthPx : this.getDefaultPanelWidth(),
      )
      this.panelWidthPx = clamped
      this.syncDrawerContentWidth()
    },
    syncDrawerContentWidth () {
      this.$nextTick(() => {
        const w = this.panelWidth
        const px = `${w}px`
        const roots = document.querySelectorAll('.mcp-agent-chat-drawer-wrap.ant-drawer')
        roots.forEach((root) => {
          const wrapper = root.querySelector('.ant-drawer-content-wrapper')
          if (!wrapper) return
          wrapper.style.width = px
          wrapper.style.maxWidth = '100%'
          wrapper.style.minWidth = '0'
        })
      })
    },
    onWindowResize () {
      this.measureContentAreaLeft()
      this.measureDrawerWrapAvailable()
      if (this.panelWidthPx != null) {
        this.panelWidthPx = this.clampPanelWidth(this.panelWidthPx)
      }
      this.syncDrawerContentWidth()
      if (!this.resizing) {
        this.scheduleLayoutSync()
      }
    },
    onResizeStart (e) {
      this.resizing = true
      this.resizeStartX = e.clientX
      this.resizeStartWidth = this.panelWidth
      document.body.style.cursor = 'ew-resize'
      document.body.style.userSelect = 'none'
      document.addEventListener('mousemove', this.onResizeMove)
      document.addEventListener('mouseup', this.onResizeEnd)
    },
    onResizeMove (e) {
      if (!this.resizing) return
      const delta = this.resizeStartX - e.clientX
      this.panelWidthPx = this.clampPanelWidth(this.resizeStartWidth + delta)
      this.syncDrawerContentWidth()
    },
    onResizeEnd () {
      this.teardownResizeDrag()
    },
    teardownResizeDrag () {
      if (!this.resizing) {
        document.removeEventListener('mousemove', this.onResizeMove)
        document.removeEventListener('mouseup', this.onResizeEnd)
        return
      }
      this.resizing = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', this.onResizeMove)
      document.removeEventListener('mouseup', this.onResizeEnd)
    },
    syncOutsideCloseListener (active) {
      document.removeEventListener('mousedown', this.onOutsideMouseDown, true)
      if (!active) return
      this.$nextTick(() => {
        if (this.visible) {
          document.addEventListener('mousedown', this.onOutsideMouseDown, true)
        }
      })
    },
    onOutsideMouseDown (e) {
      if (!this.visible) return
      const target = e.target
      if (!target || typeof target.closest !== 'function') return
      const drawerOpen = document.querySelector('.mcp-agent-chat-drawer-wrap.ant-drawer-open')
      if (drawerOpen && drawerOpen.contains(target)) return
      if (target.closest('.ai-icon-wrap .trigger')) return
      if (target.closest('.ant-modal-wrap')) return
      this.emitClose()
    },
    emitClose () {
      if (!this.visible) return
      this.$emit('close')
    },
    onDrawerVisibleChange (visible) {
      if (!visible) {
        this.$emit('after-close')
      }
    },
  },
}
</script>

<style lang="less" scoped>
.mcp-agent-chat-drawer-host {
  display: contents;
}

.mcp-agent-chat-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: #fff;
  box-sizing: border-box;
}

.mcp-agent-chat-resize-handle {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 8px;
  margin-left: -4px;
  z-index: 3;
  cursor: ew-resize;
  touch-action: none;

  &::after {
    content: '';
    position: absolute;
    left: 50%;
    top: 0;
    bottom: 0;
    width: 2px;
    transform: translateX(-50%);
    background: transparent;
    transition: background 0.15s;
  }

  &:hover::after,
  &:active::after {
    background: rgba(0, 0, 0, 0.15);
  }
}

.mcp-agent-chat-panel-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px 8px;
  background: #fff;
}

.mcp-agent-chat-panel-name {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  font-weight: 500;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mcp-agent-chat-close {
  flex-shrink: 0;
  font-size: 14px;
  color: rgba(0, 0, 0, 0.45);
  cursor: pointer;

  &:hover {
    color: rgba(0, 0, 0, 0.75);
  }
}

.mcp-agent-chat-panel-body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;

  /deep/ .mcp-chat-container {
    flex: 1;
    min-height: 0;
    width: 100%;
    max-width: 100%;
    overflow: hidden;
    box-sizing: border-box;
  }

  /deep/ .chat-body,
  /deep/ .chat-main {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    box-sizing: border-box;
  }
}
</style>

<style lang="less">
/**
 * a-drawer 右侧划入；限制在主内容区，避免 open 态拉满屏宽/遮罩
 */
.mcp-agent-chat-drawer-wrap.ant-drawer.ant-drawer-right {
  pointer-events: none;

  &.is-resizing .ant-drawer-content-wrapper {
    transition: none !important;
  }

  &.ant-drawer-open {
    width: auto !important;
    height: auto !important;
  }

  .ant-drawer-content-wrapper {
    position: absolute !important;
    top: 0 !important;
    right: 0 !important;
    bottom: 0 !important;
    left: auto !important;
    height: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    box-sizing: border-box;
    overflow: hidden;
    pointer-events: auto;
    box-shadow: -5px 0 3px rgba(197, 219, 232, 0.4);
    transition: transform 0.3s cubic-bezier(0.78, 0.14, 0.15, 0.86);
  }

  .ant-drawer-content {
    width: 100%;
    max-width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    box-sizing: border-box;
  }

  .ant-drawer-wrapper-body {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .ant-drawer-body {
    flex: 1;
    min-height: 0;
    padding: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
}
</style>
