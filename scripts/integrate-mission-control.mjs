import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const appPath = path.join(root, 'frontend', 'src', 'App.jsx')

if (!fs.existsSync(appPath)) {
  throw new Error(`App.jsx not found at ${appPath}. Run this script from the repository root.`)
}

let source = fs.readFileSync(appPath, 'utf8')

const importLine = "import MissionControl from './components/MissionControl'"