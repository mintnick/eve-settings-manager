import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Group } from '../types'
import { nextGroupColor } from '../groupColors'
import { useProfileStore } from './useProfileStore'

export const useGroupStore = defineStore('group', () => {
  const groups = ref<Group[]>([])
  const activeGroupId = ref<string | null>(null) // null = "All"
  const loadedPath = ref<string | null>(null)    // profile the current groups belong to

  const activeGroup = computed(() => groups.value.find(g => g.id === activeGroupId.value) ?? null)

  async function loadGroups() {
    const profileStore = useProfileStore()
    const path = profileStore.activeProfile?.path ?? null
    if (path !== loadedPath.value) {
      groups.value = []
      activeGroupId.value = null
      loadedPath.value = path
    }
    if (!path) return
    const loaded: Group[] = await window.ipcRenderer.invoke('store:get-groups', path)
    // Ignore the result if another profile was selected meanwhile
    if (loadedPath.value !== path) return
    for (const g of loaded) g.color ??= nextGroupColor(loaded.flatMap(x => x.color ?? []))
    groups.value = loaded
  }

  async function save() {
    if (!loadedPath.value) return
    // Reactive proxies can't be sent over IPC — send a plain copy
    await window.ipcRenderer.invoke('store:set-groups', loadedPath.value, JSON.parse(JSON.stringify(groups.value)))
  }

  function selectGroup(id: string | null) {
    activeGroupId.value = id
  }

  function groupsOf(filename: string): Group[] {
    return groups.value.filter(g => g.members.includes(filename))
  }

  function nameTaken(name: string, exceptId?: string): boolean {
    const lower = name.trim().toLowerCase()
    return groups.value.some(g => g.id !== exceptId && g.name.toLowerCase() === lower)
  }

  async function createGroup(name: string, members: string[]) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
    const color = nextGroupColor(groups.value.flatMap(g => g.color ?? []))
    groups.value.push({ id, name, color, members: [...members] })
    activeGroupId.value = id
    await save()
  }

  async function renameGroup(id: string, name: string) {
    const group = groups.value.find(g => g.id === id)
    if (!group) return
    group.name = name
    await save()
  }

  async function setColor(id: string, color: string) {
    const group = groups.value.find(g => g.id === id)
    if (!group) return
    group.color = color
    await save()
  }

  /** Removes the group only — settings files are never touched. */
  async function disbandGroup(id: string) {
    groups.value = groups.value.filter(g => g.id !== id)
    if (activeGroupId.value === id) activeGroupId.value = null
    await save()
  }

  async function addMembers(id: string, filenames: string[]) {
    const group = groups.value.find(g => g.id === id)
    if (!group) return
    group.members = [...new Set([...group.members, ...filenames])]
    await save()
  }

  async function removeMember(id: string, filename: string) {
    const group = groups.value.find(g => g.id === id)
    if (!group) return
    group.members = group.members.filter(f => f !== filename)
    await save()
  }

  /** Makes a file a member of exactly the given groups. */
  async function setGroupsOf(filename: string, ids: string[]) {
    for (const g of groups.value) {
      const isMember = g.members.includes(filename)
      if (ids.includes(g.id) && !isMember) g.members.push(filename)
      else if (!ids.includes(g.id) && isMember) g.members = g.members.filter(f => f !== filename)
    }
    await save()
  }

  return {
    groups, activeGroupId, activeGroup,
    loadGroups, selectGroup, groupsOf, nameTaken,
    createGroup, renameGroup, setColor, disbandGroup, addMembers, removeMember, setGroupsOf,
  }
})
