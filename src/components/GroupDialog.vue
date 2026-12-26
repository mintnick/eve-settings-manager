<script setup lang="ts">
import { ref, computed, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { Search } from '@element-plus/icons-vue'
import { useGroupStore } from '../stores/useGroupStore'
import { useSettingsStore } from '../stores/useSettingsStore'
import type { SettingsFile } from '../types'
import GroupBadges from './GroupBadges.vue'

type Mode = 'create' | 'rename' | 'add'

const { t } = useI18n()
const groupStore = useGroupStore()
const settingsStore = useSettingsStore()

const visible = ref(false)
const mode = ref<Mode>('create')
const name = ref('')
const nameError = ref('')
const query = ref('')
const ungroupedOnly = ref(false)
const selected = ref(new Set<string>())
const lastClicked = ref<Record<string, string>>({}) // per column, for Shift+click
const nameInput = ref<{ focus: () => void; select: () => void }>()
const searchInput = ref<{ focus: () => void }>()

const picksMembers = computed(() => mode.value !== 'rename')
const hasName = computed(() => mode.value !== 'add')

const title = computed(() => {
  if (mode.value === 'create') return t('group.create')
  if (mode.value === 'rename') return t('group.rename')
  return t('group.addTo', { name: groupStore.activeGroup?.name ?? '' })
})

const submitLabel = computed(() => {
  if (mode.value === 'create') return t('group.create')
  if (mode.value === 'rename') return t('dialog.save')
  return t('group.addCount', { n: selected.value.size })
})

// Files already in the group are left out when adding to it
function candidates(files: SettingsFile[]): SettingsFile[] {
  if (mode.value !== 'add') return files
  const members = groupStore.activeGroup?.members ?? []
  return files.filter(f => !members.includes(f.filename))
}

function label(file: SettingsFile): string {
  if (file.type === 'char') return file.charName ?? settingsStore.charNames[file.id] ?? file.id
  const note = settingsStore.descriptions[file.filename]
  return note ? `${file.id} — ${note}` : file.id
}

function matching(files: SettingsFile[]): SettingsFile[] {
  const q = query.value.trim().toLowerCase()
  return candidates(files)
    .filter(f => !q || `${label(f)} ${f.id}`.toLowerCase().includes(q))
    .filter(f => !ungroupedOnly.value || !groupStore.groupsOf(f.filename).length)
    .sort((a, b) => label(a).localeCompare(label(b), undefined, { numeric: true }))
}

// Both columns share the search box and the "ungrouped only" filter
const columns = computed(() => [
  { kind: 'char', title: t('table.characters'), files: matching(settingsStore.charFiles) },
  { kind: 'user', title: t('table.accounts'), files: matching(settingsStore.userFiles) },
].map(col => {
  const count = col.files.filter(f => selected.value.has(f.filename)).length
  return { ...col, all: count > 0 && count === col.files.length, some: count > 0 && count < col.files.length }
}))

function setSelected(filenames: string[], on: boolean) {
  for (const f of filenames) {
    if (on) selected.value.add(f)
    else selected.value.delete(f)
  }
}

// Shift+click applies the clicked state to every row since the last click
function onRowClick(e: MouseEvent, kind: string, files: SettingsFile[], filename: string) {
  const on = (e.target as HTMLInputElement).checked
  const order = files.map(f => f.filename)
  const from = order.indexOf(lastClicked.value[kind])
  const to = order.indexOf(filename)
  const range = e.shiftKey && from >= 0
    ? order.slice(Math.min(from, to), Math.max(from, to) + 1)
    : [filename]
  setSelected(range, on)
  lastClicked.value[kind] = filename
}

function open(newMode: Mode, preselect?: SettingsFile) {
  mode.value = newMode
  name.value = newMode === 'rename' ? groupStore.activeGroup?.name ?? '' : ''
  nameError.value = ''
  query.value = ''
  ungroupedOnly.value = false
  selected.value = new Set(preselect ? [preselect.filename] : [])
  lastClicked.value = {}
  visible.value = true
}

async function focusFirst() {
  await nextTick()
  if (mode.value === 'add') searchInput.value?.focus()
  else nameInput.value?.focus()
  if (mode.value === 'rename') nameInput.value?.select()
}

async function submit() {
  const trimmed = name.value.trim()
  const group = groupStore.activeGroup
  if (hasName.value) {
    if (!trimmed) { nameError.value = t('profile.nameEmpty'); return }
    if (groupStore.nameTaken(trimmed, mode.value === 'rename' ? group?.id : undefined)) {
      nameError.value = t('group.nameDuplicate')
      return
    }
  }
  if (mode.value === 'add' && !selected.value.size) return
  visible.value = false
  const members = [...selected.value]
  if (mode.value === 'create') await groupStore.createGroup(trimmed, members)
  else if (group && mode.value === 'rename') await groupStore.renameGroup(group.id, trimmed)
  else if (group) await groupStore.addMembers(group.id, members)
}

// Enter also confirms IME candidates (Chinese/Japanese/Korean) — don't submit then
function onNameEnter(e: KeyboardEvent | Event) {
  if (!(e as KeyboardEvent).isComposing) submit()
}

defineExpose({ open })
</script>

<template>
  <el-dialog v-model="visible" :title="title" :width="picksMembers ? 'min(800px, 94vw)' : '360px'" top="8vh" @opened="focusFirst">
    <template v-if="hasName">
      <el-input
        ref="nameInput"
        v-model="name"
        :placeholder="t('group.name')"
        :aria-label="t('group.name')"
        maxlength="40"
        @input="nameError = ''"
        @keydown.enter.prevent="onNameEnter"
      />
      <div v-if="nameError" class="profile-name-error">{{ nameError }}</div>
    </template>

    <div v-if="picksMembers" class="group-picker" :class="{ 'group-picker-spaced': hasName }">
      <div class="group-picker-filters">
        <el-input ref="searchInput" v-model="query" :placeholder="t('group.searchPlaceholder')" :prefix-icon="Search" clearable />
        <el-checkbox v-model="ungroupedOnly">{{ t('group.ungroupedOnly') }}</el-checkbox>
      </div>
      <div class="group-picker-columns">
        <div v-for="col in columns" :key="col.kind" class="group-picker-column">
          <div class="group-picker-title">{{ col.title }} ({{ col.files.length }})</div>
          <div class="sync-select-all">
            <el-checkbox
              :model-value="col.all"
              :indeterminate="col.some"
              :disabled="!col.files.length"
              @change="(val: unknown) => setSelected(col.files.map(f => f.filename), !!val)"
            >{{ t('group.selectResults') }}</el-checkbox>
          </div>
          <div class="group-picker-list">
            <label v-for="file in col.files" :key="file.filename" class="group-picker-row">
              <input
                type="checkbox"
                :checked="selected.has(file.filename)"
                @click="onRowClick($event, col.kind, col.files, file.filename)"
              />
              <span class="group-picker-name" :title="label(file)">{{ label(file) }}</span>
              <GroupBadges :groups="groupStore.groupsOf(file.filename)" />
            </label>
            <p v-if="!col.files.length" class="sync-no-targets">{{ t('group.noResults') }}</p>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <span v-if="picksMembers" class="group-picker-count">{{ t('group.selected', { n: selected.size }) }}</span>
      <el-button @click="visible = false">{{ t('dialog.cancel') }}</el-button>
      <el-button class="btn-confirm" :disabled="mode === 'add' && !selected.size" @click="submit">{{ submitLabel }}</el-button>
    </template>
  </el-dialog>
</template>

<style>
.group-picker { display: flex; flex-direction: column; gap: 8px; }
.group-picker-spaced { margin-top: 14px; }
.group-picker-filters { display: flex; align-items: center; gap: 16px; }
.group-picker-filters .el-input { flex: 1; }
.group-picker-columns { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.group-picker-column { min-width: 0; }
.group-picker-title { font-size: 14px; font-weight: 600; color: var(--el-text-color-regular); }
.group-picker-list { height: 300px; overflow-y: auto; }
.group-picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 30px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 14px;
  cursor: pointer;
  user-select: none;
}
.group-picker-row:hover { background: var(--el-fill-color-light); }
.group-picker-row input { flex-shrink: 0; margin: 0; accent-color: var(--el-color-primary); }
.group-picker-name { flex: 1 0 50%; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.group-picker-count { float: left; line-height: 32px; font-size: 13px; color: var(--el-text-color-secondary); }
</style>
