<script setup lang="ts">
import { onMounted, watch, ref, computed, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useServerStore } from './stores/useServerStore'
import { useProfileStore } from './stores/useProfileStore'
import { useSettingsStore } from './stores/useSettingsStore'
import { useBackupStore } from './stores/useBackupStore'
import { useGroupStore } from './stores/useGroupStore'
import GroupBadges from './components/GroupBadges.vue'
import GroupColorPicker from './components/GroupColorPicker.vue'
import FileGroupsDialog from './components/FileGroupsDialog.vue'
import GroupIcon from './components/GroupIcon.vue'
import GroupDialog from './components/GroupDialog.vue'
import type { CharFile, SettingsFile, Backup, Group } from './types'
import {
  FolderOpened,
  Files,
  Document,
  CopyDocument,
  Warning,
  DocumentCopy,
  RefreshLeft,
  Share,
  Delete,
  Sunny,
  Moon,
  Plus,
  EditPen,
  User,
  Close,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Remove,
  Monitor,
  QuestionFilled,
} from '@element-plus/icons-vue'

const { t, locale } = useI18n()

const serverStore = useServerStore()
const profileStore = useProfileStore()
const settingsStore = useSettingsStore()
const backupStore = useBackupStore()
const groupStore = useGroupStore()

const fixturePath = import.meta.env.VITE_FIXTURE_PATH as string | undefined

onMounted(() => {
  serverStore.detectFolder(fixturePath)
  backupStore.loadBackups()
})

async function selectFolder() {
  await serverStore.openFolderDialog()
  // If the previous and new activeServer are the same object reference
  // (e.g. repeated empty-folder selection), the watcher won't fire — clear explicitly
  if (!serverStore.activeServer) {
    await profileStore.loadProfiles()
  }
}

watch(() => serverStore.activeServer, async (server) => {
  await profileStore.loadProfiles()
  if (server) await serverStore.refreshStatus()
})

watch(() => profileStore.activeProfile, async () => {
  await Promise.all([settingsStore.loadSettings(), groupStore.loadGroups()])
})

// ── Groups ─────────────────────────────────────────────────────────────────────
const groupDialog = ref<InstanceType<typeof GroupDialog>>()
const fileGroupsDialog = ref<InstanceType<typeof FileGroupsDialog>>()

function inActiveGroup(file: SettingsFile): boolean {
  return !groupStore.activeGroup || groupStore.activeGroup.members.includes(file.filename)
}
// What the tables show, and therefore what a sync can reach: the whole profile or one group
const visibleCharFiles = computed(() => settingsStore.charFiles.filter(inActiveGroup))
const visibleUserFiles = computed(() => settingsStore.userFiles.filter(inActiveGroup))
const actionsWidth = computed(() => groupStore.activeGroup ? 124 : 98)

const ALL_TAB = 'all'
const groupTab = computed(() => groupStore.activeGroupId ?? ALL_TAB)

function removeFromGroup(file: SettingsFile) {
  const group = groupStore.activeGroup
  if (group) groupStore.removeMember(group.id, file.filename)
}

function confirmDisbandGroup() {
  const group = groupStore.activeGroup
  if (!group) return
  openWarnDialog(
    t('group.disbandDetail', { name: group.name }),
    () => groupStore.disbandGroup(group.id),
    t('group.disbandTitle'),
    false,
    'neutral',
  )
}

// ── Collapsible Profiles/Groups bar ────────────────────────────────────────────
const topBarChoice = ref('')
const topBarReady = ref(false)
const topBarExpanded = computed(() => topBarChoice.value !== 'collapsed' || !profileStore.profiles.length)

async function setTopBarExpanded(expanded: boolean) {
  topBarChoice.value = expanded ? 'expanded' : 'collapsed'
  await window.ipcRenderer.invoke('store:set-top-bar', topBarChoice.value)
}

onMounted(async () => {
  topBarChoice.value = await window.ipcRenderer.invoke('store:get-top-bar')
  topBarReady.value = true
})

function formatDate(ms: number) {
  const d = new Date(ms)
  const date = d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0')
  const time = String(d.getHours()).padStart(2, '0') + ':' +
    String(d.getMinutes()).padStart(2, '0')
  return `${date} ${time}`
}

function formatDateOnly(ms: number) {
  const d = new Date(ms)
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0')
}

const backupDialog = ref(false)
const backupName = ref('')
const backupGroup = ref<Group | null>(null) // null = whole profile

function openBackupDialog() {
  backupName.value = profileStore.activeProfile?.name ?? 'backup'
  backupGroup.value = null
  backupDialog.value = true
}

function openGroupBackupDialog() {
  const group = groupStore.activeGroup
  if (!group) return
  // The name becomes a folder name, so replace characters that aren't allowed in one
  const profile = profileStore.activeProfile?.name ?? ''
  backupName.value = `${profile} - ${group.name.replace(/[\\/:*?"<>|]/g, '_')} ${formatDateOnly(Date.now())}`
  backupGroup.value = group
  backupDialog.value = true
}

function openServerFolder() {
  const target = profileStore.activeProfile?.path ?? serverStore.activeServer?.path
  if (target) window.ipcRenderer.invoke('folder:open-in-shell', target)
}

function revealBackup(path: string) {
  window.ipcRenderer.invoke('folder:show-in-shell', path)
}

async function confirmBackup() {
  const name = backupName.value.trim()
  if (!name) return
  // Plain copy: reactive proxies can't be sent over IPC
  const group: Group | undefined = backupGroup.value ? JSON.parse(JSON.stringify(backupGroup.value)) : undefined
  const exists = backupStore.backups.some(b => b.name === name && b.type === 'folder')
  if (exists) {
    ;(document.activeElement as HTMLElement)?.blur()
    backupDialog.value = false
    openWarnDialog(
      t('warn.backupExistsDetail', { name }),
      async () => { await backupStore.createBackup(name, group) },
      t('warn.backupExistsTitle'),
      false,
      'confirm',
    )
    return
  }
  ;(document.activeElement as HTMLElement)?.blur()
  backupDialog.value = false
  await backupStore.createBackup(name, group)
}

async function createFileBackupDirect(file: SettingsFile) {
  const name = file.path.split(/[\\/]/).pop()?.replace(/\.dat$/, '') ?? file.id
  const displayName = file.type === 'char'
    ? (file.charName ?? settingsStore.charNames[file.id])
    : undefined // named by backupDisplayName in the current language
  const exists = backupStore.backups.some(b => b.name === name && b.type === 'file')
  if (exists) {
    openWarnDialog(
      t('warn.backupExistsDetail', { name }),
      async () => { await backupStore.createFileBackup(file.path, name, displayName) },
      t('warn.backupExistsTitle'),
      false,
      'confirm',
    )
    return
  }
  await backupStore.createFileBackup(file.path, name, displayName)
}

