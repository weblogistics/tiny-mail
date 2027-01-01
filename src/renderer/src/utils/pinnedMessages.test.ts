import { describe, expect, it } from 'vitest'
import type { MessageSummary } from '@shared/types'
import { pinKey, pinnedFirst } from './pinnedMessages'

const msg = (over: Partial<MessageSummary>): MessageSummary =>
  ({ accountId: 'a', mailboxPath: 'INBOX', uid: 1, messageId: '<x@example.com>', ...over }) as MessageSummary

describe('pinKey', () => {
  it('stays the same when a message moves folder', () => {
    expect(pinKey(msg({}))).toBe(pinKey(msg({ mailboxPath: 'Archive', uid: 99 })))
  })

  it('tells messages without a Message-ID apart', () => {
    expect(pinKey(msg({ messageId: '', uid: 1 }))).not.toBe(pinKey(msg({ messageId: '', uid: 2 })))
  })
})

describe('pinnedFirst', () => {
  it('moves pinned items up, keeping order otherwise', () => {
    expect(pinnedFirst([1, 2, 3, 4], (n) => n === 2 || n === 4)).toEqual([2, 4, 1, 3])
  })
})
