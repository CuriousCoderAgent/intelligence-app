/** Generated at build time from content/ by scripts/lib/vite-deck.mjs. */
declare module 'virtual:deck-index' {
  /** ids: every card in the pack. quiz: the ones that carry a quiz question. */
  export const packs: { topic: string; file: string; ids: string[]; quiz: string[] }[]
}

interface ImportMetaEnv {
  /** Address of the Lumen server. Leave unset to run without accounts. */
  readonly VITE_API_URL?: string
}