// ── Sync ──────────────────────────────────────────────────────────────────────
const syncDialog = ref(false)
const syncSource = ref<SettingsFile | null>(null)
const syncSelected = ref<string[]>([])

const syncTargets = computed(() => {
  if (!syncSource.value) return []
  const src = syncSource.value
  const pool = src.type === 'char' ? visibleCharFiles.value : visibleUserFiles.value
  return pool.filter(f => f.path !== src.path)
})

function syncTargetLabel(file: SettingsFile): string {
  if (file.type === 'char') return (file as CharFile).charName ?? file.id
  const note = settingsStore.descriptions[file.filename]
  const name = t('table.accountName', { id: file.id })
  return note ? `${name} — ${note}` : name
}

const syncScope = computed(() => groupStore.activeGroup
  ? t('dialog.syncToGroup', { name: groupStore.activeGroup.name })
  : t('dialog.syncToProfile', { name: profileStore.activeProfile?.name ?? '' }))

const syncAllChecked = computed(() =>
  syncTargets.value.length > 0 && syncSelected.value.length === syncTargets.value.length
)

function openSyncDialog(file: SettingsFile) {
  syncSource.value = file
  syncSelected.value = syncTargets.value.map(f => f.path)
  syncDialog.value = true
}

function setSyncAll(val: boolean) {
  syncSelected.value = val ? syncTargets.value.map(f => f.path) : []
}

async function confirmSync() {
  if (!syncSource.value || !syncSelected.value.length) return
  syncDialog.value = false
  const src = syncSource.value
  const targets = [...syncSelected.value]
  await nextTick()
  await settingsStore.syncSettings(src.path, targets)
}

// ── Warning dialog ─────────────────────────────────────────────────────────────
const warnDialog = ref(false)
const warnTitle = ref('')
const warnDetail = ref('')
const warnShowSuggest = ref(true)
const warnAction = ref<(() => Promise<void>) | null>(null)
const warnType = ref<'confirm' | 'danger' | 'neutral'>('danger')

function openWarnDialog(detail: string, action: () => Promise<void>, title?: string, showSuggest = true, type: 'confirm' | 'danger' | 'neutral' = 'danger') {
  warnTitle.value = title ?? ''
  warnDetail.value = detail
  warnShowSuggest.value = showSuggest
  warnAction.value = action
  warnType.value = type
  warnDialog.value = true
}

async function proceedWarn() {
  warnDialog.value = false
  const action = warnAction.value
  warnAction.value = null
  await nextTick()
  if (action) await action()
}

// ── Backup put back ────────────────────────────────────────────────────────────
function backupDisplayName(backup: Backup): string {
  if (backup.type === 'folder') return backup.name
  const userMatch = backup.name.match(/^core_user_(.+)$/)
  if (userMatch) return t('table.accountName', { id: userMatch[1] })
  if (backup.displayName) return backup.displayName
  const charMatch = backup.name.match(/^core_char_(.+)$/)
  if (charMatch) {
    return settingsStore.charNames[charMatch[1]]
      ?? settingsStore.charFiles.find(f => f.id === charMatch[1])?.charName
      ?? charMatch[1]
  }
  return backup.name
}

// Backups go back to whichever profile is selected now, so name it
function putBackDetail(detail: string): string {
  return `${detail}\n${t('warn.putBackTarget', { name: profileStore.activeProfile?.name ?? '' })}`
}

function putBackFile(backup: Backup) {
  openWarnDialog(
    putBackDetail(t('warn.putBackFileDetail', { name: backupDisplayName(backup) })),
    () => backupStore.restoreFileBackup(backup),
    undefined,
    false,
    'confirm'
  )
}

function putBackFolder(backup: Backup) {
  openWarnDialog(
    putBackDetail(t('warn.backupFolderDetail', { name: backup.name }))
      + (backup.groupName ? `\n${t('group.restored', { name: backup.groupName })}` : ''),
    () => backupStore.restoreBackup(backup),
    undefined,
    false,
    'confirm'
  )
}

function deleteBackupItem(backup: Backup) {
  openWarnDialog(
    t('warn.deleteBackupDetail', { name: backupDisplayName(backup) }),
    () => backup.type === 'file'
      ? backupStore.deleteFileBackup(backup)
      : backupStore.deleteBackup(backup),
    t('warn.deleteBackupTitle'),
    false
  )
}

const LANGUAGES = [
  { value: 'en',     label: 'English' },
  { value: 'zh-CN',  label: '简体中文' },
  { value: 'zh-CHT', label: '繁體中文' },
  { value: 'ru',     label: 'Русский' },
  { value: 'de',     label: 'Deutsch' },
  { value: 'fr',     label: 'Français' },
  { value: 'es',     label: 'Español' },
  { value: 'pt-BR',  label: 'Português (BR)' },
  { value: 'ko',     label: '한국어' },
  { value: 'ja',     label: '日本語' },
  { value: 'pl',     label: 'Polski' },
]

const language = ref('en')

// ── Profile dialog ─────────────────────────────────────────────────────────────
const profileDialog = ref(false)
const profileDialogMode = ref<'create' | 'rename' | 'duplicate'>('create')
const profileName = ref('')
const profileNameError = ref('')

const profileDialogTitle = computed(() => {
  if (profileDialogMode.value === 'rename') return t('profile.rename')
  if (profileDialogMode.value === 'duplicate') return t('profile.duplicate')
  return t('profile.create')
})

function openProfileDialog(mode: 'create' | 'rename' | 'duplicate') {
  profileDialogMode.value = mode
  profileNameError.value = ''
  if (mode === 'rename') {
    profileName.value = profileStore.activeProfile?.name ?? ''
  } else if (mode === 'duplicate') {
    profileName.value = t('profile.duplicateOf', { name: profileStore.activeProfile?.name ?? '' })
  } else {
    profileName.value = ''
  }
  profileDialog.value = true
}

function validateProfileName(name: string): boolean {
  if (!name.trim()) {
    profileNameError.value = t('profile.nameEmpty')
    return false
  }
  const currentLower = profileDialogMode.value === 'rename' ? profileStore.activeProfile?.name?.toLowerCase() : null
  const duplicate = profileStore.profiles.some(p =>
    p.name.toLowerCase() === name.trim().toLowerCase() && p.name.toLowerCase() !== currentLower
  )
  if (duplicate) {
    profileNameError.value = t('profile.nameDuplicate')
    return false
  }
  return true
}

async function confirmProfileDialog() {
  const name = profileName.value.trim()
  if (!validateProfileName(name)) return
  profileDialog.value = false
  profileNameError.value = ''
  if (profileDialogMode.value === 'create') {
    await profileStore.createProfile(name)
    const created = profileStore.profiles.find(p => p.name === name)
    if (created) await profileStore.selectProfile(created)
  } else if (profileDialogMode.value === 'rename') {
    const oldName = profileStore.activeProfile!.name
    await profileStore.renameProfile(oldName, name)
    const renamed = profileStore.profiles.find(p => p.name === name)
    if (renamed) await profileStore.selectProfile(renamed)
  } else if (profileDialogMode.value === 'duplicate') {
    const sourceName = profileStore.activeProfile!.name
    await profileStore.duplicateProfile(sourceName, name)
    const duped = profileStore.profiles.find(p => p.name === name)
    if (duped) await profileStore.selectProfile(duped)
  }
}

