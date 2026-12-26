// Starts the app users download with throwaway data and walks through the main features,
// checking the files on disk after each step. Screenshots go to smoke-screenshots/.
//
//   pnpm build && pnpm smoke

import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const release = join('release', version)
const executablePath = {
  // The .dmg contains this same .app
  darwin: join(release, `mac${process.arch === 'arm64' ? '-arm64' : ''}`, 'EVE Settings Manager.app', 'Contents', 'MacOS', 'EVE Settings Manager'),
  win32: join(release, `EVE Settings Manager-${version}.exe`),
  linux: join(release, `EVE Settings Manager-${version}.AppImage`),
}[process.platform]

// ── Test data ─────────────────────────────────────────────────────────────────
const root = mkdtempSync(join(tmpdir(), 'eve-smoke-'))
const userData = join(root, 'userData')
// Singularity has no public API, so the app makes no network requests for it
const server = join(root, 'EVE', '_c_smoke_singularity')
const profile = name => join(server, `settings_${name}`)
const CHARS = ['core_char_1001.dat', 'core_char_1002.dat', 'core_char_1003.dat']
const USERS = ['core_user_2001.dat', 'core_user_2002.dat']

mkdirSync(profile('Default'), { recursive: true })
mkdirSync(userData)
for (const f of [...CHARS, ...USERS]) writeFileSync(join(profile('Default'), f), f)
writeFileSync(join(userData, 'config.json'), JSON.stringify({ customEveFolder: join(root, 'EVE'), language: 'en' }))

const read = (name, file) => readFileSync(join(profile(name), file), 'utf8')
const savedGroups = name =>
  JSON.parse(readFileSync(join(userData, 'config.json'), 'utf8')).groups?.[profile(name)] ?? []

const shots = 'smoke-screenshots'
rmSync(shots, { recursive: true, force: true })
mkdirSync(shots)

// ── Helpers ───────────────────────────────────────────────────────────────────
const pageErrors = []
let app, page

function freePort() {
  return new Promise(resolve => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => resolve(port))
    })
  })
}

// The .exe and .AppImage unpack themselves and start the real app as another process,
// so connect to its debugging port instead of launching it through Playwright
async function start() {
  const port = await freePort()
  const args = [`--user-data-dir=${userData}`, `--remote-debugging-port=${port}`]
  if (process.platform === 'linux') args.push('--no-sandbox') // not allowed on CI machines
  app = spawn(executablePath, args, {
    stdio: 'ignore',
    detached: process.platform !== 'win32', // own process group, so stop() reaches every process
    env: { ...process.env, APPIMAGE_EXTRACT_AND_RUN: '1' }, // CI machines have no FUSE
  })
  app.on('error', e => console.error(e))
  let browser
  await until(async () => {
    browser ??= await chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => undefined)
    page = browser?.contexts()[0]?.pages()[0]
    return !!page
  }, 'the app window', 60)
  page.setDefaultTimeout(15_000)
  page.on('pageerror', e => pageErrors.push(e))
}

/** Closes the window like a user would. Quitting follows from that, except on macOS. */
async function stop() {
  await page.close()
  if (process.platform === 'darwin') return kill()
  await until(() => app.exitCode !== null, 'the app to quit', 30)
}

async function kill() {
  if (!app || app.exitCode !== null || app.signalCode !== null) return
  if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(app.pid), '/t', '/f'])
  else process.kill(-app.pid)
  await until(() => app.exitCode !== null || app.signalCode !== null, 'the app to stop')
}

const button = name => page.getByRole('button', { name, exact: true })
const dialog = title => page.getByRole('dialog', { name: title })
const groupTab = name => page.locator('.group-tabs-row').getByRole('tab', { name })
const profileTab = name => page.locator('.profile-tabs-row').first().getByRole('tab', { name, exact: true })
const rows = () => page.locator('.settings-table .el-table__body .el-table__row')

async function until(check, what, seconds = 10) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end;) {
    if (await check()) return
    await new Promise(r => setTimeout(r, 100))
  }
  assert.fail(`Timed out waiting for: ${what}`)
}
const rowCount = n => until(async () => await rows().count() === n, `${n} table rows`)

