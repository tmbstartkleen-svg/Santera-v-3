import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const appPath = path.join(root, 'frontend', 'src', 'App.jsx')

if (!fs.existsSync(appPath)) {
  throw new Error(`App.jsx not found at ${appPath}. Run this script from the repository root.`)
}

let source = fs.readFileSync(appPath, 'utf8')
const original = source

const importLine = "import MissionControl from './components/MissionControl'"

if (!source.includes(importLine)) {
  const anchor = "import ProductivityCenter from './components/ProductivityCenter'"

  if (!source.includes(anchor)) {
    throw new Error('Could not locate the ProductivityCenter import in App.jsx.')
  }

  source = source.replace(anchor, `${anchor}\n${importLine}`)
}

const oldDashboardBlock = `{view === 'dashboard' && (\n              <Dashboard\n                recalls={recalls}\n                projects={projects}\n                facilities={facilities}\n              />\n            )}`

const newDashboardBlock = `{view === 'dashboard' && (\n              <MissionControl\n                recalls={recalls}\n                projects={projects}\n                facilities={facilities}\n                onNavigate={nextView => {\n                  setView(nextView)\n                  setSearch('')\n                }}\n              />\n            )}`

if (source.includes(oldDashboardBlock)) {
  source = source.replace(oldDashboardBlock, newDashboardBlock)
} else if (!source.includes('<MissionControl')) {
  throw new Error('Could not locate the existing dashboard render block in App.jsx.')
}

source = source.replace(
  "dashboard: 'Intelligence Overview'",
  "dashboard: 'Mission Control'"
)

if (source === original) {
  console.log('Mission Control is already integrated. No changes were needed.')
  process.exit(0)
}

const backupPath = `${appPath}.before-mission-control`
if (!fs.existsSync(backupPath)) {
  fs.copyFileSync(appPath, backupPath)
}

fs.writeFileSync(appPath, source)

console.log('Mission Control integrated successfully.')
console.log(`Updated: ${appPath}`)
console.log(`Backup:  ${backupPath}`)