function confirmDeleteProfile() {
  const name = profileStore.activeProfile?.name
  if (!name) return
  const detail = [t('profile.deleteDetail', { name })]
  if (groupStore.groups.length) detail.push(t('group.deletedWithProfile'))
  if (name.toLowerCase() === 'default') detail.push(t('profile.deleteDefaultNote'))
  openWarnDialog(
    detail.join('\n'),
    () => profileStore.deleteProfile(name),
    t('profile.deleteTitle'),
    false
  )
}

// ── Server name localization ───────────────────────────────────────────────────
const SERVER_KEY_MAP: Record<string, string> = {
  'Tranquility': 'tranquility',
  'Serenity': 'serenity',
  'Infinity': 'infinity',
  'Singularity': 'singularity',
  'Duality': 'duality',
  'Thunderdome': 'thunderdome',
}

function localizeServerName(displayName: string): string {
  const base = displayName.replace(/\s*\(.*\)$/, '').trim()
  const suffix = displayName.match(/\s*\(.*\)$/)?.[0] ?? ''
  const key = SERVER_KEY_MAP[base]
  if (!key) return displayName
  return t(`serverNames.${key}`) + suffix
}

// ── Notes inline ───────────────────────────────────────────────────────────────
async function saveNote(filename: string, val: string) {
  const trimmed = val.trim()
  if (trimmed) {
    await settingsStore.setDescription(filename, trimmed)
  } else {
    await settingsStore.deleteDescription(filename)
  }
}

// ── GitHub ─────────────────────────────────────────────────────────────────────
function openGitHub() {
  window.ipcRenderer.invoke('shell:open-external', 'https://github.com/mintnick/eve-settings-manager')
}

// ── Info dialog ────────────────────────────────────────────────────────────────
const infoDialog = ref(false)

// ── Theme ──────────────────────────────────────────────────────────────────────
const isDark = ref(false)

function applyTheme(dark: boolean) {
  isDark.value = dark
  document.documentElement.classList.toggle('dark', dark)
}

async function toggleTheme() {
  applyTheme(!isDark.value)
  await window.ipcRenderer.invoke('store:set-theme', isDark.value ? 'dark' : 'light')
}

// ── Language ───────────────────────────────────────────────────────────────────
function detectSystemLanguage(): string {
  const sys = navigator.language.toLowerCase()
  if (sys.startsWith('zh'))
    return (sys.includes('tw') || sys.includes('hk') || sys.includes('hant')) ? 'zh-CHT' : 'zh-CN'
  if (sys.startsWith('ja')) return 'ja'
  if (sys.startsWith('ko')) return 'ko'
  if (sys.startsWith('fr')) return 'fr'
  if (sys.startsWith('de')) return 'de'
  if (sys.startsWith('es')) return 'es'
  if (sys.startsWith('ru')) return 'ru'
  if (sys.startsWith('pt')) return 'pt-BR'
  if (sys.startsWith('pl')) return 'pl'
  return 'en'
}

onMounted(async () => {
  const [savedTheme, savedLang] = await Promise.all([
    window.ipcRenderer.invoke('store:get-theme'),
    window.ipcRenderer.invoke('store:get-language'),
  ])

  const dark = savedTheme ? savedTheme === 'dark' : true
  if (!savedTheme) await window.ipcRenderer.invoke('store:set-theme', 'dark')
  applyTheme(dark)

  const lang = savedLang ?? detectSystemLanguage()
  if (!savedLang) await window.ipcRenderer.invoke('store:set-language', lang)
  language.value = lang
  locale.value = lang
})

async function setLanguage(lang: string) {
  language.value = lang
  locale.value = lang
  await window.ipcRenderer.invoke('store:set-language', lang)
}

</script>

