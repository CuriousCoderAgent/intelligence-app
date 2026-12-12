import type { Category, CategoryId } from '../types.ts'
import topics from '../../content/topics.json'

const ALL: Category[] = topics
const BY_ID = new Map(ALL.map((category) => [category.id, category]))

/**
 * A topic marked `"private": true` in content/topics.json stays out of the app
 * unless this device has unlocked it. Opening the app once with `#private=on`
 * at the end of the address unlocks it, and `#private=off` hides it again. The
 * choice is kept on the device, apart from the reader's record.
 */
const UNLOCK_KEY = 'lumen.private'

function readUnlock(): boolean {
  // The phone app is built without private topics (scripts/lib/vite-deck.mjs),
  // and has no way to unlock anything.
  if (import.meta.env.MODE === 'native') return false
  try {
    const command = /^#private=(on|off)$/.exec(location.hash)?.[1]
    if (command) {
      if (command === 'on') localStorage.setItem(UNLOCK_KEY, '1')
      else localStorage.removeItem(UNLOCK_KEY)
      // Clear the command so it is not mistaken for a link to a card.
      history.replaceState(null, '', location.pathname + location.search)
    }
    return localStorage.getItem(UNLOCK_KEY) === '1'
  } catch {
    return false
  }
}

/** Whether this device shows private topics. Fixed for the visit. */
export const PRIVATE_UNLOCKED = readUnlock()

/** True for a private topic, whether or not this device has unlocked it. */
export const isPrivateTopic = (id: CategoryId): boolean => BY_ID.get(id)?.private === true

/** The topics this device shows. */
export const CATEGORIES: Category[] = ALL.filter((category) => PRIVATE_UNLOCKED || !category.private)

/** Falls back to the first topic so an unknown id can never crash a card. */
export const categoryOf = (id: CategoryId): Category => BY_ID.get(id) ?? CATEGORIES[0]
