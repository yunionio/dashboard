import {
  catalogBackendParameterRows,
  customizedArgsToBackendParameters,
  backendParametersToCustomizedArgs,
} from '../backendParameters'

describe('backendParameters', () => {
  it('renders catalog preset parameters as editable rows', () => {
    const rows = catalogBackendParameterRows({
      backend_parameters: [
        '--max-model-len=8192',
        '--enable-auto-tool-choice',
        '--kv-transfer-config={"kv_connector":"LMCacheMPConnector","extra":{"x":"a=b"}}',
      ],
    })
    expect(rows).toEqual([
      { key: 'max-model-len', value: '8192' },
      { key: 'enable-auto-tool-choice', value: '' },
      { key: 'kv-transfer-config', value: '{"kv_connector":"LMCacheMPConnector","extra":{"x":"a=b"}}' },
    ])
  })

  it('keeps the last value for duplicate keys and preserves order', () => {
    const rows = catalogBackendParameterRows({
      backend_parameters: [
        '--max-model-len=4096',
        '--dtype=bfloat16',
        '--max-model-len=8192',
        '--dtype=bfloat16',
        ' ',
      ],
    })
    expect(rows).toEqual([
      { key: 'max-model-len', value: '8192' },
      { key: 'dtype', value: 'bfloat16' },
    ])
    expect(customizedArgsToBackendParameters(rows)).toEqual([
      '--max-model-len=8192',
      '--dtype=bfloat16',
    ])
  })

  it('round-trips values with spaces and equals signs', () => {
    const rows = backendParametersToCustomizedArgs([
      '--chat-template-kwargs={"enable_thinking": false}',
      '--prompt-extra=a b=c',
    ])
    expect(rows).toEqual([
      { key: 'chat-template-kwargs', value: '{"enable_thinking": false}' },
      { key: 'prompt-extra', value: 'a b=c' },
    ])
    expect(customizedArgsToBackendParameters(rows)).toEqual([
      '--chat-template-kwargs={"enable_thinking": false}',
      '--prompt-extra=a b=c',
    ])
  })
})