<template>
  <div class="app-root">

    <!-- No folder found -->
    <div v-if="!serverStore.hasFolder && !serverStore.loadingFolder" class="empty-state">
      <el-icon :size="56" color="#606266"><Warning /></el-icon>
      <p class="empty-title">{{ t('emptyState.title') }}</p>
      <p class="empty-sub">{{ t('emptyState.sub') }}</p>
      <el-tooltip :content="t('sidebar.folderTip')" :hide-after="0" placement="bottom">
        <el-button type="primary" @click="selectFolder()">{{ t('emptyState.selectFolder') }}</el-button>
      </el-tooltip>
    </div>

    <!-- Loading -->
    <div v-else-if="serverStore.loadingFolder" class="empty-state">
      <el-icon :size="32" class="loading-spin"><Files /></el-icon>
    </div>

    <!-- Main layout -->
    <div v-else class="main-layout">

      <!-- Sidebar -->
      <aside class="sidebar">
        <div class="sidebar-section">
          <div class="sidebar-label"><el-icon class="sidebar-label-icon"><Monitor /></el-icon>{{ t('sidebar.servers') }}</div>
          <div
            v-for="server in serverStore.servers"
            :key="server.path"
            class="sidebar-item sidebar-server-item"
            :class="{ active: serverStore.activeServer?.path === server.path }"
            @click="serverStore.selectServer(server)"
          >
            {{ localizeServerName(server.displayName) }}
          </div>
          <div class="sidebar-folder-btn-wrap">
            <el-tooltip :content="t('sidebar.folderTip')" :hide-after="0" placement="right">
              <button class="sidebar-folder-btn" @click="selectFolder()">
                <el-icon><FolderOpened /></el-icon> {{ t('sidebar.setFolder') }}
              </button>
            </el-tooltip>
            <button class="sidebar-folder-btn" @click="serverStore.resetFolder(fixturePath)">
              <el-icon><RefreshLeft /></el-icon> {{ t('sidebar.defaultPath') }}
            </button>
          </div>
        </div>

        <div class="sidebar-divider" />

        <div class="sidebar-section">
          <div class="sidebar-label">{{ t('sidebar.backups') }}</div>
          <div
            v-for="backup in backupStore.backups"
            :key="backup.name"
            class="sidebar-item backup-item"
          >
            <div class="backup-title" :title="backupDisplayName(backup)">
              <el-icon class="sidebar-item-icon">
                <Document v-if="backup.type === 'file'" />
                <Files v-else />
              </el-icon>
              <span class="backup-name">{{ backupDisplayName(backup) }}</span>
            </div>
            <div class="backup-meta">
              <div>{{ formatDateOnly(backup.createdAt) }}</div>
              <div>{{ backup.type === 'file' ? t('sidebar.singleFile') : t('sidebar.files', { n: backup.fileCount }) }}</div>
            </div>
            <el-tooltip :content="t('sidebar.showInFolder')" :hide-after="0" placement="top">
              <el-icon class="backup-action-btn backup-reveal-btn" @click.stop="revealBackup(backup.path)">
                <FolderOpened />
              </el-icon>
            </el-tooltip>
            <el-tooltip :content="t('sidebar.restoreBackup')" :hide-after="0" placement="top">
              <el-icon
                class="backup-action-btn backup-restore-btn"
                @click.stop="backup.type === 'file' ? putBackFile(backup) : putBackFolder(backup)"
              ><RefreshLeft /></el-icon>
            </el-tooltip>
            <el-tooltip :content="t('sidebar.deleteBackup')" :hide-after="0" placement="top">
              <el-icon
                class="backup-action-btn backup-delete-btn"
                @click.stop="deleteBackupItem(backup)"
              ><Delete /></el-icon>
            </el-tooltip>
          </div>
          <div v-if="!backupStore.backups.length" class="sidebar-item sidebar-empty">
            {{ t('sidebar.noBackups') }}
          </div>
        </div>

        <!-- Language selector -->
        <div class="sidebar-lang">
          <svg class="lang-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z"/>
          </svg>
          <el-select
            :model-value="language"
            popper-class="lang-dropdown"
            @change="setLanguage"
          >
            <el-option
              v-for="lang in LANGUAGES"
              :key="lang.value"
              :value="lang.value"
              :label="lang.label"
            />
          </el-select>
        </div>
      </aside>

      <!-- Right panel -->
      <div class="right-panel">

        <!-- Profiles / Groups, collapsed to one slim line -->
        <button
          v-if="topBarReady && !topBarExpanded"
          class="top-bar-slim"
          aria-expanded="false"
          @click="setTopBarExpanded(true)"
        >
          <span class="top-bar-slim-profile">{{ profileStore.activeProfile?.name }}</span>
          <el-icon><ArrowRight /></el-icon>
          <span class="group-name" :style="{ '--name-color': groupStore.activeGroup?.color }">{{ groupStore.activeGroup?.name ?? t('group.all') }}</span>
          <span class="top-bar-slim-hint">{{ t('group.barLabel') }} <el-icon><ArrowDown /></el-icon></span>
        </button>

        <template v-if="topBarReady && topBarExpanded">
          <!-- Profile tabs -->
          <div class="profile-tabs-row">
            <span class="profile-tabs-label">{{ t('table.profilesLabel') }}</span>
            <el-tabs
              :model-value="profileStore.activeProfile?.name"
              class="profile-tabs"
              @tab-click="(tab: any) => {
                const p = profileStore.profiles.find(x => x.name === tab.paneName)
                if (p) profileStore.selectProfile(p)
              }"
            >
              <el-tab-pane
                v-for="p in profileStore.profiles"
                :key="p.name"
                :label="p.name"
                :name="p.name"
              />
            </el-tabs>
            <el-tooltip :content="t('profile.create')" :hide-after="0" placement="top">
              <button class="profile-tab-btn profile-add-btn" :aria-label="t('profile.create')" @click="openProfileDialog('create')">
                <el-icon><Plus /></el-icon>
              </button>
            </el-tooltip>
            <div class="top-bar-tools">
              <el-tooltip :hide-after="0" placement="bottom-end">
                <template #content>
                  <div class="top-bar-help">
                    <p><b>{{ t('table.profilesLabel') }}</b><br />{{ t('group.profileHelp') }}</p>
                    <p><b>{{ t('group.label') }}</b><br />{{ t('group.groupHelp') }}</p>
                  </div>
                </template>
                <el-icon class="top-bar-help-icon" tabindex="0"><QuestionFilled /></el-icon>
              </el-tooltip>
              <button
                v-if="profileStore.profiles.length"
                class="top-bar-fold"
                aria-expanded="true"
                :title="t('group.collapse')"
                @click="setTopBarExpanded(false)"
              >{{ t('group.fold') }} <el-icon><ArrowUp /></el-icon></button>
            </div>
          </div>

          <!-- Group tabs -->
          <div v-if="profileStore.activeProfile" class="profile-tabs-row group-tabs-row" :style="{ '--active-group-color': groupStore.activeGroup?.color }">
            <span class="profile-tabs-label">{{ t('group.label') }}</span>
            <el-tabs
              :model-value="groupTab"
              class="profile-tabs"
              @tab-click="(tab: any) => groupStore.selectGroup(tab.paneName === ALL_TAB ? null : tab.paneName)"
            >
              <el-tab-pane :label="t('group.all')" :name="ALL_TAB" />
              <el-tab-pane v-for="g in groupStore.groups" :key="g.id" :name="g.id">
                <template #label><span class="group-name" :style="{ '--name-color': g.color }">{{ g.name }}</span></template>
              </el-tab-pane>
            </el-tabs>
            <el-tooltip :content="t('group.create')" :hide-after="0" placement="top">
              <button class="profile-tab-btn group-add-btn" :aria-label="t('group.create')" @click="groupDialog?.open('create')">
                <el-icon><Plus /></el-icon>
              </button>
            </el-tooltip>
          </div>

          <!-- Actions for whatever is selected above: one group, or the profile itself -->
          <div v-if="groupStore.activeGroup" class="scope-actions">
            <GroupColorPicker :color="groupStore.activeGroup.color ?? ''" @select="groupStore.setColor(groupStore.activeGroup.id, $event)" />
            <el-button @click="groupDialog?.open('add')"><el-icon class="mr-1"><User /></el-icon>{{ t('group.addMembers') }}</el-button>
            <el-button :disabled="!visibleCharFiles.length && !visibleUserFiles.length" @click="openGroupBackupDialog()"><el-icon class="mr-1"><CopyDocument /></el-icon>{{ t('group.backup') }}</el-button>
            <el-button @click="groupDialog?.open('rename')"><el-icon class="mr-1"><EditPen /></el-icon>{{ t('group.rename') }}</el-button>
            <el-button @click="confirmDisbandGroup()"><el-icon class="mr-1"><Close /></el-icon>{{ t('group.disband') }}</el-button>
          </div>
          <div v-else-if="profileStore.activeProfile" class="scope-actions">
            <el-button @click="openBackupDialog()"><el-icon class="mr-1"><CopyDocument /></el-icon>{{ t('actions.backup') }}</el-button>
            <el-button @click="openServerFolder()"><el-icon class="mr-1"><FolderOpened /></el-icon>{{ t('actions.openFolder') }}</el-button>
            <el-button @click="openProfileDialog('rename')"><el-icon class="mr-1"><EditPen /></el-icon>{{ t('profile.rename') }}</el-button>
            <el-button @click="openProfileDialog('duplicate')"><el-icon class="mr-1"><DocumentCopy /></el-icon>{{ t('profile.duplicate') }}</el-button>
            <el-button class="scope-danger" @click="confirmDeleteProfile()"><el-icon class="mr-1"><Delete /></el-icon>{{ t('profile.delete') }}</el-button>
          </div>
        </template>

        <!-- Loading -->
        <div v-if="settingsStore.loading" class="empty-state flex-1">
          <el-icon :size="32" class="loading-spin"><Files /></el-icon>
        </div>

        <!-- No profiles hint -->
        <div v-else-if="!profileStore.profiles.length" class="no-profiles-hint">
          <el-icon :size="36" class="no-profiles-icon"><Files /></el-icon>
          <p class="no-profiles-title">{{ t('table.noProfiles') }}</p>
          <p class="no-profiles-sub">{{ t('table.noProfilesSub') }}</p>
        </div>

        <!-- Tables -->
        <div v-else class="tables-row">

          <!-- Characters -->
          <div class="table-col table-col-char">
            <div class="table-label">{{ t('table.characters') }}</div>
            <el-table
              :data="visibleCharFiles"
              size="small"
              :empty-text="groupStore.activeGroup ? t('group.noMembers') : profileStore.activeProfile ? t('table.noCharFiles') : t('table.selectProfile')"
              class="settings-table"
            >
              <el-table-column prop="charName" :label="t('table.colCharacter')" sortable min-width="45">
                <template #default="{ row }">
                  <div class="name-cell">
                    <span class="name-cell-text" :title="row.charName ?? row.id">{{ row.charName ?? row.id }}</span>
                    <GroupBadges v-if="!groupStore.activeGroup" :groups="groupStore.groupsOf(row.filename)" />
                  </div>
                </template>
              </el-table-column>
              <el-table-column prop="id" :label="t('table.colId')" width="110" />
              <el-table-column prop="modifiedAt" :label="t('table.colModified')" sortable width="150">
                <template #default="{ row }">{{ formatDate(row.modifiedAt) }}</template>
              </el-table-column>
              <el-table-column :width="actionsWidth" class-name="row-actions">
                <template #default="{ row }">
                  <div class="row-actions-cell">
                    <el-tooltip :content="t('table.backupFile')" :hide-after="0" placement="top">
                      <el-icon class="row-icon backup-icon" @click.stop="createFileBackupDirect(row)"><DocumentCopy /></el-icon>
                    </el-tooltip>
                    <el-tooltip :content="groupStore.activeGroup ? t('group.syncTip', { name: groupStore.activeGroup.name }) : t('table.syncTip')" :hide-after="0" placement="top">
                      <el-icon class="row-icon sync-icon" @click.stop="openSyncDialog(row)"><Share /></el-icon>
                    </el-tooltip>
                    <el-tooltip :content="t('group.edit')" :hide-after="0" placement="top">
                      <el-icon class="row-icon group-edit-icon" @click.stop="fileGroupsDialog?.open(row, syncTargetLabel(row))"><GroupIcon /></el-icon>
                    </el-tooltip>
                    <el-tooltip v-if="groupStore.activeGroup" :content="t('group.removeMember')" :hide-after="0" placement="top">
                      <el-icon class="row-icon group-remove-icon" @click.stop="removeFromGroup(row)"><Close /></el-icon>
                    </el-tooltip>
                  </div>
                </template>
              </el-table-column>
            </el-table>
          </div>

          <div class="table-divider" />

          <!-- Accounts -->
          <div class="table-col table-col-account">
            <div class="table-label">{{ t('table.accounts') }}</div>
            <el-table
              :data="visibleUserFiles"
              size="small"
              :empty-text="groupStore.activeGroup ? t('group.noMembers') : profileStore.activeProfile ? t('table.noAccountFiles') : t('table.selectProfile')"
              class="settings-table"
            >
              <el-table-column prop="id" :label="t('table.colAccountId')" sortable width="130">
                <template #default="{ row }">
                  <div class="name-cell">
                    <span class="name-cell-text">{{ row.id }}</span>
                    <GroupBadges v-if="!groupStore.activeGroup" :groups="groupStore.groupsOf(row.filename)" />
                  </div>
                </template>
              </el-table-column>
              <el-table-column :label="t('table.colNotes')" min-width="45" show-overflow-tooltip>
                <template #default="{ row }">
                  <div class="notes-cell">
                    <el-input
                      :model-value="settingsStore.descriptions[row.filename] ?? ''"
                      class="notes-inline-input"
                      @input="(val: string) => { settingsStore.descriptions[row.filename] = val }"
                      @change="(val: string) => saveNote(row.filename, val)"
                      @keydown.enter="($event.target as HTMLElement).blur()"
                    />
                    <el-tooltip v-if="settingsStore.descriptions[row.filename]" :content="t('table.clearNote')" :hide-after="0" placement="top">
                      <el-icon class="notes-cell-clear" @click.stop="settingsStore.deleteDescription(row.filename)"><Remove /></el-icon>
                    </el-tooltip>
                  </div>
                </template>
              </el-table-column>
              <el-table-column prop="modifiedAt" :label="t('table.colModified')" sortable width="150">
                <template #default="{ row }">{{ formatDate(row.modifiedAt) }}</template>
              </el-table-column>
              <el-table-column :width="actionsWidth" class-name="row-actions">
                <template #default="{ row }">
                  <div class="row-actions-cell">
                    <el-tooltip :content="t('table.backupFile')" :hide-after="0" placement="top">
                      <el-icon class="row-icon backup-icon" @click.stop="createFileBackupDirect(row)"><DocumentCopy /></el-icon>
                    </el-tooltip>
                    <el-tooltip :content="groupStore.activeGroup ? t('group.syncTip', { name: groupStore.activeGroup.name }) : t('table.syncTipAccount')" :hide-after="0" placement="top">
                      <el-icon class="row-icon sync-icon" @click.stop="openSyncDialog(row)"><Share /></el-icon>
                    </el-tooltip>
                    <el-tooltip :content="t('group.edit')" :hide-after="0" placement="top">
                      <el-icon class="row-icon group-edit-icon" @click.stop="fileGroupsDialog?.open(row, syncTargetLabel(row))"><GroupIcon /></el-icon>
                    </el-tooltip>
                    <el-tooltip v-if="groupStore.activeGroup" :content="t('group.removeMember')" :hide-after="0" placement="top">
                      <el-icon class="row-icon group-remove-icon" @click.stop="removeFromGroup(row)"><Close /></el-icon>
                    </el-tooltip>
                  </div>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </div>

        <!-- Action bar -->
        <div class="action-bar">
          <div class="action-bar-right">
            <el-tooltip :content="isDark ? t('actions.lightMode') : t('actions.darkMode')" :hide-after="0" placement="top">
              <el-icon class="theme-toggle-btn" @click="toggleTheme()">
                <Sunny v-if="isDark" />
                <Moon v-else />
              </el-icon>
            </el-tooltip>
            <el-tooltip content="GitHub" :hide-after="0" placement="top">
              <el-icon class="theme-toggle-btn" @click="openGitHub()">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.477 2 2 6.477 2 12c0 4.418 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.009-.868-.013-1.703-2.782.604-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.463-1.11-1.463-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0 1 12 6.836a9.59 9.59 0 0 1 2.504.337c1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.202 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.741 0 .267.18.578.688.48C19.138 20.163 22 16.418 22 12c0-5.523-4.477-10-10-10z"/></svg>
              </el-icon>
            </el-tooltip>
            <el-tooltip :content="t('actions.help')" :hide-after="0" placement="top">
              <el-icon class="theme-toggle-btn" @click="infoDialog = true"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </div>

      </div>
    </div>

    <!-- Profile name dialog -->
    <el-dialog v-model="profileDialog" :title="profileDialogTitle" width="360px" @keydown.enter="confirmProfileDialog" @open="profileNameError = ''">
      <el-input v-model="profileName" :placeholder="t('profile.namePlaceholder')" autofocus @input="profileNameError = ''" />
      <div v-if="profileNameError" class="profile-name-error">{{ profileNameError }}</div>
      <template #footer>
        <el-button @click="profileDialog = false">{{ t('dialog.cancel') }}</el-button>
        <el-button type="primary" @click="confirmProfileDialog">{{ t('dialog.save') }}</el-button>
      </template>
    </el-dialog>


