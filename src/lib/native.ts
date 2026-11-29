/**
 * The bridge between this web app and the native shell in mobile/.
 *
 * On iOS and Android the app runs inside a web view that the shell fills with
 * a single-file build of this code (`npm run build:native`). The shell gives
 * it what a web page cannot have: the system share sheet, haptics, sign-in
 * through the system browser, the Android back button, and a native copy of
 * the reader's progress. In a browser none of this exists and every function
 * here quietly does nothing.
 */

export type ToNative =
  | { type: 'ready' }
  | { type: 'share'; title: string; text: string; url: string }
  | { type: 'haptic'; kind: 'tap' | 'success' }
  | { type: 'signin'; url: string; returnUrl: string }
  | { type: 'persist'; key: string; value: string | null }
  | { type: 'reload' }
  | { type: 'exit' }

export type FromNative =
  | { type: 'signin'; fragment: string }
  | { type: 'back' }
  | { type: 'active'; active: boolean }
  | { type: 'insets'; top: number; bottom: number }

/**
 * The version of the two message lists above. The shell only loads a web build
 * that speaks its version, so raise this, and BRIDGE in mobile/App.tsx, when a
 * change here would confuse an older shell. Adding a message that an older
 * shell can safely ignore does not need it.
 */
export const BRIDGE = 1

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage(message: string): void }
    /** Set by the shell before the app starts: values to restore if the web view's own storage is empty. */
    __lumenRestore?: Record<string, string | undefined>
    /** Set by the shell: the notch and home-indicator margins, in CSS pixels. */
    __lumenInsets?: { top: number; bottom: number }
    __lumenFromNative?: (event: FromNative) => void
  }
}

export const isNative = typeof window !== 'undefined' && Boolean(window.ReactNativeWebView)

/** Where sign-in sends the reader back to. The scheme is registered by the app in mobile/app.json. */
export const NATIVE_RETURN_URL = 'lumen://signin'

export function postNative(message: ToNative): void {
  window.ReactNativeWebView?.postMessage(JSON.stringify(message))
}

const listeners = new Set<(event: FromNative) => void>()
if (typeof window !== 'undefined') {
  window.__lumenFromNative = (event) => listeners.forEach((listener) => listener(event))
}

/** Listens for events from the shell. Returns a function that stops listening. */
export function onNative(listener: (event: FromNative) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** A value the shell saved earlier, for when the web view's storage has been cleared by the system. */
export const restored = (key: string): string | undefined =>
  typeof window !== 'undefined' ? window.__lumenRestore?.[key] : undefined

const pending = new Map<string, string | null>()
let timer: ReturnType<typeof setTimeout> | undefined

const flush = () => {
  timer = undefined
  for (const [key, value] of pending) postNative({ type: 'persist', key, value })
  pending.clear()
}

/**
 * Asks the shell to keep a copy of a stored value. Writes are batched, since
 * the reading record is saved every few seconds and need not cross the bridge
 * each time. `now` sends it at once, for when the app is about to go away.
 */
export function persistNative(key: string, value: string | null, now = false): void {
  if (!isNative) return
  pending.set(key, value)
  if (now) {
    if (timer) clearTimeout(timer)
    flush()
  } else {
    timer ??= setTimeout(flush, 15_000)
  }
}

/** Applies the device's notch and home-indicator margins, which a web view cannot always measure itself. */
export function applyNativeInsets(insets = typeof window !== 'undefined' ? window.__lumenInsets : undefined): void {
  if (!insets) return
  document.documentElement.style.setProperty('--safe-top', `${insets.top}px`)
  document.documentElement.style.setProperty('--safe-bottom', `${insets.bottom}px`)
}

// ---------------------------------------------------------------- is anyone looking?

// A web view is not always told when its app goes to the background, so the
// shell says so itself. In a browser this is simply the tab's visibility.
let appActive = true
const watchers = new Set<() => void>()
const changed = () => watchers.forEach((watcher) => watcher())

export const isVisible = (): boolean => appActive && document.visibilityState === 'visible'

/** Calls back whenever isVisible() may have changed. Returns a function that stops listening. */
export function onVisibility(watcher: () => void): () => void {
  watchers.add(watcher)
  return () => watchers.delete(watcher)
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', changed)
  onNative((event) => {
    if (event.type === 'insets') applyNativeInsets(event)
    if (event.type === 'active' && event.active !== appActive) {
      appActive = event.active
      changed()
    }
  })
}
