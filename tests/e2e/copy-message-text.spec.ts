import { test, expect, type Locator, type Page } from '@playwright/test'
import { launchApp, closeApp, type LaunchedApp } from './helpers/launchApp'
import { addTestAccount } from './helpers/addTestAccount'

let launched: LaunchedApp

test.beforeEach(async () => {
  launched = await launchApp()
})

test.afterEach(async () => {
  await closeApp(launched)
})

async function openMessage(body: { html: string | null; text: string | null }): Promise<void> {
  const { app, window } = launched
  // There's no mail server in tests, so stand in for the handlers that would
  // talk to one. The clipboard is the user's real one, so capture copies
  // (see copiedText) instead of writing to it.
  await app.evaluate(({ ipcMain }, body) => {
    const stub = (channel: string, fn: (accountId: string) => unknown): void => {
      ipcMain.removeHandler(channel)
      ipcMain.handle(channel, (_e, accountId) => fn(accountId))
    }
    stub('mailboxes:list', (accountId) => [
      {
        accountId, path: 'INBOX', name: 'INBOX', specialUse: 'Inbox', specialUseFromServer: true,
        unreadCount: 0, totalCount: 1, flags: [], delimiter: '/'
      }
    ])
    stub('messages:list', (accountId) => [
      {
        accountId, mailboxPath: 'INBOX', uid: 7, messageId: '<a@example.com>', subject: 'Door code',
        from: [{ name: 'Alice', address: 'alice@example.com' }], to: [], cc: [], date: new Date().toISOString(),
        flags: { seen: true, flagged: false, answered: false, draft: false, deleted: false },
        hasAttachments: false, snippet: ''
      }
    ])
    stub('messages:get-body', (accountId) => ({
      accountId, mailboxPath: 'INBOX', uid: 7, ...body, attachments: [], replyTo: [], returnPath: null, rawHeaders: 'X: y'
    }))
    stub('mail:sync', () => undefined)
  }, body)
  await addTestAccount(window)
  await window.getByText('Door code').first().click()
}

// Records what a copy would put on the clipboard, then cancels it. Attached
// from the app's own window: a listener created inside the message's iframe
// never fires, because scripts are blocked there.
async function captureCopies(window: Page): Promise<void> {
  await window.evaluate(() => {
    for (const doc of [document, document.querySelector('iframe')?.contentDocument]) {
      doc?.addEventListener('copy', (e) => {
        e.preventDefault()
        doc.documentElement.dataset.copied = doc.getSelection()?.toString() ?? ''
      })
    }
  })
}

function copiedText(target: Locator): Promise<string | undefined> {
  return target.evaluate((el) => el.ownerDocument.documentElement.dataset.copied)
}

for (const kind of ['plain text', 'HTML'] as const) {
  test(`text can be selected and copied from a ${kind} message`, async () => {
    const { window } = launched
    await openMessage(
      kind === 'HTML'
        ? { html: '<p style="user-select:none">swordfish</p>', text: null }
        : { html: null, text: 'swordfish' }
    )
    const text = kind === 'HTML' ? window.frameLocator('iframe').getByText('swordfish') : window.getByText('swordfish')
    await expect(text).toBeVisible()
    await captureCopies(window)

    // Nothing selected yet: Copy is there but unavailable.
    await text.click({ button: 'right' })
    await expect(window.getByRole('button', { name: 'Copy', exact: true })).toBeDisabled()
    await text.click({ position: { x: 5, y: 5 } })
    if (kind === 'HTML') await expect(window.getByRole('button', { name: 'Copy', exact: true })).toBeHidden()

    // By mouse and keyboard.
    await text.dblclick({ position: { x: 25, y: kind === 'HTML' ? 10 : 25 } })
    await window.keyboard.press('Control+c')
    expect(await copiedText(text)).toBe('swordfish')

    // By right-click menu.
    await text.evaluate((el) => {
      delete el.ownerDocument.documentElement.dataset.copied
      el.ownerDocument.getSelection()?.removeAllRanges()
    })
    await text.click({ button: 'right' })
    await window.getByRole('button', { name: 'Select All' }).click()
    await text.click({ button: 'right' })
    await window.getByRole('button', { name: 'Copy', exact: true }).click()
    expect(await copiedText(text)).toBe('swordfish')
  })
}

test('the subject and sender can be selected', async () => {
  const { window } = launched
  await openMessage({ html: null, text: 'hello' })
  await window.getByText('alice@example.com', { exact: true }).last().click({ clickCount: 3 })
  expect(await window.evaluate(() => getSelection()?.toString())).toContain('alice@example.com')
  await window.getByRole('heading', { name: 'Door code' }).click({ clickCount: 3, position: { x: 10, y: 10 } })
  expect(await window.evaluate(() => getSelection()?.toString().trim())).toBe('Door code')
})
