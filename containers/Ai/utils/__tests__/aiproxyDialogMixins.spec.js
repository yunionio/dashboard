const fs = require('fs')
const path = require('path')

const AI_ROOT = path.resolve(__dirname, '../..')

function listVueFiles (dir, files = []) {
  fs.readdirSync(dir).forEach(name => {
    const p = path.join(dir, name)
    const stat = fs.statSync(p)
    if (stat.isDirectory()) {
      if (name !== 'node_modules') listVueFiles(p, files)
    } else if (p.endsWith('.vue')) {
      files.push(p)
    }
  })
  return files
}

describe('aiproxy dialog mixins', () => {
  it('keeps DialogMixin and WindowsMixin together so dialogs can be destroyed', () => {
    const missing = listVueFiles(AI_ROOT).filter(file => {
      const source = fs.readFileSync(file, 'utf8')
      if (!/mixins:\s*\[[^\]]*DialogMixin/.test(source)) return false
      return !/mixins:\s*\[[^\]]*WindowsMixin/.test(source)
    }).map(file => path.relative(AI_ROOT, file))
    expect(missing).toEqual([])
  })
})
