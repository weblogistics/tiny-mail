import { test, expect, type Locator } from '@playwright/test'
import { launchApp, closeApp, type LaunchedApp } from './helpers/launchApp'
import { addTestAccount } from './helpers/addTestAccount'

let launched: LaunchedApp

test.beforeEach(async () => {
  launched = await launchApp()
  // There's no mail server in tests, so stand in for the handlers that would
  // talk to one, and record what they're asked to do.
  await launched.app.evaluate(({ ipcMain }) => {
    const calls: unknown[][] = []
    ;(globalThis as Record<string, unknown>).calls = calls
    const stub = (channel: string, fn: (...args: unknown[]) => unknown): void => {
      ipcMain.removeHandler(channel)
      ipcMain.handle(channel, (_e, ...args) => fn(...args))
    }
    const box = (accountId: unknown, path: string, specialUse: string): unknown => ({
      accountId, path, name: path, specialUse, specialUseFromServer: true,
      unreadCount: 0, totalCount: 2, flags: [], delimiter: '/'
    })
    const msg = (accountId: unknown, mailboxPath: string, uid: number, subject: string, date: string): unknown => ({
      accountId, mailboxPath, uid, messageId: `<${subject}@example.com>`, subject,
      from: [{ name: 'Alice', address: 'alice@example.com' }], to: [], cc: [], date,
      flags: { seen: true, flagged: false, answered: false, draft: false, deleted: false },
      hasAttachments: false, snippet: 'A preview long enough to run right underneath the quick actions'
    })
    stub('mailboxes:list', (id) => [box(id, 'INBOX', 'Inbox'), box(id, 'Trash', 'Trash')])
    stub('messages:list', (id) => [
      msg(id, 'INBOX', 2, 'Newer', '2026-12-02T10:00:00.000Z'),
      msg(id, 'INBOX', 1, 'Older', '2026-12-01T10:00:00.000Z')
    ])
    // Same UID, different folders.
    stub('messages:search', (id) => [
      msg(id, 'INBOX', 1, 'Found in inbox', '2026-12-02T10:00:00.000Z'),
      msg(id, 'Work', 1, 'Found in work', '2026-12-01T10:00:00.000Z')
    ])
    stub('messages:search-server', () => [])
    stub('mail:sync', () => undefined)
    stub('messages:get-body', (accountId, mailboxPath, uid) => {
      calls.push(['open', mailboxPath, uid])
      return { accountId, mailboxPath, uid, html: null, text: 'Hi', attachments: [], replyTo: [], returnPath: null, rawHeaders: '' }
    })
    stub('messages:set-flags', (_id, ...args) => void calls.push(['flags', ...args]))
    stub('messages:move', (_id, ...args) => {
      calls.push(['move', ...args])
      return { newUid: null }
    })
  })
  await addTestAccount(launched.window)
})

test.afterEach(async () => {
  await closeApp(launched)
})

const calls = (): Promise<unknown> => launched.app.evaluate(() => (globalThis as Record<string, unknown>).calls)
const row = (subject: string): Locator => launched.window.locator('button[draggable]', { hasText: subject })

async function quickAction(subject: string, name: string): Promise<void> {
  const button = row(subject).getByRole('button', { name, exact: true })
  // The real mouse pointer can steal the hover, so hover again if it does.
  await expect(async () => {
    await row(subject).hover()
    await button.click({ timeout: 1000 })
  }).toPass()
}

test('hovering a message offers flag, pin and delete without opening it', async () => {
  await expect(row('Newer').getByTitle('Delete')).toBeHidden()

  await quickAction('Older', 'Flag')
  await expect(row('Older').getByTitle('Remove Flag')).toBeVisible()
  await quickAction('Older', 'Delete')
  await expect(row('Older')).toHaveCount(0)
  expect(await calls()).toEqual([
    ['flags', 'INBOX', 1, { flagged: true }],
    ['move', 'INBOX', 1, 'Trash']
  ])
})

test('a pinned message stays at the top until unpinned', async () => {
  const subjects = launched.window.locator('button[draggable]')
  await expect(subjects.first()).toContainText('Newer')

  await quickAction('Older', 'Pin')
  await expect(subjects.first()).toContainText('Older')
  const settings = await launched.window.evaluate(() => window.api.settings.get())
  expect(settings.pinnedMessages).toEqual([expect.stringContaining('<Older@example.com>')])

  await quickAction('Older', 'Unpin')
  await expect(subjects.first()).toContainText('Newer')
})

test('deleting a search result hits that message, not another with the same UID', async () => {
  await launched.window.getByPlaceholder('Search').fill('found')
  await expect(row('Found in work')).toBeVisible()
  await quickAction('Found in work', 'Delete')
  await expect(row('Found in work')).toHaveCount(0)
  await expect(row('Found in inbox')).toBeVisible()
  expect(await calls()).toEqual([['move', 'Work', 1, 'Trash']])
})
