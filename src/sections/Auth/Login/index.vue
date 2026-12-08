<template>
  <div class="login-index-wrap flex-fill d-flex h-100 align-items-center" v-loading.fullscreen="!regionsLoading">
    <div class="login-index-left d-flex flex-fill align-items-center pl-4 pr-4 pt-4" :style="{backgroundImage: loginBg}">
      <div>
        <h2 :style="{ color: getI18nColorVal(companyInfo, 'login_page_slogan'), lineHeight: loginSlogan.includes('<br') ? '1.5em' : '1em' }" v-html="loginSlogan" />
        <h4 :style="{ color: getI18nColorVal(companyInfo, 'login_page_sub_slogan') }">{{ getI18nVal(companyInfo, 'login_page_sub_slogan') || $t('login.desc2') }}</h4>
      </div>
    </div>
    <div class="login-index-right d-flex flex-column shadow-lg bg-white rounded">
      <!-- login form -->
      <div class="flex-fill position-relative">
        <div class="login-content-wrap h-100 w-100" style="overflow-x:hidden">
          <div v-if="showMobileLoginTab" class="login-mode-group d-flex">
            <a v-if="isDefaultLoginModeMobile"
              class="login-mode"
              :class="{ 'active': loginMode === 'mobile' }"
              href="javascript:;"
              @click="onSwitchLoginMode('mobile')">{{ $t('auth.mobile') }}</a>
             <a class="login-mode"
              :class="{ 'active': loginMode === 'account' }"
              href="javascript:;"
              @click="onSwitchLoginMode('account')">{{ title }}</a>
             <a v-if="!isDefaultLoginModeMobile"
              class="login-mode"
              :class="{ 'active': loginMode === 'mobile' }"
              href="javascript:;"
              @click="onSwitchLoginMode('mobile')">{{ $t('auth.mobile') }}</a>
            </div>
          <transition-page>
            <router-view />
          </transition-page>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import * as R from 'ramda'
import { mapGetters, mapState } from 'vuex'
import { getLoginDomain } from '@/utils/common/cookie'
import { getI18nVal, getI18nColorVal } from '@/utils/i18n'
import { sanitizeHtml } from '@/utils/sanitizeHtml'
import { getLoginModeInStorage } from '@/utils/auth'
import { hasLoginMobileRoute } from '@/utils/auth/loginMobileRoute'
import { omitLoginUserQuery } from '@/utils/utils'

