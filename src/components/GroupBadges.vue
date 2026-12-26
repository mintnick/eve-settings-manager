<script setup lang="ts">
import { computed } from 'vue'
import type { Group } from '../types'

const MAX_VISIBLE = 2

const props = defineProps<{ groups: Group[] }>()

const visible = computed(() => props.groups.slice(0, MAX_VISIBLE))
const hiddenCount = computed(() => props.groups.length - visible.value.length)
const allNames = computed(() => props.groups.map(g => g.name).join(', '))
</script>

<template>
  <span v-if="groups.length" class="group-badges" :title="allNames">
    <span v-for="g in visible" :key="g.id" class="group-badge" :style="{ '--badge-color': g.color }">{{ g.name }}</span>
    <span v-if="hiddenCount > 0" class="group-badge group-badge-more">+{{ hiddenCount }}</span>
  </span>
</template>

<style>
.group-badges { display: flex; gap: 4px; min-width: 0; overflow: hidden; }
.group-badge {
  min-width: 0;
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 13px;
  line-height: 19px;
  color: color-mix(in srgb, var(--badge-color) 70%, var(--el-text-color-primary));
  background: color-mix(in srgb, var(--badge-color) 22%, transparent);
}
.group-badge-more { --badge-color: var(--el-text-color-secondary); flex-shrink: 0; }
</style>
