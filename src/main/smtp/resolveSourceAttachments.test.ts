import { describe, expect, it, vi } from 'vitest'
import { simpleParser } from 'mailparser'
import { resolveSourceAttachments } from './resolveSourceAttachments'
import { SmtpService } from './smtpService'
import type { AccountStore } from '../accounts/accountStore'
import type { ComposeDraft } from '@shared/types'

const source = { accountId: 'acc1', mailboxPath: 'INBOX', uid: 7, partId: '2' }
const draft: ComposeDraft = {
  accountId: 'acc1',
  to: 'bob@example.com',
  cc: '',
  bcc: '',
  subject: 'Fwd: Report',
  html: '<p>See attached</p>',
  attachments: [{ filename: 'report.pdf', contentType: 'application/pdf', size: 999, source }]
}

describe('resolveSourceAttachments', () => {
  it('produces a message containing the original bytes', async () => {
    const bytes = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0xff, 0x0d, 0x0a, 0x80])
    const fetchContent = vi.fn(async () => ({ content: bytes }))
    const resolved = await resolveSourceAttachments(draft, fetchContent)
    expect(fetchContent).toHaveBeenCalledWith(source)

    const account = { displayName: 'Me', email: 'me@example.com', signature: '', identities: [] }
    const smtp = new SmtpService({ get: () => account } as unknown as AccountStore)
    const parsed = await simpleParser(await smtp.buildMime(resolved))
    expect(parsed.attachments).toHaveLength(1)
    expect(parsed.attachments[0]).toMatchObject({ filename: 'report.pdf', contentType: 'application/pdf' })
    expect(parsed.attachments[0].content.equals(bytes)).toBe(true)
  })

  it('leaves attachments picked from disk alone', async () => {
    const picked = { filename: 'a.txt', contentType: 'text/plain', size: 1, path: 'C:\\a.txt' }
    const fetchContent = vi.fn()
    const resolved = await resolveSourceAttachments({ ...draft, attachments: [picked] }, fetchContent)
    expect(resolved.attachments).toEqual([picked])
    expect(fetchContent).not.toHaveBeenCalled()
  })

  it('rejects, naming the file, rather than dropping an attachment it cannot fetch', async () => {
    const gone = resolveSourceAttachments(draft, async () => {
      throw new Error('TINY_MAIL_MESSAGE_GONE')
    })
    await expect(gone).rejects.toThrow(/"report\.pdf".*moved or deleted/)
  })
})