export default {
  name: 'AccountIndex',
  props: {
    defaultLoginMode: {
      type: String,
      default: 'account',
    },
  },
  data () {
    let { mode } = getLoginModeInStorage() || {}
    const mobileRouteReady = hasLoginMobileRoute(this.$router)
    if (mode === 'mobile' && !mobileRouteReady) {
      mode = 'account'
    }
    if (!mode) {
      if (this.isDefaultLoginModeMobile && this.isMobleCodeAuthEnabled && mobileRouteReady) {
        mode = 'mobile'
      } else {
        mode = 'account'
      }
    }
    return {
      prevHeight: 0,
      regionsLoading: false,
      loginMode: mode,
    }
  },
  computed: {
    ...mapGetters(['auth', 'userInfo', 'loginLogo']),
    ...mapState({
      regions: state => state.auth.regions,
      loggedUsers: state => state.auth.loggedUsers,
      companyInfo: state => state.app.companyInfo,
    }),
    isForgetLoginUser () {
      return this.regions.is_forget_login_user
    },
    isMobleCodeAuthEnabled () {
      return this.regions.enable_mobile_code_auth
    },
    isDefaultLoginModeMobile () {
      return this.defaultLoginMode === 'mobile'
    },
    showMobileLoginTab () {
      return this.isMobleCodeAuthEnabled && hasLoginMobileRoute(this.$router)
    },
    title () {
      if (this.$route.name === 'Auth') {
        return this.$t('auth.login')
      }
      if (this.$route.name === 'LoginChooser') {
        return this.$t('auth.chooser')
      }
      return this.$t('auth.login')
    },
    loginDomain () {
      if (this.$route.query.domain) {
        return this.$route.query.domain
      }
      if (getLoginDomain()) {
        return getLoginDomain()
      }
      return ''
    },
    hasLoginDomain () {
      return this.loginDomain.length > 0
    },
    loginBg () {
      const bg_img = this.companyInfo.login_page_backgroup_image
      if (!bg_img) return `url(${require('./assets/bg.png')})`
      return `url(data:image/png;base64,${bg_img})`
    },
    loginSlogan () {
      // slogan 来自 OEM 品牌配置，经 DOMPurify 消毒后再 v-html 渲染
      return sanitizeHtml(getI18nVal(this.companyInfo, 'login_page_slogan') || this.$t('login.desc1'))
    },
  },
  watch: {
    regions: {
      handler: function (val, oldVal) {
        // 仅当已成功拉过 regions（有 api_server）后再刷新时跳过，避免设置登录域乱跳
        // 注意：store 初始 regions 是非空对象，不能用 R.isEmpty 判断
        const hadLoadedRegions = !!(oldVal && oldVal.api_server)
        if (hadLoadedRegions) return
        if (this.showMobileLoginTab && this.isDefaultLoginModeMobile) {
          this.loginMode = 'mobile'
        } else {
          this.loginMode = 'account'
        }
        this.switchLoginMode()
      },
      immediate: true,
    },
  },
  async created () {
    this.$bus.$on('after-login', (data) => {
      this.switchLoginUrl(data)
    })
    // 获取domains、regions、idps、captcha信息
    try {
      // 如果有设置为default的idp，则用default的idp方式登录
      var params = {}
      if (this.loginDomain) {
        params.domain = this.loginDomain
      }
      const { api_server, idps } = await this.$store.dispatch('auth/getRegions', params)
      const { origin, search } = window.location
      if (api_server && origin && origin !== api_server) {
        const real_host = this.gethost(origin)
        const api_host = this.gethost(api_server)
        if (real_host !== api_host) {
          if (real_host.endsWith('.' + api_host)) {
            // redirect
            const domain = real_host.substr(0, real_host.length - api_host.length - 1)
            var nsearch = 'domain=' + domain
            if (search) {
              nsearch = search + '&' + nsearch
            } else {
              nsearch = '?' + nsearch
            }
            window.location.href = `${api_server}/auth/login${nsearch}`
            return
          } else {
            this.$store.dispatch('common/updateObject', {
              name: 'topAlert',
              data: {
                apiServer: {
                  messageOptions: [
                    this.$t('common_222'),
                    ['a', { attrs: { href: api_server } }, api_server],
                    this.$t('common_223'),
                  ],
                  interval: 1000 * 60 * 60 * 24,
                },
              },
            })
          }
        }
      }
      if (this.$route.name !== 'LoginChooserDefault') {
        const defaultIdps = idps.filter(item => item.is_default)
        if (defaultIdps && defaultIdps.length) {
          return this.handleClickIdp(defaultIdps[0])
        }
      }
      this.regionsLoading = true
    } catch (error) {
      this.regionsLoading = true
    }
    // 查看SSO登录跳转回来后的query信息，是否有error
    const { query, path } = this.$route
    const { result, error_class } = query
    if (result === 'error') {
      this.$notification.error({
        class: 'error-notification',
        message: error_class,
        icon: h => <a-icon type="info-circle" class="error-color" />,
      })
      this.$router.replace({
        path,
        query: {
          pathAuth: query.pathAuth,
          path: query.path,
        },
      })
      return false
    }
    this.switchLoginMode()
  },
  methods: {
    async switchLoginUrl (data) {
      // 登录注释
      // try {
      //   const response = await new this.$Manager('customers').list({
      //     params: {
      //       scope: this.$store.getters.scope,
      //       filter: `mobile.contains(${data.mobile})`,
      //     },
      //   })
      //   if (response.data.data.length > 0) {
      //     window.location.href = '/account'
      //   }
      // } catch (error) {
      //   console.error(error)
      // }
      this.$store.dispatch('auth/onAfterLogin')
    },
    gethost (str) {
      if (str.startsWith('http://')) {
        return str.substr(7)
      }
      if (str.startsWith('https://')) {
        return str.substr(8)
      }
      return str
    },
    getI18nVal,
    getI18nColorVal,
    switchLoginMode () {
      const { query } = this.$route
      // 判断是否禁用用户名回填
      // 如果包含历史账号，则显示历史账号
      if (this.loginMode === 'account') {
        const data = Object.entries(this.loggedUsers)
        if (!R.isEmpty(data) && !this.isForgetLoginUser) {
          this.$router.replace({
            path: '/auth/login/chooser',
            query: omitLoginUserQuery(query),
          })
        } else {
          this.$router.replace({
            path: '/auth/login',
            query,
          })
        }
      } else if (hasLoginMobileRoute(this.$router)) {
        this.$router.replace({
          path: '/auth/login/mobile',
          query,
        })
      } else {
        this.loginMode = 'account'
        this.switchLoginMode()
      }
    },
    onSwitchLoginMode (mode) {
      this.loginMode = mode
      this.switchLoginMode()
    },
  },
}
</script>

<style lang="less">
.login-index-left {
  height: 420px;
  // background-image: url('./assets/bg.png');
  background-repeat: no-repeat;
  background-position: center left;
  background-color: #fff;
  background-size: cover;
}
.login-index-left {
  h2 {
    margin-bottom: 30px;
    font-weight: 400;
    font-size:34px;
  }
  h4 {
    margin-bottom: 30px;
    font-weight: 400;
    font-size:22px;
  }
  h6 {
    font-weight: 400;
    color:rgb(102,102,102);
    font-size:16px;
  }
}
.login-index-right {
  min-height: 420px;
  min-width: 400px;
  width: 400px;
}
.login-content-wrap {
  padding: 20px 60px 20px;
  > h4 {
    font-weight: 400;
    margin-bottom: 40px;
  }
}
.fast-login-title {
  font-size: 12px;
  color: #999;
  > span {
    width: 40px;
    height: 1px;
    background-color: #d9d9d9;
  }
}
.fast-login-item {
  height: 35px;
  overflow: hidden;
  img {
    height: 60%;
  }
}

.login-mode-group {
  padding-bottom: 30px;

  .login-mode {
    display: inline-block;
    height: 30px;
    line-height: 30px;
    text-align: center;
    font-weight: 500;
    font-size: 16px;
    color: rgb(24, 24, 24);
    vertical-align: middle;
    cursor: pointer;
    margin-left: 10px;
    margin-right: 10px;
    &.active {
      border-bottom: 2px solid #1890ff;
      color: #1890ff;
    }
  }
}
</style>