<!-- Backup name dialog -->
    <el-dialog v-model="backupDialog" :title="t('dialog.saveBackup')" width="400px">
      <el-input v-model="backupName" :placeholder="t('dialog.backupName')" autofocus @keydown.enter.prevent="confirmBackup" />
      <template #footer>
        <el-button @click="backupDialog = false">{{ t('dialog.cancel') }}</el-button>
        <el-button type="primary" :disabled="!backupName.trim()" @click="confirmBackup">{{ t('dialog.save') }}</el-button>
      </template>
    </el-dialog>

    <GroupDialog ref="groupDialog" />
    <FileGroupsDialog ref="fileGroupsDialog" @create="groupDialog?.open('create', $event)" />

    <!-- Sync picker dialog -->
    <el-dialog v-model="syncDialog" :title="syncSource ? t('dialog.syncFrom', { name: syncTargetLabel(syncSource) }) : ''" width="400px">
      <p class="sync-scope">{{ syncScope }}</p>
      <div v-if="syncTargets.length" class="sync-dialog-body">
        <div class="sync-select-all">
          <el-checkbox :model-value="syncAllChecked" @change="setSyncAll">{{ t('dialog.selectAll') }}</el-checkbox>
        </div>
        <el-checkbox-group v-model="syncSelected" class="sync-target-list">
          <el-checkbox
            v-for="file in syncTargets"
            :key="file.path"
            :value="file.path"
          >{{ syncTargetLabel(file) }}</el-checkbox>
        </el-checkbox-group>
      </div>
      <p v-else class="sync-no-targets">{{ t('dialog.syncNoTargets') }}</p>
      <p v-if="syncTargets.length" class="warn-suggest sync-warn">
        <el-icon class="warn-icon"><Warning /></el-icon>
        {{ t('warn.suggest') }}
      </p>
      <template #footer>
        <el-button @click="syncDialog = false">{{ t('dialog.cancel') }}</el-button>
        <el-button class="btn-confirm" :disabled="!syncSelected.length" @click="confirmSync">{{ t('dialog.syncCount', { n: syncSelected.length }) }}</el-button>
      </template>
    </el-dialog>

    <!-- Info dialog -->
    <el-dialog v-model="infoDialog" title="" width="500px">
      <div class="info-dialog-body">
        <h4 class="info-section-heading">{{ t('info.folderHeading') }}</h4>
        <p class="info-p">{{ t('info.folderDesc') }}</p>
        <p class="info-label">{{ t('info.folderDefaultPaths') }}</p>
        <table class="info-path-table">
          <tr><td>macOS</td><td><code>~/Library/Application Support/CCP/EVE</code></td></tr>
          <tr><td>Windows</td><td><code>%LOCALAPPDATA%\CCP\EVE</code></td></tr>
          <tr><td>Linux</td><td>{{ t('info.linuxPath') }}</td></tr>
        </table>
        <p class="info-tip">{{ t('info.folderTip') }}</p>

        <h4 class="info-section-heading">{{ t('info.dataHeading') }}</h4>
        <p class="info-p">{{ t('info.dataDesc') }}</p>
        <p class="info-label">{{ t('info.dataLabel') }}</p>
        <table class="info-path-table">
          <tr><td>macOS</td><td><code>~/Library/Application Support/eve-settings-manager/</code></td></tr>
          <tr><td>Windows</td><td><code>%APPDATA%\eve-settings-manager\</code></td></tr>
          <tr><td>Linux</td><td><code>~/.config/eve-settings-manager/</code></td></tr>
        </table>
      </div>
      <template #footer>
        <el-button @click="infoDialog = false">{{ t('info.close') }}</el-button>
      </template>
    </el-dialog>

    <!-- Overwrite warning dialog -->
    <el-dialog v-model="warnDialog" :title="warnTitle || t('warn.title')" width="400px">
      <div class="warn-body">
        <p class="warn-detail">{{ warnDetail }}</p>
        <p v-if="warnShowSuggest" class="warn-suggest">
          <el-icon class="warn-icon"><Warning /></el-icon>
          {{ t('warn.suggest') }}
        </p>
      </div>
      <template #footer>
        <el-button @click="warnDialog = false">{{ t('dialog.cancel') }}</el-button>
        <el-button :class="{ 'btn-danger': warnType === 'danger', 'btn-confirm': warnType === 'confirm' }" @click="proceedWarn">{{ t('warn.proceed') }}</el-button>
      </template>
    </el-dialog>

  </div>
