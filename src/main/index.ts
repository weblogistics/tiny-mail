import { app, BrowserWindow } from 'electron'

// Chromium has a built-in "auto dark mode for web content" pass that can
// force-darken a page's painted pixels based on the OS/app theme,
// independently of — and invisibly to — that page's own CSS. It was
// silently fighting the reading pane's own light/dark rendering: toggling
// a message back to "light" updated every CSS value correctly (confirmed
// via computed style) but the message still rendered dark on screen,
// because this pass sits below the CSS layer entirely. Must be set before
// the app is ready.
app.commandLine.appendSwitch('disable-features', 'WebContentsForceDark')
import { createMainWindow } from './windows/mainWindow'
import { AccountStore } from './accounts/accountStore'
import { ImapService } from './imap/imapService'
import { SmtpService } from './smtp/smtpService'
import { SettingsStore } from './settings/settingsStore'
import { registerIpcHandlers, broadcast } from './ipc/registerIpcHandlers'
import { openComposeWindow } from './windows/composeWindow'
import { findMailtoArg, parseMailto } from './mailto'

app.setName('Tiny Mail')

// Lets automated tests (and anyone else) run against a throwaway profile
// instead of the real accounts.json / sqlite cache in userData.
if (process.env.TINY_MAIL_USER_DATA_DIR) {
  app.setPath('userData', process.env.TINY_MAIL_USER_DATA_DIR)
}

let imapService: ImapService
let mainWindow: BrowserWindow | null = null

function showMainWindow(): BrowserWindow {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
    return mainWindow
  }
  const win = createMainWindow()
  mainWindow = win
  win.on('closed', () => {
    mainWindow = null
  })
  return win
}

async function bootstrap(): Promise<void> {
  const accountStore = new AccountStore()
  const settingsStore = new SettingsStore()
  imapService = new ImapService(accountStore, broadcast, settingsStore)
  const smtpService = new SmtpService(accountStore)

  registerIpcHandlers(accountStore, imapService, smtpService, settingsStore)

  // False if there's no account to send from yet.
  const composeFromMailto = (url: string): boolean => {
    const account = accountStore.list()[0]
    if (!account) return false
    openComposeWindow({ accountId: account.id, mode: 'new', draft: parseMailto(url) })
    return true
  }

  const win = showMainWindow()
  const launchUrl = findMailtoArg(process.argv)
  // Once the main window is up, so it doesn't open on top of the draft.
  if (launchUrl) win.once('show', () => composeFromMailto(launchUrl))

  // Starting Tiny Mail again (or clicking a mailto: link) while it's already
  // running lands here instead of opening a second copy of the app.
  app.on('second-instance', (_e, argv) => {
    const url = findMailtoArg(argv)
    if (!url || !composeFromMailto(url)) showMainWindow()
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) showMainWindow()
  })
}

// Scoped to the userData folder, so a test profile isn't affected by (or
// mistaken for) the user's own running copy.
if (app.requestSingleInstanceLock()) {
  app.whenReady().then(bootstrap)
} else {
  app.quit()
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  imapService?.disconnectAll().catch(() => void 0)
})
