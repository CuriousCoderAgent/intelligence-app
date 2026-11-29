/**
 * Which build of the web app to show.
 *
 * The app ships with one (web/bundle.json, written by `npm run bundle`). Cards
 * are added to the deck every day, so on each launch the shell also asks the
 * website whether a newer build exists and, if so, saves it for the next
 * launch. A reader therefore gets new cards without an update from the store,
 * and the app still opens with no connection at all.
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Directory, File, Paths } from 'expo-file-system'
import { BRIDGE, UPDATE_URL } from './config'

export interface WebMeta {
  /** Identifies one exact build. */
  version: string
  /** When it was built, in milliseconds. The later build wins. */
  builtAt: number
  /** The message version it speaks. Must equal BRIDGE. */
  bridge: number
  /** Length of the page in characters, to recognise a file that was cut short. */
  length: number
}

export interface Web {
  meta: WebMeta
  html: string
}

// Generated, not committed: see scripts/build-native.mjs.
const shipped = require('./web/bundle.json') as Web

const META_KEY = 'shell.web'
const folder = new Directory(Paths.document, 'web')
const saved = new File(folder, 'app.html')

const isMeta = (value: unknown): value is WebMeta => {
  const meta = value as WebMeta
  return typeof meta?.version === 'string' && Number.isFinite(meta.builtAt) && Number.isFinite(meta.bridge) && Number.isFinite(meta.length)
}

/** The newest usable build on this phone: the shipped one, or a later one saved since. */
export async function currentWeb(): Promise<Web> {
  try {
    const meta: unknown = JSON.parse((await AsyncStorage.getItem(META_KEY)) ?? 'null')
    // After an update from the store, the shipped build may be the newer one.
    if (isMeta(meta) && meta.bridge === BRIDGE && meta.builtAt > shipped.meta.builtAt && saved.exists) {
      const html = await saved.text()
      if (html.length === meta.length) return { meta, html }
    }
  } catch {
    // An unreadable download is simply not used.
  }
  return shipped
}

/** Saves a newer build from the website, if there is one, for the next launch. Fails silently when offline. */
export async function fetchNewerWeb(current: WebMeta): Promise<void> {
  try {
    const meta: unknown = await (await fetch(`${UPDATE_URL}/version.json`, { cache: 'no-store' })).json()
    if (!isMeta(meta) || meta.bridge !== BRIDGE || meta.version === current.version || meta.builtAt <= current.builtAt) return

    const response = await fetch(`${UPDATE_URL}/app.html`, { cache: 'no-store' })
    const html = await response.text()
    // The website may have been rebuilt between the two requests; then try again next launch.
    if (!response.ok || html.length !== meta.length || !html.includes('<div id="root">')) return

    // Forget the old download before touching its file, so a half-written file is never trusted.
    await AsyncStorage.removeItem(META_KEY)
    if (!folder.exists) folder.create({ intermediates: true })
    if (!saved.exists) saved.create()
    await saved.write(html)
    await AsyncStorage.setItem(META_KEY, JSON.stringify(meta))
  } catch {
    // No connection, or no room: the build already on the phone keeps working.
  }
}
