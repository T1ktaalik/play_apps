// One-off converter: Agisoft camera export -> Potree Images360 coordinates.txt format.
// Input columns:  Label Enable X Y Z Yaw Pitch Roll ... X_est Y_est Z_est Yaw_est Pitch_est Roll_est ...
// Output columns: File  Time  Long  Lat  Alt  course  pitch  roll   (tab separated)
import { readFileSync, writeFileSync } from 'node:fs'

const file = process.argv[2] ?? 'public/data/coordinates/paramony-coordinates-500.txt'

const text = readFileSync(file, 'utf8')
const lines = text.split(/\r?\n/)

const headerIdx = lines.findIndex((l) => l.trim().startsWith('#Label'))
if (headerIdx === -1) {
  throw new Error('Header line starting with "#Label" not found')
}

const header = lines[headerIdx].replace(/^#/, '').split('\t').map((s) => s.trim())
const col = (name) => {
  const i = header.indexOf(name)
  if (i === -1) throw new Error(`Column "${name}" not found in header`)
  return i
}

const iLabel = col('Label')
const iX = col('X_est')
const iY = col('Y_est')
const iZ = col('Z_est')
const iYaw = col('Yaw_est')
const iPitch = col('Pitch_est')
const iRoll = col('Roll_est')

const out = ['File\tTime\tLong\tLat\tAlt\tcourse\tpitch\troll']
let count = 0

for (let i = headerIdx + 1; i < lines.length; i++) {
  const line = lines[i]
  if (line.trim().length === 0) continue

  const c = line.split('\t')
  const get = (idx) => (c[idx] ?? '').trim()
  const label = get(iLabel)
  if (!label) continue

  out.push([label, '0', get(iX), get(iY), get(iZ), get(iYaw), get(iPitch), get(iRoll)].join('\t'))
  count++
}

writeFileSync(file, out.join('\n') + '\n', 'utf8')
console.log(`Converted ${count} rows -> ${file}`)
