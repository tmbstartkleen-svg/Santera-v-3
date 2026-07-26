import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const root = process.cwd()
const appPath = path.join(root, 'frontend', 'src', 'App.jsx')

if (!fs.existsSync(appPath)) {
  console.error(`App.jsx not found at ${appPath}`)
  process.exit(1)
}

let source = fs.readFileSync(appPath, 'utf8')
const original = source
const backupPath = `${appPath}.before-crm-${Date.now()}.bak`

function insertAfter(anchor, addition, label) {
  if (source.includes(addition.trim())) return
  if (!source.includes(anchor)) {
    throw new Error(`Could not locate ${label} anchor: ${anchor}`)
  }
  source = source.replace(anchor, `${anchor}\n${addition}`)
}

function replaceOnce(search, replacement, label) {
  if (source.includes(replacement)) return
  if (!source.includes(search)) {
    throw new Error(`Could not locate ${label}`)
  }
  source = source.replace(search, replacement)
}

try {
  insertAfter(
    "import ProductivityCenter from './components/ProductivityCenter'",
    "import CRMPage from './components/CRMPage'",
    'CRM import'
  )

  replaceOnce(
    "    facilities: 'Facility Database',\n    map: 'Facility Map',",
    "    facilities: 'Facility Database',\n    crm: 'Executive CRM & Outreach',\n    map: 'Facility Map',",
    'CRM page title'
  )

  replaceOnce(
    "        const destinations = { f: 'facilities', t: 'route', r: 'recalls', c: 'construction', d: 'dashboard' }",
    "        const destinations = { f: 'facilities', t: 'route', r: 'recalls', c: 'construction', d: 'dashboard', m: 'crm' }",
    'CRM keyboard shortcut'
  )

  const facilitiesBlock = `            {view === 'facilities' && (\n  <>\n    <GeocodingPanel />\n\n    <FacilitiesPage\n      facilities={facilities}\n      search={search}\n      onSelectFacility={setSelectedFacility}\n    />\n  </>\n)}`

  const facilitiesWithCrm = `${facilitiesBlock}\n\n            {view === 'crm' && (\n              <CRMPage\n                facilities={facilities}\n                onSelectFacility={setSelectedFacility}\n              />\n            )}`

  replaceOnce(facilitiesBlock, facilitiesWithCrm, 'CRM render block')

  if (source === original) {
    console.log('CRM integration is already present. No changes needed.')
    process.exit(0)
  }

  fs.writeFileSync(backupPath, original)
  fs.writeFileSync(appPath, source)

  console.log('CRM integration completed successfully.')
  console.log(`Backup created: ${backupPath}`)
  console.log('Next command: npm run build')
} catch (error) {
  console.error(`CRM integration failed: ${error.message}`)
  process.exit(1)
}
