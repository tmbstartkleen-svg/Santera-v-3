import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const appPath = path.join(root, 'frontend', 'src', 'App.jsx')

if (!fs.existsSync(appPath)) {
  throw new Error(`App.jsx not found at ${appPath}. Run this script from the repository root.`)
}

let source = fs.readFileSync(appPath, 'utf8')
const original = source

const importLine = "import SanteraCopilot from './components/SanteraCopilot'"

if (!source.includes(importLine)) {
  const anchor = "import ProductivityCenter from './components/ProductivityCenter'"
  if (!source.includes(anchor)) {
    throw new Error('Could not locate ProductivityCenter import in App.jsx.')
  }
  source = source.replace(anchor, `${anchor}\n${importLine}`)
}

const productivityBlock = `      <ProductivityCenter
        open={productivityOpen}
        onClose={() => setProductivityOpen(false)}
        onNavigate={nextView => { setView(nextView); setSearch('') }}
        onSelectFacility={facility => { setSelectedFacility(facility); setView('facilities') }}
        facilities={facilities}
        recalls={recalls}
        projects={projects}
        currentSearch={search}
        onApplySearch={setSearch}
      />`

const copilotBlock = `${productivityBlock}\n\n      <SanteraCopilot
        facilities={facilities}
        recalls={recalls}
        projects={projects}
        onNavigate={nextView => {
          setView(nextView)
          setSearch('')
        }}
        onSelectFacility={facility => {
          setSelectedFacility(facility)
          setView('facilities')
          setSearch('')
        }}
      />`

if (!source.includes('<SanteraCopilot')) {
  if (!source.includes(productivityBlock)) {
    throw new Error('Could not locate ProductivityCenter render block in App.jsx.')
  }
  source = source.replace(productivityBlock, copilotBlock)
}

if (source === original) {
  console.log('Santera Copilot is already integrated. No changes were needed.')
  process.exit(0)
}

const backupPath = `${appPath}.before-santera-copilot`
if (!fs.existsSync(backupPath)) {
  fs.copyFileSync(appPath, backupPath)
}

fs.writeFileSync(appPath, source)

console.log('Santera Copilot integrated successfully.')
console.log(`Updated: ${appPath}`)
console.log(`Backup:  ${backupPath}`)
console.log('Run: node scripts/integrate-santera-copilot.mjs')
