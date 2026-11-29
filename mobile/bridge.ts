/**
 * The messages between the web app and this shell. These types are a copy of
 * the ones in ../src/lib/native.ts, which is where the protocol is described.
 * Change both together.
 */
export type FromWeb =
  | { type: 'ready' }
  | { type: 'share'; title: string; text: string; url: string }
  | { type: 'haptic'; kind: 'tap' | 'success' }
  | { type: 'signin'; url: string; returnUrl: string }
  | { type: 'persist'; key: string; value: string | null }
  | { type: 'reload' }
  | { type: 'exit' }

export type ToWeb =
  | { type: 'signin'; fragment: string }
  | { type: 'back' }
  | { type: 'active'; active: boolean }
  | { type: 'insets'; top: number; bottom: number }

/** JSON that is safe to place inside a script element or a line of injected code. */
export const literal = (value: unknown): string =>
  JSON.stringify(value).replace(/</g, '\\u003c')

/** The code that delivers a message to the page. */
export const deliver = (message: ToWeb): string => `window.__lumenFromNative&&window.__lumenFromNative(${literal(message)});true;`

/**
 * The page with its starting values written in ahead of its own code: the
 * stored values to fall back on, and the notch and home-indicator margins.
 * Writing them into the page is the one way that is certain to run first on
 * both platforms.
 */
export function withBoot(html: string, restore: Record<string, string>, insets: { top: number; bottom: number }): string {
  const boot = `<script>window.__lumenRestore=${literal(restore)};window.__lumenInsets=${literal(insets)}</script>`
  return html.replace('<head>', () => `<head>${boot}`)
}
