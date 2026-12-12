import { isNative } from './native.ts'

/**
 * The website. The phone app has no web address of its own, so shared cards
 * and these pages point at the website (VITE_PUBLIC_URL in .env.native).
 */
export const SITE_URL = String(import.meta.env.VITE_PUBLIC_URL ?? '') || `${location.origin}${location.pathname}`

/** Public pages on the website, in public/. Both app stores ask for these addresses. */
export const PRIVACY_URL = new URL('privacy', SITE_URL).href
export const SUPPORT_URL = new URL('support', SITE_URL).href

/**
 * Attributes for a link that leaves the app. In the phone app the shell opens
 * any outside address in the system browser; on the web it opens a new tab.
 */
export const outside = isNative ? {} : { target: '_blank', rel: 'noreferrer' }