</template>

<style>
/* Dialog action button colors */
.btn-confirm.el-button {
  --el-button-bg-color: #10b981;
  --el-button-border-color: #10b981;
  --el-button-hover-bg-color: #059669;
  --el-button-hover-border-color: #059669;
  --el-button-active-bg-color: #047857;
  --el-button-active-border-color: #047857;
  --el-button-text-color: #fff;
  --el-button-hover-text-color: #fff;
}
.btn-danger.el-button {
  --el-button-bg-color: #f43f5e;
  --el-button-border-color: #f43f5e;
  --el-button-hover-bg-color: #e11d48;
  --el-button-hover-border-color: #e11d48;
  --el-button-active-bg-color: #be123c;
  --el-button-active-border-color: #be123c;
  --el-button-text-color: #fff;
  --el-button-hover-text-color: #fff;
}

/* Softer light theme — less blinding for EVE players */
html:not(.dark) {
  --el-bg-color: #e8eaef;
  --el-bg-color-page: #c5ccd8;
  --el-bg-color-overlay: #eceef2;
  --el-fill-color-blank: #e8eaef;
  --el-fill-color-light: #c0c6d2;
  --el-fill-color: #b6bcc9;
  --el-table-bg-color: #e8eaef;
  --el-table-tr-bg-color: #e8eaef;
  --el-table-header-bg-color: #cdd2dc;
  --el-table-row-hover-bg-color: #c0c6d2;
  /* Darker text for better contrast on blue-gray backgrounds */
  --el-text-color-regular: #3a4255;
  --el-text-color-secondary: #4e5a6e;
  --el-text-color-placeholder: #68768a;
  --sidebar-label-color: #4e6080;
}

