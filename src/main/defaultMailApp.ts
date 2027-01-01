import { app, shell } from 'electron'
import { execFile } from 'child_process'

// Whether mailto: links currently open in this copy of Tiny Mail.
export async function isDefaultMailApp(): Promise<boolean> {
  try {
    const { path } = await app.getApplicationInfoForProtocol('mailto:')
    return path.toLowerCase() === process.execPath.toLowerCase()
  } catch {
    return false // nothing handles mailto: at all
  }
}

function isRegisteredIn(hive: 'HKCU' | 'HKLM'): Promise<boolean> {
  return new Promise((resolve) => {
    execFile('reg', ['query', `${hive}\\Software\\RegisteredApplications`, '/v', app.getName()], (err) => resolve(!err))
  })
}

// Windows doesn't let an app make itself the default, only take the user to
// the page where they can. The installer registers Tiny Mail there (see
// build/installer.nsh), per user or per machine depending on how it was
// installed, and the link to its page differs between the two.
export async function openDefaultMailAppSettings(): Promise<void> {
  const name = encodeURIComponent(app.getName())
  let target = ''
  if (await isRegisteredIn('HKCU')) target = `?registeredAppUser=${name}`
  else if (await isRegisteredIn('HKLM')) target = `?registeredAppMachine=${name}`
  await shell.openExternal(`ms-settings:defaultapps${target}`)
}
