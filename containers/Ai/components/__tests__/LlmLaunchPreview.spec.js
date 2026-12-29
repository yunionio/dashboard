import { shallowMount } from '@vue/test-utils'
import LlmLaunchPreview from '../LlmLaunchPreview.vue'

describe('LlmLaunchPreview', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
  })

  it('loads startup arguments and emits deployment overrides', async () => {
    const post = jest.fn().mockResolvedValue({
      data: {
        engine: 'vllm',
        backend_version: '0.11.0',
        command: 'vllm serve --model /data/models/Qwen3-8B --max-model-len 8192',
        envs: [
          {
            key: 'HUGGING_FACE_HUB_CACHE',
            value: '/root/.cache/huggingface',
            source: 'platform',
            locked: false,
          },
          {
            key: 'HF_ENDPOINT',
            value: 'https://hf-mirror.com',
            source: 'sku',
            locked: false,
          },
        ],
        args: [
          {
            key: 'max-model-len',
            flag: '--max-model-len',
            value: '8192',
            rendered: '--max-model-len 8192',
            source: 'model_preset',
            locked: false,
            overridable: true,
          },
          {
            key: 'port',
            flag: '--port',
            value: '8000',
            rendered: '--port 8000',
            source: 'platform',
            locked: true,
            overridable: false,
          },
        ],
      },
    })
    const wrapper = shallowMount(LlmLaunchPreview, {
      propsData: {
        payload: { llm_sku_id: 'sku-1' },
        value: [],
      },
      mocks: {
        $t: key => key,
        $te: () => true,
        $message: { success: jest.fn() },
        $http: { post },
      },
      stubs: ['a-card', 'a-alert', 'a-input', 'a-textarea', 'a-tag', 'a-tooltip', 'a-icon', 'a-button'],
    })

    await wrapper.vm.requestPreview()
    expect(post).toHaveBeenCalledWith(
      '/v1/llm_deployments/launch-preview',
      expect.objectContaining({ llm_sku_id: 'sku-1', backend_parameters: [] }),
    )
    await wrapper.vm.requestPreview()
    expect(post).toHaveBeenCalledTimes(1)
    expect(wrapper.vm.result.args).toHaveLength(2)
    expect(wrapper.vm.envs).toHaveLength(2)
    expect(wrapper.vm.serializeEnvExports()).toBe(
      'export HUGGING_FACE_HUB_CACHE=/root/.cache/huggingface\nexport HF_ENDPOINT=https://hf-mirror.com',
    )

    wrapper.vm.onArgChange(wrapper.vm.result.args[0], '4096')
    expect(wrapper.emitted('input')[0]).toEqual([['--max-model-len=4096']])

    wrapper.vm.newKey = 'enable-prefix-caching'
    wrapper.vm.newValue = ''
    wrapper.vm.addCustom()
    expect(wrapper.emitted('input')[1]).toEqual([['--max-model-len=4096', '--enable-prefix-caching']])
    // A newly added custom argument stays in the custom section even after the
    // preview response starts returning it as an effective argument.
    wrapper.vm.result.args.push({
      key: 'enable-prefix-caching',
      flag: '--enable-prefix-caching',
      value: '',
      source: 'deployment_override',
      locked: false,
      overridable: true,
    })
    expect(wrapper.vm.customKeys).toContain('enable-prefix-caching')
    expect(wrapper.vm.visibleArgs.map(arg => arg.key)).not.toContain('enable-prefix-caching')
    wrapper.destroy()
  })

  it('keeps the previous result while updating and ignores stale responses', async () => {
    let resolveFirst
    let resolveSecond
    const first = new Promise(resolve => { resolveFirst = resolve })
    const second = new Promise(resolve => { resolveSecond = resolve })
    const post = jest.fn().mockReturnValueOnce(first).mockReturnValueOnce(second)
    const wrapper = shallowMount(LlmLaunchPreview, {
      propsData: {
        payload: { llm_sku_id: 'sku-1' },
        value: [],
      },
      mocks: {
        $t: key => key,
        $te: () => true,
        $message: { success: jest.fn() },
        $http: { post },
      },
      stubs: ['a-card', 'a-alert', 'a-input', 'a-textarea', 'a-tag', 'a-tooltip', 'a-icon', 'a-button'],
    })
    wrapper.vm.result = { command: 'old', args: [], envs: [] }

    const firstRequest = wrapper.vm.requestPreview()
    expect(wrapper.vm.loading).toBe(true)
    expect(wrapper.vm.result.command).toBe('old')

    wrapper.vm.overrideMap = { 'max-model-len': '4096' }
    const secondRequest = wrapper.vm.requestPreview()
    resolveFirst({ data: { command: 'stale', args: [], envs: [] } })
    await firstRequest
    expect(wrapper.vm.result.command).toBe('old')
    expect(wrapper.vm.loading).toBe(true)

    resolveSecond({ data: { command: 'new', args: [], envs: [] } })
    await secondRequest
    expect(wrapper.vm.result.command).toBe('new')
    expect(wrapper.vm.loading).toBe(false)
    wrapper.destroy()
  })

  it('edits deployment environment overrides', async () => {
    const post = jest.fn().mockResolvedValue({
      data: {
        engine: 'vllm',
        command: 'vllm serve --model /data/models/Qwen3-8B',
        envs: [
          { key: 'HF_ENDPOINT', value: 'https://deploy.example', source: 'deployment_override', locked: false },
          { key: 'NCCL_SOCKET_IFNAME', value: 'eth0', source: 'platform', locked: true },
        ],
        args: [],
      },
    })
    const wrapper = shallowMount(LlmLaunchPreview, {
      propsData: {
        payload: { llm_deployment_id: 'dep-1', llm_sku_id: 'sku-1' },
        value: [],
        backendEnvs: [{ key: 'HF_ENDPOINT', value: 'https://deploy.example' }],
      },
      mocks: {
        $t: key => key,
        $te: () => true,
        $message: { success: jest.fn() },
        $http: { post },
      },
      stubs: ['a-card', 'a-alert', 'a-input', 'a-textarea', 'a-tag', 'a-tooltip', 'a-icon', 'a-button'],
    })
    expect(wrapper.vm.hasSource).toBe(true)
    await wrapper.vm.requestPreview()
    expect(post).toHaveBeenCalledWith(
      '/v1/llm_deployments/launch-preview',
      expect.objectContaining({
        llm_deployment_id: 'dep-1',
        backend_envs: [{ key: 'HF_ENDPOINT', value: 'https://deploy.example' }],
      }),
    )

    const hfEnv = wrapper.vm.envs.find(env => env.key === 'HF_ENDPOINT')
    wrapper.vm.onEnvValueChange(hfEnv, 'https://new.example')
    expect(wrapper.emitted('update:backendEnvs')[0]).toEqual([
      [{ key: 'HF_ENDPOINT', value: 'https://new.example' }],
    ])

    wrapper.vm.newEnvKey = 'DEBUG'
    wrapper.vm.newEnvValue = '1'
    wrapper.vm.addEnv()
    expect(wrapper.emitted('update:backendEnvs')[1]).toEqual([
      [
        { key: 'HF_ENDPOINT', value: 'https://new.example' },
        { key: 'DEBUG', value: '1' },
      ],
    ])

    wrapper.vm.removeEnvOverride('HF_ENDPOINT')
    expect(wrapper.emitted('update:backendEnvs')[2]).toEqual([
      [{ key: 'DEBUG', value: '1' }],
    ])

    wrapper.vm.resetEnvs()
    expect(wrapper.emitted('update:backendEnvs')[3]).toEqual([[]])
    wrapper.destroy()
  })

  it('keeps argument row position when preview ordering changes', async () => {
    const gpuArg = {
      key: 'gpu-memory-utilization',
      flag: '--gpu-memory-utilization',
      value: '0.35',
      source: 'auto',
      locked: false,
      overridable: true,
    }
    const modelArg = {
      key: 'model',
      flag: '--model',
      value: '/data/models/Qwen3-8B',
      source: 'platform',
      locked: true,
      overridable: false,
    }
    const post = jest.fn()
      .mockResolvedValueOnce({ data: { engine: 'vllm', command: 'cmd', envs: [], args: [gpuArg, modelArg] } })
      .mockResolvedValueOnce({ data: { engine: 'vllm', command: 'cmd2', envs: [], args: [modelArg, gpuArg] } })
    const wrapper = shallowMount(LlmLaunchPreview, {
      propsData: {
        payload: { llm_sku_id: 'sku-1' },
        value: [],
      },
      mocks: {
        $t: key => key,
        $te: () => true,
        $message: { success: jest.fn() },
        $http: { post },
      },
      stubs: ['a-card', 'a-alert', 'a-input', 'a-textarea', 'a-tag', 'a-tooltip', 'a-icon', 'a-button'],
    })
    await wrapper.vm.requestPreview()
    expect(wrapper.vm.visibleArgs.map(arg => arg.key)).toEqual(['gpu-memory-utilization', 'model'])
    wrapper.vm.overrideMap = { 'gpu-memory-utilization': '0.5' }
    await wrapper.vm.requestPreview()
    expect(wrapper.vm.visibleArgs.map(arg => arg.key)).toEqual(['gpu-memory-utilization', 'model'])
    wrapper.destroy()
  })

  it('keeps an override while clearing and retyping a value', async () => {
    const post = jest.fn().mockResolvedValue({
      data: {
        engine: 'vllm',
        command: 'vllm serve --model /data/models/Qwen3-8B',
        envs: [],
        args: [
          {
            key: 'gpu-memory-utilization',
            flag: '--gpu-memory-utilization',
            value: '0.35',
            source: 'auto',
            locked: false,
            overridable: true,
          },
        ],
      },
    })
    const wrapper = shallowMount(LlmLaunchPreview, {
      propsData: {
        payload: { llm_sku_id: 'sku-1' },
        value: [],
      },
      mocks: {
        $t: key => key,
        $te: () => true,
        $message: { success: jest.fn() },
        $http: { post },
      },
      stubs: ['a-card', 'a-alert', 'a-input', 'a-textarea', 'a-tag', 'a-tooltip', 'a-icon', 'a-button'],
    })
    await wrapper.vm.requestPreview()
    let arg = wrapper.vm.visibleArgs[0]
    wrapper.vm.onArgChange(arg, '')
    expect(wrapper.vm.overrideMap).toEqual({ 'gpu-memory-utilization': '' })
    expect(wrapper.emitted('input')[0]).toEqual([['--gpu-memory-utilization']])

    // Simulate the preview response after the override was cleared: its value
    // is empty and the source is now deployment_override.
    wrapper.vm.result = {
      ...wrapper.vm.result,
      args: [
        {
          key: 'gpu-memory-utilization',
          flag: '--gpu-memory-utilization',
          value: '',
          source: 'deployment_override',
          locked: false,
          overridable: true,
        },
      ],
    }
    arg = wrapper.vm.visibleArgs[0]
    wrapper.vm.onArgChange(arg, '')
    expect(wrapper.vm.overrideMap).toEqual({ 'gpu-memory-utilization': '' })
    expect(wrapper.emitted('input')[1]).toEqual([['--gpu-memory-utilization']])

    wrapper.vm.onArgChange(arg, '0.5')
    expect(wrapper.vm.overrideMap).toEqual({ 'gpu-memory-utilization': '0.5' })
    wrapper.vm.onArgChange(arg, '')
    expect(wrapper.vm.overrideMap).toEqual({ 'gpu-memory-utilization': '' })
    expect(wrapper.emitted('input')[3]).toEqual([['--gpu-memory-utilization']])
    wrapper.destroy()
  })

  it('skips preview request when target is missing', async () => {
    const post = jest.fn()
    const wrapper = shallowMount(LlmLaunchPreview, {
      propsData: {
        payload: { name: 'demo' },
        value: [],
      },
      mocks: {
        $t: key => key,
        $te: () => true,
        $message: { success: jest.fn() },
        $http: { post },
      },
      stubs: ['a-card', 'a-alert', 'a-input', 'a-textarea', 'a-tag', 'a-tooltip', 'a-icon', 'a-button'],
    })
    await wrapper.vm.requestPreview()
    expect(post).not.toHaveBeenCalled()
    wrapper.destroy()
  })
})
