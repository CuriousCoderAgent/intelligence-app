/**
 * The version of the messages exchanged with the web app. It must equal BRIDGE
 * in ../src/lib/native.ts: the shell refuses a downloaded web build that speaks
 * a different version.
 */
export const BRIDGE = 1

/**
 * The address the web view believes it is at. Nothing is served there; it only
 * gives the page a stable, secure origin, so its storage persists and the
 * server can recognise the app. It must be listed in the server's
 * ALLOWED_ORIGINS, without the final slash.
 */
export const BASE_URL = 'https://app.lumen.invalid/'

/** Where newer builds of the web app are published. See scripts/build-native.mjs. */
export const UPDATE_URL = 'https://intelligence-app-nine.vercel.app/native'

/** Sign-in may only be opened on the server, and only come back to this address. */
export const API_URL = 'https://api-production-3ea7ab67.up.railway.app'
export const SIGNIN_RETURN_URL = 'lumen://signin'

/** The web app's stored values that the shell keeps a copy of: the reading record and the session. */
export const KEPT_KEYS = ['lumen.v1', 'lumen.session'] as const

/** The colour behind everything, shown for the instant before the page draws. */
export const BACKGROUND = '#0e0f33'