/* Light mode table row hover — use neutral instead of primary tint */
html:not(.dark) .settings-table .el-table__row:hover td.el-table__cell {
  background: var(--el-fill-color-light) !important;
}

html, body, #app {
  height: 100%;
  margin: 0;
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
}

.app-root {
  height: 100%;
  display: flex;
  flex-direction: column;
}

/* Empty / loading states */
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
}
.empty-title { font-size: 16px; font-weight: 500; margin: 0; }
.empty-sub { font-size: 13px; color: var(--el-text-color-secondary); margin: 0; }

/* Main layout */
.main-layout {
  flex: 1;
  display: flex;
  overflow: hidden;
}

/* Sidebar */
.sidebar {
  width: 184px;
  flex-shrink: 0;
  border-right: 1px solid var(--el-border-color);
  overflow-y: auto;
  overflow-x: hidden;
  padding: 8px 0 0;
  background: var(--el-bg-color-page);
  display: flex;
  flex-direction: column;
}
.sidebar-lang {
  margin-top: auto;
  padding: 6px 8px;
  border-top: 1px solid var(--el-border-color-lighter);
  display: flex;
  align-items: center;
  gap: 7px;
}
.sidebar-lang .el-select { flex: 1; }
.lang-dropdown .el-select-dropdown__wrap { max-height: none; }
.lang-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  color: var(--el-text-color-secondary);
}
.sidebar-section { padding: 0 4px; }
.sidebar-label {
  font-size: 16px;
  font-weight: 600;
  color: var(--sidebar-label-color, var(--el-color-success));
  letter-spacing: 0.02em;
  padding: 10px 10px 4px;
  text-align: center;
}
.sidebar-label-icon { font-size: 14px !important; margin-right: 5px; vertical-align: middle; }
.sidebar-server-item { font-size: 16px; justify-content: center; font-weight: 500; }
.sidebar-item {
  font-size: 15px;
  padding: 5px 10px;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--el-text-color-primary);
}
.sidebar-item:hover { background: var(--el-fill-color-light); }
.sidebar-item.active { background: var(--el-color-primary-light-9); color: var(--el-color-primary); }
.sidebar-folder-btn-wrap { padding: 6px 4px; display: flex; flex-direction: column; gap: 6px; }
.sidebar-folder-btn {
  width: 100%;
  height: 32px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font-size: 14px;
  color: var(--el-text-color-regular);
  background: transparent;
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
  cursor: pointer;
}
.sidebar-folder-btn:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}
.sidebar-item-icon { font-size: 18px; color: var(--el-text-color-secondary); }
.sidebar-empty { color: var(--el-text-color-placeholder); font-size: 14px; cursor: default; }
.sidebar-empty:hover { background: none; }
.sidebar-divider { margin: 8px 0; border-top: 1px solid var(--el-border-color-lighter); }
.backup-item { flex-wrap: wrap; gap: 2px 8px; padding: 7px 6px; cursor: default; }
.backup-title { display: flex; align-items: flex-start; gap: 5px; width: 100%; }
.backup-title .sidebar-item-icon { flex-shrink: 0; font-size: 16px; margin-top: 2px; }
.backup-action-btn {
  align-self: flex-end;
  margin-bottom: 1px;
  flex-shrink: 0;
  cursor: pointer;
  font-size: 18px !important;
}
.backup-reveal-btn { color: var(--el-color-primary) !important; }
.backup-restore-btn { color: #4caf6e !important; }
.backup-delete-btn { color: var(--el-color-danger) !important; }
.backup-name {
  min-width: 0;
  font-size: 14px;
  line-height: 1.4;
  overflow: hidden;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.backup-meta { flex: 1; min-width: 0; font-size: 12px; line-height: 1.4; color: var(--el-text-color-placeholder); }

/* Right panel */
.right-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-width: 0;
}
.profile-tabs-row {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  min-height: 40px;
  padding: 0 12px;
  background: var(--el-bg-color-page);
  border-bottom: 1px solid var(--el-border-color);
}
.profile-tabs-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--el-text-color-placeholder);
  margin-right: 10px;
  white-space: nowrap;
}
.profile-tabs {
  min-width: 0;
}
.profile-tabs .el-tabs__header { margin: 0; }
.profile-tabs .el-tabs__nav-wrap::after { display: none; }
.profile-tab-btn {
  display: flex;
  flex-shrink: 0;
  margin-left: 36px; /* + 4px padding = the 40px gap between tabs */
  padding: 4px;
  border: 0;
  border-radius: 4px;
  background: none;
  cursor: pointer;
  font-size: 16px;
  color: var(--el-text-color-secondary);
}
.profile-tab-btn:hover { color: var(--el-text-color-primary); background: var(--el-fill-color-light); }
.profile-add-btn { color: var(--profile-color); }
.group-add-btn { color: var(--group-color); }
.top-bar-tools { display: flex; flex-shrink: 0; align-items: center; gap: 10px; margin-left: auto; padding-left: 12px; }
.top-bar-help-icon { font-size: 18px; color: var(--el-text-color-secondary); cursor: help; }
.top-bar-help-icon:hover { color: var(--el-text-color-primary); }
.top-bar-help { max-width: 320px; font-size: 14px; line-height: 1.5; }
.top-bar-help p { margin: 4px 0; }
.top-bar-help p + p { margin-top: 10px; }
.top-bar-fold {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
  background: var(--el-fill-color-blank);
  color: var(--el-text-color-regular);
  font: inherit;
  font-size: 14px;
  white-space: nowrap;
  cursor: pointer;
}
.top-bar-fold:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

/* EVE's own tag colors: alliance blue for profiles, corporation green for groups.
   Light mode has the exact in-game values; they are too dim for text on dark. */
