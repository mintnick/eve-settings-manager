<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Close, DocumentCopy, Share } from '@element-plus/icons-vue'
import { useGroupStore } from '../stores/useGroupStore'
import type { SettingsFile } from '../types'
import GroupIcon from './GroupIcon.vue'

// Action icons at the end of each character/account row
const props = defineProps<{ file: SettingsFile }>()
const emit = defineEmits<{ backup: []; sync: []; editGroups: [] }>()

const { t } = useI18n()
const groupStore = useGroupStore()

const syncTip = computed(() => {
  if (groupStore.activeGroup) return t('group.syncTip', { name: groupStore.activeGroup.name })
  return props.file.type === 'char' ? t('table.syncTip') : t('table.syncTipAccount')
})
</script>

<template>
  <div class="file-actions">
    <el-tooltip :content="t('table.backupFile')" :hide-after="0" placement="top">
      <el-icon class="file-action backup-icon" @click.stop="emit('backup')"><DocumentCopy /></el-icon>
    </el-tooltip>
    <el-tooltip :content="syncTip" :hide-after="0" placement="top">
      <el-icon class="file-action sync-icon" @click.stop="emit('sync')"><Share /></el-icon>
    </el-tooltip>
    <el-tooltip :content="t('group.edit')" :hide-after="0" placement="top">
      <el-icon class="file-action group-edit-icon" @click.stop="emit('editGroups')"><GroupIcon /></el-icon>
    </el-tooltip>
    <el-tooltip v-if="groupStore.activeGroup" :content="t('group.removeMember')" :hide-after="0" placement="top">
      <el-icon class="file-action group-remove-icon" @click.stop="groupStore.removeMember(groupStore.activeGroup.id, file.filename)"><Close /></el-icon>
    </el-tooltip>
  </div>
</template>

<style>
.file-actions { display: flex; align-items: center; gap: 8px; }
.file-action { cursor: pointer; font-size: 18px !important; }
.backup-icon { color: var(--el-color-primary) !important; }
.sync-icon { color: #4caf6e !important; }
.group-edit-icon { font-size: 20px !important; color: #e0912f !important; }
.group-remove-icon { color: var(--el-text-color-secondary) !important; }
.group-remove-icon:hover { color: var(--el-text-color-primary) !important; }
</style>
