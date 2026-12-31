import Layout from '@/layouts/RouterView'
import i18n from '@/locales'
import { isScopedPolicyMenuHidden } from '@/utils/scopedPolicy'
import { featureMenuHiddenCheck } from '@/utils/auth'

const LlmSku = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-sku')
const LlmSkuCreate = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-sku/create/index')
const LlmSkuImportFromModelSets = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-sku/import-from-model-sets')
const LlmSkuImportFromHuggingFace = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-sku/import-from-huggingface')
const LlmSkuImportFromModelScope = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-sku/import-from-modelscope')
const LlmSkuImportFromLocalPath = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-sku/import-from-local-path')
const LlmSkuImportFromCommunity = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-sku/import-from-community')
const LlmInstantmodel = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-instantmodel')
const LlmImage = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-image')
const LlmInstantmodelImportFromCommunity = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-instantmodel/import-from-community')
const LlmInstantmodelImportFromHuggingFace = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-instantmodel/import-from-huggingface')
const LlmCreate = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm/create')
const LlmDeployment = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-deployment')
const LlmDeploymentCreate = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-deployment/create')
const LlmDeploymentDeployFromModelSets = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-deployment/deploy-from-model-sets')
const LlmDeploymentDeployFromHuggingFace = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-deployment/deploy-from-huggingface')
const LlmCacheService = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-cache-service')
const LlmCacheServiceCreate = () => import(/* webpackChunkName: "k8s" */ /* webpackPrefetch: true */ '@Ai/views/llm-cache-service/create')
const AppLlm = () => import(/* webpackChunkName: "k8s" */ '@Application/views/app-llm')
const AppLlmSku = () => import(/* webpackChunkName: "k8s" */ '@Application/views/app-llm-sku')
const AgentLlmImage = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/agent-llm-image')
const AiVirtualKey = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/ai-virtual-key')
const AiVirtualKeyCreate = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/ai-virtual-key/create')
const AiRouting = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/ai-routing')
const AiRoutingCreate = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/ai-routing/create')
const AiProvider = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/ai-provider')
const AiProviderCreate = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/ai-provider/create')
const AiProxyNode = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/ai-proxy-node')
const AiProxyNodeCreate = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/ai-proxy-node/create')
const AiProxyUsage = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/aiproxy-usage')
const LlmBenchmark = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/llm-benchmark')
const LlmBenchmarkCreate = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/llm-benchmark/create')
const LlmEval = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/llm-eval')
const LlmEvalCreate = () => import(/* webpackChunkName: "k8s" */ '@Ai/views/llm-eval/create')
export default {
  index: 61,
  meta: {
    label: i18n.t('aice.ai'),
    icon: 'menu-ai',
  },
  menus: [
    // 人工智能-Agent（Agent实例、Agent模板）
    {
      meta: {
        label: i18n.t('aice.agent'),
      },
      submenus: [
        {
          path: '/app-llm',
          meta: {
            label: i18n.t('aice.app_llm'),
            permission: 'llms_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.app_llm')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            {
              name: 'AppLlmList',
              path: '',
              component: AppLlm,
            },
            {
              name: 'AppLlmCreate',
              path: 'create',
              component: LlmCreate,
            },
          ],
        },
        {
          path: '/app-llm-sku',
          meta: {
            label: i18n.t('aice.app_llm_sku'),
            permission: 'llm_skus_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.app_llm_sku')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            {
              name: 'AppLlmSkuList',
              path: '',
              component: AppLlmSku,
            },
            {
              name: 'AppLlmSkuCreate',
              path: 'create',
              component: LlmSkuCreate,
            },
            {
              name: 'AppLlmSkuImportFromCommunity',
              path: 'import-from-community',
              component: LlmSkuImportFromCommunity,
            },
          ],
        },
        {
          path: '/agent-llm-image',
          meta: {
            label: i18n.t('aice.agent_llm_image'),
            permission: 'llm_images_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.agent_llm_image') ||
                isScopedPolicyMenuHidden('sub_hidden_menus.app_llm_image')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            {
              name: 'AgentLlmImageList',
              path: '',
              component: AgentLlmImage,
            },
          ],
        },
      ],
    },
    // 人工智能-推理
    {
      meta: {
        label: i18n.t('common.inference'),
      },
      submenus: [
        {
          path: '/llm-deployment',
          meta: {
            label: i18n.t('aice.llm_deployment'),
            permission: 'llm_deployments_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.llm_deployment')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            {
              name: 'LlmDeploymentList',
              path: '',
              component: LlmDeployment,
            },
            {
              name: 'LlmDeploymentCreate',
              path: 'create',
              component: LlmDeploymentCreate,
            },
            {
              name: 'LlmDeploymentDeployFromModelSets',
              path: 'deploy-from-model-sets',
              component: LlmDeploymentDeployFromModelSets,
            },
            {
              name: 'LlmDeploymentDeployFromHuggingFace',
              path: 'deploy-from-huggingface',
              component: LlmDeploymentDeployFromHuggingFace,
            },
          ],
        },
        {
          path: '/llm',
          meta: {
            label: i18n.t('aice.llm'),
            hidden: () => true,
          },
          component: Layout,
          children: [
            {
              path: '',
              redirect: '/llm-deployment',
            },
            {
              path: 'create',
              redirect: '/llm-deployment/create',
            },
          ],
        },
        {
          path: '/llm-sku',
          meta: {
            label: i18n.t('aice.llm_sku'),
            permission: 'llm_skus_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.llm_sku')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            {
              name: 'LlmSkuList',
              path: '',
              component: LlmSku,
            },
            {
              name: 'LlmSkuImportFromModelSets',
              path: 'import-from-model-sets',
              component: LlmSkuImportFromModelSets,
            },
            {
              name: 'LlmSkuImportFromHuggingFace',
              path: 'import-from-huggingface',
              component: LlmSkuImportFromHuggingFace,
            },
            {
              name: 'LlmSkuImportFromModelScope',
              path: 'import-from-modelscope',
              component: LlmSkuImportFromModelScope,
            },
            {
              name: 'LlmSkuImportFromLocalPath',
              path: 'import-from-local-path',
              component: LlmSkuImportFromLocalPath,
            },
            {
              name: 'LlmSkuCreate',
              path: 'create',
              component: LlmSkuCreate,
            },
          ],
        },
        {
          path: '/llm-instantmodel',
          meta: {
            label: i18n.t('aice.llm_instantmodel.menu'),
            permission: 'llm_instant_models_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.llm_instantmodel')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            {
              name: 'LlmInstantmodelList',
              path: '',
              component: LlmInstantmodel,
            },
            {
              name: 'LlmInstantmodelImportFromCommunity',
              path: 'import-from-community',
              component: LlmInstantmodelImportFromCommunity,
            },
            {
              name: 'LlmInstantmodelImportFromHuggingFace',
              path: 'import-from-huggingface',
              component: LlmInstantmodelImportFromHuggingFace,
            },
          ],
        },
        {
          path: '/llm-image',
          meta: {
            label: i18n.t('aice.inference_llm_image'),
            permission: 'llm_images_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.llm_image')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            {
              name: 'LlmImageList',
              path: '',
              component: LlmImage,
            },
          ],
        },
        {
          path: '/llm-cache-service',
          meta: {
            label: i18n.t('aice.llm_cache_service'),
            icon: 'res-llm-cache-service',
            permission: 'llm_cache_services_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.llm_cache_service')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            {
              name: 'LlmCacheServiceList',
              path: '',
              component: LlmCacheService,
            },
            {
              name: 'LlmCacheServiceCreate',
              path: 'create',
              component: LlmCacheServiceCreate,
            },
          ],
        },
        {
          path: '/llm-benchmark',
          meta: {
            label: i18n.t('aice.llm_benchmark'),
            permission: 'llm_benchmarks_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.llm_benchmark')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            {
              name: 'LlmBenchmarkList',
              path: '',
              component: LlmBenchmark,
            },
            {
              name: 'LlmBenchmarkCreate',
              path: 'create',
              component: LlmBenchmarkCreate,
            },
          ],
        },
        {
          path: '/llm-eval',
          meta: {
            label: i18n.t('aice.llm_eval'),
            icon: 'res-llm-eval',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.llm_eval')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            {
              name: 'LlmEvalList',
              path: '',
              component: LlmEval,
            },
            {
              name: 'LlmEvalCreate',
              path: 'create',
              component: LlmEvalCreate,
            },
          ],
        },
      ],
    },
    // 人工智能-AI 网关
    {
      meta: {
        label: i18n.t('aice.aiproxy'),
      },
      submenus: [
        {
          path: '/ai-routing',
          meta: {
            label: i18n.t('aice.aiproxy.routing'),
            permission: 'ai_routings_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.ai_routing')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            { name: 'AiRoutingList', path: '', component: AiRouting },
            { name: 'AiRoutingCreate', path: 'create', component: AiRoutingCreate },
          ],
        },
        {
          path: '/ai-virtual-key',
          meta: {
            label: i18n.t('aice.aiproxy.virtual_key'),
            permission: 'ai_virtual_keys_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.ai_virtual_key')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            { name: 'AiVirtualKeyList', path: '', component: AiVirtualKey },
            { name: 'AiVirtualKeyCreate', path: 'create', component: AiVirtualKeyCreate },
          ],
        },
        {
          path: '/ai-provider',
          meta: {
            label: i18n.t('aice.aiproxy.provider'),
            permission: 'ai_providers_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.ai_provider')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            { name: 'AiProviderList', path: '', component: AiProvider },
            { name: 'AiProviderCreate', path: 'create', component: AiProviderCreate },
          ],
        },
        {
          path: '/ai-observability',
          meta: {
            label: i18n.t('aice.aiproxy.observability.title'),
            hidden: () => true,
          },
          component: Layout,
          children: [
            { path: '', redirect: '/ai-proxy-usage?tab=requests' },
          ],
        },
        {
          path: '/ai-proxy-usage',
          meta: {
            label: i18n.t('aice.aiproxy.usage.aiproxy_usage'),
            icon: 'res-ai-proxy-usage',
            permission: 'ai_proxy_usage_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.ai_proxy_usage')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            { name: 'AiProxyUsage', path: '', component: AiProxyUsage },
          ],
        },
        {
          path: '/ai-proxy-node',
          meta: {
            label: i18n.t('aice.aiproxy.proxy_node'),
            permission: 'ai_proxy_nodes_list',
            hidden: (userInfo, menu) => {
              if (isScopedPolicyMenuHidden('sub_hidden_menus.ai_proxy_node')) {
                return true
              }
              return featureMenuHiddenCheck(menu)
            },
          },
          component: Layout,
          children: [
            { name: 'AiProxyNodeList', path: '', component: AiProxyNode },
            { name: 'AiProxyNodeCreate', path: 'create', component: AiProxyNodeCreate },
          ],
        },
      ],
    },
  ],
}