:root { --profile-color: #7596f0; --group-color: #4fbf4f; }
html:not(.dark) { --profile-color: #042274; --group-color: #147614; }
.profile-tabs-row .profile-tabs { --el-color-primary: var(--profile-color); }
/* Mixed with the text color so every preset stays readable in both themes */
.group-name { color: color-mix(in srgb, var(--name-color, var(--el-text-color-primary)) 80%, var(--el-text-color-primary)); }
/* "All" keeps the default text color; group names bring their own */
.profile-tabs-row.group-tabs-row .profile-tabs { --el-color-primary: var(--active-group-color, var(--el-text-color-primary)); }
.group-tabs-row .profile-tabs .el-tabs__item { color: var(--el-text-color-primary) !important; }

.top-bar-slim {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 5px;
  width: 100%;
  min-height: 28px;
  padding: 0 12px;
  border: 0;
  border-bottom: 1px solid var(--el-border-color);
  background: var(--el-bg-color-page);
  color: var(--el-text-color-secondary);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.top-bar-slim:hover { background: var(--el-fill-color-light); }
.top-bar-slim-profile { color: var(--profile-color); }
.top-bar-slim-hint { margin-left: auto; display: flex; align-items: center; gap: 4px; }

.scope-actions {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--el-border-color);
}
.scope-actions .el-button { height: 34px; margin-left: 0; padding: 0 12px; font-size: 15px; }
.scope-actions .scope-danger {
  --el-button-text-color: var(--el-color-danger);
  --el-button-hover-text-color: var(--el-color-danger);
  --el-button-hover-border-color: var(--el-color-danger);
  --el-button-hover-bg-color: var(--el-color-danger-light-9);
  --el-button-active-text-color: var(--el-color-danger);
  --el-button-active-border-color: var(--el-color-danger);
}
.profile-name-error { font-size: 12px; color: var(--el-color-danger); margin-top: 6px; }

/* Tables */
.tables-row {
  flex: 1;
  display: flex;
  overflow: auto;
  min-height: 0;
}
.table-col { flex: 1; padding: 12px; min-width: 0; display: flex; flex-direction: column; }
.table-col-char { flex: 3; }
.table-col-account { flex: 3; }
.table-label {
  font-size: 15px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--el-text-color-secondary);
  margin-bottom: 8px;
  text-align: center;
}
.table-divider { width: 1px; background: var(--el-border-color); flex-shrink: 0; }
.settings-table { flex: 1; }
.settings-table .el-table__inner-wrapper::before { display: none !important; }
.settings-table .el-table__border-bottom-patch { display: none !important; }
.settings-table .el-table__row { height: 46px; }
.settings-table .el-table__cell { font-size: 15px !important; padding: 0 !important; }
.settings-table .el-table__row:hover td.el-table__cell { background: var(--el-color-primary-light-8) !important; }
.settings-table .el-table__header th.el-table__cell .cell { white-space: nowrap; }

/* Action bar */
.action-bar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  box-sizing: border-box;
  min-height: 45px;
  padding: 6px 14px;
  border-top: 1px solid var(--el-border-color);
  background: var(--el-bg-color-page);
  flex-shrink: 0;
}
.action-bar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.theme-toggle-btn {
  cursor: pointer;
  font-size: 18px !important;
  color: var(--el-text-color-secondary);
}
.theme-toggle-btn:hover { color: var(--el-text-color-primary); }

/* Row actions */
.row-actions-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.row-icon {
  cursor: pointer;
  font-size: 18px !important;
}
.notes-icon { color: var(--el-text-color-secondary) !important; }
.notes-icon:hover { color: var(--el-text-color-primary) !important; }
.backup-icon { color: var(--el-color-primary) !important; }
.sync-icon { color: #4caf6e !important; }
.group-edit-icon { font-size: 20px !important; color: #e0912f !important; }
.group-remove-icon { color: var(--el-text-color-secondary) !important; }
.group-remove-icon:hover { color: var(--el-text-color-primary) !important; }
.name-cell { display: flex; flex-direction: column; min-width: 0; line-height: 20px; }
.name-cell-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.notes-cell {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.notes-inline-input { flex: 1; min-width: 0; height: 100%; }
.notes-inline-input .el-input__wrapper {
  height: 100% !important;
  background: transparent !important;
  box-shadow: none !important;
  padding: 0 4px;
}
.notes-inline-input .el-input__wrapper:hover {
  box-shadow: 0 0 0 1px var(--el-border-color) inset !important;
}
.notes-inline-input .el-input__wrapper.is-focus {
  box-shadow: 0 0 0 1px var(--el-color-primary) inset !important;
  background: var(--el-fill-color-blank) !important;
}
.notes-inline-input .el-input__inner {
  font-size: 15px !important;
  color: var(--el-text-color-secondary) !important;
}
.notes-cell-clear {
  flex-shrink: 0;
  font-size: 20px !important;
  color: var(--el-color-danger) !important;
  cursor: pointer;
  opacity: 0.7;
}
.notes-cell-clear:hover { opacity: 1; }

/* Warning dialog */
.warn-body { display: flex; flex-direction: column; gap: 10px; }
.warn-detail { margin: 0; font-size: 14px; line-height: 1.7; white-space: pre-line; }
.warn-suggest { margin: 0; font-size: 12px; color: var(--el-color-warning); display: flex; align-items: center; gap: 5px; }
.warn-icon { font-size: 14px !important; flex-shrink: 0; }

/* Sync dialog */
.sync-scope { margin: 0 0 8px; font-size: 14px; }
.sync-dialog-body { display: flex; flex-direction: column; gap: 6px; }
.sync-select-all { padding-bottom: 4px; border-bottom: 1px solid var(--el-border-color-lighter); }
.sync-target-list { display: flex; flex-direction: column; gap: 2px; max-height: 240px; overflow-y: auto; padding: 2px 0; }
.sync-target-list .el-checkbox { margin: 0 !important; height: 26px; font-size: 12px; }
.sync-no-targets { margin: 0; font-size: 13px; color: var(--el-text-color-placeholder); }
.sync-warn { margin-top: 10px; }

/* Misc */
.loading-spin { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.mr-1 { margin-right: 4px; }
.flex-1 { flex: 1; }
.no-profiles-hint {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--el-text-color-placeholder);
}
.no-profiles-icon { opacity: 0.4; }
.no-profiles-title { margin: 0; font-size: 15px; font-weight: 500; }
.no-profiles-sub { margin: 0; font-size: 13px; }

/* Tooltips — no animation */
.el-fade-in-linear-enter-active,
.el-fade-in-linear-leave-active { transition: none !important; }
.el-fade-in-linear-enter-from,
.el-fade-in-linear-leave-to { opacity: 0 !important; }

/* Info dialog */
.info-dialog-body { display: flex; flex-direction: column; gap: 4px; }
.info-section-heading { margin: 14px 0 5px; font-size: 14px; font-weight: 600; color: var(--el-text-color-primary); }
.info-section-heading:first-child { margin-top: 0; }
.info-p { margin: 0; font-size: 14px; color: var(--el-text-color-regular); line-height: 1.6; }
.info-label { margin: 7px 0 4px; font-size: 13px; color: var(--el-text-color-secondary); }
.info-path-table { border-collapse: collapse; font-size: 13px; width: 100%; }
.info-path-table td { padding: 3px 8px 3px 0; color: var(--el-text-color-regular); vertical-align: top; }
.info-path-table td:first-child { white-space: nowrap; color: var(--el-text-color-secondary); padding-right: 16px; }
.info-path-table code { font-family: monospace; font-size: 12.5px; }
.info-tip { margin: 7px 0 0; font-size: 13px; color: var(--el-text-color-secondary); line-height: 1.5; }
</style>
