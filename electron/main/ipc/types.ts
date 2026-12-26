export interface ServerDir {
  name: string          // directory name, e.g. '_c_tranquility'
  path: string          // absolute path
  displayName: string   // friendly name, e.g. 'Tranquility'
}

export interface Profile {
  name: string   // e.g. 'Default', 'Custom'
  path: string   // absolute path to settings_<name> dir
}

export interface CharFile {
  type: 'char'
  id: string         // e.g. '2113229062'
  filename: string   // e.g. 'core_char_2113229062.dat'
  path: string
  modifiedAt: number // ms timestamp
  charName?: string  // resolved via ESI
}

export interface UserFile {
  type: 'user'
  id: string
  filename: string
  path: string
  modifiedAt: number
}

export type SettingsFile = CharFile | UserFile

// A named set of characters/accounts inside one profile. Members are filenames
// (core_char_<id>.dat / core_user_<id>.dat); a file may belong to several groups.
export interface Group {
  id: string
  name: string
  color?: string     // missing only in groups saved before colors existed
  members: string[]
}

export interface Backup {
  type: 'folder' | 'file'
  name: string
  displayName?: string
  path: string
  createdAt: number
  fileCount: number
  groupName?: string // set on group backups: restoring brings this group back
}

export interface SavedSnapshot {
  name: string
  path: string
  fileType: 'char' | 'user'
  server: string
  createdAt: number
}

export interface ServerStatus {
  online: boolean
  error?: string
}

export type EsiServer = 'tq' | 'serenity' | 'infinity' | 'other'
