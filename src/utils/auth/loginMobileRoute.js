/** 手机号登录子路由名（EE scope/router 注册；CE 默认不注册） */
export const LOGIN_MOBILE_ROUTE_NAME = 'LoginMobile'

export function hasLoginMobileRoute (router) {
  if (!router) return false
  try {
    if (typeof router.hasRoute === 'function') {
      return router.hasRoute(LOGIN_MOBILE_ROUTE_NAME)
    }
    const routes = typeof router.getRoutes === 'function' ? router.getRoutes() : []
    return routes.some(r => r.name === LOGIN_MOBILE_ROUTE_NAME)
  } catch {
    return false
  }
}
