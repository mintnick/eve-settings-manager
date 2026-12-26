import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useGroupStore } from '../useGroupStore'
import { useProfileStore } from '../useProfileStore'
import type { Group } from '../../types'

const A = { name: 'A', path: '/eve/settings_A' }
const B = { name: 'B', path: '/eve/settings_B' }

let saved: Record<string, Group[]>

beforeEach(() => {
  saved = {}
  setActivePinia(createPinia())
  vi.stubGlobal('window', {
    ipcRenderer: {
      invoke: vi.fn(async (channel: string, path: string, groups: Group[]) => {
        if (channel === 'store:get-groups') return structuredClone(saved[path] ?? [])
        // structuredClone throws on reactive proxies, exactly like real IPC
        if (channel === 'store:set-groups') saved[path] = structuredClone(groups)
      }),
    },
  })
  useProfileStore().activeProfile = A
})

describe('useGroupStore', () => {
  it('creates a group, selects it and saves it under the current profile', async () => {
    const store = useGroupStore()
    await store.loadGroups()
    await store.createGroup('Mining', ['core_char_1.dat'])
    expect(store.activeGroup?.name).toBe('Mining')
    expect(saved[A.path]).toMatchObject([{ name: 'Mining', members: ['core_char_1.dat'] }])
  })

  it('lets a file belong to several groups', async () => {
    const store = useGroupStore()
    await store.loadGroups()
    await store.createGroup('Mining', ['core_char_1.dat'])
    await store.createGroup('PVP', ['core_char_1.dat'])
    expect(store.groupsOf('core_char_1.dat').map(g => g.name)).toEqual(['Mining', 'PVP'])
  })

  it('adds members without duplicates and removes them from that group only', async () => {
    const store = useGroupStore()
    await store.loadGroups()
    await store.createGroup('PVP', ['core_char_1.dat'])
    await store.createGroup('Mining', ['core_char_1.dat'])
    const mining = store.activeGroupId!
    await store.addMembers(mining, ['core_char_1.dat', 'core_char_2.dat'])
    expect(store.activeGroup?.members).toEqual(['core_char_1.dat', 'core_char_2.dat'])
    await store.removeMember(mining, 'core_char_1.dat')
    expect(store.groupsOf('core_char_1.dat').map(g => g.name)).toEqual(['PVP'])
  })

  it('falls back to All when the selected group is disbanded', async () => {
    const store = useGroupStore()
    await store.loadGroups()
    await store.createGroup('Mining', [])
    await store.disbandGroup(store.activeGroupId!)
    expect(store.activeGroupId).toBeNull()
    expect(saved[A.path]).toEqual([])
  })

  it('switching profiles loads that profile\'s groups and resets the selection', async () => {
    const store = useGroupStore()
    await store.loadGroups()
    await store.createGroup('Mining', [])
    useProfileStore().activeProfile = B
    await store.loadGroups()
    expect(store.groups).toEqual([])
    expect(store.activeGroupId).toBeNull()
  })

  it('reloading the same profile keeps the selected group', async () => {
    const store = useGroupStore()
    await store.loadGroups()
    await store.createGroup('Mining', [])
    useProfileStore().activeProfile = { ...A }
    await store.loadGroups()
    expect(store.activeGroup?.name).toBe('Mining')
  })

  it('detects taken names regardless of case, ignoring the group being renamed', async () => {
    const store = useGroupStore()
    await store.loadGroups()
    await store.createGroup('Mining', [])
    expect(store.nameTaken(' mining ')).toBe(true)
    expect(store.nameTaken('mining', store.activeGroupId!)).toBe(false)
  })

  it('gives each new group an unused color, and saves a picked one', async () => {
    const store = useGroupStore()
    await store.loadGroups()
    for (const name of ['A', 'B', 'C']) await store.createGroup(name, [])
    expect(new Set(store.groups.map(g => g.color)).size).toBe(3)
    await store.setColor(store.activeGroupId!, '#8c8a8c')
    expect(saved[A.path][2].color).toBe('#8c8a8c')
  })

  it('assigns distinct colors to groups saved without one', async () => {
    saved[A.path] = [{ id: '1', name: 'X', members: [] }, { id: '2', name: 'Y', members: [] }]
    const store = useGroupStore()
    await store.loadGroups()
    expect(store.groups[0].color).toBeTruthy()
    expect(store.groups[1].color).not.toBe(store.groups[0].color)
  })

  it('setGroupsOf puts a file in exactly the given groups, leaving other members alone', async () => {
    const store = useGroupStore()
    await store.loadGroups()
    await store.createGroup('A', ['core_char_1.dat', 'core_char_2.dat'])
    await store.createGroup('B', [])
    await store.setGroupsOf('core_char_1.dat', [store.groups[1].id])
    expect(saved[A.path].map(g => g.members)).toEqual([['core_char_2.dat'], ['core_char_1.dat']])
  })
})
