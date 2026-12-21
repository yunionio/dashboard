import PageListTable from '../Table.vue'

jest.mock('@/utils/common/tag', () => ({ getTagTitle: () => '' }), { virtual: true })
jest.mock('@/utils/auth', () => ({ hasPermission: () => true }), { virtual: true })
jest.mock('@/utils/storage', () => ({ get: () => null, set: () => {} }), { virtual: true })
jest.mock('@/utils/resizeEvent', () => ({ addResizeListener: jest.fn(), removeResizeListener: jest.fn() }), { virtual: true })
jest.mock('@/sections/TreeProject', () => ({ name: 'TreeProject', render: h => h('div') }), { virtual: true })
jest.mock('@/mixins/windows', () => ({ data: () => ({}), methods: {} }), { virtual: true })
jest.mock('./MultipleSort', () => ({ name: 'MultipleSort', render: h => h('div') }), { virtual: true })
jest.mock('../Actions', () => ({ name: 'Actions', render: h => h('div') }), { virtual: true })

function triggerCellClick (rowClick, target) {
  PageListTable.methods.handleCellClick.call(
    { rowClick },
    { row: { id: 'row-1' }, $event: { target } },
  )
}

describe('PageListTable row click', () => {
  it('calls rowClick when clicking a regular cell', () => {
    const rowClick = jest.fn()
    const target = document.createElement('span')
    triggerCellClick(rowClick, target)
    expect(rowClick).toHaveBeenCalledWith({ id: 'row-1' })
  })

  it('ignores clicks on links, buttons and form controls', () => {
    const rowClick = jest.fn()
    const link = document.createElement('a')
    const linkText = document.createElement('span')
    link.appendChild(linkText)
    triggerCellClick(rowClick, linkText)

    const button = document.createElement('button')
    const buttonIcon = document.createElement('i')
    button.appendChild(buttonIcon)
    triggerCellClick(rowClick, buttonIcon)

    const checkbox = document.createElement('div')
    checkbox.className = 'vxe-cell--checkbox'
    const checkboxInner = document.createElement('span')
    checkbox.appendChild(checkboxInner)
    triggerCellClick(rowClick, checkboxInner)

    expect(rowClick).not.toHaveBeenCalled()
  })
})
