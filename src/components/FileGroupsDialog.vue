<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Plus } from '@element-plus/icons-vue'
import { useGroupStore } from '../stores/useGroupStore'
import type { SettingsFile } from '../types'

// Edits which groups a single character/account belongs to
const emit = defineEmits<{ create: [file: SettingsFile] }>()

const { t } = useI18n()
const groupStore = useGroupStore()

const visible = ref(false)
const file = ref<SettingsFile | null>(null)
const fileLabel = ref('')
const selected = ref<string[]>([])

function open(target: SettingsFile, label: string) {
  file.value = target
  fileLabel.value = label
  selected.value = groupStore.groupsOf(target.filename).map(g => g.id)
  visible.value = true
}

async function save() {
  visible.value = false
  if (file.value) await groupStore.setGroupsOf(file.value.filename, selected.value)
}

// Keep what was ticked so far, then continue in the "new group" dialog
async function createGroup() {
  await save()
  if (file.value) emit('create', file.value)
}

defineExpose({ open })
</script>

<template>
  <el-dialog v-model="visible" :title="t('group.editFor', { name: fileLabel })" width="360px">
    <el-checkbox-group v-if="groupStore.groups.length" v-model="selected" class="file-groups-list">
      <el-checkbox v-for="g in groupStore.groups" :key="g.id" :value="g.id">
        <span class="group-name" :style="{ '--name-color': g.color }">{{ g.name }}</span>
      </el-checkbox>
    </el-checkbox-group>
    <p v-else class="sync-no-targets">{{ t('group.noGroups') }}</p>
    <el-button class="file-groups-create" @click="createGroup">
      <el-icon class="mr-1"><Plus /></el-icon>{{ t('group.create') }}
    </el-button>
    <template #footer>
      <el-button @click="visible = false">{{ t('dialog.cancel') }}</el-button>
      <el-button class="btn-confirm" :disabled="!groupStore.groups.length" @click="save">{{ t('dialog.save') }}</el-button>
    </template>
  </el-dialog>
</template>

<style>
.file-groups-list { display: flex; flex-direction: column; max-height: 300px; overflow-y: auto; }
.file-groups-list .el-checkbox { height: 30px; margin-right: 0; }
.file-groups-create { margin-top: 12px; }
</style>
