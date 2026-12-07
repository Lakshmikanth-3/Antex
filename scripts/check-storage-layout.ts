// Compares Tenor's storage layout with the committed snapshot.
// The Refusal room (src/lib/refusal.ts) writes to hardcoded storage slots,
// so any drift must be reviewed and the snapshot and refusal.ts updated together.
// Usage: bun scripts/check-storage-layout.ts <current.json> <snapshot.json> [--write]
import { readFileSync, writeFileSync } from 'node:fs'

type Entry = { label: string; slot: string; offset: number; type: string }

const [current, snapshot, flag] = process.argv.slice(2)
if (!current || !snapshot) {
  console.error('Usage: bun scripts/check-storage-layout.ts <current.json> <snapshot.json> [--write]')
  process.exit(2)
}

const raw = JSON.parse(readFileSync(current, 'utf8')) as { storage: Entry[] }
const now: Entry[] = raw.storage.map(({ label, slot, offset, type }) => ({ label, slot, offset, type }))

if (flag === '--write') {
  writeFileSync(snapshot, JSON.stringify(now, null, 2) + '\n')
  console.log(`Wrote ${now.length} entries to ${snapshot}`)
} else {
  const saved = JSON.parse(readFileSync(snapshot, 'utf8')) as Entry[]
  if (JSON.stringify(now) !== JSON.stringify(saved)) {
    console.error('Tenor storage layout changed. Update src/lib/refusal.ts slots, then refresh the snapshot with --write.')
    process.exit(1)
  }
  console.log(`Storage layout matches (${now.length} entries).`)
}
