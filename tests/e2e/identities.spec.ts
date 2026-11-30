import { test, expect, type Page } from '@playwright/test'
import { launchApp, closeApp, type LaunchedApp } from './helpers/launchApp'
import { addTestAccount } from './helpers/addTestAccount'

let launched: LaunchedApp

test.beforeEach(async () => {
  launched = await launchApp()
  await addTestAccount(launched.window)
})

test.afterEach(async () => {
  await closeApp(launched)
})

async function openAccountEditor(): Promise<Page> {
  const { app, window } = launched
  const [settingsWindow] = await Promise.all([app.waitForEvent('window'), window.getByTitle('Settings').click()])
  await settingsWindow.waitForLoadState('domcontentloaded')
  await settingsWindow.getByText('Accounts', { exact: true }).click()
  await settingsWindow.getByTitle('Edit').click()
  return settingsWindow
}

test('an identity added in Settings can be chosen as From, swapping in its signature', async () => {
  const { app, window } = launched
  const settings = await openAccountEditor()

  await settings.getByRole('button', { name: '+ Add Identity' }).click()
  await settings.getByPlaceholder('Display name').fill('Sales Team')
  await settings.getByPlaceholder('alias@example.com').fill('sales@example.com')
  await settings.getByPlaceholder("Signature (leave blank to use the account's signature)").fill('Sales sig')
  await settings.getByRole('button', { name: 'Save' }).click()
  await expect(settings.getByRole('button', { name: '+ Add Account' })).toBeVisible()

  const [compose] = await Promise.all([app.waitForEvent('window'), window.getByTitle('New Message').click()])
  await compose.waitForLoadState('domcontentloaded')

  const from = compose.getByLabel('From')
  await expect(from.locator('option')).toHaveText(['tester@example.com <tester@example.com>', 'Sales Team <sales@example.com>'])

  const body = compose.locator('[contenteditable]')
  await expect(body).not.toContainText('Sales sig')
  await from.selectOption({ label: 'Sales Team <sales@example.com>' })
  await expect(body).toContainText('Sales sig')
  await from.selectOption({ label: 'tester@example.com <tester@example.com>' })
  await expect(body).not.toContainText('Sales sig')
})

test('Save is disabled while an identity has an invalid email', async () => {
  const settings = await openAccountEditor()
  await settings.getByRole('button', { name: '+ Add Identity' }).click()
  await settings.getByPlaceholder('alias@example.com').fill('not-an-email')
  await expect(settings.getByRole('button', { name: 'Save' })).toBeDisabled()
  await settings.getByPlaceholder('alias@example.com').fill('ok@example.com')
  await expect(settings.getByRole('button', { name: 'Save' })).toBeEnabled()
})
