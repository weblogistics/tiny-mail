import { test, expect } from '@playwright/test'
import { launchApp, closeApp, type LaunchedApp } from './helpers/launchApp'
import { addTestAccount } from './helpers/addTestAccount'

let launched: LaunchedApp

test.beforeEach(async () => {
  launched = await launchApp()
})

test.afterEach(async () => {
  await closeApp(launched)
})

test('forwarding a message keeps its attachments', async () => {
  const { app, window } = launched

  // There's no mail server in tests, so stand in for the handlers that
  // would talk to one, and capture what compose hands over to be sent.
  await app.evaluate(({ ipcMain }) => {
    const stub = (channel: string, fn: (...args: never[]) => unknown): void => {
      ipcMain.removeHandler(channel)
      ipcMain.handle(channel, (_e, ...args) => fn(...(args as never[])))
    }
    stub('mailboxes:list', (accountId: string) => [
      {
        accountId, path: 'INBOX', name: 'INBOX', specialUse: 'Inbox', specialUseFromServer: true,
        unreadCount: 0, totalCount: 1, flags: [], delimiter: '/'
      }
    ])
    stub('messages:list', (accountId: string) => [
      {
        accountId, mailboxPath: 'INBOX', uid: 7, messageId: '<a@example.com>', subject: 'Quarterly report',
        from: [{ name: 'Alice', address: 'alice@example.com' }], to: [], cc: [], date: new Date().toISOString(),
        flags: { seen: true, flagged: false, answered: false, draft: false, deleted: false },
        hasAttachments: true, snippet: ''
      }
    ])
    stub('messages:get-body', (accountId: string) => ({
      accountId, mailboxPath: 'INBOX', uid: 7, html: '<p>Numbers attached</p>', text: null,
      attachments: [{ filename: 'report.pdf', contentType: 'application/pdf', size: 2048, partId: '2', inline: false }],
      replyTo: [], returnPath: null, rawHeaders: 'X: y'
    }))
    stub('mail:sync', () => undefined)
    stub('compose:send', (draft: unknown) => {
      ;(globalThis as Record<string, unknown>).sentDraft = draft
    })
  })
  await addTestAccount(window)

  await window.getByText('Quarterly report').first().click()
  const [compose] = await Promise.all([app.waitForEvent('window'), window.getByTitle('Forward', { exact: true }).click()])
  await compose.waitForLoadState('domcontentloaded')
  await expect(compose.getByText('report.pdf')).toBeVisible()

  await compose.locator('input').first().fill('bob@example.com')
  await Promise.all([compose.waitForEvent('close'), compose.getByRole('button', { name: 'Send' }).click()])

  const sent = await app.evaluate(() => (globalThis as Record<string, unknown>).sentDraft)
  expect(sent).toMatchObject({
    subject: 'Fwd: Quarterly report',
    attachments: [{ filename: 'report.pdf', source: { mailboxPath: 'INBOX', uid: 7, partId: '2' } }]
  })
})
