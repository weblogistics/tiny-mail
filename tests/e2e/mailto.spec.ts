import { test, expect, type Page } from '@playwright/test'
import { spawn } from 'child_process'
import { join } from 'path'
import { launchApp, closeApp, type LaunchedApp } from './helpers/launchApp'
import { addTestAccount } from './helpers/addTestAccount'

const LINK = 'mailto:bob@example.com?subject=Lunch%20plans&body=Friday%3F'
let launched: LaunchedApp

test.beforeEach(async () => {
  launched = await launchApp()
})

test.afterEach(async () => {
  await closeApp(launched)
})

async function expectDraft(compose: Page): Promise<void> {
  await expect(compose.getByText('bob@example.com').or(compose.locator('input[value*="bob@example.com"]')).first()).toBeVisible()
  await expect(compose.locator('input[value="Lunch plans"]')).toBeVisible()
  await expect(compose.locator('[contenteditable]')).toContainText('Friday?')
}

// What Windows does when a link is clicked: runs the app again with the link.
async function runAgain(args: string[]): Promise<void> {
  const exe = await launched.app.evaluate(() => process.execPath)
  const env = { ...process.env, TINY_MAIL_USER_DATA_DIR: launched.userDataDir }
  const child = spawn(exe, [join(process.cwd(), 'out/main/index.js'), ...args], { env })
  await new Promise((resolve) => child.on('exit', resolve))
}

test('a mailto link opens a draft in the copy already running', async () => {
  await addTestAccount(launched.window)
  const [compose] = await Promise.all([launched.app.waitForEvent('window'), runAgain([LINK])])
  await expectDraft(compose)
  expect(launched.app.windows().length).toBe(2)
})

test('a mailto link opens a draft when Tiny Mail was closed', async () => {
  await addTestAccount(launched.window)
  const { userDataDir } = launched
  await launched.app.close()
  launched = await launchApp({ userDataDir, args: [LINK] })
  await expect.poll(() => launched.app.windows().length).toBe(2)
  const compose = launched.app.windows().find((w) => w.url().endsWith('#compose'))
  await expectDraft(compose!)
})

test('starting Tiny Mail twice, or using a link before setup, opens nothing extra', async () => {
  await runAgain([])
  await runAgain([LINK])
  expect(launched.app.windows().length).toBe(1)
})
