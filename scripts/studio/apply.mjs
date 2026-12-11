// Puts results of a studio run into the deck, once a person has read them.
//
//   node scripts/studio/apply.mjs studio-out/pilot-1                 every card of the run
//   node scripts/studio/apply.mjs studio-out/pilot-1 sci-petrichor   only the cards named
//   ... --text   only the wording        ... --pictures   only the pictures
//
// Wording is written into the card's pack file in content/. Pictures are put
// in image-inbox/, where `npm run images` turns them into what the app ships.
// Run `npm run sync` afterwards.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CONTENT_DIR } from '../lib/deck.mjs'

const args = process.argv.slice(2)
const flags = new Set(args.filter((arg) => arg.startsWith('--')))
const [dir, ...only] = args.filter((arg) => !arg.startsWith('--'))
if (!dir || !existsSync(join(dir, 'cards'))) {
  console.error('Usage: node scripts/studio/apply.mjs <run folder> [card id ...] [--text | --pictures]')
  process.exit(1)
}
const text = !flags.has('--pictures')
const pictures = !flags.has('--text')

const results = readdirSync(join(dir, 'cards'))
  .filter((file) => file.endsWith('.json'))
  .map((file) => JSON.parse(readFileSync(join(dir, 'cards', file), 'utf8')))
  .filter((result) => !only.length || only.includes(result.id))

let rewritten = 0
let drawn = 0
for (const result of results) {
  if (text && result.after && !result.errors.some((error) => error.startsWith('edit'))) {
    const path = join(CONTENT_DIR, result.topic, result.pack)
    const pack = JSON.parse(readFileSync(path, 'utf8'))
    const card = pack.find((entry) => entry.id === result.id)
    const changed = Object.keys(result.after).filter((field) => card[field] !== result.after[field])
    if (changed.length) {
      Object.assign(card, result.after)
      writeFileSync(path, `${JSON.stringify(pack, null, 2)}\n`)
      rewritten += 1
      console.log(`${result.id}: ${changed.join(', ')} updated`)
    }
  }
  const png = join(dir, 'png', `${result.id}.png`)
  if (pictures && existsSync(png)) {
    mkdirSync('image-inbox', { recursive: true })
    copyFileSync(png, join('image-inbox', `${result.id}.png`))
    drawn += 1
  }
}
console.log(`${rewritten} card(s) reworded, ${drawn} picture(s) placed in image-inbox/.`)
if (drawn) console.log('Next: npm run images && npm run sync')
else if (rewritten) console.log('Next: npm run sync')
