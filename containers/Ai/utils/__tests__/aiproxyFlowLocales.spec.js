const fs = require('fs')
const path = require('path')

const LOCALES = ['zh-CN', 'en', 'ja-JP', 'es-ES']
const REQUIRED_KEYS = [
  'aice.aiproxy.add_provider',
  'aice.aiproxy.add_model',
  'aice.aiproxy.add_credential',
  'aice.aiproxy.wizard.step_connection',
  'aice.aiproxy.wizard.route_done_title',
  'aice.aiproxy.route_models_empty',
  'aice.aiproxy.route_model_reason.model_disabled',
  'aice.aiproxy.route_model_reason.provider_disabled',
  'aice.aiproxy.route_model_reason.no_usable_credential',
  'aice.aiproxy.routing_no_api_key_hint',
  'aice.aiproxy.credential_source.provider_create',
  'aice.aiproxy.model_source.catalog',
  'aice.aiproxy.modality.image',
  'aice.aiproxy.provider_create_verify_failed',
  'aice.aiproxy.credential_secret_required',
  'aice.aiproxy.provider_create_models_required',
  'aice.aiproxy.routing_access',
  'aice.aiproxy.routing_access_hint',
  'aice.aiproxy.playground.title',
  'aice.aiproxy.playground.chat.input_placeholder',
  'aice.aiproxy.playground.chat.shortcut_hint',
  'aice.aiproxy.playground.chat.welcome_title',
  'aice.aiproxy.playground.chat.welcome_desc',
  'aice.aiproxy.playground.chat.sample_prompt_1',
  'aice.aiproxy.playground.chat.sample_prompt_2',
  'aice.aiproxy.playground.chat.sample_prompt_3',
  'aice.aiproxy.playground.chat.assistant',
  'aice.aiproxy.playground.chat.clear',
  'aice.aiproxy.playground.chat.params_close',
  'aice.aiproxy.playground.chat.reset_params',
  'aice.aiproxy.observability.more_filters',
  'aice.aiproxy.observability.less_filters',
  'aice.aiproxy.virtual_key_empty_hint',
  'aice.aiproxy.route_models_select',
  'aice.aiproxy.route_models_select_title',
  'aice.aiproxy.route_target_source.all',
  'aice.aiproxy.route_target_source.public',
  'aice.aiproxy.route_target_source.deployment',
  'aice.aiproxy.routing_traffic.tab',
  'aice.aiproxy.routing_traffic.hint',
  'aice.aiproxy.routing_traffic.actual_share',
  'aice.aiproxy.routing_traffic.view_requests',
  'aice.aiproxy.routing_traffic.configured_share',
  'aice.aiproxy.observability.error_message',
  'aice.aiproxy.observability.initial_selected_target',
  'aice.aiproxy.observability.final_target',
  'aice.aiproxy.observability.stage.resolve',
  'aice.aiproxy.observability.error_class.rate_limit',
  'aice.aiproxy.detail',
  'aice.aiproxy.routing_detail.basic_info',
  'aice.aiproxy.routing_detail.targets_overview',
  'aice.aiproxy.routing_detail.configured_share',
  'aice.aiproxy.routing_detail.effective_reasons',
  'aice.aiproxy.routing_detail.model_key',
  'aice.aiproxy.routing_detail.strategy',
  'aice.aiproxy.routing_detail.strategy_health',
  'aice.aiproxy.routing_detail.cooldown_active',
  'aice.aiproxy.routing_detail.cooldown_inactive',
  'aice.aiproxy.route_model_reason.provider_missing',
  'aice.aiproxy.route_target_provider_kind.internal',
  'aice.aiproxy.route_target_provider_kind.external',
  'aice.aiproxy.resource_name_required',
  'aice.aiproxy.observability.speed_unavailable.not_success',
  'aice.aiproxy.observability.speed_unavailable.non_stream',
  'aice.aiproxy.observability.speed_unavailable.no_ttft',
  'aice.aiproxy.observability.speed_unavailable.too_few_tokens',
  'aice.aiproxy.observability.speed_unavailable.generation_too_short',
  'aice.aiproxy.observability.speed_unavailable.too_fast',
]

function collectSourceFiles (dir, files = []) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(entry => {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') return
      collectSourceFiles(fullPath, files)
      return
    }
    if (/\.(vue|js)$/.test(entry.name) && !/\.spec\.js$/.test(entry.name)) {
      files.push(fullPath)
    }
  })
  return files
}

describe('aiproxy flow locale keys', () => {
  LOCALES.forEach(locale => {
    it(`contains all flow keys in ${locale}`, () => {
      const file = path.resolve(__dirname, '../../locales', `${locale}.json`)
      const data = JSON.parse(fs.readFileSync(file, 'utf8'))
      const missing = REQUIRED_KEYS.filter(key => !data[key])
      expect(missing).toEqual([])
      const sourceDir = path.resolve(__dirname, '../..')
      const referencedKeys = new Set()
      collectSourceFiles(sourceDir).forEach(filePath => {
        const content = fs.readFileSync(filePath, 'utf8')
        const matches = content.match(/aice\.aiproxy(?:\.[A-Za-z0-9_]+)+/g) || []
        matches.forEach(key => referencedKeys.add(key))
      })
      const isDynamicPrefix = key => key.endsWith('_') || key.endsWith('.') ||
        Object.keys(data).some(existingKey => existingKey.startsWith(`${key}.`))
      const missingReferenced = Array.from(referencedKeys)
        .filter(key => !data[key] && !isDynamicPrefix(key))
        .sort()
      expect(missingReferenced).toEqual([])
      const publishKeys = Object.keys(data).filter(key => key.startsWith('aice.aiproxy.publish'))
      expect(publishKeys).toEqual([])
      const removedKeys = [
        'aice.aiproxy.access_and_debug',
        'aice.aiproxy.access_protocol_detail',
        'aice.aiproxy.endpoint_hint',
        'aice.aiproxy.model_config',
        'aice.aiproxy.model_protocol.protocols',
        'aice.aiproxy.model_protocol.hint',
        'aice.aiproxy.playground.open',
        'aice.aiproxy.preview.protocol',
        'aice.aiproxy.preview.model_optional',
        'aice.aiproxy.routing_reveal_api_key_hint',
        'aice.aiproxy.virtual_key_dual_protocol_hint',
        'aice.aiproxy.virtual_key_reveal_required_hint',
        'aice.aiproxy.wizard.prev',
        'aice.aiproxy.wizard.next',
        'aice.aiproxy.wizard.step_done',
        'aice.aiproxy.wizard.route_next_api_key_hint',
      ].filter(key => key in data)
      expect(removedKeys).toEqual([])
    })
  })

  it('uses concise route naming in zh-CN', () => {
    const file = path.resolve(__dirname, '../../locales', 'zh-CN.json')
    const data = JSON.parse(fs.readFileSync(file, 'utf8'))
    expect(data['aice.aiproxy.routing']).toBe('路由')
    expect(data['aice.llm_deployment.aiproxy_routing']).toBe('路由')
    expect(data['aice.aiproxy.playground.select_routing']).toBe('选择路由')
    expect(data['aice.aiproxy.usage.aiproxy_usage']).toBe('用量分析')
    expect(data['aice.aiproxy.usage.title']).toBe('用量分析')
    const routingRuleKeys = Object.keys(data).filter(key => String(data[key]).includes('路由规则'))
    expect(routingRuleKeys).toEqual([])
  })
})
