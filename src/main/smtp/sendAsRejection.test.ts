import { describe, expect, it } from 'vitest'
import { isSendAsRejection } from './sendAsRejection'

describe('isSendAsRejection', () => {
  it('treats any 5xx on MAIL FROM as a sender refusal', () => {
    expect(
      isSendAsRejection({
        responseCode: 553,
        command: 'MAIL FROM',
        response: '553 5.7.1 <alias@example.com>: Sender address rejected: not owned by user me@example.com'
      })
    ).toBe(true)
  })

  it('recognises Exchange send-as denial at DATA', () => {
    expect(
      isSendAsRejection({
        responseCode: 554,
        command: 'DATA',
        response: '554 5.2.0 STOREDRV.Submission.Exception:SendAsDeniedException; 550 5.7.60 SMTP; Client does not have permissions to send as this sender'
      })
    ).toBe(true)
  })

  it('recognises a plain "Permission denied"', () => {
    expect(isSendAsRejection({ responseCode: 550, command: 'DATA', response: '550 Permission denied' })).toBe(true)
  })

  it('ignores recipient rejections', () => {
    expect(
      isSendAsRejection({ responseCode: 550, command: 'RCPT TO', response: '550 5.1.1 User unknown; permission denied' })
    ).toBe(false)
  })

  it('ignores auth failures and temporary errors', () => {
    expect(isSendAsRejection({ responseCode: 535, command: 'AUTH PLAIN', response: '535 Authentication failed' })).toBe(false)
    expect(isSendAsRejection({ responseCode: 451, command: 'MAIL FROM', response: '451 Try again later' })).toBe(false)
  })

  it('ignores non-SMTP errors', () => {
    expect(isSendAsRejection(new Error('connect ETIMEDOUT'))).toBe(false)
    expect(isSendAsRejection(undefined)).toBe(false)
  })
})
