import { describe, expect, it } from 'vitest'
import { findIdentityForRecipients, resolveSender } from './identities'
import type { Identity } from './types'

const alias: Identity = { id: 'i1', name: 'Support', email: 'Support@example.com', replyTo: ' help@example.com ', signature: '' }
const account = { displayName: 'Me', email: 'me@example.com', signature: 'Cheers, Me', identities: [alias] }

describe('resolveSender', () => {
  it('uses the account address when no identity is chosen', () => {
    expect(resolveSender(account, undefined)).toEqual({
      name: 'Me',
      email: 'me@example.com',
      replyTo: '',
      signature: 'Cheers, Me'
    })
  })

  it('uses the identity, falling back to the account signature when blank', () => {
    expect(resolveSender(account, 'i1')).toEqual({
      name: 'Support',
      email: 'Support@example.com',
      replyTo: 'help@example.com',
      signature: 'Cheers, Me'
    })
  })

  it('falls back to the account when the identity was deleted', () => {
    expect(resolveSender(account, 'gone').email).toBe('me@example.com')
  })
})

describe('findIdentityForRecipients', () => {
  it('matches case-insensitively', () => {
    expect(findIdentityForRecipients([alias], [{ name: '', address: 'support@EXAMPLE.com' }])?.id).toBe('i1')
  })

  it('returns undefined when nothing matches', () => {
    expect(findIdentityForRecipients([alias], [{ name: '', address: 'me@example.com' }])).toBeUndefined()
    expect(findIdentityForRecipients(undefined, [])).toBeUndefined()
  })
})