let stepNo = 0
async function step(name, run) {
  await run()
  await page.waitForTimeout(400) // let dialogs finish closing
  await page.screenshot({ path: join(shots, `${++stepNo}-${name.replaceAll(' ', '-')}.png`) })
  console.log(`ok ${stepNo} - ${name}`)
}

// ── Steps ─────────────────────────────────────────────────────────────────────
// A colon isn't allowed in Windows folder names, so this also covers cleaning the backup name
const GROUP = 'Mining: 挖矿'
const MEMBERS = [CHARS[0], CHARS[1], USERS[0]]

try {
  await start()

  await step('list files', () => rowCount(CHARS.length + USERS.length))

  await step('create group', async () => {
    await button('New Group').click()
    const d = dialog('New Group')
    await d.getByPlaceholder('Group name').fill(GROUP)
    for (const id of ['1001', '1002', '2001']) await d.locator('.group-picker-row', { hasText: id }).click()
    await d.getByRole('button', { name: 'New Group' }).click()
    await rowCount(MEMBERS.length)
    await until(() => savedGroups('Default')[0]?.members.length === MEMBERS.length, 'group to be saved')
  })

  await step('copy settings within group', async () => {
    await rows().filter({ hasText: '1001' }).locator('.sync-icon').click()
    await button('Overwrite 1').click()
    await until(() => read('Default', CHARS[1]) === CHARS[0], 'settings to be copied')
    assert.equal(read('Default', CHARS[2]), CHARS[2], 'a character outside the group was changed')
  })

  await step('back up group', async () => {
    await button('Back Up Group').click()
    await dialog('Save backup').getByRole('button', { name: 'Save' }).click()
    await page.locator('.backup-item', { hasText: 'Mining' }).waitFor()
    const [folder] = readdirSync(join(userData, 'backups'))
    assert.deepEqual(readdirSync(join(userData, 'backups', folder)).sort(), [...MEMBERS, 'group.json'].sort())
  })

  await step('disband group', async () => {
    await button('Disband Group').click()
    await button('Proceed').click()
    await rowCount(CHARS.length + USERS.length)
    assert.equal(savedGroups('Default').length, 0)
  })

  await step('restore backup', async () => {
    writeFileSync(join(profile('Default'), CHARS[0]), 'changed')
    const backup = page.locator('.backup-item', { hasText: 'Mining' })
    await backup.hover()
    await backup.locator('.backup-restore-btn').click()
    await button('Proceed').click()
    await groupTab(GROUP).waitFor()
    assert.equal(read('Default', CHARS[0]), CHARS[0])
  })

  await step('duplicate profile', async () => {
    await button('Duplicate Profile').click()
    await dialog('Duplicate Profile').getByRole('textbox').fill('Copy')
    await dialog('Duplicate Profile').getByRole('button', { name: 'Save' }).click()
    await until(() => savedGroups('Copy').length === 1, 'groups to be copied')
    await until(() => profileTab('Copy').getAttribute('aria-selected').then(v => v === 'true'), 'the copy to be selected')
  })

  await step('rename profile', async () => {
    await button('Rename Profile').click()
    await dialog('Rename Profile').getByRole('textbox').fill('Renamed')
    await dialog('Rename Profile').getByRole('button', { name: 'Save' }).click()
    await until(() => savedGroups('Renamed').length === 1, 'groups to move')
    await until(() => profileTab('Renamed').getAttribute('aria-selected').then(v => v === 'true'), 'the renamed profile to be selected')
    assert(!existsSync(profile('Copy')))
  })

  await step('delete profile', async () => {
    await button('Delete Profile').click()
    await button('Proceed').click()
    await until(() => !existsSync(profile('Renamed')), 'the folder to be deleted')
    await until(() => savedGroups('Renamed').length === 0, 'its groups to be removed')
  })

  await step('restart keeps groups', async () => {
    await stop()
    await start()
    await groupTab(GROUP).click()
    await rowCount(MEMBERS.length)
  })

  await stop()
  assert.deepEqual(pageErrors, [], 'errors in the page')
  console.log('Smoke test passed')
} catch (e) {
  await page?.screenshot({ path: join(shots, 'failure.png') }).catch(() => {})
  console.error(e)
  process.exitCode = 1
} finally {
  await kill().catch(e => console.error(e))
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
process.exit() // the debugging connection would keep Node running
