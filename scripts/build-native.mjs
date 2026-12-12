// Builds the web app into one self-contained HTML file for the iOS and Android
// app in mobile/, which shows it in a web view.
//
//   node scripts/build-native.mjs          writes mobile/web/bundle.json, which the app is built with
//   node scripts/build-native.mjs --site   writes dist/native/, which the website serves
//
// The copy on the website is how the installed app gets new cards without a
// new release: on launch it asks for native/version.json and, if that names a
// newer build than the one it holds, downloads native/app.html for next time.
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { build } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const forSite = process.argv.includes('--site')

// Card pictures are folded into the page, and the page is downloaded again
// whenever it changes, so the app carries copies sized for a phone screen.
const cards = `${root}src/assets/cards/`
const phoneCards = `${root}dist-native-cards/`
await rm(phoneCards, { recursive: true, force: true })
await mkdir(phoneCards, { recursive: true })
for (const file of await readdir(cards)) {
  if (!/\.(webp|avif|jpe?g|png)$/i.test(file)) continue
  const id = file.replace(/\.\w+$/, '')
  await sharp(cards + file).resize({ width: 720, withoutEnlargement: true }).webp({ quality: 62 }).toFile(`${phoneCards}${id}.webp`)
}

// The phone app has no accounts. A server address set on the build host would
// otherwise win over .env.native, so blank it here as well.
process.env.VITE_API_URL = ''
await build({ root, mode: 'native', logLevel: 'warn' })
await rm(phoneCards, { recursive: true, force: true })

const out = `${root}dist-native/`
let html = await readFile(`${out}index.html`, 'utf8')

// A closing script tag inside the code would end the element early.
const asset = async (path) => (await readFile(out + path.replace(/^\.\//, ''), 'utf8')).replace(/<\/(script|style)/gi, '<\\/$1')
const replaceOnce = async (pattern, wrap, what) => {
  const match = html.match(pattern)
  if (!match) throw new Error(`build-native: the built page has no ${what}.`)
  const content = wrap(await asset(match[1]))
  // A function, so that "$" in the code is not read as a replacement pattern.
  html = html.replace(match[0], () => content)
}
await replaceOnce(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (code) => `<script type="module">${code}</script>`, 'script')
await replaceOnce(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/, (css) => `<style>${css}</style>`, 'stylesheet')

// Icons and link-preview tags mean nothing inside the app, and would be requests that fail.
html = html.replace(/^\s*<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*>\r?\n/gm, '').replace(/^\s*<meta (?:property="og:|name="twitter:)[^>]*>\r?\n/gm, '').replace(/^\s*<!--.*?-->\r?\n/gm, '')

const leftover = html.match(/(?:src|href)="\.\/[^"]*"/)
if (leftover) throw new Error(`build-native: the page still loads a separate file: ${leftover[0]}`)

const bridge = Number((await readFile(`${root}src/lib/native.ts`, 'utf8')).match(/^export const BRIDGE = (\d+)$/m)?.[1])
if (!bridge) throw new Error('build-native: could not read BRIDGE from src/lib/native.ts.')

const meta = {
  // Identifies this exact build. The app downloads a build only if this differs from the one it holds.
  version: createHash('sha256').update(html).digest('hex').slice(0, 16),
  // When it was built, so the app can tell which of two builds is the newer.
  builtAt: Date.now(),
  // The version of the messages between the page and the app (src/lib/native.ts).
  bridge,
  // Length in characters, to recognise a download that was cut short.
  length: html.length,
}

if (forSite) {
  await mkdir(`${root}dist/native`, { recursive: true })
  await writeFile(`${root}dist/native/app.html`, html)
  await writeFile(`${root}dist/native/version.json`, JSON.stringify(meta))
} else {
  await mkdir(`${root}mobile/web`, { recursive: true })
  await writeFile(`${root}mobile/web/bundle.json`, JSON.stringify({ meta, html }))
}
await rm(out, { recursive: true })

console.log(`Native build ${meta.version}: ${(Buffer.byteLength(html) / 1024).toFixed(0)} kB -> ${forSite ? 'dist/native/' : 'mobile/web/bundle.json'}`)
