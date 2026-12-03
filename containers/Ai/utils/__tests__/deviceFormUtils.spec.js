import {
  DESKTOP_SHARING_MODE_VALUES,
  LLM_SHARING_MODE_VALUES,
  listSharingModesFromPciModelTypes,
  pickDefaultSharingMode,
} from '../deviceFormUtils'

jest.mock('@Compute/constants', () => ({
  isMthreadsVendor: () => false,
  mthreadsSgpuMemoryOptions: () => [],
}), { virtual: true })

describe('listSharingModesFromPciModelTypes', () => {
  it('keeps only modes present on pod pci_model_types', () => {
    const pci = [
      { hypervisor: 'pod', model: 'A100', sharing_mode: 'HAMI' },
      { hypervisor: 'pod', model: 'A100', sharing_mode: 'EXCLUSIVE' },
      { hypervisor: 'kvm', model: 'A100', sharing_mode: 'MPS' },
    ]
    expect(listSharingModesFromPciModelTypes(pci)).toEqual(['HAMI', 'EXCLUSIVE'])
  })

  it('intersects capability modes with a desktop whitelist', () => {
    const pci = [
      { hypervisor: 'pod', model: 'T4', sharing_mode: 'HAMI' },
      { hypervisor: 'pod', model: 'T4', sharing_mode: 'UNLIMITED' },
      { hypervisor: 'pod', model: 'T4', sharing_mode: 'EXCLUSIVE' },
    ]
    expect(listSharingModesFromPciModelTypes(pci, {
      allowedModes: DESKTOP_SHARING_MODE_VALUES,
    })).toEqual(['UNLIMITED', 'EXCLUSIVE'])
  })

  it('falls back to whitelist when capability has no pod modes', () => {
    expect(listSharingModesFromPciModelTypes([])).toEqual([...LLM_SHARING_MODE_VALUES])
    expect(listSharingModesFromPciModelTypes(
      [{ hypervisor: 'kvm', model: 'A100', sharing_mode: 'HAMI' }],
      { allowedModes: DESKTOP_SHARING_MODE_VALUES },
    )).toEqual([...DESKTOP_SHARING_MODE_VALUES])
  })

  it('resolves legacy NVIDIA_* types to sharing modes', () => {
    const pci = [
      { hypervisor: 'pod', model: 'V100', dev_type: 'NVIDIA_HAMI' },
      { hypervisor: 'pod', model: 'V100', dev_type: 'NVIDIA_MPS' },
    ]
    expect(listSharingModesFromPciModelTypes(pci)).toEqual(['HAMI', 'MPS'])
  })
})

describe('pickDefaultSharingMode', () => {
  it('prefers the requested mode when available', () => {
    expect(pickDefaultSharingMode(['UNLIMITED', 'EXCLUSIVE', 'HAMI'], 'HAMI')).toBe('HAMI')
  })

  it('falls back to the first available mode', () => {
    expect(pickDefaultSharingMode(['UNLIMITED', 'EXCLUSIVE'], 'HAMI')).toBe('UNLIMITED')
  })

  it('falls back to DEFAULT_SHARING_MODE when empty', () => {
    expect(pickDefaultSharingMode([], 'HAMI')).toBe('HAMI')
  })
})
