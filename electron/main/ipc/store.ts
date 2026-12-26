import ElectronStore from 'electron-store'
import type { Group } from './types.js'

interface StoreSchema {
  descriptions: Record<string, string>   // filename → user label
  serverFolders: Record<string, string>  // serverDirName → custom folder path
  serverProfiles: Record<string, string> // serverDirName → last used profile name
  charNames: Record<string, string>      // characterId → character name (ESI cache)
  lastActiveServer: string               // last-selected server dir name
  customEveFolder: string                // user-selected EVE folder override
  language: string
  theme: string
  groups: Record<string, Group[]>        // profile path → groups
  topBarCollapsed: boolean               // Profiles/Groups bar
}

const defaults: StoreSchema = {
  descriptions: {},
  serverFolders: {},
  serverProfiles: {},
  charNames: {},
  lastActiveServer: '',
  customEveFolder: '',
  language: 'en',
  theme: '',
  groups: {},
  topBarCollapsed: false,
}

let _store: ElectronStore<StoreSchema> | null = null

function store(): ElectronStore<StoreSchema> {
  if (!_store) _store = new ElectronStore<StoreSchema>({ defaults })
  return _store
}

// ── Descriptions ─────────────────────────────────────────────────────────────

export function getDescription(filename: string): string {
  return store().get('descriptions')[filename] ?? ''
}

export function setDescription(filename: string, value: string): void {
  const descriptions = { ...store().get('descriptions'), [filename]: value }
  store().set('descriptions', descriptions)
}

export function deleteDescription(filename: string): void {
  const descriptions = { ...store().get('descriptions') }
  delete descriptions[filename]
  store().set('descriptions', descriptions)
}

// ── Per-server memory ─────────────────────────────────────────────────────────

export function getServerFolder(serverName: string): string | undefined {
  return store().get('serverFolders')[serverName]
}

export function setServerFolder(serverName: string, folderPath: string): void {
  store().set('serverFolders', { ...store().get('serverFolders'), [serverName]: folderPath })
}

export function getServerProfile(serverName: string): string | undefined {
  return store().get('serverProfiles')[serverName]
}

export function setServerProfile(serverName: string, profileName: string): void {
  store().set('serverProfiles', { ...store().get('serverProfiles'), [serverName]: profileName })
}

// ── Last active server ────────────────────────────────────────────────────────

export function getLastActiveServer(): string {
  return store().get('lastActiveServer')
}

export function setLastActiveServer(serverName: string): void {
  store().set('lastActiveServer', serverName)
}

// ── Character name cache ──────────────────────────────────────────────────────

export function getCachedCharNames(): Record<string, string> {
  return store().get('charNames')
}

export function setCachedCharNames(names: Record<string, string>): void {
  store().set('charNames', { ...store().get('charNames'), ...names })
}

// ── Custom EVE folder ─────────────────────────────────────────────────────────

export function getCustomEveFolder(): string {
  return store().get('customEveFolder')
}

export function setCustomEveFolder(path: string): void {
  store().set('customEveFolder', path)
}

// ── App config ────────────────────────────────────────────────────────────────

export function getLanguage(): string {
  return store().get('language')
}

export function setLanguage(lang: string): void {
  store().set('language', lang)
}

export function getTheme(): string {
  return store().get('theme')
}

export function setTheme(theme: string): void {
  store().set('theme', theme)
}

export function getTopBarCollapsed(): boolean {
  return store().get('topBarCollapsed')
}

export function setTopBarCollapsed(collapsed: boolean): void {
  store().set('topBarCollapsed', collapsed)
}

// ── Groups ────────────────────────────────────────────────────────────────────

/** Groups are keyed by profile path, so each profile has its own. */
export function getGroups(profilePath: string): Group[] {
  return store().get('groups')[profilePath] ?? []
}

export function setGroups(profilePath: string, groups: Group[]): void {
  const all = { ...store().get('groups') }
  if (groups.length) all[profilePath] = groups
  else delete all[profilePath]
  store().set('groups', all)
}

/** Keeps groups attached to a profile when its folder is renamed. */
export function moveGroups(fromPath: string, toPath: string): void {
  if (fromPath === toPath) return
  const groups = getGroups(fromPath)
  setGroups(fromPath, [])
  setGroups(toPath, groups)
}

export function copyGroups(fromPath: string, toPath: string): void {
  setGroups(toPath, getGroups(fromPath))
}

/**
 * Brings a backed-up group back. If the profile still has it (same id or name),
 * its missing members are added back; the current name, color and members are kept.
 */
export function restoreGroup(profilePath: string, group: Group): void {
  const groups = getGroups(profilePath)
  const existing = groups.find(g => g.id === group.id)
    ?? groups.find(g => g.name.toLowerCase() === group.name.toLowerCase())
  setGroups(profilePath, existing
    ? groups.map(g => g === existing ? { ...g, members: [...new Set([...g.members, ...group.members])] } : g)
    : [...groups, group])
}
