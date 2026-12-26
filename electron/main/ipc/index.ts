import { ipcMain, shell } from 'electron'
import { findEveFolder, openFolderDialog, resolveGameFolder } from './folder.js'
import { detectServers, getServerStatus, inferEsiServer } from './server.js'
import type { EsiServer, Group } from './types.js'
import { profileDir, listProfiles, createProfile, renameProfile, duplicateProfile, deleteProfile } from './profile.js'
import { listSettings, resolveCharNames, copySettings } from './settings.js'
import { createBackup, createFileBackup, listBackups, restoreBackup, restoreFileBackup, deleteBackup, deleteFileBackup } from './backup.js'
import {
  getDescription, setDescription, deleteDescription,
  getServerFolder, setServerFolder,
  getServerProfile, setServerProfile,
  getLastActiveServer, setLastActiveServer,
  getCustomEveFolder, setCustomEveFolder,
  getLanguage, setLanguage,
  getTheme, setTheme,
  getTopBarCollapsed, setTopBarCollapsed,
  getGroups, setGroups, moveGroups, copyGroups, restoreGroup,
} from './store.js'

export function registerIpcHandlers(): void {
  // ── Folder ─────────────────────────────────────────────────────────────────
  ipcMain.handle('folder:find', (_e, customPath?: string) => findEveFolder(customPath))
  ipcMain.handle('folder:open-dialog', () => openFolderDialog())
  ipcMain.handle('folder:resolve-game-folder', (_e, selectedPath: string) => resolveGameFolder(selectedPath))
  ipcMain.handle('folder:open-in-shell', (_e, path: string) => shell.openPath(path))
  ipcMain.handle('shell:open-external', (_e, url: string) => shell.openExternal(url))
  ipcMain.handle('folder:show-in-shell', (_e, path: string) => shell.showItemInFolder(path))

  // ── Server ─────────────────────────────────────────────────────────────────
  ipcMain.handle('server:detect', (_e, eveFolder: string) => detectServers(eveFolder))
  ipcMain.handle('server:infer-esi', (_e, serverDirName: string) => inferEsiServer(serverDirName))
  ipcMain.handle('server:status', (_e, server: EsiServer) => getServerStatus(server))

  // ── Profile ────────────────────────────────────────────────────────────────
  ipcMain.handle('profile:list', (_e, serverPath: string) => listProfiles(serverPath))
  ipcMain.handle('profile:create', async (_e, serverPath: string, name: string) => {
    const profile = await createProfile(serverPath, name)
    // Drop leftovers from a same-named profile that was deleted outside the app
    setGroups(profile.path, [])
    return profile
  })
  ipcMain.handle('profile:rename', async (_e, serverPath: string, oldName: string, newName: string) => {
    await renameProfile(serverPath, oldName, newName)
    moveGroups(profileDir(serverPath, oldName), profileDir(serverPath, newName))
  })
  ipcMain.handle('profile:duplicate', async (_e, serverPath: string, sourceName: string, newName: string) => {
    const profile = await duplicateProfile(serverPath, sourceName, newName)
    copyGroups(profileDir(serverPath, sourceName), profile.path)
    return profile
  })
  ipcMain.handle('profile:delete', async (_e, serverPath: string, name: string) => {
    await deleteProfile(serverPath, name)
    setGroups(profileDir(serverPath, name), [])
  })

  // ── Settings ───────────────────────────────────────────────────────────────
  ipcMain.handle('settings:list', (_e, profilePath: string) => listSettings(profilePath))
  ipcMain.handle('settings:resolve-names', (_e, ids: string[], server: EsiServer) => resolveCharNames(ids, server))
  ipcMain.handle('settings:copy', (_e, srcPath: string, destPaths: string[]) => copySettings(srcPath, destPaths))
  // ── Backup ─────────────────────────────────────────────────────────────────
  ipcMain.handle('backup:create', (_e, profilePath: string, name: string, group?: Group) => createBackup(profilePath, name, group))
  ipcMain.handle('backup:create-file', (_e, profilePath: string, sourcePath: string, name: string, displayName?: string) => createFileBackup(profilePath, sourcePath, name, displayName))
  ipcMain.handle('backup:list', () => listBackups())
  ipcMain.handle('backup:restore', async (_e, profilePath: string, backupPath: string) => {
    const group = await restoreBackup(profilePath, backupPath)
    if (group) restoreGroup(profilePath, group)
  })
  ipcMain.handle('backup:restore-file', (_e, profilePath: string, backupFilePath: string) => restoreFileBackup(profilePath, backupFilePath))
  ipcMain.handle('backup:delete', (_e, backupPath: string) => deleteBackup(backupPath))
  ipcMain.handle('backup:delete-file', (_e, backupFilePath: string) => deleteFileBackup(backupFilePath))

  // ── Store ──────────────────────────────────────────────────────────────────
  ipcMain.handle('store:get-description', (_e, filename: string) => getDescription(filename))
  ipcMain.handle('store:set-description', (_e, filename: string, value: string) => setDescription(filename, value))
  ipcMain.handle('store:delete-description', (_e, filename: string) => deleteDescription(filename))
  ipcMain.handle('store:get-server-folder', (_e, serverName: string) => getServerFolder(serverName))
  ipcMain.handle('store:set-server-folder', (_e, serverName: string, path: string) => setServerFolder(serverName, path))
  ipcMain.handle('store:get-server-profile', (_e, serverName: string) => getServerProfile(serverName))
  ipcMain.handle('store:set-server-profile', (_e, serverName: string, profileName: string) => setServerProfile(serverName, profileName))
  ipcMain.handle('store:get-last-server', () => getLastActiveServer())
  ipcMain.handle('store:set-last-server', (_e, name: string) => setLastActiveServer(name))
  ipcMain.handle('store:get-custom-folder', () => getCustomEveFolder())
  ipcMain.handle('store:set-custom-folder', (_e, path: string) => setCustomEveFolder(path))
  ipcMain.handle('store:get-language', () => getLanguage())
  ipcMain.handle('store:set-language', (_e, lang: string) => setLanguage(lang))
  ipcMain.handle('store:get-theme', () => getTheme())
  ipcMain.handle('store:set-theme', (_e, theme: string) => setTheme(theme))
  ipcMain.handle('store:get-top-bar-collapsed', () => getTopBarCollapsed())
  ipcMain.handle('store:set-top-bar-collapsed', (_e, collapsed: boolean) => setTopBarCollapsed(collapsed))
  ipcMain.handle('store:get-groups', (_e, profilePath: string) => getGroups(profilePath))
  ipcMain.handle('store:set-groups', (_e, profilePath: string, groups: Group[]) => setGroups(profilePath, groups))
}
