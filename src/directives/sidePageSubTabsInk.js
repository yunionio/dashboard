const HOST_CLASS = 'side-page-sub-tabs-ink-host'
const INK_CLASS = 'side-page-sub-tabs-ink'
const INK_REVEAL_MS = 220
const CTX = '__sidePageSubTabsInkCtx'

function updateInkGeometry (host, inkEl) {
  const active = host.querySelector('.ant-tabs-tab-active')
  const bar = host.querySelector('.ant-tabs-bar')
  if (!active || !bar || !inkEl) {
    return false
  }
  const hostRect = host.getBoundingClientRect()
  const tabRect = active.getBoundingClientRect()
  const barRect = bar.getBoundingClientRect()
  const inkHeight = 3
  inkEl.style.left = `${tabRect.left - hostRect.left}px`
  inkEl.style.top = `${barRect.bottom - hostRect.top - inkHeight}px`
  inkEl.style.width = `${tabRect.width}px`
  return true
}

function setInkMotionClass (inkEl, revealed, initialAnimated) {
  inkEl.classList.toggle(`${INK_CLASS}--revealed`, revealed)
  inkEl.classList.toggle(`${INK_CLASS}--static`, initialAnimated)
}

function destroyTabsHost (host) {
  const state = host[CTX]
  if (!state) {
    return
  }
  if (state.inkRevealTimer) {
    clearTimeout(state.inkRevealTimer)
  }
  if (state.resizeHandler) {
    window.removeEventListener('resize', state.resizeHandler)
  }
  if (state.mutationObserver) {
    state.mutationObserver.disconnect()
  }
  if (state.inkEl && state.inkEl.parentNode) {
    state.inkEl.parentNode.removeChild(state.inkEl)
  }
  host.classList.remove(HOST_CLASS)
  delete host[CTX]
}

function syncInk (host, isFirstMount) {
  const state = host[CTX]
  if (!state) {
    return
  }
  const tabCount = host.querySelectorAll('.ant-tabs-tab').length
  if (tabCount <= 1) {
    state.inkEl.style.display = 'none'
    return
  }
  state.inkEl.style.display = ''
  if (!updateInkGeometry(host, state.inkEl)) {
    return
  }

  if (isFirstMount && !state.inkInitialAnimated) {
    state.inkRevealed = false
    setInkMotionClass(state.inkEl, false, false)
    if (state.inkRevealTimer) {
      clearTimeout(state.inkRevealTimer)
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!host[CTX]) {
          return
        }
        updateInkGeometry(host, state.inkEl)
        state.inkRevealed = true
        setInkMotionClass(state.inkEl, true, false)
        state.inkRevealTimer = setTimeout(() => {
          if (!host[CTX]) {
            return
          }
          state.inkInitialAnimated = true
          setInkMotionClass(state.inkEl, true, true)
          state.inkRevealTimer = null
        }, INK_REVEAL_MS)
      })
    })
    return
  }

  state.inkRevealed = true
  setInkMotionClass(state.inkEl, true, state.inkInitialAnimated)
}

function initTabsHost (host, containerCtx) {
  if (host[CTX] || !host.classList.contains('ant-tabs')) {
    return
  }
  if (host.querySelectorAll('.ant-tabs-tab').length <= 1) {
    return
  }

  host.classList.add(HOST_CLASS)
  const inkEl = document.createElement('div')
  inkEl.className = INK_CLASS
  host.appendChild(inkEl)

  const state = {
    inkEl,
    inkRevealed: false,
    inkInitialAnimated: false,
    inkRevealTimer: null,
    resizeHandler: () => {
      syncInk(host, false)
    },
    mutationObserver: null,
  }
  host[CTX] = state
  if (containerCtx.hosts) {
    containerCtx.hosts.add(host)
  }

  state.mutationObserver = new MutationObserver(() => {
    syncInk(host, false)
  })
  state.mutationObserver.observe(host, {
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style'],
    childList: true,
  })

  window.addEventListener('resize', state.resizeHandler)
  syncInk(host, true)
}

function scanContainer (container) {
  const containerCtx = container[CTX]
  if (!containerCtx) {
    return
  }
  if (!containerCtx.hosts) {
    containerCtx.hosts = new Set()
  }
  container.querySelectorAll('.ant-tabs').forEach(host => {
    initTabsHost(host, containerCtx)
  })
  containerCtx.hosts.forEach(host => {
    if (!container.contains(host)) {
      destroyTabsHost(host)
      containerCtx.hosts.delete(host)
    }
  })
}

function destroyContainer (container) {
  const ctx = container[CTX]
  if (!ctx) {
    return
  }
  if (ctx.scanTimer) {
    cancelAnimationFrame(ctx.scanTimer)
  }
  if (ctx.containerObserver) {
    ctx.containerObserver.disconnect()
  }
  if (ctx.hosts) {
    ctx.hosts.forEach(destroyTabsHost)
  }
  delete container[CTX]
}

function scheduleScan (container) {
  const ctx = container[CTX] || {}
  container[CTX] = ctx
  if (ctx.scanTimer) {
    cancelAnimationFrame(ctx.scanTimer)
  }
  ctx.scanTimer = requestAnimationFrame(() => {
    ctx.scanTimer = null
    scanContainer(container)
  })
}

/**
 * 挂在 BaseSidePage .side-page-container 上：内容区二级 a-tabs 首次进入时 ink 自中间撑开，之后切换瞬时定位。
 */
export default {
  inserted (el) {
    if (!el.classList.contains('side-page-container')) {
      return
    }
    const ctx = {}
    el[CTX] = ctx
    ctx.containerObserver = new MutationObserver(() => {
      scheduleScan(el)
    })
    ctx.containerObserver.observe(el, {
      childList: true,
      subtree: true,
    })
    scheduleScan(el)
  },
  componentUpdated (el) {
    if (el[CTX]) {
      scheduleScan(el)
    }
  },
  unbind (el) {
    destroyContainer(el)
  },
}
