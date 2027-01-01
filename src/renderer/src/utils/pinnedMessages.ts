import type { MessageSummary } from '@shared/types'

// IMAP has no standard "pinned" flag, so pins are kept in Tiny Mail's own
// settings. Keyed by Message-ID rather than UID so a pin survives the message
// being moved (which gives it a new UID).
export function pinKey(m: MessageSummary): string {
  return `${m.accountId}:${m.messageId || `${m.mailboxPath}:${m.uid}`}`
}

// Moves pinned items to the front, otherwise keeping the order they came in.
export function pinnedFirst<T>(items: T[], isPinned: (item: T) => boolean): T[] {
  return [...items.filter(isPinned), ...items.filter((i) => !isPinned(i))]
}
